# Camping checkout rate mismatch fix

## Root cause
The shared checkout selected the camping calendar quote endpoint only when
`bookingMode === 'legacy_camp'`. A camping property loaded through the HMS
catalog could therefore display a quote from the generic hotel premium quote
engine, while the booking-start API routes every `hospitality_type: camp`
reservation through `anaira_start_public_camp_booking_calendar`.

Those two pricing engines can calculate different totals. The client then
compared the generic quote with the server's camping-calendar amount and showed
a false/stale-rate error after the reservation RPC had already created the
reservation.

## Change
Every checkout with `stayType === 'camp'` now requests
`/api/public/booking/camp/quote`, regardless of whether the catalog was loaded
through the legacy or HMS path. The server-side amount validation is retained.

## Safety
- No database migration was added.
- No existing reservations or inventory were modified.
- No payment validation or rate-mismatch guard was removed.
- The server's booking amount remains authoritative.

## Verification
A focused static regression test checks that camping checkout always selects
the camping quote endpoint and that server-side price validation remains.
A full live booking/payment E2E test still requires a real staging booking.
