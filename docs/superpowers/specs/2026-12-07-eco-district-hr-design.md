# Eco District HR Platform: Design

Date: 7 Dec 2026 · Status: draft for owner approval
Clickable mockup: https://claude.ai/artifact/KSZJyD1LgMwF8AhK1KY8E9

## 1. Why
ZD Resources runs 4 Eco District outlets with 6 staff who rotate between outlet pairs. Rosters, attendance, OT, daily sales incentives and payslips are kept today in several Google Sheets and WhatsApp groups, and clock-in happens in MySyarikat. The owner wants one place that:
- staff use on their phone every day (clock in/out, see their shift, see today's target, do the checklist, send the closing report, apply for leave, see payslips), and
- management uses to run the business (live who's on duty, sales vs target, roster, approvals, payroll).

It must be **fast, easy and familiar** (it follows the current sheet concepts) and it must **cost RM0 a month**.

## 2. Goals, non-goals, anti-goals
**Goals**
- Staff app (installable web app, Malay) and management dashboard (same app, manager role).
- Roster grid like the current sheet (A/B/F/OFF/AL/MC/EL/UPL, outlet tag per shift, split shifts), editable in the app, published to staff.
- GPS + selfie clock in/out, with OT calculated automatically.
- Sales pulled automatically from StoreHub. Daily incentives and monthly target progress calculated automatically.
- Opening/closing checklist and closing report (cash, QR, TRX, pending deposit, POS slip photo) in the app.
- Leave requests with manager approval.
- Monthly payroll using today's formula, PDF payslips, and a monthly attendance summary export in the same layout as today's sheet.

**Non-goals (for now)**: EPF/SOCSO/EIS/PCB; native store apps; recruitment, performance reviews, documents and the other modules from the original template README; inventory/stock.

**Anti-goals**: a laggy app; staff able to see other staff's pay, IC or bank details; StoreHub tokens anywhere in the browser.

## 3. Approaches considered
| Approach | Trade-off | Decision |
|---|---|---|
| A. Installable web app (PWA): Angular 20 + Supabase free + Cloudflare Pages | RM0, one app for staff and managers, instant updates, GPS/camera work in the browser | **Chosen** |
| B. Native Android/iOS app | Slightly smoother, but USD 25 + USD 99/yr and store review on each update | Rejected: cost and slower updates for 6 users |
| C. No-code on Google Sheets (AppSheet/Glide) or Jet Admin | Quick start, but per-user or credit fees, slow on Sheets, code locked in | Rejected: cost and lag |

The template repo has no source code (README only), so the app is built from scratch with the stack the README names: Angular 20, Signals, standalone components, Reactive Forms, Bootstrap 5, SCSS.

## 4. Business facts (from the owner and the current sheets)
**Outlets and groups**
| Group | Outlet | Roster tag | StoreHub account |
|---|---|---|---|
| Kangar | Kangar 1 – Eco District | ECO | shared Kangar account (two stores) |
| Kangar | Kangar 2 – Cloud District | HUB | shared Kangar account |
| BL + BM | Eco District Bayan Lepas | BL | own account |
| BL + BM | Eco District Bukit Mertajam | BM | own account |

**Staff (6):** Kangar group: Farhan (Paan, supervisor), Roshidi, Syazemir. BL+BM group: Safwan, Firdaus (supervisor), Jaswani. Basic pay and allowance come from the STAFF LIST sheet.

**Shifts**
| Outlet | A (opening) | B (closing) | F (full) |
|---|---|---|---|
| Kangar 1 & 2 | 10:30 AM – 6:30 PM | 3:30 PM – 11:30 PM | 10:30 AM – 11:30 PM |
| Bayan Lepas | 10:30 AM – 6:30 PM | 4:00 PM – 12:00 AM | 10:30 AM – 12:00 AM |
| Bukit Mertajam | 10:30 AM – 6:30 PM | 3:00 PM – 11:00 PM | 10:30 AM – 11:00 PM |
A split day, such as "F (ECO/HUB)", is one shift with two outlets in order. Shift times are stored per outlet and editable in Settings.

**Pay rules (unchanged from today)**
- A normal day is 8 hours including a 1-hour break. **OT hours = (clock-out − clock-in) − 8 h**, floored at 0, rounded to 0.1 h. The manager can adjust it.
- OT rate = basic ÷ 26 ÷ 8 × 1.5 (Nov check: RM2,000 → RM14.42/h).
- Gross = basic + OT + commission + allowance + claim/incentive. Deductions (for example an advance) are listed separately, and nett = gross − deductions.
- Commission = the sum of daily incentives for the month, plus any manual commission the manager adds.
- Daily incentive: per group per day, the group's StoreHub sales total is checked against the group's tiers. When a tier is hit, every staff with a working shift (A/B/F) in that group that day earns the amount. Kangar tiers: RM2,400 → RM20 each, RM2,800 → RM35 each. BL+BM tiers: **owner to provide** (editable in Settings).
- Monthly sales target per group: **owner to provide** (editable in Settings). The daily target shown to staff = (monthly target − month to date) ÷ days left.
- Working on a public holiday or rest day is tracked as today (RPH days credited). Any extra pay for it is out of scope until the owner says otherwise.

## 5. What gets built
### Staff app (phone, Malay)
- **Utama:** today's shift and outlet; Clock In / Clock Out (GPS must be within [100 m] of the outlet, plus a front-camera selfie); group sales today vs tier ("RM550 lagi untuk RM20"); month to date vs target; the opening checklist (closing checklist after 30 min before shift end).
- **Roster:** my month, with week view; request a shift swap (goes to the manager).
- **Jualan:** closing report (cash, QR, TRX, pending deposit, POS slip photo). The sales total is shown from StoreHub, not typed. A mismatch with cash + QR is flagged to the manager.
- **Saya:** payslips (PDF), leave balance, apply for leave (AL/MC/EL/UPL, MC with photo), my OT this month.

### Management dashboard (laptop or phone, English)
- **Overview:** sales today per group vs tier, MTD vs target, on duty now, late or missing clock-ins, checklist status per outlet, approvals waiting.
- **Roster:** month grid in the same colours as the sheet; click a cell to set the shift and outlet(s); "Auto-fill fair rotation" (balances F/A/B, OFF days and outlets across the 3 staff in each group); "Publish to staff".
- **Attendance:** daily log with selfie and map; manual fixes with a reason; monthly attendance summary export in the current sheet layout (Excel).
- **Sales & targets:** daily sales per outlet from StoreHub, incentives earned, tiers and targets.
- **Payroll:** monthly run (draft → finalise), adjustments (claims, advances, manual commission), PDF payslips, bank list.
- **Leave & checklists:** approvals, checklist history with photos.
- **Staff & settings:** staff records (IC and bank visible to the owner only), outlets (GPS pin, radius, shift times), tiers, targets, checklist items.

### Roles
- **Owner/manager:** everything.
- **Supervisor (Paan, Firdaus):** see their group's live board, roster and checklists, and propose roster changes. No pay data.
- **Staff:** only their own data plus their group's sales and targets.
Enforced by Supabase row-level security, not only by hiding screens.

## 6. Technical design
- **Frontend:** Angular 20 standalone + Signals, Bootstrap 5 + SCSS, @angular/pwa (installable, offline shell). Lazy-loaded routes, a separate small bundle for the staff app, OnPush everywhere. Target: first load under 2 s on 4G, no spinners on tab switches.
- **Backend:** Supabase free plan. Postgres with RLS, Auth, Storage (selfies, POS slips, MC photos; images compressed on the phone to about 150 KB), Realtime for the live board, Edge Functions for StoreHub and payslip PDFs, pg_cron for schedules.
- **Login:** staff use phone number + 6-digit PIN (mapped to a Supabase user, with rate limiting and lock after 5 wrong tries; the manager resets PINs). Managers use email + password.
- **StoreHub sync:** an Edge Function runs every 10 minutes during opening hours and once after closing. It calls StoreHub transactions for each of the 3 accounts with Basic auth and stores daily totals per store. Tokens live only in Supabase secrets.
- **Hosting:** Cloudflare Pages (free), deployed from the GitHub repo. The custom domain is optional (about RM50 a year).
- **Main tables:** outlets, outlet_groups (tiers, monthly targets), staff, shift_templates, roster_entries, attendance, sales_daily, closing_reports, checklist_items, checklist_submissions, leave_requests, payroll_runs, payslip_lines, adjustments.
- **Seed data:** 4 outlets, 2 groups, 6 staff, the December 2026 roster from the current sheet.

## 7. Build order
1. Project setup, login and roles, staff and outlets, settings.
2. Roster (grid, auto-fill, publish) plus the staff roster view.
3. Clock in/out with GPS + selfie, OT calculation, live board.
4. StoreHub sync, sales and targets, daily incentives.
5. Checklists, closing report, leave.
6. Payroll, payslip PDF, monthly attendance summary export.
7. Deploy, owner walkthrough, staff onboarding.
Each step is usable on its own and is shown to the owner before the next.

## 8. Still open (owner)
- Monthly sales target per group, and the BL+BM incentive tiers.
- AL entitlement per staff (days per year).
- GPS pin for each outlet (the owner sends a Google Maps link, or a manager sets it in the app on first clock-in).
- Whether supervisors can edit the roster directly or only propose changes (default: propose).

## 9. Builder's calls (owner can override)
- Dashboard in English, staff app in Malay.
- GPS radius 100 m. Late = more than 5 minutes after shift start.
- The closing checklist unlocks 30 minutes before shift end.
- PH work gives an RPH day, with no extra pay.
