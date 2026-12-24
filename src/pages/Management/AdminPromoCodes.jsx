import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useManagement } from '../../contexts/ManagementContext';
import { promoCodeAction } from '../../utilities/promoCodesApi';
import { membershipPrices, validatePromoCode } from '../../../supabase/functions/_shared/promoCodes.js';
import Icon from '../../components/Icons/Icon';
import Modal from '../../components/Modal/Modal';
import styles from './promoCodes.module.scss';

const plans = { maker: { name: 'Maker', price: membershipPrices.maker }, bloom: { name: 'Bloom', price: membershipPrices.bloom } };
const fresh = () => ({ code: '', plan: 'maker', type: 'percent', value: '', duration: 'once', expires: '', limit: '', request_id: crypto.randomUUID() });
const usd = cents => '$' + (cents / 100).toFixed(cents % 100 ? 2 : 0);
const formatDate = seconds => new Date(seconds * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const discount = item => (item.type === 'percent' ? item.value + '%' : usd(item.value)) + ' off';
function statusOf(item) {
  if (item.expires_at && item.expires_at <= Date.now() / 1000) return 'Expired';
  if (item.max_redemptions && item.times_redeemed >= item.max_redemptions) return 'Fully used';
  return item.active ? 'Active' : 'Inactive';
}

function offerFrom(draft) {
  const { code, plan, type, duration, value, expires, limit, request_id } = draft;
  const valid = type === 'percent' ? /^\d+$/.test(value) : /^\d+(?:\.\d{1,2})?$/.test(value);
  return {
    code: code.trim().toUpperCase(), plan, type, duration, request_id,
    value: valid ? Math.round(Number(value) * (type === 'percent' ? 1 : 100)) : 0,
    expires_at: expires ? Date.parse(expires + 'T23:59:59Z') / 1000 : null,
    max_redemptions: limit ? (/^\d+$/.test(limit) ? Number(limit) : 0) : null,
  };
}

function CreateCode({ onCreated, disabled, busy, setBusy }) {
  const [draft, setDraft] = useState(fresh);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const offer = offerFrom(draft);
  const { price, name } = plans[offer.plan];
  const due = price - (offer.type === 'percent' ? Math.round(price * offer.value / 100) : offer.value);
  const once = offer.duration === 'once';
  const change = event => {
    const { name: field, value } = event.target;
    setError('');
    setDraft({ ...draft, [field]: field === 'code' ? value.toUpperCase() : value, request_id: crypto.randomUUID() });
  };
  const create = async () => {
    const issue = validatePromoCode(offer);
    if (issue) { setConfirm(false); setError(issue); return; }
    if (due === 0 && !once && !confirm) { setConfirm(true); return; }
    setError(''); setBusy(true);
    try {
      const { promotion } = await promoCodeAction('create', offer);
      setDraft(fresh());
      onCreated(promotion);
    } catch (failure) {
      // Keep the draft's idempotency key on retry, including after a lost response.
      setError(failure.message);
    } finally { setBusy(false); setConfirm(false); }
  };
  return <section className={styles.creator} aria-labelledby="create-heading">
    <h2 id="create-heading">Create a code</h2>
    <form noValidate onSubmit={event => { event.preventDefault(); create(); }}>
      <fieldset disabled={busy || disabled}>
        <label>Membership
          <select name="plan" value={draft.plan} onChange={change}>
            {Object.entries(plans).map(([key, plan]) => <option key={key} value={key}>{plan.name} · {usd(plan.price)}/month</option>)}
          </select>
        </label>
        <label>Promo code
          <input name="code" value={draft.code} placeholder="e.g. GARDEN25" autoComplete="off" maxLength={32} spellCheck={false} onChange={change} aria-describedby="code-hint" />
        </label>
        <p id="code-hint" className={styles.hint}>Use 3–32 letters and numbers.</p>
        <div className={styles.row}>
          <label>Discount type
            <select name="type" value={draft.type} onChange={change}>
              <option value="percent">Percentage</option><option value="amount">USD amount</option>
            </select>
          </label>
          <label>Discount value
            <span className={styles.suffix}><input name="value" aria-label="Discount value" inputMode={draft.type === 'percent' ? 'numeric' : 'decimal'} placeholder={draft.type === 'percent' ? '20' : '10.00'} value={draft.value} onChange={change} />
              <span aria-hidden="true">{draft.type === 'percent' ? '%' : 'USD'}</span></span>
          </label>
        </div>
        <label>Apply discount to
          <select name="duration" value={draft.duration} onChange={change}>
            <option value="once">First invoice only</option><option value="forever">Every invoice</option>
          </select>
        </label>
        <div className={styles.row}>
          <label>Redemption limit<input name="limit" inputMode="numeric" value={draft.limit} onChange={change} placeholder="Unlimited" /></label>
          <label>Expiration date<input type="date" name="expires" value={draft.expires} onChange={change} /></label>
        </div>
        <p className={styles.hint}>Both optional. Codes expire at the end of the selected day in UTC.</p>
        <div className={styles.preview} aria-live="polite">
          <span>{name} · {once ? 'First invoice' : 'Every invoice'}</span>
          {offer.value > 0 && due >= 0 && (due === 0 || due >= 50)
            ? <strong><s>{usd(price)}</s> {usd(due)}</strong>
            : <strong>{usd(price)}</strong>}
          <p>{once && offer.value > 0 && due >= 0 ? `Then ${usd(price)}/month. ` : ''}Before applicable tax.</p>
        </div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button className="button" type="submit">{busy ? 'Creating…' : 'Create Promo Code'}</button>
      </fieldset>
    </form>
    <Modal open={confirm} onClose={() => !busy && setConfirm(false)} labelledBy="free-heading" closeLabel="Close confirmation">
      <h2 className={styles.modalTitle} id="free-heading">Offer a free membership?</h2>
      <p className={styles.modalText}>Anyone who redeems <strong>{offer.code}</strong> will pay $0 for every {name} invoice at the current price. Deactivating the code later only stops new redemptions.</p>
      <div className={styles.modalActions}>
        <button className={styles.text} disabled={busy} onClick={() => setConfirm(false)}>Cancel</button>
        <button className="button" disabled={busy} onClick={create}>{busy ? 'Creating…' : 'Confirm Free Membership'}</button>
      </div>
    </Modal>
  </section>;
}
CreateCode.propTypes = {
  onCreated: PropTypes.func.isRequired, disabled: PropTypes.bool.isRequired,
  busy: PropTypes.bool.isRequired, setBusy: PropTypes.func.isRequired,
};

function Codes() {
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [plan, setPlan] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deactivateError, setDeactivateError] = useState('');

  useEffect(() => {
    let current = true;
    setLoading(true); setError('');
    promoCodeAction('list').then(({ codes }) => { if (current) setCodes(codes); })
      .catch(failure => { if (current) setError(failure.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [refresh]);

  const created = item => {
    setCodes(rows => [item, ...rows.filter(row => row.id !== item.id)]);
    setFilter(''); setPlan(''); setSearch('');
    setNotice(`${item.code} is ready for ${plans[item.plan].name} checkout.`);
  };
  const deactivate = async () => {
    setBusy(true); setDeactivateError('');
    try {
      const { promotion } = await promoCodeAction('deactivate', { id: selected.id });
      setCodes(rows => rows.map(row => row.id === promotion.id ? promotion : row));
      setNotice(`${promotion.code} has been deactivated.`);
      setSelected(null);
    } catch (failure) { setDeactivateError(failure.message); }
    finally { setBusy(false); }
  };
  const copy = async code => {
    try { await navigator.clipboard.writeText(code); setNotice(`${code} copied.`); }
    catch { setNotice('Select the code and copy it manually.'); }
  };
  const matching = codes.filter(item => (!filter || (statusOf(item) === 'Active' ? 'active' : 'inactive') === filter)
    && (!plan || item.plan === plan) && item.code.toUpperCase().includes(search.trim().toUpperCase()));
  return <div className={styles.layout}>
    <CreateCode onCreated={created} disabled={loading || busy} busy={creating} setBusy={setCreating} />
    <section aria-labelledby="codes-heading">
      <div className={styles.bar}>
        <h2 id="codes-heading">Your codes</h2>
        <button className={styles.text} disabled={loading || creating || busy} onClick={() => { setNotice(''); setRefresh(n => n + 1); }}>Refresh</button>
      </div>
      <div className={styles.filters}>
        <label><Icon name="search" size={19} /><input type="search" aria-label="Search promo codes" placeholder="Search codes" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <select aria-label="Filter by membership" value={plan} onChange={event => setPlan(event.target.value)}>
          <option value="">All plans</option><option value="maker">Maker</option><option value="bloom">Bloom</option>
        </select>
        <select aria-label="Filter by status" value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
        </select>
      </div>
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      {error && <p role="alert" className={styles.error}>{error} Refresh to try again.</p>}
      {loading ? <p role="status">Loading promo codes…</p> : <>
        {!matching.length && !error && <p className={styles.empty} role="status">{!codes.length ? 'Your first promo code will appear here.' : 'No codes match these filters.'}</p>}
        {matching.map(item => {
          const status = statusOf(item);
          return <article key={item.id} className={styles.code} aria-label={item.code}>
            <div className={styles.bar}>
              <h3>{item.code}</h3>
              <span className={status === 'Active' ? styles.active : styles.inactive}>{status}</span>
            </div>
            <p>{plans[item.plan].name} · {discount(item)} {item.duration === 'once' ? 'the first invoice' : 'every invoice'}</p>
            <div className={styles.bar}>
              <p className={styles.detail}>{item.times_redeemed}{item.max_redemptions && ` of ${item.max_redemptions}`} {item.times_redeemed === 1 && !item.max_redemptions ? 'use' : 'uses'} · {item.expires_at ? `${status === 'Expired' ? 'Expired' : 'Expires'} ${formatDate(item.expires_at)}` : 'No expiration'}</p>
              {status === 'Active' && <div className={styles.actions}>
                <button className={styles.text} aria-label={`Copy ${item.code}`} onClick={() => copy(item.code)}>Copy Code</button>
                <button className={styles.text} disabled={creating} aria-label={`Deactivate ${item.code}`} onClick={() => { setDeactivateError(''); setSelected(item); }}>Deactivate</button>
              </div>}
            </div>
          </article>;
        })}
      </>}
    </section>
    <Modal open={!!selected} onClose={() => !busy && setSelected(null)} labelledBy="deactivate-heading" closeLabel="Close confirmation">
      <h2 className={styles.modalTitle} id="deactivate-heading">Deactivate {selected?.code}?</h2>
      <p className={styles.modalText}>New customers will no longer be able to redeem this code. Existing discounts will continue.</p>
      {deactivateError && <p role="alert" className={styles.error}>{deactivateError}</p>}
      <div className={styles.modalActions}>
        <button className={styles.text} disabled={busy} onClick={() => setSelected(null)}>Cancel</button>
        <button className="button" disabled={busy} onClick={deactivate}>{busy ? 'Deactivating…' : 'Deactivate Code'}</button>
      </div>
    </Modal>
  </div>;
}

export default function AdminPromoCodes() {
  const { user, loading } = useAuth();
  const management = useManagement();
  return <main id="main-content" className={styles.page}>
    <Helmet><title>Promo codes | Admin | Little Herb Places</title><meta name="robots" content="noindex,nofollow" /></Helmet>
    <Link to="/admin">← Directory Admin</Link>
    <h1>Promo codes</h1>
    {user && management.is_admin ? <>
      <p>Offer a discount on a Maker or Bloom membership. Customers redeem their code at checkout.</p>
      <Codes key={user.id} />
    </> : loading || management.loading ? <p role="status">Checking admin access…</p>
      : <p role="alert">Administrator access is required. {!user && <Link to="/login?next=%2Fadmin%2Fpromo-codes">Sign In</Link>}</p>}
  </main>;
}
