# DPS Varanasi website and school ERP (demo)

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
| `index.html` | School website: hero, about, academics, admissions steps and enquiry form, campus, news (from the notice board), gallery, ERP links, contact, footer |
| `portal/index.html` | ERP sign-in with Parent / Student / Staff tabs, helpline, app badges, highlights slider, phone install prompt |
| `portal/dashboard.html` | The ERP itself. Menus change with the role that signed in |

**Parent / student modules:** overview, attendance calendar, homework, fees (with demo "Pay now"), results with CBSE grades, timetable, notice board, student profile, switch between children.

**Staff modules:** overview, student register with search, mark attendance by class and date, fee collection (overdue list, record counter payment), marks entry with validation, publish notices (they appear on the website and the parent portal), staff directory, leave balance, apply for leave, approve or reject leave.

### Demo logins (sample data only)

| Role | User ID | Password |
| --- | --- | --- |
| Parent | `DPSV1001` | `demo123` |
| Student | `S-24017` | `demo123` |
| Staff | `T-0042` | `demo123` |

## Publish on GitHub Pages

The workflow in `.github/workflows/pages.yml` publishes the site on every push to `main`. All links are relative, so it works at `https://<user>.github.io/dpsv/`.

1. Merge this pull request into `main`.
2. In the repository, open **Settings → Pages**. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open the **Actions** tab and wait for **Deploy to GitHub Pages** to finish (re-run it once if it ran before step 2).
4. The site is live at **https://imjarvissingh.github.io/dpsv/** and the portal at **https://imjarvissingh.github.io/dpsv/portal/**.

GitHub Pages on a private repository needs a paid GitHub plan (Pro, Team or Enterprise). On a free plan, make the repository public first.

### Custom domain (for example `www.dpsvaranasi.example`)

1. Add a file named `CNAME` at the repository root containing only the domain, e.g. `www.dpsvaranasi.example`. The workflow copies it into the site.
2. At your domain registrar, add a DNS record: `CNAME` for `www` pointing to `imjarvissingh.github.io`. For the bare domain, add `A` records to `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153`.
3. In **Settings → Pages**, enter the same domain under **Custom domain** and tick **Enforce HTTPS** once the certificate is issued (can take up to a day).

### What is safe to publish now

- **Safe:** the public school website (once the placeholders are replaced with real school details and photos).
- **Not safe for real data:** the ERP portal. GitHub Pages only serves static files, so:
  - the demo logins are written in the page and the code, so anyone can sign in, including as staff;
  - all data is kept in each visitor's own browser and is never shared, backed up or protected;
  - "Pay now" and the enquiry form do nothing real.

Do not put real student, parent, staff or fee information into the portal until it is connected to a proper backend (see below). Until then, either keep the portal as a clearly marked demo (a banner says so on every portal page) or remove the `portal/` link from the website.

## This is a demo, not yet a live ERP

All data lives in `js/portal-data.js` and is saved in the browser's local storage, so changes stay on that one browser. Before real parents and staff use it, it needs a backend:

1. A server and database (students, staff, attendance, fees, marks, notices, leave).
2. Real authentication with hashed passwords, password reset and per-role permissions enforced on the server.
3. A payment gateway (Razorpay, PayU or similar) for fees.
4. An endpoint or email service for the admission enquiry form.

Every screen talks only to `window.PortalAPI` in `js/portal-data.js`. Swap those functions for API calls and the screens keep working.

## Placeholders to replace

- Crest: `assets/crest.svg` is a stand-in. Use the school's official logo.
- Phone, email, address, CBSE affiliation number, school code, store links, social links.
- Statistics on the home page (students, staff, campus size, pass rate).
- Principal's name and message, campus and gallery photos, map embed.
- Fee amounts, staff names, notices and all student records are sample data.

## How it was made

`replica/recon.md` explains how the three reference tools were used and what was studied from edunexttech.com.
