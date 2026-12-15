import PropTypes from 'prop-types';
import Icon from '../Icons/Icon';
import NearbyPlaces from '../NearbyPlaces/NearbyPlaces';
import styles from './placeSearch.module.scss';

export default function PlaceSearch({ id, value, onChange, onSubmit, buttonLabel = 'Search Places', mobileButtonLabel, placeholder = 'Your city, state, or a Little Herb Place', className = '' }) {
  return <form className={`${styles.search} ${className}`} onSubmit={onSubmit} role="search">
    <label className={styles.field} htmlFor={id}>
      <Icon name="pin" size={21} />
      <span className="sr-only">Search by city, state, or place</span>
      <input id={id} type="search" placeholder={placeholder} value={value} onChange={event => onChange(event.target.value)} />
    </label>
    <button type="submit" className="button" aria-label={mobileButtonLabel ? buttonLabel : undefined}><span className={mobileButtonLabel ? styles.desktopButtonLabel : undefined}>{buttonLabel}</span>{mobileButtonLabel && <span className={styles.mobileButtonLabel}>{mobileButtonLabel}</span>} <Icon name="arrow" size={18} /></button>
    <NearbyPlaces />
  </form>;
}

PlaceSearch.propTypes = {
  id: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  buttonLabel: PropTypes.string,
  mobileButtonLabel: PropTypes.string,
  placeholder: PropTypes.string,
  className: PropTypes.string,
};
