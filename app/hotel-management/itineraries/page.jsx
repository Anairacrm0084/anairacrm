'use client';

import {useEffect,useMemo,useRef,useState} from 'react';
import {supabase} from '../../../lib/supabase';
import {AppShell,Header,Section} from '../../components';
import {
  ImagePlus, UploadCloud, MapPin, CalendarDays, IndianRupee, Clock3,
  Plus, Trash2, Pencil, Eye, EyeOff, Sparkles, Mountain, Camera,
  CheckCircle2, AlertCircle, X, ChevronDown, ChevronUp, Save,
  ClipboardList, Users, MessageSquare, Loader2, ArrowUpRight
} from 'lucide-react';

const types=['hotel','camp','cottage','homestay','guest_house'];
const labels={hotel:'Hotel',camp:'Camp',cottage:'Cottage',homestay:'Homestay',guest_house:'Guest House'};
const blankDay=()=>({title:'New day experience',description:'',image_url:'',items:[{title:'Add an activity'}]});
const blankForm=(type='hotel')=>({title:'',summary:'',hospitality_type:type,duration_days:1,price_type:'per_person',base_price:0,status:'draft',cover_image_url:'',itinerary_days:[{title:'Arrival & check-in',description:'Welcome, settle in and get familiar with the property.',image_url:'',items:[{title:'Welcome and property orientation'}]}]});
const safeName=v=>String(v||'image').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(-90)||'image';

export default function PropertyItinerariesPage(){
 const [session,setSession]=useState(null),[restaurantId,setRestaurantId]=useState(''),[propertyTypes,setPropertyTypes]=useState(['hotel']);
 const [items,setItems]=useState([]),[requests,setRequests]=useState([]),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [editing,setEditing]=useState(null),[form,setForm]=useState(blankForm()),[requestEdit,setRequestEdit]=useState({});
 const [activeTab,setActiveTab]=useState('editor'),[expandedDays,setExpandedDays]=useState({});
 const coverInput=useRef(null),dayInputs=useRef({});

 async function load(rid,token){
  if(!rid||!token)return;
  const res=await fetch(`/api/public/hospitality/itineraries?restaurant_id=${encodeURIComponent(rid)}`,{headers:{authorization:`Bearer ${token}`},cache:'no-store'});
  const data=await res.json();if(!res.ok||!data.ok)throw new Error(data.error||'Unable to load itinerary manager.');
  setItems(data.itineraries||[]);setRequests(data.requests||[]);
 }
 useEffect(()=>{(async()=>{
  const {data}=await supabase.auth.getSession();
  if(!data.session){location.href='/login';return;}
  setSession(data.session);
  const profile=await supabase.from('anaira_my_profile').select('restaurant_id').eq('id',data.session.user.id).maybeSingle();
  const propertyParam=new URLSearchParams(window.location.search).get('property');
  const rid=propertyParam||profile.data?.restaurant_id;
  if(!rid){setError('No property is linked to this account.');return;}
  setRestaurantId(rid);
  const prop=await supabase.from('restaurants').select('hospitality_type,hospitality_types').eq('id',rid).maybeSingle();
  const available=(Array.isArray(prop.data?.hospitality_types)&&prop.data.hospitality_types.length?prop.data.hospitality_types:[prop.data?.hospitality_type||'hotel']).filter(x=>types.includes(x));
  const resolved=available.length?available:['hotel'];
  setPropertyTypes(resolved);setForm(blankForm(resolved[0]));
  try{await load(rid,data.session.access_token)}catch(e){setError(e.message)}
 })()},[]);

 const published=useMemo(()=>items.filter(x=>x.status==='published').length,[items]);
 const drafts=items.length-published;
 const pendingRequests=useMemo(()=>requests.filter(x=>['pending','quoted','approved','payment_pending'].includes(x.status)).length,[requests]);
 const fieldClass='it-field';

 function reset(){
  setEditing(null);setForm(blankForm(propertyTypes[0]||'hotel'));setExpandedDays({});
 }
 function patchForm(patch){setForm(prev=>({...prev,...patch}));}
 function patchDay(index,patch){setForm(prev=>({...prev,itinerary_days:prev.itinerary_days.map((day,i)=>i===index?{...day,...patch}:day)}));}
 function patchActivity(dayIndex,itemIndex,value){
  setForm(prev=>({...prev,itinerary_days:prev.itinerary_days.map((day,i)=>i!==dayIndex?day:{...day,items:(day.items||[]).map((item,j)=>j===itemIndex?{...(typeof item==='object'?item:{title:item}),title:value}:item)})}));
 }
 function addDay(){setForm(prev=>({...prev,duration_days:Math.max(Number(prev.duration_days)||1,prev.itinerary_days.length+1),itinerary_days:[...prev.itinerary_days,blankDay()]}));setExpandedDays(v=>({...v,[form.itinerary_days.length]:true}));}
 function removeDay(index){setForm(prev=>({...prev,itinerary_days:prev.itinerary_days.filter((_,i)=>i!==index),duration_days:Math.max(1,prev.itinerary_days.length-1)}));}
 function addActivity(dayIndex){setForm(prev=>({...prev,itinerary_days:prev.itinerary_days.map((d,i)=>i===dayIndex?{...d,items:[...(d.items||[]),{title:''}]}:d)}));}
 function removeActivity(dayIndex,itemIndex){setForm(prev=>({...prev,itinerary_days:prev.itinerary_days.map((d,i)=>i===dayIndex?{...d,items:(d.items||[]).filter((_,j)=>j!==itemIndex)}:d)}));}

 async function uploadImage(file,slot,dayIndex=null){
  if(!file||!restaurantId)return;
  if(!file.type?.startsWith('image/')){setError('Please select an image file (JPG, PNG, WEBP or AVIF).');return;}
  if(file.size>12*1024*1024){setError('Image must be 12 MB or smaller.');return;}
  setUploading(slot);setError('');setNotice('');
  try{
   const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
   const folder=dayIndex===null?'cover':`days/day-${dayIndex+1}`;
   const path=`${restaurantId}/hotel/itineraries/${folder}/${Date.now()}-${crypto.randomUUID()}-${safeName(file.name)}`;
   const {error:uploadError}=await supabase.storage.from('anaira-media').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});
   if(uploadError)throw uploadError;
   const url=supabase.storage.from('anaira-media').getPublicUrl(path).data.publicUrl;
   if(dayIndex===null)patchForm({cover_image_url:url});else patchDay(dayIndex,{image_url:url});
   setNotice('Image uploaded successfully.');
  }catch(e){setError(e.message||'Image upload failed.');}
  finally{setUploading('');if(slot==='cover'&&coverInput.current)coverInput.current.value='';if(dayIndex!==null&&dayInputs.current[dayIndex])dayInputs.current[dayIndex].value='';}
 }

 async function save(e){
  e.preventDefault();setBusy(true);setError('');setNotice('');
  try{
   const duration=Math.max(1,Math.min(30,Number(form.duration_days)||1));
   const days=form.itinerary_days.slice(0,duration).map(day=>({...day,items:(day.items||[]).filter(x=>String(typeof x==='object'?x.title:x).trim()).map(x=>typeof x==='string'?{title:x}:{title:String(x.title||'').trim()})}));
   const payload={...form,duration_days:duration,itinerary_days:days};
   const res=await fetch('/api/public/hospitality/itineraries',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${session.access_token}`},body:JSON.stringify({...payload,action:'save',id:editing||undefined,restaurant_id:restaurantId})});
   const data=await res.json();if(!res.ok||!data.ok)throw new Error(data.error||'Unable to save itinerary.');
   setNotice('Experience saved. Publish it when it is ready for guests.');reset();await load(restaurantId,session.access_token);setActiveTab('library');
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function remove(id){
  if(!confirm('Delete this itinerary permanently?'))return;
  setBusy(true);try{const res=await fetch('/api/public/hospitality/itineraries',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${session.access_token}`},body:JSON.stringify({action:'delete',id,restaurant_id:restaurantId})});const d=await res.json();if(!res.ok||!d.ok)throw new Error(d.error||'Delete failed');await load(restaurantId,session.access_token);setNotice('Itinerary deleted.');}catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function updateRequest(req,overrides={}){
  setBusy(true);try{const draft={...(requestEdit[req.id]||{}),...overrides};const res=await fetch('/api/public/hospitality/itineraries',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${session.access_token}`},body:JSON.stringify({action:'update_request',restaurant_id:restaurantId,id:req.id,status:draft.status||req.status,owner_quote:draft.quote??req.owner_quote??0,owner_notes:draft.notes??req.owner_notes??''})});const d=await res.json();if(!res.ok||!d.ok)throw new Error(d.error||'Unable to update request');await load(restaurantId,session.access_token);setNotice('Guest request updated.');}catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function recordOfflinePayment(req){
  const remaining=Math.max(0,Number(req.owner_quote||0)-Number(req.paid_amount||0));
  if(remaining<=0){setError('No balance is due for this experience.');return;}
  const amountRaw=window.prompt(`Remaining balance: ${currency(remaining)}\\nEnter amount received (₹):`,String(remaining));
  if(amountRaw===null)return;
  const amount=Number(amountRaw);
  if(!Number.isFinite(amount)||amount<=0){setError('Enter a valid received amount.');return;}
  const method=window.prompt('Payment method: cash / upi / bank_transfer / card / other','upi');
  if(!method)return;
  const reference=window.prompt('Transaction/reference number (optional):','')||'';
  setBusy(true);setError('');setNotice('');
  try{
   const res=await fetch('/api/public/hospitality/itineraries',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${session.access_token}`},body:JSON.stringify({action:'record_offline_payment',restaurant_id:restaurantId,id:req.id,amount,payment_method:method.trim().toLowerCase(),payment_reference:reference.trim()})});
   const data=await res.json();if(!res.ok||!data.ok)throw new Error(data.error||'Unable to record payment');
   await load(restaurantId,session.access_token);setNotice(data.fully_paid?'Payment recorded. Experience is now confirmed.':'Partial payment recorded. Remaining balance is still due.');
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 function printExperienceInvoice(req){
  const details=req.request_details||{};
  const experience=req.property_itineraries||{};
  const title=experience.title||details.experience_title||(req.request_type==='ready_made'?'Property experience':'Custom experience');
  const quoted=Number(req.owner_quote??req.price_breakdown?.total??details.estimated_experience_amount??0);
  const paid=Number(req.paid_amount||(req.paid_at?quoted:0));
  const balance=Math.max(0,quoted-paid);
  const tax=Number(req.price_breakdown?.tax||0);
  const subtotal=Math.max(0,quoted-tax);
  const invoiceNo=`EXP-${String(req.itinerary_booking_code||req.id).replace(/[^A-Za-z0-9-]/g,'').toUpperCase()}`;
  const safe=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=v=>`₹${Number(v||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  const w=window.open('','_blank','width=900,height=900');
  if(!w){setError('Please allow pop-ups to print the experience invoice.');return;}
  w.document.write(`<!doctype html><html><head><title>${safe(invoiceNo)}</title><meta charset="utf-8"><style>
   *{box-sizing:border-box}body{margin:0;background:#f3f4ef;color:#1d3026;font:14px Arial,sans-serif}.sheet{width:210mm;min-height:260mm;margin:18px auto;padding:18mm;background:#fff;box-shadow:0 8px 35px #0001}.top{background:#103b2d;color:#fff;padding:25px 28px;border-bottom:5px solid #c9a66a}.brand{font-size:11px;letter-spacing:3px;color:#e7c98d;font-weight:bold}.top h1{font:normal 30px Georgia,serif;margin:12px 0 5px}.top p{margin:0;color:#d9e2dc;font-size:11px}.meta{display:flex;justify-content:space-between;gap:20px;background:#f5f2e9;padding:17px 20px;margin:22px 0}.meta b{display:block;margin-top:6px}.muted{font-size:9px;letter-spacing:1.3px;color:#9b7b4c;text-transform:uppercase}.bill{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:20px 0 25px}.bill div{padding:14px;border:1px solid #e7e5dc;border-radius:8px}.bill b{display:block;margin-top:7px}.table{width:100%;border-collapse:collapse;margin-top:15px}.table th{background:#103b2d;color:#fff;text-align:left;padding:12px;font-size:10px;letter-spacing:1px}.table td{padding:15px 12px;border-bottom:1px solid #e9e7df}.right{text-align:right}.totals{width:58%;margin:20px 0 0 auto}.totals div{display:flex;justify-content:space-between;padding:8px 10px;border-bottom:1px solid #eee}.totals .grand{background:#f5f2e9;font-size:17px;font-weight:bold;color:#173b2c}.status{margin-top:18px;padding:12px 14px;background:#f6f8f4;border:1px solid #e0e8dd;border-radius:8px}.foot{margin-top:55px;border-top:1px solid #d9c9aa;padding-top:13px;color:#7c817b;font-size:10px;line-height:1.6}.print{display:block;margin:15px auto;padding:10px 18px;background:#173b2c;color:#fff;border:0;border-radius:7px}@media print{body{background:#fff}.sheet{margin:0;width:auto;min-height:0;box-shadow:none;padding:12mm}.print{display:none}@page{size:A4;margin:0}}
  </style></head><body><main class="sheet"><header class="top"><div class="brand">ANAIRA · HOSPITALITY</div><h1>Experience Invoice</h1><p>Guest experience booking and payment statement</p></header>
  <section class="meta"><div><span class="muted">Invoice reference</span><b>${safe(invoiceNo)}</b></div><div><span class="muted">Issue date</span><b>${safe(new Date().toLocaleDateString('en-IN'))}</b></div><div><span class="muted">Experience status</span><b>${safe(req.status)}</b></div></section>
  <section class="bill"><div><span class="muted">Bill to</span><b>${safe(req.guest_name||'Guest')}</b><p>${safe(req.guest_phone||'')}</p><p>${safe(req.guest_email||'')}</p></div><div><span class="muted">Booking details</span><b>Stay reference: ${safe(req.booking_code)}</b><p>Experience reference: ${safe(req.itinerary_booking_code)}</p><p>${safe(req.check_in)} to ${safe(req.check_out)}</p><p>${safe(req.adults||0)} adults · ${safe(req.children||0)} children</p></div></section>
  <table class="table"><thead><tr><th>DESCRIPTION</th><th class="right">AMOUNT (INR)</th></tr></thead><tbody><tr><td><b>${safe(title)}</b><br><small>${safe(req.request_type==='ready_made'?'Selected property experience':'Custom experience request')}</small></td><td class="right">${money(subtotal)}</td></tr>${tax?`<tr><td>Tax</td><td class="right">${money(tax)}</td></tr>`:''}</tbody></table>
  <section class="totals"><div><span>Invoice total</span><b>${money(quoted)}</b></div><div><span>Amount received</span><b>${money(paid)}</b></div><div class="grand"><span>Balance due</span><b>${money(balance)}</b></div></section>
  <div class="status"><b>Payment status:</b> ${safe(req.paid_at?'Paid':req.status==='payment_pending'?'Payment pending':quoted>0?'Awaiting payment':'No payment collected')} &nbsp; | &nbsp; <b>Payment date:</b> ${safe(req.paid_at?new Date(req.paid_at).toLocaleString('en-IN'):'—')}</div>
  <footer class="foot">This document is generated from the property experience booking record. It is a payment statement/proforma until payment is received and the property issues any applicable statutory tax invoice. Please retain this document for your records.</footer></main><button class="print" onclick="window.print()">Print / Save PDF</button></body></html>`);
  w.document.close();
 }
 function editItem(x){
  setEditing(x.id);
  setForm({title:x.title,summary:x.summary||'',hospitality_type:x.hospitality_type,duration_days:x.duration_days,price_type:x.price_type,base_price:x.base_price,status:x.status,cover_image_url:x.cover_image_url||'',itinerary_days:Array.isArray(x.itinerary_days)&&x.itinerary_days.length?x.itinerary_days:[blankDay()]});
  setActiveTab('editor');setExpandedDays({});
 }
 const currency=v=>`₹${Number(v||0).toLocaleString('en-IN')}`;
 const statusClass=s=>s==='published'?'published':s==='draft'?'draft':'inactive';

 return <AppShell active="/hotel-management">
  <div className="it-page">
   <div className="it-hero">
    <div className="it-hero-copy">
     <div className="it-kicker"><Sparkles size={14}/> PROPERTY EXPERIENCES STUDIO</div>
     <h1>Experiences that guests <em>remember.</em></h1>
     <p>Build beautiful day-wise journeys, add destination photography and publish ready-made experiences with your stay.</p>
     <div className="it-hero-actions">
      <button type="button" className="it-btn it-btn-light" onClick={()=>{reset();setActiveTab('editor')}}><Plus size={16}/> Create experience</button>
      <a className="it-btn it-btn-ghost" href="/hotel-management">Back to PMS <ArrowUpRight size={15}/></a>
     </div>
    </div>
    <div className="it-hero-art">
     <div className="it-orbit it-orbit-one"/><div className="it-orbit it-orbit-two"/>
     <div className="it-photo-stack">
      <div className="it-photo-main"><Mountain size={52}/><span>YOUR NEXT GREAT STORY</span></div>
      <div className="it-photo-small"><Camera size={22}/></div>
     </div>
     <div className="it-floating-chip"><MapPin size={13}/> Curated journeys</div>
    </div>
   </div>

   {error&&<div className="it-alert it-alert-error"><AlertCircle size={17}/><span>{error}</span><button onClick={()=>setError('')}><X size={15}/></button></div>}
   {notice&&<div className="it-alert it-alert-success"><CheckCircle2 size={17}/><span>{notice}</span><button onClick={()=>setNotice('')}><X size={15}/></button></div>}

   <div className="it-stats">
    <div className="it-stat"><span className="it-stat-icon"><ClipboardList size={18}/></span><div><small>Total experiences</small><b>{items.length}</b></div></div>
    <div className="it-stat"><span className="it-stat-icon green"><Eye size={18}/></span><div><small>Published</small><b>{published}</b></div></div>
    <div className="it-stat"><span className="it-stat-icon amber"><Pencil size={18}/></span><div><small>Draft / inactive</small><b>{drafts}</b></div></div>
    <div className="it-stat"><span className="it-stat-icon blue"><MessageSquare size={18}/></span><div><small>Guest requests pending</small><b>{pendingRequests}</b></div></div>
   </div>

   <div className="it-tabs">
    <button className={activeTab==='editor'?'active':''} onClick={()=>setActiveTab('editor')}><Plus size={15}/>{editing?'Edit experience':'Experience builder'}</button>
    <button className={activeTab==='library'?'active':''} onClick={()=>setActiveTab('library')}><ClipboardList size={15}/>Experience library <span>{items.length}</span></button>
    <button className={activeTab==='requests'?'active':''} onClick={()=>setActiveTab('requests')}><Users size={15}/>Guest requests <span>{requests.length}</span></button>
   </div>

   {activeTab==='editor'&&<form onSubmit={save} className="it-builder">
    <div className="it-builder-main">
     <section className="it-panel">
      <div className="it-panel-head"><div><span className="it-step">01</span><div><h2>Experience overview</h2><p>Give this journey a name and a strong first impression.</p></div></div><span className={`it-status ${statusClass(form.status)}`}>{form.status}</span></div>
      <div className="it-form-grid">
       <label className="it-wide">Experience title<input className={fieldClass} required value={form.title} onChange={e=>patchForm({title:e.target.value})} placeholder="e.g. 3 Days in the Kullu Valley"/></label>
       <label>Property category<select className={fieldClass} value={form.hospitality_type} onChange={e=>patchForm({hospitality_type:e.target.value})}>{propertyTypes.map(x=><option key={x} value={x}>{labels[x]||x}</option>)}</select></label>
       <label>Duration in days<input className={fieldClass} type="number" min="1" max="30" value={form.duration_days} onChange={e=>patchForm({duration_days:Math.max(1,Number(e.target.value)||1)})}/></label>
       <label className="it-wide">Short description<textarea className={fieldClass} rows={3} maxLength={1200} value={form.summary} onChange={e=>patchForm({summary:e.target.value})} placeholder="Describe the mood, highlights and what guests can expect…"/></label>
      </div>
      <div className="it-cover-upload">
       <div className="it-cover-preview" style={form.cover_image_url?{backgroundImage:`linear-gradient(180deg,transparent,rgba(0,0,0,.3)),url("${form.cover_image_url}")`}:{}}>
        {!form.cover_image_url&&<><ImagePlus size={30}/><b>Experience cover image</b><span>Wide landscape photo recommended · JPG, PNG, WEBP, AVIF</span></>}
        {form.cover_image_url&&<span className="it-cover-label"><CheckCircle2 size={14}/> Cover image selected</span>}
       </div>
       <div className="it-cover-tools">
        <div><b>Make the first impression visual</b><p>Upload a destination, camp, activity or property photo. It will appear with this experience.</p></div>
        <input ref={coverInput} hidden type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>uploadImage(e.target.files?.[0],'cover')}/>
        <button type="button" className="it-btn it-btn-outline" onClick={()=>coverInput.current?.click()} disabled={uploading==='cover'}>{uploading==='cover'?<Loader2 className="spin" size={16}/>:<UploadCloud size={16}/>} {uploading==='cover'?'Uploading…':form.cover_image_url?'Replace cover':'Upload cover'}</button>
        {form.cover_image_url&&<button type="button" className="it-text-btn danger" onClick={()=>patchForm({cover_image_url:''})}>Remove image</button>}
       </div>
      </div>
     </section>

     <section className="it-panel">
      <div className="it-panel-head"><div><span className="it-step">02</span><div><h2>Build the day-wise journey</h2><p>Add places, activities and a photo for each day.</p></div></div><button type="button" className="it-btn it-btn-outline it-btn-sm" onClick={addDay}><Plus size={15}/> Add day</button></div>
      <div className="it-days">
       {form.itinerary_days.map((day,index)=><article className="it-day-card" key={index}>
        <div className="it-day-top">
         <button type="button" className="it-day-toggle" onClick={()=>setExpandedDays(v=>({...v,[index]:!v[index]}))}><span className="it-day-number">DAY {String(index+1).padStart(2,'0')}</span><span className="it-day-heading">{day.title||'Untitled day'}</span>{expandedDays[index]===false?<ChevronDown size={18}/>:<ChevronUp size={18}/>}</button>
         <button type="button" className="it-icon-btn danger" title="Remove day" onClick={()=>removeDay(index)} disabled={form.itinerary_days.length===1}><Trash2 size={15}/></button>
        </div>
        {expandedDays[index]!==false&&<div className="it-day-content">
         <div className="it-day-fields">
          <label>Day title<input className={fieldClass} value={day.title||''} onChange={e=>patchDay(index,{title:e.target.value})} placeholder="e.g. Riverside trails & local food"/></label>
          <label>Day description<textarea className={fieldClass} rows={2} value={day.description||''} onChange={e=>patchDay(index,{description:e.target.value})} placeholder="A short note about the day's experience…"/></label>
         </div>
         <div className="it-day-media-row">
          <div className="it-day-image" style={day.image_url?{backgroundImage:`url("${day.image_url}")`}:{}}>{!day.image_url&&<ImagePlus size={22}/>}</div>
          <div className="it-day-media-info"><b>Day {index+1} photo</b><small>Show guests what this day looks like.</small><input ref={el=>dayInputs.current[index]=el} hidden type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>uploadImage(e.target.files?.[0],`day-${index}`,index)}/><div className="it-inline-actions"><button type="button" className="it-text-btn" onClick={()=>dayInputs.current[index]?.click()} disabled={uploading===`day-${index}`}><UploadCloud size={14}/>{uploading===`day-${index}`?'Uploading…':day.image_url?'Replace photo':'Upload photo'}</button>{day.image_url&&<button type="button" className="it-text-btn danger" onClick={()=>patchDay(index,{image_url:''})}>Remove</button>}</div></div>
         </div>
         <div className="it-activities"><div className="it-activities-head"><b>Activities & stops</b><button type="button" className="it-text-btn" onClick={()=>addActivity(index)}><Plus size={14}/> Add activity</button></div>
          {(day.items||[]).map((activity,j)=><div className="it-activity-row" key={j}><span className="it-activity-dot"/><input className={fieldClass} value={typeof activity==='string'?activity:activity.title||''} onChange={e=>patchActivity(index,j,e.target.value)} placeholder="Activity, place or experience"/><button type="button" className="it-icon-btn danger" onClick={()=>removeActivity(index,j)} title="Remove activity"><X size={15}/></button></div>)}
         </div>
        </div>}
       </article>)}
      </div>
     </section>
    </div>

    <aside className="it-builder-side">
     <section className="it-panel it-sticky">
      <div className="it-panel-head compact"><div><span className="it-step">03</span><div><h2>Pricing & publishing</h2><p>Set how guests see this experience.</p></div></div></div>
      <label>Price basis<select className={fieldClass} value={form.price_type} onChange={e=>patchForm({price_type:e.target.value})}><option value="per_person">Per person</option><option value="per_booking">Per booking</option><option value="included">Included in stay</option></select></label>
      <label>Base price (₹)<div className="it-price-input"><IndianRupee size={16}/><input type="number" min="0" className={fieldClass} value={form.base_price} onChange={e=>patchForm({base_price:e.target.value})}/></div></label>
      <label>Publication status<select className={fieldClass} value={form.status} onChange={e=>patchForm({status:e.target.value})}><option value="draft">Draft — not visible to guests</option><option value="published">Published — visible in checkout</option><option value="inactive">Inactive — temporarily hidden</option></select></label>
      <div className="it-publish-note"><Sparkles size={16}/><span>Only <b>published</b> experiences are shown to guests after they select their stay.</span></div>
      <button className="it-btn it-btn-primary it-save-btn" disabled={busy||!!uploading||!form.title.trim()}>{busy?<Loader2 className="spin" size={17}/>:<Save size={17}/>} {busy?'Saving experience…':editing?'Save changes':'Save experience'}</button>
      <button type="button" className="it-btn it-btn-quiet" onClick={reset} disabled={busy}>Clear form</button>
      {editing&&<button type="button" className="it-text-btn danger centered" onClick={reset}>Cancel editing</button>}
     </section>
     <div className="it-preview-hint"><Eye size={17}/><div><b>Guest experience preview</b><p>Your published plan appears during checkout after the guest selects a room or unit.</p></div></div>
    </aside>
   </form>}

   {activeTab==='library'&&<section className="it-library">
    <div className="it-library-head"><div><h2>Your experience library</h2><p>Manage, edit and publish experiences for this property.</p></div><button className="it-btn it-btn-primary" onClick={()=>{reset();setActiveTab('editor')}}><Plus size={16}/> New experience</button></div>
    {items.length===0?<div className="it-empty"><div><Mountain size={32}/></div><h3>Your first experience starts here</h3><p>Create a day-wise plan, upload a cover photo and publish it for your guests.</p><button className="it-btn it-btn-primary" onClick={()=>setActiveTab('editor')}><Plus size={16}/> Create experience</button></div>:
     <div className="it-card-grid">{items.map(x=><article className="it-experience-card" key={x.id}>
      <div className="it-card-image" style={x.cover_image_url?{backgroundImage:`linear-gradient(180deg,transparent,rgba(10,20,15,.5)),url("${x.cover_image_url}")`}:{}}>{!x.cover_image_url&&<Mountain size={32}/>}<span className={`it-status ${statusClass(x.status)}`}>{x.status}</span><span className="it-card-days"><CalendarDays size={13}/>{x.duration_days} days</span></div>
      <div className="it-card-body"><small className="it-card-type">{labels[x.hospitality_type]||x.hospitality_type}</small><h3>{x.title}</h3><p>{x.summary||'No description added yet.'}</p><div className="it-card-meta"><span><Clock3 size={14}/>{x.duration_days} day plan</span><b>{x.price_type==='included'?'Included':currency(x.base_price)}</b></div>
       <div className="it-card-actions"><button className="it-btn it-btn-outline" onClick={()=>editItem(x)}><Pencil size={14}/> Edit</button><button className="it-icon-btn danger" onClick={()=>remove(x.id)} disabled={busy} title="Delete"><Trash2 size={15}/></button></div>
      </div>
     </article>)}</div>}
   </section>}

   {activeTab==='requests'&&<section className="it-requests">
    <div className="it-library-head"><div><h2>Guest experience requests</h2><p>Review guest requests, send a quotation and track payment-backed confirmations.</p></div><span className="it-request-count">{requests.length} total</span></div>
    {requests.length===0?<div className="it-empty"><div><MessageSquare size={30}/></div><h3>No guest requests yet</h3><p>Requests from guests who booked a stay will appear here.</p></div>:
     requests.map(req=><article className="it-request-card" key={req.id}>
      <div className="it-request-top"><div><span className={`it-status ${statusClass(req.status==='pending'?'draft':req.status==='quoted'?'published':'inactive')}`}>{req.status}</span><h3>{req.guest_name||'Guest'} <small>· {req.booking_code}</small></h3><p>{req.request_type==='ready_made'?'Ready-made experience':'Custom experience request'} · {req.check_in} to {req.check_out}</p></div><div className="it-guest-pax"><Users size={15}/>{req.adults} adults · {req.children} children</div></div>
      <div className="it-request-details"><b>{req.property_itineraries?.title||req.request_details?.experience_title||(req.request_type==='ready_made'?'Selected experience':'Guest preferences')}</b><pre>{JSON.stringify(req.request_details,null,2)}</pre></div><div className="it-request-payment"><div><small>EXPERIENCE AMOUNT</small><b>{currency(req.owner_quote??req.price_breakdown?.total??req.request_details?.estimated_experience_amount??0)}</b></div><div><small>AMOUNT PAID</small><b>{currency(req.paid_amount||(req.paid_at?(req.owner_quote??req.price_breakdown?.total??0):0))}</b></div><div><small>BALANCE DUE</small><b>{currency(req.paid_at?0:(req.owner_quote??req.price_breakdown?.total??req.request_details?.estimated_experience_amount??0))}</b></div><div><small>PAYMENT STATUS</small><b>{req.paid_at?'Paid':Number(req.paid_amount||0)>0?'Partially paid':req.status==='payment_pending'?'Payment pending':'Not paid'}</b></div></div>
      <div className="it-workflow-hint"><b>Next action:</b> {req.status==='pending'?'Enter the quotation and save it.':req.status==='quoted'?'Approve the experience and request payment.':req.status==='approved'?'Request payment or record an offline collection.':req.status==='payment_pending'?'Record the received offline amount; online gateway payment confirms through its payment callback.':req.status==='confirmed'?'Experience confirmed and paid.':`Request ${req.status}.`}</div><div className="it-request-form"><label>Quotation (₹)<input className={fieldClass} type="number" min="0" value={requestEdit[req.id]?.quote??req.owner_quote??''} onChange={e=>setRequestEdit(v=>({...v,[req.id]:{...v[req.id],quote:e.target.value}}))}/></label><label>Request status<select className={fieldClass} value={requestEdit[req.id]?.status||req.status} onChange={e=>setRequestEdit(v=>({...v,[req.id]:{...v[req.id],status:e.target.value}}))}><option value="pending">Pending</option><option value="quoted">Quoted</option><option value="approved">Approved</option><option value="payment_pending">Payment pending</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option></select></label><label className="it-notes">Owner notes<input className={fieldClass} value={requestEdit[req.id]?.notes??req.owner_notes??''} onChange={e=>setRequestEdit(v=>({...v,[req.id]:{...v[req.id],notes:e.target.value}}))} placeholder="Add a note for your team…"/></label><div className="it-request-meta"><small>Experience ID: {req.itinerary_booking_code||'Pending'} · Payment: {req.paid_at?'Paid':req.status==='payment_pending'?'Pending':'Not collected'}</small>{req.price_breakdown?.total!=null&&<small>Calculated quote: {currency(req.price_breakdown.total)}</small>}</div><div className="it-request-actions"><button className="it-btn it-btn-outline" type="button" onClick={()=>printExperienceInvoice(req)}><ClipboardList size={15}/> Print experience invoice</button>{!['confirmed','rejected','cancelled','expired'].includes(req.status)&&<button className="it-btn it-btn-primary" type="button" onClick={()=>updateRequest(req)} disabled={busy}><Save size={15}/> Save response</button>}{['quoted','approved'].includes(req.status)&&<button className="it-btn it-btn-primary" type="button" onClick={()=>updateRequest(req,{status:'payment_pending'})} disabled={busy}>Approve &amp; request payment</button>}{['approved','payment_pending'].includes(req.status)&&!req.paid_at&&<button className="it-btn it-btn-primary" type="button" onClick={()=>recordOfflinePayment(req)} disabled={busy}>Record payment</button>}</div></div>
     </article>)}
   </section>}
  </div>

  <style jsx>{`
   .it-page{--forest:#17372b;--forest2:#244b3a;--gold:#c9a66a;--ink:#1e2a23;--muted:#738078;--line:#e6ebe6;--soft:#f5f7f3;color:var(--ink);display:grid;gap:22px;padding-bottom:36px}
   .it-hero{position:relative;overflow:hidden;min-height:250px;border-radius:24px;background:radial-gradient(circle at 78% 22%,rgba(207,177,118,.24),transparent 25%),linear-gradient(120deg,#102a21 0%,#1e4433 58%,#315843 100%);color:#fff;padding:34px 42px;display:flex;align-items:center;justify-content:space-between;gap:25px}
   .it-hero-copy{max-width:620px;position:relative;z-index:2}.it-kicker{display:flex;align-items:center;gap:8px;color:#dfc38d;font-size:10px;font-weight:800;letter-spacing:2px}.it-hero h1{font-size:clamp(27px,3vw,42px);line-height:1.08;letter-spacing:-1.5px;margin:16px 0 10px;font-weight:800}.it-hero h1 em{font-family:Georgia,serif;font-weight:500;color:#dfc38d}.it-hero p{max-width:510px;color:#d1ddd4;font-size:14px;line-height:1.65;margin:0}.it-hero-actions{display:flex;gap:10px;margin-top:23px;flex-wrap:wrap}
   .it-hero-art{width:300px;height:190px;position:relative;flex-shrink:0}.it-orbit{position:absolute;border:1px solid rgba(223,195,141,.24);border-radius:50%;transform:rotate(-25deg)}.it-orbit-one{width:290px;height:150px;top:12px;left:0}.it-orbit-two{width:230px;height:120px;top:28px;left:30px}.it-photo-stack{position:absolute;top:8px;left:75px;width:150px;height:160px;transform:rotate(6deg)}.it-photo-main{width:145px;height:155px;border:5px solid rgba(255,255,255,.9);border-radius:15px;background:linear-gradient(145deg,#8da58c,#365947 60%,#c49d63);box-shadow:0 18px 35px #0b211a66;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;color:#f7f2e5}.it-photo-main span{font-size:8px;letter-spacing:1.3px;font-weight:800}.it-photo-small{position:absolute;right:-35px;bottom:8px;width:58px;height:58px;border:4px solid #fff;border-radius:12px;background:#d4b981;color:#244632;display:grid;place-items:center;transform:rotate(-13deg)}.it-floating-chip{position:absolute;bottom:5px;left:10px;border:1px solid #ffffff35;background:#ffffff17;backdrop-filter:blur(10px);border-radius:30px;padding:8px 12px;display:flex;align-items:center;gap:7px;font-size:10px;font-weight:700;color:#f3e8d2}
   .it-btn{border:0;border-radius:11px;padding:10px 14px;display:inline-flex;align-items:center;justify-content:center;gap:8px;font-size:12px;font-weight:750;text-decoration:none;cursor:pointer;transition:.18s ease;white-space:nowrap}.it-btn:disabled{opacity:.55;cursor:not-allowed}.it-btn-light{background:#fff;color:#19382b}.it-btn-ghost{color:#fff;background:#ffffff12;border:1px solid #ffffff38}.it-btn-primary{background:var(--forest);color:#fff}.it-btn-primary:hover{background:#28543f;transform:translateY(-1px)}.it-btn-outline{background:#fff;color:#244533;border:1px solid #dce5dc}.it-btn-outline:hover{background:#f4f7f2}.it-btn-quiet{background:#f2f5f1;color:#526258;width:100%;margin-top:8px}.it-btn-sm{padding:8px 11px}
   .it-alert{border-radius:12px;padding:11px 14px;display:flex;align-items:center;gap:9px;font-size:12px}.it-alert button{margin-left:auto;background:transparent;border:0;cursor:pointer}.it-alert-error{background:#fff0ed;color:#a33b2e;border:1px solid #f5d2cb}.it-alert-success{background:#edf8ef;color:#24633b;border:1px solid #cfe8d4}
   .it-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.it-stat{background:#fff;border:1px solid var(--line);border-radius:16px;padding:15px;display:flex;align-items:center;gap:12px;box-shadow:0 3px 12px #1b352308}.it-stat-icon{width:40px;height:40px;border-radius:12px;background:#f1f3ed;color:#50644f;display:grid;place-items:center}.it-stat-icon.green{background:#e9f5eb;color:#2f7b49}.it-stat-icon.amber{background:#fbf2e2;color:#a77935}.it-stat-icon.blue{background:#eaf1f7;color:#4d6f91}.it-stat small{display:block;color:var(--muted);font-size:10px;font-weight:650}.it-stat b{font-size:22px;line-height:1.35}
   .it-tabs{display:flex;gap:5px;padding:5px;border:1px solid var(--line);background:#fff;border-radius:13px;width:max-content;max-width:100%;overflow:auto}.it-tabs button{border:0;background:transparent;border-radius:9px;padding:10px 13px;display:flex;align-items:center;gap:7px;color:#65736a;font-size:11px;font-weight:750;white-space:nowrap;cursor:pointer}.it-tabs button.active{background:#eaf1e9;color:#1f4933}.it-tabs button span{font-size:9px;border-radius:20px;background:#e8ece7;padding:2px 6px}
   .it-builder{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px;align-items:start}.it-builder-main{display:grid;gap:18px}.it-panel{background:#fff;border:1px solid var(--line);border-radius:18px;padding:21px;box-shadow:0 4px 15px #1a352607}.it-panel-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:20px}.it-panel-head>div{display:flex;gap:12px;align-items:flex-start}.it-panel-head h2{font-size:15px;margin:0 0 4px;font-weight:800}.it-panel-head p{font-size:11px;color:var(--muted);margin:0;line-height:1.5}.it-panel-head.compact{margin-bottom:18px}.it-step{width:34px;height:34px;border-radius:11px;background:#edf2eb;color:#31573c;display:grid;place-items:center;font-size:10px;font-weight:900;flex-shrink:0}.it-status{display:inline-flex;align-items:center;border-radius:20px;padding:5px 9px;font-size:9px;text-transform:uppercase;letter-spacing:.6px;font-weight:850}.it-status.published{background:#e9f6eb;color:#2e7945}.it-status.draft{background:#fbf1df;color:#99712e}.it-status.inactive{background:#eef0ee;color:#66716a}
   .it-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.it-form-grid label,.it-builder-side label,.it-day-fields label,.it-request-form label{display:grid;gap:7px;font-size:11px;font-weight:750;color:#4a5a4e}.it-wide{grid-column:1/-1}.it-field{width:100%;min-width:0;border:1px solid #dfe6df;border-radius:10px;padding:11px 12px;background:#fbfcfa;color:#1e2a23;font-size:12px;font-weight:500;font-family:inherit;outline:none;transition:.18s}.it-field:focus{border-color:#73977c;box-shadow:0 0 0 3px #eaf2e9}.it-field::placeholder{color:#a3ada4}
   .it-cover-upload{margin-top:17px;border:1px dashed #cbd8ca;border-radius:14px;overflow:hidden;background:#fafcf9}.it-cover-preview{height:180px;background-color:#edf2eb;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:7px;color:#708272}.it-cover-preview b{font-size:12px;color:#526655}.it-cover-preview>span:not(.it-cover-label){font-size:10px}.it-cover-label{align-self:flex-start;margin: auto 0 12px 14px;background:#143c2bdb;color:#fff;border-radius:20px;padding:6px 9px;display:flex;align-items:center;gap:5px;font-size:10px}.it-cover-tools{padding:13px 15px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}.it-cover-tools>div{flex:1;min-width:180px}.it-cover-tools b{font-size:11px}.it-cover-tools p{margin:4px 0 0;color:var(--muted);font-size:10px;line-height:1.45}
   .it-days{display:grid;gap:10px}.it-day-card{border:1px solid #e4eae3;border-radius:13px;overflow:hidden;background:#fff}.it-day-top{display:flex;align-items:center;gap:8px;padding:11px 13px;background:#fafcf9}.it-day-toggle{flex:1;display:flex;align-items:center;gap:11px;border:0;background:transparent;text-align:left;cursor:pointer;color:#34483a;min-width:0}.it-day-number{font-size:9px;letter-spacing:1px;color:#98763f;font-weight:900;white-space:nowrap}.it-day-heading{font-size:12px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.it-icon-btn{width:32px;height:32px;border-radius:9px;border:1px solid #e1e7e0;background:#fff;display:grid;place-items:center;color:#607064;cursor:pointer}.it-icon-btn.danger{color:#a15b51}.it-icon-btn:disabled{opacity:.35;cursor:not-allowed}.it-day-content{padding:15px;display:grid;gap:14px;border-top:1px solid #edf0ec}.it-day-fields{display:grid;gap:11px}.it-day-media-row{display:flex;align-items:center;gap:12px;border:1px solid #edf0ec;border-radius:11px;padding:9px}.it-day-image{width:90px;height:64px;flex-shrink:0;border-radius:8px;background:#edf2eb;background-size:cover;background-position:center;display:grid;place-items:center;color:#849487}.it-day-media-info{display:grid;gap:5px}.it-day-media-info b{font-size:10px}.it-day-media-info small{font-size:10px;color:var(--muted)}.it-inline-actions{display:flex;gap:13px}.it-text-btn{border:0;background:transparent;padding:3px 0;display:inline-flex;align-items:center;gap:5px;color:#315c40;font-size:10px;font-weight:800;cursor:pointer}.it-text-btn:disabled{opacity:.5;cursor:wait}.it-text-btn.danger{color:#a65b51}.it-text-btn.centered{justify-content:center;width:100%;margin-top:10px}.it-activities{display:grid;gap:8px}.it-activities-head{display:flex;align-items:center;justify-content:space-between}.it-activities-head b{font-size:10px}.it-activity-row{display:flex;align-items:center;gap:8px}.it-activity-dot{width:7px;height:7px;border-radius:50%;background:#c8a66d;flex-shrink:0}.it-activity-row .it-field{flex:1}
   .it-builder-side{display:grid;gap:13px}.it-sticky{position:sticky;top:18px}.it-builder-side label{margin-bottom:13px}.it-price-input{position:relative}.it-price-input>svg{position:absolute;left:11px;top:12px;color:#87958a}.it-price-input .it-field{padding-left:31px}.it-publish-note{display:flex;gap:9px;padding:11px;border-radius:11px;background:#f6f3e9;color:#80663a;font-size:10px;line-height:1.5;margin:3px 0 14px}.it-publish-note svg{flex-shrink:0}.it-save-btn{width:100%;padding:13px}.it-preview-hint{border:1px solid #e6ebe4;background:#f6f9f4;border-radius:13px;padding:13px;display:flex;gap:10px;color:#47634b}.it-preview-hint b{font-size:11px}.it-preview-hint p{font-size:10px;color:#748276;line-height:1.5;margin:4px 0 0}
   .it-library,.it-requests{display:grid;gap:17px}.it-library-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.it-library-head h2{font-size:17px;margin:0 0 4px}.it-library-head p{font-size:11px;color:var(--muted);margin:0}.it-card-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.it-experience-card{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 4px 16px #1c352609}.it-card-image{height:155px;background:linear-gradient(135deg,#d9e3d5,#8ba18d);background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;color:#fff;position:relative}.it-card-image>.it-status{position:absolute;top:10px;left:10px}.it-card-days{position:absolute;right:10px;bottom:10px;background:#122e24cc;color:#fff;border-radius:20px;padding:6px 9px;font-size:9px;display:flex;align-items:center;gap:5px}.it-card-body{padding:14px}.it-card-type{color:#9a7843;text-transform:uppercase;letter-spacing:1px;font-size:8px;font-weight:900}.it-card-body h3{font-size:14px;margin:6px 0;line-height:1.3}.it-card-body>p{font-size:10px;color:var(--muted);line-height:1.5;min-height:31px;margin:0}.it-card-meta{display:flex;align-items:center;justify-content:space-between;border-top:1px solid #edf0ec;margin-top:12px;padding-top:10px;font-size:10px}.it-card-meta span{display:flex;align-items:center;gap:5px;color:#778379}.it-card-meta b{color:#284a35}.it-card-actions{display:flex;justify-content:space-between;align-items:center;margin-top:12px}.it-empty{border:1px dashed #d7e0d5;border-radius:18px;padding:45px 20px;text-align:center;background:#fafcf9}.it-empty>div{width:58px;height:58px;border-radius:17px;background:#edf3eb;color:#45674b;display:grid;place-items:center;margin:0 auto 12px}.it-empty h3{font-size:15px;margin:0 0 6px}.it-empty p{font-size:11px;color:var(--muted);margin:0 auto 15px;max-width:400px;line-height:1.6}
   .it-request-count{border-radius:20px;padding:7px 11px;background:#edf3eb;color:#31573c;font-size:10px;font-weight:800}.it-request-card{background:#fff;border:1px solid var(--line);border-radius:15px;padding:17px;display:grid;gap:14px}.it-request-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.it-request-top h3{font-size:14px;margin:8px 0 4px}.it-request-top h3 small{font-size:10px;color:#849087;font-weight:600}.it-request-top p{font-size:10px;color:var(--muted);margin:0}.it-guest-pax{font-size:10px;color:#68766b;display:flex;align-items:center;gap:6px;white-space:nowrap}.it-request-details{background:#f7f9f6;border-radius:10px;padding:12px}.it-request-details b{font-size:10px}.it-request-details pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:10px;color:#68766b;margin:7px 0 0}.it-workflow-hint{padding:10px 12px;margin-top:10px;border-radius:9px;background:#fff9ec;border:1px solid #efe1c3;color:#70572e;font-size:11px;line-height:1.5}.it-request-payment{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding:12px;background:#f7f9f6;border:1px solid #e8ede7;border-radius:11px}.it-request-payment>div{display:grid;gap:5px}.it-request-payment small{font-size:8px;letter-spacing:1px;color:#8a795e;font-weight:800}.it-request-payment b{font-size:12px;color:#244b36}.it-request-actions{display:flex;gap:9px;justify-content:flex-end;flex-wrap:wrap}.it-request-form{display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end}.it-request-form label{font-size:10px}.it-request-form .it-notes{grid-column:1/3}.spin{animation:itspin 1s linear infinite}@keyframes itspin{to{transform:rotate(360deg)}}
   @media(max-width:1050px){.it-builder{grid-template-columns:minmax(0,1fr) 260px}.it-card-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
   @media(max-width:800px){.it-hero{padding:26px 24px;min-height:220px}.it-hero-art{width:200px;transform:scale(.8);transform-origin:right center;margin-left:-35px}.it-builder{grid-template-columns:1fr}.it-sticky{position:static}.it-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.it-request-form{grid-template-columns:1fr 1fr}.it-request-form .it-notes{grid-column:1/-1}.it-request-payment{grid-template-columns:repeat(2,minmax(0,1fr))}}
   @media(max-width:560px){.it-page{gap:15px}.it-hero{padding:22px 18px;border-radius:17px;min-height:0}.it-hero-art{display:none}.it-hero h1{font-size:29px}.it-hero p{font-size:12px}.it-stats{gap:8px}.it-stat{padding:11px;gap:8px}.it-stat-icon{width:34px;height:34px}.it-stat b{font-size:18px}.it-stat small{font-size:9px}.it-tabs{width:100%;justify-content:flex-start}.it-tabs button{padding:9px;font-size:10px}.it-panel{padding:15px}.it-panel-head{margin-bottom:15px}.it-form-grid{grid-template-columns:1fr}.it-wide{grid-column:auto}.it-cover-preview{height:145px}.it-cover-tools{align-items:flex-start}.it-cover-tools>div{min-width:100%}.it-card-grid{grid-template-columns:1fr}.it-card-image{height:175px}.it-library-head{align-items:flex-start;flex-direction:column}.it-request-top{flex-direction:column}.it-request-form{grid-template-columns:1fr}.it-request-form .it-notes{grid-column:auto}.it-request-payment{grid-template-columns:1fr 1fr}.it-request-actions{justify-content:stretch}.it-request-actions .it-btn{flex:1}.it-day-media-row{align-items:flex-start}.it-day-image{width:76px;height:58px}}
  `}</style>
 </AppShell>;
}
