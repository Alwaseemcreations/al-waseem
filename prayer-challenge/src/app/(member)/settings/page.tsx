import type { Metadata } from 'next';
import Link from 'next/link';
import { deleteAccount, savePreferences, saveProfile, withdraw } from '@/actions/participant';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { NewPasswordForm, TwoStepSetup } from '@/components/auth-forms';
import { Checkbox, Field, PageTitle, Select } from '@/components/ui';
import { formatHour } from '@/lib/format';
import { countries, timeZones } from '@/lib/places';
import { must, requireUser } from '@/lib/session';
export const metadata: Metadata = { title: 'Settings' };

export default async function Settings() {
  const s = await requireUser();
  const e = s.current;
  const [prefs, user] = await Promise.all([
    s.db.from('notification_preferences').select('*').eq('user_id', s.profile.id).single(),
    s.role ? s.db.auth.getUser() : null,
  ]);
  const p = must(prefs)!;
  const twoStep = user?.data.user?.factors?.some((f) => f.status === 'verified') ?? false;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageTitle title="Settings" />
      <section className="panel"><h2 className="mb-4">My details</h2>
        <ActionForm action={saveProfile} className="space-y-4">
          <Field label="Full name" name="full_name" defaultValue={s.profile.full_name} autoComplete="name" required maxLength={120} hint="This is the name used on a certificate." />
          <Field label="Email address" value={s.profile.email} readOnly disabled />
          <Field label="Phone number (optional)" name="phone" type="tel" autoComplete="tel" defaultValue={s.profile.phone ?? ''} />
          <Select label="Country" name="country" defaultValue={s.profile.country ?? ''} required><option value="" disabled>Choose your country</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select>
          <Select label="Time zone" name="time_zone" defaultValue={s.profile.time_zone} required hint="Change this if you travel. It decides when your day begins and ends.">{[...new Set([s.profile.time_zone, ...timeZones()])].map((z) => <option key={z} value={z}>{z.replaceAll('_', ' ')}</option>)}</Select>
          <SubmitButton>Save my details</SubmitButton>
        </ActionForm></section>

      <section className="panel"><h2 className="mb-4">Emails</h2>
        <ActionForm action={savePreferences} className="space-y-4">
          <Checkbox name="daily_reminder" defaultChecked={p.daily_reminder} label="Daily reminder to record" hint="Sent only if you have not recorded anything that day. Prayer alarms are set separately." />
          <Select label="Send my reminder at" name="reminder_hour" defaultValue={p.reminder_hour}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{formatHour(h)}</option>)}</Select>
          <Checkbox name="completion_confirmation" defaultChecked={p.completion_confirmation} label="Confirmation each time I record a day" />
          <Checkbox name="milestones" defaultChecked={p.milestones} label="Milestone messages" hint="On days 7, 14, 30, 50 and 75." />
          <Checkbox name="announcements" defaultChecked={p.announcements} label="Announcements from the Foundation" />
          <SubmitButton>Save my email choices</SubmitButton>
        </ActionForm></section>

      {e?.status === 'approved' && <section className="panel" id="alarms"><h2>Prayers and alarms</h2><p className="mt-2">Choose your prayers and set an alarm for each one.</p><Link href="/prayers" className="btn-quiet mt-4">Open my prayers</Link></section>}

      <section className="panel"><h2 className="mb-4">Password</h2><NewPasswordForm stay askCurrent={s.profile.email} /></section>
      {s.role && <section className="panel" id="two-step"><h2 className="mb-4">Two-step verification</h2><TwoStepSetup enabled={twoStep} /></section>}

      <section className="panel"><h2>My information</h2>
        <p className="mt-2">Download a copy of everything we hold about you.</p>
        <a href="/settings/export" download className="btn-quiet mt-4">Download my information</a>
        {e && e.status === 'approved' && <ActionForm action={withdraw} className="mt-6 border-t border-line pt-5"><input type="hidden" name="enrollment" value={e.id} />
          <p className="mb-3">Leave this edition but keep your account. Your place will be offered to someone else.</p>
          <SubmitButton className="btn-danger" confirm={{ title: 'Leave the challenge?', body: 'Your place will become free and you will not be able to record more days in this edition.', action: 'Leave the challenge' }}>Leave the challenge</SubmitButton></ActionForm>}
        <ActionForm action={deleteAccount} className="mt-6 space-y-4 border-t border-line pt-5">
          <p>Delete your account, your details, your records and any certificate. This cannot be undone.</p>
          <Field label="Your password" name="password" type="password" autoComplete="current-password" required />
          <SubmitButton className="btn-danger" confirm={{ title: 'Delete your account?', body: 'Everything we hold about you will be permanently removed.', action: 'Delete everything' }}>Delete my account</SubmitButton>
        </ActionForm></section>
    </div>
  );
}
