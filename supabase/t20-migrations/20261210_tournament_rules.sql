-- Apply to the live T20 database only, before enabling payments or displaying 11 online slots.
-- Preserve existing registrations and the existing status/payment workflow.
begin;
set local lock_timeout = '3s';

create or replace function public.t20_guard_verified_cap() returns trigger
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if new.payment_status = 'verified' and new.status <> 'cancelled'
     and (old.payment_status is distinct from 'verified' or old.status = 'cancelled') then
    perform pg_advisory_xact_lock(20270119);
    select count(*) into n from public.t20_registrations
     where payment_status = 'verified' and status <> 'cancelled' and id <> new.id;
    if n >= 11 then raise exception 'All 11 slots are already verified' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
revoke execute on function public.t20_guard_verified_cap() from public, anon, authenticated;

-- Restrict new registrations to exactly 15 players, without changing historical rows
-- or blocking their payment/review updates.
create or replace function public.t20_require_squad_of_15() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.squad_size is distinct from 15 then
    raise exception 'A squad must have exactly 15 players' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.t20_require_squad_of_15() from public, anon, authenticated;
drop trigger if exists t20_squad_of_15 on public.t20_registrations;
create trigger t20_squad_of_15 before insert or update of squad_size on public.t20_registrations
  for each row execute function public.t20_require_squad_of_15();

commit;
