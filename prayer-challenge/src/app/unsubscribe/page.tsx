import type { Metadata } from 'next';
import { unsubscribeReminders } from '@/actions/participant';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { FocusPage } from '@/components/ui';
export const metadata: Metadata = { title: 'Daily reminders', referrer: 'no-referrer' };
export default async function Page({ searchParams }: PageProps<'/unsubscribe'>) {
  const { token } = await searchParams;
  return (
    <FocusPage title="Stop daily reminders">
      <p className="mb-5 text-lg">You will still be able to record each day, and you can turn reminders on again in Settings.</p>
      <ActionForm action={unsubscribeReminders}><input type="hidden" name="token" value={String(token ?? '')} /><SubmitButton>Stop daily reminders</SubmitButton></ActionForm>
    </FocusPage>
  );
}
