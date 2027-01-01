import 'server-only';
import { must, type Challenge } from './session';
import type { userClient } from './supabase-server';
type Db = Awaited<ReturnType<typeof userClient>>;

/** The edition chosen in the address bar, otherwise the current one. */
export async function getEdition(db: Db, edition?: string | string[]) {
  const all = (must(await db.from('challenges').select('*').order('edition', { ascending: false })) ?? []) as Challenge[];
  return { all, challenge: all.find((c) => String(c.edition) === edition) ?? all.find((c) => c.is_current) ?? all[0] };
}
/** Escapes text for use inside a PostgREST "ilike" filter. */
export const likeTerm = (q: string) => `"%${q.slice(0, 80).replace(/[\\"%_*]/g, ' ').trim()}%"`;
