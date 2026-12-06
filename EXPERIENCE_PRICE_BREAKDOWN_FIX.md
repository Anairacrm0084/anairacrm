# Experience price breakdown

- Selected ready-made experience is now shown as a separate item in checkout pricing.
- `included` experiences add zero; `per_booking` adds base price once; per-person experiences multiply base price by adults + children.
- Checkout displays accommodation amount, experience amount, and estimated combined total.
- The experience request stores a price snapshot and indicates separate collection after property confirmation.
- The existing accommodation quote/payment amount is deliberately unchanged because itinerary requests are currently submitted after the room reservation and do not share the accommodation payment transaction.
- No database migration was added.
