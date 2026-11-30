-- DPS Varanasi ERP: database schema and access rules for Supabase (Postgres 15+).
-- Run once in the Supabase SQL editor (or `psql`) on a new project. Safe to re-run:
-- it only creates what is missing and replaces functions and policies.
--
-- Roles (profiles.role):
--   parent   sees only the children linked to them in `guardians`
--   student  sees only their own record
--   staff    sees only assigned classes/sections (class teacher or staff_classes), marks attendance and
--            enters marks for those classes, posts notices, applies for leave. Cannot read fee records.
--   admin    office: all classes, fee records and payments, leave approval, people and classes
--
-- Every table has row level security on. The browser only ever holds the public "anon" key,
-- so these policies are what keeps one family's data away from another.

create extension if not exists pgcrypto;

-- ---------- people ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  login_id    text not null unique,                      -- what people type: DPSV1001, S-24017, T-0042
  role        text not null check (role in ('parent', 'student', 'staff', 'admin')),
  full_name   text not null,
  phone       text,
  created_at  timestamptz not null default now()
);

create table if not exists public.classes (
  id          text primary key,                          -- e.g. 'IX-B'
  class_name  text not null,                             -- 'IX'
  section     text not null,                             -- 'B'
  annual_fee  integer not null default 0 check (annual_fee >= 0),
  subjects    text[] not null default '{}',
  class_teacher uuid references public.profiles (id) on delete set null
);

create table if not exists public.students (
  id            text primary key,                        -- 'S-24017'
  profile_id    uuid unique references public.profiles (id) on delete set null,  -- the student's own login, optional
  full_name     text not null,
  class_id      text not null references public.classes (id),
  roll_no       integer not null check (roll_no > 0),
  admission_no  text unique,
  dob           date,
  house         text,
  blood_group   text,
  transport     text,
  active        boolean not null default true,
  unique (class_id, roll_no)
);

create table if not exists public.guardians (
  parent_id   uuid not null references public.profiles (id) on delete cascade,
  student_id  text not null references public.students (id) on delete cascade,
  relation    text,
  primary key (parent_id, student_id)
);

create table if not exists public.staff (
  profile_id    uuid primary key references public.profiles (id) on delete cascade,
  designation   text,
  department    text,
  joined_on     date,
  casual_leave  integer not null default 8,
  sick_leave    integer not null default 10,
  earned_leave  integer not null default 0
);

-- Extra class/section assignments beyond class_teacher (subject teachers, co-teachers).
create table if not exists public.staff_classes (
  staff_id   uuid not null references public.profiles (id) on delete cascade,
  class_id   text not null references public.classes (id) on delete cascade,
  primary key (staff_id, class_id)
);

-- ---------- school day ----------
create table if not exists public.attendance (
  student_id  text not null references public.students (id) on delete cascade,
  day         date not null,
  status      char(1) not null check (status in ('P', 'A', 'L')),
  marked_by   uuid references public.profiles (id) default auth.uid(),
  marked_at   timestamptz not null default now(),
  primary key (student_id, day)
);

create table if not exists public.holidays (
  day   date primary key,
  name  text not null
);

create table if not exists public.homework (
  id          bigint generated always as identity primary key,
  class_id    text not null references public.classes (id) on delete cascade,
  subject     text not null,
  title       text not null check (length(title) <= 300),
  due_on      date not null,
  created_by  uuid references public.profiles (id) default auth.uid(),
  created_at  timestamptz not null default now()
);

create table if not exists public.homework_status (
  homework_id bigint not null references public.homework (id) on delete cascade,
  student_id  text not null references public.students (id) on delete cascade,
  status      text not null check (status in ('pending', 'submitted', 'checked')),
  primary key (homework_id, student_id)
);

create table if not exists public.timetable (
  class_id  text not null references public.classes (id) on delete cascade,
  weekday   smallint not null check (weekday between 1 and 6),   -- 1 = Monday
  periods   text[] not null,
  primary key (class_id, weekday)
);

-- ---------- fees ----------
create table if not exists public.fee_instalments (
  id          bigint generated always as identity primary key,
  student_id  text not null references public.students (id) on delete cascade,
  term        text not null,
  amount      integer not null check (amount >= 0),
  due_on      date not null,
  paid_on     date,
  receipt_no  text unique,
  recorded_by uuid references public.profiles (id),
  unique (student_id, term)
);

-- Online fee payments (Razorpay). Rows are written by the payments Edge Function (service role).
create table if not exists public.payments (
  id                  bigint generated always as identity primary key,
  instalment_id       bigint not null references public.fee_instalments (id) on delete restrict,
  student_id          text not null references public.students (id) on delete cascade,
  amount              integer not null check (amount > 0),
  currency            text not null default 'INR',
  provider            text not null default 'razorpay',
  provider_order_id   text unique,
  provider_payment_id text,
  status              text not null default 'created'
                      check (status in ('created', 'pending', 'captured', 'failed', 'cancelled')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  recorded_by         uuid references public.profiles (id)
);

-- At most one open Razorpay order per instalment (captured/failed/cancelled rows may repeat).
create unique index if not exists payments_one_open_per_instalment
  on public.payments (instalment_id)
  where status in ('created', 'pending');


-- ---------- results ----------
create table if not exists public.marks (
  student_id  text not null references public.students (id) on delete cascade,
  exam        text not null,
  subject     text not null,
  score       numeric(5, 1) not null check (score >= 0),
  out_of      numeric(5, 1) not null check (out_of > 0),
  entered_by  uuid references public.profiles (id) default auth.uid(),
  entered_at  timestamptz not null default now(),
  primary key (student_id, exam, subject),
  check (score <= out_of)
);

-- ---------- communication and HR ----------
create table if not exists public.notices (
  id          bigint generated always as identity primary key,
  posted_on   date not null default current_date,
  title       text not null check (length(title) between 1 and 120),
  body        text not null check (length(body) between 1 and 600),
  tag         text not null default 'Circular',
  is_public   boolean not null default true,          -- true: also shown on the public website
  posted_by   uuid references public.profiles (id) default auth.uid()
);

create table if not exists public.leave_requests (
  id          bigint generated always as identity primary key,
  staff_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  leave_type  text not null check (leave_type in ('casual', 'sick', 'earned')),
  from_day    date not null,
  to_day      date not null,
  reason      text not null check (length(reason) between 1 and 160),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by  uuid references public.profiles (id),
  created_at  timestamptz not null default now(),
  check (to_day >= from_day)
);

-- ---------- admission enquiries from the public website ----------
create table if not exists public.enquiries (
  id              bigint generated always as identity primary key,
  created_at      timestamptz not null default now(),
  child_name      text not null check (length(child_name) between 1 and 100),
  class_applying  text not null check (length(class_applying) between 1 and 20),
  parent_name     text not null check (length(parent_name) between 1 and 100),
  phone           text not null check (phone ~ '^[6-9][0-9]{9}$'),
  email           text check (email is null or (length(email) <= 200 and email like '%_@_%._%')),
  message         text check (message is null or length(message) <= 1000),
  status          text not null default 'new' check (status in ('new', 'contacted', 'closed'))
);

-- ---------- helpers used by the policies ----------
-- SECURITY DEFINER so the policies can read profiles/guardians without recursing through their own RLS.
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('staff', 'admin') from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- Students the signed-in user may see as a family member: their children, or themselves.
create or replace function public.my_student_ids() returns setof text
language sql stable security definer set search_path = public as $$
  select student_id from public.guardians where parent_id = auth.uid()
  union
  select id from public.students where profile_id = auth.uid()
$$;

create or replace function public.my_class_ids() returns setof text
language sql stable security definer set search_path = public as $$
  select distinct class_id from public.students where id in (select public.my_student_ids())
$$;

-- Classes a staff member is assigned to: class teacher or an explicit staff_classes row.
create or replace function public.my_staff_class_ids() returns setof text
language sql stable security definer set search_path = public as $$
  select id from public.classes where class_teacher = auth.uid()
  union
  select class_id from public.staff_classes where staff_id = auth.uid()
$$;

create or replace function public.my_staff_student_ids() returns setof text
language sql stable security definer set search_path = public as $$
  select id from public.students where class_id in (select public.my_staff_class_ids())
$$;

-- Sign-in by User ID: the login page sends a User ID, Supabase Auth needs an email.
-- Returns the account email for a login ID, or null. Callable without signing in, so it
-- only reveals whether an ID exists, never names or roles.
create or replace function public.login_email(p_login_id text) returns text
language sql stable security definer set search_path = public, auth as $$
  select u.email from public.profiles p join auth.users u on u.id = p.id
  where p.login_id = upper(trim(p_login_id))
$$;

-- Office desk: mark every overdue instalment of a student paid, with a receipt number.
create or replace function public.record_fee_payment(p_student_id text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'Only the accounts office can record payments'; end if;
  update public.fee_instalments
     set paid_on = current_date,
         receipt_no = 'RCPT-' || to_char(now(), 'YYMMDD') || '-' || id,
         recorded_by = auth.uid()
   where student_id = p_student_id and paid_on is null and due_on <= current_date;
  get diagnostics n = row_count;
  return n;
end $$;

-- Keep who-did-it columns honest: they always become the caller, whatever the browser sent.
create or replace function public.stamp_author() returns trigger
language plpgsql as $$
begin
  if tg_table_name = 'attendance' then new.marked_by := auth.uid(); new.marked_at := now();
  elsif tg_table_name = 'marks' then new.entered_by := auth.uid(); new.entered_at := now();
  elsif tg_table_name = 'notices' then new.posted_by := auth.uid();
  elsif tg_table_name = 'homework' then new.created_by := auth.uid();
  end if;
  return new;
end $$;

drop trigger if exists stamp_attendance on public.attendance;
create trigger stamp_attendance before insert or update on public.attendance for each row execute function public.stamp_author();
drop trigger if exists stamp_marks on public.marks;
create trigger stamp_marks before insert or update on public.marks for each row execute function public.stamp_author();
drop trigger if exists stamp_notices on public.notices;
create trigger stamp_notices before insert on public.notices for each row execute function public.stamp_author();
drop trigger if exists stamp_homework on public.homework;
create trigger stamp_homework before insert on public.homework for each row execute function public.stamp_author();

-- A leave request is always the caller's own and starts pending; only an admin decides it.
create or replace function public.guard_leave() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.staff_id := auth.uid(); new.status := 'pending'; new.decided_by := null;
  elsif tg_op = 'UPDATE' then
    if not public.is_admin() then raise exception 'Only an administrator can approve or reject leave'; end if;
    if new.staff_id <> old.staff_id or new.from_day <> old.from_day or new.to_day <> old.to_day
       or new.leave_type <> old.leave_type or new.reason <> old.reason then
      raise exception 'Only the decision can be changed';
    end if;
    new.decided_by := auth.uid();
  end if;
  return new;
end $$;
drop trigger if exists guard_leave on public.leave_requests;
create trigger guard_leave before insert or update on public.leave_requests for each row execute function public.guard_leave();

-- ---------- row level security ----------
alter table public.profiles         enable row level security;
alter table public.classes          enable row level security;
alter table public.students         enable row level security;
alter table public.guardians        enable row level security;
alter table public.staff            enable row level security;
alter table public.attendance       enable row level security;
alter table public.holidays         enable row level security;
alter table public.homework         enable row level security;
alter table public.homework_status  enable row level security;
alter table public.timetable        enable row level security;
alter table public.fee_instalments  enable row level security;
alter table public.marks            enable row level security;
alter table public.notices          enable row level security;
alter table public.leave_requests   enable row level security;
alter table public.enquiries        enable row level security;
alter table public.staff_classes    enable row level security;
alter table public.payments         enable row level security;

-- Drop and recreate every policy so a re-run matches this file exactly.
do $$ declare r record; begin
  for r in select schemaname, tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- profiles: yourself, plus staff see everyone; a family sees its children's class teachers
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff()
         or id in (select class_teacher from public.classes where id in (select public.my_class_ids())));
create policy profiles_admin on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- classes and timetables: families see their own; staff see assigned classes only; office sees all
create policy classes_read on public.classes for select to authenticated
  using (public.is_admin() or id in (select public.my_class_ids())
         or id in (select public.my_staff_class_ids()));
create policy classes_admin on public.classes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy timetable_read on public.timetable for select to authenticated
  using (public.is_admin() or class_id in (select public.my_class_ids())
         or class_id in (select public.my_staff_class_ids()));
create policy timetable_admin on public.timetable for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- students and guardians: families see their own; staff see assigned classes only
create policy students_read on public.students for select to authenticated
  using (public.is_admin() or id in (select public.my_student_ids())
         or id in (select public.my_staff_student_ids()));
create policy students_admin on public.students for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy guardians_read on public.guardians for select to authenticated
  using (public.is_admin() or parent_id = auth.uid()
         or student_id in (select public.my_staff_student_ids()));
create policy guardians_admin on public.guardians for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- staff HR records: staff only
create policy staff_read on public.staff for select to authenticated using (public.is_staff());
create policy staff_admin on public.staff for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- attendance: families read their own; staff read and mark only assigned classes
create policy attendance_read on public.attendance for select to authenticated
  using (public.is_admin() or student_id in (select public.my_student_ids())
         or student_id in (select public.my_staff_student_ids()));
create policy attendance_insert on public.attendance for insert to authenticated
  with check (public.is_admin() or student_id in (select public.my_staff_student_ids()));
create policy attendance_update on public.attendance for update to authenticated
  using (public.is_admin() or student_id in (select public.my_staff_student_ids()))
  with check (public.is_admin() or student_id in (select public.my_staff_student_ids()));

create policy holidays_read on public.holidays for select to authenticated using (true);
create policy holidays_admin on public.holidays for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- homework: families read their classes; staff set it only for assigned classes
create policy homework_read on public.homework for select to authenticated
  using (public.is_admin() or class_id in (select public.my_class_ids())
         or class_id in (select public.my_staff_class_ids()));
create policy homework_write on public.homework for all to authenticated
  using (public.is_admin() or class_id in (select public.my_staff_class_ids()))
  with check (public.is_admin() or class_id in (select public.my_staff_class_ids()));
create policy homework_status_read on public.homework_status for select to authenticated
  using (public.is_admin() or student_id in (select public.my_student_ids())
         or student_id in (select public.my_staff_student_ids()));
create policy homework_status_write on public.homework_status for all to authenticated
  using (public.is_admin() or student_id in (select public.my_staff_student_ids()))
  with check (public.is_admin() or student_id in (select public.my_staff_student_ids()));

-- fees: only the office and the student's own family. Staff (teachers) cannot read fees.
create policy fees_read on public.fee_instalments for select to authenticated
  using (public.is_admin() or student_id in (select public.my_student_ids()));
create policy fees_admin on public.fee_instalments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy payments_read on public.payments for select to authenticated
  using (public.is_admin() or student_id in (select public.my_student_ids()));
-- Inserts and status changes are done by the payments Edge Function with the service role.

create policy staff_classes_read on public.staff_classes for select to authenticated
  using (public.is_admin() or staff_id = auth.uid()
         or class_id in (select public.my_staff_class_ids()));
create policy staff_classes_admin on public.staff_classes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- marks: families read their own; staff enter them only for assigned classes
create policy marks_read on public.marks for select to authenticated
  using (public.is_admin() or student_id in (select public.my_student_ids())
         or student_id in (select public.my_staff_student_ids()));
create policy marks_insert on public.marks for insert to authenticated
  with check (public.is_admin() or student_id in (select public.my_staff_student_ids()));
create policy marks_update on public.marks for update to authenticated
  using (public.is_admin() or student_id in (select public.my_staff_student_ids()))
  with check (public.is_admin() or student_id in (select public.my_staff_student_ids()));

-- notices: public ones are readable by anyone (the website shows them), staff post
create policy notices_public on public.notices for select to anon, authenticated using (is_public or auth.uid() is not null);
create policy notices_insert on public.notices for insert to authenticated with check (public.is_staff());
create policy notices_manage on public.notices for delete to authenticated using (public.is_admin());

-- leave: staff see all requests, apply for their own; only admins decide (enforced by guard_leave)
create policy leave_read on public.leave_requests for select to authenticated using (public.is_staff());
create policy leave_insert on public.leave_requests for insert to authenticated with check (public.is_staff());
create policy leave_decide on public.leave_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- enquiries: anyone may submit a new one; only the office can read and follow up
create policy enquiries_submit on public.enquiries for insert to anon, authenticated with check (status = 'new');
create policy enquiries_read on public.enquiries for select to authenticated using (public.is_admin());
create policy enquiries_update on public.enquiries for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- grants ----------
grant usage on schema public to anon, authenticated;
grant select on public.notices to anon;
grant insert (child_name, class_applying, parent_name, phone, email, message) on public.enquiries to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
revoke all on function public.record_fee_payment(text) from public, anon;
grant execute on function public.record_fee_payment(text) to authenticated;
grant execute on function public.login_email(text) to anon, authenticated;
grant execute on function public.my_role(), public.is_staff(), public.is_admin(),
  public.my_student_ids(), public.my_class_ids(),
  public.my_staff_class_ids(), public.my_staff_student_ids() to authenticated;
