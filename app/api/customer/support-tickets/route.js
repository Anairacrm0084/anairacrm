import {NextResponse} from 'next/server';
import {userDb} from '../../../../lib/server/provider';
export const runtime='nodejs';
export async function POST(request){
 try{
  const auth=request.headers.get('authorization')||'';const token=auth.startsWith('Bearer ')?auth.slice(7):'';if(!token)return NextResponse.json({ok:false,error:'Sign in required.'},{status:401});
  const db=userDb(token);const {data:{user},error:authError}=await db.auth.getUser(token);if(authError||!user)return NextResponse.json({ok:false,error:'Invalid session.'},{status:401});
  const body=await request.json();const subject=String(body.subject||'').trim(),message=String(body.message||'').trim();if(subject.length<4||message.length<10)return NextResponse.json({ok:false,error:'Subject and message are required.'},{status:400});
  const ticket_number=`ANA-${Date.now().toString(36).toUpperCase()}`;
  const {data,error}=await db.from('anaira_customer_support_tickets').insert({ticket_number,user_id:user.id,category:String(body.category||'general').slice(0,60),subject:subject.slice(0,180),message:message.slice(0,10000),contact_email:String(body.contact_email||user.email||'').slice(0,254),contact_phone:String(body.contact_phone||'').slice(0,40)}).select('id,ticket_number,status,created_at').single();
  if(error)throw error;return NextResponse.json({ok:true,ticket:data},{status:201});
 }catch(e){return NextResponse.json({ok:false,error:e.message||'Unable to create support ticket.'},{status:500});}
}
