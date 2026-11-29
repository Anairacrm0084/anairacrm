-- ANAIRA Stays: marketplace CMS + customer support/account data foundation.
create table if not exists public.anaira_hotel_marketplace_pages (
 id uuid primary key default gen_random_uuid(),
 slug text not null unique,
 title text not null,
 category text not null default 'general',
 eyebrow text not null default 'ANAIRA STAYS',
 excerpt text not null default '',
 content jsonb not null default '[]'::jsonb,
 seo_title text not null default '',
 seo_description text not null default '',
 footer_group text not null default 'Discover ANAIRA',
 footer_order integer not null default 0,
 show_in_footer boolean not null default true,
 is_published boolean not null default false,
 requires_auth boolean not null default false,
 updated_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists idx_anaira_hotel_pages_published on public.anaira_hotel_marketplace_pages(is_published,footer_group,footer_order);
alter table public.anaira_hotel_marketplace_pages enable row level security;
grant select on public.anaira_hotel_marketplace_pages to anon,authenticated;
grant insert,update,delete on public.anaira_hotel_marketplace_pages to authenticated;
drop policy if exists ana_hotel_pages_public_read on public.anaira_hotel_marketplace_pages;
drop policy if exists ana_hotel_pages_admin_manage on public.anaira_hotel_marketplace_pages;
drop policy if exists ana_hotel_pages_admin_read_drafts on public.anaira_hotel_marketplace_pages;
create policy ana_hotel_pages_public_read on public.anaira_hotel_marketplace_pages
 for select to anon,authenticated using (is_published=true);
create policy ana_hotel_pages_admin_read_drafts on public.anaira_hotel_marketplace_pages
 for select to authenticated using ((select public.anaira_current_is_super_admin()));
create policy ana_hotel_pages_admin_manage on public.anaira_hotel_marketplace_pages
 for all to authenticated using ((select public.anaira_current_is_super_admin()))
 with check ((select public.anaira_current_is_super_admin()));

create table if not exists public.anaira_customer_support_tickets (
 id uuid primary key default gen_random_uuid(),
 ticket_number text not null unique,
 user_id uuid references auth.users(id) on delete set null,
 booking_id uuid,
 category text not null default 'general',
 subject text not null,
 message text not null,
 contact_email text,
 contact_phone text,
 status text not null default 'open' check(status in ('open','in_progress','waiting_customer','resolved','closed')),
 priority text not null default 'normal' check(priority in ('low','normal','high','urgent')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.anaira_customer_support_tickets enable row level security;
grant select,insert on public.anaira_customer_support_tickets to authenticated;
drop policy if exists ana_support_customer_read on public.anaira_customer_support_tickets;
create policy ana_support_customer_read on public.anaira_customer_support_tickets for select to authenticated using (user_id=auth.uid() or (select public.anaira_current_is_super_admin()));
drop policy if exists ana_support_customer_create on public.anaira_customer_support_tickets;
create policy ana_support_customer_create on public.anaira_customer_support_tickets for insert to authenticated with check (user_id=auth.uid());
drop policy if exists ana_support_admin_update on public.anaira_customer_support_tickets;
create policy ana_support_admin_update on public.anaira_customer_support_tickets for update to authenticated using ((select public.anaira_current_is_super_admin())) with check ((select public.anaira_current_is_super_admin()));

create table if not exists public.anaira_customer_saved_stays (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 property_id uuid not null, created_at timestamptz not null default now(), unique(user_id,property_id)
);
alter table public.anaira_customer_saved_stays enable row level security;
grant select,insert,delete on public.anaira_customer_saved_stays to authenticated;
drop policy if exists ana_saved_stays_owner_all on public.anaira_customer_saved_stays;
create policy ana_saved_stays_owner_all on public.anaira_customer_saved_stays for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

create table if not exists public.anaira_customer_travellers (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 full_name text not null, relationship text, phone text, email text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.anaira_customer_travellers enable row level security;
grant select,insert,update,delete on public.anaira_customer_travellers to authenticated;
drop policy if exists ana_travellers_owner_all on public.anaira_customer_travellers;
create policy ana_travellers_owner_all on public.anaira_customer_travellers for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

notify pgrst,'reload schema';
