-- Run once in the Supabase SQL editor, after the website is deployed.
-- Every minute the database works out which alarms and emails are due. It contacts
-- the website only when there is something to send.
-- Replace the two values below first. CRON_SECRET must match the one in Vercel.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://REPLACE-WITH-YOUR-DOMAIN', 'site_url');
select vault.create_secret('REPLACE-WITH-CRON_SECRET', 'cron_secret');

select cron.schedule('prayer-challenge-emails', '* * * * *', $job$
  select public.enqueue_due_notifications();
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'site_url') || '/api/cron/notifications',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
  where exists (select 1 from public.notifications where (status = 'queued' and next_attempt_at <= now())
                or (status = 'sending' and claimed_at < now() - interval '15 minutes'));
$job$);

-- Keeps the scheduler's own history short.
select cron.schedule('prayer-challenge-tidy', '17 3 * * *', $job$ delete from cron.job_run_details where end_time < now() - interval '3 days' $job$);

-- To check it later:  select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
--                     select status_code, content, created from net._http_response order by created desc limit 5;
-- To stop it:         select cron.unschedule('prayer-challenge-emails'); select cron.unschedule('prayer-challenge-tidy');
