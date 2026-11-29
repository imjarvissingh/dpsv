# DPS Varanasi website and school ERP

A public website for Delhi Public School, Varanasi plus a parent, student and staff ERP portal.
Plain HTML, CSS and JavaScript: no build step, no dependencies.

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000   # then visit http://localhost:8000
```

## What's in it

| Page | What it does |
| --- | --- |
| `index.html` | School website: hero, about, academics, admissions steps and enquiry form, campus, news (edit `js/site-content.js`), gallery, ERP links, contact, footer |
| `portal/index.html` | ERP sign-in with Parent / Student / Staff tabs, helpline, app badges, highlights slider, phone install prompt |
| `portal/dashboard.html` | The ERP itself. Menus change with the role that signed in |

**Parent / student modules:** overview, attendance calendar, homework, fees (with demo "Pay now"), results with CBSE grades, timetable, notice board, student profile, switch between children.

**Staff modules:** overview, student register with search, mark attendance by class and date, fee collection (overdue list, record counter payment), marks entry with validation, publish notices (they appear in the parent and student portal), staff directory, leave balance, apply for leave, approve or reject leave.

### Demo logins (demo mode only, sample data)

| Role | User ID | Password |
| --- | --- | --- |
| Parent | `DPSV1001` | `demo123` |
| Student | `S-24017` | `demo123` |
| Staff | `T-0042` | `demo123` |

## Host it on Vercel

`vercel.json` tells Vercel to run `node scripts/build.mjs`, which copies only the public files (`index.html`, `portal`, `css`, `js`, `assets`) into `dist/` and, when the Supabase variables are set, writes them into `js/config.js` so the portal runs live. The build refuses a `service_role` / secret key.

1. Go to [vercel.com/new](https://vercel.com/new), choose **Import Git Repository** and pick `imjarvissingh/dpsv` (allow the Vercel GitHub app to see it if asked).
2. Leave **Framework Preset** as **Other**. Build command, output folder and headers come from `vercel.json`.
3. Under **Environment Variables**, add for Production (and Preview if you like):
   - `SUPABASE_URL` = `https://YOUR-PROJECT.supabase.co`
   - `SUPABASE_ANON_KEY` = the **anon public** (or publishable) key from Supabase **Project Settings → API**
   Leave both out to publish the portal in demo mode.
4. Click **Deploy**. Every push to `main` then redeploys; other branches and pull requests get preview links.
5. In Supabase **Authentication → URL Configuration**, set **Site URL** to your Vercel address (for example `https://dpsv.vercel.app`).

Changing an environment variable only takes effect after a redeploy (**Deployments → … → Redeploy**).

### Custom domain

In Vercel, open the project's **Settings → Domains**, add the domain (for example `www.example-school.in`) and create the DNS record Vercel shows at your registrar (usually a `CNAME` for `www` to `cname.vercel-dns.com`). HTTPS is set up automatically. Update the Supabase Site URL to match.

### GitHub Pages (optional alternative)

`.github/workflows/pages.yml` can publish the same build to GitHub Pages. It runs only when started by hand from the **Actions** tab, so it never clashes with Vercel. To use it: **Settings → Pages → Source: GitHub Actions**, add repository variables `SUPABASE_URL` and `SUPABASE_ANON_KEY` for live mode, then run **Deploy to GitHub Pages**.

### What is safe to publish now

- **Needs the school's approval first:** the site uses the school's name and published details, and DPS Varanasi already has an official site and an Edunext ERP. Get written permission before publishing it as the school's site.
- **Demo mode (default):** the demo logins are printed on the page, so anyone can sign in, including as staff, and data stays in each visitor's browser. Fine for showing the design; never enter real records.
- **Live mode:** safe for real records once Supabase is set up as in [supabase/README.md](supabase/README.md). Only the public anon key is ever sent to the browser.

## Live mode with Supabase

The public website and the portal are separate: the website (`index.html`) never loads portal code or data, and the portal lives under `portal/`.

The portal runs in one of two modes, chosen by `js/config.js`:

- **Demo** (the default, config left empty): sample data kept in each visitor's browser (`js/portal-data.js`).
- **Live** (Supabase URL and anon key filled in): real accounts and one shared database (`js/portal-supabase.js`). Who can see and change what is enforced by row level security in `supabase/schema.sql`.

Follow [supabase/README.md](supabase/README.md) to set it up: create the project, run the schema, create accounts with `supabase/create-accounts.mjs`, then fill in `js/config.js`.

Still not built: online fee payment (live mode links to the school's existing payment page) and sending the website's enquiry form anywhere.

## Content

School facts on the website come from the school's own published pages. [content/SOURCES.md](content/SOURCES.md) lists each source, what could not be confirmed, and what still needs the school: the official logo, photos and a map link.

## How it was made

`replica/recon.md` explains how the three reference tools were used and what was studied from edunexttech.com.
