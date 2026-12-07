# Eco District HR: Clock-in & Attendance Implementation Plan (build step 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Staff clock in/out with GPS + selfie; OT is calculated from actual times; managers see a live on-duty board and can correct records.

**Architecture:** Distance check runs twice: in the browser (instant feedback) and in a `security definer` SQL function `clock(...)` that is the only way to write attendance (staff cannot insert rows directly). Selfies go to a private Storage bucket `selfies/<staff_id>/<date>-in.jpg`, compressed in the browser. Live board subscribes to Realtime on `attendance`.

**Spec:** `docs/superpowers/specs/2026-12-07-eco-district-hr-design.md` §4 (pay rules), §5 (Utama, Attendance), §9 (radius 100 m, late > 5 min).

## Global Constraints
- OT = max(0, (clock_out − clock_in) − 8 h), 0.1 h; manager may override with a reason.
- Late = clock-in more than 5 minutes after the rostered shift start of the first outlet.
- GPS must be within the outlet's `radius_m`; an outlet with no pin set accepts any location but flags `no_pin`.
- One attendance row per staff per date (KL date of clock-in). Clock-out allowed until 6:00 next day.

## Review Focus
- Clock-out after midnight (BL closes 24:00) must close the row of the day the shift started → SQL test.
- Clock-in twice must not create a second row → SQL test.
- Staff must not be able to insert/update attendance directly or read another staff's selfie path → SQL test.
- GPS accuracy worse than 150 m should be refused with a "try again outside" message → unit test.
- Split shift: clock-in at the second outlet (e.g. ECO when roster says HUB/ECO) is allowed → SQL test.

### Task 1: geo + attendance rules (pure)
Files: `app/src/app/core/rules/geo.ts`, `attendance.ts` (+specs).
Produces: `distanceM(a,b): number` (haversine), `checkLocation(pos:{lat,lng,accuracy}, outlet:{lat,lng,radius_m}): {ok:boolean; reason?:'far'|'accuracy'|'no_pin'; distance?:number}`, `lateMinutes(clockIn: Date, shiftStart: 'HH:mm', date: string): number`.
Tests: distance Kangar→Bayan Lepas ≈ 120–140 km; 50 m inside 100 m radius ok; 180 m → far; accuracy 200 → accuracy; no pin → ok with reason no_pin; late 10:36 vs 10:30 = 6, 10:33 = 0 (within grace counts as 0 late? no: lateMinutes returns raw minutes, `isLate` = > 5).

### Task 2: SQL `attendance` table, `clock()` RPC, storage bucket, RLS
Files: `supabase/migrations/0003_attendance.sql`, extend `supabase/tests/rls.test.sh`.
Table `attendance(staff_id, date, outlet, clock_in, clock_out, in_lat, in_lng, in_dist_m, out_lat, out_lng, selfie_in, selfie_out, late_min, ot_hours, ot_override, override_reason, flags text[])`, PK (staff_id,date).
`clock(p_kind text 'in'|'out', p_outlet text, p_lat, p_lng, p_accuracy, p_selfie text) returns attendance` — validates rostered outlet (any of today's outlets; if no roster row, allowed with flag `unrostered`), distance (server haversine), computes late and OT.
Tests: in/out roundtrip ot; double in rejected; out after midnight closes previous day; staff direct insert denied; staff sees own rows only; supervisor sees group; owner all.

### Task 3: Staff clock UI
Files: `features/staff/clock.service.ts` (geolocation, camera capture + canvas compress to ≤ 1024 px JPEG q 0.6, upload, RPC), update `home.page.ts`.

### Task 4: Manager attendance page + live board
Files: `features/manager/attendance.page.ts` (day picker, table with times, late, OT, selfie thumbnails via signed URLs, override OT with reason), overview live section with Realtime.
