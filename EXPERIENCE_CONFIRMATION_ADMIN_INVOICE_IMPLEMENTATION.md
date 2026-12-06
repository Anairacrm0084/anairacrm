# Experience confirmation and admin invoice implementation

## Guest confirmation
- The checkout retains the created itinerary request response.
- The stay confirmation now shows the selected experience title, estimated amount, experience payment state, and quoted/payable amount when available.
- Accommodation booking amount remains a separate line and is not silently merged into the accommodation payment transaction.

## Property admin Experience page
- The authenticated itinerary API now returns the linked experience title and price metadata with each request.
- Guest request cards identify the selected experience and show experience amount, amount received, balance due, and payment status.
- Added a Print experience invoice action directly on the experience request card.
- Print output is A4 styled in Anaira forest-green/gold visual language and includes stay reference, experience reference, guest, dates, line item, amount received, and balance due.

## Invoice semantics
- When a quote exists, the print document uses the property quotation as the invoice total.
- Before a quote exists, the saved estimate is shown as a proforma/statement amount.
- The print document explicitly notes it is not a statutory tax invoice unless the property issues the applicable tax invoice.
- No database migration was added; payment fields already exist in itinerary_requests.

## Validation
- Experience confirmation/admin invoice regression test: PASS
- JavaScript syntax: 763/763 PASS
- Relative imports: PASS
- Itinerary flow static test: PASS
- Itinerary lifecycle static test: PASS
- Full Next.js production build and live payment E2E were not run in this environment.
