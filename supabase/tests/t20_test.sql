-- Access-rule tests for supabase/t20_registrations.sql. Run after schema.sql, production.sql and the
-- migration, on a scratch database:  psql -v ON_ERROR_STOP=1 -f supabase/tests/t20_test.sql
create or replace function pg_temp.players(n int) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('name', 'Player ' || i, 'dob', '2013-06-01', 'class', 'VII', 'role', 'Batter'))
  from generate_series(1, n) i
$$;
grant execute on function pg_temp.players(int) to anon;

set role anon;
insert into public.t20_registrations (ref, school_name, school_address, city, incharge_name, incharge_phone, incharge_email, captain_name, players, declarations)
values ('T20-ABC123', 'Test School', '1 Test Road', 'Varanasi', 'Teacher', '9876543210', 't@x.test', 'Player 1', pg_temp.players(11), true);
do $$ begin
  raise notice 'ok: visitor can submit a registration';
  begin perform 1 from public.t20_registrations; raise exception 'FAILED: anon read registrations';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read registrations'; end;
  begin update public.t20_registrations set payment_status = 'paid'; raise exception 'FAILED: anon update';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot update registrations'; end;
  begin insert into public.t20_registrations (ref, school_name, school_address, city, incharge_name, incharge_phone, incharge_email, captain_name, players, declarations, payment_status)
        values ('T20-ABC124', 'S', 'A', 'C', 'T', '9876543210', 't@x.test', 'P', pg_temp.players(11), true, 'paid');
        raise exception 'FAILED: anon set payment_status';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot set payment status'; end;
  begin insert into public.t20_registrations (ref, school_name, school_address, city, incharge_name, incharge_phone, incharge_email, captain_name, players, declarations)
        values ('T20-ABC125', 'S', 'A', 'C', 'T', '9876543210', 't@x.test', 'P', pg_temp.players(10), true);
        raise exception 'FAILED: 10 players accepted';
  exception when check_violation then raise notice 'ok: fewer than 11 players rejected'; end;
  begin insert into public.t20_registrations (ref, school_name, school_address, city, incharge_name, incharge_phone, incharge_email, captain_name, players, declarations)
        values ('T20-ABC126', 'S', 'A', 'C', 'T', '12345', 't@x.test', 'P', pg_temp.players(11), true);
        raise exception 'FAILED: bad phone accepted';
  exception when check_violation then raise notice 'ok: invalid phone rejected'; end;
  begin insert into public.t20_registrations (ref, school_name, school_address, city, incharge_name, incharge_phone, incharge_email, captain_name, players, declarations)
        values ('T20-ABC123', 'S', 'A', 'C', 'T', '9876543210', 't@x.test', 'P', pg_temp.players(11), true);
        raise exception 'FAILED: duplicate ref accepted';
  exception when unique_violation then raise notice 'ok: duplicate reference rejected'; end;
end $$;
reset role;
select 'T20 TESTS PASSED';
