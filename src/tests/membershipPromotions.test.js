import test from 'node:test';
import assert from 'node:assert/strict';
import { billingEventSubscriptionId, membershipPaidUntil, subscriptionForBilling } from '../../supabase/functions/_shared/billingEvents.js';
import { makerPaymentState } from '../../supabase/functions/_shared/makerBilling.js';

const end = 1900000000;
const iso = seconds => new Date(seconds * 1000).toISOString();
const record = { stripe_customer_id: 'cus_member', sync_version: 0 };

function fixture(plan = 'maker') {
  const amount = plan === 'maker' ? 5000 : 1900;
  const price = { id: 'price_' + plan, product: 'prod_' + plan, currency: 'usd', unit_amount: amount };
  const item = { id: 'si_1', price, quantity: 1, current_period_end: end };
  const coupon = { metadata: { source: 'littleherbplaces', plan }, applies_to: { products: [price.product] }, percent_off: 100 };
  const discount = { id: 'di_spring', promotion_code: 'promo_spring', source: { type: 'coupon', coupon } };
  const line = { amount, subtotal: amount, currency: 'usd', period: { end }, pricing: { price_details: { price: price.id } },
    parent: { subscription_item_details: { subscription_item: item.id, proration: false } },
    discount_amounts: [{ discount: discount.id, amount }] };
  const invoice = { id: 'in_1', customer: record.stripe_customer_id, parent: { subscription_details: { subscription: 'sub_1' } },
    status: 'paid', amount_paid: 0, total: 0, discounts: [discount], lines: { data: [line] } };
  const subscription = { id: 'sub_1', customer: record.stripe_customer_id, status: 'active', items: { data: [item] }, latest_invoice: invoice };
  return { subscription, invoice, item, coupon, line, discount, price };
}

test('a discount covering the full Checkout subtotal requests reconciliation without accepting unpaid sessions or trials', () => {
  const checkout = { mode: 'subscription', payment_status: 'no_payment_required', amount_total: 0,
    amount_subtotal: 5000, total_details: { amount_discount: 5000 }, subscription: 'sub_1' };
  const event = (changes, type = 'checkout.session.completed') => billingEventSubscriptionId({ type, data: { object: { ...checkout, ...changes } } });
  assert.equal(event({}), 'sub_1');
  for (const change of [{ payment_status: 'unpaid' }, { mode: 'payment' }, { amount_total: 1 }, { amount_subtotal: 0 },
    { total_details: {} }, { total_details: { amount_discount: 100 } }]) assert.equal(event(change), undefined);
  assert.equal(event({}, 'checkout.session.async_payment_succeeded'), undefined);
});

test('reconciliation expands the coupon on complimentary invoices and validates the customer and subscription', async () => {
  const { subscription, invoice } = fixture();
  const original = { ...invoice, discounts: ['di_spring'] };
  const calls = [];
  const stripe = {
    subscriptions: { retrieve: async () => ({ ...subscription, latest_invoice: original }) },
    invoices: { retrieve: async (...args) => { calls.push(args); return invoice; } },
  };
  const verified = await subscriptionForBilling(stripe, 'sub_1');
  assert.deepEqual(calls, [['in_1', { expand: ['discounts.source.coupon.applies_to'] }]]);
  assert.equal(verified.latest_invoice, invoice);
  invoice.parent.subscription_details.subscription = 'sub_other';
  await assert.rejects(subscriptionForBilling(stripe, 'sub_1'), /mismatch/);
  invoice.parent.subscription_details.subscription = 'sub_1';
  invoice.customer = 'cus_other';
  await assert.rejects(subscriptionForBilling(stripe, 'sub_1'), /mismatch/);
  original.total = original.amount_paid = 4000;
  calls.length = 0;
  assert.equal((await subscriptionForBilling(stripe, 'sub_1')).latest_invoice, original);
  assert.equal(calls.length, 0);
});

for (const plan of ['maker', 'bloom']) {
  test(plan + ' credits partial payments, full percentage codes and full USD discounts for the invoiced period only', () => {
    const { subscription, invoice, item, coupon, discount, line, price } = fixture(plan);
    const term = () => membershipPaidUntil(subscription, item, plan);
    assert.equal(term(), iso(end));
    item.current_period_end = end + 30 * 86400;
    assert.equal(term(), iso(end));
    invoice.id = 'in_renewal';
    line.period.end = item.current_period_end;
    discount.promotion_code = { id: 'promo_spring', active: false };
    coupon.valid = false;
    assert.equal(term(), iso(item.current_period_end));
    Object.assign(coupon, { percent_off: null, amount_off: price.unit_amount, currency: 'usd' });
    assert.equal(term(), iso(item.current_period_end));
    coupon.amount_off -= 500;
    line.discount_amounts[0].amount -= 500;
    assert.equal(term(), null);
    invoice.amount_paid = invoice.total = 500;
    assert.equal(term(), iso(item.current_period_end));
  });

  test(plan + ' rejects zero invoices without a verified full discount for this plan and this invoice line', () => {
    for (const change of [
      ({ subscription }) => { subscription.status = 'trialing'; },
      ({ subscription }) => { subscription.status = 'canceled'; },
      ({ invoice }) => { invoice.status = 'open'; },
      ({ invoice }) => { invoice.total = 10; },
      ({ invoice }) => { invoice.discounts = ['di_spring']; },
      ({ coupon }) => { coupon.applies_to = null; },
      ({ coupon }) => { coupon.applies_to.products.push('prod_other'); },
      ({ coupon }) => { coupon.applies_to.products = ['prod_other']; },
      ({ coupon }) => { coupon.metadata.plan = plan === 'maker' ? 'bloom' : 'maker'; },
      ({ coupon }) => { coupon.metadata.source = 'other'; },
      ({ coupon }) => { coupon.percent_off = 99; },
      ({ discount }) => { discount.promotion_code = null; },
      ({ line }) => { line.parent.subscription_item_details.subscription_item = 'si_other'; },
      ({ line }) => { line.parent.subscription_item_details.proration = true; },
      ({ line }) => { line.pricing.price_details.price = 'price_other'; },
      ({ line }) => { line.discount_amounts[0].discount = 'di_other'; },
      ({ line }) => { line.discount_amounts[0].amount -= 1; },
      ({ line }) => { line.discount_amounts = []; },
    ]) {
      const data = fixture(plan);
      change(data);
      assert.equal(membershipPaidUntil(data.subscription, data.item, plan), null, change.toString());
    }
  });
}

test('a complimentary maker renewal records its own invoice, preserves scheduled access and ends at cancellation', () => {
  const { subscription, invoice, price } = fixture();
  subscription.cancel_at_period_end = true;
  const paid = makerPaymentState(subscription, record, price.id);
  assert.equal(paid.paid_invoice_id, invoice.id);
  assert.equal(paid.paid_until, iso(end));
  assert.equal(paid.cancel_at_period_end, true);
  subscription.status = 'canceled';
  const canceled = makerPaymentState(subscription, { ...record, ...paid }, price.id);
  assert.equal(canceled.status, 'canceled');
  assert.equal(canceled.cancel_at_period_end, false);
});
