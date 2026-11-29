
-- ANAIRA V26: property booking alerts, realtime delivery, and property-admin email queue.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter table public.crm_notifications
  add column if not exists source_entity_type text,
  add column if not exists source_entity_id uuid,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

create unique index if not exists crm_notifications_booking_source_user_uidx
  on public.crm_notifications(tenant_id,user_id,notification_type,source_entity_type,source_entity_id)
  where source_entity_id is not null;

alter table public.crm_notifications enable row level security;
drop policy if exists crm_tenant_access on public.crm_notifications;
drop policy if exists notifications_tenant_access on public.crm_notifications;
drop policy if exists notifications_user_read_own on public.crm_notifications;
drop policy if exists notifications_user_update_own on public.crm_notifications;

create policy notifications_user_read_own
  on public.crm_notifications for select to authenticated
  using (user_id = (select auth.uid()));

create policy notifications_user_update_own
  on public.crm_notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, update on public.crm_notifications to authenticated;

create table if not exists public.anaira_notification_queue (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  channel text not null check (channel in ('email')),
  recipient text not null,
  template_key text not null,
  subject text,
  body text not null,
  status text not null default 'queued' check (status in ('queued','processing','sent','failed')),
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  provider text,
  provider_message_id text,
  last_error text,
  scheduled_at timestamptz not null default now(),
  sent_at timestamptz,
  payload jsonb not null default '{}'::jsonb,
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists anaira_notification_queue_pending_idx
  on public.anaira_notification_queue(status,scheduled_at,created_at);

alter table public.anaira_notification_queue enable row level security;
revoke all on public.anaira_notification_queue from public, anon, authenticated;
grant all on public.anaira_notification_queue to service_role;

create or replace function private.emit_hospitality_booking_notice()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_row jsonb := to_jsonb(new);
  v_tenant uuid;
  v_entity_id uuid;
  v_type text;
  v_code text;
  v_guest text;
  v_phone text;
  v_email text;
  v_check_in text;
  v_check_out text;
  v_amount text;
  v_property_name text;
  v_property_email text;
  v_action text;
  v_title text;
  v_body text;
  v_user record;
  v_guest_record record;
  v_user_count integer := 0;
  v_payload jsonb;
begin
  v_tenant := nullif(v_row->>'restaurant_id','')::uuid;
  v_entity_id := nullif(v_row->>'id','')::uuid;
  if v_tenant is null or v_entity_id is null then return new; end if;

  v_type := lower(coalesce(nullif(v_row->>'stay_type',''),nullif(v_row->>'hospitality_type',''),
    case when tg_table_name='camp_reservations' then 'camp'
         when tg_table_name='anaira_stay_reservations' then 'stay'
         else 'hotel' end));
  -- Camp and non-hotel stays have their own canonical reservation tables.
  -- Avoid duplicate alerts for their linked HMS shadow reservation.
  if tg_table_name='hms_reservations' and v_type <> 'hotel' then return new; end if;

  v_code := coalesce(nullif(v_row->>'reservation_code',''),nullif(v_row->>'booking_reference',''),v_entity_id::text);
  v_guest := coalesce(nullif(v_row->>'guest_name',''),'Guest');
  v_phone := coalesce(nullif(v_row->>'guest_phone',''),'');
  v_email := nullif(lower(trim(coalesce(v_row->>'guest_email',''))),'');
  v_check_in := coalesce(v_row->>'check_in','');
  v_check_out := coalesce(v_row->>'check_out','');
  v_amount := coalesce(v_row->>'total_amount','0');

  if tg_table_name='hms_reservations' and nullif(v_row->>'guest_id','') is not null then
    select g.full_name,g.phone,g.email into v_guest_record
      from public.hms_guests g
     where g.id = (v_row->>'guest_id')::uuid
       and g.restaurant_id = v_tenant;
    if found then
      v_guest := coalesce(nullif(v_guest,'Guest'),v_guest_record.full_name,'Guest');
      v_phone := coalesce(nullif(v_phone,''),v_guest_record.phone,'');
      v_email := coalesce(v_email,v_guest_record.email);
    end if;
  end if;

  select r.name,r.email into v_property_name,v_property_email
    from public.restaurants r where r.id=v_tenant;
  v_property_name := coalesce(v_property_name,'Your property');
  v_action := case when v_type='camp' then '/booking-engine/camping'
                   when v_type in ('homestay','guest_house','cottage','stay') then '/booking-engine/stays'
                   else '/booking' end;
  v_title := 'New booking received · '||v_property_name;
  v_body := format('%s booked by %s. Booking %s · %s to %s · Total ₹%s',
    initcap(replace(v_type,'_',' ')),v_guest,v_code,
    coalesce(nullif(v_check_in,''),'—'),coalesce(nullif(v_check_out,''),'—'),v_amount);
  v_payload := jsonb_build_object(
    'source_entity_type',tg_table_name,
    'source_entity_id',v_entity_id,
    'booking_code',v_code,
    'hospitality_type',v_type,
    'property_name',v_property_name,
    'guest_name',v_guest,
    'guest_phone',v_phone,
    'guest_email',v_email,
    'check_in',v_check_in,
    'check_out',v_check_out,
    'total_amount',v_amount
  );

  for v_user in
    select distinct p.id,p.email
      from public.profiles p
      left join public.anaira_user_profiles up
        on up.user_id=p.id and up.restaurant_id=v_tenant
     where p.restaurant_id=v_tenant
       and lower(coalesce(p.status,'active')) not in ('inactive','disabled','suspended','deleted')
       and (
         lower(coalesce(p.role,'')) in ('admin','manager')
         or lower(coalesce(up.profile_key,'')) in ('business_admin','property_manager','hotel_manager','manager')
       )
  loop
    v_user_count := v_user_count+1;
    insert into public.crm_notifications(
      tenant_id,user_id,notification_type,title,body,severity,action_url,property_id,
      source_entity_type,source_entity_id,metadata
    ) values (
      v_tenant,v_user.id,'booking.new',v_title,v_body,'success',v_action,
      nullif(v_row->>'property_id','')::uuid,tg_table_name,v_entity_id,v_payload
    ) on conflict do nothing;

    if nullif(trim(coalesce(v_user.email,'')),'') is not null then
      insert into public.anaira_notification_queue(
        restaurant_id,channel,recipient,template_key,subject,body,payload,idempotency_key
      ) values (
        v_tenant,'email',lower(trim(v_user.email)),'new_hospitality_booking',
        v_title,
        v_title||E'\n\n'||v_body||E'\n\nOpen ANAIRA CRM to review and manage this booking.',
        v_payload,
        'booking-email:'||tg_table_name||':'||v_entity_id::text||':'||v_user.id::text
      ) on conflict (idempotency_key) do nothing;
    end if;
  end loop;

  -- If the property has no admin/manager profile email yet, keep an email fallback
  -- to the property's registered email while still not inventing a user notification.
  if v_user_count=0 and nullif(trim(coalesce(v_property_email,'')),'') is not null then
    insert into public.anaira_notification_queue(
      restaurant_id,channel,recipient,template_key,subject,body,payload,idempotency_key
    ) values (
      v_tenant,'email',lower(trim(v_property_email)),'new_hospitality_booking',
      v_title,v_title||E'\n\n'||v_body||E'\n\nOpen ANAIRA CRM to review and manage this booking.',
      v_payload,'booking-email:'||tg_table_name||':'||v_entity_id::text||':property'
    ) on conflict (idempotency_key) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function private.emit_hospitality_booking_notice() from public, anon, authenticated;

drop trigger if exists trg_anaira_notify_new_hotel_booking on public.hms_reservations;
create trigger trg_anaira_notify_new_hotel_booking
  after insert on public.hms_reservations
  for each row execute function private.emit_hospitality_booking_notice();

drop trigger if exists trg_anaira_notify_new_camp_booking on public.camp_reservations;
create trigger trg_anaira_notify_new_camp_booking
  after insert on public.camp_reservations
  for each row execute function private.emit_hospitality_booking_notice();

drop trigger if exists trg_anaira_notify_new_stay_booking on public.anaira_stay_reservations;
create trigger trg_anaira_notify_new_stay_booking
  after insert on public.anaira_stay_reservations
  for each row execute function private.emit_hospitality_booking_notice();

do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime')
     and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='crm_notifications') then
    alter publication supabase_realtime add table public.crm_notifications;
  end if;
end $$;
