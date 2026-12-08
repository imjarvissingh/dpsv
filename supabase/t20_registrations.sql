-- DPS Varanasi T20 Championship: team registrations from the public landing page (t20/index.html).
-- The columns follow Rajat sir's Google Form "DPS Varanasi T20 Championship – Team Registration Form"
-- (email + 3 sections, questions 1-16).
-- NOT applied anywhere yet. Run it by hand in the Supabase SQL Editor after schema.sql and
-- production.sql, and only when the school wants registrations stored online. Safe to re-run.
-- Contains no DROP statements.
--
-- Access rules (same pattern as public.enquiries):
--   * website visitors (anon) can INSERT a new registration, and nothing else:
--     no select, update or delete, and they cannot set status or payment_status;
--   * only T20 admins (rows in public.t20_admins) can read and update registrations. The T20
--     dashboard (t20/admin/) is separate from the school portal: portal office/staff accounts get NO
--     access here unless they are also added to t20_admins.
--
-- To make someone a T20 admin: create the user in Supabase Authentication (email + password), then run
--   insert into public.t20_admins (user_id, email) select id, email from auth.users where email = 'person@example.com';

create table if not exists public.t20_registrations (
  id                      bigint generated always as identity primary key,
  created_at              timestamptz not null default now(),
  ref                     text not null unique check (ref ~ '^T20-[A-Z0-9]{6}$'),
  -- Email (top of the form)
  email                   text not null check (length(email) <= 200 and email like '%_@_%._%'),
  -- Section 1: school & team information
  school_name             text not null check (length(school_name) between 1 and 150),
  school_address          text not null check (length(school_address) between 1 and 500),
  principal_name          text not null check (length(principal_name) between 1 and 100),
  coach_name              text not null check (length(coach_name) between 1 and 100),
  coach_whatsapp          text not null check (coach_whatsapp ~ '^[6-9][0-9]{9}$'),
  coach_email             text not null check (length(coach_email) <= 200 and coach_email like '%_@_%._%'),
  alternate_phone         text check (alternate_phone is null or length(alternate_phone) between 7 and 16),
  manager_name            text not null check (length(manager_name) between 1 and 100),
  manager_phone           text not null check (manager_phone ~ '^[6-9][0-9]{9}$'),
  age_category            text not null check (age_category = 'Under 14'),
  squad_size              smallint not null check (squad_size between 11 and 15),
  -- Section 2: registration fee & payment details (may be empty while the payment link is not active)
  payment_txn_id          text check (payment_txn_id is null or length(payment_txn_id) between 1 and 60),
  payment_date            date,
  payment_screenshot_url  text check (payment_screenshot_url is null or (length(payment_screenshot_url) <= 500 and payment_screenshot_url ~* '^https?://')),
  deposit_ack             boolean not null check (deposit_ack),
  -- Section 3: eligibility & declaration (all seven conditions agreed)
  declarations            boolean not null check (declarations),
  -- office-only
  status                  text not null default 'new' check (status in ('new', 'confirmed', 'waitlist', 'cancelled')),
  -- 'pending' = not reviewed yet (the dashboard shows Not paid / Submitted from the payment fields)
  payment_status          text not null default 'pending' check (payment_status in ('pending', 'verified', 'rejected')),
  office_note             text check (office_note is null or length(office_note) <= 500),
  reviewed_at             timestamptz
);

-- ---------- T20 admin allowlist ----------
create table if not exists public.t20_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  email       text,
  created_at  timestamptz not null default now()
);
alter table public.t20_admins enable row level security;
drop policy if exists t20_admins_self on public.t20_admins;
create policy t20_admins_self on public.t20_admins for select to authenticated using (user_id = auth.uid());
revoke all on public.t20_admins from anon, authenticated;
grant select on public.t20_admins to authenticated;   -- own row only (policy above); nobody can write from the browser

create or replace function public.is_t20_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.t20_admins where user_id = auth.uid())
$$;
revoke execute on function public.is_t20_admin() from public, anon;
grant execute on function public.is_t20_admin() to authenticated;

-- Number of registrations, for the public "slots left" tile. Returns only a count.
create or replace function public.t20_slots_taken() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.t20_registrations where status <> 'cancelled'
$$;
revoke execute on function public.t20_slots_taken() from public;
grant execute on function public.t20_slots_taken() to anon, authenticated;

alter table public.t20_registrations enable row level security;

drop policy if exists t20_submit on public.t20_registrations;
create policy t20_submit on public.t20_registrations for insert to anon
  with check (status = 'new' and payment_status = 'pending' and office_note is null);

drop policy if exists t20_read on public.t20_registrations;
create policy t20_read on public.t20_registrations for select to authenticated using (public.is_t20_admin());

drop policy if exists t20_update on public.t20_registrations;
create policy t20_update on public.t20_registrations for update to authenticated
  using (public.is_t20_admin()) with check (public.is_t20_admin());

-- Column-level grant: visitors can only fill in the registration fields.
revoke all on public.t20_registrations from anon;
grant insert (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
              alternate_phone, manager_name, manager_phone, age_category, squad_size,
              payment_txn_id, payment_date, payment_screenshot_url, deposit_ack, declarations)
  on public.t20_registrations to anon;
-- T20 admins may read everything but change only the review fields.
revoke all on public.t20_registrations from authenticated;
grant select on public.t20_registrations to authenticated;
grant update (status, payment_status, office_note, reviewed_at) on public.t20_registrations to authenticated;
