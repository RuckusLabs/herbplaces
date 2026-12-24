import PropTypes from 'prop-types';
import Icon from '../Icons/Icon';
import NearbyPlaces from '../NearbyPlaces/NearbyPlaces';
import useSearchSuggestions from './useSearchSuggestions';
import SearchSuggestions from './SearchSuggestions';
import styles from './placeSearch.module.scss';

export default function PlaceSearch({ id, value, onChange, onSubmit, options, onSelect, status, buttonLabel = 'Search', mobileButtonLabel, placeholder = 'City or place name', className = '' }) {
  const { inputProps, formProps, panel, close } = useSearchSuggestions({ value, onChange, options, onSelect, onSubmit });
  return <form className={`${styles.search} ${className}`} role="search" {...formProps}>
    <div className={styles.control}>
      <label className={styles.field} htmlFor={id}>
        <Icon name="line-lens" size={19} />
        <span className="sr-only">Search by city, state, or place</span>
        <input id={id} type="search" placeholder={placeholder} {...inputProps} />
      </label>
      <button type="submit" className="button" onFocus={close} aria-label={mobileButtonLabel ? buttonLabel : undefined}>
        <span className={mobileButtonLabel ? styles.desktopButtonLabel : undefined}>{buttonLabel}</span>
        {mobileButtonLabel && <span className={styles.mobileButtonLabel}>{mobileButtonLabel}</span>}
        <Icon name="arrow" size={19} />
      </button>
      {panel && <SearchSuggestions {...panel} status={status} />}
    </div>
    <NearbyPlaces />
  </form>;
}

PlaceSearch.propTypes = {
  id: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  onSelect: PropTypes.func,
  options: PropTypes.array,
  status: PropTypes.string,
  buttonLabel: PropTypes.string,
  mobileButtonLabel: PropTypes.string,
  placeholder: PropTypes.string,
  className: PropTypes.string,
};
