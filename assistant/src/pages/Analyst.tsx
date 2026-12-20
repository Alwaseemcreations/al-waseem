import { useState, type FormEvent } from "react";
import { check, supabase } from "../lib/supabase";
import { runAI } from "../lib/ai";
import { Markdown } from "../lib/markdown";
import { fmtDateTime } from "../lib/format";
import { PageHeader, Spinner, useLoad, useToast } from "../components/ui";

const SUGGESTED = [
  "Which agencies should I approach first?",
  "How many agencies have I contacted this month?",
  "Which prospects have not responded?",
  "Which follow-ups are overdue?",
  "What is the average advertised Egypt visa price?",
  "Which prospects are most promising?",
  "What should I do next to secure more partnerships?",
  "How is the partnership pipeline progressing?",
];

export default function Analyst() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const history = useLoad(async () => check(await supabase.from("ai_tasks").select("id,prompt_summary,output,created_at")
    .eq("task_type", "analyst").eq("status", "ok").order("created_at", { ascending: false }).limit(20)) as { id: string; prompt_summary: string; output: string; created_at: string }[]);

  async function ask(question: string, e?: FormEvent) {
    e?.preventDefault();
    if (!question.trim()) return;
    setBusy(true);
    try { await runAI("analyst", { question }); setQ(""); history.reload(); }
    catch (err) { toast((err as Error).message, "error"); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="AI Business Analyst" subtitle="Ask questions about your real records. Answers separate verified facts, estimates and assumptions." />
      <form className="card ask" onSubmit={(e) => ask(q, e)}>
        <label className="field"><span>Your question</span>
          <textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Which agencies in Abuja should I follow up this week?"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(q); } }} /></label>
        <div className="row between wrap gap-s">
          <div className="row gap-s wrap">{SUGGESTED.map((s) => <button type="button" key={s} className="chip chip-btn" disabled={busy} onClick={() => ask(s)}>{s}</button>)}</div>
          <button className="btn btn-primary" disabled={busy || !q.trim()}>{busy ? "Thinking…" : "Ask"}</button>
        </div>
        <p className="muted tiny">The analyst sees agencies, follow-ups, communications and competitor prices. It does not see supplier records. Each question uses one AI request from your daily limit.</p>
      </form>
      {busy && <Spinner label="Analysing your records…" />}
      {history.loading && !history.data ? <Spinner /> : history.data?.length ? (
        <div className="stack">{history.data.map((h) => (
          <article className="card" key={h.id}>
            <div className="muted small">{fmtDateTime(h.created_at)}</div>
            <h2 className="q">{h.prompt_summary.replace(/^Analyst: /, "")}</h2>
            <Markdown text={h.output ?? ""} />
          </article>
        ))}</div>
      ) : null}
    </>
  );
}
