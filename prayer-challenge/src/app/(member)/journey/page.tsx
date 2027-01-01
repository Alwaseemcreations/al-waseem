import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requestCorrection } from '@/actions/participant';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { DayGrid } from '@/components/day-grid';
import { ProgressBar, Stats } from '@/components/progress';
import { Empty, Field, PageTitle, Select } from '@/components/ui';
import { formatDate, plural } from '@/lib/format';
import { commitmentName, confirmed, must, requireUser, type Progress } from '@/lib/session';
export const metadata: Metadata = { title: 'My journey' };

export default async function Journey({ searchParams }: PageProps<'/journey'>) {
  const s = await requireUser();
  const { edition } = await searchParams;
  // Any edition you took part in stays available, including after it ends.
  const joined = s.enrollments.filter((e) => e.challenge && ['approved', 'removed', 'withdrawn'].includes(e.status));
  const e = joined.find((x) => String(x.challenge.edition) === edition) ?? joined.find((x) => x.id === s.current?.id) ?? joined[0];
  if (!e) redirect('/application');
  const [progress, requests] = await Promise.all([
    s.db.rpc('get_my_progress', { p_enrollment: e.id }),
    s.db.from('log_correction_requests').select('id, log_date, mark_completed, state, type:commitment_types(name)').eq('enrollment_id', e.id).order('created_at', { ascending: false }).limit(10),
  ]);
  const p = must(progress) as Progress | null;
  const asked = (must(requests) ?? []) as unknown as { id: string; log_date: string; mark_completed: boolean; state: string; type: { name: string } }[];
  const correctable = p && e.status === 'approved' && confirmed(e).length > 0
    ? p.days.filter((d) => d.date >= p.correctFrom && (d.state === 'missed' || d.state === 'completed')).reverse() : [];
  return (
    <div>
      <PageTitle title="My journey">{e.commitments.length ? `${confirmed(e).map(commitmentName).join(', ')}. ` : ''}{e.challenge.start_date && e.challenge.end_date && `${formatDate(e.challenge.start_date)} to ${formatDate(e.challenge.end_date)}.`}</PageTitle>
      {joined.length > 1 && <p className="mb-5 flex flex-wrap gap-4">{joined.map((x) => <Link key={x.id} href={`/journey?edition=${x.challenge.edition}`} className="link" aria-current={x.id === e.id}>Edition {x.challenge.edition}</Link>)}</p>}
      {!p ? <Empty>The start date has not been announced yet.</Empty> : (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section className="panel"><h2 className="sr-only">Calendar</h2><DayGrid progress={p} /></section>
          <div className="space-y-6">
            <section className="panel"><h2 className="mb-4">Totals</h2><ProgressBar p={p} /><Stats p={p} all /></section>
            {confirmed(e).length > 1 && <section className="panel"><h2>Each prayer</h2><dl className="mt-3 divide-y divide-line">{confirmed(e).map((c) => <div key={c.id} className="flex justify-between gap-4 py-2"><dt>{commitmentName(c)}</dt><dd className="font-bold">{plural(p.perPrayer[c.type_id] ?? 0, 'day')}</dd></div>)}</dl></section>}
            {(correctable.length > 0 || asked.length > 0) && <section className="panel">
              <h2>Correct a day</h2>
              {correctable.length > 0 && <details className="mt-3"><summary className="link py-1">Ask for a correction</summary>
                <ActionForm action={requestCorrection} className="mt-4 space-y-4" resetOnSuccess>
                  <input type="hidden" name="enrollment" value={e.id} />
                  <Select label="Which day?" name="date" required hint={`You can correct the last ${e.challenge.correction_window_days} days.`}>
                    {correctable.map((d) => <option key={d.day} value={d.date}>Day {d.day}, {formatDate(d.date, 'short')} ({d.state === 'completed' ? 'completed' : 'not recorded'})</option>)}
                  </Select>
                  <Select label="Which prayer?" name="type" required>{confirmed(e).map((c) => <option key={c.type_id} value={c.type_id}>{commitmentName(c)}</option>)}</Select>
                  <Select label="What should it say?" name="completed" required><option value="yes">Completed</option><option value="no">Not completed</option></Select>
                  <Field label="Reason (optional)" name="reason" maxLength={300} hint="An administrator will see this. Please leave out anything private." />
                  <SubmitButton className="btn-quiet">Send request</SubmitButton>
                </ActionForm></details>}
              {asked.length > 0 && <ul className="mt-4 divide-y divide-line">{asked.map((r) => <li key={r.id} className="flex justify-between gap-4 py-2"><span>{formatDate(r.log_date, 'short')}, {r.type.name}: {r.mark_completed ? 'completed' : 'not completed'}</span>
                <span className="text-muted">{{ pending: 'Waiting', approved: 'Corrected', declined: 'Declined' }[r.state as 'pending']}</span></li>)}</ul>}
            </section>}
            {p.phase === 'finished' && <Link href="/certificate" className="btn-quiet">My certificate</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
