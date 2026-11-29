# ANAIRA Stays CMS and customer backend foundation (V13)

## Super Admin

Open `/super-admin/hotel-marketplace-settings` and select **Pages & CMS**. Super Admin can create, edit, publish/unpublish, remove and preview marketplace CMS pages; set category, slug, SEO metadata, footer group/order, footer visibility and customer-authentication marker. Published CMS pages are served at `/anaira/hotels/pages/[slug]` and custom published footer pages are loaded into the public marketplace footer.

## Database migration

Apply `supabase/migrations/20261129190000_hotel_marketplace_cms_and_customer_backend.sql` using the repository's existing GitHub Actions migration workflow. It requires the repository secret `SUPABASE_DB_URL`. The migration creates:

- `anaira_hotel_marketplace_pages`: public published read, platform-admin write.
- `anaira_customer_support_tickets`: authenticated owner read/create, platform-admin update.
- `anaira_customer_saved_stays`: per-user wishlist rows with owner-only RLS.
- `anaira_customer_travellers`: per-user traveller records with owner-only RLS.

## Support API

`POST /api/customer/support-tickets` requires `Authorization: Bearer <Supabase access token>` and accepts `{ subject, message, category?, contact_email?, contact_phone? }`. Returns a ticket number and status.

## Important implementation boundary

This release adds the CMS persistence and public rendering path, support-ticket creation API, and secure database foundations for saved stays and travellers. It does not claim that every account screen, booking/payment status screen, invoice workflow, partner KYC upload/review, support ticket conversation, notification delivery, or account-erasure workflow is fully wired end-to-end. Those require their respective UI flows and service integrations. Existing booking and payment lifecycle APIs remain the source of truth and are not replaced by CMS content.

## Deployment

1. Back up the current project and extract this ZIP.
2. Commit and push to `main`.
3. Ensure GitHub Actions secret `SUPABASE_DB_URL` is configured; monitor the migration workflow.
4. Deploy the matching commit to Vercel.
5. Verify the Pages & CMS tab, publish a test page, open its public URL, and confirm the footer link appears.

## Footer policy simplification

The public ANAIRA Hotels footer intentionally displays only four main policy links: Privacy Policy, Terms & Conditions, Cancellation Policy, and Refund Policy. Detailed operational policies remain available as standalone pages when directly linked, but are not crowded into the public footer.
