ANAIRA STAY APPROVAL PARITY UPDATE

This ZIP changes Homestay, Guest House and Cottage public booking to follow the Camping admin-approval lifecycle.

IMPORTANT DEPLOY ORDER
1. Apply: supabase/migrations/20261128150000_stay_admin_approval_camping_parity.sql
2. Deploy the application source to Vercel.
3. Test each stay type (Homestay, Guest House, Cottage):
   OTP -> server calendar quote -> booking hold -> Pay at Property / Bank / QR submission
   -> Booking Engine > Reservations -> Approve or Reject.
4. Verify approval creates an HMS reservation + folio and moves held_units to sold_units.
5. Verify rejection releases the hold and expired holds are automatically released.

ADMIN
Open Booking Engine > Reservations under the relevant property admin account.
Pending stay bookings have Approve and Reject actions.
Expired bookings can be revalidated before approval.
Confirmed legacy stay reservations can be linked to HMS only if a consumed hold exists.

DATABASE SAFETY
- This ZIP contains the migration but does NOT apply it to Supabase.
- Do not run the application update before the migration is applied.
- Existing confirmed bookings are not auto-approved or re-priced.
- The legacy direct-finalization RPC remains for compatibility; updated guest checkout no longer calls it.
- The migration schedules automatic expiry cleanup for both Stay and Camping hold tables.
