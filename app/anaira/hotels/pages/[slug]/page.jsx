import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

// CMS pages must always read the latest published Supabase record; do not freeze content at build time.
export const dynamic = 'force-dynamic';
export const revalidate = 0;
const pages = {
  "popular-destinations": {
    "title": "Popular Destinations",
    "eyebrow": "EXPLORE",
    "intro": "Explore destinations and discover participating ANAIRA Stays properties. Destination collections and availability depend on listings currently published on the marketplace.",
    "sections": [
      [
        "Explore stays",
        "Browse All Stays to see currently published hotels, homestays, cottages, guest houses and camps."
      ],
      [
        "Destination information",
        "Destination guides and curated collections can be expanded as verified destination content becomes available."
      ]
    ]
  },
  "destinations": {
    "title": "Destinations",
    "eyebrow": "EXPLORE",
    "intro": "Discover destinations represented by participating properties on ANAIRA Stays.",
    "sections": [
      [
        "Browse",
        "Use the All Stays marketplace to search and filter currently published properties."
      ],
      [
        "Availability",
        "Availability and rates are confirmed for the selected property and dates during the booking process."
      ]
    ]
  },
  "experiences": {
    "title": "Experiences",
    "eyebrow": "EXPLORE",
    "intro": "Discover activities and experiences offered by participating properties and local providers.",
    "sections": [
      [
        "Availability",
        "Experiences are only bookable where a provider has published an active offering."
      ],
      [
        "Provider responsibility",
        "The experience provider is responsible for delivery, safety instructions and any activity-specific restrictions."
      ]
    ]
  },
  "travel-guides": {
    "title": "Travel Guides",
    "eyebrow": "EXPLORE",
    "intro": "Travel information to help plan a stay. Always confirm local conditions and property-specific information before travel.",
    "sections": [
      [
        "Planning your trip",
        "Check seasonal weather, transport access and local advisories from authoritative sources."
      ],
      [
        "Property details",
        "Confirm check-in arrangements, facilities and local directions with the property before departure."
      ]
    ]
  },
  "seasonal-offers": {
    "title": "Seasonal Offers",
    "eyebrow": "OFFERS",
    "intro": "Explore seasonal promotions published by participating properties.",
    "sections": [
      [
        "Offer terms",
        "Each offer is subject to its displayed validity dates, eligibility, inventory and property-specific terms."
      ],
      [
        "Final price",
        "Review taxes, fees, inclusions and cancellation terms before confirming a booking."
      ]
    ]
  },
  "last-minute-deals": {
    "title": "Last-minute Deals",
    "eyebrow": "OFFERS",
    "intro": "Find properties that may publish short-notice availability or promotional rates.",
    "sections": [
      [
        "Availability",
        "Deals are subject to live inventory and can change before a reservation is confirmed."
      ],
      [
        "Booking terms",
        "The selected rate plan controls payment, cancellation and modification conditions."
      ]
    ]
  },
  "luxury-stays": {
    "title": "Luxury Stays",
    "eyebrow": "STAY COLLECTIONS",
    "intro": "Browse premium properties published on ANAIRA Stays.",
    "sections": [
      [
        "Property selection",
        "Facilities and service descriptions are supplied by each property. Review the individual listing before booking."
      ]
    ]
  },
  "budget-stays": {
    "title": "Budget Stays",
    "eyebrow": "STAY COLLECTIONS",
    "intro": "Explore value-focused stays across participating properties.",
    "sections": [
      [
        "Compare carefully",
        "Compare total price, taxes, room occupancy, amenities and cancellation terms rather than nightly price alone."
      ]
    ]
  },
  "family-friendly-stays": {
    "title": "Family-friendly Stays",
    "eyebrow": "STAY COLLECTIONS",
    "intro": "Find stays that describe facilities or policies relevant to families.",
    "sections": [
      [
        "Confirm suitability",
        "Contact the property to confirm child occupancy, extra beds, meal arrangements and safety facilities."
      ]
    ]
  },
  "adventure-stays": {
    "title": "Adventure Stays",
    "eyebrow": "STAY COLLECTIONS",
    "intro": "Explore stays suited to outdoor and adventure-oriented trips.",
    "sections": [
      [
        "Safety",
        "Check activity provider credentials, weather conditions, equipment and safety requirements before participating."
      ]
    ]
  },
  "pet-friendly-stays": {
    "title": "Pet-friendly Stays",
    "eyebrow": "STAY COLLECTIONS",
    "intro": "Discover properties that may accept pets under their own rules.",
    "sections": [
      [
        "Confirm before booking",
        "Pet acceptance, size limits, charges and restricted areas vary by property. Obtain confirmation directly from the property."
      ]
    ]
  },
  "how-anaira-works": {
    "title": "How ANAIRA Works",
    "eyebrow": "ABOUT ANAIRA",
    "intro": "ANAIRA Stays helps travellers discover participating accommodation providers and use digital booking workflows.",
    "sections": [
      [
        "Discover",
        "Browse published property information, photos, amenities, room options and rate plans."
      ],
      [
        "Reserve",
        "Submit guest and stay details and complete any payment or verification steps shown in the booking flow."
      ],
      [
        "Stay",
        "The selected property provides accommodation and on-site services. Keep your confirmation reference for assistance."
      ]
    ]
  },
  "why-book-with-anaira": {
    "title": "Why Book with ANAIRA",
    "eyebrow": "ABOUT ANAIRA",
    "intro": "ANAIRA provides a unified discovery and booking technology experience across participating stay categories.",
    "sections": [
      [
        "One discovery experience",
        "Explore hotels, homestays, cottages, guest houses and camps in one marketplace."
      ],
      [
        "Clear booking information",
        "Review the property, dates, occupancy, inclusions, charges and policies presented before confirming."
      ]
    ]
  },
  "trust-and-safety": {
    "title": "Trust & Safety",
    "eyebrow": "GUEST INFORMATION",
    "intro": "Your safety matters. Review property information and communicate directly with the property about stay-specific concerns.",
    "sections": [
      [
        "Before booking",
        "Review location, property details, guest reviews where available, occupancy rules and cancellation terms."
      ],
      [
        "During your stay",
        "Follow property safety instructions and contact local emergency services where immediate assistance is required."
      ],
      [
        "Report a concern",
        "Contact platform support for marketplace issues and the property for immediate on-site assistance."
      ]
    ]
  },
  "accessibility": {
    "title": "Accessibility",
    "eyebrow": "GUEST INFORMATION",
    "intro": "ANAIRA aims to make marketplace information usable and accessible. Property accessibility features vary.",
    "sections": [
      [
        "Request assistance",
        "Contact the property before booking to confirm step-free access, lifts, accessible bathrooms and other specific requirements."
      ],
      [
        "Feedback",
        "Report accessibility barriers to techanaira@gmail.com with the page URL and a description."
      ]
    ]
  },
  "responsible-tourism": {
    "title": "Responsible Tourism",
    "eyebrow": "TRAVEL INFORMATION",
    "intro": "Travel respectfully and help protect local communities, culture and natural environments.",
    "sections": [
      [
        "Respect local communities",
        "Follow local customs, property rules and environmental guidance."
      ],
      [
        "Reduce impact",
        "Use resources thoughtfully and avoid littering or damaging natural and cultural sites."
      ]
    ]
  },
  "sustainability": {
    "title": "Sustainability",
    "eyebrow": "TRAVEL INFORMATION",
    "intro": "Sustainability practices differ by property. Review individual listing details and ask the property about its practices.",
    "sections": [
      [
        "Property claims",
        "Environmental claims and facilities should be confirmed with the property directly."
      ],
      [
        "Responsible choices",
        "Respect local ecosystems, conserve water and energy, and minimise waste while travelling."
      ]
    ]
  },
  "affiliate-programme": {
    "title": "Affiliate Programme",
    "eyebrow": "PARTNERS",
    "intro": "Information for publishers and partners interested in referring travellers to ANAIRA Stays.",
    "sections": [
      [
        "Programme availability",
        "An affiliate relationship is active only after written approval and agreed commercial terms."
      ],
      [
        "Enquiries",
        "Email techanaira@gmail.com with your organisation, audience and proposed collaboration."
      ]
    ]
  },
  "careers": {
    "title": "Careers",
    "eyebrow": "ABOUT ANAIRA",
    "intro": "Learn about opportunities to work with Anaira Graphics & Digital Solution.",
    "sections": [
      [
        "Enquiries",
        "For career enquiries, email techanaira@gmail.com with the role area and a brief introduction."
      ],
      [
        "Recruitment safety",
        "ANAIRA does not require applicants to share passwords, OTPs or payment-card details."
      ]
    ]
  },
  "press-media": {
    "title": "Press & Media",
    "eyebrow": "ABOUT ANAIRA",
    "intro": "For media and company information requests about ANAIRA Stays.",
    "sections": [
      [
        "Media enquiries",
        "Email techanaira@gmail.com with your publication, deadline and specific information request."
      ]
    ]
  },
  "sitemap": {
    "title": "Sitemap",
    "eyebrow": "SITE INFORMATION",
    "intro": "A guide to key areas of the ANAIRA Stays marketplace.",
    "sections": [
      [
        "Marketplace",
        "All Stays, destinations, experiences and property detail pages."
      ],
      [
        "Customer information",
        "Account, bookings, help centre and legal policies."
      ],
      [
        "Partners",
        "List Your Property and partner information."
      ]
    ]
  },
  "security-information": {
    "title": "Security Information",
    "eyebrow": "TRUST",
    "intro": "Use ANAIRA Stays safely and protect your account and booking information.",
    "sections": [
      [
        "Protect your account",
        "Never share passwords or OTPs. Use only official booking and payment flows."
      ],
      [
        "Report security concerns",
        "Email techanaira@gmail.com with the affected URL and a description. Do not include secrets or credentials."
      ]
    ]
  },
  "list-your-property": {
    "title": "List Your Property",
    "eyebrow": "FOR PARTNERS",
    "intro": "Interested hotels, homestays, cottages, guest houses and camps can enquire about joining ANAIRA Stays.",
    "sections": [
      [
        "Property information",
        "Prepare your business name, property address, contact details, accommodation type, room/unit inventory and genuine photographs."
      ],
      [
        "Verification",
        "Listing publication may require identity, ownership or authorisation documents and platform review."
      ],
      [
        "Enquiry",
        "Use the property onboarding form available on the platform or email techanaira@gmail.com. Submission does not guarantee approval."
      ]
    ]
  },
  "become-a-partner": {
    "title": "Become a Partner",
    "eyebrow": "FOR PARTNERS",
    "intro": "Join the ANAIRA hospitality network as an accommodation provider.",
    "sections": [
      [
        "How to start",
        "Submit accurate business and property information through the property onboarding process."
      ],
      [
        "Review",
        "ANAIRA may request additional details and verify the right to list the property before publication."
      ]
    ]
  },
  "partner-benefits": {
    "title": "Partner Benefits",
    "eyebrow": "FOR PARTNERS",
    "intro": "ANAIRA offers digital discovery and booking tools for participating accommodation businesses.",
    "sections": [
      [
        "Marketplace presence",
        "Approved properties may receive a public listing and property information page."
      ],
      [
        "Booking tools",
        "Available booking, inventory, analytics and communication features depend on the enabled services and partner configuration."
      ]
    ]
  },
  "partner-registration": {
    "title": "Partner Registration",
    "eyebrow": "FOR PARTNERS",
    "intro": "Start a property-partner enquiry for ANAIRA Stays.",
    "sections": [
      [
        "Required details",
        "Provide the authorised contact, property details and accurate business information."
      ],
      [
        "Next steps",
        "The team may contact you for verification and onboarding. Registration alone does not publish a property."
      ]
    ]
  },
  "property-verification": {
    "title": "Property Verification",
    "eyebrow": "FOR PARTNERS",
    "intro": "Property verification helps establish listing accuracy and the submitter’s authority.",
    "sections": [
      [
        "Documents",
        "Requirements may include identity, business and property authorisation records as applicable."
      ],
      [
        "Review status",
        "Approval is subject to review. Do not display unverified claims or documents publicly."
      ]
    ]
  },
  "document-submission": {
    "title": "Document Submission",
    "eyebrow": "FOR PARTNERS",
    "intro": "Submit only documents requested through an authorised ANAIRA onboarding channel.",
    "sections": [
      [
        "Privacy",
        "Do not send passwords, OTPs or full payment-card details."
      ],
      [
        "Accuracy",
        "Ensure documents are current, legible and relate to the property and authorised business."
      ]
    ]
  },
  "property-approval-status": {
    "title": "Property Approval Status",
    "eyebrow": "FOR PARTNERS",
    "intro": "Property approval depends on completion of the platform’s verification and listing review.",
    "sections": [
      [
        "Pending",
        "Additional information or documents may be required."
      ],
      [
        "Approved",
        "Approval permits publication subject to platform terms and ongoing listing requirements."
      ],
      [
        "Changes",
        "Material changes to ownership, address or property details should be reported."
      ]
    ]
  },
  "partner-login": {
    "title": "Partner Login",
    "eyebrow": "FOR PARTNERS",
    "intro": "Access partner tools using the authorised account provided for your business.",
    "sections": [
      [
        "Account access",
        "Use the platform sign-in control. If you cannot access your account, contact platform support."
      ],
      [
        "Security",
        "Never share your password or OTP with anyone."
      ]
    ]
  },
  "partner-help-centre": {
    "title": "Partner Help Centre",
    "eyebrow": "FOR PARTNERS",
    "intro": "Guidance for property partners using ANAIRA Stays tools.",
    "sections": [
      [
        "Listing assistance",
        "Keep property descriptions, photos, amenities, rates and inventory accurate."
      ],
      [
        "Reservation assistance",
        "Review reservation updates and keep availability synchronised with other sales channels."
      ]
    ]
  },
  "commission-and-payout-policy": {
    "title": "Commission & Payout Policy",
    "eyebrow": "FOR PARTNERS",
    "intro": "Commercial terms, commissions, payment collection and settlement schedules are governed by the partner agreement and enabled payment configuration.",
    "sections": [
      [
        "Applicable terms",
        "The signed or accepted partner agreement and transaction-specific terms control commission and payout obligations."
      ],
      [
        "Reconciliation",
        "Partners should reconcile reservations, cancellations, refunds, chargebacks and settlements against platform statements."
      ],
      [
        "Questions",
        "Contact the ANAIRA partner team for the terms applicable to your account."
      ]
    ]
  },
  "hotelier-terms-and-conditions": {
    "title": "Hotelier Terms & Conditions",
    "eyebrow": "FOR PARTNERS · LEGAL",
    "intro": "These partner terms are a general information summary and do not replace a signed partner agreement.",
    "sections": [
      [
        "Listing authority",
        "Partners must have authority to list the property and provide accurate ownership or authorisation details."
      ],
      [
        "Accuracy and service",
        "Partners are responsible for accurate rates, inventory, facilities, taxes, guest rules and delivery of accommodation."
      ],
      [
        "Compliance",
        "Partners must maintain applicable licences, registrations, safety standards and legal compliance."
      ],
      [
        "Commercial terms",
        "Commission, payout, cancellation and payment obligations are set by the applicable partner agreement."
      ]
    ]
  },
  "partner-privacy-policy": {
    "title": "Partner Privacy Policy",
    "eyebrow": "FOR PARTNERS · LEGAL",
    "intro": "This page explains how partner contact and business information may be used during onboarding and platform operations.",
    "sections": [
      [
        "Information",
        "Information may include business contacts, property details, verification documents, account activity and support communications."
      ],
      [
        "Use",
        "Information is used for onboarding, verification, account administration, bookings, support, security and legal compliance."
      ],
      [
        "Contact",
        "For privacy requests email techanaira@gmail.com, subject to identity verification and applicable retention requirements."
      ]
    ]
  },
  "partner-support": {
    "title": "Partner Support",
    "eyebrow": "FOR PARTNERS",
    "intro": "For onboarding, listing, reservation, payment reconciliation or account assistance.",
    "sections": [
      [
        "Contact",
        "Email techanaira@gmail.com with your registered business name, property name and relevant reference."
      ],
      [
        "Sensitive information",
        "Never include passwords, OTPs or complete card/bank credentials."
      ]
    ]
  },
  "partner-faq": {
    "title": "Partner FAQ",
    "eyebrow": "FOR PARTNERS",
    "intro": "Common questions for ANAIRA Stays property partners.",
    "sections": [
      [
        "When does my property go live?",
        "After required onboarding information and review are complete and the listing is approved and published."
      ],
      [
        "Who manages the stay?",
        "The property partner is responsible for accommodation delivery and on-site guest service."
      ],
      [
        "How are payouts handled?",
        "Payout timing and deductions depend on your partner agreement and payment configuration."
      ]
    ]
  },
  "help-centre": {
    "title": "Help Centre",
    "eyebrow": "HELP & SUPPORT",
    "intro": "Find help with discovering properties, reservations, payments and stays.",
    "sections": [
      [
        "Booking help",
        "Keep your booking reference ready and review the confirmation and selected rate-plan conditions."
      ],
      [
        "Property help",
        "For check-in, facilities and on-site service, contact the property directly."
      ],
      [
        "Platform help",
        "For website or booking-flow issues email techanaira@gmail.com."
      ]
    ]
  },
  "contact-support": {
    "title": "Contact Support",
    "eyebrow": "HELP & SUPPORT",
    "intro": "Contact ANAIRA for marketplace and booking technology assistance.",
    "sections": [
      [
        "Email",
        "techanaira@gmail.com"
      ],
      [
        "What to include",
        "Share your booking reference, property name, booking dates and a concise description. Redact sensitive payment details."
      ]
    ]
  },
  "raise-a-ticket": {
    "title": "Raise a Support Ticket",
    "eyebrow": "HELP & SUPPORT",
    "intro": "Send a support request to the ANAIRA team by email. A ticket is not created until a support channel confirms receipt.",
    "sections": [
      [
        "How to submit",
        "Email techanaira@gmail.com with the subject “ANAIRA Stays Support” and include your booking reference if applicable."
      ],
      [
        "Do not include",
        "Passwords, OTPs, full card numbers or other authentication secrets."
      ]
    ]
  },
  "track-support-ticket": {
    "title": "Track Support Ticket",
    "eyebrow": "HELP & SUPPORT",
    "intro": "Use the reply thread or reference supplied by the support team to follow up on an existing request.",
    "sections": [
      [
        "Follow up",
        "Reply to the support email with the ticket reference and any requested non-sensitive information."
      ],
      [
        "Response",
        "Resolution times depend on the issue and the information required."
      ]
    ]
  },
  "report-a-property": {
    "title": "Report a Property",
    "eyebrow": "HELP & SUPPORT",
    "intro": "Report suspected inaccurate, misleading or inappropriate property information.",
    "sections": [
      [
        "What to provide",
        "Include the property URL, issue description and supporting evidence that does not expose sensitive personal information."
      ],
      [
        "Review",
        "Reports may be reviewed and may require further information. A report does not itself cancel a booking."
      ]
    ]
  },
  "report-payment-issue": {
    "title": "Report a Payment Issue",
    "eyebrow": "HELP & SUPPORT",
    "intro": "For payment-flow or transaction concerns, contact platform support with the booking reference and transaction date.",
    "sections": [
      [
        "Information",
        "Provide payment status, amount, date and payment-provider reference where available."
      ],
      [
        "Security",
        "Never send OTPs, PINs, passwords or full card details."
      ]
    ]
  },
  "booking-assistance": {
    "title": "Booking Assistance",
    "eyebrow": "HELP & SUPPORT",
    "intro": "Get assistance understanding a reservation or the booking process.",
    "sections": [
      [
        "Before contacting us",
        "Check your confirmation status, booking reference, selected dates, guest count and property cancellation terms."
      ],
      [
        "Property matters",
        "For arrival time, room allocation and on-site requests, contact the property."
      ]
    ]
  },
  "safety-centre": {
    "title": "Safety Centre",
    "eyebrow": "GUEST SAFETY",
    "intro": "Guidance for safer travel and accommodation stays.",
    "sections": [
      [
        "Before arrival",
        "Share your itinerary with someone you trust and confirm arrival instructions with the property."
      ],
      [
        "At the property",
        "Locate exits and emergency contacts and follow staff safety instructions."
      ],
      [
        "Urgent danger",
        "Contact local emergency services immediately. ANAIRA support is not an emergency-response service."
      ]
    ]
  },
  "emergency-information": {
    "title": "Emergency Information",
    "eyebrow": "GUEST SAFETY",
    "intro": "For immediate danger, contact the appropriate local emergency service in your destination. Do not wait for a marketplace support response.",
    "sections": [
      [
        "Before travel",
        "Save local emergency numbers and the property’s front-desk contact before arrival."
      ],
      [
        "During an emergency",
        "Move to safety, contact local authorities and notify the property when safe to do so."
      ]
    ]
  },
  "grievance-officer": {
    "title": "Grievance Officer",
    "eyebrow": "LEGAL & COMPLIANCE",
    "intro": "For formal grievances concerning the ANAIRA Stays platform, contact the grievance channel below.",
    "sections": [
      [
        "Contact",
        "Email techanaira@gmail.com with the subject “Formal Grievance – ANAIRA Stays”."
      ],
      [
        "Details",
        "Include your name, contact details, relevant booking or page reference and a clear description. Do not include OTPs or passwords."
      ],
      [
        "Rights",
        "This channel does not limit statutory consumer rights or access to competent authorities."
      ]
    ]
  },
  "legal-notices": {
    "title": "Legal Notices",
    "eyebrow": "LEGAL & COMPLIANCE",
    "intro": "Notices concerning ANAIRA Stays, its platform operation and intellectual property.",
    "sections": [
      [
        "Platform operator",
        "ANAIRA Stays is a hospitality marketplace and booking technology experience operated by Anaira Graphics & Digital Solution."
      ],
      [
        "Third-party services",
        "Property services, payment processing and other third-party services may be subject to separate terms."
      ],
      [
        "Contact",
        "For legal notices email techanaira@gmail.com."
      ]
    ]
  }
};
export function generateStaticParams(){ return Object.keys(pages).map(slug=>({slug})); }
async function getCmsPage(slug){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'https://bhptqdoteucuymmdzsmg.supabase.co';
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'sb_publishable_H5-rIfJOSp7kibp8oXsqow_-vDpdrRd';
  if(!key) throw new Error('ANAIRA CMS public Supabase key is not configured.');
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await client.from('anaira_hotel_marketplace_pages')
    .select('title,eyebrow,excerpt,hero_image,content,seo_title,seo_description,is_published')
    .eq('slug',slug).eq('is_published',true).maybeSingle();
  // Do not silently substitute hardcoded copy when the CMS query fails. That hid RLS/schema errors
  // and made the public page disagree with the content saved in Super Admin.
  if(error){
    console.error('[ANAIRA CMS] Failed to load published page',slug,error.message);
    throw new Error(`ANAIRA CMS could not load "${slug}": ${error.message}`);
  }
  return data||null;
}
export async function generateMetadata({params}){const {slug}=await params;const cms=await getCmsPage(slug);const p=cms||pages[slug];return {title:p?(p.seo_title||`${p.title} | ANAIRA Stays`):'ANAIRA Stays',description:p?.seo_description||p?.intro||p?.excerpt||'ANAIRA Stays information'};}
export default async function InfoPage({params}){const {slug}=await params;const cms=await getCmsPage(slug);const p=cms?{title:cms.title,eyebrow:cms.eyebrow,intro:cms.excerpt,hero_image:cms.hero_image,sections:(cms.content||[]).map(x=>Array.isArray(x)?{heading:x[0],body:x[1]}:x)}:pages[slug];if(!p)notFound();return <main className="info-page"><header><Link href="/anaira/hotels" className="brand">ANAIRA <span>STAYS</span></Link><Link href="/anaira/hotels">← All Stays</Link></header><article><small>{p.eyebrow} · ANAIRA STAYS</small><h1>{p.title}</h1><p className="intro">{p.intro}</p>{p.hero_image&&<img className="info-hero-image" src={p.hero_image} alt={p.title}/>}{p.sections.map((section,i)=>{const h=Array.isArray(section)?section[0]:section.heading;const b=Array.isArray(section)?section[1]:section.body;const image=section.image_url;const headingText=String(h||'').trim();const isHeading=headingText.length>0&&headingText.length<=72&&!/[.!?]$/.test(headingText)&&!/^[-•]/.test(headingText);return <section key={`${headingText}-${i}`}>{isHeading?<><h2>{headingText}</h2>{b&&<p>{b}</p>}</>:<p className="info-body-line">{[headingText,b].filter(Boolean).join(' ')}</p>}{image&&<img className="info-section-image" src={image} alt={headingText||p.title}/>}</section>})}{['list-your-property','become-a-partner'].includes(slug)&&<div className="partner-cta"><h2>Ready to get started?</h2><p>Submit your property details through the existing ANAIRA Stays partner application form.</p><Link href="/anaira/hotels?open=property-form">List Your Property <span aria-hidden="true">→</span></Link></div>}<aside><b>Need assistance?</b><p>Contact <a href="mailto:techanaira@gmail.com">techanaira@gmail.com</a>. For immediate on-property matters, contact the property shown in your booking confirmation.</p></aside></article><footer>© {new Date().getFullYear()} Anaira Graphics & Digital Solution · <Link href="/anaira/hotels">ANAIRA Stays</Link></footer><style>{`*{box-sizing:border-box}.info-page{min-height:100vh;background:#f6f3ed;color:#20362d;padding:0 20px 28px;font-family:Arial,sans-serif}.info-page header{height:76px;max-width:1120px;margin:auto;border-bottom:1px solid #e4ddcf;display:flex;align-items:center;justify-content:space-between}.info-page a{color:#87662f;text-decoration:none;font-weight:700}.info-page .brand{font:700 17px Georgia;color:#17372b;letter-spacing:2px}.info-page .brand span{color:#a27c39;font-size:10px;display:block;letter-spacing:3px}.info-page article{max-width:880px;margin:38px auto;background:#fff;border:1px solid #e8dfd1;border-radius:20px;padding:clamp(24px,5vw,54px);box-shadow:0 16px 50px #3025160b}.info-page small{letter-spacing:2px;color:#a27c39;font-weight:800;font-size:10px}.info-page h1{font:600 clamp(32px,5vw,48px)/1.1 Georgia;margin:14px 0;color:#17372b}.info-page .intro{font:17px/1.75 Georgia;color:#625d53;margin:0 0 28px}.info-page section{border-top:1px solid #eee8df;padding:20px 0}.info-page .info-hero-image{display:block;width:100%;max-height:420px;object-fit:cover;border-radius:16px;margin:22px 0 28px}.info-page .info-section-image{display:block;width:100%;max-height:360px;object-fit:cover;border-radius:13px;margin:14px 0 0}.info-page h2{font:600 21px Georgia;margin:0 0 9px;color:#244333}.info-page section p,.info-page aside p{font-size:14px;line-height:1.85;color:#5c5b55;margin:0}.info-page section p.info-body-line{margin:0 0 10px}.info-page section p.info-body-line:last-child{margin-bottom:0}.info-page .partner-cta{margin:24px 0;padding:22px;border-radius:15px;background:#0b2b1f;color:#fff}.info-page .partner-cta h2{color:#D4AF37}.info-page .partner-cta p{font-size:14px;line-height:1.7;color:#fff}.info-page .partner-cta a{display:inline-flex;margin-top:10px;padding:12px 18px;border-radius:9px;background:#D4AF37;color:#10271d;font-weight:800}.info-page aside{background:#f5f0e7;border:1px solid #e8ddc9;border-radius:13px;padding:18px;margin-top:18px}.info-page aside p{margin-top:7px}.info-page footer{max-width:1120px;margin:auto;color:#81796e;font-size:11px}.info-page footer a{margin-left:10px}@media(max-width:600px){.info-page{padding:0 12px 22px}.info-page article{margin:20px auto;padding:23px 18px;border-radius:15px}.info-page .intro{font-size:15px}.info-page section p{font-size:13px}}`}</style></main>}
