create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  property_id text not null references public.properties (id) on delete cascade,
  owner_id uuid references public.profiles (id) on delete cascade,
  media_type text not null check (media_type in ('image', 'video')),
  public_url text not null,
  storage_path text,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (property_id, media_type, position)
);

create index if not exists property_media_owner_created_idx
  on public.media (owner_id, created_at desc);
create index if not exists property_media_property_position_idx
  on public.media (property_id, media_type, position);

alter table public.media enable row level security;

drop policy if exists "Owners and public listings read property media" on public.media;
create policy "Owners and public listings read property media"
on public.media for select
using (
  owner_id = auth.uid()
  or exists (
    select 1
    from public.properties p
    where p.id = property_id
      and p.approval_status = 'approved'
  )
);

revoke all on public.media from anon, authenticated;
grant select on public.media to anon, authenticated;

create or replace function public.sync_property_media()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.media where property_id = new.id;

  insert into public.media (
    property_id, owner_id, media_type, public_url, storage_path, position
  )
  select
    new.id,
    new.created_by,
    'image',
    media.url,
    nullif(substring(media.url from '/storage/v1/object/public/property-media/(.*)$'), ''),
    media.position::integer - 1
  from unnest(coalesce(new.images, '{}'::text[])) with ordinality as media(url, position)
  where new.created_by is not null and trim(media.url) <> '';

  insert into public.media (
    property_id, owner_id, media_type, public_url, storage_path, position
  )
  select
    new.id,
    new.created_by,
    'video',
    media.url,
    nullif(substring(media.url from '/storage/v1/object/public/property-media/(.*)$'), ''),
    coalesce(cardinality(new.images), 0) + media.position::integer - 1
  from unnest(coalesce(new.videos, '{}'::text[])) with ordinality as media(url, position)
  where new.created_by is not null and trim(media.url) <> '';

  return new;
end;
$$;

drop trigger if exists sync_property_media_after_property_save on public.properties;
create trigger sync_property_media_after_property_save
after insert or update of created_by, images, videos on public.properties
for each row execute function public.sync_property_media();

insert into public.media (
  property_id, owner_id, media_type, public_url, storage_path, position
)
select
  p.id,
  p.created_by,
  'image',
  media.url,
  nullif(substring(media.url from '/storage/v1/object/public/property-media/(.*)$'), ''),
  media.position::integer - 1
from public.properties p
cross join lateral unnest(coalesce(p.images, '{}'::text[])) with ordinality as media(url, position)
where p.created_by is not null and trim(media.url) <> ''
on conflict (property_id, media_type, position) do nothing;

insert into public.media (
  property_id, owner_id, media_type, public_url, storage_path, position
)
select
  p.id,
  p.created_by,
  'video',
  media.url,
  nullif(substring(media.url from '/storage/v1/object/public/property-media/(.*)$'), ''),
  coalesce(cardinality(p.images), 0) + media.position::integer - 1
from public.properties p
cross join lateral unnest(coalesce(p.videos, '{}'::text[])) with ordinality as media(url, position)
where p.created_by is not null and trim(media.url) <> ''
on conflict (property_id, media_type, position) do nothing;

drop policy if exists "Participants read messages" on public.messages;
create policy "Participants read messages"
on public.messages for select to authenticated
using (
  public.is_conversation_participant(conversation_id)
  and public.is_active_user()
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'property-media',
  'property-media',
  true,
  20971520,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Property media is public" on storage.objects;
drop policy if exists "Signed-in users upload their own property media" on storage.objects;
drop policy if exists "Users update their property media" on storage.objects;
drop policy if exists "Users delete their property media" on storage.objects;

create policy "Property media is public"
on storage.objects for select
using (bucket_id = 'property-media');

create policy "Signed-in users upload their own property media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'property-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users update their property media"
on storage.objects for update to authenticated
using (
  bucket_id = 'property-media'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'property-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users delete their property media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'property-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'media'
    ) then
    alter publication supabase_realtime add table public.media;
  end if;
end;
$$;
