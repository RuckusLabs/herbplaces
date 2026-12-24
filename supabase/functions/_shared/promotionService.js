import { validateCheckoutPrice } from './billingCatalog.js';
import { validateMakerPrice } from './makerBilling.js';
import { validatePromoCode } from './promoCodes.js';

const source = 'littleherbplaces';
const couponExpansion = 'promotion.coupon.applies_to';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export class PromotionError extends Error {}

function summarize(promo) {
  const { id, code, active, created, expires_at, max_redemptions, times_redeemed } = promo;
  const plan = promo.metadata?.plan;
  const coupon = promo.promotion?.coupon;
  if (!['maker', 'bloom'].includes(plan) || promo.metadata?.source !== source || !promo.metadata.request_id
    || coupon?.metadata?.source !== source || coupon.metadata.plan !== plan
    || coupon.metadata.request_id !== promo.metadata.request_id || coupon.applies_to?.products?.length !== 1) return null;
  const percent = coupon.percent_off != null;
  return {
    id, plan, code, active, created, expires_at, max_redemptions, times_redeemed,
    duration: coupon.duration, type: percent ? 'percent' : 'amount', value: percent ? coupon.percent_off : coupon.amount_off,
  };
}

export async function listPromotions(stripe) {
  const codes = [];
  for await (const promo of stripe.promotionCodes.list({ limit: 100, expand: ['data.' + couponExpansion] })) {
    const entry = summarize(promo);
    if (entry) codes.push(entry);
  }
  return { codes };
}

export async function deactivatePromotion(stripe, id) {
  if (typeof id !== 'string' || !/^promo_[a-zA-Z0-9_]{1,128}$/.test(id)) throw new PromotionError('Invalid promo code ID.');
  const item = await stripe.promotionCodes.retrieve(id, { expand: [couponExpansion] });
  const entry = summarize(item);
  if (!entry) throw new PromotionError('This code is not managed here.');
  if (!item.active) return { promotion: entry };
  // Never delete the coupon or change a subscription that already redeemed it.
  const updated = await stripe.promotionCodes.update(id, { active: false });
  return { promotion: { ...entry, active: updated.active, times_redeemed: updated.times_redeemed } };
}

export async function createPromotion(stripe, input, adminId, priceIds) {
  const error = validatePromoCode(input);
  if (error) throw new PromotionError(error);
  const { plan, code, type, value, duration, expires_at, max_redemptions, request_id } = input;
  if (typeof request_id !== 'string' || !uuid.test(request_id)) throw new PromotionError('Refresh the page and try again.');
  const [maker, bloom] = await Promise.all([
    stripe.prices.retrieve(priceIds.maker).then(validateMakerPrice),
    stripe.prices.retrieve(priceIds.bloom).then(validateCheckoutPrice),
  ]);
  const productId = price => typeof price.product === 'string' ? price.product : price.product?.id;
  const products = { maker: productId(maker), bloom: productId(bloom) };
  if (!products.maker || !products.bloom || products.maker === products.bloom) {
    throw new PromotionError('Maker and Bloom must use separate Stripe products.');
  }

  // Catch active duplicates before creating a coupon. Stripe also enforces
  // uniqueness on creation if two admins submit the same code concurrently.
  const existing = await stripe.promotionCodes.list({ code, active: true, limit: 1 });
  const match = existing.data[0]?.metadata;
  if (existing.data.length && (match?.source !== source || match.created_by !== adminId || match.request_id !== request_id)) {
    throw new PromotionError('This code is already in use. Choose another code.');
  }
  const metadata = { source, plan, created_by: adminId, request_id };
  const key = 'lhp-' + adminId + '-' + request_id;
  const coupon = await stripe.coupons.create({
    duration, metadata, applies_to: { products: [products[plan]] }, expand: ['applies_to'],
    ...(type === 'amount' ? { amount_off: value, currency: 'usd' } : { percent_off: value }),
  }, { idempotencyKey: key + '-coupon' });
  const promo = await stripe.promotionCodes.create({
    code, metadata, promotion: { type: 'coupon', coupon: coupon.id },
    ...(expires_at != null && { expires_at }), ...(max_redemptions != null && { max_redemptions }),
  }, { idempotencyKey: key + '-promo' });
  const promotion = summarize({ ...promo, promotion: { coupon } });
  if (!promotion) throw new Error('Unexpected promotion response.');
  return { promotion };
}
