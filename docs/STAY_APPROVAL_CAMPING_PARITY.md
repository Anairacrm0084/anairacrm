# Homestay / Guest House / Cottage — Camping Approval Parity

## Included changes
- Guest payment submission no longer confirms a stay reservation or consumes inventory.
- Public payment returns `pending_approval` and records payment method, reference, proof, and approval-required metadata.
- Property admins can approve/reject stay reservations from Booking Engine → Reservations.
- Existing legacy confirmed stay reservations can be safely linked into HMS only when a consumed inventory hold proves the original inventory commit.
- Approval atomically checks every night, converts held inventory to sold inventory, creates an HMS reservation and folio, and stores approver/audit fields.
- Revalidation recreates a temporary hold for an expired pending request without approving it.
- Admin payment collection supports partial/full payments and synchronizes stay reservation, HMS reservation, folio, and transaction state.
- Stay daily quote and booking-start functions use the HMS daily-rate calendar with configured rate-plan fallback.
- Expired Camping and Stay holds are both scheduled for minute-by-minute cleanup.
- Homestay, Guest House, and Cottage catalogues are mirrored into HMS with stable IDs so all three stay types can be approved.

## Migration
Apply `supabase/migrations/20261128150000_stay_admin_approval_camping_parity.sql` before deploying the application code.

The migration is additive and idempotent for its DDL, stable-ID catalogue upserts, and cron job names. It does not auto-approve or rewrite existing stay reservations. Existing public stay finalization remains in the database for legacy compatibility but is no longer called by the updated public checkout routes.

## Guest flow
1. Select property, unit, dates, guests, and rate plan.
2. Verify guest phone/email OTP.
3. Server calculates the daily calendar quote.
4. Booking start creates a 15-minute inventory hold.
5. Guest submits Pay at Property / Bank Transfer / QR-UPI details.
6. Booking remains `payment_pending`; transaction records approval requirement.
7. Property admin approves or rejects.
8. Approval consumes the hold, marks inventory sold, creates HMS reservation + folio, and marks reservation `confirmed`.
9. Rejection releases the hold. Expired holds are released by cron; admin may revalidate an expired request if inventory is still available.

## Verification
Run:
- `node tests/stay-approval-camping-parity-static.mjs`
- `node tests/camp-public-booking-finalization-static.mjs`

Live Supabase migration application and real OTP/browser checkout are intentionally not performed by preparing this ZIP. Apply the migration to the connected Supabase project, deploy the code, then test one Homestay, one Guest House, and one Cottage booking through admin approval and rejection.
