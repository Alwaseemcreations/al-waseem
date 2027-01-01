import type { Metadata } from 'next';
import { deleteAccount, requestCommitmentChange, savePreferences, saveProfile, withdraw } from '@/actions/participant';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { NewPasswordForm, TwoStepSetup } from '@/components/auth-forms';
import { CommitmentFields } from '@/components/commitment-fields';
import { Checkbox, Field, PageTitle, Select } from '@/components/ui';
import { formatHour } from '@/lib/format';
import { countries, timeZones } from '@/lib/places';
import { commitmentName, must, requireUser } from '@/lib/session';
export const metadata: Metadata = { title: 'Settings' };

export default async function Settings() {
  const s = await requireUser();
  const e = s.current;
  const [prefs, types, change, user] = await Promise.all([
    s.db.from('notification_preferences').select('*').eq('user_id', s.profile.id).single(),
    s.db.from('commitment_types').select('id, name, description, requires_label').eq('is_active', true).order('sort_order'),
    s.db.from('commitment_change_requests').select('id').eq('enrollment_id', e?.id ?? '00000000-0000-0000-0000-000000000000').eq('state', 'pending'),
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
          <Checkbox name="daily_reminder" defaultChecked={p.daily_reminder} label="Daily reminder" hint="Sent only if you have not recorded the day yet." />
          <Select label="Send my reminder at" name="reminder_hour" defaultValue={p.reminder_hour}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{formatHour(h)}</option>)}</Select>
          <Checkbox name="completion_confirmation" defaultChecked={p.completion_confirmation} label="Confirmation each time I record a day" />
          <Checkbox name="milestones" defaultChecked={p.milestones} label="Milestone messages" hint="On days 7, 14, 30, 50 and 75." />
          <Checkbox name="announcements" defaultChecked={p.announcements} label="Announcements from the Foundation" />
          <SubmitButton>Save my email choices</SubmitButton>
        </ActionForm></section>

      {e?.status === 'approved' && e.commitment?.status === 'confirmed' && <section className="panel"><h2>My commitment</h2>
        <p className="mt-3 font-serif text-xl font-bold">{commitmentName(e.commitment)}</p>
        {change.data?.length ? <p className="mt-3 rounded-lg bg-ivory px-4 py-3">Your request to change it is waiting for review.</p> :
          <details className="mt-3"><summary className="link py-1">Ask to change my commitment</summary>
            <p className="mt-2 mb-4">Your commitment normally stays the same for the 100 days. If your circumstances have changed, the Foundation will review your request.</p>
            <ActionForm action={requestCommitmentChange} className="space-y-4">
              <input type="hidden" name="enrollment" value={e.id} />
              <CommitmentFields types={must(types) ?? []} />
              <Field label="Reason" name="reason" required minLength={3} maxLength={300} hint="An administrator will see this. Please leave out anything private." />
              <SubmitButton className="btn-quiet">Send request</SubmitButton>
            </ActionForm></details>}
      </section>}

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
