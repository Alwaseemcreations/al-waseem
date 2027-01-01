import 'server-only';
import { revalidatePath } from 'next/cache';
import { userClient } from '@/lib/supabase-server';
import { explain } from '@/lib/messages';

export type Result = { ok?: string; error?: string; at?: number } | null;

export const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export const on = (f: FormData, k: string) => f.get(k) === 'on';
export const done = (ok: string): Result => ({ ok, at: Date.now() });
export const fail = (error: string): Result => ({ error, at: Date.now() });

/** Calls a database function as the signed-in person and reports the outcome. */
export async function rpc(fn: string, args: Record<string, unknown>, ok: string): Promise<Result> {
  const { error } = await (await userClient()).rpc(fn, args);
  // Refresh even after a failure: the page may have been out of date.
  revalidatePath('/', 'layout');
  return error ? fail(explain(error)) : done(ok);
}
