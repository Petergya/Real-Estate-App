update public.properties
set owner = case
      when jsonb_typeof(owner) = 'object' then owner - 'email' - 'phone'
      else owner
    end,
    agent = case
      when jsonb_typeof(agent) = 'object' then agent - 'email' - 'phone'
      else agent
    end
where (jsonb_typeof(owner) = 'object' and (owner ? 'email' or owner ? 'phone'))
   or (jsonb_typeof(agent) = 'object' and (agent ? 'email' or agent ? 'phone'));

create or replace function public.protect_property_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  profile_row public.profiles%rowtype;
begin
  if auth.uid() is not null and not public.is_admin() then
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
      'name', profile_row.full_name
    );
  end if;

  if jsonb_typeof(new.owner) = 'object' then
    new.owner := new.owner - 'email' - 'phone';
  end if;
  if jsonb_typeof(new.agent) = 'object' then
    new.agent := new.agent - 'email' - 'phone';
  end if;

  return new;
end;
$$;

drop policy if exists "Properties are publicly readable" on public.properties;
drop policy if exists "Approved listings are public" on public.properties;
drop policy if exists "Authenticated users read approved and own listings" on public.properties;

create policy "Approved listings are public"
on public.properties for select to anon
using (approval_status = 'approved');

create policy "Authenticated users read approved and own listings"
on public.properties for select to authenticated
using (
  approval_status = 'approved'
  or created_by = auth.uid()
  or public.is_admin()
);
