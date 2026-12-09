-- DPS Varanasi Annual Show: ticket bookings from the public page (show/index.html).
-- NEW tables only (show_*). The T20 tables are not touched. Run after schema.sql and production.sql
-- (Supabase SQL Editor or the Management API query endpoint). Safe to re-run: it drops only its own
-- policies and re-creates functions; no table drops.
--
-- Pay-first flow, same pattern as t20_registrations (manual verification; the school's Jodo page has no webhook here):
--   1. the buyer picks a tier + quantity and enters name/phone  -> row inserted with payment_status 'pending', no UTR
--   2. the buyer pays on the Jodo page, then enters UTR + date + screenshot link
--      -> public.show_submit_payment(ref, token, ...) (only the browser that booked knows the token)
--   3. only then the page shows "Payment received, under verification"; a show admin verifies or rejects.
--
-- Access rules:
--   * visitors (anon) can INSERT a booking and nothing else (no select/update/delete; they cannot set status);
--   * only show admins (rows in public.show_admins) can read and update bookings. The amount must equal
--     tier price x quantity (a CHECK, so the browser cannot under-pay).
--
-- Making someone a show admin (one-time, run by the IT team; no credentials are stored here):
--   insert into public.show_admins (user_id, email) select id, email from auth.users where email = 'person@example.com';
-- The "admin" account used for /t20/admin/ was added the same way, by copying its row from public.t20_admins.

create table if not exists public.show_bookings (
  id                      bigint generated always as identity primary key,
  created_at              timestamptz not null default now(),
  ref                     text not null unique check (ref ~ '^SHW-[A-Z0-9]{6}$'),
  tier                    text not null check (tier in ('diamond', 'gold', 'silver')),
  quantity                smallint not null check (quantity between 1 and 10),
  amount                  integer not null,
  buyer_name              text not null check (length(btrim(buyer_name)) between 1 and 100),
  buyer_phone             text not null check (buyer_phone ~ '^[6-9][0-9]{9}$'),
  buyer_email             text check (buyer_email is null or (length(buyer_email) <= 200 and buyer_email like '%_@_%._%')),
  is_dps_parent           boolean not null default false,
  student_class           text check (student_class is null or length(btrim(student_class)) between 1 and 30),
  payment_utr             text check (payment_utr is null or length(payment_utr) between 1 and 60),
  payment_date            date,
  payment_screenshot_url  text check (payment_screenshot_url is null or (length(payment_screenshot_url) <= 500 and payment_screenshot_url ~* '^https?://')),
  payment_submitted_at    timestamptz,
  payment_status          text not null default 'pending' check (payment_status in ('pending', 'verified', 'rejected')),
  office_note             text check (office_note is null or length(office_note) <= 500),
  reviewed_at             timestamptz,
  client_token_hash       text check (client_token_hash is null or client_token_hash ~ '^[0-9a-f]{64}$'),
  session_id              uuid,
  constraint show_amount_matches check (amount = quantity * case tier when 'diamond' then 999 when 'gold' then 599 else 399 end),
  constraint show_parent_class check (is_dps_parent or student_class is null)
);
-- Added in the hardening release (9 Dec 2026): when the buyer ticked the privacy/consent box (set by the server).
alter table public.show_bookings add column if not exists consent_at timestamptz;
create index if not exists show_bookings_phone_created on public.show_bookings (buyer_phone, created_at);
create index if not exists show_bookings_created on public.show_bookings (created_at);

-- ---------- show admin allowlist ----------
create table if not exists public.show_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  email       text,
  created_at  timestamptz not null default now()
);
alter table public.show_admins enable row level security;
drop policy if exists show_admins_self on public.show_admins;
create policy show_admins_self on public.show_admins for select to authenticated using (user_id = auth.uid());
revoke all on public.show_admins from anon, authenticated;
grant select on public.show_admins to authenticated;   -- own row only; nobody can write from the browser

create or replace function public.is_show_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.show_admins where user_id = auth.uid())
$$;
revoke execute on function public.is_show_admin() from public, anon;
grant execute on function public.is_show_admin() to authenticated;

alter table public.show_bookings enable row level security;

drop policy if exists show_submit on public.show_bookings;
create policy show_submit on public.show_bookings for insert to anon
  with check (payment_status = 'pending' and office_note is null
              and payment_utr is null and payment_date is null and payment_screenshot_url is null
              and payment_submitted_at is null and reviewed_at is null
              and client_token_hash is not null and consent_at is not null);

drop policy if exists show_read on public.show_bookings;
create policy show_read on public.show_bookings for select to authenticated using (public.is_show_admin());

-- Admins no longer UPDATE the table directly: reviews go through show_review() (guards against a re-submit
-- racing the review) and erasure through show_admin_erase().
drop policy if exists show_update on public.show_bookings;

revoke all on public.show_bookings from anon, authenticated;
grant insert (ref, tier, quantity, amount, buyer_name, buyer_phone, buyer_email, is_dps_parent, student_class, client_token_hash, session_id, consent_at)
  on public.show_bookings to anon;
grant select on public.show_bookings to authenticated;

-- ======================================================================================
-- Hardening (security & QA review of 9 Dec 2026)
-- ======================================================================================
-- Screenshot links must be on a file-sharing host the school can open safely (exact host, https only, no user@ tricks).
create or replace function public.show_screenshot_host_ok(p_url text) returns boolean
language sql immutable as $$
  select coalesce(p_url ~* '^https://([a-z0-9-]+\.)?(drive\.google\.com|docs\.google\.com|photos\.google\.com|photos\.app\.goo\.gl|dropbox\.com|imgur\.com)/[^[:space:]\\@]*$', false)
$$;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'show_verified_has_utr' and conrelid = 'public.show_bookings'::regclass) then
    alter table public.show_bookings add constraint show_verified_has_utr
      check (payment_status <> 'verified' or (payment_utr is not null and payment_submitted_at is not null));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'show_screenshot_host' and conrelid = 'public.show_bookings'::regclass) then
    alter table public.show_bookings add constraint show_screenshot_host
      check (payment_screenshot_url is null or public.show_screenshot_host_ok(payment_screenshot_url)) not valid;
  end if;
end $$;
-- One transaction id can back one live booking (a rejected booking frees its UTR).
create unique index if not exists show_utr_unique on public.show_bookings (lower(payment_utr))
  where payment_utr is not null and payment_status <> 'rejected';

-- Booking throttle: at most 3 bookings per phone and 5 per browser session per hour, and 40 a minute overall.
-- (A retry of the same reference is let through so the unique key answers it: that keeps double taps safe.)
-- The consent time is stamped by the server.
create or replace function public.show_booking_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.show_bookings where ref = new.ref) then return new; end if;
  if (select count(*) from public.show_bookings where buyer_phone = new.buyer_phone and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'too_many_bookings_for_phone' using errcode = 'P0001';
  end if;
  if new.session_id is not null and (select count(*) from public.show_bookings where session_id = new.session_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too_many_bookings_for_phone' using errcode = 'P0001';
  end if;
  if (select count(*) from public.show_bookings where created_at > now() - interval '1 minute') >= 40 then
    raise exception 'busy_try_later' using errcode = 'P0001';
  end if;
  if new.consent_at is not null then new.consent_at := now(); end if;
  return new;
end $$;
revoke execute on function public.show_booking_guard() from public, anon, authenticated;
drop trigger if exists show_bookings_guard on public.show_bookings;
create trigger show_bookings_guard before insert on public.show_bookings for each row execute function public.show_booking_guard();

-- ======================================================================================
-- Pay-first: the booking browser adds its payment details (needs the secret token whose SHA-256
-- hash it stored at booking time). Returns 'submitted' / 'verified' or raises an error.
-- ======================================================================================
create or replace function public.show_submit_payment(p_ref text, p_token text, p_utr text, p_date date, p_url text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare r public.show_bookings%rowtype;
begin
  if p_token is null or length(p_token) < 32 or length(p_token) > 128 then raise exception 'invalid token'; end if;
  select * into r from public.show_bookings where ref = p_ref for update;
  if not found or r.client_token_hash is distinct from encode(sha256(convert_to(p_token, 'UTF8')), 'hex') then
    raise exception 'booking not found';
  end if;
  p_utr := btrim(coalesce(p_utr, ''));
  if p_utr !~ '^[A-Za-z0-9/_-]{6,40}$' then raise exception 'invalid transaction id'; end if;
  if p_date is null or p_date < date '2026-11-01' or p_date > (now() at time zone 'Asia/Kolkata')::date then raise exception 'invalid payment date'; end if;
  if p_url is null or length(p_url) > 500 or p_url !~* '^https://' then raise exception 'invalid screenshot link'; end if;
  if not public.show_screenshot_host_ok(p_url) then raise exception 'invalid_screenshot_host'; end if;
  if r.payment_status = 'verified' then return 'verified'; end if;
  begin
    update public.show_bookings
       set payment_utr = p_utr, payment_date = p_date, payment_screenshot_url = p_url,
           payment_submitted_at = now(), payment_status = 'pending', reviewed_at = null
     where id = r.id;
  exception when unique_violation then
    raise exception 'duplicate_utr';
  end;
  return 'submitted';
end $$;
revoke execute on function public.show_submit_payment(text, text, text, date, text) from public;
grant execute on function public.show_submit_payment(text, text, text, date, text) to anon, authenticated;

-- Lets the booking browser resume: has payment been submitted / verified?
create or replace function public.show_booking_state(p_ref text, p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('payment_submitted', payment_submitted_at is not null, 'payment_status', payment_status)
    from public.show_bookings
   where ref = p_ref and p_token is not null and length(p_token) between 32 and 128
     and client_token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;
revoke execute on function public.show_booking_state(text, text) from public;
grant execute on function public.show_booking_state(text, text) to anon, authenticated;

-- ======================================================================================
-- Engagement / drop-off tracking (first-party only; no third-party trackers).
-- ======================================================================================
create table if not exists public.show_events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  session_id  uuid not null,
  event       text not null check (event in ('page_view', 'step_1', 'form_start', 'step_2', 'step_3',
                                             'pay_click', 'payment_submitted', 'completed')),
  device      text check (device is null or device in ('mobile', 'tablet', 'desktop')),
  referrer    text check (referrer is null or length(referrer) <= 300),
  path        text check (path is null or length(path) <= 200)
);
create index if not exists show_events_created on public.show_events (created_at);
alter table public.show_events enable row level security;
drop policy if exists show_events_insert on public.show_events;
create policy show_events_insert on public.show_events for insert to anon, authenticated with check (true);
drop policy if exists show_events_read on public.show_events;
create policy show_events_read on public.show_events for select to authenticated using (public.is_show_admin());
revoke all on public.show_events from anon, authenticated;
grant insert (session_id, event, device, referrer, path) on public.show_events to anon, authenticated;
grant select on public.show_events to authenticated;

create table if not exists public.show_drafts (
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
create index if not exists show_drafts_updated on public.show_drafts (updated_at);
alter table public.show_drafts enable row level security;
drop policy if exists show_drafts_read on public.show_drafts;
create policy show_drafts_read on public.show_drafts for select to authenticated using (public.is_show_admin());
revoke all on public.show_drafts from anon, authenticated;
grant select on public.show_drafts to authenticated;   -- admins only; writes go through show_save_draft()

-- Consent: a draft is only stored when the visitor ticked "save my progress" (consent_at is set by the server).
-- followup_ok is a separate, optional tick: only then may the school contact a visitor who did not finish.
alter table public.show_drafts add column if not exists consent_at timestamptz;
alter table public.show_drafts add column if not exists followup_ok boolean not null default false;
create index if not exists show_drafts_completed_ref on public.show_drafts (completed_ref);
-- Drafts saved by the first release had no consent step: remove any personal details from them (rows stay, for counts).
update public.show_drafts set data = data - 'buyer_name' - 'buyer_phone' - 'buyer_email' - 'student_class' - 'is_dps_parent'
                                         - 'payment_utr' - 'payment_date' - 'payment_screenshot_url'
 where consent_at is null and data ?| array['buyer_name','buyer_phone','buyer_email','student_class','is_dps_parent','payment_utr','payment_date','payment_screenshot_url'];

drop function if exists public.show_save_draft(uuid, text, integer, text, jsonb, text, text, text);
-- Upsert the visitor's own draft. Only whitelisted keys are stored, each trimmed to 500 chars.
create or replace function public.show_save_draft(p_session uuid, p_token text, p_step integer, p_screen text,
                                                  p_data jsonb, p_ref text, p_device text, p_referrer text,
                                                  p_consent boolean, p_followup boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
declare h text; d jsonb := '{}'::jsonb; k text;
begin
  if p_session is null or p_token is null or length(p_token) not between 32 and 128 then raise exception 'invalid session'; end if;
  if p_consent is not true then raise exception 'consent_required'; end if;
  h := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if not exists (select 1 from public.show_drafts where session_id = p_session) then
    -- limits on brand-new drafts (anonymous callers): 60 a minute overall, 5000 stored overall
    if (select count(*) from public.show_drafts where created_at > now() - interval '1 minute') >= 60
       or (select count(*) from public.show_drafts) >= 5000 then
      raise exception 'busy_try_later';
    end if;
  end if;
  if p_data is not null and jsonb_typeof(p_data) = 'object' then
    foreach k in array array['tier','quantity','buyer_name','buyer_phone','buyer_email','is_dps_parent','student_class',
                             'payment_utr','payment_date','payment_screenshot_url'] loop
      if p_data ? k and jsonb_typeof(p_data -> k) in ('string', 'number', 'boolean') then
        d := d || jsonb_build_object(k, left(p_data ->> k, 500));
      end if;
    end loop;
  end if;
  insert into public.show_drafts as t (session_id, token_hash, last_step, last_screen, data, completed_ref, device, referrer, consent_at, followup_ok)
  values (p_session, h, greatest(1, least(4, coalesce(p_step, 1))), left(p_screen, 40), d,
          case when p_ref ~ '^SHW-[A-Z0-9]{6}$' then p_ref end,
          case when p_device in ('mobile', 'tablet', 'desktop') then p_device end, left(p_referrer, 300), now(), p_followup is true)
  on conflict (session_id) do update
     set last_step = greatest(t.last_step, excluded.last_step), last_screen = excluded.last_screen,
         data = t.data || excluded.data, completed_ref = coalesce(excluded.completed_ref, t.completed_ref),
         consent_at = coalesce(t.consent_at, excluded.consent_at), followup_ok = excluded.followup_ok,
         updated_at = now()
   where t.token_hash = h;
end $$;
revoke execute on function public.show_save_draft(uuid, text, integer, text, jsonb, text, text, text, boolean, boolean) from public;
grant execute on function public.show_save_draft(uuid, text, integer, text, jsonb, text, text, text, boolean, boolean) to anon, authenticated;

-- The visitor withdraws consent (unticks the box): delete their saved draft.
create or replace function public.show_forget_draft(p_session uuid, p_token text)
returns void language sql volatile security definer set search_path = public as $$
  delete from public.show_drafts
   where session_id = p_session and p_token is not null and length(p_token) between 32 and 128
     and token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;
revoke execute on function public.show_forget_draft(uuid, text) from public;
grant execute on function public.show_forget_draft(uuid, text) to anon, authenticated;

-- Funnel for the dashboard: unique sessions reaching each stage (show admins only).
create or replace function public.show_funnel(p_since timestamptz default null)
returns table (event text, sessions bigint, events bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_show_admin() then raise exception 'not allowed'; end if;
  return query
    select e.event, count(distinct e.session_id), count(*)
      from public.show_events e
     where p_since is null or e.created_at >= p_since
     group by e.event;
end $$;
revoke execute on function public.show_funnel(timestamptz) from public, anon;
grant execute on function public.show_funnel(timestamptz) to authenticated;

-- ======================================================================================
-- Analytics events: bounded. Over-limit or repeated events are dropped silently (no error for the visitor).
-- ======================================================================================
create index if not exists show_events_session on public.show_events (session_id, created_at);
create or replace function public.show_event_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.event <> 'page_view' and exists (select 1 from public.show_events where session_id = new.session_id and event = new.event) then return null; end if;
  if (select count(*) from public.show_events where session_id = new.session_id and created_at > now() - interval '1 hour') >= 40 then return null; end if;
  if (select count(*) from public.show_events where created_at > now() - interval '1 minute') >= 300 then return null; end if;
  return new;
end $$;
revoke execute on function public.show_event_guard() from public, anon, authenticated;
drop trigger if exists show_events_guard on public.show_events;
create trigger show_events_guard before insert on public.show_events for each row execute function public.show_event_guard();

-- ======================================================================================
-- Admin actions (show admins only). Reviews are guarded: the admin states the payment details they looked at
-- (submitted-at + UTR); if the buyer re-submitted meanwhile, the review is refused and the admin looks again.
-- ======================================================================================
create table if not exists public.show_audit (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor      uuid,
  action     text not null,
  ref        text,
  detail     jsonb
);
alter table public.show_audit enable row level security;
drop policy if exists show_audit_read on public.show_audit;
create policy show_audit_read on public.show_audit for select to authenticated using (public.is_show_admin());
revoke all on public.show_audit from anon, authenticated;
grant select on public.show_audit to authenticated;

create or replace function public.show_review(p_ref text, p_status text, p_note text, p_seen_submitted_at text, p_seen_utr text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r public.show_bookings%rowtype; seen timestamptz;
begin
  if not public.is_show_admin() then raise exception 'not_allowed'; end if;
  if p_status not in ('pending', 'verified', 'rejected') then raise exception 'invalid_status'; end if;
  select * into r from public.show_bookings where ref = p_ref for update;
  if not found then raise exception 'not_found'; end if;
  seen := nullif(p_seen_submitted_at, '')::timestamptz;
  if r.payment_submitted_at is distinct from seen or r.payment_utr is distinct from nullif(p_seen_utr, '') then
    raise exception 'changed_since_review';
  end if;
  if p_status = 'verified' and (r.payment_utr is null or r.payment_submitted_at is null) then raise exception 'no_payment_details'; end if;
  update public.show_bookings
     set payment_status = p_status, office_note = nullif(left(btrim(coalesce(p_note, '')), 500), ''),
         reviewed_at = case when p_status = 'pending' then null else now() end
   where id = r.id
  returning * into r;
  return jsonb_build_object('payment_status', r.payment_status, 'office_note', r.office_note, 'reviewed_at', r.reviewed_at);
end $$;
revoke execute on function public.show_review(text, text, text, text, text) from public, anon;
grant execute on function public.show_review(text, text, text, text, text) to authenticated;

-- Erasure (DPDP): delete one booking with its saved draft and tracking events. The audit row keeps only the reference.
create or replace function public.show_admin_erase(p_ref text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r public.show_bookings%rowtype; nd int := 0; ne int := 0;
begin
  if not public.is_show_admin() then raise exception 'not_allowed'; end if;
  delete from public.show_bookings where ref = p_ref returning * into r;
  if not found then raise exception 'not_found'; end if;
  delete from public.show_drafts where completed_ref = r.ref or (r.session_id is not null and session_id = r.session_id);
  get diagnostics nd = row_count;
  if r.session_id is not null then delete from public.show_events where session_id = r.session_id; get diagnostics ne = row_count; end if;
  insert into public.show_audit (actor, action, ref, detail) values (auth.uid(), 'erase_booking', r.ref, jsonb_build_object('drafts', nd, 'events', ne));
  return jsonb_build_object('bookings', 1, 'drafts', nd, 'events', ne);
end $$;
revoke execute on function public.show_admin_erase(text) from public, anon;
grant execute on function public.show_admin_erase(text) to authenticated;

-- Erase an unfinished-booking draft (and that visitor's events).
create or replace function public.show_admin_erase_draft(p_session uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare nd int; ne int;
begin
  if not public.is_show_admin() then raise exception 'not_allowed'; end if;
  delete from public.show_drafts where session_id = p_session; get diagnostics nd = row_count;
  delete from public.show_events where session_id = p_session; get diagnostics ne = row_count;
  insert into public.show_audit (actor, action, detail) values (auth.uid(), 'erase_draft', jsonb_build_object('drafts', nd, 'events', ne));
  return jsonb_build_object('drafts', nd, 'events', ne);
end $$;
revoke execute on function public.show_admin_erase_draft(uuid) from public, anon;
grant execute on function public.show_admin_erase_draft(uuid) to authenticated;

-- ======================================================================================
-- Retention (stated on /show/privacy.html):
--   unpaid bookings (no payment details submitted) ..... deleted 72 hours after booking
--   rejected bookings ................................. deleted 30 days after rejection
--   all other bookings (under verification, verified) ... deleted on 1 May 2027 (90 days after the show of 31 Jan 2027)
--   saved drafts ...................................... deleted 30 days after last activity
--   page-visit events ................................. deleted after 90 days
-- show_purge_run(true) only counts (nothing is deleted). Scheduled daily with pg_cron where available; admins can also run it.
-- ======================================================================================
create or replace function public.show_purge_run(p_dry boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare n_unpaid int := 0; n_rej int := 0; n_old int := 0; n_dr int := 0; n_ev int := 0; refs text[];
begin
  begin
    with d as (delete from public.show_bookings
                where payment_submitted_at is null and payment_status = 'pending' and created_at < now() - interval '72 hours'
                returning ref)
    select coalesce(array_agg(ref), '{}') into refs from d; n_unpaid := cardinality(refs);
    delete from public.show_drafts where completed_ref = any (refs);
    with d as (delete from public.show_bookings where payment_status = 'rejected' and coalesce(reviewed_at, created_at) < now() - interval '30 days' returning 1)
    select count(*) into n_rej from d;
    if now() >= timestamptz '2027-05-01 00:00:00+05:30' then
      with d as (delete from public.show_bookings returning 1) select count(*) into n_old from d;
    end if;
    with d as (delete from public.show_drafts where updated_at < now() - interval '30 days' returning 1) select count(*) into n_dr from d;
    with d as (delete from public.show_events where created_at < now() - interval '90 days' returning 1) select count(*) into n_ev from d;
    if p_dry then raise exception 'dry_run'; end if;
  exception when others then
    if sqlerrm <> 'dry_run' then raise; end if;
  end;
  if not p_dry then
    insert into public.show_audit (actor, action, detail)
    values (auth.uid(), 'purge', jsonb_build_object('unpaid', n_unpaid, 'rejected', n_rej, 'after_show', n_old, 'drafts', n_dr, 'events', n_ev));
  end if;
  return jsonb_build_object('dry_run', p_dry, 'unpaid_bookings', n_unpaid, 'rejected_bookings', n_rej, 'bookings_after_show', n_old, 'drafts', n_dr, 'events', n_ev);
end $$;
revoke execute on function public.show_purge_run(boolean) from public, anon, authenticated;

create or replace function public.show_admin_purge(p_dry boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_show_admin() then raise exception 'not_allowed'; end if;
  return public.show_purge_run(p_dry);
end $$;
revoke execute on function public.show_admin_purge(boolean) from public, anon;
grant execute on function public.show_admin_purge(boolean) to authenticated;

-- Daily purge at 02:30 IST (21:00 UTC) when pg_cron can be used; otherwise run it from the admin page.
do $$ begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron not available (%): use the admin "Run purge now" button', sqlerrm;
  end;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('show-retention-purge', '0 21 * * *', 'select public.show_purge_run()');
  end if;
exception when others then
  raise notice 'could not schedule the purge job (%): use the admin "Run purge now" button', sqlerrm;
end $$;
