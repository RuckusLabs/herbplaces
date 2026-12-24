import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import PropTypes from 'prop-types';
import { Marker, Popup, NavigationControl } from 'react-map-gl/maplibre';
import MapCanvas from '../FreeMap/FreeMap';
import styles from './map.module.scss';
import modalStyles from './modal.module.scss';
import MapPlacePreview from '../MapPlacePreview/MapPlacePreview';
import MapPlacePin from '../MapPlacePin/MapPlacePin';
import pinStyles from '../MapPlacePin/mapPlacePin.module.scss';
import Icon from '../Icons/Icon';
import Pagination from '../Pagination/Pagination';
import { paginatePlaces, PLACES_PER_PAGE } from '../../utilities/pagination';
import { getMapPlaces, getMapBounds, getPlacesInBounds, createPlaceIndex } from '../../utilities/mapPlaces';
import ListComponent from '../List/List';

const accessibleMarker = marker => { if (marker) { marker.getElement().setAttribute('role', 'presentation'); marker.getElement().removeAttribute('aria-label'); } };
const duration = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650;
const readBounds = map => { const bounds = map.getBounds(); return [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]; };

export default function MapComponent({ places, nearby = null, onClearNearby, selectedPlaceId = null, focusBounds = null, pageValue = null, onPageChange, onResultsChange }) {
  const { search, state, key } = useLocation();
  const handledSearch = useRef(null);
  const restore = useRef(state?.restoreMap);
  const failMap = useCallback(() => setError(true), []);
  const [selectedId, setSelectedId] = useState(restore.current?.selectedId ?? null);
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const [browseOpen, setBrowseOpen] = useState(!!restore.current?.browseOpen);
  const [area, setArea] = useState(restore.current?.area ?? null);
  const [viewport, setViewport] = useState({ bounds: [-180, -85, 180, 85], zoom: 0 });
  const mapRef = useRef(null);
  const explorerRef = useRef(null);
  const closePreviewRef = useRef(null);
  const listRefs = useRef(new Map());
  const resultsListRef = useRef(null);
  const coordinates = useMemo(() => getMapPlaces(places), [places]);
  const initial = useRef(restore.current?.camera || (nearby ? { longitude: nearby.longitude, latitude: Math.max(-85, Math.min(85, nearby.latitude)), zoom: 8 } : { bounds: focusBounds || getMapBounds(coordinates) || [[-125, 25], [-66, 49]], fitBoundsOptions: { padding: 65, maxZoom: 12 } }));
  const visible = useMemo(() => getPlacesInBounds(coordinates, area), [coordinates, area]);
  const pagination = paginatePlaces(visible, pageValue);
  const index = useMemo(() => createPlaceIndex(visible), [visible]);
  const clusters = useMemo(() => index.getClusters(viewport.bounds, Math.floor(viewport.zoom)), [index, viewport]);
  const selected = coordinates.find(place => String(place.id) === selectedId);
  const byId = useMemo(() => new Map(coordinates.map(place => [String(place.id), place])), [coordinates]);

  // Suggestions and the count follow the same area as the pins, across all pages.
  useEffect(() => { onResultsChange?.(error ? null : visible); }, [onResultsChange, error, visible]);

  useEffect(() => {
    if (!focusBounds && !restore.current) return;
    // Scroll after route-level scroll restoration and the map section has mounted.
    const frame = requestAnimationFrame(() => explorerRef.current?.scrollIntoView({ block: 'start', behavior: duration() ? 'smooth' : 'instant' }));
    return () => cancelAnimationFrame(frame);
  }, [focusBounds]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)');
    const change = () => setMobile(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    if (selectedId && !visible.some(place => String(place.id) === selectedId)) setSelectedId(null);
  }, [visible, selectedId]);
  useEffect(() => { resultsListRef.current?.scrollTo({ top: 0 }); }, [pagination.page, area]);
  useEffect(() => {
    const row = listRefs.current.get(selectedId);
    if (!mobile && row) resultsListRef.current?.scrollTo({ top: row.offsetTop - 8 });
  }, [selectedId, pagination.page, mobile]);

  useEffect(() => {
    if (!ready) return;
    if (restore.current) { restore.current = null; return; }
    setArea(null);
    if (nearby) mapRef.current?.flyTo({ center: [nearby.longitude, Math.max(-85, Math.min(85, nearby.latitude))], zoom: 8, duration: duration() });
    else {
      const bounds = focusBounds || getMapBounds(coordinates);
      if (bounds) mapRef.current?.fitBounds(bounds, { padding: 65, maxZoom: 12, duration: duration() });
    }
    // Changing text/category filters preserves the camera; changing location resets it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, nearby?.latitude, nearby?.longitude, focusBounds]);

  useEffect(() => {
    // Recenter on explicit choices only. Keep the camera where the user moved
    // it when the underlying listings refresh or a closed preview rerenders.
    if (!ready || state?.restoreMap || handledSearch.current === key || (!selectedPlaceId && !state?.fitResults)) return;
    if (state?.clearArea && area) { setArea(null); return; }
    handledSearch.current = key;
    if (state?.fitResults) {
      setBrowseOpen(false);
      resultsListRef.current?.scrollTo({ top: 0 });
    }
    if (!selectedPlaceId) {
      setSelectedId(null);
      const bounds = getMapBounds(visible);
      if (bounds) mapRef.current?.fitBounds(bounds, { padding: mobile ? 50 : 65, maxZoom: 12, duration: duration() });
      return;
    }
    const place = byId.get(selectedPlaceId);
    if (!place) return;
    setSelectedId(String(place.id));
    mapRef.current?.flyTo({ center: [Number(place.longitude), Number(place.latitude)], zoom: 12, offset: mobile ? [0, -100] : [0, 110], duration: duration() });
  }, [ready, key, selectedPlaceId, state, area, visible, byId, mobile]);

  useEffect(() => { if (selectedId && mobile) closePreviewRef.current?.focus({ preventScroll: true }); }, [selectedId, mobile]);
  const closePreview = () => { setSelectedId(null); mapRef.current?.getCanvas().focus({ preventScroll: true }); };

  const updateViewport = event => {
    // Reused maps can fire load before React reconnects the ref.
    const map = event?.target || mapRef.current;
    if (map) {
      const { lng, lat } = map.getCenter();
      setViewport({ bounds: readBounds(map), zoom: map.getZoom(), camera: { longitude: lng, latitude: lat, zoom: map.getZoom() } });
    }
  };
  const select = place => {
    const id = String(place.id);
    setSelectedId(id);
    const page = Math.floor(visible.findIndex(item => String(item.id) === id) / PLACES_PER_PAGE) + 1;
    if (page > 0 && page !== pagination.page) onPageChange(page);
    if (mobile) setBrowseOpen(false);
    mapRef.current?.flyTo({ center: [Number(place.longitude), Number(place.latitude)], zoom: Math.max(12, mapRef.current.getZoom()), offset: mobile ? [0, -100] : [0, 110], duration: duration() });
    if (mobile) mapRef.current?.getContainer().scrollIntoView({ block: 'center', behavior: duration() ? 'smooth' : 'instant' });
  };
  const showAll = () => {
    onPageChange(1);
    if (nearby) onClearNearby?.();
    setArea(null);
    setSelectedId(null);
    const bounds = getMapBounds(coordinates);
    if (bounds) mapRef.current?.fitBounds(bounds, { padding: mobile ? 50 : 65, maxZoom: 12, duration: duration() });
  };
  const directory = { search, count: visible.length, map: { area, browseOpen, selectedId, camera: viewport.camera } };
  const preview = selected && <MapPlacePreview id="discover-place-preview" place={selected} directory={directory} onClose={closePreview} closeButtonRef={closePreviewRef} showSave />;

  const fallbackPagination = paginatePlaces(places, pageValue);
  if (error) return <section ref={explorerRef} aria-label="Places results">
    <div className={styles.fallback} role="status"><h2>A Little Trouble Finding Our Way.</h2><p>The map couldn’t load. Explore the places below, or try the map again.</p><button className="button" onClick={() => { setReady(false); setError(false); }}>Try the Map Again</button></div>
    <ListComponent places={fallbackPagination.items} directory={{ search, count: places.length }} /><Pagination {...fallbackPagination} onChange={onPageChange} />
  </section>;

  return <section ref={explorerRef} className={styles.explorer} aria-label="Explore places on the map">
    <div className={styles.mapActions}>
      <div><button className="button" disabled={!ready || error} onClick={() => { setArea(readBounds(mapRef.current)); onPageChange(1); }}>Search This Area</button><button className="button" disabled={!ready || error} onClick={showAll}>Show All Places</button></div>
    </div>
    <div className={styles.mapLayout}>
      <aside className={`${styles.resultsPanel} ${browseOpen ? styles.browseOpen : ''}`} aria-label="Map results">
        <button className={`button ${styles.browseToggle}`} aria-expanded={browseOpen} onClick={() => setBrowseOpen(open => !open)}>{browseOpen ? 'Hide' : 'Browse'} {visible.length} {visible.length === 1 ? 'Place' : 'Places'} <Icon name="grid" size={16} /></button>
        <div ref={resultsListRef} className={styles.resultList}>
          {!visible.length && <div className={styles.empty}><Icon name="sprout" size={48} /><h2>A Little Further Afield?</h2><p>Try another area or adjust your filters to find more places.</p></div>}
          {pagination.items.map(place => <div ref={element => { if (element) listRefs.current.set(String(place.id), element); else listRefs.current.delete(String(place.id)); }} key={place.id} className={`${styles.result} ${selectedId === String(place.id) ? styles.selectedResult : ''}`}>
            <button className={`button ${styles.showOnMap}`} aria-pressed={selectedId === String(place.id)} onClick={() => select(place)}>Show {place.name} on Map <Icon name="pin" size={18} /></button>
            <MapPlacePreview place={place} directory={directory} showSave />
          </div>)}
        </div>
        <div className={styles.resultsPagination}><Pagination {...pagination} onChange={page => { setSelectedId(null); onPageChange(page); }} /></div>
      </aside>
      <div className={styles.mapPanel}>
        <MapCanvas ref={mapRef} initialViewState={initial.current} onFailure={failMap} renderWorldCopies={false} cooperativeGestures onLoad={event => { setReady(true); updateViewport(event); }} onMoveEnd={updateViewport} onResize={updateViewport} style={{ width: '100%', height: '100%' }}>
          <NavigationControl position="top-right" />
          {nearby && <Marker longitude={nearby.longitude} latitude={Math.max(-85.051129, Math.min(85.051129, nearby.latitude))} anchor="bottom" offset={[0, 7]} style={{ zIndex: 3 }}>
            <div className={`${pinStyles.pin} ${pinStyles.active} ${styles.userLocation}`} role="img" aria-label="Your approximate location"><span className={pinStyles.pinIcon}><Icon name="nearby" size={43} /></span><span className={pinStyles.pinLabel}>You are here</span></div>
          </Marker>}
          {clusters.map(feature => {
            const [longitude, latitude] = feature.geometry.coordinates;
            if (feature.properties.cluster) {
              const first = index.getLeaves(feature.properties.cluster_id, 1)[0];
              return <Marker ref={accessibleMarker} key={`cluster-${feature.properties.cluster_id}`} longitude={longitude} latitude={latitude} anchor="bottom" offset={[0, 7]}><MapPlacePin place={byId.get(first?.properties.placeId)} count={feature.properties.point_count} ariaLabel={`Zoom In to ${feature.properties.point_count} Places`} onClick={event => { event.stopPropagation(); mapRef.current?.flyTo({ center: [longitude, latitude], zoom: index.getClusterExpansionZoom(feature.properties.cluster_id), duration: duration() }); }} /></Marker>;
            }
            const place = byId.get(feature.properties.placeId);
            if (!place || selectedId === String(place.id)) return null;
            return <Marker ref={accessibleMarker} key={place.id} longitude={longitude} latitude={latitude} anchor="bottom" offset={[0, 7]}><MapPlacePin place={place} labelOnHover ariaLabel={`View ${place.name} on Map`} ariaControls={selected ? 'discover-place-preview' : undefined} onClick={event => { event.stopPropagation(); select(place); }} /></Marker>;
          })}
          {selected && <Marker ref={accessibleMarker} longitude={Number(selected.longitude)} latitude={Number(selected.latitude)} anchor="bottom" offset={[0, 7]}><MapPlacePin place={selected} selected ariaLabel={`Selected: ${selected.name}`} ariaControls="discover-place-preview" onClick={() => select(selected)} /></Marker>}
          {selected && !mobile && <Popup longitude={Number(selected.longitude)} latitude={Number(selected.latitude)} closeOnClick={false} closeButton={false} onClose={() => setSelectedId(null)} anchor="bottom" offset={84} maxWidth="350px" className={modalStyles.popup}>{preview}</Popup>}
        </MapCanvas>
        {ready && !error && !visible.length && <div className={styles.noPlaces} role="status"><h2>No Places Here Just Yet.</h2><p>{!places.length ? 'Try another search or category, or clear your filters.' : !coordinates.length ? 'These places don’t have map locations yet. Switch to List to explore them.' : 'Choose Show All Places, or try another area.'}</p></div>}
        {!ready && !error && <p className={styles.mapLoading} role="status">Opening the Map…</p>}
        {selected && mobile && <div className={styles.mobilePreview} role="region" aria-label={`Selected place: ${selected.name}`}>{preview}</div>}
      </div>
    </div>
    <p className={styles.mapHint}>Select a pin or a place to take a closer look. Pins with a number reveal more places as you zoom in.</p>
  </section>;
}
MapComponent.propTypes = { places: PropTypes.array.isRequired, nearby: PropTypes.shape({ latitude: PropTypes.number.isRequired, longitude: PropTypes.number.isRequired }), onClearNearby: PropTypes.func, selectedPlaceId: PropTypes.string, focusBounds: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.number)), pageValue: PropTypes.string, onPageChange: PropTypes.func.isRequired, onResultsChange: PropTypes.func };
