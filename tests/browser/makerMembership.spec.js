import { expect, test } from '@playwright/test';
import { makerAccount } from './fixtures/makerAccount.js';

test('guest workspace links are replaced by the public Maker plan in browser history', async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }));
  await page.goto('/the-little-garden');
  for (const path of ['/my-maker', '/my-maker/']) {
    await page.goto(path);
    await expect(page).toHaveURL('/the-little-garden/maker');
    await expect(page.getByRole('link', { name: 'Join as a Maker' })).toBeVisible();
    await expect(page.getByLabel('Business name')).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL('/the-little-garden');
  }
});

test('a guest returning from checkout can sign in to recover their billing status', async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }));
  await page.goto('/my-maker?billing=returned&next=%2Fadmin');
  await expect(page).toHaveURL('/the-little-garden/maker');
  await page.getByRole('link', { name: 'Check My Membership' }).click();
  await expect(page).toHaveURL('/login?next=%2Fmy-maker%3Fbilling%3Dreturned');
});

test('signed-in non-members can reach the private subscription screen from the directory and both plan pages', async ({ page }) => {
  await makerAccount(page, { active: false });
  for (const [path, name] of [
    ['/the-little-garden', 'Start a Maker Profile'],
    ['/the-little-garden/maker', 'Start My Maker Profile'],
    ['/makers', 'List Your Products'],
  ]) {
    await page.goto(path);
    const start = page.getByRole('main').getByRole('link', { name, exact: true });
    await expect(start).toHaveAttribute('href', '/my-maker');
    await start.click();
    await expect(page).toHaveURL('/my-maker');
    await expect(page.getByRole('button', { name: 'Subscribe for $50/month' })).toBeVisible();
    await expect(page.getByLabel('Business name')).toHaveCount(0);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /^noindex/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('returning to the billing URL cannot expose the editor without confirmed paid access', async ({ page }) => {
  await makerAccount(page, { active: false });
  const requests = [];
  let paid = false;
  await page.route('**/rest/v1/rpc/get_maker_membership', route => route.fulfill({ json: {
    status: paid ? 'active' : 'none', active: paid, has_customer: paid, paid_until: paid ? '2035-03-23' : null,
  } }));
  await page.route('**/functions/v1/maker-management', route => {
    const body = route.request().postDataJSON();
    requests.push(body);
    return route.fulfill({ json: body.action === 'checkout' ? { url: 'https://untrusted.example' } : { synced: true } });
  });
  await page.goto('/my-maker?billing=returned');
  await expect(page.getByText('Payment confirmation', { exact: false })).toBeVisible();
  await expect(page.getByLabel('Business name')).toHaveCount(0);
  await page.getByRole('button', { name: 'Subscribe for $50/month' }).click();
  await expect(page.getByRole('alert')).toContainText('Unable to open billing');
  expect(requests.at(-1)).toEqual({ action: 'checkout' });
  paid = true;
  await page.getByRole('button', { name: 'Refresh Billing Status' }).click();
  await expect(page.getByLabel('Business name')).toBeVisible();
  await page.getByRole('button', { name: 'Membership', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Manage Billing' })).toBeVisible();
});

test('expired makers can take down their public profile without opening the editor', async ({ page }) => {
  const state = await makerAccount(page, { active: false, profile: { version: 12, published_slug: 'sun-tea' } });
  await page.route('**/rest/v1/rpc/get_maker_membership', route => route.fulfill({ json: {
    status: 'canceled', active: false, has_customer: true, paid_until: '2025-01-01',
  } }));
  await page.goto('/my-maker');
  await expect(page.getByRole('link', { name: 'View Profile' })).toHaveAttribute('href', '/makers/sun-tea');
  await expect(page.getByLabel('Business name')).toHaveCount(0);
  page.on('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Unpublish' }).click();
  await expect(page.getByText('Profile unpublished.')).toBeVisible();
  expect(state.saves).toEqual([{ p_version: 12 }]);
});
