#!/usr/bin/env bash
# Runs migrations + RLS assertions on a throwaway local Postgres database.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
DB="eco_hr_test_$$"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 -h "${PGHOST:-/var/run/postgresql}" -U "${PGUSER:-$(whoami)}")
"${PSQL[@]}" -d postgres -c "create database $DB" >/dev/null
trap '"${PSQL[@]}" -d postgres -c "drop database if exists $DB" >/dev/null' EXIT
run() { "${PSQL[@]}" -d "$DB" "$@"; }
run -f "$DIR/tests/auth_stub.sql" >/dev/null
for f in "$DIR"/migrations/*.sql; do run -f "$f" >/dev/null; done
run -f "$DIR/seed.sql" >/dev/null
run -f "$DIR/tests/test_seed.sql" >/dev/null

fail=0
# as <user-uuid-suffix> <sql> <expected>
check() {
  local who="$1" sql="$2" want="$3" got
  got=$(run -t -A -c "set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000$who'; $sql" 2>&1 | tail -1 || true)
  if [[ "$got" == "$want" ]]; then echo "ok   [$who] $sql"; else echo "FAIL [$who] $sql => '$got' (want '$want')"; fail=1; fi
}
# staff1
check a3 "select count(*) from staff_private" 1
check a3 "select count(*) from staff_private where staff_id <> my_staff_id()" 0
check a3 "select count(*) from roster_entries where date='2026-12-08'" 0
check a3 "select count(*) from roster_entries" 2
check a3 "select array_to_string(outlets, ',') from roster_entries where staff_id=my_staff_id() and date='2026-12-07'" "HUB,ECO"
check a3 "with u as (update roster_entries set code='OFF' returning 1) select count(*) from u" 0
check a3 "select my_role()" staff
check a3 "select count(*) from outlets" 4
# supervisor
check a2 "select count(*) from staff_private where staff_id <> my_staff_id()" 0
check a2 "select count(*) from roster_entries" 3
# other group staff cannot see KGR roster
check a5 "select count(*) from roster_entries" 1
# owner
check a1 "select count(*) from staff_private" 4
check a1 "select count(*) from roster_entries" 4
check a1 "with u as (update roster_entries set published=true where date='2026-12-08' returning 1) select count(*) from u" 1
# anon sees nothing
got=$(run -t -A -c "set role anon; select count(*) from staff" 2>&1 | tail -1 || true)
[[ "$got" == "0" || "$got" == *"permission denied"* ]] && echo "ok   [anon] staff hidden" || { echo "FAIL [anon] staff => $got"; fail=1; }
exit $fail
