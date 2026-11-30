# Backups and restoring

The portal holds children's personal data and the school's fee records. Losing it, or a copy leaking, is serious. Follow all three layers below.

## 1. Weekly download by the office (works on every plan)

1. Sign in as an administrator and open **Audit log & backup**.
2. Press **Download full backup**. You get `dpsv-backup-YYYY-MM-DD.json` with every table.
3. Store it on an encrypted drive or an encrypted, access-controlled school cloud folder. Never in email, WhatsApp or a personal phone.
4. Keep the last 8 weekly files and the backup from the end of each term; delete older ones.

Take an extra backup **before every bulk import** and before the start of each session.

Single tables can also be downloaded as CSV (opens in Excel), for example to hand the fee register to the accountant.

## 2. Supabase's own backups

- **Free plan:** no automatic backups you can restore yourself. Rely on layer 1 and layer 3, or upgrade.
- **Pro plan (recommended before real use):** daily backups kept for 7 days, restorable from **Database → Backups** in the Supabase dashboard. Point-in-time recovery can be added if the school wants to restore to any minute. A dashboard backup includes Auth identities (`auth.users`) as well as the school tables.

## 3. Full database dump (monthly, by whoever looks after IT)

On a computer with the Supabase CLI or PostgreSQL 15+ tools. Use the **direct** database connection (port 5432), not the transaction pooler, so `auth` can be dumped.

```sh
# connection string: Supabase dashboard → Connect → Direct connection (keep it secret)
STAMP=$(date +%F)

# Auth identities first: profiles.id is the same UUID as auth.users.id.
# Without this file, school rows cannot be loaded into a new project.
pg_dump "$DATABASE_URL" \
  --schema=auth --data-only --no-owner --format=custom \
  --file=dpsv-auth-$STAMP.dump

# School tables (structure and data, including access rules).
pg_dump "$DATABASE_URL" \
  --schema=public --no-owner --format=custom \
  --file=dpsv-public-$STAMP.dump
```

Store both files together, like the weekly file. A public-only dump is not enough to rebuild sign-in.

## Restoring

- **One wrong record:** the **Audit log** shows the value before the change; correct it on the matching screen.
- **A bad import:** re-import the corrected file (imports update existing records rather than duplicating them), or fix rows from the audit log.
- **Several tables:** convert the needed tables from the JSON backup to CSV and use **Bulk import**, which validates every row and supports a dry run. Bulk import can restore `classes`, `students`, `guardians`, `staff`, `attendance`, `fees`, `marks`, `holidays`, `timetable`, and sign-in **accounts**. It cannot restore `payments`, `enquiries`, `notices`, `homework`, `homework_status`, `staff_classes`, `leave_requests`, `import_batches`, or the audit log — use the JSON or `pg_dump` files for those.
- **Everything (tested procedure):** the Auth identities must be in place *before* any `profiles` row (and therefore before students, guardians, fees, and the rest) is loaded. Recreating sign-ins afterwards cannot reconnect rows that were rejected because the Auth UUID was missing.

  1. Create a new Supabase project and wait until it has finished initialising (so its `auth` schema exists).
  2. Run `supabase/schema.sql`, then `supabase/production.sql`.
  3. Deploy the `admin-accounts`, `payments` and `payments-webhook` Edge Functions, and set `ALLOWED_ORIGIN` / `SITE_URL` (and `ACCOUNT_EMAIL_DOMAIN` on `admin-accounts` if you use a custom sign-in domain).
  4. Restore Auth data into the new project, keeping the original user UUIDs:

     ```sh
     pg_restore --data-only --no-owner --disable-triggers -d "$NEW_DATABASE_URL" dpsv-auth-YYYY-MM-DD.dump
     ```

     If this step reports missing tables, dump and restore the full `auth` schema from a scratch test first; do not skip it and load `public` anyway.
  5. Then restore the school data:

     ```sh
     pg_restore --data-only --no-owner --disable-triggers -d "$NEW_DATABASE_URL" dpsv-public-YYYY-MM-DD.dump
     ```

  6. Only if the Auth dump is unavailable: recreate sign-ins with **Bulk import → Sign-in accounts** from the `profiles` table in the JSON backup. Everyone then gets a **new** first password, and student or staff rows must be re-linked (the import of accounts will attach `students.profile_id` / `staff` where the User ID matches).
  7. Test a restore into a scratch Supabase project once a term so the steps are known to work. Confirm a parent, a student and an administrator can sign in, and that a known fee receipt and attendance row are present.
