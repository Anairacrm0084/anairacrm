from pathlib import Path
p=Path('/mnt/data/legal_work/app/anaira/hotels/page.jsx')
s=p.read_text()
old='''    <a href="https://graphics.anairapos.in" target="_blank" rel="noopener noreferrer">About ANAIRA <ArrowRight size={13}/></a>
    <div className="hotel-pro-footer-copyright">© {new Date().getFullYear()} Anaira Graphics &amp; Digital Solution. All rights reserved.</div>'''
new='''    <div className="hotel-pro-footer-legal" aria-label="ANAIRA Stays information and policies">
     <div><b>Discover ANAIRA</b><Link href="/anaira/hotels/policies/about-anaira">About ANAIRA</Link><Link href="/anaira/hotels/policies/contact-us">Contact Us</Link><Link href="/anaira/hotels/policies/faq">FAQs</Link></div>
     <div><b>Booking &amp; Stay</b><Link href="/anaira/hotels/policies/booking-policy">Booking Policy</Link><Link href="/anaira/hotels/policies/cancellation-policy">Cancellation Policy</Link><Link href="/anaira/hotels/policies/refund-policy">Refund Policy</Link><Link href="/anaira/hotels/policies/payment-policy">Payment Policy</Link><Link href="/anaira/hotels/policies/check-in-check-out-policy">Check-in &amp; Check-out</Link><Link href="/anaira/hotels/policies/guest-and-children-policy">Guest &amp; Children Policy</Link></div>
     <div><b>Legal</b><Link href="/anaira/hotels/policies/privacy-policy">Privacy Policy</Link><Link href="/anaira/hotels/policies/terms-and-conditions">Terms &amp; Conditions</Link><Link href="/anaira/hotels/policies/property-house-rules">Property House Rules</Link><Link href="/anaira/hotels/policies/pet-policy">Pet Policy</Link><Link href="/anaira/hotels/policies/security-deposit-policy">Security Deposit Policy</Link><Link href="/anaira/hotels/policies/no-show-policy">No-show Policy</Link><Link href="/anaira/hotels/policies/booking-modification-policy">Booking Modification</Link><Link href="/anaira/hotels/policies/cookies-policy">Cookie Policy</Link><Link href="/anaira/hotels/policies/offers-and-coupons-terms">Offers &amp; Coupon Terms</Link><Link href="/anaira/hotels/policies/grievance-redressal">Grievance Redressal</Link></div>
    </div>
    <a href="https://graphics.anairapos.in" target="_blank" rel="noopener noreferrer">About ANAIRA Graphics <ArrowRight size={13}/></a>
    <div className="hotel-pro-footer-copyright">© {new Date().getFullYear()} Anaira Graphics &amp; Digital Solution. All rights reserved. <span>ANAIRA Stays is a hospitality marketplace and booking technology platform.</span></div>'''
if old not in s: raise SystemExit('footer insertion point not found')
s=s.replace(old,new)
# add footer css to existing style jsx string
needle='.hotel-pro-brand-phones{display:flex;flex-wrap:wrap;gap:9px;margin-top:12px}'
css='''.hotel-pro-footer-legal{grid-column:1/-1;display:grid;grid-template-columns:1fr 1.2fr 1.5fr;gap:28px;border-top:1px solid rgba(255,255,255,.13);border-bottom:1px solid rgba(255,255,255,.13);padding:25px 0;margin:8px 0}.hotel-pro-footer-legal>div{display:grid;align-content:start;gap:9px}.hotel-pro-footer-legal b{color:#e6c98f;font:600 14px Georgia,serif;margin-bottom:3px}.hotel-pro-footer-legal a{color:rgba(255,255,255,.76);font-size:12px;text-decoration:none;line-height:1.5}.hotel-pro-footer-legal a:hover{color:#e6c98f;text-decoration:underline}.hotel-pro-footer-copyright span{display:block;margin-top:5px;color:rgba(255,255,255,.5)}@media(max-width:620px){.hotel-pro-footer-legal{grid-template-columns:1fr 1fr;gap:22px}.hotel-pro-footer-legal>div:last-child{grid-column:1/-1;grid-template-columns:1fr 1fr}.hotel-pro-footer-legal>div:last-child b{grid-column:1/-1}}'''+needle
if needle not in s: raise SystemExit('css insertion point not found')
s=s.replace(needle,css,1)
p.write_text(s)
