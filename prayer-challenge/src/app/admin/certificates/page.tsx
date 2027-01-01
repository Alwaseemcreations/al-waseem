import type { Metadata } from 'next';
import Link from 'next/link';
import { issueCertificates, setCertificateRevoked } from '@/actions/admin';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Checkbox, Empty, PageTitle } from '@/components/ui';
import { getEdition } from '@/lib/admin-data';
import { formatMoment } from '@/lib/format';
import { must, requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: 'Certificates' };

type Data = { ready: boolean; readyAt?: string | null; people: { enrollmentId: string; name: string; eligible: boolean; pendingCorrection: boolean; reference: string | null; certificateId: string | null; revoked: boolean }[] };
export default async function Certificates({ searchParams }: PageProps<'/admin/certificates'>) {
  const s = await requireAdmin(2);
  const { all, challenge: c } = await getEdition(s.db, (await searchParams).edition);
  if (!c) return <Empty>No edition has been created yet.</Empty>;
  const d = must(await s.db.rpc('get_certificate_candidates', { p_challenge: c.id })) as Data;
  const waiting = d.people.filter((p) => p.pendingCorrection && !p.reference);
  const toIssue = d.people.filter((p) => p.eligible && !p.pendingCorrection && !p.reference);
  const issued = d.people.filter((p) => p.reference);
  return (
    <div className="space-y-6"><PageTitle title="Certificates">{c.min_completed_days ? `The published requirement for Edition ${c.edition} is at least ${c.min_completed_days} recorded days out of 100.` : 'Set the certificate requirement in Challenge settings first.'}</PageTitle>
      {all.length > 1 && <p className="flex flex-wrap gap-4">{all.map((x) => <Link key={x.id} className="link" href={`?edition=${x.edition}`}>Edition {x.edition}</Link>)}</p>}
      {!d.ready ? <Empty>Certificates can be issued once every participant has finished day 100{d.readyAt ? `, from ${formatMoment(d.readyAt, s.profile.time_zone)}` : ''}.</Empty> : <>
        {waiting.length > 0 && <p className="rounded-xl border border-gold bg-white px-5 py-4">{waiting.map((p) => p.name).join(', ')}: please decide their <Link href="/admin/requests" className="link">correction requests</Link> first.</p>}
        <section className="panel"><h2>Ready to issue</h2>{toIssue.length ? <ActionForm action={issueCertificates} className="mt-4 space-y-3"><input type="hidden" name="challenge" value={c.id} />
          {toIssue.map((p) => <Checkbox key={p.enrollmentId} name="enrollment" value={p.enrollmentId} defaultChecked label={p.name} />)}
          <SubmitButton confirm={{ title: 'Issue certificates?', body: 'Each person you selected will receive an email. Please check the spelling of names first.', action: 'Issue' }}>Issue certificates</SubmitButton></ActionForm> : <p className="mt-3">No one is waiting for a certificate.</p>}</section>
        <section className="panel"><h2>Issued</h2>{issued.length ? <ul className="mt-3 divide-y divide-line">{issued.map((p) => <li key={p.enrollmentId} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><strong>{p.name}</strong><span className="block text-muted tabular-nums lining-nums">{p.reference}{p.revoked && ' (withdrawn)'}</span></span>
          {s.rank >= 3 && <ActionForm action={setCertificateRevoked}><input type="hidden" name="id" value={p.certificateId!} /><input type="hidden" name="revoked" value={p.revoked ? 'no' : 'yes'} /><SubmitButton className="btn-quiet" confirm={{ title: p.revoked ? 'Restore this certificate?' : 'Withdraw this certificate?', body: p.revoked ? `${p.name} will be able to open it again.` : `${p.name} will no longer be able to open it.`, action: p.revoked ? 'Restore' : 'Withdraw' }}>{p.revoked ? 'Restore' : 'Withdraw'}</SubmitButton></ActionForm>}</li>)}</ul> : <p className="mt-3">None yet.</p>}</section></>}
    </div>
  );
}
