import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { chooseCommitment } from '@/actions/participant';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { CommitmentFields } from '@/components/commitment-fields';
import { Checkbox, PageTitle } from '@/components/ui';
import { must, requireParticipant } from '@/lib/session';
export const metadata: Metadata = { title: 'Choose your prayer' };

export default async function Commitment() {
  const s = await requireParticipant();
  const mine = s.current.commitment;
  if (mine?.status === 'confirmed') redirect('/dashboard');
  const types = must(await s.db.from('commitment_types').select('id, name, description, requires_label').eq('is_active', true).order('sort_order')) ?? [];
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Choose the prayer you will keep">One voluntary prayer, for the whole 100 days. Choose something you can sustain on your busiest days too.</PageTitle>
      {mine?.status === 'declined' && <p className="mb-5 rounded-lg bg-ivory-deep px-4 py-3">The Foundation could not confirm &ldquo;{mine.custom_label}&rdquo;. Please choose another prayer, or describe it differently.</p>}
      <ActionForm action={chooseCommitment} className="space-y-6">
        <input type="hidden" name="enrollment" value={s.current.id} />
        <CommitmentFields types={types} selected={mine?.type_id} />
        {!s.current.guidelines_accepted_at && <Checkbox name="agree" required label={<>I have read and agree to the <Link href="/guidelines" target="_blank" className="link">challenge guidelines</Link>.</>} />}
        <SubmitButton confirm={{ title: 'Confirm your commitment?', body: 'This will be your prayer for the 100 days. Changing it later needs the Foundation’s approval.', action: 'Yes, confirm' }}>Confirm my commitment</SubmitButton>
      </ActionForm>
    </div>
  );
}
