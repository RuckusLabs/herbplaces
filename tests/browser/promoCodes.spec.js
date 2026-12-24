import { expect, test } from '@playwright/test';
import { promoCodes } from './fixtures/promoCodes.js';

const path = '/admin/promo-codes';
const create = page => page.getByRole('button', { name: 'Create Promo Code' });
const input = (page, name) => page.getByLabel(name, { exact: true });
const dropdown = (page, name) => page.getByRole('combobox', { name, exact: true });

test('non-admin members cannot view codes or request a list', async ({ page }) => {
  const state = await promoCodes(page, { admin: false });
  await page.goto('/admin');
  await expect(page.getByRole('alert')).toContainText('administrators');
  await expect(page.getByRole('link', { name: /Promo Codes/ })).toHaveCount(0);
  await page.goto(path);
  await expect(page.getByRole('alert')).toContainText('Administrator access is required.');
  await expect(create(page)).toHaveCount(0);
  expect(state.calls).toEqual([]);
});

test('admins can find, filter, and deactivate a code without changing existing discounts', async ({ page }) => {
  const state = await promoCodes(page);
  await page.goto('/admin');
  await page.getByRole('link', { name: /Promo Codes/ }).click();
  await expect(page).toHaveURL(path);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  const moss = page.getByRole('article', { name: 'MOSS20' });
  await expect(moss).toContainText('12 of 50 uses');
  await expect(page.getByRole('article', { name: 'SEED25' })).toContainText('Expired');
  await input(page, 'Search promo codes').fill('moss');
  await expect(page.getByRole('article')).toHaveCount(1);
  await input(page, 'Filter by membership').selectOption('bloom');
  await expect(page.getByText('No codes match these filters.')).toBeVisible();
  await input(page, 'Filter by membership').selectOption('maker');
  await input(page, 'Filter by status').selectOption('active');
  const deactivate = page.getByRole('button', { name: 'Deactivate MOSS20' });
  await deactivate.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Existing discounts will continue.');
  await dialog.getByText('Cancel').click();
  expect(state.calls.some(call => call.action === 'deactivate')).toBe(false);
  await deactivate.click();
  await dialog.getByText('Deactivate Code').click();
  await expect(moss).toHaveCount(0);
  await input(page, 'Filter by status').selectOption('inactive');
  await expect(moss).toContainText('Inactive');
  await expect(deactivate).toHaveCount(0);
  expect(state.calls.at(-1)).toEqual({ action: 'deactivate', id: 'promo_moss' });
});

test('create a limited Maker offer and reuse its request ID after an error', async ({ page }) => {
  const state = await promoCodes(page);
  await page.goto(path);
  await input(page, 'Promo code').fill('garden25');
  await input(page, 'Discount value').fill('25');
  await input(page, 'Redemption limit').fill('50');
  const expiration = `${new Date().getUTCFullYear() + 1}-01-31`;
  await input(page, 'Expiration date').fill(expiration);
  await expect(page.getByText('Then $50/month.', { exact: false })).toBeVisible();
  await expect(page.getByText('$37.50', { exact: false })).toBeVisible();
  await expect(create(page)).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  state.fail = 'create';
  await create(page).click();
  await expect(page.getByRole('alert')).toContainText('Unable to complete');
  const attempt = state.calls.at(-1);
  expect(attempt).toEqual({
    action: 'create', code: 'GARDEN25', plan: 'maker', type: 'percent', value: 25, duration: 'once', max_redemptions: 50,
    expires_at: Date.parse(expiration + 'T23:59:59Z') / 1000, request_id: expect.any(String),
  });
  state.fail = '';
  await create(page).click();
  await expect(page.getByRole('article', { name: 'GARDEN25' })).toContainText('Maker · 25% off the first invoice');
  expect(state.calls.at(-1)).toEqual(attempt);
  await expect(input(page, 'Promo code')).toHaveValue('');
});

test('Bloom rejects tiny balances and converts valid USD discounts to cents', async ({ page }) => {
  const state = await promoCodes(page);
  await page.goto(path);
  await dropdown(page, 'Membership').selectOption('bloom');
  await input(page, 'Promo code').fill('HERB5');
  await input(page, 'Discount value').fill('99');
  await create(page).click();
  await expect(page.getByRole('alert')).toContainText('Leave at least $0.50');
  expect(state.calls.some(call => call.action === 'create')).toBe(false);
  await dropdown(page, 'Discount type').selectOption('amount');
  await input(page, 'Discount value').fill('5.50');
  await dropdown(page, 'Apply discount to').selectOption('forever');
  await create(page).click();
  await expect(page.getByRole('article', { name: 'HERB5' })).toContainText('Bloom · $5.50 off every invoice');
  expect(state.calls.at(-1)).toMatchObject({
    code: 'HERB5', action: 'create', plan: 'bloom', type: 'amount', value: 550, duration: 'forever', max_redemptions: null, expires_at: null,
  });
});

test('a recurring 100% discount requires a separate confirmation', async ({ page }) => {
  const state = await promoCodes(page);
  state.fail = 'list';
  await page.goto(path);
  await expect(page.getByRole('alert')).toContainText('Refresh to try again.');
  state.fail = '';
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByRole('article', { name: 'MOSS20' })).toBeVisible();
  await input(page, 'Promo code').fill('FOUNDERS');
  await input(page, 'Discount value').fill('100');
  await dropdown(page, 'Apply discount to').selectOption('forever');
  await create(page).click();
  const dialog = page.getByRole('dialog', { name: 'Offer a free membership?' });
  await expect(dialog).toContainText('will pay $0 for every Maker invoice');
  await dialog.getByText('Cancel').click();
  expect(state.calls.some(call => call.action === 'create')).toBe(false);
  await create(page).click();
  await dialog.getByText('Confirm Free Membership').click();
  await expect(page.getByRole('article', { name: 'FOUNDERS' })).toContainText('Maker · 100% off every invoice');
  expect(state.calls.filter(call => call.action === 'create')).toHaveLength(1);
});

test('a full USD discount requires confirmation only for recurring offers and changed offers use a new request ID', async ({ page }) => {
  const state = await promoCodes(page);
  await page.goto(path);
  await dropdown(page, 'Membership').selectOption('bloom');
  await input(page, 'Promo code').fill('FLOWER');
  await dropdown(page, 'Discount type').selectOption('amount');
  await input(page, 'Discount value').fill('19.00');
  state.fail = 'create';
  await create(page).click();
  await expect(page.getByRole('alert')).toContainText('Unable to complete');
  const attempt = state.calls.at(-1);
  expect(attempt).toMatchObject({ action: 'create', plan: 'bloom', duration: 'once', value: 1900 });
  state.fail = '';
  await dropdown(page, 'Apply discount to').selectOption('forever');
  await create(page).click();
  await expect(page.getByRole('dialog')).toContainText('will pay $0 for every Bloom invoice');
  await page.getByRole('button', { name: 'Confirm Free Membership' }).click();
  await expect(page.getByRole('article', { name: 'FLOWER' })).toContainText('Bloom · $19 off every invoice');
  expect(state.calls.at(-1).request_id).not.toBe(attempt.request_id);
});
