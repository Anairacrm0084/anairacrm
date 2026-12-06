# Property Itineraries — Additive Release

## What changed
- Added property-scoped `property_itineraries` and `itinerary_requests` tables.
- Added `/hotel-management/itineraries` for property owners to create, edit, publish, deactivate and delete day-wise itineraries, and review guest customization requests / quotations.
- Added an optional itinerary section to the existing shared booking checkout. It is only reachable after the existing room/unit selection guard; the customer can choose a published itinerary or submit customization preferences.
- Itinerary requests are created only after the room reservation is created and are linked to that reservation. The request API verifies the reservation and guest phone against the corresponding reservation store.
- Supported hospitality types: hotel, camp, cottage, homestay and guest house.

## Data safety
- This is an additive migration. Existing booking, inventory, rate, payment and customer tables are not altered.
- New tables have RLS enabled and no direct browser policies; access is mediated by the scoped server API.
- Public reads return only published itineraries for the requested property.
- Owner writes and request updates require an authenticated property owner / active business member / super admin and are scoped by `restaurant_id`.
- Existing checkout booking, payment, OTP, availability and reservation handlers remain in place.

## Deployment
1. Apply `supabase/migrations/20261206060741_property_itineraries_and_custom_requests.sql`.
2. Deploy the application.
3. Open Hotel Management → Experiences & Itineraries.
4. Create an itinerary and set status to Published.
5. Test a room booking, then choose the itinerary or submit a customization request.

## Validation performed
- JavaScript syntax: 762/762 PASS.
- Relative imports: PASS.
- Property itinerary static assertions: PASS.
- Existing booking confirmation / marketplace UI static assertions: PASS.
- Existing booking route preservation assertions: PASS.

A full Next.js production build and live Supabase / payment end-to-end test were not run in this environment. The migration must be applied before the new manager and itinerary request persistence become active.


## Experience builder UI and media enhancement
- Replaced the raw day-plan JSON textarea with a responsive visual itinerary builder.
- Added cover image upload and individual day image uploads to the existing `anaira-media` bucket under the property-scoped `hotel/itineraries` path.
- Added cover image persistence through `property_itineraries.cover_image_url`; day images are stored as `image_url` in each existing `itinerary_days` JSON object.
- Added experience library, publication status, pricing panel, guest-request management, responsive layouts and upload validation.
- Added migration `20261206092000_property_itinerary_cover_media.sql`. Apply it before deploying this update.

## Checkout experience selector — 2026-12-06
- Replaced the inline itinerary dropdown with a dedicated responsive modal launched from the checkout experience card.
- Added image-led curated itinerary cards using the saved cover image with a day-image fallback, duration, pricing, summary, and day previews.
- Added a custom experience brief with duration, travel pace, transport, budget, interests, must-visit places, activities, meals, and additional notes.
- Extended custom request validation to accept must-visit places as a valid preference while preserving the existing booking-phone and reservation checks.
- Existing room booking, quote, availability, OTP, payment, and reservation creation flow remains unchanged; itinerary request is still submitted after the room reservation is created.


## Checkout luxury modal correction — 2026-12-06
- Moved the itinerary selector into a React portal mounted at `document.body`, so transformed/overflow checkout containers cannot trap the fixed popup or clip it behind the page.
- Kept the checkout experience entry compact; the detailed itinerary selector and custom preference form are only rendered inside the popup.
- Reworked the popup as a premium dark-green and champagne-gold dialog with larger image cards, elevated surfaces, and a high-contrast backdrop.
- Locked background page scrolling while the popup is open; curated cards and the custom form scroll inside the dialog, with the modal header and confirmation controls kept in view.
- Mobile layout uses a viewport-height bottom sheet with internal scrolling.

## 2026-12-06 — Stay-day eligibility correction
- Curated itinerary selection now compares `duration_days` against calendar days covered by the reservation (`nights + 1`), rather than comparing against nights alone.
- The public itinerary-request API uses the same calendar-day rule, so an itinerary that is selectable in the popup is not rejected after the reservation is created.
- Custom itinerary duration options now include the departure calendar day.
- Example: a 1-night booking spans 2 calendar days and can select a 2-day itinerary.
