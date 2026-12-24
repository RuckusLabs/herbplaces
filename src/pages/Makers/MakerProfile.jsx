import { useState } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import Icon from '../../components/Icons/Icon';
import PhotoLightbox from '../../components/PhotoLightbox/PhotoLightbox';
import { makerLink, makerPath, makerPrice } from '../../utilities/makers';
import styles from './makers.module.scss';

export function MakerLogo({ maker }) {
  return <span className={styles.logo}>{maker.logo
    ? <img src={maker.logo} alt="" />
    : <span>{maker.name.trim().slice(0, 1) || <Icon name="craft" size={42} />}</span>}</span>;
}
MakerLogo.propTypes = { maker: PropTypes.object.isRequired };

function ProductGallery({ product }) {
  const { images, video, name } = product;
  const [selected, select] = useState(0);
  const [expanded, expand] = useState(null);
  const photo = images[selected];
  const count = images.length + Number(!!video);
  if (!count) return null;
  return <section aria-label="Product media" className={styles.gallery}>
    <div className={styles.stage}>
      {photo ? <button type="button" aria-label="Enlarge Product Photo" onClick={() => expand(selected)}>
        <img src={photo.url} alt={photo.alt || name} />
        <span><Icon name="expand" size={19} /></span>
      </button> : <video controls playsInline preload="metadata" aria-label={`${name} video`} src={video} />}
    </div>
    {count > 1 && <div className={styles.thumbs}>
      {images.map((image, index) => <button type="button" key={index} aria-label={`Show Photo ${index + 1}`} aria-pressed={selected === index} onClick={() => select(index)}><img src={image.url} alt="" /></button>)}
      {video && <button type="button" aria-pressed={!photo} onClick={() => select(images.length)}><span aria-hidden="true">▶</span>Video</button>}
    </div>}
    {expanded !== null && <PhotoLightbox photos={images.map(image => image.url)} descriptions={Object.fromEntries(images.map(image => [image.url, image.alt]))}
      name={name || 'Product'} index={expanded} onChange={index => { expand(index); select(index); }} onClose={() => expand(null)} />}
  </section>;
}
ProductGallery.propTypes = { product: PropTypes.object.isRequired };

function ShopLink({ href, children }) {
  const link = makerLink(href);
  return link ? <a className={`button ${styles.action}`} href={link} rel="sponsored noopener noreferrer" target="_blank">{children}<Icon name="arrow" size={18} /><span className="sr-only"> (opens in a new tab)</span></a> : null;
}
ShopLink.propTypes = { href: PropTypes.string, children: PropTypes.node.isRequired };

export default function MakerProfile({ maker, product = null, preview = false, directorySearch = '', unifiedSearch }) {
  const [previewProduct, setPreviewProduct] = useState(null);
  const item = preview ? previewProduct : product;
  const name = maker.name || 'Your maker name';
  const Heading = preview ? 'h2' : 'h1';
  const navigation = { directorySearch, unifiedSearch };
  const directory = unifiedSearch ? '/search?q=' + encodeURIComponent(unifiedSearch) : { pathname: '/makers', search: directorySearch };
  const fromSearch = unifiedSearch || new URLSearchParams(directorySearch).has('q');
  const showPreview = next => {
    setPreviewProduct(next);
    requestAnimationFrame(() => document.getElementById('maker-preview-heading')?.focus());
  };
  const headingProps = preview ? { id: 'maker-preview-heading', tabIndex: -1 } : {};
  if (item) {
    const byline = <><MakerLogo maker={maker} />{name}</>;
    return <article className={preview ? `${styles.profile} ${styles.preview}` : styles.profile}>
      <div className={styles.crumbs}>{preview
        ? <button type="button" onClick={() => showPreview(null)}>← Back to Profile</button>
        : <><Link to={directory}>{fromSearch ? 'Search Results' : 'Makers'}</Link><span>/</span><Link to={makerPath(maker)} state={navigation}>{name}</Link></>}</div>
      <div className={`${styles.product} ${!item.images.length && !item.video ? styles.textOnly : ''}`}>
        <ProductGallery product={item} key={[item.slug, item.video, ...item.images.map(image => image.url)].join('|')} />
        <div className={styles.details}>
          {preview ? <button type="button" className={styles.byline} onClick={() => showPreview(null)}>{byline}</button>
            : <Link className={styles.byline} to={makerPath(maker)} state={navigation}>{byline}</Link>}
          <Heading {...headingProps} className={styles.title}>{item.name || 'Untitled product'}</Heading>
          {makerPrice(item.price) && <p className={styles.price}>{makerPrice(item.price)} <small>USD</small></p>}
          <p className={styles.story}>{item.description}</p>
          <ShopLink href={item.buy_url}>Shop with {name}</ShopLink>
          {makerLink(item.buy_url) && <p className={styles.caption}>Checkout and shipping are handled by the maker.</p>}
        </div>
      </div>
    </article>;
  }

  return <article className={preview ? `${styles.profile} ${styles.preview}` : styles.profile}>
    {!preview && <div className={styles.crumbs}><Link to={directory}>← {fromSearch ? 'Search Results' : 'All Makers'}</Link></div>}
    <header className={styles.brand}>
      <div className={styles.banner}>{maker.banner && <img src={maker.banner} alt="" />}</div>
      <div className={styles.intro}>
        <MakerLogo maker={maker} />
        <div>
          <Heading {...headingProps} className={styles.title}>{name}</Heading>
          {maker.tagline && <p className={styles.tagline}>{maker.tagline}</p>}
        </div>
        <ShopLink href={maker.website}>Visit Website</ShopLink>
      </div>
      {maker.description && <p className={styles.story}>{maker.description}</p>}
    </header>
    {maker.products.length > 0 && <section className={styles.collection} aria-label="Featured products">
      <h2>Featured products</h2>
      <div className={styles.products}>
        {maker.products.map((p, index) => {
          const cover = p.images[0];
          const contents = <>
            <span className={styles.productImage}>
              {cover ? <img loading="lazy" src={cover.url} alt={cover.alt || ''} /> : <Icon name="craft" size={76} />}
              {p.video && <span className={styles.videoBadge}><span aria-hidden="true">▶</span> Video</span>}
            </span>
            <span className={styles.productName}><strong>{p.name || 'Untitled product'}</strong><span>{makerPrice(p.price)}</span></span>
          </>;
          return preview ? <button className={styles.productCard} type="button" key={index} onClick={() => showPreview(p)}>{contents}</button>
            : <Link className={styles.productCard} key={p.slug} to={makerPath(maker, p)} state={navigation}>{contents}</Link>;
        })}
      </div>
    </section>}
  </article>;
}
MakerProfile.propTypes = { maker: PropTypes.object.isRequired, product: PropTypes.object, preview: PropTypes.bool, directorySearch: PropTypes.string, unifiedSearch: PropTypes.string };
