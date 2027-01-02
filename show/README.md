# DPS Varanasi Annual Show 2027: ticket booking (`/show/`, `/show/admin/`)

Static page (no framework, no web fonts, no third-party scripts) that mirrors the T20 pay-first flow:
tickets (tier + quantity, live total) -> details (name, mobile, optional email, DPS parent + class) ->
booking saved as **Payment pending** with a reference (`SHW-XXXXXX`) -> pay on the school's Jodo page (button + QR) ->
UTR, payment date and screenshot link -> confirmation card **"Payment details submitted, under verification"**.
Nothing says "received" before the payment details are submitted. Drafts autosave on the device and in
`show_drafts`; the pending booking reference is kept on the device so a refresh or a return visit resumes.

## Things the school still has to supply (all in `config.js` or one file each)
| Slot | Where | Today |
| --- | --- | --- |
| Official payment QR (Namita Ma'am) | overwrite `assets/payment-qr.png` (or change `PAYMENT_QR_SRC`), set `PAYMENT_QR_IS_OFFICIAL: true`. The public pay step and the `/show/admin/` "Payment QR" tab both read it | QR generated from the Jodo link (stand-in) |
| Poster: When the River Calls | overwrite `assets/poster-river.svg` or set `POSTER_RIVER_SRC`; set `POSTER_RIVER_IS_PLACEHOLDER: false` | placeholder SVG |
| Poster: Macbeth | `assets/poster-macbeth.svg` / `POSTER_MACBETH_SRC` / `POSTER_MACBETH_IS_PLACEHOLDER` | placeholder SVG |
| Official DPS Varanasi logo | overwrite `assets/logo.svg` (every logo on both pages uses this one file) | placeholder crest (same as T20) |
| Help phone number | `HELP_PHONE` | hidden until provided |
| Brand colours / fonts | `tokens.css` is a copy of dps-website `src/styles/tokens.css` (provisional) | provisional |

## Data (Supabase, new tables only; T20 tables untouched)
`supabase/show_bookings.sql` creates `show_bookings`, `show_admins`, `show_events`, `show_drafts` (all with RLS) and the
functions `is_show_admin`, `show_submit_payment`, `show_booking_state`, `show_save_draft`, `show_funnel`.
Visitors can only insert a pending booking (amount must equal tier price x quantity, enforced by a CHECK) and add
payment details through `show_submit_payment` using a secret token held by their browser. Only `show_admins` can read
or review. Tests: `supabase/tests/show_test.sql` (run by `npm test`).
Tests: `supabase/tests/show_test.sql` and `supabase/tests/show_hardening_test.sql` (throttle, UTR uniqueness, link-host
allow-list, verify guards, consent, bounded events, erasure, purge), both run by `supabase/tests/run.sh` in CI.
Admin sign-in is the same Supabase Auth account as `/t20/admin/` (username `admin`), added to `show_admins` once.

## Admin
`/show/admin/`: bookings list (tier, quantity, amount, status), verify/reject, totals by tier and seats sold,
funnel and drop-offs with WhatsApp follow-up links, CSV exports, and the payment QR (high-resolution PNG download).

## Abuse limits, privacy and retention (hardening release, 9 Dec 2026)
- **Throttle** (`show_booking_guard` trigger): max 3 bookings per phone and 5 per browser session per hour, 40 a minute overall.
  `show_events` is bounded too (40 events per session per hour, repeated step events dropped, 300 a minute overall); new drafts are capped at 60 a minute.
- **UTR**: one transaction id can back one live booking (unique index on `lower(payment_utr)` where not rejected).
  Screenshot links must be on drive.google.com, docs.google.com, photos.google.com, photos.app.goo.gl, dropbox.com or imgur.com
  (`show_screenshot_host_ok`, also a CHECK). A booking cannot be `verified` without a UTR (CHECK `show_verified_has_utr`).
- **Reviews** go through `show_review(ref, status, note, seen_submitted_at, seen_utr)`: refused with `changed_since_review` if the buyer
  re-submitted after the admin loaded the row. Admins have no direct UPDATE/DELETE on the tables.
- **Consent**: nothing is saved on the server until the visitor ticks "Save my progress" (`show_save_draft` needs `p_consent`);
  a separate optional tick allows follow-up, and only those drop-offs show a WhatsApp link in admin. Booking needs the
  "I agree" tick (`consent_at`, stamped by the server). Unticking deletes the draft (`show_forget_draft`).
- **Retention** (`show_purge_run`, stated in `/show/privacy.html`): unpaid bookings 72 hours after booking; rejected 30 days after
  rejection; all other bookings on 1 May 2027 (90 days after the show); drafts 30 days after last activity; visit events 90 days.
  Scheduled daily at 02:30 IST with pg_cron (job `show-retention-purge`); the admin "Data & privacy" tab has a preview and a "Run purge now" button
  if pg_cron is ever unavailable. To change a period, edit `show_purge_run` and `privacy.html` together.
- **Erasure**: admin drawer "Erase this booking" (`show_admin_erase`: booking + its drafts + visit events) and "Erase" on each
  drop-off (`show_admin_erase_draft`). `show_audit` keeps only the action, reference and time.
