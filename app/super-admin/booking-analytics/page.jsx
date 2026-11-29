'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {AppShell,Header,Section,Kpi} from '../../components';
import {supabase} from '../../../lib/supabase';

const money=(v)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(Number(v)||0);
const norm=(v)=>String(v||'').trim().toLowerCase().replace(/[\s-]+/g,'_');
const dateStart=(range)=>{
 const d=new Date();d.setHours(0,0,0,0);
 if(range==='today')return d.toISOString();
 if(range==='7d')d.setDate(d.getDate()-6);
 else if(range==='30d')d.setDate(d.getDate()-29);
 else if(range==='all')d.setFullYear(1970);
 return d.toISOString();
};
const GLOBAL_SOURCES=new Set(['marketplace','anaira_marketplace','global_marketplace','anaira_global_store','anaira_global_marketplace','anaira_global_storefront','anaira_global_marketplace_store','anaira_global_marketplace_booking']);
const DIRECT_SOURCES=new Set(['direct','anaira_booking_engine','website','property_store','hotel_store','storefront','direct_store','property_direct_store','anaira_hotel_store','anaira_homestay_store','anaira_guest_house_store','anaira_cottage_store','anaira_camping_store','direct_stay','direct_camping']);
const statusLabel=(s)=>String(s||'unknown').replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase());

export default function BookingAnalytics(){
 const [range,setRange]=useState('30d'),[from,setFrom]=useState(''),[to,setTo]=useState('');
 const [rows,setRows]=useState([]),[bookings,setBookings]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[refresh,setRefresh]=useState(0);
 const [propertyFilter,setPropertyFilter]=useState('all'),[sourceFilter,setSourceFilter]=useState('all'),[statusFilter,setStatusFilter]=useState('all'),[paymentFilter,setPaymentFilter]=useState('all'),[search,setSearch]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const start=range==='custom'&&from?new Date(`${from}T00:00:00`).toISOString():dateStart(range);
   const end=range==='custom'&&to?new Date(`${to}T23:59:59`).toISOString():new Date().toISOString();
   const [masterQ,marketQ,directQ,stayReservationsQ,stayQ,restaurantQ]=await Promise.all([
    supabase.from('anaira_hospitality_properties_master').select('id,tenant_id,source_table,source_id,property_type,name,city,state,active').eq('active',true),
    supabase.from('anaira_marketplace_bookings').select('id,booking_code,property_id,business_id,status,total,created_at,check_in,check_out,guests,rooms,customer_user_id,pms_reservation_id').gte('created_at',start).lte('created_at',end).limit(10000),
    supabase.from('booking_reservations').select('id,booking_code,restaurant_id,property_id,status,payment_status,total_amount,subtotal,tax_amount,created_at,source,source_detail,check_in,check_out,adults,children,guest_name,guest_email,guest_phone,payment_reference,promo_code').gte('created_at',start).lte('created_at',end).limit(10000),
    supabase.from('anaira_stay_reservations').select('id,reservation_code,restaurant_id,property_id,status,payment_status,total_amount,paid_amount,balance_amount,created_at,source,check_in,check_out,adults,children,guest_name,guest_email,guest_phone,metadata,hms_reservation_id,payment_reference').gte('created_at',start).lte('created_at',end).limit(10000),
    supabase.from('anaira_stay_properties').select('id,restaurant_id,name,city,state,active'),
    supabase.from('restaurants').select('id,name,city,state')
   ]);
   const failed=[masterQ,marketQ,directQ,stayReservationsQ,stayQ,restaurantQ].filter(x=>x.error);
   if(failed.length)throw new Error(failed.map(x=>x.error.message).join(' | '));
   const masters=masterQ.data||[],marketplace=marketQ.data||[],direct=directQ.data||[],stayReservations=stayReservationsQ.data||[],stays=stayQ.data||[],restaurants=restaurantQ.data||[];
   const byId=new Map(masters.map(x=>[x.id,x]));
   const bySource=new Map(masters.map(x=>[`${norm(x.source_table)}:${x.source_id}`,x]));
   const restaurantNames=new Map(restaurants.map(x=>[x.id,x.name]));
   const stayById=new Map(stays.map(x=>[x.id,x]));
   const stayMasterById=new Map(masters.filter(x=>norm(x.source_table)==='anaira_stay_properties').map(x=>[x.source_id,x]));
   const restaurantMasterById=new Map(masters.filter(x=>norm(x.source_table)==='restaurants').map(x=>[x.source_id,x]));
   const stayMasterByRestaurant=new Map();
   stays.forEach(st=>{const m=stayMasterById.get(st.id);if(m&&st.restaurant_id)stayMasterByRestaurant.set(st.restaurant_id,m)});
   const canonical=(propertyId,restaurantId)=>{
    if(propertyId&&byId.has(propertyId))return byId.get(propertyId);
    if(propertyId){
     const stay=stayMasterById.get(propertyId)||bySource.get(`anaira_stay_properties:${propertyId}`);
     if(stay)return stay;
     const rest=restaurantMasterById.get(propertyId)||bySource.get(`restaurants:${propertyId}`);
     if(rest)return rest;
    }
    if(restaurantId)return stayMasterByRestaurant.get(restaurantId)||restaurantMasterById.get(restaurantId)||null;
    return null;
   };
   const map=new Map();
   const ensure=(m,fallbackName='Property mapping pending')=>{
    const key=m?.id||`unmapped:${fallbackName}`;
    if(!map.has(key))map.set(key,{key,name:m?.name||fallbackName,city:m?.city||'',globalCount:0,globalRevenue:0,directCount:0,directRevenue:0,otherCount:0,otherRevenue:0,paidTotal:0,balanceTotal:0,globalStatuses:{},directStatuses:{},otherStatuses:{},mapping:m?'Mapped':'Mapping pending'});
    return map.get(key);
   };
   // Prefer the stay-property mapping when the master table also contains its restaurant alias.
   const canonicalMasters=masters.filter(m=>{
    if(norm(m.source_table)!=='restaurants')return true;
    return !stayMasterByRestaurant.has(m.source_id);
   });
   canonicalMasters.forEach(m=>ensure(m));
   const all=[];
   const add=(b,kind,property)=>{
    const row=ensure(property,restaurantNames.get(b.restaurant_id)||'Property mapping pending');
    const status=norm(b.status)||'unknown';
    const amount=Number(b.total_amount??b.total??0)||0;
    const entry={
     id:b.id,code:b.booking_code||b.id,propertyKey:row.key,propertyName:row.name,
     guest:b.guest_name||'Marketplace guest',email:b.guest_email||'',phone:b.guest_phone||'',
     source:kind==='global'?'Anaira Global Marketplace':kind==='direct'?'Property Direct Store':(b.source_detail||b.source||'Other / Unclassified'),
     sourceRaw:b.source||'not_recorded',kind,status,paymentStatus:b.payment_status||'not_recorded',
     amount,paidAmount:Number(b.paid_amount)||0,balanceAmount:Number(b.balance_amount)||0,createdAt:b.created_at,checkIn:b.check_in,checkOut:b.check_out,
     guests:(Number(b.adults)||0)+(Number(b.children)||0)||Number(b.guests)||0,
     rooms:Number(b.rooms)||0,paymentReference:b.payment_reference||''
    };
    all.push(entry);
    const statusMap=kind==='global'?row.globalStatuses:kind==='direct'?row.directStatuses:row.otherStatuses;
    statusMap[status]=(statusMap[status]||0)+1;
    row.paidTotal+=Number(b.paid_amount)||0;row.balanceTotal+=Number(b.balance_amount)||0;
    const revenueEligible=!['expired','cancelled','canceled','failed','abandoned'].includes(status);
    if(kind==='global'){row.globalCount++;if(revenueEligible)row.globalRevenue+=amount}
    else if(kind==='direct'){row.directCount++;if(revenueEligible)row.directRevenue+=amount}
    else {row.otherCount++;if(revenueEligible)row.otherRevenue+=amount}
   };
   const marketCodes=new Set();
   marketplace.forEach(b=>{
    const m=canonical(b.property_id,b.business_id);
    const property=m||null;
    const code=String(b.booking_code||b.id);
    marketCodes.add(code);
    add({...b,total_amount:b.total,guest_name:'Marketplace guest'},'global',property);
   });
   direct.forEach(b=>{
    const code=String(b.booking_code||b.id);
    // The marketplace contract is authoritative when the same booking is mirrored to the operational table.
    if(marketCodes.has(code))return;
    const src=norm(b.source);
    const kind=GLOBAL_SOURCES.has(src)?'global':DIRECT_SOURCES.has(src)?'direct':'other';
    const m=canonical(b.property_id,b.restaurant_id);
    add(b,kind,m);
   });
   // Include stay reservations as booking source. HMS/PMS mirrors are deliberately excluded.
   const seenCodes=new Set([...marketCodes,...direct.map(b=>String(b.booking_code||b.id))]);
   stayReservations.forEach(b=>{
    const code=String(b.reservation_code||b.id);
    if(seenCodes.has(code))return;
    seenCodes.add(code);
    const src=norm(b.source);
    const kind=GLOBAL_SOURCES.has(src)?'global':DIRECT_SOURCES.has(src)?'direct':'other';
    const m=canonical(b.property_id,b.restaurant_id);
    add({...b,booking_code:b.reservation_code,guests:Number(b.metadata?.guest_count)||0,rooms:0},kind,m);
   });
   setRows([...map.values()].sort((a,b)=>(b.globalCount+b.directCount+b.otherCount)-(a.globalCount+a.directCount+a.otherCount)));
   setBookings(all.sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0)));
  }catch(e){setError(e?.message||'Unable to load booking analytics.');setRows([]);setBookings([])}
  finally{setLoading(false)}
 },[range,from,to,refresh]);
 useEffect(()=>{load()},[load]);
 const totals=useMemo(()=>rows.reduce((a,r)=>({
  globalCount:a.globalCount+r.globalCount,directCount:a.directCount+r.directCount,otherCount:a.otherCount+r.otherCount,
  globalRevenue:a.globalRevenue+r.globalRevenue,directRevenue:a.directRevenue+r.directRevenue,otherRevenue:a.otherRevenue+r.otherRevenue,paidTotal:a.paidTotal+r.paidTotal,balanceTotal:a.balanceTotal+r.balanceTotal
 }),{globalCount:0,directCount:0,otherCount:0,globalRevenue:0,directRevenue:0,otherRevenue:0,paidTotal:0,balanceTotal:0}),[rows]);
 const filtered=useMemo(()=>bookings.filter(b=>
  (propertyFilter==='all'||b.propertyKey===propertyFilter)&&
  (sourceFilter==='all'||b.kind===sourceFilter)&&
  (statusFilter==='all'||b.status===statusFilter)&&
  (paymentFilter==='all'||b.paymentStatus===paymentFilter)&&
  (!search||[b.code,b.guest,b.email,b.phone,b.propertyName,b.source].some(v=>String(v||'').toLowerCase().includes(search.toLowerCase())))
 ),[bookings,propertyFilter,sourceFilter,statusFilter,paymentFilter,search]);
 const total=totals.globalCount+totals.directCount;
 const statusOptions=[...new Set(bookings.map(b=>b.status))].sort();
 const paymentOptions=[...new Set(bookings.map(b=>b.paymentStatus))].sort();
 return <AppShell active="/super-admin/booking-analytics">
  <Header eyebrow="SUPER ADMIN • ANAIRA BOOKING ENGINE" title="Global vs Direct Booking Analytics" subtitle="Live property-wise booking performance, source attribution, revenue and reservation details." actions={<button className="btn primary" onClick={()=>setRefresh(x=>x+1)}>Refresh Report</button>}/>
  <Section title="Booking period" meta="Booking creation date">
   <div className="filters" style={{display:'flex',gap:10,alignItems:'end',flexWrap:'wrap'}}>
    <label>Period<select value={range} onChange={e=>setRange(e.target.value)}><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All time</option><option value="custom">Custom range</option></select></label>
    {range==='custom'&&<><label>From<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></>}
    <span className="subtitle">Global marketplace contracts and source-tagged operational bookings are reconciled by booking code.</span>
   </div>
  </Section>
  {error&&<div className="notice error" role="alert">Booking data could not be loaded: {error}. Check Super Admin SELECT access for the booking and property tables.</div>}
  <div className="kpi-grid">
   <Kpi label="Total Global + Direct" value={loading?'…':total} delta="Global + Direct"/>
   <Kpi label="Anaira Global Store" value={loading?'…':totals.globalCount} delta={money(totals.globalRevenue)} tone="positive"/>
   <Kpi label="Property Direct Stores" value={loading?'…':totals.directCount} delta={money(totals.directRevenue)} tone="positive"/>
   <Kpi label="Other / Unclassified" value={loading?'…':totals.otherCount} delta={money(totals.otherRevenue)}/>
   <Kpi label="Combined Booking Value" value={loading?'…':money(totals.globalRevenue+totals.directRevenue+totals.otherRevenue)} delta="Excludes expired / cancelled attempts"/>
   <Kpi label="Paid Revenue" value={loading?'…':money(totals.paidTotal)} delta="Recorded paid amounts" tone="positive"/>
   <Kpi label="Outstanding Balance" value={loading?'…':money(totals.balanceTotal)} delta="Recorded balance amounts"/>
  </div>
  <Section title="Property-wise booking source report" meta={`${rows.length} properties / canonical mappings`}>
   {loading?<div className="notice">Loading booking data…</div>:rows.length===0?<div className="notice">No booking records found for this period, or the current user cannot read the source tables.</div>:
    <div style={{overflowX:'auto'}}><table className="table"><thead><tr><th>Property</th><th>Global Store</th><th>Global Revenue</th><th>Direct Store</th><th>Direct Revenue</th><th>Other</th><th>Total</th><th>Total Revenue</th><th>Mapping</th></tr></thead><tbody>{rows.map(r=><tr key={r.key}><td><b>{r.name}</b><div className="subtitle">{[r.city].filter(Boolean).join(', ')}</div></td><td>{r.globalCount}</td><td>{money(r.globalRevenue)}</td><td>{r.directCount}</td><td>{money(r.directRevenue)}</td><td>{r.otherCount}</td><td><b>{r.globalCount+r.directCount+r.otherCount}</b></td><td><b>{money(r.globalRevenue+r.directRevenue+r.otherRevenue)}</b></td><td>{r.mapping}</td></tr>)}</tbody><tfoot><tr><th>All properties</th><th>{totals.globalCount}</th><th>{money(totals.globalRevenue)}</th><th>{totals.directCount}</th><th>{money(totals.directRevenue)}</th><th>{totals.otherCount}</th><th>{total+totals.otherCount}</th><th>{money(totals.globalRevenue+totals.directRevenue+totals.otherRevenue)}</th><th>—</th></tr></tfoot></table></div>}
  </Section>
  <Section title="Booking status breakdown" meta="Live source records">
   <div className="mini-grid"><div className="mini"><b>Anaira Global Store</b><span>{Object.entries(rows.reduce((a,r)=>{Object.entries(r.globalStatuses).forEach(([k,v])=>a[k]=(a[k]||0)+v);return a},{})).map(([k,v])=>`${statusLabel(k)}: ${v}`).join(' · ')||'No records'}</span></div><div className="mini"><b>Property Direct Stores</b><span>{Object.entries(rows.reduce((a,r)=>{Object.entries(r.directStatuses).forEach(([k,v])=>a[k]=(a[k]||0)+v);return a},{})).map(([k,v])=>`${statusLabel(k)}: ${v}`).join(' · ')||'No records'}</span></div><div className="mini"><b>Other / Unclassified</b><span>{Object.entries(rows.reduce((a,r)=>{Object.entries(r.otherStatuses).forEach(([k,v])=>a[k]=(a[k]||0)+v);return a},{})).map(([k,v])=>`${statusLabel(k)}: ${v}`).join(' · ')||'No records'}</span></div></div>
  </Section>
  <Section title="Booking-level source register" meta={`${filtered.length} matching bookings`}>
   <div style={{display:'flex',gap:10,flexWrap:'wrap',marginBottom:14}}>
    <input aria-label="Search bookings" placeholder="Search booking, guest or property…" value={search} onChange={e=>setSearch(e.target.value)} style={{minWidth:220,flex:'1 1 240px'}}/>
    <select aria-label="Filter property" value={propertyFilter} onChange={e=>setPropertyFilter(e.target.value)}><option value="all">All properties</option>{rows.map(r=><option key={r.key} value={r.key}>{r.name}</option>)}</select>
    <select aria-label="Filter source" value={sourceFilter} onChange={e=>setSourceFilter(e.target.value)}><option value="all">All sources</option><option value="global">Global Marketplace</option><option value="direct">Direct Store</option><option value="other">Other / Unclassified</option></select>
    <select aria-label="Filter status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">All booking statuses</option>{statusOptions.map(x=><option key={x} value={x}>{statusLabel(x)}</option>)}</select>
    <select aria-label="Filter payment" value={paymentFilter} onChange={e=>setPaymentFilter(e.target.value)}><option value="all">All payment statuses</option>{paymentOptions.map(x=><option key={x} value={x}>{statusLabel(x)}</option>)}</select>
   </div>
   {loading?<div className="notice">Loading booking register…</div>:filtered.length===0?<div className="notice">No bookings match the selected filters.</div>:
    <div style={{overflowX:'auto'}}><table className="table"><thead><tr><th>Booking ID</th><th>Guest</th><th>Property</th><th>Booking Source</th><th>Created</th><th>Check-in / Out</th><th>Guests</th><th>Booking Value</th><th>Paid</th><th>Balance</th><th>Booking Status</th><th>Payment Status</th></tr></thead><tbody>{filtered.map(b=><tr key={`${b.kind}-${b.id}`}><td><b>{b.code}</b></td><td>{b.guest}<div className="subtitle">{b.phone||b.email}</div></td><td>{b.propertyName}</td><td>{b.source}<div className="subtitle">{b.sourceRaw}</div></td><td>{b.createdAt?new Date(b.createdAt).toLocaleString('en-IN'): '—'}</td><td>{b.checkIn||'—'} / {b.checkOut||'—'}</td><td>{b.guests||'—'}</td><td>{money(b.amount)}</td><td>{money(b.paidAmount)}</td><td>{money(b.balanceAmount)}</td><td>{statusLabel(b.status)}</td><td>{statusLabel(b.paymentStatus)}</td></tr>)}</tbody></table></div>}
  </Section>
  <div className="notice">Source handling: `anaira_stay_reservations` is included for stay bookings; `anaira-global-marketplace` is classified as Global. Explicit website/property-store sources are Direct. Other, manual, OTA and missing source labels remain separately visible as Other / Unclassified instead of being incorrectly counted as Direct. Duplicate master-property aliases are consolidated by preferring the stay-property mapping.</div>
 </AppShell>
}
