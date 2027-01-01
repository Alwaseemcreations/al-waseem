import Link from 'next/link';
import { Empty, PageTitle } from '@/components/ui';
import { getEdition } from '@/lib/admin-data';
import { formatDate, plural } from '@/lib/format';
import { must, requireAdmin } from '@/lib/session';

export default async function Overview() {
  const s = await requireAdmin(1);
  const { challenge: c } = await getEdition(s.db);
  if (!c) return <Empty>No edition has been created yet.</Empty>;
  const report = must(await s.db.rpc('get_admin_report', { p_challenge: c.id })) as { applications: Record<string, number>; activity: { started: number; completions: number } | null };
  let todo = 0;
  if (s.rank >= 2) {
    const counts = await Promise.all((['commitment_change_requests', 'log_correction_requests'] as const).map((t) => s.db.from(t).select('id', { count: 'exact', head: true }).eq('state', 'pending')));
    const custom = await s.db.from('prayer_commitments').select('id', { count: 'exact', head: true }).eq('status', 'pending');
    todo = [...counts, custom].reduce((n, r) => n + (r.count ?? 0), 0);
  }
  const user = (await s.db.auth.getUser()).data.user;
  const approved = report.applications.approved ?? 0;
  const pending = report.applications.pending ?? 0;
  const status = { draft: 'Draft: not open yet', registration_open: 'Registration open', registration_closed: 'Registration closed', archived: 'Archived' }[c.status];
  const missing = [!c.start_date && 'the start date', !c.min_completed_days && 'the certificate requirement', !c.contact_email && 'a contact email', !c.content_approved && 'confirmation that the Foundation has reviewed the wording'].filter(Boolean) as string[];
  return (
    <div className="space-y-6">
      <PageTitle title="Overview">{c.title}, Edition {c.edition}</PageTitle>
      {!user?.factors?.some((f) => f.status === 'verified') && <p className="rounded-xl border border-gold bg-white px-5 py-4"><strong>Protect this account.</strong> Turn on two-step verification in <Link href="/settings#two-step" className="link">your settings</Link>.</p>}
      {missing.length > 0 && <div className="rounded-xl border border-gold bg-white px-5 py-4"><strong>Before registration can open, set:</strong><ul className="mt-1 list-disc pl-5">{missing.map((m) => <li key={m}>{m}</li>)}</ul>{s.rank >= 3 && <Link href="/admin/settings" className="link mt-2 inline-block">Open challenge settings</Link>}</div>}
      <section className="panel">
        <p className="text-lg"><strong>{status}</strong>{c.start_date && c.end_date && `. ${formatDate(c.start_date)} to ${formatDate(c.end_date)}`}</p>
        <p className="mt-4 mb-2 flex items-baseline justify-between"><span className="font-serif text-3xl font-bold text-emerald-950">{approved} of {c.capacity}</span><span className="text-muted">places filled</span></p>
        <div className="h-3 overflow-hidden rounded-full bg-emerald-100" role="progressbar" aria-label="Places filled" aria-valuenow={approved} aria-valuemin={0} aria-valuemax={c.capacity}><div className="h-full rounded-full bg-emerald-700" style={{ width: `${(approved / c.capacity) * 100}%` }} /></div>
      </section>
      {s.rank >= 2 && <section className="panel"><h2>Waiting for you</h2>
        <ul className="mt-3 divide-y divide-line text-lg">
          <li className="flex justify-between gap-4 py-3"><span>{pending ? plural(pending, 'application') : 'No applications'} to review</span><Link className="link" href="/admin/applications">Applications</Link></li>
          <li className="flex justify-between gap-4 py-3"><span>{todo ? plural(todo, 'request') : 'No requests'} to review</span><Link className="link" href="/admin/requests">Requests</Link></li>
        </ul></section>}
    </div>
  );
}
