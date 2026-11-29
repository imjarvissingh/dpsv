-- Optional sample data for trying the live portal. Run AFTER schema.sql and AFTER the demo
-- accounts exist (node supabase/create-accounts.mjs supabase/accounts.demo.json).
-- Do not run this on the school's real project once real records are being entered.

insert into public.classes (id, class_name, section, annual_fee, subjects, class_teacher) values
  ('IV-A', 'IV', 'A', 91200, '{English,Hindi,Mathematics,EVS,Computer}', (select id from profiles where login_id = 'T-0017')),
  ('IX-B', 'IX', 'B', 114000, '{English,Hindi,Mathematics,Science,"Social Science","Computer Applications"}', (select id from profiles where login_id = 'T-0042'))
on conflict (id) do nothing;

insert into public.students (id, profile_id, full_name, class_id, roll_no, admission_no, dob, house, blood_group, transport) values
  ('S-24017', (select id from profiles where login_id = 'S-24017'), 'Aarav Sharma', 'IX-B', 9, 'DEMO/2017/0451', '2011-03-12', 'Sample House', 'B+', 'Route 7'),
  ('S-27102', null, 'Anaya Sharma', 'IV-A', 7, 'DEMO/2020/0912', '2016-08-03', 'Sample House', 'O+', 'Route 7'),
  ('S-30101', null, 'Sample Student One', 'IX-B', 1, null, null, null, null, null),
  ('S-30102', null, 'Sample Student Two', 'IX-B', 2, null, null, null, null, null)
on conflict (id) do nothing;

insert into public.guardians (parent_id, student_id, relation)
select p.id, s, 'Parent' from profiles p, unnest(array['S-24017', 'S-27102']) s where p.login_id = 'DPSV1001'
on conflict do nothing;

insert into public.staff (profile_id, designation, department, joined_on)
select id, d, dep, j::date from (values
  ('T-0042', 'PGT English', 'Senior School', '2014-07-01'),
  ('T-0017', 'PRT', 'Junior School', '2011-04-01'),
  ('A-0005', 'Accounts Officer', 'Administration', '2009-06-15')) v(l, d, dep, j)
join profiles on login_id = v.l
on conflict do nothing;

insert into public.fee_instalments (student_id, term, amount, due_on, paid_on, receipt_no)
select s.id, t.term, c.annual_fee / 4, t.due::date,
       case when t.n < 3 then (t.due::date - 3) end,
       case when t.n < 3 then 'DEMO-' || s.id || '-' || t.n end
from students s join classes c on c.id = s.class_id,
     (values (1, 'Quarter 1 (Apr to Jun)', '2026-04-10'), (2, 'Quarter 2 (Jul to Sep)', '2026-07-10'),
             (3, 'Quarter 3 (Oct to Dec)', '2026-10-10'), (4, 'Quarter 4 (Jan to Mar)', '2027-01-10')) t(n, term, due)
on conflict do nothing;

insert into public.attendance (student_id, day, status)
select s.id, d::date, case when extract(day from d)::int % 11 = 0 then 'A' else 'P' end
from students s, generate_series('2026-11-01'::date, '2026-11-28'::date, '1 day') d
where extract(isodow from d) < 7
on conflict do nothing;

insert into public.homework (class_id, subject, title, due_on) values
  ('IX-B', 'Mathematics', 'Exercise 6.3: Q1 to Q12 (Polynomials)', '2026-12-01'),
  ('IX-B', 'Science', 'Lab record: refraction through a glass slab', '2026-12-02'),
  ('IV-A', 'EVS', 'Draw and label the parts of a plant', '2026-12-01');

insert into public.timetable (class_id, weekday, periods) values
  ('IX-B', 1, '{Maths,English,Science,Hindi,"Soc. Sci.",Games}'),
  ('IX-B', 2, '{Science,Maths,Computer,English,Hindi,Art}'),
  ('IV-A', 1, '{English,Maths,EVS,Hindi,Art}')
on conflict do nothing;

insert into public.marks (student_id, exam, subject, score, out_of)
select 'S-24017', 'Half-Yearly 2026', s, m, 100 from (values
  ('English', 86), ('Hindi', 81), ('Mathematics', 92), ('Science', 88), ('Social Science', 84), ('Computer Applications', 95)) v(s, m)
on conflict do nothing;

insert into public.notices (posted_on, title, body, tag) values
  ('2026-11-27', 'Sample notice: Annual Sports Meet', 'This is sample text. Replace it with a real circular from the school office.', 'Event');
