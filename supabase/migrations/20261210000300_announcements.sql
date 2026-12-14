create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  body text not null check (length(trim(body)) > 0),
  published_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (status = 'draft' and published_at is null)
    or (status = 'published' and published_at is not null)
  )
);

create index if not exists announcements_published_idx
  on public.announcements (published_at desc)
  where status = 'published';

drop trigger if exists set_announcements_updated_at on public.announcements;
create trigger set_announcements_updated_at
before update on public.announcements
for each row execute function public.set_updated_at();

alter table public.announcements enable row level security;

revoke all on public.announcements from public, anon, authenticated;
grant select on public.announcements to anon, authenticated;
grant insert, update, delete on public.announcements to authenticated;

drop policy if exists "Anyone can read published announcements" on public.announcements;
drop policy if exists "Authenticated admins can read announcements" on public.announcements;
drop policy if exists "Active admins insert announcements" on public.announcements;
drop policy if exists "Active admins update announcements" on public.announcements;
drop policy if exists "Active admins delete announcements" on public.announcements;

create policy "Anyone can read published announcements"
on public.announcements for select to anon
using (status = 'published');

create policy "Authenticated admins can read announcements"
on public.announcements for select to authenticated
using (status = 'published' or public.is_admin());

create policy "Active admins insert announcements"
on public.announcements for insert to authenticated
with check (public.is_admin() and created_by = auth.uid());

create policy "Active admins update announcements"
on public.announcements for update to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "Active admins delete announcements"
on public.announcements for delete to authenticated
using (public.is_admin());
