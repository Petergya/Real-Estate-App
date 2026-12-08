create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  phone text,
  avatar_url text,
  role text not null default 'buyer' check (role in ('buyer', 'seller', 'agent', 'landlord', 'admin')),
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  is_verified boolean not null default false,
  kyc_status text not null default 'pending' check (kyc_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and account_status = 'active'
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and account_status = 'active'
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
  insert into public.profiles (id, email, full_name, phone, role, is_verified)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    case when requested_role in ('seller', 'agent', 'landlord') then requested_role else 'buyer' end,
    new.email_confirmed_at is not null
  )
  on conflict (id) do update set
    email = excluded.email,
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
  if auth.uid() = old.id then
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
    and auth.uid() is not null then
    if (select count(*) from public.profiles where role = 'admin' and account_status = 'active') <= 1 then
      raise exception 'The last active administrator cannot be removed or suspended.';
    end if;
  end if;

  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists protect_profile_fields_before_update on public.profiles;
create trigger protect_profile_fields_before_update
before update on public.profiles
for each row execute function public.protect_profile_fields();

create table if not exists public.properties (
  id text primary key default gen_random_uuid()::text,
  created_by uuid references public.profiles (id) on delete set null,
  title text not null,
  description text not null,
  price jsonb not null,
  property_type text not null check (property_type in ('house', 'apartment', 'land', 'commercial')),
  listing_status text not null check (listing_status in ('for-sale', 'for-rent')),
  location jsonb not null,
  features jsonb not null default '{}'::jsonb,
  amenities text[] not null default '{}',
  images text[] not null default '{}',
  videos text[] not null default '{}',
  availability_status text not null default 'available' check (availability_status in ('available', 'sold', 'taken')),
  payment_amount_ngn bigint check (payment_amount_ngn is null or payment_amount_ngn > 0),
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  owner jsonb not null,
  agent jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists properties_created_by_idx on public.properties (created_by);
create index if not exists properties_listing_status_idx on public.properties (listing_status, availability_status);
create index if not exists properties_created_at_idx on public.properties (created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_properties_updated_at on public.properties;
create trigger set_properties_updated_at
before update on public.properties
for each row execute function public.set_updated_at();

create or replace function public.protect_property_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin()
    and new.approval_status is distinct from old.approval_status then
    raise exception 'Only administrators can change listing approval.';
  end if;
  return new;
end;
$$;

create trigger protect_property_approval_before_update
before update on public.properties
for each row execute function public.protect_property_approval();

create or replace function public.protect_property_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  profile_row public.profiles%rowtype;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.created_by <> auth.uid() or new.owner ->> 'id' <> auth.uid()::text then
      raise exception 'A listing must belong to the signed-in user.';
    end if;
  elsif new.created_by is distinct from old.created_by
    or new.owner ->> 'id' is distinct from old.owner ->> 'id' then
    raise exception 'Listing ownership cannot be changed.';
  end if;

  select * into profile_row from public.profiles where id = new.created_by;
  if not found then
    raise exception 'The listing owner profile could not be found.';
  end if;
  new.owner := jsonb_build_object(
    'id', profile_row.id,
    'name', profile_row.full_name,
    'email', profile_row.email,
    'phone', coalesce(profile_row.phone, '')
  );
  return new;
end;
$$;

create trigger protect_property_owner_before_save
before insert or update on public.properties
for each row execute function public.protect_property_owner();

create or replace function public.notify_property_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.approval_status is distinct from old.approval_status and new.created_by is not null then
    insert into public.notifications (
      recipient_id, type, title, message, action_url, created_by
    ) values (
      new.created_by,
      'property',
      'Listing ' || new.approval_status,
      'Your listing "' || new.title || '" was ' || new.approval_status || '.',
      '/property/' || new.id,
      auth.uid()
    );
  end if;
  return new;
end;
$$;

create trigger notify_property_approval_after_update
after update on public.properties
for each row execute function public.notify_property_approval();

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references public.profiles (id) on delete cascade,
  target_role text check (target_role in ('all', 'admin', 'user')),
  type text not null check (type in ('payment', 'property', 'system', 'message')),
  title text not null,
  message text not null,
  action_url text,
  is_read boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (recipient_id is not null or target_role is not null)
);

create index if not exists notifications_recipient_created_idx on public.notifications (recipient_id, created_at desc);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  property_id text references public.properties (id) on delete set null,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (property_id, buyer_id, owner_id),
  check (buyer_id <> owner_id)
);

create index if not exists conversations_buyer_idx on public.conversations (buyer_id, last_message_at desc);
create index if not exists conversations_owner_idx on public.conversations (owner_id, last_message_at desc);

create or replace function public.protect_conversation_participants()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin()
    and (new.buyer_id is distinct from old.buyer_id
      or new.owner_id is distinct from old.owner_id
      or new.property_id is distinct from old.property_id) then
    raise exception 'Conversation participants and property cannot be changed.';
  end if;
  return new;
end;
$$;

create trigger protect_conversation_participants_before_update
before update on public.conversations
for each row execute function public.protect_conversation_participants();

create or replace function public.is_conversation_participant(conversation uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversations
    where id = conversation and auth.uid() in (buyer_id, owner_id)
  );
$$;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (length(trim(content)) > 0),
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_created_idx on public.messages (conversation_id, created_at);

create or replace function public.notify_conversation_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
  sender_name text;
begin
  select case when new.sender_id = buyer_id then owner_id else buyer_id end
  into recipient
  from public.conversations
  where id = new.conversation_id;

  select full_name into sender_name
  from public.profiles
  where id = new.sender_id;

  if recipient is not null then
    insert into public.notifications (
      recipient_id, type, title, message, action_url, created_by
    ) values (
      recipient, 'message', 'New message', coalesce(sender_name, 'A user') || ' sent you a message.',
      '/messages?conversationId=' || new.conversation_id::text, new.sender_id
    );
    update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  end if;
  return new;
end;
$$;

create trigger notify_conversation_message_after_insert
after insert on public.messages
for each row execute function public.notify_conversation_message();

create table if not exists public.viewing_requests (
  id uuid primary key default gen_random_uuid(),
  property_id text not null references public.properties (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  requested_at timestamptz not null,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists viewing_requests_buyer_idx on public.viewing_requests (buyer_id, created_at desc);
create index if not exists viewing_requests_owner_idx on public.viewing_requests (owner_id, created_at desc);

create or replace function public.protect_viewing_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin()
    and (new.property_id is distinct from old.property_id
      or new.buyer_id is distinct from old.buyer_id
      or new.owner_id is distinct from old.owner_id) then
    raise exception 'Viewing request participants and property cannot be changed.';
  end if;
  return new;
end;
$$;

create trigger protect_viewing_request_before_update
before update on public.viewing_requests
for each row execute function public.protect_viewing_request();

create or replace function public.notify_viewing_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
  message_text text;
begin
  if tg_op = 'INSERT' then
    recipient := new.owner_id;
    message_text := 'A new property viewing has been requested.';
  elsif new.status is distinct from old.status then
    recipient := new.buyer_id;
    message_text := 'Your viewing request was ' || replace(new.status, '_', ' ') || '.';
  else
    return new;
  end if;

  insert into public.notifications (
    recipient_id, type, title, message, action_url, created_by
  ) values (
    recipient, 'property', 'Viewing request update', message_text, '/dashboard', auth.uid()
  );
  return new;
end;
$$;

create trigger notify_viewing_request_after_insert
after insert on public.viewing_requests
for each row execute function public.notify_viewing_request();

create trigger notify_viewing_request_after_update
after update on public.viewing_requests
for each row execute function public.notify_viewing_request();

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  property_id text references public.properties (id) on delete set null,
  user_id uuid references public.profiles (id) on delete set null,
  amount_usd numeric(14, 2) not null default 0,
  amount_ngn bigint not null check (amount_ngn > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  paystack_reference text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists transactions_user_created_idx on public.transactions (user_id, created_at desc);

drop trigger if exists set_transactions_updated_at on public.transactions;
create trigger set_transactions_updated_at
before update on public.transactions
for each row execute function public.set_updated_at();

create or replace function public.notify_transaction_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status and new.user_id is not null then
    insert into public.notifications (
      recipient_id, type, title, message, action_url, created_by
    ) values (
      new.user_id,
      'payment',
      'Payment ' || new.status,
      'Your payment status is now ' || new.status || '.',
      '/payment/' || coalesce(new.property_id, ''),
      null
    );
  end if;
  return new;
end;
$$;

create trigger notify_transaction_status_after_update
after update on public.transactions
for each row execute function public.notify_transaction_status();

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  user_name text not null,
  user_email text not null,
  user_role text not null check (user_role in ('buyer', 'seller', 'agent', 'landlord', 'admin')),
  action text not null check (action in ('login', 'register', 'logout')),
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_created_idx on public.activity_logs (created_at desc);

create or replace view public.public_profiles
as
select id, full_name, avatar_url
from public.profiles;

grant select on public.profiles to authenticated;
grant select on public.public_profiles to authenticated;

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.notify_support_ticket()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (
    recipient_id, type, title, message, action_url, created_by
  )
  select id, 'system', 'New support request', new.subject, '/admin', new.user_id
  from public.profiles
  where role = 'admin' and account_status = 'active';
  return new;
end;
$$;

create trigger notify_support_ticket_after_insert
after insert on public.support_tickets
for each row execute function public.notify_support_ticket();

create or replace function public.redact_deleted_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.properties
  set owner = jsonb_set(
    jsonb_set(
      jsonb_set(owner, '{name}', to_jsonb('Former user'::text), true),
      '{email}', to_jsonb(''::text), true
    ),
    '{phone}', to_jsonb(''::text), true
  ),
  agent = case when agent ->> 'id' = old.id::text then null else agent end
  where created_by = old.id;

  update public.activity_logs
  set user_name = 'Deleted user',
      user_email = 'deleted-user',
      user_role = 'buyer'
  where user_id = old.id;
  return old;
end;
$$;

create trigger redact_profile_before_delete
before delete on public.profiles
for each row execute function public.redact_deleted_profile();

alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.notifications enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.viewing_requests enable row level security;
alter table public.transactions enable row level security;
alter table public.activity_logs enable row level security;
alter table public.support_tickets enable row level security;

create policy "Profiles are visible to signed-in users"
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());
create policy "Users update safe profile fields"
on public.profiles for update to authenticated
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

create policy "Properties are publicly readable"
on public.properties for select
using (approval_status = 'approved' or created_by = auth.uid() or public.is_admin());
create policy "Eligible users create listings"
on public.properties for insert to authenticated
with check (
  created_by = auth.uid()
  and public.is_active_user()
  and (select role from public.profiles where id = auth.uid()) in ('seller', 'agent', 'landlord', 'admin')
);
create policy "Owners or admins update listings"
on public.properties for update to authenticated
using ((created_by = auth.uid() and public.is_active_user()) or public.is_admin())
with check ((created_by = auth.uid() and public.is_active_user()) or public.is_admin());
create policy "Owners or admins delete listings"
on public.properties for delete to authenticated
using ((created_by = auth.uid() and public.is_active_user()) or public.is_admin());

create policy "Users read their notifications"
on public.notifications for select to authenticated
using (
  recipient_id = auth.uid()
  and public.is_active_user()
  or (target_role = 'all' and public.is_active_user())
  or (target_role = 'user' and not public.is_admin() and public.is_active_user())
  or (target_role = 'admin' and public.is_admin())
);
create policy "Users update their notifications"
on public.notifications for update to authenticated
using (recipient_id = auth.uid() and public.is_active_user())
with check (recipient_id = auth.uid() and public.is_active_user());
create policy "Users delete their notifications"
on public.notifications for delete to authenticated
using (recipient_id = auth.uid() and public.is_active_user());
create policy "Users or admins create notifications"
on public.notifications for insert to authenticated
with check (
  created_by = auth.uid()
  and public.is_active_user()
  and (
    recipient_id = auth.uid()
    or (public.is_admin() and (target_role is not null or recipient_id is not null))
  )
);

create policy "Participants read conversations"
on public.conversations for select to authenticated
using ((auth.uid() in (buyer_id, owner_id) and public.is_active_user()) or public.is_admin());
create policy "Buyers create conversations"
on public.conversations for insert to authenticated
with check (
  buyer_id = auth.uid()
  and public.is_active_user()
  and exists (
    select 1 from public.properties p
    where p.id = property_id
      and p.created_by = owner_id
      and p.approval_status = 'approved'
      and p.availability_status = 'available'
      and owner_id <> auth.uid()
  )
);
create policy "Participants update conversations"
on public.conversations for update to authenticated
using ((auth.uid() in (buyer_id, owner_id) and public.is_active_user()) or public.is_admin())
with check ((auth.uid() in (buyer_id, owner_id) and public.is_active_user()) or public.is_admin());

create policy "Participants read messages"
on public.messages for select to authenticated
using ((public.is_conversation_participant(conversation_id) and public.is_active_user()) or public.is_admin());
create policy "Participants send messages as themselves"
on public.messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and public.is_active_user()
  and public.is_conversation_participant(conversation_id)
);

create policy "Viewing parties read requests"
on public.viewing_requests for select to authenticated
using ((auth.uid() in (buyer_id, owner_id) and public.is_active_user()) or public.is_admin());
create policy "Buyers submit viewing requests"
on public.viewing_requests for insert to authenticated
with check (
  buyer_id = auth.uid()
  and public.is_active_user()
  and requested_at > now()
  and exists (
    select 1 from public.properties p
    where p.id = property_id
      and p.created_by = owner_id
      and p.approval_status = 'approved'
      and p.availability_status = 'available'
      and owner_id <> auth.uid()
  )
);
create policy "Owners update viewing requests"
on public.viewing_requests for update to authenticated
using ((owner_id = auth.uid() and public.is_active_user()) or public.is_admin())
with check ((owner_id = auth.uid() and public.is_active_user()) or public.is_admin());

create policy "Users see their transactions and admins see all"
on public.transactions for select to authenticated
using ((user_id = auth.uid() and public.is_active_user()) or public.is_admin());

create policy "Users see their activity and admins see all"
on public.activity_logs for select to authenticated
using ((user_id = auth.uid() and public.is_active_user()) or public.is_admin());
create policy "Users record their own activity"
on public.activity_logs for insert to authenticated
with check (user_id = auth.uid() and public.is_active_user());

create policy "Users read their support tickets and admins see all"
on public.support_tickets for select to authenticated
using ((user_id = auth.uid() and public.is_active_user()) or public.is_admin());
create policy "Users create their own support tickets"
on public.support_tickets for insert to authenticated
with check (user_id = auth.uid() and public.is_active_user());
create policy "Admins update support tickets"
on public.support_tickets for update to authenticated
using (public.is_admin())
with check (public.is_admin());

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
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    for table_name in
      select unnest(array['properties', 'notifications', 'messages', 'conversations', 'transactions'])
    loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end $$;
