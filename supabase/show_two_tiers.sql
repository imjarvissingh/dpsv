-- Annual Show only (project dpsv-annual-show). Apply after show_seat_inventory.sql and show_release_unpaid_hold.sql.
-- The school's change of Dec 2026: Gold and Diamond merge into Diamond, Silver becomes Gold, and there is no Silver.
--   Diamond: rows B to J,  ₹999 a seat     (was Diamond B to E and Gold F to J)
--   Gold:    rows K to AE, ₹599 a seat     (was Silver at ₹399)
--   Row A stays for guests.
--
-- Bookings made before the change keep their reference, their seats and the amount the buyer was shown.
-- price_tier records whose price such a booking was charged at, whenever that is not its current tier.
-- Visitors have no insert grant on price_tier, so nobody can book at an old price from now on.
--
-- Run it as ONE transaction (psql -1, or Supabase apply_migration). Running it again changes nothing.
-- To undo it: show_two_tiers_rollback.sql.

lock table public.show_bookings, public.show_seats, public.show_venue_sales, public.show_drafts in share row exclusive mode;

alter table public.show_bookings add column if not exists price_tier text;
comment on column public.show_bookings.price_tier is
  'Set only when this booking keeps the price of another tier name (booked before the Dec 2026 tier change).';

alter table public.show_bookings drop constraint if exists show_bookings_tier_check;
alter table public.show_bookings drop constraint if exists show_bookings_price_tier_check;
alter table public.show_bookings drop constraint if exists show_amount_matches;
alter table public.show_seats    drop constraint if exists show_seats_tier_check;

-- Unfinished drafts hold only the tier name. This step is not repeatable, so it runs only while Silver seats exist.
do $$
begin
  if exists (select 1 from public.show_seats where tier = 'silver') then
    update public.show_drafts
       set data = jsonb_set(data, '{tier}', to_jsonb(case data ->> 'tier' when 'gold' then 'diamond' else 'gold' end))
     where data ->> 'tier' in ('gold', 'silver');
  end if;
end $$;

-- The row decides the tier, never the old tier name. That is why the order of the steps cannot mix up old and new Gold.
update public.show_seats
   set tier = case when row_order <= 10 then 'diamond' else 'gold' end
 where row_order > 1 and tier is distinct from case when row_order <= 10 then 'diamond' else 'gold' end;

update public.show_bookings b
   set tier = s.tier, price_tier = nullif(coalesce(b.price_tier, b.tier), s.tier)
  from public.show_seats s
 where s.code = b.seat_codes[1] and b.tier is distinct from s.tier;

update public.show_venue_sales v
   set tier = s.tier
  from public.show_seats s
 where s.code = v.seat_codes[1] and v.tier is distinct from s.tier;

alter table public.show_seats add constraint show_seats_tier_check check (tier in ('guest', 'diamond', 'gold'));
alter table public.show_bookings add constraint show_bookings_tier_check check (tier in ('diamond', 'gold'));
alter table public.show_bookings add constraint show_bookings_price_tier_check
  check (price_tier is null or (price_tier in ('diamond', 'gold', 'silver') and price_tier <> tier));
alter table public.show_bookings add constraint show_amount_matches
  check (amount = quantity * case coalesce(price_tier, tier) when 'diamond' then 999 when 'gold' then 599 else 399 end);

-- Same as before, without Silver.
create or replace function public.show_lock_sale_seats(p_codes text[],p_tier text)
returns void language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare n integer:=cardinality(p_codes); ok integer;
begin
 if n is null or n not between 1 and 10 or p_tier not in ('diamond','gold') or
    exists(select 1 from unnest(p_codes) k where k is null or k !~ '^[A-Z]{1,2}[1-9][0-9]?$') then raise exception 'invalid_seats'; end if;
 if (select count(distinct k) from unnest(p_codes) k)<>n then raise exception 'invalid_seats'; end if;
 perform s.code from public.show_seats s where s.code=any(p_codes) order by s.code for update;
 select count(*) into ok from public.show_seats s
 left join public.show_bookings b on b.ref=s.booking_ref
 where s.code=any(p_codes) and s.tier=p_tier and s.venue_sale_ref is null and
 (b.id is null or b.payment_status='rejected' or
  (b.payment_status='pending' and b.checkout_opened_at is null and b.payment_submitted_at is null
   and b.created_at < clock_timestamp()-interval '15 minutes'));
 if ok<>n then raise exception 'seats_unavailable'; end if;
end $$;
revoke all on function public.show_lock_sale_seats(text[],text) from public,anon,authenticated;

-- Same as before, priced at the two new tiers.
create or replace function public.show_sell_at_venue(p_ref text,p_tier text,p_codes text[])
returns jsonb language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare prior public.show_venue_sales%rowtype; cost integer;
begin
 if not public.is_show_admin() then raise exception 'not_allowed'; end if;
 if p_ref is null or p_ref !~ '^BOX-[A-Z0-9]{12}$' then raise exception 'invalid_reference'; end if;
 perform pg_advisory_xact_lock(hashtext('show_venue_sale'),hashtext(p_ref));
 select * into prior from public.show_venue_sales where ref=p_ref;
 if found then
  if prior.actor is distinct from auth.uid() or prior.tier is distinct from p_tier or prior.seat_codes is distinct from p_codes then raise exception 'reference_already_used'; end if;
  return jsonb_build_object('ref',prior.ref,'total',prior.total,'seats',prior.seat_codes);
 end if;
 perform public.show_lock_sale_seats(p_codes,p_tier);
 cost:=cardinality(p_codes)*case p_tier when 'diamond' then 999 when 'gold' then 599 end;
 insert into public.show_venue_sales(ref,actor,tier,seat_codes,total) values(p_ref,auth.uid(),p_tier,p_codes,cost);
 update public.show_seats set booking_ref=null,venue_sale_ref=p_ref where code=any(p_codes);
 return jsonb_build_object('ref',p_ref,'total',cost,'seats',p_codes);
end $$;
revoke all on function public.show_sell_at_venue(text,text,text[]) from public,anon,authenticated;
grant execute on function public.show_sell_at_venue(text,text,text[]) to authenticated;

-- A page left open from before the change can still send Silver. Answer with the code that page already understands:
-- it says nothing was charged, reloads the seats and asks for a new choice.
create or replace function public.show_retired_tier_guard()
returns trigger language plpgsql volatile security definer set search_path=pg_catalog,public as $$
begin
 if new.tier='silver' then raise exception 'seats_unavailable'; end if;
 return new;
end $$;
revoke all on function public.show_retired_tier_guard() from public,anon,authenticated;
drop trigger if exists show_retired_tier_guard on public.show_bookings;
create trigger show_retired_tier_guard before insert on public.show_bookings for each row execute function public.show_retired_tier_guard();

-- Stop, and undo everything above, if the hall does not come out exactly as the school asked.
do $$
begin
  if (select count(*) from public.show_seats where tier = 'diamond') <> 348
     or (select count(*) from public.show_seats where tier = 'gold') <> 812
     or (select count(*) from public.show_seats where tier = 'guest') <> 28 then
    raise exception 'unexpected_seat_counts';
  end if;
  if exists (select 1 from public.show_bookings b join public.show_seats s on s.code = any (b.seat_codes) where s.tier <> b.tier) then
    raise exception 'booking_and_seat_tiers_differ';
  end if;
end $$;
