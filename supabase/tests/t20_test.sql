-- Access-rule tests for supabase/t20_registrations.sql. Run after schema.sql, production.sql and the
-- migration, on a scratch database:  psql -v ON_ERROR_STOP=1 -f supabase/tests/t20_test.sql
set role anon;
insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
  manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations)
values ('T20-ABC123', 'form@x.test', 'Test School', '1 Test Road', 'Test Principal', 'Test Coach', '9876543210', 'coach@x.test',
  'Test Manager', '9876543211', 'Under 14', 13, true, true);
do $$ begin
  raise notice 'ok: visitor can submit a registration (payment details empty)';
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
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations)
        values ('T20-ABC125', 'a@x.test', 'S', 'A', 'P', 'C', '12345', 'c@x.test', 'M', '9876543210', 'Under 14', 11, true, true);
        raise exception 'FAILED: bad coach WhatsApp accepted';
  exception when check_violation then raise notice 'ok: invalid coach WhatsApp rejected'; end;
  begin insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations)
        values ('T20-ABC126', 'a@x.test', 'S', 'A', 'P', 'C', '9876543210', 'c@x.test', 'M', '9876543210', 'Under 14', 16, true, true);
        raise exception 'FAILED: squad of 16 accepted';
  exception when check_violation then raise notice 'ok: squad size outside 11-15 rejected'; end;
  begin insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations)
        values ('T20-ABC127', 'not-an-email', 'S', 'A', 'P', 'C', '9876543210', 'c@x.test', 'M', '9876543210', 'Under 14', 11, true, true);
        raise exception 'FAILED: bad email accepted';
  exception when check_violation then raise notice 'ok: invalid email rejected'; end;
  begin insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations, payment_screenshot_url)
        values ('T20-ABC128', 'a@x.test', 'S', 'A', 'P', 'C', '9876543210', 'c@x.test', 'M', '9876543210', 'Under 14', 11, true, true, 'javascript:alert(1)');
        raise exception 'FAILED: non-http screenshot link accepted';
  exception when check_violation then raise notice 'ok: non-http screenshot link rejected'; end;
  begin insert into public.t20_registrations (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
          manager_name, manager_phone, age_category, squad_size, deposit_ack, declarations)
        values ('T20-ABC123', 'a@x.test', 'S', 'A', 'P', 'C', '9876543210', 'c@x.test', 'M', '9876543210', 'Under 14', 11, true, true);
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
  if public.t20_slots_taken() < 1 then raise exception 'FAILED: slots count'; end if;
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
