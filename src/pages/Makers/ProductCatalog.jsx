import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Icon from '../../components/Icons/Icon';
import OrderControls from '../../components/BusinessTools/OrderControls';
import { filterProducts, makerPrice } from '../../utilities/makers';
import styles from './makerEditor.module.scss';

const initialRows = 6;

export default function ProductCatalog({ products, add, edit, move }) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState(null);
  const input = useRef(null);
  const list = useRef(null);
  const filtered = Boolean(query?.trim());
  const results = filtered ? filterProducts(products, query) : products;
  const items = expanded || filtered ? results : results.slice(0, initialRows);
  const moveProduct = (index, direction) => {
    const target = index + direction;
    if (target >= initialRows) setExpanded(true);
    move(index, direction);
    requestAnimationFrame(() => list.current?.querySelector(`[data-product="${target}"]`)?.focus());
  };
  return <div className={styles.catalog}>
    <div className={styles.catalogTools}>
      <strong>{products.length} of 20 products</strong>
      {products.length > 0 && <button type="button" className={styles.textButton} aria-expanded={query !== null}
        onClick={() => {
          setQuery(query === null ? '' : null);
          if (query === null) requestAnimationFrame(() => input.current?.focus());
        }}>
        <Icon name={query === null ? 'search' : 'close'} size={19} />
        {query === null ? 'Find a Product' : 'Close Search'}
      </button>}
      {products.length < 20 && <button type="button" className={styles.add} onClick={() => { setQuery(null); add(); }}>Add Product</button>}
    </div>
    {query !== null && <div className={styles.find}>
      <input type="search" aria-label="Find a Product" ref={input} placeholder="Search product names and descriptions" value={query}
        onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') setQuery(null); }} />
      {filtered && <p role="status">{results.length} {results.length === 1 ? 'match' : 'matches'}. Clear your search to reorder products.</p>}
    </div>}
    {!products.length && <p>Feature up to 20 products with links to your shop.</p>}
    {items.length > 0 && <div className={styles.inventory} ref={list}>
      <div className={styles.columns} aria-hidden="true">
        <span>Product</span><span>Media</span><span>Price</span><span>{!filtered && 'Order'}</span>
      </div>
      {items.map(item => {
        const index = products.indexOf(item);
        const name = item.name || `Product ${index + 1}`;
        const count = item.images.length;
        return <div className={styles.entry} key={index}>
          <button type="button" data-product={index} className={styles.edit} onClick={() => edit(index)} aria-label={`Edit ${name}`}>
            <span className={styles.thumb}>{count ? <img src={item.images[0].url} alt="" /> : <Icon name="plan-offerings" size={38} />}</span>
            {name}
          </button>
          <span className={styles.mediaCount}>{count} {count === 1 ? 'photo' : 'photos'}{item.video && ' · 1 video'}</span>
          <span className={styles.itemPrice}>{makerPrice(item.price) || 'Add price'}</span>
          {!filtered && <OrderControls label={name} count={products.length} index={index} onMove={direction => moveProduct(index, direction)} />}
        </div>;
      })}
      {!filtered && products.length > initialRows && <button type="button" className={styles.expand} aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show Fewer Products ↑' : `Show All ${products.length} Products ↓`}
      </button>}
    </div>}
  </div>;
}
ProductCatalog.propTypes = {
  products: PropTypes.array.isRequired, add: PropTypes.func.isRequired,
  edit: PropTypes.func.isRequired, move: PropTypes.func.isRequired,
};
