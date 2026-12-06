-- Additive itinerary module. Existing booking, inventory, rates and payment tables are untouched.
create table if not exists public.property_itineraries (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  hospitality_type text not null check (hospitality_type in ('hotel','camp','cottage','homestay','guest_house')),
  title text not null,
  summary text,
  duration_days integer not null default 1 check (duration_days between 1 and 30),
  price_type text not null default 'per_person' check (price_type in ('per_person','per_booking','included')),
  base_price numeric(12,2) not null default 0 check (base_price >= 0),
  itinerary_days jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft','published','inactive')),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists property_itineraries_property_status_idx
  on public.property_itineraries(restaurant_id, hospitality_type, status);

create table if not exists public.itinerary_requests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  itinerary_id uuid references public.property_itineraries(id) on delete set null,
  reservation_id uuid,
  booking_code text not null,
  guest_name text,
  guest_phone text not null,
  guest_email text,
  request_type text not null check (request_type in ('ready_made','custom')),
  check_in date not null,
  check_out date not null,
  adults integer not null default 1,
  children integer not null default 0,
  request_details jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','quoted','approved','rejected','cancelled')),
  owner_quote numeric(12,2),
  owner_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint itinerary_request_dates_valid check (check_out > check_in)
);
create index if not exists itinerary_requests_property_status_idx
  on public.itinerary_requests(restaurant_id, status, created_at desc);
create index if not exists itinerary_requests_booking_code_idx
  on public.itinerary_requests(booking_code);

alter table public.property_itineraries enable row level security;
alter table public.itinerary_requests enable row level security;
-- No direct client policies: access is mediated by scoped server routes.
