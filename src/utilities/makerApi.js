import supabase from './supabase';
import { validateMakerFile } from '../../supabase/functions/_shared/makerMedia.js';

function client() {
  if (!supabase) throw new Error('Makers are temporarily unavailable.');
  return supabase;
}

async function request(query) {
  const { data, error } = await query;
  if (error) {
    if (['P0001', 'PT409'].includes(error.code)) throw new Error(error.message);
    throw new Error('We couldn’t reach the Makers directory. Please try again.');
  }
  return data;
}

export async function getPublicMakers() {
  const makers = [];
  for (let offset = 0; ; offset += 100) {
    const rows = await request(client().from('public_makers').select('slug,profile').order('slug').range(offset, offset + 99));
    for (const { profile } of rows) {
      if (profile?.name && profile.slug && Array.isArray(profile.products)) makers.push(profile);
    }
    if (rows.length < 100) return makers.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  }
}

export async function getPublicMaker(slug) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return null;
  const rows = await request(client().from('public_makers').select('profile').eq('slug', slug).limit(1));
  return rows[0]?.profile || null;
}

export const getMyMaker = () => request(client().rpc('get_my_maker'));
export const getMakerMembership = () => request(client().rpc('get_maker_membership'));
export const saveMyMaker = (draft, version, publish = false) => request(client().rpc('save_my_maker', {
  p_draft: draft, p_version: version, p_publish: publish,
}));
export const unpublishMyMaker = version => request(client().rpc('unpublish_my_maker', { p_version: version }));

export async function makerAction(action, body = { action }) {
  const { data, error } = await client().functions.invoke('maker-management', { body });
  if (error) {
    let message = 'Couldn’t complete your request. Please try again.';
    try { message = (await error.context.json()).error || message; } catch { /* Offline or gateway error. */ }
    throw new Error(message);
  }
  return data;
}

export async function uploadMakerMedia(file, kind) {
  validateMakerFile(file, kind);
  const body = new FormData();
  body.set('action', 'upload');
  body.set('kind', kind);
  body.set('file', file);
  const result = await makerAction('upload', body);
  if (!result?.url) throw new Error('Your upload didn’t finish. Please try again.');
  return result.url;
}
