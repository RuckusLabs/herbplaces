import { placeSlug } from './placeContent.js';

export const makersEnabled = import.meta.env?.VITE_MAKERS_ENABLED === 'true';
export const makerSlug = name => placeSlug(name).slice(0, 80).replace(/-+$/, '');
export const makerPath = (maker, product = null) => `/makers/${maker.slug}${product ? `/${product.slug}` : ''}`;
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const pricePattern = /^\d{1,8}(?:\.\d{1,2})?$/;
export const makerPrice = value => pricePattern.test(value) ? usd.format(Number(value)) : '';
export const emptyMaker = () => ({
  name: '', slug: '', tagline: '', description: '', website: '', logo: '', banner: '',
  seo_title: '', seo_description: '', products: [],
});
export const emptyProduct = () => ({
  name: '', slug: '', description: '', price: '', buy_url: '', images: [], video: '',
  seo_title: '', seo_description: '',
});

export function makerLink(value) {
  if (typeof value !== 'string' || value.length > 2048
    || !/^https:\/\/([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]([A-Za-z0-9-]*[A-Za-z0-9])?(:\d{1,5})?([/?#][^\s\\]*)?$/.test(value)) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.') ? url.href : '';
  } catch { return ''; }
}

function validateDetails(record, label, publish) {
  if (publish && !record.name?.trim()) return `Add a name for ${label}.`;
  if ((publish || record.slug) && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.slug || '')) return `Use lowercase letters, numbers and single hyphens for the ${label} URL.`;
  if (publish && !record.description?.trim()) return `Add a description for ${label}.`;
  if (record.name?.length > 120 || record.slug?.length > 80 || record.description?.length > 4000) return `Shorten the name, URL or description for ${label}.`;
  if (record.seo_title?.length > 70 || record.seo_description?.length > 180) return `Shorten the SEO title or description for ${label}.`;
  return '';
}

export function validateMaker(maker, publish = false) {
  const issue = validateDetails(maker, 'your maker profile', publish);
  if (issue) return issue;
  if (maker.tagline?.length > 160) return 'Keep your tagline to 160 characters.';
  if (maker.website && !makerLink(maker.website)) return 'Enter your full website address starting with https://.';
  if (!Array.isArray(maker.products) || maker.products.length > 20) return 'You can feature up to 20 products.';
  const slugs = new Set();
  for (const [index, item] of maker.products.entries()) {
    const label = `product ${index + 1}`;
    const problem = validateDetails(item, label, publish);
    if (problem) return problem;
    if (item.slug && slugs.has(item.slug)) return `Choose a unique URL for ${label}.`;
    slugs.add(item.slug);
    if ((publish || item.price) && !pricePattern.test(item.price)) return `Enter a USD price like 12.50 for ${label}.`;
    if ((publish || item.buy_url) && !makerLink(item.buy_url)) return `Enter a shop link starting with https:// for ${label}.`;
    if (!Array.isArray(item.images) || item.images.length > 5 || (item.video && typeof item.video !== 'string')) return `Use up to five images and one video for ${label}.`;
    if (item.images.some(image => !image?.url || image.alt?.length > 200)) return `Check the images and keep alt text to 200 characters for ${label}.`;
  }
  return '';
}

const searchText = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const searchWords = query => searchText(query).split(/\s+/).filter(Boolean);

export function filterProducts(products, query, profile = '') {
  const words = searchWords(query);
  if (!words.length) return products;
  // Match a single product, allowing a maker name or detail to qualify the search.
  const required = words.filter(word => !profile.includes(word));
  return products.filter(product => {
    const text = searchText([product.name, product.description].join(' '));
    return required.length ? required.every(word => text.includes(word)) : words.some(word => text.includes(word));
  });
}

export function makerMatches(makers, query) {
  const words = searchWords(query);
  if (!words.length) return makers.map(maker => ({ maker, matches: [] }));
  const groups = [];
  for (const maker of makers) {
    const profile = searchText([maker.name, maker.tagline, maker.description].join(' '));
    const matches = filterProducts(maker.products, query, profile);
    if (!matches.length && !words.every(word => profile.includes(word))) continue;
    const titleMatch = product => words.some(word => searchText(product.name).includes(word));
    matches.sort((a, b) => Number(titleMatch(b)) - Number(titleMatch(a)));
    groups.push({ maker, matches });
  }
  return groups;
}

export function searchMakers(makers, query) {
  return makerMatches(makers, query).map(group => group.maker);
}

// Keep original spelling and accents in the highlighted excerpt, even for
// characters that expand to multiple characters during search normalization.
export function productExcerpt(description, query) {
  const text = description.trim().replace(/\s+/g, ' ');
  const normalized = searchText(text);
  const found = searchWords(query).map(word => ({ word, index: normalized.indexOf(word) }))
    .filter(hit => hit.index >= 0).sort((a, b) => a.index - b.index)[0];
  if (!found) return { before: text.length > 96 ? text.slice(0, 94) + '…' : text, match: '', after: '' };
  let start = 0, end = 0, offset = 0;
  for (const char of text) {
    const width = searchText(char).length;
    if (offset >= found.index + found.word.length && width) break;
    if (offset + width <= found.index) start += char.length;
    end += char.length;
    offset += width;
  }
  const left = Math.max(0, start - 42);
  const right = end + 54;
  const before = text.slice(left, start);
  const after = text.slice(end, right);
  return {
    before: left ? '…' + before.replace(/^\S+\s/, '') : before,
    match: text.slice(start, end),
    after: right < text.length ? after.replace(/\s\S*$/, '') + '…' : after,
  };
}
