# Annual Show assigned seating — staged release
The dedicated Jarvis project owns online reservations and venue sales. Never reuse the global portal endpoint. Do not publish until the booking, payment reference and school-admin review are validated with synthetic data, the school admin has a working account, and the test project is confirmed clean.

## Seating
First row A reserved for guests; B–J Diamond (₹999); K–AE Gold (₹599). There is no Silver since the school's change of Dec 2026.
Numbered inventory: 28 guest, 348 Diamond, 812 Gold. The change is `supabase/show_two_tiers.sql`, applied after the other show scripts; `supabase/show_two_tiers_rollback.sql` undoes it. Apply it first, then publish the page: the older page keeps charging the right price in between. The 12 wheelchair places are intentionally not offered online; confirm the venue’s accessible allocation process before circulation.

## Payment reconciliation
Existing Jodo is a manual payment link. A 15-minute booking hold applies before checkout is opened. Once instructions are shown, the reservation does not expire automatically before the performance; office staff must reconcile paid or abandoned checkouts in Jodo before releasing a seat. A payment screenshot should not be made publicly accessible unless school policy explicitly authorizes its sharing. Retention stays under the school’s existing privacy process.
Venue staff enter seats only after collecting payment; if the database reports a conflict, do not issue duplicate tickets. Venue sales and online holds share the same locked seat rows. Set SHOW_SUPABASE_URL and the public SHOW_SUPABASE_ANON_KEY only after preview validation. No production/test secrets may be committed.
