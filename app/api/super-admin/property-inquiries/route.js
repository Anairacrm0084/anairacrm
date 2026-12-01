import {NextResponse} from 'next/server';
import {randomBytes,createHash} from 'node:crypto';
import {userDb,adminDb} from '../../../../lib/server/provider';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const fail=(message,status=400)=>NextResponse.json({ok:false,error:message},{status});

async function authorize(req){
  const h=req.headers.get('authorization')||'';
  if(!h.startsWith('Bearer '))throw Object.assign(new Error('Authentication required'),{status:401});
  const token=h.slice(7).trim(),userClient=userDb(token);
  const {data:{user},error}=await userClient.auth.getUser(token);
  if(error||!user)throw Object.assign(new Error('Invalid or expired session'),{status:401});
  const {data:profile,error:pe}=await userClient.from('profiles').select('id,role,is_super_admin').eq('id',user.id).maybeSingle();
  if(pe)throw pe;
  if(!profile?.is_super_admin&&profile?.role!=='super_admin')throw Object.assign(new Error('Super Admin access required'),{status:403});
  return {user,userClient,admin:adminDb()};
}
const hash=value=>createHash('sha256').update(String(value)).digest('hex');
const makePropertyId=()=> 'ANR-'+randomBytes(5).toString('hex').toUpperCase();

export async function GET(req){
 try{
  const {admin}=await authorize(req);
  const {data,error}=await admin.from('anaira_property_listing_inquiries')
   .select('id,property_name,contact_name,email,phone,property_type,address,city,state,units,website,message,status,created_at,restaurant_id,anaira_property_id,review_note,reviewed_at')
   .order('created_at',{ascending:false}).limit(500);
  if(error)throw error;
  return NextResponse.json({ok:true,inquiries:data||[]});
 }catch(e){return fail(e.message||'Unable to load applications',e.status||500)}
}

export async function PATCH(req){
 try{
  const {user,userClient,admin}=await authorize(req);
  const body=await req.json(),id=String(body.inquiry_id||''),action=String(body.action||'');
  if(!id||!['approve','reject','contacted'].includes(action))return fail('inquiry_id and a supported action are required');
  const {data:inquiry,error:ie}=await admin.from('anaira_property_listing_inquiries').select('*').eq('id',id).maybeSingle();
  if(ie)throw ie;if(!inquiry)return fail('Application not found',404);
  if(inquiry.restaurant_id||inquiry.anaira_property_id)return fail('This application has already been converted to a property',409);
  const now=new Date().toISOString();
  if(action==='contacted'){
   const {error}=await admin.from('anaira_property_listing_inquiries').update({status:'contacted',reviewed_at:now,reviewed_by:user.id,review_note:String(body.note||'').slice(0,2000)}).eq('id',id);
   if(error)throw error;
   return NextResponse.json({ok:true,status:'contacted'});
  }
  if(action==='reject'){
   const {error}=await admin.from('anaira_property_listing_inquiries').update({status:'rejected',reviewed_at:now,reviewed_by:user.id,review_note:String(body.note||'').slice(0,2000)}).eq('id',id);
   if(error)throw error;
   return NextResponse.json({ok:true,status:'rejected'});
  }

  const businessType=inquiry.property_type==='camp'?'camping':'hotel_resort';
  const slug=(inquiry.property_name||'property').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+randomBytes(3).toString('hex');
  const {data:restaurantId,error:rpcError}=await userClient.rpc('anaira_create_property',{
   p_name:inquiry.property_name,p_slug:slug,p_email:inquiry.email,p_phone:inquiry.phone,p_address:inquiry.address
  });
  if(rpcError)throw rpcError;
  if(!restaurantId)throw new Error('Property creation did not return a property ID');

  const hospitalityType=inquiry.property_type;
  const {error:updateError}=await admin.from('restaurants').update({
   business_type:businessType,owner_name:inquiry.contact_name,website:inquiry.website||null,
   city:inquiry.city,state:inquiry.state,country:'India',hospitality_type:hospitalityType,
   hospitality_types:[hospitalityType]
  }).eq('id',restaurantId);
  if(updateError)throw updateError;
  const {error:workspaceError}=await admin.from('anaira_business_workspaces').upsert({
   business_id:restaurantId,business_type:businessType,setup_status:'configured',
   settings:{source:'wordpress_property_application',inquiry_id:id,property_type:hospitalityType,units:inquiry.units}
  },{onConflict:'business_id'});
  if(workspaceError)throw workspaceError;

  const propertyId=makePropertyId(),pairingCode=randomBytes(4).readUInt32BE(0).toString().padStart(10,'0').slice(0,8);
  const {error:pairError}=await admin.from('anaira_wordpress_property_connections').insert({
   restaurant_id:restaurantId,anaira_property_id:propertyId,pairing_code_hash:hash(pairingCode),
   pairing_expires_at:new Date(Date.now()+30*60*1000).toISOString()
  });
  if(pairError)throw pairError;
  const {error:inquiryUpdateError}=await admin.from('anaira_property_listing_inquiries').update({
   status:'approved',restaurant_id:restaurantId,anaira_property_id:propertyId,
   reviewed_at:now,reviewed_by:user.id,review_note:String(body.note||'').slice(0,2000)
  }).eq('id',id);
  if(inquiryUpdateError)throw inquiryUpdateError;
  return NextResponse.json({ok:true,status:'approved',restaurant_id:restaurantId,anaira_property_id:propertyId,pairing_code:pairingCode,pairing_expires_at:new Date(Date.now()+30*60*1000).toISOString()});
 }catch(e){return fail(e.message||'Application action failed',e.status||500)}
}
