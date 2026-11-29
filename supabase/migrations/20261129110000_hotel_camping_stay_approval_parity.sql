-- Hotel booking approval parity with Camping / Homestay / Guest House / Cottage.
-- Public guest payment submission must never confirm a hotel reservation.
-- The property admin approves through ana ira_hotel_confirm_reservation, which consumes the inventory hold.

create or replace function public.anaira_submit_hotel_payment(
 p_reservation_id uuid,
 p_payment_method text,
 p_reference text default null,
 p_proof_url text default null,
 p_notes text default null
) returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare
 r public.hms_reservations%rowtype;
 s uuid;
 tx public.crm_booking_transactions%rowtype;
 payment_state text;
begin
 select * into r
 from public.hms_reservations
 where id=p_reservation_id
 for update;

 if not found then raise exception 'Reservation not found'; end if;
 if p_payment_method not in ('pay_at_hotel','bank_transfer','qr_upi') then
   raise exception 'Invalid payment method';
 end if;
 if p_payment_method in ('bank_transfer','qr_upi') and nullif(trim(p_proof_url),'') is null then
   raise exception 'Payment receipt/screenshot is required';
 end if;
 if r.status='confirmed' then
   return jsonb_build_object('ok',true,'state','already_approved','status','confirmed',
     'payment_status',coalesce(r.payment_status,'pending'),'reservation_id',r.id);
 end if;
 if r.status not in ('payment_pending','inquiry','pending') then
   raise exception 'This hotel booking is no longer awaiting property approval (status: %)',r.status;
 end if;

 -- A checkout-originated reservation must still have a live inventory hold.
 select * into tx
 from public.crm_booking_transactions
 where tenant_id=r.restaurant_id and booking_id=r.id
 order by created_at desc
 limit 1
 for update;

 if tx.id is not null and tx.inventory_hold_id is not null then
   if not exists (
     select 1 from public.anaira_hotel_inventory_holds h
     where h.id=tx.inventory_hold_id
       and h.restaurant_id=r.restaurant_id
       and h.status='held'
       and (h.expires_at is null or h.expires_at>now())
   ) then
     raise exception 'Hotel inventory hold expired or unavailable. Please refresh availability and book again.';
   end if;
 end if;

 insert into public.hms_booking_payment_submissions
   (restaurant_id,reservation_id,payment_method,amount,reference,proof_url,notes,status)
 values
   (r.restaurant_id,r.id,p_payment_method,r.total_amount,p_reference,p_proof_url,p_notes,'submitted')
 returning id into s;

 payment_state:=case when p_payment_method='pay_at_hotel' then 'pending' else 'submitted' end;

 update public.hms_reservations
 set status='payment_pending',
     payment_status=payment_state,
     payment_method=p_payment_method,
     payment_reference=p_reference,
     payment_proof_url=p_proof_url,
     payment_submitted_at=now(),
     payment_verified_at=null,
     paid_amount=coalesce(paid_amount,0),
     balance_amount=greatest(coalesce(total_amount,0)-coalesce(paid_amount,0),0),
     updated_at=now()
 where id=r.id;

 if tx.id is not null then
   update public.crm_booking_transactions
   set state=case when p_payment_method='pay_at_hotel' then 'payment_pending' else 'payment_proof_submitted' end,
       payload=coalesce(payload,'{}'::jsonb)||jsonb_build_object(
         'payment_method',p_payment_method,
         'payment_reference',p_reference,
         'payment_proof_url',p_proof_url,
         'payment_submission_id',s,
         'approval_required',true
       ),
       updated_at=now()
   where id=tx.id;
 end if;

 return jsonb_build_object(
   'ok',true,
   'state','pending_approval',
   'status','payment_pending',
   'approval_required',true,
   'payment_status',payment_state,
   'payment_submission_id',s,
   'reservation_id',r.id
 );
end;
$$;

-- Payment verification is deliberately separate from booking approval.
-- It may settle a payment only after a property admin has approved the reservation.
create or replace function public.anaira_verify_hotel_payment(
 p_reservation_id uuid,
 p_submission_id uuid
) returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare
 r public.hms_reservations%rowtype;
 s public.hms_booking_payment_submissions%rowtype;
 actor public.profiles%rowtype;
begin
 select * into actor from public.profiles where id=auth.uid();
 select * into r from public.hms_reservations where id=p_reservation_id for update;
 if not found then raise exception 'Reservation not found'; end if;
 if not coalesce(actor.is_super_admin,false) and actor.restaurant_id<>r.restaurant_id then
   raise exception 'Not authorized';
 end if;
 if r.status<>'confirmed' then
   raise exception 'Approve the hotel booking before verifying or settling its payment';
 end if;

 select * into s from public.hms_booking_payment_submissions
 where id=p_submission_id and reservation_id=r.id
 for update;
 if not found then raise exception 'Payment submission not found'; end if;

 update public.hms_booking_payment_submissions
 set status='verified',verified_at=now(),verified_by=auth.uid()
 where id=s.id;

 update public.hms_reservations
 set payment_status='paid',
     payment_verified_at=now(),
     paid_amount=greatest(coalesce(paid_amount,0),coalesce(s.amount,total_amount,0)),
     balance_amount=greatest(coalesce(total_amount,0)-greatest(coalesce(paid_amount,0),coalesce(s.amount,total_amount,0)),0),
     updated_at=now()
 where id=r.id;

 return jsonb_build_object('ok',true,'state','verified','reservation_id',r.id,
   'booking_status','confirmed','payment_status','paid');
end;
$$;

revoke all on function public.anaira_submit_hotel_payment(uuid,text,text,text,text) from public;
grant execute on function public.anaira_submit_hotel_payment(uuid,text,text,text,text) to anon,authenticated,service_role;
revoke all on function public.anaira_verify_hotel_payment(uuid,uuid) from public,anon;
grant execute on function public.anaira_verify_hotel_payment(uuid,uuid) to authenticated,service_role;
