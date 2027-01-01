import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/auth-forms';
import { FocusPage } from '@/components/ui';
export const metadata: Metadata = { title: 'Reset your password' };
export default function Page() {
  return <FocusPage title="Reset your password"><ForgotPasswordForm /></FocusPage>;
}
