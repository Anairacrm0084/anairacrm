-- Add a property itinerary cover image. Day-level images are stored in itinerary_days JSONB.
alter table public.property_itineraries
  add column if not exists cover_image_url text;

comment on column public.property_itineraries.cover_image_url is
  'Public image URL for the itinerary card and experience cover.';
