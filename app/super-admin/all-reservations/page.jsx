'use client';
import {useCallback,useEffect,useState} from 'react';
import {AppShell,Header,Section} from '../../components';
import {supabase} from '../../../lib/supabase';

const money=v=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(Number(v)||0);
const label=v=>String(v||'Unknown').replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const sourceLabel=v=>{
 const s=String(v||'').toLowerCase();
 if(s==='anaira-global-marketplace')return 'Anaira Global Marketplace';
 if(['direct','direct_stay','direct_camping','anaira_booking_engine','website','property_store','hotel_store','storefront'].includes(s))return 'Property Direct Store';
 if(s.includes('ota')||s.includes('booking.com')||s.includes('airbnb')||s.includes('agoda')||s.includes('makemytrip'))return 'OTA';
 return label(v||'Other / Unclassified');
};
export default function SuperAdminAllReservations(){
 const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[search,setSearch]=useState(''),[source,setSource]=useState('all'),[status,setStatus]=useState('all');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const [m,d,s]=await Promise.all([
    supabase.from('anaira_marketplace_bookings').select('id,booking_code,property_id,business_id,status,total,created_at,check_in,check_out,guests,rooms').order('created_at',{ascending:false}).limit(10000),
    supabase.from('booking_reservations').select('id,booking_code,restaurant_id,property_id,status,payment_status,total_amount,created_at,source,source_detail,check_in,check_out,adults,children,guest_name,guest_email,guest_phone').order('created_at',{ascending:false}).limit(10000),
    supabase.from('anaira_stay_reservations').select('id,reservation_code,restaurant_id,property_id,status,payment_status,total_amount,paid_amount,balance_amount,created_at,source,check_in,check_out,adults,children,guest_name,guest_email,guest_phone,metadata').order('created_at',{ascending:false}).limit(10000)
   ]);
   const failed=[m,d,s].filter(x=>x.error);
   if(failed.length)throw new Error(failed.map(x=>x.error.message).join(' | '));
   const map=new Map();
   const add=(b,table,code,rawSource,amount,guest,guests,paid,balance)=>{
    const key=String(code||b.id);
    if(map.has(key))return;
    map.set(key,{id:b.id,code:key,table,source:sourceLabel(rawSource),sourceRaw:rawSource||'not_recorded',status:b.status||'unknown',payment:b.payment_status||'not_recorded',amount:Number(amount)||0,paid:Number(paid)||0,balance:Number(balance)||0,guest:guest||'Guest',contact:b.guest_phone||b.guest_email||'',propertyId:b.property_id||b.restaurant_id||b.business_id||'',created:b.created_at,checkIn:b.check_in,checkOut:b.check_out,guests:Number(guests)||0});
   };
   (m.data||[]).forEach(b=>add(b,'Global Marketplace',b.booking_code,b.source||'anaira-global-marketplace',b.total,'Marketplace guest',b.guests,0,0));
   (d.data||[]).forEach(b=>add(b,'Booking Reservations',b.booking_code,b.source_detail||b.source,b.total_amount,b.guest_name,(Number(b.adults)||0)+(Number(b.children)||0),0,0));
   (s.data||[]).forEach(b=>add(b,'Stay Reservations',b.reservation_code,b.source,b.total_amount,b.guest_name,(Number(b.adults)||0)+(Number(b.children)||0)||b.metadata?.guest_count,b.paid_amount,b.balance_amount));
   setItems([...map.values()].sort((a,b)=>new Date(b.created||0)-new Date(a.created||0)));
  }catch(e){setError(e?.message||'Unable to load reservations.');setItems([])}
  finally{setLoading(false)}
 },[]);
 useEffect(()=>{load()},[load]);
 const filtered=items.filter(x=>(source==='all'||x.source===source)&&(status==='all'||String(x.status).toLowerCase()===status)&&(!search||[x.code,x.guest,x.contact,x.propertyId,x.source].some(v=>String(v||'').toLowerCase().includes(search.toLowerCase()))));
 const sources=[...new Set(items.map(x=>x.source))].sort(),statuses=[...new Set(items.map(x=>String(x.status).toLowerCase()))].sort();
 return <AppShell active="/super-admin/all-reservations">
  <Header eyebrow="SUPER ADMIN • ANAIRA BOOKING ENGINE" title="All Reservations" subtitle="Unified reservation register across Global Marketplace, property booking and stay reservation sources." actions={<button className="btn primary" onClick={load}>Refresh</button>}/>
  <div className="kpi-grid">
   <div className="kpi"><small>Reservation Records</small><strong>{loading?'…':items.length}</strong></div>
   <div className="kpi"><small>Confirmed</small><strong>{loading?'…':items.filter(x=>String(x.status).toLowerCase()==='confirmed').length}</strong></div>
   <div className="kpi"><small>Booking Value</small><strong>{loading?'…':money(items.filter(x=>!['expired','cancelled','canceled','failed'].includes(String(x.status).toLowerCase())).reduce((n,x)=>n+x.amount,0))}</strong></div>
   <div className="kpi"><small>Paid</small><strong>{loading?'…':money(items.reduce((n,x)=>n+x.paid,0))}</strong></div>
  </div>
  <Section title="Reservation register" meta={`${filtered.length} matching records`}>
   <div style={{display:'flex',gap:10,flexWrap:'wrap',marginBottom:14}}>
    <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search booking, guest, contact or property…" style={{minWidth:240,flex:'1 1 260px'}}/>
    <select value={source} onChange={e=>setSource(e.target.value)}><option value="all">All sources</option>{sources.map(x=><option key={x} value={x}>{x}</option>)}</select>
    <select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{statuses.map(x=><option key={x} value={x}>{label(x)}</option>)}</select>
   </div>
   {error&&<div className="notice error">{error}</div>}
   {loading?<div className="notice">Loading reservation records…</div>:filtered.length===0?<div className="notice">No reservations found for the selected filters.</div>:
    <div style={{overflowX:'auto'}}><table className="table"><thead><tr><th>Booking ID</th><th>Guest</th><th>Property ID</th><th>Source</th><th>Created</th><th>Stay</th><th>Guests</th><th>Value</th><th>Paid</th><th>Balance</th><th>Status</th><th>Payment</th></tr></thead><tbody>{filtered.map(x=><tr key={`${x.table}-${x.id}`}><td><b>{x.code}</b><div className="subtitle">{x.table}</div></td><td>{x.guest}<div className="subtitle">{x.contact}</div></td><td>{x.propertyId||'—'}</td><td>{x.source}<div className="subtitle">{x.sourceRaw}</div></td><td>{x.created?new Date(x.created).toLocaleString('en-IN'):'—'}</td><td>{x.checkIn||'—'} / {x.checkOut||'—'}</td><td>{x.guests||'—'}</td><td>{money(x.amount)}</td><td>{money(x.paid)}</td><td>{money(x.balance)}</td><td>{label(x.status)}</td><td>{label(x.payment)}</td></tr>)}</tbody></table></div>}
  </Section>
  <div className="notice">HMS/PMS operational mirror rows are not separately counted. The source reservation is the canonical booking record to prevent duplicate totals.</div>
 </AppShell>;
}
