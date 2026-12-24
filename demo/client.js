// Replaces the application's network client only in the isolated demo bundle.
import { createClient } from '@supabase/supabase-js';
import { validateMaker } from '../src/utilities/makers';
import { profiles } from './profiles';
import { handleBilling } from './billing';
import { read, write, role, accountNames } from './state';
import { storeUpload, serialize, display } from './media';

export const isSupabaseConfigured = true;
export const configurationMessage = 'Live places are temporarily unavailable.';
const ok = data => ({ data, error: null });
const failure = message => ({ data: null, error: { code: 'P0001', message, context: { json: async () => ({ error: message }) } } });
const blocked = () => failure('This action is disabled in the local demo.');
const user = role === 'guest' ? null : {
  id: 'sample-' + role, email: role + '@demo.example', email_confirmed_at: '2026-01-01',
  user_metadata: { full_name: accountNames[role] }, app_metadata: {},
};
const auth = {
  getSession: async () => ok({ session: user ? { user } : null }),
  getUser: async () => ok({ user }),
  onAuthStateChange: () => ok({ subscription: { unsubscribe() {} } }),
  signOut: async () => { location.assign('/?demo=guest'); return ok(null); },
  signUp: blocked, signInWithPassword: blocked, signInWithOtp: blocked, verifyOtp: blocked,
  updateUser: blocked, resetPasswordForEmail: blocked, resend: blocked,
};

function membership(owner) {
  const active = read('active:' + owner, owner === 'maker' ? true : null);
  const until = new Date();
  until.setMonth(until.getMonth() + (active ? 1 : -1));
  return {
    active: !!active, has_customer: active !== null, status: active ? 'active' : active === false ? 'canceled' : 'none',
    paid_until: active === null ? null : until.toISOString(), cancel_at_period_end: false,
  };
}

const [moss, ...others] = profiles;
const record = owner => read('profile:' + owner, owner === 'maker' ? { draft: moss, published: moss, version: 1 } : null);
const editor = async data => data && ({
  draft: await display(data.draft), version: data.version, published_slug: data.published?.slug || null,
  status: data.published ? 'published' : 'draft',
});

async function publicProfiles(exclude) {
  const visible = [...others];
  for (const owner of ['maker', 'new', 'admin']) {
    if (owner === exclude) continue;
    const profile = record(owner)?.published;
    if (profile) visible.push(membership(owner).active ? await display(profile) : await display({ ...profile, products: [] }));
  }
  return visible;
}

async function rpc(name, params = {}) {
  if (!user) return blocked();
  switch (name) {
    case 'activate_place_invitations':
    case 'get_listing_requests': return ok([]);
    case 'get_management_context': return ok({ is_admin: role === 'admin', memberships: [], claims: [] });
    case 'admin_directory': return ok({ items: [], total: 0 });
    case 'get_maker_membership': return ok(membership(role));
    case 'get_my_maker': return ok(await editor(record(role)));
    case 'save_my_maker':
    case 'unpublish_my_maker': {
      const current = record(role);
      const remove = name === 'unpublish_my_maker';
      if ((current?.version || 0) !== params.p_version) return failure('This draft changed in another tab. Reload and try again.');
      if (!remove && !membership(role).active) return blocked();
      if (!remove) {
        const problem = validateMaker(params.p_draft, params.p_publish);
        if (problem) return failure(problem);
        if (params.p_publish && (await publicProfiles(role)).some(p => p.slug === params.p_draft.slug)) {
          return failure('Another maker is using this URL. Choose a different URL.');
        }
      }
      const draft = remove ? current.draft : serialize(params.p_draft);
      const published = remove ? null : params.p_publish ? draft : current?.published;
      const next = { draft, published, version: params.p_version + 1 };
      write('profile:' + role, next);
      return ok(await editor(next));
    }
    default: return blocked();
  }
}

function favorites(url, init) {
  const key = 'favorites:' + role;
  const list = read(key, []);
  if (init.method === 'DELETE') {
    const id = url.searchParams.get('item_id').slice(3);
    write(key, list.filter(item => String(item.item_id) !== id));
    return [];
  }
  if (init.method === 'POST') {
    const added = JSON.parse(init.body).map(item => ({ ...item, created_at: new Date().toISOString() }));
    write(key, [...added, ...list]);
    return new Headers(init.headers).get('Accept')?.includes('object') ? added[0] : added;
  }
  return list;
}

// Use the SDK's query builder, but only these two GET paths can leave the browser.
async function localFetch(input, init) {
  const url = new URL(input);
  const table = url.pathname.split('/').pop();
  if (init.method === 'GET' && table === 'public_places') return fetch('/__demo/places');
  if (init.method === 'GET' && table === 'public_place_growth') return fetch('/__demo/growth');
  if (init.method === 'GET' && table === 'public_makers') {
    const slug = url.searchParams.get('slug')?.slice(3);
    const rows = (await publicProfiles()).filter(p => !slug || p.slug === slug);
    return Response.json(rows.map(profile => ({ slug: profile.slug, profile })));
  }
  if (user && table === 'favorites') return Response.json(favorites(url, init));
  return Response.json(blocked().error, { status: 403 });
}
const directory = createClient(location.origin, 'demo-only', {
  global: { fetch: localFetch }, auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});

async function invoke(name, { body } = {}) {
  if (!user) return blocked();
  if (name === 'maker-management' && body instanceof FormData && membership(role).active) {
    try { return ok({ url: await storeUpload(body.get('file')) }); }
    catch { return failure('Unable to store this file in this browser. Check local storage space and try again.'); }
  }
  return handleBilling(name, body, { role, setMembership: active => write('active:' + role, active) });
}

export default { auth, rpc, from: directory.from.bind(directory), functions: { invoke } };
