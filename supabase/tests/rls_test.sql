-- Access-rule tests for schema.sql. Run on a scratch database after supabase_stub.sql and schema.sql:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
-- Every check raises an exception on failure; the last line prints ALL RLS TESTS PASSED.

-- fixture accounts (in Supabase these come from create-accounts.mjs)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'dpsv1001@x.test'),
  ('00000000-0000-0000-0000-000000000002', 's-24017@x.test'),
  ('00000000-0000-0000-0000-000000000003', 't-0042@x.test'),
  ('00000000-0000-0000-0000-000000000004', 'a-0005@x.test'),
  ('00000000-0000-0000-0000-000000000005', 'dpsv2002@x.test'),
  ('00000000-0000-0000-0000-000000000006', 't-0017@x.test');
insert into public.profiles (id, login_id, role, full_name) values
  ('00000000-0000-0000-0000-000000000001', 'DPSV1001', 'parent', 'Sharma family'),
  ('00000000-0000-0000-0000-000000000002', 'S-24017', 'student', 'Aarav Sharma'),
  ('00000000-0000-0000-0000-000000000003', 'T-0042', 'staff', 'Kavita Rao'),
  ('00000000-0000-0000-0000-000000000004', 'A-0005', 'admin', 'Accounts'),
  ('00000000-0000-0000-0000-000000000005', 'DPSV2002', 'parent', 'Other family'),
  ('00000000-0000-0000-0000-000000000006', 'T-0017', 'staff', 'Neha Mishra');

\i supabase/seed-demo.sql

-- second family with a child the first family must never see
insert into public.students (id, full_name, class_id, roll_no) values ('S-99999', 'Other Child', 'IX-B', 20);
insert into public.guardians values ('00000000-0000-0000-0000-000000000005', 'S-99999', 'Parent');
insert into public.fee_instalments (student_id, term, amount, due_on) values ('S-99999', 'Quarter 3 (Oct to Dec)', 1000, '2026-10-10');
insert into public.marks values ('S-99999', 'Half-Yearly 2026', 'English', 50, 100);
insert into public.notices (title, body, is_public) values ('Staff only', 'Internal', false);

create or replace function pg_temp.act_as(login text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',
    coalesce((select id::text from public.profiles where login_id = login), ''), false);
end $$;
create or replace function pg_temp.expect(ok boolean, what text) returns void language plpgsql as $$
begin if not ok then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;

grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------- parent ----------
select pg_temp.act_as('DPSV1001');
set role authenticated;
select pg_temp.expect((select count(*) from students) = 2, 'parent sees exactly their 2 children');
select pg_temp.expect(not exists (select 1 from students where id = 'S-99999'), 'parent cannot see another family''s child');
select pg_temp.expect(not exists (select 1 from fee_instalments where student_id = 'S-99999'), 'parent cannot see other fees');
select pg_temp.expect(not exists (select 1 from marks where student_id = 'S-99999'), 'parent cannot see other marks');
select pg_temp.expect((select count(*) from attendance where student_id not in ('S-24017', 'S-27102')) = 0, 'parent attendance limited to own children');
select pg_temp.expect((select count(*) from homework) = 3, 'parent sees homework for both children''s classes');
select pg_temp.expect((select count(*) from staff) = 0, 'parent cannot read staff HR records');
select pg_temp.expect((select count(*) from leave_requests) = 0, 'parent cannot read leave');
select pg_temp.expect((select count(*) from notices where not is_public) = 1, 'signed-in users see internal notices');
do $$ begin
  begin insert into attendance (student_id, day, status) values ('S-24017', '2026-11-30', 'P');
        raise exception 'FAILED: parent marked attendance';
  exception when insufficient_privilege then raise notice 'ok: parent cannot mark attendance'; end;
  begin insert into marks values ('S-24017', 'X', 'English', 100, 100);
        raise exception 'FAILED: parent entered marks';
  exception when insufficient_privilege then raise notice 'ok: parent cannot enter marks'; end;
end $$;
update fee_instalments set paid_on = current_date where student_id = 'S-24017';
select pg_temp.expect((select count(*) from fee_instalments where student_id = 'S-24017' and paid_on = current_date) = 0, 'parent cannot mark own fees paid');
do $$ begin
  begin perform record_fee_payment('S-24017'); raise exception 'FAILED: parent recorded a payment';
  exception when raise_exception then
    if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: parent cannot call record_fee_payment';
  end;
end $$;
update profiles set role = 'admin' where login_id = 'DPSV1001';
select pg_temp.expect((select role from profiles where login_id = 'DPSV1001') = 'parent', 'parent cannot promote themselves');
reset role;

-- ---------- student ----------
select pg_temp.act_as('S-24017');
set role authenticated;
select pg_temp.expect((select count(*) from students) = 1 and (select id from students) = 'S-24017', 'student sees only themselves');
select pg_temp.expect((select count(*) from guardians) = 0, 'student cannot list guardians');
select pg_temp.expect((select count(*) from fee_instalments) > 0 and not exists (select 1 from fee_instalments where student_id <> 'S-24017'), 'student sees only their own fees');
reset role;

-- ---------- staff ----------
select pg_temp.act_as('T-0042');
set role authenticated;
select pg_temp.expect((select count(*) from students) = 4, 'staff see only students in their assigned classes');
select pg_temp.expect(not exists (select 1 from students where class_id = 'IV-A'), 'staff cannot see another section');
select pg_temp.expect((select count(*) from fee_instalments) = 0, 'staff cannot read fee records');
insert into attendance (student_id, day, status, marked_by) values ('S-99999', '2026-11-30', 'A', '00000000-0000-0000-0000-000000000004');
select pg_temp.expect((select marked_by from attendance where student_id = 'S-99999' and day = '2026-11-30') = '00000000-0000-0000-0000-000000000003', 'attendance stamped with the real marker');
reset role;
select pg_temp.act_as('T-0017');
set role authenticated;
do $$ begin
  begin insert into attendance (student_id, day, status) values ('S-99999', '2026-12-01', 'P');
        raise exception 'FAILED: other-class teacher marked attendance';
  exception when others then
    if sqlerrm like 'FAILED%' then raise; end if;
    raise notice 'ok: staff cannot mark attendance outside assigned classes';
  end;
end $$;
reset role;
select pg_temp.act_as('T-0042');
set role authenticated;
insert into marks values ('S-99999', 'Unit Test 2', 'English', 18, 20);
insert into notices (title, body, tag) values ('Winter uniform', 'From Monday', 'Circular');
insert into leave_requests (staff_id, leave_type, from_day, to_day, reason, status)
  values ('00000000-0000-0000-0000-000000000006', 'casual', '2026-12-10', '2026-12-11', 'Family', 'approved');
select pg_temp.expect((select staff_id = '00000000-0000-0000-0000-000000000003' and status = 'pending' from leave_requests order by id desc limit 1), 'leave filed as self and pending, whatever was sent');
update leave_requests set status = 'approved';
select pg_temp.expect(not exists (select 1 from leave_requests where status = 'approved' and decided_by is not null), 'staff cannot approve leave');
do $$ begin
  begin perform record_fee_payment('S-99999'); raise exception 'FAILED: staff recorded payment';
  exception when raise_exception then
    if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: non-accounts staff cannot record payments';
  end;
  begin insert into marks values ('S-99999', 'Unit Test 3', 'Hindi', 25, 20); raise exception 'FAILED: mark above max';
  exception when check_violation then raise notice 'ok: mark above maximum rejected'; end;
end $$;
reset role;

-- ---------- admin ----------
select pg_temp.act_as('A-0005');
set role authenticated;
select pg_temp.expect(record_fee_payment('S-99999') = 1, 'accounts records the overdue instalment');
select pg_temp.expect((select receipt_no is not null from fee_instalments where student_id = 'S-99999'), 'receipt number issued');
update leave_requests set status = 'approved' where status = 'pending';
select pg_temp.expect((select decided_by = '00000000-0000-0000-0000-000000000004' from leave_requests order by id desc limit 1), 'admin approval recorded');
reset role;

-- ---------- anonymous visitor ----------
select pg_temp.act_as('nobody');
set role anon;
select pg_temp.expect((select count(*) from notices) >= 2 and not exists (select 1 from notices where not is_public), 'website visitors see only public notices');
do $$ begin
  begin perform 1 from students; raise exception 'FAILED: anon read students';
  exception when insufficient_privilege then raise notice 'ok: anon cannot read students'; end;
end $$;
do $$ begin
  begin perform login_email('dpsv1001'); raise exception 'FAILED: anon looked up a sign-in email';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot look up sign-in emails'; end;
  begin perform is_admin(); raise exception 'FAILED: anon called a helper';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot call helper functions'; end;
  begin perform 1 from audit_log; raise exception 'FAILED: anon read audit log';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read the audit log'; end;
end $$;
insert into enquiries (child_name, class_applying, parent_name, phone) values ('Child', 'IV', 'Parent', '9876543210');
select pg_temp.expect(true, 'website visitor can submit an enquiry');
do $$ begin
  begin perform 1 from enquiries; raise exception 'FAILED: anon read enquiries';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read enquiries'; end;
  begin insert into enquiries (child_name, class_applying, parent_name, phone) values ('C', 'IV', 'P', '12345');
        raise exception 'FAILED: bad phone accepted';
  exception when check_violation then raise notice 'ok: invalid phone rejected'; end;
end $$;
reset role;

select pg_temp.act_as('DPSV1001');
set role authenticated;
select pg_temp.expect((select count(*) from enquiries) = 0, 'parents cannot read enquiries');
reset role;
select pg_temp.act_as('T-0042');
set role authenticated;
select pg_temp.expect((select count(*) from enquiries) = 0, 'staff cannot read enquiries');
reset role;
select pg_temp.act_as('A-0005');
set role authenticated;
select pg_temp.expect((select count(*) from enquiries) = 1, 'office can read enquiries');
reset role;

-- ---------- production hardening ----------
-- an auth account with no school profile (e.g. from an accidental public sign-up) sees nothing
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000ff', 'stranger@x.test');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000ff', false);
set role authenticated;
select pg_temp.expect(not exists (select 1 from notices where not is_public), 'account without profile cannot read internal notices');
select pg_temp.expect((select count(*) from holidays) = 0, 'account without profile cannot read holidays');
select pg_temp.expect((select count(*) from students) = 0 and (select count(*) from profiles) = 0, 'account without profile sees no people');
do $$ begin
  begin insert into profiles (id, login_id, role, full_name) values (auth.uid(), 'X-1', 'admin', 'Me');
        raise exception 'FAILED: stranger created a profile';
  exception when insufficient_privilege then raise notice 'ok: stranger cannot create their own profile'; end;
  begin perform import_rows('students', '[]'::jsonb, true); raise exception 'FAILED: stranger imported';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: stranger cannot import'; end;
end $$;
reset role;

-- staff cannot import, read the audit log, or delete notices
select pg_temp.act_as('T-0042');
set role authenticated;
select pg_temp.expect((select count(*) from audit_log) = 0, 'staff cannot read the audit log');
do $$ begin
  begin perform import_rows('holidays', '[{"date":"2026-12-25","name":"Christmas"}]'::jsonb, true); raise exception 'FAILED: staff imported';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: staff cannot import'; end;
  begin truncate students; raise exception 'FAILED: truncate';
  exception when insufficient_privilege then raise notice 'ok: nobody can truncate'; end;
end $$;
reset role;

-- admin: dry run keeps nothing, errors are reported per row, commit is all-or-nothing
select pg_temp.act_as('A-0005');
set role authenticated;
select pg_temp.expect((import_rows('students', '[{"student_id":"s-50001","full_name":"New Child","class_id":"ix-b","roll_no":"30"}]'::jsonb, false))->>'inserted' = '1', 'dry run reports one new student');
select pg_temp.expect(not exists (select 1 from students where id = 'S-50001'), 'dry run saved nothing');
select pg_temp.expect(jsonb_array_length((import_rows('students', '[{"student_id":"S-50001","full_name":"Ok","class_id":"IX-B","roll_no":"30"},{"student_id":"S-50002","full_name":"Bad","class_id":"XII-Z","roll_no":"1"}]'::jsonb, true))->'errors') = 1, 'bad row reported');
select pg_temp.expect(not exists (select 1 from students where id = 'S-50001'), 'one bad row means nothing is imported');
select pg_temp.expect((import_rows('students', '[{"student_id":"S-50001","full_name":"Ok","class_id":"IX-B","roll_no":"30"}]'::jsonb, true, 'students.csv'))->>'committed' = 'true', 'clean import commits');
select pg_temp.expect((import_rows('students', '[{"student_id":"S-50001","full_name":"Ok Renamed","class_id":"IX-B","roll_no":"30"}]'::jsonb, true))->>'updated' = '1', 're-import updates instead of duplicating');
select pg_temp.expect((select full_name from students where id = 'S-50001') = 'Ok Renamed', 'update applied');
select pg_temp.expect((import_rows('attendance', '[{"student_id":"S-50001","date":"2026-07-01","status":"p"}]'::jsonb, true))->>'committed' = 'true', 'attendance history imports');
select pg_temp.expect((import_rows('marks', '[{"student_id":"S-50001","exam":"Half-Yearly 2025","subject":"English","score":"120","out_of":"100"}]'::jsonb, true))->>'committed' = 'false', 'marks above maximum rejected in import');
select pg_temp.expect((select count(*) from import_batches) = 3, 'each committed import is logged');
select pg_temp.expect(exists (select 1 from audit_log where table_name = 'students' and row_key = 'S-50001' and op = 'UPDATE' and actor = '00000000-0000-0000-0000-000000000004'), 'changes are in the audit log with who made them');
update notices set title = 'Edited' where title = 'Winter uniform';
select pg_temp.expect(exists (select 1 from notices where title = 'Edited'), 'admin can edit a notice');
do $$ begin
  begin update profiles set role = 'staff' where login_id = 'A-0005'; raise exception 'FAILED: admin demoted self';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: admin cannot change own role'; end;
  begin delete from audit_log; raise exception 'FAILED: audit deleted';
  exception when insufficient_privilege then raise notice 'ok: audit log cannot be deleted'; end;
end $$;
reset role;

select 'ALL RLS TESTS PASSED';
