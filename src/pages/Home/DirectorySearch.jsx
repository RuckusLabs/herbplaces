import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import Icon from '../../components/Icons/Icon';
import NearbyPlaces from '../../components/NearbyPlaces/NearbyPlaces';
import useSearchSuggestions from '../../components/PlaceSearch/useSearchSuggestions';
import SearchSuggestions from '../../components/PlaceSearch/SearchSuggestions';
import { categories } from '../../utilities/placeFilters';
import { directoryPath, searchDirectory } from '../../utilities/directorySearch';
import styles from './directorySearch.module.scss';

export default function DirectorySearch({ directory, initialQuery = '', shortcuts = false }) {
  const { places, makers, loading, error } = directory;
  const [input, setInput] = useState(initialQuery);
  const navigate = useNavigate();
  const query = input.trim();
  const results = useMemo(() => searchDirectory({ places, makers }, query), [places, makers, query]);
  const allResults = directoryPath(query, results, loading || error);
  const { formProps, inputProps, panel, close } = useSearchSuggestions({
    value: input, options: results.options, onChange: setInput,
    onSelect: item => navigate(item.path, { state: { unifiedSearch: query } }),
    onSubmit: () => navigate(allResults),
  });

  useEffect(() => { setInput(initialQuery); }, [initialQuery]);
  const status = loading ? 'Searching places and makers…'
    : error ? 'Some results are unavailable. Search to try again.'
      : !results.options.length ? 'No matches yet. Try another name, city or product.' : '';

  return <form className={styles.form} role="search" {...formProps}>
    <div className={styles.search}>
      <Icon name="line-lens" />
      <input type="search" id="home-search" aria-label="Search places, cities, makers and products"
        placeholder="Places, makers or products" {...inputProps} />
      <button type="submit" onFocus={close}>Search <Icon name="line-arr" size={18} /></button>
      {panel && <SearchSuggestions {...panel} status={status}>
        <Link to={allResults} onClick={close}>View All Results <Icon name="line-arr" size={16} /></Link>
      </SearchSuggestions>}
    </div>
    {shortcuts && <div className={styles.tags}>
      <NearbyPlaces />
      <Link to="/makers"><Icon name="line-bag" />Makers</Link>
      {categories.map(({ id, short }) => <Link key={id} to={`/map?view=map&category=${id}`}>{short}</Link>)}
    </div>}
  </form>;
}

DirectorySearch.propTypes = {
  directory: PropTypes.object.isRequired, initialQuery: PropTypes.string, shortcuts: PropTypes.bool,
};
