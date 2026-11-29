import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

// Keep CMS policy pages fresh after a Super Admin publish/edit.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

const lastUpdated = '29 November 2026';
const policies = {
  'about-anaira': { title: 'About ANAIRA Stays', eyebrow: 'ABOUT US', intro: 'ANAIRA Stays is a hospitality discovery and booking experience operated by Anaira Graphics & Digital Solution.', sections: [
    ['Our platform', 'ANAIRA helps travellers discover hotels, homestays, cottages, guest houses and camps, review available stay information and make booking requests or reservations through participating properties.'],
    ['How bookings work', 'The property is responsible for the accommodation, on-site services, facilities, guest safety and fulfilment of the reservation. ANAIRA provides marketplace and booking technology, and may support communications and transaction workflows where enabled.'],
    ['Property information', 'Property descriptions, photographs, amenities, rates, taxes, availability and house rules are supplied or confirmed by the respective property. Guests should review the details shown for their selected property and dates before completing a booking.']
  ]},
  'contact-us': { title: 'Contact Us', eyebrow: 'CUSTOMER SUPPORT', intro: 'For help with the ANAIRA Stays marketplace or a booking made through it, contact the relevant property first for on-site or stay-related matters.', sections: [
    ['Property and reservation support', 'For check-in, room allocation, amenities, arrival time, special requests, cancellations and on-property services, use the contact details displayed on your property listing or booking confirmation.'],
    ['ANAIRA platform support', 'For website access, booking-flow or platform-related assistance, email techanaira@gmail.com. Include your booking reference, property name and the email or phone number used for the booking. Do not send passwords, OTPs or full payment-card details.'],
    ['Response times', 'We aim to acknowledge platform support requests within a reasonable time. Response times may vary on holidays and during high-volume periods. A support request does not itself change or cancel a reservation.']
  ]},
  'faq': { title: 'Frequently Asked Questions', eyebrow: 'HELP CENTRE', intro: 'Quick answers about discovering and booking stays through ANAIRA.', sections: [
    ['Is my booking confirmed immediately?', 'A booking is confirmed only when the booking flow displays confirmation or you receive a confirmation message/reference. A payment attempt or pending request alone is not confirmation.'],
    ['Who provides the accommodation?', 'The property shown in your reservation provides the accommodation and on-site services. ANAIRA provides the marketplace and booking technology.'],
    ['How do I cancel or modify a booking?', 'Open your booking confirmation and follow the available manage-booking instructions. Cancellation and modification eligibility depends on the rate plan and property policy attached to your reservation.'],
    ['How are refunds handled?', 'Refund eligibility and timing depend on the applicable cancellation terms, payment provider and bank. Contact the property for approval or booking-specific questions and ANAIRA support for platform/payment-flow issues.'],
    ['What should I carry at check-in?', 'Carry the valid government-issued identification required by the property and ensure the names and guest details match the reservation. Property-specific requirements may apply.'],
    ['Can I request an early check-in or late check-out?', 'You may request it directly from the property. It is subject to availability, property approval and any additional charges.']
  ]},
  'privacy-policy': { title: 'Privacy Policy', eyebrow: 'LEGAL', intro: 'This policy explains how ANAIRA Stays and Anaira Graphics & Digital Solution handle personal information when you browse the marketplace, contact support or make a reservation.', sections: [
    ['Information we may collect', 'Depending on the features used, information may include name, email address, phone number, booking dates, guest counts, reservation identifiers, communications, device/browser information, approximate usage data and transaction status. Payment credentials should be handled by the relevant payment provider; ANAIRA does not ask you to send full card details by email or chat.'],
    ['How information is used', 'Information may be used to operate the marketplace, process and manage reservations, send booking updates, verify contact details where enabled, respond to support requests, prevent fraud and abuse, maintain security, improve services and meet legal or accounting obligations.'],
    ['Sharing of information', 'Relevant booking details may be shared with the selected property so it can provide the stay. Information may also be processed by hosting, database, messaging, analytics and payment service providers acting for the service, or disclosed where required by law. We do not describe this as a sale of personal information.'],
    ['Retention and security', 'Information is retained for as long as reasonably required for bookings, customer support, security, legal compliance and legitimate business records. We use reasonable technical and organisational safeguards, but no internet transmission or storage system can be guaranteed absolutely secure.'],
    ['Your choices and requests', 'You may contact techanaira@gmail.com to request access, correction or deletion of personal information, subject to identity verification, applicable law and records that must be retained. You may opt out of non-essential promotional messages where an opt-out is provided.'],
    ['Children', 'Bookings should be made by an adult with authority to make the reservation. Children’s information should be provided only where necessary for the stay and by a parent, guardian or authorised adult.'],
    ['Changes and contact', `We may update this policy as the service changes. The latest version will be published on this page. Last updated: ${lastUpdated}. For privacy questions, email techanaira@gmail.com.`]
  ]},
  'terms-and-conditions': { title: 'Terms & Conditions', eyebrow: 'LEGAL', intro: 'These terms govern your access to and use of the ANAIRA Stays marketplace. By using the marketplace or submitting a booking, you agree to these terms and the property-specific conditions shown during booking.', sections: [
    ['Role of ANAIRA', 'ANAIRA provides a digital marketplace and booking technology that helps guests discover participating properties and submit or manage reservations. Unless expressly stated otherwise in a transaction, the accommodation contract is between the guest and the selected property.'],
    ['Guest responsibilities', 'You must provide accurate contact, identity, guest-count and booking information; have authority to make the reservation; comply with property rules and applicable law; and keep booking references and verification codes secure.'],
    ['Rates, taxes and availability', 'Rates, taxes, fees, inclusions and availability are those displayed for the selected property, room/unit, dates and rate plan at the time of booking. Errors, changes in availability and property restrictions may affect a reservation before confirmation.'],
    ['Bookings and confirmation', 'A reservation is subject to the booking flow, payment status where applicable, property inventory and confirmation shown by the platform. Do not assume a booking is confirmed solely because a payment was initiated.'],
    ['Property services and rules', 'The property is responsible for accommodation delivery, facilities, staff, licences, safety and on-site services. Guests must comply with its check-in requirements, occupancy limits, house rules and lawful instructions.'],
    ['Cancellations and refunds', 'The cancellation, no-show, modification and refund terms displayed for the chosen rate plan and property form part of the booking. These terms do not replace more specific conditions shown before payment.'],
    ['Acceptable use', 'You must not misuse the marketplace, interfere with its security, submit false information, scrape or disrupt the service, attempt unauthorised access or use the platform for unlawful purposes.'],
    ['Availability and liability', 'We aim to keep the platform available and information accurate but do not guarantee uninterrupted access or that every listing detail is error-free. To the extent permitted by law, ANAIRA is not responsible for services controlled and delivered solely by a property or third-party provider. Nothing in these terms excludes liability that cannot legally be excluded.'],
    ['Changes and governing law', 'We may update these terms by publishing a revised version. The laws of India apply, subject to applicable consumer rights and the jurisdiction of competent courts. Last updated: ' + lastUpdated + '.']
  ]},
  'booking-policy': { title: 'Booking Policy', eyebrow: 'BOOKING & STAY', intro: 'This policy describes the general booking process. The property listing and selected rate plan may contain additional conditions.', sections: [
    ['Reservation details', 'Review property, room/unit, dates, guest count, inclusions, taxes, fees and rate-plan conditions before submitting a reservation. The lead guest is responsible for the accuracy of all details.'],
    ['Confirmation', 'A reservation is confirmed only when the platform issues a confirmation status or reference. Pending, failed or abandoned payment attempts do not guarantee inventory.'],
    ['Special requests', 'Requests such as preferred room, view, bed type, accessibility support, early arrival or late departure are subject to property confirmation and may carry additional charges.'],
    ['Identification', 'Guests must provide valid identification and any information legally required by the property at check-in. The property may refuse check-in where lawful identification or booking requirements are not met.'],
    ['Property-specific terms', 'The property’s displayed policy, selected rate plan and booking confirmation take precedence for property-specific details where they are more specific than this general policy.']
  ]},
  'cancellation-policy': { title: 'Cancellation Policy', eyebrow: 'BOOKING & STAY', intro: 'Cancellation eligibility is determined by the cancellation terms displayed against the selected property and rate plan at the time of booking.', sections: [
    ['Before cancelling', 'Check the cancellation deadline, local property time, refundable amount, non-refundable components and any applicable fees in your confirmation. Different rooms or rate plans may have different conditions.'],
    ['How to cancel', 'Use the manage-booking link or contact the property using the details in your confirmation. A cancellation is effective only after the platform or property acknowledges it and provides a cancellation status/reference.'],
    ['Non-refundable bookings', 'Bookings marked non-refundable, promotional or otherwise restricted may not qualify for a refund except where required by law or approved by the property.'],
    ['Property-initiated cancellation', 'If a property cannot honour a confirmed reservation, contact ANAIRA support and the property promptly for assistance with the available resolution.'],
    ['Refund timing', 'Where a refund is approved, processing time depends on the payment provider and banking channel. See the Refund Policy.']
  ]},
  'refund-policy': { title: 'Refund Policy', eyebrow: 'PAYMENTS', intro: 'Refund eligibility is based on the rate plan, cancellation terms, booking status, property approval where required and applicable law.', sections: [
    ['Eligible refunds', 'A refund may be due where a reservation is cancelled within its refundable window, a qualifying service failure is accepted, a duplicate payment is verified or a refund is otherwise required by law.'],
    ['Non-refundable amounts', 'Non-refundable rates, used services, late cancellations, no-shows, taxes or third-party charges may be excluded where the displayed booking terms and law permit.'],
    ['Processing', 'Approved refunds are generally sent to the original payment method where supported. The payment provider or bank controls final credit timing.'],
    ['How to request', 'Provide your booking reference, payment reference and a short description to the property or ANAIRA support at techanaira@gmail.com. Never share a full card number, password or OTP.'],
    ['Disputes', 'If a refund has not appeared within the timeframe communicated by the payment provider, contact your bank/payment provider with the refund reference and contact ANAIRA support for transaction status.']
  ]},
  'payment-policy': { title: 'Payment Policy', eyebrow: 'PAYMENTS', intro: 'Available payment methods, payment deadlines, advances and balances are shown during the booking process and may vary by property and rate plan.', sections: [
    ['Payment methods', 'Payments may be processed through supported third-party payment providers or accepted directly by a property where the booking flow expressly permits it.'],
    ['Amounts due', 'The checkout summary should identify the amount payable now and any balance payable later, along with applicable taxes, fees and payment deadlines. Confirm these details before proceeding.'],
    ['Payment confirmation', 'A payment success response does not by itself replace a reservation confirmation. Check the booking status and retain your payment reference.'],
    ['Security', 'Use only the payment interface presented by the booking flow. Do not disclose OTPs, PINs, passwords or full card details to property staff or support agents.'],
    ['Failed or duplicate payments', 'If money is debited but the booking is not confirmed, do not repeatedly pay without checking the status. Contact support with the booking and transaction references. Verified duplicate or failed transactions will be reviewed under the applicable provider process and law.']
  ]},
  'check-in-check-out-policy': { title: 'Check-in & Check-out Policy', eyebrow: 'BOOKING & STAY', intro: 'Check-in and check-out times are property-specific and are displayed in the listing, rate plan or booking confirmation.', sections: [
    ['Standard times', 'Always follow the times stated in your booking confirmation. Do not assume a universal check-in or check-out time across all properties.'],
    ['Early check-in and late check-out', 'These are requests, not guaranteed inclusions. Approval depends on availability and may involve additional charges. Obtain confirmation directly from the property.'],
    ['Late arrival', 'If you expect to arrive after the property’s stated reception or check-in hours, contact the property in advance and obtain instructions.'],
    ['Identification and occupancy', 'All guests must comply with the property’s identity verification, occupancy and visitor requirements.'],
    ['Check-out', 'Return keys/access devices, settle approved incidental charges and leave the room/unit by the confirmed check-out time unless an extension is approved.']
  ]},
  'guest-and-children-policy': { title: 'Guest & Children Policy', eyebrow: 'BOOKING & STAY', intro: 'Occupancy limits, child age rules, extra-bed availability and charges vary by property and room/unit.', sections: [
    ['Accurate guest count', 'Enter the correct number of adults and children, including children’s ages where requested. Rates and room eligibility may depend on this information.'],
    ['Occupancy limits', 'Do not exceed the maximum occupancy shown for the room/unit. Additional guests require property approval and may incur charges or require another unit.'],
    ['Children', 'Child age bands, complimentary stays, meals and extra-bed rules are property-specific. Confirm the exact conditions displayed for the selected property.'],
    ['Visitors', 'Visitors who are not included in the reservation may be restricted or required to register at reception under property rules and applicable law.']
  ]},
  'property-house-rules': { title: 'Property House Rules', eyebrow: 'BOOKING & STAY', intro: 'Each property may publish its own house rules. The rules shown on the listing or communicated by the property apply to the stay.', sections: [
    ['Respect and safety', 'Guests must respect staff, other guests, neighbours and the property; follow safety instructions; and avoid unlawful, threatening, disruptive or dangerous conduct.'],
    ['Smoking, alcohol and noise', 'Smoking areas, alcohol rules, quiet hours and event restrictions are determined by the property and local law. Check the property listing before booking.'],
    ['Damage and cleanliness', 'Guests may be responsible for damage, missing items or exceptional cleaning caused by their party, subject to evidence, disclosed terms and applicable law.'],
    ['Restricted items and conduct', 'Weapons, illegal substances, hazardous materials and unlawful activity are prohibited. Property-specific restrictions may also apply.'],
    ['Non-compliance', 'A property may take proportionate action for serious or repeated rule violations, subject to applicable law and the guest’s rights. Contact the property or ANAIRA support if you need help resolving a concern.']
  ]},
  'pet-policy': { title: 'Pet Policy', eyebrow: 'BOOKING & STAY', intro: 'Pet acceptance is not universal. A property is pet-friendly only when its listing or written confirmation expressly says so.', sections: [
    ['Confirm before travel', 'Check permitted animal types, size or number limits, designated areas, cleaning rules and any pet fee directly in the property details or with the property.'],
    ['Guest responsibility', 'Guests are responsible for supervision, hygiene, noise and any damage caused by their pets, subject to applicable law. Assistance animals may be subject to separate legal protections.'],
    ['Undisclosed pets', 'Bringing an unapproved pet may breach the property’s rules and could affect check-in or the stay. Obtain written approval before arrival.']
  ]},
  'security-deposit-policy': { title: 'Security Deposit Policy', eyebrow: 'BOOKING & STAY', intro: 'A security deposit may be requested by a property only where the requirement and applicable amount or method are disclosed to the guest before or at booking/check-in, consistent with law.', sections: [
    ['Disclosure', 'Check the listing, booking confirmation or written property communication for deposit amount, accepted payment method, purpose and return conditions.'],
    ['Use of deposit', 'A property may apply a deposit to substantiated damage, missing items or unpaid disclosed charges, subject to the agreed terms and applicable law.'],
    ['Return', 'The property should explain the inspection and release process and provide a record of any deduction. Refund timing may depend on the payment method.'],
    ['Questions', 'Raise deposit questions directly with the property and retain receipts or written acknowledgements.']
  ]},
  'no-show-policy': { title: 'No-show Policy', eyebrow: 'BOOKING & STAY', intro: 'A no-show generally means the lead guest does not arrive by the property’s stated deadline and has not arranged a late arrival or cancellation.', sections: [
    ['Arrival deadline', 'Check the property’s arrival deadline and notify it in advance if you expect to be late. Late arrival arrangements require property confirmation.'],
    ['Charges', 'The property may apply the no-show charge stated in the selected rate plan, which may be up to the full booking amount for certain rates.'],
    ['Multiple-night reservations', 'Whether a booking is held for later nights after a first-night no-show depends on the property’s disclosed rules. Contact the property as soon as possible.']
  ]},
  'booking-modification-policy': { title: 'Booking Modification Policy', eyebrow: 'BOOKING & STAY', intro: 'Changes to dates, guest count, room/unit, guest name or special requests depend on availability, rate rules and property approval.', sections: [
    ['Requesting a change', 'Use the manage-booking option where available or contact the property with your booking reference and requested changes.'],
    ['Price differences', 'A change may result in a revised rate, additional taxes, fees or a cancellation/rebooking requirement. Review the revised total before accepting.'],
    ['Confirmation', 'A modification is effective only after the platform or property confirms the change. Keep the updated confirmation.'],
    ['Restricted rates', 'Some promotional or non-refundable rates may not permit modifications. The selected rate-plan conditions apply.']
  ]},
  'cookies-policy': { title: 'Cookie Policy', eyebrow: 'LEGAL', intro: 'The ANAIRA Stays website may use cookies or similar browser storage to support essential functionality and understand service performance.', sections: [
    ['Essential technologies', 'Essential storage may be used for security, session continuity, navigation, preferences and core booking functionality. Blocking these may affect the website.'],
    ['Analytics and preferences', 'Where enabled, analytics or preference technologies may help us understand aggregate usage and improve the experience. Optional technologies should be used in accordance with applicable consent requirements.'],
    ['Your controls', 'You can manage or clear cookies through your browser settings. Browser controls may not automatically withdraw consent already recorded through a separate consent tool.'],
    ['Updates', 'This policy may be updated as website technologies change. Last updated: ' + lastUpdated + '.']
  ]},
  'offers-and-coupons-terms': { title: 'Offers & Coupon Terms', eyebrow: 'OFFERS', intro: 'Promotional offers and coupons are subject to the eligibility and validity conditions displayed with each offer.', sections: [
    ['Eligibility', 'Offers may be limited by property, dates, room/unit, customer, minimum spend, payment method, booking channel or inventory.'],
    ['Application', 'A coupon must be applied and accepted in the checkout before payment. The final payable amount shown at checkout is the applicable amount.'],
    ['Combination and transfer', 'Unless expressly stated, offers cannot be exchanged for cash, transferred, or combined with other promotions.'],
    ['Changes and misuse', 'Offers may be withdrawn or corrected where permitted by law, including in cases of misuse, fraud or obvious technical error. Confirmed bookings remain subject to their booking confirmation and applicable law.']
  ]},
  'grievance-redressal': { title: 'Grievance Redressal', eyebrow: 'CUSTOMER CARE', intro: 'We aim to route concerns to the team best placed to resolve them. Property-service complaints and platform-service complaints may require different handling.', sections: [
    ['Property or stay complaint', 'For room condition, staff conduct, amenities, check-in, safety or other on-site matters, contact the property manager immediately so it can respond during the stay.'],
    ['Platform or booking complaint', 'For website errors, booking status, platform communications or payment-flow concerns, email techanaira@gmail.com with your booking reference, dates and a clear description.'],
    ['Information to include', 'Include your name, preferred reply contact, booking reference, property name, relevant dates and supporting documents with sensitive payment data redacted. Never include OTPs, passwords or full card details.'],
    ['Acknowledgement and resolution', 'We aim to acknowledge complaints within a reasonable period and investigate in a fair manner. Resolution time depends on the nature of the issue and information available. This channel does not limit any statutory consumer remedy or right to approach a competent authority.']
  ]}
};

export function generateStaticParams() { return Object.keys(policies).map((slug) => ({ slug })); }
async function getCmsPolicy(slug){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'https://bhptqdoteucuymmdzsmg.supabase.co';
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'sb_publishable_H5-rIfJOSp7kibp8oXsqow_-vDpdrRd';
  if(!key) throw new Error('ANAIRA CMS public Supabase key is not configured.');
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await client.from('anaira_hotel_marketplace_pages')
    .select('title,eyebrow,excerpt,hero_image,content,seo_title,seo_description,is_published')
    .eq('slug',slug).eq('is_published',true).maybeSingle();
  if(error){
    console.error('[ANAIRA CMS] Failed to load published policy',slug,error.message);
    throw new Error(`ANAIRA CMS could not load "${slug}": ${error.message}`);
  }
  return data||null;
}
export async function generateMetadata({ params }) { const { slug } = await params; const cms=await getCmsPolicy(slug); const page = cms||policies[slug]; return { title: page ? `${page.title} | ANAIRA Stays` : 'ANAIRA Stays Policies', description: page?.intro || page?.excerpt || 'ANAIRA Stays information and policies.' }; }

export default async function PolicyPage({ params }) {
  const { slug } = await params;
  const cms=await getCmsPolicy(slug);
  const page = cms?{...cms,intro:cms.excerpt,sections:(cms.content||[]).map(x=>Array.isArray(x)?{heading:x[0],body:x[1]}:x)}:policies[slug];
  if (!page) notFound();
  return <main className="legal-page">
    <header className="legal-top"><Link href="/anaira/hotels" className="legal-brand"><span>A</span><b>ANAIRA<small>STAYS &amp; EXPERIENCES</small></b></Link><Link href="/anaira/hotels" className="legal-back">← Back to All Stays</Link></header>
    <article className="legal-card"><div className="legal-eyebrow">{page.eyebrow} · ANAIRA STAYS</div><h1>{page.title}</h1><p className="legal-intro">{page.intro}</p><div className="legal-updated">Last updated: {lastUpdated}</div>
      {page.hero_image&&<img className="legal-hero-image" src={page.hero_image} alt={page.title}/>}
      {page.sections.map((section,i) => {const heading=Array.isArray(section)?section[0]:section.heading;const body=Array.isArray(section)?section[1]:section.body;return <section key={`${heading}-${i}`}><h2>{heading}</h2><p>{body}</p>{section.image_url&&<img className="legal-section-image" src={section.image_url} alt={heading}/>}</section>})}
      <div className="legal-help"><b>Need help?</b><p>For platform-related assistance, email <a href="mailto:techanaira@gmail.com">techanaira@gmail.com</a>. For stay-specific requests, contact the property using your booking confirmation.</p></div>
    </article>
    <footer className="legal-bottom"><span>© {new Date().getFullYear()} Anaira Graphics &amp; Digital Solution</span><Link href="/anaira/hotels">ANAIRA Stays Marketplace</Link></footer>
    <style>{`*{box-sizing:border-box}.legal-page{min-height:100vh;background:#f6f3ed;color:#20362d;padding:0 22px 30px;font-family:Arial, sans-serif}.legal-top{max-width:1120px;margin:auto;height:88px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e5ddcf}.legal-brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#17372b}.legal-brand>span{width:42px;height:42px;border-radius:13px;background:#17372b;color:#d8b86f;display:grid;place-items:center;font:700 24px Georgia}.legal-brand b{font-size:15px;letter-spacing:2px}.legal-brand small{display:block;font-size:8px;letter-spacing:2px;color:#a27c39;margin-top:4px}.legal-back{color:#17372b;text-decoration:none;font-size:13px;font-weight:700}.legal-card{max-width:900px;margin:42px auto;background:#fff;border:1px solid #e8dfd1;border-radius:22px;padding:clamp(24px,5vw,58px);box-shadow:0 18px 55px rgba(44,35,23,.06)}.legal-eyebrow{font-size:10px;font-weight:800;letter-spacing:2px;color:#a27c39}.legal-card h1{font:600 clamp(34px,5vw,52px)/1.08 Georgia,serif;margin:14px 0;color:#17372b}.legal-intro{font:17px/1.7 Georgia,serif;color:#625d53;margin:0;max-width:760px}.legal-updated{font-size:11px;color:#898176;margin:22px 0 34px}.legal-card section{padding:22px 0;border-top:1px solid #eee8df}.legal-hero-image{display:block;width:100%;max-height:420px;object-fit:cover;border-radius:16px;margin:24px 0}.legal-section-image{display:block;width:100%;max-height:340px;object-fit:cover;border-radius:12px;margin:14px 0 0}.legal-card h2{font:600 21px Georgia,serif;color:#244333;margin:0 0 10px}.legal-card section p,.legal-help p{font-size:14px;line-height:1.85;color:#5c5b55;margin:0}.legal-help{background:#f5f0e7;border:1px solid #e8ddc9;border-radius:14px;padding:20px;margin-top:24px}.legal-help>b{font:600 18px Georgia,serif;color:#17372b}.legal-help a{color:#8c672b;font-weight:700}.legal-bottom{max-width:1120px;margin:0 auto;display:flex;justify-content:space-between;gap:12px;color:#81796e;font-size:11px}.legal-bottom a{color:#8c672b;text-decoration:none;font-weight:700}@media(max-width:600px){.legal-page{padding:0 12px 22px}.legal-top{height:72px}.legal-card{margin:20px auto;padding:24px 19px;border-radius:16px}.legal-card h1{font-size:36px}.legal-intro{font-size:15px}.legal-card section p,.legal-help p{font-size:13px}.legal-bottom{flex-direction:column}}`}</style>
  </main>;
}
