import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Helmet } from 'react-helmet';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { makerOffer } from '../../../supabase/functions/_shared/makerBilling.js';
import { getMakerMembership, getMyMaker, makerAction, unpublishMyMaker } from '../../utilities/makerApi';
import { makerCheckoutEnabled, makerCheckoutNotice, makerSalesPath } from '../../utilities/makerPlan';
import { promoCodesEnabled } from '../../utilities/promoCodesApi';
import { openBillingUrl } from '../../utilities/managementApi';
import Icon from '../../components/Icons/Icon';
import MakerEditor from './MakerEditor';
import styles from './membership.module.scss';

function Membership({ billing }) {
  const [membership, setMembership] = useState(null);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState(billing === 'canceled' ? 'Checkout was canceled.' : '');

  useEffect(() => {
    let current = true;
    const load = async () => {
      setBusy(true);
      setError('');
      let syncError;
      if (billing === 'returned' || attempt) {
        try { await makerAction('sync-billing'); }
        catch (failure) { syncError = failure.message; }
      }
      const next = await getMakerMembership();
      const published = !next.active && next.has_customer ? await getMyMaker() : null;
      if (!current) return;
      setMembership(next);
      setProfile(published);
      if (syncError) setError(syncError);
      setBusy(false);
    };
    load().catch(failure => { if (current) { setError(failure.message); setBusy(false); } });
    return () => { current = false; };
  }, [billing, attempt]);

  const action = async name => {
    if (name === 'unpublish' && !window.confirm('Remove your maker profile from the directory? Your saved draft will remain.')) return;
    setBusy(true);
    setError('');
    try {
      if (name === 'unpublish') {
        await unpublishMyMaker(profile.version);
        setProfile(null);
        setNotice('Profile unpublished.');
      } else openBillingUrl((await makerAction(name)).url);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  };

  const refresh = <button className={styles.text} disabled={busy} onClick={() => setAttempt(value => value + 1)}>Refresh Billing Status</button>;
  const portal = membership?.has_customer && <button className={styles.text} disabled={busy} onClick={() => action('portal')}>Manage Billing</button>;
  const message = error ? <p role="alert" className={styles.error}>{error}</p> : notice && <p role="status">{notice}</p>;
  if (!membership) return <div className={styles.loading}>{error ? <>{message}{refresh}</> : <p role="status">Checking your maker membership…</p>}</div>;
  if (membership.active) return <MakerEditor membership={
    <aside className={styles.bar} aria-label="Maker membership">
      <strong>{promoCodesEnabled ? 'Maker membership' : `Maker · ${makerOffer.label}`}</strong>
      <span>{membership.cancel_at_period_end ? 'Access ends' : promoCodesEnabled ? 'Active through' : 'Paid through'} {new Date(membership.paid_until).toLocaleDateString('en-US', { dateStyle: 'medium' })}</span>
      {portal}{refresh}{message}
    </aside>
  } />;
  const canStart = ['none', 'incomplete_expired', 'canceled'].includes(membership.status);
  return <div className={styles.intro}>
    <div>
      <Icon name="craft" size={65} />
      <h1>Give your craft a home.</h1>
      <p>Sell online without a storefront? Introduce your business in the <Link to="/makers">Makers Directory</Link> and send shoppers straight to your own shop.</p>
      <ul>
        <li>A profile with your story, logo and banner</li>
        <li>Up to 20 products, each with five photos and a video</li>
        <li>Individual product pages with prices, shop links and editable search previews</li>
      </ul>
    </div>
    <section aria-labelledby="maker-membership">
      <h2 id="maker-membership">Maker membership</h2>
      <p className={styles.price}>{makerOffer.label} <small>USD, plus applicable tax</small></p>
      <p>{promoCodesEnabled ? 'Your subscription includes one maker profile.' : 'Payment unlocks one maker profile.'} Edit, preview and publish it yourself. Your membership renews monthly until you cancel.</p>
      <p>When your membership ends, your published profile stays visible. Editing pauses and products are hidden until renewal.</p>
      {!makerCheckoutEnabled && canStart && <p className={styles.promo}><strong>{makerCheckoutNotice}</strong></p>}
      {makerCheckoutEnabled && promoCodesEnabled && canStart && <p className={styles.promo}><strong>Have a Maker promo code?</strong> Enter it in Stripe Checkout to see your total before subscribing.</p>}
      {profile?.published_slug && <div className={styles.tools}><Link to={`/makers/${profile.published_slug}`}>View Profile</Link>
        <button className={styles.text} disabled={busy} onClick={() => action('unpublish')}>Unpublish</button></div>}
      <p><Link to="/membership-terms">Membership Terms</Link> · <Link to="/privacy">Privacy</Link></p>
      {message}
      {billing === 'returned' && !error && <p role="status">Payment confirmation can take a moment. Refresh your status before starting another checkout.</p>}
      {!canStart && <p>Check your existing subscription in billing to restore access.</p>}
      {makerCheckoutEnabled && canStart && <button className="button" disabled={busy} onClick={() => action('checkout')}>Subscribe for {makerOffer.label}</button>}
      {(makerCheckoutEnabled || membership.has_customer) && <div className={styles.tools}>{portal}{refresh}</div>}
    </section>
  </div>;
}
Membership.propTypes = { billing: PropTypes.string };

export default function MyMaker() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const billing = params.get('billing');
  if (!loading && !user) {
    const state = ['returned', 'canceled'].includes(billing) ? { makerBilling: billing } : null;
    return <Navigate to={makerSalesPath} replace state={state} />;
  }
  return <main id="main-content">
    <Helmet><title>My Maker Profile | Little Herb Places</title><meta name="robots" content="noindex,nofollow" /></Helmet>
    {loading ? <p className="route-loading" role="status">Loading your account…</p>
      : !user.email_confirmed_at ? <p className={styles.loading}>Confirm your email to start a maker membership.</p>
        : <Membership key={user.id} billing={billing} />}
  </main>;
}
