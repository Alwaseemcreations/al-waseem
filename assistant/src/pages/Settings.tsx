import { useEffect, useState } from "react";
import { check, supabase } from "../lib/supabase";
import { runAI } from "../lib/ai";
import { useAuth } from "../lib/auth";
import type { Settings as S } from "../lib/types";
import { Confirm, ErrorBox, Field, PageHeader, Spinner, useLoad, useToast } from "../components/ui";

export default function Settings() {
  const toast = useToast();
  const { session, profile } = useAuth();
  const [f, setF] = useState<S | null>(null);
  const [confirm, setConfirm] = useState<null | "load" | "clear">(null);
  const [pw, setPw] = useState("");
  const [name, setName] = useState(profile?.full_name ?? "");
  const { data, error, loading, reload } = useLoad(async () => {
    const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
    const day = new Date(); day.setUTCHours(0, 0, 0, 0);
    const [s, usage, demo] = await Promise.all([
      supabase.from("app_settings").select("*").single(),
      supabase.from("ai_tasks").select("est_cost_usd,input_tokens,output_tokens,status,created_at").gte("created_at", start.toISOString()),
      supabase.from("agencies").select("id", { count: "exact", head: true }).eq("is_demo", true),
    ]);
    const u = (check(usage) ?? []) as { est_cost_usd: number; input_tokens: number; output_tokens: number; status: string; created_at: string }[];
    const ok = u.filter((r) => r.status !== "blocked");
    return {
      settings: check(s) as S, demo: demo.count ?? 0,
      usage: { requests: ok.length, today: ok.filter((r) => r.created_at >= day.toISOString()).length, cost: ok.reduce((a, r) => a + Number(r.est_cost_usd), 0),
        tokens: ok.reduce((a, r) => a + r.input_tokens + r.output_tokens, 0), errors: u.filter((r) => r.status === "error").length },
    };
  });
  const ai = useLoad(async () => runAI<{ configured: boolean; provider: string; model: string; free: boolean; services?: string[] }>("status").catch((e: Error) => ({ error: e.message })));
  useEffect(() => { if (data) setF(data.settings); }, [data]);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} retry={reload} />;
  if (!f || !data) return null;
  const set = (k: keyof S, v: unknown) => setF({ ...f, [k]: v });
  const num = (v: string) => (v === "" ? null : Number(v));

  async function save() {
    try {
      const { ...row } = f as unknown as Record<string, unknown>;
      delete row.id; delete row.updated_at;
      check(await supabase.from("app_settings").update(row).eq("id", true));
      toast("Settings saved"); reload();
    } catch (e) { toast((e as Error).message, "error"); }
  }
  const aiInfo = ai.data as { configured?: boolean; provider?: string; model?: string; free?: boolean; services?: string[]; error?: string } | null;

  return (
    <>
      <PageHeader title="Settings" actions={<button className="btn btn-primary" onClick={save}>Save settings</button>} />
      <div className="grid-2">
        <section className="card">
          <h2>Revenue assumptions</h2>
          <p className="muted small">Used only for the "estimated potential revenue" figure, which is always labelled as an estimate. Leave empty to show no estimate.</p>
          <div className="form-grid">
            <Field label="Applications per partner per month"><input type="number" min={0} value={f.est_applications_per_partner_month ?? ""} onChange={(e) => set("est_applications_per_partner_month", num(e.target.value))} /></Field>
            <Field label="Your margin per application"><input type="number" min={0} value={f.est_margin_per_application ?? ""} onChange={(e) => set("est_margin_per_application", num(e.target.value))} /></Field>
            <Field label="Currency"><select value={f.est_currency} onChange={(e) => set("est_currency", e.target.value)}><option>NGN</option><option>USD</option><option>EGP</option></select></Field>
          </div>
        </section>

        <section className="card">
          <h2>Messaging limits</h2>
          <p className="muted small">These stop repeated or excessive messages. The database enforces them, so they cannot be bypassed by mistake.</p>
          <div className="form-grid">
            <Field label="Minimum days between messages to one agency"><input type="number" min={0} max={60} value={f.min_days_between_messages} onChange={(e) => set("min_days_between_messages", Number(e.target.value))} /></Field>
            <Field label="Max follow-ups without a reply"><input type="number" min={0} max={10} value={f.max_unanswered_follow_ups} onChange={(e) => set("max_unanswered_follow_ups", Number(e.target.value))} /></Field>
            <Field label="Default follow-up after (days)"><input type="number" min={1} max={60} value={f.default_follow_up_days} onChange={(e) => set("default_follow_up_days", Number(e.target.value))} /></Field>
          </div>
        </section>

        <section className="card">
          <h2>AI and cost controls</h2>
          <p className="small">{ai.loading ? "Checking AI connection…" : aiInfo?.error ? <span className="text-warn">AI not available: {aiInfo.error}</span>
            : aiInfo?.configured ? <span className="text-good">Connected: {aiInfo.services?.length ? aiInfo.services.join(" + ") : `${aiInfo.provider} · ${aiInfo.model}`}{aiInfo.free ? " (free plan: no charges)" : ""}
              {(aiInfo.services?.length ?? 0) > 1 ? <><br />If one service is busy, the next one is used automatically.</> : null}</span>
            : <span className="text-warn">The AI function is running but no AI key is set yet. See the setup guide.</span>}</p>
          <div className="form-grid">
            <label className="check span-2"><input type="checkbox" checked={f.ai_enabled} onChange={(e) => set("ai_enabled", e.target.checked)} /> AI features switched on</label>
            <Field label="Max AI requests per day"><input type="number" min={0} max={1000} value={f.ai_daily_request_limit} onChange={(e) => set("ai_daily_request_limit", Number(e.target.value))} /></Field>
            <Field label="Monthly AI budget (USD)" hint={aiInfo?.free ? "Not used with a free provider." : undefined}><input type="number" min={0} step="0.5" value={f.ai_monthly_budget_usd} onChange={(e) => set("ai_monthly_budget_usd", Number(e.target.value))} /></Field>
          </div>
          <dl className="dl">
            <dt>Requests this month</dt><dd>{data.usage.requests} ({data.usage.today} today)</dd>
            <dt>Tokens this month</dt><dd>{data.usage.tokens.toLocaleString()}</dd>
            <dt>Estimated cost this month</dt><dd>${data.usage.cost.toFixed(4)} of ${Number(f.ai_monthly_budget_usd).toFixed(2)}</dd>
            {data.usage.errors > 0 && <><dt>Failed requests</dt><dd>{data.usage.errors}</dd></>}
          </dl>
          <p className="muted tiny">{aiInfo?.free ? "Free providers have their own daily and per-minute limits. The daily limit above keeps you well inside them."
            : "Estimates use the provider's list prices. Your provider's billing page shows the exact charge."}</p>
        </section>

        <section className="card">
          <h2>How messages sign off</h2>
          <div className="form-grid">
            <Field label="Your name"><input value={f.sender_name ?? ""} onChange={(e) => set("sender_name", e.target.value)} /></Field>
            <Field label="Your title"><input value={f.sender_title ?? ""} onChange={(e) => set("sender_title", e.target.value)} placeholder="e.g. Partnerships Manager" /></Field>
            <Field label="Business phone"><input value={f.business_phone ?? ""} onChange={(e) => set("business_phone", e.target.value)} /></Field>
            <Field label="Business email"><input value={f.business_email ?? ""} onChange={(e) => set("business_email", e.target.value)} /></Field>
            <Field label="Website" span={2}><input value={f.business_website ?? ""} onChange={(e) => set("business_website", e.target.value)} /></Field>
          </div>
        </section>

        <section className="card">
          <h2>Your account</h2>
          <p className="small">Signed in as <strong>{session?.user.email}</strong> (owner).</p>
          <div className="form-grid">
            <Field label="Display name"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <div className="field"><span>&nbsp;</span><button className="btn" onClick={async () => {
              try { check(await supabase.from("profiles").update({ full_name: name.trim() || null }).eq("id", session!.user.id)); toast("Name saved"); } catch (e) { toast((e as Error).message, "error"); }
            }}>Save name</button></div>
            <Field label="New password" hint="At least 10 characters."><input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
            <div className="field"><span>&nbsp;</span><button className="btn" disabled={pw.length < 10} onClick={async () => {
              const { error } = await supabase.auth.updateUser({ password: pw });
              if (error) toast(error.message, "error"); else { setPw(""); toast("Password changed"); }
            }}>Change password</button></div>
          </div>
        </section>

        <section className="card">
          <h2>Demonstration data</h2>
          <p className="small">Adds 4 clearly labelled example agencies ("[DEMO] …") and 2 example prices, so you can try the workflow. They are not real and can be removed at any time.</p>
          <p className="small">Demo agencies in your records now: <strong>{data.demo}</strong></p>
          <div className="row gap-s">
            <button className="btn" disabled={data.demo > 0} onClick={() => setConfirm("load")}>Load demo data</button>
            <button className="btn btn-ghost-danger" disabled={data.demo === 0} onClick={() => setConfirm("clear")}>Remove demo data</button>
          </div>
        </section>
      </div>
      {confirm && <Confirm title={confirm === "load" ? "Load demo data?" : "Remove all demo data?"} danger={confirm === "clear"}
        confirmLabel={confirm === "load" ? "Load" : "Remove"} onClose={() => setConfirm(null)}
        onConfirm={async () => {
          try { check(await supabase.rpc(confirm === "load" ? "load_demo_data" : "clear_demo_data")); toast(confirm === "load" ? "Demo data loaded" : "Demo data removed"); reload(); }
          catch (e) { toast((e as Error).message, "error"); }
        }}>
        <p>{confirm === "load" ? "Example records are marked DEMO everywhere and can be excluded from the dashboard." : "Every record marked DEMO will be deleted. Your real records are not affected."}</p>
      </Confirm>}
    </>
  );
}
