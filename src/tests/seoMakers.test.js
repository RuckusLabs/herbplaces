import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyMaker, emptyProduct } from '../utilities/makers.js';
import { getMakerSeo, getRouteSeo, makerPlanRoute, publicRoutes, siteShareImagePath } from '../utilities/seo.js';
import { comparisonPlans, makerCheckoutNotice, makerPlan } from '../utilities/makerPlan.js';
import { makerOffer } from '../../supabase/functions/_shared/makerBilling.js';
import { directoryHash, fetchPublicDirectory, needsBuild, validateMakers } from '../../scripts/seo/directory.mjs';
import { escapeHtml, renderMakerContent, renderMakersDirectory, renderPage, renderRouteContent, renderSeoHead, renderSitemap } from '../../scripts/seo/render.mjs';

const places = [{ id: 1, name: 'Fern', urlSlug: 'fern' }];
const media = 'https://project.example/storage/v1/object/public/maker-media/';
const product = {
  ...emptyProduct(), name: 'Evening tea', slug: 'evening-tea', price: '12.50',
  description: 'Chamomile & lavender.', buy_url: 'https://example.com/shop/tea',
  images: [{ url: media + 'tea.jpg', alt: 'Loose chamomile flowers' }, { url: media + 'jar.webp', alt: '' }],
  video: media + 'tea.mp4',
};
const maker = {
  ...emptyMaker(), name: 'Moss & Fern', slug: 'moss-and-fern', tagline: 'Loose-leaf herbal teas.',
  description: 'Our hand-packed teas.', logo: media + 'logo.png', banner: media + 'banner.webp',
  website: 'https://example.com/', products: [product],
};
const template = '<head><!-- seo:start --><!-- seo:end --></head><div id="root"></div>';

test('maker metadata describes an organization without a physical location', () => {
  const seo = getMakerSeo(maker);
  assert.equal(seo.title, 'Moss & Fern | Little Herb Places');
  assert.equal(seo.canonical, 'https://littleherbplaces.com/makers/moss-and-fern/');
  assert.equal(seo.description, maker.tagline);
  assert.equal(seo.image, maker.banner);
  const organization = seo.structuredData['@graph'][0];
  assert.equal(organization['@type'], 'Organization');
  assert.equal(organization.logo, maker.logo);
  assert.equal(organization.address, undefined);
  assert.equal(organization.geo, undefined);
  assert.equal(getMakerSeo({ ...maker, seo_description: 'Custom description' }).description, 'Custom description');
  assert.doesNotThrow(() => getMakerSeo(emptyMaker(), emptyProduct()));
});

test('product pages include the correct offer, photos, custom SEO and fallback metadata', () => {
  const seo = getMakerSeo(maker, product);
  assert.equal(seo.canonical, 'https://littleherbplaces.com/makers/moss-and-fern/evening-tea/');
  assert.equal(seo.title, 'Evening tea by Moss & Fern | Little Herb Places');
  assert.equal(seo.description, product.description);
  assert.equal(seo.image, product.images[0].url);
  assert.equal(seo.imageAlt, product.images[0].alt);
  const [entity, , breadcrumbs] = seo.structuredData['@graph'];
  assert.equal(entity['@type'], 'Product');
  assert.deepEqual(entity.image, product.images.map(photo => photo.url));
  assert.equal(entity.offers.priceCurrency, 'USD');
  assert.equal(entity.offers.price, '12.50');
  assert.equal(entity.offers.url, product.buy_url);
  assert.equal(entity.brand.name, maker.name);
  assert.equal(breadcrumbs.itemListElement.length, 4);
  const custom = getMakerSeo(maker, { ...product, seo_title: 'Our teas', seo_description: 'An herbal blend.' });
  assert.equal(custom.title, 'Our teas');
  assert.equal(custom.description, 'An herbal blend.');
  const head = renderSeoHead(custom);
  assert.match(head, /property="og:title" content="Our teas"/);
  assert.match(head, /name="twitter:description" content="An herbal blend\."/);
  assert.doesNotMatch(head, /og:image:(width|height|type)/);
  assert.match(renderSeoHead(getMakerSeo(emptyMaker())), /og:image:width/);
});

test('static maker pages link the entire catalogue and escape user content', () => {
  assert.match(renderMakersDirectory([maker]), /href="\/makers\/moss-and-fern\/">Moss &amp; Fern/);
  assert.match(renderMakerContent(maker), /href="\/makers\/moss-and-fern\/evening-tea\/">Evening tea/);
  const item = { ...product, name: '</script><script>alert(1)</script>', description: 'Sale $& <test>' };
  const html = renderPage(template, getMakerSeo(maker, item), renderMakerContent(maker, item));
  assert.match(html, /\$12\.50/);
  assert.match(html, /Sale \$&amp; &lt;test&gt;/);
  assert.match(html, /<video /);
  assert.match(html, /alt="Loose chamomile flowers"/);
  assert.match(html, /href="https:\/\/example.com\/shop\/tea"/);
  assert.doesNotMatch(html, /<script>alert|<test>/);
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
});

test('maker search, disabled features and the private editor stay out of the sitemap and search index', () => {
  assert.equal(getRouteSeo('/makers', '', true).robots, 'index,follow');
  assert.equal(getRouteSeo('/makers', '?q=tea', true).robots, 'noindex,follow');
  assert.equal(getRouteSeo('/my-maker', '', true).robots, 'noindex,follow');
  assert.equal(getRouteSeo('/makers', '', false).robots, 'noindex,follow');
  const home = publicRoutes.find(route => route.path === '/');
  assert.doesNotMatch(renderRouteContent(home, places), /\/makers\//);
  assert.match(renderRouteContent(home, places, { makersEnabled: true }), /href="\/makers\/"/);
  assert.doesNotMatch(renderSitemap(places), /\/makers\//);
  const sitemap = renderSitemap(places, [maker]);
  assert.match(sitemap, /\/makers\/<\/loc>/);
  assert.match(sitemap, /\/makers\/moss-and-fern\/evening-tea\/<\/loc>/);
  assert.doesNotMatch(sitemap, /my-maker/);
});

test('snapshot changes capture product edits and expiry while retaining the public maker', () => {
  const previous = directoryHash(places, [maker]);
  const expired = { ...maker, products: [] };
  assert.equal(needsBuild(places, previous, false, [maker]), false);
  assert.equal(needsBuild(places, previous, false, [{ ...maker, products: [{ ...product, price: '21.00' }] }]), true);
  assert.equal(needsBuild(places, previous, false, [expired]), true);
  const sitemap = renderSitemap(places, [expired]);
  assert.match(sitemap, /\/makers\/moss-and-fern\/<\/loc>/);
  assert.doesNotMatch(sitemap + renderMakerContent(expired), /evening-tea|Evening tea/);
  assert.notEqual(directoryHash(places, []), directoryHash(places));
  for (const invalid of [undefined, [maker, maker], [{ ...maker, slug: '../admin' }],
    [{ ...maker, products: [product, product] }], [{ ...maker, products: [{ ...product, slug: '../admin' }] }]]) {
    assert.throws(() => validateMakers(invalid));
  }
});

test('export reads only the public maker view when enabled and stops on errors', async t => {
  const env = { VITE_SUPABASE_URL: 'https://project.example', VITE_SUPABASE_ANON_KEY: 'test' };
  const reads = [];
  let failed = false;
  t.mock.method(globalThis, 'fetch', async url => {
    const request = new URL(url);
    reads.push(request.pathname);
    if (request.pathname === '/rest/v1/public_places') return Response.json(places);
    assert.equal(request.searchParams.get('select'), 'slug,profile');
    if (failed) return Response.json({ message: 'Unavailable' }, { status: 403 });
    return Response.json([{ slug: maker.slug, profile: maker }]);
  });
  assert.equal((await fetchPublicDirectory(env)).makers, null);
  assert.deepEqual(reads, ['/rest/v1/public_places']);
  env.VITE_MAKERS_ENABLED = 'true';
  assert.deepEqual((await fetchPublicDirectory(env)).makers, [maker]);
  assert.deepEqual(reads.slice(1), ['/rest/v1/public_places', '/rest/v1/public_makers']);
  failed = true;
  await assert.rejects(fetchPublicDirectory(env), /Unable to read public makers/);
});

test('maker price, subscription and upload disclosures only appear when enabled', () => {
  for (const [path, text] of [['/the-little-garden', 'Start a Maker Profile'], ['/membership-terms', '$50/month'], ['/privacy', 'Anyone with a direct link']]) {
    const page = publicRoutes.find(route => route.path === path);
    assert.ok(renderRouteContent(page, places, { makersEnabled: true, makerCheckoutEnabled: true }).includes(text));
    assert.ok(!renderRouteContent(page, places).includes(text));
  }
});

test('Maker discovery stays public when new subscriptions are closed, even with Bloom and promos enabled', () => {
  const options = { makersEnabled: true, bloomAvailable: true, promoCodesEnabled: true };
  const pricing = publicRoutes.find(route => route.path === '/the-little-garden');
  const sales = renderRouteContent(makerPlanRoute, places, options);
  const comparison = renderRouteContent(pricing, places, options);
  for (const page of [sales, comparison, renderMakersDirectory([], options)]) {
    assert.ok(page.includes(makerCheckoutNotice));
    assert.doesNotMatch(page, /Start a Maker Profile|Maker promo code|List Your Products|%2Fmy-maker/);
  }
  assert.ok(sales.includes(makerOffer.label));
  assert.match(comparison, /Find or Claim My Place/);
  assert.match(renderMakersDirectory([maker], options), /Moss &amp; Fern/);
  assert.equal(comparisonPlans(false, true, false).find(plan => plan.name === 'Maker').secondaryPath, '/my-maker');
});

test('the Maker sales page has an indexable export with product discovery, price, features and FAQs', () => {
  const path = '/the-little-garden/maker/';
  const options = { makersEnabled: true, makerCheckoutEnabled: true };
  const seo = getRouteSeo(path, '', true);
  assert.equal(seo.robots, 'index,follow');
  assert.equal(seo.canonical, 'https://littleherbplaces.com' + path);
  assert.match(seo.title, /Maker Membership/);
  assert.ok(seo.description.includes(makerOffer.label));
  assert.ok(seo.image.endsWith(siteShareImagePath(makerPlanRoute.shareCard)));
  const html = renderPage(template, seo, renderRouteContent(makerPlanRoute, places, options));
  assert.ok(html.includes(`<h1>${escapeHtml(makerPlan.heading)}</h1>`));
  assert.ok(html.includes(escapeHtml(makerPlan.intro)));
  for (const { title, body } of [...makerPlan.features, ...makerPlan.reach]) {
    assert.ok(html.includes(escapeHtml(title)) && html.includes(escapeHtml(body)));
  }
  for (const { question, answer } of makerPlan.faqs) {
    assert.ok(html.includes(escapeHtml(question)) && html.includes(escapeHtml(answer)));
  }
  assert.match(html, /id="offer"/);
  assert.match(html, /href="\/login\/\?next=%2Fmy-maker">Start a Maker Profile/);
  assert.doesNotMatch(html, /href="\/my-maker\/?"/);
  assert.match(html, /one-time features for each maker/);
  assert.match(html, /personal introductions when there’s a good fit/);
  assert.doesNotMatch(html, /promo code/);
  assert.match(renderRouteContent(makerPlanRoute, places, { ...options, promoCodesEnabled: true }), /Maker promo code/);
  assert.ok(renderSitemap(places, []).includes(`<loc>${seo.canonical}</loc>`));
  assert.ok(renderMakersDirectory([]).includes(`href="${path}"`));
  const pricing = publicRoutes.find(route => route.path === '/the-little-garden');
  const plans = renderRouteContent(pricing, places, options);
  assert.ok(plans.includes(`href="${path}"`));
  assert.ok(plans.includes(`href="${path}#offer">Start a Maker Profile`));
  assert.doesNotMatch(plans, /href="\/(?:my-maker|login)\b/);
  assert.match(plans, /href="\/the-little-garden\/start\/\?plan=bloom">Find or Claim My Place/);
  assert.match(plans, /href="\/the-little-garden\/bloom\/">Explore Bloom/);
  assert.match(plans, /href="\/the-little-garden\/start\/\?plan=bloom">Get Started Free/);
  assert.doesNotMatch(plans, /Products, workshops and activity reports/);
  assert.match(renderRouteContent(pricing, places, { ...options, growthEnabled: true }), /Products, workshops and activity reports/);
  assert.equal(getRouteSeo(path, '', false).robots, 'noindex,follow');
  assert.equal(renderRouteContent(makerPlanRoute, places), '');
  assert.ok(!renderRouteContent(pricing, places).includes(path));
  assert.ok(!renderSitemap(places).includes(path));
});
