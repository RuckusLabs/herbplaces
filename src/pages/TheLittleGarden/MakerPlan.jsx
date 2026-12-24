import { useId, useState } from 'react';
import Icon from '../../components/Icons/Icon';
import Instagram from '../../assets/instagram-icon.svg?react';
import TikTok from '../../assets/tiktok-icon.svg?react';
import Modal from '../../components/Modal/Modal';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { makerAccountPath, makerCheckoutEnabled, makerCheckoutNotice, makerPlan } from '../../utilities/makerPlan';
import { makerOffer } from '../../../supabase/functions/_shared/makerBilling';
import { promoCodesEnabled } from '../../utilities/promoCodesApi';
import { makerPath, makerPrice, makerSlug } from '../../utilities/makers';
import styles from './makerPlan.module.scss';

const localDemo = import.meta.env.VITE_LOCAL_DEMO === 'true';
const sampleMaker = { name: 'Moss & Fern', slug: 'moss-and-fern' };
const samples = [
  { name: 'Evening Tea', price: '18.50', image: '/assets/makers/0.jpg', description: 'Chamomile blossoms, lemon balm and a pinch of lavender, hand-blended in small batches. Each tin holds 30 g of loose-leaf tea.' },
  { name: 'Calendula Balm', price: '24.00', image: '/assets/makers/1.jpg', description: 'A small tin of calendula-infused oil and beeswax, made with petals from the garden.' },
  { name: 'Rose Mist', price: '22.00', image: '/assets/makers/2.jpg', description: 'A delicate rosewater mist distilled from garden roses and bottled in amber glass.' },
];

function SampleProfile() {
  const [showProfile, setShowProfile] = useState(false);
  const [selected, select] = useState(null);
  const profileId = useId();
  const titleId = useId();
  const banner = <img className={styles.banner} src="/assets/makers/banner.jpg" alt="" />;
  const logo = <img alt="" src="/assets/makers/mark.svg" />;
  const brand = <>
    {banner}
    <span className={styles.sampleBrand}>
      {logo}
      <span>
        <strong>{sampleMaker.name}</strong>
        <span className={styles.tagline}>Botanical goods for the pantry and bath</span>
        <span className={styles.viewProfile}>View Sample Profile <Icon name="arrow" size={15} /></span>
      </span>
    </span>
  </>;
  const shelf = <div className={styles.shelf}>
    {samples.map(product => <button key={product.name} type="button" aria-label={`Preview ${product.name}`} aria-haspopup="dialog" onClick={() => select(product)}>
      <img alt="" src={product.image} />
      <strong>{product.name} <Icon name="arrow" size={15} /></strong>
      <small>{makerPrice(product.price)}</small>
    </button>)}
  </div>;
  return <div>
    <div className={styles.sample}>
      {localDemo
        ? <Link className={styles.profileAction} to={makerPath(sampleMaker)}>{brand}</Link>
        : <button className={styles.profileAction} type="button" aria-haspopup="dialog" onClick={() => setShowProfile(true)}>{brand}</button>}
      {shelf}
    </div>
    <p className={styles.caption}>Select a product to see more</p>
    <Modal open={showProfile} onClose={() => setShowProfile(false)} labelledBy={profileId} className={`${styles.preview} ${styles.profilePreview}`} contentClassName={styles.previewBody} closeLabel="Close Sample Profile">
      {banner}
      <div className={styles.sampleBrand}>
        {logo}
        <div><p className={styles.kicker}>Sample maker profile</p><h2 id={profileId}>{sampleMaker.name}</h2></div>
      </div>
      <p>We’re two sisters growing herbs in the foothills of the Cascades. Each summer we gather calendula, mint and lavender by hand, then turn the harvest into teas, balms and soaps in our little garden studio.</p>
      <h3>Featured products</h3>
      {shelf}
    </Modal>
    <Modal open={!!selected} onClose={() => select(null)} labelledBy={titleId} className={styles.preview} contentClassName={styles.previewBody} closeLabel="Close Product Preview">
      {selected && <>
        <img className={styles.productPhoto} src={selected.image} alt="" />
        <p className={styles.kicker}>Moss &amp; Fern · Sample product</p>
        <h2 id={titleId}>{selected.name}</h2>
        <strong>{makerPrice(selected.price)} USD</strong>
        <p>{selected.description}</p>
        {localDemo
          ? <Link className={styles.text} to={makerPath(sampleMaker, { slug: makerSlug(selected.name) })}>View Product Page <Icon name="arrow" size={16} /></Link>
          : <p className={styles.fine}>A live product page links to the maker’s own shop.</p>}
      </>}
    </Modal>
  </div>;
}

export default function MakerPlan() {
  const { user } = useAuth();
  const { state } = useLocation();
  const enrollment = makerAccountPath(!!user, state?.makerBilling);
  const accountAction = state?.makerBilling ? 'Check My Membership' : user ? 'My Maker Profile' : '';
  const brand = <div className={styles.brand}><Icon name="craft" size={35} /> Maker</div>;
  return <main id="main-content" className={styles.page}>
    <section className={styles.mast} aria-labelledby="plan-title">
      <div className={`${styles.wrap} ${styles.hero}`}>
        <div>
          {brand}
          <h1 id="plan-title">{makerPlan.heading}</h1>
          <p className={styles.lede}>{makerPlan.intro}</p>
          <p className={styles.price}>
            <strong>${makerOffer.amount / 100}</strong> / month
            <span>USD, plus applicable tax</span>
          </p>
          <div className={styles.actions}>
            <Link to={accountAction ? enrollment : '#offer'} className={styles.pill}>
              {accountAction || (makerCheckoutEnabled ? 'Join as a Maker' : 'View Plan Details')} <Icon name="arrow" size={17} />
            </Link>
            <Link to="#benefits" state={state} className={styles.text}>See What’s Included ↓</Link>
          </div>
          <p className={styles.fine}>{makerCheckoutEnabled ? 'Your Maker membership renews monthly. You can cancel at any time.' : makerCheckoutNotice}</p>
        </div>
        <SampleProfile />
      </div>
    </section>
    <section className={`${styles.wrap} ${styles.outreach}`} id="benefits">
      <p className={styles.kicker}>Included with every membership</p>
      <h2>From Social Feeds to Shop Shelves.</h2>
      <div className={styles.three}>
        {makerPlan.reach.map(({ title, body, image, alt, icon }) => <article key={title}>
          <div className={styles.photo}>
            <img src={image} alt={alt} loading="lazy" />
            <span aria-hidden="true">
              {icon === 'instagram' ? <Instagram className={styles.instagram} />
                : icon === 'tiktok' ? <TikTok className={styles.tiktok} /> : <Icon name={icon} size={23} />}
            </span>
          </div>
          <h3>{title}</h3><p>{body}</p>
        </article>)}
      </div>
    </section>
    <section className={styles.tools}>
      <div className={`${styles.wrap} ${styles.split}`}>
        <div>
          <p className={styles.kicker}>Your online catalog</p><h2>Make the Page Your Own.</h2>
          {makerPlan.features.map(({ title, body, icon }) => <div key={title} className={styles.feature}>
            <Icon name={icon} size={24} />
            <div><h3>{title}</h3><p>{body}</p></div>
          </div>)}
        </div>
        <aside id="offer" className={styles.offer} aria-label="Maker membership">
          {brand}
          <h2>${makerOffer.amount / 100}<span> / month</span></h2><p>USD, plus applicable tax</p><hr />
          <ul>
            <li>One Maker Profile with up to 20 Products</li>
            <li>One Instagram Feature and One TikTok Feature</li>
            <li>Retail Discovery and Introductions When There’s a Fit</li>
          </ul>
          <Link className={styles.pill} to={makerCheckoutEnabled || accountAction ? enrollment : '/the-little-garden'}>
            {makerCheckoutEnabled ? 'Start My Maker Profile' : accountAction || 'Compare Business Plans'} <Icon name="arrow" size={19} />
          </Link>
          <p className={styles.small}>{makerCheckoutEnabled
            ? <>{promoCodesEnabled && 'Have a Maker promo code? Enter it in Stripe Checkout. '}Your membership renews monthly until you cancel.</>
            : makerCheckoutNotice}</p>
        </aside>
      </div>
    </section>
    <section className={`${styles.wrap} ${styles.faq}`}>
      <div>
        <p className={styles.kicker}>Before you join</p><h2>Maker questions.</h2>
        <Link to="/the-little-garden" className={styles.text}>Compare Business Plans <Icon name="arrow" size={16} /></Link>
      </div>
      <div>{makerPlan.faqs.map(({question, answer}) => <details key={question}>
        <summary>{question}</summary><p>{answer}</p>
      </details>)}</div>
    </section>
  </main>;
}
