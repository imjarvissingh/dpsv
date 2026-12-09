-- DPS Varanasi T20 Championship: team registrations from the public landing page (t20/index.html).
-- The columns follow Rajat sir's Google Form "DPS Varanasi T20 Championship – Team Registration Form"
-- (email + 3 sections, questions 1-16).
-- Run after schema.sql and production.sql (Supabase SQL Editor or `supabase db query --remote`).
-- Safe to re-run. Drops only its own policies/functions before re-creating them; no table drops.
--
-- Pay-first flow (manual confirmation until the payment provider offers a callback/webhook):
--   1. the team fills its details  -> row inserted with payment_status 'pending' and no UTR
--   2. the team pays on the payment link, then enters UTR + date + screenshot link
--      -> public.t20_submit_payment(ref, token, ...) (only the browser that registered knows the token)
--   3. only then the page shows "Payment received, under verification"; a T20 admin verifies.
-- gateway_order_id / gateway_paid_at are reserved for a future server-side webhook (service role only).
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
-- added for the pay-first flow and drop-off tracking (idempotent)
alter table public.t20_registrations add column if not exists client_token_hash text check (client_token_hash is null or client_token_hash ~ '^[0-9a-f]{64}$');
alter table public.t20_registrations add column if not exists session_id uuid;
alter table public.t20_registrations add column if not exists payment_submitted_at timestamptz;
alter table public.t20_registrations add column if not exists gateway_order_id text check (gateway_order_id is null or length(gateway_order_id) <= 100);
alter table public.t20_registrations add column if not exists gateway_paid_at timestamptz;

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
  select count(*)::integer from public.t20_registrations where status <> 'cancelled' and payment_status <> 'rejected'
$$;
revoke execute on function public.t20_slots_taken() from public;
grant execute on function public.t20_slots_taken() to anon, authenticated;

alter table public.t20_registrations enable row level security;

drop policy if exists t20_submit on public.t20_registrations;
create policy t20_submit on public.t20_registrations for insert to anon
  with check (status = 'new' and payment_status = 'pending' and office_note is null
              and payment_txn_id is null and payment_date is null and payment_screenshot_url is null
              and client_token_hash is not null);

drop policy if exists t20_read on public.t20_registrations;
create policy t20_read on public.t20_registrations for select to authenticated using (public.is_t20_admin());

drop policy if exists t20_update on public.t20_registrations;
create policy t20_update on public.t20_registrations for update to authenticated
  using (public.is_t20_admin()) with check (public.is_t20_admin());

-- Column-level grant: visitors can only fill in the registration fields. Payment details are added
-- afterwards through t20_submit_payment() (pay-first flow).
revoke all on public.t20_registrations from anon;
grant insert (ref, email, school_name, school_address, principal_name, coach_name, coach_whatsapp, coach_email,
              alternate_phone, manager_name, manager_phone, age_category, squad_size,
              deposit_ack, declarations, client_token_hash, session_id)
  on public.t20_registrations to anon;
-- T20 admins may read everything but change only the review fields.
revoke all on public.t20_registrations from authenticated;
grant select on public.t20_registrations to authenticated;
grant update (status, payment_status, office_note, reviewed_at) on public.t20_registrations to authenticated;

-- ======================================================================================
-- Pay-first: the registering browser adds its payment details (needs the secret token whose
-- SHA-256 hash it stored at registration). Returns 'submitted' or raises an error.
-- ======================================================================================
create or replace function public.t20_submit_payment(p_ref text, p_token text, p_txn text, p_date date, p_url text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare r public.t20_registrations%rowtype;
begin
  if p_token is null or length(p_token) < 32 or length(p_token) > 128 then raise exception 'invalid token'; end if;
  select * into r from public.t20_registrations where ref = p_ref for update;
  if not found or r.client_token_hash is distinct from encode(sha256(convert_to(p_token, 'UTF8')), 'hex') then
    raise exception 'registration not found';
  end if;
  p_txn := btrim(coalesce(p_txn, ''));
  if p_txn !~ '^[A-Za-z0-9/_-]{6,40}$' then raise exception 'invalid transaction id'; end if;
  if p_date is null or p_date < date '2026-11-01' or p_date > (now() at time zone 'Asia/Kolkata')::date then raise exception 'invalid payment date'; end if;
  if p_url is null or length(p_url) > 500 or p_url !~* '^https://' then raise exception 'invalid screenshot link'; end if;
  if r.payment_status = 'verified' then return 'verified'; end if;
  update public.t20_registrations
     set payment_txn_id = p_txn, payment_date = p_date, payment_screenshot_url = p_url,
         payment_submitted_at = now(), payment_status = 'pending'
   where id = r.id;
  return 'submitted';
end $$;
revoke execute on function public.t20_submit_payment(text, text, text, date, text) from public;
grant execute on function public.t20_submit_payment(text, text, text, date, text) to anon, authenticated;

-- Lets the registering browser resume: has payment been submitted / verified?
create or replace function public.t20_registration_state(p_ref text, p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('payment_submitted', payment_submitted_at is not null, 'payment_status', payment_status)
    from public.t20_registrations
   where ref = p_ref and p_token is not null and length(p_token) between 32 and 128
     and client_token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;
revoke execute on function public.t20_registration_state(text, text) from public;
grant execute on function public.t20_registration_state(text, text) to anon, authenticated;

-- ======================================================================================
-- Engagement / drop-off tracking (first-party only; no third-party trackers).
-- Visitors can only INSERT events and save their OWN draft (session id + secret token).
-- Only T20 admins can read.
-- ======================================================================================
create table if not exists public.t20_events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  session_id  uuid not null,
  event       text not null check (event in ('page_view', 'form_start', 'step_1', 'step_2', 'step_3',
                                             'pay_click', 'payment_submitted', 'completed')),
  device      text check (device is null or device in ('mobile', 'tablet', 'desktop')),
  referrer    text check (referrer is null or length(referrer) <= 300),
  path        text check (path is null or length(path) <= 200)
);
create index if not exists t20_events_created on public.t20_events (created_at);
alter table public.t20_events enable row level security;
drop policy if exists t20_events_insert on public.t20_events;
create policy t20_events_insert on public.t20_events for insert to anon, authenticated with check (true);
drop policy if exists t20_events_read on public.t20_events;
create policy t20_events_read on public.t20_events for select to authenticated using (public.is_t20_admin());
revoke all on public.t20_events from anon, authenticated;
grant insert (session_id, event, device, referrer, path) on public.t20_events to anon, authenticated;
grant select on public.t20_events to authenticated;

create table if not exists public.t20_drafts (
  session_id     uuid primary key,
  token_hash     text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  last_step      smallint not null default 1 check (last_step between 1 and 4),
  last_screen    text check (last_screen is null or length(last_screen) <= 40),
  data           jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 8000),
  completed_ref  text,
  device         text check (device is null or device in ('mobile', 'tablet', 'desktop')),
  referrer       text check (referrer is null or length(referrer) <= 300)
);
create index if not exists t20_drafts_updated on public.t20_drafts (updated_at);
alter table public.t20_drafts enable row level security;
drop policy if exists t20_drafts_read on public.t20_drafts;
create policy t20_drafts_read on public.t20_drafts for select to authenticated using (public.is_t20_admin());
revoke all on public.t20_drafts from anon, authenticated;
grant select on public.t20_drafts to authenticated;   -- admins only (policy above); writes go through t20_save_draft()

-- Upsert the visitor's own draft. Only whitelisted form keys are stored, each trimmed to 500 chars.
create or replace function public.t20_save_draft(p_session uuid, p_token text, p_step integer, p_screen text,
                                                 p_data jsonb, p_ref text, p_device text, p_referrer text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare h text; d jsonb := '{}'::jsonb; k text;
begin
  if p_session is null or p_token is null or length(p_token) not between 32 and 128 then raise exception 'invalid session'; end if;
  h := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if p_data is not null and jsonb_typeof(p_data) = 'object' then
    foreach k in array array['email','school_name','school_address','principal_name','coach_name','coach_whatsapp',
                             'coach_email','alternate_phone','manager_name','manager_phone','age_category','squad_size',
                             'payment_txn_id','payment_date','payment_screenshot_url'] loop
      if p_data ? k and jsonb_typeof(p_data -> k) in ('string', 'number') then
        d := d || jsonb_build_object(k, left(p_data ->> k, 500));
      end if;
    end loop;
  end if;
  insert into public.t20_drafts as t (session_id, token_hash, last_step, last_screen, data, completed_ref, device, referrer)
  values (p_session, h, greatest(1, least(4, coalesce(p_step, 1))), left(p_screen, 40), d,
          case when p_ref ~ '^T20-[A-Z0-9]{6}$' then p_ref end,
          case when p_device in ('mobile', 'tablet', 'desktop') then p_device end, left(p_referrer, 300))
  on conflict (session_id) do update
     set last_step = greatest(t.last_step, excluded.last_step), last_screen = excluded.last_screen,
         data = t.data || excluded.data, completed_ref = coalesce(excluded.completed_ref, t.completed_ref),
         updated_at = now()
   where t.token_hash = h;
end $$;
revoke execute on function public.t20_save_draft(uuid, text, integer, text, jsonb, text, text, text) from public;
grant execute on function public.t20_save_draft(uuid, text, integer, text, jsonb, text, text, text) to anon, authenticated;

-- Funnel for the dashboard: unique sessions reaching each stage (T20 admins only).
create or replace function public.t20_funnel(p_since timestamptz default null)
returns table (event text, sessions bigint, events bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_t20_admin() then raise exception 'not allowed'; end if;
  return query
    select e.event, count(distinct e.session_id), count(*)
      from public.t20_events e
     where p_since is null or e.created_at >= p_since
     group by e.event;
end $$;
revoke execute on function public.t20_funnel(timestamptz) from public, anon;
grant execute on function public.t20_funnel(timestamptz) to authenticated;

-- ======================================================================================
-- 9 Dec 2026: a slot counts only once the T20 admin has marked the payment VERIFIED.
-- Pending, "under verification" (details submitted) and rejected teams do not take a slot.
-- ======================================================================================
create or replace function public.t20_slots_taken() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.t20_registrations where status <> 'cancelled' and payment_status = 'verified'
$$;
revoke execute on function public.t20_slots_taken() from public;
grant execute on function public.t20_slots_taken() to anon, authenticated;

-- Never let more than 8 teams be verified. A trigger (not a row lock) because T20 admins may only
-- update the review columns; advisory lock serialises two admins verifying at the same moment.
create or replace function public.t20_guard_verified_cap() returns trigger
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if new.payment_status = 'verified' and old.payment_status is distinct from 'verified' and new.status <> 'cancelled' then
    perform pg_advisory_xact_lock(20270119);
    select count(*) into n from public.t20_registrations
     where payment_status = 'verified' and status <> 'cancelled' and id <> new.id;
    if n >= 8 then raise exception 'All 8 slots are already verified' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
revoke execute on function public.t20_guard_verified_cap() from public, anon, authenticated;
drop trigger if exists t20_verified_cap on public.t20_registrations;
create trigger t20_verified_cap before update on public.t20_registrations
  for each row execute procedure public.t20_guard_verified_cap();

-- Race at the last slot: don't refuse a registration because slots are full. Teams that register while
-- others are "under verification" are kept as Payment pending; the admin decides (the 8-verified cap
-- above still applies). Only the column defaults / RLS keep visitors from setting review fields.
