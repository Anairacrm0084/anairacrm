# Anaira CRM – Production performance audit (final pass)
Date: 2026-12-06

## Confirmed live database results
- Public-schema unindexed foreign keys: 22 before, 0 after. Verified by querying pg_constraint/pg_index.
- FK performance indexes created: 22.
- RLS auth init-plan finding: 59 before; no such advisor finding after rewrite.
- Exact duplicate RLS policy definitions: 16 redundant policy copies removed; follow-up query returned zero identical policy groups.
- Multiple permissive RLS policy advisor count: 672 before; 633 after. Remaining policies are not assumed duplicates: some overlap by command but have distinct USING/WITH CHECK logic and require authorization design review.
- Duplicate-index advisor: 9 remains. Do not bulk-drop. Some structurally similar indexes are used (e.g. hms_inventory_smart_flow_idx has 6,108 scans; hms_room_types_restaurant_hospitality_idx has 5,590 scans).
- One public table without a primary key remains: crm_restaurant_customer_metrics. Must inspect data duplicates and application write semantics before adding a key.
- Cron jobs: eight active jobs. Last 24h run details showed zero failures; average execution roughly 15–41ms, with occasional maxima 1–2.1 seconds. No jobs disabled.
- App source scan: no widespread setInterval/refetchInterval polling. app/components.js contains Realtime subscription logic; do not disable it blindly.
- Recent edge-log query for the last two sampled hours returned no rows for the selected time window; this is not proof of zero traffic or a measured post-change latency improvement.

## Live migrations applied
1. 20261206180000_database_performance_targeted_indexes_rls
2. 20261206180500_database_fk_index_completion
3. 20261206181000_deduplicate_exact_duplicate_rls_policies

## Not changed
- No business data deleted.
- No distinct RLS policy predicates removed.
- No cron jobs, payment triggers, realtime subscriptions or workers disabled.
- No Vercel application deployment/source changed.
- No unused or duplicate-looking indexes dropped.

## Remaining work
- Review 633 multiple-permissive-policy warnings table-by-table with tenant/public-access regression tests.
- Investigate crm_restaurant_customer_metrics primary-key design and duplicate rows.
- Review 9 duplicate-index groups with workload evidence; retain indexes used by booking/inventory paths.
- Run authenticated end-to-end page/API latency benchmarks from the actual application and compare p50/p95 before/after. The SQL advisor improvements do not by themselves prove perceived app latency is fixed.
