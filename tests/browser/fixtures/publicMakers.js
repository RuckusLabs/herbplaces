import { fileURLToPath } from 'node:url';

const photos = [
  ['herb-spoons', 'Wooden spoons filled with loose herbs'],
  ['chamomile-tea', 'Chamomile tea in a glass cup'],
  ['tea-pouring', 'Pouring a cup of tea'],
  ['tea-jars', 'Jars of loose tea'],
  ['shop-interior', 'A shelf of dried herbs'],
].map(([name, alt]) => ({ url: `https://makers.example/examples/${name}.webp`, alt }));

const products = [
  ['Evening tea', 'evening-tea', '18.50', 'Chamomile blossoms, lemon balm and a pinch of lavender. Steep a teaspoon in hot water for five minutes. Each tin holds 30 g of loose tea.'],
  ['Chamomile flowers', 'chamomile', '12.00', 'Whole, dried chamomile flowers.'],
  ['Mint & nettle', 'mint-nettle', '16.00', 'A fresh blend of peppermint and nettle.'],
  ['Tea sampler', 'sampler', '26.00', 'Three of our favorite seasonal blends.'],
].map(([name, slug, price, description], index) => ({
  name, slug, price, description, buy_url: `https://example.com/shop/${slug}`, images: index ? [photos[index]] : photos,
  video: index ? '' : 'https://makers.example/evening-tea.webm',
  seo_title: index ? '' : 'Evening tea with chamomile | Moss & Fern',
  seo_description: index ? '' : 'Brew a cup of chamomile, lemon balm and lavender from Moss & Fern.',
}));

const profiles = [
  {
    name: 'Moss & Fern', slug: 'moss-and-fern', tagline: 'Loose-leaf teas for slow evenings.',
    description: 'We blend our teas by hand, one small batch at a time. Each tin begins with whole leaves and flowers from the growers we know.',
    banner: photos[3].url, logo: 'https://makers.example/icons/sprout.svg',
    website: 'https://example.com/', products, seo_title: '', seo_description: '',
  },
  {
    name: 'Sage & Stone', slug: 'sage-and-stone', tagline: 'Botanical oils and salves made in the high desert.',
    description: 'We infuse skin oils with sun-dried plants.', banner: photos[0].url, logo: 'https://makers.example/icons/bloom.svg',
    website: '', products: [], seo_title: '', seo_description: '',
  },
  {
    name: 'Wildflower Goods', slug: 'wildflower-goods', tagline: 'Small-batch syrups from seasonal blooms.',
    description: 'Handmade floral syrups for the kitchen.', banner: photos[2].url, logo: 'https://makers.example/icons/evergreen.svg',
    website: '', products: [], seo_title: '', seo_description: '',
  },
];

export async function publicMakers(page) {
  const state = { profiles: structuredClone(profiles), pending: null };
  await page.route('https://scripts.simpleanalyticscdn.com/**', route => route.abort());
  await page.route('https://makers.example/**', route => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith('.webm')) return route.fulfill({ contentType: 'video/webm', body: '' });
    return route.fulfill({ path: fileURLToPath(new URL(`../../../public/assets${pathname}`, import.meta.url)) });
  });
  await page.route('**/rest/v1/**', async route => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (!pathname.endsWith('/public_makers')) return route.fulfill({ json: [] });
    const filter = searchParams.get('slug');
    if (state.pending) await state.pending;
    const matches = state.profiles.filter(profile => !filter || filter === `eq.${profile.slug}`);
    return route.fulfill({ json: matches.map(profile => ({ slug: profile.slug, profile })) });
  });
  return state;
}
