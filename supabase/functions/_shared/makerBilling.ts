import type Stripe from 'npm:stripe@23.4.0';
import { checked, required, serviceClient, stripeClient } from './server.ts';
import { findMakerSubscription, makerPaymentState } from './makerBilling.js';
import { subscriptionForBilling } from './billingEvents.js';

type DB = ReturnType<typeof serviceClient>;

// Events, scheduled reconciliation and manual refresh share the same authoritative read.
// No browser-provided subscription ID, price or success URL can grant access.
export async function syncMakerCustomer(db: DB, stripe: Stripe, customer: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const record = await checked(await db.from('maker_memberships').select('*').eq('stripe_customer_id', customer).maybeSingle());
    if (!record) return;
    const current = await findMakerSubscription(stripe, customer);
    if (!current) return;
    const subscription = await subscriptionForBilling(stripe, current.id);
    const patch = makerPaymentState(subscription, record, required('STRIPE_MAKER_PRICE_ID'));
    const updated = await checked(await db.from('maker_memberships').update(patch)
      .eq('stripe_customer_id', customer).eq('sync_version', record.sync_version).select('user_id').maybeSingle());
    if (updated) return;
  }
  throw new Error('Maker membership changed during reconciliation.');
}

export async function reviewMakerCharge(db: DB, stripe: Stripe, event: Stripe.Event) {
  if (!['charge.dispute.created', 'charge.refunded', 'radar.early_fraud_warning.created'].includes(event.type)) return;
  const object = event.data.object as Stripe.Charge | Stripe.Dispute | Stripe.Radar.EarlyFraudWarning;
  const ref = object.object === 'charge' ? object.id : object.charge;
  if (!ref) return;
  const charge = await stripe.charges.retrieve(typeof ref === 'string' ? ref : ref.id);
  const customer = typeof charge.customer === 'string' ? charge.customer : charge.customer?.id;
  if (!customer) return;
  const member = await checked(await db.from('maker_memberships').select('user_id').eq('stripe_customer_id', customer).maybeSingle());
  if (!member) return;
  // Flag partial refunds and risk notices for human review. A full refund only
  // blocks the invoice actually refunded, never a later paid renewal.
  console.warn('Review maker membership charge', event.type, event.id, charge.id);
  if (!charge.refunded || !charge.payment_intent) return;
  const paymentIntent = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent.id;
  for await (const payment of stripe.invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: paymentIntent } })) {
    const invoice = typeof payment.invoice === 'string' ? payment.invoice : payment.invoice.id;
    await checked(await db.rpc('record_maker_refund', { p_customer: customer, p_invoice: invoice }));
  }
  await syncMakerCustomer(db, stripe, customer);
}
