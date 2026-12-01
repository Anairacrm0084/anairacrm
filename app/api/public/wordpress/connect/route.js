import {NextResponse} from 'next/server';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {adminDb} from '../../../../../lib/server/provider';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const hash=value=>createHash('sha256').update(String(value)).digest('hex');
const fail=(message,status=400)=>NextResponse.json({ok:false,error:message},{status});
const safeEqual=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y)};
const normalizeSite=value=>{try{const u=new URL(String(value));if(!['http:','https:'].includes(u.protocol))return null;return u.origin.toLowerCase()}catch{return null}};

export async function POST(req){
 try{
  const body=await req.json(),propertyId=String(body.anaira_property_id||'').trim().toUpperCase();
  const pairingCode=String(body.pairing_code||'').trim(),site=normalizeSite(body.site_url);
  if(!/^ANR-[A-F0-9]{10}$/.test(propertyId)||!/^\d{8}$/.test(pairingCode)||!site)return fail('Valid Anaira Property ID, 8-digit pairing code and site URL are required');
  const admin=adminDb();
  const {data:record,error}=await admin.from('anaira_wordpress_property_connections').select('id,restaurant_id,pairing_code_hash,pairing_expires_at,connected_at').eq('anaira_property_id',propertyId).maybeSingle();
  if(error)throw error;
  if(!record)return fail('Property ID or pairing code is invalid',404);
  if(record.connected_at)return fail('This property is already connected. Contact Anaira support to re-pair.',409);
  if(new Date(record.pairing_expires_at).getTime()<Date.now())return fail('Pairing code has expired. Ask Super Admin to issue a new code.',410);
  if(!safeEqual(hash(pairingCode),record.pairing_code_hash))return fail('Property ID or pairing code is invalid',401);
  const token=randomBytes(48).toString('base64url'),now=new Date().toISOString();
  const {error:updateError}=await admin.from('anaira_wordpress_property_connections').update({
   connected_site_url:site,connection_token_hash:hash(token),connected_at:now,last_seen_at:now,
   pairing_code_hash:hash(randomBytes(32).toString('hex')),updated_at:now
  }).eq('id',record.id).is('connected_at',null);
  if(updateError)throw updateError;
  return NextResponse.json({ok:true,connected:true,anaira_property_id:propertyId,connection_token:token,restaurant_id:record.restaurant_id});
 }catch(e){console.error('[Anaira WordPress Connect]',e);return fail(e.message||'Unable to connect this WordPress site',500)}
}
