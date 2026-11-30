# DPS Varanasi website and school ERP

A standalone public website and parent, student and staff portal for Delhi Public School, Varanasi. Plain HTML, CSS and JavaScript, with optional live data on Supabase. This platform does not send visitors to any other school website or third-party ERP.

## Run it

```bash
python3 -m http.server 8000   # then visit http://localhost:8000
```

Or: `npm run build` and serve the `dist/` folder.

## What's in it

| Page | What it does |
| --- | --- |
| `index.html` | School website: about, academics, admissions enquiry, campus, news, gallery, portal links, contact |
| `portal/index.html` | Sign-in for parents, students and staff |
| `portal/dashboard.html` | The ERP. Menus change with the role that signed in |
| `disclosures.html`, `brochure.html` | In-platform pages for CBSE disclosures and the e-brochure |
| `404.html`, `error.html` | Basic error pages |

**Parent / student modules:** overview, attendance, homework, fees (instalments, receipts, and an in-platform payment flow when Razorpay is configured), results, timetable, notices, student profile, switch between children.

**Staff modules:** overview, student register for assigned classes, mark attendance, marks entry, notices, staff directory and leave. Teachers cannot see fee records.

**Office (admin) modules:** admission enquiries, manage students, classes and timetable, fee setup and counter payments, accounts, bulk import, audit log and backup.

## Demo and live modes

The portal runs in **demo mode** when `js/config.js` has empty Supabase values (the default in git). Sample data stays in the browser. Sign-in hints appear only on the local/demo build; a live build strips them.

**Live mode** uses Supabase: real accounts, one shared database, and row level security (`supabase/schema.sql` plus `supabase/production.sql`). Staff see only the classes they are assigned to (class teacher or `staff_classes`). Fee data is visible only to the office and to a student's own family.

Never commit Supabase keys, Razorpay secrets, passwords, or real student data. This repository is public. Configure secrets in the host (Vercel, Supabase function secrets, GitHub Actions secrets if a workflow needs them).

## Host it on Vercel

`vercel.json` tells Vercel to run `node scripts/build.mjs`, which copies only the public files into `dist/` and, when the environment variables are set, writes them into `js/config.js`. The build refuses a `service_role` / secret key.

1. Import this repository in Vercel. Framework preset: **Other**.
2. Set environment variables for Production (and Preview if you like):
   - `SUPABASE_URL` — `https://YOUR-PROJECT.supabase.co`
   - `SUPABASE_ANON_KEY` — the **anon public** key only
   - `ACCOUNT_EMAIL_DOMAIN` — optional; default `portal.dpsvaranasi.invalid`
   - `PAYMENTS_ENABLED` — `true` only when you are ready to take fees online
   - `RAZORPAY_KEY_ID` — publishable key, injected only when payments are enabled
3. Deploy. After each environment-variable change, redeploy.
4. In Supabase **Authentication → URL Configuration**, set **Site URL** to your site address.

Razorpay **secret** and **webhook secret** must be set only on the Edge Functions (`RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), never in Vercel build variables that end up in the browser. Also set `ALLOWED_ORIGIN` (or `SITE_URL`) on the functions to your site origin, for example `https://www.example.in`.

### Custom domain

Add the domain in Vercel **Settings → Domains** and create the DNS record shown there. Update the Supabase Site URL and `ALLOWED_ORIGIN` to match.

### GitHub Pages (optional)

`.github/workflows/pages.yml` can publish the same build when started by hand. The workflow reads repository **variables** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and optionally `ACCOUNT_EMAIL_DOMAIN` — not `secrets.*`. The anon key is publishable; never put the service role key in this workflow. If you use a custom sign-in domain, set the `ACCOUNT_EMAIL_DOMAIN` variable so the Pages build matches the accounts you created.

## Live mode with Supabase

Follow [supabase/README.md](supabase/README.md): create the project, run `schema.sql` then `production.sql`, deploy the `admin-accounts`, `payments` and `payments-webhook` functions, create the first administrator, then add school data from the office screens. Remove sample data with `supabase/remove-demo-data.sql` before real use.

`accounts.demo.json` is a **shape only**. Passwords are the placeholder `<generate>`. The script `supabase/create-accounts.mjs` creates a random first password and prints it once; do not commit the output.

## Payments

By default, parents see instalments and a **pay at the school office** notice. When `PAYMENTS_ENABLED=true` and Razorpay keys are configured, the Fees page starts a Razorpay order through the `payments` function; the `payments-webhook` function verifies the webhook signature and marks the instalment paid. Counter payments in the office still work as before.

## Content

School facts on the website are listed, with open questions, in [content/SOURCES.md](content/SOURCES.md). The official logo, photos and a map link still need to come from the school.

## Scripts

```bash
npm run build   # node scripts/build.mjs
npm test        # bash supabase/tests/run.sh  (needs a local PostgreSQL 16+)
npm run ci      # build + tests
```

GitHub Actions runs the same checks on pull requests, with no secrets and no uploaded artifacts.
