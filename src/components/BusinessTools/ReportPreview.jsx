import { emailReportsEnabled } from '../../utilities/growthApi';
import Icon from '../Icons/Icon';
import styles from './reportPreview.module.scss';

const metrics = [
  { label: 'Profile views', current: 148, previous: 112 },
  { label: 'Website clicks', current: 24, previous: 18 },
  { label: 'Main action clicks', current: 16, previous: 9 },
];

const offerings = [
  { name: 'Seasonal Tea Workshop', clicks: 8, action: 'registration' },
  { name: 'Tea Consultation', clicks: 5, action: 'booking' },
];
const mostClicks = Math.max(...offerings.map(item => item.clicks));

export default function ReportPreview() {
  return <figure className={styles.report} aria-label="Illustrative Bloom activity report">
    <figcaption>
      <span className={styles.kicker}>Illustrative report · sample numbers</span>
      <strong>Willow &amp; Root Apothecary</strong>
      <span>September 1–30, 2026 <span className={styles.comparison}>compared with August 2–31, 2026</span></span>
    </figcaption>

    <dl className={styles.metrics}>
      {metrics.map(({ label, current, previous }) => <div key={label}>
        <dt>{label}</dt>
        <dd><strong>{current}</strong> <span>{previous} in August</span></dd>
      </div>)}
    </dl>

    <div className={styles.chart}>
      <strong>Interest in individual offerings</strong>
      {offerings.map(({ name, clicks, action }) => <div className={styles.offering} key={name}>
        <span>{name}</span>
        <span>{clicks} {action}-link clicks</span>
        <div className={styles.bar} aria-hidden="true" style={{ width: `${clicks / mostClicks * 100}%` }} />
      </div>)}
    </div>

    <div className={styles.next}>
      <Icon name="line-leaf" size={22} />
      <div>
        <strong>One thing to try next</strong>
        <p>Your seasonal announcement expired. Refresh it in Business Highlights and add a link to your shop.</p>
      </div>
    </div>
    <p className={styles.note}>Fictional business and example activity. No customer results are shown. Counts measure interest only. They don’t represent unique visitors, confirmed bookings, or sales.{emailReportsEnabled && ' Monthly emails are optional.'}</p>
  </figure>;
}
