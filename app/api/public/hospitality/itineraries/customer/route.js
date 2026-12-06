import {NextResponse} from 'next/server';
import {adminDb} from '../../../../../../lib/server/provider';
import {enforceRateLimit} from '../../../../../../lib/server/rateLimit.js';
import {createRazorpayAdapter} from '../../../../../../lib/integrations/razorpay';
import {createStripeAdapter} from '../../../../../../lib/integrations/stripe';
export const runtime='nodejs';
const digits=v=>String(v||'').replace(/\\D/g,'');
const normalize=v=>digits(v).slice(-10);
const fail=(error,status=400)=>NextResponse.json({ok:false,error},{status,headers:{'Cache-Control':'no-store'}});
async function verifyReservation(db,row,phone){
 const type=String(row.hospitality_type||row.property_itineraries?.hospitality_type||'hotel');
 let table=['homestay','guest_house','cottage'].includes(type)?'anaira_stay_reservations':type==='camp'?'camp_reservations':'hms_reservations';
 let q=db.from(table).select('*').eq('id',row.reservation_id).eq('restaurant_id',row.restaurant_id);
 const {data:r,error}=await q.maybeSingle();if(error)throw error;if(!r||String(r.reservation_code||'')!==String(row.booking_code||''))return false;
 let stored=r.guest_phone;
 if(table==='hms_reservations'){
  const {data:g,error:ge}=await db.from('hms_guests').select('phone').eq('id',r.guest_id).maybeSingle();if(ge)throw ge;stored=g?.phone;
 }
 return normalize(stored)===phone;
}
export async function POST(req){
 try{
  const b=await req.json(),restaurantId=String(b.restaurant_id||'').trim(),bookingCode=String(b.booking_code||'').trim(),experienceCode=String(b.itinerary_booking_code||'').trim(),phone=normalize(b.guest_phone),action=String(b.action||'');
  if(!restaurantId||!bookingCode||!experienceCode||phone.length!==10)return fail('Property, room booking code, experience booking ID and valid mobile are required');
  await enforceRateLimit(req,{scope:'public-itinerary-customer',limit:5,windowSeconds:300,keyParts:[restaurantId,bookingCode,experienceCode]});
  const db=adminDb();
  const {data:row,error}=await db.from('itinerary_requests').select('*,property_itineraries(price_type,base_price,hospitality_type)').eq('restaurant_id',restaurantId).eq('booking_code',bookingCode).eq('itinerary_booking_code',experienceCode).maybeSingle();
  if(error)throw error;if(!row||normalize(row.guest_phone)!==phone)return fail('Booking verification failed',403);
  if(!await verifyReservation(db,row,phone))return fail('The linked room reservation could not be verified',403);
  const now=new Date();
  if(action==='accept'||action==='reject'){
   if(row.status!=='quoted')return fail('Only an active quotation can be accepted or rejected',409);
   if(row.quote_expires_at&&new Date(row.quote_expires_at).getTime()<=now.getTime()){
    await db.from('itinerary_requests').update({status:'expired',updated_at:now.toISOString()}).eq('id',row.id).eq('status','quoted');
    return fail('This quotation has expired. Please contact the property for a revised quote.',410);
   }
   if(action==='accept'){
    const {data,error:updateError}=await db.from('itinerary_requests').update({status:'approved',customer_approved_at:now.toISOString(),updated_at:now.toISOString()}).eq('id',row.id).eq('status','quoted').select().maybeSingle();
    if(updateError)throw updateError;if(!data)return fail('Quotation status changed. Refresh and try again.',409);
    return NextResponse.json({ok:true,status:data.status});
   }
   const {error:updateError}=await db.from('itinerary_requests').update({status:'rejected',updated_at:now.toISOString()}).eq('id',row.id).eq('status','quoted');
   if(updateError)throw updateError;return NextResponse.json({ok:true,status:'rejected'});
  }
  if(action==='pay'){
   if(row.status!=='approved')return fail('Accept the property quotation before payment',409);
   if(row.quote_expires_at&&new Date(row.quote_expires_at).getTime()<=now.getTime())return fail('Quotation has expired',410);
   const amount=Number(row.owner_quote);if(!Number.isFinite(amount)||amount<0)return fail('The property has not provided a valid quotation',409);
   if(amount===0){
    const {data:confirmed,error:confirmError}=await db.from('itinerary_requests').update({status:'confirmed',confirmed_at:now.toISOString(),updated_at:now.toISOString()}).eq('id',row.id).eq('status','approved').select().maybeSingle();
    if(confirmError)throw confirmError;if(!confirmed)return fail('Experience status changed. Refresh and try again.',409);
    return NextResponse.json({ok:true,status:'confirmed',amount:0});
   }
   const provider=['razorpay','stripe','manual'].includes(b.provider)?b.provider:'razorpay';
   const key=`itinerary:${row.id}:${Math.round(amount*100)}:${row.quoted_at||row.updated_at}`;
   const {data:intent,error:rpcError}=await db.rpc('anaira_phase2_create_payment_intent',{p_restaurant_id:restaurantId,p_reference_type:'itinerary_request',p_reference_id:row.id,p_amount:amount,p_provider:provider,p_idempotency_key:key});
   if(rpcError)throw rpcError;if(!intent?.id)throw new Error('Payment intent could not be created');
   let providerData={mode:'manual'};
   if(provider==='razorpay'){
    if(!process.env.RAZORPAY_KEY_ID||!process.env.RAZORPAY_KEY_SECRET)return fail('Razorpay is not configured',503);
    let order=intent.provider_order_id?{id:intent.provider_order_id}:await createRazorpayAdapter({keyId:process.env.RAZORPAY_KEY_ID,keySecret:process.env.RAZORPAY_KEY_SECRET}).createPayment({amount,currency:row.price_currency||'INR',receipt:`exp-${row.id.slice(0,20)}`,notes:{restaurant_id:restaurantId,reference_type:'itinerary_request',reference_id:row.id}});
    if(!order?.id)throw new Error('Razorpay order creation failed');
    const {error:saveError}=await db.from('anaira_payment_intents').update({provider_order_id:order.id,status:'pending'}).eq('id',intent.id);if(saveError)throw saveError;
    providerData={name:'razorpay',order_id:order.id,key_id:process.env.RAZORPAY_KEY_ID,currency:order.currency||row.price_currency||'INR',amount:order.amount||Math.round(amount*100)};
   }else if(provider==='stripe'){
    if(!process.env.STRIPE_SECRET_KEY)return fail('Stripe is not configured',503);
    const pi=intent.provider_payment_id?{id:intent.provider_payment_id}:await createStripeAdapter({secretKey:process.env.STRIPE_SECRET_KEY}).createPayment({amount,currency:(row.price_currency||'INR').toLowerCase(),metadata:{restaurant_id:restaurantId,reference_type:'itinerary_request',reference_id:row.id}});
    if(!pi?.id)throw new Error('Stripe payment initialization failed');
    const {error:saveError}=await db.from('anaira_payment_intents').update({provider_payment_id:pi.id,status:'pending',metadata:{client_secret:pi.client_secret||null}}).eq('id',intent.id);if(saveError)throw saveError;
    providerData={name:'stripe',payment_intent_id:pi.id,client_secret:pi.client_secret};
   }
   const {error:updateError}=await db.from('itinerary_requests').update({status:'payment_pending',payment_intent_id:intent.id,updated_at:now.toISOString()}).eq('id',row.id).eq('status','approved');
   if(updateError)throw updateError;
   return NextResponse.json({ok:true,payment_intent_id:intent.id,provider,provider_data:providerData,amount,currency:row.price_currency||'INR'});
  }
  if(action==='cancel'){
   if(['confirmed','cancelled','rejected','expired'].includes(row.status))return fail('This experience booking cannot be cancelled in its current state',409);
   if(row.payment_intent_id){
    const {data:p,error:pe}=await db.from('anaira_payment_intents').select('id,status,amount,provider,provider_payment_id').eq('id',row.payment_intent_id).maybeSingle();if(pe)throw pe;
    if(p?.status==='paid')return fail('This booking has a captured payment. Please contact the property to process the cancellation and refund.',409);
   }
   const {error:updateError}=await db.from('itinerary_requests').update({status:'cancelled',cancelled_at:now.toISOString(),cancellation_reason:String(b.reason||'Customer cancellation').slice(0,500),updated_at:now.toISOString()}).eq('id',row.id);
   if(updateError)throw updateError;return NextResponse.json({ok:true,status:'cancelled',refund_required:false});
  }
  return fail('Unsupported customer action');
 }catch(e){return fail(e.message||'Experience action failed',e.status||500);}
}
