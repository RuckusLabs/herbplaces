import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePromoCode, checkoutPromoOptions } from '../../supabase/functions/_shared/promoCodes.js';
import { createPromotion, listPromotions, deactivatePromotion } from '../../supabase/functions/_shared/promotionService.js';

const offer = {
  plan: 'maker', code: 'GARDEN25', type: 'percent', value: 25, duration: 'once',
  expires_at: 2208988800, max_redemptions: 50, request_id: '826fe205-8f02-48ce-adec-58f90beab186',
};
const prices = { maker: 'price_maker', bloom: 'price_bloom' };

function fixture() {
  const calls = [];
  const catalog = Object.fromEntries(Object.entries(prices).map(([plan, id]) => [id, {
    id, active: true, product: 'prod_' + plan, currency: 'usd', unit_amount: plan === 'maker' ? 5000 : 1900,
    recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' }, billing_scheme: 'per_unit',
  }]));
  const records = new Map();
  let coupon;
  const stripe = {
    prices: { retrieve: async id => catalog[id] },
    coupons: {
      async create(data, options) {
        calls.push({ data, options });
        coupon = { ...data, id: 'coupon_test' };
        return coupon;
      },
    },
    promotionCodes: {
      list({ code }) {
        if (code) return { data: [...records.values()].filter(row => row.code === code && row.active) };
        return records.values();
      },
      async create(data, options) {
        calls.push({ data, options });
        const row = { ...data, id: 'promo_test', active: true, created: 100, times_redeemed: 0 };
        records.set(row.id, { ...row, promotion: { type: 'coupon', coupon } });
        return row;
      },
      retrieve: async id => records.get(id),
      async update(id, patch) {
        calls.push({ id, patch });
        Object.assign(records.get(id), patch);
        return records.get(id);
      },
    },
  };
  return { calls, catalog, records, stripe };
}

test('Checkout opts in to Stripe entry and complimentary subscriptions only when enabled', () => {
  assert.deepEqual(checkoutPromoOptions(false), {});
  assert.deepEqual(checkoutPromoOptions(true), { allow_promotion_codes: true, payment_method_collection: 'if_required' });
});

test('codes support full discounts, reject invalid plans, limits and sub-minimum charges', () => {
  const valid = change => !validatePromoCode({ ...offer, ...change }, 100);
  assert.ok(valid({ value: 100, duration: 'forever' }));
  assert.ok(valid({ plan: 'bloom', type: 'amount', value: 1900 }));
  assert.ok(valid({ plan: 'bloom', type: 'amount', value: 1850 }));
  assert.ok(valid({ value: 99, expires_at: null, max_redemptions: null }));
  for (const change of [{ plan: 'both' }, { code: 'NO SPACES' }, { type: 'fixed' }, { duration: 'years' },
    { value: -1 }, { value: 1.5 }, { value: 101 }, { plan: 'bloom', value: 98 },
    { type: 'amount', value: 4999 }, { plan: 'bloom', type: 'amount', value: 1901 }, { expires_at: 100 },
    { max_redemptions: 0 }, { max_redemptions: '50' }]) assert.equal(valid(change), false);
});

test('creation uses only the chosen Stripe product and carries server metadata and stable retry keys', async () => {
  const { calls, stripe } = fixture();
  const attempt = () => createPromotion(stripe, { ...offer, applies_to: {}, created_by: 'impostor' }, 'admin', prices);
  const { promotion } = await attempt();
  assert.deepEqual(calls[0].data.applies_to, { products: ['prod_maker'] });
  assert.equal(calls[0].data.percent_off, 25);
  assert.equal(calls[0].data.duration, 'once');
  assert.deepEqual(calls[0].data.metadata, { plan: 'maker', source: 'littleherbplaces', created_by: 'admin', request_id: offer.request_id });
  assert.deepEqual(calls[1].data.promotion, { type: 'coupon', coupon: 'coupon_test' });
  assert.equal(calls[1].data.max_redemptions, 50);
  assert.equal(calls[1].data.expires_at, offer.expires_at);
  assert.equal(promotion.value, 25);
  assert.equal(promotion.metadata, undefined);
  await attempt();
  assert.notEqual(calls[0].options.idempotencyKey, calls[1].options.idempotencyKey);
  assert.deepEqual(calls.slice(0, 2), calls.slice(2));
  await assert.rejects(createPromotion(stripe, { ...offer, plan: 'bloom' }, 'another-admin', prices), /already in use/);
  assert.equal(calls.length, 4);
});

test('Bloom supports a full ongoing dollar discount without expiry or redemption cap', async () => {
  const { calls, stripe } = fixture();
  const { promotion } = await createPromotion(stripe, { ...offer, plan: 'bloom', duration: 'forever',
    type: 'amount', value: 1900, expires_at: null, max_redemptions: null }, 'admin', prices);
  assert.deepEqual(calls[0].data.applies_to, { products: ['prod_bloom'] });
  assert.equal(calls[0].data.currency, 'usd');
  assert.equal(calls[0].data.amount_off, 1900);
  assert.equal(calls[1].data.expires_at, undefined);
  assert.equal(calls[1].data.max_redemptions, undefined);
  assert.equal(promotion.type, 'amount');
  assert.equal(promotion.duration, 'forever');
});

test('invalid requests and misconfigured prices fail before creating coupons', async () => {
  const { calls, catalog, stripe } = fixture();
  await assert.rejects(createPromotion(stripe, { ...offer, request_id: '' }, 'admin', prices));
  await assert.rejects(createPromotion(stripe, { ...offer, value: 0 }, 'admin', prices));
  catalog.price_bloom.product = { id: 'prod_maker' };
  await assert.rejects(createPromotion(stripe, offer, 'admin', prices), /separate Stripe products/);
  catalog.price_maker.active = false;
  await assert.rejects(createPromotion(stripe, offer, 'admin', prices), /Maker price/);
  assert.equal(calls.length, 0);
});

test('list and deactivate exclude foreign and mismatched codes and preserve existing subscriptions', async () => {
  const { calls, records, stripe } = fixture();
  const { promotion } = await createPromotion(stripe, offer, 'admin', prices);
  const item = records.get(promotion.id);
  records.set('promo_other', { ...item, metadata: { ...item.metadata, source: 'other' } });
  records.set('promo_mismatch', { ...item, metadata: { ...item.metadata, plan: 'bloom' } });
  assert.deepEqual(await listPromotions(stripe), { codes: [promotion] });
  for (const id of ['promo_other', 'promo_mismatch', 'invalid']) await assert.rejects(deactivatePromotion(stripe, id));
  assert.equal((await deactivatePromotion(stripe, promotion.id)).promotion.active, false);
  await deactivatePromotion(stripe, promotion.id);
  assert.deepEqual(calls.slice(2), [{ id: promotion.id, patch: { active: false } }]);
});
