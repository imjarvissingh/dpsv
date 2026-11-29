# Connecting the portal to Supabase

Without this, the portal runs as a demo that keeps sample data in each visitor's browser. With it, parents, students and staff sign in to real accounts and every screen reads and writes one shared database. Who can see what is enforced inside the database (row level security), not in the browser.

## 1. Create the project

1. Sign up at [supabase.com](https://supabase.com) and create a project. Pick the Mumbai (ap-south-1) region.
2. In **Authentication → Sign In / Providers → Email**, keep Email enabled and turn **off** "Allow new users to sign up". Accounts are created by the school only (step 3).

## 2. Create the tables and security rules

Open **SQL Editor → New query**, paste all of `supabase/schema.sql` and run it. It is safe to run again after an update.

## 3. Create accounts

Each person signs in with a User ID (admission number for parents, `S-…` for students, `T-…` for teachers, `A-…` for office staff). Behind each ID is a Supabase account.

1. Copy `accounts.demo.json` to a file outside the repository, for example `~/dpsv-accounts.json`, and fill in real IDs, names and first passwords (at least 8 characters). Never commit this file.
2. In **Project Settings → API**, copy the project URL and the `service_role` key.
3. On your own computer, with Node 18 or newer:

   ```sh
   SUPABASE_URL=https://YOUR-PROJECT.supabase.co \
   SUPABASE_SERVICE_ROLE_KEY=YOUR-SERVICE-ROLE-KEY \
   ACCOUNT_EMAIL_DOMAIN=portal.dpsvaranasi.com \
   node supabase/create-accounts.mjs ~/dpsv-accounts.json
   ```

   Running it again updates names and roles; it does not change existing passwords.

Roles: `parent` and `student` see only their own children or themselves; `staff` see their own classes and can mark attendance, enter marks and post notices; `admin` (the office) also records fee payments and approves leave.

## 4. Add school data

- **To try it with sample data:** after creating the five accounts in `accounts.demo.json`, run `supabase/seed-demo.sql` in the SQL Editor.
- **For real use:** add classes, students, guardians (which parent account sees which student), staff, fee instalments and the timetable in **Table Editor**, or import CSV files there. Delete the sample rows first if you loaded them.

## 5. Point the website at the project

**On Vercel (recommended):** in the Vercel project's **Settings → Environment Variables**, add `SUPABASE_URL` and `SUPABASE_ANON_KEY` (the anon public key), then redeploy. The build writes them into `js/config.js`; nothing needs to be committed. See "Host it on Vercel" in the main README.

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

- **Online fee payment** is not built in. In live mode the Fees page links to the school's existing payment page (`dpsvaranasi.com/payment`). The office records payments with the "Record payment" button.
- **Password resets** are done by the office in **Authentication → Users** (Send password recovery, or set a new password).
- **Admission enquiries:** the `enquiries` table accepts inserts from anyone, as a contact form should, but the website's form is not sending to it yet (it points people to admission.dpsvaranasi.com). When it is wired up, watch the table for spam and add a captcha (for example Cloudflare Turnstile) before advertising the form widely.
- **User IDs are not secret.** Anyone who knows a User ID can look up the sign-in email behind it, so use emails on a domain you control (the `ACCOUNT_EMAIL_DOMAIN`) rather than parents' personal addresses.
- **Backups:** the free plan has no point-in-time recovery. Export the tables regularly, or move to a paid plan before relying on it.

## Testing the security rules locally

`supabase/tests/run.sh` starts a throwaway PostgreSQL 16, loads the schema with a stand-in for Supabase's `auth` schema, and checks what each role can read and change. It should end with `ALL RLS TESTS PASSED`.
