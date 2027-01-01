'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links: [string, string, number][] = [
  ['/admin', 'Overview', 1], ['/admin/applications', 'Applications', 2], ['/admin/participants', 'Participants', 2], ['/admin/requests', 'Requests', 2],
  ['/admin/announcements', 'Announcements', 2], ['/admin/reports', 'Reports', 1], ['/admin/certificates', 'Certificates', 2],
  ['/admin/commitments', 'Prayer options', 2], ['/admin/notifications', 'Emails', 2], ['/admin/settings', 'Challenge settings', 3],
  ['/admin/administrators', 'Administrators', 3], ['/admin/audit', 'Audit log', 3],
];
export function AdminNav({ rank }: { rank: number }) {
  const path = usePathname();
  const mine = links.filter((l) => rank >= l[2]);
  const list = (
    <ul className="grid gap-0.5">{mine.map(([href, label]) => (
      <li key={href}><Link href={href} aria-current={path === href ? 'page' : undefined}
        className="flex min-h-11 items-center rounded-lg px-3 no-underline hover:bg-emerald-50 aria-[current]:bg-emerald-700 aria-[current]:font-bold aria-[current]:text-white">{label}</Link></li>))}</ul>
  );
  return (
    <nav aria-label="Administration">
      {/* The key closes the menu after moving to another page. */}
      <details key={path} className="rounded-xl border border-line bg-white p-2 lg:hidden"><summary className="min-h-11 px-3 py-2 font-bold">{mine.find((l) => l[0] === path)?.[1] ?? 'Menu'} <span className="font-normal text-muted">(open menu)</span></summary>{list}</details>
      <div className="hidden lg:block">{list}</div>
    </nav>
  );
}
