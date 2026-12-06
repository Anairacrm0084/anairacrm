-- Experience request payment collection and audit fields.
-- Apply after the existing itinerary lifecycle migrations.
ALTER TABLE public.itinerary_requests
  ADD COLUMN IF NOT EXISTS paid_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS payment_reference text,
  ADD COLUMN IF NOT EXISTS payment_recorded_by uuid,
  ADD COLUMN IF NOT EXISTS payment_recorded_at timestamptz;

CREATE INDEX IF NOT EXISTS itinerary_requests_payment_status_idx
  ON public.itinerary_requests(restaurant_id, status, paid_at);
