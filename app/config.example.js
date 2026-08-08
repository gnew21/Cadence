/* Copy to app/config.js and fill in. app/config.js is gitignored.
 *
 * Both of these are safe to expose in the browser — the anon key only works
 * through the row-level-security policies in supabase/migrations/. The service
 * role key is NOT used here and must never end up in this file.
 *
 * Leave them blank to run the app in DEMO mode: everything works in memory
 * with the three built-in tier accounts and no backend at all.
 */
window.CADENCE_CONFIG = {
  SUPABASE_URL: '',        // e.g. https://abcdefgh.supabase.co
  SUPABASE_ANON_KEY: '',   // e.g. eyJhbGciOi...
};
