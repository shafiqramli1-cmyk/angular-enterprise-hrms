# Setting up Eco District HR (free plans)

Everything below runs on free plans: Supabase (database, login, storage) and Cloudflare Pages (website).
Allow about 30 minutes. You only do this once.

## 1. Create the Supabase project
1. Sign up at https://supabase.com (no credit card) and create a project. Region: **Southeast Asia (Singapore)**.
2. Save the database password somewhere safe.
3. **Authentication → Sign In / Providers → Email:** turn **Confirm email** OFF (staff log in with phone + PIN, there is no inbox).

## 2. Create the tables
In **SQL Editor → New query**, paste and run each file in this order:
1. `supabase/migrations/0001_core.sql`
2. `supabase/migrations/0002_pin_lockout.sql`
3. `supabase/migrations/0003_attendance.sql` (clock-in, selfie storage)
4. `supabase/seed.sql` (outlets, groups, Kangar incentive tiers)
5. The private staff file you were given (`private-seed.sql`: your 6 staff and the December roster). It is **not** in this repository on purpose.

## 3. Your owner login
1. **Authentication → Users → Add user → Create new user**: your email + a strong password, tick *Auto confirm*.
2. In **SQL Editor** run (put your email and phone in):
```sql
insert into public.staff (user_id, full_name, short_name, phone, role, position)
select id, 'YOUR FULL NAME', 'Boss', '60XXXXXXXXX', 'owner', 'Owner'
from auth.users where email = 'you@example.com';
```

## 4. The staff login function
1. **Edge Functions → Deploy a new function → Via Editor**, name it `admin-staff`.
2. Paste `supabase/functions/admin-staff/index.ts` and deploy.
   (Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to it automatically. Never put the service-role key anywhere else.)

## 5. Connect the app to your project
1. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
2. Put them in `app/src/environments/environment.ts` (`supabaseUrl`, `supabaseAnonKey`) and commit. The anon key is safe to publish: the row-level security rules protect the data.

## 6. Put the website online (Cloudflare Pages)
1. Sign up at https://dash.cloudflare.com → **Workers & Pages → Create → Pages → Connect to Git**, pick this repository.
2. Build settings:
   - Build command: `cd app && npm ci && npx ng build`
   - Build output directory: `app/dist/app/browser`
   - Environment variable: `NODE_VERSION` = `22`
3. Deploy. Your address will look like `eco-district-hr.pages.dev`.

## 7. Give staff their logins
1. Sign in at your address with your email (tap *Manager? Sign in with email*).
2. **Staff → Edit** each person → type a 6-digit PIN → **Set PIN & unlock**. Tell them the PIN in person.
3. Staff open the address on their phone, log in with phone number + PIN, then **Add to Home Screen** (Chrome menu ⋮ → *Add to Home screen*; iPhone Safari → Share → *Add to Home Screen*).

## Later: StoreHub
When the StoreHub sync is built (step 4), you will add the StoreHub tokens under **Edge Functions → Secrets**. Ask StoreHub Care for fresh tokens first; the ones shared in chat should be replaced.

## Outlet GPS pins (for clock-in)
In the app: **Outlets** → paste each outlet's Google Maps link (open the place in Google Maps on a computer and copy the long address-bar link) → **Save**. Until a pin is set, clock-in works anywhere and is marked "Outlet has no GPS pin".
