import { expect, test } from '@playwright/test';
import { mockFreeMaps } from './fixtures/freeMaps';

const herbShop = {
  id: 'sage', name: 'Sage & Fern', urlSlug: 'sage-and-fern', city: 'Denver', state: 'CO',
  address: '3 Garden Way', zip: '80202', phone: '303-555-0142', website: 'example.com',
  hours: 'Monday: Closed; Tuesday–Friday: 10 am–6 pm; Saturday: 11 am–5 pm',
  tagline: 'Loose herbs, teas and hands-on classes.', description: 'Browse our seasonal tea collection.',
  latitude: 39.7, longitude: -104.9, category_ids: ['shops'], isVerified: true,
  coverPhoto: '/assets/pages/home/hero.jpg', photos: ['/assets/pages/home/hero.jpg'], is_claimed: true,
};
async function directory(page, places) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockFreeMaps(page);
  await page.route('**/rest/v1/**', route => route.fulfill({
    json: new URL(route.request().url()).pathname.endsWith('/public_places') ? places : [],
  }));
}

test('map suggestions dismiss with Escape and open the selected pin with Enter', async ({ page }) => {
  await directory(page, [herbShop, {
    ...herbShop, id: 'neighbor', name: 'Garden', urlSlug: 'garden', latitude: 39.71,
    description: 'Next to Sage & Fern.',
  }]);
  await page.goto('/map?view=map');
  const search = page.getByRole('combobox');
  const place = page.getByRole('option', { name: /Sage & Fern/ });
  await search.fill('Sag');
  await expect(place).toBeVisible();
  await search.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(search).toHaveValue('Sag');
  await search.fill('Sage');
  await expect(place).toBeVisible();
  await search.press('ArrowDown');
  await expect(place).toHaveAttribute('aria-selected', 'true');
  await search.press('Enter');
  await expect(page.locator('#discover-place-preview').getByRole('link', { name: herbShop.name, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Selected: Sage & Fern' })).toBeVisible();
  await expect(page.getByText('1 place', { exact: true })).toBeVisible();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear Filters' }).click();
  await expect(page.getByText('2 places', { exact: true })).toBeVisible();
  await expect(page.locator('#discover-place-preview')).toHaveCount(0);
});

test('state suggestions exclude text-only matches and edits clear the exact location', async ({ page }) => {
  await directory(page, [herbShop, {
    ...herbShop, id: 'cedar', name: 'Colorado Tea Co', city: 'Austin', state: 'TX', urlSlug: 'cedar',
  }]);
  await page.goto('/map?view=list');
  const search = page.getByRole('combobox');
  await search.fill('CO');
  await page.getByRole('option', { name: /CO.*1 place.*State/ }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('link', { name: herbShop.name, exact: true })).toBeVisible();
  await search.fill('Austin');
  await expect(page.getByRole('option', { name: /Austin.*TX.*City/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Colorado Tea Co', exact: true })).toBeVisible();
  await search.fill('zzzznonexistent');
  await expect(page.getByText(/No matches. Try another city/)).toBeVisible();
  await search.fill('');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(page.getByRole('article')).toHaveCount(2);
});

test('a city suggestion narrows the list within the selected category', async ({ page }) => {
  await directory(page, [
    herbShop,
    { ...herbShop, id: 'golden', name: 'Golden Apothecary', urlSlug: 'golden', city: 'Boulder' },
    { ...herbShop, id: 'garden', name: 'City Garden', urlSlug: 'garden', category_ids: ['gardens'] },
  ]);
  await page.goto('/map?view=list&category=shops');
  const results = page.getByRole('region', { name: 'Places results' });
  await page.getByRole('combobox').fill('Den');
  await expect(results.getByRole('article')).toHaveCount(2);
  await page.getByRole('option', { name: /Denver.*CO.*City/ }).click();
  await expect(results.getByRole('article')).toHaveCount(1);
  await expect(results.getByRole('link', { name: herbShop.name, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Herb Shops', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('list suggestions preserve the typed query on return and Enter alone submits free text', async ({ page }) => {
  await directory(page, [herbShop]);
  await page.goto('/map?view=list');
  const search = page.getByRole('combobox');
  await search.fill('Sage');
  await page.getByRole('option', { name: /Sage & Fern/ }).click();
  await expect(page).toHaveURL(/\/place\/sage-and-fern$/);
  await page.getByRole('link', { name: 'Back to 1 Place', exact: true }).click();
  await expect(search).toHaveValue('Sage');
  await search.fill('loose herbs');
  await search.press('Enter');
  await expect(page).toHaveURL(url => url.searchParams.get('view') === 'list' && url.searchParams.get('q') === 'loose herbs');
  await expect(search).toHaveValue('loose herbs');
  await expect(page.getByRole('listbox')).toHaveCount(0);
});

test('a profile keeps the search, category, page and list focus when returning to results', async ({ page }, testInfo) => {
  const shops = Array.from({ length: 15 }, (_, i) => ({ ...herbShop, id: i + 1, name: `Little Garden ${i + 1}`, urlSlug: `garden-${i + 1}` }));
  await directory(page, [...shops, herbShop]);
  const path = '/map?view=list&q=Denver&category=shops&page=2';
  await page.goto(path);
  const result = page.getByRole('link', { name: herbShop.name, exact: true });
  await expect(result).toBeVisible();
  await expect(page.getByText('Herb shop', { exact: true })).toBeVisible();
  const search = await page.getByRole('combobox').boundingBox();
  const nearby = await page.getByRole('button', { name: 'Nearby Me' }).boundingBox();
  expect(nearby.x).toBeGreaterThan(search.x + search.width);
  await page.screenshot({ path: testInfo.outputPath('explore.png'), fullPage: true, scale: 'css', animations: 'disabled' });
  await result.click();
  await expect(page).toHaveURL(/\/place\/sage-and-fern$/);
  await expect(page.getByRole('link', { name: 'Get Directions' })).toHaveAttribute('href', /destination=3%20Garden%20Way/);
  await expect(page.getByRole('link', { name: 'Website' })).toHaveAttribute('href', 'https://example.com/');
  await expect(page.getByRole('link', { name: /Full Hours/ })).toContainText('Tuesday–Friday');
  await page.screenshot({ path: testInfo.outputPath('profile.png'), fullPage: true, scale: 'css', animations: 'disabled' });
  await page.getByRole('link', { name: 'Back to 16 Places' }).click();
  await expect(page).toHaveURL(path);
  await expect(result).toBeFocused();
  await expect(page.getByRole('combobox')).toHaveValue('Denver');
  await expect(page.getByRole('button', { name: 'Herb Shops', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('returning from a map preview restores its active area and selected pin', async ({ page }) => {
  await directory(page, [herbShop, { ...herbShop, id: 'garden', name: 'Distant Garden', urlSlug: 'garden', latitude: 42, longitude: -88 }]);
  const path = '/map?view=map&category=shops&bounds=-105,39.6,-104.8,39.8';
  await page.goto(path);
  await page.getByRole('button', { name: 'Search This Area' }).click();
  await page.getByRole('button', { name: 'View Sage & Fern on Map' }).click();
  const filteredUrl = page.url();
  const preview = page.locator('#discover-place-preview');
  await preview.getByRole('link', { name: 'Sage & Fern', exact: true }).click();
  await page.getByRole('link', { name: 'Back to 1 Place' }).click();
  await expect(page).toHaveURL(filteredUrl);
  await expect(preview).toBeVisible();
  await expect(page.getByText('1 place', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Map', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('complementary', { name: 'Map results' }).getByText('Distant Garden')).toHaveCount(0);
});
