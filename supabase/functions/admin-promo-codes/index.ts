import { allowedOrigin, authenticated, checked, corsHeaders, json, required, serviceClient, stripeClient } from '../_shared/server.ts';
import { createPromotion, deactivatePromotion, listPromotions, PromotionError } from '../_shared/promotionService.js';

async function readAction(req: Request) {
  if (!req.body || !req.headers.get('content-type')?.startsWith('application/json')) return null;
  let bytes = 0;
  const stream = req.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > 4096) throw new Error('Request too large');
      controller.enqueue(chunk);
    },
  }));
  return await new Response(stream).json().catch(() => null);
}

Deno.serve(async req => {
  const headers = { ...corsHeaders(req), 'Cache-Control': 'no-store' };
  if (!allowedOrigin(req)) return json({ error: 'Origin not allowed.' }, 403, headers);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, headers);
  if (Deno.env.get('PROMO_CODES_ENABLED') !== 'true') return json({ error: 'Promo codes are unavailable.' }, 404, headers);

  try {
    const db = serviceClient();
    const user = await authenticated(req, db).catch(() => null);
    if (!user) return json({ error: 'Sign in with a confirmed email to continue.' }, 401, headers);
    const admin = await checked(await db.from('site_admins').select('user_id').eq('user_id', user.id).maybeSingle());
    if (!admin) return json({ error: 'Administrator access required.' }, 403, headers);
    const input = await readAction(req);
    switch (input?.action) {
      case 'list':
        return json(await listPromotions(stripeClient()), 200, headers);
      case 'create':
        return json(await createPromotion(stripeClient(), input, user.id, {
          maker: required('STRIPE_MAKER_PRICE_ID'), bloom: required('STRIPE_BLOOM_PRICE_ID'),
        }), 200, headers);
      case 'deactivate':
        return json(await deactivatePromotion(stripeClient(), input.id), 200, headers);
      default:
        return json({ error: 'Invalid promo code request.' }, 400, headers);
    }
  } catch (error) {
    if (error instanceof PromotionError) return json({ error: error.message }, 400, headers);
    console.error('Promo code request failed', error instanceof Error ? error.name : 'Unknown error');
    return json({ error: 'Unable to complete this promo code request. Please try again.' }, 502, headers);
  }
});
