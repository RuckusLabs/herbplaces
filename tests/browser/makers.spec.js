import { test, expect } from '@playwright/test';
import { publicMakers } from './fixtures/publicMakers.js';

const profilePath = '/makers/moss-and-fern';
const productPath = profilePath + '/evening-tea';
const jsonLd = page => page.locator('script[type="application/ld+json"]');
const robots = page => page.locator('meta[name="robots"]');
const canonical = page => page.locator('link[rel="canonical"]');

test('place and maker directories omit eyebrow labels and stagger cards only when motion is enabled', async ({ page }) => {
  await publicMakers(page);
  const places = Array.from({ length: 3 }, (_, id) => ({ id: id + 1, name: `Shop ${id}`, urlSlug: `shop-${id}` }));
  await page.route('**/rest/v1/public_places?*', route => route.fulfill({ json: places }));
  const main = page.getByRole('main');
  for (const [path, cards] of [
    ['/map?view=list', main.getByRole('article')],
    ['/makers', main.locator('a[href^="/makers/"]')],
  ]) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(path);
    await expect(cards).toHaveCount(3);
    await expect(main.getByText(/^\s*(Places to visit|Shop online)\s*$/i)).toHaveCount(0);
    for (const [index, delay] of ['0s', '0.045s', '0.09s'].entries()) {
      await expect(cards.nth(index)).not.toHaveCSS('animation-name', 'none');
      await expect(cards.nth(index)).toHaveCSS('animation-duration', '0.5s');
      await expect(cards.nth(index)).toHaveCSS('animation-delay', delay);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const card of await cards.all()) await expect(card).toHaveCSS('animation-name', 'none');
  }
});

test('visitors search the maker directory by product and clear the filter', async ({ page }) => {
  await publicMakers(page);
  await page.goto('/makers');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meet the makers.');
  await expect(page.getByRole('link', { name: /List Your Products/ })).toHaveAttribute('href', '/the-little-garden/maker');
  await expect(page.getByRole('main').getByRole('status')).toHaveText('3 makers');
  const search = page.getByRole('searchbox', { name: 'Search makers and products' });
  await search.fill('chamomile');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/\/makers\?q=chamomile$/);
  await expect(page.getByRole('main').getByRole('status')).toHaveText('2 products from 1 maker');
  await expect(page.getByRole('link', { name: /Moss & Fern/ })).toHaveAttribute('href', profilePath);
  await expect(page.getByRole('link', { name: 'All 4 Products' })).toHaveAttribute('href', profilePath);
  const tea = page.getByRole('link', { name: /Evening tea/ });
  await expect(tea).toContainText('$18.50');
  await expect(tea.locator('mark')).toHaveText('Chamomile');
  await expect(page.getByText('Tea sampler')).toHaveCount(0);
  await expect(page.getByText('Sage & Stone')).toHaveCount(0);
  await expect(robots(page)).toHaveAttribute('content', 'noindex,follow');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await tea.click();
  await expect(page.getByRole('link', { name: 'Search Results' })).toHaveAttribute('href', '/makers?q=chamomile');
  await page.getByRole('link', { name: 'Moss & Fern' }).first().click();
  await page.getByRole('link', { name: /Search Results/ }).click();
  await expect(search).toHaveValue('chamomile');
  await page.getByRole('button', { name: 'Clear Search' }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByText('Sage & Stone')).toBeVisible();
  await expect(robots(page)).toHaveAttribute('content', 'index,follow');
  await expect(canonical(page)).toHaveAttribute('href', 'https://littleherbplaces.com/makers/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('maker branding, product gallery, outbound shopping and metadata survive client navigation', async ({ page }) => {
  const { profiles: [maker] } = await publicMakers(page);
  const [product] = maker.products;
  await page.goto(profilePath);
  await expect(page.getByRole('heading', { name: maker.name, level: 1 })).toBeVisible();
  for (const src of [maker.banner, maker.logo]) {
    const image = page.locator(`article header img[src="${src}"]`);
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(page.getByRole('link', { name: /Visit Website/ })).toHaveAttribute('href', maker.website);
  await expect(canonical(page)).toHaveAttribute('href', `https://littleherbplaces.com${profilePath}/`);
  await expect.poll(() => jsonLd(page).textContent()).toContain('"@type":"Organization"');
  const card = page.getByRole('link', { name: /Evening tea/ });
  await expect(card).toContainText('$18.50');
  await card.click();
  await expect(page.getByRole('heading', { name: product.name, level: 1 })).toBeVisible();
  await expect(page.getByText(product.description)).toBeVisible();
  await expect(page.getByText('$18.50 USD')).toBeVisible();
  const shop = page.getByRole('link', { name: /Shop with Moss & Fern/ });
  await expect(shop).toHaveAttribute('href', product.buy_url);
  await expect(shop).toHaveAttribute('target', '_blank');
  await expect(shop).toHaveAttribute('rel', /noopener/);
  await expect(page).toHaveTitle(product.seo_title);
  await expect(canonical(page)).toHaveAttribute('href', `https://littleherbplaces.com${productPath}/`);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', product.seo_description);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', product.images[0].url);
  await expect(page.locator('meta[property="og:image:width"], meta[property="og:image:height"], meta[property="og:image:type"]')).toHaveCount(0);
  await expect(jsonLd(page)).toHaveCount(1);
  const [entity] = JSON.parse(await jsonLd(page).textContent())['@graph'];
  expect(entity).toMatchObject({ '@type': 'Product', offers: { price: '18.50', priceCurrency: 'USD', url: product.buy_url } });
  const media = page.getByRole('region', { name: 'Product media' });
  await expect(media.getByRole('button', { name: /Show Photo/ })).toHaveCount(5);
  await expect(media.getByAltText(product.images[0].alt)).toBeVisible();
  await media.getByRole('button', { name: 'Show Photo 5' }).click();
  await expect(media.getByAltText(product.images[4].alt)).toBeVisible();
  await media.getByRole('button', { name: 'Enlarge Product Photo' }).click();
  await expect(page.getByRole('dialog')).toContainText('Photo 5 of 5');
  await page.keyboard.press('Escape');
  await media.getByRole('button', { name: 'Video' }).click();
  await expect(media.locator('video[controls]')).toHaveAttribute('src', product.video);
  await media.getByRole('button', { name: 'Show Photo 1' }).click();
  await expect(media.locator('video')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('an expired product link does not reuse cached product content or metadata', async ({ page }) => {
  const state = await publicMakers(page);
  await page.goto(profilePath);
  const card = page.getByRole('link', { name: /Evening tea/ });
  await expect(card).toBeVisible();
  state.profiles[0].products = [];
  let release;
  state.pending = new Promise(resolve => { release = resolve; });
  try {
    await card.click();
    await expect(page.getByText('Loading makers…')).toBeVisible();
    await expect(page.getByText('Evening tea')).toHaveCount(0);
    await expect(jsonLd(page)).toHaveCount(0);
  } finally { release(); }
  await expect(page.getByRole('heading', { name: 'This product is unavailable.' })).toBeVisible();
  await expect(robots(page)).toHaveAttribute('content', 'noindex,follow');
  await expect(jsonLd(page)).toHaveCount(0);
  await expect(page).not.toHaveTitle(/Evening tea/);
  await expect(page.locator('a[href*="/shop/evening-tea"]')).toHaveCount(0);
  await page.getByRole('link', { name: 'Visit Moss & Fern' }).click();
  await expect(page.getByRole('heading', { name: 'Moss & Fern' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Featured products' })).toHaveCount(0);
  await expect.poll(() => jsonLd(page).textContent()).toContain('"@type":"Organization"');
  expect(await jsonLd(page).textContent()).not.toContain('"@type":"Product"');
});

test('home autocomplete links to places and makers while keeping the map in the header', async ({ page }) => {
  await publicMakers(page);
  await page.route('**/rest/v1/public_places?*', route => route.fulfill({ json: [
    { id: 'herbs', urlSlug: 'moss-apothecary', name: 'Moss Apothecary', city: 'Denver', state: 'Colorado' },
  ] }));
  await page.route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.goto('/');
  const header = page.getByRole('region', { name: /A little closer/i });
  await expect(header.getByRole('region', { name: 'Explore Little Herb Places on the Map' })).toBeVisible();
  await expect(header.getByText('Little Herb Places', { exact: true })).toHaveCount(0);
  const shelf = page.getByRole('region', { name: /Made in small batches/ });
  await expect(shelf.getByRole('link', { name: /Evening tea/ })).toHaveAttribute('href', productPath);
  await expect(shelf.getByRole('link', { name: 'Moss & Fern' }).first()).toHaveAttribute('href', profilePath);
  const search = header.getByRole('combobox');
  await search.fill('moss');
  const place = page.getByRole('option', { name: /Moss Apothecary/ });
  const maker = page.getByRole('option', { name: /Moss & Fern/ });
  await expect(place.locator('[data-icon=line-pin]')).toBeVisible();
  await expect(maker.locator('[data-icon=line-bag]')).toBeVisible();
  await search.press('ArrowDown');
  await expect(page.getByRole('option', { selected: true })).toHaveCount(1);
  await search.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(search).toHaveValue('moss');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/search\?q=moss$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Search results.');
  await expect(robots(page)).toHaveAttribute('content', 'noindex,follow');
  await page.getByRole('link', { name: 'Moss & Fern', exact: true }).click();
  await page.getByRole('link', { name: /Search Results/ }).click();
  const again = page.getByRole('combobox');
  await expect(again).toHaveValue('moss');
  await again.fill('denver');
  await expect(place).toBeVisible();
  await again.press('ArrowDown');
  await again.press('Enter');
  await expect(page).toHaveURL(/\/place\/moss-apothecary$/);
  await page.getByRole('link', { name: /Back to Search Results/ }).click();
  await expect(again).toHaveValue('denver');
  await again.fill('chamomile');
  await expect(maker).toContainText('Chamomile flowers');
  await maker.click();
  await expect(page).toHaveURL(/\/makers\/moss-and-fern$/);
});
