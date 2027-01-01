import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { applyToChallenge, withdraw } from '@/actions/participant';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { isOpen, statusLine } from '@/components/registration-status';
import { Checkbox } from '@/components/ui';
import { formatMoment } from '@/lib/format';
import { getCurrentChallenge, requireUser } from '@/lib/session';
export const metadata: Metadata = { title: 'My application' };

export default async function Application() {
  const s = await requireUser();
  const c = await getCurrentChallenge();
  const e = s.enrollments.find((x) => x.challenge?.id === c?.id);
  if (s.current?.status === 'approved') redirect('/dashboard');

  return (
    <div className="mx-auto max-w-2xl">
      <h1>Assalamu alaikum, {s.profile.full_name}</h1>
      <section className="panel mt-6">
        {e?.status === 'pending' && <>
          <h2>Awaiting approval</h2>
          <p className="mt-3 text-lg">Your application has been received. Your participation is awaiting approval from Al Waseem Foundation.</p>
          <p className="mt-3">We will email {s.profile.email} as soon as it has been reviewed. You can also check here at any time.</p>
          <p className="hint mt-3">Applied {formatMoment(e.created_at, s.profile.time_zone)}</p>
          <ActionForm action={withdraw} className="mt-5">
            <input type="hidden" name="enrollment" value={e.id} />
            <SubmitButton className="link" confirm={{ title: 'Withdraw your application?', body: 'You can apply again while registration is open.', action: 'Withdraw' }}>Withdraw my application</SubmitButton>
          </ActionForm>
        </>}
        {e?.status === 'rejected' && <><h2>Thank you for applying</h2><p className="mt-3 text-lg">We are not able to offer you a place in this edition. We hope you will apply again for a future one.</p></>}
        {e?.status === 'removed' && <><h2>You are no longer in this edition</h2><p className="mt-3 text-lg">If you think this is a mistake, please write to us.</p></>}
        {(!e || e.status === 'withdrawn') && <>
          <h2>{c?.title ?? 'Next edition'}</h2>
          <p className="mt-3 text-lg">{statusLine(c)}</p>
          {c && isOpen(c) && (
            <ActionForm action={applyToChallenge} className="mt-5 space-y-5">
              <input type="hidden" name="challenge" value={c.id} />
              <Checkbox name="agree" required label={<>I have read and agree to the <Link href="/guidelines" target="_blank" className="link">challenge guidelines</Link>.</>} />
              <SubmitButton>Apply to take part</SubmitButton>
            </ActionForm>
          )}
        </>}
      </section>
      <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
        <Link href="/settings" className="link">My details</Link>
        {c?.contactEmail && <a className="link" href={`mailto:${c.contactEmail}`}>Write to the Foundation</a>}
      </p>
    </div>
  );
}
