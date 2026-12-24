// Local preview only. Keep real credentials server-side, with exactly two fixed reads.
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build, loadEnv, preview } from 'vite';
import { createClient } from '@supabase/supabase-js';

const env = loadEnv('development', process.cwd());
const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});
const host = '127.0.0.1';
const port = Number(process.env.DEMO_PORT || 4186);
const origin = `http://${host}:${port}`;
const outDir = await mkdtemp(join(tmpdir(), 'little-herb-demo-'));

// Page through the directory without accepting request parameters or forwarding headers.
const fields = 'id,name,urlSlug,tagline,description,website,address,city,state,zip,coverPhoto,photos,isFeatured,isVerified,latitude,longitude,phone,hours,social_links,category_ids,photo_alt,content_version,geocode_status,updated_at,category,type,categories,is_claimed';
function publicView(table, columns, order) {
  let cached, refreshAfter = 0, pending;
  async function load() {
    const rows = [];
    for (;;) {
      const { data, error } = await db.from(table).select(columns).order(order).range(rows.length, rows.length + 499);
      if (error) throw new Error(`Could not load ${table}: ${error.message}`);
      rows.push(...data);
      if (data.length < 500) break;
    }
    cached = rows;
    refreshAfter = Date.now() + 60_000;
    return rows;
  }
  return async () => {
    if (Date.now() < refreshAfter) return cached;
    pending ??= load().finally(() => { pending = null; });
    try { return await pending; }
    catch (error) {
      if (!cached) throw error;
      console.warn(error.message, 'Using last successful read.');
      return cached;
    }
  };
}

const places = publicView('public_places', fields, 'id');
const growth = publicView('public_place_growth', '*', 'place_id');
const routes = new Map([['/__demo/places', places], ['/__demo/growth', growth]]);
const demo = {
  name: 'private-maker-demo',
  enforce: 'pre',
  load(id) {
    if (id === resolve('src/utilities/supabase.js')) return "export { default, configurationMessage, isSupabaseConfigured } from '/demo/client.js'";
    if (['Auth/Login', 'Auth/Register', 'Auth/AccountRecovery', 'Auth/AuthCallback', 'Settings/Settings'].some(page => id === resolve('src/pages/' + page + '.jsx'))) {
      return "export { default } from '/demo/Account.jsx'";
    }
    if (id === resolve('src/components/EmailCodeForm.jsx')) return "export { Choices as default } from '/demo/Account.jsx'";
  },
  transformIndexHtml: {
    order: 'pre',
    handler: html => html.replace(/<script async src="https:\/\/scripts\.simpleanalyticscdn\.com[^"]*"><\/script>/, '')
      .replace('/src/main.jsx', '/demo/main.jsx'),
  },
  configurePreviewServer(server) {
    server.middlewares.use(async (req, res, next) => {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Content-Security-Policy', "connect-src 'self' https://tiles.openfreemap.org blob: data:; form-action 'self'; frame-ancestors 'none'");
      if (req.headers.host !== `${host}:${port}` || !['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(403).end();
        return;
      }
      const read = routes.get(req.url);
      if (!read) return next();
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json');
      try { res.end(JSON.stringify(await read())); }
      catch (error) {
        console.error(error.message);
        res.writeHead(503).end(JSON.stringify({ message: 'Live places are unavailable. Try again shortly.' }));
      }
    });
  },
};

Object.assign(process.env, {
  VITE_SUPABASE_URL: origin, VITE_SUPABASE_ANON_KEY: 'demo-only',
  VITE_LOCAL_DEMO: 'true', VITE_MAKERS_ENABLED: 'true', VITE_PROMO_CODES_ENABLED: 'true', VITE_GROWTH_ENABLED: 'true',
  VITE_MAKER_CHECKOUT_ENABLED: 'true', VITE_BLOOM_ENABLED: 'true', VITE_ACTIVITY_REPORTS_ENABLED: 'false',
  VITE_BUSINESS_JOURNEY_ENABLED: 'false', VITE_PASSWORDLESS_ENABLED: 'true',
});
const config = {
  plugins: [demo], build: { outDir, emptyOutDir: true, reportCompressedSize: false },
  preview: { host, port, strictPort: true, cors: false }, logLevel: 'warn',
};
const listings = await places();
console.log(`Loaded ${listings.length} public places. Building a private preview…`);
await build(config);
await preview(config);
console.log(`Little Herb Places is ready at ${origin}/`);
