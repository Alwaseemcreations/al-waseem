-- Run once in the Supabase SQL editor, after the website is deployed.
-- Every 10 minutes the database asks the website to queue and send due emails.
-- Replace the two values below first. CRON_SECRET must match the one in Vercel.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://REPLACE-WITH-YOUR-DOMAIN', 'site_url');
select vault.create_secret('REPLACE-WITH-CRON_SECRET', 'cron_secret');

select cron.schedule('prayer-challenge-emails', '*/10 * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'site_url') || '/api/cron/notifications',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$job$);

-- To check it later:  select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
--                     select status_code, content, created from net._http_response order by created desc limit 5;
-- To stop it:         select cron.unschedule('prayer-challenge-emails');
