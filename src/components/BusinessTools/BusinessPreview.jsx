import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import Icon from '../Icons/Icon';
import Modal from '../Modal/Modal';
import PhotoLightbox from '../PhotoLightbox/PhotoLightbox';
import styles from './businessPreview.module.scss';

const photo = (name, alt) => ({ src: `/assets/examples/${name}.webp`, alt });
const shop = photo('shop-interior', 'Warm sunlight across a plant-filled shop and wooden workshop table');
const jars = photo('tea-jars', 'Glass jars filled with colorful loose-leaf tea blends');
const herbs = photo('herb-spoons', 'Five wooden scoops holding different dried herbs and petals');
const pouring = photo('tea-pouring', 'A hand pouring tea from a glass teapot into a cup outdoors');
const tea = photo('chamomile-tea', 'Chamomile blossoms floating in a dark ceramic cup of tea');
const photos = [shop, jars, herbs, tea];
const descriptions = Object.fromEntries(photos.map(image => [image.src, image.alt]));
const credits = [
  ['Orhan Pergel', 'https://unsplash.com/photos/W074RWPKjcQ'],
  ['Tropical Tea', 'https://unsplash.com/photos/BUP1_QfksKk'],
  ['Carmen Grobler', 'https://unsplash.com/photos/0i2y63hc7fo'],
  ['Julia Ivanina', 'https://unsplash.com/photos/IWHX5Jdr9UI'],
  ['Gaia&Co', 'https://unsplash.com/photos/1X7SJhapVLM'],
];

const offerings = [
  {
    image: tea, title: 'Seasonal Tea Blend', price: '$18 · 50 g pouch',
    detail: 'Whole chamomile flowers, lemon balm and rose petals. We blend the leaves by hand and pack them in a resealable pouch.',
  },
  {
    image: pouring, title: 'Tea Consultation', price: '$65 · 60 minutes',
    detail: 'Taste three infusions with our tea blender. Take home your own blend and a set of brewing notes.',
  },
  {
    image: herbs, title: 'Seasonal Tea Workshop', price: '$35 · Saturdays, 2–4 pm',
    detail: 'Join us at the tasting table to explore six herbs through scent, touch and taste. All ingredients, tasting cups and a recipe booklet are included.',
  },
];

function Highlights() {
  return <>
    <section className={styles.news}>
      <h3>New on the tea shelf</h3>
      <p>Our autumn blends are here. Stop in for a cup of our new orange peel and cinnamon tea at the tasting table.</p>
    </section>
    <section className={styles.offerings}>
      <h3>Teas, tastings and classes</h3>
      {offerings.map(({ image, title, price, detail }) => <details key={title}>
        <summary>
          <img src={image.src} alt={image.alt} width="64" height="64" loading="lazy" />
          <span><strong>{title}</strong>{price}</span>
        </summary>
        <p>{detail}</p>
      </details>)}
    </section>
  </>;
}

export default function BusinessPreview({ growth = false }) {
  const [photoIndex, selectPhoto] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [listingOpen, setListingOpen] = useState(false);
  const titleId = useId();
  const selected = photos[photoIndex];
  const move = direction => selectPhoto(index => (index + direction + photos.length) % photos.length);
  const gallery = <section className={styles.gallery} aria-label="Example listing photo gallery">
    <div className={styles.stage}>
      <button type="button" className={styles.photo} aria-haspopup="dialog" onClick={() => setViewerOpen(true)}
        aria-label={`Open Example Photo ${photoIndex + 1} in Full View`}>
        <img src={selected.src} alt={selected.alt} width="1100" height="550" />
      </button>
      <span className={styles.badge}>Fictional listing</span>
      <button type="button" aria-label="View Full Image" aria-haspopup="dialog" className={styles.full} onClick={() => setViewerOpen(true)}>
        <Icon name="expand" size={18} />
      </button>
    </div>
    <div className={styles.rail}>
      <button type="button" aria-label="Previous Example Photo" onClick={() => move(-1)}><Icon name="line-arr" className={styles.previous} /></button>
      {photos.map((image, index) => <button type="button" key={image.src} className={styles.thumb}
        onClick={() => selectPhoto(index)} aria-label={`View Example Photo ${index + 1}`} aria-pressed={photoIndex === index}>
        <img src={image.src} alt="" width="90" height="60" />
      </button>)}
      <button type="button" aria-label="Next Example Photo" onClick={() => move(1)}><Icon name="line-arr" /></button>
    </div>
    <span className="sr-only" aria-live="polite">Photo {photoIndex + 1} of {photos.length}. {selected.alt}</span>
  </section>;

  return <figure className={styles.preview} aria-label="Example Bloom business listing">
    {gallery}
    <figcaption className={styles.caption}>
      <p className={styles.location}><Icon name="line-pin" size={17} />Portland, OR</p>
      <h2>Willow &amp; Root Apothecary</h2>
      <p>Loose-leaf teas, bulk herbs and hands-on blending classes.</p>
      <div className={styles.visit}>
        <h3>Plan a Little Visit.</h3>
        <button type="button" aria-haspopup="dialog" onClick={() => setListingOpen(true)}>View Sample Listing <Icon name="line-arr" size={16} /></button>
      </div>
      <div className={styles.details}>
        <span><Icon name="line-shop" size={17} />123 Example Lane</span>
        <span><Icon name="line-clock" size={17} />Tue–Fri 10 am–6 pm · Sat 10 am–4 pm</span>
      </div>
    </figcaption>

    <Modal open={listingOpen} onClose={() => setListingOpen(false)} labelledBy={titleId}
      className={styles.listing} contentClassName={styles.body} closeLabel="Close Sample Listing">
      <header>
        <p>Fictional Bloom listing</p>
        <h2 id={titleId}>Willow &amp; Root Apothecary</h2>
      </header>
      <div className={styles.scroll} role="region" aria-label="Sample listing details" tabIndex={0}>
        {gallery}
        <div className={styles.about}>
          <section>
            <h3>About the shop</h3>
            <p>Our neighborhood apothecary in Portland, Oregon, is home to loose-leaf teas, dried herbs and gifts from local makers. Bring a clean jar for a refill or let us put together a gift.</p>
            <p>Pull up a chair at the tasting table. We’ll open the jars, share brewing tips and help you find a blend you love.</p>
          </section>
          <aside>
            <h3>Plan a Little Visit.</h3>
            <p><Icon name="line-pin" size={18} />123 Example Lane<br />Portland, OR 97214</p>
            <p><Icon name="line-clock" size={18} />Tue–Fri 10 am–6 pm<br />Sat 10 am–4 pm<br />Sun–Mon closed</p>
            <p><Icon name="phone" size={18} />(503) 555-0142</p>
          </aside>
        </div>
        {growth && <>
          <p className={styles.access}><strong>Access and languages</strong> Our entrance is step-free, with wide aisles and seating at the tasting table. We speak English and Spanish.</p>
          <Highlights />
        </>}
        <p className={styles.credits}>Photos on Unsplash by {credits.map(([name, url], index) => <span key={url}>
          {index > 0 && ', '}<a href={url} target="_blank" rel="noopener noreferrer">{name}</a>
        </span>)}.</p>
      </div>
    </Modal>
    <PhotoLightbox photos={photos.map(image => image.src)} descriptions={descriptions} index={viewerOpen ? photoIndex : null}
      name="Willow & Root Apothecary · Example" onClose={() => setViewerOpen(false)} onChange={selectPhoto} />
  </figure>;
}
BusinessPreview.propTypes = { growth: PropTypes.bool };
