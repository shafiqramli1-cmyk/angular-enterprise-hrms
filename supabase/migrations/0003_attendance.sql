-- Clock in/out. Staff can only write attendance through clock(), which checks GPS and computes lateness and OT.

create table public.attendance (
  staff_id uuid not null references public.staff (id) on delete cascade,
  date date not null,
  outlet text not null references public.outlets (code),
  shift_code text,
  clock_in timestamptz not null,
  clock_out timestamptz,
  in_lat double precision, in_lng double precision, in_dist_m integer,
  out_lat double precision, out_lng double precision, out_dist_m integer,
  selfie_in text, selfie_out text,
  late_min integer not null default 0,
  ot_hours numeric(4, 1),
  ot_override numeric(4, 1),
  override_reason text,
  flags text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (staff_id, date)
);
create index attendance_date_idx on public.attendance (date);

alter table public.attendance enable row level security;
grant select, update on public.attendance to authenticated;

create policy attendance_read on public.attendance for select to authenticated using (
  my_role() = 'owner'
  or staff_id = my_staff_id()
  or (my_role() = 'supervisor' and staff_group(staff_id) = my_group())
);
-- Only the owner corrects records (OT override, times); staff go through clock().
create policy attendance_owner_update on public.attendance for update to authenticated
  using (my_role() = 'owner') with check (my_role() = 'owner');

-- Server clock; tests may pin it with `set app.now`.
create or replace function public.app_now() returns timestamptz language sql stable as $$
  select coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now())
$$;

create or replace function public.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

create or replace function public.clock(
  p_kind text, p_outlet text, p_lat double precision, p_lng double precision,
  p_accuracy double precision, p_selfie text
) returns public.attendance
language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := my_staff_id();
  t timestamptz := app_now();
  d date := (t at time zone 'Asia/Kuala_Lumpur')::date;
  o public.outlets;
  r public.roster_entries;
  a public.attendance;
  dist double precision;
  start_hm text;
  f text[] := '{}';
begin
  if me is null then raise exception 'not signed in'; end if;
  select * into o from public.outlets where code = p_outlet;
  if not found then raise exception 'unknown outlet'; end if;
  if p_accuracy is null or p_accuracy > 150 then raise exception 'GPS signal too weak, step outside and try again'; end if;
  if o.lat is null then
    f := array_append(f, 'no_pin');
  else
    dist := distance_m(p_lat, p_lng, o.lat, o.lng);
  end if;

  if p_kind = 'in' then
    if dist is not null and dist > o.radius_m then
      raise exception 'too far from % (% m)', o.name, round(dist);
    end if;
    if exists (select 1 from public.attendance where staff_id = me and date = d) then
      raise exception 'already clocked in today';
    end if;
    select * into r from public.roster_entries where staff_id = me and date = d and published;
    if not found or r.code not in ('A', 'B', 'F') then
      f := array_append(f, 'unrostered');
    else
      if not (p_outlet = any (r.outlets)) then f := array_append(f, 'other_outlet'); end if;
      select case when r.code = 'B' then x.b_start else x.a_start end into start_hm
        from public.outlets x where x.code = r.outlets[1];
    end if;
    insert into public.attendance (staff_id, date, outlet, shift_code, clock_in, in_lat, in_lng, in_dist_m, selfie_in, late_min, flags)
    values (me, d, p_outlet, r.code, t, p_lat, p_lng, round(dist), p_selfie,
            case when start_hm is null then 0
                 else greatest(0, floor(extract(epoch from (t - ((d + start_hm::time) at time zone 'Asia/Kuala_Lumpur'))) / 60))::int end,
            f)
    returning * into a;
    return a;

  elsif p_kind = 'out' then
    select * into a from public.attendance
     where staff_id = me and clock_out is null and clock_in > t - interval '20 hours'
     order by clock_in desc limit 1;
    if not found then raise exception 'not clocked in'; end if;
    if dist is not null and dist > o.radius_m then f := array_append(f, 'out_far'); end if;
    update public.attendance
       set clock_out = t, out_lat = p_lat, out_lng = p_lng, out_dist_m = round(dist), selfie_out = p_selfie,
           ot_hours = greatest(0, round((extract(epoch from (t - clock_in)) / 3600 - 8)::numeric, 1)),
           flags = attendance.flags || f, updated_at = now()
     where staff_id = a.staff_id and date = a.date
    returning * into a;
    return a;
  end if;
  raise exception 'kind must be in or out';
end $$;
grant execute on function public.clock(text, text, double precision, double precision, double precision, text) to authenticated;

-- Selfie photos: private bucket, one folder per staff id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('selfies', 'selfies', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

create policy selfies_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'selfies' and (storage.foldername(name))[1] = my_staff_id()::text);
create policy selfies_read on storage.objects for select to authenticated using (
  bucket_id = 'selfies' and (
    my_role() = 'owner'
    or (storage.foldername(name))[1] = my_staff_id()::text
    or (my_role() = 'supervisor' and staff_group(((storage.foldername(name))[1])::uuid) = my_group())
  )
);

-- Live board: stream attendance changes (Supabase creates this publication).
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.attendance;
  end if;
end $$;
