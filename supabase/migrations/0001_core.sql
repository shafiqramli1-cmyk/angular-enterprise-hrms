-- Eco District HR: core schema (outlets, staff, roster) with row-level security.
create extension if not exists pgcrypto;

create table public.outlet_groups (
  code text primary key check (code in ('KGR', 'PNG')),
  name text not null,
  -- Daily incentive tiers, ascending: [{"min": 2400, "amount": 20}, ...]
  tiers jsonb not null default '[]'::jsonb,
  monthly_target numeric(12, 2)
);

create table public.outlets (
  code text primary key check (code in ('ECO', 'HUB', 'BL', 'BM')),
  group_code text not null references public.outlet_groups (code),
  name text not null,
  lat double precision,
  lng double precision,
  radius_m integer not null default 100 check (radius_m between 20 and 2000),
  a_start text not null default '10:30',
  a_end text not null default '18:30',
  b_start text not null,
  b_end text not null,
  storehub_account text,
  storehub_store_id text
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  full_name text not null,
  short_name text not null,
  phone text not null unique check (phone ~ '^60[0-9]{8,10}$'),
  role text not null default 'staff' check (role in ('owner', 'supervisor', 'staff')),
  group_code text references public.outlet_groups (code),
  position text,
  active boolean not null default true,
  failed_pin integer not null default 0,
  locked boolean not null default false,
  created_at timestamptz not null default now()
);

-- Pay and identity details: only the owner and the staff member can read their own row.
create table public.staff_private (
  staff_id uuid primary key references public.staff (id) on delete cascade,
  ic_no text,
  basic numeric(10, 2) not null default 0,
  allowance numeric(10, 2) not null default 0,
  bank_name text,
  bank_acc text,
  al_days integer not null default 8
);

create table public.roster_entries (
  staff_id uuid not null references public.staff (id) on delete cascade,
  date date not null,
  code text not null check (code in ('A', 'B', 'F', 'OFF', 'AL', 'MC', 'EL', 'UPL', 'PH', 'RPH')),
  outlets text[] not null default '{}',
  published boolean not null default false,
  updated_by uuid references public.staff (id),
  updated_at timestamptz not null default now(),
  primary key (staff_id, date),
  check ((code in ('A', 'B', 'F')) = (cardinality(outlets) > 0)),
  check (outlets <@ array['ECO', 'HUB', 'BL', 'BM'])
);
create index roster_entries_date_idx on public.roster_entries (date);

-- Helpers (security definer so policies can look up the caller without recursion).
create or replace function public.my_staff_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.staff where user_id = auth.uid() and active
$$;
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.staff where user_id = auth.uid() and active
$$;
create or replace function public.my_group() returns text
language sql stable security definer set search_path = public as $$
  select group_code from public.staff where user_id = auth.uid() and active
$$;
create or replace function public.staff_group(p_staff uuid) returns text
language sql stable security definer set search_path = public as $$
  select group_code from public.staff where id = p_staff
$$;

alter table public.outlet_groups enable row level security;
alter table public.outlets enable row level security;
alter table public.staff enable row level security;
alter table public.staff_private enable row level security;
alter table public.roster_entries enable row level security;

grant usage on schema public to authenticated;
grant select on public.outlet_groups, public.outlets, public.staff, public.staff_private, public.roster_entries to authenticated;
grant insert, update, delete on public.outlet_groups, public.outlets, public.staff, public.staff_private, public.roster_entries to authenticated;
grant execute on function public.my_staff_id(), public.my_role(), public.my_group(), public.staff_group(uuid) to authenticated;
revoke all on all tables in schema public from anon;

-- Everyone signed in can read outlets and groups; only the owner edits them.
create policy groups_read on public.outlet_groups for select to authenticated using (my_role() is not null);
create policy groups_write on public.outlet_groups for all to authenticated using (my_role() = 'owner') with check (my_role() = 'owner');
create policy outlets_read on public.outlets for select to authenticated using (my_role() is not null);
create policy outlets_write on public.outlets for all to authenticated using (my_role() = 'owner') with check (my_role() = 'owner');

-- Staff directory (names, phone, role) is visible to colleagues; the owner manages it.
create policy staff_read on public.staff for select to authenticated using (my_role() is not null);
create policy staff_write on public.staff for all to authenticated using (my_role() = 'owner') with check (my_role() = 'owner');
-- Columns staff must never change themselves: no update policy for non-owners.

create policy private_read on public.staff_private for select to authenticated
  using (my_role() = 'owner' or staff_id = my_staff_id());
create policy private_write on public.staff_private for all to authenticated
  using (my_role() = 'owner') with check (my_role() = 'owner');

-- Roster: owner sees all; supervisor sees their group's (incl. drafts); staff see their group's published rows.
create policy roster_read on public.roster_entries for select to authenticated using (
  my_role() = 'owner'
  or (my_role() = 'supervisor' and staff_group(staff_id) = my_group())
  or (published and staff_group(staff_id) = my_group())
);
create policy roster_write on public.roster_entries for all to authenticated
  using (my_role() = 'owner') with check (my_role() = 'owner');
