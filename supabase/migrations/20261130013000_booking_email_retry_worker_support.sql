-- ANAIRA V27: booking email retry worker support.
-- Existing notification queue and booking triggers are preserved.
create index if not exists anaira_notification_queue_due_email_idx
  on public.anaira_notification_queue(status, scheduled_at, created_at)
  where channel='email' and template_key='new_hospitality_booking';

revoke all on public.anaira_notification_queue from public, anon, authenticated;
grant all on public.anaira_notification_queue to service_role;
