-- 4 · Admin usernames (admins sign in with a username instead of an email)
-- Run in Supabase Dashboard → SQL Editor after 3.sql.

alter table public.profiles
  add column username text check (username is null or username ~ '^[a-z0-9_.]{3,30}$');

create unique index profiles_username_key on public.profiles (lower(username));

-- Only admins / the server may set usernames (customers can't claim one).
create or replace function public.guard_profile_username()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.username is distinct from old.username
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.is_admin() then
    raise exception 'Not allowed to change username';
  end if;
  return new;
end $$;

create trigger profiles_guard_username before update on public.profiles
  for each row execute function public.guard_profile_username();
