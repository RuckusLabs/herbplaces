import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useLocation, useParams, useSearchParams, Link, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { useAuth } from '../../contexts/AuthContext';
import { useManagement } from '../../contexts/ManagementContext';
import useGrowthProfiles from '../../hooks/useGrowthProfiles';
import { trackPlaceActivity } from '../../utilities/growthApi';
import PlaceHighlights, { PlacePrimaryAction, PlaceOperatingStatus, PlaceVisitorInfo } from '../../components/BusinessTools/PlaceHighlights';
import BusinessTools from '../../components/BusinessTools/BusinessTools';
import usePlaces from '../../hooks/usePlaces';
import { getOpeningHours, getPlacePhotos, getWebsiteUrl } from '../../utilities/placeDetails';
import { getPlaceCategories } from '../../utilities/placeFilters';
import { relatedPlaces } from '../../utilities/relatedPlaces';
import FavoriteButton from '../../components/FavoriteButton/FavoriteButton';
import Icon from '../../components/Icons/Icon';
import PlaceBadge from '../../components/PlaceBadge/PlaceBadge';
import List from '../../components/List/List';
import Reveal from '../../components/Reveal/Reveal';
import PhotoLightbox from '../../components/PhotoLightbox/PhotoLightbox';
import PlaceManagement from '../../components/PlaceManagement/PlaceManagement';
import Seo from '../../components/Seo/Seo';
import { getPlaceSeo } from '../../utilities/seo';
import styles from './place.module.scss';

const slideScrollLeft = (rail, slide) => Math.max(0, Math.min(slide.offsetLeft, rail.scrollWidth - rail.clientWidth));

export default function Place() {
  const { slug } = useParams();
  const { state } = useLocation();
  // Keep nearby coordinates and map state out of the public place URL.
  const directory = state?.directory;
  const unified = state?.unifiedSearch;
  const back = unified ? '/search?q=' + encodeURIComponent(unified) : { pathname: '/map', search: directory?.search || '' };
  const returnState = directory ? { returnToPlace: slug, restoreMap: directory.map } : undefined;
  const backLabel = unified ? 'Back to Search Results' : directory ? `Back to ${directory.count} ${directory.count === 1 ? 'Place' : 'Places'}` : 'All Places';
  const [params] = useSearchParams();
  const reportAction = ['layout','action','announcement','share','highlights','offerings','events','visitors','essentials'].includes(params.get('business'));
  const { places, loading, error, retry } = usePlaces();
  const publishedPlace = places.find(item => item.urlSlug === slug);
  const { user } = useAuth();
  const userId = user?.id;
  const management = useManagement();
  const growth = useGrowthProfiles();
  const publishedGrowthProfile = growth.profiles.find(item => item.place_id === String(publishedPlace?.id));
  const managesPlace = management.is_admin || management.memberships.some(item => String(item.place_id) === String(publishedPlace?.id));
  const placeId = publishedPlace?.id;
  const previewTargetId = useId();
  const [previewState, setPreviewState] = useState(null);
  const draftPreview = previewState && previewState.owner === userId && previewState.placeId === placeId ? previewState.content : null;
  const showingPreview = !!draftPreview;
  const place = draftPreview ? { ...publishedPlace, ...draftPreview } : publishedPlace;
  const onPreview = useCallback(content => { setPreviewState(content ? { owner: userId, placeId, content } : null); }, [userId, placeId]);
  const [growthPreviewState, setGrowthPreviewState] = useState(null);
  const growthDraft = managesPlace && growthPreviewState?.owner === userId && growthPreviewState?.placeId === placeId ? growthPreviewState.content : null;
  const onGrowthPreview = useCallback(content => { setGrowthPreviewState(content ? { owner: userId, placeId, content } : null); }, [userId, placeId]);
  const growthProfile = growthDraft ? { ...publishedGrowthProfile, content: growthDraft } : publishedGrowthProfile;

  const [photoIndex, setPhotoIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [photoRatios, setPhotoRatios] = useState({});
  const [gallerySize, setGallerySize] = useState({ width: 0, height: 0 });
  const gallery = useRef(null);
  const activePhoto = useRef(0);
  const thumbnails = useRef(null);
  const requestedPhoto = useRef(null);
  const photos = getPlacePhotos(place);
  const hasPhotos = photos.length > 0;

  useEffect(() => {
    setPhotoIndex(0);
    setLightboxIndex(null);
    activePhoto.current = 0;
    requestedPhoto.current = null;
    thumbnails.current?.scrollTo({ left: 0, behavior: 'instant' });
    gallery.current?.scrollTo({ left: 0, behavior: 'instant' });
  }, [slug, place?.content_version, showingPreview, photos.length]);

  useEffect(() => {
    const element = gallery.current;
    if (!element || !('ResizeObserver' in window)) return;
    const observer = new ResizeObserver(() => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      setGallerySize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [place?.id, hasPhotos]);

  useEffect(() => {
    const element = gallery.current;
    const slide = element?.querySelector(`[data-photo-index="${activePhoto.current}"]`);
    if (slide) element.scrollTo({ left: slideScrollLeft(element, slide), behavior: 'instant' });
  }, [gallerySize, photoRatios]);

  useEffect(() => {
    const rail = thumbnails.current;
    const thumb = rail?.children[photoIndex];
    if (thumb) rail.scrollTo({ left: thumb.offsetLeft - (rail.clientWidth - thumb.clientWidth) / 2, behavior: 'instant' });
  }, [photoIndex]);

  const showPhoto = index => {
    if (!hasPhotos) return;
    const next = (index + photos.length) % photos.length;
    const element = gallery.current;
    const slide = element?.querySelector(`[data-photo-index="${next}"]`);
    if (!slide) return;
    requestedPhoto.current = next;
    activePhoto.current = next;
    setPhotoIndex(next);
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    element.scrollTo({ left: slideScrollLeft(element, slide), behavior });
  };
  const photoWidth = photo => gallerySize.width ? Math.min(gallerySize.width, Math.max(140, gallerySize.height * (photoRatios[photo] || 4 / 3))) : undefined;

  useEffect(() => {
    if (placeId && !management.loading && !managesPlace && !showingPreview) trackPlaceActivity(placeId, 'profile_view');
  }, [placeId, management.loading, managesPlace, showingPreview, photos.length]);

  if (loading) return <main id="main-content" className={styles.page}><div className={styles.loading} role="status"><Icon name="sprout" size={60} /><p>Getting to Know This Little Place…</p></div></main>;
  if (!place) return <main id="main-content" className={styles.page}>{!error && <Helmet><title>Place Not Found | Little Herb Places</title><meta name="robots" content="noindex,follow" /></Helmet>}<div className={styles.loading}><Icon name="leaf" size={64} /><h1>{error ? 'A Little Pause in the Garden.' : 'A Little Off the Beaten Path.'}</h1><p>{error || 'We couldn’t find this little place.'}</p>{error && <button className="button" onClick={retry}>Try Again</button>}<Link className="button" to={back} state={returnState}>{backLabel}</Link></div></main>;

  const tags = getPlaceCategories(place);
  const website = getWebsiteUrl(place.website);
  const location = [place.city, place.state].filter(Boolean).join(', ');
  const address = [place.address, [location, place.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const others = relatedPlaces(publishedPlace, places);
  const hours = getOpeningHours(place.hours);
  const firstHours = hours.find(line => !/closed/i.test(line)) || hours[0];
  const storyHeading = tags[0]?.id === 'shops' ? 'About the shop' : 'About this place';
  const track = kind => { if (!managesPlace && !showingPreview) trackPlaceActivity(place.id, kind); };

  if (managesPlace && params.get('business') === 'share') return <Navigate to={`/business-tools?place=${placeId}&tab=activity`} replace />;

  return <><div id={previewTargetId} className={styles.previewMount} /><main id="main-content" className={styles.page}>
    <Seo metadata={getPlaceSeo(publishedPlace)} />
    {(draftPreview || growthDraft) && <Helmet><meta name="robots" content="noindex,nofollow" /></Helmet>}
    <div className={styles.crumb}>
      <Link to={back} state={returnState} replace={!!directory} className={styles.backLink}><Icon name="arrow" size={15} />{backLabel}</Link>
      <FavoriteButton itemId={place.id} className={styles.saveButton} showText />
    </div>
    <div className={styles.editAction}><PlaceManagement key={place.id} place={publishedPlace} placement="top" onPreview={onPreview} previewTargetId={previewTargetId} previewing={!!draftPreview || !!growthDraft} /></div>
    {managesPlace && !showingPreview && <BusinessTools view="editor" key={`${userId}:${placeId}`} place={publishedPlace} onChanged={growth.refresh} onPreview={onGrowthPreview} previewing={!!growthDraft} previewTargetId={previewTargetId} />}
    {reportAction && !managesPlace && !management.loading && !showingPreview && <p className={styles.reportSignIn}>{!user ? <><Link to={`/login?next=${encodeURIComponent(`/place/${slug}?${params}`)}`}>Sign In to Open Your Business Tools</Link> and continue from your report.</> : <>Business tools are available to approved managers. <Link to="/my-places">Check Your Management Access</Link>.</>}</p>}
    <div className={`${styles.layout} ${!hasPhotos ? styles.noPhotos : ''}`}>
    {hasPhotos && <><section className={`${styles.photos} ${photos.length === 1 ? styles.single : ''}`} aria-label={`Photos of ${place.name}`} aria-roledescription="carousel">
      <div className={styles.photoFrame} style={{ '--photo-ratio': photoRatios[photos[0]] }}>
        <div ref={gallery} className={styles.photoGallery} tabIndex={0} onPointerDown={() => { requestedPhoto.current = null; }} onWheel={() => { requestedPhoto.current = null; }} aria-label="Photo gallery. Use the left and right arrow keys to browse." onKeyDown={event => { if (['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); showPhoto(photoIndex + (event.key === 'ArrowRight' ? 1 : -1)); } }} onScroll={event => {
          const element = event.currentTarget;
          const left = element.scrollLeft;
          let next = 0; let distance = Infinity;
          for (const [index, slide] of [...element.children].entries()) {
            const delta = Math.abs(slide.offsetLeft - left);
            if (delta < distance) { distance = delta; next = index; }
          }
          if (requestedPhoto.current !== null) {
            const target = element.children[requestedPhoto.current];
            if (!target || Math.abs(slideScrollLeft(element, target) - left) > 2) return;
            next = requestedPhoto.current;
            requestedPhoto.current = null;
          } else if (element.scrollWidth > element.clientWidth && left >= element.scrollWidth - element.clientWidth - 2) {
            next = photos.length - 1;
          }
          activePhoto.current = next; setPhotoIndex(next);
        }}>
          {photos.map((photo, index) => <button type="button" key={`${place.id}-${photo}`} data-photo-index={index} style={{ width: photos.length === 1 ? '100%' : photoWidth(photo) || '100%' }} className={styles.gallerySlide} aria-label={`Open Photo ${index + 1} of ${photos.length} in Full View`} onClick={() => { showPhoto(index); setLightboxIndex(index); }}><img src={photo} width="1200" height="700" alt={place.photo_alt?.[photo] || `${place.name} — photo ${index + 1} of ${photos.length}`} className={styles.galleryPhoto} onLoad={event => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (!naturalWidth || !naturalHeight) return;
            const ratio = naturalWidth / naturalHeight;
            setPhotoRatios(previous => previous[photo] === ratio ? previous : { ...previous, [photo]: ratio });
          }} loading={index === 0 ? 'eager' : 'lazy'} decoding="async" onError={event => { if (!event.currentTarget.src.endsWith('/assets/pages/home/hero.jpg')) event.currentTarget.src = '/assets/pages/home/hero.jpg'; }} /></button>)}
        </div>
        <div className={styles.galleryTools}>
          {photos.length > 1 && <div className={styles.galleryPaging}>
            <button className={`${styles.galleryNav} ${styles.previous}`} aria-label="Previous Photo" onClick={() => showPhoto(photoIndex - 1)}><Icon name="arrow" size={18} /></button>
            <span className={styles.counter} aria-live="polite">{photoIndex + 1} / {photos.length}</span>
            <button className={styles.galleryNav} aria-label="Next Photo" onClick={() => showPhoto(photoIndex + 1)}><Icon name="arrow" size={18} /></button>
          </div>}
          <button className={styles.openPhoto} aria-label="View Full Image" onClick={() => setLightboxIndex(photoIndex)}>
            <Icon name={photos.length > 1 ? 'grid' : 'expand'} size={17} />
            {photos.length > 1 ? `All ${photos.length} Photos` : 'View Full Image'}
          </button>
        </div>
      </div>
      {photos.length > 1 && <div ref={thumbnails} className={styles.thumbnails} aria-label="Choose a photo">{photos.map((photo, index) => <button key={photo} aria-label={`View Photo ${index + 1}`} aria-pressed={photoIndex === index} className={styles.thumbnail} onClick={() => showPhoto(index)}><img src={photo} width="90" height="65" alt="" loading="lazy" decoding="async" /></button>)}</div>}

    </section>
    <PhotoLightbox photos={photos} descriptions={place.photo_alt} index={lightboxIndex} name={place.name} onClose={() => setLightboxIndex(null)} onChange={index => { setLightboxIndex(index); showPhoto(index); }} /></>}
      <aside className={styles.visit} aria-label="Plan a Little Visit.">
        <div className={styles.summary}>
          <header>
            <p className={styles.location}>{location}<PlaceBadge place={place} className={styles.recognition} /></p>
            <h1>{place.name}</h1>
            {place.tagline && <p className={styles.tagline}>{place.tagline}</p>}
          </header>
          <PlaceOperatingStatus profile={growthProfile} />
          <div className={styles.facts}>
            {address && <div>
              <Icon name="line-pin" size={19} /><h3 className="sr-only">Address</h3><p>{address}</p>
            </div>}
            <div>
              <Icon name="clock" size={19} /><h3 className="sr-only">Opening hours</h3>
              {hours.length > 1 ? <a href="#opening-hours">{firstHours} <span className={styles.moreHours}>Full Hours</span></a>
                : <p>{firstHours || 'Opening hours haven’t been added here. Check with the business before visiting.'}</p>}
            </div>
            {place.phone && <div>
              <Icon name="phone" size={19} /><h3 className="sr-only">Phone</h3>
              <a href={`tel:${place.phone}`} onClick={() => track('phone_click')}>{place.phone}</a>
            </div>}
          </div>
          <div className={styles.visitActions}>
            {address && <a className="button" onClick={() => track('directions_click')} href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer">
              Get Directions <Icon name="line-compass" size={19} />
            </a>}
            {website && <a className={`button ${styles.outline}`} href={website} onClick={() => track('website_click')} target="_blank" rel="noopener noreferrer">
              Website <Icon name="arrow" size={18} />
            </a>}
            <PlacePrimaryAction profile={growthProfile} now={growth.now} placeId={String(place.id)} track={!managesPlace && !showingPreview} />
          </div>
        </div>
        <div className={styles.visitMore}>
          {hours.length > 1 && <section className={styles.hours} id="opening-hours">
            <h2>Opening hours</h2>
            <ul>{hours.map((line, index) => {
              // Only split a label from its times when the listing provides a separator.
              const parts = line.match(/^([^:0-9]+:)\s+(.+)$/);
              return <li key={index}>{parts ? <><span>{parts[1]} </span><b>{parts[2]}</b></> : line}</li>;
            })}</ul>
          </section>}
          <PlaceVisitorInfo profile={growthProfile} now={growth.now} />
          <div className={styles.links}>
            {(place.social_links || []).map((link, index) => getWebsiteUrl(link.url) && <a className="button" href={getWebsiteUrl(link.url)} key={index} target="_blank" rel="noopener noreferrer"><Icon name="link" size={20} />{link.label}<Icon name="arrow" size={17} /></a>)}
            <PlaceManagement key={place.id} place={publishedPlace} placement="visit" />
          </div>
        </div>
      </aside>
      <Reveal as="section" className={styles.story}>
        {place.description && <><h2>{storyHeading}</h2>{place.description.split(/\n+/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</>}
        {tags.length > 0 && <ul className={styles.tags} aria-label="Place Tags">
          {tags.map(tag => <li key={tag.id}>
            <Link to={`/map?category=${tag.id}`} className={styles.tag}>{tag.name}</Link>
          </li>)}
        </ul>}
      </Reveal>
      {growthProfile && <PlaceHighlights className={styles.listingExtras} profile={growthProfile} now={growth.now} placeId={String(place.id)} track={!managesPlace && !showingPreview} />}
    </div>
    {others.length > 0 && <Reveal className={styles.related}><div className={styles.sectionHeading}><h2>Keep Wandering.</h2><Link to="/map" className="button">Explore All Places <Icon name="arrow" size={17} /></Link></div><List places={others} /></Reveal>}
  </main></>;
}
