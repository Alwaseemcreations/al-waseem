import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { logCompletion, undoCompletion } from '@/actions/participant';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { DayGrid } from '@/components/day-grid';
import { ProgressBar, Stats } from '@/components/progress';
import { formatClock, formatDate, formatHour, formatTime, formatWeekday, plural } from '@/lib/format';
import { commitmentName, confirmed, firstName, must, requireParticipant, type Progress } from '@/lib/session';
export const metadata: Metadata = { title: 'Today' };

export default async function Dashboard() {
  const s = await requireParticipant();
  const e = s.current;
  if (!e.commitments.length) redirect('/prayers');
  const [progress, news] = await Promise.all([
    s.db.rpc('get_my_progress', { p_enrollment: e.id }),
    s.db.from('announcements').select('id, title, published_at').eq('challenge_id', e.challenge.id).not('published_at', 'is', null).order('published_at', { ascending: false }).limit(1),
  ]);
  const p = must(progress) as Progress;
  const latest = must(news)?.[0];
  const mine = confirmed(e);
  const ready = mine.length > 0;
  const today = p.days.find((d) => d.date === p.today);
  const left = mine.filter((c) => !today?.prayers.includes(c.type_id));
  const yesterday = p.yesterdayOpen ? p.days.find((d) => d.day === p.day - 1) : undefined;
  const yesterdayLeft = yesterday ? mine.filter((c) => !yesterday.prayers.includes(c.type_id)) : [];
  const names = mine.map(commitmentName).join(', ');
  const Hidden = ({ date }: { date: string }) => <><input type="hidden" name="enrollment" value={e.id} /><input type="hidden" name="date" value={date} /></>;
  const big = 'btn w-full !bg-white !text-emerald-950 hover:!bg-emerald-100 sm:w-auto';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-lg text-muted">{e.challenge.title}</p>
        <h1>Assalamu alaikum, {firstName(s.profile.full_name)}</h1>
      </div>

      <section className="rounded-2xl bg-emerald-950 p-6 text-emerald-100 sm:p-9" aria-labelledby="today">
        {!ready && <>
          <h2 id="today" className="!text-white">Your prayer is being reviewed</h2>
          <p className="mt-2 text-lg">You can begin recording as soon as the Foundation confirms it. Any other prayer you add is ready straight away.</p>
          <Link href="/prayers" className="mt-4 inline-block font-medium text-white underline underline-offset-4">Open my prayers</Link>
        </>}
        {ready && p.phase === 'upcoming' && <>
          <h2 id="today" className="!text-3xl !text-white">{p.startsIn === 1 ? 'The challenge begins tomorrow' : `The challenge begins in ${plural(p.startsIn, 'day')}`}</h2>
          <p className="mt-2 text-lg">Day 1 is {formatWeekday(p.days[0].date)}. Your prayers: {names}.</p>
        </>}
        {ready && p.phase === 'finished' && <>
          <h2 id="today" className="!text-3xl !text-white">The 100 days are complete</h2>
          <p className="mt-2 text-lg">You recorded {plural(p.completed, 'day')}. We hope the prayers you chose stay with you long after today.</p>
          <div className="mt-5 flex flex-wrap gap-3"><Link className="btn-quiet" href="/journey">See my journey</Link><Link className="btn-quiet" href="/certificate">My certificate</Link></div>
        </>}
        {ready && p.phase === 'active' && today && <>
          <p className="text-lg">Day {p.day} of 100, {formatWeekday(p.today)}</p>
          {left.length === 0 ? (
            <div role="status" className="mt-2 flex items-center gap-4">
              <span aria-hidden="true" className="settle flex size-14 shrink-0 items-center justify-center rounded-lg bg-gold text-3xl font-bold text-emerald-950">✓</span>
              <div><h2 id="today" className="!text-3xl !text-white">Today is recorded</h2><p className="mt-1 text-lg">May Allah accept it from you.</p></div>
            </div>
          ) : mine.length === 1 ? <>
            <h2 id="today" className="mt-2 max-w-xl !text-3xl !text-white">Have you completed your prayer commitment for today?</h2>
            <p className="mt-2 text-lg">Your prayer: <strong className="text-white">{names}</strong></p>
            <ActionForm key="one" action={logCompletion} className="mt-6"><Hidden date={p.today} /><input type="hidden" name="type" value={mine[0].type_id} />
              <SubmitButton className={big}>Yes, I have completed today&rsquo;s commitment.</SubmitButton></ActionForm>
          </> : <>
            <h2 id="today" className="mt-2 max-w-xl !text-3xl !text-white">Which prayers have you completed today?</h2>
            <p className="mt-2 text-lg" role="status">{today.prayers.length ? 'Today is recorded. You can still add the others.' : 'Record each one as you complete it.'}</p>
          </>}
          {(mine.length > 1 || left.length === 0) && <ul className="mt-6 divide-y divide-emerald-700 border-y border-emerald-700">{mine.map((c) => {
            const done = today.prayers.includes(c.type_id); const until = p.undo[c.type_id];
            return <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <span><strong className="text-lg text-white">{commitmentName(c)}</strong>{!done && c.alarm_time && <span className="block">Alarm at {formatClock(c.alarm_time)}</span>}{done && <span className="block">Completed</span>}</span>
              {done ? until && <ActionForm key="undo" action={undoCompletion}><Hidden date={p.today} /><input type="hidden" name="type" value={c.type_id} />
                  <SubmitButton className="min-h-11 font-medium text-white underline underline-offset-4" label={`Undo ${commitmentName(c)}`}>{`Undo until ${formatTime(until, s.profile.time_zone)}`}</SubmitButton></ActionForm>
                : <ActionForm key="log" action={logCompletion}><Hidden date={p.today} /><input type="hidden" name="type" value={c.type_id} />
                  <SubmitButton className="btn !min-h-11 !bg-white !px-5 !text-base !text-emerald-950 hover:!bg-emerald-100" label={`I have completed ${commitmentName(c)}`}>I have completed it</SubmitButton></ActionForm>}
            </li>; })}</ul>}
          {mine.length > 1 && left.length > 1 && <ActionForm key="all" action={logCompletion} className="mt-5"><Hidden date={p.today} />{left.map((c) => <input key={c.id} type="hidden" name="type" value={c.type_id} />)}
            <SubmitButton className="min-h-11 rounded-lg border border-emerald-200 px-4 py-2 font-bold text-white">{left.length === mine.length ? 'I have completed all of them' : 'I have completed the rest'}</SubmitButton></ActionForm>}
          {yesterday && yesterdayLeft.length > 0 && <ActionForm key="yesterday" action={logCompletion} className="mt-6 border-t border-emerald-700 pt-5"><Hidden date={yesterday.date} />
            <p className="mb-3">{yesterday.prayers.length ? 'Something to add for yesterday' : 'Yesterday'} (day {yesterday.day})? You can record it until {formatHour(e.challenge.late_log_hours)}.</p>
            {yesterdayLeft.length === 1 ? <input type="hidden" name="type" value={yesterdayLeft[0].type_id} /> :
              <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2">{yesterdayLeft.map((c) => <label key={c.id} className="flex min-h-11 items-center gap-2 text-white"><input type="checkbox" name="type" value={c.type_id} className="size-5 accent-gold" />{commitmentName(c)}</label>)}</div>}
            <SubmitButton className="min-h-11 rounded-lg border border-emerald-200 px-4 py-2 font-bold text-white">{`Record ${yesterdayLeft.length === 1 ? commitmentName(yesterdayLeft[0]) : 'these'} for yesterday, ${formatDate(yesterday.date, 'short')}`}</SubmitButton></ActionForm>}
        </>}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-6">
          <section className="panel"><h2>Your progress</h2><div className="mt-4"><ProgressBar p={p} /><Stats p={p} /></div></section>
          <section className="panel"><h2>Your prayers</h2>
            <ul className="mt-3 divide-y divide-line">{e.commitments.map((c) => <li key={c.id} className="flex items-baseline justify-between gap-4 py-2"><span className="font-serif text-lg font-bold">{commitmentName(c)}</span><span className="text-right text-muted">{c.status === 'pending' ? 'Waiting to be confirmed' : c.status === 'declined' ? 'Not confirmed' : c.alarm_time ? `Alarm ${formatClock(c.alarm_time)}` : 'No alarm'}</span></li>)}</ul>
            <Link href="/prayers" className="link mt-4 inline-block">Prayers and alarms</Link>
          </section>
          {latest && <section className="panel"><h2>From the Foundation</h2><p className="mt-3 text-lg"><Link className="link" href="/community">{latest.title}</Link></p></section>}
        </div>
        <section className="panel"><h2 className="mb-4">Your 100 days</h2><DayGrid progress={p} /><Link href="/journey" className="link mt-5 inline-block">See my full journey</Link></section>
      </div>
    </div>
  );
}
