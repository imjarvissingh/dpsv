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
- **Pro plan (recommended before real use):** daily backups kept for 7 days, restorable from **Database → Backups** in the Supabase dashboard. Point-in-time recovery can be added if the school wants to restore to any minute.

## 3. Full database dump (monthly, by whoever looks after IT)

On a computer with the Supabase CLI or PostgreSQL 15+ tools:

```sh
# connection string: Supabase dashboard → Connect → Session pooler (keep it secret)
pg_dump "postgresql://postgres.PROJECT:PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres" \
  --schema=public --no-owner --format=custom --file=dpsv-$(date +%F).dump
```

This includes the database structure and access rules as well as the data. Store it like the weekly file.

Sign-in accounts live in Supabase Auth, not in the `public` schema. If the whole project is lost, accounts are recreated with **Bulk import → Sign-in accounts** from the `profiles` table in a backup (everyone then gets a new first password).

## Restoring

- **One wrong record:** the **Audit log** shows the value before the change; correct it on the matching screen.
- **A bad import:** re-import the corrected file (imports update existing records rather than duplicating them), or fix rows from the audit log.
- **Several tables:** convert the needed tables from the JSON backup to CSV and use **Bulk import**, which validates every row and supports a dry run.
- **Everything:** create a new Supabase project, run `supabase/schema.sql` then `supabase/production.sql`, deploy the `admin-accounts` function, restore the `pg_dump` file with `pg_restore --data-only`, and recreate sign-ins.

Test a restore into a scratch Supabase project once a term so the steps are known to work.
