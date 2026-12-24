import { useSearchParams } from 'react-router-dom';
import PropTypes from 'prop-types';

export function Choices({ destination }) {
  const next = new URL(destination || '/my-maker', location.origin);
  const path = next.origin === location.origin && !next.pathname.startsWith('//') ? next.pathname + next.search : '/my-maker';
  const link = role => path + (path.includes('?') ? '&' : '?') + 'demo=' + role;
  return <div className="demo-choices">
    <a href={link('maker')}><b>Moss &amp; Fern</b>Open an active membership with 20 products</a>
    <a href={link('new')}><b>New Maker</b>Try checkout with MAKER100 and start a profile</a>
    <a href="/admin/promo-codes?demo=admin"><b>Promo Admin</b>Manage Maker and Bloom codes</a>
    <a href="/?demo=guest"><b>Visitor</b>Browse the public directory</a>
  </div>;
}
Choices.propTypes = { destination: PropTypes.string };

export default function Account() {
  const [params] = useSearchParams();
  return <main id="main-content" className="demo-account">
    <h1>Choose a demo account.</h1>
    <p>No password or payment needed. All changes stay in this browser.</p>
    <Choices destination={params.get('next') || undefined} />
  </main>;
}
