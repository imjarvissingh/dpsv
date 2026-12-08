-- DPSV T20 Championship: team registrations from the public landing page (t20/index.html).
-- NOT applied anywhere yet. Run it by hand in the Supabase SQL Editor after schema.sql and
-- production.sql, and only when the school wants registrations stored online. Safe to re-run.
-- Contains no DROP statements.
--
-- Access rules (same pattern as public.enquiries):
--   * website visitors (anon) can INSERT a new registration, and nothing else:
--     no select, update or delete, and they cannot set status or payment fields;
--   * only the office (public.is_admin()) can read and follow up registrations.

create table if not exists public.t20_registrations (
  id              bigint generated always as identity primary key,
  created_at      timestamptz not null default now(),
  ref             text not null unique check (ref ~ '^T20-[A-Z0-9]{6}$'),
  school_name     text not null check (length(school_name) between 1 and 150),
  school_address  text not null check (length(school_address) between 1 and 300),
  city            text not null check (length(city) between 1 and 80),
  incharge_name   text not null check (length(incharge_name) between 1 and 100),
  incharge_phone  text not null check (incharge_phone ~ '^[6-9][0-9]{9}$'),
  incharge_email  text not null check (length(incharge_email) <= 200 and incharge_email like '%_@_%._%'),
  coach_name      text check (coach_name is null or length(coach_name) <= 100),
  captain_name    text not null check (length(captain_name) between 1 and 100),
  -- [{"name":"","dob":"YYYY-MM-DD","class":"","role":""}, ...] with 11 to 15 players
  players         jsonb not null check (
                    jsonb_typeof(players) = 'array'
                    and jsonb_array_length(players) between 11 and 15
                    and length(players::text) <= 6000),
  declarations    boolean not null check (declarations),
  status          text not null default 'new' check (status in ('new', 'confirmed', 'waitlist', 'cancelled')),
  payment_status  text not null default 'pending' check (payment_status in ('pending', 'paid', 'refunded')),
  office_note     text check (office_note is null or length(office_note) <= 500)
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
grant insert (ref, school_name, school_address, city, incharge_name, incharge_phone, incharge_email,
              coach_name, captain_name, players, declarations)
  on public.t20_registrations to anon;
grant select, update on public.t20_registrations to authenticated;
