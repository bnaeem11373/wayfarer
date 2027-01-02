-- Every hour, throw away what the privacy policies say is not kept. Run after 0006 and after the
-- migrations of Saap Seedhi and Imposter.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('privacy-clean-up', '7 * * * *', $$
  delete from public.safety_report_use where day < current_date;
  delete from public.safety_salt where day < current_date;
  delete from public.safety_reports where created_at < now() - interval '6 months';
  delete from public.saap_relay_use where day < current_date;
  delete from public.imposter_invites where created_at < now() - interval '15 minutes';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
$$);
