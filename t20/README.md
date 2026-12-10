# DPS Varanasi T20 Championship landing page

Direct URL: `/t20/` (no link from the main site navigation yet). Plain HTML, CSS and JavaScript, same tokens as the school site. `scripts/build.mjs` copies `t20/` into `dist/`.

The registration form follows Rajat sir's Google Form "DPS Varanasi T20 Championship – Team Registration Form": the Email field, then 3 sections (questions 1-16), as a 3-step form with Next / Back and a step indicator.

## Edit without touching code: `t20/config.js`

| Setting | What it does |
| --- | --- |
| `T20_PAYMENT_URL` | Zodo payment link for the Rs 3,500 fee. **Empty = the "Pay ₹3,500" button is disabled** and says "Online payment link will be activated shortly." When set (must start with `https://`) the button opens it in a new tab. No Razorpay. |
| `PAYMENT_FIELDS_REQUIRED` | Payment fields 12-14 (Transaction ID / UTR, Date of Payment, Drive link of screenshot). `"auto"` (default): required **only when `T20_PAYMENT_URL` is set**; while the link is empty they are shown disabled with a note, so the demo can be submitted (saved empty). `"required"`: always required. `"optional"`: always enabled, never required. |
| `T20_BROCHURE_URL` | Brochure PDF link. Empty hides the download button. |
| `VENUE` | "DPS Varanasi". |
| `DATES_LABEL`, `MAX_TEAMS`, `REGISTRATION_FEE`, `SECURITY_DEPOSIT`, `LAST_DATE` | Facts shown on the page. |
| `TOURNAMENT_START` | Target of the scoreboard countdown (midnight India time, 20 Jan 2027). |
| `SLOTS_LEFT` | "Slots left" scoreboard tile. Empty = all slots open (8/8). Set the number still free once teams register. Not a live count. |
| `SHARE_URL` | Link in the WhatsApp share message. Empty = this page's address. |

## Where submissions go

* **Preview / demo mode** (no Supabase values in `js/config.js`, the default in git): the submission is kept in this browser's `localStorage` only (`dpsv_t20_demo_registrations`) and the page says so. Nothing is sent to the school.
* **Live mode** (Supabase values written at build time, as for the admission enquiry form): an anonymous insert into `public.t20_registrations`.
  Create the table first with `supabase/t20_registrations.sql` (run by hand in the Supabase SQL editor; it is **not applied automatically**). Visitors can insert only; only the office (`is_admin()`) can read or update. Access rules are tested in `supabase/tests/t20_test.sql` (run by `supabase/tests/run.sh`).

## Payments

The registration fee is the only online amount. The refundable Rs 5,000 security deposit is paid in cash on 19 January 2027, the day before the tournament; the confirmation screen reminds teams of this.

## Design

Stadium-light hero, cricket-ball seam stripes (maroon), scoreboard countdown and slots tile, 8-team knockout bracket (all "TBD"), WhatsApp share button (`wa.me/?text=...`, no phone number). Scroll-in animations are disabled for visitors who prefer reduced motion.

## Privacy

The form collects contact details of school staff. Never commit real registrations.

## Admin dashboard: `/t20/admin/`

A separate dashboard with its own login (not part of the school portal). `noindex`, never cached.

* **Demo mode (default, `t20/admin/admin-config.js` `MODE: "demo"`)**: sample teams only (fictional schools, numbers like 90000 00001) plus any registrations submitted in the same browser's demo storage. The login is checked in the browser against a salted PBKDF2 hash in `admin-config.js`. **The demo password is not in the repository**; it is kept in the school's private notes (`/workspace/dpsv-work-notes/t20-admin-demo.txt` on the IT box). A static page cannot truly secure a password, which is why demo mode shows sample data only. Verify / reject decisions are saved in that browser only.
* **Live mode (`MODE: "live"`)**: Supabase Auth email + password. Only users listed in `public.t20_admins` can sign in (`is_t20_admin()`); RLS lets only them read and update `t20_registrations` (anon is insert-only; school-portal admins get no access). To go live: apply `supabase/t20_registrations.sql`, set the Supabase values for the site build, add admins (SQL in the migration header), then set `MODE: "live"`.
* **Features**: summary tiles (registered / slots left / payments submitted / verified / pending), full table of every form field with search, payment filter and first-come sort, row detail drawer, Mark verified / Reject with optional note, screenshot link in a new tab, Export CSV (UTF-8 with BOM, opens in Excel, respects the current filter), logout.
* **Slots left on the landing page**: in live mode the tile reads the count from `t20_slots_taken()`; set `SLOTS_FROM_DB: false` in `t20/config.js` to always use `SLOTS_LEFT`.

## Demo / live switch for the landing page

`t20/config.js` has `MODE: "demo"` (same idea as `admin-config.js`). While it is `"demo"`, the landing page never calls Supabase even if the build has the Supabase values: the form saves in this browser's localStorage and the "Slots left" tile uses `SLOTS_LEFT`. Those demo entries appear in `/t20/admin/` (demo mode) in the same browser. Set `MODE: "live"` only after the migration is applied.

## Live version (8 Dec 2026)

* `t20/config.js` `MODE: "live"` and `t20/admin/admin-config.js` `MODE: "live"`. Migration `supabase/t20_registrations.sql` is applied to the school's Supabase project.
* **Pay-first form** (`t20/form.js`): Step 1 team details (3 short screens) → Step 2 declaration → the team is saved as **Payment pending** → Step 3 pay ₹3,500 on the payment link, then enter UTR, date and screenshot link → only then the success screen "Payment received, under verification". A T20 admin verifies the payment. Confirmation is **manual** today: nothing tells the site automatically that a payment went through. While `T20_PAYMENT_URL` is empty, step 3 says "Online payment opens soon" and no success screen is shown.
* **Payment provider hooks**: `PAYMENT_REF_PARAM` (append the team reference to the payment link), `PAYMENT_RETURN_PARAM` (a return URL like `/t20/?paid=1` opens the payment-details step). Columns `gateway_order_id` / `gateway_paid_at` are reserved for a future server-side webhook (Supabase Edge Function with the provider's secret); they cannot be written from the browser.
* **Autosave and resume**: answers are kept on the device and, as a draft, in `t20_drafts` (via `t20_save_draft()`, only the same browser can overwrite its draft). A privacy note on the form says so.
* **Tracking** (first-party, anonymous session id, no third-party trackers): `t20_events` with page_view, step_1 (saw the form), form_start, step_2, step_3 (registered), pay_click, payment_submitted, completed, plus device type and referrer (no query strings).
* **Admin**: short usernames are mapped to a Supabase Auth email on `ADMIN_EMAIL_DOMAIN`; credentials are never in the repo. Tabs: Registrations (tiles, table, filters incl. Payment pending, drawer, verify/reject, CSV) and Funnel & drop-offs (unique visitors per stage with % drop, people who left part-way with last step and contact details, WhatsApp follow-up link, drop-offs CSV). Failed sign-ins lock the form for 2, 4, 8 … up to 60 minutes after each 5 failures (per browser; Supabase also rate-limits sign-ins).

## 9 Dec 2026 changes
* **Security deposit date**: the ₹5,000 refundable deposit is paid in cash on **19 January 2027, the day before the tournament**. The date lives in `t20/config.js` → `DEPOSIT_DATE`.
* **Slots**: a slot is taken only when the T20 admin marks the payment **verified**. The public tile reads `t20_slots_taken()`, which returns only that count. When 8 are verified, new registrations on the public page are closed with "All 8 slots are full" (teams that already registered keep their payment step). The database blocks verifying a 9th team (`t20_verified_cap` trigger); the admin shows Verified X/8 and "Awaiting verification" and warns when verified + awaiting is more than 8.

## 10 Dec: confirmed tournament rules

The public page and brochure list an 11-team tournament cap, exactly 15 players per new squad,
a 25 December 2026 deadline, and document instructions after registration. The deadline is displayed,
not an automatic cutoff. The verified-slots tile is hidden pending the live capacity update.
The live admin and payment-verification guard retain the existing limit until the school DB migration.

Apply and verify `supabase/t20-migrations/20261210_tournament_rules.sql` in the tournament project
before raising `MAX_TEAMS` to 11 and restoring the public tile. Leave online payment disabled
until the school approves circulation and confirms a Jodo checkout appropriate for visiting teams.
