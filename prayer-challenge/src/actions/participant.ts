'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { explain } from '@/lib/messages';
import { requireUser } from '@/lib/session';
import { serviceClient, statelessClient, userClient } from '@/lib/supabase-server';
import { formatClock } from '@/lib/format';
import { isPhone } from '@/lib/validate';
import { isCountry } from '@/lib/places';
import { done, fail, on, rpc, text, type Result } from './result';

export async function signOut() {
  await (await userClient()).auth.signOut({ scope: 'local' });
  redirect('/');
}

export const applyToChallenge = async (_: Result, f: FormData) =>
  rpc('apply_to_challenge', { p_challenge: text(f, 'challenge'), p_accept_guidelines: on(f, 'agree') }, 'Your application has been received.');

export const withdraw = async (_: Result, f: FormData) =>
  rpc('withdraw_enrollment', { p_enrollment: text(f, 'enrollment') }, 'You have withdrawn from this edition.');

export async function chooseCommitments(_: Result, f: FormData): Promise<Result> {
  const r = await rpc('choose_commitments', {
    p_enrollment: text(f, 'enrollment'), p_types: f.getAll('type').map(String), p_label: text(f, 'label') || null, p_accept_guidelines: on(f, 'agree'),
  }, 'Added to your prayers. You can set an alarm for it above.');
  // The first time, go on to setting alarms.
  if (r?.ok && f.get('first')) redirect('/prayers');
  return r;
}
export const removeCommitment = async (_: Result, f: FormData) =>
  rpc('remove_commitment', { p_commitment: text(f, 'id') }, 'Removed from your prayers.');

export async function saveAlarm(_: Result, f: FormData): Promise<Result> {
  const { db } = await requireUser();
  const time = text(f, 'decision') === 'off' ? null : text(f, 'time');
  if (time !== null && !/^([01]\d|2[0-3]):[0-5]\d(:\d\d)?$/.test(time)) return fail('Please choose a time.');
  const { data, error } = await db.from('prayer_commitments').update({ alarm_time: time }).eq('id', text(f, 'id')).select('id');
  revalidatePath('/', 'layout');
  if (error || !data.length) return fail(explain(error));
  return done(time ? `Alarm set for ${formatClock(time)}, every day of the challenge.` : 'Alarm turned off.');
}

export const requestCommitmentChange = async (_: Result, f: FormData) =>
  rpc('request_commitment_change', {
    p_enrollment: text(f, 'enrollment'), p_from: text(f, 'from'), p_to: text(f, 'to') || null, p_label: text(f, 'label') || null, p_reason: text(f, 'reason'),
  }, 'Your request has been sent. Please carry on as you are until it is reviewed.');

export const logCompletion = async (_: Result, f: FormData) =>
  rpc('log_completion', { p_enrollment: text(f, 'enrollment'), p_date: text(f, 'date'), p_types: f.getAll('type').map(String) }, 'Recorded. May Allah accept it from you.');

export const undoCompletion = async (_: Result, f: FormData) =>
  rpc('undo_completion', { p_enrollment: text(f, 'enrollment'), p_date: text(f, 'date'), p_type: text(f, 'type') }, 'Your entry has been undone.');

export const requestCorrection = async (_: Result, f: FormData) =>
  rpc('request_correction', {
    p_enrollment: text(f, 'enrollment'), p_date: text(f, 'date') || null, p_type: text(f, 'type'), p_completed: text(f, 'completed') === 'yes', p_reason: text(f, 'reason') || null,
  }, 'Your request has been sent for review.');

export async function saveProfile(_: Result, f: FormData): Promise<Result> {
  const { db, profile } = await requireUser();
  const phone = text(f, 'phone');
  if (text(f, 'full_name').length < 2) return fail('Please enter your full name.');
  if (phone && !isPhone(phone)) return fail('Please check your phone number.');
  if (!isCountry(text(f, 'country'))) return fail('Please choose your country.');
  const { error } = await db.from('profiles').update({
    full_name: text(f, 'full_name'), phone: phone || null, country: text(f, 'country'), time_zone: text(f, 'time_zone'),
  }).eq('id', profile.id);
  if (error) return fail(explain(error));
  revalidatePath('/', 'layout');
  return done('Your details are saved.');
}

export async function savePreferences(_: Result, f: FormData): Promise<Result> {
  const { db, profile } = await requireUser();
  const { error } = await db.from('notification_preferences').update({
    daily_reminder: on(f, 'daily_reminder'), reminder_hour: Number(text(f, 'reminder_hour')),
    completion_confirmation: on(f, 'completion_confirmation'), milestones: on(f, 'milestones'), announcements: on(f, 'announcements'),
  }).eq('user_id', profile.id);
  if (error) return fail(explain(error));
  revalidatePath('/settings');
  return done('Your email choices are saved.');
}

export async function unsubscribe(_: Result, f: FormData): Promise<Result> {
  const alarms = text(f, 'what') === 'alarms';
  const { data, error } = await (await userClient()).rpc(alarms ? 'unsubscribe_alarms' : 'unsubscribe_reminders', { p_token: text(f, 'token') });
  if (error || !data) return fail('This link is not valid. You can change this yourself after signing in.');
  return done(alarms ? 'All your prayer alarms are off. You can set them again under My prayers.' : 'Daily reminders are off. You can turn them on again in Settings at any time.');
}

export async function deleteAccount(_: Result, f: FormData): Promise<Result> {
  const { profile } = await requireUser();
  const check = await statelessClient().auth.signInWithPassword({ email: profile.email, password: String(f.get('password') ?? '') });
  if (check.error || check.data.user.id !== profile.id) return fail('That password is not correct. Your account has not been deleted.');
  const { error } = await serviceClient().auth.admin.deleteUser(profile.id);
  if (error) return fail('Your account could not be deleted. If you are the only super administrator, appoint another one first.');
  await (await userClient()).auth.signOut({ scope: 'local' });
  redirect('/?deleted=1');
}
