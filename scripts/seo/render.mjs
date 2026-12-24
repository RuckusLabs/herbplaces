import { makerOffer } from '../../supabase/functions/_shared/makerBilling.js';
import { getPolicyPage } from '../../src/utilities/policyPages.js';
import { ownerSteps, planPages, gardenPlanNotes } from '../../src/utilities/planPages.js';
import { canonicalUrl, getPlaceSeo, getRouteSeo, makerPlanRoute, makersDirectory, publicRoutes, serializeJson, SITE_NAME, SITE_ORIGIN } from '../../src/utilities/seo.js';
import { comparison, comparisonPlans, makerCheckoutNotice, makerPlan, makerSignInPath } from '../../src/utilities/makerPlan.js';
import { makerLink, makerPath, makerPrice } from '../../src/utilities/makers.js';
import { getOpeningHours, getWebsiteUrl } from '../../src/utilities/placeDetails.js';
import { getPlaceCategories } from '../../src/utilities/placeFilters.js';
import { relatedPlaces } from '../../src/utilities/relatedPlaces.js';
import { browsePagePath, getBrowsePages, localVisitGuide } from '../../src/utilities/browse.js';
import { publicGrowth, sectionHeading, orderedSectionKeys, itemButtonLabel } from '../../src/utilities/placeGrowth.js';
import { discoveryItems } from '../../src/utilities/discovery.js';
import { getPlanFeatures, getPlanIntro, getBusinessPlans } from '../../src/utilities/planPages.js';

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
export function renderSeoHead(seo) {
  const attr = ' data-react-helmet="true"';
  const meta = (key, value, property = false) => `<meta${attr} ${property ? 'property' : 'name'}="${key}" content="${escapeHtml(value)}">`;
  const dimensions = seo.customImage ? {} : { 'image:width': 1200, 'image:height': 630, 'image:type': 'image/jpeg' };
  return [ `<title>${escapeHtml(seo.title)}</title>`, meta('description', seo.description), meta('robots', seo.robots), `<link${attr} rel="canonical" href="${escapeHtml(seo.canonical)}">`,
    ...Object.entries({ type: seo.type, site_name: SITE_NAME, title: seo.title, description: seo.description, url: seo.canonical, image: seo.image, ...dimensions, 'image:alt': seo.imageAlt }).map(([key, value]) => meta(`og:${key}`, value, true)),
    ...Object.entries({ card: 'summary_large_image', title: seo.title, description: seo.description, image: seo.image, 'image:alt': seo.imageAlt }).map(([key, value]) => meta(`twitter:${key}`, value)),
    ...(seo.structuredData ? [`<script${attr} type="application/ld+json">${serializeJson(seo.structuredData)}</script>`] : []),
  ].join('\n');
}
const link = (href, title) => `<a href="${escapeHtml(href)}">${escapeHtml(title)}</a>`;
const planLink = (to, text) => link(to.replace(/\/?(?=[?#]|$)/, '/'), text);
const noteReference = (number, id) => `<sup class="plan-note-reference"><a id="${escapeHtml(id)}" href="#plan-note-${number}" aria-label="Read footnote ${number}: ${escapeHtml(gardenPlanNotes[number - 1].label)}">${number}</a></sup>`;
const priceReference = '<sup class="plan-note-reference"><a href="#plan-price-note" aria-label="Read pricing footnote 1">1</a></sup>';
const navigation = `<nav aria-label="Main navigation">${link('/', SITE_NAME)} · ${link('/map/', 'Explore Places')} · ${link('/browse/', 'Browse by City')} · ${link('/about/', 'Our Story')} · ${link('/the-little-garden/', 'The Little Garden')}</nav>`;
const list = places => `<ul>${places.map(place => `<li>${link(`/place/${place.urlSlug}/`, place.name)} — ${escapeHtml([place.city, place.state].filter(Boolean).join(', '))}</li>`).join('')}</ul>`;
const staticStyles = `<style id="static-page-style">@font-face{font-family:Editorial;src:url('/assets/fonts/EditorialNew-Light.woff2')}#root>.static-page{max-width:1000px;margin:0 auto;padding:32px 6% 70px;color:#2c542f;font:16px/1.8 system-ui,sans-serif}#root>.static-page h1,#root>.static-page h2{font-family:Editorial,Georgia,serif;font-weight:200;line-height:1.2}#root>.static-page h1{font-size:clamp(40px,6vw,68px);margin:42px 0 20px}#root>.static-page h2{font-size:32px;margin-top:36px}#root>.static-page img{width:100%;max-height:480px;object-fit:contain;border-radius:24px;margin:24px 0}#root>.static-page a{color:inherit;text-decoration:underline}#root>.static-page nav{font-size:14px}#root>.static-page p{font-weight:400;line-height:1.8}#root>.static-page li{margin:10px 0}#root>.static-page .plan-notes{border-top:1px solid #dce5d1;margin-top:32px;padding-top:20px}#root>.static-page .plan-notes p{font-size:12px;line-height:1.7;scroll-margin-top:24px}#root>.static-page .plan-details-notes{border-top:1px solid #dce5d1;margin-top:32px;padding-top:18px}#root>.static-page .plan-details-notes p{font-size:11px;line-height:1.7}#root>.static-page .plan-note-reference{font:10px/0 system-ui,sans-serif;vertical-align:super;margin-inline:2px}</style>`;
export function renderPlaceContent(place, places) {
  const location = [place.city, place.state].filter(Boolean).join(', ');
  const website = getWebsiteUrl(place.website);
  const photo = getPlaceSeo(place).structuredData['@graph'][0].image[0];
  const hours = getOpeningHours(place.hours);
  const nearby = relatedPlaces(place, places);
  return `<main id="main-content" class="static-page">${navigation}<h1>${escapeHtml(place.name)}</h1><p>${escapeHtml(location)}</p>${place.tagline ? `<p>${escapeHtml(place.tagline)}</p>` : ''}<p>${getPlaceCategories(place).map(category => link(`/map/?category=${category.id}`, category.name)).join(' · ')}</p>${photo ? `<img src="${escapeHtml(photo)}" alt="${escapeHtml(place.photo_alt?.[place.coverPhoto] || place.name)}" width="1200" height="700">` : ''}<h2>A Little About ${escapeHtml(place.name)}</h2>${String(place.description || '').split(/\n+/).filter(Boolean).map(text => `<p>${escapeHtml(text)}</p>`).join('')}<h2>Plan a Little Visit.</h2>${place.address ? `<h3>Address</h3><p>${escapeHtml([place.address, location, place.zip].filter(Boolean).join(', '))}</p>` : ''}${place.phone ? `<h3>Phone</h3><p>${link(`tel:${place.phone}`, place.phone)}</p>` : ''}${hours.length ? `<h3>Opening hours</h3><ul>${hours.map(line => `<li>${escapeHtml(line)}</li>`).join('')}</ul>` : ''}${website ? `<p>${link(website, 'Visit Their Website')}</p>` : ''}${renderGrowthContent(place)}<h2>Keep Wandering.</h2>${list(nearby)}<p>${link('/map/', 'Explore All Places')}</p></main>`;
}
export function renderRouteContent(route, places, { growthEnabled = false, bloomAvailable = false, emailReportsEnabled = false, makersEnabled = false, makerCheckoutEnabled = false, promoCodesEnabled = false } = {}) {
  if (route.path === '/browse' || route.path.startsWith('/browse/')) {
    const page = getBrowsePages(places).find(item => item.path === route.path);
    if (!page) return '';
    return `<main id="main-content" class="static-page">${navigation}<h1>${escapeHtml(page.heading)}</h1><p>${escapeHtml(page.description)}</p>${page.collections?.length ? `<h2>Explore local collections</h2><ul>${page.collections.map(item => `<li>${link(`${item.path}/`, item.heading)} (${item.places.length} places)</li>`).join('')}</ul>` : ''}<h2>Places to get to know</h2>${list(page.places)}${page.city ? `<h2>Plan Your Visit in ${escapeHtml(page.city)}</h2><p>These categories come from the ${page.places.length} listings in this collection. A place can appear in more than one category.</p><ul>${localVisitGuide(page).map(item => `<li><h3>${link(item.href,item.name)}</h3><p>${item.count} ${item.count === 1 ? 'listing' : 'listings'}. ${escapeHtml(item.text)}</p></li>`).join('')}</ul><p>Check current visit details, access information, and booking terms directly with the business.</p>` : ''}<h2>${page.city ? `Run a Plant-Focused Business in ${escapeHtml(page.city)}?` : 'Is Your Business in the Directory?'}</h2><p>Find or request your listing, verify your connection, and correct essential details for free.</p><p>${link('/the-little-garden/start/?plan=bloom','Find or Claim Your Business')} · ${link('/the-little-garden/','Compare Business Plans')}</p>${page.pageCount > 1 ? `<nav aria-label="Browse pagination">${page.page > 1 ? link(`${browsePagePath(page.page - 1)}/`, 'Previous') : ''} Page ${page.page} of ${page.pageCount} ${page.page < page.pageCount ? link(`${browsePagePath(page.page + 1)}/`, 'Next') : ''}</nav>` : ''}<p>${link('/browse/', 'Browse Every Place and City')} · ${link('/map/', 'Explore the Map')}</p></main>`;
  }
  if (route.path === makerPlanRoute.path) {
    if (!makersEnabled) return '';
    const { heading, intro, features, reach, faqs } = makerPlan;
    const details = items => items.map(item => `<h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p>`).join('');
    return `<main id="main-content" class="static-page">${navigation}
      <h1>${escapeHtml(heading)}</h1><p>${escapeHtml(intro)}</p>
      <p id="offer">Maker · ${escapeHtml(makerOffer.label)} USD, plus applicable tax</p>
      <p>${makerCheckoutEnabled ? planLink(makerSignInPath, 'Start a Maker Profile') : escapeHtml(makerCheckoutNotice)} · ${link('/membership-terms/', 'Membership Terms')}</p>
      <p>${makerCheckoutEnabled && promoCodesEnabled ? 'Have a Maker promo code? Enter it in Stripe Checkout. ' : ''}Your membership renews monthly until you cancel.</p>
      <h2>From Social Feeds to Shop Shelves.</h2>${details(reach)}
      <h2>Make the Page Your Own.</h2>${details(features)}
      <p>${link('/makers/', 'Meet the Makers')}</p>
      <h2>Frequently asked questions</h2>
      ${faqs.map(item => `<details><summary>${escapeHtml(item.question)}</summary><p>${escapeHtml(item.answer)}</p></details>`).join('')}
    </main>`;
  }
  if (route.path === '/the-little-garden') {
    if (makersEnabled) {
      const plans = comparisonPlans(growthEnabled, false, makerCheckoutEnabled).map(plan => `<section>
        <p>${escapeHtml(plan.audience)}</p><h2>${escapeHtml(plan.name)}</h2>
        <p>$${plan.price} / ${escapeHtml(plan.period)}</p>
        ${plan.notice ? `<p>${escapeHtml(plan.notice)}</p>` : ''}
        <ul>${plan.features.map(feature => `<li>${escapeHtml(feature)}</li>`).join('')}</ul>
        <p>${planLink(plan.path, plan.action)} · ${planLink(plan.secondaryPath, plan.secondary)}</p>
      </section>`).join('');
      return `<main id="main-content" class="static-page">${navigation}
        <p>Business plans</p><h1>${escapeHtml(comparison.heading)}</h1><p>${escapeHtml(comparison.intro)}</p>
        ${plans}<h2>Just need to update a listing?</h2><p>${escapeHtml(comparison.free)}</p>
        <p>${link('/the-little-garden/start/?plan=bloom', 'Get Started Free')}</p>
        <p>${escapeHtml(comparison.terms)} ${escapeHtml(comparison.claim)}${bloomAvailable ? '' : ' Bloom purchases are not available yet.'}</p>
        <p>${link('/membership-terms/', 'Membership Terms')}</p></main>`;
    }
    const plans = getBusinessPlans({ growthEnabled, bloomAvailable, emailReportsEnabled });
    return `<main id="main-content" class="static-page">${navigation}<p>The Little Garden · Business Plans</p><h1>Give Your Business Room to Bloom.</h1><p>${growthEnabled ? 'A useful profile. A clear next step. A little insight every month.' : 'Your story, your photos, and a useful home for your business.'}</p><p>Bloom brings ${growthEnabled ? 'your story, photos, customer actions, and activity reports' : 'your story, photos, and useful website and contact links'} together for $19/month per place.</p><p>${link('/the-little-garden/start/?plan=bloom','Find Your Business')}</p><h2>Free Business Listing${noteReference(1,'plan-ref-free')}</h2><p>Request a listing, claim ownership, and correct address, hours, phone, and operating status for free.</p>${plans.map(plan => `<section><h2>${escapeHtml(plan.name)} · ${escapeHtml(plan.price)}${plan.name === 'Sprout' ? '' : ' / month per place'}${noteReference(plan.name === 'Sprout' ? 1 : 2, `plan-ref-${plan.name.toLowerCase()}`)}</h2><p>${escapeHtml(plan.description)}</p><ul>${plan.features.map(feature => `<li>${escapeHtml(feature)}</li>`).join('')}</ul><p>${link(plan.path, plan.action)}</p></section>`).join('')}<p>Ownership approval comes before payment.${noteReference(3, 'plan-ref-verification')}</p><aside class="plan-notes" aria-label="Plan notes">${gardenPlanNotes.map(note => `<p id="plan-note-${note.number}" tabindex="-1"><sup class="plan-note-reference">${note.number}</sup> ${escapeHtml(note.text)}${note.number === 3 ? ` ${link('/help/#billing', 'Billing Questions')} · ${link('/membership-terms/', 'Membership Terms')}` : ''}</p>`).join('')}</aside></main>`;
  }
  const policyMode = route.path === '/privacy' ? 'privacy' : route.path === '/membership-terms' ? 'terms' : null;
  const policy = policyMode && getPolicyPage(policyMode, makersEnabled, promoCodesEnabled);
  if (policy) {
    const paragraphs = section => section.paragraphs.map(paragraph => `<p>${paragraph.map(part => typeof part === 'string' ? escapeHtml(part) : link(part.href, part.text)).join('')}</p>`).join('');
    return `<main id="main-content" class="static-page">${navigation}<h1>${escapeHtml(policy.title)}</h1>${policy.sections.map(section => `<section><h2>${escapeHtml(section.heading)}</h2>${paragraphs(section)}</section>`).join('')}<p>${link('/help/', 'Help & Billing')} · ${link(route.path === '/privacy' ? '/membership-terms/' : '/privacy/', route.path === '/privacy' ? 'Membership Terms' : 'Privacy')}</p></main>`;
  }
  const plan = Object.entries(planPages).find(([key]) => route.path === `/the-little-garden/${key}`);
  if (plan) {
    const [key, content] = plan;
    const start = `/the-little-garden/start/?plan=${key}`;
    const features = getPlanFeatures(key, growthEnabled, emailReportsEnabled);
    return `<main id="main-content" class="static-page">${navigation}
      <p>${link('/the-little-garden/', 'The Little Garden')} / ${escapeHtml(content.name)}</p>
      <h1>${escapeHtml(content.heading)}</h1><p>${escapeHtml(getPlanIntro(key, growthEnabled))}</p>
      <p>${escapeHtml(content.name)} · $${content.price} ${escapeHtml(content.priceNote).replace('per place', `per place${priceReference}`)}</p>
      <p>Claiming is free. Ownership approval comes before payment.${bloomAvailable ? '' : ' Bloom purchases are not open yet.'}</p>
      ${bloomAvailable && promoCodesEnabled ? '<p>Have a Bloom promo code? Enter it in Stripe Checkout.</p>' : ''}
      <p>${link(start, 'Find or Claim My Place')} · ${link('/my-places/', 'Open My Places')}</p>
      <h2>${escapeHtml(content.sectionTitle)}</h2><p>${escapeHtml(content.sectionIntro)}</p>
      ${features.map(feature => `<h3>${escapeHtml(feature.title)}</h3><p>${escapeHtml(feature.text)}</p>`).join('')}
      <h2>${escapeHtml(content.showcaseTitle)}</h2><p>${escapeHtml(content.showcaseText)}</p>
      ${growthEnabled ? `<p>${escapeHtml(content.showcaseNote)}</p>` : ''}
      <h2>How to get started.</h2>
      <ol>${ownerSteps.map(step => `<li><h3>${escapeHtml(step.title)}</h3><p>${escapeHtml(step.text)}</p></li>`).join('')}</ol>
      <p>${link(start + '&new=1', 'Request a Missing Listing')}</p>
      <h2>Frequently asked questions</h2>
      ${content.faqs.map(faq => `<details><summary>${escapeHtml(faq.question)}</summary><p>${escapeHtml(faq.answer)}</p></details>`).join('')}
      <p>${link(start, bloomAvailable ? 'Get Started with Bloom' : 'Claim My Place for Free')}</p>
      <aside class="plan-details-notes" aria-label="${escapeHtml(content.name)} membership notes">
        <p id="plan-price-note" tabindex="-1"><sup class="plan-note-reference">1</sup> ${escapeHtml(content.priceFootnote)}</p>
        <p>${link('/membership-terms/', 'Membership Terms')} · ${link('/help/#billing', 'Billing Help')} · ${link('/privacy/', 'Privacy')}</p>
      </aside></main>`;
  }
  const makersLink = makersEnabled ? ` · ${link('/makers/', 'Meet the Makers')}` : '';
  return `<main id="main-content" class="static-page">${navigation}<h1>${escapeHtml(route.heading || route.title)}</h1><p>${escapeHtml(route.description)}</p>${['/', '/map'].includes(route.path) ? `<h2>Somewhere Worth Finding.</h2>${list(places.slice(0, route.path === '/' ? 3 : 15))}` : ''}${route.path === '/help' ? `<p>${link('mailto:help@littleherbplaces.com', 'help@littleherbplaces.com')}</p>` : ''}<p>${link('/browse/', 'Browse All Places by City')} · ${link('/map/', 'Explore Places')}${makersLink}</p></main>`;
}

export function renderMakersDirectory(makers, { makerCheckoutEnabled = false } = {}) {
  const entries = makers.map(maker => `<li>${link(`${makerPath(maker)}/`, maker.name)} ${escapeHtml(maker.tagline)}</li>`).join('');
  return `<main id="main-content" class="static-page">${navigation}<h1>${makersDirectory.heading}</h1><p>${makersDirectory.description}</p>
    ${!makerCheckoutEnabled && !makers.length ? `<p>${escapeHtml(makerCheckoutNotice)}</p>` : ''}
    <p>${link(`${makerPlanRoute.path}/`, makerCheckoutEnabled ? 'List Your Products' : 'Explore Maker Membership')}</p><ul>${entries}</ul></main>`;
}

export function renderMakerContent(maker, product = null) {
  const item = product || maker;
  const photo = (url, alt) => {
    const src = makerLink(url);
    return src ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy">` : '';
  };
  const paragraphs = item.description.split(/\n+/).filter(Boolean).map(text => `<p>${escapeHtml(text)}</p>`).join('');
  const shop = makerLink(product?.buy_url) || makerLink(maker.website);
  const source = product ? `<p>By ${link(`${makerPath(maker)}/`, maker.name)}</p><p>${escapeHtml(makerPrice(product.price))}</p>` : `<p>${escapeHtml(maker.tagline)}</p>`;
  const images = product ? product.images.map(image => photo(image.url, image.alt || item.name)).join('') : photo(maker.banner, '') + photo(maker.logo, maker.name);
  const video = makerLink(product?.video);
  const catalogue = product || !maker.products.length ? '' : `<h2>Products</h2><ul>${maker.products.map(entry =>
    `<li>${link(`${makerPath(maker, entry)}/`, entry.name)} · ${escapeHtml(makerPrice(entry.price))}</li>`).join('')}</ul>`;
  return `<main id="main-content" class="static-page">${navigation}<p>${link('/makers/', 'Meet the Makers')}</p>
    <h1>${escapeHtml(item.name)}</h1>${source}${paragraphs}${shop ? `<p><a href="${escapeHtml(shop)}" rel="sponsored noopener noreferrer">${product ? 'Shop with the Maker' : 'Visit Website'}</a></p>` : ''}
    ${images}${video ? `<video style="max-width:100%" preload="none" controls src="${escapeHtml(video)}"></video>` : ''}${catalogue}</main>`;
}

export function renderPage(template, seo, content) {
  if (!template.includes('<!-- seo:start -->') || !template.includes('<div id="root"></div>')) throw new Error('The build template is missing SEO placeholders.');
  return template.replace(/<!-- seo:start -->[\s\S]*?<!-- seo:end -->/, () => `<!-- seo:start -->\n${renderSeoHead(seo)}\n<!-- seo:end -->`)
    .replace('<div id="root"></div>', () => `${staticStyles}<div id="root">${content}</div>`);
}
export function renderSitemap(places, makers = null) {
  const discoveries = discoveryItems(places, places.map(place => place.growth).filter(Boolean));
  const entries = [...new Set([...publicRoutes.map(route => route.path), ...getBrowsePages(places).map(route => route.path), ...(discoveries.length ? ['/discover', ...discoveries.map(item => item.path)] : [])])].map(path => ({ url: canonicalUrl(path) })).concat(places.map(place => ({ url: getPlaceSeo(place).canonical, updated: place.updated_at })));
  if (makers) {
    entries.push({ url: canonicalUrl(makersDirectory.path) }, { url: canonicalUrl(makerPlanRoute.path) });
    for (const maker of makers) {
      entries.push({ url: canonicalUrl(makerPath(maker)) });
      for (const product of maker.products) entries.push({ url: canonicalUrl(makerPath(maker, product)) });
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.map(entry => `<url><loc>${escapeHtml(entry.url)}</loc>${entry.updated && Number.isFinite(Date.parse(entry.updated)) ? `<lastmod>${new Date(entry.updated).toISOString()}</lastmod>` : ''}</url>`).join('')}</urlset>`;
}
export const robotsText = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`;
export const notFoundSeo = () => ({ ...getRouteSeo('/404'), title: `Page Not Found | ${SITE_NAME}`, structuredData: null });

export function renderGrowthContent(place) {
  if (!place.growth) return '';
  const content = publicGrowth(place.growth);
  const items = discoveryItems([place], [place.growth]);
  const a = content.announcement;
  const sections = {
    specialties: content.specialties.length ? `<h2>${escapeHtml(sectionHeading(content,'specialties'))}</h2><p>${content.specialties.map(escapeHtml).join(' · ')}</p>` : '',
    announcement: a ? `<section><h2>${escapeHtml(a.title)}</h2><p>${escapeHtml(a.body)}</p>${a.code ? `<p>Offer code: ${escapeHtml(a.code)}</p>` : ''}${a.url ? link(a.url, 'Learn More') : ''}</section>` : '',
    ...Object.fromEntries(['offerings','events'].map(key=>[key,content[key].length ? `<h2>${escapeHtml(sectionHeading(content,key))}</h2><ul>${content[key].map(entry=>items.find(item=>item.id===entry.id)).filter(Boolean).map(item=>`<li>${link(`${item.path}/`,item.title)} — ${escapeHtml(item.description)}</li>`).join('')}</ul>` : ''])),
  };
  return `${place.growth.operating_status !== 'open' ? `<p>${escapeHtml(place.growth.operating_status === 'permanently_closed' ? 'Reported permanently closed' : 'Temporarily closed')}. Confirm directly before visiting.</p>` : ''}${content.primary_action?.url ? `<p>${link(content.primary_action.url, content.primary_action.label)}</p>` : ''}${content.languages ? `<p>Languages: ${escapeHtml(content.languages)}</p>` : ''}${content.access_notes ? `<p>Access information from the business: ${escapeHtml(content.access_notes)}</p>` : ''}${orderedSectionKeys(content).map(key=>sections[key]).join('')}`;
}

export function renderDiscoveryContent(places, item = null) {
  const items = discoveryItems(places, places.map(place => place.growth).filter(Boolean));
  if (!item) return `<main id="main-content" class="static-page">${navigation}<h1>Herbal products, services & workshops</h1><p>Explore offerings from independent businesses. Shop, book, and register directly with each business.</p>${items.length ? `<ul>${items.map(entry => `<li>${link(`${entry.path}/`, entry.title)} — ${escapeHtml(entry.place.name)} · ${escapeHtml([entry.place.city, entry.place.state].filter(Boolean).join(', '))}</li>`).join('')}</ul>` : '<p>More offerings are on their way.</p>'}</main>`;
  return `<main id="main-content" class="static-page">${navigation}<h1>${escapeHtml(item.title)}</h1><p>From ${link(`/place/${item.place.urlSlug}/`, item.place.name)}</p>${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.image_alt || item.title)}" width="600" height="450">` : ''}<p>${escapeHtml(item.description)}</p>${item.event ? `<p><time datetime="${escapeHtml(item.starts_at)}">${escapeHtml(new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: item.timezone }).format(new Date(item.starts_at)))}</time> · ${escapeHtml(item.timezone)} · ${escapeHtml(item.location)}</p>` : ''}${item.price ? `<p>${escapeHtml(item.price)}</p>` : ''}<p>${link(item.url, itemButtonLabel(item,item.event))}</p><p>${link('/discover/', 'Explore All Offerings and Events')}</p></main>`;
}
