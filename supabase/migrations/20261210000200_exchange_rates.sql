create schema if not exists extensions;
create schema if not exists vault;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

create table if not exists public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  base_currency text not null,
  target_currency text not null,
  rate numeric not null check (rate > 0),
  source text not null,
  fetched_at timestamptz not null default now(),
  check (base_currency <> target_currency)
);

create index if not exists exchange_rates_latest_idx
  on public.exchange_rates (base_currency, target_currency, fetched_at desc);

alter table public.exchange_rates enable row level security;

revoke all on public.exchange_rates from public, anon, authenticated;
grant select on public.exchange_rates to anon, authenticated;
grant select, insert, delete on public.exchange_rates to service_role;

drop policy if exists "Anyone can read exchange rates" on public.exchange_rates;
create policy "Anyone can read exchange rates"
on public.exchange_rates for select to anon, authenticated
using (true);

do $$
declare
  existing_job record;
  schedule_expression constant text := '*/15 * * * *';
begin
  for existing_job in
    select jobid from cron.job where jobname = 'update-exchange-rate'
  loop
    perform cron.unschedule(existing_job.jobid);
  end loop;

  perform cron.schedule(
    'update-exchange-rate',
    schedule_expression,
    $job$
      select net.http_post(
        url := 'https://rvhnwgtqgttnfnqtsici.supabase.co/functions/v1/update-exchange-rate',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', (
            select decrypted_secret
            from vault.decrypted_secrets
            where name = 'exchange_rate_cron_secret'
            limit 1
          )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 30000
      );
    $job$
  );
end;
$$;
