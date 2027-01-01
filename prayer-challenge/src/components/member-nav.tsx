'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [['/dashboard', 'Today'], ['/journey', 'Journey'], ['/community', 'Community'], ['/settings', 'Settings']] as const;
export function MemberNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:pb-0">
      <ul className="grid grid-cols-4 md:flex md:gap-1">
        {links.map(([href, label]) => (
          <li key={href}><Link href={href} aria-current={path === href ? 'page' : undefined}
            className="flex min-h-14 items-center justify-center border-t-3 border-transparent px-1 whitespace-nowrap md:px-3 font-medium text-muted no-underline hover:text-emerald-700 aria-[current]:border-emerald-700 aria-[current]:font-bold aria-[current]:text-emerald-950 md:min-h-11 md:border-t-0 md:border-b-3">{label}</Link></li>
        ))}
      </ul>
    </nav>
  );
}
