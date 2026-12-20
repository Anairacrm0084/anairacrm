'use client';
import {useEffect,useState} from 'react';
import {Section,Table,Pill} from '../../components';
import {useTenantProperty,SetupHeader,SetupShell,Field,SelectField,ensureSelected,SetupNav,hospitalityMeta} from '../setup-components';
import {supabase} from '../../../lib/supabase';

const EMPTY={board_type:'room_only',pricing_mode:'per_unit',active:true,min_stay:1,occupancy:2,rate:0,extra_adult:0,extra_child:0};
export default function Rates(){
 const ctx=useTenantProperty();
 const[rid,setRid]=useState(null),[types,setTypes]=useState([]),[rows,setRows]=useState([]),[form,setForm]=useState(EMPTY),[edit,setEdit]=useState(null),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
 const id=ensureSelected(ctx,rid), hospitalityType=ctx.hospitalityType||'hotel', m=hospitalityMeta(hospitalityType);
 const set=(k,v)=>setForm(x=>({...x,[k]:v}));
 async function load(){
  if(!id)return;
  const[a,b]=await Promise.all([
   supabase.from('hms_room_types').select('id,name,hospitality_type').eq('restaurant_id',id).eq('hospitality_type',hospitalityType).order('name'),
   supabase.from('hms_rate_plans').select('*,hms_room_types(name,hospitality_type)').eq('restaurant_id',id).eq('hospitality_type',hospitalityType).order('name')
  ]);
  if(a.error||b.error){setMsg(a.error?.message||b.error?.message||'Unable to load rate plans.');return;}
  setTypes(a.data||[]);setRows(b.data||[]);
 }
 useEffect(()=>{load()},[id,hospitalityType]);
 async function save(e){
  e.preventDefault();setMsg('');
  const name=String(form.name||'').trim(), code=String(form.code||'').trim();
  const rate=Number(form.rate), occupancy=Number(form.occupancy||2), minStay=Number(form.min_stay||1);
  const extraAdult=Number(form.extra_adult||0), extraChild=Number(form.extra_child||0);
  if(!id)return setMsg('Select a property first.');
  if(!name||!code)return setMsg('Rate Plan Name and Code are required.');
  if(!Number.isFinite(rate)||rate<0||!Number.isFinite(extraAdult)||extraAdult<0||!Number.isFinite(extraChild)||extraChild<0)return setMsg('Rates and extra guest charges must be valid non-negative numbers.');
  if(!Number.isInteger(occupancy)||occupancy<1||occupancy>20)return setMsg('Occupancy must be between 1 and 20.');
  if(!Number.isInteger(minStay)||minStay<1)return setMsg('Minimum stay must be at least one night.');
  if(form.max_stay&&(!Number.isInteger(Number(form.max_stay))||Number(form.max_stay)<minStay))return setMsg('Maximum stay must be equal to or greater than minimum stay.');
  if(form.active_from&&form.active_to&&form.active_to<form.active_from)return setMsg('Active To cannot be earlier than Active From.');
  if(form.room_type_id&&!types.some(t=>t.id===form.room_type_id))return setMsg('Selected room/unit type does not belong to this hospitality type.');
  const p={restaurant_id:id,hospitality_type:hospitalityType,room_type_id:form.room_type_id||null,name,code,description:form.description||null,board_type:form.board_type||'room_only',pricing_mode:form.pricing_mode||'per_unit',rate,occupancy,extra_adult:extraAdult,extra_child:extraChild,cancellation_policy:form.cancellation_policy||null,min_stay:minStay,max_stay:form.max_stay?Number(form.max_stay):null,booking_window_days:form.booking_window_days?Number(form.booking_window_days):null,active_from:form.active_from||null,active_to:form.active_to||null,active:form.active!==false};
  setBusy(true);
  const q=edit?await supabase.from('hms_rate_plans').update(p).eq('id',edit).eq('restaurant_id',id):await supabase.from('hms_rate_plans').insert(p);
  setBusy(false);
  if(q.error){setMsg(q.error.message);return;}
  setMsg(edit?'Rate plan updated.':'Rate plan created.');
  setForm({...EMPTY,hospitality_type:hospitalityType});setEdit(null);await load();
 }
 async function deactivate(x){
  if(!confirm('Deactivate this rate plan? Existing reservations and rate history will be preserved.'))return;
  setBusy(true);
  const q=await supabase.from('hms_rate_plans').update({active:false}).eq('id',x.id).eq('restaurant_id',id);
  setBusy(false);
  if(q.error){setMsg(q.error.message);return;}
  setMsg('Rate plan deactivated. Existing history is preserved.');await load();
 }
 function startEdit(x){setEdit(x.id);setForm({...EMPTY,...x,room_type_id:x.room_type_id||'',active:x.active!==false});setMsg('');}
 function cancelEdit(){setEdit(null);setForm({...EMPTY,hospitality_type:hospitalityType});setMsg('');}
 return <SetupShell active="/hotel-management" title="Rate Plans" subtitle={`Create ${m.unit.toLowerCase()} pricing, per-person/per-unit rates, weekend, seasonal and stay rules.`} ctx={ctx}>
  <SetupHeader title="Rate Plans" subtitle="" ctx={ctx} rid={rid} setRid={setRid}/>
  {id?<>
   <form className="card admin-form" onSubmit={save}>
    <div className="full"><strong>{m.label}</strong><span style={{marginLeft:8,fontSize:11,opacity:.7}}>Hospitality type follows the selected property.</span></div>
    <Field label="Rate Plan Name" value={form.name||''} onChange={v=>set('name',v)}/>
    <Field label="Code" value={form.code||''} onChange={v=>set('code',v)}/>
    <SelectField label={m.unitType} value={form.room_type_id||''} onChange={v=>set('room_type_id',v)} options={[["","All / Flexible"],...types.map(x=>[x.id,x.name])]}/>
    <SelectField label="Pricing Mode" value={form.pricing_mode||'per_unit'} onChange={v=>set('pricing_mode',v)} options={ [['per_unit',`Per ${m.unit.toLowerCase()}`],['per_person','Per Person']] }/>
    <SelectField label="Meal Plan" value={form.board_type||'room_only'} onChange={v=>set('board_type',v)} options={ [["room_only","EP / Room Only"],["breakfast","CP / Breakfast"],["half_board","MAP / Half Board"],["full_board","AP / Full Board"]] }/>
    <Field label={form.pricing_mode==='per_person'?'Rate / Person':'Rate'} value={form.rate??0} onChange={v=>set('rate',v)} type="number"/>
    <Field label="Occupancy" value={form.occupancy??2} onChange={v=>set('occupancy',v)} type="number"/>
    <Field label="Extra Adult" value={form.extra_adult??0} onChange={v=>set('extra_adult',v)} type="number"/>
    <Field label="Extra Child" value={form.extra_child??0} onChange={v=>set('extra_child',v)} type="number"/>
    <Field label="Minimum Stay" value={form.min_stay??1} onChange={v=>set('min_stay',v)} type="number"/>
    <Field label="Maximum Stay" value={form.max_stay??''} onChange={v=>set('max_stay',v)} type="number"/>
    <Field label="Booking Window Days" value={form.booking_window_days??''} onChange={v=>set('booking_window_days',v)} type="number"/>
    <Field label="Active From" value={form.active_from||''} onChange={v=>set('active_from',v)} type="date"/>
    <Field label="Active To" value={form.active_to||''} onChange={v=>set('active_to',v)} type="date"/>
    <Field label="Cancellation Policy" value={form.cancellation_policy||''} onChange={v=>set('cancellation_policy',v)} full/>
    <Field label="Description" value={form.description||''} onChange={v=>set('description',v)} full/>
    <div className="full"><button className="btn primary" disabled={busy}>{busy?'Saving…':edit?'Update Rate Plan':'Add Rate Plan'}</button>{edit&&<button type="button" className="btn" disabled={busy} onClick={cancelEdit}>Cancel</button>} {msg&&<span style={{marginLeft:10,fontSize:11}}>{msg}</span>}</div>
   </form>
   <Section title="Rate Plan Catalog" meta={`${rows.length} plans`}>
    <Table columns={['Name',m.unitType,'Pricing','Meal','Rate','Occupancy','Status','Actions']} rows={rows.map(x=>[x.name,x.hms_room_types?.name||'Flexible',x.pricing_mode==='per_person'?'Per Person':'Per Unit',x.board_type,`₹${Number(x.rate||0).toLocaleString('en-IN')}`,x.occupancy,<Pill tone={x.active?'success':'muted'}>{x.active?'Active':'Inactive'}</Pill>,<><button className="btn" disabled={busy} onClick={()=>startEdit(x)}>Edit</button> {x.active&&<button className="btn" disabled={busy} onClick={()=>deactivate(x)}>Deactivate</button>}</>])}/>
   </Section>
   <SetupNav hospitalityType={hospitalityType}/>
  </>:<div className="notice">Select a property first.</div>}
 </SetupShell>;
}
