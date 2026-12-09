/*
 * DPS Varanasi Annual Show admin settings. Safe to commit: no passwords or keys live here.
 * Sign-in uses Supabase Auth; allowed only for accounts listed in public.show_admins
 * (supabase/show_bookings.sql). Admins type a short username; it is mapped to the Supabase Auth email
 * <username>@ADMIN_EMAIL_DOMAIN (same accounts as /t20/admin/). A full email also works.
 * Passwords are never stored in this repository.
 */
window.SHOW_ADMIN_CONFIG = {
  ADMIN_EMAIL_DOMAIN: "t20.dpsvaranasi.invalid"
};
