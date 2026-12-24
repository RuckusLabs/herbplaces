import { membershipPrices, validatePromoCode } from '../supabase/functions/_shared/promoCodes.js';
import './billing.css';

const codesKey = 'lhp:demo:promo-codes';
const membershipKey = role => 'lhp:demo:checkout:' + role;
const now = () => Math.floor(Date.now() / 1000);
const usd = cents => '$' + (cents / 100).toFixed(cents % 100 ? 2 : 0);
const makerPrice = membershipPrices.maker;
const success = data => ({ data, error: null });
const failure = message => ({ data: null, error: { message, context: { json: async () => ({ error: message }) } } });

function loadCodes() {
  const saved = localStorage.getItem(codesKey);
  if (saved) return JSON.parse(saved);
  const common = { type: 'percent', active: true, created: now(), times_redeemed: 0, max_redemptions: null, expires_at: null };
  const codes = [
    { ...common, id: 'promo_maker100', code: 'MAKER100', plan: 'maker', value: 100, duration: 'forever' },
    { ...common, id: 'promo_bloom25', code: 'BLOOM25', plan: 'bloom', value: 25, duration: 'once' },
  ];
  localStorage.setItem(codesKey, JSON.stringify(codes));
  return codes;
}

function available(item) {
  return item?.active && (!item.expires_at || item.expires_at > now())
    && (!item.max_redemptions || item.times_redeemed < item.max_redemptions);
}

function manageCodes(body) {
  const codes = loadCodes();
  if (body.action === 'list') return success({ codes });
  let promotion;
  if (body.action === 'create') {
    const issue = validatePromoCode(body);
    if (issue) return failure(issue);
    const { code, plan, type, value, duration, expires_at, max_redemptions, request_id } = body;
    const existing = request_id && codes.find(row => row.request_id === request_id);
    if (existing) return success({ promotion: existing });
    if (codes.some(item => item.code === code && available(item))) return failure('This code is already in use. Choose another code.');
    promotion = {
      code, plan, type, value, duration, expires_at, max_redemptions, request_id,
      id: 'promo_' + crypto.randomUUID(), active: true, created: now(), times_redeemed: 0,
    };
    codes.unshift(promotion);
  } else if (body.action === 'deactivate') {
    promotion = codes.find(item => item.id === body.id);
    if (!promotion) return failure('This demo code could not be found.');
    promotion.active = false;
  } else return failure('This action is unavailable in the demo.');
  localStorage.setItem(codesKey, JSON.stringify(codes));
  return success({ promotion });
}

function discount(item) {
  if (!item) return 0;
  return item.type === 'percent' ? Math.round(makerPrice * item.value / 100) : item.value;
}

// Completing a change navigates locally and never resolves to a Stripe URL.
// Dismissing the dialog releases the caller's busy state without a page reload.
function showBilling(checkout, role, setMembership) {
  const saved = JSON.parse(localStorage.getItem(membershipKey(role)) || 'null');
  const active = saved?.active ?? (role === 'maker');
  const example = checkout && loadCodes().some(code => code.code === 'MAKER100' && available(code) && code.plan === 'maker');
  const dialog = document.createElement('dialog');
  dialog.className = 'demo-billing';
  dialog.setAttribute('aria-labelledby', 'demo-billing-title');
  dialog.setAttribute('aria-describedby', 'demo-billing-notice');
  // Only static copy is inserted here. All stored and entered values use textContent.
  dialog.innerHTML = `
    <header>
      <button type="button" data-close aria-label="Close Billing">×</button>
      <p>Local demo · ${checkout ? 'Checkout' : 'Manage billing'}</p>
      <h2 id="demo-billing-title">Maker membership</h2>
      <p id="demo-billing-notice">This preview runs in your browser. No payment will be taken.</p>
    </header>
    <section>
      <div class="demo-billing-row"><span>Monthly plan</span><strong>${usd(makerPrice)} USD</strong></div>
      ${checkout ? `<form>
        <label for="demo-promo">Promo code</label>
        <div><input id="demo-promo" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32" aria-describedby="demo-promo-status"><button type="submit">Apply</button></div>
        <p id="demo-promo-status" role="status">${example ? 'Try MAKER100 to preview a free membership.' : 'Enter a Maker code from the demo admin page.'}</p>
      </form>` : ''}
      <div aria-live="polite">
        <div class="demo-billing-row" data-discount hidden><span></span><strong></strong></div>
        <div class="demo-billing-row" data-total><span>${checkout ? 'Demo total' : 'Next renewal'}</span><strong></strong></div>
        <p data-renewal></p>
      </div>
      <p role="alert"></p>
      <div class="demo-billing-actions">
        <button type="button" data-primary autofocus></button>
        <button type="button" data-secondary></button>
      </div>
    </section>`;
  const find = selector => dialog.querySelector(selector);
  const alert = find('[role="alert"]');
  const primary = find('[data-primary]');
  const secondary = find('[data-secondary]');
  const input = find('input');
  const promoButton = find('form button');
  const status = find('#demo-promo-status');
  const renewal = find('[data-renewal]');
  const row = find('[data-discount]');
  let applied = checkout || !active ? null : saved?.promotion;
  let confirming = false;
  let busy = false;
  function update() {
    const amount = discount(applied);
    const next = makerPrice - (applied?.duration === 'forever' ? amount : 0);
    row.hidden = !amount || (!checkout && applied.duration === 'once');
    row.firstElementChild.textContent = applied?.code || '';
    row.lastElementChild.textContent = '−' + usd(amount);
    find('[data-total] strong').textContent = checkout || active ? usd(checkout ? makerPrice - amount : next) + ' USD' : 'Canceled';
    renewal.textContent = checkout || active
      ? `Renews at ${usd(next)} per month before applicable tax. Cancel anytime.`
      : 'Your demo membership has ended. Your saved draft is still available when you rejoin.';
    if (checkout) {
      input.readOnly = !!applied;
      promoButton.textContent = applied ? 'Remove' : 'Apply';
      if (applied) status.textContent = 'Applied to ' + (applied.duration === 'once' ? 'the first invoice only.' : 'every invoice.');
    }
    primary.textContent = checkout ? 'Complete Demo Checkout' : active ? 'Keep Membership' : 'Back to My Profile';
    secondary.textContent = checkout ? 'Cancel Checkout' : 'Cancel Membership';
    secondary.hidden = !checkout && !active;
  }
  function apply() {
    alert.textContent = '';
    const value = input.value.trim().toUpperCase();
    const match = loadCodes().find(item => item.code === value);
    input.value = value;
    if (!available(match) || match.plan !== 'maker') {
      input.setAttribute('aria-invalid', 'true');
      status.textContent = '';
      alert.textContent = match?.plan === 'bloom' ? 'This code is for Bloom. Enter a Maker code.' : 'That code is unavailable. Check the code or try another.';
      input.focus();
      return;
    }
    input.removeAttribute('aria-invalid');
    applied = match;
    update();
  }
  find('form')?.addEventListener('submit', event => {
    event.preventDefault();
    if (busy) return;
    if (applied) {
      applied = null;
      input.value = '';
      status.textContent = 'Promo code removed.';
      update();
      input.focus();
    } else apply();
  });

  async function changeMembership() {
    if (busy) return;
    if (checkout && !applied && input.value.trim()) {
      apply(); // Let the visitor review the adjusted total before completing.
      return;
    }
    busy = true;
    const previous = localStorage.getItem(membershipKey(role));
    const codes = loadCodes();
    const original = JSON.stringify(codes);
    try {
      if (checkout && applied) {
        const code = codes.find(item => item.id === applied.id);
        if (!available(code)) {
          applied = null;
          update();
          status.textContent = '';
          alert.textContent = 'The code is no longer available. Remove it or enter another code.';
          input.focus();
          return;
        }
        code.times_redeemed += 1;
        localStorage.setItem(codesKey, JSON.stringify(codes));
      }
      // Store a copy of the redeemed offer so deactivation affects only new checkouts.
      localStorage.setItem(membershipKey(role), JSON.stringify({ active: checkout, promotion: checkout ? applied : null }));
      await setMembership(checkout);
      window.location.assign('/my-maker');
    } catch {
      if (checkout && applied) localStorage.setItem(codesKey, original);
      if (previous) localStorage.setItem(membershipKey(role), previous);
      else localStorage.removeItem(membershipKey(role));
      alert.textContent = 'Couldn’t save the demo membership. Check your browser storage and try again.';
    } finally { busy = false; }
  }

  return new Promise(resolve => {
    function dismiss() {
      if (busy) return;
      dialog.close();
      dialog.remove();
      // makerAction treats any error as an aborted redirect. No alert is
      // necessary for deliberate dismissal.
      resolve(failure(''));
    }
    primary.onclick = checkout ? changeMembership : dismiss;
    secondary.onclick = () => {
      if (checkout) return dismiss();
      if (confirming) return changeMembership();
      confirming = true;
      renewal.textContent = 'Cancel and skip to the end of this demo billing period? Your profile will stay visible. Editing will pause and products will be hidden until you rejoin.';
      secondary.textContent = 'Confirm Cancellation';
      primary.focus();
    };
    find('[data-close]').onclick = dismiss;
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    update();
    document.body.append(dialog);
    dialog.showModal();
  });
}

export async function handleBilling(name, body, { role, setMembership }) {
  try {
    if (name === 'admin-promo-codes') {
      return role === 'admin' ? manageCodes(body) : failure('Switch to the demo admin account to manage promo codes.');
    }
    if (name === 'maker-management') {
      if (body.action === 'sync-billing') return success({ synced: true });
      if (body.action === 'checkout' || body.action === 'portal') return showBilling(body.action === 'checkout', role, setMembership);
    }
    return failure('This action is unavailable in the demo.');
  } catch {
    return failure('Couldn’t load local demo billing. Check your browser storage and try again.');
  }
}
