-- PIN lockout: 5 wrong PINs lock the staff account. A locked account can still
-- authenticate with Supabase, but every helper returns null, so RLS shows it nothing.

create or replace function public.my_staff_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.staff where user_id = auth.uid() and active and not locked
$$;
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.staff where user_id = auth.uid() and active and not locked
$$;
create or replace function public.my_group() returns text
language sql stable security definer set search_path = public as $$
  select group_code from public.staff where user_id = auth.uid() and active and not locked
$$;

/** Called by the login page after a wrong PIN. Returns tries left (0 = locked). */
create or replace function public.register_failed_pin(p_phone text) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare left_tries integer;
begin
  update public.staff
     set failed_pin = failed_pin + 1,
         locked = locked or failed_pin + 1 >= 5
   where phone = p_phone and role <> 'owner'
  returning greatest(0, 5 - failed_pin) into left_tries;
  return coalesce(left_tries, 5);
end $$;

create or replace function public.pin_locked(p_phone text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select locked from public.staff where phone = p_phone), false)
$$;

/** Called after a successful sign-in. */
create or replace function public.reset_failed_pin() returns void
language sql volatile security definer set search_path = public as $$
  update public.staff set failed_pin = 0 where user_id = auth.uid() and not locked
$$;

grant usage on schema public to anon;
grant execute on function public.register_failed_pin(text), public.pin_locked(text) to anon, authenticated;
grant execute on function public.reset_failed_pin() to authenticated;
