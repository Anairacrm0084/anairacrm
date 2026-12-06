# Anaira Itinerary Lifecycle — implementation status

Source baseline: `AnairaCRM-Experience-Selection-Duration-Fix.zip`
Supabase project: `bhptqdoteucuymmdzsmg` (Anairacrm0084 project)
Migration: `20261206095000_itinerary_booking_lifecycle` — applied and verified in Supabase.

## Implemented in this package
- Additive itinerary request lifecycle columns: experience booking code, price snapshot, quote timestamps/expiry, customer approval timestamp, payment intent link, paid/confirmed timestamps, cancellation metadata.
- Expanded request states: pending, quoted, approved, payment_pending, confirmed, rejected, cancelled, expired.
- Payment-state database trigger projects a paid/refund state from existing `anaira_payment_intents` onto the itinerary request when `reference_type` is `itinerary_request` or `experience_booking`. Existing room payment references are untouched.
- Owner quote handling records a price snapshot and quote expiry; ready-made price defaults are calculated from configured price type and guest count when owner does not provide a valid quote.
- Reservation verification now checks the canonical reservation code as well as property and guest phone.
- Duplicate pending request reuse for same property/reservation/request type.
- New customer lookup endpoint: `POST /api/public/hospitality/itineraries/status` using property ID, room booking code and guest mobile.
- Admin request list displays experience booking reference and payment state.

## Not yet complete / not certified
- Customer-facing quote acceptance and payment UI is not wired in this ZIP.
- Razorpay/Stripe create-payment calls are not yet invoked from an itinerary customer screen. The payment-state trigger is ready to receive the existing payment engine's itinerary reference, but the full customer initiation path is not complete.
- Tax, discount, child-specific pricing policy, supplier/activity availability, cancellation fee rules, refund orchestration and voucher PDF are not implemented as a complete flow.
- No live payment was made and no production booking was created for testing.
- `node scripts/verify-js-syntax.mjs` and `node scripts/booking-runtime-closure.mjs` exceeded the available execution window; do not treat them as passed.

## Validation completed
- API route syntax checks: PASS
- Relative import validation: PASS
- New itinerary lifecycle static checks: PASS
- Supabase migration recorded/applied; status constraint verified in live database.

`.env.local`, service-role keys and provider secrets are not included in this ZIP.
