import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import FavoriteButton from '../FavoriteButton/FavoriteButton';
import Icon from '../Icons/Icon';
import PlaceBadge from '../PlaceBadge/PlaceBadge';
import { getPlaceCategories } from '../../utilities/placeFilters';
import { getPlacePhotos } from '../../utilities/placeDetails';
import styles from './placeCard.module.scss';

const kinds = { shops: 'Herb shop', gardens: 'Garden', herbalists: 'Herbalist', workshops: 'Classes' };

export default function PlaceCard({ place, compact = false, directory }) {
  const category = getPlaceCategories(place)[0];
  const location = [place.city, place.state].filter(Boolean).join(', ');
  const state = directory ? { directory } : undefined;
  return (
    <article id={directory ? `result-${place.urlSlug}` : undefined} className={`${styles.card} ${compact ? styles.compact : ''}`}>
      <div className={styles.imageWrap}>
        <Link to={`/place/${place.urlSlug}`} state={state} tabIndex={-1} aria-hidden="true">
          <img
            className={styles.coverPhoto}
            src={place.coverPhoto || getPlacePhotos(place)[0] || '/assets/pages/home/hero.jpg'}
            alt=""
            loading="lazy"
            decoding="async"
            width="600"
            height="450"
            onError={event => {
              if (!event.currentTarget.src.endsWith('/assets/pages/home/hero.jpg')) {
                event.currentTarget.src = '/assets/pages/home/hero.jpg';
              }
            }}
          />
        </Link>
        <FavoriteButton className={styles.favorite} itemId={place.id} />
        <PlaceBadge place={place} className={styles.recognition} />
      </div>
      <div className={styles.content}>
        <p className={styles.location}>{location && <><Icon name="line-pin" size={15} />{location}</>}{category && <span>{kinds[category.id]}</span>}</p>
        <h3><Link to={`/place/${place.urlSlug}`} state={state}>{place.name}</Link></h3>
        {place.tagline && <p className={styles.tagline}>{place.tagline}</p>}
      </div>
    </article>
  );
}
PlaceCard.propTypes = { place: PropTypes.object.isRequired, compact: PropTypes.bool, directory: PropTypes.object };
