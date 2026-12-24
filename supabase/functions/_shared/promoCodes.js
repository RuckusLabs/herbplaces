import { bloomOffer } from './billingCatalog.js';
import { makerOffer } from './makerBilling.js';

export const membershipPrices = Object.freeze({ maker: makerOffer.amount, bloom: bloomOffer.amount });

// Values are integer percent or integer USD cents. Stripe's USD minimum is
// 50 cents for a charge. A fully discounted invoice needs no charge.
export function validatePromoCode(input, now = Math.floor(Date.now() / 1000)) {
  if (!input || !['maker', 'bloom'].includes(input.plan)) return 'Choose Maker or Bloom.';
  const { plan, code, type, value, duration, max_redemptions: limit, expires_at: expiry } = input;
  if (typeof code !== 'string' || !/^[A-Z0-9]{3,32}$/.test(code)) return 'Use 3 to 32 letters and numbers for the code.';
  if (!['once', 'forever'].includes(duration)) return 'Choose the first invoice or every invoice.';
  if (!['percent', 'amount'].includes(type)) return 'Choose a percentage or dollar discount.';
  const price = membershipPrices[plan];
  if (!Number.isInteger(value) || value <= 0 || value > (type === 'percent' ? 100 : price)) {
    return type === 'percent' ? 'Use a whole percentage from 1 to 100.' : `Choose a discount between $0.01 and $${price / 100}.`;
  }
  const remaining = price - (type === 'percent' ? Math.round(price * value / 100) : value);
  if (remaining > 0 && remaining < 50) return 'Leave at least $0.50 to pay or discount the full price.';
  if (limit != null && (!Number.isInteger(limit) || limit < 1 || limit > 1000000)) return 'Use a redemption limit between 1 and 1,000,000.';
  if (expiry != null && (!Number.isSafeInteger(expiry) || expiry <= now)) return 'Choose a future expiration date.';
  return '';
}

export function checkoutPromoOptions(enabled) {
  return enabled ? { allow_promotion_codes: true, payment_method_collection: 'if_required' } : {};
}
