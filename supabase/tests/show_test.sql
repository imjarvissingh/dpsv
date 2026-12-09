-- Access-rule tests for supabase/show_bookings.sql (annual show ticket bookings).
-- Run after schema.sql, production.sql, t20_registrations.sql and the migration on a scratch database.
set role anon;
insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, is_dps_parent, student_class, client_token_hash, consent_at)
values ('SHW-ABC123', 'gold', 2, 1198, 'Test Buyer', '9876543210', true, 'VII-B', '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9', now());
do $$ begin
  raise notice 'ok: visitor can save a booking (payment pending)';
  begin perform 1 from public.show_bookings; raise exception 'FAILED: anon read bookings';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read bookings'; end;
  begin update public.show_bookings set payment_status = 'verified'; raise exception 'FAILED: anon update';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot update bookings'; end;
  begin delete from public.show_bookings; raise exception 'FAILED: anon delete';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot delete bookings'; end;
  begin insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, payment_status)
        values ('SHW-ABC124', 'gold', 1, 599, 'B', '9876543210', '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9', now(), 'verified');
        raise exception 'FAILED: anon set payment_status';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot set payment status'; end;
  begin insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at)
        values ('SHW-ABC125', 'diamond', 2, 999, 'B', '9876543210', '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9', now());
        raise exception 'FAILED: wrong amount accepted';
  exception when check_violation then raise notice 'ok: amount must equal tier price x quantity'; end;
  begin insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at)
        values ('SHW-ABC126', 'platinum', 1, 100, 'B', '9876543210', '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9', now());
        raise exception 'FAILED: unknown tier accepted';
  exception when check_violation then raise notice 'ok: unknown tier rejected'; end;
  begin insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at)
        values ('SHW-ABC127', 'silver', 11, 4389, 'B', '9876543210', '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9', now());
        raise exception 'FAILED: 11 tickets accepted';
  exception when check_violation then raise notice 'ok: quantity outside 1-10 rejected'; end;
  begin insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at)
        values ('SHW-ABC128', 'silver', 1, 399, 'B', '12345', '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9', now());
        raise exception 'FAILED: bad phone accepted';
  exception when check_violation then raise notice 'ok: invalid phone rejected'; end;
  begin insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, buyer_email, client_token_hash, consent_at)
        values ('SHW-ABC129', 'silver', 1, 399, 'B', '9876543210', 'not-an-email', '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9', now());
        raise exception 'FAILED: bad email accepted';
  exception when check_violation then raise notice 'ok: invalid email rejected'; end;
  begin insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, student_class, client_token_hash, consent_at)
        values ('SHW-ABC12A', 'silver', 1, 399, 'B', '9876543210', 'V-A', '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9', now());
        raise exception 'FAILED: class without parent flag accepted';
  exception when check_violation then raise notice 'ok: class only allowed for DPS parents'; end;
  begin insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, payment_screenshot_url)
        values ('SHW-ABC12B', 'silver', 1, 399, 'B', '9876543210', 'https://drive.google.com/x');
        raise exception 'FAILED: visitor set payment details at insert';
  exception when insufficient_privilege then raise notice 'ok: payment details cannot be set at booking (RPC only)'; end;
  begin insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at)
        values ('SHW-ABC123', 'silver', 1, 399, 'B', '9876543210', '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9', now());
        raise exception 'FAILED: duplicate ref accepted';
  exception when unique_violation then raise notice 'ok: duplicate reference rejected'; end;
  begin perform public.is_show_admin(); raise exception 'FAILED: anon can call is_show_admin';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot call is_show_admin'; end;
  begin perform 1 from public.show_admins; raise exception 'FAILED: anon read show_admins';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read the admin list'; end;
end $$;
reset role;

-- ---------- admin allowlist ----------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'showadmin@x.test'),
  ('00000000-0000-0000-0000-0000000000b3', 'nobody@x.test')
  on conflict do nothing;
insert into public.show_admins (user_id, email) values ('00000000-0000-0000-0000-0000000000b1', 'showadmin@x.test') on conflict do nothing;

-- T20 admin (a1, from t20_test.sql) and portal office admin (a2) are NOT show admins unless listed
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b3', false);
set role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.show_bookings; if n <> 0 then raise exception 'FAILED: non-admin saw % bookings', n; end if;
  begin update public.show_bookings set payment_status = 'verified'; raise exception 'FAILED: non-admin updated bookings';
  exception when insufficient_privilege then null; end;
  begin perform public.show_review('SHW-ABC123', 'verified', null, null, null); raise exception 'FAILED: non-admin reviewed';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; end;
  raise notice 'ok: a signed-in non-admin sees and changes no bookings';
end $$;
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
set role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.show_bookings; if n <> 0 then raise exception 'FAILED: portal admin saw bookings'; end if;
  raise notice 'ok: a school-portal admin has no access to show bookings';
end $$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);
set role authenticated;
do $$ declare n int; begin
  if not public.is_show_admin() then raise exception 'FAILED: show admin not recognised'; end if;
  select count(*) into n from public.show_bookings; if n < 1 then raise exception 'FAILED: admin cannot read'; end if;
  begin update public.show_bookings set payment_status = 'verified' where ref = 'SHW-ABC123'; raise exception 'FAILED: admin updated the table directly';
  exception when insufficient_privilege then raise notice 'ok: admins cannot UPDATE the table directly (only through show_review)'; end;
  begin update public.show_bookings set amount = 1, buyer_name = 'X' where ref = 'SHW-ABC123'; raise exception 'FAILED: admin edited buyer data';
  exception when insufficient_privilege then raise notice 'ok: admin cannot edit the buyer''s own details or amount'; end;
  begin delete from public.show_bookings where ref = 'SHW-ABC123'; raise exception 'FAILED: admin deleted directly';
  exception when insufficient_privilege then raise notice 'ok: admins cannot DELETE directly (only through show_admin_erase)'; end;
  begin perform public.show_review('SHW-ABC123', 'paid', null, null, null); raise exception 'FAILED: bad status';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: unknown payment status rejected'; end;
  begin perform public.show_review('SHW-ABC123', 'verified', 'x', null, null); raise exception 'FAILED: verified without payment details';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: cannot verify a booking that has no payment details (%)', sqlerrm; end;
  begin insert into public.show_admins (user_id) values ('00000000-0000-0000-0000-0000000000b3'); raise exception 'FAILED: browser user added an admin';
  exception when insufficient_privilege then raise notice 'ok: nobody can add admins from the browser'; end;
end $$;
reset role;
select 'SHOW BOOKING TESTS PASSED';

-- ---------- pay-first + tracking ----------
update public.show_bookings set payment_status = 'pending', payment_utr = null where ref = 'SHW-ABC123';
set role anon;
do $$ declare r text; j jsonb; begin
  begin perform public.show_submit_payment('SHW-ABC123', 'wrong-token-0123456789abcdef0123456789', 'UTR123456', current_date, 'https://drive.google.com/x');
        raise exception 'FAILED: wrong token accepted';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: payment needs the booking browser''s token'; end;
  begin perform public.show_submit_payment('SHW-ABC123', 'test-token-0123456789abcdef0123456789', 'bad utr!', current_date, 'https://drive.google.com/x');
        raise exception 'FAILED: bad UTR accepted';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: invalid UTR rejected'; end;
  begin perform public.show_submit_payment('SHW-ABC123', 'test-token-0123456789abcdef0123456789', 'UTR123456', current_date + 2, 'https://drive.google.com/x');
        raise exception 'FAILED: future date accepted';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: future payment date rejected'; end;
  begin perform public.show_submit_payment('SHW-ABC123', 'test-token-0123456789abcdef0123456789', 'UTR123456', current_date, 'javascript:alert(1)');
        raise exception 'FAILED: bad link accepted';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: non-https screenshot link rejected'; end;
  j := public.show_booking_state('SHW-ABC123', 'test-token-0123456789abcdef0123456789');
  if (j->>'payment_submitted')::boolean then raise exception 'FAILED: state before payment'; end if;
  r := public.show_submit_payment('SHW-ABC123', 'test-token-0123456789abcdef0123456789', 'UTR123456', current_date, 'https://drive.google.com/x');
  if r <> 'submitted' then raise exception 'FAILED: submit payment returned %', r; end if;
  j := public.show_booking_state('SHW-ABC123', 'test-token-0123456789abcdef0123456789');
  if not (j->>'payment_submitted')::boolean then raise exception 'FAILED: state after payment'; end if;
  raise notice 'ok: booking browser can add payment details and read its own state';
  if public.show_booking_state('SHW-ABC123', 'wrong-token-0123456789abcdef0123456789') is not null then raise exception 'FAILED: state leaked'; end if;
  raise notice 'ok: state not readable without the token';

  insert into public.show_events (session_id, event, device, referrer, path) values ('11111111-1111-1111-1111-111111111111', 'page_view', 'mobile', 'https://wa.me/', '/show/');
  raise notice 'ok: visitors can record events';
  begin insert into public.show_events (session_id, event) values ('11111111-1111-1111-1111-111111111111', 'hacked'); raise exception 'FAILED: unknown event';
  exception when check_violation then raise notice 'ok: unknown event names rejected'; end;
  begin perform 1 from public.show_events; raise exception 'FAILED: anon read events';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read events'; end;
  begin perform public.show_funnel(); raise exception 'FAILED: anon funnel';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read the funnel'; end;

  perform public.show_save_draft('22222222-2222-2222-2222-222222222222', 'draft-token-0123456789abcdef01234567', 1, 'tickets',
          '{"buyer_name":"Draft Buyer","buyer_phone":"9876543210","tier":"gold","evil":"x"}', null, 'mobile', null, true, true);
  perform public.show_save_draft('22222222-2222-2222-2222-222222222222', 'draft-token-0123456789abcdef01234567', 2, 'details',
          '{"quantity":3}', null, 'mobile', null, true, true);
  perform public.show_save_draft('22222222-2222-2222-2222-222222222222', 'other-token-0123456789abcdef012345678', 1, 'x',
          '{"buyer_name":"Hijacked"}', null, 'mobile', null, true, true);
  begin perform 1 from public.show_drafts; raise exception 'FAILED: anon read drafts';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read drafts'; end;
  begin update public.show_drafts set data = '{}'; raise exception 'FAILED: anon update drafts';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot update drafts directly'; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b3', false);
set role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.show_drafts; if n <> 0 then raise exception 'FAILED: non-admin saw drafts'; end if;
  select count(*) into n from public.show_events; if n <> 0 then raise exception 'FAILED: non-admin saw events'; end if;
  begin perform public.show_funnel(); raise exception 'FAILED: non-admin funnel';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: non-admins cannot read drafts, events or funnel'; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);
set role authenticated;
do $$ declare d record; n int; begin
  select * into d from public.show_drafts where session_id = '22222222-2222-2222-2222-222222222222';
  if d.data->>'buyer_name' <> 'Draft Buyer' or d.data->>'quantity' <> '3' or d.data ? 'evil' or d.last_step <> 2 then
    raise exception 'FAILED: draft content %', d.data; end if;
  raise notice 'ok: draft merged, whitelisted keys only, not hijackable; admin can read it';
  select sessions into n from public.show_funnel() where event = 'page_view';
  if n <> 1 then raise exception 'FAILED: funnel'; end if;
  raise notice 'ok: show admin can read the funnel';
end $$;
reset role;
select 'SHOW PAY-FIRST + TRACKING TESTS PASSED';
