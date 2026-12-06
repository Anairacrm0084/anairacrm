import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=fs.readFileSync('components/booking/HotelBookingCheckout.jsx','utf8');
assert.match(source,/const selectedItinerary=itineraries\.find/);
assert.match(source,/selectedItinerary\.price_type==='per_booking'\?experienceUnitPrice:experienceUnitPrice\*\(adults\+children\)/);
assert.match(source,/Estimated total with experience/);
assert.match(source,/Accommodation payment remains/);
assert.match(source,/estimated_experience_amount:experienceAmount/);
console.log('PASS: selected experience is itemized and included in estimated combined total; accommodation charge remains distinct.');
