import type { Metadata } from 'next';
import { milestones } from '@/components/day-grid';
import { Empty, PageTitle } from '@/components/ui';
import { formatDate, formatMoment } from '@/lib/format';
import { must, requireParticipant, type Progress } from '@/lib/session';
export const metadata: Metadata = { title: 'Community' };

export default async function Community() {
  const s = await requireParticipant();
  const id = s.current.challenge.id;
  const [a, b, c] = await Promise.all([
    s.db.rpc('get_community_stats', { p_challenge: id }),
    s.db.from('announcements').select('id, title, body, published_at').eq('challenge_id', id).not('published_at', 'is', null).order('published_at', { ascending: false }).limit(30),
    s.db.rpc('get_my_progress', { p_enrollment: s.current.id }),
  ]);
  const stats = must(a) as { approved: number; started: number | null; completions: number | null };
  const news = must(b) ?? [];
  const p = must(c) as Progress;
  const n = (v: number) => v.toLocaleString('en-GB');
  return (
    <div>
      <PageTitle title="Our community">You are part of a group working towards the same habit. These figures are totals for everyone together.</PageTitle>
      <section className="rounded-2xl bg-emerald-950 p-6 text-emerald-100 sm:p-9">
        <dl className="grid gap-6 sm:grid-cols-3">
          {([['Participants', stats.approved], ['Have started', stats.started], ['Days recorded together', stats.completions]] as const).map(([k, v]) => (
            <div key={k}><dt className="text-lg">{k}</dt><dd className="font-serif text-4xl font-bold text-white">{v === null ? <span className="text-xl font-normal">Shown once five people have joined</span> : n(v)}</dd></div>))}
        </dl>
      </section>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section><h2 className="mb-4">Announcements</h2>
          {news.length === 0 ? <Empty>Announcements from the Foundation will appear here.</Empty> : <div className="space-y-4">{news.map((x) => (
            <article key={x.id} className="panel"><h3>{x.title}</h3><p className="hint">{formatMoment(x.published_at!, s.profile.time_zone)}</p><p className="mt-3 text-lg whitespace-pre-line">{x.body}</p></article>))}</div>}
        </section>
        <section><h2 className="mb-4">Milestones</h2>
          <ol className="panel space-y-3">{milestones.map((m) => {
            const reached = p.phase !== 'upcoming' && p.day >= m;
            return <li key={m} className="flex items-center gap-4"><span className={`flex size-11 shrink-0 items-center justify-center rounded-md font-bold ${reached ? 'bg-gold text-emerald-950' : 'border border-line text-muted'}`}>{m}</span>
              <span>Day {m}<span className="block text-muted">{formatDate(p.days[m - 1].date)}{reached ? ', reached' : ''}</span></span></li>;
          })}</ol>
        </section>
      </div>
    </div>
  );
}
