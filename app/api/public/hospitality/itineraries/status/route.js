import {NextResponse} from 'next/server';
import {adminDb} from '../../../../../../lib/server/provider';
export const runtime='nodejs';
export async function POST(req){
 try{
  const b=await req.json();const restaurantId=String(b.restaurant_id||'').trim();const bookingCode=String(b.booking_code||'').trim();const phone=String(b.guest_phone||'').replace(/\D/g,'');
  if(!restaurantId||!bookingCode||phone.length<8)return NextResponse.json({ok:false,error:'Property, room booking code and guest mobile are required'},{status:400});
  const db=adminDb();
  // Booking code is indexed and bounds the candidate set; compare normalized phones in-process
  // so formatting differences (+91, spaces, hyphens) do not break a legitimate lookup.
  const {data,error}=await db.from('itinerary_requests').select('id,itinerary_booking_code,booking_code,guest_phone,request_type,check_in,check_out,adults,children,status,owner_quote,price_currency,price_breakdown,owner_notes,quoted_at,quote_expires_at,paid_at,confirmed_at,cancelled_at,property_itineraries(title,duration_days,itinerary_days)').eq('restaurant_id',restaurantId).eq('booking_code',bookingCode).order('created_at',{ascending:false}).limit(10);
  if(error)throw error;
  const normalizedPhone=phone.slice(-10);
  const requests=(data||[]).filter(row=>String(row.guest_phone||'').replace(/\D/g,'').slice(-10)===normalizedPhone).map(({guest_phone,...row})=>row);
  return NextResponse.json({ok:true,requests});
 }catch(e){return NextResponse.json({ok:false,error:e.message||'Unable to retrieve experience status'},{status:500});}
}
