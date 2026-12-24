import { useAuth } from '../../contexts/AuthContext';
import { Helmet } from 'react-helmet';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import styles from './map.module.scss';
import ListComponent from '../../components/List/List';
import Icon from '../../components/Icons/Icon';
import PlaceSearch from '../../components/PlaceSearch/PlaceSearch';
import Pagination from '../../components/Pagination/Pagination';
import usePlaces from '../../hooks/usePlaces';
import { categories, filterPlaces, normalizeSearchText } from '../../utilities/placeFilters';
import { mapSuggestions } from '../../utilities/directorySearch';
import { filterNearbyPlaces, getNearbyLocation, NEARBY_RADIUS_MILES } from '../../utilities/nearbyPlaces';
import { readMapBounds } from '../../utilities/mapBounds';
import { paginatePlaces, PLACES_PER_PAGE } from '../../utilities/pagination';

const MapComponent = lazy(() => import('../../components/MapComponent/MapComponent'));
export default function Map() {
  const [params, setParams] = useSearchParams();
  const { state, search } = useLocation();
  const navigate = useNavigate();
  const [mapResults, setMapResults] = useState();
  const resultsRef = useRef(null);
  const query = params.get('q') || '';
  const scope = params.get('scope');
  const placeId = params.get('place');
  const category = params.get('category') || '';
  const { user } = useAuth();
  const preferredView = user?.user_metadata?.directory_view === 'map' ? 'map' : 'list';
  const view = params.has('view') ? (params.get('view') === 'map' ? 'map' : 'list') : preferredView;
  // Query changes filter the loaded directory locally, including every keystroke.
  const { places, loading, error, retry } = usePlaces(true, { refreshOnSearch: false });
  const nearby = useMemo(() => getNearbyLocation(params), [params]);
  const boundsValue = params.get('bounds');
  const focusBounds = useMemo(() => readMapBounds(boundsValue), [boundsValue]);
  const filtered = useMemo(() => {
    const matches = filterNearbyPlaces(filterPlaces(places, query, category), nearby);
    if (scope === 'place' && placeId) return matches.filter(place => String(place.id) === placeId);
    if (!query || !['city', 'state'].includes(scope)) return matches;
    const exact = normalizeSearchText(query);
    return matches.filter(place => normalizeSearchText(scope === 'city'
      ? [place.city, place.state].filter(Boolean).join(', ') : place.state) === exact);
  }, [places, query, scope, placeId, category, nearby]);
  const results = view === 'map' && mapResults ? mapResults : filtered;
  const options = useMemo(() => mapSuggestions(results, query), [results, query]);
  const status = loading ? 'Gathering little places…' : error ? 'Suggestions are unavailable right now.'
    : !options.length ? (results.length ? 'Press Search to see matching places.' : 'No matches. Try another city or place name.') : '';
  const pagination = paginatePlaces(filtered, params.get('page'));
  useEffect(() => {
    if (loading || view !== 'list' || !state?.returnToPlace) return;
    const frame = requestAnimationFrame(() => {
      const card = document.getElementById(`result-${state.returnToPlace}`);
      card?.scrollIntoView({ block: 'center' });
      card?.querySelector('h3 a')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [state, view, loading]);
  const changePage = page => {
    const next = new URLSearchParams(params);
    if (page > 1) next.set('page', String(page)); else next.delete('page');
    setParams(next);
    if (view === 'list') resultsRef.current?.scrollIntoView({ block: 'start' });
  };
  const clearNearby = () => {
    const next = new URLSearchParams(params);
    next.delete('lat'); next.delete('lng'); next.delete('page');
    setParams(next, { replace: true });
  };
  const showAllPlaces = () => {
    const next = new URLSearchParams(params);
    next.delete('category'); next.delete('lat'); next.delete('lng'); next.delete('bounds'); next.delete('page');
    setParams(next, { replace: true });
  };
  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key === 'q') { next.delete('scope'); next.delete('place'); }
    if (key !== 'view') next.delete('page');
    const resetSearch = key === 'q' && !value && view === 'map';
    setParams(next, { replace: true, state: resetSearch ? { fitResults: true } : null });
  };
  const hasFilters = query || category || nearby || focusBounds;
  const directory = { search, count: filtered.length };
  const count = results.length;
  const runSearch = option => {
    if (option?.place && (view === 'list' || mapResults === null)) {
      // Returning from a suggestion should reveal its card even beyond the first page.
      const back = new URLSearchParams(params);
      const page = Math.floor(filtered.indexOf(option.place) / PLACES_PER_PAGE) + 1;
      if (page > 1) back.set('page', String(page)); else back.delete('page');
      navigate(option.path, { state: { directory: { ...directory, search: '?' + back } } });
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('page');
    if (option) {
      next.set('q', option.name);
      next.set('scope', option.kind.toLowerCase());
      if (option.place) next.set('place', String(option.place.id));
      else next.delete('place');
    }
    setParams(next, { replace: true, state: { fitResults: view === 'map' } });
    resultsRef.current?.scrollIntoView({ block: 'start' });
  };
  return <main id="main-content" className={styles.directory}>
    <Helmet><title>Explore Places | Little Herb Places</title></Helmet>
    <h1>Explore Little Herb Places.</h1>
    <PlaceSearch id="directory-search" className={styles.directorySearch} value={query} onChange={value => update('q', value)}
      options={options} status={status} onSelect={runSearch} onSubmit={() => runSearch()} />
    {nearby && <div className={styles.nearbyFilter}><p role="status">Showing places within {NEARBY_RADIUS_MILES} miles of your location.</p><button className="button" onClick={clearNearby}>Show Places Everywhere</button></div>}
    <div className={styles.toolbar}>
      <div className={styles.filters} role="group" aria-label="Kind of place">
        <button aria-pressed={!category && !nearby} onClick={showAllPlaces}>All Places</button>
        {categories.map(item => <button key={item.id} aria-pressed={category === item.id} onClick={() => update('category', item.id)}>{item.short}</button>)}
        {hasFilters && <button className={styles.clearFilters} onClick={() => setParams({ view }, { state: { fitResults: true, clearArea: true } })}>Clear Filters</button>}
      </div>
      <div className={styles.views} role="group" aria-label="Directory view">
        <button aria-pressed={view === 'list'} onClick={() => update('view', 'list')}><Icon name="grid" size={16} /> List</button>
        <button aria-pressed={view === 'map'} onClick={() => update('view', 'map')}><Icon name="map" size={16} /> Map</button>
      </div>
      <p ref={resultsRef} className={styles.count} role="status" aria-live="polite">
        {loading ? 'Gathering little places…' : error ? 'Places are taking a little longer to grow.' : `${count} ${count === 1 ? 'place' : 'places'}`}
      </p>
      <Link className={styles.browse} to="/browse">Browse by City <Icon name="arrow" size={18} /></Link>
    </div>
    {loading ? <div className={styles.status} role="status">Gathering little places…</div>
      : error ? <div className={styles.status} role="status"><Icon name="sprout" size={32} /><h2>A Little Pause in the Garden.</h2><p>{error}</p><button className="button" onClick={retry}>Try Again <Icon name="arrow" size={16} /></button></div>
        : view === 'list' ? <section aria-label="Places results">
          <ListComponent places={pagination.items} directory={directory} />
          <Pagination {...pagination} onChange={changePage} />
        </section> : <Suspense fallback={<div className={styles.status} role="status">Opening the map…</div>}>
          <MapComponent places={filtered} nearby={nearby} onClearNearby={clearNearby} selectedPlaceId={placeId} onResultsChange={setMapResults}
            focusBounds={focusBounds} pageValue={params.get('page')} onPageChange={changePage} />
        </Suspense>}
    <div className={styles.searchLinks}>
      <Link className={styles.mobileBrowse} to="/browse">Browse by City <Icon name="arrow" size={15} /></Link>
      <span>Missing a place? <Link to="/request-place">Request a Listing</Link></span>
    </div>
  </main>;
}
