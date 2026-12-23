-- ANAIRA hospitality rate master/calendar synchronization.
-- Keeps camp, homestay and HMS master plans aligned without overwriting
-- manually customized daily calendar rows or historical reservations.

create or replace function public.anaira_sync_hospitality_rate_masters()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_restaurant_id uuid;
  v_unit_id uuid;
  v_room_type_id uuid;
  v_property_id uuid;
  v_hospitality_type text;
  v_unit_code text;
  v_unit_name text;
  v_plan_code text;
  v_plan_name text;
  v_rate numeric;
  v_weekend_rate numeric;
  v_pricing_mode text;
  v_seasonal_multiplier numeric;
  v_extra_adult numeric := 0;
  v_extra_child numeric := 0;
  v_room_count integer := 0;
  v_plan_count integer := 0;
begin
  -- Prevent recursive writes when this function mirrors a value to another
  -- master table. The outermost update remains the source of truth.
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_table_name = 'camp_rate_plans' then
    v_restaurant_id := new.restaurant_id;
    v_unit_id := new.unit_type_id;
    v_plan_code := new.code;
    v_plan_name := new.name;
    v_rate := new.rate;
    v_weekend_rate := new.weekend_rate;
    v_pricing_mode := new.pricing_mode;
    v_seasonal_multiplier := new.seasonal_multiplier;
    select u.code, u.name into v_unit_code, v_unit_name
      from public.camp_unit_types u
     where u.id = v_unit_id and u.restaurant_id = v_restaurant_id;
    v_hospitality_type := 'camp';
  elsif tg_table_name = 'anaira_stay_rate_plans' then
    v_restaurant_id := new.restaurant_id;
    v_unit_id := new.unit_type_id;
    v_plan_code := new.code;
    v_plan_name := new.name;
    v_rate := new.rate;
    v_weekend_rate := new.weekend_rate;
    v_pricing_mode := new.pricing_mode;
    v_seasonal_multiplier := new.seasonal_multiplier;
    select u.code, u.name, p.stay_type
      into v_unit_code, v_unit_name, v_hospitality_type
      from public.anaira_stay_unit_types u
      join public.anaira_stay_properties p on p.id = u.property_id
     where u.id = v_unit_id
       and u.restaurant_id = v_restaurant_id
       and p.restaurant_id = v_restaurant_id;
  elsif tg_table_name = 'hms_rate_plans' then
    v_restaurant_id := new.restaurant_id;
    v_room_type_id := new.room_type_id;
    v_plan_code := new.code;
    v_plan_name := new.name;
    v_rate := new.rate;
    v_weekend_rate := new.weekend_rate;
    v_pricing_mode := new.pricing_mode;
    v_seasonal_multiplier := new.seasonal_multiplier;
    v_extra_adult := coalesce(new.extra_adult, 0);
    v_extra_child := coalesce(new.extra_child, 0);
    v_hospitality_type := new.hospitality_type;
    select rt.code, rt.name into v_unit_code, v_unit_name
      from public.hms_room_types rt
     where rt.id = v_room_type_id and rt.restaurant_id = v_restaurant_id;

    if v_hospitality_type = 'camp' then
      select count(*) into v_room_count
        from public.camp_unit_types u
       where u.restaurant_id = v_restaurant_id and u.active
         and ((nullif(trim(v_unit_code), '') is not null and lower(trim(u.code)) = lower(trim(v_unit_code)))
           or lower(trim(u.name)) = lower(trim(v_unit_name)));
      if v_room_count = 1 then
        update public.camp_rate_plans cp
           set rate = v_rate, weekend_rate = nullif(v_weekend_rate, 0),
               pricing_mode = v_pricing_mode,
               seasonal_multiplier = coalesce(v_seasonal_multiplier, 1),
               updated_at = now()
         where cp.restaurant_id = v_restaurant_id
           and cp.unit_type_id = (select u.id from public.camp_unit_types u
             where u.restaurant_id = v_restaurant_id and u.active
               and ((nullif(trim(v_unit_code), '') is not null and lower(trim(u.code)) = lower(trim(v_unit_code)))
                 or lower(trim(u.name)) = lower(trim(v_unit_name))) limit 1)
           and ((nullif(trim(v_plan_code), '') is not null and lower(trim(cp.code)) = lower(trim(v_plan_code)))
             or lower(trim(cp.name)) = lower(trim(v_plan_name)));
      end if;
    elsif v_hospitality_type in ('homestay', 'guest_house', 'cottage') then
      select count(*) into v_room_count
        from public.anaira_stay_unit_types u
        join public.anaira_stay_properties p on p.id = u.property_id
       where u.restaurant_id = v_restaurant_id and p.stay_type = v_hospitality_type and u.active
         and ((nullif(trim(v_unit_code), '') is not null and lower(trim(u.code)) = lower(trim(v_unit_code)))
           or lower(trim(u.name)) = lower(trim(v_unit_name)));
      if v_room_count = 1 then
        update public.anaira_stay_rate_plans sp
           set rate = v_rate, weekend_rate = nullif(v_weekend_rate, 0),
               pricing_mode = v_pricing_mode,
               seasonal_multiplier = coalesce(v_seasonal_multiplier, 1),
               updated_at = now()
         where sp.restaurant_id = v_restaurant_id
           and sp.unit_type_id = (select u.id from public.anaira_stay_unit_types u
             join public.anaira_stay_properties p on p.id = u.property_id
             where u.restaurant_id = v_restaurant_id and p.stay_type = v_hospitality_type and u.active
               and ((nullif(trim(v_unit_code), '') is not null and lower(trim(u.code)) = lower(trim(v_unit_code)))
                 or lower(trim(u.name)) = lower(trim(v_unit_name))) limit 1)
           and ((nullif(trim(v_plan_code), '') is not null and lower(trim(sp.code)) = lower(trim(v_plan_code)))
             or lower(trim(sp.name)) = lower(trim(v_plan_name)));
      end if;
    end if;

    -- Only refresh calendar rows that still equal the previous master defaults.
    -- Date-specific manual/seasonal overrides are deliberately preserved.
    if tg_op = 'UPDATE' and (
      old.rate is distinct from new.rate
      or old.weekend_rate is distinct from new.weekend_rate
      or old.extra_adult is distinct from new.extra_adult
      or old.extra_child is distinct from new.extra_child
    ) then
      update public.hms_daily_rate_calendar dc
         set single_rate = coalesce(new.rate, 0),
             double_rate = coalesce(new.rate, 0),
             triple_rate = coalesce(new.rate, 0),
             quad_rate = coalesce(new.rate, 0),
             extra_adult = coalesce(new.extra_adult, 0),
             extra_child = coalesce(new.extra_child, 0),
             updated_at = now()
       where dc.restaurant_id = new.restaurant_id
         and dc.rate_plan_id = new.id
         and dc.stay_date >= current_date
         and dc.closed = false
         and dc.single_rate = coalesce(old.rate, 0)
         and dc.double_rate = coalesce(old.rate, 0)
         and dc.triple_rate = coalesce(old.rate, 0)
         and dc.quad_rate = coalesce(old.rate, 0)
         and dc.extra_adult = coalesce(old.extra_adult, 0)
         and dc.extra_child = coalesce(old.extra_child, 0);
    end if;
    return new;
  end if;

  -- Camp/stay master -> matching HMS rate plan. Only a unique room + plan
  -- mapping is synchronized; ambiguous legacy mappings are left untouched.
  select count(*) into v_room_count
    from public.hms_room_types rt
   where rt.restaurant_id = v_restaurant_id
     and rt.hospitality_type = v_hospitality_type
     and rt.active
     and ((nullif(trim(v_unit_code), '') is not null and lower(trim(rt.code)) = lower(trim(v_unit_code)))
       or lower(trim(rt.name)) = lower(trim(v_unit_name)));
  if v_room_count <> 1 then
    return new;
  end if;

  select rt.id into v_room_type_id
    from public.hms_room_types rt
   where rt.restaurant_id = v_restaurant_id
     and rt.hospitality_type = v_hospitality_type
     and rt.active
     and ((nullif(trim(v_unit_code), '') is not null and lower(trim(rt.code)) = lower(trim(v_unit_code)))
       or lower(trim(rt.name)) = lower(trim(v_unit_name)))
   limit 1;

  select count(*) into v_plan_count
    from public.hms_rate_plans hp
   where hp.restaurant_id = v_restaurant_id
     and hp.room_type_id = v_room_type_id
     and hp.active
     and ((nullif(trim(v_plan_code), '') is not null and lower(trim(hp.code)) = lower(trim(v_plan_code)))
       or lower(trim(hp.name)) = lower(trim(v_plan_name)));
  if v_plan_count <> 1 then
    return new;
  end if;

  update public.hms_rate_plans hp
     set rate = v_rate,
         weekend_rate = coalesce(v_weekend_rate, 0),
         pricing_mode = v_pricing_mode,
         seasonal_multiplier = coalesce(v_seasonal_multiplier, 1)
   where hp.restaurant_id = v_restaurant_id
     and hp.room_type_id = v_room_type_id
     and hp.active
     and ((nullif(trim(v_plan_code), '') is not null and lower(trim(hp.code)) = lower(trim(v_plan_code)))
       or lower(trim(hp.name)) = lower(trim(v_plan_name)));

  return new;
end;
$$;

drop trigger if exists trg_camp_rate_plan_hms_sync on public.camp_rate_plans;
create trigger trg_camp_rate_plan_hms_sync
after insert or update on public.camp_rate_plans
for each row execute function public.anaira_sync_hospitality_rate_masters();

drop trigger if exists trg_stay_rate_plan_hms_sync on public.anaira_stay_rate_plans;
create trigger trg_stay_rate_plan_hms_sync
after insert or update on public.anaira_stay_rate_plans
for each row execute function public.anaira_sync_hospitality_rate_masters();

drop trigger if exists trg_hms_rate_plan_hospitality_sync on public.hms_rate_plans;
create trigger trg_hms_rate_plan_hospitality_sync
after insert or update on public.hms_rate_plans
for each row execute function public.anaira_sync_hospitality_rate_masters();

-- Home By (Justin): the live accommodation unit base_rate values are the
-- confirmed room-wise customer prices (Family Room 1 ₹3,500; Family Room 2
-- ₹3,000). Align both Anaira Stay rate plans and HMS plans to those values.
-- Updating stay plans fires the guarded sync trigger, which refreshes only
-- calendar rows still equal to the previous master default.
update public.anaira_stay_rate_plans sp
   set rate = u.base_rate,
       updated_at = now()
  from public.anaira_stay_unit_types u
  join public.anaira_stay_properties p on p.id = u.property_id
 where sp.unit_type_id = u.id
   and sp.restaurant_id = p.restaurant_id
   and p.restaurant_id = '9756be82-0c27-40a9-bd86-586a9f805e6c'::uuid
   and sp.rate is distinct from u.base_rate;

update public.hms_room_types rt
   set base_rate = u.base_rate, updated_at = now()
  from public.anaira_stay_properties p
  join public.anaira_stay_unit_types u on u.property_id = p.id
 where p.restaurant_id = '9756be82-0c27-40a9-bd86-586a9f805e6c'::uuid
   and rt.restaurant_id = p.restaurant_id
   and rt.hospitality_type = p.stay_type
   and ((nullif(trim(u.code), '') is not null and lower(trim(rt.code)) = lower(trim(u.code)))
     or lower(trim(rt.name)) = lower(trim(u.name)));

update public.hms_rate_plans hp
   set rate = sp.rate,
       weekend_rate = coalesce(sp.weekend_rate, 0),
       pricing_mode = sp.pricing_mode,
       seasonal_multiplier = coalesce(sp.seasonal_multiplier, 1)
  from public.hms_room_types rt
  join public.anaira_stay_properties p
    on p.restaurant_id = rt.restaurant_id and p.stay_type = rt.hospitality_type
  join public.anaira_stay_unit_types u
    on u.property_id = p.id and u.restaurant_id = p.restaurant_id
  join public.anaira_stay_rate_plans sp
    on sp.unit_type_id = u.id and sp.restaurant_id = p.restaurant_id
 where p.restaurant_id = '9756be82-0c27-40a9-bd86-586a9f805e6c'::uuid
   and rt.id = hp.room_type_id
   and hp.restaurant_id = p.restaurant_id
   and hp.active
   and ((nullif(trim(u.code), '') is not null and lower(trim(rt.code)) = lower(trim(u.code)))
     or lower(trim(rt.name)) = lower(trim(u.name)))
   and ((nullif(trim(sp.code), '') is not null and lower(trim(hp.code)) = lower(trim(sp.code)))
     or lower(trim(hp.name)) = lower(trim(sp.name)));

comment on function public.anaira_sync_hospitality_rate_masters() is
'Bidirectional sync for camp, homestay and HMS rate masters. Preserves manually overridden daily calendar rows and reservation snapshots.';
