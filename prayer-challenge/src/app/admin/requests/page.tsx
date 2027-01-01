import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { reviewCommitment, reviewCommitmentChange, reviewCorrection } from '@/actions/admin';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Empty, PageTitle } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { must, requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: 'Requests' };

const who = 'enrollment:enrollments(profile:profiles!enrollments_user_id_fkey(full_name))';
type Who = { enrollment: { profile: { full_name: string } } };
function Item({ id, name, action, children }: { id: string; name: string; action: Parameters<typeof ActionForm>[0]['action']; children: ReactNode }) {
  return <li className="panel grid gap-4 md:grid-cols-[1fr_auto] md:items-center"><div><h3>{name}</h3>{children}</div>
    <ActionForm action={action} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={id} />
      <SubmitButton name="decision" value="approve" className="btn !min-h-11 !px-5 !text-base">Approve</SubmitButton><SubmitButton name="decision" value="decline" className="btn-quiet">Decline</SubmitButton></ActionForm></li>;
}
export default async function Requests() {
  const { db } = await requireAdmin(2);
  const [a, b, c] = await Promise.all([
    db.from('prayer_commitments').select(`id, custom_label, ${who}`).eq('status', 'pending').order('updated_at'),
    db.from('commitment_change_requests').select(`id, custom_label, reason, from:commitment_types!commitment_change_requests_from_type_id_fkey(name), to:commitment_types!commitment_change_requests_to_type_id_fkey(name), ${who}`).eq('state', 'pending').order('created_at'),
    db.from('log_correction_requests').select(`id, log_date, mark_completed, reason, type:commitment_types(name), ${who}`).eq('state', 'pending').order('created_at'),
  ]);
  const custom = (must(a) ?? []) as unknown as ({ id: string; custom_label: string } & Who)[];
  const changes = (must(b) ?? []) as unknown as ({ id: string; custom_label: string | null; reason: string; from: { name: string }; to: { name: string } | null } & Who)[];
  const fixes = (must(c) ?? []) as unknown as ({ id: string; log_date: string; mark_completed: boolean; reason: string | null; type: { name: string } } & Who)[];
  const ul = 'mt-4 space-y-3';
  return (
    <div className="space-y-10">
      <PageTitle title="Requests">Your decisions are recorded in the audit log.</PageTitle>
      <section><h2>Personal prayers to confirm</h2>{custom.length ? <ul className={ul}>{custom.map((r) => <Item key={r.id} id={r.id} name={r.enrollment.profile.full_name} action={reviewCommitment}><p className="text-lg">&ldquo;{r.custom_label}&rdquo;</p></Item>)}</ul> : <div className="mt-4"><Empty>Nothing to confirm.</Empty></div>}</section>
      <section><h2>Changes to chosen prayers</h2>{changes.length ? <ul className={ul}>{changes.map((r) => <Item key={r.id} id={r.id} name={r.enrollment.profile.full_name} action={reviewCommitmentChange}><p className="text-lg">{r.to ? `From ${r.from.name} to ${r.custom_label ?? r.to.name}` : `Stop keeping ${r.from.name}`}</p><p className="text-muted">Reason: {r.reason}</p></Item>)}</ul> : <div className="mt-4"><Empty>No changes requested.</Empty></div>}</section>
      <section><h2>Corrections to a day</h2>{fixes.length ? <ul className={ul}>{fixes.map((r) => <Item key={r.id} id={r.id} name={r.enrollment.profile.full_name} action={reviewCorrection}><p className="text-lg">{r.type.name}: mark {formatDate(r.log_date)} as {r.mark_completed ? 'completed' : 'not completed'}</p>{r.reason && <p className="text-muted">Reason: {r.reason}</p>}</Item>)}</ul> : <div className="mt-4"><Empty>No corrections requested.</Empty></div>}</section>
    </div>
  );
}
