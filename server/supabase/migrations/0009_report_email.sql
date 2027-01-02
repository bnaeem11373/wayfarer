-- Emails new reports once a day. The email-reports function does the sending, with a Resend key that is kept
-- encrypted in Supabase's vault as resend_key. Without one nothing is sent and the reports wait.
create extension if not exists pg_net with schema extensions;
alter table public.safety_reports add column emailed_at timestamptz;

-- Proves to the function that the call comes from this database.
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'report_email_caller');

create function public.report_email_batch(caller text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'key', (select btrim(s.decrypted_secret, E' \n\r\t') from vault.decrypted_secrets s where s.name = 'resend_key'),
    'reports', coalesce((select jsonb_agg(to_jsonb(r) - 'handled' - 'emailed_at' order by r.reason = 'child' desc, r.id) from (
      select * from public.safety_reports where emailed_at is null order by reason = 'child' desc, id limit 200) r), '[]'))
  where exists (select 1 from vault.decrypted_secrets s where s.name = 'report_email_caller' and s.decrypted_secret = caller);
$$;

create function public.report_email_sent(caller text, ids bigint[]) returns integer
language sql security definer set search_path = '' as $$
  with sent as (
    update public.safety_reports set emailed_at = now()
    where id = any (ids) and emailed_at is null
      and exists (select 1 from vault.decrypted_secrets s where s.name = 'report_email_caller' and s.decrypted_secret = caller)
    returning 1)
  select count(*)::integer from sent;
$$;

revoke execute on function public.report_email_batch(text), public.report_email_sent(text, bigint[]) from public, anon, authenticated;
grant execute on function public.report_email_batch(text), public.report_email_sent(text, bigint[]) to service_role;

select cron.schedule('report-email', '12 13 * * *', $$
  select net.http_post(
    url := 'https://vavwajjxpbzyxcwhhair.supabase.co/functions/v1/email-reports',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-caller',
      (select decrypted_secret from vault.decrypted_secrets where name = 'report_email_caller')),
    timeout_milliseconds := 30000)
  where exists (select 1 from public.safety_reports where emailed_at is null);
$$);
