import Link from 'next/link';
import type { ReactNode } from 'react';
import { Empty } from '@/components/ui';
import { likeTerm } from '@/lib/admin-data';
import { formatMoment, plural } from '@/lib/format';
import { countryName } from '@/lib/places';
import { must } from '@/lib/session';
import type { userClient } from '@/lib/supabase-server';

export const PAGE = 25;
export type Person = { id: string; status: string; created_at: string; added_manually: boolean;
  profile: { full_name: string; email: string; phone: string | null; country: string | null; time_zone: string };
  commitment: { custom_label: string | null; status: string; type: { name: string } } | null };

export async function findPeople(db: Awaited<ReturnType<typeof userClient>>, challenge: string, status: string, q: string, page: number, newest: boolean) {
  let query = db.from('enrollments').select(`id, status, created_at, added_manually,
    profile:profiles!enrollments_user_id_fkey!inner(full_name, email, phone, country, time_zone),
    commitment:prayer_commitments(custom_label, status, type:commitment_types(name))`, { count: 'exact' })
    .eq('challenge_id', challenge).eq('status', status);
  if (q) query = query.or(`full_name.ilike.${likeTerm(q)},email.ilike.${likeTerm(q)}`, { referencedTable: 'profiles' });
  const r = await query.order('created_at', { ascending: !newest }).range((page - 1) * PAGE, page * PAGE - 1);
  return { people: (must(r) ?? []) as unknown as Person[], total: r.count ?? 0 };
}

export function SearchBar({ q, status }: { q: string; status?: string }) {
  return (
    <form className="mb-5 flex gap-2" role="search">
      {status && <input type="hidden" name="status" value={status} />}
      <input className="input" type="search" name="q" defaultValue={q} placeholder="Name or email" aria-label="Search by name or email" />
      <button className="btn-quiet">Search</button>
    </form>
  );
}

export function PeopleList({ people, total, page, query, zone, empty, actions }: {
  people: Person[]; total: number; page: number; query: Record<string, string>; zone: string; empty: string; actions: (p: Person) => ReactNode;
}) {
  if (!people.length) return <Empty>{empty}</Empty>;
  const link = (n: number) => `?${new URLSearchParams({ ...query, page: String(n) })}`;
  return (
    <>
      <p className="mb-3 text-muted">{plural(total, 'person', 'people')}</p>
      <ul className="space-y-3">{people.map((p) => (
        <li key={p.id} className="panel grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 className="text-xl">{p.profile.full_name}</h2>
            <p className="break-all"><a className="link" href={`mailto:${p.profile.email}`}>{p.profile.email}</a></p>
            <p className="text-muted">{[countryName(p.profile.country), p.profile.time_zone.replaceAll('_', ' '), p.profile.phone].filter(Boolean).join(', ')}</p>
            <p className="text-muted">{p.added_manually ? 'Added by an administrator' : 'Applied'} {formatMoment(p.created_at, zone)}</p>
            {p.status === 'approved' && <p>{p.commitment ? `${p.commitment.custom_label ?? p.commitment.type.name}${p.commitment.status === 'confirmed' ? '' : ' (not confirmed)'}` : 'Has not chosen a prayer yet'}</p>}
          </div>
          {actions(p)}
        </li>))}</ul>
      {total > PAGE && <nav className="mt-5 flex items-center gap-5" aria-label="Pages">{page > 1 && <Link className="link" href={link(page - 1)}>Previous</Link>}<span>Page {page} of {Math.ceil(total / PAGE)}</span>{page * PAGE < total && <Link className="link" href={link(page + 1)}>Next</Link>}</nav>}
    </>
  );
}
