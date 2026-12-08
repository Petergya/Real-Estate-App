create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  property_id text references public.properties (id) on delete set null,
  amount bigint not null check (amount > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  reference text not null unique,
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_user_created_idx
  on public.payments (user_id, created_at desc);
create index if not exists payments_property_idx
  on public.payments (property_id);

alter table public.payments enable row level security;

drop policy if exists "Users read their payments and admins read all" on public.payments;
create policy "Users read their payments and admins read all"
on public.payments for select to authenticated
using (
  (user_id = auth.uid() and public.is_active_user())
  or public.is_admin()
);

revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
grant all on public.payments to service_role;

drop trigger if exists set_payments_updated_at on public.payments;
create trigger set_payments_updated_at
before update on public.payments
for each row execute function public.set_updated_at();

create or replace function public.notify_payment_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status and new.user_id is not null then
    insert into public.notifications (
      recipient_id, type, title, message, action_url
    ) values (
      new.user_id,
      'payment',
      'Payment ' || new.status,
      'Your payment status is now ' || new.status || '.',
      '/payment/' || coalesce(new.property_id, '')
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_payment_status_after_update on public.payments;
create trigger notify_payment_status_after_update
after update on public.payments
for each row execute function public.notify_payment_status();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'payments'
    ) then
    alter publication supabase_realtime add table public.payments;
  end if;
end;
$$;
