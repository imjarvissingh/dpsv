-- DPS Varanasi ERP: production hardening, audit trail and bulk import.
-- Run AFTER schema.sql (SQL Editor, or psql). Safe to re-run. Contains no DROP statements.
--
-- What it adds
--   1. Tighter grants: website visitors (anon) can only read public notices and submit an
--      enquiry; nobody can TRUNCATE; helper functions are not callable without signing in.
--   2. Accounts without a school profile (for example from an accidental public sign-up)
--      see nothing at all, not even internal notices or holidays.
--   3. The User ID lookup used at sign-in is closed. Sign-in emails are derived from the
--      User ID instead (lower(login_id)@ACCOUNT_EMAIL_DOMAIN), so the database no longer
--      answers "does this ID exist?" to strangers.
--   4. An audit log of every change to school records (who, when, before, after),
--      readable by administrators only and impossible to edit from the portal.
--   5. import_rows(): validated bulk import with a dry run and a per-row report.

-- ---------- 1. grants ----------
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
grant select on public.notices to anon;
grant insert (child_name, class_applying, parent_name, phone, email, message) on public.enquiries to anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;

revoke execute on all functions in schema public from public, anon;
alter default privileges in schema public revoke execute on functions from public, anon;
grant execute on function public.my_role(), public.is_staff(), public.is_admin(),
  public.my_student_ids(), public.my_class_ids(),
  public.my_staff_class_ids(), public.my_staff_student_ids() to authenticated;
grant execute on function public.record_fee_payment(text) to authenticated;
-- 3. sign-in no longer looks up emails by User ID
revoke execute on function public.login_email(text) from authenticated;

-- trigger functions: fixed search_path (Supabase advisor 0011)
alter function public.stamp_author() set search_path = public;
alter function public.guard_leave() set search_path = public;

-- ---------- 2. no profile, no data ----------
create or replace function public.has_profile() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid())
$$;
revoke execute on function public.has_profile() from public, anon;
grant execute on function public.has_profile() to authenticated;

alter policy notices_public on public.notices to anon using (is_public);
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'notices' and policyname = 'notices_member') then
    create policy notices_member on public.notices for select to authenticated using (is_public or public.has_profile());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'notices' and policyname = 'notices_edit') then
    create policy notices_edit on public.notices for update to authenticated using (public.is_admin()) with check (public.is_admin());
  end if;
end $$;
alter policy holidays_read on public.holidays using (public.has_profile());

-- Profiles: nobody changes their own role or User ID except through an administrator.
-- (profiles_admin already limits writes to admins; this stops an admin locking themselves out.)
create or replace function public.guard_profile() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.id = auth.uid() and new.role <> old.role then
    raise exception 'You cannot change your own role. Ask another administrator.';
  end if;
  if tg_op = 'DELETE' and old.id = auth.uid() then
    raise exception 'You cannot delete your own account.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.login_id := upper(trim(new.login_id));
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'guard_profile') then
    create trigger guard_profile before insert or update or delete on public.profiles for each row execute function public.guard_profile();
  end if;
end $$;

-- ---------- input rules the screens also check ----------
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_login_id_format') then
    alter table public.profiles add constraint profiles_login_id_format check (login_id ~ '^[A-Z0-9][A-Z0-9._-]{1,31}$') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_phone_format') then
    alter table public.profiles add constraint profiles_phone_format check (phone is null or phone ~ '^[6-9][0-9]{9}$') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_name_length') then
    alter table public.profiles add constraint profiles_name_length check (length(full_name) between 1 and 100) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_name_length') then
    alter table public.students add constraint students_name_length check (length(full_name) between 1 and 100) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_id_format') then
    alter table public.students add constraint students_id_format check (id ~ '^[A-Z0-9][A-Z0-9/._-]{0,31}$') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_blood_group') then
    alter table public.students add constraint students_blood_group check (blood_group is null or blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_dob_range') then
    alter table public.students add constraint students_dob_range check (dob is null or dob between '1990-01-01' and current_date) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'classes_id_format') then
    alter table public.classes add constraint classes_id_format check (id ~ '^[A-Z0-9]{1,6}-[A-Z0-9]{1,4}$') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fee_term_length') then
    alter table public.fee_instalments add constraint fee_term_length check (length(term) between 1 and 60) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'marks_exam_length') then
    alter table public.marks add constraint marks_exam_length check (length(exam) between 1 and 60 and length(subject) between 1 and 60) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'marks_finite') then
    alter table public.marks add constraint marks_finite check (score = score and out_of = out_of) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'homework_subject_length') then
    alter table public.homework add constraint homework_subject_length check (length(subject) between 1 and 60) not valid;
  end if;
end $$;

-- ---------- 4. audit log ----------
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor       uuid,
  table_name  text not null,
  op          text not null,
  row_key     text,
  old_row     jsonb,
  new_row     jsonb
);
create index if not exists audit_log_at on public.audit_log (at desc);
alter table public.audit_log enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'audit_log' and policyname = 'audit_read') then
    create policy audit_read on public.audit_log for select to authenticated using (public.is_admin());
  end if;
end $$;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

-- Trigger arguments name the key columns, e.g. audit('student_id', 'day').
create or replace function public.audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; r jsonb; k text := ''; i int;
begin
  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  r := coalesce(n, o);
  for i in 0 .. tg_nargs - 1 loop
    k := k || case when i > 0 then ' / ' else '' end || coalesce(r ->> tg_argv[i], '');
  end loop;
  if tg_op = 'UPDATE' and o = n then return null; end if;
  insert into public.audit_log (actor, table_name, op, row_key, old_row, new_row)
  values (auth.uid(), tg_table_name, tg_op, k, o, n);
  return null;
end $$;
revoke execute on function public.audit() from public, anon, authenticated;

do $$ declare t record; begin
  for t in select * from (values
      ('profiles', 'insert or update or delete', array['login_id']),
      ('classes', 'insert or update or delete', array['id']),
      ('students', 'insert or update or delete', array['id']),
      ('guardians', 'insert or update or delete', array['parent_id', 'student_id']),
      ('staff', 'insert or update or delete', array['profile_id']),
      ('attendance', 'update or delete', array['student_id', 'day']),   -- first marking is not logged, corrections are
      ('fee_instalments', 'insert or update or delete', array['student_id', 'term']),
      ('marks', 'insert or update or delete', array['student_id', 'exam', 'subject']),
      ('notices', 'insert or update or delete', array['id']),
      ('leave_requests', 'update or delete', array['id']),
      ('holidays', 'insert or update or delete', array['day']),
      ('timetable', 'insert or update or delete', array['class_id', 'weekday']),
      ('homework', 'update or delete', array['id']),
      ('staff_classes', 'insert or update or delete', array['staff_id', 'class_id']),
      ('payments', 'insert or update or delete', array['id']),
      ('enquiries', 'update or delete', array['id'])
    ) v(tbl, ops, keys)
  loop
    if not exists (select 1 from pg_trigger where tgname = 'audit_' || t.tbl) then
      execute format('create trigger %I after %s on public.%I for each row execute function public.audit(%s)',
        'audit_' || t.tbl, t.ops, t.tbl, (select string_agg(quote_literal(k), ', ') from unnest(t.keys) k));
    end if;
  end loop;
end $$;

-- ---------- 5. bulk import ----------
create table if not exists public.import_batches (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  imported_by uuid default auth.uid(),
  kind        text not null,
  file_name   text,
  total       integer not null,
  inserted    integer not null,
  updated     integer not null
);
alter table public.import_batches enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'import_batches' and policyname = 'import_batches_admin') then
    create policy import_batches_admin on public.import_batches for all to authenticated using (public.is_admin()) with check (public.is_admin());
  end if;
end $$;
revoke all on public.import_batches from anon;
revoke update, delete, truncate on public.import_batches from authenticated;
grant select, insert on public.import_batches to authenticated;

-- import_rows(kind, rows, commit, file_name) -> {total, inserted, updated, errors: [{row, message}]}
-- Runs as the caller, so row level security still applies (only administrators can write).
-- Every row is tried; if any row fails, or commit is false (dry run), nothing is kept.
-- Re-importing the same file is safe: existing records are updated, not duplicated.
create or replace function public.import_rows(p_kind text, p_rows jsonb, p_commit boolean default false, p_file_name text default null)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  r jsonb; idx int := 0; ins int := 0; upd int := 0; was_insert boolean;
  errs jsonb := '[]'::jsonb; total int; pid uuid; msg text;
begin
  if not public.is_admin() then raise exception 'Only an administrator can import records.'; end if;
  if jsonb_typeof(p_rows) <> 'array' then raise exception 'rows must be a list'; end if;
  total := jsonb_array_length(p_rows);
  if total > 2000 then raise exception 'Send at most 2000 rows at a time.'; end if;
  if p_kind not in ('classes', 'students', 'guardians', 'staff', 'attendance', 'fees', 'marks', 'holidays', 'timetable') then
    raise exception 'Unknown import type %', p_kind;
  end if;

  begin
    for r in select * from jsonb_array_elements(p_rows) loop
      idx := idx + 1;
      begin
        if p_kind = 'classes' then
          insert into classes (id, class_name, section, annual_fee, subjects, class_teacher)
          values (upper(r->>'class_id'), upper(r->>'class_name'), upper(r->>'section'),
                  coalesce((r->>'annual_fee')::int, 0),
                  coalesce((select array_agg(trim(x)) from unnest(string_to_array(r->>'subjects', ';')) x where trim(x) <> ''), '{}'),
                  (select id from profiles where login_id = upper(nullif(r->>'class_teacher_login_id', ''))))
          on conflict (id) do update set class_name = excluded.class_name, section = excluded.section,
            annual_fee = excluded.annual_fee, subjects = excluded.subjects,
            class_teacher = coalesce(excluded.class_teacher, classes.class_teacher)
          returning (xmax = 0) into was_insert;
          if nullif(r->>'class_teacher_login_id', '') is not null
             and not exists (select 1 from profiles where login_id = upper(r->>'class_teacher_login_id')) then
            raise exception 'class teacher % has no account yet', r->>'class_teacher_login_id';
          end if;

        elsif p_kind = 'students' then
          if not exists (select 1 from classes where id = upper(r->>'class_id')) then
            raise exception 'class % does not exist (import classes first)', r->>'class_id';
          end if;
          insert into students (id, full_name, class_id, roll_no, admission_no, dob, house, blood_group, transport, active, profile_id)
          values (upper(r->>'student_id'), r->>'full_name', upper(r->>'class_id'), (r->>'roll_no')::int,
                  nullif(r->>'admission_no', ''), nullif(r->>'dob', '')::date, nullif(r->>'house', ''),
                  upper(nullif(r->>'blood_group', '')), nullif(r->>'transport', ''),
                  coalesce(nullif(r->>'active', '')::boolean, true),
                  (select id from profiles where login_id = upper(r->>'student_id') and role = 'student'))
          on conflict (id) do update set full_name = excluded.full_name, class_id = excluded.class_id,
            roll_no = excluded.roll_no, admission_no = excluded.admission_no, dob = excluded.dob, house = excluded.house,
            blood_group = excluded.blood_group, transport = excluded.transport, active = excluded.active,
            profile_id = coalesce(excluded.profile_id, students.profile_id)
          returning (xmax = 0) into was_insert;

        elsif p_kind = 'guardians' then
          select id into pid from profiles where login_id = upper(r->>'parent_login_id') and role = 'parent';
          if pid is null then raise exception 'parent account % does not exist (create accounts first)', r->>'parent_login_id'; end if;
          insert into guardians (parent_id, student_id, relation)
          values (pid, upper(r->>'student_id'), nullif(r->>'relation', ''))
          on conflict (parent_id, student_id) do update set relation = excluded.relation
          returning (xmax = 0) into was_insert;

        elsif p_kind = 'staff' then
          select id into pid from profiles where login_id = upper(r->>'login_id') and role in ('staff', 'admin');
          if pid is null then raise exception 'staff account % does not exist (create accounts first)', r->>'login_id'; end if;
          insert into staff (profile_id, designation, department, joined_on, casual_leave, sick_leave, earned_leave)
          values (pid, nullif(r->>'designation', ''), nullif(r->>'department', ''), nullif(r->>'joined_on', '')::date,
                  coalesce(nullif(r->>'casual_leave', '')::int, 8), coalesce(nullif(r->>'sick_leave', '')::int, 10),
                  coalesce(nullif(r->>'earned_leave', '')::int, 0))
          on conflict (profile_id) do update set designation = excluded.designation, department = excluded.department,
            joined_on = excluded.joined_on, casual_leave = excluded.casual_leave, sick_leave = excluded.sick_leave,
            earned_leave = excluded.earned_leave
          returning (xmax = 0) into was_insert;

        elsif p_kind = 'attendance' then
          insert into attendance (student_id, day, status)
          values (upper(r->>'student_id'), (r->>'date')::date, upper(r->>'status'))
          on conflict (student_id, day) do update set status = excluded.status
          returning (xmax = 0) into was_insert;

        elsif p_kind = 'fees' then
          insert into fee_instalments (student_id, term, amount, due_on, paid_on, receipt_no, recorded_by)
          values (upper(r->>'student_id'), r->>'term', (r->>'amount')::int, (r->>'due_on')::date,
                  nullif(r->>'paid_on', '')::date, nullif(r->>'receipt_no', ''),
                  case when nullif(r->>'paid_on', '') is not null then auth.uid() end)
          on conflict (student_id, term) do update set amount = excluded.amount, due_on = excluded.due_on,
            paid_on = excluded.paid_on, receipt_no = excluded.receipt_no, recorded_by = excluded.recorded_by
          returning (xmax = 0) into was_insert;

        elsif p_kind = 'marks' then
          if (r->>'score')::numeric <> (r->>'score')::numeric
             or (r->>'out_of')::numeric <> (r->>'out_of')::numeric
             or (r->>'out_of')::numeric <= 0 then
            raise exception 'marks must be ordinary numbers and out_of must be greater than 0';
          end if;
          insert into marks (student_id, exam, subject, score, out_of)
          values (upper(r->>'student_id'), r->>'exam', r->>'subject', (r->>'score')::numeric, (r->>'out_of')::numeric)
          on conflict (student_id, exam, subject) do update set score = excluded.score, out_of = excluded.out_of
          returning (xmax = 0) into was_insert;

        elsif p_kind = 'holidays' then
          insert into holidays (day, name) values ((r->>'date')::date, r->>'name')
          on conflict (day) do update set name = excluded.name
          returning (xmax = 0) into was_insert;

        elsif p_kind = 'timetable' then
          insert into timetable (class_id, weekday, periods)
          values (upper(r->>'class_id'), (r->>'weekday')::smallint,
                  array(select coalesce(r->>('p' || g), '') from generate_series(1, 8) g))
          on conflict (class_id, weekday) do update set periods = excluded.periods
          returning (xmax = 0) into was_insert;
        end if;

        if was_insert then ins := ins + 1; else upd := upd + 1; end if;
      exception when others then
        get stacked diagnostics msg = message_text;
        errs := errs || jsonb_build_object('row', idx, 'message', msg);
      end;
    end loop;

    if p_commit and jsonb_array_length(errs) = 0 then
      insert into import_batches (kind, file_name, total, inserted, updated) values (p_kind, left(p_file_name, 200), total, ins, upd);
    else
      raise exception using errcode = 'P0001', message = '__dpsv_rollback__';
    end if;
  exception when others then
    get stacked diagnostics msg = message_text;
    if msg <> '__dpsv_rollback__' then raise; end if;
  end;

  return jsonb_build_object('total', total, 'inserted', ins, 'updated', upd, 'errors', errs,
    'committed', p_commit and jsonb_array_length(errs) = 0);
end $$;
revoke execute on function public.import_rows(text, jsonb, boolean, text) from public, anon;
grant execute on function public.import_rows(text, jsonb, boolean, text) to authenticated;

-- Payments are written by the payments Edge Function (service role), not from the browser.
revoke insert, update, delete, truncate on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
revoke all on public.staff_classes from anon;
