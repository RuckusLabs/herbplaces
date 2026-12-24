import { test, expect } from '@playwright/test';
import { env } from 'node:process';
import { publicMakers } from './fixtures/publicMakers.js';

const demo = env.VITE_LOCAL_DEMO === 'true';

test.beforeEach(async ({ page }) => {
  await page.route('https://scripts.simpleanalyticscdn.com/**', route => route.abort());
  await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }));
  await page.route('**/functions/v1/**', route => route.fulfill({ status: 204 }));
});

test('the header distinguishes the Makers directory from both membership pages', async ({ page, isMobile }) => {
  await page.goto('/the-little-garden');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  for (const [name, path] of [
    ['Bloom Plan', '/the-little-garden/bloom'],
    ['Maker Plan', '/the-little-garden/maker'],
    ['Business Plans & Pricing', '/the-little-garden'],
  ]) {
    if (isMobile) await nav.getByRole('button', { name: 'Open menu' }).click();
    await expect(nav.getByRole('link', { name: 'Explore Makers', exact: true })).toHaveAttribute('href', '/makers');
    const link = nav.getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', path);
    await link.click();
    await expect(page).toHaveURL(path);
    await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute('href', path);
    if (isMobile) await expect(nav.getByRole('button', { name: 'Open menu' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('Maker and Bloom align their plan logos and headings and repeat the logos on the pricing cards', async ({ page }) => {
  const positions = [];
  for (const [plan, icon] of [['Bloom', 'sun'], ['Maker', 'craft']]) {
    await page.goto('/the-little-garden/' + plan.toLowerCase());
    const hero = page.locator('section[aria-labelledby="plan-title"]');
    const logo = `svg[data-icon="${icon}"]`;
    const mark = hero.locator(logo).first();
    await expect(mark).toBeVisible();
    await expect(page.getByRole('complementary', { name: plan + ' membership', exact: true }).locator(logo)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const title = await hero.getByRole('heading', { level: 1 }).boundingBox();
    positions.push({ logo: await mark.boundingBox(), x: title.x, y: title.y });
  }
  expect(positions[1]).toEqual(positions[0]);
});

test('comparison keeps Bloom, free corrections and Maker enrollment distinct', async ({ page }) => {
  await page.goto('/the-little-garden/');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1 })).toHaveText('What kind of business do you run?');
  await expect(main.getByRole('heading', { name: 'Bloom', exact: true })).toBeVisible();
  await expect(main.getByRole('heading', { name: 'Maker', exact: true })).toBeVisible();
  for (const [name, path] of [
    ['Get Started Free', '/the-little-garden/start?plan=bloom'],
    ['Find or Claim My Place', '/the-little-garden/start?plan=bloom'],
    ['Explore Bloom', '/the-little-garden/bloom'],
    ['Start a Maker Profile', '/the-little-garden/maker#offer'],
    ['Explore Maker Membership', '/the-little-garden/maker'],
  ]) await expect(main.getByRole('link', { name, exact: true })).toHaveAttribute('href', path);
  await expect(main).toContainText('$19 / month per place');
  await expect(main.getByRole('article').filter({ hasText: 'Explore Bloom' })).toContainText('One Instagram feature and one TikTok feature after ownership verification');
  await expect(main).toContainText('$50 / month');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await main.getByRole('link', { name: 'Start a Maker Profile' }).click();
  await expect(page).toHaveURL('/the-little-garden/maker#offer');
  await expect(page.getByRole('complementary', { name: 'Maker membership' })).toBeInViewport();
  await page.goBack();
  await main.getByRole('link', { name: 'Explore Maker Membership' }).click();
  await expect(page).toHaveURL(/\/the-little-garden\/maker$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://littleherbplaces.com/the-little-garden/maker/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index,follow');
  await expect(main.getByRole('heading', { level: 1 })).toHaveText('Meet the people who’ll love what you make.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the entire sample brand opens the maker profile independently of signup', async ({ page }) => {
  await publicMakers(page);
  await page.goto('/the-little-garden/maker/');
  const action = page.getByRole(demo ? 'link' : 'button', { name: /View Sample Profile/ });
  await expect(action).toContainText('Moss & Fern');
  await expect(action).toContainText('Botanical goods');
  await expect(action.locator('img')).toHaveCount(2);
  await action.locator('img').first().click();
  if (demo) {
    await expect(page).toHaveURL(/\/makers\/moss-and-fern$/);
    await expect(page.getByRole('heading', { name: 'Moss & Fern', level: 1 })).toBeVisible();
    await page.goBack();
    await page.getByRole('button', { name: 'Preview Evening Tea' }).click();
    await page.getByRole('link', { name: 'View Product Page' }).click();
    await expect(page).toHaveURL(/\/makers\/moss-and-fern\/evening-tea$/);
    await expect(page.getByRole('heading', { name: 'Evening tea', level: 1 })).toBeVisible();
    return;
  }
  const profile = page.getByRole('dialog', { name: 'Moss & Fern' });
  await expect(profile).toContainText('Sample maker profile');
  await expect(profile.getByRole('button', { name: /^Preview/ })).toHaveCount(3);
  const balm = profile.getByRole('button', { name: 'Preview Calendula Balm' });
  await balm.click();
  await expect(page.getByRole('dialog', { name: 'Calendula Balm' })).toContainText('$24.00 USD');
  await page.keyboard.press('Escape');
  await expect(balm).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(action).toBeFocused();
  await expect(page.locator('a[href^="/makers/moss-and-fern"]')).toHaveCount(0);
  await expect(page).toHaveURL(/\/the-little-garden\/maker\/$/);
});

test('a prospective member can preview products and review the terms before going to signup', async ({ page }) => {
  await page.goto('/the-little-garden/maker/');
  const login = '/login?next=%2Fmy-maker';
  const header = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(header.getByRole('link', { name: /^Sign In/ })).toHaveAttribute('href', login);
  for (const [name, price] of [['Evening Tea', '18.50'], ['Calendula Balm', '24.00'], ['Rose Mist', '22.00']]) {
    const button = page.getByRole('button', { name: 'Preview ' + name });
    await button.click();
    const dialog = page.getByRole('dialog', { name });
    await expect(dialog).toContainText('$' + price + ' USD');
    await expect(dialog).toContainText('Sample product');
    const productLink = dialog.getByRole('link', { name: 'View Product Page' });
    if (demo) await expect(productLink).toHaveAttribute('href', '/makers/moss-and-fern/' + name.toLowerCase().replace(' ', '-'));
    else await expect(productLink).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
  }
  await page.getByRole('link', { name: /See What’s Included/ }).click();
  await expect(page.getByRole('heading', { name: 'From Social Feeds to Shop Shelves.' })).toBeInViewport();
  const benefits = page.locator('#benefits');
  await expect(benefits.locator('h3')).toHaveText(['One Instagram Feature', 'One TikTok Feature', 'Meet Retail Shop Owners']);
  for (const channel of ['Instagram', 'TikTok']) {
    await expect(benefits.getByRole('article').filter({ hasText: channel }).locator('svg')).toBeVisible();
  }
  await expect(page.locator('section:has(#offer) h3')).toHaveText([
    'Your Story, Logo and Banner', 'Up to 20 Product Pages', 'Built-In Search Tools', 'Control over Every Update',
  ]);
  await page.getByText('How often will you feature my business?').click();
  await expect(page.getByText(/one-time features for each maker/)).toBeVisible();
  await page.getByText('How can retailers get in touch?').click();
  await expect(page.getByText(/Each shop decides what to stock/)).toBeVisible();
  await page.getByRole('link', { name: 'Join as a Maker' }).click();
  await expect(page).toHaveURL(/#offer$/);
  const offer = page.getByRole('complementary', { name: 'Maker membership' });
  await expect(offer).toBeInViewport();
  await expect(offer).toContainText('Have a Maker promo code?');
  const start = offer.getByRole('link', { name: 'Start My Maker Profile' });
  await expect(start).toHaveAttribute('href', login);
  await start.click();
  await expect(page).toHaveURL(login);
});
