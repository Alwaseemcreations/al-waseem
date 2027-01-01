import type { Metadata } from 'next';
import { ConfirmForm } from '@/components/auth-forms';
import { FocusPage } from '@/components/ui';
export const metadata: Metadata = { title: 'Confirm', referrer: 'no-referrer' };
export default async function Page({ searchParams }: PageProps<'/auth/confirm'>) {
  const { token_hash, type } = await searchParams;
  return <FocusPage title="Assalamu alaikum"><ConfirmForm token={String(token_hash ?? '')} type={String(type ?? '')} /></FocusPage>;
}
