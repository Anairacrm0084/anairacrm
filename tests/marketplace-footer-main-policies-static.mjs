import fs from 'node:fs';
const source = fs.readFileSync('app/anaira/hotels/page.jsx', 'utf8');
const footer = source.slice(source.indexOf('aria-label="ANAIRA Stays information and policies"'), source.indexOf('hotel-pro-footer-copyright'));
const expected = ['Privacy Policy','Terms &amp; Conditions','Cancellation Policy','Refund Policy'];
for (const label of expected) if (!footer.includes(label)) throw new Error(`Missing main policy: ${label}`);
for (const label of ['Booking &amp; Stay','Property House Rules','Pet Policy','Security Deposit Policy','No-show Policy','Cookie Policy','Offers &amp; Coupon Terms','Grievance Redressal']) if (footer.includes(label)) throw new Error(`Extra policy still shown in footer: ${label}`);
console.log('PASS: footer shows only four main policy links.');
