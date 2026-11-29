-- Fix globally unique booking invoice numbers across all properties/tenants.
-- The snapshots table has a GLOBAL unique constraint on invoice_number, while the
-- old counter was per restaurant. Serialize allocation by prefix + fiscal year.
create or replace function public.anaira_issue_hms_reservation_invoice(p_reservation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $function$
declare
 actor uuid:=auth.uid();
 r public.hms_reservations%rowtype;
 g public.hms_guests%rowtype;
 s public.hms_settings%rowtype;
 f public.hms_folios%rowtype;
 c public.camp_reservations%rowtype;
 inv public.booking_invoice_snapshots%rowtype;
 property_name text; property_address text; property_gstin text;
 unit_name text; unit_code text; guest_name text; guest_phone text; guest_email text;
 subtotal numeric:=0; tax numeric:=0; total numeric:=0; paid numeric:=0; balance numeric:=0;
 fy text; seq bigint; num text; invoice_prefix text;
 is_camp boolean:=false; line_items jsonb;
begin
 if actor is null then raise exception 'Authentication required'; end if;

 select * into r from public.hms_reservations where id=p_reservation_id for update;
 if not found then raise exception 'Reservation not found'; end if;

 if not exists(
   select 1 from public.profiles p
   where p.id=actor and p.status='active'
     and (p.is_super_admin=true or (p.restaurant_id=r.restaurant_id and p.role in ('admin','manager')))
 ) then raise exception 'Not authorized for this property'; end if;

 if lower(coalesce(r.status,'')) not in ('confirmed','checked_in','in_house','checked_out')
 then raise exception 'Invoice can only be issued for an approved reservation'; end if;

 paid:=greatest(coalesce(r.paid_amount,0),0);
 if paid<=0 then raise exception 'Record or verify a payment before issuing the invoice'; end if;

 -- Same-booking idempotency: reprinting returns the original immutable invoice.
 perform pg_advisory_xact_lock(hashtextextended(r.restaurant_id::text||':'||r.id::text,0));
 select * into inv
 from public.booking_invoice_snapshots
 where restaurant_id=r.restaurant_id and booking_id=r.id and invoice_type='tax_invoice'
 order by issued_at desc limit 1;
 if found then return jsonb_build_object('ok',true,'existing',true,'invoice',to_jsonb(inv)); end if;

 select * into s from public.hms_settings where restaurant_id=r.restaurant_id limit 1;
 if r.guest_id is not null then
   select * into g from public.hms_guests where id=r.guest_id and restaurant_id=r.restaurant_id;
 end if;
 select * into f from public.hms_folios
 where restaurant_id=r.restaurant_id and reservation_id=r.id
 order by created_at desc limit 1;

 property_name:=coalesce(nullif(s.legal_name,''),nullif(s.hotel_name,''),nullif(s.short_name,''),'Hospitality Property');
 property_address:=concat_ws(', ',s.address,s.city,s.state,s.postal_code,s.country);
 property_gstin:=coalesce(nullif(s.tax_registration_number,''),(select gst from public.restaurants where id=r.restaurant_id));
 guest_name:=coalesce(nullif(g.full_name,''),'Guest');
 guest_phone:=g.phone;
 guest_email:=g.email;

 subtotal:=greatest(coalesce(f.subtotal,r.total_amount,0),0);
 tax:=greatest(coalesce(f.tax,0),0);
 total:=greatest(coalesce(f.total,r.total_amount,subtotal+tax),0);
 if total=0 then total:=coalesce(r.total_amount,0); end if;
 if tax=0 and subtotal>total then tax:=subtotal-total; end if;
 subtotal:=greatest(total-tax,0);
 balance:=greatest(total-paid,0);

 if r.booking_engine_reservation_id is not null then
   select * into c from public.camp_reservations
   where id=r.booking_engine_reservation_id and restaurant_id=r.restaurant_id;
   if found then
     is_camp:=true;
     select name,code into unit_name,unit_code
     from public.camp_unit_types where id=c.unit_type_id and restaurant_id=c.restaurant_id;
     guest_name:=coalesce(nullif(c.guest_name,''),guest_name);
     guest_phone:=coalesce(c.guest_phone,guest_phone);
     guest_email:=coalesce(c.guest_email,guest_email);
   end if;
 end if;

 if not is_camp and r.room_type_id is not null then
   select name,code into unit_name,unit_code
   from public.hms_room_types where id=r.room_type_id and restaurant_id=r.restaurant_id;
 end if;
 if unit_name is null and r.room_id is not null then
   select room_number into unit_name from public.hms_rooms
   where id=r.room_id and restaurant_id=r.restaurant_id;
 end if;

 fy:=to_char(current_date,'YYYY')||'-'||to_char(current_date+interval '1 year','YY');
 select coalesce(nullif(prefix,''),'INV') into invoice_prefix
 from public.booking_invoice_sequences where restaurant_id=r.restaurant_id;
 invoice_prefix:=coalesce(invoice_prefix,'INV');

 -- The invoice_number unique index is global, not tenant-scoped. Allocate the
 -- next number globally for this prefix/fiscal year to avoid cross-property collisions.
 perform pg_advisory_xact_lock(hashtextextended('booking-invoice-global:'||invoice_prefix||':'||fy,0));
 select coalesce(max((regexp_match(invoice_number,'/([0-9]+)$'))[1]::bigint),0)+1
 into seq
 from public.booking_invoice_snapshots
 where invoice_number like invoice_prefix||'/'||replace(fy,'-','/')||'/%'
   and invoice_number ~ '/[0-9]+$';

 insert into public.booking_invoice_sequences(restaurant_id,prefix,fiscal_year,next_number)
 values(r.restaurant_id,invoice_prefix,fy,seq+1)
 on conflict(restaurant_id) do update
 set prefix=excluded.prefix,
     fiscal_year=excluded.fiscal_year,
     next_number=greatest(
       case when booking_invoice_sequences.fiscal_year=excluded.fiscal_year
            then booking_invoice_sequences.next_number else 1 end,
       excluded.next_number
     ),
     updated_at=now();

 num:=invoice_prefix||'/'||replace(fy,'-','/')||'/'||lpad(seq::text,5,'0');

 line_items:=jsonb_build_array(
   jsonb_build_object(
     'description',case when is_camp then 'Camping accommodation' else 'Accommodation' end,
     'unit',coalesce(unit_name,'Stay accommodation'),'unit_code',unit_code,
     'check_in',r.check_in,'check_out',r.check_out,
     'quantity',greatest(r.check_out-r.check_in,1),'rate',coalesce(r.rate,0),'amount',subtotal
   ),
   jsonb_build_object('description','GST / taxes (tax split not supplied in booking ledger)','amount',tax)
 );

 insert into public.booking_invoice_snapshots(
   restaurant_id,booking_id,invoice_number,invoice_type,billing_name,billing_email,billing_phone,
   property_name,property_address,property_gstin,property_state,cgst_amount,sgst_amount,igst_amount,
   taxable_amount,total_amount,lines,metadata
 )
 values(
   r.restaurant_id,r.id,num,'tax_invoice',guest_name,guest_email,guest_phone,
   property_name,property_address,property_gstin,s.state,0,0,0,
   subtotal,total,line_items,
   jsonb_build_object(
     'booking_reference',coalesce(r.booking_reference,r.reservation_code),
     'reservation_code',r.reservation_code,'check_in',r.check_in,'check_out',r.check_out,
     'adults',r.adults,'children',r.children,'unit_name',unit_name,'unit_code',unit_code,
     'currency',coalesce(s.currency,'INR'),'paid_amount',paid,'balance_amount',balance,
     'payment_status',coalesce(r.payment_status,'pending'),
     'payment_method',r.payment_method,'payment_reference',r.payment_reference,
     'tax_amount',tax,'hospitality_type',coalesce(r.hospitality_type,'hotel')
   )
 )
 returning * into inv;

 return jsonb_build_object('ok',true,'existing',false,'invoice',to_jsonb(inv));
end;
$function$;

grant execute on function public.anaira_issue_hms_reservation_invoice(uuid) to authenticated;
