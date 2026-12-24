import { test, expect } from '@playwright/test';

for (const plan of ['Bloom']) {
  test(`${plan} keeps its plan action available while reading and leaves footer links accessible`, async ({ page }) => {
    await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }));
    await page.goto(`/the-little-garden/${plan.toLowerCase()}/`);
    await expect(page.getByRole('figure', { name: `Example ${plan} business listing` })).toContainText('Plan a Little Visit.');
    await page.getByRole('heading', { name: 'A few things you might be wondering.', exact: true }).scrollIntoViewIfNeeded();
    const mobile = page.viewportSize().width <= 900;
    const purchase = mobile ? page.getByRole('region', { name: `${plan} quick signup` }) : page.getByRole('complementary', { name: `${plan} plan details` });
    const action = purchase.getByRole('link', { name: plan === 'Bloom' ? mobile ? 'Get Bloom' : 'Get Started with Bloom' : mobile ? 'Ask About Pilot' : 'Ask About the Thrive Pilot', exact: true });
    await expect(action).toBeVisible();
    await expect(action).toHaveAttribute('href', plan === 'Bloom' ? '/the-little-garden/start?plan=bloom' : '#thrive-application');
    await expect(action).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const footerLinks = page.locator('footer').getByRole('link');
    const lastLink = footerLinks.last(); await lastLink.scrollIntoViewIfNeeded();
    if (mobile) { const bar = await purchase.boundingBox(); const link = await lastLink.boundingBox(); expect(link.y + link.height).toBeLessThanOrEqual(bar.y); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test(`${plan} example gallery keeps thumbnails and the full photo viewer in sync`, async ({ page }) => {
    await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }));
    await page.goto(`/the-little-garden/${plan.toLowerCase()}/`);
    const preview = page.getByRole('figure', { name: `Example ${plan} business listing` });
    await preview.getByRole('button', { name: 'Next Example Photo', exact: true }).click();
    await expect(preview.getByRole('button', { name: 'View Example Photo 2', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await preview.getByRole('button', { name: 'View Full Image', exact: true }).click();
    const viewer = page.getByRole('dialog');
    await expect(viewer).toContainText('Photo 2 of 4');
    await viewer.getByRole('button', { name: 'Next Full-Size Photo', exact: true }).click();
    await expect(viewer).toContainText('Photo 3 of 4');
    await viewer.getByRole('button', { name: 'Close Photo Viewer', exact: true }).click();
    await expect(preview.getByRole('button', { name: 'View Example Photo 3', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(viewer).toHaveCount(0);
  });
}

test('Bloom lets owners inspect a listing and understand the price before claiming', async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }));
  await page.goto('/the-little-garden/bloom');
  const plan = page.getByRole('complementary', { name: 'Bloom plan details' });
  await expect(plan).toContainText('Claim your place for free.');
  await expect(plan).toContainText('$19 / month per place');
  const preview = page.getByRole('button', { name: 'View Sample Listing' });
  await preview.click();
  const listing = page.getByRole('dialog', { name: 'Willow & Root Apothecary' });
  await expect(listing).toContainText('Fictional Bloom listing');
  await listing.getByText('Seasonal Tea Workshop').click();
  await expect(listing.getByText(/Join us at the tasting table/)).toBeVisible();
  await listing.getByRole('button', { name: 'Next Example Photo' }).click();
  await page.keyboard.press('Escape');
  await expect(preview).toBeFocused();
  await expect(page.getByRole('button', { name: 'View Example Photo 2' })).toHaveAttribute('aria-pressed', 'true');
  await plan.getByRole('link', { name: /See What’s Included/ }).click();
  await expect(page.getByRole('heading', { name: 'What’s included in Bloom.' })).toBeInViewport();
  const benefits = page.getByRole('region', { name: 'What’s included in Bloom.' });
  const social = 'One Instagram Feature and One TikTok Feature';
  const socialFeature = benefits.getByRole('article').filter({ hasText: social });
  await expect(socialFeature).toContainText('Once we verify ownership');
  await expect(socialFeature.locator('svg')).toHaveCount(2);
  for (const logo of await socialFeature.locator('svg').all()) {
    await expect(logo).toBeVisible();
    await expect(logo.locator('path').first()).toHaveCSS('stroke', 'none');
  }
  await expect(benefits.getByRole('article').filter({ hasText: 'Local Maker Connections' })).toContainText('nearby makers');
  const offer = page.getByRole('complementary', { name: 'Bloom membership', exact: true });
  await expect(offer).toContainText(social + ' after Verification');
  await expect(offer).toContainText('Have a Bloom promo code? Enter it in Stripe Checkout.');
  await expect(offer.getByRole('link', { name: 'Find Your Place' })).toHaveAttribute('href', '/the-little-garden/start?plan=bloom');
});

test('route headings keep navigation focus without a green box, while keyboard controls stay outlined', async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }));
  for (const [plan, heading] of [['Bloom', 'Help the right people choose your place.']]) {
    await page.goto('/the-little-garden/');
    const entry = page.getByRole('link', { name: plan === 'Bloom' ? 'Explore Bloom' : 'Explore the Thrive Pilot', exact: true });
    await entry.focus(); await entry.press('Enter');
    const title = page.getByRole('heading', { name: heading, level: 1 });
    await expect(title).toBeFocused(); await expect(title).toHaveCSS('outline-style', 'none');
    const primary = page.getByRole('complementary', { name: `${plan} plan details` }).getByRole('link', { name: plan === 'Bloom' ? 'Get Started with Bloom' : 'Ask About the Thrive Pilot', exact: true });
    await primary.focus(); await expect(primary).toHaveCSS('outline-style', 'solid');
  }
  await page.goto('/the-little-garden/bloom/'); await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to Content', exact: true })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Skip to Content', exact: true })).toHaveCSS('clip-path', 'none');
});
