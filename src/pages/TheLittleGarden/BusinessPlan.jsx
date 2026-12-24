import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icons/Icon';
import Instagram from '../../assets/instagram-icon.svg?react';
import TikTok from '../../assets/tiktok-icon.svg?react';
import BusinessPreview from '../../components/BusinessTools/BusinessPreview';
import ReportPreview from '../../components/BusinessTools/ReportPreview';
import { trackBusinessJourney } from '../../utilities/businessJourney';
import { bloomAvailable } from '../../utilities/managementApi';
import { growthEnabled, emailReportsEnabled } from '../../utilities/growthApi';
import { promoCodesEnabled } from '../../utilities/promoCodesApi';
import { bloomSocialTitle, ownerSteps, planPages, getPlanFeatures, getPlanIntro } from '../../utilities/planPages';
import shared from './makerPlan.module.scss';
import styles from './businessPlan.module.scss';

const featurePhotos = {
  'plan-gallery': 'tea-jars',
  ...(growthEnabled
    ? { 'plan-offerings': 'chamomile-tea', 'plan-events': 'tea-pouring' }
    : { 'plan-story': 'herb-spoons', 'plan-contact': 'tea-pouring' }),
};
const reportIcons = ['plan-report', 'plan-email'];

function featureRow({ icon, title, text }) {
  return <article key={icon} className={styles.feature}>
    {icon === 'plan-social' ? <span className={styles.social} aria-hidden="true">
      <Instagram className={shared.instagram} />
      <TikTok className={shared.tiktok} />
    </span> : <Icon name={icon} size={42} />}
    <div><h3>{title}</h3><p>{text}</p></div>
  </article>;
}

export default function BusinessPlan({ plan }) {
  const content = planPages[plan];
  const brand = <div className={shared.brand}><Icon name={content.icon} size={35} /> {content.name}</div>;
  const features = getPlanFeatures(plan, growthEnabled, emailReportsEnabled);
  const start = `/the-little-garden/start?plan=${plan}`;
  const heroCopy = useRef(null);
  const [docked, setDocked] = useState(false);

  useEffect(() => { trackBusinessJourney('plan_view', plan); }, [plan]);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setDocked(entry.boundingClientRect.bottom <= 0));
    observer.observe(heroCopy.current);
    document.documentElement.classList.add('has-plan-action');
    return () => {
      observer.disconnect();
      document.documentElement.classList.remove('has-plan-action');
    };
  }, []);

  const priceReference = id => <sup className={styles.noteReference}>
    <a id={id} href="#plan-price-note" aria-label={`Read ${content.name} pricing footnote 1`}>1</a>
  </sup>;
  const signup = label => <Link className={shared.pill} to={start} onClick={() => trackBusinessJourney('plan_cta', plan)}>
    {label} <Icon name="arrow" size={17} />
  </Link>;

  return <main id="main-content" className={styles.page}>
    <section className={shared.mast} aria-labelledby="plan-title">
      <div className={`${shared.wrap} ${shared.hero}`}>
        <div className={shared.page} ref={heroCopy}>
          {brand}
          <h1 id="plan-title">{content.heading}</h1>
          <p className={shared.lede}>{getPlanIntro(plan, growthEnabled)}</p>
          <aside id="plan-offer" aria-label={`${content.name} plan details`}>
            <p className={shared.price}>
              <strong>${content.price}</strong> / month per place{priceReference('plan-price-reference')}
              <span>USD, plus applicable tax</span>
            </p>
            <div className={shared.actions}>
              <div className={docked ? styles.docked : undefined}>
                <div className={styles.actions}>
                  <div className={styles.dockPrice}>
                    <Icon name={content.icon} size={33} /> <strong>{content.name}</strong> ${content.price} / month per place, plus tax
                  </div>
                  {signup('Get Started with Bloom')}
                </div>
              </div>
              <Link className={shared.text} to="#included">See What’s Included ↓</Link>
            </div>
            <p className={shared.fine}>{bloomAvailable
              ? 'Claim your place for free. You choose whether to subscribe after approval.'
              : 'Claim your place for free. Bloom purchases are coming soon.'}</p>
          </aside>
        </div>
        <BusinessPreview growth={growthEnabled} />
      </div>
    </section>

    <section id="included" className={`${shared.page} ${shared.wrap} ${styles.features}`} aria-labelledby="features-title">
      <div className={styles.intro}>
        <div><h2 id="features-title">{content.sectionTitle}</h2><p>{content.sectionIntro}</p></div>
        <div className={styles.example}>
          <span>A real listing in Austin, Texas</span>
          <Link className={shared.text} to="/place/the-herb-bar">View The Herb Bar <Icon name="arrow" size={16} /></Link>
        </div>
      </div>
      <div className={shared.three}>
        {features.filter(({ icon }) => featurePhotos[icon]).map(({ icon, title, text }) => <article key={icon}>
          <img src={`/assets/examples/${featurePhotos[icon]}.webp`} alt="" loading="lazy" />
          <h3>{title}</h3><p>{text}</p>
        </article>)}
      </div>
      <div className={styles.featureList}>
        {features.filter(({ icon }) => !featurePhotos[icon] && !reportIcons.includes(icon)).map(featureRow)}
      </div>
    </section>

    {growthEnabled && <section className={shared.tools} aria-labelledby="report-preview-title">
      <div className={`${shared.wrap} ${styles.report}`}>
        <div className={shared.page}>
          <h2 id="report-preview-title">See what catches a visitor’s eye.</h2>
          <p>See which workshops draw the most clicks and how often visitors follow your booking link. Find your report in My Places.</p>
          {features.filter(({ icon }) => reportIcons.includes(icon)).map(featureRow)}
        </div>
        <ReportPreview />
      </div>
    </section>}

    <section className={`${shared.page} ${shared.wrap} ${shared.split} ${styles.journey}`} aria-labelledby="journey-title">
      <div>
        <h2 id="journey-title">Start with a free claim.</h2>
        <ol>{ownerSteps.map(step => <li key={step.title}><div><h3>{step.title}</h3><p>{step.text}</p></div></li>)}</ol>
        <Link className={shared.text} to={`${start}&new=1`}>Request a Missing Listing <Icon name="arrow" size={16} /></Link>
      </div>
      <aside className={shared.offer} aria-label="Bloom membership">
        {brand}
        <h2>${content.price}<span> / month per place</span></h2>
        <p>USD, plus applicable tax</p><hr />
        <ul>
          <li>Your Story and up to 10 Photos</li>
          <li>{bloomSocialTitle} after Verification</li>
          <li>Introductions to Local Makers</li>
          {growthEnabled && <li>Up to 10 Products or Services and 10 Events</li>}
          {growthEnabled && <li>Activity Reports and CSV Downloads</li>}
          <li>Access for All Approved Managers</li>
        </ul>
        {signup('Find Your Place')}
        <p className={shared.small}>
          {bloomAvailable && promoCodesEnabled && 'Have a Bloom promo code? Enter it in Stripe Checkout. '}
          {bloomAvailable ? 'Your membership renews monthly until you cancel.' : 'Bloom purchases are coming soon.'}
        </p>
        <Link className={styles.approved} to="/my-places">Already Approved? Open My Places</Link>
      </aside>
    </section>

    <section className={`${shared.page} ${shared.wrap} ${shared.faq} ${styles.faq}`} aria-labelledby="faq-title">
      <div>
        <h2 id="faq-title">A few things you might be wondering.</h2>
        <Link className={shared.text} to="/the-little-garden">Compare Business Plans <Icon name="arrow" size={16} /></Link>
      </div>
      <div>
        {content.faqs.map(faq => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}
        <details>
          <summary>Can you help me set up my listing?</summary>
          <p>We can help you organize your photos and write your description. {growthEnabled && 'We can also help you choose a booking or shopping link and prepare your first announcement. '}We agree on the work and any one-time fee together before we start. Setup is optional and separate from Bloom.</p>
          <a className={shared.text} href="mailto:help@littleherbplaces.com?subject=Assisted%20business%20setup">Ask About Assisted Setup ↗</a>
        </details>
      </div>
    </section>
    <aside className={`${shared.wrap} ${styles.legalNotes}`} aria-label={`${content.name} membership notes`}>
      <p id="plan-price-note" tabIndex={-1}><sup>1</sup> {content.priceFootnote} {growthEnabled && content.showcaseNote}</p>
      <p><Link to="/membership-terms">Membership Terms</Link> · <Link to="/help#billing">Billing Help</Link> · <Link to="/privacy">Privacy</Link></p>
    </aside>
    {docked && <div className={styles.mobileAction} role="region" aria-label={`${content.name} quick signup`}>
      <div>
        <strong>{content.name} ${content.price}</strong>
        <span>/ month per place{priceReference('plan-mobile-price-reference')} · plus tax</span>
      </div>
      {signup('Get Bloom')}
    </div>}
  </main>;
}
BusinessPlan.propTypes = { plan: PropTypes.oneOf(['bloom']).isRequired };
