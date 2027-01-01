-- Row Level Security and grants. Default: nobody may do anything.
-- Writes to sensitive tables happen only through the functions granted below.

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename in (
    'profiles', 'admin_roles', 'challenges', 'enrollments', 'commitment_types', 'prayer_commitments',
    'commitment_change_requests', 'daily_logs', 'log_correction_requests', 'announcements',
    'notification_preferences', 'notification_templates', 'notifications', 'certificates', 'audit_logs')
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- profiles: your own; managers see registrations.
grant select on public.profiles to authenticated;
grant update (full_name, phone, country, time_zone) on public.profiles to authenticated;
create policy "read own or as manager" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.role_rank()) >= 2);
create policy "update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select on public.admin_roles to authenticated;
create policy "read own or as super admin" on public.admin_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.role_rank()) >= 3);

grant select, insert on public.challenges to authenticated;
grant update (title, status, start_date, capacity, min_completed_days, late_log_hours, undo_window_minutes,
  correction_window_days, contact_email, contact_phone, content_approved) on public.challenges to authenticated;
create policy "read published or as admin" on public.challenges for select to authenticated
  using (status <> 'draft' or (select private.role_rank()) >= 1);
create policy "super admin creates" on public.challenges for insert to authenticated
  with check ((select private.role_rank()) >= 3);
create policy "super admin updates" on public.challenges for update to authenticated
  using ((select private.role_rank()) >= 3) with check ((select private.role_rank()) >= 3);

grant select on public.enrollments to authenticated;
create policy "read own or as manager" on public.enrollments for select to authenticated
  using (user_id = (select auth.uid()) or (select private.role_rank()) >= 2);

grant select on public.commitment_types to anon, authenticated;
grant insert, update on public.commitment_types to authenticated;
create policy "anyone reads active" on public.commitment_types for select to anon using (is_active);
-- Signed-in people can read retired options too, so an existing choice keeps its name.
create policy "signed in reads all" on public.commitment_types for select to authenticated using (true);
create policy "manager creates" on public.commitment_types for insert to authenticated
  with check ((select private.role_rank()) >= 2);
create policy "manager updates" on public.commitment_types for update to authenticated
  using ((select private.role_rank()) >= 2) with check ((select private.role_rank()) >= 2);

grant select on public.prayer_commitments, public.commitment_change_requests, public.log_correction_requests to authenticated;
create policy "read own or as manager" on public.prayer_commitments for select to authenticated
  using (private.owns_enrollment(enrollment_id) or (select private.role_rank()) >= 2);
create policy "read own or as manager" on public.commitment_change_requests for select to authenticated
  using (private.owns_enrollment(enrollment_id) or (select private.role_rank()) >= 2);
create policy "read own or as manager" on public.log_correction_requests for select to authenticated
  using (private.owns_enrollment(enrollment_id) or (select private.role_rank()) >= 2);

-- daily_logs: the participant alone. Administrators deliberately have no policy here.
grant select on public.daily_logs to authenticated;
create policy "read own only" on public.daily_logs for select to authenticated
  using (private.owns_enrollment(enrollment_id));

grant select, insert, update, delete on public.announcements to authenticated;
create policy "participants read published" on public.announcements for select to authenticated
  using ((published_at <= now() and private.is_approved(challenge_id)) or (select private.role_rank()) >= 2);
create policy "manager creates" on public.announcements for insert to authenticated
  with check ((select private.role_rank()) >= 2);
create policy "manager updates" on public.announcements for update to authenticated
  using ((select private.role_rank()) >= 2) with check ((select private.role_rank()) >= 2);
create policy "manager deletes" on public.announcements for delete to authenticated
  using ((select private.role_rank()) >= 2);

grant select on public.notification_preferences to authenticated;
grant update (daily_reminder, reminder_hour, completion_confirmation, milestones, announcements)
  on public.notification_preferences to authenticated;
create policy "read own" on public.notification_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy "update own" on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.notification_templates to authenticated;
grant update (enabled, subject, body) on public.notification_templates to authenticated;
create policy "manager reads" on public.notification_templates for select to authenticated
  using ((select private.role_rank()) >= 2);
create policy "super admin updates" on public.notification_templates for update to authenticated
  using ((select private.role_rank()) >= 3) with check ((select private.role_rank()) >= 3);

grant select on public.notifications to authenticated;
create policy "read own" on public.notifications for select to authenticated using (user_id = (select auth.uid()));

grant select on public.certificates to authenticated;
create policy "read own or as manager" on public.certificates for select to authenticated
  using (private.owns_enrollment(enrollment_id) or (select private.role_rank()) >= 2);

grant select on public.audit_logs to authenticated;
create policy "super admin reads" on public.audit_logs for select to authenticated
  using ((select private.role_rank()) >= 3);

-- Functions. PostgreSQL lets everyone execute new functions, so revoke first.
revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.role_rank(), private.is_approved(uuid), private.owns_enrollment(uuid) to authenticated;
-- Used by the profile trigger, which runs as the person updating their profile.
grant execute on function private.valid_time_zone(text) to authenticated;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in (
      'apply_to_challenge', 'withdraw_enrollment', 'choose_commitment', 'request_commitment_change', 'log_completion',
      'undo_completion', 'request_correction', 'get_my_progress', 'get_current_challenge', 'get_community_stats',
      'review_application', 'remove_participant', 'add_participant', 'review_commitment', 'review_commitment_change',
      'review_correction', 'my_admin_rank', 'set_current_challenge', 'set_admin_role', 'remove_admin', 'get_admin_report', 'get_certificate_candidates',
      'issue_certificates', 'set_certificate_revoked', 'unsubscribe_reminders', 'get_notification_summary',
      'retry_failed_notifications', 'enqueue_due_notifications', 'claim_notifications', 'finish_notification')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
    if f::text !~ '(enqueue_due_notifications|claim_notifications|finish_notification)' then
      execute format('grant execute on function %s to authenticated', f);
    end if;
  end loop;
end $$;
grant execute on function public.get_current_challenge(), public.unsubscribe_reminders(uuid) to anon;
