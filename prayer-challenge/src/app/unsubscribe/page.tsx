import type { Metadata } from 'next';
import { unsubscribe } from '@/actions/participant';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { FocusPage } from '@/components/ui';
export const metadata: Metadata = { title: 'Email choices', referrer: 'no-referrer' };
export default async function Page({ searchParams }: PageProps<'/unsubscribe'>) {
  const { token, what } = await searchParams;
  const title = what === 'alarms' ? 'Stop all prayer alarms' : 'Stop daily reminders';
  return (
    <FocusPage title={title}>
      <p className="mb-5 text-lg">You will still be able to record each day, and you can turn these on again whenever you like.</p>
      <ActionForm action={unsubscribe}><input type="hidden" name="token" value={String(token ?? '')} /><input type="hidden" name="what" value={String(what ?? '')} /><SubmitButton>{title}</SubmitButton></ActionForm>
    </FocusPage>
  );
}
