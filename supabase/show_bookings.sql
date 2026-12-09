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
              and client_token_hash is not null);

drop policy if exists show_read on public.show_bookings;
create policy show_read on public.show_bookings for select to authenticated using (public.is_show_admin());

drop policy if exists show_update on public.show_bookings;
create policy show_update on public.show_bookings for update to authenticated
  using (public.is_show_admin()) with check (public.is_show_admin());

revoke all on public.show_bookings from anon, authenticated;
grant insert (ref, tier, quantity, amount, buyer_name, buyer_phone, buyer_email, is_dps_parent, student_class, client_token_hash, session_id)
  on public.show_bookings to anon;
grant select on public.show_bookings to authenticated;
grant update (payment_status, office_note, reviewed_at) on public.show_bookings to authenticated;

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
  if r.payment_status = 'verified' then return 'verified'; end if;
  update public.show_bookings
     set payment_utr = p_utr, payment_date = p_date, payment_screenshot_url = p_url,
         payment_submitted_at = now(), payment_status = 'pending', reviewed_at = null
   where id = r.id;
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

-- Upsert the visitor's own draft. Only whitelisted keys are stored, each trimmed to 500 chars.
create or replace function public.show_save_draft(p_session uuid, p_token text, p_step integer, p_screen text,
                                                  p_data jsonb, p_ref text, p_device text, p_referrer text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare h text; d jsonb := '{}'::jsonb; k text;
begin
  if p_session is null or p_token is null or length(p_token) not between 32 and 128 then raise exception 'invalid session'; end if;
  h := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if p_data is not null and jsonb_typeof(p_data) = 'object' then
    foreach k in array array['tier','quantity','buyer_name','buyer_phone','buyer_email','is_dps_parent','student_class',
                             'payment_utr','payment_date','payment_screenshot_url'] loop
      if p_data ? k and jsonb_typeof(p_data -> k) in ('string', 'number', 'boolean') then
        d := d || jsonb_build_object(k, left(p_data ->> k, 500));
      end if;
    end loop;
  end if;
  insert into public.show_drafts as t (session_id, token_hash, last_step, last_screen, data, completed_ref, device, referrer)
  values (p_session, h, greatest(1, least(4, coalesce(p_step, 1))), left(p_screen, 40), d,
          case when p_ref ~ '^SHW-[A-Z0-9]{6}$' then p_ref end,
          case when p_device in ('mobile', 'tablet', 'desktop') then p_device end, left(p_referrer, 300))
  on conflict (session_id) do update
     set last_step = greatest(t.last_step, excluded.last_step), last_screen = excluded.last_screen,
         data = t.data || excluded.data, completed_ref = coalesce(excluded.completed_ref, t.completed_ref),
         updated_at = now()
   where t.token_hash = h;
end $$;
revoke execute on function public.show_save_draft(uuid, text, integer, text, jsonb, text, text, text) from public;
grant execute on function public.show_save_draft(uuid, text, integer, text, jsonb, text, text, text) to anon, authenticated;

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
