import { useState } from 'react';
import PropTypes from 'prop-types';
import Icon from '../../components/Icons/Icon';
import OrderControls from '../../components/BusinessTools/OrderControls';
import { makerSlug } from '../../utilities/makers';
import { moveInOrder } from '../../utilities/placeGrowth';
import { getMakerSeo } from '../../utilities/seo';
import styles from './makerEditor.module.scss';

function Upload({ label, video = false, multiple = false, onChoose }) {
  return <label className={styles.upload}>
    <Icon name={video ? 'expand' : 'plan-gallery'} size={22} /> {label}
    <input type="file" accept={video ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp'}
      multiple={multiple} onChange={event => {
        const files = Array.from(event.target.files || []);
        event.target.value = '';
        if (files.length) onChoose(files);
      }} />
  </label>;
}
Upload.propTypes = {
  label: PropTypes.string.isRequired, video: PropTypes.bool,
  multiple: PropTypes.bool, onChoose: PropTypes.func.isRequired,
};

function Branding({ maker, update, upload }) {
  const controls = (key, label) => <div className={styles.row}>
    <Upload label={`${maker[key] ? 'Replace' : 'Upload'} ${label}`}
      onChoose={files => upload(files, 'image', 1, ([url]) => update({ [key]: url }))} />
    {maker[key] && <button type="button" className={styles.textButton}
      onClick={() => update({ [key]: '' })}>Remove {label}</button>}
  </div>;
  return <section aria-label="Profile images" className={styles.branding}>
    <div className={styles.banner}>
      {maker.banner ? <img src={maker.banner} alt="Header banner" /> : <Icon name="leaf" size={55} />}
      {controls('banner', 'Banner')}
    </div>
    <div className={styles.logoRow}>
      <div className={styles.logo}>
        {maker.logo ? <img src={maker.logo} alt="Business logo" /> : <Icon name="craft" size={45} />}
      </div>
      {controls('logo', 'Logo')}
    </div>
    <p>Choose a square logo and a wide banner. Use JPEG, PNG or WebP files up to 10 MB each.</p>
    <MediaNotice />
  </section>;
}

function MediaNotice() {
  return <p className={styles.privacy}>Anyone with a direct file link can view an upload, even while your profile is a draft.</p>;
}

function ProductMedia({ product, update, upload }) {
  const { images, video } = product;
  const remaining = 5 - images.length;
  return <>
    <section className={styles.media} aria-label="Product photos">
      <div className={styles.row}>
        <h3>Photos · {images.length} of 5</h3>
        {remaining > 0 && <Upload label="Add Photos" multiple onChoose={files => upload(files, 'image', remaining,
          urls => update({ images: [...images, ...urls.map(url => ({ url, alt: '' }))] }))} />}
      </div>
      <p>The first photo is the cover. Use JPEG, PNG or WebP files up to 10 MB each.</p>
      {images.map((image, index) => <div key={image.url} className={styles.photo}>
        <img src={image.url} alt={image.alt || `Photo ${index + 1}`} />
        <div>
          <label>Alt text for photo {index + 1}
            <input value={image.alt} maxLength={200} placeholder="Describe what’s in this photo"
              onChange={event => update({ images: images.map((item, i) => i === index ? { ...item, alt: event.target.value } : item) })} />
          </label>
          <div className={styles.row}>
            {index === 0 ? <strong>Cover photo</strong>
              : <button className={styles.textButton} type="button" aria-label={`Make Photo ${index + 1} the Cover`}
                onClick={() => update({ images: [image, ...images.filter(item => item !== image)] })}>Make Cover</button>}
            <Upload label={`Replace Photo ${index + 1}`} onChoose={files => upload(files, 'image', 1, ([url]) =>
              update({ images: images.map(item => item === image ? { url, alt: '' } : item) }))} />
            <button type="button" className={styles.textButton} aria-label={`Remove Photo ${index + 1}`}
              onClick={() => update({ images: images.filter(item => item !== image) })}>Remove</button>
          </div>
        </div>
        <OrderControls label={`photo ${index + 1}`} index={index} count={images.length}
          onMove={direction => update({ images: moveInOrder(images, index, direction) })} />
      </div>)}
    </section>
    <section className={styles.media} aria-label="Product video">
      <div className={styles.row}>
        <h3>Video</h3>
        <Upload label={video ? 'Replace Video' : 'Upload Video'} video
          onChoose={files => upload(files, 'video', 1, ([url]) => update({ video: url }))} />
        {video && <button type="button" className={styles.textButton} onClick={() => update({ video: '' })}>Remove Video</button>}
      </div>
      <p>One optional MP4 or WebM file up to 30 MB.</p>
      {video && <video src={video} controls playsInline preload="metadata" aria-label="Product video preview" />}
    </section>
    <MediaNotice />
  </>;
}

const actions = { upload: PropTypes.func.isRequired, update: PropTypes.func.isRequired };
Branding.propTypes = { ...actions, maker: PropTypes.object.isRequired };
ProductMedia.propTypes = { ...actions, product: PropTypes.object.isRequired };

export default function MakerFields({ maker, product, update, upload }) {
  const item = product || maker;
  // Keep existing links stable when a business or product is renamed.
  const [customSlug, setCustomSlug] = useState(Boolean(item.slug));
  const seo = getMakerSeo(maker, product);
  const change = key => event => update({ [key]: event.target.value });
  return <div className={styles.fields}>
    {!product && <Branding maker={maker} update={update} upload={upload} />}
    <label>{product ? 'Product name' : 'Business name'}
      <input value={item.name} maxLength={120} onChange={event => {
        const name = event.target.value;
        update(customSlug ? { name } : { name, slug: makerSlug(name) });
      }} />
    </label>
    {!product && <label>Tagline (optional)
      <input value={maker.tagline} maxLength={160} onChange={change('tagline')} placeholder="A short introduction to what you make" />
    </label>}
    <label>{product ? 'Product description' : 'About your business'}
      <textarea value={item.description} maxLength={4000} rows={5} onChange={change('description')}
        placeholder={product ? 'What’s inside, how it’s made and what size it comes in' : 'Share your story and the things you make.'} />
    </label>
    {product ? <>
      <div className={styles.pricing}>
        <label>Price (USD)<input inputMode="decimal" maxLength={11} placeholder="24.00" value={product.price} onChange={change('price')} /></label>
        <label>Product purchase link
          <input type="url" maxLength={2048} placeholder="https://yourshop.com/product" value={product.buy_url} onChange={change('buy_url')} />
        </label>
      </div>
      <ProductMedia product={product} update={update} upload={upload} />
    </> : <label>Website (optional)
      <input type="url" maxLength={2048} placeholder="https://yourshop.com" value={maker.website} onChange={change('website')} />
    </label>}
    <label>{product ? 'Product URL' : 'Profile URL'}
      <input maxLength={80} value={item.slug} autoCapitalize="none" spellCheck="false" onChange={event => {
        setCustomSlug(true);
        update({ slug: event.target.value });
      }} />
    </label>
    <p className={styles.hint}>Use lowercase letters, numbers and hyphens. Changing a published URL breaks shared links.</p>
    <details className={styles.search}>
      <summary>Search Appearance (SEO)</summary>
      <div className={styles.fields}>
        <p>Leave these fields blank to use your {product ? 'product' : 'profile'} details automatically.</p>
        <label>Search title<input maxLength={70} value={item.seo_title} onChange={change('seo_title')} /></label>
        <label>Search description<textarea rows={3} maxLength={180} value={item.seo_description} onChange={change('seo_description')} /></label>
        <div className={styles.snippet}>
          <small>Search preview</small>
          <span>{seo.canonical}</span>
          <strong>{seo.title}</strong>
          <p>{seo.description}</p>
        </div>
      </div>
    </details>
  </div>;
}
MakerFields.propTypes = { ...actions, maker: PropTypes.object.isRequired, product: PropTypes.object };
