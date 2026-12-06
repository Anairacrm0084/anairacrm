import fs from 'node:fs';
import assert from 'node:assert/strict';

const source = fs.readFileSync('components/booking/HotelBookingCheckout.jsx', 'utf8');
assert.match(
  source,
  /const isCamp=stayType==='camp';const endpoint=isCamp\?'\/api\/public\/booking\/camp\/quote':'\/api\/public\/booking\/premium\/quote';/,
  'All camping checkout modes must use the same camping calendar quote engine as the camping booking-start RPC.'
);
assert.match(
  source,
  /anaira_start_public_camp_booking_calendar|Rate changed during booking/,
  'Keep the server-side camping price validation in place.'
);
console.log('PASS: camping quote and booking-start pricing engines are aligned.');
