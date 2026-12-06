import {NextResponse} from 'next/server';
import crypto from 'node:crypto';
import {db,adminDb} from '../../../../../lib/server/provider';

export const runtime='nodejs';
const fail=(message,status=400)=>NextResponse.json({ok:false,error:message},{status});
const allowedTypes=new Set(['hotel','camp','cottage','homestay','guest_house']);

async function owner(req,restaurantId){
 const auth=req.headers.get('authorization')||'';
 if(!auth.startsWith('Bearer '))throw Object.assign(new Error('Authentication required'),{status:401});
 const token=auth.slice(7).trim(),client=db(token);
 const {data:{user},error}=await client.auth.getUser(token);
 if(error||!user)throw Object.assign(new Error('Invalid or expired session'),{status:401});
 const [{data:profile,error:pe},{data:membership,error:me}]=await Promise.all([
  client.from('profiles').select('id,restaurant_id,role,is_super_admin').eq('id',user.id).maybeSingle(),
  client.from('anaira_business_memberships').select('business_id,status').eq('business_id',restaurantId).eq('user_id',user.id).eq('status','active').maybeSingle()
 ]);
 if(pe)throw pe;if(me)throw me;
 if(!(profile?.is_super_admin||profile?.role==='super_admin'||profile?.restaurant_id===restaurantId||membership?.business_id===restaurantId))
  throw Object.assign(new Error('Property access denied'),{status:403});
 return {user,client:adminDb()};
}

export async function GET(req){
 try{
  const url=new URL(req.url),restaurantId=url.searchParams.get('restaurant_id');
  if(!restaurantId)return fail('restaurant_id is required');
  const token=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
  const client=token?(await owner(req,restaurantId)).client:adminDb();
  let q=client.from('property_itineraries').select('id,restaurant_id,hospitality_type,title,summary,duration_days,price_type,base_price,cover_image_url,itinerary_days,status,created_at,updated_at').eq('restaurant_id',restaurantId).order('updated_at',{ascending:false});
  if(!token)q=q.eq('status','published');
  const {data,error}=await q;
  if(error)throw error;
  let requests=[];
  if(token){
   const {data:rows,error:requestError}=await client.from('itinerary_requests').select('*,property_itineraries!itinerary_requests_itinerary_id_fkey(title,price_type,base_price)').eq('restaurant_id',restaurantId).order('created_at',{ascending:false}).limit(200);
   if(requestError)throw requestError;requests=rows||[];
  }
  return NextResponse.json({ok:true,itineraries:data||[],requests});
 }catch(e){return fail(e.message||'Unable to load itineraries',e.status||500)}
}

export async function POST(req){
 try{
  const body=await req.json(),restaurantId=String(body.restaurant_id||'');
  if(!restaurantId)return fail('restaurant_id is required');
  const client=adminDb();
  if(body.action==='save'){
   const {user}=await owner(req,restaurantId);
   const title=String(body.title||'').trim(),type=String(body.hospitality_type||'hotel');
   if(!title)return fail('Itinerary title is required');
   if(!allowedTypes.has(type))return fail('Unsupported property type');
   const days=Array.isArray(body.itinerary_days)?body.itinerary_days:[];
   const duration=Math.max(1,Math.min(30,Number(body.duration_days)||1));
   if(days.length>duration)return fail('Itinerary has more days than its duration');
   const payload={restaurant_id:restaurantId,hospitality_type:type,title,summary:String(body.summary||'').slice(0,1200),
    duration_days:duration,price_type:['per_person','per_booking','included'].includes(body.price_type)?body.price_type:'per_person',
    base_price:Math.max(0,Number(body.base_price)||0),cover_image_url:(typeof body.cover_image_url==='string'&&/^https:\/\//i.test(body.cover_image_url)?body.cover_image_url.slice(0,2048):null),itinerary_days:days.slice(0,30),status:['draft','published','inactive'].includes(body.status)?body.status:'draft',
    created_by:user.id,updated_at:new Date().toISOString()};
   const query=body.id?client.from('property_itineraries').update(payload).eq('id',body.id).eq('restaurant_id',restaurantId).select().single():
    client.from('property_itineraries').insert(payload).select().single();
   const {data,error}=await query;if(error)throw error;
   return NextResponse.json({ok:true,itinerary:data});
  }
  if(body.action==='delete'){
   await owner(req,restaurantId);
   const {error}=await client.from('property_itineraries').delete().eq('id',body.id).eq('restaurant_id',restaurantId);
   if(error)throw error;return NextResponse.json({ok:true});
  }
  if(body.action==='update_request'){
   const {user,client:ownerClient}=await owner(req,restaurantId);
   const {data:current,error:currentError}=await ownerClient.from('itinerary_requests').select('*,property_itineraries!itinerary_requests_itinerary_id_fkey(price_type,base_price)').eq('id',body.id).eq('restaurant_id',restaurantId).single();
   if(currentError)throw currentError;
   if(['confirmed','cancelled','rejected','expired'].includes(current.status))return fail('This experience request is already closed',409);
   const requestedStatus=String(body.status||'quoted');
   const allowedTransitions={
    pending:['quoted','rejected'],
    quoted:['quoted','approved','payment_pending','rejected','cancelled'],
    approved:['approved','payment_pending','cancelled'],
    payment_pending:['payment_pending','approved','cancelled']
   };
   if(!allowedTransitions[current.status]?.includes(requestedStatus))return fail(`Invalid status transition: ${current.status} → ${requestedStatus}`,409);
   let quote=Number(body.owner_quote);
   const itinerary=current.property_itineraries;
   if((!Number.isFinite(quote)||quote<0)&&itinerary){quote=itinerary.price_type==='included'?0:itinerary.price_type==='per_booking'?Number(itinerary.base_price||0):Number(itinerary.base_price||0)*(Number(current.adults||1)+Number(current.children||0)*0.5);}
   if(!Number.isFinite(quote)||quote<0)return fail('Enter a valid quotation amount');
   if(requestedStatus==='payment_pending'&&quote<=0)return fail('A positive approved quotation is required before requesting payment');
   const breakdown={currency:'INR',price_type:itinerary?.price_type||'custom_quote',adults:Number(current.adults||1),children:Number(current.children||0),adult_rate:Number(itinerary?.base_price||0),child_rate:Number((Number(itinerary?.base_price||0)*0.5).toFixed(2)),subtotal:quote,tax:0,total:quote,calculation:'Property quotation is authoritative; tax is not added unless configured separately.'};
   const patch={status:requestedStatus,owner_quote:quote,price_breakdown:breakdown,owner_notes:String(body.owner_notes||'').slice(0,2000),updated_at:new Date().toISOString()};
   if(requestedStatus==='quoted'&&!current.quoted_at){patch.quoted_at=new Date().toISOString();patch.quote_expires_at=new Date(Date.now()+7*86400000).toISOString();}
   if(requestedStatus==='approved'&&!current.customer_approved_at)patch.customer_approved_at=new Date().toISOString();
   if(requestedStatus==='payment_pending'&&!current.customer_approved_at)patch.customer_approved_at=new Date().toISOString();
   if(requestedStatus==='cancelled'){patch.cancelled_at=new Date().toISOString();patch.cancellation_reason=String(body.owner_notes||'Cancelled by property').slice(0,500);}
   const {data,error}=await ownerClient.from('itinerary_requests').update(patch).eq('id',body.id).eq('restaurant_id',restaurantId).select().single();
   if(error)throw error;return NextResponse.json({ok:true,request:data});
  }
  if(body.action==='record_offline_payment'){
   const {user,client:ownerClient}=await owner(req,restaurantId);
   const {data:current,error:currentError}=await ownerClient.from('itinerary_requests').select('id,status,owner_quote,paid_amount,paid_at').eq('id',body.id).eq('restaurant_id',restaurantId).single();
   if(currentError)throw currentError;
   if(!['approved','payment_pending'].includes(current.status))return fail('Approve the experience and request payment before recording collection',409);
   if(current.paid_at)return fail('This experience is already fully paid',409);
   const quote=Number(current.owner_quote||0),paidSoFar=Number(current.paid_amount||0),amount=Number(body.amount);
   const method=String(body.payment_method||'').trim(),reference=String(body.payment_reference||'').trim();
   if(!Number.isFinite(amount)||amount<=0)return fail('Enter a valid received amount');
   if(amount>quote-paidSoFar+0.01)return fail('Received amount cannot exceed the remaining balance');
   if(!['cash','upi','bank_transfer','card','other'].includes(method))return fail('Select a valid payment method');
   if(reference.length>120)return fail('Payment reference is too long');
   const nextPaid=Number((paidSoFar+amount).toFixed(2)),fullyPaid=nextPaid+0.01>=quote;
   const {data,error}=await ownerClient.from('itinerary_requests').update({
    paid_amount:nextPaid,paid_at:fullyPaid?new Date().toISOString():null,
    payment_method:method,payment_reference:reference||null,
    payment_recorded_by:user.id,payment_recorded_at:new Date().toISOString(),
    status:fullyPaid?'confirmed':'payment_pending',confirmed_at:fullyPaid?new Date().toISOString():null,updated_at:new Date().toISOString()
   }).eq('id',body.id).eq('restaurant_id',restaurantId).select().single();
   if(error)throw error;
   return NextResponse.json({ok:true,request:data,fully_paid:fullyPaid});
  }
  if(body.action==='request'){
   const bookingCode=String(body.booking_code||'').trim(),phone=String(body.guest_phone||'').replace(/\D/g,'');
   if(!bookingCode||phone.length<8)return fail('A valid room booking and guest mobile are required');
   // Verify the booking against the existing HMS reservation record before accepting an itinerary request.
   const stayType=String(body.hospitality_type||'hotel');
   let reservation=null,guest=null;
   if(['homestay','guest_house','cottage'].includes(stayType)){
    let query=client.from('anaira_stay_reservations').select('id,restaurant_id,reservation_code,guest_name,guest_phone,guest_email,check_in,check_out,adults,children').eq('restaurant_id',restaurantId);
    query=body.reservation_id?query.eq('id',body.reservation_id):query.eq('reservation_code',bookingCode);
    const {data,error}=await query.maybeSingle();
    if(error)throw error;reservation=data;
    if(reservation)guest={phone:reservation.guest_phone,full_name:reservation.guest_name,email:reservation.guest_email};
   }else if(stayType==='camp'){
    let query=client.from('camp_reservations').select('id,restaurant_id,reservation_code,guest_name,guest_phone,guest_email,check_in,check_out,adults,children').eq('restaurant_id',restaurantId);
    query=body.reservation_id?query.eq('id',body.reservation_id):query.eq('reservation_code',bookingCode);
    const {data,error}=await query.maybeSingle();
    if(error)throw error;reservation=data;
    if(reservation)guest={phone:reservation.guest_phone,full_name:reservation.guest_name,email:reservation.guest_email};
    if(!reservation){
     let hmsQuery=client.from('hms_reservations').select('id,restaurant_id,reservation_code,guest_id,check_in,check_out,adults,children').eq('restaurant_id',restaurantId);
     hmsQuery=body.reservation_id?hmsQuery.eq('id',body.reservation_id):hmsQuery.eq('reservation_code',bookingCode);
     const {data:hmsRow,error:hmsError}=await hmsQuery.maybeSingle();if(hmsError)throw hmsError;reservation=hmsRow;
     if(reservation){const {data:g}=await client.from('hms_guests').select('phone,full_name,email').eq('id',reservation.guest_id).maybeSingle();guest=g;}
    }
   }else{
    let query=client.from('hms_reservations').select('id,restaurant_id,reservation_code,guest_id,check_in,check_out,adults,children').eq('restaurant_id',restaurantId);
    query=body.reservation_id?query.eq('id',body.reservation_id):query.eq('reservation_code',bookingCode);
    const {data,error}=await query.maybeSingle();
    if(error)throw error;reservation=data;
    if(reservation){const {data:g}=await client.from('hms_guests').select('phone,full_name,email').eq('id',reservation.guest_id).maybeSingle();guest=g;}
   }
   if(!reservation)return fail('The room reservation could not be verified. Please contact the property.',403);
   // When the caller supplies both identifiers, require them to resolve to the same reservation.
   if(String(reservation.reservation_code||'').trim().toLowerCase()!==bookingCode.toLowerCase())return fail('Booking code does not match the supplied reservation',403);
   const storedPhone=String(guest?.phone||'').replace(/\D/g,'');
   if(storedPhone.length<8||storedPhone.slice(-10)!==phone.slice(-10))return fail('Booking phone verification failed',403);
   const type=body.request_type==='ready_made'?'ready_made':'custom';
   // A stay of N nights spans N+1 calendar days (arrival through departure).
   const stayDays=Math.max(1,Math.round((new Date(reservation.check_out)-new Date(reservation.check_in))/86400000)+1);
   let itineraryId=null;
   if(type==='ready_made'){
    if(!body.itinerary_id)return fail('Please choose a published property itinerary');
    const {data:chosen,error:chosenError}=await client.from('property_itineraries').select('id,duration_days,status,hospitality_type').eq('id',body.itinerary_id).eq('restaurant_id',restaurantId).eq('status','published').maybeSingle();
    if(chosenError)throw chosenError;
    if(!chosen)return fail('The selected itinerary is no longer available');
    if(chosen.duration_days>stayDays)return fail('The selected itinerary is longer than the reserved stay');
    if(chosen.hospitality_type!==stayType)return fail('The selected itinerary does not match this property type');
    itineraryId=chosen.id;
   }
   if(type==='custom'&&Number(body.request_details?.days||0)>stayDays)return fail('Customized itinerary cannot exceed the reserved stay duration');
   const detailsJson=body.request_details&&typeof body.request_details==='object'?JSON.stringify(body.request_details):'{}';
   if(detailsJson.length>12000)return fail('Itinerary request details are too long');
   const safeDetails=JSON.parse(detailsJson);
   if(type==='custom'&&!['interests','activities','meals','notes','must_visit'].some(key=>String(safeDetails[key]||'').trim()))return fail('Please add at least one customization preference');
   const activeStatuses=['pending','quoted','approved','payment_pending'];
   const {data:existingRequest,error:existingError}=await client.from('itinerary_requests').select('*').eq('restaurant_id',restaurantId).eq('reservation_id',reservation.id).eq('request_type',type).in('status',activeStatuses).order('created_at',{ascending:false}).limit(1).maybeSingle();
   if(existingError)throw existingError;
   if(existingRequest)return NextResponse.json({ok:true,request:existingRequest,reused:true});
   const insert={restaurant_id:restaurantId,itinerary_id:itineraryId,reservation_id:reservation.id,booking_code:bookingCode,
    itinerary_booking_code:`EXP-${crypto.randomUUID().replace(/-/g,'').slice(0,10).toUpperCase()}`,
    guest_name:guest?.full_name||null,guest_phone:guest.phone,guest_email:guest.email||null,request_type:type,
    check_in:reservation.check_in,check_out:reservation.check_out,adults:Number(reservation.adults)||1,children:Number(reservation.children)||0,
    request_details:safeDetails,status:'pending'};
   const {data,error}=await client.from('itinerary_requests').insert(insert).select().single();
   if(error?.code==='23505'){
    // A concurrent request may win the partial unique-index race; return that active request.
    const {data:active,error:activeError}=await client.from('itinerary_requests').select('*').eq('restaurant_id',restaurantId).eq('reservation_id',reservation.id).eq('request_type',type).in('status',activeStatuses).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(activeError)throw activeError;
    if(active)return NextResponse.json({ok:true,request:active,reused:true});
   }
   if(error)throw error;return NextResponse.json({ok:true,request:data});
  }
  return fail('Unsupported action');
 }catch(e){return fail(e.message||'Itinerary request failed',e.status||500)}
}
