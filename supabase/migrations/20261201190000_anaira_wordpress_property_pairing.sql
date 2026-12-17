-- Anaira WordPress property onboarding + one-time site pairing.
-- Additive only: preserves existing inquiries, restaurants, bookings and stores.
alter table public.anaira_property_listing_inquiries
  add column if not exists restaurant_id uuid references public.restaurants(id) on delete set null,
  add column if not exists anaira_property_id text,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists review_note text;

create unique index if not exists anaira_property_listing_inquiries_property_id_uidx
  on public.anaira_property_listing_inquiries(anaira_property_id)
  where anaira_property_id is not null;

create table if not exists public.anaira_wordpress_property_connections (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  anaira_property_id text not null unique,
  pairing_code_hash text not null,
  pairing_expires_at timestamptz not null,
  connected_site_url text,
  connection_token_hash text,
  connected_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(restaurant_id)
);
create index if not exists anaira_wp_connections_property_id_idx
  on public.anaira_wordpress_property_connections(anaira_property_id);

alter table public.anaira_wordpress_property_connections enable row level security;
revoke all on public.anaira_wordpress_property_connections from anon, authenticated;
-- Privileged reads/writes are performed only by server routes using the service-role key.
comment on table public.anaira_wordpress_property_connections is
  'One-time WordPress pairing records; only server-side privileged routes may access this table.';
