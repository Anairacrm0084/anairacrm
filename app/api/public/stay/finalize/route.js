import {NextResponse} from 'next/server';
import {createHash} from 'crypto';
import {enforceRateLimit} from '../../../../../lib/server/rateLimit.js';
import {adminDb} from '../../../../../lib/server/provider';

export const runtime='nodejs';
const hash=value=>createHash('sha256').update(String(value)).digest('hex');
const normalizePhone=value=>String(value||'').replace(/\D/g,'');
const normalizeEmail=value=>String(value||'').trim().toLowerCase();

export async function POST(req){
 try{
  await enforceRateLimit(req,{scope:'public-stay:finalize',limit:8,windowSeconds:60});
  const b=await req.json();
  if(!b?.reservation_id||!b?.verification_id||!b?.channel) return NextResponse.json({ok:false,error:'Reservation and verified guest contact are required.'},{status:400});
  const db=adminDb();
  const {data:r,error:re}=await db.from('anaira_stay_reservations').select('id,restaurant_id,guest_phone,guest_email,status,reservation_code,total_amount').eq('id',b.reservation_id).maybeSingle();
  if(re) throw re;
  if(!r) return NextResponse.json({ok:false,error:'Reservation not found.'},{status:404});
  const channel=b.channel==='email'?'email':b.channel==='phone'?'phone':null;
  if(!channel) return NextResponse.json({ok:false,error:'Invalid verification channel.'},{status:400});
  const destination=channel==='email'?normalizeEmail(b.email):normalizePhone(b.phone);
  const expected=channel==='email'?normalizeEmail(r.guest_email):normalizePhone(r.guest_phone);
  if(!destination||destination!==expected) return NextResponse.json({ok:false,error:'Verified contact does not match the booking guest.'},{status:403});
  const {data:v,error:ve}=await db.from('anaira_guest_otp_challenges').select('id,verified_at,expires_at').eq('id',b.verification_id).eq('tenant_id',r.restaurant_id).eq('channel',channel).eq('destination_hash',hash(`${channel}:${destination}`)).maybeSingle();
  if(ve) throw ve;
  if(!v?.verified_at||new Date(v.verified_at).getTime()<Date.now()-30*60*1000||new Date(v.expires_at).getTime()<Date.now()) return NextResponse.json({ok:false,error:'Guest verification is missing or expired. Verify again.'},{status:403});
  if(r.status==='confirmed') return NextResponse.json({ok:true,state:'already_confirmed',status:'confirmed',reservation_id:r.id});
  if(r.status!=='payment_pending') throw new Error('This stay booking is no longer awaiting property approval.');
  const {data:hold,error:he}=await db.from('anaira_stay_inventory_holds').select('id,expires_at')
    .eq('reservation_id',r.id).eq('status','held').order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(he) throw he;
  if(!hold||new Date(hold.expires_at).getTime()<=Date.now()) throw new Error('Stay inventory hold expired. Please check availability again.');
  const method=b.payment_method==='pay_at_hotel'?'pay_at_stay':b.payment_method;
  const hasProof=method==='bank_transfer'||method==='qr_upi';
  const {error:ue}=await db.from('anaira_stay_reservations').update({
    payment_method:method,payment_reference:b.reference||null,payment_proof_url:b.proof_url||null,
    payment_status:hasProof?'proof_submitted':'pending',updated_at:new Date().toISOString()
  }).eq('id',r.id).eq('restaurant_id',r.restaurant_id).eq('status','payment_pending');
  if(ue) throw ue;
  const {error:te}=await db.from('anaira_stay_booking_transactions').update({
    state:hasProof?'payment_proof_submitted':'payment_pending',updated_at:new Date().toISOString(),
    payload:{payment_method:method,payment_reference:b.reference||null,payment_proof_url:b.proof_url||null,approval_required:true}
  }).eq('reservation_id',r.id);
  if(te) throw te;
  return NextResponse.json({ok:true,state:'pending_approval',status:'payment_pending',
    payment_status:hasProof?'proof_submitted':'pending',reservation_id:r.id,booking_code:r.reservation_code,approval_required:true});
 }catch(e){return NextResponse.json({ok:false,error:e?.message||'Booking finalization failed.'},{status:400});}
}
