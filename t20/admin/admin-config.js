/*
 * DPS Varanasi T20 admin dashboard settings. Safe to commit: no passwords or keys live here.
 *
 * MODE
 *   "live": Supabase Auth, allowed only for accounts listed in public.t20_admins
 *           (supabase/t20_registrations.sql). Admins type a short username; it is mapped to the
 *           Supabase Auth email <username>@ADMIN_EMAIL_DOMAIN. A full email also works.
 *   "demo": sample data only; no demo login is configured any more, so demo sign-in is disabled.
 * Passwords are never stored in this repository.
 */
window.T20_ADMIN_CONFIG = {
  MODE: "live",
  ADMIN_EMAIL_DOMAIN: "t20.dpsvaranasi.invalid"
};
