-- Remove only byte-for-byte equivalent duplicate RLS policies.
-- One policy with the exact same command, role scope, USING and WITH CHECK
-- remains on each table. Policies with different predicates are untouched.
DROP POLICY IF EXISTS "anonymous published landing read" ON public.anaira_business_landing_pages;
DROP POLICY IF EXISTS "public published landing anon read" ON public.anaira_business_landing_pages;
DROP POLICY IF EXISTS "authenticated published landing read" ON public.anaira_business_landing_pages;
DROP POLICY IF EXISTS "salon_tenant_write" ON public.anaira_salon_memberships;
DROP POLICY IF EXISTS "salon_tenant_write" ON public.anaira_salon_packages;
DROP POLICY IF EXISTS "salon_tenant_write" ON public.anaira_salon_services;
DROP POLICY IF EXISTS "salon_tenant_write" ON public.anaira_salon_staff;
DROP POLICY IF EXISTS "crm_cross_sell_rules_enterprise_tenant" ON public.crm_cross_sell_rules;
DROP POLICY IF EXISTS "crm_partner_bookings_enterprise_tenant" ON public.crm_partner_bookings;
DROP POLICY IF EXISTS "crm_partner_settlements_scope" ON public.crm_partner_settlements;
DROP POLICY IF EXISTS "crm_partners_enterprise_tenant" ON public.crm_partners;
DROP POLICY IF EXISTS "ana_distribution_source_access" ON public.hms_booking_sources;
DROP POLICY IF EXISTS "hms_settings_tenant_select" ON public.hms_settings;
DROP POLICY IF EXISTS "ana_distribution_yield_access" ON public.hms_yield_rules;
DROP POLICY IF EXISTS "ana_distribution_rate_mapping_access" ON public.ota_rate_mappings;
DROP POLICY IF EXISTS "ana_distribution_room_mapping_access" ON public.ota_room_mappings;
