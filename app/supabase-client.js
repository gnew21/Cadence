/* Loads supabase-js and hands the client to API. Runs as a module so it can
 * use import; everything else in the app is a classic script on purpose,
 * so inline onclick handlers keep working. */
const cfg = window.CADENCE_CONFIG || {};

if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
  API.sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  API.mode = 'supabase';
}
window.dispatchEvent(new Event('cadence:ready'));
