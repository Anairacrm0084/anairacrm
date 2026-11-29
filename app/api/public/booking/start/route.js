import {NextResponse} from 'next/server';
import {enforceRateLimit} from '../../../../../lib/server/rateLimit.js';
import {adminDb} from '../../../../../lib/server/provider';
import {createHash,randomBytes} from 'crypto';

export const runtime='nodejs';

const HOTEL_RPC='anaira_start_verified_hotel_booking_transaction_v3';
const CAMP_RPC='anaira_start_public_camp_booking_calendar';
const STAY_RPC='anaira_start_public_stay_booking_calendar';

function bad(message){return NextResponse.json({ok:false,error:message},{status:400})}
const sha=value=>createHash('sha256').update(String(value)).digest('hex');
const emailNorm=value=>String(value||'').trim().toLowerCase();
const phoneNorm=value=>String(value||'').replace(/\D/g,'');
async function readOtpPolicy(db){
 const keys=['guest_phone_otp_enabled','guest_email_otp_enabled'];
 const {data,error}=await db.from('anaira_platform_settings').select('key,value').in('key',keys);
 if(error) throw error;
 const values=Object.fromEntries((data||[]).map(row=>[row.key,row.value?.value??row.value]));
 return {phone:values.guest_phone_otp_enabled===undefined?true:values.guest_phone_otp_enabled===true,email:values.guest_email_otp_enabled===true};
}
async function verifiedChallenge(db,id,tenant,channel,destination){
 if(!id||!destination)return false;
 const {data,error}=await db.from('anaira_guest_otp_challenges').select('id,verified_at,expires_at').eq('id',id).eq('tenant_id',tenant).eq('channel',channel).eq('destination_hash',sha(`${channel}:${destination}`)).maybeSingle();
 if(error)throw error;
 return !!data?.verified_at&&new Date(data.verified_at).getTime()>=Date.now()-30*60*1000&&new Date(data.expires_at).getTime()>Date.now();
}

async function deliverPropertyBookingEmails(db,tenantId,entityType,entityId){
 if(!entityId)return {status:'not_found',sent:0};
 const apiKey=process.env.RESEND_API_KEY,from=process.env.RESEND_FROM||process.env.SEO_REPORT_FROM;
 if(!apiKey||!from)return {status:'provider_not_configured',sent:0};
 const {data:jobs,error}=await db.from('anaira_notification_queue').select('id,recipient,subject,body,payload,attempts,max_attempts')
  .eq('restaurant_id',tenantId).eq('channel','email').eq('template_key','new_hospitality_booking')
  .eq('status','queued').contains('payload',{source_entity_type:entityType,source_entity_id:entityId}).limit(20);
 if(error)throw error;
 let sent=0,failed=0;
 for(const job of jobs||[]){
  const {data:claim,error:claimError}=await db.from('anaira_notification_queue')
   .update({status:'processing',attempts:Number(job.attempts||0)+1,updated_at:new Date().toISOString()})
   .eq('id',job.id).eq('status','queued').select('id').maybeSingle();
  if(claimError)throw claimError;
  if(!claim)continue;
  try{
   const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},body:JSON.stringify({from,to:[job.recipient],subject:job.subject||'New booking received — ANAIRA Stays',text:job.body||'A new booking has been received for your property.'})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.message||'Resend rejected booking email');
   await db.from('anaira_notification_queue').update({status:'sent',provider:'resend',provider_message_id:result.id||null,sent_at:new Date().toISOString(),last_error:null,updated_at:new Date().toISOString()}).eq('id',job.id);
   sent++;
  }catch(error){
   const attempt=Number(job.attempts||0)+1;
   const exhausted=attempt>=Number(job.max_attempts||3);
   const retryAt=new Date(Date.now()+Math.min(3600000,60000*(2**attempt))).toISOString();
   await db.from('anaira_notification_queue').update({
    status:exhausted?'failed':'queued',
    scheduled_at:retryAt,
    last_error:String(error?.message||'Email delivery failed').slice(0,1000),
    updated_at:new Date().toISOString()
   }).eq('id',job.id);
   failed++;
  }
 }
 return {status:failed?'partial':(sent?'sent':'no_recipients'),sent,failed};
}

async function createTrustedChallenge(db,tenant,channel,destination){
 const now=new Date().toISOString();
 const {data,error}=await db.from('anaira_guest_otp_challenges').insert({
  tenant_id:tenant,channel,destination_hash:sha(`${channel}:${destination}`),
  destination_masked:channel==='email'?`${destination.slice(0,2)}***@${destination.split('@')[1]||''}`:`${'*'.repeat(Math.max(0,destination.length-4))}${destination.slice(-4)}`,
  otp_hash:sha(randomBytes(32).toString('hex')),attempts:0,max_attempts:5,
  expires_at:new Date(Date.now()+30*60*1000).toISOString(),verified_at:now,last_sent_at:now
 }).select('id').single();
 if(error)throw error;
 return data.id;
}

export async function POST(req){
 try{
  await enforceRateLimit(req,{scope:'public-booking:start',limit:10,windowSeconds:60});
    const b=await req.json();
    const type=String(b?.hospitality_type||'hotel').toLowerCase();
    if(!['hotel','camp','homestay','guest_house','cottage'].includes(type)) return bad('Unsupported hospitality type.');
    for(const k of ['property_id','guest_name','guest_phone','check_in','check_out','unit_type_id','rate_plan_id']) if(!b?.[k]) return bad(`${k} is required`);
    const db=adminDb();
    const policy=await readOtpPolicy(db);
    const otpTenantId=b.restaurant_id||b.property_id;
    const email=emailNorm(b.guest_email), phone=phoneNorm(b.guest_phone);
    let verificationId=null,verificationChannel=null;
    if(policy.phone&&!await verifiedChallenge(db,b.phone_verification_id,otpTenantId,'phone',phone)) return bad('Please verify the guest phone number before booking.');
    if(policy.email&&!await verifiedChallenge(db,b.email_verification_id,otpTenantId,'email',email)) return bad('Please verify the guest email address before booking.');
    if(policy.email){verificationId=b.email_verification_id;verificationChannel='email';}
    else if(policy.phone&&email){verificationId=await createTrustedChallenge(db,otpTenantId,'email',email);verificationChannel='email';}
    else if(policy.phone){verificationId=b.phone_verification_id;verificationChannel='phone';}
    else {verificationChannel=email?'email':'phone';const destination=email||phone;if(!destination)return bad('A guest email or phone number is required.');verificationId=await createTrustedChallenge(db,otpTenantId,verificationChannel,destination);}

    let rpc,args;
    if(type==='hotel'){
      rpc=HOTEL_RPC;
      args={p_tenant_id:b.property_id,p_guest_name:b.guest_name,p_guest_phone:b.guest_phone,p_guest_email:b.guest_email||null,p_check_in:b.check_in,p_check_out:b.check_out,p_room_type_id:b.unit_type_id,p_rate_plan_id:b.rate_plan_id,p_adults:Number(b.adults||1),p_children:Number(b.children||0),p_coupon_code:b.coupon_code||null,p_addons:b.addons||{},p_idempotency_key:b.idempotency_key||null,p_source:b.source||'anaira-hotel-store',p_verification_id:verificationId,p_customer_id:b.customer_id||null,p_corporate_code:b.corporate_code||null,p_negotiated_code:b.negotiated_code||null};
    }else if(type==='camp'){
      rpc=CAMP_RPC;
      args={p_restaurant_id:b.property_id,p_guest_name:b.guest_name,p_guest_phone:b.guest_phone,p_guest_email:b.guest_email||null,p_check_in:b.check_in,p_check_out:b.check_out,p_unit_type_id:b.unit_type_id,p_rate_plan_id:b.rate_plan_id,p_adults:Number(b.adults||1),p_children:Number(b.children||0),p_idempotency_key:b.idempotency_key||null,p_source:b.source||'anaira-camping-store',p_verification_id:verificationId};
    }else{
      rpc=STAY_RPC;
      args={p_restaurant_id:b.restaurant_id||b.property_id,p_property_id:b.property_id,p_stay_type:type,p_guest_name:b.guest_name,p_guest_phone:b.guest_phone,p_guest_email:b.guest_email||null,p_check_in:b.check_in,p_check_out:b.check_out,p_unit_type_id:b.unit_type_id,p_rate_plan_id:b.rate_plan_id,p_adults:Number(b.adults||1),p_children:Number(b.children||0),p_idempotency_key:b.idempotency_key||null,p_source:b.source||`anaira-${type}-store`,p_verification_id:verificationId};
    }
    const {data,error}=await db.rpc(rpc,args);
    if(error) throw error;
    const result=Array.isArray(data)?data[0]:data;
    // The database booking trigger creates per-admin/manager in-app alerts and email queue rows.
    // Dispatch the matching property's email rows now, after the booking RPC transaction commits.
    let notificationDelivery={status:'queued',sent:0};
    try{
      let entityType=type==='hotel'?'hms_reservations':type==='camp'?'camp_reservations':'anaira_stay_reservations';
      let entityId=result?.reservation_id||null;
      if(type==='hotel'&&result?.booking_id){
        const {data:hms}=await db.from('hms_reservations').select('id').eq('booking_engine_reservation_id',result.booking_id).limit(1).maybeSingle();
        entityId=hms?.id||null;
      }
      const notificationTenantId=(type==='homestay'||type==='guest_house'||type==='cottage')?(b.restaurant_id||b.property_id):b.property_id;      notificationDelivery=await deliverPropertyBookingEmails(db,notificationTenantId,entityType,entityId);
    }catch(notificationError){
      console.error('[ANAIRA booking notifications] Email dispatch failed:',notificationError?.message||notificationError);
      notificationDelivery={status:'dispatch_failed',sent:0};
    }
    return NextResponse.json({...result,verification_id:verificationId,verification_channel:verificationChannel,notification_delivery:notificationDelivery});
  }catch(e){return NextResponse.json({ok:false,error:e?.message||'Booking creation failed'},{status:400})}
}
