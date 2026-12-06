'use client';
import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {useSearchParams} from 'next/navigation';
export default function ExperienceBookingPage(){
 const params=useSearchParams();
 const [property,setProperty]=useState(params.get('property')||'');
 const [booking,setBooking]=useState(params.get('booking_code')||'');
 const [phone,setPhone]=useState('');
 const [rows,setRows]=useState([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [provider,setProvider]=useState('razorpay');
 const [verified,setVerified]=useState(false);
 const load=useCallback(async()=>{
  if(!property.trim()||!booking.trim()||phone.replace(/\\D/g,'').length<10){setError('Property ID, room booking code and 10-digit mobile are required.');return;}
  setBusy(true);setError('');setNotice('');
  try{const r=await fetch('/api/public/hospitality/itineraries/status',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({restaurant_id:property.trim(),booking_code:booking.trim(),guest_phone:phone})});const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||'Unable to load experience bookings');setRows(d.requests||[]);setVerified(true);if(!(d.requests||[]).length)setNotice('No experience requests found for these booking details.');}
  catch(e){setError(e.message||'Unable to load bookings');}finally{setBusy(false);}
 },[property,booking,phone]);
 useEffect(()=>{const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.async=true;document.body.appendChild(script);return()=>{script.remove();};},[]);
 async function act(row,action){
  setBusy(true);setError('');setNotice('');
  try{
   const r=await fetch('/api/public/hospitality/itineraries/customer',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,restaurant_id:property,booking_code:booking,itinerary_booking_code:row.itinerary_booking_code,guest_phone:phone,provider})});
   const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||'Action failed');
   if(action==='pay'){
    if(d.provider==='razorpay'){
     if(!window.Razorpay)throw new Error('Payment checkout is still loading. Please try again.');
     const checkout=new window.Razorpay({key:d.provider_data.key_id,amount:d.provider_data.amount,currency:d.provider_data.currency,order_id:d.provider_data.order_id,name:'Anaira Experiences',description:`Experience ${row.itinerary_booking_code}`,handler:async response=>{
      try{const v=await fetch('/api/payments/razorpay/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({payment_intent_id:d.payment_intent_id,razorpay_order_id:response.razorpay_order_id,razorpay_payment_id:response.razorpay_payment_id,razorpay_signature:response.razorpay_signature})});const vd=await v.json();if(!v.ok||!vd.ok)throw new Error(vd.error||'Payment verification failed');await load();setNotice('Payment verified. Your experience booking is confirmed.');}catch(e){setError(e.message||'Payment verification failed');}
     },modal:{ondismiss:()=>setNotice('Payment window closed. You can resume payment from this page.')},notes:{experience_booking_code:row.itinerary_booking_code}});
     checkout.open();return;
    }
    setNotice('Payment intent created. Complete payment using the configured provider checkout.');
   }
   await load();setNotice(action==='accept'?'Quotation accepted. You can now proceed to payment.':action==='reject'?'Quotation rejected.':action==='cancel'?'Experience booking cancelled.':d.status==='confirmed'?'Your included experience is confirmed.':'Payment intent created. Complete payment using the configured provider checkout.');
  }catch(e){setError(e.message||'Action failed');}finally{setBusy(false);}
 }
 const money=(v,c='INR')=>new Intl.NumberFormat('en-IN',{style:'currency',currency:c,maximumFractionDigits:2}).format(Number(v||0));
 return <main className="min-h-screen bg-[#f4f7f4] px-4 py-8 text-slate-900">
  <div className="mx-auto max-w-4xl">
   <header className="mb-7 rounded-3xl bg-[#103b2d] p-7 text-white shadow-lg"><div className="text-xs font-semibold tracking-[.24em] text-amber-300">ANAIRA EXPERIENCES</div><h1 className="mt-2 text-3xl font-semibold">My experience bookings</h1><p className="mt-2 max-w-2xl text-sm text-white/75">View your property quotations, approve an experience and complete its payment independently from your room reservation.</p></header>
   <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-4 text-lg font-semibold">Find your experience booking</h2><div className="grid gap-3 md:grid-cols-3"><label className="text-sm font-medium">Property ID<input value={property} onChange={e=>setProperty(e.target.value)} className="mt-1 w-full rounded-xl border p-3 font-normal" placeholder="Property / restaurant UUID"/></label><label className="text-sm font-medium">Room booking code<input value={booking} onChange={e=>setBooking(e.target.value)} className="mt-1 w-full rounded-xl border p-3 font-normal" placeholder="Your room booking code"/></label><label className="text-sm font-medium">Guest mobile<input value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 w-full rounded-xl border p-3 font-normal" placeholder="10-digit mobile"/></label></div><button disabled={busy} onClick={load} className="mt-4 rounded-xl bg-[#14543e] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?'Please wait…':'Find my bookings'}</button></section>
   {error&&<div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
   {notice&&<div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
   {verified&&rows.map(row=><article key={row.id} className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-xs font-semibold tracking-wider text-emerald-700">EXPERIENCE BOOKING</div><h2 className="mt-1 text-xl font-semibold">{row.property_itineraries?.title||'Custom experience request'}</h2><p className="mt-1 text-sm text-slate-500">{row.itinerary_booking_code} · Room booking {row.booking_code}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase">{row.status?.replaceAll('_',' ')}</span></div>
    <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3"><div><span className="text-slate-500">Stay dates</span><p className="font-medium">{row.check_in} – {row.check_out}</p></div><div><span className="text-slate-500">Guests</span><p className="font-medium">{row.adults||0} adults · {row.children||0} children</p></div><div><span className="text-slate-500">Quotation</span><p className="font-semibold">{row.owner_quote==null?'Awaiting quote':money(row.owner_quote,row.price_currency)}</p></div></div>
    {row.owner_notes&&<p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{row.owner_notes}</p>}
    {row.quote_expires_at&&<p className="mt-2 text-xs text-slate-500">Quote valid until: {new Date(row.quote_expires_at).toLocaleString('en-IN')}</p>}
    {row.status==='quoted'&&<div className="mt-4 flex flex-wrap gap-2"><button disabled={busy} onClick={()=>act(row,'accept')} className="rounded-xl bg-[#14543e] px-4 py-2.5 text-sm font-semibold text-white">Accept quotation</button><button disabled={busy} onClick={()=>act(row,'reject')} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700">Reject</button></div>}
    {row.status==='approved'&&<div className="mt-4 flex flex-wrap items-center gap-2"><select value={provider} onChange={e=>setProvider(e.target.value)} className="rounded-xl border p-2.5 text-sm"><option value="razorpay">Razorpay</option><option value="manual">Manual / pay at property</option></select><button disabled={busy} onClick={()=>act(row,'pay')} className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950">Proceed to payment</button></div>}
    {row.status==='confirmed'&&<div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Payment confirmed · {row.paid_at?new Date(row.paid_at).toLocaleString('en-IN'):''}<button onClick={()=>window.print()} className="ml-3 rounded-lg border border-emerald-300 px-3 py-1.5 font-semibold">Print booking voucher</button></div>}
    {['pending','quoted','approved','payment_pending'].includes(row.status)&&<button disabled={busy} onClick={()=>act(row,'cancel')} className="mt-4 text-sm font-medium text-red-600 underline">Cancel experience request</button>}
   </article>)}
   <p className="mt-8 text-center text-xs text-slate-500">Keep your room booking code and registered mobile private. Room reservation status is managed separately by the property.</p>
  </div>
  <style jsx global>{`@media print{body{background:#fff!important}.min-h-screen{background:#fff!important;padding:0!important}button,header+section,.text-center{display:none!important}article{break-inside:avoid;border:1px solid #aaa!important;box-shadow:none!important}}`}</style>
 </main>;
}
