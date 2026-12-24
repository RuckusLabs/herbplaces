import { makersEnabled } from '../../utilities/makers';
import { makerAccountPath, makerCheckoutEnabled, makerSalesPath } from '../../utilities/makerPlan';
import { getMakerMembership } from '../../utilities/makerApi';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import PropTypes from 'prop-types';
import styles from './nav.module.scss';
import Logo from '../../assets/little-herb-places-logo.svg?react';
import Icon from '../Icons/Icon';
import { passwordlessEnabled } from '../../utilities/authFeatures';
import { growthEnabled } from '../../utilities/growthApi';
import { useAuth } from '../../contexts/AuthContext';
import { useManagement } from '../../contexts/ManagementContext';

function PlanLinks() {
  if (!makersEnabled) return <NavLink to="/the-little-garden">Business Plans &amp; Pricing</NavLink>;
  return <div className={styles.plans} role="group" aria-label="Business memberships">
    <NavLink end to="/the-little-garden" className={styles.compare} aria-label="Business Plans & Pricing">
      Business Plans <Icon name="line-arr" size={17} />
    </NavLink>
    <NavLink to="/the-little-garden/bloom" className={styles.plan} aria-label="Bloom Plan">
      <Icon name="line-shop" size={18} /><span>Bloom<small>For Places</small></span>
    </NavLink>
    <NavLink to={makerSalesPath} className={styles.plan} aria-label="Maker Plan">
      <Icon name="line-bag" size={18} /><span>Maker<small>For Online Sellers</small></span>
    </NavLink>
  </div>;
}

function MakerLink() {
  const [membership, setMembership] = useState(null);
  useEffect(() => {
    let current = true;
    getMakerMembership().then(value => { if (current) setMembership(value); }).catch(() => {});
    return () => { current = false; };
  }, []);
  const join = membership && !membership.active && !membership.has_customer;
  const label = !membership ? 'My Maker Profile' : membership.active ? 'Manage Maker Profile'
    : !makerCheckoutEnabled ? 'Maker Membership' : join ? 'Become a Maker' : 'Renew Maker Membership';
  return <NavLink className={styles.accountSettings} to="/my-maker">
    <Icon name="line-bag" size={23} />{label}
  </NavLink>;
}

export default function Nav({ variant, className = '', minimal = false }) {
  const { user, signOut } = useAuth();
  const { is_admin: isAdmin, hasOwnerActivity } = useManagement();
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const account = useRef(null);
  const accountButton = useRef(null);
  const menuButton = useRef(null);
  const accountId = useId();
  const accountName = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'Your account';
  const { pathname, state } = useLocation();
  useEffect(() => { setOpen(false); setAccountOpen(false); setLogoutError(''); }, [pathname, user?.id]);
  useEffect(() => {
    const escape = event => {
      if (event.key !== 'Escape') return;
      if (accountOpen) { setAccountOpen(false); accountButton.current?.focus(); }
      else if (open) { setOpen(false); menuButton.current?.focus(); }
    };
    const outside = event => { if (!account.current?.contains(event.target)) setAccountOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('keydown', escape); document.removeEventListener('pointerdown', outside); };
  }, [accountOpen, open]);
  const logout = async () => {
    setSigningOut(true); setLogoutError('');
    try {
      const result = await signOut();
      if (result?.error) throw result.error;
      setAccountOpen(false); setOpen(false);
    } catch { setLogoutError('Unable to sign out. Please try again.'); }
    finally { setSigningOut(false); }
  };
  if (minimal) return <><a className="skip-link" href="#main-content">Skip to Content</a><nav className={styles.nav} aria-label="Setup navigation"><Link to="/" className={styles.brand} aria-label="Little Herb Places Home"><Logo aria-hidden="true" focusable="false" /></Link><Link className={styles.minimalHelp} to="/help">Need a Hand?</Link></nav></>;
  const saved = <NavLink className={styles.saved} to="/favorites" aria-label={user ? 'Liked Places' : 'Saved Places'}>
    <Icon name={makersEnabled ? 'line-heart' : 'heart'} size={makersEnabled ? 20 : 30} />
    <span>{makersEnabled ? 'Saved' : user ? 'Liked Places' : 'Saved Places'}</span>
  </NavLink>;
  const loginPath = makersEnabled && pathname.replace(/\/+$/, '') === makerSalesPath
    ? makerAccountPath(false, state?.makerBilling) : '/login';
  const signIn = <Link className={`button ${styles.join}`} to={loginPath} aria-label={passwordlessEnabled ? 'Sign In / Sign Up' : 'Sign In'}>
    {makersEnabled ? 'Sign In' : passwordlessEnabled ? 'Sign In / Sign Up' : 'Sign In'} <Icon name={makersEnabled ? 'line-arr' : 'arrow'} size={16} />
  </Link>;
  return <>
    <a className="skip-link" href="#main-content">Skip to Content</a>
    <nav className={`${styles.nav} ${makersEnabled ? styles.directory : ''} ${pathname === '/' ? styles.home : ''} ${variant === 'bleed' ? styles.bleed : ''} ${className}`} aria-label="Main navigation">
      <Link to="/" className={styles.brand} aria-label="Little Herb Places Home"><Logo aria-hidden="true" focusable="false" /></Link>
      {makersEnabled && <div className={styles.shortcuts}>{saved}{!user && signIn}</div>}
      <button ref={menuButton} className={styles.menuButton} aria-expanded={open} aria-controls="main-navigation" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(value => !value)}><Icon name={open ? 'close' : 'menu'} size={23} /></button>
      <div id="main-navigation" className={`${styles.links} ${open ? styles.open : ''}`}>
        <NavLink to="/map">Explore Places</NavLink>
        {makersEnabled && <NavLink to="/makers">Explore Makers</NavLink>}
        {!user && <NavLink to="/about">Our Story</NavLink>}
        {!(user && hasOwnerActivity) && <PlanLinks />}
        {saved}
        {isAdmin && <NavLink to="/admin">Admin</NavLink>}
        {user ? <div className={styles.account} ref={account} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setAccountOpen(false); }}>
          <button ref={accountButton} type="button" className={styles.accountToggle} aria-expanded={accountOpen} aria-controls={accountId} onClick={() => setAccountOpen(value => !value)}><span className={styles.avatar} aria-hidden="true">{accountName.slice(0, 1).toUpperCase()}</span><span className={styles.accountName}>{accountName}</span><svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 7 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
          {accountOpen && <div id={accountId} className={styles.accountDropdown}><p>Signed in as<strong>{accountName}</strong><span>{user.email}</span></p>{hasOwnerActivity && <NavLink className={styles.accountSettings} to="/my-places"><Icon name="shop" size={28} />My Places</NavLink>}{hasOwnerActivity && growthEnabled && <NavLink className={styles.accountSettings} to="/business-tools" onClick={()=>setAccountOpen(false)}><Icon name="plan-report" size={28} />Business Tools & Activity</NavLink>}{makersEnabled && <MakerLink />}<Link className={styles.accountSettings} to="/settings"><Icon name="settings" size={28} />Account Settings</Link><button type="button" onClick={logout} disabled={signingOut}><Icon name="sign-out" size={28} />{signingOut ? 'Signing Out…' : 'Sign Out'}</button>{logoutError && <p role="alert" className={styles.logoutError}>{logoutError}</p>}</div>}
        </div> : signIn}
      </div>
    </nav>
  </>;
}
Nav.propTypes = { variant: PropTypes.string.isRequired, className: PropTypes.string, minimal: PropTypes.bool };
