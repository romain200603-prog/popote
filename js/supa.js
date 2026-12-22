// Client Supabase : les comptes et les données.
import { createClient } from './externe/supabase.js';
import { CONFIG } from './config.js';

export const supa = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
  db: { timeout: 15000 }, // un réseau qui ne répond pas : on abandonne, la copie de l'appareil prend le relais
});
