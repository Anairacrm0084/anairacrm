-- Release expired public stay inventory holds automatically.
-- The cleanup function only releases rows whose hold expiry has passed.
do $$
begin
  if not exists (
    select 1 from cron.job where jobname = 'anaira-release-expired-stay-holds'
  ) then
    perform cron.schedule(
      'anaira-release-expired-stay-holds',
      '* * * * *',
      'select public.anaira_release_expired_stay_holds();'
    );
  end if;
end
$$;
