-- Participants may keep several prayers, record each one, and set an alarm for each.
-- A day counts as completed when at least one of the chosen prayers is recorded.

-- ------------------------------------------------------------------ tables

alter table public.prayer_commitments drop constraint prayer_commitments_enrollment_id_key;
alter table public.prayer_commitments add constraint prayer_commitments_one_per_type unique (enrollment_id, type_id);
-- The participant's own clock time. Null means no alarm.
alter table public.prayer_commitments add column alarm_time time(0);

alter table public.daily_logs add column type_id uuid references public.commitment_types (id) on delete restrict;
update public.daily_logs l set type_id = c.type_id from public.prayer_commitments c where c.enrollment_id = l.enrollment_id;
alter table public.daily_logs alter column type_id set not null;
alter table public.daily_logs drop constraint daily_logs_enrollment_id_log_date_key;
alter table public.daily_logs add constraint daily_logs_once_per_prayer_per_day unique (enrollment_id, log_date, type_id);
create index daily_logs_type_idx on public.daily_logs (type_id);

alter table public.log_correction_requests add column type_id uuid references public.commitment_types (id) on delete restrict;
update public.log_correction_requests r set type_id = c.type_id from public.prayer_commitments c where c.enrollment_id = r.enrollment_id;
alter table public.log_correction_requests alter column type_id set not null;
drop index public.log_correction_one_pending;
create unique index log_correction_one_pending on public.log_correction_requests (enrollment_id, log_date, type_id) where state = 'pending';
create index log_correction_type_idx on public.log_correction_requests (type_id);

-- No new type means "stop keeping this prayer".
alter table public.commitment_change_requests alter column to_type_id drop not null;

drop trigger audit on public.prayer_commitments;
create trigger audit after update or delete on public.prayer_commitments
  for each row execute function private.audit('enrollment_id', 'type_id', 'status');

-- Phones and computers that receive alarms. The website sends to these addresses,
-- so only the browser makers' own push services are accepted.
create table public.push_devices (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  endpoint    text not null unique check (char_length(endpoint) <= 1000 and endpoint ~
              '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  p256dh      text not null check (p256dh ~ '^[A-Za-z0-9_=-]{80,100}$'),
  auth        text not null check (auth ~ '^[A-Za-z0-9_=-]{16,40}$'),
  created_at  timestamptz not null default now()
);
create index push_devices_user_idx on public.push_devices (user_id);

-- ------------------------------------------------------ participant actions

drop function public.choose_commitment(uuid, uuid, text, boolean);
create function public.choose_commitments(p_enrollment uuid, p_types uuid[], p_label text default null,
                                          p_accept_guidelines boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.enrollments; t public.commitment_types; v_label text := nullif(btrim(p_label), ''); v_changed int := 0; n int;
begin
  e := private.my_enrollment(p_enrollment);
  if e.guidelines_accepted_at is null then
    if p_accept_guidelines is not true then raise exception 'guidelines_required'; end if;
    update public.enrollments set guidelines_accepted_at = now() where id = e.id;
  end if;
  if coalesce(cardinality(p_types), 0) = 0 then raise exception 'prayer_required'; end if;
  if (select count(*) from public.commitment_types where id = any (p_types) and is_active)
     <> (select count(distinct x) from unnest(p_types) x) then raise exception 'commitment_unavailable'; end if;
  for t in select * from public.commitment_types where id = any (p_types) loop
    if t.requires_label and v_label is null then raise exception 'label_required'; end if;
    insert into public.prayer_commitments as c (enrollment_id, type_id, custom_label, status, confirmed_at)
    values (e.id, t.id, case when t.requires_label then v_label end,
            case when t.requires_label then 'pending' else 'confirmed' end, case when not t.requires_label then now() end)
    on conflict (enrollment_id, type_id) do update
      set custom_label = excluded.custom_label, status = 'pending', confirmed_at = null where c.status <> 'confirmed';
    get diagnostics n = row_count;
    v_changed := v_changed + n;
  end loop;
  if v_changed = 0 then raise exception 'same_commitment'; end if;
end $$;

-- A prayer can be taken off freely until the challenge begins, or while it is not confirmed.
create function public.remove_commitment(p_commitment uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_enrollment uuid; e public.enrollments; v_start date; v_today date;
begin
  select enrollment_id into v_enrollment from public.prayer_commitments where id = p_commitment;
  if not found then raise exception 'not_found'; end if;
  e := private.my_enrollment(v_enrollment);
  select start_date into v_start from public.challenges where id = e.challenge_id;
  select private.local_now(time_zone)::date into v_today from public.profiles where id = e.user_id;
  delete from public.prayer_commitments c where c.id = p_commitment and (c.status <> 'confirmed'
    or ((v_start is null or v_today < v_start)
        and not exists (select 1 from public.daily_logs l where l.enrollment_id = c.enrollment_id and l.type_id = c.type_id)));
  if not found then raise exception 'commitment_fixed'; end if;
end $$;

drop function public.request_commitment_change(uuid, uuid, text, text);
create function public.request_commitment_change(p_enrollment uuid, p_from uuid, p_to uuid, p_label text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.enrollments; t public.commitment_types; v_label text := nullif(btrim(p_label), '');
begin
  e := private.my_enrollment(p_enrollment);
  perform 1 from public.prayer_commitments where enrollment_id = e.id and type_id = p_from and status = 'confirmed';
  if not found then raise exception 'commitment_required'; end if;
  if p_to is null then
    if (select count(*) from public.prayer_commitments where enrollment_id = e.id and status = 'confirmed') < 2 then
      raise exception 'last_commitment';
    end if;
  else
    select * into t from public.commitment_types where id = p_to and is_active;
    if not found then raise exception 'commitment_unavailable'; end if;
    if t.requires_label and v_label is null then raise exception 'label_required'; end if;
    if exists (select 1 from public.prayer_commitments where enrollment_id = e.id and type_id = p_to)
       and not (p_to = p_from and t.requires_label) then raise exception 'same_commitment'; end if;
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required'; end if;
  insert into public.commitment_change_requests (enrollment_id, from_type_id, to_type_id, custom_label, reason)
  values (e.id, p_from, p_to, case when t.requires_label then v_label end, btrim(p_reason));
exception when unique_violation then raise exception 'request_pending';
end $$;

create or replace function public.review_commitment_change(p_request uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.commitment_change_requests;
begin
  perform private.require_role(2);
  update public.commitment_change_requests
  set state = case when p_approve then 'approved' else 'declined' end, decided_by = auth.uid(), decided_at = now()
  where id = p_request and state = 'pending' returning * into r;
  if not found then raise exception 'already_reviewed'; end if;
  if not p_approve then return; end if;
  if r.to_type_id is null then
    delete from public.prayer_commitments where enrollment_id = r.enrollment_id and type_id = r.from_type_id;
  else
    -- The participant may have added the new prayer themselves while waiting.
    if r.to_type_id <> r.from_type_id then
      delete from public.prayer_commitments where enrollment_id = r.enrollment_id and type_id = r.to_type_id;
    end if;
    -- The old alarm belongs to a different prayer time, so it is cleared.
    update public.prayer_commitments set type_id = r.to_type_id, custom_label = r.custom_label, status = 'confirmed',
      confirmed_at = now(), alarm_time = null
    where enrollment_id = r.enrollment_id and type_id = r.from_type_id;
  end if;
end $$;

drop function public.log_completion(uuid, date);
create function public.log_completion(p_enrollment uuid, p_date date, p_types uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.enrollments; c public.challenges; v_tz text; v_new int; v_first boolean;
begin
  e := private.my_enrollment(p_enrollment);
  select * into c from public.challenges where id = e.challenge_id;
  select time_zone into v_tz from public.profiles where id = e.user_id;
  if coalesce(cardinality(p_types), 0) = 0 or exists (
    select 1 from unnest(p_types) x where not exists (
      select 1 from public.prayer_commitments pc where pc.enrollment_id = e.id and pc.type_id = x and pc.status = 'confirmed'))
  then raise exception 'commitment_required'; end if;
  if p_date is null or p_date > private.local_now(v_tz)::date then raise exception 'future_date'; end if;
  if c.start_date is null or p_date not between c.start_date and c.end_date then raise exception 'outside_challenge'; end if;
  if not private.day_is_open(p_date, v_tz, c.late_log_hours) then raise exception 'day_closed'; end if;

  v_first := not exists (select 1 from public.daily_logs where enrollment_id = e.id and log_date = p_date and status = 'completed');
  insert into public.daily_logs as l (enrollment_id, log_date, type_id, completed_at)
  select distinct e.id, p_date, x, private.app_now() from unnest(p_types) x
  on conflict (enrollment_id, log_date, type_id) do update
    set status = 'completed', source = 'participant', completed_at = excluded.completed_at, withdrawn_at = null
    where l.status = 'withdrawn';
  get diagnostics v_new = row_count;
  if v_new = 0 then raise exception 'already_recorded'; end if;

  if v_first and exists (select 1 from public.notification_preferences where user_id = e.user_id and completion_confirmation) then
    perform private.enqueue(e.user_id, e.challenge_id, 'completion_confirmation', 'confirmed:' || e.id || ':' || p_date,
                            jsonb_build_object('day', p_date - c.start_date + 1));
  end if;
end $$;

drop function public.undo_completion(uuid, date);
create function public.undo_completion(p_enrollment uuid, p_date date, p_type uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.enrollments;
begin
  e := private.my_enrollment(p_enrollment);
  update public.daily_logs l set status = 'withdrawn', withdrawn_at = private.app_now()
  from public.challenges c
  where c.id = e.challenge_id and l.enrollment_id = e.id and l.log_date = p_date and l.type_id = p_type
    and l.status = 'completed' and l.source = 'participant'
    and l.completed_at > private.app_now() - make_interval(mins => c.undo_window_minutes);
  if not found then raise exception 'undo_expired'; end if;
end $$;

drop function public.request_correction(uuid, date, boolean, text);
create function public.request_correction(p_enrollment uuid, p_date date, p_type uuid, p_completed boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.enrollments; c public.challenges; v_today date; v_done boolean;
begin
  e := private.my_enrollment(p_enrollment);
  select * into c from public.challenges where id = e.challenge_id;
  select private.local_now(time_zone)::date into v_today from public.profiles where id = e.user_id;
  if p_date is null or p_date > v_today then raise exception 'future_date'; end if;
  if p_date not between c.start_date and c.end_date then raise exception 'outside_challenge'; end if;
  if p_date < v_today - c.correction_window_days then raise exception 'correction_closed'; end if;
  perform 1 from public.prayer_commitments where enrollment_id = e.id and type_id = p_type and status = 'confirmed';
  if not found then raise exception 'commitment_required'; end if;
  v_done := exists (select 1 from public.daily_logs where enrollment_id = e.id and log_date = p_date and type_id = p_type and status = 'completed');
  if p_completed is null or v_done = p_completed then raise exception 'nothing_to_correct'; end if;
  insert into public.log_correction_requests (enrollment_id, log_date, type_id, mark_completed, reason)
  values (e.id, p_date, p_type, p_completed, nullif(btrim(left(p_reason, 300)), ''));
exception when unique_violation then raise exception 'request_pending';
end $$;

create or replace function public.review_correction(p_request uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.log_correction_requests;
begin
  perform private.require_role(2);
  update public.log_correction_requests
  set state = case when p_approve then 'approved' else 'declined' end, decided_by = auth.uid(), decided_at = now()
  where id = p_request and state = 'pending' returning * into r;
  if not found then raise exception 'already_reviewed'; end if;
  if not p_approve then return; end if;
  if r.mark_completed then
    insert into public.daily_logs (enrollment_id, log_date, type_id, source) values (r.enrollment_id, r.log_date, r.type_id, 'correction')
    on conflict (enrollment_id, log_date, type_id) do update
      set status = 'completed', source = 'correction', completed_at = now(), withdrawn_at = null;
  else
    update public.daily_logs set status = 'withdrawn', source = 'correction', withdrawn_at = now()
    where enrollment_id = r.enrollment_id and log_date = r.log_date and type_id = r.type_id;
  end if;
end $$;

create or replace function public.get_my_progress(p_enrollment uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.challenges; v_tz text; v_now timestamp; v_today date;
  v_result jsonb;
begin
  select ch.* into c from public.enrollments e join public.challenges ch on ch.id = e.challenge_id
    where e.id = p_enrollment and e.user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  select p.time_zone into v_tz from public.profiles p where p.id = auth.uid();
  v_now := private.local_now(v_tz);
  v_today := v_now::date;
  if c.start_date is null then return null; end if;

  with logs as (
    select l.log_date, l.type_id, l.source, l.completed_at from public.daily_logs l
    where l.enrollment_id = p_enrollment and l.status = 'completed'
  ), days as (
    select n as day, c.start_date + n - 1 as date,
           (select coalesce(jsonb_agg(l.type_id order by l.completed_at), '[]') from logs l where l.log_date = c.start_date + n - 1) as prayers,
           private.day_is_open(c.start_date + n - 1, v_tz, c.late_log_hours) as open
    from generate_series(1, c.duration_days) n
  ), marked as (
    select *, prayers <> '[]' as done, case when prayers <> '[]' then 'completed'
                   when date > v_today then 'upcoming'
                   when open then 'open'
                   else 'missed' end as state
    from days
  ), runs as (
    select count(*)::int as len, max(day) as last_day
    from (select day, day - row_number() over (order by day) as grp from marked where done) g
    group by grp
  ), totals as (
    select (count(*) filter (where state = 'completed'))::int as completed,
           (count(*) filter (where state = 'missed'))::int as missed,
           (count(*) filter (where date > v_today))::int as remaining,
           max(day) filter (where state = 'missed') as last_missed
    from marked
  )
  select jsonb_build_object(
    'today', v_today,
    'phase', case when v_today < c.start_date then 'upcoming' when v_today > c.end_date then 'finished' else 'active' end,
    'day', least(greatest(v_today - c.start_date + 1, 0), c.duration_days),
    'startsIn', greatest(c.start_date - v_today, 0),
    'completed', t.completed,
    'missed', t.missed,
    'remaining', t.remaining,
    'percent', round(100.0 * t.completed / c.duration_days)::int,
    'longestStreak', coalesce((select max(len) from runs), 0),
    -- A streak only ends when a day closes without being recorded.
    'currentStreak', coalesce((select len from runs where last_day > coalesce(t.last_missed, 0)
                               order by last_day desc limit 1), 0),
    -- Prayers recorded today that can still be undone, and until when.
    'undo', (select coalesce(jsonb_object_agg(type_id, completed_at + make_interval(mins => c.undo_window_minutes)), '{}') from logs
             where log_date = v_today and source = 'participant'
               and completed_at + make_interval(mins => c.undo_window_minutes) > private.app_now()),
    'perPrayer', (select coalesce(jsonb_object_agg(type_id, n), '{}') from (select type_id, count(*) n from logs group by type_id) x),
    'yesterdayOpen', private.day_is_open(v_today - 1, v_tz, c.late_log_hours) and v_today - 1 between c.start_date and c.end_date,
    'correctFrom', v_today - c.correction_window_days,
    'days', (select jsonb_agg(jsonb_build_object('day', day, 'date', date, 'state', state, 'prayers', prayers) order by day) from marked)
  ) into v_result from totals t;
  return v_result;
end $$;

create function public.save_push_device(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authorised' using errcode = '42501'; end if;
  -- A shared device belongs to whoever turned alarms on most recently.
  insert into public.push_devices (user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  -- Keep the ten newest, so an account cannot collect endless addresses.
  delete from public.push_devices where user_id = auth.uid() and id not in
    (select id from public.push_devices where user_id = auth.uid() order by created_at desc, id limit 10) and endpoint <> p_endpoint;
end $$;

create function public.unsubscribe_alarms(p_token uuid) returns boolean
language sql security definer set search_path = '' as $$
  with p as (select user_id from public.notification_preferences where unsubscribe_token = p_token),
  u as (update public.prayer_commitments c set alarm_time = null from public.enrollments e, p
        where e.id = c.enrollment_id and e.user_id = p.user_id)
  select exists (select 1 from p)
$$;

-- ---------------------------------- totals count days, not separate prayers

create or replace function private.meets_requirement(p_enrollment uuid, p_days int) returns boolean
language sql stable set search_path = '' as $$
  select count(distinct log_date) >= p_days from public.daily_logs where enrollment_id = p_enrollment and status = 'completed'
$$;

create or replace function public.get_community_stats(p_challenge uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_approved int; v_started int; v_total int;
begin
  if not private.is_approved(p_challenge) and private.role_rank() < 1 then
    raise exception 'not_authorised' using errcode = '42501';
  end if;
  select count(*) into v_approved from public.enrollments where challenge_id = p_challenge and status = 'approved';
  if v_approved >= 5 then
    select count(distinct l.enrollment_id), count(distinct (l.enrollment_id, l.log_date)) into v_started, v_total
    from public.daily_logs l join public.enrollments e on e.id = l.enrollment_id
    where e.challenge_id = p_challenge and e.status = 'approved' and l.status = 'completed';
  end if;
  return jsonb_build_object('approved', v_approved, 'started', v_started, 'completions', v_total);
end $$;

do $$ declare d text; n text; begin
  d := pg_get_functiondef('public.get_admin_report(uuid)'::regprocedure);
  n := replace(d, 'select d.enrollment_id, d.log_date from', 'select distinct d.enrollment_id, d.log_date from');
  if n = d then raise exception 'get_admin_report was not updated'; end if;
  execute n;
end $$;

-- ------------------------------------------------------------------ alarms

insert into public.notification_templates (kind, label, description, subject, body, sort_order) values
('prayer_alarm', 'Prayer alarm', 'Sent at the time each participant sets for each prayer. Goes to their phone if they turned on phone alarms, otherwise by email.',
 'It is time for {{prayer}}', 'Assalamu alaikum {{name}}, this is the time you set for {{prayer}}. May Allah make it easy for you.', 45);

update public.notification_templates set body = replace(body, 'choose the one voluntary prayer you will keep', 'choose the voluntary prayers you will keep, and the time for each alarm') where kind = 'application_approved';
update public.notification_templates set body = replace(body, 'your prayer commitment, please sign in and choose it today', 'your prayers, please sign in and choose them today') where kind = 'challenge_starting';
update public.notification_templates set body = replace(body, 'your prayer commitment, take a moment to record it', 'your prayer, take a moment to record it') where kind = 'daily_reminder';
update public.notification_templates set body = replace(body, 'the prayer you chose stays', 'the prayers you chose stay') where kind = 'challenge_completed';
update public.notification_templates set body = replace(body, 'accept it from you', 'accept them from you') where kind = 'challenge_completed';

create function private.enqueue_alarms() returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, challenge_id, kind, dedupe_key, payload)
  select e.user_id, c.id, 'prayer_alarm', 'alarm:' || pc.id || ':' || d.day || ':' || pc.alarm_time,
         jsonb_build_object('prayer', coalesce(pc.custom_label, t.name))
  from public.prayer_commitments pc
  join public.commitment_types t on t.id = pc.type_id
  join public.enrollments e on e.id = pc.enrollment_id and e.status = 'approved'
  join public.challenges c on c.id = e.challenge_id and c.status in ('registration_open', 'registration_closed')
  join public.profiles p on p.id = e.user_id
  -- Yesterday too, so an alarm set just before midnight is not lost.
  cross join lateral (select private.local_now(p.time_zone)::date - g as day from generate_series(0, 1) g) d
  where pc.status = 'confirmed' and pc.alarm_time is not null
    and d.day between c.start_date and c.end_date
    -- Working in absolute time keeps this right when the clocks change. An alarm
    -- more than ten minutes late is not worth sending.
    and private.app_now() >= (d.day + pc.alarm_time) at time zone p.time_zone
    and private.app_now() < (d.day + pc.alarm_time) at time zone p.time_zone + interval '10 minutes'
    and not exists (select 1 from public.daily_logs l where l.enrollment_id = e.id and l.log_date = d.day
                    and l.type_id = pc.type_id and l.status = 'completed')
    and exists (select 1 from public.notification_templates where kind = 'prayer_alarm' and enabled)
  on conflict (dedupe_key) do nothing
$$;

alter function public.enqueue_due_notifications() rename to enqueue_scheduled_messages;
alter function public.enqueue_scheduled_messages() set schema private;
create function public.enqueue_due_notifications() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.enqueue_alarms();
  perform private.enqueue_scheduled_messages();
end $$;

drop function public.claim_notifications(int);
create function public.claim_notifications(p_limit int default 20)
returns table (id uuid, kind text, payload jsonb, email text, full_name text, unsubscribe_token uuid,
               subject text, body text, challenge_title text, devices jsonb)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  update public.notifications set status = 'skipped'
  where status in ('queued', 'sending') and ((kind = 'daily_reminder' and created_at < now() - interval '6 hours')
     or (kind = 'prayer_alarm' and created_at < now() - interval '15 minutes'));
  update public.notifications set status = 'failed', last_error = coalesce(last_error, 'timed out')
  where status = 'sending' and claimed_at < now() - interval '15 minutes' and attempts >= 5;

  return query
  with picked as (
    select n.id from public.notifications n
    where (n.status = 'queued' and n.next_attempt_at <= now())
       or (n.status = 'sending' and n.claimed_at < now() - interval '15 minutes')
    order by (n.kind = 'prayer_alarm') desc, n.created_at limit p_limit for update skip locked
  ), claimed as (
    update public.notifications n set status = 'sending', attempts = n.attempts + 1, claimed_at = now()
    from picked where n.id = picked.id returning n.*
  )
  select c.id, c.kind, c.payload, p.email, p.full_name, np.unsubscribe_token, t.subject, t.body, ch.title,
         case when c.kind in ('prayer_alarm', 'daily_reminder') then coalesce((select jsonb_agg(jsonb_build_object(
           'id', pd.id, 'endpoint', pd.endpoint, 'p256dh', pd.p256dh, 'auth', pd.auth)) from public.push_devices pd where pd.user_id = c.user_id), '[]')
         else '[]' end
  from claimed c join public.profiles p on p.id = c.user_id
  join public.notification_preferences np on np.user_id = c.user_id
  join public.notification_templates t on t.kind = c.kind
  left join public.challenges ch on ch.id = c.challenge_id;
end $$;

create or replace function public.retry_failed_notifications() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform private.require_role(2);
  -- A late reminder or alarm is no longer useful, so those are not retried.
  update public.notifications set status = 'queued', attempts = 0, next_attempt_at = now()
  where status = 'failed' and kind not in ('daily_reminder', 'prayer_alarm');
  get diagnostics n = row_count;
  return n;
end $$;

-- ------------------------------------------------------------------ access

alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;
grant all on public.push_devices to service_role;
grant select (id, user_id, endpoint, created_at), delete on public.push_devices to authenticated;
create policy "read own" on public.push_devices for select to authenticated using (user_id = (select auth.uid()));
create policy "delete own" on public.push_devices for delete to authenticated using (user_id = (select auth.uid()));

-- Administrators manage commitments through functions and have no business changing alarms.
grant update (alarm_time) on public.prayer_commitments to authenticated;
create policy "set own alarm" on public.prayer_commitments for update to authenticated
  using (private.owns_enrollment(enrollment_id)) with check (private.owns_enrollment(enrollment_id));

revoke execute on function private.enqueue_alarms(), private.enqueue_scheduled_messages() from public, anon, authenticated, service_role;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
      'choose_commitments', 'remove_commitment', 'request_commitment_change', 'log_completion', 'undo_completion', 'request_correction',
      'save_push_device', 'unsubscribe_alarms', 'enqueue_due_notifications', 'claim_notifications')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
    if f::text !~ '(enqueue_due_notifications|claim_notifications)' then execute format('grant execute on function %s to authenticated', f); end if;
  end loop;
end $$;
grant execute on function public.unsubscribe_alarms(uuid) to anon;
