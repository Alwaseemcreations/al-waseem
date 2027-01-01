'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { explain } from '@/lib/messages';
import { requireUser } from '@/lib/session';
import { serviceClient, statelessClient, userClient } from '@/lib/supabase-server';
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

export async function chooseCommitment(_: Result, f: FormData): Promise<Result> {
  const r = await rpc('choose_commitment', {
    p_enrollment: text(f, 'enrollment'), p_type: text(f, 'type') || null, p_label: text(f, 'label') || null, p_accept_guidelines: on(f, 'agree'),
  }, 'Your commitment is saved.');
  if (r?.error) return r;
  redirect('/dashboard');
}

export const requestCommitmentChange = async (_: Result, f: FormData) =>
  rpc('request_commitment_change', {
    p_enrollment: text(f, 'enrollment'), p_type: text(f, 'type'), p_label: text(f, 'label') || null, p_reason: text(f, 'reason'),
  }, 'Your request has been sent. Please keep to your current commitment until it is reviewed.');

export const logCompletion = async (_: Result, f: FormData) =>
  rpc('log_completion', { p_enrollment: text(f, 'enrollment'), p_date: text(f, 'date') }, 'Recorded. May Allah accept it from you.');

export const undoCompletion = async (_: Result, f: FormData) =>
  rpc('undo_completion', { p_enrollment: text(f, 'enrollment'), p_date: text(f, 'date') }, 'Your entry has been undone.');

export const requestCorrection = async (_: Result, f: FormData) =>
  rpc('request_correction', {
    p_enrollment: text(f, 'enrollment'), p_date: text(f, 'date') || null, p_completed: text(f, 'completed') === 'yes', p_reason: text(f, 'reason') || null,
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

export async function unsubscribeReminders(_: Result, f: FormData): Promise<Result> {
  const { data, error } = await (await userClient()).rpc('unsubscribe_reminders', { p_token: text(f, 'token') });
  if (error || !data) return fail('This link is not valid. You can turn reminders off in Settings after signing in.');
  return done('Daily reminders are off. You can turn them on again in Settings at any time.');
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
