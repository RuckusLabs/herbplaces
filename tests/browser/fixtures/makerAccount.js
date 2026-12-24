import { Buffer } from 'node:buffer';

export async function makerAccount(page, { active = true, profile = null, admin = false } = {}) {
  const state = { profile, saves: [], uploads: [] };
  const user = {
    id: '00000000-0000-0000-0000-000000000001', email: admin ? 'admin@example.com' : 'maker@example.com',
    email_confirmed_at: '2026-01-01', aud: 'authenticated', app_metadata: {}, user_metadata: {},
  };
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const claims = Buffer.from(JSON.stringify({ sub: user.id, exp, role: 'authenticated' })).toString('base64url');
  const session = {
    access_token: `${header}.${claims}.test`, refresh_token: 'test', token_type: 'bearer',
    expires_at: exp, expires_in: 3600, user,
  };
  await page.addInitScript(value => localStorage.setItem('sb-127-auth-token', JSON.stringify(value)), session);
  await page.route('**/auth/v1/**', route => route.fulfill({ json: route.request().url().includes('/token') ? session : user }));
  await page.route('**/functions/v1/maker-management', route => {
    const data = route.request().postDataBuffer().toString('latin1');
    if (!data.includes('name="file"')) return route.fulfill({ status: 400, json: { error: 'Expected upload.' } });
    const video = data.includes('Content-Type: video/');
    const url = video ? '/test-maker.webm' : `/assets/pages/home/hero.jpg?upload=${state.uploads.length + 1}`;
    state.uploads.push(url);
    return route.fulfill({ json: { url } });
  });
  await page.route('**/test-maker.webm', route => route.fulfill({ contentType: 'video/webm', body: '' }));
  await page.route('**/rest/v1/**', route => {
    const request = route.request();
    const name = new URL(request.url()).pathname.split('/').at(-1);
    if (name === 'get_management_context') return route.fulfill({ json: { memberships: [], is_admin: admin, claims: [] } });
    if (name === 'admin_directory') return route.fulfill({ json: { items: [], total: 0 } });
    if (name === 'get_maker_membership') return route.fulfill({ json: {
      active, status: active ? 'active' : 'none', paid_until: active ? '2099-12-01T00:00:00Z' : null,
      has_customer: active, cancel_at_period_end: false,
    } });
    if (name === 'get_my_maker') return route.fulfill({ json: state.profile });
    if (name === 'save_my_maker' || name === 'unpublish_my_maker') {
      const body = request.postDataJSON();
      state.saves.push(body);
      const unpublish = name === 'unpublish_my_maker';
      state.profile = {
        draft: body.p_draft || state.profile?.draft, version: body.p_version + 1,
        published_slug: unpublish ? null : body.p_publish ? body.p_draft.slug : state.profile?.published_slug || null,
        status: body.p_publish ? 'published' : 'draft',
      };
      return route.fulfill({ json: state.profile });
    }
    return route.fulfill({ json: [] });
  });
  return state;
}
