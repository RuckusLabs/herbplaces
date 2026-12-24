import { makerAccount } from './makerAccount.js';

export async function promoCodes(page, { admin = true } = {}) {
  await makerAccount(page, { admin });
  const now = Math.floor(Date.now() / 1000);
  const day = 86400;
  const codes = [
    { id: 'promo_moss', plan: 'maker', code: 'MOSS20', type: 'percent', value: 20, duration: 'once', active: true, created: now - 7 * day, expires_at: now + 30 * day, max_redemptions: 50, times_redeemed: 12 },
    { id: 'promo_herb', plan: 'bloom', code: 'HERB10', type: 'amount', value: 1000, duration: 'once', active: true, created: now - 12 * day, expires_at: null, max_redemptions: null, times_redeemed: 8 },
    { id: 'promo_grow', plan: 'maker', code: 'GROW15', type: 'percent', value: 15, duration: 'forever', active: true, created: now - 45 * day, expires_at: null, max_redemptions: 25, times_redeemed: 19 },
    { id: 'promo_seed', plan: 'bloom', code: 'SEED25', type: 'percent', value: 25, duration: 'once', active: false, created: now - 90 * day, expires_at: now - 10 * day, max_redemptions: 100, times_redeemed: 41 },
  ];
  const state = { codes, calls: [], fail: '' };
  await page.route('**/functions/v1/admin-promo-codes', route => {
    const request = route.request().postDataJSON();
    state.calls.push(request);
    const { action, request_id, ...params } = request;
    if (state.fail === action) return route.fulfill({ status: 400, json: { error: 'Unable to complete this action.' } });
    if (action === 'list') return route.fulfill({ json: { codes } });
    if (action === 'create') {
      const promotion = { ...params, id: 'promo_' + request_id, active: true, created: now, times_redeemed: 0 };
      codes.unshift(promotion);
      return route.fulfill({ json: { promotion } });
    }
    if (action === 'deactivate') {
      const promotion = codes.find(item => item.id === params.id);
      promotion.active = false;
      return route.fulfill({ json: { promotion } });
    }
    return route.fulfill({ status: 400, json: { error: 'Unexpected action.' } });
  });
  return state;
}
