-- Removes the sample records and the five demo sign-ins created for trying the portal.
-- Run ONCE, in the Supabase SQL Editor, when the school is ready to enter real records,
-- and only after at least one real administrator account exists and works.
-- It touches only the sample IDs listed here; real records are left alone.

begin;

delete from public.marks           where student_id in ('S-24017', 'S-27102', 'S-30101', 'S-30102');
delete from public.attendance      where student_id in ('S-24017', 'S-27102', 'S-30101', 'S-30102');
delete from public.fee_instalments where student_id in ('S-24017', 'S-27102', 'S-30101', 'S-30102');
delete from public.homework_status where student_id in ('S-24017', 'S-27102', 'S-30101', 'S-30102');
delete from public.guardians       where student_id in ('S-24017', 'S-27102', 'S-30101', 'S-30102');
delete from public.students        where id in ('S-24017', 'S-27102', 'S-30101', 'S-30102');
delete from public.homework        where class_id in ('IV-A', 'IX-B') and created_by is null;
delete from public.timetable       where class_id in ('IV-A', 'IX-B')
  and not exists (select 1 from public.students s where s.class_id = timetable.class_id);
delete from public.classes c       where c.id in ('IV-A', 'IX-B')
  and not exists (select 1 from public.students s where s.class_id = c.id);
delete from public.leave_requests  where staff_id in (select id from public.profiles where login_id in ('T-0042', 'T-0017', 'A-0005'));
delete from public.notices         where posted_by is null or posted_by in (select id from public.profiles where login_id in ('T-0042', 'T-0017', 'A-0005'));

-- the demo sign-ins (profiles and staff rows go with them)
delete from auth.users where email in (
  'dpsv1001@portal.dpsvaranasi.invalid', 's-24017@portal.dpsvaranasi.invalid',
  't-0042@portal.dpsvaranasi.invalid', 't-0017@portal.dpsvaranasi.invalid', 'a-0005@portal.dpsvaranasi.invalid');

commit;
