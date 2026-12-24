import { after, afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const owner = '10000000-0000-0000-0000-000000000001';
const other = '10000000-0000-0000-0000-000000000002';
const unconfirmed = '10000000-0000-0000-0000-000000000003';
const migrations = new URL('../../supabase/migrations/', import.meta.url);
const product = {
  name: 'Mint soap', slug: 'mint-soap', description: 'A bar of mint soap.', price: '12.50',
  buy_url: 'https://example.com/shop?item=mint', images: [], video: '', seo_title: '', seo_description: '',
};
const maker = {
  name: 'Sage Studio', slug: 'sage-studio', tagline: 'Small batches', description: 'Botanical soaps.',
  website: 'https://example.com', logo: '', banner: '', seo_title: '', seo_description: '', products: [product],
};
let db;
before(async () => {
  db = new PGlite();
  // Run the migration chain against a minimal Supabase schema. No places or payment providers.
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    create table auth.users(id uuid primary key, email text unique, email_confirmed_at timestamptz, created_at timestamptz default now());
    insert into auth.users(id,email,email_confirmed_at) values
      ('${owner}','owner@example.com',now()), ('${other}','other@example.com',now()), ('${unconfirmed}','new@example.com',null);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table public.places (id uuid primary key default gen_random_uuid(), name text, "urlSlug" text unique,
      tagline text, description text, website text, address text, city text, state text, zip text,
      "coverPhoto" text, photos jsonb, "isFeatured" boolean, "isVerified" boolean, latitude double precision, longitude double precision);
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    create policy legacy_storage on storage.objects for all using (true) with check (true);
    grant usage on schema storage, auth to anon, authenticated, service_role;
    grant all on storage.objects to anon, authenticated, service_role;
  `);
  for (const file of (await readdir(migrations)).filter(file => file.endsWith('.sql')).sort()) {
    await db.exec(await readFile(new URL(file, migrations), 'utf8'));
  }
  await db.exec(`insert into public.maker_memberships(user_id,status,paid_until)
    values ('${owner}','active',now()+interval '1 day'), ('${other}','active',now()+interval '1 day')`);
});
beforeEach(() => db.exec('begin'));
afterEach(() => db.exec('rollback'));
after(async () => { await db?.close(); });

async function login(user = owner, role = 'authenticated') {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [user]);
  await db.exec(`set local role ${role}`);
}
async function setPaid(paid) {
  await db.exec('reset role');
  await db.query("update public.maker_memberships set paid_until = now() + $1::interval where user_id = $2",
    [paid ? '1 day' : '-1 second', owner]);
  await login();
}
async function reject(callback, pattern) {
  await db.exec('savepoint invalid_action');
  await assert.rejects(callback, pattern);
  await db.exec('rollback to invalid_action; release invalid_action');
}
async function rpc(sql, args = []) {
  return (await db.query(`select public.${sql} as result`, args)).rows[0]?.result;
}
const save = (data = maker, version = 0, publish = true) => rpc(
  'save_my_maker($1::jsonb,$2,$3)', [JSON.stringify(data), version, publish],
);
const ownProfile = () => rpc('get_my_maker()');
const membership = () => rpc('get_maker_membership()');
const reserve = (id = owner) => rpc('reserve_maker_checkout($1)', [id]);
async function directory() {
  await login('', 'anon');
  return (await db.query('select * from public.public_makers')).rows;
}

test('only the member can see a safe billing summary and access requires an active paid term', async () => {
  await db.exec(`update public.maker_memberships set stripe_customer_id = 'cus_maker', stripe_subscription_id = 'sub_maker',
    cancel_at_period_end = true where user_id = '${owner}';
    delete from public.maker_memberships where user_id = '${other}'`);
  await login(other);
  assert.deepEqual(await membership(), {
    active: false, status: 'none', paid_until: null, cancel_at_period_end: false, has_customer: false,
  });
  await reject(() => save(), /active maker membership/);
  await login();
  const summary = await membership();
  assert.ok(summary.paid_until);
  assert.deepEqual(summary, {
    active: true, status: 'active', paid_until: summary.paid_until, cancel_at_period_end: true, has_customer: true,
  });
  await setPaid(false);
  assert.equal((await membership()).active, false);
  await setPaid(true);
  await db.exec("reset role; update public.maker_memberships set status = 'past_due'");
  await login();
  assert.equal((await membership()).active, false);
  await reject(() => save(), /active maker membership/);
  await login(unconfirmed);
  await reject(membership, /Confirm your email/);
});

test('Checkout reuses a reservation, refreshes an expired session and blocks duplicate subscriptions', async () => {
  await login('', 'service_role');
  await reject(() => reserve(unconfirmed), /Confirm your email/);
  await reject(() => reserve(), /Manage the existing/);
  await db.exec("update public.maker_memberships set status = 'past_due'");
  await reject(() => reserve(), /Manage the existing/);
  await db.exec('delete from public.maker_memberships');
  const first = await reserve();
  assert.equal(first.user_id, owner);
  assert.equal(first.status, 'none');
  assert.equal(first.sync_version, 0);
  assert.ok(first.checkout_nonce);
  assert.equal((await db.query(`select checkout_expires_at = date_trunc('second', now()) + interval '1 hour'
    as one_hour from public.maker_memberships`)).rows[0].one_hour, true);
  assert.deepEqual(await reserve(), first);
  await db.exec(`update public.maker_memberships set stripe_customer_id = 'cus_example',
    checkout_session_id = 'cs_example', checkout_expires_at = now() + interval '10 minutes'`);
  assert.equal((await reserve()).checkout_session_id, 'cs_example');
  await db.exec(`update public.maker_memberships set checkout_expires_at = now(), status = 'canceled'`);
  const second = await reserve();
  assert.notEqual(second.checkout_nonce, first.checkout_nonce);
  assert.equal(second.checkout_session_id, null);
  assert.equal(second.stripe_customer_id, 'cus_example');
  await db.exec("update public.maker_memberships set checkout_expires_at = now() + interval '10 minutes'");
  assert.notEqual((await reserve()).checkout_nonce, second.checkout_nonce);
});

test('account removal and open maker billing exclude each other', async () => {
  await db.query('insert into public.site_admins(user_id) values ($1)', [other]);
  await login('', 'service_role');
  const remove = () => rpc('prepare_user_removal($1,$2,$3)', [other, owner, 'owner@example.com']);
  await reject(remove, /open maker subscription/);
  await db.query("update public.maker_memberships set status = 'incomplete_expired' where user_id = $1", [owner]);
  await reserve();
  await reject(remove, /open maker subscription/);
  await db.query('update public.maker_memberships set checkout_expires_at = now() where user_id = $1', [owner]);
  const reservation = await remove();
  await reject(() => reserve(), /account is being removed/);
  await reject(() => db.query("update public.maker_memberships set status = 'active' where user_id = $1", [owner]), /account is being removed/);
  await rpc('finish_user_removal($1,$2,true)', [owner, reservation.token]);
  assert.ok((await reserve()).checkout_nonce);
});

test('drafts are private, version checked and independent of the last published snapshot', async () => {
  await login();
  assert.equal(await ownProfile(), null);
  const draft = await save({ products: [] }, 0, false);
  assert.equal(draft.status, 'draft');
  assert.equal(draft.published_slug, null);
  assert.deepEqual(await directory(), []);
  await login();
  await reject(() => save(), /Reload before saving/);
  const published = await save(maker, 1);
  assert.equal(published.status, 'published');
  assert.equal(published.version, 2);
  const edit = await save({ ...maker, name: 'Private edits' }, 2, false);
  assert.equal(edit.published_slug, maker.slug);
  assert.deepEqual(await ownProfile(), edit);
  assert.deepEqual(await directory(), [{ slug: maker.slug, profile: maker }]);
  await login(other);
  assert.equal(await ownProfile(), null);
  await reject(() => save(), /already taken/);
  await reject(() => rpc('unpublish_my_maker(3)'), /Reload/);
  await login();
  await reject(() => rpc('unpublish_my_maker(2)'), /Reload/);
  assert.equal((await rpc('unpublish_my_maker(3)')).draft.name, 'Private edits');
  assert.deepEqual(await directory(), []);
});

test('lapse hides products and locks editing, renewal restores both snapshots, takedown stays available', async () => {
  await login();
  await save();
  const edited = await save({ ...maker, products: [] }, 1, false);
  await setPaid(false);
  assert.deepEqual(await ownProfile(), { published_slug: maker.slug, version: 2 });
  await reject(() => save(maker, 2, false), /active maker membership/);
  await reject(() => save(maker, 2, true), /active maker membership/);
  assert.deepEqual(await directory(), [{ slug: maker.slug, profile: { ...maker, products: [] } }]);
  await setPaid(true);
  assert.deepEqual(await ownProfile(), edited);
  assert.deepEqual(await directory(), [{ slug: maker.slug, profile: maker }]);
  await setPaid(false);
  assert.equal(await rpc('unpublish_my_maker(2)'), null);
  assert.equal(await ownProfile(), null);
  assert.deepEqual(await directory(), []);
});

test('browser callers cannot edit private tables or register and overwrite uploads', async () => {
  await login(unconfirmed);
  await reject(() => save(), /Confirm your email/);
  for (const role of ['anon', 'authenticated']) {
    await login(owner, role);
    for (const sql of [
      'select * from public.maker_profiles', 'select * from public.maker_uploads',
      'select * from public.maker_memberships', "update public.maker_memberships set status = 'active'",
      'delete from public.maker_profiles', 'delete from public.public_makers',
      'select public.register_maker_upload(null,null,null)',
    ]) await reject(() => db.exec(sql), /permission denied|cannot delete from view/);
    await reject(() => reserve(), /permission denied/);
    await reject(() => db.exec("insert into storage.objects values ('maker-media','file.jpg')"), /row-level security/);
    if (role === 'anon') {
      await reject(() => save(), /permission denied/);
      await reject(membership, /permission denied/);
    }
  }
});

test('catalog validation enforces product, pricing, URL and metadata rules at the database boundary', async () => {
  await login();
  await reject(() => save({ ...maker, products: Array(21).fill(product) }, 0, false), /20 products/);
  await reject(() => save({ ...maker, products: [product, product] }), /unique URL slug/);
  for (const change of [
    { slug: '../bad' }, { website: 'javascript:alert(1)' }, { logo: 'https://example.com/logo.jpg' },
    { description: '   ' }, { name: {} }, { email: 'private@example.com' }, { seo_title: 'x'.repeat(71) },
  ]) await reject(() => save({ ...maker, ...change }), /Invalid|Enter|Choose|Use/);
  for (const change of [
    { price: '12.345' }, { price: '-1' }, { price: '' }, { price: 12 }, { video: ['a', 'b'] },
    { buy_url: '' }, { buy_url: 'http://example.com' }, { buy_url: 'https://foo@evil.test/' },
    { buy_url: 'https://localhost' }, { buy_url: 'https://example.com:90000' },
    { seo_description: 'x'.repeat(181) }, { images: Array(6).fill({ url: '', alt: '' }) },
  ]) await reject(() => save({ ...maker, products: [{ ...product, ...change }] }), /Invalid|Enter|Choose|Use/);
});

async function upload(extension, account = owner) {
  await login('', 'service_role');
  const path = `${crypto.randomUUID()}.${extension}`;
  const url = `https://example.com/storage/v1/object/public/maker-media/${path}`;
  await db.query("insert into storage.objects values ('maker-media',$1)", [path]);
  await rpc('register_maker_upload($1,$2,$3)', [account, path, url]);
  return url;
}

test('20 products accept five images plus a video, scoped by uploader and media type', async () => {
  const images = [];
  for (const format of ['jpg', 'webp', 'png', 'jpg', 'jpg']) images.push({ url: await upload(format), alt: 'Soap' });
  const video = await upload('mp4');
  const foreign = await upload('jpg', other);
  await login();
  await reject(() => save({ ...maker, banner: foreign }), /media uploaded/);
  await reject(() => save({ ...maker, products: [{ ...product, video: images[0].url }] }), /media uploaded/);
  await reject(() => save({ ...maker, products: [{ ...product, images: [{ url: video, alt: '' }] }] }), /media uploaded/);
  const products = Array.from({ length: 20 }, (_, i) => ({ ...product, slug: `soap-${i}`, images, video }));
  const full = { ...maker, products, logo: images[0].url, banner: images[1].url };
  assert.deepEqual((await save(full)).draft, full);
  assert.deepEqual((await directory())[0].profile, full);
});

test('upload registration verifies active membership and enforces rolling quotas', async () => {
  await setPaid(false);
  await reject(() => upload('png'), /active maker membership/);
  await setPaid(true);
  await db.exec(`reset role;
    insert into public.maker_uploads(owner_id,path,url)
    select '${owner}', n || '.webm', 'test-video-' || n from generate_series(1,25) n`);
  await reject(() => upload('webm'), /Daily maker upload limit/);
  await upload('jpg');
  await db.exec(`reset role;
    insert into public.maker_uploads(owner_id,path,url)
    select '${owner}', n || '.jpg', 'test-image-' || n from generate_series(1,124) n`);
  await reject(() => upload('png'), /Daily maker upload limit/);
  await db.exec("reset role; update public.maker_uploads set created_at = now() - interval '25 hours'");
  await upload('webm');
});

test('full refunds cannot restore editing from a late webhook or disable a different renewal', async () => {
  await login();
  await save();
  const refund = id => rpc('record_maker_refund($1,$2)', ['cus_maker', id]);
  const canUpload = () => rpc('maker_upload_allowed($1)', [owner]);
  await reject(() => refund('in_first'), /permission denied/);
  await reject(canUpload, /permission denied/);
  await login('', 'service_role');
  await db.query("update public.maker_memberships set stripe_customer_id='cus_maker' where user_id=$1", [owner]);
  await refund('in_first');
  await db.query("update public.maker_memberships set paid_invoice_id='in_first' where user_id=$1", [owner]);
  assert.equal(await canUpload(), false);
  assert.deepEqual((await directory())[0].profile.products, []);
  await login('', 'service_role');
  await db.query("update public.maker_memberships set paid_invoice_id='in_next' where user_id=$1", [owner]);
  await refund('in_first');
  assert.equal(await canUpload(), true);
  assert.equal((await directory())[0].profile.products.length, 1);
});
