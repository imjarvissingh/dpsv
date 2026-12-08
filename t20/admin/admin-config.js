/*
 * DPS Varanasi T20 admin dashboard settings. Safe to commit: no passwords or keys live here.
 *
 * MODE
 *   "demo" (default): sample teams + this browser's demo registrations. The demo login is checked
 *                     in the browser against the salted PBKDF2 hash below. The demo password is NOT in
 *                     the repository (see the school's private notes). A static page cannot truly
 *                     secure a password, so the dashboard shows sample data only.
 *   "live"          : Supabase Auth email + password, allowed only for accounts in public.t20_admins.
 *                     Needs supabase/t20_registrations.sql applied and the Supabase values in js/config.js.
 */
window.T20_ADMIN_CONFIG = {
  MODE: "demo",
  DEMO_USER: "t20-demo-admin",
  DEMO_SALT: "a1462dd1a955f4654ce4da1fb49d51b8",
  DEMO_HASH: "22dfeee81b9f6945626aa8359a918337f782aa93a65573a7d7ac146e36c6b527",
  DEMO_ITERATIONS: 200000
};
