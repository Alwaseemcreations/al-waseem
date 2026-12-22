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
// Secrets (Supabase -> Edge Functions -> Secrets). Set one or more keys; with
// several, the assistant moves on to the next service when one is busy:
//   GEMINI_API_KEY       FREE: Google AI Studio key (no card needed)
//   GROQ_API_KEY         FREE: Groq key (no card needed, very fast)
//   CEREBRAS_API_KEY     FREE: Cerebras key
//   OPENROUTER_API_KEY   FREE models (names ending in ":free")
//   CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID   FREE daily allowance of Workers AI
//   OPENAI_API_KEY or ANTHROPIC_API_KEY   paid, pay-per-use
// Optional:
//   AI_PROVIDER     which service to try first (gemini, groq, cerebras, openrouter, cloudflare, openai, anthropic)
//   AI_MODEL        model name for that first service (otherwise the defaults below)
//   AI_PRICE_IN_PER_MTOK / AI_PRICE_OUT_PER_MTOK   USD per million tokens for the paid services' estimates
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
  constructor(msg: string, public status = 400) { super(msg); }
}

// ---------------------------------------------------------------- providers
// Free AI services are often overloaded. With more than one key set, each request tries the
// services in turn (and two models on each) until one answers, within one overall time limit.
type Provider = {
  id: string; label: string; keyVar: string; key?: string; base: string; models: string[];
  free: boolean; priceIn: number; priceOut: number; anthropic?: boolean;
  discover?: RegExp; reasoning?: boolean; thinkingRoom?: number;
};

const env = (n: string) => Deno.env.get(n) || undefined;
const CF_ACCOUNT = env("CLOUDFLARE_ACCOUNT_ID");
const ALL_PROVIDERS: Provider[] = [
  { id: "gemini", label: "Google Gemini", keyVar: "GEMINI_API_KEY", base: "https://generativelanguage.googleapis.com/v1beta/openai",
    models: ["gemini-flash-latest", "gemini-flash-lite-latest"], free: true, priceIn: 0, priceOut: 0, discover: /flash/i, reasoning: true, thinkingRoom: 4096 },
  { id: "groq", label: "Groq", keyVar: "GROQ_API_KEY", base: "https://api.groq.com/openai/v1",
    models: ["openai/gpt-oss-120b", "llama-3.3-70b-versatile"], free: true, priceIn: 0, priceOut: 0, discover: /gpt-oss|llama|qwen/i, reasoning: true, thinkingRoom: 2048 },
  { id: "cerebras", label: "Cerebras", keyVar: "CEREBRAS_API_KEY", base: "https://api.cerebras.ai/v1",
    models: ["gpt-oss-120b", "llama-3.3-70b"], free: true, priceIn: 0, priceOut: 0, discover: /gpt-oss|llama|qwen/i, reasoning: true, thinkingRoom: 2048 },
  { id: "openrouter", label: "OpenRouter (free models)", keyVar: "OPENROUTER_API_KEY", base: "https://openrouter.ai/api/v1",
    models: ["openai/gpt-oss-120b:free", "meta-llama/llama-3.3-70b-instruct:free"], free: true, priceIn: 0, priceOut: 0, discover: /:free$/i, thinkingRoom: 2048 },
  { id: "cloudflare", label: "Cloudflare Workers AI", keyVar: "CLOUDFLARE_API_TOKEN",
    base: `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT ?? "missing-account-id"}/ai/v1`,
    models: ["@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"], free: true, priceIn: 0, priceOut: 0, thinkingRoom: 2048 },
  { id: "openai", label: "OpenAI", keyVar: "OPENAI_API_KEY", base: env("AI_BASE_URL") ?? "https://api.openai.com/v1",
    models: ["gpt-4.1-mini"], free: false, priceIn: 0.4, priceOut: 1.6 },
  { id: "anthropic", label: "Anthropic Claude", keyVar: "ANTHROPIC_API_KEY", base: "https://api.anthropic.com/v1",
    models: ["claude-haiku-5-5"], free: false, priceIn: 1, priceOut: 5, anthropic: true },
];
for (const p of ALL_PROVIDERS) {
  p.key = env(p.keyVar);
  if (p.id === "cloudflare" && !CF_ACCOUNT) p.key = undefined;
  if (!p.free) {
    p.priceIn = Number(env("AI_PRICE_IN_PER_MTOK") ?? p.priceIn);
    p.priceOut = Number(env("AI_PRICE_OUT_PER_MTOK") ?? p.priceOut);
  }
}
const FIRST = env("AI_PROVIDER")?.toLowerCase();
const MODEL_OVERRIDE = env("AI_MODEL");
const PROVIDERS = ALL_PROVIDERS.filter((p) => p.key).sort((a, b) => Number(b.id === FIRST) - Number(a.id === FIRST));
if (MODEL_OVERRIDE && PROVIDERS[0]) PROVIDERS[0].models = [MODEL_OVERRIDE];
const IS_FREE = PROVIDERS.length > 0 && PROVIDERS.every((p) => p.free);
const MODEL = PROVIDERS[0]?.models[0] ?? "none";
const MAX_INPUT_CHARS = 60_000;
const PER_TRY_MS = 25_000;      // a slow service is abandoned after this long
const OVERALL_MS = 95_000;      // stop trying new services after this long
// The service and model that answered last time are tried first (kept while this server instance is warm).
let lastGood: { provider: string; model: string } | undefined;

class ProviderError extends UserError {
  constructor(msg: string, status: number, public kind: "busy" | "limit" | "key" | "model" | "other") { super(msg, status); }
}

function providerError(p: Provider, model: string, status: number, msg: string): ProviderError {
  if (status === 429) return new ProviderError(`${p.label}: the free allowance is used up for now.`, 429, "limit");
  if (status === 401 || status === 403 || /api key|unauthori[sz]ed|authentication/i.test(msg)) {
    return new ProviderError(`${p.label}: the key was refused. Check the ${p.keyVar} secret in Supabase.`, 502, "key");
  }
  if (status === 404 || /model.*(not found|no longer available|not supported|does not exist)/i.test(msg)) {
    return new ProviderError(`${p.label}: the model "${model}" is not available.`, 502, "model");
  }
  if (status >= 500 || /high demand|overloaded|unavailable|capacity|try again later/i.test(msg)) {
    return new ProviderError(`${p.label} is very busy right now.`, 503, "busy");
  }
  return new ProviderError(`${p.label}: ${msg}`, 502, "other");
}

type AIResult = { text: string; inputTokens: number; outputTokens: number; model?: string; provider?: Provider };

async function callAI(system: string, user: string, maxTokens: number, wantJson: boolean): Promise<AIResult> {
  user = user.slice(0, MAX_INPUT_CHARS);
  if (!PROVIDERS.length) {
    throw new UserError("The AI is not set up yet: add a free key (for example GEMINI_API_KEY or GROQ_API_KEY) in Supabase secrets. See the setup guide.", 503);
  }
  // Build the order of attempts: last success first, then each service's models in turn.
  const attempts: { p: Provider; model: string }[] = [];
  for (const p of PROVIDERS) for (const model of p.models) attempts.push({ p, model });
  if (lastGood) {
    const i = attempts.findIndex((a) => a.p.id === lastGood!.provider && a.model === lastGood!.model);
    if (i > 0) attempts.unshift(...attempts.splice(i, 1));
  }
  const started = Date.now();
  const errors: ProviderError[] = [];
  const skip = new Set<string>();   // services whose key was refused or allowance used up
  for (let i = 0; i < attempts.length; i++) {
    if (Date.now() - started > OVERALL_MS - 5_000) break;
    const { p, model } = attempts[i];
    if (skip.has(p.id)) continue;
    try {
      const out = await callProvider(p, model, system, user, maxTokens, wantJson);
      lastGood = { provider: p.id, model };
      return out;
    } catch (e) {
      if (!(e instanceof UserError)) throw e;
      const pe = e instanceof ProviderError ? e : new ProviderError(`${p.label}: ${e.message}`, e.status, "other");
      errors.push(pe);
      console.warn(`AI attempt failed (${p.id} ${model}): ${pe.message}`);
      if (pe.kind === "key" || pe.kind === "limit") skip.add(p.id);
      // A retired model: ask the service for a current one and try it next.
      if (pe.kind === "model" && p.discover && !MODEL_OVERRIDE) {
        const fresh = (await listModels(p)).find((m) => !attempts.some((a) => a.p.id === p.id && a.model === m));
        if (fresh) { p.models.push(fresh); attempts.splice(i + 1, 0, { p, model: fresh }); }
      }
    }
  }
  throw summarise(errors);
}

function summarise(errors: ProviderError[]): UserError {
  if (!errors.length) return new UserError("The AI took too long to answer. Please try again in a few minutes.", 504);
  if (errors.some((e) => e.kind === "key")) {
    const keyErr = errors.find((e) => e.kind === "key")!;
    if (errors.every((e) => e.kind === "key")) return new UserError(keyErr.message, 502);
  }
  const names = [...new Set(errors.map((e) => e.message.split(":")[0].replace(/ is very busy right now\.$/, "")))];
  if (errors.every((e) => e.kind === "busy" || e.kind === "limit")) {
    return new UserError(PROVIDERS.length > 1
      ? `All the free AI services are busy right now (${names.join(", ")}). Please try again in a few minutes.`
      : `${names[0]} is very busy right now. Please try again in a few minutes. Tip: adding a second free AI key (for example Groq) lets the assistant switch automatically.`, 503);
  }
  return new UserError(errors[errors.length - 1].message, 502);
}

/** Asks a service which models this key can use, newest general-purpose model first. */
async function listModels(p: Provider): Promise<string[]> {
  try {
    const r = await fetch(`${p.base.replace(/\/$/, "")}/models`, { headers: { Authorization: `Bearer ${p.key}` }, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return [];
    const d = await r.json();
    const ids: string[] = (d?.data ?? []).map((m: { id: string }) => String(m.id).replace(/^models\//, ""));
    const media = /image|tts|live|audio|embed|vision|guard|whisper|learnlm|gemma|aqa|preview|exp/i;
    const version = (id: string) => Number((id.match(/(\d+(?:\.\d+)?)/) ?? [])[1] ?? 0);
    return ids.filter((id) => p.discover!.test(id) && !media.test(id)).sort((x, y) => version(y) - version(x));
  } catch {
    return [];
  }
}

// Settings a service rejected once are not sent to it again while this instance is warm.
const noReasoning = new Set<string>();
const noJsonMode = new Set<string>();

async function callProvider(p: Provider, model: string, system: string, user: string, maxTokens: number, wantJson: boolean): Promise<AIResult> {
  if (p.anthropic) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(PER_TRY_MS),
      headers: { "x-api-key": p.key!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model, max_tokens: maxTokens, system,
        messages: [{ role: "user", content: wantJson ? user + "\n\nReply with one JSON object only, no other text." : user }],
      }),
    }).catch((e) => { throw timeoutOr(p, e); });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw providerError(p, model, r.status, d?.error?.message ?? r.statusText);
    const text = (d.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
    return { text, inputTokens: d.usage?.input_tokens ?? 0, outputTokens: d.usage?.output_tokens ?? 0, model, provider: p };
  }
  const limit = maxTokens + (p.thinkingRoom ?? 0);
  const reasoning = p.reasoning && !noReasoning.has(p.id);
  const jsonMode = wantJson && !noJsonMode.has(p.id);
  const r = await fetch(`${p.base.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${p.key}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(PER_TRY_MS),
    body: JSON.stringify({
      model,
      ...(p.id === "openai" && !env("AI_BASE_URL") ? { max_completion_tokens: limit } : { max_tokens: limit }),
      ...(reasoning ? { reasoning_effort: "low" } : {}),
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: system },
        { role: "user", content: wantJson && !jsonMode ? user + "\n\nReply with one JSON object only, no other text." : user },
      ],
    }),
  }).catch((e) => { throw timeoutOr(p, e); });
  const d = await r.json().catch(() => ({}));
  const err = Array.isArray(d) ? d[0]?.error : d?.error ?? (Array.isArray(d?.errors) ? d.errors[0] : undefined);
  if (!r.ok) {
    const msg = String(err?.message ?? r.statusText);
    // If the service does not accept one of the optional settings, drop it and try once more.
    if (r.status === 400 && reasoning && /reasoning|thinking/i.test(msg)) { noReasoning.add(p.id); return callProvider(p, model, system, user, maxTokens, wantJson); }
    if (r.status === 400 && jsonMode && /response_format|json/i.test(msg)) { noJsonMode.add(p.id); return callProvider(p, model, system, user, maxTokens, wantJson); }
    throw providerError(p, model, r.status, msg);
  }
  const choice = d.choices?.[0];
  const text = String(choice?.message?.content ?? "");
  if (!text.trim()) throw new ProviderError(`${p.label} returned an empty answer.`, 502, "busy");
  if (choice?.finish_reason === "length" && wantJson) throw new ProviderError(`${p.label}'s answer was cut short.`, 502, "busy");
  if (wantJson && !/\{[\s\S]*\}/.test(text)) throw new ProviderError(`${p.label} returned an unreadable answer.`, 502, "busy");
  return { text, inputTokens: d.usage?.prompt_tokens ?? 0, outputTokens: d.usage?.completion_tokens ?? 0, model, provider: p };
}

function timeoutOr(p: Provider, e: unknown): ProviderError {
  if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) {
    return new ProviderError(`${p.label} is very busy right now.`, 504, "busy");
  }
  return new ProviderError(`${p.label} could not be reached.`, 502, "busy");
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
      return json(req, { ok: true, data: { configured: PROVIDERS.length > 0, provider: PROVIDERS.map((p) => p.id).join(" + ") || "none", model: MODEL, free: IS_FREE, services: PROVIDERS.map((p) => p.label) } });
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
    const cost = (out.ai.inputTokens * (out.ai.provider?.priceIn ?? 0) + out.ai.outputTokens * (out.ai.provider?.priceOut ?? 0)) / 1_000_000;
    await admin.from("ai_tasks").insert({
      task_type: task, agency_id: out.agencyId ?? null, prompt_summary: out.summary.slice(0, 300),
      output: out.output?.slice(0, 20000) ?? null, model: `${out.ai.provider?.id ?? "?"}:${out.ai.model ?? MODEL}`,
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
