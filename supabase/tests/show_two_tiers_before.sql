-- Made-up bookings in the old three-tier hall, in the states the live table can hold when the tiers change.
insert into auth.users (id, email) values ('77777777-7777-7777-7777-777777777777', 'desk@example.invalid') on conflict do nothing;
insert into public.show_admins (user_id, email) values ('77777777-7777-7777-7777-777777777777', 'desk@example.invalid') on conflict do nothing;
insert into public.show_bookings (ref, tier, quantity, amount, buyer_name, buyer_phone, client_token_hash, consent_at, seat_codes) values
  ('SHW-ZZPEN3', 'silver',  3, 1197, 'Pending Silver', '9567890001', public.zz_test_hash('two-tier-token-pending-0123456789abcdef'), now(), '{L14,U20,U19}'),
  ('SHW-ZZREJ2', 'silver',  1,  399, 'Rejected Silver','9567890002', public.zz_test_hash('two-tier-token-rejectd-0123456789abcdef'), now(), '{K21}'),
  ('SHW-ZZGLD2', 'gold',    2, 1198, 'Pending Gold',   '9567890003', public.zz_test_hash('two-tier-token-oldgold-0123456789abcdef'), now(), '{H10,H11}'),
  ('SHW-ZZDMD2', 'diamond', 1,  999, 'Pending Diamond','9567890004', public.zz_test_hash('two-tier-token-olddmnd-0123456789abcdef'), now(), '{C10}');
update public.show_bookings set checkout_opened_at = now() where ref like 'SHW-ZZ%';
update public.show_bookings set payment_status = 'rejected' where ref = 'SHW-ZZREJ2';
insert into public.show_venue_sales (ref, actor, tier, seat_codes, total) values ('BOX-ZZZZZZZZZZZ2', '77777777-7777-7777-7777-777777777777', 'silver', '{Z20}', 399);
update public.show_seats set venue_sale_ref = 'BOX-ZZZZZZZZZZZ2' where code = 'Z20';
insert into public.show_drafts (session_id, token_hash, data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', public.zz_test_hash('draft-one'),   '{"tier":"silver","quantity":"2"}'),
  ('aaaaaaaa-0000-4000-8000-000000000002', public.zz_test_hash('draft-two'),   '{"tier":"gold"}'),
  ('aaaaaaaa-0000-4000-8000-000000000003', public.zz_test_hash('draft-three'), '{"tier":"diamond"}');
