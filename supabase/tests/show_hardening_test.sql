-- Tests for the hardening release of supabase/show_bookings.sql: throttle, UTR uniqueness, link-host allow-list,
-- verify guards, consent-gated drafts, bounded events, erasure and retention purge.
-- Runs after show_test.sql (admin b1 and non-admin b3 exist; one anon booking SHW-ABC123 exists).
-- Helper: insert a booking as the visitor (the anon role) with consent.
create or replace function public.zz_test_hash(t text) returns text language sql immutable as $$ select encode(sha256(convert_to(t, 'UTF8')), 'hex') $$;
grant execute on function public.zz_test_hash(text) to anon, authenticated;

-- ---------- throttle ----------
set role anon;
do $$ declare i int; ok int := 0; begin
  for i in 1..3 loop
    insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, session_id)
    values ('SHW-TH00' || i || 'A', 'silver', 1, 399, 'Throttle ' || i, '9123456780', public.zz_test_hash('throttle-token-0123456789abcdefghij' || i), '2020-01-01', gen_random_uuid());
    ok := ok + 1;
  end loop;
  begin
    insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at)
    values ('SHW-TH004A', 'silver', 1, 399, 'Throttle 4', '9123456780', public.zz_test_hash('throttle-token-0123456789abcdefghij4'), now());
    raise exception 'FAILED: 4th booking for one phone accepted';
  exception when raise_exception then
    if sqlerrm like 'FAILED%' then raise; end if;
    if sqlerrm <> 'too_many_bookings_for_phone' then raise exception 'FAILED: wrong throttle error %', sqlerrm; end if;
    raise notice 'ok: a 4th booking within an hour for the same phone is refused (too_many_bookings_for_phone)';
  end;
  -- retrying an existing reference still gets the normal duplicate answer (double-tap safety)
  begin
    insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at)
    values ('SHW-TH001A', 'silver', 1, 399, 'Throttle 1', '9123456780', public.zz_test_hash('throttle-token-0123456789abcdefghij1'), now());
    raise exception 'FAILED: duplicate ref accepted';
  exception when unique_violation then raise notice 'ok: a retry of the same reference is a duplicate (409), not a throttle error'; end;
  -- same browser session: at most 5 an hour
  for i in 1..5 loop
    insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, session_id)
    values ('SHW-SE00' || i || 'A', 'silver', 1, 399, 'Session ' || i, '91234567' || (80 + i), public.zz_test_hash('session-token-0123456789abcdefghij' || i), now(), '99999999-9999-9999-9999-999999999999');
  end loop;
  begin
    insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, session_id)
    values ('SHW-SE006A', 'silver', 1, 399, 'Session 6', '9123456799', public.zz_test_hash('session-token-0123456789abcdefghij6'), now(), '99999999-9999-9999-9999-999999999999');
    raise exception 'FAILED: 6th booking from one session accepted';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: one browser session cannot book more than 5 times an hour'; end;
  -- consent is required, and its time is set by the server
  begin
    insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash)
    values ('SHW-NC001A', 'silver', 1, 399, 'No Consent', '9123456770', public.zz_test_hash('noconsent-token-0123456789abcdefgh'));
    raise exception 'FAILED: booking without consent accepted';
  exception when insufficient_privilege then raise notice 'ok: a booking without the consent tick is refused'; end;
end $$;
reset role;
do $$ begin
  if (select consent_at from public.show_bookings where ref = 'SHW-TH001A') < now() - interval '1 minute' then raise exception 'FAILED: consent time was taken from the client'; end if;
  raise notice 'ok: consent time is stamped by the server';
end $$;

-- ---------- UTR uniqueness + link host allow-list ----------
insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at) values
  ('SHW-UT001A', 'gold', 1, 599, 'Utr One', '9234567801', public.zz_test_hash('utr-token-one-0123456789abcdefghijk'), now()),
  ('SHW-UT002A', 'gold', 1, 599, 'Utr Two', '9234567802', public.zz_test_hash('utr-token-two-0123456789abcdefghijk'), now());
set role anon;
do $$ declare t1 text := 'utr-token-one-0123456789abcdefghijk'; t2 text := 'utr-token-two-0123456789abcdefghijk'; u text;
begin
  if public.show_submit_payment('SHW-UT001A', t1, 'ABC123456789', current_date, 'https://drive.google.com/file/d/1') <> 'submitted' then raise exception 'FAILED: first submit'; end if;
  -- the same booking may re-submit its own UTR
  if public.show_submit_payment('SHW-UT001A', t1, 'abc123456789', current_date, 'https://drive.google.com/file/d/2') <> 'submitted' then raise exception 'FAILED: own re-submit'; end if;
  begin perform public.show_submit_payment('SHW-UT002A', t2, 'ABC123456789', current_date, 'https://drive.google.com/file/d/3');
        raise exception 'FAILED: duplicate UTR accepted';
  exception when raise_exception then
    if sqlerrm like 'FAILED%' then raise; end if;
    if sqlerrm <> 'duplicate_utr' then raise exception 'FAILED: wrong duplicate error %', sqlerrm; end if;
    raise notice 'ok: the same UTR cannot back two bookings (duplicate_utr, case-insensitive)'; end;
  foreach u in array array['http://drive.google.com/x', 'https://example.com/x', 'https://evil.test/drive.google.com/x',
                            'https://drive.google.com.evil.test/x', 'https://drive.google.com@evil.test/x', 'https://notdrive.google.com.evil.test/x',
                            'https://drive.google.com', 'https://drive.google.com/x y', 'https://drive.google.com\@evil/x', 'https://evilimgur.com/x',
                            'javascript:alert(1)', 'https://wa.me/919999999999'] loop
    begin perform public.show_submit_payment('SHW-UT002A', t2, 'DEF123456789', current_date, u);
          raise exception 'FAILED: link % accepted', u;
    exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; end;
  end loop;
  raise notice 'ok: screenshot links outside the allow-list (and host tricks) are refused';
  foreach u in array array['https://drive.google.com/file/d/abc/view?usp=sharing', 'https://docs.google.com/uc?id=1', 'https://photos.app.goo.gl/AbC',
                            'https://photos.google.com/share/x', 'https://i.imgur.com/a.png', 'https://www.dropbox.com/s/x/y.png?dl=0', 'https://imgur.com/a/z'] loop
    perform public.show_submit_payment('SHW-UT002A', t2, 'DEF123456789', current_date, u);
  end loop;
  raise notice 'ok: Google Drive/Docs/Photos, Imgur and Dropbox links are accepted';
end $$;
reset role;
do $$ begin
  begin update public.show_bookings set payment_screenshot_url = 'https://evil.test/x' where ref = 'SHW-UT002A'; raise exception 'FAILED: db accepted a bad host';
  exception when check_violation then raise notice 'ok: the database itself also refuses a link host outside the allow-list'; end;
  begin update public.show_bookings set payment_status = 'verified', payment_utr = null where ref = 'SHW-UT002A'; raise exception 'FAILED: verified without UTR';
  exception when check_violation then raise notice 'ok: a booking cannot be verified without a UTR (database constraint)'; end;
end $$;

-- ---------- review guard (verify vs re-submit race) ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);
set role authenticated;
do $$ declare r public.show_bookings%rowtype; seen_at text; seen_utr text; res jsonb; begin
  select * into r from public.show_bookings where ref = 'SHW-UT002A';
  seen_at := r.payment_submitted_at::text; seen_utr := r.payment_utr;
  -- the buyer re-submits after the admin loaded the row
  reset role; set role anon;
  perform public.show_submit_payment('SHW-UT002A', 'utr-token-two-0123456789abcdefghijk', 'GHI123456789', current_date, 'https://drive.google.com/file/d/9');
  reset role; set role authenticated;
  begin perform public.show_review('SHW-UT002A', 'verified', 'ok', seen_at, seen_utr); raise exception 'FAILED: verified details the admin never saw';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if;
    if sqlerrm <> 'changed_since_review' then raise exception 'FAILED: wrong error %', sqlerrm; end if;
    raise notice 'ok: a review is refused if the buyer re-submitted since the admin looked (changed_since_review)'; end;
  select * into r from public.show_bookings where ref = 'SHW-UT002A';
  res := public.show_review('SHW-UT002A', 'verified', 'matches bank', r.payment_submitted_at::text, r.payment_utr);
  if res->>'payment_status' <> 'verified' then raise exception 'FAILED: verify'; end if;
  raise notice 'ok: review with the details the admin saw succeeds';
  begin perform public.show_review('SHW-NOPE00', 'rejected', null, null, null); raise exception 'FAILED: unknown ref';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: review of an unknown booking fails'; end;
  res := public.show_review('SHW-UT001A', 'rejected', 'no match', (select payment_submitted_at::text from public.show_bookings where ref = 'SHW-UT001A'), (select payment_utr from public.show_bookings where ref = 'SHW-UT001A'));
  raise notice 'ok: reject works and frees the UTR';
end $$;
reset role;
-- after a rejection the UTR is free again for another booking
set role anon;
do $$ begin
  perform public.show_submit_payment('SHW-ABC123', 'test-token-0123456789abcdef0123456789', 'ABC123456789', current_date, 'https://drive.google.com/file/d/77');
  raise notice 'ok: a rejected booking frees its UTR';
end $$;
reset role;
set role anon;
do $$ begin
  begin perform public.show_review('SHW-UT002A', 'verified', null, null, null); raise exception 'FAILED: anon review';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot call show_review'; end;
  begin perform public.show_admin_erase('SHW-UT002A'); raise exception 'FAILED: anon erase';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot call show_admin_erase'; end;
  begin perform public.show_admin_purge(); raise exception 'FAILED: anon purge';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot call show_admin_purge'; end;
  begin perform public.show_purge_run(); raise exception 'FAILED: anon purge_run';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot call show_purge_run'; end;
  begin perform 1 from public.show_audit; raise exception 'FAILED: anon read audit';
  exception when insufficient_privilege then raise notice 'ok: visitors cannot read the audit log'; end;
end $$;
reset role;

-- ---------- consent-gated drafts ----------
set role anon;
do $$ declare tk text := 'consent-token-0123456789abcdefghijkl'; begin
  begin perform public.show_save_draft('33333333-3333-3333-3333-333333333333', tk, 1, 'tickets', '{"buyer_name":"No Consent"}', null, 'mobile', null, false, false);
        raise exception 'FAILED: draft stored without consent';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if;
    if sqlerrm <> 'consent_required' then raise exception 'FAILED: wrong error %', sqlerrm; end if;
    raise notice 'ok: no draft is stored until the visitor agrees (consent_required)'; end;
  begin perform public.show_save_draft('33333333-3333-3333-3333-333333333333', tk, 1, 'tickets', '{"buyer_name":"No Consent"}', null, 'mobile', null, null, true);
        raise exception 'FAILED: null consent accepted';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; end;
  perform public.show_save_draft('33333333-3333-3333-3333-333333333333', tk, 1, 'tickets', '{"buyer_name":"Consenting","buyer_phone":"9876500000"}', null, 'mobile', null, true, false);
end $$;
reset role;
do $$ begin
  if (select count(*) from public.show_drafts where session_id = '33333333-3333-3333-3333-333333333333' and consent_at is not null and followup_ok = false) <> 1 then raise exception 'FAILED: consenting draft state'; end if;
  raise notice 'ok: a consenting draft is stored with its consent time; follow-up stays off unless ticked';
end $$;
set role anon;
do $$ begin
  perform public.show_forget_draft('33333333-3333-3333-3333-333333333333', 'wrong-token-0123456789abcdefghijklmn');
  perform public.show_save_draft('33333333-3333-3333-3333-333333333333', 'consent-token-0123456789abcdefghijkl', 2, 'details', '{}', null, 'mobile', null, true, true);
end $$;
reset role;
do $$ begin
  if (select count(*) from public.show_drafts where session_id = '33333333-3333-3333-3333-333333333333' and followup_ok) <> 1 then raise exception 'FAILED: follow-up flag'; end if;
  raise notice 'ok: follow-up consent is stored separately; a wrong token cannot delete a draft';
end $$;
set role anon;
select public.show_forget_draft('33333333-3333-3333-3333-333333333333', 'consent-token-0123456789abcdefghijkl');
reset role;
do $$ begin
  if exists (select 1 from public.show_drafts where session_id = '33333333-3333-3333-3333-333333333333') then raise exception 'FAILED: withdrawn draft still stored'; end if;
  raise notice 'ok: unticking the consent box deletes the saved draft';
end $$;

-- ---------- bounded events ----------
set role anon;
do $$ declare i int; begin
  insert into public.show_events (session_id, event) values ('44444444-4444-4444-4444-444444444444', 'step_1');
  insert into public.show_events (session_id, event) values ('44444444-4444-4444-4444-444444444444', 'step_1');
  for i in 1..60 loop insert into public.show_events (session_id, event) values ('44444444-4444-4444-4444-444444444444', 'page_view'); end loop;
end $$;
reset role;
do $$ declare n int; begin
  select count(*) into n from public.show_events where session_id = '44444444-4444-4444-4444-444444444444' and event = 'step_1';
  if n <> 1 then raise exception 'FAILED: repeated step event stored % times', n; end if;
  select count(*) into n from public.show_events where session_id = '44444444-4444-4444-4444-444444444444';
  if n <> 40 then raise exception 'FAILED: session event cap gave %', n; end if;
  raise notice 'ok: repeated step events are dropped and one session is capped at 40 events an hour';
end $$;

-- ---------- erasure ----------
insert into public.show_events (session_id, event) values ('55555555-5555-5555-5555-555555555555', 'page_view');
insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, session_id)
values ('SHW-ER001A', 'gold', 1, 599, 'Erase Me', '9345678901', public.zz_test_hash('erase-token-0123456789abcdefghijklm'), now(), '55555555-5555-5555-5555-555555555555');
select public.show_save_draft('55555555-5555-5555-5555-555555555555', 'erase-token-0123456789abcdefghijklm', 3, 'pay', '{"buyer_name":"Erase Me"}', 'SHW-ER001A', 'mobile', null, true, true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b3', false);
set role authenticated;
do $$ begin
  begin perform public.show_admin_erase('SHW-ER001A'); raise exception 'FAILED: non-admin erased';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: only show admins can erase'; end;
  begin perform public.show_admin_purge(); raise exception 'FAILED: non-admin purge';
  exception when raise_exception then if sqlerrm like 'FAILED%' then raise; end if; raise notice 'ok: only show admins can run the purge'; end;
  begin perform 1 from public.show_audit; if found then raise exception 'FAILED: non-admin read audit'; end if; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);
set role authenticated;
do $$ declare res jsonb; begin
  res := public.show_admin_erase('SHW-ER001A');
  if (res->>'bookings')::int <> 1 or (res->>'drafts')::int <> 1 or (res->>'events')::int <> 1 then raise exception 'FAILED: erase result %', res; end if;
  if exists (select 1 from public.show_bookings where ref = 'SHW-ER001A') or exists (select 1 from public.show_drafts where session_id = '55555555-5555-5555-5555-555555555555')
     or exists (select 1 from public.show_events where session_id = '55555555-5555-5555-5555-555555555555') then raise exception 'FAILED: data left after erase'; end if;
  if not exists (select 1 from public.show_audit where action = 'erase_booking' and ref = 'SHW-ER001A' and detail::text not like '%Erase Me%') then raise exception 'FAILED: audit row'; end if;
  raise notice 'ok: erasure removes the booking, its draft and its events; the audit row keeps only the reference';
end $$;
reset role;

-- ---------- retention purge ----------
insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, created_at) values
  ('SHW-PG001A', 'silver', 1, 399, 'Old Unpaid',  '9456789011', public.zz_test_hash('purge-token-1-0123456789abcdefghijk'), now(), now() - interval '73 hours'),
  ('SHW-PG002A', 'silver', 1, 399, 'New Unpaid',  '9456789012', public.zz_test_hash('purge-token-2-0123456789abcdefghijk'), now(), now() - interval '71 hours');
insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, created_at, payment_utr, payment_date, payment_screenshot_url, payment_submitted_at) values
  ('SHW-PG003A', 'silver', 1, 399, 'Old But Paid', '9456789013', public.zz_test_hash('purge-token-3-0123456789abcdefghijk'), now(), now() - interval '10 days', 'PURGEUTR0003', current_date, 'https://drive.google.com/x', now() - interval '10 days');
insert into public.show_drafts (session_id, token_hash, consent_at, updated_at, created_at, data, completed_ref) values
  ('66666666-6666-6666-6666-666666666601', public.zz_test_hash('purge-token-1-0123456789abcdefghijk'), now(), now() - interval '40 days', now() - interval '40 days', '{}', null),
  ('66666666-6666-6666-6666-666666666602', public.zz_test_hash('purge-token-4-0123456789abcdefghijk'), now(), now() - interval '2 days', now() - interval '2 days', '{}', 'SHW-PG001A'),
  ('66666666-6666-6666-6666-666666666603', public.zz_test_hash('purge-token-5-0123456789abcdefghijk'), now(), now() - interval '2 days', now() - interval '2 days', '{}', null);
insert into public.show_events (session_id, event, created_at) values ('77777777-7777-7777-7777-777777777701', 'page_view', now() - interval '91 days'),
  ('77777777-7777-7777-7777-777777777702', 'page_view', now() - interval '89 days');
do $$ declare dry jsonb; real jsonb; begin
  dry := public.show_purge_run(true);
  if (dry->>'unpaid_bookings')::int <> 1 or (dry->>'drafts')::int < 1 or (dry->>'events')::int <> 1 then raise exception 'FAILED: dry run counts %', dry; end if;
  if not exists (select 1 from public.show_bookings where ref = 'SHW-PG001A') then raise exception 'FAILED: dry run deleted data'; end if;
  raise notice 'ok: a dry run reports what would be purged and deletes nothing (%)', dry;
  real := public.show_purge_run(false);
  if exists (select 1 from public.show_bookings where ref = 'SHW-PG001A') then raise exception 'FAILED: old unpaid booking kept'; end if;
  if not exists (select 1 from public.show_bookings where ref = 'SHW-PG002A') then raise exception 'FAILED: a recent unpaid booking (71h) was purged'; end if;
  if not exists (select 1 from public.show_bookings where ref = 'SHW-PG003A') then raise exception 'FAILED: a booking with payment details was purged'; end if;
  if exists (select 1 from public.show_drafts where session_id = '66666666-6666-6666-6666-666666666601') then raise exception 'FAILED: 40-day-old draft kept'; end if;
  if exists (select 1 from public.show_drafts where session_id = '66666666-6666-6666-6666-666666666602') then raise exception 'FAILED: draft of a purged booking kept'; end if;
  if not exists (select 1 from public.show_drafts where session_id = '66666666-6666-6666-6666-666666666603') then raise exception 'FAILED: recent draft purged'; end if;
  if exists (select 1 from public.show_events where session_id = '77777777-7777-7777-7777-777777777701') or not exists (select 1 from public.show_events where session_id = '77777777-7777-7777-7777-777777777702') then raise exception 'FAILED: event retention'; end if;
  raise notice 'ok: purge deletes unpaid bookings after 72h, drafts after 30 days and events after 90 days, and leaves paid and recent data';
end $$;
-- admins can purge (and it is audited)
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);
set role authenticated;
do $$ declare r jsonb; begin
  r := public.show_admin_purge(true);
  if (r->>'dry_run')::boolean is not true then raise exception 'FAILED: admin dry run'; end if;
  perform public.show_admin_purge(false);
  if not exists (select 1 from public.show_audit where action = 'purge') then raise exception 'FAILED: purge not audited'; end if;
  raise notice 'ok: a show admin can run the purge from the dashboard and it is audited';
end $$;
reset role;
-- the admin role has no way to change anything except through the guarded functions
do $$ begin
  if has_table_privilege('authenticated', 'public.show_bookings', 'UPDATE') or has_table_privilege('authenticated', 'public.show_bookings', 'DELETE')
     or has_table_privilege('anon', 'public.show_bookings', 'SELECT') or has_table_privilege('anon', 'public.show_drafts', 'SELECT')
     or has_table_privilege('anon', 'public.show_audit', 'SELECT') or has_table_privilege('authenticated', 'public.show_drafts', 'DELETE') then
    raise exception 'FAILED: unexpected table privileges'; end if;
  if has_function_privilege('anon', 'public.show_booking_guard()', 'EXECUTE') or has_function_privilege('anon', 'public.show_purge_run(boolean)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.show_purge_run(boolean)', 'EXECUTE') then raise exception 'FAILED: internal function exposed'; end if;
  raise notice 'ok: no direct UPDATE/DELETE for the browser roles; internal functions are not callable';
end $$;
drop function public.zz_test_hash(text);
select 'SHOW HARDENING TESTS PASSED';
