import type { Metadata } from 'next';
import Link from 'next/link';
import { reviewApplication } from '@/actions/admin';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { findPeople, PeopleList, SearchBar } from '@/components/people-list';
import { Empty, PageTitle } from '@/components/ui';
import { getEdition } from '@/lib/admin-data';
import { requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: 'Applications' };

const tabs = [['pending', 'Waiting'], ['rejected', 'Declined'], ['withdrawn', 'Withdrawn'], ['removed', 'Removed']];
export default async function Applications({ searchParams }: PageProps<'/admin/applications'>) {
  const s = await requireAdmin(2);
  const sp = await searchParams;
  const status = tabs.some(([k]) => k === sp.status) ? String(sp.status) : 'pending';
  const q = String(sp.q ?? ''); const page = Math.max(1, Number(sp.page) || 1);
  const { challenge } = await getEdition(s.db);
  if (!challenge) return <Empty>No edition has been created yet.</Empty>;
  const { people, total } = await findPeople(s.db, challenge.id, status, q, page, status !== 'pending');
  return (
    <div>
      <PageTitle title="Applications">Everyone here has verified their email address. Waiting applications are listed oldest first.</PageTitle>
      <ul className="mb-5 flex flex-wrap gap-2">{tabs.map(([k, t]) => <li key={k}><Link href={`?status=${k}`} aria-current={k === status ? 'page' : undefined} className="flex min-h-11 items-center rounded-lg border border-line bg-white px-4 no-underline aria-[current]:border-emerald-700 aria-[current]:bg-emerald-700 aria-[current]:font-bold aria-[current]:text-white">{t}</Link></li>)}</ul>
      <SearchBar q={q} status={status} />
      <PeopleList people={people} total={total} page={page} query={{ status, q }} zone={s.profile.time_zone} empty={q ? 'No one matches that search.' : 'Nothing here at the moment.'}
        actions={(p) => p.status === 'withdrawn' ? null : (
          <ActionForm action={reviewApplication} className="flex flex-wrap gap-2">
            <input type="hidden" name="id" value={p.id} />
            <SubmitButton name="decision" value="approve" className="btn !min-h-11 !px-5 !text-base" label={`Approve ${p.profile.full_name}`}>Approve</SubmitButton>
            {p.status === 'pending' && <SubmitButton name="decision" value="decline" className="btn-quiet" label={`Decline ${p.profile.full_name}`} confirm={{ title: 'Decline this application?', body: `${p.profile.full_name} will receive a polite email. You can still approve them later.`, action: 'Decline' }}>Decline</SubmitButton>}
          </ActionForm>)} />
    </div>
  );
}
