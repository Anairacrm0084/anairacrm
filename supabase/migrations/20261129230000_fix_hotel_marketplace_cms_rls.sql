-- Repair ANAIRA Stays CMS RLS to use the platform's canonical Super Admin predicate.
-- Public visitors may read published pages only; drafts and all mutations remain Super Admin-only.
do $$
begin
  if to_regprocedure('public.anaira_current_is_super_admin()') is null then
    raise exception 'Required authorization function public.anaira_current_is_super_admin() is missing. Apply the platform Super Admin migrations first.';
  end if;
end $$;

revoke all on function public.anaira_current_is_super_admin() from public, anon;
grant execute on function public.anaira_current_is_super_admin() to authenticated, service_role;

do $$
declare p record;
begin
  for p in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'anaira_hotel_marketplace_pages'
  loop
    execute format('drop policy if exists %I on public.anaira_hotel_marketplace_pages', p.policyname);
  end loop;
end $$;

-- No admin predicate is evaluated for anonymous visitors.
create policy ana_hotel_pages_public_read
  on public.anaira_hotel_marketplace_pages
  for select to anon, authenticated
  using (is_published = true);

-- Authenticated platform admins can also read drafts in the control center.
create policy ana_hotel_pages_admin_read_drafts
  on public.anaira_hotel_marketplace_pages
  for select to authenticated
  using ((select public.anaira_current_is_super_admin()));

-- Only platform admins can insert, update, or delete CMS records.
create policy ana_hotel_pages_admin_manage
  on public.anaira_hotel_marketplace_pages
  for all to authenticated
  using ((select public.anaira_current_is_super_admin()))
  with check ((select public.anaira_current_is_super_admin()));

grant select on public.anaira_hotel_marketplace_pages to anon, authenticated;
grant insert, update, delete on public.anaira_hotel_marketplace_pages to authenticated;


-- Repair the marketplace settings table policy created by the same release.
drop policy if exists anaira_platform_settings_platform_admin_manage on public.anaira_platform_settings;
create policy anaira_platform_settings_platform_admin_manage
  on public.anaira_platform_settings
  for all to authenticated
  using ((select public.anaira_current_is_super_admin()))
  with check ((select public.anaira_current_is_super_admin()));
grant select on public.anaira_platform_settings to anon, authenticated;
grant insert, update, delete on public.anaira_platform_settings to authenticated;

notify pgrst, 'reload schema';
