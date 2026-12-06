-- Anaira Experience Booking customer workflow hardening.
-- Additive migration; does not modify room reservation or OTA tables.
ALTER TABLE public.property_itineraries
  ADD COLUMN IF NOT EXISTS pricing_policy jsonb NOT NULL DEFAULT
    '{"adult_rate":null,"child_rate":null,"child_min_age":0,"child_max_age":12,"tax_percent":0,"discount_type":"none","discount_value":0}'::jsonb,
  ADD COLUMN IF NOT EXISTS cancellation_policy jsonb NOT NULL DEFAULT
    '{"allowed_before_payment":true,"refund_window_hours":0,"fee_type":"none","fee_value":0}'::jsonb;

ALTER TABLE public.itinerary_requests
  ADD COLUMN IF NOT EXISTS hospitality_type text NOT NULL DEFAULT 'hotel',
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS cancellation_reason text,
  ADD COLUMN IF NOT EXISTS refund_status text NOT NULL DEFAULT 'not_applicable'
    CHECK (refund_status IN ('not_applicable','pending','partially_refunded','refunded','failed'));

-- Resolve historical duplicate active requests deterministically before enforcing
-- one active experience request per reservation/request type.
WITH ranked AS (
  SELECT id, row_number() OVER (
    PARTITION BY restaurant_id, reservation_id, request_type
    ORDER BY created_at DESC NULLS LAST, id DESC
  ) AS rn
  FROM public.itinerary_requests
  WHERE reservation_id IS NOT NULL
    AND status IN ('pending','quoted','approved','payment_pending')
)
UPDATE public.itinerary_requests r
SET status='expired', updated_at=now()
FROM ranked x
WHERE r.id=x.id AND x.rn>1;

CREATE UNIQUE INDEX IF NOT EXISTS itinerary_requests_one_active_per_reservation_type
  ON public.itinerary_requests(restaurant_id,reservation_id,request_type)
  WHERE reservation_id IS NOT NULL
    AND status IN ('pending','quoted','approved','payment_pending');

CREATE UNIQUE INDEX IF NOT EXISTS itinerary_requests_idempotency_key_unique
  ON public.itinerary_requests(restaurant_id,idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS itinerary_requests_customer_code_lookup_idx
  ON public.itinerary_requests(restaurant_id,booking_code,itinerary_booking_code);

CREATE TABLE IF NOT EXISTS public.property_itinerary_activity_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL,
  itinerary_id uuid NOT NULL REFERENCES public.property_itineraries(id) ON DELETE CASCADE,
  activity_key text NOT NULL,
  activity_name text NOT NULL,
  activity_date date,
  capacity integer NOT NULL DEFAULT 0 CHECK (capacity >= 0),
  reserved integer NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  active boolean NOT NULL DEFAULT true,
  supplier_name text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT property_itinerary_activity_inventory_reserved_check CHECK (reserved <= capacity),
  CONSTRAINT property_itinerary_activity_inventory_unique UNIQUE (restaurant_id,itinerary_id,activity_key,activity_date)
);
CREATE INDEX IF NOT EXISTS property_itinerary_activity_inventory_lookup_idx
  ON public.property_itinerary_activity_inventory(restaurant_id,itinerary_id,activity_date)
  WHERE active=true;

ALTER TABLE public.property_itinerary_activity_inventory ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS property_itinerary_activity_inventory_owner_read
  ON public.property_itinerary_activity_inventory;
CREATE POLICY property_itinerary_activity_inventory_owner_read
  ON public.property_itinerary_activity_inventory FOR SELECT TO authenticated
  USING (restaurant_id IN (
    SELECT p.restaurant_id FROM public.profiles p WHERE p.id=auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.anaira_business_memberships m
    WHERE m.business_id=restaurant_id AND m.user_id=auth.uid() AND m.status='active'
  ));


-- Keep experience refund state synchronized when the shared payment engine
-- receives a verified provider refund event.
CREATE OR REPLACE FUNCTION public.anaira_sync_itinerary_payment_state()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.reference_type IN ('itinerary_request','experience_booking') THEN
    IF NEW.status = 'paid' THEN
      UPDATE public.itinerary_requests
      SET status='confirmed', paid_at=COALESCE(paid_at,now()),
          confirmed_at=COALESCE(confirmed_at,now()), payment_intent_id=NEW.id,
          updated_at=now()
      WHERE id=NEW.reference_id AND status IN ('approved','payment_pending','quoted');
    ELSIF NEW.status IN ('failed','cancelled') THEN
      UPDATE public.itinerary_requests
      SET status=CASE WHEN customer_approved_at IS NOT NULL THEN 'approved' ELSE 'quoted' END,
          payment_intent_id=NEW.id, updated_at=now()
      WHERE id=NEW.reference_id AND status='payment_pending';
    ELSIF NEW.status IN ('refunded','partially_refunded') THEN
      UPDATE public.itinerary_requests
      SET status=CASE WHEN NEW.status='refunded' THEN 'cancelled' ELSE status END,
          refund_status=NEW.status,
          cancelled_at=CASE WHEN NEW.status='refunded' THEN COALESCE(cancelled_at,now()) ELSE cancelled_at END,
          updated_at=now()
      WHERE id=NEW.reference_id;
    END IF;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.anaira_sync_itinerary_payment_state() FROM PUBLIC, anon, authenticated;
