# Booking Engine — Guest OTP Controls

Super Admin → ANAIRA BOOKING ENGINE → Global Booking Engine & OTP Settings now controls the public checkout guest verification policy.

- Phone OTP ON: guest phone OTP is required.
- Email OTP ON: guest email OTP is required.
- Both ON: both contact channels must be verified.
- Both OFF: checkout hides the OTP step and the booking API creates a short-lived, server-only verified challenge so existing reservation RPC/payment/PDF flows continue to work without weakening their challenge contract.

Settings are stored in the existing `anaira_platform_settings` table under:
- `guest_phone_otp_enabled`
- `guest_email_otp_enabled`

No database migration is required. The public checkout reads policy from `/api/public/booking/otp-settings`; the booking-start API independently enforces it and validates enabled-channel challenges server-side. OTP send/verify endpoints reject disabled channels.

Defaults preserve existing behavior: phone OTP ON, email OTP OFF.

Direct route: `/super-admin/booking-engine#guest-otp-settings`. The property-level `/booking-engine` page now also exposes a `Guest OTP Settings` shortcut for Super Admin users.


## V9 sidebar navigation fix

Added a dedicated Super Admin sidebar item under ANAIRA BOOKING ENGINE: **Guest Checkout & OTP Settings**. It opens `/super-admin/booking-engine#guest-otp-settings`, which targets the existing OTP controls on the global Booking Engine settings page. No duplicate settings page or database migration was introduced.


## V10 dedicated settings route

The sidebar now links directly to `/super-admin/booking-engine/guest-otp`. This dedicated page loads and saves the existing `guest_phone_otp_enabled` and `guest_email_otp_enabled` keys in `anaira_platform_settings`. The original controls remain on the Global Booking Engine overview page as well.
