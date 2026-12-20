import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** True when the two public Supabase values are present. */
export const isConfigured = Boolean(url && key && !url.includes("YOUR-PROJECT-REF"));

export const supabase = createClient(url ?? "http://localhost", key ?? "missing", {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Throw a readable error from a Supabase response. */
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(friendly(res.error.message));
  return res.data;
}

export function friendly(msg: string): string {
  if (/JWT expired|invalid JWT/i.test(msg)) return "Your session has expired. Please sign in again.";
  if (/Failed to fetch|NetworkError/i.test(msg)) return "Cannot reach the server. Check your internet connection.";
  if (/row-level security|permission denied/i.test(msg)) return "You do not have permission to do that.";
  if (/violates check constraint "agencies_email_check"/.test(msg)) return "The email address does not look valid.";
  if (/competitor_source_required/.test(msg)) return "Add the source URL or describe where you saw this price.";
  return msg;
}
