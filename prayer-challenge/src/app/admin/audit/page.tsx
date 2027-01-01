import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, PageTitle } from '@/components/ui';
import { formatMoment } from '@/lib/format';
import { must, requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: 'Audit log' };

const things: Record<string, string> = { admin_roles: 'administrator access', challenges: 'challenge settings', enrollments: 'participation', commitment_types: 'prayer option', prayer_commitments: 'commitment', commitment_change_requests: 'commitment change request', log_correction_requests: 'correction request', announcements: 'announcement', notification_templates: 'email message', certificates: 'certificate', profiles: 'profile' };
const verbs: Record<string, string> = { insert: 'Created', update: 'Changed', delete: 'Deleted' };
const show = (v: unknown) => (v === null || v === undefined ? 'empty' : String(v));
function describe(d: Record<string, unknown>) {
  return Object.entries(d).filter(([, v]) => v !== null).map(([k, v]) => {
    const name = k.replaceAll('_', ' ');
    return v && typeof v === 'object' && 'to' in v ? `${name}: ${show((v as unknown as { from: unknown }).from)} → ${show(v.to)}` : `${name}: ${show(v)}`;
  });
}
const PAGE = 50;
export default async function Audit({ searchParams }: PageProps<'/admin/audit'>) {
  const s = await requireAdmin(3);
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const rows = must(await s.db.from('audit_logs').select('*').order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE)) ?? [];
  const list = rows.slice(0, PAGE);
  const ids = [...new Set(list.map((r) => r.actor_id).filter(Boolean))];
  const names = new Map((must(await s.db.from('profiles').select('id, full_name').in('id', ids)) ?? []).map((p) => [p.id, p.full_name]));
  return (
    <div><PageTitle title="Audit log">A permanent record of changes. It cannot be edited or deleted, and holds no prayer records.</PageTitle>
      {!list.length ? <Empty>Nothing has been recorded yet.</Empty> : <ul className="panel divide-y divide-line !py-1">{list.map((r) => (
        <li key={r.id} className="py-3"><p><strong>{verbs[r.action] ?? r.action} {things[r.entity_type] ?? r.entity_type}</strong> by {r.actor_id ? names.get(r.actor_id) ?? 'a deleted account' : 'the system'}</p>
          <p className="text-muted">{formatMoment(r.created_at, s.profile.time_zone)}{r.entity_id && `, ref ${String(r.entity_id).slice(0, 8)}`}</p>
          {describe(r.details as Record<string, unknown>).map((d) => <p key={d} className="text-base break-words">{d.length > 200 ? `${d.slice(0, 200)}…` : d}</p>)}</li>))}</ul>}
      <nav className="mt-5 flex gap-5" aria-label="Pages">{page > 1 && <Link className="link" href={`?page=${page - 1}`}>Newer</Link>}{rows.length > PAGE && <Link className="link" href={`?page=${page + 1}`}>Older</Link>}</nav>
    </div>
  );
}
