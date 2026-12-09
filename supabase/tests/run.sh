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
