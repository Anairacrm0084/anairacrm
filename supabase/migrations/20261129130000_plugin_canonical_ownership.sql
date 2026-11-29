-- Canonical ownership cleanup for Hotel PMS and CRM Reputation.
-- No business records are moved or deleted. Both modules continue reading existing canonical tables.

update public.anaira_plugin_manifests
set owner_code = 'hotel-management-suite',
    data_table = 'hms_rooms',
    contract = jsonb_set(
      jsonb_set(coalesce(contract, '{}'::jsonb), '{readOnly}', 'true'::jsonb, true),
      '{engine}',
      '{"key":"hotel-management-suite","name":"Anaira Hotel Management System","route":"/hotel-management","mode":"shared"}'::jsonb,
      true
    ),
    updated_at = now()
where plugin_code = 'hotel-pms';

update public.anaira_plugin_manifests
set owner_code = 'ai-review-system',
    data_table = 'crm_reviews',
    contract = jsonb_set(
      jsonb_set(coalesce(contract, '{}'::jsonb), '{readOnly}', 'true'::jsonb, true),
      '{engine}',
      '{"key":"ai-review-system","name":"Anaira AI Review Automation","route":"/ai-reviews","mode":"shared"}'::jsonb,
      true
    ),
    updated_at = now()
where plugin_code = 'reputation';

-- Keep tenant isolation policies intact. Existing phase91 policies restrict
-- plugin registry reads to the tenant/super-admin and writes to business admins.
