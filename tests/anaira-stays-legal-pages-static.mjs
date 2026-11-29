import fs from 'node:fs';
const home=fs.readFileSync('app/anaira/hotels/page.jsx','utf8');
const route=fs.readFileSync('app/anaira/hotels/policies/[slug]/page.jsx','utf8');
const slugs=['about-anaira','contact-us','faq','privacy-policy','terms-and-conditions','booking-policy','cancellation-policy','refund-policy','payment-policy','check-in-check-out-policy','guest-and-children-policy','property-house-rules','pet-policy','security-deposit-policy','no-show-policy','booking-modification-policy','cookies-policy','offers-and-coupons-terms','grievance-redressal'];
const missing=slugs.filter(s=>!route.includes(`'${s}'`)||!home.includes(`/anaira/hotels/policies/${s}`));
const checks={dynamicPolicyRoute:route.includes('generateStaticParams')&&route.includes('notFound()'),footerLegalSection:home.includes('hotel-pro-footer-legal'),allPolicyLinks:missing.length===0,homeNavigation:route.includes('/anaira/hotels'),mobileFooterLayout:home.includes('.hotel-pro-footer-legal{grid-template-columns:1fr 1fr')};
for(const [k,v] of Object.entries(checks))console.log(`${v?'PASS':'FAIL'} ${k}`);
if(missing.length)console.error('Missing:',missing.join(', '));
process.exit(Object.values(checks).every(Boolean)?0:1);
