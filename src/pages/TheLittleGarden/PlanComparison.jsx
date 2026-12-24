import { Link } from 'react-router-dom';
import Icon from '../../components/Icons/Icon';
import { useAuth } from '../../contexts/AuthContext';
import { trackBusinessJourney } from '../../utilities/businessJourney';
import { comparison, comparisonPlans } from '../../utilities/makerPlan';
import { growthEnabled } from '../../utilities/growthApi';
import { bloomAvailable } from '../../utilities/managementApi';
import styles from './makerPlan.module.scss';

export default function PlanComparison() {
  const { user } = useAuth();
  return <main id="main-content" className={styles.page}>
    <section className={`${styles.wrap} ${styles.pricing}`} id="garden-plans" aria-labelledby="plans-title">
      <div className={styles.center}>
        <p className={styles.kicker}>Business plans</p>
        <h1 id="plans-title">{comparison.heading}</h1>
        <p className={styles.lede}>{comparison.intro}</p>
      </div>
      <div className={styles.offers}>
        {comparisonPlans(growthEnabled, !!user).map(plan => <article key={plan.name}>
          <img alt={plan.alt} src={plan.image} />
          <div>
            <p className={styles.kicker}><Icon name={plan.icon} size={22} /> {plan.audience}</p>
            <div className={styles.planHeading}>
              <h2>{plan.name}</h2>
              <Link to={plan.secondaryPath} className={styles.text}>{plan.secondary}</Link>
            </div>
            <p className={styles.rate}>${plan.price} <span>/ {plan.period}</span></p>
            {plan.notice && <p>{plan.notice}</p>}
            <ul>{plan.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
            <Link to={plan.path} className={styles.pill} onClick={plan.name === 'Bloom' ? () => trackBusinessJourney('plan_cta', 'bloom') : undefined}>
              {plan.action} <Icon name="arrow" size={19} />
            </Link>
          </div>
        </article>)}
      </div>
      <div className={styles.note}>
        <div><h2>Just need to update a listing?</h2><p>{comparison.free}</p></div>
        <Link to="/the-little-garden/start?plan=bloom" className={styles.text}>Get Started Free <Icon name="arrow" size={16} /></Link>
      </div>
      <p className={styles.fine}>{comparison.terms} {comparison.claim}{!bloomAvailable && ' Bloom purchases are not available yet.'}</p>
    </section>
  </main>;
}
