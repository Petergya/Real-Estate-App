create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  phone text,
  avatar_url text,
  role text not null default 'buyer',
  account_status text not null default 'active',
  is_verified boolean not null default false,
  kyc_status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists email text,
  add column if not exists full_name text not null default '',
  add column if not exists phone text,
  add column if not exists avatar_url text,
  add column if not exists role text not null default 'buyer',
  add column if not exists account_status text not null default 'active',
  add column if not exists is_verified boolean not null default false,
  add column if not exists kyc_status text not null default 'pending',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

update public.profiles as profile
set email = auth_user.email
from auth.users as auth_user
where profile.id = auth_user.id
  and profile.email is distinct from auth_user.email;

alter table public.profiles
  alter column email set not null,
  alter column role set default 'buyer';

create unique index if not exists profiles_email_unique on public.profiles (email);

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('buyer', 'seller', 'agent', 'landlord', 'admin'));

alter table public.profiles drop constraint if exists profiles_account_status_check;
alter table public.profiles
  add constraint profiles_account_status_check
  check (account_status in ('active', 'suspended'));

alter table public.profiles drop constraint if exists profiles_kyc_status_check;
alter table public.profiles
  add constraint profiles_kyc_status_check
  check (kyc_status in ('pending', 'approved', 'rejected'));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and account_status = 'active'
  );
$$;

create or replace function public.handle_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'role';
begin
  insert into public.profiles (id, email, full_name, phone, avatar_url, role, is_verified)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      ''
    ),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
      nullif(new.raw_user_meta_data ->> 'picture', '')
    ),
    case
      when requested_role in ('buyer', 'seller', 'agent', 'landlord') then requested_role
      else 'buyer'
    end,
    new.email_confirmed_at is not null
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    phone = coalesce(excluded.phone, public.profiles.phone),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    is_verified = excluded.is_verified,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_or_updated on auth.users;
create trigger on_auth_user_created_or_updated
after insert or update of email, email_confirmed_at on auth.users
for each row execute function public.handle_auth_user();

create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() = old.id and not public.is_admin() then
    if new.role is distinct from old.role
      or new.email is distinct from old.email
      or new.is_verified is distinct from old.is_verified
      or new.kyc_status is distinct from old.kyc_status
      or new.account_status is distinct from old.account_status then
      raise exception 'Protected profile fields cannot be changed by the account owner.';
    end if;
  end if;

  if old.role = 'admin'
    and (new.role <> 'admin' or new.account_status <> 'active')
    and auth.uid() is not null
    and (select count(*) from public.profiles where role = 'admin' and account_status = 'active') <= 1 then
    raise exception 'The last active administrator cannot be removed or suspended.';
  end if;

  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists protect_profile_fields_before_update on public.profiles;
create trigger protect_profile_fields_before_update
before update on public.profiles
for each row execute function public.protect_profile_fields();

alter table public.profiles enable row level security;

drop policy if exists "Profiles are visible to signed-in users" on public.profiles;
create policy "Profiles are visible to signed-in users"
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "Users update safe profile fields" on public.profiles;
create policy "Users update safe profile fields"
on public.profiles for update to authenticated
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

grant select, update on public.profiles to authenticated;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;
