import type { Metadata } from 'next';
import Link from 'next/link';
import { signOut } from '@/actions/participant';
import { AdminNav } from '@/components/admin-nav';
import { Brand } from '@/components/ui';
import { requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: { default: 'Administration', template: '%s | Administration' } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await requireAdmin(1);
  return (
    <div className="min-h-dvh bg-ivory pb-16">
      <header className="border-b border-line bg-white"><div className="wrap flex items-center justify-between gap-4 py-3">
        <Brand href="/admin" />
        <div className="flex flex-wrap items-center justify-end gap-x-4">{s.current?.status === 'approved' && <Link href="/dashboard" className="link">My journey</Link>}<Link href="/settings" className="link">My settings</Link>
          <form action={signOut}><button className="link min-h-11">Sign out</button></form></div>
      </div></header>
      <div className="wrap grid gap-6 pt-6 lg:grid-cols-[13rem_1fr] lg:gap-10"><AdminNav rank={s.rank} /><main className="min-w-0">{children}</main></div>
    </div>
  );
}
