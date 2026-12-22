-- Undoes show_two_tiers.sql: Diamond B to E, Gold F to J, Silver K to AE, at ₹999, ₹599 and ₹399.
-- Every booking keeps its reference, seats and amount, including any made at the new prices in between:
-- price_tier then records whose price it was charged at. The column stays; it is empty when nothing needs it.
-- Drafts: Gold goes back to Silver. A Diamond draft stays Diamond, since it no longer says which rows it meant.
--
-- Run it as ONE transaction (psql -1, or Supabase apply_migration), together with the old version of the page.

lock table public.show_bookings, public.show_seats, public.show_venue_sales, public.show_drafts in share row exclusive mode;

alter table public.show_bookings drop constraint if exists show_bookings_tier_check;
alter table public.show_bookings drop constraint if exists show_bookings_price_tier_check;
alter table public.show_bookings drop constraint if exists show_amount_matches;
alter table public.show_seats    drop constraint if exists show_seats_tier_check;
drop trigger if exists show_retired_tier_guard on public.show_bookings;
drop function if exists public.show_retired_tier_guard();

do $$
begin
  if not exists (select 1 from public.show_seats where tier = 'silver') then
    update public.show_drafts set data = jsonb_set(data, '{tier}', '"silver"') where data ->> 'tier' = 'gold';
  end if;
end $$;

update public.show_seats
   set tier = case when row_order <= 5 then 'diamond' when row_order <= 10 then 'gold' else 'silver' end
 where row_order > 1;

update public.show_bookings b
   set tier = s.tier, price_tier = nullif(coalesce(b.price_tier, b.tier), s.tier)
  from public.show_seats s
 where s.code = b.seat_codes[1] and b.tier is distinct from s.tier;

update public.show_venue_sales v
   set tier = s.tier
  from public.show_seats s
 where s.code = v.seat_codes[1] and v.tier is distinct from s.tier;

alter table public.show_seats add constraint show_seats_tier_check check (tier in ('guest', 'diamond', 'gold', 'silver'));
alter table public.show_bookings add constraint show_bookings_tier_check check (tier in ('diamond', 'gold', 'silver'));
alter table public.show_bookings add constraint show_bookings_price_tier_check
  check (price_tier is null or (price_tier in ('diamond', 'gold', 'silver') and price_tier <> tier));
alter table public.show_bookings add constraint show_amount_matches
  check (amount = quantity * case coalesce(price_tier, tier) when 'diamond' then 999 when 'gold' then 599 else 399 end);

create or replace function public.show_lock_sale_seats(p_codes text[],p_tier text)
returns void language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare n integer:=cardinality(p_codes); ok integer;
begin
 if n is null or n not between 1 and 10 or p_tier not in ('diamond','gold','silver') or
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
 cost:=cardinality(p_codes)*case p_tier when 'diamond' then 999 when 'gold' then 599 else 399 end;
 insert into public.show_venue_sales(ref,actor,tier,seat_codes,total) values(p_ref,auth.uid(),p_tier,p_codes,cost);
 update public.show_seats set booking_ref=null,venue_sale_ref=p_ref where code=any(p_codes);
 return jsonb_build_object('ref',p_ref,'total',cost,'seats',p_codes);
end $$;
revoke all on function public.show_sell_at_venue(text,text,text[]) from public,anon,authenticated;
grant execute on function public.show_sell_at_venue(text,text,text[]) to authenticated;
