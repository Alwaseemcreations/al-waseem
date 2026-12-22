// AL WASEEM Business Assistant: server-side AI function.
//
// The AI key lives only here, as a Supabase secret (never in the browser).
// Every request must come from the signed-in OWNER. Before calling the AI
// provider it checks the owner's limits (AI on/off, daily request limit,
// monthly budget, per-minute rate). Every call is recorded in ai_tasks with
// token counts and an estimated cost.
//
// What the AI may do: draft messages (saved as drafts that still need your
// approval), assess agencies, extract leads from text you paste, answer
// questions about your records and write reports. It never sends anything
// and never sees supplier records.
//
// Secrets (Supabase -> Edge Functions -> Secrets). Set ONE key:
//   GEMINI_API_KEY      FREE: Google AI Studio key (recommended, no card needed)
//   GROQ_API_KEY        FREE: Groq key (alternative)
//   OPENAI_API_KEY or ANTHROPIC_API_KEY   paid, pay-per-use
// Optional:
//   AI_PROVIDER     "gemini", "groq", "openai" or "anthropic" (default: whichever key is set)
//   AI_MODEL        model name (defaults below; change it if the provider renames its models)
//   AI_PRICE_IN_PER_MTOK / AI_PRICE_OUT_PER_MTOK   USD per million tokens, for cost estimates (free providers: 0)
//   AI_BASE_URL     any other OpenAI-compatible API address (used with OPENAI_API_KEY)
//   ALLOWED_ORIGINS comma-separated web addresses allowed to call this function

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "*").split(",").map((s) => s.trim());

function cors(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const allow = ALLOWED_ORIGINS.includes("*") ? "*" : ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

class UserError extends Error {
  constructor(msg: string, public status = 400, public modelMissing = false, public busy = false) { super(msg); }
}

// ---------------------------------------------------------------- provider
// OpenAI-compatible providers. Gemini and Groq have free tiers (with rate limits).
const PRESETS: Record<string, { keyVar: string; base: string; model: string; priceIn: number; priceOut: number; free: boolean }> = {
  gemini: { keyVar: "GEMINI_API_KEY", base: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-flash-latest", priceIn: 0, priceOut: 0, free: true },
  groq: { keyVar: "GROQ_API_KEY", base: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile", priceIn: 0, priceOut: 0, free: true },
  openai: { keyVar: "OPENAI_API_KEY", base: Deno.env.get("AI_BASE_URL") ?? "https://api.openai.com/v1", model: "gpt-4.1-mini", priceIn: 0.4, priceOut: 1.6, free: false },
};
const ANTHROPIC_KEY = Deno.env.get("ANTHROPIC_API_KEY");
const detected = ["gemini", "groq", "openai"].find((p) => Deno.env.get(PRESETS[p].keyVar)) ?? (ANTHROPIC_KEY ? "anthropic" : "gemini");
const PROVIDER = (Deno.env.get("AI_PROVIDER") ?? detected).toLowerCase();
const PRESET = PRESETS[PROVIDER];
const API_KEY = PROVIDER === "anthropic" ? ANTHROPIC_KEY : PRESET ? Deno.env.get(PRESET.keyVar) : undefined;
const IS_FREE = PRESET?.free ?? false;
const MODEL_OVERRIDE = Deno.env.get("AI_MODEL");
// Can change at run time: if the default model is retired, a current one is picked automatically (see listModels).
let MODEL = MODEL_OVERRIDE ?? (PROVIDER === "anthropic" ? "claude-haiku-5-5" : PRESET?.model ?? "gpt-4.1-mini");
const PRICE_IN = Number(Deno.env.get("AI_PRICE_IN_PER_MTOK") ?? (PROVIDER === "anthropic" ? 1 : PRESET?.priceIn ?? 0));
const PRICE_OUT = Number(Deno.env.get("AI_PRICE_OUT_PER_MTOK") ?? (PROVIDER === "anthropic" ? 5 : PRESET?.priceOut ?? 0));
const MAX_INPUT_CHARS = 60_000;
const BASE = (PRESET?.base ?? "").replace(/\/$/, "");
const KEY_NAME = PROVIDER === "anthropic" ? "ANTHROPIC_API_KEY" : PRESET?.keyVar ?? "GEMINI_API_KEY";

function providerError(status: number, msg: string): UserError {
  if (status === 429) {
    return new UserError(IS_FREE
      ? "The free AI allowance is used up for now (the provider limits requests per minute and per day). Please wait a few minutes, or try again tomorrow."
      : "The AI provider is busy or your credit has run out. Please try again later.", 429);
  }
  if (status === 401 || status === 403 || /api key/i.test(msg)) return new UserError(`The AI key was refused. Check the ${KEY_NAME} secret in Supabase.`, 502);
  if (status === 404 || /model.*(not found|no longer available|not supported)/i.test(msg)) {
    return new UserError(`The AI model "${MODEL}" is not available. Remove the AI_MODEL secret, or set it to a current model name.`, 502, true);
  }
  if (status === 503 || status === 500 || /high demand|overloaded|unavailable|try again later/i.test(msg)) {
    return new UserError("Google's free AI is very busy right now. Please try again in a few minutes.", 503, false, true);
  }
  return new UserError("AI provider error: " + msg, 502);
}

type AIResult = { text: string; inputTokens: number; outputTokens: number; model?: string };

async function callAI(system: string, user: string, maxTokens: number, wantJson: boolean): Promise<AIResult> {
  user = user.slice(0, MAX_INPUT_CHARS);
  if (PROVIDER === "anthropic") {
    if (!ANTHROPIC_KEY) throw new UserError("The AI is not set up yet: ANTHROPIC_API_KEY is missing. See the setup guide.", 503);
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": ANTHROPIC_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: MODEL, max_tokens: maxTokens, system,
        messages: [{ role: "user", content: wantJson ? user + "\n\nReply with one JSON object only, no other text." : user }],
      }),
    });
    const d = await r.json();
    if (!r.ok) throw providerError(r.status, d?.error?.message ?? r.statusText);
    const text = (d.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
    return { text, inputTokens: d.usage?.input_tokens ?? 0, outputTokens: d.usage?.output_tokens ?? 0 };
  }
  if (!PRESET) throw new UserError(`Unknown AI_PROVIDER "${PROVIDER}". Use gemini, groq, openai or anthropic.`, 503);
  if (!API_KEY) throw new UserError(`The AI is not set up yet: add the ${KEY_NAME} secret in Supabase. See the setup guide.`, 503);
  try {
    return await callCompatible(system, user, maxTokens, wantJson);
  } catch (e) {
    if (!(e instanceof UserError)) throw e;
    // Providers retire model names over time. Unless the owner chose a model, switch to a current one and retry once.
    if (e.modelMissing && !MODEL_OVERRIDE) {
      const next = (await listModels())[0];
      if (next && next !== MODEL) {
        MODEL = next;
        return await callCompatible(system, user, maxTokens, wantJson);
      }
    }
    // Busy or slow: try lighter current models in turn, within one overall time limit.
    if (e.busy && !MODEL_OVERRIDE) {
      const started = Date.now();
      const tried = new Set([MODEL]);
      const candidates = PROVIDER === "gemini" ? ["gemini-flash-lite-latest"] : [];
      let last: unknown = e;
      for (let i = 0; i < 3 && Date.now() - started < 60_000; i++) {
        let next = candidates.find((m) => !tried.has(m));
        if (!next) next = (await listModels(true)).find((m) => !tried.has(m));
        if (!next) break;
        tried.add(next);
        try {
          return await callCompatible(system, user, maxTokens, wantJson, next);
        } catch (e2) {
          last = e2;
          if (!(e2 instanceof UserError && (e2.busy || e2.modelMissing))) throw e2;
        }
      }
      throw last;
    }
    throw e;
  }
}

/**
 * Asks the provider which models this key can use, newest general-purpose model first
 * (for Gemini, the "flash" family). With includeLite, lighter models are added at the end as a fallback.
 */
async function listModels(includeLite = false): Promise<string[]> {
  try {
    const r = await fetch(`${BASE}/models`, { headers: { Authorization: `Bearer ${API_KEY}` }, signal: AbortSignal.timeout(15_000) });
    if (!r.ok) return [];
    const d = await r.json();
    const ids: string[] = (d?.data ?? []).map((m: { id: string }) => String(m.id).replace(/^models\//, ""));
    const media = /image|tts|live|audio|embed|vision|guard|whisper|learnlm|gemma|aqa/i;
    const wanted = PROVIDER === "gemini" ? /flash/i : PROVIDER === "groq" ? /llama|versatile/i : /mini/i;
    const version = (id: string) => Number((id.match(/(\d+(?:\.\d+)?)/) ?? [])[1] ?? 0);
    const byNewest = (list: string[]) => [...list].sort((x, y) => version(y) - version(x));
    const usable = ids.filter((id) => wanted.test(id) && !media.test(id));
    const stable = byNewest(usable.filter((id) => !/lite|preview|exp/i.test(id)));
    const previews = byNewest(usable.filter((id) => /preview|exp/i.test(id) && !/lite/i.test(id)));
    const lite = includeLite ? byNewest(usable.filter((id) => /lite/i.test(id) && !/preview|exp/i.test(id))) : [];
    return [...stable, ...previews, ...lite];
  } catch {
    return [];
  }
}

// Gemini's current models "think" before answering, and that thinking counts towards max_tokens.
// Keep thinking short and leave room for it, so answers are not cut off half way.
let sendReasoningHint = PROVIDER === "gemini";
// Each attempt gets a short time limit, so a slow model can be swapped for another before the request times out.
const PER_TRY_MS = 30_000;
const THINKING_ROOM = PROVIDER === "gemini" ? 4096 : 0;

async function callCompatible(system: string, user: string, maxTokens: number, wantJson: boolean, model = MODEL): Promise<AIResult> {
  const limit = maxTokens + THINKING_ROOM;
  let r: Response;
  try {
    r = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(PER_TRY_MS),
      body: JSON.stringify({
        model,
        ...(PROVIDER === "openai" && !Deno.env.get("AI_BASE_URL") ? { max_completion_tokens: limit } : { max_tokens: limit }),
        ...(sendReasoningHint ? { reasoning_effort: "low" } : {}),
        ...(wantJson ? { response_format: { type: "json_object" } } : {}),
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
      }),
    });
  } catch (e) {
    if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) {
      throw new UserError("The AI took too long to answer. Please try again in a few minutes.", 504, false, true);
    }
    throw new UserError("Could not reach the AI provider. Please try again in a moment.", 502);
  }
  const d = await r.json().catch(() => ({}));
  const err = Array.isArray(d) ? d[0]?.error : d?.error;
  if (!r.ok) {
    // If this model does not accept the thinking setting, stop sending it and try once more.
    if (r.status === 400 && sendReasoningHint && /reasoning|thinking/i.test(String(err?.message ?? ""))) {
      sendReasoningHint = false;
      return await callCompatible(system, user, maxTokens, wantJson, model);
    }
    throw providerError(r.status, err?.message ?? r.statusText);
  }
  const choice = d.choices?.[0];
  const text = String(choice?.message?.content ?? "");
  if (!text.trim()) throw new UserError("The AI returned an empty answer. Please try again.", 502);
  if (choice?.finish_reason === "length" && wantJson) throw new UserError("The AI answer was cut short. Please try again.", 502);
  return { text, inputTokens: d.usage?.prompt_tokens ?? 0, outputTokens: d.usage?.completion_tokens ?? 0, model };
}

function parseJson<T>(text: string): T {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new UserError("The AI returned an unreadable answer. Please try again.", 502);
  try { return JSON.parse(text.slice(start, end + 1)) as T; }
  catch { throw new UserError("The AI returned an unreadable answer. Please try again.", 502); }
}

// ---------------------------------------------------------------- prompts
const BUSINESS = `You work for AL WASEEM GLOBAL SOLUTIONS ("Your Bridge to Global Connections"), a travel services company operating in Egypt and serving Nigeria.
Services: Egypt visa processing (visa approval for Visa on Arrival with OK-to-Board (OTB) support, tourist sticker visa, student visa), flight reservations and tickets, Egypt hotels, tours, airport transfers and student travel.
Current priority: B2B partnerships with Nigerian travel agencies that need a reliable Egypt visa approval and OTB processing partner.
Rules you must always follow:
- Never invent facts: no made-up agencies, names, phone numbers, emails, prices, statistics, approval rates or testimonials. If something is unknown, say it is unknown.
- Never claim an agency is interested unless the records show they said so.
- Never mention, hint at or describe AL WASEEM's suppliers, partners in Egypt, wholesale costs or commercial arrangements.
- Never quote a price unless the owner provided it in the instructions.
- Position AL WASEEM as an additional, reliable partner. Never suggest an agency should drop its current suppliers.
- Do not promise guaranteed visa approval or fixed processing times.
- Tone: professional, confident, warm and respectful. Nigerian business context; plain international English.`;

// ---------------------------------------------------------------- helpers
async function getSettings(db: SupabaseClient) {
  const { data, error } = await db.from("app_settings").select("*").single();
  if (error) throw new UserError("Could not read settings: " + error.message, 500);
  return data;
}

async function checkLimits(db: SupabaseClient, settings: Record<string, unknown>) {
  if (!settings.ai_enabled) throw new UserError("AI is switched off in Settings.", 403);
  const now = new Date();
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const minuteAgo = new Date(now.getTime() - 60_000).toISOString();
  const [day, minute, month] = await Promise.all([
    db.from("ai_tasks").select("id", { count: "exact", head: true }).gte("created_at", dayStart).neq("status", "blocked"),
    db.from("ai_tasks").select("id", { count: "exact", head: true }).gte("created_at", minuteAgo),
    db.from("ai_tasks").select("est_cost_usd").gte("created_at", monthStart),
  ]);
  if ((minute.count ?? 0) >= 6) throw new UserError("Too many AI requests in the last minute. Please wait a moment.", 429);
  if ((day.count ?? 0) >= Number(settings.ai_daily_request_limit)) {
    throw new UserError(`Daily AI limit reached (${settings.ai_daily_request_limit} requests). It resets at midnight UTC, or raise it in Settings.`, 429);
  }
  const spent = (month.data ?? []).reduce((s: number, r: { est_cost_usd: number }) => s + Number(r.est_cost_usd), 0);
  if (!IS_FREE && spent >= Number(settings.ai_monthly_budget_usd)) {
    throw new UserError(`Monthly AI budget reached (about $${spent.toFixed(2)} of $${settings.ai_monthly_budget_usd}). Raise it in Settings if you wish.`, 429);
  }
}

const compactAgency = (a: Record<string, unknown>) => ({
  name: a.name, contact_person: a.contact_person, city: a.city, state: a.state, services: a.services,
  offers_international: a.offers_international, egypt_interest_signals: a.egypt_interest_signals,
  website: a.website, social_links: a.social_links, source: a.source, status: a.status,
  lead_score: a.lead_score, last_contacted_at: a.last_contacted_at, next_follow_up: a.next_follow_up,
  notes: a.notes, is_demo: a.is_demo || undefined,
});

async function loadAgency(db: SupabaseClient, id: string) {
  const { data, error } = await db.from("agencies").select("*").eq("id", id).single();
  if (error || !data) throw new UserError("Agency not found", 404);
  const { data: comms } = await db.from("communications").select("direction,channel,summary,occurred_at")
    .eq("agency_id", id).order("occurred_at", { ascending: false }).limit(15);
  const { data: msgs } = await db.from("outreach_messages").select("kind,channel,status,body,sent_at,created_at")
    .eq("agency_id", id).order("created_at", { ascending: false }).limit(5);
  return { agency: data, comms: comms ?? [], msgs: msgs ?? [] };
}

async function businessSnapshot(db: SupabaseClient) {
  const [stats, agencies, overdue, prices, recent] = await Promise.all([
    db.rpc("dashboard_stats"),
    db.from("agencies").select("name,city,state,status,lead_score,services,offers_international,egypt_interest_signals,last_contacted_at,next_follow_up,discovered_at,is_demo")
      .order("lead_score", { ascending: false, nullsFirst: false }).limit(250),
    db.from("follow_ups").select("due_date,reason,agencies(name,status)").eq("status", "pending").lte("due_date", new Date().toISOString().slice(0, 10)).limit(50),
    db.from("competitor_prices").select("competitor_name,visa_category,advertised_price,currency,price_basis,otb_mentioned,processing_time,services_included,checked_at,is_demo")
      .order("checked_at", { ascending: false }).limit(150),
    db.from("communications").select("direction,channel,summary,occurred_at,agencies(name)").order("occurred_at", { ascending: false }).limit(40),
  ]);
  return {
    today: new Date().toISOString().slice(0, 10),
    dashboard_stats: stats.data,
    agencies: agencies.data,
    follow_ups_due_or_overdue: overdue.data,
    competitor_advertised_prices: prices.data,
    recent_communications: recent.data,
    note: "Rows with is_demo=true are demonstration data, not real business records. Supplier records are deliberately excluded.",
  };
}

// ---------------------------------------------------------------- tasks
type Ctx = { db: SupabaseClient; settings: Record<string, any>; body: Record<string, any> };
type TaskOut = { result: unknown; ai: AIResult; agencyId?: string; summary: string; output?: string };

const tasks: Record<string, (c: Ctx) => Promise<TaskOut>> = {
  async draft_message({ db, settings, body }) {
    const channel = body.channel === "email" ? "email" : "whatsapp";
    const kind = ["introduction", "proposal", "follow_up", "reply", "other"].includes(body.kind) ? body.kind : "introduction";
    const { agency, comms, msgs } = await loadAgency(db, String(body.agency_id));
    const sender = [settings.sender_name, settings.sender_title].filter(Boolean).join(", ") || "the AL WASEEM team";
    const prompt = `Write a ${kind.replace("_", "-")} ${channel === "email" ? "email" : "WhatsApp message"} to this Nigerian travel agency.

Agency record (from our CRM; only use these facts):
${JSON.stringify(compactAgency(agency), null, 1)}

Recent communication history (newest first):
${JSON.stringify(comms)}
Previous messages (newest first):
${JSON.stringify(msgs.map((m) => ({ ...m, body: String(m.body).slice(0, 600) })))}

Sign as: ${sender}, AL WASEEM GLOBAL SOLUTIONS. Contact: ${settings.business_phone ?? ""} ${settings.business_email ?? ""} ${settings.business_website ?? ""}
Owner's extra instructions: ${body.instructions ? String(body.instructions).slice(0, 1500) : "none"}

Guidance:
- Personalise using only the facts above (city, services, signals). If facts are thin, keep it general rather than inventing.
- WhatsApp: 60-130 words, short paragraphs, no markdown headings, at most one or two emoji or none. Email: a clear subject and 120-250 words.
- Offer Egypt visa approval and OTB processing support as an additional option for their clients; invite a short conversation or ask what they currently need.
- For follow-ups: refer politely to the earlier message, add one useful point, never pressure.
- Use a contact person's name only if it is in the record; otherwise a neutral greeting.

Return JSON: {"subject": string|null, "body": string, "rationale": "1-2 sentences on why this angle, citing record facts", "follow_up_days": integer 2-14}`;
    const ai = await callAI(BUSINESS, prompt, 900, true);
    const out = parseJson<{ subject?: string; body: string; rationale?: string; follow_up_days?: number }>(ai.text);
    if (!out.body || typeof out.body !== "string") throw new UserError("The AI did not return a message. Please try again.", 502);
    const recipient = channel === "email" ? agency.email : (agency.whatsapp ?? agency.phone);
    const { data: msg, error } = await db.from("outreach_messages").insert({
      agency_id: agency.id, channel, kind, recipient: recipient ?? null,
      subject: channel === "email" ? (out.subject ?? "Egypt visa and OTB processing support") : null,
      body: out.body.trim(), generated_by: "ai", ai_rationale: out.rationale ?? null,
      suggested_follow_up_days: Math.min(14, Math.max(2, Number(out.follow_up_days) || settings.default_follow_up_days)),
      is_demo: agency.is_demo,
    }).select().single();
    if (error) throw new UserError("Could not save the draft: " + error.message, 500);
    if (["new_lead", "researching"].includes(agency.status)) {
      await db.from("agencies").update({ status: "message_prepared" }).eq("id", agency.id);
    }
    return { result: msg, ai, agencyId: agency.id, summary: `Drafted ${kind} ${channel} for ${agency.name}` };
  },

  async assess_agency({ db, body }) {
    const { agency, comms } = await loadAgency(db, String(body.agency_id));
    const prompt = `Assess this Nigerian travel agency as a prospective B2B partner for Egypt visa approval and OTB processing.

Agency record:
${JSON.stringify(compactAgency(agency), null, 1)}
Communication history: ${JSON.stringify(comms)}

Use only the record. Where information is missing, list it under "unknowns" rather than guessing.
Return JSON: {"score": integer 0-100, "score_reason": "2-3 sentences citing specific record facts",
"reasons_to_approach": [strings], "concerns": [strings], "unknowns": [strings, information worth finding out from public sources],
"next_action": "one concrete next step", "suggested_channel": "whatsapp"|"email"}`;
    const ai = await callAI(BUSINESS, prompt, 700, true);
    const out = parseJson<{ score: number; score_reason: string; [k: string]: unknown }>(ai.text);
    const score = Math.max(0, Math.min(100, Math.round(Number(out.score) || 0)));
    await db.from("agencies").update({ lead_score: score, score_reason: "AI assessment: " + String(out.score_reason ?? ""), score_method: "ai" }).eq("id", agency.id);
    return { result: { ...out, score }, ai, agencyId: agency.id, summary: `Assessed ${agency.name} (score ${score})`, output: JSON.stringify(out) };
  },

  async extract_leads({ body }) {
    const text = String(body.text ?? "").trim();
    if (text.length < 20) throw new UserError("Paste the text from the public page or listing first.");
    const prompt = `Below is text the owner copied from a public source${body.source_url ? ` (${body.source_url})` : ""}.
Extract every travel agency or tour operator that appears in it.

STRICT RULES: copy details exactly as written in the text. If a field is not in the text, use null. Never guess, complete or "fix" phone numbers, emails, names or websites. Do not add agencies that are not in the text.

TEXT:
"""
${text.slice(0, 40000)}
"""

Return JSON: {"leads": [{"name": string, "contact_person": string|null, "phone": string|null, "whatsapp": string|null, "email": string|null,
"website": string|null, "social_links": string|null, "city": string|null, "state": string|null, "services": [strings found in the text],
"offers_international": true|false|null, "egypt_interest_signals": "quote any Egypt/Middle East/visa mentions from the text, else null",
"evidence": "the short phrase from the text that shows this agency exists"}]}`;
    const ai = await callAI(BUSINESS, prompt, 3000, true);
    const out = parseJson<{ leads: Record<string, unknown>[] }>(ai.text);
    // Keep only leads whose name really appears in the pasted text.
    const lower = text.toLowerCase();
    const leads = (out.leads ?? []).filter((l) => typeof l.name === "string" && lower.includes(String(l.name).toLowerCase().slice(0, 12)));
    return { result: { leads, dropped: (out.leads?.length ?? 0) - leads.length }, ai, summary: `Extracted ${leads.length} lead(s) from pasted text`, output: JSON.stringify(leads) };
  },

  async analyst({ db, body }) {
    const q = String(body.question ?? "").trim().slice(0, 2000);
    if (!q) throw new UserError("Type a question first.");
    const snap = await businessSnapshot(db);
    const prompt = `The owner asks: "${q}"

Here are the company's current records (JSON):
${JSON.stringify(snap)}

Answer in Markdown with these sections where relevant:
**Answer** (direct and short),
**Verified facts** (only from the records, with numbers),
**Estimates** (clearly marked, with how you estimated),
**Assumptions** (anything not in the records),
**Recommended next steps** (practical, numbered, max 5).
If the records are empty or insufficient, say so plainly and suggest what data to collect. Treat is_demo rows as demonstration only and say so if they affect the answer.`;
    const ai = await callAI(BUSINESS, prompt, 1200, false);
    return { result: { answer: ai.text }, ai, summary: "Analyst: " + (q.length > 280 ? q.slice(0, 280) + "…" : q), output: ai.text };
  },

  async report({ db, body, settings }) {
    const type = String(body.report_type ?? "pipeline");
    let title = "", prompt = "";
    if (type === "proposal" || type === "agency") {
      const { agency, comms } = await loadAgency(db, String(body.agency_id));
      title = (type === "proposal" ? "Partnership proposal: " : "Agency report: ") + agency.name;
      prompt = type === "proposal"
        ? `Write a formal partnership proposal from AL WASEEM GLOBAL SOLUTIONS to ${agency.name} for Egypt visa approval and OTB processing support.
Agency facts: ${JSON.stringify(compactAgency(agency))}
Sender: ${[settings.sender_name, settings.sender_title].filter(Boolean).join(", ") || "AL WASEEM GLOBAL SOLUTIONS"}; contact ${settings.business_phone ?? ""}, ${settings.business_email ?? ""}, ${settings.business_website ?? ""}.
Owner's instructions (prices, terms) — use ONLY these figures: ${body.instructions ? String(body.instructions).slice(0, 2000) : "none given: write 'Rates provided on request' instead of any price"}.
Sections: introduction, what we offer (visa approval, OTB support, flight reservations), how the partnership works (step by step), what the partner gets, commercial terms (only from owner's instructions), next steps. Markdown. Never mention suppliers.`
        : `Write an internal research report on ${agency.name} as a prospective partner. Facts: ${JSON.stringify(compactAgency(agency))}. History: ${JSON.stringify(comms)}.
Sections: Summary, What we know (facts only), Gaps to research, Suitability, Recommended approach. Markdown.`;
    } else if (type === "quotation") {
      const { agency } = await loadAgency(db, String(body.agency_id));
      if (!body.instructions) throw new UserError("Enter the services, quantities and prices for the quotation in the instructions box.");
      title = "Quotation (draft): " + agency.name;
      prompt = `Format a commercial quotation DRAFT from AL WASEEM GLOBAL SOLUTIONS to ${agency.name}.
Use ONLY these items and prices from the owner, do not add any: ${String(body.instructions).slice(0, 2000)}
Include: quotation date ${new Date().toISOString().slice(0, 10)}, a Markdown table of items, total(s) per currency, validity (state "valid for 7 days unless stated otherwise" only if the owner gave none), payment terms only if given, and a line "Draft — final quotation requires owner approval". Never mention suppliers.`;
    } else {
      const snap = await businessSnapshot(db);
      const kinds: Record<string, string> = {
        pipeline: "Partnership pipeline report: stages, movement, who to prioritise, overdue follow-ups.",
        market: "Market research report on advertised Egypt visa prices: compare by category and currency (min, median, max, count), OTB inclusion, processing times, patterns and possible opportunities. Stress these are advertised retail prices, not wholesale costs.",
        monthly: "Monthly business performance report: agencies added, contacted, replies, interested, partnerships, follow-up discipline, AI usage summary is not needed. End with priorities for next month.",
      };
      if (!kinds[type]) throw new UserError("Unknown report type");
      title = { pipeline: "Pipeline report", market: "Market research report", monthly: "Monthly performance report" }[type] + " — " + snap.today;
      prompt = `${kinds[type]}\nRecords (JSON): ${JSON.stringify(snap)}\n\nWrite in Markdown. Separate verified facts from estimates and assumptions. If data is insufficient, say so. Mark anything based on is_demo rows as demonstration.`;
    }
    const ai = await callAI(BUSINESS, prompt, 2000, false);
    const { data: saved } = await db.from("saved_reports").insert({ report_type: type, title, content: ai.text, generated_by: "ai" }).select().single();
    return { result: { report: saved ?? { title, content: ai.text } }, ai, agencyId: body.agency_id, summary: "Report: " + title, output: undefined };
  },
};

/** Reads a Supabase key from a single-value variable, or from a JSON map such as {"default": "..."}. */
function projectKey(names: string[], mapName: string): string | undefined {
  for (const n of names) {
    const v = Deno.env.get(n);
    if (v) return v;
  }
  try {
    const map = JSON.parse(Deno.env.get(mapName) ?? "{}") as Record<string, string>;
    return map.default ?? Object.values(map)[0];
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------- handler
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  // Supabase provides either the legacy keys or the newer publishable/secret keys, depending on the project.
  const anonKey = projectKey(["SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY"], "SUPABASE_PUBLISHABLE_KEYS");
  const serviceKey = projectKey(["SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY"], "SUPABASE_SECRET_KEYS");
  if (!url || !anonKey || !serviceKey) return json(req, { error: "The server is missing its Supabase keys." }, 500);
  const authHeader = req.headers.get("Authorization") ?? "";
  // Acts as the signed-in user, so Row Level Security applies to everything it reads or writes.
  const db = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
  // Used only to write the AI usage record.
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  let task = "", userId: string | null = null, agencyId: string | undefined;
  try {
    const { data: u } = await db.auth.getUser(authHeader.replace(/^Bearer\s+/i, ""));
    if (!u?.user) throw new UserError("Please sign in again.", 401);
    userId = u.user.id;
    const { data: isOwner } = await db.rpc("is_owner");
    if (!isOwner) throw new UserError("Only the owner can use the AI assistant.", 403);

    const body = await req.json().catch(() => ({}));
    task = String(body.task ?? "");
    agencyId = body.agency_id;
    if (task === "status") {
      return json(req, { ok: true, data: { configured: Boolean(API_KEY), provider: PROVIDER, model: MODEL, free: IS_FREE } });
    }
    const fn = tasks[task];
    if (!fn) throw new UserError("Unknown task");
    const settings = await getSettings(db);
    try { await checkLimits(db, settings); }
    catch (e) {
      await admin.from("ai_tasks").insert({ task_type: task, status: "blocked", error: (e as Error).message, created_by: userId, model: MODEL });
      throw e;
    }

    const out = await fn({ db, settings, body });
    const cost = (out.ai.inputTokens * PRICE_IN + out.ai.outputTokens * PRICE_OUT) / 1_000_000;
    await admin.from("ai_tasks").insert({
      task_type: task, agency_id: out.agencyId ?? null, prompt_summary: out.summary.slice(0, 300),
      output: out.output?.slice(0, 20000) ?? null, model: `${PROVIDER}:${out.ai.model ?? MODEL}`,
      input_tokens: out.ai.inputTokens, output_tokens: out.ai.outputTokens, est_cost_usd: cost.toFixed(6), created_by: userId,
    });
    await admin.from("activity_logs").insert({ actor_id: userId, actor: "ai", action: "ai_" + task, entity_type: out.agencyId ? "agencies" : null,
      entity_id: out.agencyId ?? null, summary: out.summary.slice(0, 300) });
    return json(req, { ok: true, data: out.result, usage: { input_tokens: out.ai.inputTokens, output_tokens: out.ai.outputTokens, est_cost_usd: cost } });
  } catch (e) {
    const status = e instanceof UserError ? e.status : 500;
    const message = e instanceof UserError ? e.message : "Something went wrong on the server.";
    if (!(e instanceof UserError)) console.error(e);
    if (task && userId && status >= 500) {
      await admin.from("ai_tasks").insert({ task_type: task, agency_id: agencyId ?? null, status: "error", error: message.slice(0, 500), created_by: userId, model: MODEL });
    }
    return json(req, { ok: false, error: message }, status);
  }
});
