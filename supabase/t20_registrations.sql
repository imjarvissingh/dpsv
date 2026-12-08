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
--   * only the office (public.is_admin()) can read and follow up registrations.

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
  payment_status          text not null default 'pending' check (payment_status in ('pending', 'paid', 'refunded')),
  office_note             text check (office_note is null or length(office_note) <= 500)
);

alter table public.t20_registrations enable row level security;

drop policy if exists t20_submit on public.t20_registrations;
create policy t20_submit on public.t20_registrations for insert to anon, authenticated
  with check (status = 'new' and payment_status = 'pending' and office_note is null);

drop policy if exists t20_read on public.t20_registrations;
create policy t20_read on public.t20_registrations for select to authenticated using (public.is_admin());

drop policy if exists t20_update on public.t20_registrations;
create policy t20_update on public.t20_registrations for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Column-level grant: visitors can only fill in the registration fields.
revoke all on public.t20_registrations from anon;
grant insert (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
              alternate_phone, manager_name, manager_phone, age_category, squad_size,
              payment_txn_id, payment_date, payment_screenshot_url, deposit_ack, declarations)
  on public.t20_registrations to anon;
grant select, update on public.t20_registrations to authenticated;
