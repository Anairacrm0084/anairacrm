-- Anaira itinerary booking lifecycle (additive; preserves room booking/payment contracts)
ALTER TABLE public.itinerary_requests
  ADD COLUMN IF NOT EXISTS itinerary_booking_code text,
  ADD COLUMN IF NOT EXISTS price_currency text NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS price_breakdown jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS quoted_at timestamptz,
  ADD COLUMN IF NOT EXISTS quote_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS customer_approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_intent_id uuid,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancellation_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;

ALTER TABLE public.itinerary_requests DROP CONSTRAINT IF EXISTS itinerary_requests_status_check;
ALTER TABLE public.itinerary_requests ADD CONSTRAINT itinerary_requests_status_check
  CHECK (status IN ('pending','quoted','approved','payment_pending','confirmed','rejected','cancelled','expired'));

UPDATE public.itinerary_requests
SET itinerary_booking_code = 'EXP-' || upper(substr(replace(id::text,'-',''),1,10))
WHERE itinerary_booking_code IS NULL;
ALTER TABLE public.itinerary_requests ALTER COLUMN itinerary_booking_code SET DEFAULT ('EXP-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)));
CREATE UNIQUE INDEX IF NOT EXISTS itinerary_requests_booking_code_unique
  ON public.itinerary_requests(itinerary_booking_code);
CREATE INDEX IF NOT EXISTS itinerary_requests_customer_lookup_idx
  ON public.itinerary_requests(booking_code, guest_phone, restaurant_id);
CREATE INDEX IF NOT EXISTS itinerary_requests_payment_intent_idx
  ON public.itinerary_requests(payment_intent_id) WHERE payment_intent_id IS NOT NULL;

-- Payment intent is still created/verified by Anaira's existing payment engine.
-- This trigger only projects its verified state onto the linked itinerary request.
CREATE OR REPLACE FUNCTION public.anaira_sync_itinerary_payment_state()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.reference_type IN ('itinerary_request','experience_booking') THEN
    IF NEW.status = 'paid' THEN
      UPDATE public.itinerary_requests
      SET status = 'confirmed', paid_at = COALESCE(paid_at, now()),
          confirmed_at = COALESCE(confirmed_at, now()), payment_intent_id = NEW.id,
          updated_at = now()
      WHERE id = NEW.reference_id AND status IN ('approved','payment_pending','quoted');
    ELSIF NEW.status IN ('failed','cancelled') THEN
      UPDATE public.itinerary_requests
      SET status = CASE WHEN customer_approved_at IS NOT NULL THEN 'approved' ELSE 'quoted' END,
          payment_intent_id = NEW.id, updated_at = now()
      WHERE id = NEW.reference_id AND status = 'payment_pending';
    ELSIF NEW.status IN ('refunded','partially_refunded') THEN
      UPDATE public.itinerary_requests
      SET status = CASE WHEN NEW.status = 'refunded' THEN 'cancelled' ELSE status END,
          cancelled_at = CASE WHEN NEW.status = 'refunded' THEN COALESCE(cancelled_at,now()) ELSE cancelled_at END,
          updated_at = now()
      WHERE id = NEW.reference_id;
    END IF;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_anaira_itinerary_payment_state ON public.anaira_payment_intents;
CREATE TRIGGER trg_anaira_itinerary_payment_state
AFTER INSERT OR UPDATE OF status ON public.anaira_payment_intents
FOR EACH ROW EXECUTE FUNCTION public.anaira_sync_itinerary_payment_state();
REVOKE ALL ON FUNCTION public.anaira_sync_itinerary_payment_state() FROM PUBLIC, anon, authenticated;
