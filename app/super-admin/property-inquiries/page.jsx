'use client';
import {useEffect,useState} from 'react';
import AnairaShell from '../../../components/anaira/AnairaShell';
import {supabase} from '../../../lib/supabase';

export default function PropertyInquiriesPage(){
 const [rows,setRows]=useState([]),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[issued,setIssued]=useState(null),[filter,setFilter]=useState('pending');
 const token=async()=>{const {data}=await supabase.auth.getSession();return data.session?.access_token||''};
 const load=async()=>{const t=await token();if(!t)throw new Error('Please sign in as Super Admin.');const r=await fetch('/api/super-admin/property-inquiries',{headers:{Authorization:'Bearer '+t},cache:'no-store'});const j=await r.json();if(!r.ok||!j.ok)throw new Error(j.error||'Could not load property applications');setRows(j.inquiries||[])};
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 const act=async(row,action)=>{setBusy(row.id);setError('');setNotice('');setIssued(null);try{const r=await fetch('/api/super-admin/property-inquiries',{method:'PATCH',headers:{Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:JSON.stringify({inquiry_id:row.id,action})});const j=await r.json();if(!r.ok||!j.ok)throw new Error(j.error||'Action failed');if(action==='approve')setIssued(j);setNotice(action==='approve'?'Property created. Copy the one-time pairing code now; it is shown only once.':'Application updated.');await load()}catch(e){setError(e.message)}finally{setBusy('')}};
 const visible=rows.filter(x=>filter==='all'||x.status===filter);
 return <AnairaShell title="Property Applications">
  <div style={{padding:22,maxWidth:1450,margin:'0 auto'}}>
   <header style={{padding:24,borderRadius:18,background:'linear-gradient(120deg,#092f23,#15583f)',color:'#fff',marginBottom:18}}><small style={{letterSpacing:2,color:'#e4c779'}}>SUPER ADMIN • PARTNER ONBOARDING</small><h1 style={{margin:'8px 0'}}>Property Applications</h1><p style={{margin:0,color:'#d9e8df'}}>Review partner applications. A CRM property is created only after manual approval.</p></header>
   {error&&<p role="alert" style={{padding:12,background:'#fee',color:'#922',borderRadius:10}}>{error}</p>}
   {notice&&<p role="status" style={{padding:12,background:'#eaf7ee',color:'#165b32',borderRadius:10}}>{notice}</p>}
   {issued&&<section style={{padding:18,background:'#fff8e8',border:'1px solid #d8b65e',borderRadius:14,marginBottom:16,color:'#34280d'}}><h2 style={{marginTop:0}}>One-time WordPress pairing credentials</h2><p><b>Anaira Property ID:</b> {issued.anaira_property_id}</p><p><b>Pairing code:</b> {issued.pairing_code}</p><p>Expires: {new Date(issued.pairing_expires_at).toLocaleString()}</p><button onClick={()=>navigator.clipboard?.writeText('Property ID: '+issued.anaira_property_id+'\nPairing code: '+issued.pairing_code)} style={btn}>Copy credentials</button><small style={{display:'block',marginTop:8}}>This code is displayed only once. Share it securely with the property owner.</small></section>}
   <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:16}}>{['pending','contacted','approved','rejected','all'].map(v=><button key={v} onClick={()=>setFilter(v)} style={{...filterBtn,background:filter===v?'#0b4934':'#fff',color:filter===v?'#fff':'#344'}}>{v[0].toUpperCase()+v.slice(1)}</button>)}<button onClick={()=>load().catch(e=>setError(e.message))} style={filterBtn}>Refresh</button></div>
   <div style={{display:'grid',gap:12}}>{visible.map(row=><article key={row.id} style={card}><div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><div><h2 style={{margin:'0 0 5px'}}>{row.property_name}</h2><small>{row.property_type} · {row.city}, {row.state} · {row.units} rooms/units</small></div><b>{row.status?.toUpperCase()}</b></div><div style={grid}><div><b>Owner</b><br/>{row.contact_name}</div><div><b>Contact</b><br/>{row.email}<br/>{row.phone}</div><div><b>Address</b><br/>{row.address}</div><div><b>Website</b><br/>{row.website||'—'}</div></div>{row.message&&<p>{row.message}</p>}{row.anaira_property_id&&<p><b>Anaira Property ID:</b> {row.anaira_property_id}</p>}<div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}}>{row.status!=='approved'&&row.status!=='rejected'&&<><button disabled={!!busy} onClick={()=>act(row,'approve')} style={btn}>{busy===row.id?'Processing…':'Approve & Create Property'}</button><button disabled={!!busy} onClick={()=>act(row,'contacted')} style={secondary}>Mark Contacted</button><button disabled={!!busy} onClick={()=>act(row,'reject')} style={secondary}>Reject</button></>}</div></article>)}{!visible.length&&<p style={{padding:24,background:'#fff',borderRadius:12}}>No applications in this status.</p>}</div>
  </div>
 </AnairaShell>
}
const btn={padding:'10px 14px',border:0,borderRadius:9,background:'#0b4934',color:'#fff',fontWeight:800,cursor:'pointer'};
const secondary={padding:'10px 14px',border:'1px solid #ddd',borderRadius:9,background:'#fff',color:'#344',fontWeight:700,cursor:'pointer'};
const filterBtn={padding:'8px 12px',border:'1px solid #ddd',borderRadius:9,cursor:'pointer'};
const card={background:'#fff',color:'#1b2a22',border:'1px solid #e6e1d7',borderRadius:15,padding:18};
const grid={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12,marginTop:14,fontSize:13};
