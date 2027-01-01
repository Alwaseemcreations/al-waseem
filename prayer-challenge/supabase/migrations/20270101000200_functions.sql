-- Rules and behaviour. Every function pins search_path. Errors carry a short
-- code as their message (for example capacity_reached) which the app translates.

-- ---------------------------------------------------------------- helpers

-- Single source of "now", so the tests can move the clock.
create function private.app_now() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;

create function private.local_now(p_tz text) returns timestamp
language sql stable set search_path = '' as $$ select private.app_now() at time zone p_tz $$;

create function private.role_rank() returns int
language sql stable security definer set search_path = '' as $$
  -- An administrator who has set up two-step verification must have used it in
  -- this session (aal2) before any administrative access is granted.
  select coalesce((
    select case r.role when 'super_admin' then 3 when 'manager' then 2 else 1 end
    from public.admin_roles r
    where r.user_id = (select auth.uid())
      and (coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
           or not exists (select 1 from auth.mfa_factors f
                          where f.user_id = r.user_id and f.status = 'verified'))
  ), 0)
$$;

create function private.require_role(p_rank int) returns void
language plpgsql stable set search_path = '' as $$
begin
  if private.role_rank() < p_rank then raise exception 'not_authorised' using errcode = '42501'; end if;
end $$;

create function private.is_approved(p_challenge uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enrollments e
                 where e.challenge_id = p_challenge and e.user_id = (select auth.uid()) and e.status = 'approved')
$$;

create function private.owns_enrollment(p_enrollment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enrollments e
                 where e.id = p_enrollment and e.user_id = (select auth.uid()))
$$;

create function private.enqueue(p_user uuid, p_challenge uuid, p_kind text, p_key text, p_payload jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, challenge_id, kind, dedupe_key, payload)
  select p_user, p_challenge, t.kind, p_key, p_payload
  from public.notification_templates t where t.kind = p_kind and t.enabled
  on conflict (dedupe_key) do nothing
$$;

-- --------------------------------------------------------------- triggers

create function private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger touch before update on public.profiles for each row execute function private.touch();
create trigger touch before update on public.challenges for each row execute function private.touch();
create trigger touch before update on public.enrollments for each row execute function private.touch();
create trigger touch before update on public.commitment_types for each row execute function private.touch();
create trigger touch before update on public.prayer_commitments for each row execute function private.touch();
create trigger touch before update on public.announcements for each row execute function private.touch();
create trigger touch before update on public.notification_preferences for each row execute function private.touch();
create trigger touch before update on public.notification_templates for each row execute function private.touch();

create function private.valid_time_zone(p_tz text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz)
$$;

create function private.guard_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.full_name := btrim(regexp_replace(new.full_name, '\s+', ' ', 'g'));
  new.phone := nullif(btrim(new.phone), '');
  if tg_op = 'INSERT' or new.time_zone is distinct from old.time_zone then
    if not private.valid_time_zone(new.time_zone) then raise exception 'invalid_time_zone'; end if;
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.profiles
  for each row execute function private.guard_profile();

-- Audit trigger. First argument: the key column. Others: columns safe to record.
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  d jsonb := '{}';
  c text;
begin
  foreach c in array tg_argv[1:] loop
    if tg_op = 'UPDATE' then
      if o -> c is distinct from n -> c then
        d := d || jsonb_build_object(c, jsonb_build_object('from', o -> c, 'to', n -> c));
      end if;
    else
      d := d || jsonb_build_object(c, coalesce(n, o) -> c);
    end if;
  end loop;
  if tg_op = 'UPDATE' and d = '{}' then return null; end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(n, o) ->> tg_argv[0], d);
  return null;
end $$;

create trigger audit after insert or update or delete on public.admin_roles
  for each row execute function private.audit('user_id', 'role');
create trigger audit after insert or update or delete on public.challenges
  for each row execute function private.audit('id', 'edition', 'title', 'status', 'is_current', 'start_date', 'capacity',
    'min_completed_days', 'late_log_hours', 'undo_window_minutes', 'correction_window_days',
    'contact_email', 'contact_phone', 'content_approved');
create trigger audit after insert or update or delete on public.enrollments
  for each row execute function private.audit('id', 'status', 'added_manually');
create trigger audit after insert or update or delete on public.commitment_types
  for each row execute function private.audit('id', 'name', 'description', 'requires_label', 'is_active', 'sort_order');
create trigger audit after update on public.prayer_commitments
  for each row execute function private.audit('enrollment_id', 'type_id', 'status');
create trigger audit after update on public.commitment_change_requests
  for each row execute function private.audit('id', 'state');
create trigger audit after update on public.log_correction_requests
  for each row execute function private.audit('id', 'state');
create trigger audit after insert or update or delete on public.announcements
  for each row execute function private.audit('id', 'title', 'email_participants', 'published_at');
create trigger audit after update on public.notification_templates
  for each row execute function private.audit('kind', 'enabled', 'subject', 'body');
create trigger audit after insert or update or delete on public.certificates
  for each row execute function private.audit('id', 'reference', 'revoked_at');
create trigger audit after update on public.profiles
  for each row execute function private.audit('id', 'time_zone');

create function private.audit_is_append_only() returns trigger
language plpgsql set search_path = '' as $$
begin raise exception 'audit_log_is_append_only'; end $$;
create trigger append_only before update or delete on public.audit_logs
  for each row execute function private.audit_is_append_only();
create trigger no_truncate before truncate on public.audit_logs
  for each statement execute function private.audit_is_append_only();

-- Capacity. The challenge row is locked first, so simultaneous approvals queue
-- up and each one counts what the previous one committed.
create function private.guard_enrollment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_capacity int; v_status text;
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status <> 'approved') then
    select capacity, status into v_capacity, v_status
    from public.challenges where id = new.challenge_id for update;
    if v_status in ('draft', 'archived') then raise exception 'challenge_closed'; end if;
    if (select count(*) from public.enrollments
        where challenge_id = new.challenge_id and status = 'approved') >= v_capacity then
      raise exception 'capacity_reached';
    end if;
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.enrollments
  for each row execute function private.guard_enrollment();

create function private.notify_enrollment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_kind text;
begin
  if tg_op = 'UPDATE' and new.status = old.status then return null; end if;
  v_kind := case new.status when 'pending' then 'registration_received'
                            when 'approved' then 'application_approved'
                            when 'rejected' then 'application_declined' end;
  if v_kind is not null then
    perform private.enqueue(new.user_id, new.challenge_id, v_kind,
      v_kind || ':' || new.id || ':' || extract(epoch from clock_timestamp())::text);
  end if;
  return null;
end $$;
create trigger notify after insert or update on public.enrollments
  for each row execute function private.notify_enrollment();

create function private.guard_challenge() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'draft' and (new.start_date is null or new.min_completed_days is null
      or new.contact_email is null or not new.content_approved) then
    raise exception 'settings_incomplete';
  end if;
  if tg_op = 'INSERT' or new.start_date is distinct from old.start_date then
    if new.start_date < (private.app_now() at time zone 'UTC')::date then
      raise exception 'start_date_in_past';
    end if;
  end if;
  if tg_op = 'UPDATE' then
    -- "Started" means day 1 has begun somewhere on earth (UTC+14).
    if old.status <> 'draft' and old.start_date <= (private.app_now() at time zone 'Etc/GMT-14')::date
       and (new.start_date, new.min_completed_days) is distinct from (old.start_date, old.min_completed_days) then
      raise exception 'challenge_started';
    end if;
    if new.status = 'draft' and old.status <> 'draft'
       and exists (select 1 from public.enrollments where challenge_id = new.id) then
      raise exception 'challenge_has_applicants';
    end if;
    if new.capacity < old.capacity and new.capacity <
       (select count(*) from public.enrollments where challenge_id = new.id and status = 'approved') then
      raise exception 'capacity_below_approved';
    end if;
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.challenges
  for each row execute function private.guard_challenge();

-- There must always be at least one super administrator.
create function private.guard_last_super_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'super_admin' and (tg_op = 'DELETE' or new.role <> 'super_admin') then
    perform pg_advisory_xact_lock(7100100);
    if not exists (select 1 from public.admin_roles where role = 'super_admin' and user_id <> old.user_id) then
      raise exception 'last_super_admin';
    end if;
  end if;
  return case tg_op when 'DELETE' then old else new end;
end $$;
create trigger guard before update or delete on public.admin_roles
  for each row execute function private.guard_last_super_admin();

create function private.notify_announcement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.published_at is not null and new.email_participants
     and (tg_op = 'INSERT' or old.published_at is null) then
    perform private.enqueue(e.user_id, new.challenge_id, 'announcement', 'announcement:' || new.id || ':' || e.id,
                            jsonb_build_object('title', new.title, 'text', new.body))
    from public.enrollments e
    join public.notification_preferences p on p.user_id = e.user_id and p.announcements
    where e.challenge_id = new.challenge_id and e.status = 'approved';
  end if;
  return null;
end $$;
create trigger notify after insert or update on public.announcements
  for each row execute function private.notify_announcement();

-- Accounts. The metadata comes from the browser, so it is cleaned, never trusted.
create function private.handle_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}');
begin
  if tg_op = 'INSERT' then
    insert into public.profiles (id, email, full_name, phone, country, time_zone)
    values (
      new.id, lower(new.email),
      coalesce(nullif(btrim(left(m ->> 'full_name', 120)), ''), split_part(new.email, '@', 1)),
      case when m ->> 'phone' ~ '^\+?[0-9 ()\-]{6,25}$' then m ->> 'phone' end,
      case when m ->> 'country' ~ '^[A-Z]{2}$' then m ->> 'country' end,
      case when private.valid_time_zone(m ->> 'time_zone') then m ->> 'time_zone' else 'UTC' end);
    insert into public.notification_preferences (user_id) values (new.id);
  elsif new.email is distinct from old.email then
    update public.profiles set email = lower(new.email) where id = new.id;
  end if;

  -- The application is lodged at the moment the email address is verified.
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null)
     and m ->> 'guidelines_accepted' = 'true' then
    insert into public.enrollments (user_id, challenge_id, guidelines_accepted_at)
    select new.id, c.id, new.created_at from public.challenges c
    where c.is_current and c.status = 'registration_open'
    on conflict (user_id, challenge_id) do nothing;
  end if;
  return null;
end $$;
create trigger prayer_challenge_user after insert or update of email, email_confirmed_at on auth.users
  for each row execute function private.handle_user();

-- ------------------------------------------------------ participant actions

create function public.apply_to_challenge(p_challenge uuid, p_accept_guidelines boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authorised' using errcode = '42501'; end if;
  if p_accept_guidelines is not true then raise exception 'guidelines_required'; end if;
  perform 1 from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if not found then raise exception 'email_not_verified'; end if;
  perform 1 from public.challenges where id = p_challenge and is_current and status = 'registration_open';
  if not found then raise exception 'registration_closed'; end if;
  insert into public.enrollments as e (user_id, challenge_id, guidelines_accepted_at)
  values (auth.uid(), p_challenge, now())
  on conflict (user_id, challenge_id) do update set status = 'pending', guidelines_accepted_at = now()
    where e.status = 'withdrawn'
  returning e.id into v_id;
  if v_id is null then raise exception 'already_applied'; end if;
end $$;

create function public.withdraw_enrollment(p_enrollment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.enrollments set status = 'withdrawn'
  where id = p_enrollment and user_id = auth.uid() and status in ('pending', 'approved');
  if not found then raise exception 'not_found'; end if;
end $$;

-- Loads and locks the caller's own approved enrollment, or fails.
create function private.my_enrollment(p_enrollment uuid) returns public.enrollments
language plpgsql set search_path = '' as $$
declare e public.enrollments;
begin
  select * into e from public.enrollments where id = p_enrollment and user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if e.status <> 'approved' then raise exception 'not_approved'; end if;
  return e;
end $$;

create function public.choose_commitment(p_enrollment uuid, p_type uuid, p_label text default null,
                                         p_accept_guidelines boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.enrollments; t public.commitment_types; v_label text := nullif(btrim(p_label), ''); v_id uuid;
begin
  e := private.my_enrollment(p_enrollment);
  if e.guidelines_accepted_at is null then
    if p_accept_guidelines is not true then raise exception 'guidelines_required'; end if;
    update public.enrollments set guidelines_accepted_at = now() where id = e.id;
  end if;
  select * into t from public.commitment_types where id = p_type and is_active;
  if not found then raise exception 'commitment_unavailable'; end if;
  if t.requires_label and v_label is null then raise exception 'label_required'; end if;
  insert into public.prayer_commitments as c (enrollment_id, type_id, custom_label, status, confirmed_at)
  values (e.id, t.id, case when t.requires_label then v_label end,
          case when t.requires_label then 'pending' else 'confirmed' end,
          case when not t.requires_label then now() end)
  on conflict (enrollment_id) do update
    set type_id = excluded.type_id, custom_label = excluded.custom_label,
        status = excluded.status, confirmed_at = excluded.confirmed_at
    where c.status <> 'confirmed'
  returning c.id into v_id;
  if v_id is null then raise exception 'commitment_fixed'; end if;
end $$;

create function public.request_commitment_change(p_enrollment uuid, p_type uuid, p_label text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.enrollments; t public.commitment_types; c public.prayer_commitments; v_label text := nullif(btrim(p_label), '');
begin
  e := private.my_enrollment(p_enrollment);
  select * into c from public.prayer_commitments where enrollment_id = e.id and status = 'confirmed';
  if not found then raise exception 'commitment_required'; end if;
  select * into t from public.commitment_types where id = p_type and is_active;
  if not found then raise exception 'commitment_unavailable'; end if;
  if t.requires_label and v_label is null then raise exception 'label_required'; end if;
  if t.id = c.type_id and not t.requires_label then raise exception 'same_commitment'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required'; end if;
  insert into public.commitment_change_requests (enrollment_id, from_type_id, to_type_id, custom_label, reason)
  values (e.id, c.type_id, t.id, case when t.requires_label then v_label end, btrim(p_reason));
exception when unique_violation then raise exception 'request_pending';
end $$;

-- True while p_date can be recorded without a correction request.
create function private.day_is_open(p_date date, p_tz text, p_late_hours int) returns boolean
language sql stable set search_path = '' as $$
  select p_date = private.local_now(p_tz)::date
      or (p_date = private.local_now(p_tz)::date - 1 and extract(hour from private.local_now(p_tz)) < p_late_hours)
$$;

create function public.log_completion(p_enrollment uuid, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.enrollments; c public.challenges; v_tz text; v_id uuid;
begin
  e := private.my_enrollment(p_enrollment);
  select * into c from public.challenges where id = e.challenge_id;
  select time_zone into v_tz from public.profiles where id = e.user_id;
  perform 1 from public.prayer_commitments where enrollment_id = e.id and status = 'confirmed';
  if not found then raise exception 'commitment_required'; end if;
  if p_date is null or p_date > private.local_now(v_tz)::date then raise exception 'future_date'; end if;
  if c.start_date is null or p_date not between c.start_date and c.end_date then raise exception 'outside_challenge'; end if;
  if not private.day_is_open(p_date, v_tz, c.late_log_hours) then raise exception 'day_closed'; end if;

  insert into public.daily_logs as l (enrollment_id, log_date, completed_at)
  values (e.id, p_date, private.app_now())
  on conflict (enrollment_id, log_date) do update
    set status = 'completed', source = 'participant', completed_at = excluded.completed_at, withdrawn_at = null
    where l.status = 'withdrawn'
  returning l.id into v_id;
  if v_id is null then raise exception 'already_recorded'; end if;

  if exists (select 1 from public.notification_preferences where user_id = e.user_id and completion_confirmation) then
    perform private.enqueue(e.user_id, e.challenge_id, 'completion_confirmation', 'confirmed:' || e.id || ':' || p_date,
                            jsonb_build_object('day', p_date - c.start_date + 1));
  end if;
end $$;

create function public.undo_completion(p_enrollment uuid, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.enrollments;
begin
  e := private.my_enrollment(p_enrollment);
  update public.daily_logs l set status = 'withdrawn', withdrawn_at = private.app_now()
  from public.challenges c
  where c.id = e.challenge_id and l.enrollment_id = e.id and l.log_date = p_date
    and l.status = 'completed' and l.source = 'participant'
    and l.completed_at > private.app_now() - make_interval(mins => c.undo_window_minutes);
  if not found then raise exception 'undo_expired'; end if;
end $$;

create function public.request_correction(p_enrollment uuid, p_date date, p_completed boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.enrollments; c public.challenges; v_today date; v_done boolean;
begin
  e := private.my_enrollment(p_enrollment);
  select * into c from public.challenges where id = e.challenge_id;
  select private.local_now(time_zone)::date into v_today from public.profiles where id = e.user_id;
  if p_date is null or p_date > v_today then raise exception 'future_date'; end if;
  if p_date not between c.start_date and c.end_date then raise exception 'outside_challenge'; end if;
  if p_date < v_today - c.correction_window_days then raise exception 'correction_closed'; end if;
  perform 1 from public.prayer_commitments where enrollment_id = e.id and status = 'confirmed';
  if not found then raise exception 'commitment_required'; end if;
  v_done := exists (select 1 from public.daily_logs where enrollment_id = e.id and log_date = p_date and status = 'completed');
  if p_completed is null or v_done = p_completed then raise exception 'nothing_to_correct'; end if;
  insert into public.log_correction_requests (enrollment_id, log_date, mark_completed, reason)
  values (e.id, p_date, p_completed, nullif(btrim(left(p_reason, 300)), ''));
exception when unique_violation then raise exception 'request_pending';
end $$;

-- Everything the dashboard and journey pages need, for the caller's own record only.
create function public.get_my_progress(p_enrollment uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.challenges; v_tz text; v_now timestamp; v_today date; v_status text;
  v_result jsonb;
begin
  select ch.*  into c from public.enrollments e join public.challenges ch on ch.id = e.challenge_id
    where e.id = p_enrollment and e.user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  select p.time_zone into v_tz from public.profiles p where p.id = auth.uid();
  v_now := private.local_now(v_tz);
  v_today := v_now::date;
  if c.start_date is null then return null; end if;

  with days as (
    select n as day, c.start_date + n - 1 as date,
           l.id is not null as done, l.source, l.completed_at,
           private.day_is_open(c.start_date + n - 1, v_tz, c.late_log_hours) as open
    from generate_series(1, c.duration_days) n
    left join public.daily_logs l
      on l.enrollment_id = p_enrollment and l.log_date = c.start_date + n - 1 and l.status = 'completed'
  ), marked as (
    select *, case when done then 'completed'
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
    'undoUntil', (select m.completed_at + make_interval(mins => c.undo_window_minutes) from marked m
                  where m.date = v_today and m.done and m.source = 'participant'
                    and m.completed_at + make_interval(mins => c.undo_window_minutes) > private.app_now()),
    'correctFrom', v_today - c.correction_window_days,
    'days', (select jsonb_agg(jsonb_build_object('day', day, 'date', date, 'state', state) order by day) from marked)
  ) into v_result from totals t;
  return v_result;
end $$;

-- ------------------------------------------------------- shared aggregates

create function public.get_current_challenge() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'edition', c.edition, 'title', c.title, 'status', c.status, 'capacity', c.capacity,
    'approved', (select count(*) from public.enrollments e where e.challenge_id = c.id and e.status = 'approved'),
    'startDate', case when c.status <> 'draft' then c.start_date end,
    'endDate', case when c.status <> 'draft' then c.end_date end,
    'minCompletedDays', case when c.status <> 'draft' then c.min_completed_days end,
    'lateLogHours', c.late_log_hours,
    'contactEmail', c.contact_email, 'contactPhone', c.contact_phone)
  from public.challenges c where c.is_current
$$;

-- Activity totals are withheld while the group is under five people, because a
-- total for a very small group could reveal an individual's record.
create function public.get_community_stats(p_challenge uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_approved int; v_started int; v_total int;
begin
  if not private.is_approved(p_challenge) and private.role_rank() < 1 then
    raise exception 'not_authorised' using errcode = '42501';
  end if;
  select count(*) into v_approved from public.enrollments where challenge_id = p_challenge and status = 'approved';
  if v_approved >= 5 then
    select count(distinct l.enrollment_id), count(*) into v_started, v_total
    from public.daily_logs l join public.enrollments e on e.id = l.enrollment_id
    where e.challenge_id = p_challenge and e.status = 'approved' and l.status = 'completed';
  end if;
  return jsonb_build_object('approved', v_approved, 'started', v_started, 'completions', v_total);
end $$;

-- ---------------------------------------------------- administrator actions

create function public.review_application(p_enrollment uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(2);
  update public.enrollments
  set status = case when p_approve then 'approved' else 'rejected' end, reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_enrollment
    and status = any (case when p_approve then array['pending', 'rejected', 'removed'] else array['pending'] end);
  if not found then raise exception 'already_reviewed'; end if;
end $$;

create function public.remove_participant(p_enrollment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(2);
  update public.enrollments set status = 'removed', reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_enrollment and status = 'approved';
  if not found then raise exception 'not_found'; end if;
end $$;

create function public.add_participant(p_user uuid, p_challenge uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_role(2);
  insert into public.enrollments as e (user_id, challenge_id, status, added_manually, reviewed_by, reviewed_at)
  values (p_user, p_challenge, 'approved', true, auth.uid(), now())
  on conflict (user_id, challenge_id) do update
    set status = 'approved', added_manually = true, reviewed_by = auth.uid(), reviewed_at = now()
    where e.status <> 'approved'
  returning e.id into v_id;
  if v_id is null then raise exception 'already_approved'; end if;
end $$;

create function public.review_commitment(p_commitment uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(2);
  update public.prayer_commitments
  set status = case when p_approve then 'confirmed' else 'declined' end, confirmed_at = case when p_approve then now() end
  where id = p_commitment and status = 'pending';
  if not found then raise exception 'already_reviewed'; end if;
end $$;

create function public.review_commitment_change(p_request uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.commitment_change_requests;
begin
  perform private.require_role(2);
  update public.commitment_change_requests
  set state = case when p_approve then 'approved' else 'declined' end, decided_by = auth.uid(), decided_at = now()
  where id = p_request and state = 'pending' returning * into r;
  if not found then raise exception 'already_reviewed'; end if;
  if p_approve then
    update public.prayer_commitments set type_id = r.to_type_id, custom_label = r.custom_label, status = 'confirmed', confirmed_at = now()
    where enrollment_id = r.enrollment_id;
  end if;
end $$;

create function public.review_correction(p_request uuid, p_approve boolean) returns void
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
    insert into public.daily_logs (enrollment_id, log_date, source) values (r.enrollment_id, r.log_date, 'correction')
    on conflict (enrollment_id, log_date) do update
      set status = 'completed', source = 'correction', completed_at = now(), withdrawn_at = null;
  else
    update public.daily_logs set status = 'withdrawn', source = 'correction', withdrawn_at = now()
    where enrollment_id = r.enrollment_id and log_date = r.log_date;
  end if;
end $$;

-- 0 none, 1 viewer, 2 manager, 3 super admin. Lets the app choose what to show.
create function public.my_admin_rank() returns int
language sql stable security definer set search_path = '' as $$ select private.role_rank() $$;

create function public.set_admin_role(p_email text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  perform private.require_role(3);
  select p.id into v_user from public.profiles p join auth.users u on u.id = p.id
  where lower(p.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null;
  if not found then raise exception 'account_not_found'; end if;
  insert into public.admin_roles (user_id, role, created_by) values (v_user, p_role, auth.uid())
  on conflict (user_id) do update set role = excluded.role;
end $$;

create function public.set_current_challenge(p_challenge uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(3);
  update public.challenges set is_current = false where is_current and id <> p_challenge;
  update public.challenges set is_current = true where id = p_challenge;
  if not found then raise exception 'not_found'; end if;
end $$;

create function public.remove_admin(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(3);
  delete from public.admin_roles where user_id = p_user;
  if not found then raise exception 'not_found'; end if;
end $$;

-- Aggregate figures only: no names, no individual records.
create function public.get_admin_report(p_challenge uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.challenges; v_activity jsonb; v_approved int;
begin
  perform private.require_role(1);
  select * into c from public.challenges where id = p_challenge;
  if not found then raise exception 'not_found'; end if;
  select count(*) into v_approved from public.enrollments where challenge_id = c.id and status = 'approved';

  if v_approved >= 5 and c.start_date is not null then
    with l as (
      select d.enrollment_id, d.log_date from public.daily_logs d
      join public.enrollments e on e.id = d.enrollment_id
      where e.challenge_id = c.id and e.status = 'approved' and d.status = 'completed')
    select jsonb_build_object(
      'started', (select count(distinct enrollment_id) from l),
      'completions', (select count(*) from l),
      'activeLast7Days', (select count(distinct enrollment_id) from l
                          where log_date > (private.app_now() at time zone 'UTC')::date - 7),
      'daily', coalesce((select jsonb_agg(jsonb_build_object('day', n, 'count',
                   (select count(*) from l where log_date = c.start_date + n - 1)) order by n)
                 from generate_series(1, least(c.duration_days,
                   (private.app_now() at time zone 'Etc/GMT-14')::date - c.start_date + 1)) n), '[]'))
    into v_activity;
  end if;

  return jsonb_build_object(
    'capacity', c.capacity,
    'applications', (select coalesce(jsonb_object_agg(status, n), '{}') from
      (select status, count(*) n from public.enrollments where challenge_id = c.id group by status) s),
    'countries', (select coalesce(jsonb_agg(jsonb_build_object('key', country, 'count', n) order by n desc, country), '[]') from
      (select p.country, count(*) n from public.enrollments e join public.profiles p on p.id = e.user_id
       where e.challenge_id = c.id and e.status = 'approved' group by p.country) s),
    'commitments', (select coalesce(jsonb_agg(jsonb_build_object('key', name, 'count', n) order by n desc, name), '[]') from
      (select t.name, count(*) n from public.prayer_commitments pc
       join public.commitment_types t on t.id = pc.type_id join public.enrollments e on e.id = pc.enrollment_id
       where e.challenge_id = c.id and e.status = 'approved' and pc.status = 'confirmed' group by t.name) s),
    'withoutCommitment', (select count(*) from public.enrollments e where e.challenge_id = c.id and e.status = 'approved'
       and not exists (select 1 from public.prayer_commitments pc where pc.enrollment_id = e.id and pc.status = 'confirmed')),
    'activity', v_activity);
end $$;

-- ------------------------------------------------------------ certificates

-- The last moment any participant could still record day 100.
create function private.records_close_at(c public.challenges) returns timestamptz
language sql stable set search_path = '' as $$
  select ((c.end_date + 1)::timestamp + make_interval(hours => c.late_log_hours)) at time zone 'Etc/GMT+12'
$$;

create function private.meets_requirement(p_enrollment uuid, p_days int) returns boolean
language sql stable set search_path = '' as $$
  select count(*) >= p_days from public.daily_logs where enrollment_id = p_enrollment and status = 'completed'
$$;

-- Lists participants who met the requirement (and any who have a pending
-- correction). It does not reveal how many days anyone completed.
create function public.get_certificate_candidates(p_challenge uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.challenges;
begin
  perform private.require_role(2);
  select * into c from public.challenges where id = p_challenge;
  if c.start_date is null or private.app_now() < private.records_close_at(c) then
    return jsonb_build_object('ready', false, 'readyAt', private.records_close_at(c), 'people', '[]'::jsonb);
  end if;
  return jsonb_build_object('ready', true, 'people', coalesce((
    select jsonb_agg(jsonb_build_object('enrollmentId', x.id, 'name', x.full_name, 'eligible', x.eligible,
             'pendingCorrection', x.pending, 'reference', x.reference, 'certificateId', x.cert_id, 'revoked', x.revoked)
             order by x.full_name)
    from (select e.id, p.full_name, private.meets_requirement(e.id, c.min_completed_days) as eligible,
                 exists (select 1 from public.log_correction_requests r where r.enrollment_id = e.id and r.state = 'pending') as pending,
                 k.reference, k.id as cert_id, k.revoked_at is not null as revoked
          from public.enrollments e join public.profiles p on p.id = e.user_id
          left join public.certificates k on k.enrollment_id = e.id
          where e.challenge_id = c.id and e.status = 'approved') x
    where x.eligible or x.pending or x.cert_id is not null), '[]'));
end $$;

create function public.issue_certificates(p_challenge uuid, p_enrollments uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare c public.challenges; v_count int;
begin
  perform private.require_role(2);
  select * into c from public.challenges where id = p_challenge;
  if c.min_completed_days is null then raise exception 'settings_incomplete'; end if;
  if private.app_now() < private.records_close_at(c) then raise exception 'challenge_not_finished'; end if;
  with issued as (
    insert into public.certificates (enrollment_id, reference, participant_name, required_days, completion_date, issued_by)
    select e.id, 'AWF-' || lpad(c.edition::text, 2, '0') || '-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8)),
           p.full_name, c.min_completed_days, c.end_date, auth.uid()
    from public.enrollments e join public.profiles p on p.id = e.user_id
    where e.id = any (p_enrollments) and e.challenge_id = c.id and e.status = 'approved'
      and private.meets_requirement(e.id, c.min_completed_days)
      and not exists (select 1 from public.log_correction_requests r where r.enrollment_id = e.id and r.state = 'pending')
    on conflict (enrollment_id) do nothing
    returning enrollment_id)
  select count(*) into v_count
  from issued i join public.enrollments e on e.id = i.enrollment_id
  cross join lateral private.enqueue(e.user_id, e.challenge_id, 'certificate_issued', 'certificate:' || e.id);
  return v_count;
end $$;

create function public.set_certificate_revoked(p_certificate uuid, p_revoked boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(3);
  update public.certificates set revoked_at = case when p_revoked then now() end where id = p_certificate;
  if not found then raise exception 'not_found'; end if;
end $$;

-- ----------------------------------------------------------- notifications

create function public.unsubscribe_reminders(p_token uuid) returns boolean
language sql security definer set search_path = '' as $$
  with u as (update public.notification_preferences set daily_reminder = false where unsubscribe_token = p_token returning 1)
  select exists (select 1 from u)
$$;

create function public.get_notification_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role(2);
  return coalesce((select jsonb_object_agg(kind, s) from
    (select kind, jsonb_build_object('sent', count(*) filter (where status = 'sent'),
       'waiting', count(*) filter (where status in ('queued', 'sending')),
       'failed', count(*) filter (where status = 'failed')) s
     from public.notifications group by kind) x), '{}');
end $$;

create function public.retry_failed_notifications() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform private.require_role(2);
  -- A reminder that is a day old is no longer useful, so reminders are not retried.
  update public.notifications set status = 'queued', attempts = 0, next_attempt_at = now()
  where status = 'failed' and kind <> 'daily_reminder';
  get diagnostics n = row_count;
  return n;
end $$;

-- Queues whatever is due in each participant's own time zone. Safe to run as
-- often as you like: every message has a unique key.
create function public.enqueue_due_notifications() returns void
language plpgsql security definer set search_path = '' as $$
begin
  with people as (
    select e.id as enrollment_id, e.user_id, c.id as challenge_id, c.start_date, c.end_date,
           l.now::date as today, extract(hour from l.now)::int as hour, l.now::date - c.start_date + 1 as day,
           n.daily_reminder, n.reminder_hour, n.milestones,
           exists (select 1 from public.prayer_commitments pc where pc.enrollment_id = e.id and pc.status = 'confirmed') as ready
    from public.enrollments e
    join public.challenges c on c.id = e.challenge_id and c.status in ('registration_open', 'registration_closed')
    join public.profiles p on p.id = e.user_id
    join public.notification_preferences n on n.user_id = e.user_id
    cross join lateral (select private.local_now(p.time_zone) as now) l
    where e.status = 'approved' and c.start_date is not null
  ), due as (
    select user_id, challenge_id, 'challenge_starting' as kind, 'starting:' || enrollment_id || ':' || start_date as key,
           jsonb_build_object('start_date', start_date) as payload
    from people where day = 0 and hour >= 9
    union all
    select user_id, challenge_id, 'milestone_' || day, 'milestone:' || enrollment_id || ':' || day, jsonb_build_object('day', day)
    from people where day in (7, 14, 30, 50, 75) and hour >= 9 and milestones
    union all
    select user_id, challenge_id, 'challenge_completed', 'completed:' || enrollment_id, '{}'
    from people where day = 101 and hour >= 9
    union all
    select user_id, challenge_id, 'daily_reminder', 'reminder:' || enrollment_id || ':' || today, jsonb_build_object('day', day)
    from people where day between 1 and 100 and daily_reminder and ready and hour >= reminder_hour
      and not exists (select 1 from public.daily_logs dl
                      where dl.enrollment_id = people.enrollment_id and dl.log_date = today and dl.status = 'completed')
  )
  insert into public.notifications (user_id, challenge_id, kind, dedupe_key, payload)
  select d.user_id, d.challenge_id, d.kind, d.key, d.payload
  from due d join public.notification_templates t on t.kind = d.kind and t.enabled
  on conflict (dedupe_key) do nothing;
end $$;

create function public.claim_notifications(p_limit int default 20)
returns table (id uuid, kind text, payload jsonb, email text, full_name text, unsubscribe_token uuid,
               subject text, body text, challenge_title text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  update public.notifications set status = 'skipped'
  where status in ('queued', 'sending') and kind = 'daily_reminder' and created_at < now() - interval '6 hours';
  update public.notifications set status = 'failed', last_error = coalesce(last_error, 'timed out')
  where status = 'sending' and claimed_at < now() - interval '15 minutes' and attempts >= 5;

  return query
  with picked as (
    select n.id from public.notifications n
    where (n.status = 'queued' and n.next_attempt_at <= now())
       or (n.status = 'sending' and n.claimed_at < now() - interval '15 minutes')
    order by n.created_at limit p_limit for update skip locked
  ), claimed as (
    update public.notifications n set status = 'sending', attempts = n.attempts + 1, claimed_at = now()
    from picked where n.id = picked.id returning n.*
  )
  select c.id, c.kind, c.payload, p.email, p.full_name, np.unsubscribe_token, t.subject, t.body, ch.title
  from claimed c join public.profiles p on p.id = c.user_id
  join public.notification_preferences np on np.user_id = c.user_id
  join public.notification_templates t on t.kind = c.kind
  left join public.challenges ch on ch.id = c.challenge_id;
end $$;

create function public.finish_notification(p_id uuid, p_error text default null) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set
    status = case when p_error is null then 'sent' when attempts >= 5 then 'failed' else 'queued' end,
    sent_at = case when p_error is null then now() end,
    last_error = left(p_error, 500),
    next_attempt_at = now() + make_interval(mins => 5 * attempts)
  where id = p_id and status = 'sending'
$$;

-- Run once from the SQL editor to appoint the first administrator.
create function private.bootstrap_super_admin(p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if exists (select 1 from public.admin_roles where role = 'super_admin') then
    raise exception 'A super administrator already exists. Use the Administrators page.';
  end if;
  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null;
  if not found then raise exception 'No verified account uses that email address.'; end if;
  insert into public.admin_roles (user_id, role) values (v_user, 'super_admin')
  on conflict (user_id) do update set role = 'super_admin';
  return 'Super administrator appointed.';
end $$;
