# DPS Varanasi Annual Show 2027: ticket booking (`/show/`, `/show/admin/`)

Static page (no framework, no web fonts, no third-party scripts) that mirrors the T20 pay-first flow:
tickets (tier + quantity, live total) -> details (name, mobile, optional email, DPS parent + class) ->
booking saved as **Payment pending** with a reference (`SHW-XXXXXX`) -> pay on the school's Jodo page (button + QR) ->
UTR, payment date and screenshot link -> confirmation card **"Payment received, under verification"**.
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
Admin sign-in is the same Supabase Auth account as `/t20/admin/` (username `admin`), added to `show_admins` once.

## Admin
`/show/admin/`: bookings list (tier, quantity, amount, status), verify/reject, totals by tier and seats sold,
funnel and drop-offs with WhatsApp follow-up links, CSV exports, and the payment QR (high-resolution PNG download).
