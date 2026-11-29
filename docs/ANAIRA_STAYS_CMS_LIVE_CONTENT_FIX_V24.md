# ANAIRA Stays CMS live-content repair (V24)

## Root cause confirmed in V23 source

1. The CMS and marketplace settings migrations referenced `private.is_platform_admin()`, but that helper is not defined by the migration set in this project. The canonical existing platform-admin predicate is `public.anaira_current_is_super_admin()`.
2. The public CMS page and policy renderers swallowed Supabase query errors and returned `null`. The page then rendered a hardcoded fallback record, so a permission/schema error looked like stale or unrelated content instead of an actionable CMS load failure.
3. The policy-page route did not explicitly opt out of Next.js caching.

## Changes

- Updated the CMS and hotel marketplace settings migrations to use the existing canonical Super Admin function.
- Split CMS RLS into:
  - public SELECT for published pages only;
  - authenticated Super Admin SELECT for drafts;
  - authenticated Super Admin-only INSERT/UPDATE/DELETE.
- Added a forward repair migration (`20261129230000_fix_hotel_marketplace_cms_rls.sql`) that removes legacy CMS policies regardless of their policy names and recreates the secure policy set. It also repairs the hotel marketplace settings admin policy.
- Updated public CMS and policy page loaders to throw/report Supabase errors instead of silently rendering hardcoded generic content.
- Set the policy route to `force-dynamic` with `revalidate = 0`, matching the CMS page route.
- Added a regression test for CMS RLS and live-content error handling.

## Verification performed

- `scripts/verify-js-syntax.mjs`: 759/759 PASS.
- `scripts/verify-relative-imports.mjs`: PASS, no failures.
- `tests/marketplace-cms-static.mjs`: PASS.
- `tests/marketplace-cms-live-content-regression.mjs`: PASS.
- Several adjacent marketplace static checks pass. Three unrelated existing tests fail in the supplied V23 source:
  - `global-marketplace-property-direct-booking.mjs`
  - `marketplace-footer-main-policies-static.mjs`
  - `hotel-booking-checkout-premium-layout-static.mjs`

A full Next.js production build and live Supabase RLS test were not run in this environment.

## Apply and verify

1. Back up the current project and extract this V24 ZIP over a working copy; preserve local environment files.
2. Commit and push to `main`. The repository workflow applies pending SQL migrations when `SUPABASE_DB_URL` is configured in GitHub Actions secrets.
3. Confirm the migration workflow succeeds, then deploy the matching commit to Vercel or restart the local Next.js app.
4. Open `/super-admin/hotel-marketplace-settings`, edit and publish the `popular-destinations` CMS record.
5. Open `/anaira/hotels/pages/popular-destinations` in a private/incognito browser. Confirm the CMS title, excerpt, hero image and content match the saved record.
6. Verify a draft is not publicly readable and that a non-admin authenticated account cannot modify CMS rows.

No CMS content rows are deleted or overwritten by these changes.
