# DPSV T20 Championship landing page

Direct URL: `/t20/` (no link from the main site navigation yet). Plain HTML, CSS and JavaScript, same tokens as the school site. Nothing here needs a build step; `scripts/build.mjs` copies `t20/` into `dist/`.

## Edit without touching code: `t20/config.js`

| Setting | What it does |
| --- | --- |
| `T20_PAYMENT_URL` | Zodo payment link for the Rs 3,500 fee. **Empty = the Pay button is disabled** and says "Online payment link will be activated shortly...". When set (must start with `https://`) the button opens it in a new tab. No Razorpay. |
| `T20_BROCHURE_URL` | Brochure PDF link. Empty hides the download button. |
| `VENUE` | Shown as "DPS Varanasi (to be confirmed)" until the school confirms. |
| `DATES_LABEL`, `MAX_TEAMS`, `REGISTRATION_FEE`, `SECURITY_DEPOSIT`, `LAST_DATE` | Facts shown on the page. |
| `MIN_PLAYERS`, `MAX_PLAYERS` | Squad size on the form (11 to 15 until the school confirms). |
| `MAX_AGE_EXCLUSIVE`, `AGE_AS_OF`, `MIN_AGE` | Under-14 rule. Default: a player must be under 14 on **20 Jan 2027** (the first match day), so born on or after 21 Jan 2013. Change `AGE_AS_OF` (for example `2027-01-01`) if the school uses another cut-off. |

## Where submissions go

* **Preview / demo mode** (no Supabase values in `js/config.js`, the default in git): the submission is kept in this browser's `localStorage` only (`dpsv_t20_demo_registrations`) and the page says so. Nothing is sent to the school.
* **Live mode** (Supabase values written at build time, as for the admission enquiry form): an anonymous insert into `public.t20_registrations`.
  Create the table first with `supabase/t20_registrations.sql` (run by hand in the Supabase SQL editor; it is not applied automatically). Visitors can insert only; only the office (`is_admin()`) can read or update. Access rules are tested in `supabase/tests/t20_test.sql` (run by `supabase/tests/run.sh`).

## Payments

The registration fee is the only online amount. The refundable Rs 5,000 security deposit is paid in cash at the team meeting, and the confirmation screen reminds teams of this.

## Privacy

The form collects names and dates of birth of minors. Get the school's approval for storing them (DPDP Act) before pointing this at the live database. Never commit real registrations.
