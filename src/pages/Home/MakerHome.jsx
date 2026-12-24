import PropTypes from 'prop-types';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icons/Icon';
import ListComponent from '../../components/List/List';
import HeroMap from '../../components/HeroMap/HeroMap';
import { makerPath, makerPrice } from '../../utilities/makers';
import DirectorySearch from './DirectorySearch';
import { useDirectory } from './useDirectory';
import styles from './makerHome.module.scss';

// Give each maker a turn before showing a second product from any one shop.
function shelfItems(makers) {
  const shops = makers.map(maker => ({ maker, items: maker.products.filter(item => item.images[0]?.url).slice(0, 4) }));
  const shelf = [];
  for (let index = 0; index < 4; index++) {
    for (const { maker, items } of shops) {
      if (items[index]) shelf.push({ maker, product: items[index] });
      if (shelf.length === 4) return shelf;
    }
  }
  return shelf;
}

function ProductShelf({ makers, loading }) {
  const items = shelfItems(makers);
  return <section className={styles.tint} aria-labelledby="goods-title">
    <div className={styles.row}>
      <div className={styles.heading}>
        <h2 id="goods-title">Made in small batches.</h2>
        <Link to="/makers">All Makers <Icon name="line-arr" /></Link>
      </div>
      {loading ? <p role="status">Finding products…</p> : !!items.length && <div className={styles.shelf}>
        {items.map(({ maker, product }) => <article key={makerPath(maker, product)}>
          <Link className={styles.item} to={makerPath(maker, product)}>
            <img src={product.images[0].url} alt={product.images[0].alt || ''} loading="lazy" />
            <strong>{product.name}</strong>
            <span>{makerPrice(product.price)}</span>
          </Link>
          <Link className={styles.brand} to={makerPath(maker)}>
            {maker.logo ? <img src={maker.logo} alt="" loading="lazy" /> : <Icon name="line-bag" size={22} />}
            {maker.name}
          </Link>
        </article>)}
      </div>}
      <p className={styles.sell}>Make your own herbal goods? <Link to="/the-little-garden/maker">Explore Maker Membership</Link></p>
    </div>
  </section>;
}

ProductShelf.propTypes = { makers: PropTypes.array.isRequired, loading: PropTypes.bool.isRequired };

export default function MakerHome() {
  const directory = useDirectory();
  return <main id="main-content" className={styles.home}>
    <Helmet>
      <title>Find Herb Shops, Apothecaries &amp; Herbalists | Little Herb Places</title>
      <meta name="description" content="Explore independent herb shops, herbalists and gardens near you, or shop herbal goods online from small makers." />
    </Helmet>
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.copy}>
        <h1 id="hero-title">A little closer<br />to nature.</h1>
        <p className={styles.lede}>Find a nearby apothecary, an herbalist to learn from or a maker whose goods you can shop from home.</p>
        <DirectorySearch directory={directory} shortcuts />
      </div>
      <HeroMap />
    </section>
    <section className={styles.row} aria-labelledby="places-title">
      <div className={styles.heading}>
        <h2 id="places-title">Places worth a visit.</h2>
        <Link to="/map?view=list">All Places <Icon name="line-arr" /></Link>
      </div>
      <ListComponent limit={3} prioritizeFeatured />
    </section>
    <ProductShelf makers={directory.makers} loading={directory.makersLoading} />
  </main>;
}
