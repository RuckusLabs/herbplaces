import PropTypes from 'prop-types';
import Icon from '../Icons/Icon';
import styles from './searchSuggestions.module.scss';

const icons = { Place: 'line-pin', Maker: 'line-bag', City: 'line-city', State: 'line-compass' };

export default function SearchSuggestions({ id, options, current, choose, status, children }) {
  return <div className={styles.panel}>
    <ul id={id} role="listbox" aria-label="Search suggestions">
      {options.map((item, index) => <li key={item.path} role="option" id={id + '-' + index}
        aria-selected={current === index} onMouseDown={event => event.preventDefault()} onClick={() => choose(item)}>
        <span className={styles[item.kind]}><Icon name={icons[item.kind]} size={21} /></span>
        <span className={styles.result}><strong>{item.name}</strong>{item.detail && <small>{item.detail}</small>}</span>
        <span className={styles.type}>{item.kind}</span>
      </li>)}
    </ul>
    {status && <p role="status">{status}</p>}
    {!!options.length && children}
  </div>;
}
SearchSuggestions.propTypes = {
  id: PropTypes.string.isRequired, options: PropTypes.array.isRequired,
  current: PropTypes.number.isRequired, choose: PropTypes.func.isRequired,
  status: PropTypes.string, children: PropTypes.node,
};
