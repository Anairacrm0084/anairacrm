# Experience request approval and payment workflow

## Admin flow
1. Pending: property reviews the request and enters quotation.
2. Quoted: Save response stores quote and quote expiry.
3. Approved / Payment pending: admin can select Approved and save, or use Approve & request payment.
4. Offline collection: Record payment captures amount, method, and reference. Partial payments retain Payment pending; full payment moves to Confirmed.
5. Confirmed, rejected, cancelled, and expired requests are closed against further workflow edits.

## Payment safety
- Admin cannot simply choose Paid in the status dropdown.
- Offline payment requires amount and method, and amount cannot exceed the outstanding quote.
- The record stores payment amount, method, reference, operator, and timestamp.
- Gateway-paid events continue to be confirmed by the existing payment synchronization trigger.
- Existing gateway trigger may leave paid_amount at zero; UI falls back to the paid quote when paid_at is present.

## Database
New additive migration:
`20261206170000_itinerary_experience_payment_collection.sql`
Adds paid_amount, payment_method, payment_reference, payment_recorded_by, payment_recorded_at and a payment status index.
This migration is included in the ZIP but has NOT been applied to live Supabase. Apply it before deploying the new payment collection UI/API.

## Validation
- Experience request/payment lifecycle static test: PASS
- Experience confirmation/admin invoice static test: PASS
- JavaScript syntax verifier: 763/763 PASS
- Relative imports: PASS
- Itinerary flow static test: PASS
- Itinerary lifecycle static test: PASS
- ZIP integrity: PASS
- Full Next.js build and live payment E2E: not run
