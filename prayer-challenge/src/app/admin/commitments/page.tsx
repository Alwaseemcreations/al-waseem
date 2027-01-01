import type { Metadata } from 'next';
import { saveCommitmentType } from '@/actions/admin';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Checkbox, Field, PageTitle, TextArea } from '@/components/ui';
import { must, requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: 'Prayer options' };

type Type = { id: string; name: string; description: string; requires_label: boolean; is_active: boolean; sort_order: number };
const Form = ({ t }: { t?: Type }) => (
  <ActionForm action={saveCommitmentType} className="mt-4 space-y-4" resetOnSuccess={!t}>
    {t && <input type="hidden" name="id" value={t.id} />}
    <Field label="Name" name="name" defaultValue={t?.name} required minLength={2} maxLength={80} />
    <TextArea label="Description" name="description" defaultValue={t?.description} required minLength={10} maxLength={600} hint="Shown on the website and when participants choose." />
    <Field label="Position in the list" name="sort_order" type="number" min={1} max={999} defaultValue={t?.sort_order ?? 100} hint="Lower numbers come first." />
    <Checkbox name="requires_label" defaultChecked={t?.requires_label} label="Participants describe this one themselves" hint="You confirm each description before they begin." />
    <Checkbox name="is_active" defaultChecked={t?.is_active ?? true} label="Available to choose" hint="Turning this off does not affect anyone who has already chosen it." />
    <SubmitButton className="btn-quiet">{t ? 'Save' : 'Add option'}</SubmitButton>
  </ActionForm>
);
export default async function Commitments() {
  const { db } = await requireAdmin(2);
  const types = (must(await db.from('commitment_types').select('*').order('sort_order')) ?? []) as Type[];
  return (
    <div className="space-y-4"><PageTitle title="Prayer options">The voluntary prayers participants can choose from.</PageTitle>
      {types.map((t) => <details key={t.id} className="panel"><summary className="text-lg"><strong>{t.name}</strong>{!t.is_active && ' (turned off)'} <span className="link">Edit</span></summary><Form t={t} /></details>)}
      <details className="panel"><summary className="link py-1 text-lg">Add an option</summary><Form /></details></div>
  );
}
