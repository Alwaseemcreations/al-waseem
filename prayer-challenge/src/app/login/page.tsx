import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth-forms';
import { FocusPage } from '@/components/ui';
export const metadata: Metadata = { title: 'Sign in' };
export default function Page() {
  return <FocusPage title="Sign in"><LoginForm /></FocusPage>;
}
