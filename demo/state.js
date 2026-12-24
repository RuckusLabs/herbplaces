export const prefix = 'lhp:demo:';
const roles = ['guest', 'maker', 'new', 'admin'];
const url = new URL(location.href);
const requested = url.searchParams.get('demo');
if (roles.includes(requested)) {
  sessionStorage.setItem(prefix + 'role', requested);
  url.searchParams.delete('demo');
  history.replaceState(null, '', url);
}
export const role = sessionStorage.getItem(prefix + 'role') || 'guest';
export const accountNames = { maker: 'Moss & Fern', new: 'New Maker', admin: 'Promo Admin', guest: 'Visitor' };
export const read = (key, fallback) => JSON.parse(localStorage.getItem(prefix + key) || 'null') ?? fallback;
export const write = (key, data) => localStorage.setItem(prefix + key, JSON.stringify(data));

export function reset() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(prefix) || key === 'guest_favorites' || key === 'places_cache_v3') localStorage.removeItem(key);
  }
  indexedDB.deleteDatabase(prefix + 'media');
  location.assign('/?demo=guest');
}
