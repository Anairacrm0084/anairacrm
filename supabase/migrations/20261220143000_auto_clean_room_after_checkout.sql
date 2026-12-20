-- Auto-release a checked-out physical HMS room as clean + available.
-- Preserve deliberate manual blocks (maintenance / out_of_order / booking_enabled=false).
CREATE OR REPLACE FUNCTION public.anaira_auto_clean_room_after_checkout()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_room_id uuid;
BEGIN
  IF NEW.status = 'checked_out' AND OLD.status IS DISTINCT FROM NEW.status THEN
    SELECT COALESCE(s.actual_room_id, s.room_id, NEW.room_id)
      INTO v_room_id
    FROM public.hms_stays s
    WHERE s.reservation_id = NEW.id
      AND s.restaurant_id = NEW.restaurant_id
      AND s.status = 'checked_out'
    ORDER BY s.check_out_at DESC NULLS LAST, s.updated_at DESC
    LIMIT 1;

    v_room_id := COALESCE(v_room_id, NEW.room_id);

    IF v_room_id IS NOT NULL
       AND NOT EXISTS (
         SELECT 1
         FROM public.hms_stays active_stay
         WHERE active_stay.restaurant_id = NEW.restaurant_id
           AND COALESCE(active_stay.actual_room_id, active_stay.room_id) = v_room_id
           AND active_stay.status = 'in_house'
       )
    THEN
      UPDATE public.hms_rooms
         SET status = 'available',
             housekeeping_status = 'clean',
             last_status_changed_at = now(),
             updated_at = now()
       WHERE id = v_room_id
         AND restaurant_id = NEW.restaurant_id
         AND COALESCE(booking_enabled, true) = true
         AND lower(COALESCE(status, '')) NOT IN ('maintenance', 'out_of_order');
    END IF;

    UPDATE public.hms_housekeeping_tasks
       SET status = 'completed',
           notes = concat_ws(E'\\n', NULLIF(notes, ''), 'Auto-completed by checkout clean/available workflow.'),
           updated_at = now()
     WHERE restaurant_id = NEW.restaurant_id
       AND room_id = v_room_id
       AND task_type = 'checkout_cleaning'
       AND status = 'pending'
       AND created_at >= NEW.updated_at - interval '2 minutes';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_hms_auto_clean_room_after_checkout ON public.hms_reservations;
CREATE TRIGGER trg_hms_auto_clean_room_after_checkout
AFTER UPDATE OF status ON public.hms_reservations
FOR EACH ROW
EXECUTE FUNCTION public.anaira_auto_clean_room_after_checkout();
