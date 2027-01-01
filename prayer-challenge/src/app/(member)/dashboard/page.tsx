import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { logCompletion, undoCompletion } from '@/actions/participant';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { DayGrid } from '@/components/day-grid';
import { ProgressBar, Stats } from '@/components/progress';
import { formatDate, formatHour, formatTime, formatWeekday, plural } from '@/lib/format';
import { commitmentName, firstName, must, requireParticipant, type Progress } from '@/lib/session';
export const metadata: Metadata = { title: 'Today' };

export default async function Dashboard() {
  const s = await requireParticipant();
  const e = s.current;
  if (!e.commitment || e.commitment.status === 'declined') redirect('/commitment');
  const [progress, news] = await Promise.all([
    s.db.rpc('get_my_progress', { p_enrollment: e.id }),
    s.db.from('announcements').select('id, title, published_at').eq('challenge_id', e.challenge.id).not('published_at', 'is', null).order('published_at', { ascending: false }).limit(1),
  ]);
  const p = must(progress) as Progress;
  const latest = must(news)?.[0];
  const ready = e.commitment.status === 'confirmed';
  const today = p.days.find((d) => d.date === p.today);
  const yesterday = p.days.find((d) => d.state === 'open' && d.date < p.today);
  const Hidden = ({ date }: { date: string }) => <><input type="hidden" name="enrollment" value={e.id} /><input type="hidden" name="date" value={date} /></>;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-lg text-muted">{e.challenge.title}</p>
        <h1>Assalamu alaikum, {firstName(s.profile.full_name)}</h1>
      </div>

      <section className="rounded-2xl bg-emerald-950 p-6 text-emerald-100 sm:p-9" aria-labelledby="today">
        {!ready && <>
          <h2 id="today" className="!text-white">Your commitment is being reviewed</h2>
          <p className="mt-2 text-lg">You asked to keep &ldquo;{e.commitment.custom_label}&rdquo;. You can begin recording as soon as the Foundation confirms it.</p>
          <Link href="/commitment" className="mt-4 inline-block font-medium text-white underline underline-offset-4">Choose a different prayer</Link>
        </>}
        {ready && p.phase === 'upcoming' && <>
          <h2 id="today" className="!text-3xl !text-white">{p.startsIn === 1 ? 'The challenge begins tomorrow' : `The challenge begins in ${plural(p.startsIn, 'day')}`}</h2>
          <p className="mt-2 text-lg">Day 1 is {formatWeekday(p.days[0].date)}. Your commitment is {commitmentName(e.commitment)}.</p>
        </>}
        {ready && p.phase === 'finished' && <>
          <h2 id="today" className="!text-3xl !text-white">The 100 days are complete</h2>
          <p className="mt-2 text-lg">You recorded {plural(p.completed, 'day')}. We hope the prayer you chose stays with you long after today.</p>
          <div className="mt-5 flex flex-wrap gap-3"><Link className="btn-quiet" href="/journey">See my journey</Link><Link className="btn-quiet" href="/certificate">My certificate</Link></div>
        </>}
        {ready && p.phase === 'active' && today && <>
          <p className="text-lg">Day {p.day} of 100, {formatWeekday(p.today)}</p>
          {today.state === 'completed' ? <>
            <div role="status" className="mt-2 flex items-center gap-4">
              <span aria-hidden="true" className="settle flex size-14 shrink-0 items-center justify-center rounded-lg bg-gold text-3xl font-bold text-emerald-950">✓</span>
              <h2 id="today" className="!text-3xl !text-white">Today is recorded</h2>
            </div>
            <p className="mt-3 text-lg">May Allah accept it from you. {p.day < 100 ? 'We will see you tomorrow, in sha Allah.' : ''}</p>
            {p.undoUntil && <ActionForm key="undo" action={undoCompletion} className="mt-3"><Hidden date={p.today} />
              <SubmitButton className="min-h-11 font-medium text-white underline underline-offset-4">{`Pressed by mistake? Undo until ${formatTime(p.undoUntil, s.profile.time_zone)}`}</SubmitButton></ActionForm>}
          </> : <>
            <h2 id="today" className="mt-2 max-w-xl !text-3xl !text-white">Have you completed your prayer commitment for today?</h2>
            <p className="mt-2 text-lg">Your commitment: <strong className="text-white">{commitmentName(e.commitment)}</strong></p>
            <ActionForm key="today" action={logCompletion} className="mt-6"><Hidden date={p.today} />
              <SubmitButton className="btn w-full !bg-white !text-emerald-950 hover:!bg-emerald-100 sm:w-auto">Yes, I have completed today&rsquo;s commitment.</SubmitButton></ActionForm>
          </>}
          {yesterday && <ActionForm action={logCompletion} className="mt-6 border-t border-emerald-700 pt-5"><Hidden date={yesterday.date} />
            <p className="mb-3">Yesterday (day {yesterday.day}) can still be recorded until {formatHour(e.challenge.late_log_hours)}.</p>
            <SubmitButton className="min-h-11 rounded-lg border border-emerald-200 px-4 py-2 font-bold text-white">{`Record yesterday, ${formatDate(yesterday.date, 'short')}`}</SubmitButton></ActionForm>}
        </>}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-6">
          <section className="panel"><h2>Your progress</h2><div className="mt-4"><ProgressBar p={p} /><Stats p={p} /></div></section>
          <section className="panel"><h2>Your commitment</h2>
            <p className="mt-3 font-serif text-xl font-bold">{commitmentName(e.commitment)}</p>
            {!e.commitment.custom_label && <p className="mt-1">{e.commitment.type.description}</p>}
          </section>
          {latest && <section className="panel"><h2>From the Foundation</h2><p className="mt-3 text-lg"><Link className="link" href="/community">{latest.title}</Link></p></section>}
        </div>
        <section className="panel"><h2 className="mb-4">Your 100 days</h2><DayGrid progress={p} /><Link href="/journey" className="link mt-5 inline-block">See my full journey</Link></section>
      </div>
    </div>
  );
}
