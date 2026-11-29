'use client';
import {useEffect,useMemo,useState} from 'react';
import {AppShell,Header,Section,Pill} from '../components';
import {supabase} from '../../lib/supabase';
import {pluginCatalog} from '../pluginCatalog';
import {pluginRegistry} from '../pluginRegistry';

const integrationLinks={
 'hotel-booking':'/super-admin/integrations?focus=hotel-booking',
 'channel-manager':'/super-admin/integrations?focus=channel-manager',
 'anaira-pos':'/super-admin/integrations?focus=anaira-pos',
 'restaurant-store':'/super-admin/integrations?focus=restaurant-marketplace',
 'food-delivery':'/super-admin/integrations?focus=restaurant-marketplace',
 'restaurant-reservation':'/super-admin/integrations?focus=restaurant-marketplace',
 'hotel_guest_crm':'/super-admin/integrations?focus=hotel-guest-crm',
 'crm':'/super-admin/integrations?focus=hotel-guest-crm',
};
const CRM_MODULE_KEYS=[
 'customer_360','customer_intelligence','hotel_guest_crm','restaurant_crm','customer_ltv',
 'lead_management','followups','corporate_crm','partner_crm','loyalty','offers_coupons',
 'marketing_automation','whatsapp_crm','reputation','guest_relations','segmentation','churn',
 'vip','revenue_management','upselling','cross_selling','event_crm','omnichannel_timeline',
 'consent_privacy','relationship_manager','advanced_analytics','ai_crm','revenue_forecasting','competitor_intelligence'
];
const CRM_GROUPS=[
 {title:'Customer Intelligence',desc:'Customer profiles, intelligence and lifetime value',keys:['customer_360','customer_intelligence','customer_ltv','segmentation','churn','vip']},
 {title:'Sales & Relationships',desc:'Leads, corporate accounts, partners and follow-ups',keys:['lead_management','followups','corporate_crm','partner_crm','relationship_manager']},
 {title:'Loyalty & Marketing',desc:'Retention, campaigns, offers and customer communication',keys:['loyalty','offers_coupons','marketing_automation','whatsapp_crm']},
 {title:'Guest & Business Experience',desc:'Hotel guests, restaurant customers, reviews and events',keys:['hotel_guest_crm','restaurant_crm','reputation','guest_relations','event_crm','omnichannel_timeline','consent_privacy']},
 {title:'Revenue & Growth',desc:'Revenue optimization, upselling and competitor intelligence',keys:['revenue_management','upselling','cross_selling','revenue_forecasting','competitor_intelligence']},
 {title:'Analytics & AI',desc:'Advanced reporting and AI-powered CRM capabilities',keys:['advanced_analytics','ai_crm']},
];
const GROUPS=[
 {title:'Core Platform',description:'Foundational platform products and business operations.',keys:['anaira-pos','marketplace']},
 {title:'Hotel & Stay',description:'Hotel operations, booking and accommodation management.',keys:['hotel-booking','hotel-management-suite','hotel-pms','camping-management','homestay-management','guest-house-management','cottage-management']},
 {title:'Restaurant',description:'Restaurant reservations and table booking operations.',keys:['restaurant-reservation']},
 {title:'Commerce & Distribution',description:'Online storefronts, delivery and OTA distribution.',keys:['food-delivery','restaurant-store','channel-manager']},
 {title:'Marketing & Reputation',description:'Search visibility, reviews and reputation automation.',keys:['seo-system','ai-review-system']},
];
const labelFor=k=>pluginCatalog.find(p=>p.key===k)?.name||k;

export default function Plugins(){
 const [session,setSession]=useState(undefined),[profile,setProfile]=useState(null),[propertyId,setPropertyId]=useState(''),[properties,setProperties]=useState([]),[active,setActive]=useState({}),[err,setErr]=useState(''),[busy,setBusy]=useState(''),[openGroups,setOpenGroups]=useState({crm:true,'Core Platform':true});
 const isSuperAdmin=profile?.is_super_admin===true||profile?.role==='super_admin';
 const crmEnabled=active.crm===true;
 const crmSelected=CRM_MODULE_KEYS.filter(k=>active[k]===true).length;
 const catalogByKey=useMemo(()=>Object.fromEntries(pluginCatalog.map(p=>[p.key,p])),[]);
 useEffect(()=>{if(!supabase){setSession(null);return} supabase.auth.getSession().then(({data})=>setSession(data.session));},[]);
 useEffect(()=>{if(!session||!supabase)return; (async()=>{
   const p=await supabase.from('anaira_my_profile').select('restaurant_id,is_super_admin,role').eq('id',session.user.id).maybeSingle();
   if(p.error){setErr(p.error.message);return}
   setProfile(p.data||null);
   if(p.data?.is_super_admin===true||p.data?.role==='super_admin'){
     const q=await supabase.from('restaurants').select('id,name,status').order('name');
     if(q.error)setErr(q.error.message); else setProperties(q.data||[]);
   } else setPropertyId(p.data?.restaurant_id||'');
 })().catch(e=>setErr(e.message));},[session]);
 useEffect(()=>{if(!supabase||!propertyId)return; (async()=>{
   const q=await supabase.from('restaurant_plugins').select('plugin_code,enabled').eq('restaurant_id',propertyId);
   if(q.error){setErr(q.error.message);return}
   setActive(Object.fromEntries((q.data||[]).map(x=>[x.plugin_code,x.enabled===true])));
 })()},[propertyId]);
 async function persistPlugins(keys,nextByKey,operation){
   if(!propertyId){setErr('Select a property first.');return}
   setBusy(operation);setErr('');
   const now=new Date().toISOString();
   const rows=keys.map(key=>{const p=catalogByKey[key];return {restaurant_id:propertyId,plugin_code:key,plugin_slug:key,display_name:p?.name||labelFor(key),category:p?.category||(CRM_MODULE_KEYS.includes(key)?'CRM & Customer Growth':'CRM'),description:p?.description||`CRM module: ${labelFor(key)}`,feature_kind:'feature',enabled:nextByKey[key],activated_by:session.user.id,activated_at:nextByKey[key]?now:null,disabled_at:nextByKey[key]?null:now};});
   const q=await supabase.from('restaurant_plugins').upsert(rows,{onConflict:'restaurant_id,plugin_code'});
   if(q.error)setErr(q.error.message); else setActive(v=>({...v,...nextByKey}));
   setBusy('');
 }
 async function toggle(plugin){const next=!active[plugin.key];await persistPlugins([plugin.key],{[plugin.key]:next},plugin.key);}
 async function toggleCrmModules(enable){const changes=Object.fromEntries(CRM_MODULE_KEYS.map(k=>[k,enable]));await persistPlugins(CRM_MODULE_KEYS,changes,enable?'crm-select-all':'crm-deselect-all');}
 function toggleGroup(id){setOpenGroups(v=>({...v,[id]:!v[id]}));}
 function PluginCard({plugin}){const enabled=active[plugin.key]===true;return <article className="module-card" style={{position:'relative',minWidth:0,minHeight:174,display:'flex',flexDirection:'column',justifyContent:'space-between',padding:16,borderRadius:13,border:'1px solid var(--border, #e5e7eb)',background:'var(--surface, #fff)',boxShadow:'0 1px 5px rgba(15,45,30,.035)'}}>
   <a href={plugin.route} style={{textDecoration:'none',color:'inherit'}}><div className="module-icon">{plugin.core?'◆':'◇'}</div><h3>{plugin.name}</h3><p>{plugin.description}</p><Pill tone={enabled?'success':'muted'}>{enabled?'Activated':'Disabled'}</Pill><div className="subtitle" style={{marginTop:8}}>{plugin.core?'Core':'Optional'} • {pluginRegistry.plugins[plugin.key]?.settingsSchema?.length||0} settings</div></a>
   <div style={{display:'flex',gap:8,marginTop:14,flexWrap:'wrap',alignItems:'center'}}><button className={'btn '+(enabled?'danger':'primary')} onClick={()=>toggle(plugin)} disabled={!propertyId||!!busy}>{busy===plugin.key?'Saving…':enabled?'Deactivate':'Activate'}</button><a className="btn" href={`/plugins/${plugin.key}/settings`}>Open / Configure</a>{integrationLinks[plugin.key]&&<a className="btn" href={integrationLinks[plugin.key]}>Integration</a>}</div>
 </article>}
 function CrmModule({moduleKey}){const enabled=active[moduleKey]===true;return <div key={moduleKey} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,padding:'12px 14px',border:'1px solid var(--border, #e5e7eb)',borderRadius:12,background:'var(--surface, #fff)',minWidth:0}}>
   <div style={{minWidth:0}}><div style={{fontWeight:650}}>{labelFor(moduleKey)}</div><div className="subtitle" style={{fontSize:12,marginTop:3}}>{moduleKey}</div></div>
   <label style={{display:'flex',alignItems:'center',gap:8,whiteSpace:'nowrap',fontSize:13}}><input type="checkbox" checked={enabled} disabled={!propertyId||!!busy} onChange={()=>persistPlugins([moduleKey],{[moduleKey]:!enabled},moduleKey)}/><span>{enabled?'ON':'OFF'}</span></label>
 </div>}
 if(!supabase)return <AppShell><div className="notice">Configure Supabase first.</div></AppShell>;
 if(session===undefined)return <AppShell><div className="notice">Connecting to Supabase Auth…</div></AppShell>;
 if(!session)return <AppShell><div className="auth-card"><h1>Sign in required</h1><a className="btn primary" href="/login">Login</a></div></AppShell>;
 const selected=properties.find(p=>p.id===propertyId);
 return <AppShell active="/plugins">
   <Header eyebrow="ANAIRA PLATFORM" title="Plugin Control Center" subtitle="Manage business products by group. CRM has one master switch and 29 independently selectable modules." />
   <Section title="Property Activation" meta={isSuperAdmin?'Super Admin':'Business Admin'}>
     {isSuperAdmin?<div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}}><select value={propertyId} onChange={e=>setPropertyId(e.target.value)} style={{minWidth:320,padding:'12px 14px',borderRadius:10}}><option value="">Select hotel / restaurant property</option>{properties.map(p=><option key={p.id} value={p.id}>{p.name}{p.status?` • ${p.status}`:''}</option>)}</select>{selected&&<span className="subtitle">Managing plugins for <b>{selected.name}</b></span>}</div>:<div className="notice">Current property: <b>{profile?.restaurant_id||'Not assigned'}</b></div>}
     {!propertyId&&isSuperAdmin&&<div className="notice" style={{marginTop:12}}>Select a property. Activation is property-level and controls what that property's team can access.</div>}
   </Section>
   {err&&<div className="notice error">{err}</div>}
   <div className="plugin-control-center">
     <div className="plugin-business-groups">
     {GROUPS.map(group=>{const items=group.keys.map(k=>catalogByKey[k]).filter(Boolean);const enabledCount=items.filter(p=>active[p.key]===true).length;const expanded=openGroups[group.title]===true;return <section className="plugin-group" key={group.title} style={{border:'1px solid var(--border, #d9dfd8)',borderRadius:16,overflow:'hidden',background:'var(--surface, #fff)',boxShadow:'0 2px 10px rgba(15,45,30,.045)'}}>
       <button type="button" onClick={()=>toggleGroup(group.title)} aria-expanded={expanded} style={{width:'100%',display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,padding:'16px 20px',border:0,textAlign:'left',cursor:'pointer',background:'linear-gradient(90deg,rgba(12,65,43,.055),transparent)',color:'inherit'}}>
         <span style={{display:'flex',alignItems:'center',gap:12,minWidth:0}}><span style={{width:38,height:38,borderRadius:11,display:'grid',placeItems:'center',background:'rgba(18,91,58,.10)',color:'var(--primary,#145c3b)',fontSize:18,fontWeight:800}}>{group.title==='Core Platform'?'◆':group.title==='Hotel & Stay'?'⌂':group.title==='Restaurant'?'♨':group.title==='Commerce & Distribution'?'⇄':'✦'}</span><span><strong style={{display:'block',fontSize:17}}>{group.title}</strong><span className="subtitle" style={{display:'block',fontSize:12,marginTop:3}}>{group.description}</span></span></span>
         <span style={{display:'flex',alignItems:'center',gap:12,flexShrink:0}}><span className="subtitle" style={{fontSize:12}}>{enabledCount} / {items.length} active</span><Pill tone={enabledCount===items.length&&items.length?'success':'muted'}>{items.length} products</Pill><span aria-hidden="true" style={{fontSize:18,transform:expanded?'rotate(180deg)':'none',transition:'transform .18s'}}>⌄</span></span>
       </button>
       {expanded&&<div className="plugin-group-body"><div className="plugin-business-grid" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,280px),1fr))',gap:12}}>{items.map(p=><PluginCard key={p.key} plugin={p}/>)}</div></div>}
     </section>})}
     </div>
     <section className="plugin-crm-suite" style={{border:'1px solid var(--border, #d9dfd8)',borderRadius:16,padding:18,background:'var(--surface, #fff)',boxShadow:'0 2px 10px rgba(15,45,30,.045)'}}>
       <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:16,flexWrap:'wrap'}}><div><h2 style={{margin:'0 0 5px',fontSize:20}}>Anaira CRM <span style={{fontSize:12,fontWeight:600,color:'var(--muted,#64748b)',marginLeft:6}}>29 modules</span></h2><p className="subtitle" style={{margin:0}}>Master CRM switch controls access to all 29 modules. Module selections are saved independently.</p></div><div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}><Pill tone={crmEnabled?'success':'muted'}>{crmEnabled?'CRM ON':'CRM OFF'}</Pill><button className={'btn '+(crmEnabled?'danger':'primary')} disabled={!propertyId||!!busy} onClick={()=>toggle(catalogByKey.crm)}>{busy==='crm'?'Saving…':crmEnabled?'Turn CRM OFF':'Turn CRM ON'}</button></div></div>
       <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap',marginTop:18,padding:'12px 14px',borderRadius:12,background:'var(--surface-muted, #f7f8fa)'}}><div><strong>{crmSelected} / 29 modules selected</strong><div className="subtitle" style={{fontSize:12,marginTop:3}}>{crmEnabled?'Selected modules are available subject to permissions.':'CRM master is OFF; module selections are retained but unavailable until CRM is ON.'}</div></div><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button className="btn primary" disabled={!propertyId||!!busy||crmSelected===29} onClick={()=>toggleCrmModules(true)}>{busy==='crm-select-all'?'Saving…':'Select All'}</button><button className="btn" disabled={!propertyId||!!busy||crmSelected===0} onClick={()=>toggleCrmModules(false)}>{busy==='crm-deselect-all'?'Saving…':'Deselect All'}</button><button className="btn" onClick={()=>toggleGroup('crm')}>{openGroups.crm?'Collapse modules':'Expand modules'}</button></div></div>
       {openGroups.crm&&<div className="plugin-crm-groups">{CRM_GROUPS.map(g=><div className="plugin-crm-group" key={g.title} style={{padding:12,border:'1px solid var(--border, #e5e7eb)',borderRadius:12,background:'var(--surface-muted, #fbfcfb)'}}><div style={{marginBottom:9}}><h3 style={{margin:'0 0 3px',fontSize:15}}>{g.title} <span className="subtitle" style={{fontSize:11,fontWeight:500}}>({g.keys.filter(k=>active[k]===true).length}/{g.keys.length} ON)</span></h3><p className="subtitle" style={{margin:0,fontSize:12}}>{g.desc}</p></div><div className="plugin-crm-modules" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))',gap:9}}>{g.keys.map(k=><CrmModule key={k} moduleKey={k}/>)}</div></div>)}</div>}
     </section>
   </div>
   <Section title="Product Integration Map" meta="First-party control plane"><div className="notice">Plugin activation controls whether the tenant can use a product. Product-to-product connections, marketplace publication, POS connections and external distribution belong to <a href="/super-admin/integrations"><b>Universal Integrations</b></a>. They are intentionally separate from plugin-local settings.</div></Section>
   <Section title="Activation Contract" meta="Tenant isolation"><div className="notice">Deactivation preserves existing records. CRM OFF blocks the CRM suite while retaining the 29 module selections; turning CRM ON restores access only to modules that remain selected. Backend permissions and RLS must continue to enforce access.</div></Section>
 </AppShell>;
}
