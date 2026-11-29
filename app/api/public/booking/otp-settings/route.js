import {NextResponse} from 'next/server';
import {adminDb} from '../../../../../lib/server/provider';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(){
  try{
    const db=adminDb();
    const keys=['guest_phone_otp_enabled','guest_email_otp_enabled'];
    const {data,error}=await db.from('anaira_platform_settings').select('key,value').in('key',keys);
    if(error) throw error;
    const values=Object.fromEntries((data||[]).map(row=>[row.key,row.value?.value??row.value]));
    return NextResponse.json({
      ok:true,
      phone_enabled:values.guest_phone_otp_enabled===undefined?true:values.guest_phone_otp_enabled===true,
      email_enabled:values.guest_email_otp_enabled===true
    },{headers:{'Cache-Control':'no-store, max-age=0'}});
  }catch(error){
    // Fail closed to the existing secure checkout behavior if settings cannot be read.
    return NextResponse.json({ok:true,phone_enabled:true,email_enabled:false,settings_fallback:true},{headers:{'Cache-Control':'no-store, max-age=0'}});
  }
}
