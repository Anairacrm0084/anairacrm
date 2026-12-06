# Anaira Itinerary Workflow — Fix & Regression Report

## Changes made
- Reservation verification now requires the supplied booking code to match the reservation row even when `reservation_id` is supplied.
- Guest phone comparison now strips non-digits consistently; fixed the escaped-regex issue in the reservation request route.
- Customer status lookup now fetches a bounded set by property + booking code and compares normalized phone digits, rather than relying on raw phone-string equality in SQL.
- Duplicate request detection now covers `pending`, `quoted`, `approved`, and `payment_pending`.
- A concurrent unique-index conflict (`23505`) now returns the existing active request instead of failing with a server error.
- Synchronized `20261206082551_itinerary_customer_workflow_hardening.sql` into `supabase/migrations/`.
- Updated two stale regression tests to assert the current cover-image response contract and shared property checkout routing.
- Added lifecycle regression assertions for the security and duplicate-request fixes.

## Verification
- 11/11 relevant static/regression checks PASS.
- JavaScript syntax: 763/763 PASS.
- Relative imports: PASS (0 failures).
- ZIP integrity: verified after packaging.
- Live Supabase read-only verification: itinerary pricing/cancellation columns, idempotency field, activity inventory table, active-request unique index, and payment sync trigger verified.
- Existing hotel/camping/homestay reservation tables were not modified by this source patch.

## Not certified
- `next build` was not run because this archive does not include installed dependencies and no clean dependency installation/build was performed.
- No live customer booking, payment capture, refund, or voucher E2E transaction was executed.
- Customer quote acceptance/payment initiation, complete cancellation/refund orchestration, and voucher PDF remain separate incomplete product workflows; this patch does not claim those features are complete.
