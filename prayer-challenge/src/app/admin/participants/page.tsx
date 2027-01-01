import type { Metadata } from 'next';
import { addParticipant, removeParticipant } from '@/actions/admin';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { findPeople, PeopleList, SearchBar } from '@/components/people-list';
import { Empty, Field, PageTitle, Select } from '@/components/ui';
import { getEdition } from '@/lib/admin-data';
import { countries, timeZones } from '@/lib/places';
import { requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: 'Participants' };

export default async function Participants({ searchParams }: PageProps<'/admin/participants'>) {
  const s = await requireAdmin(2);
  const sp = await searchParams; const q = String(sp.q ?? ''); const page = Math.max(1, Number(sp.page) || 1);
  const { challenge } = await getEdition(s.db);
  if (!challenge) return <Empty>No edition has been created yet.</Empty>;
  const { people, total } = await findPeople(s.db, challenge.id, 'approved', q, page, false);
  return (
    <div>
      <PageTitle title="Approved participants">Daily prayer records are private to each participant, so they are not shown here.</PageTitle>
      <details className="panel mb-6"><summary className="link py-1 text-lg">Add a participant yourself</summary>
        <p className="mt-2 mb-4">Use this when someone needs help to register. They will receive an email to set their own password, and they take up one of the {challenge.capacity} places.</p>
        <ActionForm action={addParticipant} className="grid gap-4 sm:grid-cols-2" resetOnSuccess>
          <input type="hidden" name="challenge" value={challenge.id} />
          <Field label="Full name" name="full_name" required /><Field label="Email address" name="email" type="email" required />
          <Select label="Country" name="country" defaultValue="" required><option value="" disabled>Choose a country</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select>
          <Select label="Time zone" name="time_zone" defaultValue={s.profile.time_zone} required>{timeZones().map((z) => <option key={z} value={z}>{z.replaceAll('_', ' ')}</option>)}</Select>
          <div><SubmitButton>Add participant</SubmitButton></div>
        </ActionForm></details>
      <SearchBar q={q} />
      <PeopleList people={people} total={total} page={page} query={{ q }} zone={s.profile.time_zone} empty={q ? 'No one matches that search.' : 'No one has been approved yet.'}
        actions={(p) => <ActionForm action={removeParticipant}><input type="hidden" name="id" value={p.id} />
          <SubmitButton className="btn-danger" label={`Remove ${p.profile.full_name}`} confirm={{ title: `Remove ${p.profile.full_name}?`, body: 'They will lose access to the challenge and their place becomes free. Their records are kept, and you can approve them again from Applications.', action: 'Remove' }}>Remove</SubmitButton></ActionForm>} />
    </div>
  );
}
