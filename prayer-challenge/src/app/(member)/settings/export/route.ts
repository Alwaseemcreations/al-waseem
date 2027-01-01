import { getSession, must } from '@/lib/session';

// Everything we hold about the signed-in person. Row Level Security limits it to their own rows.
export async function GET() {
  const s = await getSession();
  if (!s) return new Response('Please sign in first.', { status: 401 });
  const mine = s.enrollments.map((e) => e.id);
  const [logs, corrections, changes, preferences, messages, certificates, devices] = await Promise.all([
    s.db.from('daily_logs').select('log_date, prayer:commitment_types(name), status, source, completed_at, withdrawn_at').in('enrollment_id', mine),
    s.db.from('log_correction_requests').select('log_date, prayer:commitment_types(name), mark_completed, reason, state, created_at').in('enrollment_id', mine),
    s.db.from('commitment_change_requests').select('custom_label, reason, state, created_at').in('enrollment_id', mine),
    s.db.from('notification_preferences').select('daily_reminder, reminder_hour, completion_confirmation, milestones, announcements').eq('user_id', s.profile.id),
    s.db.from('notifications').select('kind, status, created_at, sent_at').eq('user_id', s.profile.id),
    s.db.from('certificates').select('reference, participant_name, completion_date, issued_at, revoked_at').in('enrollment_id', mine),
    s.db.from('push_devices').select('endpoint, created_at').eq('user_id', s.profile.id),
  ]);
  const body = {
    profile: s.profile,
    participation: s.enrollments.map((e) => ({ edition: e.challenge.edition, status: e.status, applied: e.created_at, prayers: e.commitments })),
    dailyRecords: must(logs), corrections: must(corrections), commitmentChanges: must(changes),
    emailChoices: must(preferences), alarmDevices: must(devices), emails: must(messages), certificates: must(certificates),
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'content-disposition': 'attachment; filename="my-prayer-challenge-data.json"' },
  });
}
