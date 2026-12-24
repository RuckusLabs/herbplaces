import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icons/Icon';
import ProductCatalog from './ProductCatalog';
import { makerOffer } from '../../../supabase/functions/_shared/makerBilling.js';
import { moveInOrder } from '../../utilities/placeGrowth';
import { getMyMaker, saveMyMaker, unpublishMyMaker, uploadMakerMedia } from '../../utilities/makerApi';
import { emptyMaker, emptyProduct, validateMaker } from '../../utilities/makers';
import MakerProfile from './MakerProfile';
import MakerFields from './MakerFields';
import styles from './makerEditor.module.scss';
import publicStyles from './makers.module.scss';

function Editor({ initial, membership }) {
  const [tab, setTab] = useState('profile');
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial.draft);
  const [selected, setSelected] = useState(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const panel = useRef(null);
  const previewTitle = useRef(null);
  const dirty = draft !== saved.draft;
  const { products } = draft;
  const product = products[selected];

  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, busy]);

  const focus = ref => requestAnimationFrame(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: 'start' });
  });
  const select = (index, section = index === null ? 'profile' : 'products') => {
    setTab(section);
    setSelected(index);
    setPreview(false);
    focus(panel);
  };
  const change = patch => {
    setError('');
    setNotice('');
    setDraft({ ...draft, ...patch });
  };
  const update = patch => product
    ? change({ products: products.map((item, i) => i === selected ? { ...item, ...patch } : item) })
    : change(patch);
  const reorder = (index, direction) => {
    const next = index + direction;
    change({ products: moveInOrder(products, index, direction) });
    setNotice(`${products[index].name || 'Product'} moved to position ${next + 1} of ${products.length}.`);
  };
  const remove = () => {
    if (!window.confirm(`Remove ${product.name || 'this product'} from your draft?`)) return;
    change({ products: products.filter((_, i) => i !== selected) });
    select(null, 'products');
  };

  const upload = async (files, kind, limit, apply) => {
    setNotice('');
    setError('');
    if (files.length > limit) {
      setError(`Choose up to ${limit} more ${limit === 1 ? 'file' : 'files'}.`);
      return;
    }
    const urls = [];
    try {
      for (const file of files) {
        setBusy(`Uploading ${urls.length + 1} of ${files.length}…`);
        urls.push(await uploadMakerMedia(file, kind));
        // Keep successful uploads in the draft if the next file fails.
        apply(urls);
      }
    } catch (failure) { setError(failure.message); }
    finally { setBusy(''); }
  };

  const valid = publish => {
    const issue = validateMaker(draft, publish);
    setNotice('');
    setError(issue);
    if (!issue) return true;
    // Bring the first invalid product into view, including duplicate product URLs.
    const index = validateMaker({ ...draft, products: [] }, publish) ? -1 :
      products.findIndex((_, i) => validateMaker({ ...draft, products: products.slice(0, i + 1) }, publish));
    select(index < 0 ? null : index);
    return false;
  };
  const save = async publish => {
    if (!valid(publish)) return;
    setBusy(publish ? 'Publishing…' : 'Saving…');
    try {
      const result = await saveMyMaker(draft, saved.version, publish);
      setSaved(result);
      setDraft(result.draft);
      setNotice(publish ? 'Your maker profile is live.' : 'Draft saved.');
      if (publish) {
        setPreview(false);
        window.scrollTo(0, 0);
      }
    } catch (failure) { setError(failure.message); }
    finally { setBusy(''); }
  };
  const unpublish = async () => {
    if (!window.confirm('Take your profile and products off the directory? Your draft and subscription will stay in place.')) return;
    setBusy('Unpublishing…');
    setError('');
    setNotice('');
    try {
      const result = await unpublishMyMaker(saved.version);
      if (!result) {
        setSaved({ ...saved, published_slug: null });
        setNotice('Profile unpublished. Refresh this page to check your membership.');
        return;
      }
      setSaved(result);
      if (!dirty) setDraft(result.draft);
      setNotice('Profile unpublished.');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(''); }
  };

  const status = error ? <p className={styles.error} role="alert">{error}</p>
    : <p role="status">{busy || notice || (dirty ? 'Unsaved changes' : '')}</p>;
  if (preview) return <>
    <div className={styles.previewBar}>
      <h1 ref={previewTitle} tabIndex={-1}>Unpublished preview</h1>
      {status}
      <button className={styles.textButton} disabled={!!busy} onClick={() => select(selected, tab)}>Back to Editing</button>
      <button className="button" disabled={!!busy} onClick={() => save(true)}>Publish Profile</button>
    </div>
    <div className={publicStyles.page}><MakerProfile maker={draft} preview /></div>
  </>;


  const add = () => {
    if (products.length >= 20) return;
    change({ products: [...products, emptyProduct()] });
    select(products.length);
  };
  const showCatalog = () => select(null, 'products');
  const done = product ? showCatalog : () => window.scrollTo(0, 0);
  return <div className={styles.page}>
    <p className={publicStyles.kicker}><Icon name="line-leaf" size={22} /> Maker workspace</p>
    <header className={styles.heading}>
      <h1 className={publicStyles.workspaceTitle}>{draft.name.trim() || 'My Maker Profile'}</h1>
      <div className={styles.actions}>
        <button type="button" className={styles.textButton} disabled={!!busy || !dirty} onClick={() => save(false)}>Save Draft</button>
        <button type="button" className="button" disabled={!!busy} onClick={() => {
          if (!valid(false)) return;
          setPreview(true);
          focus(previewTitle);
        }}>Preview &amp; Publish <Icon name="arrow" size={19} /></button>
      </div>
    </header>
    <nav className={styles.tabs} aria-label="Maker workspace">
      {['Profile', 'Products', 'Membership'].map(label => {
        const section = label.toLowerCase();
        return <button type="button" key={label} disabled={!!busy} aria-current={tab === section ? 'page' : undefined}
          onClick={() => {
            setTab(section);
            setSelected(null);
            setError('');
            setNotice('');
          }}>
          {label}{section === 'products' && <span>{products.length}</span>}
        </button>;
      })}
    </nav>
    <div className={styles.status}>{status}</div>
    <div ref={panel} tabIndex={-1} className={styles.panel}>
      {tab === 'membership' && <section className={styles.membership}>
        <h2>Maker membership</h2>
        {membership}
        <p>The standard plan is {makerOffer.label} USD, plus applicable tax. Your membership renews monthly until you cancel.</p>
        <p>When paid access ends, your profile stays visible. Editing pauses and your products are hidden until you renew.</p>
        <div className={styles.row}>
          <Link to="/the-little-garden/maker">What’s Included</Link>
          <Link to="/membership-terms">Membership Terms</Link>
          <Link to="/help#billing">Billing Help</Link>
        </div>
      </section>}
      {tab === 'products' && <fieldset className={styles.catalogPanel} disabled={!!busy} hidden={!!product}>
        <ProductCatalog key={products.length ? 'products' : 'empty'} products={products} add={add} edit={select} move={reorder} />
      </fieldset>}
      {(tab === 'profile' || product) && <form className={styles.form} noValidate onSubmit={event => {
        event.preventDefault();
        if (!busy && dirty) save(false);
      }}>
        <fieldset className={styles.layout} disabled={!!busy}>
          <div className={styles.row}>
            <h2>{product ? 'Product ' + (selected + 1) : 'Business profile'}</h2>
            {product ? <button type="button" className={styles.textButton} onClick={showCatalog}>Back to Products</button>
              : saved.published_slug && <>
                <Link to={'/makers/' + saved.published_slug} target="_blank" rel="noopener">View Live Profile ↗</Link>
                <button type="button" className={styles.textButton} onClick={unpublish}>Unpublish</button>
              </>}
          </div>
          {!product && <p className={styles.hint}>{saved.published_slug ? 'Your live profile stays the same until you publish changes.' : 'Save a draft anytime. Preview your profile before publishing.'}</p>}
          <MakerFields key={selected ?? 'profile'} maker={draft} product={product} update={update} upload={upload} />
          <div className={styles.finish}>
            {product && <button type="button" className={styles.remove} onClick={remove}>Remove Product</button>}
            <button type="button" className={styles.textButton} onClick={done}>{product ? 'Done Editing Product' : 'Back to Workspace ↑'}</button>
          </div>
        </fieldset>
      </form>}
    </div>
  </div>;
}
Editor.propTypes = { initial: PropTypes.object.isRequired, membership: PropTypes.node };

export default function MakerEditor({ membership }) {
  const [initial, setInitial] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    getMyMaker().then(result => {
      if (!active) return;
      if (result && !result.draft) setError('Refresh this page to check your maker membership.');
      else setInitial(result || { draft: emptyMaker(), version: 0 });
    }).catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [attempt]);
  if (initial) return <Editor initial={initial} membership={membership} />;
  return <div className={styles.page}>
    {error ? <div role="alert"><p>{error}</p>
      <button className="button" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Retry</button>
    </div> : <p role="status">Loading your maker profile…</p>}
  </div>;
}
MakerEditor.propTypes = { membership: PropTypes.node };
