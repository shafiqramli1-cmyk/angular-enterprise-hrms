# Eco District HR: Foundation + Roster Implementation Plan (build steps 1–2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deployable Angular 20 PWA with Supabase schema, login by role, staff/outlet/settings management, and the roster (manager grid with auto-fill and publish, staff week view).

**Architecture:** Angular 20 standalone + Signals app in `app/`, with all pay/OT/roster rules as pure TypeScript in `app/src/app/core/rules/` (unit-tested with Vitest, no Angular). Supabase Postgres schema and RLS live in `supabase/migrations/` and are tested against local Postgres 16 with a stubbed `auth` schema. Data access goes through one `SupabaseService` plus small per-feature stores (signals).

**Tech Stack:** Angular 20.3 (v20-lts), @angular/pwa, Bootstrap 5.3 + SCSS, @supabase/supabase-js 2, Vitest, Postgres 16 (tests), Cloudflare Pages (deploy).

**Spec:** `docs/superpowers/specs/2026-12-07-eco-district-hr-design.md`

## Global Constraints
- Running cost RM0: Supabase free plan, Cloudflare Pages free; no paid services, no SMS.
- No secret (StoreHub token, Supabase service-role key) in frontend code or the repo; frontend uses only the Supabase anon key via `environment.ts`.
- Staff UI copy in Malay; manager dashboard copy in English.
- Shift codes exactly: `A`, `B`, `F`, `OFF`, `AL`, `MC`, `EL`, `UPL`, `PH`, `RPH`. Working codes: `A`, `B`, `F`.
- Outlet codes exactly: `ECO` (Kangar 1 – Eco District), `HUB` (Kangar 2 – Cloud District), `BL` (Eco District Bayan Lepas), `BM` (Eco District Bukit Mertajam). Groups: `KGR` (ECO+HUB), `PNG` (BL+BM).
- Shift times (stored per outlet, editable): A 10:30–18:30 everywhere; B ECO/HUB 15:30–23:30, BL 16:00–24:00, BM 15:00–23:00; F = A start to B end.
- Roles: `owner`, `supervisor`, `staff`. Staff must never read another staff's `basic`, `allowance`, `ic_no`, `bank_*` (enforced by RLS/views, not UI).
- Timezone Asia/Kuala_Lumpur for all date logic.
- Shift colours (from mockup): A `#DCEBFF/#1E4F8F`, B `#FFE7CC/#7A4200`, F `#DDF3E4/#14633A`, OFF `#ECECEC/#444`, leave `#FBE0E0/#9B2C2C`; accent `#17804A`, ink `#16201A`, ground `#F4F6F3`.

## Review Focus
- A B shift ending at midnight (BL 16:00–24:00) must not produce a negative or next-day-broken duration → test in Task 2 (`shiftDuration('BL','B') === 8`).
- A split shift with two outlets (`F` at `HUB` then `ECO`) must round-trip through save/load and show both tags → test in Task 4 (`outlets` array order kept).
- A staff member querying `staff_private` or another staff's row must get zero rows → RLS test in Task 3.
- Auto-fill must never leave an outlet without an A and a B (or an F) on a day when the group has enough working staff, and never give one person more than 6 working days in a row → test in Task 2.
- PIN login: 5 wrong PINs locks the account; a phone number entered as `013-570 6570` or `+60135706570` maps to the same user → test in Task 5 (`normalizePhone`).

---

### Task 1: Scaffold app, tooling and theme

**Files:**
- Create: `app/` via `npx @angular/cli@20 new app --style=scss --routing --ssr=false --skip-git`
- Create: `app/vitest.config.ts`, `app/src/app/core/rules/.gitkeep`
- Modify: `app/angular.json` (Bootstrap SCSS in styles), `app/src/styles.scss` (theme tokens above), `app/package.json` (scripts `test:rules`: `vitest run`)
- Create: `.github/workflows/ci.yml` (npm ci, `npm run test:rules`, `ng build`)

- [ ] Step 1: Scaffold, add `bootstrap@5.3`, `@supabase/supabase-js@2`, `vitest`, run `ng add @angular/pwa --skip-confirmation`.
- [ ] Step 2: Write `app/src/app/core/rules/smoke.spec.ts` asserting `1+1===2`; run `npm run test:rules` → PASS.
- [ ] Step 3: `npx ng build` → succeeds; initial bundle < 300 kB transfer.
- [ ] Step 4: Commit `chore: scaffold Angular 20 PWA with Bootstrap and Vitest`.

### Task 2: Pure rules: shifts, OT, roster auto-fill

**Files:**
- Create: `app/src/app/core/rules/types.ts`, `shifts.ts`, `ot.ts`, `rotation.ts` (+ `*.spec.ts` each)

**Interfaces (Produces):**
- `type ShiftCode = 'A'|'B'|'F'|'OFF'|'AL'|'MC'|'EL'|'UPL'|'PH'|'RPH'`; `type OutletCode = 'ECO'|'HUB'|'BL'|'BM'`
- `interface ShiftTimes { aStart:string; aEnd:string; bStart:string; bEnd:string }` ("HH:mm", "24:00" allowed)
- `interface RosterCell { staffId:string; date:string /*YYYY-MM-DD*/; code:ShiftCode; outlets:OutletCode[] }`
- `isWorking(code): boolean`; `shiftWindow(times, code): {start:string,end:string}|null`; `shiftDuration(times, code): number` (hours)
- `otHours(clockIn: Date, clockOut: Date): number` → `max(0, hours-8)` rounded to 0.1
- `otRate(basic:number): number` → `round2(basic/26/8*1.5)`
- `autoFillWeek(input:{ staffIds:string[]; outlets:OutletCode[]; dates:string[]; locked:RosterCell[] }): RosterCell[]`

- [ ] Step 1: Tests: `shiftDuration(BL,'B')===8`, `shiftDuration(ECO,'F')===13`, `otHours(10:30,23:30)===5`, `otHours(10:30,18:00)===0`, `otRate(2000)===14.42`, `otRate(1800)===12.98`, `otRate(2300)===16.59`.
- [ ] Step 2: Rotation tests: for 3 staff × 2 outlets × 7 days with no locks → every day each outlet has (A and B) or F covering it; each staff has exactly 1 OFF in the week; no staff > 6 consecutive working days across two consecutive weeks; locked cells (e.g. `UPL`) are kept unchanged and coverage is still met by remaining staff (F instead of A+B).
- [ ] Step 3: Run → FAIL. Implement. Rotation approach: per day, rank staff by (fewest F this week, fewest days at that outlet), assign OFF days round-robin offset by staff index, then fill coverage greedily; deterministic for same input.
- [ ] Step 4: Run → PASS. Commit `feat(rules): shifts, OT and fair weekly rotation`.

### Task 3: Supabase schema, RLS and seed

**Files:**
- Create: `supabase/migrations/0001_core.sql`, `supabase/seed.sql`, `supabase/tests/auth_stub.sql`, `supabase/tests/rls.test.sh`

**Interfaces (Produces):** tables `outlet_groups(code pk, name, tiers jsonb, monthly_target numeric null)`, `outlets(code pk, group_code fk, name, lat, lng, radius_m int default 100, a_start, a_end, b_start, b_end time-as-text)`, `staff(id uuid pk = auth user id, full_name, short_name, phone unique, role, group_code, position, active)`, `staff_private(staff_id pk fk, ic_no, basic, allowance, bank_name, bank_acc, al_days)`, `roster_entries(staff_id, date, code, outlets text[], published bool, updated_by, primary key(staff_id,date))`, function `my_role() returns text`.

- [ ] Step 1: Test script: start local PG cluster, create db, load `auth_stub.sql` (schema `auth`, `auth.uid()` reading `current_setting('request.jwt.claim.sub')`, roles `authenticated`, `anon`), migrations, seed; then as staff Roshidi: `select count(*) from staff_private` = 1 (own) and `select basic from staff_private where staff_id<>me` = 0 rows; cannot update `roster_entries`; sees only `published` roster rows. As supervisor: reads group roster, cannot read others' `staff_private`. As owner: all.
- [ ] Step 2: Run → FAIL. Write migration + RLS policies + seed (4 outlets, 2 groups with KGR tiers `[{min:2400,amount:20},{min:2800,amount:35}]`, PNG tiers `[]`, 6 staff with basics from STAFF LIST, Dec 2026 Kangar roster rows from the sheet). Seed does not include IC or bank numbers (owner enters them in the app).
- [ ] Step 3: Run → PASS. Commit `feat(db): core schema, RLS, seed`.

### Task 4: Data layer and roster store

**Files:** `app/src/app/core/supabase.service.ts`, `app/src/app/core/auth.store.ts`, `app/src/app/features/roster/roster.store.ts`, `roster.mapper.ts` (+spec)
**Interfaces:** `RosterStore` signals `month()`, `cells()`, methods `load(month:string)`, `setCell(cell:RosterCell)`, `autoFill(weekStart:string)`, `publish(month:string)`; `toRow(cell)`/`fromRow(row)` mappers.
- [ ] Test `fromRow(toRow(cell))` deep-equals cell for split `['HUB','ECO']`; run FAIL → implement → PASS; commit.

### Task 5: Login (phone + PIN, email for owner) and route guards

**Files:** `app/src/app/core/phone.ts` (+spec), `features/auth/login.page.ts`, `core/role.guard.ts`
- Staff login maps phone → `<digits>@staff.ecodistrict.local` with PIN as password (Supabase email auth; email confirmation off). Lockout: Supabase auth rate limit + `staff.failed_pin` counter via RPC `register_failed_pin(phone)` locking at 5.
- [ ] Tests: `normalizePhone('013-570 6570')===normalizePhone('+60135706570')==='60135706570'`; guard sends `staff` to `/s`, `owner|supervisor` to `/m`. Implement, PASS, commit.

### Task 6: Manager shell, staff/outlet/settings pages

**Files:** `features/manager/shell.component.ts` (sidebar like mockup), `features/manager/staff.page.ts`, `outlets.page.ts`, `settings.page.ts`
- Staff page: list + edit form (Reactive Forms) incl. private fields (owner only), reset PIN. Outlets: shift times, GPS pin, radius. Settings: group tiers and monthly target.
- [ ] Build passes; manual check against seed in local `ng serve` with Supabase URL configured; commit.

### Task 7: Roster grid (manager) and roster view (staff)

**Files:** `features/manager/roster.page.ts` (+ `roster-cell.component.ts`), `features/staff/shell.component.ts` (bottom tabs Utama/Roster/Jualan/Saya), `features/staff/roster.page.ts`
- Manager grid: month by weeks, colours per Global Constraints, click cell → popover with code buttons and outlet toggles (order = click order), "Auto-fill fair rotation" (calls `autoFillWeek` for the week, keeps leave), "Publish to staff". OT column = planned OT from `shiftDuration - 8`.
- Staff roster: my published shifts for the month, week list like the mockup.
- [ ] Build passes; commit `feat(roster): manager grid and staff view`.

### Task 8: Deploy setup docs

**Files:** `docs/SETUP.md` (create Supabase project, run migrations via SQL editor, set auth settings, add anon key to `environment.ts`, connect Cloudflare Pages build `cd app && npm ci && npx ng build`, output `app/dist/app/browser`), `app/public/_redirects` (`/* /index.html 200`).
- [ ] Commit; open PR.

Later plans (steps 3–7 of the spec): clock-in/attendance, StoreHub sync + incentives, checklists/closing/leave, payroll/payslips/export, deploy + onboarding.
