import type { Metadata } from 'next';
import { NewPasswordForm } from '@/components/auth-forms';
import { FocusPage } from '@/components/ui';
import { requireUser } from '@/lib/session';
export const metadata: Metadata = { title: 'Choose a password' };
export default async function Page() {
  await requireUser();
  return <FocusPage title="Choose a password"><NewPasswordForm /></FocusPage>;
}
