# Connecting the portal to Supabase

Without this, the portal runs as a demo that keeps sample data in each visitor's browser. With it, parents, students and staff sign in to real accounts and every screen reads and writes one shared database. Who can see what is enforced inside the database (row level security), not in the browser.

## 1. Create the project

1. Sign up at [supabase.com](https://supabase.com) and create a project. Pick the Mumbai (ap-south-1) region.
2. In **Authentication → Sign In / Providers → Email**, keep Email enabled and turn **off** "Allow new users to sign up". Accounts are created by the school only (step 3).

## 2. Create the tables and security rules

Open **SQL Editor → New query**, paste all of `supabase/schema.sql` and run it. Then do the same with `supabase/production.sql` (tighter access rules, audit log, bulk import). Both are safe to run again after an update; run them in that order.

Then deploy the Edge Functions. They check the caller's session themselves (except the Razorpay webhook, which checks a signature). Set `ALLOWED_ORIGIN` (your site origin, no trailing slash) on `admin-accounts` and `payments`. If you set `ACCOUNT_EMAIL_DOMAIN` when creating the first accounts (and in the Vercel build), set the **same** value on the `admin-accounts` function; otherwise later sign-ins created in the portal will use the default `portal.dpsvaranasi.invalid` and will not match the browser. Never put `service_role` or Razorpay secrets in git.

```sh
supabase functions deploy admin-accounts --project-ref YOUR-PROJECT-REF --no-verify-jwt
supabase functions deploy payments --project-ref YOUR-PROJECT-REF --no-verify-jwt
supabase functions deploy payments-webhook --project-ref YOUR-PROJECT-REF --no-verify-jwt
```

Supabase gives each function the service role key automatically. For payments, also set `PAYMENTS_ENABLED=true`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` on `payments`, and `RAZORPAY_WEBHOOK_SECRET` on `payments-webhook`. Point Razorpay's webhook at `/functions/v1/payments-webhook`.

## 3. Create accounts

**From the portal (recommended):** the first administrator account has to come from the script below. After that, administrators create every other sign-in under **Accounts & sign-ins**, one at a time, or many at once with **Bulk import → Sign-in accounts**. New sign-ins get a random first password that is shown once.

**From your computer (first administrator, or a large first batch):**

Each person signs in with a User ID (admission number for parents, `S-…` for students, `T-…` for teachers, `A-…` for office staff). Behind each ID is a Supabase account.

1. Copy `accounts.demo.json` to a file outside the repository, for example `~/dpsv-accounts.json`, and fill in real IDs and names. Leave `password` as `<generate>` (or omit it) so the script prints a random first password once. Never commit real passwords or that output.
2. In **Project Settings → API**, copy the project URL and the `service_role` key.
3. On your own computer, with Node 18 or newer:

   ```sh
   SUPABASE_URL=https://YOUR-PROJECT.supabase.co \
   SUPABASE_SERVICE_ROLE_KEY=YOUR-SERVICE-ROLE-KEY \
   ACCOUNT_EMAIL_DOMAIN=portal.dpsvaranasi.invalid \
   node supabase/create-accounts.mjs ~/dpsv-accounts.json
   ```

   Running it again updates names and roles; it does not change existing passwords.

Roles: `parent` and `student` see only their own children or themselves; `staff` see only assigned classes/sections and can mark attendance, enter marks and post notices (they cannot read fees); `admin` (the office) sees fees and payments, approves leave, and manages people and enquiries.

## 4. Add school data

- **To try it with sample data:** after creating the five accounts in `accounts.demo.json`, run `supabase/seed-demo.sql` in the SQL Editor.
- **For real use:** sign in as an administrator. Day-to-day records are added and corrected on the portal's own screens (Manage students, Classes & timetable, Fee setup, Homework, Marks entry, Notices). Past records come in through **Bulk import**: download a template, fill it from the old system's export, and the portal checks every row and runs a dry run before anything is saved. Remove the sample data first with `supabase/remove-demo-data.sql`.
- Avoid editing in Supabase's Table Editor: it bypasses the portal's checks (the database rules and audit log still apply).

## 5. Point the website at the project

**On Vercel (recommended):** in the Vercel project's **Settings → Environment Variables**, add `SUPABASE_URL` and `SUPABASE_ANON_KEY` (the publishable key, `sb_publishable_…`; the older anon key also works until Supabase retires it), and optionally `ACCOUNT_EMAIL_DOMAIN` if sign-ins use a domain other than `portal.dpsvaranasi.invalid`, then redeploy. If you move to a different Supabase project, also update the `connect-src` address in `vercel.json`'s Content-Security-Policy. The build writes them into `js/config.js`; nothing needs to be committed. See "Host it on Vercel" in the main README.

**Anywhere else:** edit `js/config.js`:

```js
window.DPSV_CONFIG = {
  supabaseUrl: "https://YOUR-PROJECT.supabase.co",
  supabaseAnonKey: "YOUR-ANON-PUBLIC-KEY"
};
```

The **anon public** key is meant to be public and is safe in this file. Never put the `service_role` key in it. Once deployed with these values the portal switches to live mode (the demo banners disappear).

In **Authentication → URL Configuration**, set the Site URL to the address the site is served from (for example your `vercel.app` address or custom domain).

## Things to know

- **Online fee payment** runs on this platform. If `PAYMENTS_ENABLED` is not true, parents are asked to pay at the school office. When it is enabled, Razorpay orders are created by the `payments` function and confirmed by the signed webhook. The office can still record counter payments.
- **Password resets** are done by the office in the portal (**Accounts & sign-ins → Reset password**), which gives a new random password to hand over. Accounts can be switched off there too, for example when a student leaves.
- **Admission enquiries:** the public form writes to the `enquiries` table (anonymous insert only). The office reads and updates them under **Enquiries**. Watch the table for spam and add a captcha (for example Cloudflare Turnstile) before advertising the form widely.
- **Sign-in emails** are always `<user id>@ACCOUNT_EMAIL_DOMAIN` (lower case). They are never real mailboxes and are never shown to anyone; the database no longer answers "does this User ID exist?" to visitors.
- **Audit log:** every change to school records is logged with who and when (Audit log & backup). Nobody can edit or delete the log from the portal.
- **Backups:** see `docs/BACKUPS.md`. The free plan has no restorable backups; download the weekly backup from the portal and consider the Pro plan.
- **Security settings to check in the Supabase dashboard:** Authentication → Sign In / Providers → Email: "Allow new users to sign up" **off**; Authentication → Rate limits: keep the defaults; Authentication → Passwords: minimum length 10 and, on paid plans, leaked-password protection on.

## Testing the security rules locally

`supabase/tests/run.sh` starts a throwaway PostgreSQL 16, loads the schema with a stand-in for Supabase's `auth` schema, and checks what each role can read and change. It should end with `ALL RLS TESTS PASSED`.
