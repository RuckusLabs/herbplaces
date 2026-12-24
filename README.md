# Little Herb Places

A React and Vite directory for independent herb shops, herbalists, gardens, and plant communities. Maps use MapLibre GL JS and OpenFreeMap; Mapbox has been removed from this codebase. Styling uses custom Sass modules; no Tailwind or shadcn.

## Local development

Use Node.js 22 or later. Install dependencies with `npm ci`, then run `npm run dev`.

Create a local `.env` file (never commit credentials):

```dotenv
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Use a public Supabase anon key with appropriate row-level security policies, never a service-role key. Without Supabase configuration, the site renders normally and directory/account requests show an unavailable state. Restart Vite after changing environment variables.

## Private Maker demo

Run `npm run demo` with the public Supabase settings above, then open [the local preview](http://127.0.0.1:4186/). The server binds to this computer and reads the two public directory views. It builds into a temporary directory. Restart the command to pick up source changes.

Search for “tea” to see mixed results, or open [Moss & Fern](http://127.0.0.1:4186/makers/moss-and-fern) to browse a full catalog. **Demo Tools** switches between visitor, maker, new member and promo admin sessions. **Reset Demo** clears this browser’s demo data. **Try Signup** accepts `MAKER100` for a complimentary membership. `BLOOM25` is reserved for Bloom.

The three makers and their [product images](demo/artwork.md) are illustrative. The preview simulates sign-in, maker billing and promotions. Changes to profiles and favorites, including uploads and publishing, stay in browser storage. Do not use real credentials or payment details. Place listings, their public photos, and map tiles load over the network. The normal build omits the demo client and seed data.

## Address lookups disabled

Automatic address lookups are removed: the place-management function makes no external geocoding requests. Existing confirmed coordinates are preserved; new or changed addresses need manual coordinate confirmation in admin Location Review. The hosted geocoding credential has already been removed, and `AUTOMATIC_GEOCODING_ENABLED=false` remains a safeguard for older function versions. Keep address lookup disabled; no Mapbox entitlement or replacement paid geocoder is needed.

## Free maps

Both maps use MapLibre GL JS with the OpenFreeMap Positron style. No map account, API key, or metered service is configured. Map tile, sprite, and font requests are restricted to `tiles.openfreemap.org`; there is no paid fallback. MapLibre's worker is bundled locally with Vite. OpenFreeMap, OpenMapTiles, and OpenStreetMap attribution remains visible.

Map failures, unavailable WebGL, or a 15-second initialization timeout show the paginated directory. The homepage falls back to a bundled botanical photo with a directory link and no geographic pins. Retry is explicit. OpenFreeMap is a free public service without an availability guarantee; a failure never enables a paid provider.

### Retired Mapbox configuration and rollout

This migration is prepared for review in the combined draft PR; it has not been deployed. The live frontend can still use Mapbox until the migration is published and old tokens are revoked. Local code changes alone do not stop usage from the live site or previously opened browser tabs.

- Local builds, `.env.example`, and GitHub workflow files no longer read `VITE_MAPBOX_TOKEN`; `mapbox-gl` and the unused logo are removed. No map-related secrets are required to build either map.
- After a separately authorized deployment is verified, delete the obsolete GitHub Actions `VITE_MAPBOX_TOKEN` secret and revoke the site's old tokens in the Mapbox account. The server-side `MAPBOX_GEOCODING_TOKEN` has already been removed. Do not restore either credential or roll back to a Mapbox build; use the photo/list fallback if needed.
- Mapbox references in regression tests are intentional: tests inject an obsolete token, reject Mapbox requests, and check that a style cannot redirect assets to a metered provider. Keep those protections.
- Some dependency names still contain `@mapbox`, and `react-map-gl` includes optional Mapbox adapter metadata. These are transitive open-source dependencies, not a configured Mapbox service. Do not remove required MapLibre dependencies merely because their names contain Mapbox.


## Checks

- `npm test` checks directory search, category filtering, resilient caching, guest saves, account merges, and safe account redirects.
- `npm run build` generates the production site in `dist`.
- `npm run preview` serves the production build locally.
- `npx playwright test tests/browser/freeMaps.spec.js` checks maps, failure fallbacks, homepage panning/reset, and blocked Mapbox requests.
- `npx playwright test --config playwright.maps.config.js` checks the production renderer and bundled worker without a Mapbox token.

## Directory behavior

Homepage search links to `/map?view=map&q=...`. Category links use `/map?category=shops` (or `herbalists`, `gardens`, `workshops`); hero shortcuts also preserve Map view. Filters remain in the URL, so filtered views can be bookmarked. Categories match terms in existing listing fields; a dedicated taxonomy can replace this when the database provides one.

The homepage hero retains the production layout: a softly blended free map behind the introduction, the original category pins and group counts, and an Open the Full Map link. Visitors can drag or zoom the map, with smaller groups appearing as they zoom in, then choose Reset Map to restore the opening position and zoom. Zoom buttons, pinch, double-click, and keyboard zoom are available; cooperative gestures preserve normal page scrolling and require Ctrl/Cmd for wheel zoom. Native geographic markers move with the map. Grouped pins open their area in Explore Places, while single pins open the listing. The opening view fits the directory’s actual coordinates as coverage grows. Discover retains its full pan/zoom controls, progressive clustering, saving, dismissible popups, and mobile bottom sheets. Both maps share their pin component and lazy-loaded renderer.

Directory lists and the map results panel show at most 15 places per page. Previous/Next controls preserve filters and the current page in the URL. Filter and area changes reset to page one. All matching map pins remain available, and selecting a pin brings its result page into view. The list is the default view. `?view=map` preserves Map view in shareable URLs. The directory loads its renderer only when the visitor chooses Map. Map view links place cards to category pins, clusters nearby places, and offers an explicit area search. Filtering preserves the current camera; Show All Places clears the area restriction and fits the matching places. On mobile, selected places appear in a bottom sheet and the results list can be expanded. Places share one pending request and a five-minute memory/local-storage cache; navigation and window focus revalidate public listings. Blocked, full, or malformed storage does not prevent loading places. Retry refreshes the cache.

Renderers are destroyed when leaving a map, so explicit retries create a fresh instance. Homepage pins are native map markers, so they move with the basemap when panning, zooming, or resizing. The places-data cache is separate from map resources.

Guests save places on their device; a successful new save opens an account prompt with Sign In and Keep Browsing options. The main account entry combines Sign In / Sign Up through email codes; public Thrive promotions stay hidden. Removing a save does not prompt. All cards and the saved-places page share a single favorites provider.

Authenticated favorites use the existing Supabase `favorites` table. Guest saves merge automatically after sign-in or an email-confirmation callback, without replacing existing account saves. Device copies are removed only after the database confirms the merge. Failures retain local saves and provide a retry. The account forms preserve the return destination and send visitors from the save prompt to `/favorites` after syncing.

The Nearby Me button sits beside the search action on the homepage and Explore Places. It explains the location request before asking the browser for permission; if location permission is already granted, it opens nearby results directly. Once allowed, `/map?view=map&lat=...&lng=...` shows places within 50 miles in both Map and List views. Map view marks the location with a branded pin and a You are here label. The Nearby Me button shows when the filter is active. Select it again to remove the filter. Denied or unavailable location access offers manual map exploration. Show Places Everywhere removes the location filter.

## Live account verification

Use an email/account you control in the preview; do not share passwords in chat. While logged out, save a place, choose Sign In / Sign Up, accept the displayed terms, and complete email verification. The same flow supports new addresses and existing accounts; `/register` remains a compatible entry point. Confirm the place appears in Saved Places, reload, then sign out and sign back in to confirm account persistence. Repeat with an existing account that already has another favorite to verify both are retained. Automated tests cover merge failures and retries; actual hosted authentication, email delivery, and database permissions still require this live check.

If email confirmation is enabled, Supabase's allowed redirect URLs must include the tested origin's `/auth/callback` URL, including localhost during local verification.

## Place photos

Detail-page photo previews fit the whole image and cap their height at 480px on desktop and 360px on mobile, also respecting the viewport height. Tap a photo or choose View Full Image for a keyboard-accessible lightbox, with previous/next controls, fit-to-screen and original-size viewing, Escape dismissal, and focus restoration.


## Maker profiles

The [Maker membership and catalog](docs/maker-profiles.md) is an independent, disabled-by-default feature. A $50/month membership unlocks a maker profile and up to 20 products without a physical place. The separate Makers directory, account workspace and SEO export use `VITE_MAKERS_ENABLED`. Checkout uses `VITE_MAKER_CHECKOUT_ENABLED` in the site build and `MAKER_CHECKOUT_ENABLED` on the server. No hosted configuration is required for the local fixture tests.

[Membership promo codes](docs/membership-promo-codes.md) cover Maker and Bloom with separate Stripe products, admin controls, and one-time or ongoing discounts up to 100%. Both promo flags default to off.

## Place ownership and subscriptions

Approved managers use **My Places** (`/my-places`) for their listings, ownership claims, requests, membership, and billing. Saved Places (`/favorites`) stays separate. The signed-in user menu opens **Business Tools & Activity** (`/business-tools`): a private workspace with Overview, Listing & Highlights, Activity, and optional Email Reports sections. Managers can choose among their approved places; administrators can select a directory listing. Reports and preferences load only when their section is opened. Essential corrections remain free, while paid tools follow the existing Bloom access rules.

Editing links open the actual place page, where managers can preview unpublished changes with a sticky toolbar before publishing. The public listing and My Places no longer contain an embedded activity dashboard. Existing report action links continue through sign-in, and sharing advice opens the activity workspace. The workspace is excluded from indexing and requires sign-in; server checks still enforce listing access. See [Business growth rollout](docs/business-growth-rollout.md) for release requirements and [place management setup](docs/place-management-setup.md) for billing and administrative configuration. A frontend build performs no hosted migration or function deployment.

Managers can rename the public specialties, products/services, and workshops/events headings in the highlights editor. Blank titles use the default wording. Products and events use a compact item list beside one editing form, keeping other items visible while editing. Public products/services appear in a compact two-column grid with expandable longer descriptions. Custom headings require the included `202611020002_custom_section_titles.sql` backend migration before deployment. Owners can reorder product/service and event items with up/down controls and arrange highlight sections in **Layout & Order**. Preview shows the saved order on the listing; blank layouts use the default order. Apply `202611020003_highlight_order.sql` before deploying ordering support. Each product/service or event supports one image, uploaded separately from the listing gallery or chosen from existing listing photos, plus optional custom button text (up to 60 characters). JPEG, PNG, and WebP uploads use the existing 10 MB validation and place-owned upload service. Apply `202611020004_offering_photos_and_buttons.sql` before publishing this editor.

See [setup and verification](docs/place-management-setup.md) before applying the included Supabase migration or enabling payments. No hosted database changes or billing deployment happen as part of a frontend build.

## GitHub Pages SEO and share cards

`npm run build` remains a quick app-only build. Use **`npm run build:pages` for deployment**. It builds the app, reads every public listing with the public Supabase key, and generates:

- `dist/place/<slug>/index.html` with real place content, unique titles/descriptions, canonical URLs, Open Graph/Twitter metadata, and Place/LocalBusiness plus breadcrumb structured data. These files avoid relying on the SPA's 404 fallback for valid place URLs.
- A branded 1200 × 630 JPEG for each place under `dist/og/places/`, using the listing photo, name, location, and tagline, plus 10 page-specific cards under `dist/og/pages/` for the main website and account entry pages. Image URLs change with listing content to help refresh share caches. Unavailable photos use the site's botanical fallback.
- Static public entry pages, non-indexable account entry pages, an actual non-indexable 404 page, `sitemap.xml`, `robots.txt`, and `.nojekyll`.

Install the build browser once with `npx playwright install chromium` (CI installs browser/system dependencies automatically). The Pages workflow and `npm run deploy` use the complete export. Review both webpage and place cards at `/og/preview.html` in the exported site. Missing public credentials, invalid/duplicate slugs, or an empty/failed directory response stop the release rather than silently dropping place pages. No service-role key is used.

GitHub Pages has no request-time rendering. The deployment workflow automatically checks for listing changes every 24 hours and rebuilds static content, share cards, and the sitemap when needed; the interactive app can show fresh database content sooner. Submit `https://littleherbplaces.com/sitemap.xml` in Google Search Console after deployment. Social networks may retain an older preview until their share cache is refreshed.

For an offline reproducible export after an app build, `node scripts/build-seo.mjs --places /absolute/path/to/public-places.json` accepts a public listing snapshot. Share photos are restricted to the configured Supabase public Storage origin; credentials and management/account records are never embedded in generated pages.

### Automatic rebuilds: enabled by merging this change

The default flow is **GitHub checks public listings once daily at 06:17 UTC → compares them with the last published content → regenerates and deploys only when content changed**. New places, edits, and deletions are all detected. The check and export use the same public snapshot, and failed/empty directory reads stop the run while preserving the deployed site. Pushes to `main` and manual workflow runs always rebuild, including design-only changes.

The repository's existing `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` secrets were synchronized with the working local configuration on October 20, 2026; Actions is enabled and Pages publishes the `gh-pages` branch at `littleherbplaces.com`. No additional token or Supabase database setup is needed for scheduled checks. To activate:

1. Review and merge this PR into `main`. This triggers the first complete deployment and installs the schedule on the default branch.
2. Open **GitHub → Actions → Deploy to GitHub Pages** and wait for the merge-triggered run to pass. Check `/og/preview.html` and one `/place/<slug>/` URL on the live site.
3. Add or edit a normal listing. At the next scheduled check, the workflow should rebuild and deploy. For an immediate refresh, use **Run workflow → Branch: main → Run workflow** on that Actions page.

GitHub can delay scheduled runs. In public repositories, it disables schedules after 60 days without repository activity; re-enable this workflow on the Actions page if that happens. Monitor failed runs there. See [GitHub's schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

### Optional faster rebuilds through Supabase

For rebuilds within roughly 30–90 seconds instead of waiting for the next scheduled check, the optional prepared flow is: **place added, edited, or deleted → Supabase queue → GitHub Actions → regenerated cards/pages/sitemap → GitHub Pages**. It also covers changes made through the Supabase dashboard or imports. The daily check remains a fallback.

1. Put the updated `.github/workflows/deploy.yml` and share-card generation files on `main`, and verify one manual run under **GitHub → Actions → Deploy to GitHub Pages → Run workflow**. The existing `workflow_dispatch` entry is the API trigger. Deployment concurrency keeps overlapping requests from publishing out of order.
2. Create a **fine-grained GitHub token** for **RuckusLabs/herbplaces only**, with repository **Actions: Read and write**. Save it through **Supabase → Vault** as `site_build_github_token`. Do not put it in a `VITE_` variable, frontend code, a SQL snippet/history, or chat. Rotate it in Vault before it expires.
3. Enable **pg_net** and **pg_cron** in Supabase, then run [`supabase/setup-site-rebuilds.sql`](supabase/setup-site-rebuilds.sql) in the SQL Editor. This setup is optional and has not been applied to the hosted database by preparing these files.
4. Make a normal listing edit. After a 30-second quiet period, the once-a-minute worker dispatches the build, usually within 30–90 seconds. GitHub then builds and deploys the current database contents. Bulk changes collapse into one pending request; failed HTTP requests retry after five minutes. Listing edits succeed even if GitHub is temporarily unavailable.
5. Check the GitHub Actions run for the final deployment result. For queue diagnostics, a database administrator can run:

```sql
select dirty_at, request_id, last_attempt_at, last_accepted_at, last_error
from site_build_private.queue;
```

`last_accepted_at` means GitHub accepted the request; it is not proof that the build succeeded. Build failures appear in GitHub Actions and can be rerun there. The token stays server-side in Vault. Only the fixed repository/workflow and the `main` ref are dispatched; no listing, account, or claim details are sent to GitHub.

To disable automatic requests, unschedule `little-herb-places-rebuild` in Supabase Cron and remove the `queue_site_rebuild` trigger from `public.places`. Manual and push-triggered builds continue to work.

References: [GitHub workflow dispatch API](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event), [Supabase pg_net](https://supabase.com/docs/guides/database/extensions/pg_net), [Supabase Vault](https://supabase.com/docs/guides/database/vault).

## Business growth tools

See [Business growth rollout](docs/business-growth-rollout.md) for database/function deployment order, feature flags, privacy and retention, Bloom offerings and events, and verification. Bloom is the only paid plan for a physical place. The separate Thrive offer has been retired.

## Unified account entry

With email-code authentication enabled, `/login` and `/register` both offer Sign In or Sign Up. Consent is required before requesting a code; Supabase may create an account for a new email address while returning users keep their existing account. The verified session is still required before continuing, and safe return destinations, favorites synchronization, retry handling, resend cooldowns, and explicit ownership-claim review remain in place. Settings email verification continues to use its existing account-only behavior. The explicit password fallback remains available when `VITE_PASSWORDLESS_ENABLED=false`.
