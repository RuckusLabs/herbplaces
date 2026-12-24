import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icons/Icon';
import { searchDirectory } from '../../utilities/directorySearch';
import { getPlacePhotos } from '../../utilities/placeDetails';
import { makerPath, makerPrice } from '../../utilities/makers';
import { MakerLogo } from '../Makers/MakerProfile';
import DirectorySearch from './DirectorySearch';
import { useDirectory } from './useDirectory';
import styles from './searchResults.module.scss';

export default function SearchResults() {
  const [params] = useSearchParams();
  const query = (params.get('q') || '').trim();
  const directory = useDirectory();
  const { loading, error, retry } = directory;
  const { topPlaces, topMakers, placeCount, makerCount } = searchDirectory(directory, query);
  const search = encodeURIComponent(query);
  const state = { unifiedSearch: query };
  const empty = !placeCount && !makerCount;

  return <main className={styles.page} id="main-content">
    <h1>Search results.</h1>
    <DirectorySearch initialQuery={query} directory={directory} />
    {loading ? <p role="status" className={styles.loading}>Searching places, makers and products…</p> : <>
      {error && <div className={styles.error} role="alert">
        <p>{error}</p>
        <button type="button" onClick={retry}>Try Again</button>
      </div>}
      {empty ? <div className={styles.empty}>
        {!error && <div role="status">
          <Icon name="sprout" size={62} />
          <h2>{query ? <>No matches for “{query}”.</> : 'Find a place or maker.'}</h2>
          {query && <p>Try a shorter name, a different city or a single product keyword.</p>}
        </div>}
        <div className={styles.browse}>
          <Link to="/map?view=list">Browse All Places <Icon name="line-arr" /></Link>
          <Link to="/makers">Browse All Makers <Icon name="line-arr" /></Link>
        </div>
      </div> : <div className={styles.results}>
        {!!placeCount && <section aria-labelledby="places-heading">
          <div className={styles.heading}>
            <h2 id="places-heading"><Icon name="line-pin" size={24} />Places to visit</h2>
            <Link to={query ? `/map?view=list&q=${search}` : '/map?view=list'}>All Places ({placeCount}) <Icon name="line-arr" /></Link>
          </div>
          {topPlaces.map(place => <article className={styles.entry} key={place.id}>
            <div className={styles.image}>
              <img alt="" src={place.coverPhoto || getPlacePhotos(place)[0] || '/assets/pages/home/hero.jpg'}
                onError={event => { event.currentTarget.hidden = true; }} />
            </div>
            <div>
              <h3><Link to={`/place/${place.urlSlug}`} state={state}>{place.name}</Link></h3>
              <p>{[place.city, place.state].filter(Boolean).join(', ') || place.tagline}</p>
            </div>
            <Icon name="line-arr" size={18} />
          </article>)}
        </section>}
        {!!makerCount && <section aria-labelledby="makers-heading">
          <div className={styles.heading}>
            <h2 id="makers-heading"><Icon name="line-bag" size={24} />Online makers</h2>
            <Link to={query ? `/makers?q=${search}` : '/makers'}>All Makers ({makerCount}) <Icon name="line-arr" /></Link>
          </div>
          {topMakers.map(({ maker, matches: [product] }) => <article className={styles.entry} key={maker.slug}>
            <div className={styles.logo}><MakerLogo maker={maker} /></div>
            <div>
              <h3><Link to={makerPath(maker)} state={state}>{maker.name}</Link></h3>
              {product ? <Link className={styles.product} to={makerPath(maker, product)} state={state}>
                {product.images[0] && <img src={product.images[0].url} alt="" />}
                <span>{product.name}</span>
                <span>{makerPrice(product.price)}</span>
              </Link> : <p>{maker.tagline || maker.description}</p>}
            </div>
            <Icon name="line-arr" size={18} />
          </article>)}
        </section>}
      </div>}
    </>}
  </main>;
}
