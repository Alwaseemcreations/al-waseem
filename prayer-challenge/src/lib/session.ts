import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { userClient } from './supabase-server';

export type Challenge = {
  id: string; edition: number; title: string; status: 'draft' | 'registration_open' | 'registration_closed' | 'archived';
  is_current: boolean; start_date: string | null; end_date: string | null; duration_days: number; capacity: number;
  min_completed_days: number | null; late_log_hours: number; undo_window_minutes: number; correction_window_days: number;
  contact_email: string | null; contact_phone: string | null; content_approved: boolean;
};
export type Commitment = {
  id: string; type_id: string; custom_label: string | null; status: 'pending' | 'confirmed' | 'declined'; alarm_time: string | null;
  type: { name: string; description: string; sort_order: number };
};
export type Enrollment = {
  id: string; status: 'pending' | 'approved' | 'rejected' | 'withdrawn' | 'removed'; created_at: string;
  guidelines_accepted_at: string | null; challenge: Challenge;
  commitments: Commitment[];
};
export type Profile = { id: string; email: string; full_name: string; phone: string | null; country: string | null; time_zone: string };
export type PublicChallenge = {
  id: string; edition: number; title: string; status: Challenge['status']; capacity: number; approved: number;
  startDate: string | null; endDate: string | null; minCompletedDays: number | null; lateLogHours: number;
  contactEmail: string | null; contactPhone: string | null;
};
export type DayState = 'completed' | 'open' | 'missed' | 'upcoming';
export type Progress = {
  today: string; phase: 'upcoming' | 'active' | 'finished'; day: number; startsIn: number; completed: number; missed: number;
  remaining: number; percent: number; currentStreak: number; longestStreak: number; undo: Record<string, string>; perPrayer: Record<string, number>; yesterdayOpen: boolean; correctFrom: string;
  days: { day: number; date: string; state: DayState; prayers: string[] }[];
};

/** Throws on a database error, so a failure is never shown as "no data". */
export function must<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export const getCurrentChallenge = cache(async () =>
  must(await (await userClient()).rpc('get_current_challenge')) as PublicChallenge | null);

export const getSession = cache(async () => {
  const db = await userClient();
  const { data } = await db.auth.getClaims();
  if (!data) return null;
  const id = data.claims.sub;
  const [profile, enrollments, role] = await Promise.all([
    db.from('profiles').select('id, email, full_name, phone, country, time_zone').eq('id', id).maybeSingle(),
    db.from('enrollments').select(`id, status, created_at, guidelines_accepted_at, challenge:challenges(*),
      commitments:prayer_commitments(id, type_id, custom_label, status, alarm_time, type:commitment_types(name, description, sort_order))`)
      .eq('user_id', id).order('created_at', { ascending: false }),
    db.from('admin_roles').select('role').eq('user_id', id).maybeSingle(),
  ]);
  const p = must(profile) as Profile | null;
  if (!p) return null;
  const list = must(enrollments) as unknown as Enrollment[];
  for (const e of list) e.commitments.sort((a, b) => a.type.sort_order - b.type.sort_order);
  return {
    db, profile: p, enrollments: list,
    current: list.find((e) => e.challenge?.is_current) ?? list.find((e) => e.status === 'approved') ?? null,
    role: must(role)?.role as 'viewer' | 'manager' | 'super_admin' | undefined,
  };
});

export async function requireUser() {
  return (await getSession()) ?? redirect('/login');
}

/** For participant pages. Everyone who is not approved is sent to the status page. */
export async function requireParticipant() {
  const s = await requireUser();
  if (s.current?.status !== 'approved') redirect('/application');
  return { ...s, current: s.current };
}

/** 1 viewer, 2 manager, 3 super admin. The database applies the same rule again. */
export async function requireAdmin(rank: 1 | 2 | 3 = 1) {
  const s = await requireUser();
  if (!s.role) redirect('/home');
  const mine = must(await s.db.rpc('my_admin_rank')) as number;
  if (mine === 0) redirect('/login/verify');
  if (mine < rank) redirect('/admin');
  return { ...s, rank: mine };
}

export const commitmentName = (c: { custom_label: string | null; type: { name: string } }) => c.custom_label ?? c.type.name;
export const confirmed = (e: Enrollment) => e.commitments.filter((c) => c.status === 'confirmed');
export const firstName = (name: string) => name.split(' ')[0];
