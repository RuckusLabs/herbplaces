import supabase from './supabase';

export const promoCodesEnabled = import.meta.env.VITE_PROMO_CODES_ENABLED === 'true';

export async function promoCodeAction(action, params = {}) {
  if (!supabase || !promoCodesEnabled) throw new Error('Promo codes are unavailable.');
  const { data, error } = await supabase.functions.invoke('admin-promo-codes', { body: { ...params, action } });
  if (error) {
    let message = 'Couldn’t reach the promo code service. Please try again.';
    try { message = (await error.context.json()).error || message; } catch { /* No response from the gateway. */ }
    throw new Error(message);
  }
  return data;
}
