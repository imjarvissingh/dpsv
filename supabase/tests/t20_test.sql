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
select 'T20 TESTS PASSED';
