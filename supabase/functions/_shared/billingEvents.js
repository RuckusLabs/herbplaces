// A fully discounted checkout can also trigger reconciliation. Access is
// determined separately from the current subscription and its paid invoice.
export function billingEventSubscriptionId(event) {
  const object = event?.data?.object;
  if (!object) return undefined;
  if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
    const discounted = event.type === 'checkout.session.completed' && object.mode === 'subscription'
      && object.payment_status === 'no_payment_required' && object.amount_total === 0
      && object.amount_subtotal > 0 && object.total_details?.amount_discount === object.amount_subtotal;
    if (object.payment_status !== 'paid' && !discounted) return undefined;
    return typeof object.subscription === 'string' ? object.subscription : object.subscription?.id;
  }
  if (['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'customer.subscription.paused', 'customer.subscription.resumed'].includes(event.type)) return object.id;
  if (['invoice.created', 'invoice.finalized', 'invoice.paid', 'invoice.payment_failed', 'invoice.payment_action_required', 'invoice.finalization_failed'].includes(event.type)) {
    const subscription = object.parent?.subscription_details?.subscription;
    return typeof subscription === 'string' ? subscription : subscription?.id;
  }
  return undefined;
}

const stripeId = value => typeof value === 'string' ? value : value?.id;

// Stripe omits the coupon's product restrictions by default. Expanding from
// the invoice keeps this request within Stripe's four-level expansion limit.
export async function subscriptionForBilling(stripe, id) {
  const subscription = await stripe.subscriptions.retrieve(id, { expand: ['latest_invoice'] });
  const invoice = subscription.latest_invoice;
  if (subscription.status !== 'active' || invoice?.status !== 'paid' || invoice.amount_paid !== 0
    || invoice.total !== 0 || !invoice.discounts?.length) return subscription;
  const expanded = await stripe.invoices.retrieve(invoice.id, { expand: ['discounts.source.coupon.applies_to'] });
  if (expanded.id !== invoice.id || stripeId(expanded.customer) !== stripeId(subscription.customer)
    || stripeId(expanded.parent?.subscription_details?.subscription) !== subscription.id) {
    throw new Error('Membership invoice mismatch.');
  }
  return { ...subscription, latest_invoice: expanded };
}

function coveredByPromotion(invoice, line, item, plan) {
  const product = stripeId(item.price.product);
  const amount = item.price.unit_amount;
  if (invoice.amount_paid !== 0 || invoice.total !== 0 || !product || item.price.currency !== 'usd'
    || !Number.isSafeInteger(amount) || amount <= 0 || line.currency !== item.price.currency
    || (line.subtotal ?? line.amount) !== amount || line.parent.subscription_item_details.proration) return false;
  return invoice.discounts?.some(discount => {
    const coupon = discount.source?.coupon;
    const products = coupon?.applies_to?.products;
    // A code can expire after redemption. Honor the discount that Stripe
    // actually applied to this invoice, independently of current availability.
    return discount.id && stripeId(discount.promotion_code)
      && coupon?.metadata?.source === 'littleherbplaces' && coupon.metadata.plan === plan
      && products?.length === 1 && products[0] === product
      && (coupon.percent_off === 100 || (coupon.currency === item.price.currency && coupon.amount_off === amount))
      && line.discount_amounts?.some(entry => stripeId(entry.discount) === discount.id && entry.amount === amount);
  });
}

// An active subscription may roll into its next period before Stripe collects
// payment. Credit only the specific invoice line and cap it at that line's end.
export function membershipPaidUntil(subscription, item, plan) {
  const invoice = subscription.latest_invoice;
  if (subscription.status !== 'active' || subscription.pause_collection || !item?.id || item.quantity !== 1
    || invoice?.status !== 'paid' || !invoice.id || !Number.isFinite(item.current_period_end)) return null;
  const line = invoice.lines?.data?.find(row => stripeId(row.pricing?.price_details?.price) === item.price.id
    && row.parent?.subscription_item_details?.subscription_item === item.id
    && Number.isFinite(row.period?.end) && row.period.end > 0 && (row.subtotal ?? row.amount) > 0);
  if (!line || !(invoice.amount_paid > 0 || coveredByPromotion(invoice, line, item, plan))) return null;
  return new Date(Math.min(item.current_period_end, line.period.end) * 1000).toISOString();
}

// The portal can schedule cancellation with cancel_at while leaving the legacy
// cancel_at_period_end flag false. canceled_at is the request date, not expiry.
export function hasScheduledCancellation(subscription) {
  if (['canceled', 'incomplete_expired'].includes(subscription.status)) return false;
  return subscription.cancel_at_period_end === true
    || (typeof subscription.cancel_at === 'number' && Number.isFinite(subscription.cancel_at) && subscription.cancel_at > 0);
}

// An unpaid first invoice never qualifies. Stripe may leave a renewing
// subscription active while its cycle invoice is being finalized/collected.
export function renewalProcessingStart(subscription, invoice, previousPaidUntil, cycleStart) {
  const previous = Date.parse(previousPaidUntil || '') / 1000;
  if (subscription.status !== 'active' || hasScheduledCancellation(subscription)
    || !['draft', 'open'].includes(invoice?.status) || invoice?.billing_reason !== 'subscription_cycle'
    || !Number.isFinite(previous) || typeof cycleStart !== 'number'
    || !Number.isFinite(cycleStart) || cycleStart < previous) return undefined;
  return cycleStart;
}
