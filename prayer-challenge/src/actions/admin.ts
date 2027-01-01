'use server';
import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { explain } from '@/lib/messages';
import { deliverQueued } from '@/lib/deliver';
import { requireAdmin } from '@/lib/session';
import { serviceClient } from '@/lib/supabase-server';
import { isEmail } from '@/lib/validate';
import { isCountry, timeZones } from '@/lib/places';
import { done, fail, on, rpc, text, type Result } from './result';

const sendSoon = () => after(async () => {
  // The scheduled job retries anything that is not delivered here.
  try { await deliverQueued(20_000); } catch (e) { console.error('deliverQueued', e); }
});
const approve = (f: FormData) => text(f, 'decision') === 'approve';

export async function reviewApplication(_: Result, f: FormData) {
  const r = await rpc('review_application', { p_enrollment: text(f, 'id'), p_approve: approve(f) },
    approve(f) ? 'Approved. They will receive an email.' : 'Declined. They will receive an email.');
  if (r?.ok) sendSoon();
  return r;
}
export const removeParticipant = async (_: Result, f: FormData) =>
  rpc('remove_participant', { p_enrollment: text(f, 'id') }, 'The participant has been removed and the place is free again.');

export async function addParticipant(_: Result, f: FormData): Promise<Result> {
  const { db } = await requireAdmin(2);
  const email = text(f, 'email').toLowerCase();
  const challenge = text(f, 'challenge');
  if (!isEmail(email)) return fail('Please enter a full email address.');
  const existing = await db.from('profiles').select('id').eq('email', email).maybeSingle();
  if (existing.error) return fail(explain(existing.error));

  let id = existing.data?.id as string | undefined;
  const isNew = !id;
  if (!id) {
    if (text(f, 'full_name').length < 2) return fail('Please enter their full name.');
    if (!isCountry(text(f, 'country')) || !timeZones().includes(text(f, 'time_zone'))) return fail('Please choose their country and time zone.');
    const invited = await serviceClient().auth.admin.inviteUserByEmail(email, {
      data: { full_name: text(f, 'full_name'), country: text(f, 'country'), time_zone: text(f, 'time_zone') },
    });
    if (invited.error) return fail('The invitation email could not be sent. Please check the address and try again.');
    id = invited.data.user.id;
  }
  const { error } = await db.rpc('add_participant', { p_user: id, p_challenge: challenge });
  if (error) {
    if (isNew) await serviceClient().auth.admin.deleteUser(id);
    return fail(explain(error));
  }
  revalidatePath('/admin', 'layout');
  sendSoon();
  return done(isNew ? 'Added. They will receive an email to set their password.' : 'Added. They already had an account and can sign in now.');
}

export const reviewCommitment = async (_: Result, f: FormData) =>
  rpc('review_commitment', { p_commitment: text(f, 'id'), p_approve: approve(f) }, approve(f) ? 'Commitment confirmed.' : 'Declined. They can choose again.');
export const reviewCommitmentChange = async (_: Result, f: FormData) =>
  rpc('review_commitment_change', { p_request: text(f, 'id'), p_approve: approve(f) }, approve(f) ? 'Commitment changed.' : 'Request declined.');
export const reviewCorrection = async (_: Result, f: FormData) =>
  rpc('review_correction', { p_request: text(f, 'id'), p_approve: approve(f) }, approve(f) ? 'Record corrected.' : 'Request declined.');

export async function saveChallenge(_: Result, f: FormData): Promise<Result> {
  const { db } = await requireAdmin(3);
  const { data, error } = await db.from('challenges').update({
    title: text(f, 'title'), status: text(f, 'status'), start_date: text(f, 'start_date') || null, capacity: Number(text(f, 'capacity')),
    min_completed_days: text(f, 'min_completed_days') ? Number(text(f, 'min_completed_days')) : null,
    late_log_hours: Number(text(f, 'late_log_hours')), undo_window_minutes: Number(text(f, 'undo_window_minutes')),
    correction_window_days: Number(text(f, 'correction_window_days')), contact_email: text(f, 'contact_email') || null,
    contact_phone: text(f, 'contact_phone') || null, content_approved: on(f, 'content_approved'),
  }).eq('id', text(f, 'id')).select('id');
  revalidatePath('/', 'layout');
  if (error) return fail(explain(error));
  return data.length ? done('Challenge settings saved.') : fail('You do not have permission to do that.');
}

export async function createEdition(_: Result, f: FormData): Promise<Result> {
  const { db } = await requireAdmin(3);
  const { error } = await db.from('challenges').insert({
    edition: Number(text(f, 'edition')), title: text(f, 'title'), contact_email: text(f, 'contact_email') || null,
  });
  revalidatePath('/admin', 'layout');
  return error ? fail(explain(error)) : done('New edition created as a draft.');
}

export const makeCurrent = async (_: Result, f: FormData) =>
  rpc('set_current_challenge', { p_challenge: text(f, 'id') }, 'This is now the current edition.');

export async function saveCommitmentType(_: Result, f: FormData): Promise<Result> {
  const { db } = await requireAdmin(2);
  const row = {
    name: text(f, 'name'), description: text(f, 'description'), requires_label: on(f, 'requires_label'),
    is_active: on(f, 'is_active'), sort_order: Number(text(f, 'sort_order') || 100),
  };
  const id = text(f, 'id');
  const { error } = id ? await db.from('commitment_types').update(row).eq('id', id) : await db.from('commitment_types').insert(row);
  revalidatePath('/', 'layout');
  return error ? fail(explain(error)) : done(id ? 'Option saved.' : 'Option added.');
}

export async function saveAnnouncement(_: Result, f: FormData): Promise<Result> {
  const { db, profile } = await requireAdmin(2);
  const publish = text(f, 'decision') === 'publish';
  const id = text(f, 'id');
  const row = {
    title: text(f, 'title'), body: text(f, 'body'), email_participants: on(f, 'email_participants'),
    ...(publish ? { published_at: new Date().toISOString() } : {}),
  };
  const { error } = id ? await db.from('announcements').update(row).eq('id', id)
    : await db.from('announcements').insert({ ...row, challenge_id: text(f, 'challenge'), created_by: profile.id });
  revalidatePath('/', 'layout');
  if (error) return fail(explain(error));
  if (publish) sendSoon();
  return done(publish ? 'Published.' : 'Saved.');
}
export async function deleteAnnouncement(_: Result, f: FormData): Promise<Result> {
  const { db } = await requireAdmin(2);
  const { error } = await db.from('announcements').delete().eq('id', text(f, 'id'));
  revalidatePath('/', 'layout');
  return error ? fail(explain(error)) : done('Announcement deleted.');
}

export async function saveTemplate(_: Result, f: FormData): Promise<Result> {
  const { db } = await requireAdmin(3);
  const { error } = await db.from('notification_templates')
    .update({ enabled: on(f, 'enabled'), subject: text(f, 'subject'), body: text(f, 'body') }).eq('kind', text(f, 'kind'));
  revalidatePath('/admin/notifications');
  return error ? fail(explain(error)) : done('Message saved.');
}
export async function retryFailed(): Promise<Result> {
  const r = await rpc('retry_failed_notifications', {}, 'Trying again now. Refresh in a minute to see the result.');
  if (r?.ok) sendSoon();
  return r;
}

export async function issueCertificates(_: Result, f: FormData): Promise<Result> {
  const { db } = await requireAdmin(2);
  const ids = f.getAll('enrollment').map(String);
  if (!ids.length) return fail('Select at least one participant.');
  const { data, error } = await db.rpc('issue_certificates', { p_challenge: text(f, 'challenge'), p_enrollments: ids });
  revalidatePath('/admin/certificates');
  if (error) return fail(explain(error));
  sendSoon();
  return done(`${data} ${data === 1 ? 'certificate' : 'certificates'} issued.`);
}
export const setCertificateRevoked = async (_: Result, f: FormData) =>
  rpc('set_certificate_revoked', { p_certificate: text(f, 'id'), p_revoked: text(f, 'revoked') === 'yes' },
    text(f, 'revoked') === 'yes' ? 'Certificate withdrawn.' : 'Certificate restored.');

export const setAdminRole = async (_: Result, f: FormData) =>
  rpc('set_admin_role', { p_email: text(f, 'email'), p_role: text(f, 'role') }, 'Administrator access saved.');
export const removeAdmin = async (_: Result, f: FormData) =>
  rpc('remove_admin', { p_user: text(f, 'id') }, 'Administrator access removed.');
