-- ANAIRA Stays marketplace branding: allow public visitors to read only the
-- two logo URLs used by the public marketplace header and footer.
-- Uploads remain in the existing anaira-media public media bucket.
drop policy if exists anaira_platform_settings_public_brand_logos_read on public.anaira_platform_settings;
create policy anaira_platform_settings_public_brand_logos_read
on public.anaira_platform_settings
for select to anon, authenticated
using (key = any (array[
  'hotel_home_header_logo',
  'hotel_home_footer_logo'
]));

notify pgrst, 'reload schema';
