-- Homestay / Guest House / Cottage: Camping-parity approval lifecycle.
-- Public checkout only submits payment details and requests approval.
-- Property admin approval is the sole operation that converts held inventory to sold.
begin;



-- Mirror every canonical stay property/unit/rate into HMS with stable IDs.
-- This enables Guest House and Cottage approval too, not only the pre-existing
-- Homestay subset. Source Anaira Stay tables remain the booking authority.
insert into public.anaira_hospitality_properties_master
 (tenant_id,source_table,source_id,property_type,name,destination,city,state,country,active,metadata)
select p.restaurant_id,'anaira_stay_properties',p.id,p.stay_type,p.name,p.destination,p.city,p.state,p.country,p.active,
       jsonb_build_object('booking_source','anaira_stay_properties')
from public.anaira_stay_properties p
on conflict do nothing;

insert into public.hms_room_types
 (id,restaurant_id,name,code,description,max_adults,max_children,base_rate,active,
  short_description,bed_type,number_of_beds,extra_adult_price,extra_child_price,weekend_price,
  amenities,image_urls,pricing_mode,max_guests,hospitality_type)
select u.id,u.restaurant_id,u.name,
       coalesce((select x.code from public.hms_room_types x where x.id=u.id),
         upper(left(p.stay_type,3))||'-'||coalesce(nullif(trim(u.code),''),'UNIT')||'-'||upper(right(replace(u.id::text,'-',''),6))),
       u.description,u.max_adults,u.max_children,u.base_rate,u.active,
       u.description,null,1,0,0,0,u.amenities,u.image_urls,
       case when u.pricing_mode in ('per_person','per_unit') then u.pricing_mode else 'per_unit' end,
       u.max_guests,p.stay_type
from public.anaira_stay_unit_types u
join public.anaira_stay_properties p on p.id=u.property_id and p.restaurant_id=u.restaurant_id
on conflict (id) do update set
 restaurant_id=excluded.restaurant_id,name=excluded.name,code=excluded.code,
 description=excluded.description,max_adults=excluded.max_adults,max_children=excluded.max_children,
 base_rate=excluded.base_rate,active=excluded.active,short_description=excluded.short_description,
 amenities=excluded.amenities,image_urls=excluded.image_urls,pricing_mode=excluded.pricing_mode,
 max_guests=excluded.max_guests,hospitality_type=excluded.hospitality_type,updated_at=now();

insert into public.hms_rate_plans
 (id,restaurant_id,name,code,board_type,active,cancellation_policy,description,room_type_id,rate,
  occupancy,extra_adult,extra_child,min_stay,max_stay,weekend_rate,seasonal_multiplier,
  refundable,deposit_percent,pricing_mode,hospitality_type)
select r.id,r.restaurant_id,r.name,
       coalesce((select x.code from public.hms_rate_plans x where x.id=r.id),
         upper(left(p.stay_type,3))||'-'||coalesce(nullif(trim(r.code),''),'RATE')||'-'||upper(right(replace(r.id::text,'-',''),6))),
       'room_only',r.active,r.cancellation_policy,r.cancellation_policy,r.unit_type_id,r.rate,
       u.max_guests,0,0,r.min_stay,r.max_stay,coalesce(r.weekend_rate,0),
       coalesce(r.seasonal_multiplier,1),r.refundable,r.deposit_percent,r.pricing_mode,p.stay_type
from public.anaira_stay_rate_plans r
join public.anaira_stay_unit_types u on u.id=r.unit_type_id and u.restaurant_id=r.restaurant_id
join public.anaira_stay_properties p on p.id=u.property_id and p.restaurant_id=u.restaurant_id
on conflict (id) do update set
 restaurant_id=excluded.restaurant_id,name=excluded.name,code=excluded.code,
 board_type=excluded.board_type,active=excluded.active,cancellation_policy=excluded.cancellation_policy,
 description=excluded.description,room_type_id=excluded.room_type_id,rate=excluded.rate,
 occupancy=excluded.occupancy,min_stay=excluded.min_stay,max_stay=excluded.max_stay,
 weekend_rate=excluded.weekend_rate,seasonal_multiplier=excluded.seasonal_multiplier,
 refundable=excluded.refundable,deposit_percent=excluded.deposit_percent,
 pricing_mode=excluded.pricing_mode,hospitality_type=excluded.hospitality_type;

-- Daily HMS calendar pricing parity with the Camping booking engine.
create or replace function public.anaira_calculate_stay_calendar_quote(
 p_restaurant_id uuid,p_property_id uuid,p_stay_type text,p_unit_type_id uuid,p_rate_plan_id uuid,
 p_check_in date,p_check_out date,p_adults integer default 1,p_children integer default 0
) returns jsonb
language plpgsql security definer set search_path=public,pg_temp
as $$
declare
 u public.anaira_stay_unit_types%rowtype; r public.anaira_stay_rate_plans%rowtype;
 hr public.hms_room_types%rowtype; hp public.hms_rate_plans%rowtype;
 mapping_count integer; day date; dayrow public.hms_daily_rate_calendar%rowtype;
 nights integer; guests integer; occupancy integer; rate numeric; subtotal numeric:=0;
 calendar_nights integer:=0; lines jsonb:='[]'::jsonb;
begin
 if p_stay_type not in ('homestay','guest_house','cottage') then raise exception 'Unsupported stay type'; end if;
 if p_check_in is null or p_check_out is null or p_check_out<=p_check_in or p_check_out-p_check_in>90 then raise exception 'Invalid stay dates'; end if;
 if p_adults<1 or p_children<0 then raise exception 'Invalid guest count'; end if;
 select * into u from public.anaira_stay_unit_types
  where id=p_unit_type_id and restaurant_id=p_restaurant_id and property_id=p_property_id and active;
 if not found then raise exception 'Stay accommodation is not available'; end if;
 guests:=p_adults+p_children; nights:=p_check_out-p_check_in;
 if guests>u.max_guests or p_adults>u.max_adults or p_children>u.max_children then raise exception 'Guest occupancy exceeds stay capacity'; end if;
 select * into r from public.anaira_stay_rate_plans
  where id=p_rate_plan_id and restaurant_id=p_restaurant_id and unit_type_id=u.id and active;
 if not found then raise exception 'Stay rate plan not found'; end if;
 if nights<r.min_stay or (r.max_stay is not null and nights>r.max_stay) then raise exception 'Stay duration outside rate plan limits'; end if;

 select count(*) into mapping_count from public.hms_room_types x
  where x.restaurant_id=p_restaurant_id and x.hospitality_type=p_stay_type and x.active
    and (x.id=u.id or (nullif(trim(u.code),'') is not null and lower(trim(x.code))=lower(trim(u.code)))
         or lower(trim(x.name))=lower(trim(u.name)));
 if mapping_count>1 then raise exception 'Ambiguous HMS stay room mapping. Contact property administrator'; end if;
 if mapping_count=1 then
  select * into hr from public.hms_room_types x
   where x.restaurant_id=p_restaurant_id and x.hospitality_type=p_stay_type and x.active
    and (x.id=u.id or (nullif(trim(u.code),'') is not null and lower(trim(x.code))=lower(trim(u.code)))
         or lower(trim(x.name))=lower(trim(u.name))) limit 1;
  select count(*) into mapping_count from public.hms_rate_plans x
   where x.restaurant_id=p_restaurant_id and x.room_type_id=hr.id and x.active
    and (x.id=r.id or (nullif(trim(r.code),'') is not null and lower(trim(x.code))=lower(trim(r.code)))
         or lower(trim(x.name))=lower(trim(r.name)));
  if mapping_count>1 then raise exception 'Ambiguous HMS stay rate mapping. Contact property administrator'; end if;
  if mapping_count=1 then
   select * into hp from public.hms_rate_plans x
    where x.restaurant_id=p_restaurant_id and x.room_type_id=hr.id and x.active
     and (x.id=r.id or (nullif(trim(r.code),'') is not null and lower(trim(x.code))=lower(trim(r.code)))
          or lower(trim(x.name))=lower(trim(r.name))) limit 1;
  end if;
 end if;

 for day in select generate_series(p_check_in,p_check_out-1,interval '1 day')::date loop
  dayrow:=null;
  if hp.id is not null then
   select * into dayrow from public.hms_daily_rate_calendar x
    where x.restaurant_id=p_restaurant_id and x.rate_plan_id=hp.id and x.stay_date=day;
  end if;
  if dayrow.id is not null then
   if dayrow.closed then raise exception 'Rate plan is closed for %',day; end if;
   calendar_nights:=calendar_nights+1;
   if r.pricing_mode='per_person' then
    rate:=dayrow.single_rate*p_adults+dayrow.extra_child*p_children;
   else
    occupancy:=least(4,p_adults);
    rate:=case occupancy when 1 then dayrow.single_rate when 2 then dayrow.double_rate when 3 then dayrow.triple_rate else dayrow.quad_rate end;
    rate:=rate+greatest(0,p_adults-4)*dayrow.extra_adult+p_children*dayrow.extra_child;
   end if;
  else
   rate:=(case when extract(isodow from day) in (6,7) and coalesce(r.weekend_rate,0)>0 then r.weekend_rate else r.rate end)
         *coalesce(r.seasonal_multiplier,1);
   if r.pricing_mode='per_person' then rate:=rate*guests; end if;
  end if;
  subtotal:=subtotal+rate;
  lines:=lines||jsonb_build_array(jsonb_build_object('date',day,'amount',round(rate,2),
    'source',case when dayrow.id is null then 'stay_rate_plan' else 'hms_daily_rate_calendar' end));
 end loop;
 return jsonb_build_object('ok',true,'total',round(subtotal,2),'subtotal',round(subtotal,2),
  'room_total',round(subtotal,2),'nights',nights,'nightly_rate',round(subtotal/nights,2),
  'pricing_mode',r.pricing_mode,'rate_plan_id',r.id,'calendar_nights',calendar_nights,
  'tax_total',0,'addons_total',0,'discount_total',0,'currency','INR','daily_rates',lines,
  'rate_basis',case when r.pricing_mode='per_person' then 'per person' else 'per unit' end);
end;
$$;

create or replace function public.anaira_start_public_stay_booking_calendar(
 p_restaurant_id uuid,p_property_id uuid,p_stay_type text,p_guest_name text,p_guest_phone text,p_guest_email text,
 p_check_in date,p_check_out date,p_unit_type_id uuid,p_rate_plan_id uuid,p_adults integer,p_children integer,
 p_idempotency_key text,p_source text default 'anaira-stay-marketplace',p_verification_id uuid default null
) returns jsonb
language plpgsql security definer set search_path=public,pg_temp
as $$
declare q jsonb; result jsonb; rid uuid; amount numeric; updated_count integer;
begin
 q:=public.anaira_calculate_stay_calendar_quote(p_restaurant_id,p_property_id,p_stay_type,p_unit_type_id,
  p_rate_plan_id,p_check_in,p_check_out,p_adults,p_children);
 result:=public.anaira_start_public_stay_booking(p_restaurant_id,p_property_id,p_stay_type,p_guest_name,
  p_guest_phone,p_guest_email,p_check_in,p_check_out,p_unit_type_id,p_rate_plan_id,p_adults,p_children,
  p_idempotency_key,p_source,p_verification_id);
 if coalesce((result->>'idempotent')::boolean,false) then return result; end if;
 if not coalesce((result->>'ok')::boolean,false) then return result; end if;
 rid:=nullif(result->>'reservation_id','')::uuid;
 if rid is null then raise exception 'Stay booking did not return a reservation'; end if;
 amount:=(q->>'total')::numeric;
 update public.anaira_stay_reservations set total_amount=amount,balance_amount=amount,
  nightly_rate=round(amount/(p_check_out-p_check_in),2),
  metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('calendar_quote',q)
 where id=rid and restaurant_id=p_restaurant_id and status='payment_pending';
 get diagnostics updated_count=row_count;
 if updated_count<>1 then raise exception 'Stay booking price synchronization failed'; end if;
 update public.anaira_stay_booking_transactions set amount=amount,
  payload=coalesce(payload,'{}'::jsonb)||jsonb_build_object('quote',q)
 where reservation_id=rid and restaurant_id=p_restaurant_id;
 return result||jsonb_build_object('amount',amount,'quote',q);
end;
$$;

revoke all on function public.anaira_calculate_stay_calendar_quote(uuid,uuid,text,uuid,uuid,date,date,integer,integer) from public,anon;
grant execute on function public.anaira_calculate_stay_calendar_quote(uuid,uuid,text,uuid,uuid,date,date,integer,integer) to service_role,authenticated;
revoke all on function public.anaira_start_public_stay_booking_calendar(uuid,uuid,text,text,text,text,date,date,uuid,uuid,integer,integer,text,text,uuid) from public,anon;
grant execute on function public.anaira_start_public_stay_booking_calendar(uuid,uuid,text,text,text,text,date,date,uuid,uuid,integer,integer,text,text,uuid) to service_role,authenticated;


alter table public.anaira_stay_reservations
  add column if not exists hms_reservation_id uuid references public.hms_reservations(id) on delete set null,
  add column if not exists approved_by uuid references auth.users(id) on delete set null,
  add column if not exists approved_at timestamptz,
  add column if not exists admin_notes text;

create index if not exists anaira_stay_reservations_hms_id_idx
  on public.anaira_stay_reservations(hms_reservation_id) where hms_reservation_id is not null;

create or replace function public.anaira_admin_manage_stay_reservation(
  p_reservation_id uuid,
  p_action text,
  p_payment_method text default 'pay_at_stay',
  p_payment_reference text default null,
  p_payment_verified boolean default false,
  p_notes text default null
) returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare
  v_user uuid := auth.uid();
  r public.anaira_stay_reservations%rowtype;
  h public.anaira_stay_inventory_holds%rowtype;
  u public.anaira_stay_unit_types%rowtype;
  rt public.hms_room_types%rowtype;
  v_guest_id uuid;
  v_hms_id uuid;
  v_folio_id uuid;
  v_property_master_id uuid;
  d date;
  v_payment_status text;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_action not in ('approve','reject','verify_payment') then raise exception 'Unsupported action'; end if;

  select * into r from public.anaira_stay_reservations
   where id=p_reservation_id for update;
  if not found then raise exception 'Stay reservation not found'; end if;

  if not exists (
    select 1 from public.profiles p
     where p.id=v_user and p.status='active'
       and (p.is_super_admin=true or (p.restaurant_id=r.restaurant_id and p.role='admin'))
  ) then raise exception 'Not authorized for this property'; end if;

  if p_action='reject' then
    if r.status='confirmed' then raise exception 'Use cancellation workflow for confirmed bookings'; end if;
    for h in
      select * from public.anaira_stay_inventory_holds
       where reservation_id=r.id and restaurant_id=r.restaurant_id and status='held'
       for update
    loop
      for d in select generate_series(h.check_in,h.check_out-1,interval '1 day')::date loop
        update public.anaira_stay_inventory
           set held_units=greatest(0,held_units-h.units)
         where restaurant_id=r.restaurant_id and unit_type_id=h.unit_type_id and stay_date=d;
      end loop;
      update public.anaira_stay_inventory_holds set status='released' where id=h.id;
    end loop;
    update public.anaira_stay_reservations
       set status='cancelled',approved_by=v_user,approved_at=now(),
           admin_notes=coalesce(p_notes,admin_notes),updated_at=now()
     where id=r.id;
    update public.anaira_stay_booking_transactions
       set state='rejected',updated_at=now(),
           payload=coalesce(payload,'{}'::jsonb)||jsonb_build_object('admin_action','reject','notes',p_notes)
     where reservation_id=r.id and state in ('payment_pending','payment_proof_submitted');
    return jsonb_build_object('ok',true,'action','reject','reservation_id',r.id,'status','cancelled');
  end if;

  if p_action='approve' then
    if r.status='confirmed' and r.hms_reservation_id is not null then
      return jsonb_build_object('ok',true,'already_approved',true,
        'reservation_id',r.id,'hms_reservation_id',r.hms_reservation_id,'status','confirmed');
    end if;
    if r.status<>'payment_pending' then
      raise exception 'Only payment-pending stay bookings can be approved (current status: %)',r.status;
    end if;
    if p_payment_method not in ('pay_at_stay','pay_at_hotel','bank_transfer','qr_upi') then
      raise exception 'Invalid payment method';
    end if;
    if p_payment_verified and p_payment_method in ('bank_transfer','qr_upi')
       and nullif(trim(coalesce(p_payment_reference,r.payment_reference,'')),'') is null
       and r.payment_proof_url is null then
      raise exception 'Payment reference or proof is required';
    end if;

    select * into h from public.anaira_stay_inventory_holds
     where reservation_id=r.id and restaurant_id=r.restaurant_id and status='held'
     order by created_at desc limit 1 for update;
    if not found then raise exception 'Stay inventory hold missing; recheck availability'; end if;
    if h.expires_at<now() then raise exception 'Stay inventory hold expired; recheck availability'; end if;

    select * into u from public.anaira_stay_unit_types
     where id=r.unit_type_id and restaurant_id=r.restaurant_id and property_id=r.property_id;
    if not found then raise exception 'Stay accommodation mapping is missing'; end if;

    -- The canonical HMS room type must match this stay unit. Fail closed rather than
    -- approving a booking that would not appear in the HMS inventory calendar.
    select * into rt from public.hms_room_types x
     where x.restaurant_id=r.restaurant_id
       and x.hospitality_type=r.stay_type
       and x.active
       and (x.id=u.id or (nullif(trim(u.code),'') is not null and lower(trim(x.code))=lower(trim(u.code)))
            or lower(trim(x.name))=lower(trim(u.name)))
     order by case when nullif(trim(u.code),'') is not null and lower(trim(x.code))=lower(trim(u.code)) then 0 else 1 end
     limit 1;
    if rt.id is null then
      raise exception 'No matching HMS % room type exists for stay unit %; sync the stay catalogue first',r.stay_type,u.name;
    end if;

    -- Lock and validate all requested nights before changing any inventory.
    for d in select generate_series(r.check_in,r.check_out-1,interval '1 day')::date loop
      perform 1 from public.anaira_stay_inventory
       where restaurant_id=r.restaurant_id and unit_type_id=r.unit_type_id and stay_date=d
       for update;
      if not found then raise exception 'Stay inventory is not configured for %',d; end if;
      if not exists (
        select 1 from public.anaira_stay_inventory i
         where i.restaurant_id=r.restaurant_id and i.unit_type_id=r.unit_type_id and i.stay_date=d
           and i.held_units>=h.units
           and i.total_units-i.sold_units-i.blocked_units>=h.units
           and not i.closed
      ) then raise exception 'Stay inventory changed for %; refresh availability',d; end if;
    end loop;

    for d in select generate_series(r.check_in,r.check_out-1,interval '1 day')::date loop
      update public.anaira_stay_inventory
         set held_units=greatest(0,held_units-h.units),sold_units=sold_units+h.units
       where restaurant_id=r.restaurant_id and unit_type_id=r.unit_type_id and stay_date=d;
    end loop;
    update public.anaira_stay_inventory_holds set status='consumed' where id=h.id;

    select id into v_guest_id from public.hms_guests
     where restaurant_id=r.restaurant_id and
       ((nullif(trim(r.guest_phone),'') is not null and regexp_replace(coalesce(phone,''),'[^0-9]','','g')=regexp_replace(r.guest_phone,'[^0-9]','','g'))
        or (nullif(trim(r.guest_email),'') is not null and lower(trim(coalesce(email,'')))=lower(trim(r.guest_email))))
     order by created_at desc limit 1 for update;
    if v_guest_id is null then
      insert into public.hms_guests(restaurant_id,full_name,phone,email)
      values(r.restaurant_id,r.guest_name,r.guest_phone,r.guest_email) returning id into v_guest_id;
    end if;

    select id into v_property_master_id
      from public.anaira_hospitality_properties_master
     where tenant_id=r.restaurant_id and source_table='anaira_stay_properties'
       and source_id=r.property_id and property_type=r.stay_type and active
     order by created_at desc limit 1;

    v_payment_status:=case when p_payment_verified then 'paid' else 'pending' end;
    insert into public.hms_reservations(
      restaurant_id,reservation_code,booking_reference,guest_id,room_type_id,rate_plan_id,
      source,status,check_in,check_out,adults,children,rate,total_amount,notes,
      booking_engine_reservation_id,deposit_amount,paid_amount,balance_amount,
      payment_status,payment_method,payment_reference,payment_proof_url,payment_verified_at,
      hospitality_type,pricing_mode,guest_count,property_id,special_requests
    ) values (
      r.restaurant_id,r.reservation_code||'-STAY',r.reservation_code,v_guest_id,rt.id,r.rate_plan_id,
      'stay_booking_engine','confirmed',r.check_in,r.check_out,r.adults,r.children,
      r.nightly_rate,r.total_amount,coalesce(p_notes,'Stay booking approved in Booking Engine'),
      r.id,0,case when p_payment_verified then r.total_amount else 0 end,
      case when p_payment_verified then 0 else r.total_amount end,
      v_payment_status,coalesce(r.payment_method,p_payment_method),
      coalesce(p_payment_reference,r.payment_reference),r.payment_proof_url,
      case when p_payment_verified then now() else null end,
      r.stay_type,r.pricing_mode,r.adults+r.children,v_property_master_id,
      jsonb_build_array(jsonb_build_object('stay_property_id',r.property_id,
        'stay_type',r.stay_type,'stay_unit_type_id',r.unit_type_id,'stay_rate_plan_id',r.rate_plan_id))
    ) on conflict (restaurant_id,reservation_code) do nothing returning id into v_hms_id;

    if v_hms_id is null then
      select id into v_hms_id from public.hms_reservations
       where restaurant_id=r.restaurant_id and reservation_code=r.reservation_code||'-STAY'
       limit 1;
    end if;
    if v_hms_id is null then raise exception 'HMS stay reservation link could not be created'; end if;

    select id into v_folio_id from public.hms_folios
     where restaurant_id=r.restaurant_id and reservation_id=v_hms_id limit 1;
    if v_folio_id is null then
      insert into public.hms_folios(
        restaurant_id,reservation_id,guest_id,status,subtotal,tax,total,balance,paid_amount,deposit_amount
      ) values (
        r.restaurant_id,v_hms_id,v_guest_id,'open',r.total_amount,0,r.total_amount,
        case when p_payment_verified then 0 else r.total_amount end,
        case when p_payment_verified then r.total_amount else 0 end,0
      ) returning id into v_folio_id;
    end if;

    update public.anaira_stay_reservations set
      status='confirmed',payment_status=v_payment_status,
      payment_method=coalesce(r.payment_method,p_payment_method),
      payment_reference=coalesce(p_payment_reference,r.payment_reference),
      paid_amount=case when p_payment_verified then total_amount else 0 end,
      balance_amount=case when p_payment_verified then 0 else total_amount end,
      hms_reservation_id=v_hms_id,approved_by=v_user,approved_at=now(),
      admin_notes=coalesce(p_notes,admin_notes),updated_at=now()
     where id=r.id;

    update public.anaira_stay_booking_transactions set
      state=case when p_payment_verified then 'paid' else 'confirmed' end,
      updated_at=now(),
      payload=coalesce(payload,'{}'::jsonb)||jsonb_build_object(
        'admin_action','approve','hms_reservation_id',v_hms_id,'folio_id',v_folio_id
      )
     where reservation_id=r.id;

    insert into public.hms_inventory(restaurant_id,room_type_id,stay_date,total_rooms,sold_rooms,blocked_rooms,closed)
    select r.restaurant_id,rt.id,i.stay_date,i.total_units,i.sold_units,i.blocked_units,i.closed
      from public.anaira_stay_inventory i
     where i.restaurant_id=r.restaurant_id and i.unit_type_id=r.unit_type_id
       and i.stay_date>=r.check_in and i.stay_date<r.check_out
    on conflict(restaurant_id,room_type_id,stay_date) do update set
      total_rooms=excluded.total_rooms,sold_rooms=excluded.sold_rooms,
      blocked_rooms=excluded.blocked_rooms,closed=excluded.closed,updated_at=now();

    return jsonb_build_object('ok',true,'action','approve','reservation_id',r.id,
      'hms_reservation_id',v_hms_id,'folio_id',v_folio_id,'status','confirmed',
      'payment_status',v_payment_status);
  end if;

  if p_action='verify_payment' then
    if r.status<>'confirmed' or r.hms_reservation_id is null then
      raise exception 'Approve stay booking before verifying payment';
    end if;
    if r.payment_status='paid' then return jsonb_build_object('ok',true,'already_paid',true); end if;
    if r.payment_method in ('bank_transfer','qr_upi')
       and nullif(trim(coalesce(p_payment_reference,r.payment_reference,'')),'') is null
       and r.payment_proof_url is null then raise exception 'Payment reference or proof is required'; end if;

    update public.anaira_stay_reservations set payment_status='paid',
      paid_amount=total_amount,balance_amount=0,
      payment_reference=coalesce(p_payment_reference,payment_reference),
      approved_by=v_user,approved_at=coalesce(approved_at,now()),
      admin_notes=coalesce(p_notes,admin_notes),updated_at=now()
     where id=r.id;
    update public.hms_reservations set payment_status='paid',paid_amount=total_amount,balance_amount=0,
      payment_reference=coalesce(p_payment_reference,payment_reference),payment_verified_at=now(),
      payment_notes=coalesce(p_notes,payment_notes),updated_at=now()
     where id=r.hms_reservation_id and restaurant_id=r.restaurant_id;
    update public.hms_folios set paid_amount=total,balance=0,updated_at=now()
     where reservation_id=r.hms_reservation_id and restaurant_id=r.restaurant_id;
    update public.anaira_stay_booking_transactions set state='paid',updated_at=now()
     where reservation_id=r.id;
    return jsonb_build_object('ok',true,'action','verify_payment','reservation_id',r.id,'payment_status','paid');
  end if;
end;
$$;

revoke all on function public.anaira_admin_manage_stay_reservation(uuid,text,text,text,boolean,text) from public,anon;
grant execute on function public.anaira_admin_manage_stay_reservation(uuid,text,text,text,boolean,text) to authenticated;


create or replace function public.anaira_admin_complete_legacy_stay_approval(
 p_reservation_id uuid,p_notes text default null
) returns jsonb
language plpgsql security definer set search_path=public,pg_temp
as $$
declare
 actor uuid:=auth.uid(); r public.anaira_stay_reservations%rowtype;
 h public.anaira_stay_inventory_holds%rowtype; u public.anaira_stay_unit_types%rowtype;
 rt public.hms_room_types%rowtype; guest_id uuid; hms_id uuid; folio_id uuid; master_id uuid;
begin
 if actor is null then raise exception 'Authentication required'; end if;
 select * into r from public.anaira_stay_reservations where id=p_reservation_id for update;
 if not found then raise exception 'Stay reservation not found'; end if;
 if not exists(select 1 from public.profiles p where p.id=actor and p.status='active'
  and (p.is_super_admin=true or (p.restaurant_id=r.restaurant_id and p.role='admin'))) then
  raise exception 'Not authorized for this property';
 end if;
 if r.status<>'confirmed' then raise exception 'Legacy completion is only for already-confirmed stay reservations'; end if;
 if r.hms_reservation_id is not null then
  return jsonb_build_object('ok',true,'already_linked',true,'reservation_id',r.id,'hms_reservation_id',r.hms_reservation_id);
 end if;
 select * into h from public.anaira_stay_inventory_holds
  where reservation_id=r.id and status='consumed' order by created_at desc limit 1;
 if not found then raise exception 'Legacy inventory consumption could not be verified; manual inventory review is required'; end if;
 select * into u from public.anaira_stay_unit_types where id=r.unit_type_id and restaurant_id=r.restaurant_id;
 if not found then raise exception 'Stay unit type not found'; end if;
 select * into rt from public.hms_room_types
  where id=u.id and restaurant_id=r.restaurant_id and hospitality_type=r.stay_type and active;
 if not found then raise exception 'HMS stay room type mapping is missing; apply stay catalogue sync first'; end if;
 select id into guest_id from public.hms_guests
  where restaurant_id=r.restaurant_id and
   ((nullif(trim(r.guest_phone),'') is not null and regexp_replace(coalesce(phone,''),'[^0-9]','','g')=regexp_replace(r.guest_phone,'[^0-9]','','g'))
    or (nullif(trim(r.guest_email),'') is not null and lower(trim(coalesce(email,'')))=lower(trim(r.guest_email))))
  order by created_at desc limit 1;
 if guest_id is null then
  insert into public.hms_guests(restaurant_id,full_name,phone,email)
  values(r.restaurant_id,r.guest_name,r.guest_phone,r.guest_email) returning id into guest_id;
 end if;
 select id into master_id from public.anaira_hospitality_properties_master
  where tenant_id=r.restaurant_id and source_table='anaira_stay_properties'
   and source_id=r.property_id and property_type=r.stay_type and active limit 1;
 insert into public.hms_reservations(
  restaurant_id,reservation_code,booking_reference,guest_id,room_type_id,rate_plan_id,
  source,status,check_in,check_out,adults,children,rate,total_amount,notes,
  booking_engine_reservation_id,deposit_amount,paid_amount,balance_amount,payment_status,
  payment_method,payment_reference,payment_proof_url,hospitality_type,pricing_mode,guest_count,
  property_id,special_requests
 ) values(
  r.restaurant_id,r.reservation_code||'-STAY',r.reservation_code,guest_id,rt.id,r.rate_plan_id,
  'stay_booking_engine','confirmed',r.check_in,r.check_out,r.adults,r.children,r.nightly_rate,
  r.total_amount,coalesce(p_notes,'Legacy stay reservation linked by admin'),r.id,0,
  coalesce(r.paid_amount,0),greatest(0,r.total_amount-coalesce(r.paid_amount,0)),
  coalesce(r.payment_status,'pending'),coalesce(r.payment_method,'pay_at_stay'),
  r.payment_reference,r.payment_proof_url,r.stay_type,r.pricing_mode,r.adults+r.children,
  master_id,jsonb_build_array(jsonb_build_object('stay_property_id',r.property_id,
   'stay_type',r.stay_type,'stay_unit_type_id',r.unit_type_id,'stay_rate_plan_id',r.rate_plan_id))
 ) on conflict(restaurant_id,reservation_code) do nothing returning id into hms_id;
 if hms_id is null then
  select id into hms_id from public.hms_reservations where restaurant_id=r.restaurant_id
   and reservation_code=r.reservation_code||'-STAY' limit 1;
 end if;
 if hms_id is null then raise exception 'HMS stay reservation link could not be created'; end if;
 select id into folio_id from public.hms_folios where restaurant_id=r.restaurant_id and reservation_id=hms_id limit 1;
 if folio_id is null then
  insert into public.hms_folios(restaurant_id,reservation_id,guest_id,status,subtotal,tax,total,balance,paid_amount,deposit_amount)
  values(r.restaurant_id,hms_id,guest_id,'open',r.total_amount,0,r.total_amount,
   greatest(0,r.total_amount-coalesce(r.paid_amount,0)),coalesce(r.paid_amount,0),0) returning id into folio_id;
 end if;
 update public.anaira_stay_reservations set hms_reservation_id=hms_id,
  approved_by=actor,approved_at=coalesce(approved_at,now()),admin_notes=coalesce(p_notes,admin_notes),updated_at=now()
 where id=r.id;
 insert into public.hms_inventory(restaurant_id,room_type_id,stay_date,total_rooms,sold_rooms,blocked_rooms,closed)
 select r.restaurant_id,rt.id,i.stay_date,i.total_units,i.sold_units,i.blocked_units,i.closed
 from public.anaira_stay_inventory i where i.restaurant_id=r.restaurant_id and i.unit_type_id=r.unit_type_id
  and i.stay_date>=r.check_in and i.stay_date<r.check_out
 on conflict(restaurant_id,room_type_id,stay_date) do update set total_rooms=excluded.total_rooms,
  sold_rooms=excluded.sold_rooms,blocked_rooms=excluded.blocked_rooms,closed=excluded.closed,updated_at=now();
 update public.anaira_stay_booking_transactions set state=case when r.payment_status='paid' then 'paid' else 'confirmed' end,
  updated_at=now(),payload=coalesce(payload,'{}'::jsonb)||jsonb_build_object('admin_action','legacy_approval_completed','hms_reservation_id',hms_id)
 where reservation_id=r.id;
 return jsonb_build_object('ok',true,'action','complete_legacy_approval','reservation_id',r.id,
  'hms_reservation_id',hms_id,'folio_id',folio_id,'status','confirmed','payment_status',r.payment_status);
end;
$$;
revoke all on function public.anaira_admin_complete_legacy_stay_approval(uuid,text) from public,anon;
grant execute on function public.anaira_admin_complete_legacy_stay_approval(uuid,text) to authenticated;

create or replace function public.anaira_admin_revalidate_stay_booking_inventory(
  p_reservation_id uuid,
  p_ttl_minutes integer default 15
) returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid();
  r public.anaira_stay_reservations%rowtype;
  h public.anaira_stay_inventory_holds%rowtype;
  d date;
  v_available integer;
  v_hold_id uuid:=gen_random_uuid();
  v_ttl integer:=greatest(5,least(coalesce(p_ttl_minutes,15),60));
  v_expiry timestamptz:=now()+make_interval(mins=>v_ttl);
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into r from public.anaira_stay_reservations where id=p_reservation_id for update;
  if not found then raise exception 'Stay reservation not found'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_user and p.status='active'
    and (p.is_super_admin=true or (p.restaurant_id=r.restaurant_id and p.role='admin'))) then
    raise exception 'Not authorized for this property';
  end if;
  if r.status not in ('payment_pending','pending','expired') then
    raise exception 'Only pending or expired stay bookings can be revalidated';
  end if;
  if r.payment_status in ('paid','refunded') then raise exception 'A paid or refunded stay booking cannot be recovered'; end if;
  if r.check_in<current_date or r.check_out<=r.check_in then raise exception 'Stay dates are no longer valid'; end if;

  select * into h from public.anaira_stay_inventory_holds
   where reservation_id=r.id and restaurant_id=r.restaurant_id and status='held' and expires_at>now()
   order by created_at desc limit 1 for update;
  if found then return jsonb_build_object('ok',true,'reused',true,'hold_id',h.id,'expires_at',h.expires_at,'reservation_id',r.id,'approved',false,'sold_inventory_changed',false); end if;

  for h in select * from public.anaira_stay_inventory_holds
   where reservation_id=r.id and restaurant_id=r.restaurant_id and status='held' for update
  loop
    for d in select generate_series(h.check_in,h.check_out-1,interval '1 day')::date loop
      update public.anaira_stay_inventory set held_units=greatest(0,held_units-h.units)
       where restaurant_id=r.restaurant_id and unit_type_id=h.unit_type_id and stay_date=d;
    end loop;
    update public.anaira_stay_inventory_holds set status='expired' where id=h.id;
  end loop;

  for d in select generate_series(r.check_in,r.check_out-1,interval '1 day')::date loop
    select greatest(0,total_units-sold_units-held_units-blocked_units) into v_available
     from public.anaira_stay_inventory
     where restaurant_id=r.restaurant_id and unit_type_id=r.unit_type_id and stay_date=d and not closed
     for update;
    if not found then raise exception 'Stay inventory is not configured for %',d; end if;
    if coalesce(v_available,0)<1 then raise exception 'Stay unit is no longer available for %',d; end if;
  end loop;

  insert into public.anaira_stay_inventory_holds(
    id,reservation_id,restaurant_id,unit_type_id,check_in,check_out,units,status,idempotency_key,expires_at
  ) values(v_hold_id,r.id,r.restaurant_id,r.unit_type_id,r.check_in,r.check_out,1,'held',
    'admin-revalidate:'||r.id::text||':'||gen_random_uuid()::text,v_expiry);

  for d in select generate_series(r.check_in,r.check_out-1,interval '1 day')::date loop
    update public.anaira_stay_inventory set held_units=held_units+1
     where restaurant_id=r.restaurant_id and unit_type_id=r.unit_type_id and stay_date=d;
  end loop;
  update public.anaira_stay_reservations set status='payment_pending',updated_at=now() where id=r.id;
  update public.anaira_stay_booking_transactions set inventory_hold_id=v_hold_id,state='payment_pending',
    updated_at=now(),payload=coalesce(payload,'{}'::jsonb)||jsonb_build_object(
      'inventory_hold_id',v_hold_id,'inventory_hold_revalidated_at',now(),'inventory_hold_expires_at',v_expiry
    ) where reservation_id=r.id;
  return jsonb_build_object('ok',true,'reused',false,'hold_id',v_hold_id,'expires_at',v_expiry,
    'reservation_id',r.id,'approved',false,'sold_inventory_changed',false);
end;
$$;

revoke all on function public.anaira_admin_revalidate_stay_booking_inventory(uuid,integer) from public,anon;
grant execute on function public.anaira_admin_revalidate_stay_booking_inventory(uuid,integer) to authenticated;


create or replace function public.anaira_admin_record_stay_payment(
  p_reservation_id uuid,p_amount numeric,p_method text,
  p_reference text default null,p_proof_url text default null,p_notes text default null
) returns jsonb
language plpgsql security definer set search_path=public,pg_temp
as $$
declare
 actor uuid:=auth.uid(); r public.anaira_stay_reservations%rowtype;
 hr public.hms_reservations%rowtype; f public.hms_folios%rowtype;
 payment_id uuid; paid numeric; due numeric; next_status text;
begin
 if actor is null then raise exception 'Authentication required'; end if;
 if p_amount is null or p_amount<=0 then raise exception 'Payment amount must be greater than zero'; end if;
 if p_method not in ('cash','card','upi','bank_transfer','qr_upi','pay_at_stay','pay_at_hotel') then raise exception 'Invalid payment method'; end if;
 select * into r from public.anaira_stay_reservations where id=p_reservation_id for update;
 if not found then raise exception 'Stay reservation not found'; end if;
 if not exists(select 1 from public.profiles p where p.id=actor and p.status='active'
   and (p.is_super_admin=true or (p.restaurant_id=r.restaurant_id and p.role='admin'))) then
   raise exception 'Not authorized for this property';
 end if;
 if r.status<>'confirmed' or r.hms_reservation_id is null then raise exception 'Approve the stay reservation before collecting payment'; end if;
 select * into hr from public.hms_reservations where id=r.hms_reservation_id and restaurant_id=r.restaurant_id for update;
 if not found then raise exception 'Linked HMS reservation not found'; end if;
 due:=greatest(coalesce(r.total_amount,0)-coalesce(r.paid_amount,0),0);
 if p_amount>due then raise exception 'Payment exceeds outstanding balance'; end if;
 if due<=0 then return jsonb_build_object('ok',true,'already_paid',true,'balance_amount',0); end if;
 select * into f from public.hms_folios where restaurant_id=r.restaurant_id and reservation_id=hr.id order by created_at desc limit 1 for update;
 insert into public.hms_payments(restaurant_id,folio_id,reservation_id,guest_id,method,provider,amount,reference,status,proof_url,notes,settled_at)
 values(r.restaurant_id,f.id,hr.id,hr.guest_id,p_method,'stay',p_amount,p_reference,'paid',p_proof_url,p_notes,now())
 returning id into payment_id;
 paid:=coalesce(r.paid_amount,0)+p_amount; due:=greatest(coalesce(r.total_amount,0)-paid,0);
 next_status:=case when due<=0 then 'paid' when paid>0 then 'partial' else 'pending' end;
 update public.anaira_stay_reservations set paid_amount=paid,balance_amount=due,payment_status=next_status,
  payment_method=p_method,payment_reference=p_reference,payment_proof_url=coalesce(p_proof_url,payment_proof_url),updated_at=now()
 where id=r.id;
 update public.hms_reservations set paid_amount=paid,balance_amount=due,payment_status=next_status,
  payment_method=p_method,payment_reference=p_reference,payment_proof_url=coalesce(p_proof_url,payment_proof_url),
  payment_verified_at=now(),updated_at=now() where id=hr.id;
 if f.id is not null then update public.hms_folios set paid_amount=paid,balance=due,updated_at=now() where id=f.id; end if;
 update public.anaira_stay_booking_transactions set state=case when due<=0 then 'paid' else 'partially_paid' end,
  updated_at=now(),payload=coalesce(payload,'{}'::jsonb)||jsonb_build_object('last_payment_id',payment_id,
  'last_payment_amount',p_amount,'payment_method',p_method,'payment_reference',p_reference)
 where reservation_id=r.id;
 return jsonb_build_object('ok',true,'payment_id',payment_id,'paid_amount',paid,'balance_amount',due,
  'payment_status',next_status,'hms_reservation_id',hr.id);
end;
$$;
revoke all on function public.anaira_admin_record_stay_payment(uuid,numeric,text,text,text,text) from public,anon;
grant execute on function public.anaira_admin_record_stay_payment(uuid,numeric,text,text,text,text) to authenticated;

-- Keep both camp and stay holds released automatically.
do $$
begin
  if not exists(select 1 from cron.job where jobname='anaira-release-expired-stay-holds') then
    perform cron.schedule('anaira-release-expired-stay-holds','* * * * *',
      'select public.anaira_release_expired_stay_holds();');
  end if;
  if not exists(select 1 from cron.job where jobname='anaira-release-expired-camp-holds') then
    perform cron.schedule('anaira-release-expired-camp-holds','* * * * *',
      'select public.anaira_release_expired_camp_holds();');
  end if;
end $$;

commit;
