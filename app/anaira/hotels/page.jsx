'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {MapPin,Hotel,Home,House,CalendarDays,ArrowRight,ShieldCheck,Sparkles,ChevronRight,Star,Search,Compass,BadgeCheck,MapPinned,IndianRupee,CalendarCheck2,Headphones,SlidersHorizontal,LockKeyhole,BedDouble,Building2,CreditCard,FileCheck2,Bell,Heart,Globe2,Facebook,Instagram,Linkedin,Phone} from 'lucide-react';
import {supabase} from '../../../lib/supabase';

const STAY_TYPES=['hotel','camp','homestay','guest_house','cottage'];
const TYPE_LABELS={all:'all stays',hotel:'hotels',camp:'camps',homestay:'homestays',guest_house:'guest houses',cottage:'cottages'};

async function fetchMarketplaceRows(type,args){
 const call=async(kind)=>{
  const rpc=kind==='hotel'?'anaira_marketplace_hotel_search':kind==='camp'?'anaira_marketplace_camp_search':'anaira_marketplace_stay_search';
  const rpcArgs=kind==='hotel'||kind==='camp'?args:{p_stay_type:kind,...args};
  const {data,error}=await supabase.rpc(rpc,rpcArgs);
  if(error)throw error;
  return (data||[]).map(row=>({...row,_stay_type:kind}));
 };
 if(type!=='all')return {rows:await call(type),errors:[]};
 const results=await Promise.allSettled(STAY_TYPES.map(call));
 const rows=results.filter(x=>x.status==='fulfilled').flatMap(x=>x.value);
 const errors=results.filter(x=>x.status==='rejected').map(x=>x.reason?.message||'A stay category could not be loaded.');
 if(!rows.length&&errors.length===STAY_TYPES.length)throw new Error(errors[0]||'Unable to load marketplace availability.');
 return {rows,errors};
}

const defaults={
 hotel_marketplace_enabled:true,hotel_home_title:'Find a stay that feels like yours.',hotel_home_subtitle:'Thoughtfully selected hotels, homestays, cottages and camps. Discover beautiful places, compare live availability and book directly.',
 hotel_home_show_search:true,hotel_home_show_banners:true,hotel_home_show_destinations:true,hotel_home_show_trust:true,hotel_home_show_footer:true,
 hotel_home_hero_image:'',hotel_home_hero_mobile_image:'',hotel_home_hero_overlay:'0.48',hotel_home_background_media_type:'image',hotel_home_background_image:'',hotel_home_background_video:'',hotel_home_background_mobile_media_type:'image',hotel_home_background_mobile_image:'',hotel_home_background_mobile_video:'',hotel_home_background_overlay:'0.48',hotel_home_background_overlay_color:'#062a1c',hotel_home_hero_cta:'Explore all stays',hotel_home_hero_cta_url:'#hotels',
 hotel_home_primary_color:'#17372b',hotel_home_accent_color:'#c7a15a',hotel_home_background_color:'#f6f3ed',hotel_home_surface_color:'#ffffff',hotel_home_text_color:'#20362d',
 hotel_home_container_width:1240,hotel_home_card_radius:22,hotel_home_hotel_columns:3,hotel_home_destination_columns:5,
 hotel_home_show_featured:true,hotel_home_show_why:false,hotel_home_show_about:false,hotel_home_show_stats:false,hotel_home_show_workflow:false,hotel_home_show_tech:false,
 hotel_home_featured_columns:5,hotel_home_featured_card_height:112,hotel_home_banner_height:350,hotel_home_hero_min_height:0,hotel_home_search_max_width:1240,hotel_home_section_spacing:38,
 hotel_home_why_title:'Thoughtfully chosen stays. Seamless booking.',hotel_home_why_subtitle:'More destinations, better stays, camps and a smoother booking experience for every traveler.',
 hotel_home_about_title:'A New Generation Hospitality Platform',hotel_home_about_subtitle:'Built for Hotels. Designed for Travelers.',
 hotel_home_workflow_title:'From Search to Stay / Camp — Simplified',hotel_home_workflow_subtitle:'A complete booking experience for hotels and camps, with real-time availability, flexible pricing and secure booking.',
 hotel_home_tech_title:'One connected hotel & camping ecosystem.',
 hotel_home_featured_title:'Featured properties',hotel_home_featured_subtitle:'Exceptional stays, handpicked by ANAIRA for your next getaway.',

 hotel_home_show_why:false,hotel_home_show_about:false,hotel_home_show_stats:false,hotel_home_show_workflow:false,hotel_home_show_tech:false,
 hotel_home_destination_title:'Top destinations',hotel_home_destination_subtitle:'Explore the places guests are discovering across ANAIRA.',
 hotel_home_footer_text:'ANAIRA Hotels — discover stays, compare live availability and book with confidence.',
 hotel_home_header_logo:'',hotel_home_footer_logo:'',
 anaira_brand_facebook:'',anaira_brand_instagram:'https://instagram.com/anairagraphics',anaira_brand_linkedin:'',
 anaira_brand_phone_primary:'9736500084',anaira_brand_phone_secondary:'9736580084'
};

function datePlus(days){const d=new Date();d.setDate(d.getDate()+days);return d.toISOString().slice(0,10)}

const HOTEL_FOOTER_MENU=[
 {group:'Explore',items:[['All Stays','', '/anaira/hotels#hotel-results'],['Destinations','popular-destinations','/anaira/hotels/pages/popular-destinations'],['Experiences','experiences','/anaira/hotels/pages/experiences'],['Special Offers','seasonal-offers','/anaira/hotels/pages/seasonal-offers'],['Travel Guides','travel-guides','/anaira/hotels/pages/travel-guides']]},
 {group:'Your Account',items:[['My Account','', '/account'],['My Bookings','', '/anaira/bookings'],['Manage Booking','', '/manage-booking'],['Wishlist & Saved Stays','', '/account']]},
 {group:'For Partners',items:[['List Your Property','list-your-property','/anaira/hotels/pages/list-your-property'],['Become a Partner','become-a-partner','/anaira/hotels/pages/become-a-partner'],['Partner Login','partner-login','/anaira/hotels/pages/partner-login'],['Partner Support','partner-support','/anaira/hotels/pages/partner-support']]},
 {group:'Help & Support',items:[['Help Centre','help-centre','/anaira/hotels/pages/help-centre'],['Contact Us','contact-us','/anaira/hotels/pages/contact-us'],['FAQs','faq','/anaira/hotels/pages/faq'],['Safety Centre','safety-centre','/anaira/hotels/pages/safety-centre'],['Raise a Ticket','raise-a-ticket','/anaira/hotels/pages/raise-a-ticket']]},
 {group:'Policies',items:[['Privacy Policy','privacy-policy','/anaira/hotels/policies/privacy-policy'],['Terms & Conditions','terms-and-conditions','/anaira/hotels/policies/terms-and-conditions'],['Booking Policy','booking-policy','/anaira/hotels/policies/booking-policy'],['Cancellation Policy','cancellation-policy','/anaira/hotels/policies/cancellation-policy'],['Refund Policy','refund-policy','/anaira/hotels/policies/refund-policy'],['Payment Policy','payment-policy','/anaira/hotels/policies/payment-policy'],['Check-in & Check-out Policy','check-in-check-out-policy','/anaira/hotels/policies/check-in-check-out-policy'],['Guest & Children Policy','guest-and-children-policy','/anaira/hotels/policies/guest-and-children-policy'],['Property House Rules','property-house-rules','/anaira/hotels/policies/property-house-rules'],['Pet Policy','pet-policy','/anaira/hotels/policies/pet-policy'],['Security Deposit Policy','security-deposit-policy','/anaira/hotels/policies/security-deposit-policy'],['No-show Policy','no-show-policy','/anaira/hotels/policies/no-show-policy'],['Booking Modification Policy','booking-modification-policy','/anaira/hotels/policies/booking-modification-policy'],['Cookie Policy','cookies-policy','/anaira/hotels/policies/cookies-policy'],['Offers & Coupon Terms','offers-and-coupons-terms','/anaira/hotels/policies/offers-and-coupons-terms'],['Grievance Redressal','grievance-redressal','/anaira/hotels/policies/grievance-redressal']]}
];

function HotelFooterGroup({group,items=[],pages=[]}){
 const used=new Set(items.map(x=>x[1]).filter(Boolean));
 const links=items.flatMap(([label,slug,fallbackHref])=>{
  const cms=slug?pages.find(p=>p.slug===slug):null;
  if(cms&&(!cms.is_published||!cms.show_in_footer))return [];
  return [{key:slug||fallbackHref,label:cms?.title||label,href:slug==='list-your-property'?'/anaira/hotels?open=property-form':cms?(cms.category==='legal'?`/anaira/hotels/policies/${cms.slug}`:`/anaira/hotels/pages/${cms.slug}`):fallbackHref}];
 });
 pages.filter(p=>p.footer_group===group&&p.is_published&&p.show_in_footer&&!used.has(p.slug))
  .sort((a,b)=>(Number(a.footer_order)||0)-(Number(b.footer_order)||0))
  .forEach(p=>links.push({key:p.slug,label:p.title,href:p.category==='legal'?`/anaira/hotels/policies/${p.slug}`:`/anaira/hotels/pages/${p.slug}`}));
 if(!links.length)return null;
 return <div className="hotel-pro-footer-group" data-footer-group={group}><b>{group}</b>{links.map((link,index)=><Link key={`${group}:${link.key}:${index}`} href={link.href}>{link.label}</Link>)}</div>;
}

function groupStayProperties(rows=[]){
 const grouped=new Map();
 for(const row of rows){
   const key=`${row._stay_type||'stay'}:${row.property_id||row.restaurant_id||row.id}`;
   if(!grouped.has(key)){
     grouped.set(key,{...row,available_units:Number(row.available_units??row.available_room_types)||0,room_type_count:1,starting_rate:Number(row.rate)||0});
     continue;
   }
   const current=grouped.get(key);
   current.available_units+=Number(row.available_units??row.available_room_types)||0;
   current.room_type_count+=1;
   const candidate=Number(row.rate)||0;
   if(candidate>0&&(!current.starting_rate||candidate<current.starting_rate)){
     current.starting_rate=candidate;
     current.rate=row.rate;
     current.pricing_mode=row.pricing_mode;
     current.rate_plan_id=row.rate_plan_id;
   }
   if(!current.cover_image_url&&row.cover_image_url)current.cover_image_url=row.cover_image_url;
 }
 return Array.from(grouped.values()).map(x=>({...x,rate:x.starting_rate}));
}

export default function Hotels(){
 const [settings,setSettings]=useState(defaults),[banners,setBanners]=useState([]),[destinations,setDestinations]=useState([]),[featuredIds,setFeaturedIds]=useState([]),[isMobileBanner,setIsMobileBanner]=useState(false),
 [q,setQ]=useState(''),[inDate,setInDate]=useState(''),[outDate,setOutDate]=useState(''),[adults,setAdults]=useState(2),[children,setChildren]=useState(0),
 [rows,setRows]=useState([]),[cmsFooterPages,setCmsFooterPages]=useState([]),[loading,setLoading]=useState(false),[msg,setMsg]=useState(''),[bannerIndex,setBannerIndex]=useState(0),[stayType,setStayType]=useState('all'),[sortBy,setSortBy]=useState('recommended'),[propertyQuery,setPropertyQuery]=useState(''),[maxPrice,setMaxPrice]=useState(''),[showSavedOnly,setShowSavedOnly]=useState(false),[savedIds,setSavedIds]=useState([]);

 const [showPropertyForm,setShowPropertyForm]=useState(false);
 const [propertySubmitting,setPropertySubmitting]=useState(false);
 const [propertySuccess,setPropertySuccess]=useState('');
 const [propertyError,setPropertyError]=useState('');
 const [propertyEmailSent,setPropertyEmailSent]=useState(null);
 const [propertyForm,setPropertyForm]=useState({
  property_name:'',contact_name:'',email:'',phone:'',property_type:'hotel',
  address:'',city:'',state:'',units:'',website:'',message:'',website_confirm:''
 });
 function updatePropertyField(e){
  const {name,value}=e.target;
  setPropertyForm(prev=>({...prev,[name]:value}));
 }
 async function submitPropertyForm(e){
  e.preventDefault();
  if(propertySubmitting)return;
  setPropertySubmitting(true);
  setPropertyError('');
  setPropertySuccess('');
  setPropertyEmailSent(null);
  try{
   const response=await fetch('/api/public/list-property',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(propertyForm)
   });
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||'Unable to submit your property.');
   setPropertyEmailSent(Boolean(result.emailSent));
   setPropertySuccess(result.emailSent
    ?'Your property details have been submitted successfully. Our team will contact you soon.'
    :'Your property details have been saved. Email notification is not configured yet; please contact the ANAIRA team.');
   setPropertyForm({
    property_name:'',contact_name:'',email:'',phone:'',property_type:'hotel',
    address:'',city:'',state:'',units:'',website:'',message:'',website_confirm:''
   });
  }catch(error){
   setPropertyError(error.message||'Something went wrong. Please try again.');
  }finally{
   setPropertySubmitting(false);
  }
 }

 // Mobile gets one banner per slide; desktop keeps the existing three-card carousel.
 useEffect(()=>{
  const media=window.matchMedia('(max-width: 700px)');
  const update=()=>setIsMobileBanner(media.matches);
  update();
  media.addEventListener?.('change',update);
  return()=>media.removeEventListener?.('change',update);
 },[]);
 const bannerSlides=isMobileBanner
  ?banners.map((banner)=>[banner])
  :(banners.length?banners.map((_,i)=>[0,1,2].map(offset=>banners[(i+offset)%banners.length])):[]);

 useEffect(()=>{(async()=>{
   const {data:cmsLinks,error:cmsLinksError}=await supabase.from('anaira_hotel_marketplace_pages').select('slug,title,category,footer_group,footer_order,show_in_footer,is_published').order('footer_group').order('footer_order');if(cmsLinksError)console.error('[ANAIRA hotels] Unable to load CMS footer mapping:',cmsLinksError.message);setCmsFooterPages(cmsLinks||[]);
   const params=typeof window!=='undefined'?new URLSearchParams(window.location.search):null;
   const destinationParam=params?.get('destination')||'';
   const requestedParam=params?.get('stay_type')||'all';
   const requestedType=['all',...STAY_TYPES].includes(requestedParam)?requestedParam:'all';
   setStayType(requestedType);
   const {data:platformSettings,error:settingsError}=await supabase.from('anaira_platform_settings').select('key,value').in('key',Object.keys(defaults));
    if(settingsError)console.error('[ANAIRA hotels] Unable to load public platform settings:',settingsError.message);
   const x={...defaults};(platformSettings||[]).forEach(r=>x[r.key]=r.value?.value??r.value);setSettings(x);
   if(destinationParam)setQ(destinationParam);
   // Resolve the single published platform-level hotel storefront, not one of the
   // many tenant/property stores. Tenant stores may legitimately be unpublished.
   const {data:s}=await supabase.from('anaira_platform_stores').select('id').eq('store_type','hotel').eq('is_platform_store',true).eq('enabled',true).eq('published',true).maybeSingle();
   if(s){
     const [{data:b},{data:d}]=await Promise.all([
       supabase.from('anaira_hotel_store_banners').select('*').eq('store_id',s.id).eq('active',true).order('display_order'),
       supabase.from('anaira_hotel_store_destinations').select('*').eq('store_id',s.id).eq('active',true).order('display_order')
     ]);
     setBanners(b||[]);setDestinations(d||[]);
     const {data:featured}=await supabase.rpc('anaira_marketplace_featured_property_ids');
     setFeaturedIds((featured||[]).map(x=>String(x.restaurant_id)));
   }
   const next=datePlus(1),after=datePlus(2);setInDate(next);setOutDate(after);
   setLoading(true);
   const initialArgs={p_check_in:next,p_check_out:after,p_adults:2,p_children:0,p_destination:destinationParam||null};
   try{
     const result=await fetchMarketplaceRows(requestedType,initialArgs);
     setRows(result.rows);
     if(result.errors.length)setMsg(`${result.errors.length} category search(es) could not be loaded. Showing available results from the remaining categories.`);
     else if(!result.rows.length)setMsg(`No published ${TYPE_LABELS[requestedType]||requestedType} with live availability were found.`);
   }catch(liveError){setRows([]);setMsg(liveError.message||`Unable to load ${TYPE_LABELS[requestedType]||requestedType} availability.`)}
   setLoading(false);
 })()},[]);

 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem('anaira_hotel_saved_properties')||'[]');setSavedIds(Array.isArray(saved)?saved:[])}catch{setSavedIds([])}},[]);
 useEffect(()=>{if(typeof window==='undefined')return;const params=new URLSearchParams(window.location.search);if(params.get('open')==='property-form'){setShowPropertyForm(true);setPropertySuccess('');setPropertyError('');setPropertyEmailSent(null);}},[]);
 useEffect(()=>{if(typeof window==='undefined'||window.location.hash!=='#hotel-results')return;const timer=window.setTimeout(()=>document.getElementById('hotel-results')?.scrollIntoView({behavior:'smooth',block:'start'}),250);return()=>window.clearTimeout(timer)},[]);
 function toggleSaved(id){setSavedIds(current=>{const next=current.includes(id)?current.filter(x=>x!==id):[...current,id];try{localStorage.setItem('anaira_hotel_saved_properties',JSON.stringify(next))}catch{}return next})}

 useEffect(()=>{
   if(bannerSlides.length<2){setBannerIndex(0);return}
   const timer=setInterval(()=>setBannerIndex(i=>(i+1)%bannerSlides.length),5000);
   return()=>clearInterval(timer);
 },[bannerSlides.length]);
 function previousBanner(){setBannerIndex(i=>(i-1+bannerSlides.length)%bannerSlides.length)}
 function nextBanner(){setBannerIndex(i=>(i+1)%bannerSlides.length)}

 async function runSearch(type=stayType,destination=q,checkIn=inDate,checkOut=outDate){
   if(!checkIn||!checkOut){setMsg('Select check-in and check-out dates.');return}
   if(checkOut<=checkIn){setMsg('Check-out must be after check-in.');return}
   setLoading(true);setMsg('');
   const commonArgs={p_check_in:checkIn,p_check_out:checkOut,p_adults:Math.max(1,Number(adults)||1),p_children:Math.max(0,Number(children)||0),p_destination:destination||null};
   try{
     const result=await fetchMarketplaceRows(type,commonArgs);
     setRows(result.rows);
     if(result.errors.length)setMsg(`${result.errors.length} category search(es) failed. Showing results from the available search services.`);
     else if(!result.rows.length)setMsg(`No published ${TYPE_LABELS[type]||type} with live availability found${destination?` in ${destination}`:''}.`);
   }catch(error){setRows([]);setMsg(error.message||'Marketplace search failed.');}
   setLoading(false);
   document.getElementById('hotel-results')?.scrollIntoView({behavior:'smooth',block:'start'});
 }
 async function search(){return runSearch(stayType,q,inDate,outDate)}
 async function chooseDestination(name){setQ(name);setStayType('all');setMsg('');const next=inDate||datePlus(1),after=outDate||datePlus(2);if(!inDate)setInDate(next);if(!outDate)setOutDate(after);return runSearch('all',name,next,after)}
 async function switchStayType(type){setStayType(type);setRows([]);setMsg('');return runSearch(type,q,inDate||datePlus(1),outDate||datePlus(2))}
 const css={
  '--hotel-primary':settings.hotel_home_primary_color||'#17372b','--hotel-accent':settings.hotel_home_accent_color||'#c7a15a',
  '--hotel-bg':settings.hotel_home_background_color||'#f6f3ed','--hotel-surface':settings.hotel_home_surface_color||'#fff',
  '--hotel-text':settings.hotel_home_text_color||'#20362d','--hotel-width':`${settings.hotel_home_container_width||1240}px`,
  '--hotel-radius':`${settings.hotel_home_card_radius||22}px`,'--hotel-cols':settings.hotel_home_hotel_columns||3,
  '--hotel-dest-cols':settings.hotel_home_destination_columns||5,'--hotel-overlay':settings.hotel_home_hero_overlay||.48,'--hotel-featured-cols':settings.hotel_home_featured_columns||3,'--hotel-featured-height':`${settings.hotel_home_featured_card_height||245}px`,'--hotel-banner-height':`${settings.hotel_home_banner_height||350}px`,'--hotel-hero-min-height':`${settings.hotel_home_hero_min_height||0}px`,'--hotel-search-width':`${settings.hotel_home_search_max_width||1240}px`,'--hotel-section-space':`${settings.hotel_home_section_spacing||38}px`
 };
 // One card per property across every category. The RPCs return room/unit-level
 // rows for some stay types, so grouping only alternative stays created duplicate
 // cards and made the All Stays view look incomplete.
 const displayRows=groupStayProperties(rows);
 const filteredRows=displayRows.filter(x=>{
  const title=String(x.property_name||x.hotel_name||x.name||x.listing_override?.title||'').toLowerCase();
  const location=String(x.destination||x.city||x.address||'').toLowerCase();
  const matchesText=!propertyQuery||title.includes(propertyQuery.toLowerCase())||location.includes(propertyQuery.toLowerCase());
  const price=Number(x.rate||0),matchesPrice=!maxPrice||!price||price<=Number(maxPrice);
  const id=String(x.property_id||x.restaurant_id||x.id||'');
  return matchesText&&matchesPrice&&(!showSavedOnly||savedIds.includes(id));
 }).sort((a,b)=>{
  if(sortBy==='price_low')return Number(a.rate||0)-Number(b.rate||0);
  if(sortBy==='price_high')return Number(b.rate||0)-Number(a.rate||0);
  if(sortBy==='name')return String(a.property_name||a.hotel_name||a.name||'').localeCompare(String(b.property_name||b.hotel_name||b.name||''));
  return 0;
 }); const featuredRows=filteredRows.filter(x=>featuredIds.includes(String(x.restaurant_id||x.property_id||x.id)));

 return <main className="hotel-market-pro hotel-market-full" style={css}>
  <header className="anaira-stays-topbar"><Link href="/anaira/hotels" className="anaira-stays-wordmark" aria-label="ANAIRA Stays home">{settings.hotel_home_header_logo?<img className="anaira-stays-custom-logo" src={settings.hotel_home_header_logo} alt="ANAIRA Stays logo"/>:<span className="anaira-stays-mark">A</span>}<span className="anaira-stays-brand-copy"><strong>ANAIRA</strong><small>STAYS &amp; EXPERIENCES</small></span></Link><nav><a href="#hotel-results">Explore stays</a><a href="#destinations">Destinations</a><a href="https://graphics.anairapos.in">About ANAIRA</a></nav><button type="button" className="anaira-host-link" onClick={()=>{setShowPropertyForm(true);setPropertySuccess('');setPropertyError('');setPropertyEmailSent(null);}}>List your property <ArrowRight size={14}/></button></header>
  <section className="hotel-pro-hero">
   {(settings.hotel_home_background_media_type==='video'&&settings.hotel_home_background_video)||settings.hotel_home_background_image||settings.hotel_home_background_mobile_image||settings.hotel_home_background_mobile_video?
    <div className="hotel-pro-hero-background" aria-hidden="true">
      {settings.hotel_home_background_media_type==='video'&&settings.hotel_home_background_video?
        <video className="hotel-pro-bg-video hotel-pro-bg-desktop" src={settings.hotel_home_background_video} autoPlay muted loop playsInline/>:
        settings.hotel_home_background_image?<img className="hotel-pro-bg-image hotel-pro-bg-desktop" src={settings.hotel_home_background_image} alt=""/>:null}
      {(settings.hotel_home_background_mobile_media_type==='video'&&settings.hotel_home_background_mobile_video)?
        <video className="hotel-pro-bg-video hotel-pro-bg-mobile" src={settings.hotel_home_background_mobile_video} autoPlay muted loop playsInline/>:
        (settings.hotel_home_background_mobile_image||settings.hotel_home_background_image)?
        <img className="hotel-pro-bg-image hotel-pro-bg-mobile" src={settings.hotel_home_background_mobile_image||settings.hotel_home_background_image} alt=""/>:null}
      <span className="hotel-pro-hero-background-overlay" style={{backgroundColor:settings.hotel_home_background_overlay_color||'#062a1c',opacity:Math.max(0,Math.min(1,Number(settings.hotel_home_background_overlay??0.48)))}}/>
    </div>:null}
   <div className="hotel-pro-hero-grid">
    <div className="hotel-pro-copy">
     <div className="hotel-pro-kicker"><Sparkles size={14}/> {stayType==='all'?'ALL STAYS':stayType==='hotel'?'HOTELS':stayType==='camp'?'CAMPS':stayType==='homestay'?'HOMESTAYS':stayType==='guest_house'?'GUEST HOUSES':'COTTAGES'} • LIVE AVAILABILITY</div>
     <h1>{settings.hotel_home_title}</h1><p>{settings.hotel_home_subtitle}</p>
     {settings.hotel_home_show_search!==false&&<div className="hotel-pro-search-wrap" id="hotel-search">
     <div className="hotel-stay-switch" role="tablist" aria-label="Stay type">{[['all','All stays',Globe2],['hotel','Hotels',Hotel],['camp','Camps',Compass],['homestay','Homestays',Home],['guest_house','Guest Houses',Building2],['cottage','Cottages',House]].map(([v,l,I])=><button key={v} type="button" className={stayType===v?'active':''} onClick={()=>switchStayType(v)}><I size={16}/> {l}</button>)}</div>
     <div className="hotel-pro-search">
      <label><MapPin size={17}/><span>Destination<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Kullu, Manali, Goa…"/></span></label>
      <label><CalendarDays size={17}/><span>Check-in<input type="date" value={inDate} onChange={e=>setInDate(e.target.value)}/></span></label>
      <label><CalendarDays size={17}/><span>Check-out<input type="date" value={outDate} onChange={e=>setOutDate(e.target.value)}/></span></label>
      <label>{stayType==='camp'?<Compass size={17}/>:<Hotel size={17}/>}<span>Guests<div className="hotel-pro-guests"><div className="hotel-pro-guest-field"><small>Adults</small><input aria-label="Adults" type="number" min="1" value={adults} onChange={e=>setAdults(e.target.value)}/></div><div className="hotel-pro-guest-field"><small>Children</small><input aria-label="Children" type="number" min="0" value={children} onChange={e=>setChildren(e.target.value)}/></div></div></span></label>
      <button onClick={search} disabled={loading}>{loading?'Searching…':`Search ${TYPE_LABELS[stayType]||stayType}`} <ArrowRight size={16}/></button>
     </div></div>}
     <a className="hotel-pro-cta" href={settings.hotel_home_hero_cta_url||'#hotel-results'}>{settings.hotel_home_hero_cta||(stayType==='all'?'Explore all stays':'Explore stays')} <ChevronRight size={16}/></a>
    </div>
    {(settings.hotel_home_hero_media_type==='video'&&settings.hotel_home_hero_video)||settings.hotel_home_hero_image||settings.hotel_home_hero_mobile_image||settings.hotel_home_hero_mobile_video?
      <div className="hotel-pro-hero-media">
       {(settings.hotel_home_hero_mobile_media_type==='video'&&settings.hotel_home_hero_mobile_video)?
         <video className="hotel-pro-hero-media-mobile" src={settings.hotel_home_hero_mobile_video} autoPlay muted loop playsInline/>:
         (settings.hotel_home_hero_mobile_image||settings.hotel_home_hero_image)?<img className="hotel-pro-hero-media-mobile" src={settings.hotel_home_hero_mobile_image||settings.hotel_home_hero_image} alt="ANAIRA Hotels"/>:null}
       {settings.hotel_home_hero_media_type==='video'&&settings.hotel_home_hero_video?
         <video className="hotel-pro-hero-media-desktop" src={settings.hotel_home_hero_video} autoPlay muted loop playsInline/>:
         (settings.hotel_home_hero_image||settings.hotel_home_hero_mobile_image)?<img className="hotel-pro-hero-media-desktop" src={settings.hotel_home_hero_image||settings.hotel_home_hero_mobile_image} alt="ANAIRA Hotels"/>:null}
      </div>:
      <div className="hotel-pro-hero-placeholder"><div><Compass size={46}/><b>ANAIRA STAYS</b><span>Hotels • Homestays • Cottages • Camps • Live availability</span></div></div>}
   </div>
  </section>

  {settings.hotel_home_show_trust!==false&&<div className="hotel-pro-trust"><span><ShieldCheck size={16}/> Verified {stayType==='all'?'stay':stayType==='hotel'?'hotel':stayType==='camp'?'camp':stayType==='homestay'?'homestay':stayType==='guest_house'?'guest house':'cottage'} listings</span><span><CalendarDays size={16}/> Live availability</span><span><Hotel size={16}/> Direct inventory</span><span><Sparkles size={16}/> ANAIRA customer continuity</span></div>}

  <section className="hotel-pro-wrap">
   {settings.hotel_home_show_destinations!==false&&destinations.length>0&&<section className="hotel-pro-destinations" id="destinations">
    <div className="hotel-pro-section-head"><div><small>EXPLORE BY DESTINATION</small><h2>{settings.hotel_home_destination_title}</h2><p>{settings.hotel_home_destination_subtitle}</p></div><span>{destinations.length} curated places</span></div>
    <div className="hotel-destination-grid">
     {destinations.map(d=><button className="hotel-destination-card" key={d.id} onClick={()=>chooseDestination(d.name)}>
      <picture>{d.mobile_image_url&&<source media="(max-width:760px)" srcSet={d.mobile_image_url}/>}<img src={d.image_url} alt={d.name}/></picture>
      <div className="hotel-destination-overlay"><strong>{d.name}</strong>{d.subtitle&&<span>{d.subtitle}</span>}</div>
     </button>)}
    </div>
   </section>}


   {settings.hotel_home_show_featured!==false&&featuredRows.length>0&&<section className="hotel-pro-featured" id="featured-properties">
    <div className="hotel-pro-section-head"><div><small>✦ THE ANAIRA EDIT</small><h2>{settings.hotel_home_featured_title}</h2><p>{settings.hotel_home_featured_subtitle}</p></div><span>{featuredRows.length} curated stays</span></div>
    <div className="hotel-pro-featured-grid">{featuredRows.map((x,index)=>{
     const kind=x._stay_type||stayType,isAlt=['homestay','guest_house','cottage'].includes(kind),isCamp=kind==='camp',id=x.restaurant_id||x.property_id||x.id;
     const title=isAlt?(x.property_name||x.name):(isCamp?(x.property_name||x.name):(x.listing_override?.title||x.hotel_name));
     const image=isAlt?(x.cover_image_url||x.cover_image):(isCamp?(x.cover_image_url||x.cover_image):(x.listing_override?.cover_url||x.cover_image));
     return <article className="hotel-pro-featured-card" key={'featured:'+kind+':'+id}>
      <Link href={`/property/${id}?stay_type=${kind}&check_in=${inDate}&check_out=${outDate}&adults=${adults}&children=${children}&booking_source=anaira-global-marketplace`} className="hotel-pro-featured-image">
       {image?<img src={image} alt={title||'Featured stay'}/>:<div className="hotel-pro-featured-placeholder"><Hotel size={34}/></div>}
       <span className="hotel-pro-featured-ribbon"><Star size={12} fill="currentColor"/> ANAIRA PICK</span>
       <span className="hotel-pro-featured-kind">{String(kind).replace('_',' ')}</span>
      </Link>
      <div className="hotel-pro-featured-body">
       <div className="hotel-pro-featured-topline">
        <small><MapPin size={12}/>{x.destination||x.city||'Explore destination'}</small>
        <Link className="hotel-pro-featured-book" href={`/property/${id}?stay_type=${kind}&check_in=${inDate}&check_out=${outDate}&adults=${adults}&children=${children}&booking_source=anaira-global-marketplace`}>Book stay <ArrowRight size={13}/></Link>
       </div>
       <h3>{title||'Featured hospitality property'}</h3>
       <p>{isCamp?'A memorable outdoor escape with live camp availability.':isAlt?'A distinctive stay selected for the ANAIRA collection.':'A curated hotel stay with live room availability.'}</p>
       <div className="hotel-pro-featured-price"><b>{x.rate?('From ₹'+Number(x.rate).toLocaleString('en-IN')):'Explore stay'}</b></div>
      </div>
     </article>
    })}</div>
   </section>}
   {settings.hotel_home_show_why===true&&<section className="hotel-pro-why" aria-label="Why book with Anaira Hotel and Camping Marketplace">
    <div className="hotel-pro-section-center"><small>EXPLORE · BOOK · STAY · WITH ANAIRA</small><h2>{settings.hotel_home_why_title}</h2><p>{settings.hotel_home_why_subtitle}</p></div>
    <div className="hotel-pro-feature-grid">
     <article><i><BadgeCheck size={22}/></i><b>Verified Hospitality Properties</b><span>Handpicked and verified properties</span></article>
     <article><i><MapPinned size={22}/></i><b>Top Destinations</b><span>Explore the best Himalayan locations</span></article>
     <article><i><IndianRupee size={22}/></i><b>Best Price Guarantee</b><span>Compare rates, plans and offers</span></article>
     <article><i><CalendarCheck2 size={22}/></i><b>Real-time Availability</b><span>Live room inventory and instant booking</span></article>
     <article><i><Headphones size={22}/></i><b>24×7 Support</b><span>Help throughout your booking journey</span></article>
     <article><i><SlidersHorizontal size={22}/></i><b>Flexible Booking</b><span>Easy cancellation and modified plans</span></article>
     <article><i><LockKeyhole size={22}/></i><b>Safe & Secure</b><span>Trusted booking and payment flow</span></article>
     <article><i><Compass size={22}/></i><b>Hotels, Camps & Experiences</b><span>Stay, camp and local experiences</span></article>
    </div>
   </section>}

   {settings.hotel_home_show_banners!==false&&banners.length>0&&<section className="hotel-pro-banner-carousel" aria-label="Hotel promotions">
    <div className="hotel-pro-banner-viewport">
     <div className="hotel-pro-banner-track" style={{transform:`translate3d(-${bannerIndex*100}%,0,0)`}}>
      {bannerSlides.map((slide,slideIndex)=><div className="hotel-pro-banner-slide" key={`banner-slide-${slideIndex}`}>
       {slide.map(b=><a key={`${slideIndex}-${b.id}`} href={b.cta_url||'#hotel-results'} className="hotel-pro-banner">
        {b.media_type==='video'&&b.video_url?<video className="hotel-pro-banner-media hotel-pro-banner-desktop" src={b.video_url} autoPlay muted loop playsInline/>:<img className="hotel-pro-banner-media hotel-pro-banner-desktop" src={b.image_url} alt={b.title||''}/>}
        {b.mobile_media_type==='video'&&b.mobile_video_url?<video className="hotel-pro-banner-media hotel-pro-banner-mobile" src={b.mobile_video_url} autoPlay muted loop playsInline/>:<img className="hotel-pro-banner-media hotel-pro-banner-mobile" src={b.mobile_image_url||b.image_url} alt={b.title||''}/>}
        <span className="hotel-pro-banner-shade"/>
        <div className="hotel-pro-banner-content"><b>{b.title}</b></div>
       </a>)}
      </div>)}
     </div>
     {bannerSlides.length>1&&<>
      <button type="button" className="hotel-banner-arrow hotel-banner-prev" onClick={previousBanner} aria-label="Previous banner">‹</button>
      <button type="button" className="hotel-banner-arrow hotel-banner-next" onClick={nextBanner} aria-label="Next banner">›</button>
      <div className="hotel-banner-dots">{bannerSlides.map((_,i)=><button type="button" key={i} className={i===bannerIndex?'active':''} onClick={()=>setBannerIndex(i)} aria-label={`Show banner set ${i+1}`}/>)}</div>
     </>}
    </div>
   </section>}
   <section id="hotel-results">
    <div className="hotel-pro-section-head"><div><small>CURATED ANAIRA COLLECTION · {stayType==='all'?'ALL STAYS':stayType.replace('_',' ').toUpperCase()}</small><h2>{q?`${TYPE_LABELS[stayType]||stayType} in ${q}`:`${stayType==='all'?'Explore all stays':`Featured ${TYPE_LABELS[stayType]||stayType}`} with live availability`}</h2><p>{stayType==='all'?'Compare hotels, homestays, guest houses, cottages and camps in one search. Results are sourced from each category’s live inventory engine.':stayType==='hotel'?'Rooms, availability and booking flow are sourced from the canonical Hotel Management System.':'Live availability, guest-based pricing and booking flow are sourced from the canonical Anaira stay engine.'}</p></div><span>{rows.length?`${filteredRows.length} matching properties`:'No matching live results'}</span></div>
    {stayType==='all'&&<div className="hotel-pro-category-counts">{STAY_TYPES.map(category=><span key={category}><b>{displayRows.filter(x=>x._stay_type===category).length}</b>{TYPE_LABELS[category]}</span>)}</div>}
    {stayType==='all'&&<p className="hotel-pro-approval-note">All five categories are searched. Only active, marketplace-approved properties with live availability appear in this public collection; each property’s direct store remains independent.</p>}
    {msg&&<div className="hotel-pro-message">{msg}</div>}
    {settings.hotel_home_enable_filters!==false&&<div className="hotel-market-tools">
      <label className="hotel-market-tool-search"><Search size={16}/><input value={propertyQuery} onChange={e=>setPropertyQuery(e.target.value)} placeholder="Search property or location"/></label>
      <label className="hotel-market-tool-price"><IndianRupee size={15}/><input type="number" min="0" value={maxPrice} onChange={e=>setMaxPrice(e.target.value)} placeholder="Maximum price"/></label>
      {settings.hotel_home_enable_sort!==false&&<select aria-label="Sort properties" value={sortBy} onChange={e=>setSortBy(e.target.value)}><option value="recommended">Recommended</option><option value="price_low">Price: low to high</option><option value="price_high">Price: high to low</option><option value="name">Property name</option></select>}
      {settings.hotel_home_enable_wishlist!==false&&<button type="button" className={showSavedOnly?'active':''} onClick={()=>setShowSavedOnly(v=>!v)}><Heart size={15}/> {showSavedOnly?'Saved stays':'My wishlist'} ({savedIds.length})</button>}
      {(propertyQuery||maxPrice||showSavedOnly||sortBy!=='recommended')&&<button type="button" onClick={()=>{setPropertyQuery('');setMaxPrice('');setShowSavedOnly(false);setSortBy('recommended')}}>Clear filters</button>}
     </div>}
    {loading?<div className="hotel-pro-empty"><Search size={30}/><h3>Finding available {TYPE_LABELS[stayType]||stayType}…</h3><p>Checking live inventory across the selected accommodation categories.</p></div>:
     filteredRows.length?<div className="hotel-pro-grid">{filteredRows.map((x,index)=>{
       const kind=x._stay_type||stayType;
       const isAlternative=['homestay','guest_house','cottage'].includes(kind);
       const isCamp=kind==='camp';
       const propertyId=x.restaurant_id||x.property_id||x.id;
       const href=`/property/${propertyId}`;
       const title=isAlternative?(x.property_name||x.name):(isCamp?(x.property_name||x.name):(x.listing_override?.title||x.hotel_name));
       const image=isAlternative?(x.cover_image_url||x.cover_image):(isCamp?(x.cover_image_url||x.cover_image):(x.listing_override?.cover_url||x.cover_image));
       const category=kind.replace('_',' ').toUpperCase();
       return <article className="hotel-pro-card" key={`${kind}:${propertyId||index}`}>
        <div className="hotel-pro-cover">{image?<img src={image} alt={title||category}/>:<div>{isAlternative?<Home size={42}/>:isCamp?<Compass size={42}/>:<Hotel size={42}/>}</div>}<span>{category}</span><button type="button" className={"hotel-pro-save "+(savedIds.includes(String(propertyId))?"saved":"")} onClick={()=>toggleSaved(String(propertyId))} aria-label={savedIds.includes(String(propertyId))?"Remove from wishlist":"Save property"}><Heart size={17} fill={savedIds.includes(String(propertyId))?"currentColor":"none"}/></button></div>
        <div className="hotel-pro-card-body"><div className="hotel-pro-location"><MapPin size={13}/>{x.destination||x.city||x.address||'Destination'}</div><h3>{title||'Hospitality Property'}</h3>
         <p>{isAlternative?`Live availability · ${x.pricing_mode==='per_person'?'Per-person pricing':'Per-unit pricing'} · Secure booking`:isCamp?(x.description||'Live camps · Per-person pricing · Secure booking'):(x.listing_override?.tagline||'Live rooms · Direct booking · Secure guest journey')}</p>
         <div className="hotel-pro-stats">{isCamp?<><span>{x.available_units||0} available · {x.room_type_count||1} unit types</span><span>{x.rate?`From ₹${Number(x.rate).toLocaleString('en-IN')} / ${x.pricing_mode==='per_person'?'person':'unit'}`:'Check live rates'}</span></>:isAlternative?<><span>{x.available_units||0} available · {x.room_type_count||1} unit types</span><span>From ₹{Number(x.rate||0).toLocaleString('en-IN')} / {x.pricing_mode==='per_person'?'person':'unit'}</span></>:<><span>{x.available_units||0} room types</span><span>{inDate} → {outDate}</span></>}</div>
         <Link className="hotel-pro-book" href={`${href}?stay_type=${kind}&check_in=${inDate}&check_out=${outDate}&adults=${adults}&children=${children}&booking_source=anaira-global-marketplace`}>View property & book <ArrowRight size={15}/></Link>
        </div>
       </article>;
     })}</div>:
     <div className="hotel-pro-empty"><Hotel size={30}/><h3>Search live {TYPE_LABELS[stayType]||stayType} inventory</h3><p>Choose dates and a destination above. Results are sourced from the published inventory for the selected accommodation categories.</p></div>}
   </section>
  </section>

  {settings.hotel_home_show_about===true&&<section className="hotel-pro-about" aria-label="About Anaira Hotel Engine">
   <div className="hotel-pro-about-copy">
    <small>ABOUT ANAIRA STAYS MARKETPLACE</small>
    <h2>{settings.hotel_home_about_title}</h2>
    <div className="hotel-pro-gold-line"/>
    <p><strong>Anaira Graphics & Digital Solution</strong> is a technology and digital solutions company established in <strong>2013</strong>, serving businesses with creative, digital, web and technology solutions.</p>
    <p>With years of experience working with businesses, particularly in the hospitality and local-business ecosystem, Anaira has now expanded into <strong>hospitality technology</strong> with its own Hotel Booking Engine, Camping Booking Engine and combined Hotel & Camping Marketplace platform.</p>
    <h3>{settings.hotel_home_about_subtitle}</h3>
    <p>Our goal is to create a connected hospitality ecosystem where <strong>hotels can manage their digital booking presence</strong> and travelers can discover and book suitable properties through a simple and transparent experience.</p>
   </div>
   <div className="hotel-pro-about-media">
    {settings.hotel_home_hero_media_type==='video'&&settings.hotel_home_hero_video?<video className="hotel-about-desktop" src={settings.hotel_home_hero_video} autoPlay muted loop playsInline/>:settings.hotel_home_hero_image?<img className="hotel-about-desktop" src={settings.hotel_home_hero_image} alt="Anaira Hotel Engine"/>:null}
    {settings.hotel_home_hero_mobile_media_type==='video'&&settings.hotel_home_hero_mobile_video?<video className="hotel-about-mobile" src={settings.hotel_home_hero_mobile_video} autoPlay muted loop playsInline/>:(settings.hotel_home_hero_mobile_image||settings.hotel_home_hero_image)?<img className="hotel-about-mobile" src={settings.hotel_home_hero_mobile_image||settings.hotel_home_hero_image} alt="Anaira Hotel Engine"/>:null}
   </div>
  </section>}

  {settings.hotel_home_show_stats===true&&<div className="hotel-pro-about-stats">
   <article><i><CalendarCheck2 size={20}/></i><div><b>2013</b><span>Company established</span></div></article>
   <article><i><Building2 size={20}/></i><div><b>100+ Hotels</b><span>Connected hotel partners</span></div></article>
   <article><i><Compass size={20}/></i><div><b>50+ Camps</b><span>Camping stays across destinations</span></div></article>
   <article><i><Heart size={20}/></i><div><b>Thousands of Travelers</b><span>Hotels, camps and experiences</span></div></article>
  </div>}

  {settings.hotel_home_show_workflow===true&&<section className="hotel-pro-workflow" aria-label="Anaira Hotel and Camping Engine workflow">
   <div className="hotel-pro-section-center"><small>HOW ANAIRA WORKS</small><h2>{settings.hotel_home_workflow_title}</h2><p>{settings.hotel_home_workflow_subtitle}</p></div>
   <div className="hotel-pro-workflow-grid">
    <article><i><Search size={21}/></i><b>Search Destinations</b><span>Find hotels in your favorite locations</span></article>
    <article><i><Building2 size={21}/></i><b>Explore Options</b><span>View hotels, camps, photos, amenities and reviews</span></article>
    <article><i><BedDouble size={21}/></i><b>Select Rooms / Tents</b><span>Choose rooms or tents for 1 or more guests</span></article>
    <article><i><CalendarCheck2 size={21}/></i><b>Check Availability</b><span>Live inventory and dynamic pricing</span></article>
    <article><i><CreditCard size={21}/></i><b>Book & Pay</b><span>Easy and secure online booking</span></article>
    <article><i><FileCheck2 size={21}/></i><b>Get Confirmation</b><span>Instant booking confirmation</span></article>
    <article><i><Bell size={21}/></i><b>Manage Your Stay</b><span>Modify or cancel when needed</span></article>
    <article><i><Heart size={21}/></i><b>Enjoy Your Journey</b><span>Comfortable stays, camps and great experiences</span></article>
   </div>
  </section>}

  {settings.hotel_home_show_tech===true&&<section className="hotel-pro-tech">
   <div><small>OUR HOSPITALITY TECHNOLOGY</small><h2>{settings.hotel_home_tech_title}</h2><p>Hotel rooms and camping tents use separate operational inventory, while the marketplace connects destination search, live availability, pricing, guest verification, payments, confirmations and booking management through one consistent guest journey.</p></div>
   <div className="hotel-pro-tech-pills"><span><MapPinned size={16}/> Destination search</span><span><BedDouble size={16}/> Rooms & rates</span><span><Compass size={16}/> Camps & tents</span><span><CalendarCheck2 size={16}/> Live availability</span><span><IndianRupee size={16}/> Smart pricing</span><span><CreditCard size={16}/> Payments</span><span><ShieldCheck size={16}/> Secure booking</span></div>
  </section>}

  {settings.hotel_home_show_footer!==false&&<footer className="hotel-pro-footer">
    <div className="hotel-pro-footer-brand">
     {settings.hotel_home_footer_logo?<img className="hotel-pro-footer-logo" src={settings.hotel_home_footer_logo} alt="ANAIRA Stays"/>:<b>ANAIRA HOTELS</b>}
     <strong>Anaira Graphics &amp; Digital Solution</strong>
     <small>Hospitality technology &amp; digital solutions · Est. 2013</small>
     <div className="hotel-pro-brand-phones"><a href={`tel:${String(settings.anaira_brand_phone_primary||'9736500084').replace(/[^+0-9]/g,'')}`}><Phone size={13}/>{settings.anaira_brand_phone_primary||'9736500084'}</a><a href={`tel:${String(settings.anaira_brand_phone_secondary||'9736580084').replace(/[^+0-9]/g,'')}`}><Phone size={13}/>{settings.anaira_brand_phone_secondary||'9736580084'}</a></div>
    </div>
    <span>{settings.hotel_home_footer_text}</span>
    <div className="hotel-pro-footer-socials" aria-label="ANAIRA Graphics social media">{[["Facebook",settings.anaira_brand_facebook,Facebook],["Instagram",settings.anaira_brand_instagram,Instagram],["LinkedIn",settings.anaira_brand_linkedin,Linkedin]].map(([label,url,Icon])=>{const href=String(url||'').trim();return href?<a key={label} href={/^https?:\/\//i.test(href)?href:`https://${href}`} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}><Icon size={19}/><span>{label}</span></a>:null})}</div>
    <div className="hotel-pro-footer-legal" aria-label="ANAIRA Stays information and policies">
     {HOTEL_FOOTER_MENU.map(section=><HotelFooterGroup key={section.group} group={section.group} items={section.items} pages={cmsFooterPages}/>)}
     {Array.from(new Set(cmsFooterPages.map(p=>p.footer_group).filter(Boolean))).filter(group=>!HOTEL_FOOTER_MENU.some(section=>section.group===group)).map(group=><HotelFooterGroup key={group} group={group} pages={cmsFooterPages}/>)}
    </div>
    <a href="https://graphics.anairapos.in" target="_blank" rel="noopener noreferrer">About ANAIRA Graphics <ArrowRight size={13}/></a>
    <div className="hotel-pro-footer-copyright">© {new Date().getFullYear()} Anaira Graphics &amp; Digital Solution. All rights reserved. <span>ANAIRA Stays is a hospitality marketplace and booking technology platform.</span></div>
   </footer>}



    <style jsx>{`.hotel-pro-footer-legal{grid-column:1/-1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));align-items:start;gap:22px;border-top:1px solid rgba(255,255,255,.13);border-bottom:1px solid rgba(255,255,255,.13);padding:25px 0;margin:8px 0}:global(.hotel-pro-footer-legal > .hotel-pro-footer-group){display:grid;grid-template-columns:minmax(0,1fr);align-content:start;justify-items:start;gap:9px;min-width:0}:global(.hotel-pro-footer-legal > .hotel-pro-footer-group > b){display:block;width:100%;color:#D4AF37!important;font:600 14px Georgia,serif;margin:0 0 3px}:global(.hotel-pro-footer-legal > .hotel-pro-footer-group > a){display:block;width:fit-content;max-width:100%;color:#FFFFFF!important;font-size:12px;text-decoration:none;line-height:1.5;white-space:normal}:global(.hotel-pro-footer-legal > .hotel-pro-footer-group > a:hover){color:#D4AF37!important;text-decoration:underline}.hotel-pro-footer-copyright span{display:block;margin-top:5px;color:rgba(255,255,255,.5)}@media(max-width:900px){.hotel-pro-footer-legal{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:620px){
 .hotel-pro-footer-legal{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;justify-items:stretch;gap:24px 16px;padding:22px 0}
 :global(.hotel-pro-footer-legal > .hotel-pro-footer-group){width:100%;min-width:0;justify-items:stretch;align-content:start;text-align:left;gap:10px}
 :global(.hotel-pro-footer-legal > .hotel-pro-footer-group > b){width:100%;text-align:left;justify-self:stretch;line-height:1.25}
 :global(.hotel-pro-footer-legal > .hotel-pro-footer-group > a){width:100%;max-width:100%;text-align:left;justify-self:stretch;overflow-wrap:anywhere;line-height:1.45}
 :global(.hotel-pro-footer-legal > .hotel-pro-footer-group[data-footer-group="Policies"]){grid-column:1/-1;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:16px;row-gap:10px}
 :global(.hotel-pro-footer-legal > .hotel-pro-footer-group[data-footer-group="Policies"] > b){grid-column:1/-1}
}
.hotel-pro-brand-phones{display:flex;flex-wrap:wrap;gap:9px;margin-top:12px}.hotel-pro-brand-phones a{display:inline-flex;align-items:center;gap:6px;color:rgba(255,255,255,.82);font-size:12px;text-decoration:none}.hotel-pro-brand-phones a:hover{color:#e6c98f}.hotel-pro-footer-socials{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.hotel-pro-footer-socials a{display:inline-flex;align-items:center;gap:7px;padding:9px 12px;border:1px solid rgba(255,255,255,.2);border-radius:999px;color:#f4e5c1;background:rgba(255,255,255,.06);text-decoration:none;font-size:12px}.hotel-pro-footer-socials a:hover{background:rgba(199,161,90,.2);border-color:#c7a15a}.hotel-pro-footer-socials svg{flex:0 0 auto}`}</style>

  {showPropertyForm&&<div className="anaira-property-modal" onMouseDown={e=>{if(e.target===e.currentTarget&&!propertySubmitting)setShowPropertyForm(false);}}>
   <section className="anaira-property-dialog" role="dialog" aria-modal="true" aria-labelledby="anaira-property-title">
    <header className="anaira-property-header">
     <div><span>ANAIRA HOSPITALITY PARTNERS</span><h2 id="anaira-property-title">List Your Property</h2><p>Grow your hospitality business with ANAIRA.</p></div>
     <button type="button" className="anaira-property-close" onClick={()=>setShowPropertyForm(false)} disabled={propertySubmitting} aria-label="Close form">×</button>
    </header>
    {propertySuccess?<div className="anaira-property-success">
     <ShieldCheck size={45}/><h3>Registration Received!</h3><p>{propertySuccess}</p>
     <button type="button" onClick={()=>setShowPropertyForm(false)}>Done</button>
    </div>:<form className="anaira-property-form" onSubmit={submitPropertyForm}>
     <div className="anaira-property-intro"><Building2 size={20}/><span>Share your property details. Our partnership team will get in touch.</span></div>
     <div className="anaira-property-fields">
      <label>Property / Hotel Name *<input name="property_name" value={propertyForm.property_name} onChange={updatePropertyField} placeholder="Enter property name" required maxLength={150}/></label>
      <label>Owner / Contact Person *<input name="contact_name" value={propertyForm.contact_name} onChange={updatePropertyField} placeholder="Full name" required maxLength={120}/></label>
      <label>Email Address *<input type="email" name="email" value={propertyForm.email} onChange={updatePropertyField} placeholder="your@email.com" required maxLength={254}/></label>
      <label>Mobile / WhatsApp Number *<input type="tel" name="phone" value={propertyForm.phone} onChange={updatePropertyField} placeholder="+91 XXXXX XXXXX" required minLength={7} maxLength={20}/></label>
      <label>Property Type *<select name="property_type" value={propertyForm.property_type} onChange={updatePropertyField} required><option value="hotel">Hotel</option><option value="homestay">Homestay</option><option value="camp">Camp / Camping</option><option value="guest_house">Guest House</option><option value="cottage">Cottage</option></select></label>
      <label>Number of Rooms / Units *<input type="number" name="units" value={propertyForm.units} onChange={updatePropertyField} placeholder="e.g. 12" min="1" max="10000" step="1" required/></label>
      <label className="anaira-property-full">Complete Property Address *<textarea name="address" value={propertyForm.address} onChange={updatePropertyField} placeholder="Enter complete property address" required maxLength={1000} rows={2}/></label>
      <label>City / Destination *<input name="city" value={propertyForm.city} onChange={updatePropertyField} placeholder="e.g. Manali" required maxLength={100}/></label>
      <label>State *<input name="state" value={propertyForm.state} onChange={updatePropertyField} placeholder="e.g. Himachal Pradesh" required maxLength={100}/></label>
      <label className="anaira-property-full">Website URL (Optional)<input type="url" name="website" value={propertyForm.website} onChange={updatePropertyField} placeholder="https://yourproperty.com" maxLength={500}/></label>
      <label className="anaira-property-full">Additional Information<textarea name="message" value={propertyForm.message} onChange={updatePropertyField} placeholder="Tell us about facilities, amenities and requirements..." rows={3} maxLength={3000}/></label>
      <label className="anaira-property-honeypot" aria-hidden="true">Leave this field empty<input name="website_confirm" value={propertyForm.website_confirm} onChange={updatePropertyField} tabIndex={-1} autoComplete="off"/></label>
     </div>
     {propertyError&&<div className="anaira-property-error" role="alert">{propertyError}</div>}
     <div className="anaira-property-submit"><span><ShieldCheck size={15}/> Your information is submitted securely.</span><button type="submit" disabled={propertySubmitting}>{propertySubmitting?'Submitting...':'Submit Property'}{!propertySubmitting&&<ArrowRight size={16}/>}</button></div>
    </form>}
   </section>
  </div>}

<style jsx>{`
.hotel-pro-featured{width:min(var(--hotel-width),calc(100vw - 56px));margin:var(--hotel-section-space,38px) auto 44px;position:relative;isolation:isolate}
.hotel-pro-featured .hotel-pro-section-head{position:relative;z-index:3;display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin:0 0 18px;padding:0 2px}
.hotel-pro-featured .hotel-pro-section-head>div>small{display:block;position:static;color:#ad873d;font-size:9px;font-weight:900;letter-spacing:.2em;line-height:1.4;margin:0 0 9px}
.hotel-pro-featured .hotel-pro-section-head h2{display:block;position:static;font:700 clamp(27px,3vw,40px)/1.08 Georgia,serif;color:#17372b;margin:0 0 7px}
.hotel-pro-featured .hotel-pro-section-head p{font-size:12px;color:#68766f;margin:0}
.hotel-pro-featured .hotel-pro-section-head>span{flex:0 0 auto;color:#78847c;font-size:10px;padding-bottom:3px}
.hotel-pro-featured-grid{display:flex;align-items:stretch;gap:16px;overflow-x:auto;overflow-y:hidden;padding:3px 3px 16px;scroll-snap-type:x mandatory;scrollbar-width:auto;scrollbar-color:#c9b47f #eee9df;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;scroll-behavior:smooth}
.hotel-pro-featured-grid::-webkit-scrollbar{height:9px}
.hotel-pro-featured-grid::-webkit-scrollbar-track{background:#eee9df;border-radius:20px}
.hotel-pro-featured-grid::-webkit-scrollbar-thumb{background:#c9b47f;border:2px solid #eee9df;border-radius:20px}
.hotel-pro-featured-card{position:relative;isolation:isolate;display:flex;flex-direction:column;flex:0 0 clamp(270px,24vw,300px);height:340px;min-width:0;overflow:hidden;border:1px solid #e5dcc8;border-radius:15px;background:#fffdf9;box-shadow:0 8px 22px rgba(23,55,43,.07);transition:transform .22s ease,box-shadow .22s ease;scroll-snap-align:start}
.hotel-pro-featured-card:hover{transform:translateY(-3px);box-shadow:0 14px 28px rgba(23,55,43,.13)}
.hotel-pro-featured-card>.hotel-pro-featured-image{display:block!important;position:relative;z-index:0;flex:0 0 132px!important;width:100%;height:132px!important;min-height:132px!important;max-height:132px!important;align-self:stretch;box-sizing:border-box;overflow:hidden;background:linear-gradient(135deg,#17372b,#315c43);text-decoration:none}
.hotel-pro-featured-image>img{display:block;width:100%;height:100%;min-height:100%;object-fit:cover;object-position:center;transition:transform .45s ease}
.hotel-pro-featured-card:hover .hotel-pro-featured-image>img{transform:scale(1.045)}
.hotel-pro-featured-image:after{content:'';position:absolute;inset:35% 0 0;background:linear-gradient(transparent,rgba(7,25,18,.38));pointer-events:none}
.hotel-pro-featured-placeholder{height:100%;display:grid;place-items:center;color:#e5c77e}
.hotel-pro-featured-ribbon{position:absolute;z-index:2;top:9px;left:9px;display:inline-flex;align-items:center;gap:4px;padding:5px 7px;border:1px solid rgba(234,211,157,.7);border-radius:999px;background:rgba(15,43,32,.94);color:#f0d28a;font-size:7px;font-weight:900;letter-spacing:.08em;line-height:1}
.hotel-pro-featured-ribbon svg{width:9px;height:9px}
.hotel-pro-featured-kind{position:absolute;z-index:2;right:8px;bottom:8px;padding:4px 7px;border-radius:999px;background:rgba(255,255,255,.94);color:#17372b;font-size:8px;font-weight:900;text-transform:uppercase}
.hotel-pro-featured-body{display:flex;flex:1;flex-direction:column;min-width:0;padding:12px 13px 11px;box-sizing:border-box}
.hotel-pro-featured-topline{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.hotel-pro-featured-topline>small{display:flex;align-items:center;gap:4px;min-width:0;overflow:hidden;color:#a17b32;font-size:8px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;text-overflow:ellipsis}
.hotel-pro-featured-book{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;gap:4px;padding:6px 9px;border:1px solid #d9c18b;border-radius:999px;background:#f8f1df;color:#17372b;font-size:9px;font-weight:900;text-decoration:none;white-space:nowrap}
.hotel-pro-featured-book:hover{background:#17372b;border-color:#17372b;color:#fff}
.hotel-pro-featured-book svg{width:12px;height:12px}
.hotel-pro-featured-body h3{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:36px;margin:9px 0 6px;color:#17372b;font:700 16px/1.15 Georgia,serif}
.hotel-pro-featured-body p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:28px;margin:0;color:#748078;font-size:10px;line-height:1.45}
.hotel-pro-featured-price{display:flex;align-items:center;margin-top:auto;padding-top:10px;border-top:1px solid #eee8dc}
.hotel-pro-featured-price>b{color:#17372b;font-size:10px;white-space:nowrap}
@media(max-width:900px){.hotel-pro-featured-card{flex-basis:280px;height:340px}}
@media(max-width:650px){.hotel-pro-featured{width:calc(100vw - 32px);margin:28px auto 32px}.hotel-pro-featured .hotel-pro-section-head{align-items:flex-start}.hotel-pro-featured .hotel-pro-section-head h2{font-size:27px}.hotel-pro-featured .hotel-pro-section-head>span{padding-top:24px}.hotel-pro-featured-card{flex-basis:82vw;max-width:340px;height:340px}.hotel-pro-featured-card>.hotel-pro-featured-image{height:132px!important;min-height:132px!important;max-height:132px!important;flex-basis:132px!important}}
.hotel-market-tools{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin:16px 0;padding:12px;border:1px solid #e6dfd2;border-radius:16px;background:#fff}.hotel-market-tools label,.hotel-market-tools select,.hotel-market-tools>button{min-height:42px;border:1px solid #e5dfd3;border-radius:10px;background:#fff;padding:0 12px;display:flex;align-items:center;gap:8px;color:#274337;font-size:12px}.hotel-market-tools input{border:0;outline:0;min-width:120px;width:100%;background:transparent;color:#20362d}.hotel-market-tools .hotel-market-tool-search{flex:1;min-width:220px}.hotel-market-tools .hotel-market-tool-price{width:190px}.hotel-market-tools>button{cursor:pointer;font-weight:800}.hotel-market-tools>button.active{background:#17372b;color:#fff}.hotel-pro-cover{position:relative}.hotel-pro-save{position:absolute;right:12px;top:12px;width:38px;height:38px;border:0;border-radius:50%;background:rgba(255,255,255,.94);color:#17372b;display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 14px #0002}.hotel-pro-save.saved{color:#bd3e55}
.hotel-pro-search-wrap{width:100%}.hotel-stay-switch{display:flex;gap:6px;margin:0 0 8px;flex-wrap:wrap}.hotel-stay-switch button{display:inline-flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.92);color:#17372b;border-radius:999px;padding:8px 14px;font:800 11px Montserrat,Arial,sans-serif;cursor:pointer}.hotel-stay-switch button.active{background:#17372b;color:#fff;border-color:#17372b}.hotel-pro-search{display:grid;grid-template-columns:minmax(235px,1.35fr) minmax(155px,1fr) minmax(155px,1fr) minmax(170px,1.05fr) auto;align-items:stretch;padding:9px;gap:8px;border:1px solid rgba(255,255,255,.5);border-radius:22px;background:rgba(255,255,255,.96);box-shadow:0 22px 65px rgba(0,0,0,.24),0 4px 16px rgba(0,0,0,.10);backdrop-filter:blur(14px);overflow:hidden}
.hotel-pro-search label{min-width:0;margin:0;border:1px solid #e7ece7;border-radius:15px;background:#fff;padding:10px 13px;display:flex;align-items:center;gap:10px;box-shadow:inset 0 1px 0 rgba(255,255,255,.8);transition:border-color .2s ease,box-shadow .2s ease}
.hotel-pro-search label:focus-within{border-color:#c7a15a;box-shadow:0 0 0 3px rgba(199,161,90,.12)}
.hotel-pro-search label>svg{flex:0 0 auto;color:#a17b32}
.hotel-pro-search label span{min-width:0;width:100%;display:block;color:#6f776f;font-size:9px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.hotel-pro-search input{display:block;width:100%;max-width:100%;margin-top:4px;padding:0;border:0;outline:0;background:transparent;color:#17372b;font:700 12px/1.25 Montserrat,Arial,sans-serif;min-width:0}
.hotel-pro-search input::placeholder{color:#849087;opacity:1}
.hotel-pro-search input[type=date]{font-size:11px;color:#17372b}
.hotel-pro-search button{min-width:148px;align-self:stretch;justify-content:center;gap:8px;padding:0 20px;border:0;border-radius:15px;background:linear-gradient(135deg,#d4b15f,#b98d35);color:#17372b;font:800 12px Montserrat,Arial,sans-serif;letter-spacing:.01em;box-shadow:0 9px 22px rgba(145,111,43,.28);cursor:pointer;transition:transform .2s ease,box-shadow .2s ease}
.hotel-pro-search button:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 13px 28px rgba(145,111,43,.34)}
.hotel-pro-search button:disabled{opacity:.72;cursor:wait}
.hotel-pro-guests{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:4px}
.hotel-pro-guests input{margin:0;background:#f3f6f2;border-radius:8px;padding:5px 6px;text-align:center;border:1px solid #e5ebe5}
.hotel-pro-banner-carousel{position:relative;margin-bottom:38px}
 .hotel-pro-banner-viewport{position:relative;overflow:hidden;border-radius:var(--hotel-radius);box-shadow:0 20px 55px rgba(20,40,30,.12);background:transparent}
 .hotel-pro-banner-track{display:flex;width:100%;transition:transform .72s cubic-bezier(.22,.61,.36,1);will-change:transform}
 .hotel-pro-banner-slide{flex:0 0 100%;width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;padding:0}
 .hotel-pro-banner-track .hotel-pro-banner{position:relative;min-width:0;min-height:var(--hotel-banner-height,350px);overflow:hidden;text-decoration:none;border-radius:18px;background:transparent}
 .hotel-pro-banner-track .hotel-pro-banner-media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
 .hotel-pro-banner-track .hotel-pro-banner-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,35,26,.78),rgba(6,35,26,.24) 58%,rgba(6,35,26,.08))}
 .hotel-pro-banner-track .hotel-pro-banner-content{position:absolute;z-index:2;left:clamp(22px,5vw,58px);right:clamp(22px,5vw,58px);bottom:clamp(22px,5vw,52px);display:flex;flex-direction:column;align-items:flex-start;gap:8px;color:#fff;max-width:720px}
 .hotel-pro-banner-track .hotel-pro-banner-content small{font-size:11px;letter-spacing:.14em;text-transform:uppercase;opacity:.86}
 .hotel-pro-banner-track .hotel-pro-banner-content b{font-size:clamp(24px,3.2vw,46px);line-height:1.04}
 .hotel-pro-banner-track .hotel-pro-banner-content>span{display:inline-flex;align-items:center;gap:6px;background:#c7a15a;color:#17372b;border-radius:999px;padding:9px 14px;font-size:12px;font-weight:800}
 .hotel-banner-arrow{position:absolute;top:50%;transform:translateY(-50%);z-index:5;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.55);background:rgba(10,35,27,.62);color:#fff;font-size:30px;line-height:1;display:grid;place-items:center;cursor:pointer;backdrop-filter:blur(8px);box-shadow:0 8px 22px rgba(0,0,0,.18)}
 .hotel-banner-arrow:hover{background:rgba(199,161,90,.96);color:#17372b}
 .hotel-banner-prev{left:16px}.hotel-banner-next{right:16px}
 .hotel-banner-dots{position:absolute;z-index:6;left:50%;bottom:16px;transform:translateX(-50%);display:flex;gap:7px;align-items:center}
 .hotel-banner-dots button{width:8px;height:8px;border:0;border-radius:50%;padding:0;background:rgba(255,255,255,.58);cursor:pointer;transition:all .25s ease}
 .hotel-banner-dots button.active{width:25px;border-radius:999px;background:#c7a15a}
 @media(max-width:1200px){.hotel-pro-search{grid-template-columns:minmax(200px,1.25fr) minmax(140px,1fr) minmax(140px,1fr) minmax(150px,1fr) auto}.hotel-pro-search button{min-width:132px;padding:0 15px}}
 @media(max-width:1050px){.hotel-pro-search{grid-template-columns:repeat(2,minmax(0,1fr))}.hotel-pro-search button{min-height:54px}.hotel-pro-banner-slide{grid-template-columns:repeat(2,minmax(0,1fr))}.hotel-pro-banner-track .hotel-pro-banner{min-height:330px}}
 @media(max-width:700px){.hotel-pro-search{grid-template-columns:1fr;padding:8px;border-radius:18px}.hotel-pro-search label{border:1px solid #e7ece7;min-height:52px}.hotel-pro-search button{min-height:54px}.hotel-pro-banner-slide{grid-template-columns:1fr}.hotel-pro-banner-viewport{border-radius:18px}.hotel-pro-banner-track .hotel-pro-banner{min-height:250px}.hotel-banner-arrow{width:36px;height:36px;font-size:25px}.hotel-banner-prev{left:10px}.hotel-banner-next{right:10px}}

/* FINAL PREMIUM HERO / SEARCH REFINEMENT */
.hotel-pro-hero{background:transparent;min-height:var(--hotel-hero-min-height,0px);padding-top:18px;padding-bottom:34px}
.hotel-pro-hero-background-overlay{position:absolute;inset:0;background:#062a1c;pointer-events:none;display:block!important;z-index:1}.hotel-pro-hero-background img,.hotel-pro-hero-background video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.hotel-pro-hero-grid{position:relative;z-index:2}
.hotel-pro-hero-grid{grid-template-columns:1fr;gap:0;max-width:var(--hotel-width);margin:34px auto 0;align-items:start}
.hotel-pro-copy{width:100%;max-width:none}
.hotel-pro-copy h1{max-width:900px}
.hotel-pro-copy p{max-width:820px}
.hotel-pro-search{width:100%;max-width:var(--hotel-search-width,1240px);box-sizing:border-box;grid-template-columns:minmax(0,1.55fr) minmax(155px,1fr) minmax(155px,1fr) minmax(185px,1.05fr) minmax(145px,auto);margin-top:22px;padding:9px;gap:8px;overflow:visible}
.hotel-pro-search label{min-width:0;height:68px;box-sizing:border-box;padding:10px 13px;overflow:hidden}
.hotel-pro-search label span{min-width:0;overflow:hidden}
.hotel-pro-search input{font-size:12px;line-height:1.25;text-overflow:ellipsis}
.hotel-pro-search input[type=date]{font-size:11px;min-width:0}
.hotel-pro-search button{height:68px;min-width:145px}
.hotel-pro-guests{display:grid!important;grid-template-columns:1fr 1fr;gap:7px!important;margin-top:4px;width:100%}
.hotel-pro-guest-field{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:5px;min-width:0;background:#f3f6f2;border:1px solid #e5ebe5;border-radius:8px;padding:3px 6px}
.hotel-pro-guest-field small{font-size:8px;font-weight:800;color:#7b857e;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}
.hotel-pro-guest-field input{background:transparent!important;border:0!important;padding:2px!important;text-align:center!important;min-width:24px}
.hotel-pro-hero-media{display:none}
.hotel-pro-hero-placeholder{display:none}
.hotel-pro-banner-carousel{margin-top:8px}
.hotel-pro-banner-track .hotel-pro-banner{min-height:350px}
@media(max-width:1180px){
 .hotel-pro-search{grid-template-columns:minmax(0,1.4fr) minmax(135px,1fr) minmax(135px,1fr) minmax(165px,1.05fr) minmax(132px,auto)}
 .hotel-pro-search button{min-width:132px}
}
@media(max-width:900px){
 .hotel-pro-search{grid-template-columns:repeat(2,minmax(0,1fr))}
 .hotel-pro-search button{min-height:56px;height:56px}
 .hotel-pro-search label{height:60px}
}
@media(max-width:700px){
 .hotel-pro-hero{padding-bottom:24px}
 .hotel-pro-hero-grid{margin-top:24px}
 .hotel-pro-search{grid-template-columns:1fr;padding:8px}
 .hotel-pro-search label{height:58px}
 .hotel-pro-search button{height:56px}
 .hotel-pro-banner-track .hotel-pro-banner{min-height:250px}
}

/* ANAIRA MARKETPLACE CONTENT SECTIONS */
.hotel-pro-why{margin:var(--hotel-section-space,38px) auto 42px;width:min(var(--hotel-width),calc(100vw - 56px));padding:8px 0 0}
.hotel-pro-section-center{text-align:center;margin:0 auto 24px;max-width:900px}
.hotel-pro-section-center small,.hotel-pro-about-copy>small,.hotel-pro-tech small{display:block;color:#a17b32;font-size:10px;font-weight:900;letter-spacing:.18em;text-transform:uppercase}
.hotel-pro-section-center h2{margin:7px 0 5px;font:700 clamp(28px,3vw,43px)/1.08 Georgia,serif;color:#17372b}
.hotel-pro-section-center p{margin:0;color:#66736c;font-size:13px;line-height:1.65}
.hotel-pro-feature-grid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:10px}
.hotel-pro-feature-grid article{min-height:145px;border:1px solid #e7e1d4;background:#fff;border-radius:15px;padding:20px 12px 15px;display:flex;flex-direction:column;align-items:center;text-align:center;box-shadow:0 8px 22px rgba(23,55,43,.035);transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease}
.hotel-pro-feature-grid article:hover{transform:translateY(-3px);box-shadow:0 15px 34px rgba(23,55,43,.09);border-color:#dbc58e}
.hotel-pro-feature-grid i,.hotel-pro-about-stats i,.hotel-pro-workflow i{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;color:#b18425;background:#fbf5e5;border:1px solid #ead49d;flex:0 0 auto}
.hotel-pro-feature-grid b{margin-top:13px;color:#172d25;font-size:12px;line-height:1.25}
.hotel-pro-feature-grid span{margin-top:6px;color:#6d7871;font-size:10px;line-height:1.4}

.hotel-pro-about{width:min(var(--hotel-width),calc(100vw - 56px));margin:var(--hotel-section-space,38px) auto 0;display:grid;grid-template-columns:1fr 1.18fr;min-height:390px;border:1px solid #e5dcc9;border-left:4px solid #d1a83f;border-radius:22px;overflow:hidden;background:linear-gradient(135deg,#fffefb,#f6f2e8);box-shadow:0 18px 48px rgba(24,43,34,.08)}
.hotel-pro-about-copy{padding:48px 46px 42px;display:flex;flex-direction:column;justify-content:center}
.hotel-pro-about-copy h2{margin:9px 0 9px;font:700 clamp(31px,3.3vw,50px)/1.05 Georgia,serif;color:#142d24}
.hotel-pro-gold-line{width:52px;height:3px;background:#d2a93e;margin:7px 0 18px}
.hotel-pro-about-copy p{max-width:570px;margin:0 0 12px;color:#4f6259;font-size:13px;line-height:1.72}
.hotel-pro-about-copy h3{margin:13px 0 4px;color:#a17b32;font-size:13px}
.hotel-pro-about-media{position:relative;min-height:390px;background:transparent;overflow:hidden}
.hotel-pro-about-media img,.hotel-pro-about-media video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.hotel-about-mobile{display:none!important}
.hotel-pro-about-quote{display:none!important;position:absolute;z-index:3;left:-102px;top:50%;transform:translateY(-50%);width:205px;min-height:176px;padding:26px 22px;box-sizing:border-box;border-radius:16px;background:#101d19;color:#fff;box-shadow:0 18px 40px rgba(0,0,0,.24);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.hotel-pro-about-quote span{font:700 42px/1 Georgia,serif;color:#d2a93e;height:34px}
.hotel-pro-about-quote b{font:700 15px/1.45 Georgia,serif}
.hotel-pro-about-quote em{display:block;width:36px;height:2px;background:#d2a93e;margin-top:16px}
.hotel-pro-about-stats{width:min(var(--hotel-width),calc(100vw - 56px));margin:0 auto 44px;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;position:relative;z-index:4}
.hotel-pro-about-stats article{margin-top:-1px;background:#fffdf8;border:1px solid #e5dcc9;border-radius:14px;padding:15px 18px;display:flex;align-items:center;gap:12px;box-shadow:0 8px 22px rgba(23,55,43,.05)}
.hotel-pro-about-stats article b{display:block;color:#172d25;font-size:14px;line-height:1.2}
.hotel-pro-about-stats article span{display:block;color:#6c7771;font-size:10px;margin-top:4px}

.hotel-pro-workflow{width:min(var(--hotel-width),calc(100vw - 56px));margin:0 auto var(--hotel-section-space,38px);border:1px solid #e5dcc9;border-radius:20px;background:#fffdf9;padding:32px 22px 28px}
.hotel-pro-workflow-grid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px}
.hotel-pro-workflow-grid article{position:relative;text-align:center;padding:4px 8px 5px;display:flex;flex-direction:column;align-items:center;min-width:0}
.hotel-pro-workflow-grid article:not(:last-child)::after{content:'';position:absolute;right:-2px;top:27px;width:24px;border-top:2px dotted #e0bd68}
.hotel-pro-workflow-grid b{margin-top:9px;color:#172d25;font-size:11px;line-height:1.2}
.hotel-pro-workflow-grid span{margin-top:5px;color:#69756e;font-size:9px;line-height:1.4;max-width:120px}

.hotel-pro-tech{width:min(var(--hotel-width),calc(100vw - 56px));margin:0 auto var(--hotel-section-space,38px);padding:30px 34px;border-radius:20px;background:linear-gradient(135deg,#0d2d22,#173b2d 58%,#244b39);color:#fff;display:grid;grid-template-columns:1.2fr .8fr;gap:28px;align-items:center;box-shadow:0 20px 50px rgba(14,45,34,.18)}
.hotel-pro-tech h2{margin:7px 0 9px;font:700 clamp(25px,2.5vw,37px)/1.1 Georgia,serif}
.hotel-pro-tech p{margin:0;color:#c9d7d0;font-size:12px;line-height:1.7;max-width:800px}
.hotel-pro-tech-pills{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
.hotel-pro-tech-pills span{display:flex;align-items:center;gap:7px;padding:11px 12px;border:1px solid rgba(224,191,104,.28);border-radius:10px;background:rgba(255,255,255,.05);color:#f2e5c0;font-size:10px;font-weight:800}
.hotel-pro-tech-pills svg{color:#d6b257}

@media(max-width:1200px){
 .hotel-pro-feature-grid{grid-template-columns:repeat(4,1fr)}
 .hotel-pro-workflow-grid{grid-template-columns:repeat(4,1fr);row-gap:22px}
 .hotel-pro-workflow-grid article:nth-child(4)::after,.hotel-pro-workflow-grid article:nth-child(8)::after{display:none}
 .hotel-pro-about-quote{left:-75px}
}
@media(max-width:900px){
 .hotel-pro-why,.hotel-pro-about,.hotel-pro-about-stats,.hotel-pro-workflow,.hotel-pro-tech{width:calc(100vw - 32px)}
 .hotel-pro-feature-grid{grid-template-columns:repeat(2,1fr)}
 .hotel-pro-about{grid-template-columns:1fr;min-height:0}
 .hotel-pro-about-media{min-height:350px;order:-1}
 .hotel-pro-about-quote{left:24px;top:auto;bottom:20px;transform:none;width:230px;min-height:130px;padding:20px}
 .hotel-pro-about-stats{grid-template-columns:repeat(2,1fr)}
 .hotel-pro-tech{grid-template-columns:1fr}
}
@media(max-width:700px){
 .hotel-pro-why{margin-top:28px}
 .hotel-pro-section-center{margin-bottom:18px}
 .hotel-pro-feature-grid{grid-template-columns:1fr 1fr;gap:8px}
 .hotel-pro-feature-grid article{min-height:132px;padding:15px 9px 12px}
 .hotel-pro-feature-grid i{width:42px;height:42px}
 .hotel-pro-feature-grid b{font-size:11px}
 .hotel-pro-about{margin-top:38px;border-radius:16px}
 .hotel-pro-about-copy{padding:30px 22px}
 .hotel-pro-about-media{min-height:280px}
 .hotel-about-desktop{display:none!important}
 .hotel-about-mobile{display:block!important}
 .hotel-pro-about-quote{left:14px;bottom:14px;width:calc(100% - 28px);min-height:auto}
 .hotel-pro-about-stats{grid-template-columns:1fr;margin-bottom:30px}
 .hotel-pro-about-stats article{padding:13px 14px}
 .hotel-pro-workflow{padding:25px 12px 18px}
 .hotel-pro-workflow-grid{grid-template-columns:repeat(2,1fr);gap:20px 5px}
 .hotel-pro-workflow-grid article:not(:last-child)::after{display:none}
 .hotel-pro-tech{padding:25px 20px;border-radius:16px}
 .hotel-pro-tech-pills{grid-template-columns:1fr}
}
.hotel-pro-footer{position:relative;left:50%;width:100vw;max-width:100vw;transform:translateX(-50%);box-sizing:border-box;min-height:76px;margin:48px 0 0;padding:18px clamp(20px,5vw,80px);display:grid;grid-template-columns:minmax(210px,1fr) minmax(220px,1.25fr) minmax(210px,1fr) auto;align-items:center;gap:22px;background:linear-gradient(120deg,#061a13 0%,#0a241a 52%,#0d2b1f 100%);border-top:1px solid rgba(212,175,55,.42);color:#fff}
.hotel-pro-footer-brand{display:flex;flex-direction:column;gap:4px;min-width:0}.anaira-stays-custom-logo{display:block;width:auto;max-width:230px;max-height:54px;object-fit:contain}.hotel-pro-footer-logo{display:block;width:auto;max-width:190px;max-height:58px;object-fit:contain;margin-bottom:5px}
.hotel-pro-footer-brand>b{font-size:11px;letter-spacing:1.8px;color:#e0bd68}
.hotel-pro-footer-brand>strong{font-size:12px;line-height:1.35;color:#fff;font-weight:800}
.hotel-pro-footer-brand>small{font-size:9px;line-height:1.4;color:rgba(255,255,255,.62)}.hotel-pro-brand-phones{display:flex;flex-wrap:wrap;gap:9px;margin-top:8px}.hotel-pro-brand-phones a{display:inline-flex;align-items:center;gap:5px;color:rgba(255,255,255,.8);font-size:10px;text-decoration:none}.hotel-pro-footer-socials{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap}.hotel-pro-footer-socials a{display:inline-flex;align-items:center;gap:6px;padding:8px 10px;border:1px solid rgba(255,255,255,.2);border-radius:999px;color:#f4e5c1;background:rgba(255,255,255,.06);text-decoration:none;font-size:10px}.hotel-pro-footer-socials a:hover{background:rgba(199,161,90,.2);border-color:#c7a15a}
.hotel-pro-footer>span{font-size:10px;line-height:1.5;color:rgba(255,255,255,.72);text-align:center}
.hotel-pro-footer>a{justify-self:end;display:inline-flex;align-items:center;gap:6px;color:#e0bd68;text-decoration:none;font-size:10px;font-weight:800}
.hotel-pro-footer>a:hover{text-decoration:underline}
.hotel-pro-footer-copyright{grid-column:1/-1;padding-top:10px;border-top:1px solid rgba(255,255,255,.13);font-size:9px;line-height:1.4;color:rgba(255,255,255,.52);text-align:center}
@media(max-width:700px){.hotel-pro-footer{left:auto;width:100%;max-width:none;transform:none;margin:32px 0 0;padding:22px 18px;grid-template-columns:1fr;gap:12px;text-align:center}.hotel-pro-footer-brand{align-items:center}.hotel-pro-footer>span,.hotel-pro-footer>a,.hotel-pro-footer-socials{justify-self:center;text-align:center}.hotel-pro-footer-copyright{grid-column:auto}}

 /* MOBILE HERO IMAGE + TEXT VISIBILITY FIX */
 .hotel-pro-hero{position:relative!important;isolation:isolate;overflow:hidden;background:#102d22!important}
 .hotel-pro-hero-background{position:absolute!important;inset:0!important;z-index:0!important;display:block!important;overflow:hidden}
 .hotel-pro-hero-background .hotel-pro-bg-image,.hotel-pro-hero-background .hotel-pro-bg-video{position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;object-fit:cover!important;object-position:center!important}
 .hotel-pro-hero-background-overlay{position:absolute!important;inset:0!important;z-index:1!important;pointer-events:none!important}
 .hotel-pro-hero-grid{position:relative!important;z-index:2!important}
 .hotel-pro-copy h1{color:#fff!important;text-shadow:0 2px 18px rgba(0,0,0,.22)}
 .hotel-pro-copy>p{color:rgba(255,255,255,.94)!important}
 .hotel-pro-kicker{color:#f0d28a!important}
 .hotel-pro-hero-media{display:none!important}
 @media(min-width:701px){.hotel-pro-bg-desktop{display:block!important}.hotel-pro-bg-mobile{display:none!important}}
 @media(max-width:700px){
  .hotel-pro-hero{min-height:0!important;padding:28px 16px 30px!important}
  .hotel-pro-bg-desktop{display:none!important}.hotel-pro-bg-mobile{display:block!important}
  .hotel-pro-hero-background .hotel-pro-bg-image,.hotel-pro-hero-background .hotel-pro-bg-video{object-position:center center!important}
  .hotel-pro-hero-grid{width:100%!important;max-width:100%!important;margin:12px auto 0!important;gap:0!important}
  .hotel-pro-copy{width:100%!important;max-width:100%!important}
  .hotel-pro-copy h1{display:block!important;visibility:visible!important;opacity:1!important;color:#fff!important;font-size:clamp(34px,9vw,48px)!important;line-height:1.08!important;margin:16px 0 12px!important}
  .hotel-pro-copy>p{display:block!important;visibility:visible!important;opacity:1!important;color:#fff!important;font-size:14px!important;line-height:1.6!important;margin:0 auto 22px!important}
  .hotel-pro-kicker{color:#f1d48e!important}
 }


/* ANAIRA LIST YOUR PROPERTY — isolated additions */
.anaira-host-link{cursor:pointer;font:inherit}
button.anaira-host-link{border:0}
.anaira-property-modal{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(5,22,16,.76);backdrop-filter:blur(8px)}
.anaira-property-dialog{width:min(760px,100%);max-height:92vh;overflow-y:auto;border:1px solid #d9c18b;border-radius:22px;background:#fffdf8;box-shadow:0 25px 90px rgba(0,0,0,.35)}
.anaira-property-header{position:sticky;top:0;z-index:5;display:flex;justify-content:space-between;align-items:flex-start;gap:18px;padding:25px 28px;background:linear-gradient(120deg,#103426,#1c4a36);color:#fff}
.anaira-property-header span{color:#e2c37c;font-size:9px;font-weight:900;letter-spacing:2px}
.anaira-property-header h2{margin:8px 0 5px;font:700 32px Georgia,serif}
.anaira-property-header p{margin:0;color:#d4e0d8;font-size:12px}
.anaira-property-close{flex:0 0 36px;width:36px;height:36px;border:1px solid #ffffff55;border-radius:50%;background:#ffffff12;color:#fff;font-size:25px;line-height:1;cursor:pointer}
.anaira-property-form{padding:24px 28px 28px}
.anaira-property-intro{display:flex;align-items:center;gap:10px;margin-bottom:20px;padding:13px;border:1px solid #eadbb8;border-radius:11px;background:#faf5e8;color:#345344;font-size:11px;line-height:1.5}
.anaira-property-intro svg{flex-shrink:0;color:#ad873d}
.anaira-property-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.anaira-property-fields label{display:flex;flex-direction:column;gap:7px;min-width:0;color:#284638;font-size:11px;font-weight:800}
.anaira-property-fields input,.anaira-property-fields select,.anaira-property-fields textarea{width:100%;min-width:0;box-sizing:border-box;padding:12px 13px;border:1px solid #dedfd5;border-radius:10px;outline:none;background:#fff;color:#20362d;font:500 12px Arial,sans-serif}
.anaira-property-fields input:focus,.anaira-property-fields select:focus,.anaira-property-fields textarea:focus{border-color:#bd9a52;box-shadow:0 0 0 3px #c7a15a20}
.anaira-property-full{grid-column:1/-1}
.anaira-property-fields textarea{resize:vertical}
.anaira-property-honeypot{position:absolute!important;left:-9999px!important;width:1px!important;height:1px!important;overflow:hidden!important}
.anaira-property-submit{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:23px;padding-top:18px;border-top:1px solid #e9e3d7}
.anaira-property-submit>span{display:flex;align-items:center;gap:6px;color:#66766b;font-size:10px}
.anaira-property-submit>span svg{color:#ad873d}
.anaira-property-submit button,.anaira-property-success button{display:inline-flex;align-items:center;justify-content:center;gap:9px;padding:13px 22px;border:0;border-radius:10px;background:linear-gradient(120deg,#d6b66b,#bd9644);color:#17372b;font-size:12px;font-weight:900;cursor:pointer}
.anaira-property-submit button:disabled{opacity:.6;cursor:wait}
.anaira-property-error{margin-top:15px;padding:12px;border:1px solid #efc4c4;border-radius:9px;background:#fff1f1;color:#a32929;font-size:12px}
.anaira-property-success{padding:55px 25px;text-align:center;color:#17372b}
.anaira-property-success>svg{color:#b18c42}
.anaira-property-success h3{font:700 27px Georgia,serif}
.anaira-property-success p{max-width:450px;margin:0 auto 22px;color:#68766e;font-size:13px;line-height:1.7}
@media(max-width:600px){
 .anaira-property-modal{padding:8px}
 .anaira-property-dialog{max-height:95vh;border-radius:16px}
 .anaira-property-header{padding:20px}
 .anaira-property-header h2{font-size:26px}
 .anaira-property-form{padding:18px}
 .anaira-property-fields{grid-template-columns:1fr;gap:13px}
 .anaira-property-full{grid-column:auto}
 .anaira-property-submit{align-items:stretch;flex-direction:column}
 .anaira-property-submit button{width:100%}
}

`}
</style>

 </main>
}

<style jsx>{`
.hotel-destination-overlay{display:flex;flex-direction:column;align-items:flex-start;gap:7px}
.hotel-destination-overlay strong{font-size:clamp(24px,3vw,42px);line-height:1.08}
.hotel-destination-overlay em,.hotel-destination-overlay small{display:none!important}
.hotel-pro-banner-content small,.hotel-pro-banner-content>span{display:none!important}
`}</style>
