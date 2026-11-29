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
    return NextResponse.json({...result,verification_id:verificationId,verification_channel:verificationChannel});
  }catch(e){return NextResponse.json({ok:false,error:e?.message||'Booking creation failed'},{status:400})}
}
