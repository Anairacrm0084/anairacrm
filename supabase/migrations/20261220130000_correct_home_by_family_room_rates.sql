-- Correct Home By (Justin) family room base-rate mirrors.
-- HMS rate-plan master values were already correct (Family Room 1 = 3500,
-- Family Room 2 = 3000). Align room base rates and Anaira Stay mirrors
-- without touching date-specific hms_daily_rate_calendar inventory/rates.
DO $$
DECLARE
  v_restaurant uuid := '9756be82-0c27-40a9-bd86-586a9f805e6c';
  v_family_1 uuid := '54d03e60-0d43-4d2a-91fa-adc27b1a7f07';
  v_family_2 uuid := 'b9e84595-011f-4885-ac14-52d98664b149';
  v_plan_1 uuid := '3ce36cf5-9a4c-4e2e-ba0b-70f9e3593021';
  v_plan_2 uuid := '3d8f3a94-965e-496e-831e-f130a13ef6a6';
BEGIN
  IF (SELECT count(*) FROM public.hms_room_types WHERE restaurant_id=v_restaurant AND id IN (v_family_1,v_family_2)) <> 2
     OR (SELECT count(*) FROM public.anaira_stay_unit_types WHERE restaurant_id=v_restaurant AND id IN (v_family_1,v_family_2)) <> 2
     OR (SELECT count(*) FROM public.hms_rate_plans WHERE restaurant_id=v_restaurant AND id IN (v_plan_1,v_plan_2)) <> 2
     OR (SELECT count(*) FROM public.anaira_stay_rate_plans WHERE restaurant_id=v_restaurant AND id IN (v_plan_1,v_plan_2)) <> 2 THEN
    RAISE EXCEPTION 'Family room rate correction stopped: expected room/rate-plan rows not found';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.hms_rate_plans
    WHERE restaurant_id=v_restaurant
      AND ((id=v_plan_1 AND rate<>3500) OR (id=v_plan_2 AND rate<>3000))
  ) THEN
    RAISE EXCEPTION 'Family room rate correction stopped: HMS rate-plan master values differ from approved prices';
  END IF;

  UPDATE public.hms_room_types
    SET base_rate = CASE id WHEN v_family_1 THEN 3500 WHEN v_family_2 THEN 3000 END
    WHERE restaurant_id=v_restaurant AND id IN (v_family_1,v_family_2);

  UPDATE public.anaira_stay_unit_types
    SET base_rate = CASE id WHEN v_family_1 THEN 3500 WHEN v_family_2 THEN 3000 END,
        updated_at=now()
    WHERE restaurant_id=v_restaurant AND id IN (v_family_1,v_family_2);

  UPDATE public.anaira_stay_rate_plans
    SET rate = CASE id WHEN v_plan_1 THEN 3500 WHEN v_plan_2 THEN 3000 END,
        updated_at=now()
    WHERE restaurant_id=v_restaurant AND id IN (v_plan_1,v_plan_2);
END $$;
