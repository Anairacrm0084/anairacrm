# Anaira CRM – Production performance audit and applied hardening
Date: 2026-12-06
Project: Anaira CRM Supabase (ap-south-1), PostgreSQL 17

## Production diagnosis
- Supabase project state: ACTIVE_HEALTHY. This is availability status, not a latency guarantee.
- During the inspected 6-hour UTC window, PostgREST logs contained 147 `Warp server error: Thread killed by timeout manager` entries (plus repeated embedded occurrences).
- Earlier API timing samples showed high tail latency on settings/profile/restaurant APIs and experience search/booking RPCs.
- Vercel's selected 24-hour runtime error query returned no error clusters. Latest production deployment state was READY.
- `pg_stat_statements` includes substantial time in metadata/introspection queries and repeated worker/cron calls. Some metadata queries are dashboard/tool-originated and should not be mistaken for customer page SQL.
- Eight active cron jobs were found, several running every minute. Their individual worker calls were generally single-digit to mid-teen milliseconds in the historical stats, but cumulative cadence contributes background DB activity.
- The ZIP contains only two `setInterval` uses found in the inspected app source, both for rotating storefront hero slides (5 seconds), not server polling loops.

## Applied live
Migration: `20261206180000_database_performance_targeted_indexes_rls.sql`
- Added 15 FK-leading indexes in public schema based on missing-index advisor findings.
- Rewrote direct auth.uid()/auth.jwt()/auth.role() calls in RLS predicates as scalar subqueries without changing the policy roles or logical predicates.
- Did not drop/replace any RLS policy.
- Did not disable cron jobs, triggers, realtime, workers, or tenant security.

## Advisor before → after
- Unindexed foreign keys: 22 → 7
- Auth RLS initialization-plan warnings: 59 → 0 (finding no longer returned)
- Duplicate indexes: 9 (unchanged; not dropped because index equivalence/usage must be verified)
- Multiple permissive policies: 672 (unchanged; intentionally not auto-removed because policy combination semantics can change access)
- Unused indexes: 877 before; 892 after. These are informational advisor counts, not a directive to drop indexes. New indexes may initially show as unused.

## Remaining work / limitations
- Seven FK findings remain; inspect composite-key coverage and existing index order before adding any more.
- Multiple permissive policy findings require table-by-table authorization review, not bulk deletion.
- Historical timeout count is not proof all customer-visible slowness is fixed. A controlled before/after load test with real authenticated tenant traffic is still required.
- No Vercel application source files were changed and no new Vercel deployment was created in this audit.
- This ZIP carries the exact migration source for repository synchronization; the live Supabase migration has already been applied and verified.
