import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { accountNames, role, reset } from './state';
import '../src/main.jsx';
import './demo.css';

export default function Preview() {
  const dialog = useRef(null);
  const menu = useRef(null);
  const [shop, setShop] = useState('');
  useEffect(() => {
    const follow = event => {
      if (!menu.current.contains(event.target)) menu.current.open = false;
      const link = event.target.closest('a');
      if (!link?.hostname?.endsWith('.example')) return;
      event.preventDefault();
      setShop(link.href);
      dialog.current.showModal();
    };
    const escape = event => { if (event.key === 'Escape') menu.current.open = false; };
    document.addEventListener('keydown', escape);
    document.addEventListener('click', follow, true);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('click', follow, true);
    };
  }, []);
  return <>
    <aside className="demo-bar" aria-label="Private demo tools">
      <div>
        <span><b>Private demo</b><span> · Live places · Sample makers · Local edits only</span></span>
        <div className="demo-links">
          <a href="/my-maker?demo=maker">Maker Workspace</a>
          <a href="/my-maker?demo=new">Try Signup</a>
          <a href="/admin/promo-codes?demo=admin">Promo Admin</a>
        </div>
        <details ref={menu}>
          <summary>Demo Tools · {accountNames[role]}</summary>
          <div>
            <p>Edits and simulated payments stay in this browser.</p>
            <a href="/?demo=guest">Browse as a Visitor</a>
            <a href="/my-maker?demo=maker">Edit Moss &amp; Fern</a>
            <a href="/my-maker?demo=new">Try Signup With MAKER100</a>
            <a href="/admin/promo-codes?demo=admin">Manage Promo Codes</a>
            <a href="/the-little-garden/maker">Maker Sales Page</a>
            <button onClick={() => { if (window.confirm('Restore the sample makers and clear local drafts, files, demo memberships, codes and saved places?')) reset(); }}>Reset Demo</button>
          </div>
        </details>
      </div>
    </aside>
    <dialog className="demo-shop" ref={dialog} aria-labelledby="demo-shop-title">
      <h2 id="demo-shop-title">On to the maker’s shop</h2>
      <p>This sample shop is fictional. On the live site the maker’s own checkout would open in a new tab.</p>
      <p>{shop}</p>
      <button className="button" onClick={() => dialog.current.close()}>Keep Browsing</button>
    </dialog>
  </>;
}
const tools = document.createElement('div');
document.getElementById('root').before(tools);
createRoot(tools).render(<Preview />);
