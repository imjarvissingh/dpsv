-- show_two_tiers.sql and its rollback, on a throwaway database. Made-up names and numbers only.
-- Expects: the old three-tier hall with the bookings below already moved by show_two_tiers.sql (see run.sh).
\set ON_ERROR_STOP on

create or replace function public.zz_must_fail(q text, expect text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm like '%' || expect || '%' then return; end if;
    raise exception 'wrong error for [%]: %', q, sqlerrm;
  end;
  raise exception 'should have failed: %', q;
end $$;
grant execute on function public.zz_must_fail(text, text) to anon, authenticated;

do $$
declare r record;
begin
  assert (select count(*) from show_seats where tier = 'diamond') = 348, 'diamond seats';
  assert (select count(*) from show_seats where tier = 'gold') = 812, 'gold seats';
  assert (select array_agg(distinct row_label order by row_label) from show_seats where tier = 'diamond') = '{B,C,D,E,F,G,H,I,J}', 'diamond rows';
  assert (select count(*) from show_seats where tier = 'guest') = 28, 'guest seats';

  -- old bookings: new tier name, same seats, same amount
  select * into r from show_bookings where ref = 'SHW-ZZPEN3';
  assert r.tier = 'gold' and r.price_tier = 'silver' and r.amount = 1197 and r.seat_codes = '{L14,U20,U19}' and r.checkout_opened_at is not null, 'pending silver';
  select * into r from show_bookings where ref = 'SHW-ZZREJ2';
  assert r.tier = 'gold' and r.price_tier = 'silver' and r.amount = 399 and r.payment_status = 'rejected', 'rejected silver';
  select * into r from show_bookings where ref = 'SHW-ZZGLD2';
  assert r.tier = 'diamond' and r.price_tier = 'gold' and r.amount = 1198, 'pending gold';
  select * into r from show_bookings where ref = 'SHW-ZZDMD2';
  assert r.tier = 'diamond' and r.price_tier is null and r.amount = 999, 'diamond untouched';
  assert (select count(*) from show_seats where booking_ref = 'SHW-ZZPEN3') = 3, 'seats still held';
  assert (select string_agg(data ->> 'tier', ',' order by session_id) from show_drafts where session_id::text like 'aaaaaaaa%') = 'gold,diamond,diamond', 'drafts';
  assert (select tier || total from show_venue_sales where ref = 'BOX-ZZZZZZZZZZZ2') = 'gold399', 'venue sale';
end $$;

-- the old booking can still be paid and checked by the office
select show_open_checkout('SHW-ZZPEN3', 'two-tier-token-pending-0123456789abcdef');
select show_submit_payment('SHW-ZZPEN3', 'two-tier-token-pending-0123456789abcdef', 'ZZUTR000001', current_date, 'https://drive.google.com/x');
update show_bookings set payment_status = 'verified' where ref = 'SHW-ZZPEN3';

create temp table zz_new (ref text, tier text, q int, amt int, seats text[]);
set role anon;
-- a new booking at each new price
insert into show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, seat_codes)
values ('SHW-ZZNWG2', 'gold', 2, 1198, 'New Gold', '9567890101', zz_test_hash('two-tier-token-new-gold-0123456789abcdef'), now(), '{K20,K21}'),
       ('SHW-ZZNWD2', 'diamond', 1, 999, 'New Diamond', '9567890102', zz_test_hash('two-tier-token-new-dmnd-0123456789abcdef'), now(), '{F20}');
-- old prices and names are refused, whatever an old page sends
select zz_must_fail($q$insert into show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, seat_codes)
  values ('SHW-ZZF222','silver',1,399,'Old Page','9567890103',zz_test_hash('two-tier-token-f1-0123456789abcdefghijk'),now(),'{M10}')$q$, 'seats_unavailable');
select zz_must_fail($q$insert into show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, seat_codes)
  values ('SHW-ZZF333','gold',1,399,'Low Price','9567890103',zz_test_hash('two-tier-token-f1-0123456789abcdefghijk'),now(),'{M10}')$q$, 'show_amount_matches');
select zz_must_fail($q$insert into show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, seat_codes)
  values ('SHW-ZZF444','gold',1,599,'Old Gold Row','9567890103',zz_test_hash('two-tier-token-f1-0123456789abcdefghijk'),now(),'{G10}')$q$, 'seats_unavailable');
select zz_must_fail($q$insert into show_bookings (ref, tier, price_tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, seat_codes)
  values ('SHW-ZZF555','gold','silver',1,399,'Cheat','9567890103',zz_test_hash('two-tier-token-f1-0123456789abcdefghijk'),now(),'{M10}')$q$, 'permission denied');
reset role;

-- venue desk
set role authenticated;
select set_config('request.jwt.claim.sub', '77777777-7777-7777-7777-777777777777', false);
do $$ begin
  assert (show_sell_at_venue('BOX-ZZNEWGOLD222', 'gold', '{AE20,AE21}') ->> 'total')::int = 1198, 'venue gold';
  assert (show_sell_at_venue('BOX-ZZNEWDMND222', 'diamond', '{J20}') ->> 'total')::int = 999, 'venue diamond';
end $$;
select zz_must_fail($q$select show_sell_at_venue('BOX-ZZOLDSILVER2','silver','{AE22}')$q$, 'invalid_seats');
select zz_must_fail($q$select show_sell_at_venue('BOX-ZZOLDGOLD222','gold','{J21}')$q$, 'seats_unavailable');
reset role;
drop function public.zz_must_fail(text, text);
select 'show_two_tiers: all checks passed' as result;
