import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import PropTypes from 'prop-types';
import Icon from '../../components/Icons/Icon';
import Pagination from '../../components/Pagination/Pagination';
import Seo from '../../components/Seo/Seo';
import { useAuth } from '../../contexts/AuthContext';
import { makerCheckoutEnabled, makerCheckoutNotice, makerSalesPath } from '../../utilities/makerPlan';
import { getMakerSeo } from '../../utilities/seo';
import { paginatePlaces } from '../../utilities/pagination';
import { getPublicMakers, getPublicMaker } from '../../utilities/makerApi';
import { makerMatches, makerPath, makerPrice, productExcerpt } from '../../utilities/makers';
import MakerProfile, { MakerLogo } from './MakerProfile';
import styles from './makers.module.scss';

const countLabel = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

function SearchResult({ maker, matches, query, navigation }) {
  const profile = makerPath(maker);
  return <article className={styles.match}>
    <header className={styles.matchHeader}>
      <MakerLogo maker={maker} />
      <div>
        <h2><Link to={profile} state={navigation}>{maker.name}</Link></h2>
        <p>{maker.tagline || maker.description}</p>
      </div>
      <Link className={styles.listLink} to={profile} state={navigation}>
        {maker.products.length > 1 ? `All ${maker.products.length} Products` : 'View Profile'} <Icon name="arrow" size={16} />
      </Link>
    </header>
    {matches.length > 0 && <div className={styles.matchGrid}>
      {matches.map(product => {
        const cover = product.images[0];
        const { before, match, after } = productExcerpt(product.description, query);
        return <Link key={product.slug} to={makerPath(maker, product)} state={navigation} className={styles.matchProduct}>
          <span className={styles.productImage}>
            {cover ? <img src={cover.url} loading="lazy" alt={cover.alt || ''} /> : <Icon name="craft" size={60} />}
          </span>
          <strong>{product.name}<Icon name="arrow" size={18} /></strong>
          <span>{makerPrice(product.price)}</span>
          <p>{before}{match && <mark>{match}</mark>}{after}</p>
        </Link>;
      })}
    </div>}
  </article>;
}
SearchResult.propTypes = {
  maker: PropTypes.object.isRequired, matches: PropTypes.array.isRequired,
  query: PropTypes.string.isRequired, navigation: PropTypes.object.isRequired,
};

function Directory({ makers }) {
  const { user } = useAuth();
  const start = user ? '/my-maker' : makerSalesPath;
  const [params, setParams] = useSearchParams();
  const query = (params.get('q') || '').trim();
  const [input, setInput] = useState(query);
  useEffect(() => setInput(query), [query]);
  const groups = makerMatches(makers, query);
  const products = groups.reduce((sum, group) => sum + group.matches.length, 0);
  const withProducts = groups.filter(group => group.matches.length).length;
  const results = paginatePlaces(groups, params.get('page'));
  const navigation = { directorySearch: params.toString() };
  const search = (q, page = 1) => setParams({ ...(q && { q }), ...(page > 1 && { page }) });
  return <div className={styles.directory}>
    <header className={styles.directoryHead}>
      <h1 className={styles.title}>Meet the makers.</h1>
      <Link to={start} className={styles.listLink}>{makerCheckoutEnabled ? 'List Your Products' : user ? 'My Maker Profile' : 'Maker Membership'} <Icon name="arrow" size={17} /></Link>
    </header>
    <form role="search" className={styles.search} onSubmit={event => { event.preventDefault(); search(input.trim()); }}>
      <Icon name="search" size={23} />
      <input type="search" name="q" aria-label="Search makers and products" placeholder="Search makers and products" value={input} onChange={e => setInput(e.target.value)} maxLength={120} />
      <button className="button">Search <Icon name="arrow" size={18} /></button>
    </form>
    <div className={styles.count}>
      <p role="status">{products ? <>
        {countLabel(products, 'product')} from {countLabel(withProducts, 'maker')}
        {withProducts < groups.length && <> · {countLabel(groups.length - withProducts, 'other maker')}</>}
      </> : countLabel(results.total, 'maker')}</p>
      {query && <button type="button" onClick={() => search('')}>Clear Search <span aria-hidden="true">×</span></button>}
    </div>
    {results.items.length && query ? results.items.map(group =>
      <SearchResult key={group.maker.slug} {...group} query={query} navigation={navigation} />
    ) : results.items.length ? <div className={styles.grid}>{results.items.map(({maker}) => <Link className={styles.card} to={makerPath(maker)} state={navigation} key={maker.slug}>
      <div className={styles.banner}>{maker.banner && <img src={maker.banner} alt="" loading="lazy" />}</div>
      <div className={styles.cardBody}>
        <MakerLogo maker={maker} />
        <h2>{maker.name}</h2>
        <p>{maker.tagline || maker.description}</p>
        <span className={styles.cardFoot}>{maker.products.length ? `${maker.products.length} featured product${maker.products.length === 1 ? '' : 's'}` : 'View Profile'}<Icon name="arrow" size={19} /></span>
      </div>
    </Link>)}</div> : <div className={styles.empty}>
      <Icon name="craft" size={62} />
      <h2>{query ? 'No makers found' : makerCheckoutEnabled ? 'Be the first maker here.' : 'Meet our first makers soon.'}</h2>
      {query ? <p>Try a different product or a shorter name.</p> : makerCheckoutEnabled
        ? <Link className="button" to={start}>Start a Maker Profile</Link>
        : <><p>{makerCheckoutNotice}</p><Link className="button" to={makerSalesPath}>Explore Maker Membership</Link></>}
    </div>}
    <Pagination {...results} noun="makers" onChange={page => search(query, page)} />
  </div>;
}
Directory.propTypes = { makers: PropTypes.array.isRequired };

export default function Makers() {
  const { slug, productSlug } = useParams();
  const { state: navigation } = useLocation();
  const directorySearch = navigation?.directorySearch || '';
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState({});
  useEffect(() => {
    let generation = 0;
    const load = () => {
      const current = ++generation;
      const request = slug ? getPublicMaker(slug) : getPublicMakers();
      request.then(data => { if (current === generation) setState({ slug, productSlug, data }); })
        .catch(() => { if (current === generation) setState({ slug, productSlug, error: true }); });
    };
    load();
    window.addEventListener('focus', load);
    return () => { generation++; window.removeEventListener('focus', load); };
  }, [slug, productSlug, retry]);
  const maker = state.data;
  const product = productSlug && maker?.products?.find(p => p.slug === productSlug);
  let content, metadata;
  if (state.slug !== slug || state.productSlug !== productSlug || (!state.error && maker === undefined)) content = <p className="route-loading" role="status">Loading makers…</p>;
  else if (state.error) content = <div className={styles.empty}><p role="alert">We couldn’t load makers right now.</p>
    <button className="button" onClick={() => { setState({}); setRetry(value => value + 1); }}>Try Again</button></div>;
  else if (!slug) content = <Directory makers={maker} />;
  else if (!maker || (productSlug && !product)) content = <div className={styles.empty}>
    <h1>{maker ? 'This product is unavailable.' : 'This maker is unavailable.'}</h1>
    <Link to={maker ? makerPath(maker) : { pathname: '/makers', search: directorySearch }} state={navigation}>{maker ? `Visit ${maker.name}` : 'Explore Makers'}</Link></div>;
  else {
    metadata = getMakerSeo(maker, product);
    content = <MakerProfile maker={maker} product={product} directorySearch={directorySearch} unifiedSearch={navigation?.unifiedSearch} />;
  }
  return <main id="main-content" className={styles.page}><Seo metadata={metadata} />{content}</main>;
}
