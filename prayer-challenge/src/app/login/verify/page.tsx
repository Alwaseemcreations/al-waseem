import type { Metadata } from 'next';
import { VerifyCodeForm } from '@/components/auth-forms';
import { FocusPage } from '@/components/ui';
export const metadata: Metadata = { title: 'Two-step verification' };
export default function Page() {
  return <FocusPage title="Two-step verification"><VerifyCodeForm /></FocusPage>;
}
