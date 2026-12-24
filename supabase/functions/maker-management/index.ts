import { checkoutPromoOptions } from '../_shared/promoCodes.js';
import { allowedOrigin, authenticated, checked, corsHeaders, json, required, serviceClient, stripeClient } from '../_shared/server.ts';
import { checkoutTaxOptions } from '../_shared/billingEnvironment.js';
import { findMakerSubscription, isOpenSubscription, reusableMakerCheckout, validateMakerPrice } from '../_shared/makerBilling.js';
import { syncMakerCustomer } from '../_shared/makerBilling.ts';
import { hasMakerSignature, makerMediaExtensions, validateMakerFile, VIDEO_BYTES } from '../_shared/makerMedia.js';

type DB = ReturnType<typeof serviceClient>;

// Enforce the cap even with missing or misleading Content-Length. Stream into
// the multipart parser to avoid retaining several copies of a video in memory.
function boundedBody(req: Request, maximum: number) {
  if (!req.body || Number(req.headers.get('content-length')) > maximum) throw new Error('Choose a smaller file.');
  let total = 0;
  const stream = req.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      total += chunk.byteLength;
      if (total > maximum) throw new Error('Choose a smaller file.');
      controller.enqueue(chunk);
    },
  }));
  return new Response(stream, { headers: { 'Content-Type': req.headers.get('Content-Type') || '' } });
}

async function upload(req: Request, db: DB, userId: string) {
  const access = await checked(await db.rpc('maker_upload_allowed', { p_user_id: userId }));
  if (!access) throw new Error('An active maker membership is required to upload media.');
  const form = await boundedBody(req, VIDEO_BYTES + 64 * 1024).formData();
  const file = form.get('file');
  if (form.get('action') !== 'upload' || !(file instanceof File)) throw new Error('Choose a file to upload.');
  validateMakerFile(file, form.get('kind'));
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasMakerSignature(bytes, file.type)) throw new Error('This file doesn’t match its image or video format.');
  const extension = makerMediaExtensions[file.type as keyof typeof makerMediaExtensions];
  const path = `${crypto.randomUUID()}.${extension}`;
  const storage = db.storage.from('maker-media');
  await checked(await storage.upload(path, bytes, { contentType: file.type, upsert: false, cacheControl: '31536000' }));
  const { data: { publicUrl } } = storage.getPublicUrl(path);
  try {
    await checked(await db.rpc('register_maker_upload', { p_user_id: userId, p_path: path, p_url: publicUrl }));
  } catch (error) {
    await storage.remove([path]);
    throw error;
  }
  return { url: publicUrl };
}

async function checkout(db: DB, userId: string, email: string, origin: string) {
  if (Deno.env.get('MAKER_CHECKOUT_ENABLED') !== 'true') throw new Error('Maker signup is not available yet.');
  const stripe = stripeClient();
  const priceId = required('STRIPE_MAKER_PRICE_ID');
  if (priceId === Deno.env.get('STRIPE_BLOOM_PRICE_ID')) throw new Error('Invalid maker price.');
  const price = validateMakerPrice(await stripe.prices.retrieve(priceId));
  const tax = checkoutTaxOptions(Deno.env.get('STRIPE_AUTOMATIC_TAX_ENABLED'), price);
  const reservation = await checked(await db.rpc('reserve_maker_checkout', { p_user_id: userId }));
  let customer = reservation.stripe_customer_id;
  if (!customer) {
    const created = await stripe.customers.create({ email }, { idempotencyKey: `maker-customer-${userId}` });
    customer = created.id;
    await checked(await db.from('maker_memberships').update({ stripe_customer_id: customer })
      .eq('user_id', userId).eq('checkout_nonce', reservation.checkout_nonce).select('user_id').single());
  }
  const subscription = await findMakerSubscription(stripe, customer);
  if (subscription && isOpenSubscription(subscription)) {
    await syncMakerCustomer(db, stripe, customer);
    throw new Error('A subscription already exists. Refresh billing status or manage billing.');
  }
  // Recover a session even if the previous request failed after Stripe created it.
  if (reservation.checkout_session_id) {
    const existing = await stripe.checkout.sessions.retrieve(reservation.checkout_session_id, { expand: ['line_items'] });
    return reusableMakerCheckout(existing, customer, priceId);
  }
  const open = await stripe.checkout.sessions.list({ customer, status: 'open', limit: 1, expand: ['data.line_items'] });
  if (open.data.length) return reusableMakerCheckout(open.data[0], customer, priceId);
  const session = await stripe.checkout.sessions.create({
    ...checkoutPromoOptions(Deno.env.get('PROMO_CODES_ENABLED') === 'true'),
    integration_identifier: 'littleherbplaces_maker_qywvcpht',
    mode: 'subscription', customer, line_items: [{ price: priceId, quantity: 1 }], ...tax,
    expires_at: Math.floor(Date.parse(reservation.checkout_expires_at) / 1000),
    success_url: `${origin}/my-maker?billing=returned`, cancel_url: `${origin}/my-maker?billing=canceled`,
  }, { idempotencyKey: `maker-checkout-${reservation.checkout_nonce}` });
  await checked(await db.from('maker_memberships').update({ checkout_session_id: session.id })
    .eq('user_id', userId).eq('checkout_nonce', reservation.checkout_nonce).select('user_id').single());
  return { url: session.url };
}

Deno.serve(async req => {
  const headers = corsHeaders(req);
  const origin = allowedOrigin(req);
  if (req.method === 'OPTIONS') return new Response(null, { status: origin ? 204 : 403, headers });
  if (!origin) return json({ error: 'Origin not allowed.' }, 403, headers);
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, headers);
  try {
    const db = serviceClient();
    const user = await authenticated(req, db);
    if (req.headers.get('content-type')?.startsWith('multipart/form-data')) {
      return json(await upload(req, db, user.id), 200, headers);
    }
    const { action } = await boundedBody(req, 1024).json();
    if (action === 'checkout' && user.email) return json(await checkout(db, user.id, user.email, origin), 200, headers);
    if (!['portal', 'sync-billing'].includes(action)) return json({ error: 'Unknown action.' }, 400, headers);
    const membership = await checked(await db.from('maker_memberships').select('stripe_customer_id').eq('user_id', user.id).maybeSingle());
    const customer = membership?.stripe_customer_id;
    if (action === 'sync-billing') {
      if (customer) await syncMakerCustomer(db, stripeClient(), customer);
      return json({ synced: true }, 200, headers);
    }
    if (!customer) throw new Error('Start a maker membership first.');
    const portal = await stripeClient().billingPortal.sessions.create({
      customer, return_url: `${origin}/my-maker?billing=returned`,
    });
    return json({ url: portal.url }, 200, headers);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    console.error('Maker management request failed', message);
    const safe = /^(Sign in|Choose |Each photo|This file|Daily maker|Maker signup|Start a maker|Manage the existing|A subscription|Payment is|An active maker)/.test(message);
    return json({ error: safe ? message : 'We couldn’t complete your request. Please try again or contact support.' }, 400, headers);
  }
});
