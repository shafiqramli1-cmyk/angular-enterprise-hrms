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
# PIN lockout: 5 wrong PINs locks the account and removes data access
for i in 1 2 3 4; do run -t -A -c "set role anon; select register_failed_pin('60100000004')" >/dev/null; done
check a4 "select my_role()" staff
got=$(run -t -A -c "set role anon; select register_failed_pin('60100000004')" | tail -1)
[[ "$got" == "0" ]] && echo "ok   [anon] 5th wrong PIN leaves 0 tries" || { echo "FAIL [anon] remaining => $got"; fail=1; }
check a4 "select coalesce(my_role(), 'none')" none
check a4 "select count(*) from roster_entries" 0
got=$(run -t -A -c "set role anon; select pin_locked('60100000004')" | tail -1)
[[ "$got" == "t" ]] && echo "ok   [anon] pin_locked true" || { echo "FAIL [anon] pin_locked => $got"; fail=1; }
check a3 "select reset_failed_pin()" ""
check a1 "with u as (update staff set locked=false, failed_pin=0 where phone='60100000004' returning 1) select count(*) from u" 1
check a4 "select my_role()" staff
# ---- attendance / clock() ----
run -q -c "update outlets set lat=6.4414, lng=100.1986 where code in ('ECO','HUB'); update roster_entries set published=true;" >/dev/null
as3() { run -t -A -c "set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a3'; set app.now = '$1'; $2" 2>&1 | grep -v "^CONTEXT" | tail -1; }
expect() { if [[ "$2" == *"$3"* ]]; then echo "ok   $1"; else echo "FAIL $1 => '$2' (want '$3')"; fail=1; fi; }
expect "clock in 10:36 at HUB (split HUB/ECO), 6 min late" "$(as3 '2026-12-07 10:36+08' "select late_min from clock('in','HUB',6.4415,100.1986,20,'s/in.jpg')")" "6"
expect "second clock-in refused" "$(as3 '2026-12-07 10:40+08' "select late_min from clock('in','HUB',6.4415,100.1986,20,null)")" "already clocked in"
expect "clock in from far away refused" "$(as3 '2026-12-08 15:30+08' "select 1 from clock('in','HUB',5.2945,100.2593,20,null)")" "too far"
expect "weak GPS refused" "$(as3 '2026-12-08 15:30+08' "select 1 from clock('in','HUB',6.4414,100.1986,400,null)")" "GPS"
expect "clock out after midnight closes the 7 Dec row with OT 5.5" "$(as3 '2026-12-08 00:06+08' "select date || ' ' || ot_hours from clock('out','ECO',6.4414,100.1986,15,null)")" "2026-12-07 5.5"
expect "staff cannot insert attendance directly" "$(as3 '2026-12-09 10:00+08' "insert into attendance(staff_id,date,outlet,clock_in) values (my_staff_id(),'2026-12-09','ECO',now()) returning 1")" "denied"
expect "unrostered day is flagged" "$(as3 '2026-12-09 10:30+08' "select array_to_string(flags, ',') from clock('in','ECO',6.4414,100.1986,15,null)")" "unrostered"
expect "staff sees only own attendance" "$(as3 '2026-12-09 12:00+08' "select count(*) from attendance where staff_id <> my_staff_id()")" "0"
check a1 "select count(*) from attendance" 2
check a5 "select count(*) from attendance" 0
check a2 "select count(*) from attendance" 2
expect "staff can upload a selfie only into own folder" "$(as3 '2026-12-09 12:00+08' "insert into storage.objects(bucket_id,name) values ('selfies', '10000000-0000-0000-0000-000000000004/x.jpg') returning 1")" "row-level security"
# anon sees nothing
got=$(run -t -A -c "set role anon; select count(*) from staff" 2>&1 | tail -1 || true)
[[ "$got" == "0" || "$got" == *"permission denied"* ]] && echo "ok   [anon] staff hidden" || { echo "FAIL [anon] staff => $got"; fail=1; }
exit $fail
