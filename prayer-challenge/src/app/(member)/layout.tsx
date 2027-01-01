import Link from 'next/link';
import { signOut } from '@/actions/participant';
import { MemberNav } from '@/components/member-nav';
import { Brand } from '@/components/ui';
import { requireUser } from '@/lib/session';

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const s = await requireUser();
  const approved = s.current?.status === 'approved';
  return (
    <div className="min-h-dvh bg-ivory pb-24 md:pb-12">
      <header className="no-print border-b border-line bg-white">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-2 py-3 md:gap-x-6">
          <Brand href="/home" />
          {approved && <MemberNav />}
          <div className="flex items-center gap-4">
            {s.role && <Link href="/admin" className="link">Admin</Link>}
            <form action={signOut}><button className="link min-h-11">Sign out</button></form>
          </div>
        </div>
      </header>
      <main className="wrap pt-8">{children}</main>
    </div>
  );
}
