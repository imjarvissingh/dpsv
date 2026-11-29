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
