-- Access-rule tests for supabase/t20_registrations.sql. Run after schema.sql, production.sql and the
-- migration, on a scratch database:  psql -v ON_ERROR_STOP=1 -f supabase/tests/t20_test.sql
set role anon;
insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
  manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations, client_token_hash)
values ('T20-ABC123', 'form@x.test', 'Test School', '1 Test Road', 'Test Principal', 'Test Coach', '9876543210', 'coach@x.test',
  'Test Manager', '9876543211', 'Under 14', 13, true, true, '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9');
do $$ begin
  raise notice 'ok: visitor can submit a registration (payment pending)';
  begin perform 1 from public.t20_registrations; raise exception 'FAILED: anon read registrations';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read registrations'; end;
  begin update public.t20_registrations set payment_status = 'paid'; raise exception 'FAILED: anon update';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot update registrations'; end;
  begin insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations, payment_status)
        values ('T20-ABC124', 'a@x.test', 'S', 'A', 'P', 'C', '9876543210', 'c@x.test', 'M', '9876543210', 'Under 14', 11, true, true, 'paid');
        raise exception 'FAILED: anon set payment_status';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot set payment status'; end;
  begin insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations, client_token_hash)
        values ('T20-ABC125', 'a@x.test', 'S', 'A', 'P', 'C', '12345', 'c@x.test', 'M', '9876543210', 'Under 14', 11, true, true, '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9');
        raise exception 'FAILED: bad coach WhatsApp accepted';
  exception when check_violation then raise notice 'ok: invalid coach WhatsApp rejected'; end;
  begin insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations, client_token_hash)
        values ('T20-ABC126', 'a@x.test', 'S', 'A', 'P', 'C', '9876543210', 'c@x.test', 'M', '9876543210', 'Under 14', 16, true, true, '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9');
        raise exception 'FAILED: squad of 16 accepted';
  exception when check_violation then raise notice 'ok: squad size outside 11-15 rejected'; end;
  begin insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations, client_token_hash)
        values ('T20-ABC127', 'not-an-email', 'S', 'A', 'P', 'C', '9876543210', 'c@x.test', 'M', '9876543210', 'Under 14', 11, true, true, '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9');
        raise exception 'FAILED: bad email accepted';
  exception when check_violation then raise notice 'ok: invalid email rejected'; end;
  begin insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations, payment_screenshot_url)
        values ('T20-ABC128', 'a@x.test', 'S', 'A', 'P', 'C', '9876543210', 'c@x.test', 'M', '9876543210', 'Under 14', 11, true, true, 'https://drive.google.com/x');
        raise exception 'FAILED: visitor set payment details at insert';
  exception when insufficient_privilege then raise notice 'ok: payment details cannot be set at registration (pay-first RPC only)'; end;
  begin insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations, client_token_hash)
        values ('T20-ABC123', 'a@x.test', 'S', 'A', 'P', 'C', '9876543210', 'c@x.test', 'M', '9876543210', 'Under 14', 11, true, true, '4e13bd1530e8d4ecc3b85a0a4115612e4fad953955c22b7baa2721c159dc76c9');
        raise exception 'FAILED: duplicate ref accepted';
  exception when unique_violation then raise notice 'ok: duplicate reference rejected'; end;
end $$;
reset role;

-- ---------- T20 admin allowlist ----------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 't20admin@x.test'),
  ('00000000-0000-0000-0000-0000000000a2', 'portal-office@x.test'),
  ('00000000-0000-0000-0000-0000000000a3', 'someone@x.test')
  on conflict do nothing;
insert into public.t20_admins (user_id, email) values ('00000000-0000-0000-0000-0000000000a1', 't20admin@x.test') on conflict do nothing;
-- a portal admin who is NOT a T20 admin
insert into public.profiles (id, login_id, role, full_name) values
  ('00000000-0000-0000-0000-0000000000a2', 'T20OFFICE', 'admin', 'Portal Office') on conflict do nothing;

set role anon;
do $$ begin
  begin perform public.is_t20_admin(); raise exception 'FAILED: anon can call is_t20_admin';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot call is_t20_admin'; end;
  begin perform 1 from public.t20_admins; raise exception 'FAILED: anon read t20_admins';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read the admin list'; end;
  if public.t20_slots_taken() <> 0 then raise exception 'FAILED: slots count includes unverified teams'; end if;
  raise notice 'ok: visitors can read only the slot count';
end $$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
set role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.t20_registrations;
  if n <> 0 then raise exception 'FAILED: non-admin saw % registrations', n; end if;
  raise notice 'ok: a signed-in non-admin sees no registrations';
  update public.t20_registrations set payment_status = 'verified';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAILED: non-admin updated % rows', n; end if;
  raise notice 'ok: a signed-in non-admin cannot update registrations';
end $$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
set role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.t20_registrations;
  if n <> 0 then raise exception 'FAILED: portal office admin saw % registrations', n; end if;
  raise notice 'ok: a school-portal admin has no access to T20 registrations';
end $$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
set role authenticated;
do $$ declare n int; begin
  if not public.is_t20_admin() then raise exception 'FAILED: t20 admin not recognised'; end if;
  select count(*) into n from public.t20_registrations;
  if n < 1 then raise exception 'FAILED: t20 admin cannot read'; end if;
  raise notice 'ok: T20 admin can read registrations';
  update public.t20_registrations set payment_status = 'verified', office_note = 'UTR matches bank', reviewed_at = now() where ref = 'T20-ABC123';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAILED: t20 admin update touched % rows', n; end if;
  raise notice 'ok: T20 admin can verify a payment';
  begin update public.t20_registrations set school_name = 'Changed' where ref = 'T20-ABC123';
        raise exception 'FAILED: admin changed school_name';
  exception when insufficient_privilege then raise notice 'ok: T20 admin cannot edit the team''s own details'; end;
  begin update public.t20_registrations set payment_status = 'paid' where ref = 'T20-ABC123';
        raise exception 'FAILED: bad payment_status accepted';
  exception when check_violation then raise notice 'ok: unknown payment status rejected'; end;
  begin insert into public.t20_admins (user_id) values ('00000000-0000-0000-0000-0000000000a3');
        raise exception 'FAILED: browser user added an admin';
  exception when insufficient_privilege then raise notice 'ok: nobody can add admins from the browser'; end;
end $$;
reset role;
select 'T20 TESTS PASSED';
-- ---------- pay-first + tracking ----------
update public.t20_registrations set payment_status = 'pending', payment_txn_id = null where ref = 'T20-ABC123';
set role anon;
do $$ declare r text; j jsonb; begin
  begin perform public.t20_submit_payment('T20-ABC123', 'wrong-token-0123456789abcdef0123456789', 'UTR123456', current_date, 'https://drive.google.com/x');
        raise exception 'FAILED: wrong token accepted';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: payment needs the registering browser''s token'; end;
  begin perform public.t20_submit_payment('T20-ABC123', 'test-token-0123456789abcdef0123456789', 'bad utr!', current_date, 'https://drive.google.com/x');
        raise exception 'FAILED: bad UTR accepted';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: invalid UTR rejected'; end;
  begin perform public.t20_submit_payment('T20-ABC123', 'test-token-0123456789abcdef0123456789', 'UTR123456', current_date, 'javascript:alert(1)');
        raise exception 'FAILED: bad link accepted';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: non-https screenshot link rejected'; end;
  j := public.t20_registration_state('T20-ABC123', 'test-token-0123456789abcdef0123456789');
  if (j->>'payment_submitted')::boolean then raise exception 'FAILED: state before payment'; end if;
  r := public.t20_submit_payment('T20-ABC123', 'test-token-0123456789abcdef0123456789', 'UTR123456', current_date, 'https://drive.google.com/x');
  if r <> 'submitted' then raise exception 'FAILED: submit payment returned %', r; end if;
  j := public.t20_registration_state('T20-ABC123', 'test-token-0123456789abcdef0123456789');
  if not (j->>'payment_submitted')::boolean then raise exception 'FAILED: state after payment'; end if;
  raise notice 'ok: registering browser can add payment details and read its own state';
  if public.t20_registration_state('T20-ABC123', 'wrong-token-0123456789abcdef0123456789') is not null then raise exception 'FAILED: state leaked'; end if;
  raise notice 'ok: state not readable without the token';

  insert into public.t20_events (session_id, event, device, referrer, path) values ('11111111-1111-1111-1111-111111111111', 'page_view', 'mobile', 'https://wa.me/', '/t20/');
  raise notice 'ok: visitors can record events';
  begin insert into public.t20_events (session_id, event) values ('11111111-1111-1111-1111-111111111111', 'hacked'); raise exception 'FAILED: unknown event';
  exception when check_violation then raise notice 'ok: unknown event names rejected'; end;
  begin perform 1 from public.t20_events; raise exception 'FAILED: anon read events';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read events'; end;
  begin perform public.t20_funnel(); raise exception 'FAILED: anon funnel';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read the funnel'; end;

  perform public.t20_save_draft('22222222-2222-2222-2222-222222222222', 'draft-token-0123456789abcdef01234567', 1, 'school',
          '{"school_name":"Draft School","coach_whatsapp":"9876543210","evil":"x"}', null, 'mobile', null);
  perform public.t20_save_draft('22222222-2222-2222-2222-222222222222', 'draft-token-0123456789abcdef01234567', 2, 'declare',
          '{"coach_name":"Draft Coach"}', null, 'mobile', null);
  -- someone else trying to overwrite the same draft id without the token: silently ignored
  perform public.t20_save_draft('22222222-2222-2222-2222-222222222222', 'other-token-0123456789abcdef012345678', 1, 'x',
          '{"school_name":"Hijacked"}', null, 'mobile', null);
  begin perform 1 from public.t20_drafts; raise exception 'FAILED: anon read drafts';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read drafts'; end;
  begin update public.t20_drafts set data = '{}'; raise exception 'FAILED: anon update drafts';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot update drafts directly'; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
set role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.t20_drafts; if n <> 0 then raise exception 'FAILED: non-admin saw drafts'; end if;
  select count(*) into n from public.t20_events; if n <> 0 then raise exception 'FAILED: non-admin saw events'; end if;
  begin perform public.t20_funnel(); raise exception 'FAILED: non-admin funnel';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: non-admins cannot read drafts, events or funnel'; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
set role authenticated;
do $$ declare d record; n int; begin
  select * into d from public.t20_drafts where session_id = '22222222-2222-2222-2222-222222222222';
  if d.data->>'school_name' <> 'Draft School' or d.data->>'coach_name' <> 'Draft Coach' or d.data ? 'evil' or d.last_step <> 2 then
    raise exception 'FAILED: draft content %', d.data; end if;
  raise notice 'ok: draft merged, whitelisted keys only, not hijackable; admin can read it';
  select sessions into n from public.t20_funnel() where event = 'page_view';
  if n <> 1 then raise exception 'FAILED: funnel'; end if;
  raise notice 'ok: T20 admin can read the funnel';
end $$;
reset role;
select 'T20 PAY-FIRST + TRACKING TESTS PASSED';


-- ---------- 9 Dec: slots count only verified payments; cap at 8 ----------
insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
  manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations, client_token_hash)
select 'T20-CAP' || lpad(g::text, 3, '0'), 'cap@x.test', 'Cap School ' || g, 'A', 'P', 'C', '9876543210', 'c@x.test', 'M', '9876543210', 'Under 14', 11, true, true,
       encode(sha256(convert_to('cap-token-0123456789abcdef0123456789', 'UTF8')), 'hex')
  from generate_series(1, 9) g;
update public.t20_registrations set payment_status = 'verified' where ref in ('T20-CAP001','T20-CAP002','T20-CAP003','T20-CAP004','T20-CAP005','T20-CAP006','T20-CAP007');
-- one team awaiting verification, one rejected
update public.t20_registrations set payment_txn_id = 'UTR000001', payment_submitted_at = now() where ref = 'T20-CAP008';
update public.t20_registrations set payment_status = 'rejected' where ref = 'T20-CAP009';
set role anon;
do $$ begin
  if public.t20_slots_taken() <> 7 then raise exception 'FAILED: slots counted % (expected 7 verified)', public.t20_slots_taken(); end if;
  raise notice 'ok: public slot count = verified teams only';
end $$;
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
set role authenticated;
update public.t20_registrations set payment_status = 'verified' where ref = 'T20-CAP008';
do $$ begin
  if public.t20_slots_taken() <> 8 then raise exception 'FAILED: expected 8 verified'; end if;
  begin
    update public.t20_registrations set payment_status = 'verified' where ref = 'T20-CAP009';
    raise exception 'FAILED: 9th verified accepted';
  exception when raise_exception then
    if sqlerrm like 'FAILED%' then raise; end if;
    raise notice 'ok: a 9th verified payment is blocked';
  end;
  update public.t20_registrations set payment_status = 'verified', office_note = 'same' where ref = 'T20-CAP008';
  raise notice 'ok: re-saving an already verified row still works when full';
end $$;
reset role;
select 'T20 SLOT CAP TESTS PASSED';
