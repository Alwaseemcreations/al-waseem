import { supabase } from "./supabase";

export interface AIResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
  usage?: { input_tokens: number; output_tokens: number; est_cost_usd: number };
}

/** Calls the server-side AI function. The AI key never reaches the browser. */
export async function runAI<T = unknown>(task: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke<AIResponse<T>>("ai", { body: { task, ...payload } });
  if (error) {
    // Supabase returns non-2xx responses as errors; read our message from the body.
    const ctx = (error as { context?: Response }).context;
    let msg = error.message;
    try {
      const body = ctx ? await ctx.json() : null;
      if (body?.error) msg = body.error;
    } catch { /* keep default */ }
    if (/non-2xx status code/i.test(msg)) {
      // The function did not answer with its own message, usually because it ran out of time.
      const status = ctx?.status ?? 0;
      msg = status === 504 || status === 546 || status === 408
        ? "The AI took too long to answer. Please try again."
        : `The AI service had a problem (code ${status || "unknown"}). Please try again in a minute.`;
    }
    if (/Failed to send a request|Failed to fetch/i.test(msg)) {
      msg = "The AI function is not reachable. It may not be deployed yet (see the setup guide).";
    }
    throw new Error(msg);
  }
  if (!data?.ok) throw new Error(data?.error ?? "AI request failed");
  return data.data as T;
}
