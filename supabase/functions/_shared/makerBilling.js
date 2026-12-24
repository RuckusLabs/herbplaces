import { membershipPaidUntil } from './billingEvents.js';

export const makerOffer = Object.freeze({ amount: 5000, currency: 'usd', label: '$50/month' });

export function validateMakerPrice(price) {
  if (!price.active || price.currency !== makerOffer.currency || price.unit_amount !== makerOffer.amount
    || price.recurring?.interval !== 'month' || price.recurring.interval_count !== 1
    || price.recurring.usage_type !== 'licensed' || price.billing_scheme !== 'per_unit') {
    throw new Error('Maker price does not match the advertised membership.');
  }
  return price;
}

export const isOpenSubscription = subscription => !['canceled', 'incomplete_expired'].includes(subscription.status);

// A dedicated customer belongs to a single account. Always choose its current
// subscription, even when an event from a previous subscription arrives late.
export async function findMakerSubscription(stripe, customer) {
  let current, last;
  for await (const sub of stripe.subscriptions.list({ customer, status: 'all', limit: 100 })) {
    if (isOpenSubscription(sub)) {
      if (current) throw new Error('Multiple maker subscriptions need billing review.');
      current = sub;
    }
    if (!last || last.created < sub.created) last = sub;
  }
  return current || last;
}

export function makerPaymentState(subscription, record, priceId) {
  const customer = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer?.id;
  if (!customer || customer !== record.stripe_customer_id) throw new Error('Maker customer mismatch.');
  const items = subscription.items.data;
  const item = items[0];
  const eligible = priceId && items.length === 1 && !subscription.items.has_more
    && item.quantity === 1 && item.price.id === priceId && !subscription.pause_collection;
  const status = eligible || !isOpenSubscription(subscription) ? subscription.status : 'unsupported';
  const invoice = subscription.latest_invoice;
  const paidUntil = eligible ? membershipPaidUntil(subscription, item, 'maker') : null;
  const same = record.stripe_subscription_id === subscription.id;
  return {
    stripe_subscription_id: subscription.id,
    status,
    paid_invoice_id: paidUntil ? invoice.id : same ? record.paid_invoice_id : null,
    paid_until: paidUntil || (same ? record.paid_until : null),
    cancel_at_period_end: isOpenSubscription(subscription) && (subscription.cancel_at_period_end || !!subscription.cancel_at),
    sync_version: record.sync_version + 1,
    // Do not erase a pending resubscription when reconciling an older canceled one.
    ...(isOpenSubscription(subscription) && { checkout_session_id: null, checkout_expires_at: null, checkout_nonce: null }),
  };
}

export function reusableMakerCheckout(session, customer, price) {
  if (session.status !== 'open' || !session.url) throw new Error('Payment is processing. Refresh billing status before continuing.');
  const items = session.line_items;
  if (session.mode !== 'subscription' || session.customer !== customer || items?.has_more || items?.data?.length !== 1
    || items.data[0].price?.id !== price || items.data[0].quantity !== 1) {
    throw new Error('A subscription checkout needs review. Contact support before continuing.');
  }
  return { url: session.url };
}
