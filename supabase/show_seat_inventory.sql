-- Annual Show only. Apply after show_bookings.sql on isolated Jarvis project.
-- Mobile commits the numbered seat list with the booking in one transaction.
alter table public.show_bookings add column if not exists seat_codes text[];
alter table public.show_bookings add column if not exists checkout_opened_at timestamptz;
grant insert (seat_codes) on public.show_bookings to anon;

create table if not exists public.show_seats (
  code text primary key, row_label text not null, row_order smallint not null,
  seat_number smallint not null, tier text not null check(tier in ('guest','diamond','gold','silver')),
  block_no smallint not null, booking_ref text references public.show_bookings(ref) on delete set null,
  venue_sale_ref text,
  constraint show_seats_one_owner check (booking_ref is null or venue_sale_ref is null)
);
alter table public.show_seats enable row level security;
revoke all on public.show_seats from public,anon,authenticated;
create index if not exists show_seats_booking_ref on public.show_seats(booking_ref) where booking_ref is not null;
create table if not exists public.show_venue_sales (
 ref text primary key, actor uuid not null, tier text not null, seat_codes text[] not null,
 total integer not null check(total>0), created_at timestamptz not null default now()
);
alter table public.show_venue_sales enable row level security;
revoke all on public.show_venue_sales from public,anon,authenticated;
drop policy if exists show_venue_sales_admin_read on public.show_venue_sales;
create policy show_venue_sales_admin_read on public.show_venue_sales for select to authenticated using (public.is_show_admin());
grant select on public.show_venue_sales to authenticated;

with labels as (
 select n, case when n<=26 then chr(64+n) else 'A'||chr(64+n-26) end as label from generate_series(1,31) n
), ranges as (
 select *, case n when 1 then 7 when 2 then 4 when 3 then 3 when 4 then 2 when 11 then 8 when 12 then 8 else 1 end lo,
 case n when 1 then 34 when 2 then 37 when 3 then 38 when 4 then 39 when 11 then 33 when 12 then 33 else 40 end hi
 from labels
)
insert into public.show_seats(code,row_label,row_order,seat_number,tier,block_no)
select label||s,label,n,s,case when n=1 then 'guest' when n<=5 then 'diamond' when n<=10 then 'gold' else 'silver' end,
 case when n<=10 then case when s>=28 then 1 when s>=14 then 2 else 3 end
 else case when s>=34 then 1 when s>=21 then 2 when s>=8 then 3 else 4 end end
from ranges cross join lateral generate_series(lo,hi) s on conflict(code) do nothing;

-- Lock seats in stable order, then re-read current ownership. Used by online and box office.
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

create or replace function public.show_assign_booking_seats()
returns trigger language plpgsql volatile security definer set search_path=pg_catalog,public as $$
begin
 if cardinality(new.seat_codes) is distinct from new.quantity::int then raise exception 'select_the_number_of_seats'; end if;
 perform public.show_lock_sale_seats(new.seat_codes,new.tier);
 update public.show_seats set booking_ref=new.ref where code=any(new.seat_codes);
 return null;
end $$;
revoke all on function public.show_assign_booking_seats() from public,anon,authenticated;
drop trigger if exists show_assign_booking_seats on public.show_bookings;
create trigger show_assign_booking_seats after insert on public.show_bookings for each row execute function public.show_assign_booking_seats();

create or replace function public.show_availability()
returns table(code text,row_label text,row_order smallint,seat_number smallint,tier text,block_no smallint,state text)
language sql stable security definer set search_path=pg_catalog,public as $$
 select s.code,s.row_label,s.row_order,s.seat_number,s.tier,s.block_no,
 case when s.tier='guest' then 'reserved' when s.venue_sale_ref is not null or b.payment_status='verified' then 'booked'
 when b.ref is not null and b.payment_status='pending' and (b.checkout_opened_at is not null or
 b.payment_submitted_at is not null or b.created_at >= statement_timestamp()-interval '15 minutes') then 'held' else 'available' end
 from public.show_seats s left join public.show_bookings b on b.ref=s.booking_ref order by s.row_order,s.seat_number desc
$$;
revoke all on function public.show_availability() from public,anon,authenticated;
grant execute on function public.show_availability() to anon,authenticated;

create or replace function public.show_open_checkout(p_ref text,p_token text)
returns boolean language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare b public.show_bookings%rowtype;
begin
 if p_token is null or length(p_token) not between 32 and 128 then raise exception 'booking_not_found'; end if;
 select * into b from public.show_bookings where ref=p_ref for update;
 if not found or b.client_token_hash is distinct from encode(sha256(convert_to(p_token,'UTF8')),'hex') then raise exception 'booking_not_found'; end if;
 if b.payment_status='rejected' or b.seat_codes is null then raise exception 'seats_unavailable'; end if;
 if b.checkout_opened_at is null and b.created_at<clock_timestamp()-interval '15 minutes' then raise exception 'seat_hold_expired'; end if;
 perform s.code from public.show_seats s where s.code=any(b.seat_codes) order by s.code for update;
 if (select count(*) from public.show_seats where code=any(b.seat_codes) and booking_ref=b.ref)<>b.quantity then raise exception 'seats_unavailable'; end if;
 update public.show_bookings set checkout_opened_at=coalesce(checkout_opened_at,now()) where id=b.id;
 return true;
end $$;
revoke all on function public.show_open_checkout(text,text) from public,anon,authenticated;
grant execute on function public.show_open_checkout(text,text) to anon,authenticated;

create or replace function public.show_check_seat_review()
returns trigger language plpgsql volatile security definer set search_path=pg_catalog,public as $$
begin
 if new.seat_codes is null then return new; end if;
 if new.payment_status<>'rejected' and
   (new.payment_submitted_at is distinct from old.payment_submitted_at or new.payment_status is distinct from old.payment_status) then
  if new.checkout_opened_at is null then raise exception 'checkout_not_opened'; end if;
  perform s.code from public.show_seats s where s.code=any(new.seat_codes) order by s.code for update;
  if (select count(*) from public.show_seats where code=any(new.seat_codes) and booking_ref=new.ref)<>new.quantity then raise exception 'seats_unavailable'; end if;
 end if;
 return new;
end $$;
revoke all on function public.show_check_seat_review() from public,anon,authenticated;
drop trigger if exists show_check_seat_review on public.show_bookings;
create trigger show_check_seat_review before update of payment_status,payment_submitted_at on public.show_bookings for each row execute function public.show_check_seat_review();

-- At-venue staff sell from the same map. Retrying the same request reference is idempotent.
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

-- Do not auto-purge a show booking after we exposed payment instructions and before the show.
-- This avoids reselling a seat that a customer may have already paid for at Jodo.
create or replace function public.show_prevent_unsafe_erase()
returns trigger language plpgsql volatile security definer set search_path=pg_catalog,public as $$
begin
 if old.checkout_opened_at is not null and old.payment_status<>'rejected' and now()<timestamptz '2027-01-31 23:59:59+05:30'
 and exists(select 1 from public.show_seats where booking_ref=old.ref) then
  raise exception 'reconcile_reserved_seats_before_erasing';
 end if;
 return old;
end $$;
revoke all on function public.show_prevent_unsafe_erase() from public,anon,authenticated;
drop trigger if exists show_prevent_unsafe_erase on public.show_bookings;
create trigger show_prevent_unsafe_erase before delete on public.show_bookings for each row execute function public.show_prevent_unsafe_erase();

create or replace function public.show_purge_run(p_dry boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare n_unpaid int := 0; n_rej int := 0; n_old int := 0; n_dr int := 0; n_ev int := 0; refs text[];
begin
  begin
    with d as (delete from public.show_bookings
                where payment_submitted_at is null and payment_status = 'pending' and created_at < now() - interval '72 hours' and (checkout_opened_at is null or now() >= timestamptz '2027-02-01 00:00:00+05:30')
                returning ref)
    select coalesce(array_agg(ref), '{}') into refs from d; n_unpaid := cardinality(refs);
    delete from public.show_drafts where completed_ref = any (refs);
    with d as (delete from public.show_bookings where payment_status = 'rejected' and coalesce(reviewed_at, created_at) < now() - interval '30 days' returning 1)
    select count(*) into n_rej from d;
    if now() >= timestamptz '2027-05-01 00:00:00+05:30' then
      with d as (delete from public.show_bookings returning 1) select count(*) into n_old from d;
    end if;
    with d as (delete from public.show_drafts where updated_at < now() - interval '30 days' returning 1) select count(*) into n_dr from d;
    with d as (delete from public.show_events where created_at < now() - interval '90 days' returning 1) select count(*) into n_ev from d;
    if p_dry then raise exception 'dry_run'; end if;
  exception when others then
    if sqlerrm <> 'dry_run' then raise; end if;
  end;
  if not p_dry then
    insert into public.show_audit (actor, action, detail)
    values (auth.uid(), 'purge', jsonb_build_object('unpaid', n_unpaid, 'rejected', n_rej, 'after_show', n_old, 'drafts', n_dr, 'events', n_ev));
  end if;
  return jsonb_build_object('dry_run', p_dry, 'unpaid_bookings', n_unpaid, 'rejected_bookings', n_rej, 'bookings_after_show', n_old, 'drafts', n_dr, 'events', n_ev);
end $$;
revoke execute on function public.show_purge_run(boolean) from public, anon, authenticated;

