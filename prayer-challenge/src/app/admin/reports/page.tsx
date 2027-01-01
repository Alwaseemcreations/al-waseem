import type { Metadata } from 'next';
import { DailyChart } from '@/components/daily-chart';
import { Empty, PageTitle } from '@/components/ui';
import { getEdition } from '@/lib/admin-data';
import { countryName } from '@/lib/places';
import { must, requireAdmin } from '@/lib/session';
import Link from 'next/link';
export const metadata: Metadata = { title: 'Reports' };

type Row = { key: string | null; count: number };
type Report = { capacity: number; applications: Record<string, number>; countries: Row[]; commitments: Row[]; withoutCommitment: number;
  activity: { started: number; completions: number; activeLast7Days: number; daily: { day: number; count: number }[] } | null };

function Bars({ rows, name = (k) => k ?? '' }: { rows: Row[]; name?: (k: string | null) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return <table className="mt-3 w-full"><tbody>{rows.map((r) => <tr key={r.key}><th scope="row" className="w-1/2 py-1.5 pr-3 text-left font-normal">{name(r.key)}</th>
    <td className="py-1.5"><span className="flex items-center gap-2"><span aria-hidden="true" className="h-4 rounded-r-[4px] bg-emerald-700" style={{ width: `${(r.count / max) * 75}%` }} /><span className="tabular-nums lining-nums">{r.count}</span></span></td></tr>)}</tbody></table>;
}
export default async function Reports({ searchParams }: PageProps<'/admin/reports'>) {
  const { db } = await requireAdmin(1);
  const { all, challenge } = await getEdition(db, (await searchParams).edition);
  if (!challenge) return <Empty>No edition has been created yet.</Empty>;
  const r = must(await db.rpc('get_admin_report', { p_challenge: challenge.id })) as Report;
  const a = r.applications; const approved = a.approved ?? 0;
  const tiles: [string, string][] = [['Approved', `${approved} of ${r.capacity}`], ['Waiting', `${a.pending ?? 0}`], ['Declined', `${a.rejected ?? 0}`], ['Without a prayer yet', `${r.withoutCommitment}`],
    ...(r.activity ? [['Have started', `${r.activity.started}`], ['Recorded in the last 7 days', `${r.activity.activeLast7Days}`], ['Days recorded together', r.activity.completions.toLocaleString('en-GB')]] as [string, string][] : [])];
  return (
    <div className="space-y-6"><PageTitle title="Reports">Totals for Edition {challenge.edition}. Individual records are never included.</PageTitle>
      {all.length > 1 && <p className="flex flex-wrap gap-4">{all.map((x) => <Link key={x.id} className="link" href={`?edition=${x.edition}`}>Edition {x.edition}</Link>)}</p>}
      <dl className="panel grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">{tiles.map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="font-serif text-2xl font-bold text-emerald-950">{v}</dd></div>)}</dl>
      <section className="panel"><h2 className="mb-2">Days recorded by the group</h2>{r.activity?.daily.length ? <DailyChart data={r.activity.daily} max={Math.ceil(Math.max(4, ...r.activity.daily.map((d) => d.count)) / 2) * 2} /> : <p>{approved < 5 ? 'Shown once at least five participants are approved, so that no one person’s record can be worked out.' : 'This will appear once the challenge begins.'}</p>}</section>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="panel"><h2>Chosen prayers</h2><p className="hint">Each person may choose several.</p>{r.commitments.length ? <Bars rows={r.commitments} /> : <p className="mt-3">No one has chosen yet.</p>}</section>
        <section className="panel"><h2>Countries</h2>{r.countries.length ? <Bars rows={r.countries} name={countryName} /> : <p className="mt-3">No one has been approved yet.</p>}</section></div>
    </div>
  );
}
