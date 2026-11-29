HOTEL APPROVAL PARITY UPDATE

This patch aligns Hotel guest payment submission with the Camping / Homestay / Guest House / Cottage approval contract.

Guest checkout:
- payment submission does not confirm the reservation;
- hotel booking remains payment_pending / pending_approval;
- payment proof is stored for admin review;
- live hotel inventory hold is checked before accepting payment submission.

Property admin:
- Approve & Confirm invokes the existing ana ira_hotel_confirm_reservation RPC, which validates and consumes the hotel inventory hold.
- Reject Booking uses the existing hotel cancellation workflow, releasing the booking from active inventory via existing cancellation/inventory reconciliation.
- Payment verification is permitted only after booking approval.

Existing PMS check-in, room move, checkout, folio and housekeeping workflows remain in place.

Apply the included migration:
supabase/migrations/20261129110000_hotel_camping_stay_approval_parity.sql

Then run:
npm run build
node tests/hotel-camping-stay-approval-parity-static.mjs
