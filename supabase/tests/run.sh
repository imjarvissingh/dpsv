#!/usr/bin/env bash
# Runs the access-rule tests on a throwaway local Postgres (16+). Usage: bash supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}
DATA=$(mktemp -d)
PORT=${PG_PORT:-55432}
RUN_AS=()
started=0
cleanup() {
  if [ "$started" = 1 ]; then
    "${RUN_AS[@]}" "$BIN/pg_ctl" -D "$DATA" stop -m immediate >/dev/null 2>&1 || true
  fi
  rm -rf "$DATA" || true
}
trap cleanup EXIT
if [ "$(id -u)" = 0 ]; then chown -R postgres "$DATA"; RUN_AS=(runuser -u postgres --); fi
"${RUN_AS[@]}" "$BIN/initdb" -D "$DATA" -A trust -U postgres >/dev/null
"${RUN_AS[@]}" "$BIN/pg_ctl" -D "$DATA" -o "-p $PORT -k $DATA -c listen_addresses=" -l "$DATA/log" start >/dev/null
started=1
PSQL=("$BIN/psql" -h "$DATA" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -c 'create database erp'
"${PSQL[@]}" -d erp -f supabase/tests/supabase_stub.sql
"${PSQL[@]}" -d erp -f supabase/schema.sql
"${PSQL[@]}" -d erp -f supabase/schema.sql   # re-run must be safe
"${PSQL[@]}" -d erp -f supabase/production.sql
"${PSQL[@]}" -d erp -f supabase/production.sql   # re-run must be safe
"${PSQL[@]}" -d erp -f supabase/tests/rls_test.sql
"${PSQL[@]}" -d erp -f supabase/t20_registrations.sql
"${PSQL[@]}" -d erp -f supabase/t20_registrations.sql   # re-run must be safe
"${PSQL[@]}" -d erp -f supabase/tests/t20_test.sql
"${PSQL[@]}" -d erp -f supabase/show_bookings.sql
"${PSQL[@]}" -d erp -f supabase/show_bookings.sql   # re-run must be safe
"${PSQL[@]}" -d erp -f supabase/tests/show_test.sql
"${PSQL[@]}" -d erp -f supabase/tests/show_hardening_test.sql
# the two-tier change and its way back, on a second database that has the numbered seats
"${PSQL[@]}" -c 'create database show_tiers'
T=("${PSQL[@]}" -d show_tiers)
"${T[@]}" -f supabase/tests/supabase_stub.sql
"${T[@]}" -f supabase/show_bookings.sql
"${T[@]}" -f supabase/show_seat_inventory.sql
"${T[@]}" -f supabase/show_release_unpaid_hold.sql
"${T[@]}" -c "create function public.zz_test_hash(t text) returns text language sql immutable as \$\$ select encode(sha256(convert_to(t, 'UTF8')), 'hex') \$\$"
"${T[@]}" -f supabase/tests/show_two_tiers_before.sql
snap() { "${T[@]}" -At -c "select ref,tier,quantity,amount,seat_codes,payment_status from show_bookings where ref in ('SHW-ZZPEN3','SHW-ZZREJ2','SHW-ZZGLD2','SHW-ZZDMD2') order by ref" \
  -c "select code,tier,booking_ref,venue_sale_ref from show_seats order by code" \
  -c "select ref,tier,total from show_venue_sales order by ref" \
  -c "select proname,md5(prosrc),proacl from pg_proc where pronamespace='public'::regnamespace order by 1" \
  -c "select conname,pg_get_constraintdef(oid) from pg_constraint where conrelid='public.show_seats'::regclass order by 1" \
  -c "select tgname from pg_trigger where not tgisinternal order by 1"; }
before=$(snap)
"${T[@]}" -1 -f supabase/show_two_tiers.sql
once=$(snap)
"${T[@]}" -1 -f supabase/show_two_tiers.sql   # re-run must change nothing
[ "$once" = "$(snap)" ] || { echo "show_two_tiers.sql changed something on the second run"; exit 1; }
"${T[@]}" -1 -f supabase/show_two_tiers_rollback.sql
[ "$before" = "$(snap)" ] || { echo "the rollback did not restore the old hall"; diff <(echo "$before") <(snap) || true; exit 1; }
"${T[@]}" -1 -f supabase/show_two_tiers.sql
"${T[@]}" -f supabase/tests/show_two_tiers_test.sql
"${T[@]}" -1 -f supabase/show_two_tiers_rollback.sql   # also with bookings made at the new prices
"${T[@]}" -At -c "do \$\$ begin assert (select tier||price_tier||amount from show_bookings where ref='SHW-ZZNWG2') = 'silvergold1198'; end \$\$"
"${T[@]}" -1 -f supabase/show_two_tiers.sql
"${T[@]}" -At -c "do \$\$ begin assert (select tier||coalesce(price_tier,'-')||amount from show_bookings where ref='SHW-ZZNWG2') = 'gold-1198'; end \$\$"
echo "SHOW TWO-TIER TESTS PASSED"
