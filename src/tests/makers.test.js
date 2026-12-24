import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyMaker, emptyProduct, makerLink, makerMatches, makerPrice, makerSlug, productExcerpt, searchMakers, validateMaker } from '../utilities/makers.js';
import { findMakerSubscription, makerPaymentState, reusableMakerCheckout, validateMakerPrice } from '../../supabase/functions/_shared/makerBilling.js';
import { validateMakerFile, hasMakerSignature, VIDEO_BYTES } from '../../supabase/functions/_shared/makerMedia.js';

const price = { id: 'price_maker', active: true, currency: 'usd', unit_amount: 5000, billing_scheme: 'per_unit',
  recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' } };
const item = { id: 'si_maker', price, quantity: 1, current_period_end: 1900000000 };
const line = { period: { end: item.current_period_end }, pricing: { price_details: { price: price.id } },
  amount: 5000, parent: { subscription_item_details: { subscription_item: item.id } } };
const subscription = { id: 'sub_1', customer: 'cus_1', status: 'active',
  items: { data: [item] }, latest_invoice: { id: 'in_1', status: 'paid', amount_paid: 5000, lines: { data: [line] } } };
const record = { stripe_customer_id: 'cus_1', sync_version: 0 };

test('maker checkout requires a single $50 monthly price and retries only the same offer for the same customer', () => {
  assert.equal(validateMakerPrice(price), price);
  for (const change of [{ active: false }, { unit_amount: 1900 }, { currency: 'eur' }, { recurring: { ...price.recurring, interval: 'year' } }]) {
    assert.throws(() => validateMakerPrice({ ...price, ...change }));
  }
  const session = { customer: 'cus_1', url: 'https://checkout.stripe.com/example', status: 'open', mode: 'subscription', line_items: { data: [item] } };
  const reuse = changes => reusableMakerCheckout({ ...session, ...changes }, 'cus_1', price.id);
  assert.equal(reuse({}).url, session.url);
  for (const change of [{ customer: 'cus_other' }, { mode: 'payment' }, { status: 'complete' }, { line_items: { data: [item, item] } },
    { line_items: { data: [{ ...item, quantity: 2 }] } }, { line_items: { data: [{ price: { id: 'price_bloom' }, quantity: 1 }] } }]) {
    assert.throws(() => reuse(change));
  }
});

test('only a paid invoice for the correct customer and subscription opens a paid term', () => {
  const state = (change, member = record) => makerPaymentState({ ...subscription, ...change }, member, price.id);
  const paid = state({});
  assert.equal(paid.paid_until, new Date(item.current_period_end * 1000).toISOString());
  assert.equal(paid.paid_invoice_id, 'in_1');
  assert.equal(paid.sync_version, 1);
  assert.equal(state({ items: { data: [{ ...item, current_period_end: item.current_period_end + 86400 }] } }).paid_until, paid.paid_until);
  assert.equal(state({ items: { data: [{ ...item, id: 'different' }] } }).paid_until, null);
  assert.equal(state({ cancel_at: item.current_period_end }).cancel_at_period_end, true);
  assert.throws(() => state({ customer: 'other' }), /mismatch/);
  for (const change of [{ latest_invoice: null }, { latest_invoice: { status: 'paid', amount_paid: 0 } },
    { latest_invoice: { status: 'open' } }, { status: 'incomplete' }, { status: 'past_due' }, { status: 'canceled' },
    { items: { data: [{ ...item, quantity: 2 }] } }, { items: { data: [item, item] } }, { pause_collection: {} },
    { items: { data: [{ ...item, price: { id: 'price_bloom' } }] } }]) {
    assert.equal(state(change).paid_until, null);
  }
  assert.equal(state({ latest_invoice: null }, { ...record, ...paid }).paid_until, paid.paid_until);
  assert.equal(state({ latest_invoice: null, id: 'sub_new' }, { ...record, ...paid }).paid_until, null);
});

test('maker reconciliation finds current membership across pages and refuses conflicting subscriptions', async () => {
  const old = { ...subscription, id: 'old', status: 'canceled', created: 1 };
  const find = rows => findMakerSubscription({ subscriptions: { async *list() { yield* rows; } } }, 'cus_1');
  assert.equal(await find([old, subscription]), subscription);
  assert.equal((await find([old, { ...old, id: 'later', created: 2 }])).id, 'later');
  assert.equal(await find([]), undefined);
  await assert.rejects(() => find([subscription, subscription]), /Multiple/);
});

test('maker and product forms accept incomplete drafts and enforce links, slugs, media and USD prices before publication', () => {
  assert.equal(validateMaker(emptyMaker()), '');
  assert.ok(validateMaker(emptyMaker(), true));
  assert.equal(makerSlug('L’été & Tea'), 'l-ete-tea');
  assert.equal(makerPrice('12.5'), '$12.50');
  assert.equal(makerPrice('12.555'), '');
  for (const url of ['javascript:alert(1)', 'http://shop.example', 'https://label@shop.example', 'https://localhost']) assert.equal(makerLink(url), '');
  const product = { ...emptyProduct(), name: 'Tea', description: 'Whole leaves', slug: 'tea', price: '13', buy_url: 'https://shop.example/tea' };
  const maker = { ...emptyMaker(), name: 'Herbs', slug: 'herbs', description: 'Scented blends', products: [product] };
  assert.equal(validateMaker(maker, true), '');
  assert.deepEqual(searchMakers([maker], 'héRbs leaves'), [maker]);
  assert.deepEqual(searchMakers([{ ...maker, products: [] }], 'leaves'), []);
  assert.ok(validateMaker({ ...maker, products: [product, product] }, true));
  assert.ok(validateMaker({ ...maker, products: Array(21).fill(product) }));
  for (const change of [{ images: Array(6).fill({ url: 'img' }) }, { video: ['a', 'b'] }, { price: '1.345' }, { buy_url: '' }]) {
    assert.ok(validateMaker({ ...maker, products: [{ ...product, ...change }] }, true));
  }
});

test('maker search groups matching products, prioritizes titles and retains accent-insensitive excerpts', () => {
  const tea = { name: 'Evening tea', description: 'Chamomile and lavénder.' };
  const salt = { name: 'Lavender bath salts', description: 'Mineral salts.' };
  const maker = { ...emptyMaker(), name: 'Moss & Fern', products: [tea, salt] };
  assert.deepEqual(makerMatches([maker], 'fern lavender'), [{ maker, matches: [salt, tea] }]);
  assert.deepEqual(makerMatches([maker], 'moss'), [{ maker, matches: [] }]);
  assert.deepEqual(makerMatches([maker], 'mineral chamomile'), []);
  assert.deepEqual(maker.products, [tea, salt]);
  assert.deepEqual(productExcerpt(tea.description, 'FERN LAVENDER'), { before: 'Chamomile and ', match: 'lavénder', after: '.' });
  assert.equal(productExcerpt('steep '.repeat(80) + '🌿 échinacea blossoms', 'echinacea').match, 'échinacea');
});

test('maker uploads check file size, intended use, and image and video signatures', () => {
  const mp4 = new TextEncoder().encode('0000ftypisom');
  assert.equal(hasMakerSignature(mp4, 'video/mp4'), true);
  assert.equal(hasMakerSignature(mp4, 'image/jpeg'), false);
  assert.equal(hasMakerSignature(Uint8Array.of(255, 216, 255), 'image/jpeg'), true);
  assert.equal(hasMakerSignature(Uint8Array.of(26,69,223,163,0,0,0,0,119,101,98,109), 'video/webm'), true);
  assert.equal(hasMakerSignature(new TextEncoder().encode('<html>wrong</html>'), 'video/webm'), false);
  const file = { type: 'video/mp4', size: VIDEO_BYTES };
  assert.doesNotThrow(() => validateMakerFile(file, 'video'));
  assert.throws(() => validateMakerFile({ ...file, size: VIDEO_BYTES + 1 }, 'video'));
  assert.throws(() => validateMakerFile(file, 'image'));
  assert.throws(() => validateMakerFile({ type: 'image/png', size: 11 * 1024 * 1024 }, 'image'));
});
