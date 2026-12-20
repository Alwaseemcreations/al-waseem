import { useState } from "react";
import { check, supabase } from "../lib/supabase";
import { runAI } from "../lib/ai";
import { Markdown } from "../lib/markdown";
import { download } from "../lib/csv";
import { fmtDateTime, today } from "../lib/format";
import { Confirm, Empty, Field, Modal, PageHeader, Spinner, useLoad, useToast } from "../components/ui";

type Report = { id: string; report_type: string; title: string; content: string; generated_by: string; created_at: string };
const TYPES: [string, string, boolean][] = [
  ["proposal", "Partnership proposal (for an agency)", true],
  ["quotation", "Commercial quotation draft (for an agency)", true],
  ["agency", "Agency research report", true],
  ["pipeline", "Partnership pipeline report", false],
  ["market", "Market research report", false],
  ["monthly", "Monthly business performance report", false],
];

function printReport(r: { title: string; content: string }, html: string) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<!doctype html><html><head><title>${r.title.replace(/</g, "")}</title><style>
    body{font:14px/1.6 system-ui,sans-serif;color:#1b2420;max-width:760px;margin:40px auto;padding:0 24px}
    h1,h2,h3{color:#0B5D3B;line-height:1.25} table{border-collapse:collapse;width:100%} td,th{border:1px solid #cfd8d3;padding:6px 8px;text-align:left}
    .head{border-bottom:3px solid #0B5D3B;padding-bottom:12px;margin-bottom:24px} .head small{color:#667}
  </style></head><body><div class="head"><strong>AL WASEEM GLOBAL SOLUTIONS</strong><br><small>Your Bridge to Global Connections · ${today()}</small></div>
  <h1>${r.title.replace(/</g, "&lt;")}</h1>${html}</body></html>`);
  w.document.close();
  setTimeout(() => w.print(), 300);
}

export default function Reports() {
  const toast = useToast();
  const [type, setType] = useState("pipeline");
  const [agency, setAgency] = useState("");
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Report | null>(null);
  const [del, setDel] = useState<Report | null>(null);
  const reports = useLoad(async () => check(await supabase.from("saved_reports").select("*").order("created_at", { ascending: false }).limit(100)) as Report[]);
  const agencies = useLoad(async () => check(await supabase.from("agencies").select("id,name").order("name").limit(1000)) as { id: string; name: string }[]);
  const needsAgency = TYPES.find((t) => t[0] === type)?.[2];

  async function generate() {
    if (needsAgency && !agency) return toast("Choose an agency.", "error");
    setBusy(true);
    try {
      const r = await runAI<{ report: Report }>("report", { report_type: type, agency_id: agency || undefined, instructions: instructions || undefined });
      reports.reload(); setOpen(r.report);
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Documents & Reports" subtitle="Generate proposals, quotation drafts and business reports from your records. Download or print to PDF." />
      <section className="card">
        <h2>Generate a document</h2>
        <div className="form-grid">
          <Field label="Document type"><select value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          {needsAgency && <Field label="Agency"><select value={agency} onChange={(e) => setAgency(e.target.value)}>
            <option value="">Choose…</option>{agencies.data?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}
          {(type === "proposal" || type === "quotation") && (
            <Field label={type === "quotation" ? "Items and prices (required)" : "Prices and terms to include (optional)"} span={2}
              hint="The AI uses only the figures you type here. Supplier costs are never included. A final quotation must go through your approval before sending.">
              <textarea rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="e.g. Visa approval + OTB: ₦___ per passenger; payment before submission" />
            </Field>
          )}
        </div>
        <button className="btn btn-primary" onClick={generate} disabled={busy}>{busy ? "Writing…" : "Generate"}</button>
      </section>
      {busy && <Spinner label="Writing the document…" />}
      <section className="card">
        <h2>Saved documents</h2>
        {reports.loading ? <Spinner /> : !reports.data?.length ? <Empty title="No documents yet" /> : (
          <ul className="list">{reports.data.map((r) => (
            <li key={r.id} className="row between wrap">
              <button className="link strong" onClick={() => setOpen(r)}>{r.title}</button>
              <span className="row gap-s"><span className="muted small">{fmtDateTime(r.created_at)}</span>
                <button className="btn btn-sm btn-ghost-danger" onClick={() => setDel(r)}>Delete</button></span>
            </li>))}</ul>
        )}
      </section>
      {open && (
        <Modal wide title={open.title} onClose={() => setOpen(null)} footer={<>
          <button className="btn" onClick={() => download(open.title.replace(/[^\w\- ]+/g, "").trim() + ".md", open.content, "text/markdown;charset=utf-8")}>Download (.md)</button>
          <button className="btn btn-primary" onClick={() => printReport(open, document.getElementById("report-body")?.innerHTML ?? "")}>Print / save as PDF</button>
        </>}>
          <p className="muted small">AI-generated draft. Check every fact and figure before sharing it.</p>
          <div id="report-body"><Markdown text={open.content} /></div>
        </Modal>
      )}
      {del && <Confirm title="Delete document?" danger confirmLabel="Delete" onClose={() => setDel(null)}
        onConfirm={async () => { try { check(await supabase.from("saved_reports").delete().eq("id", del.id)); reports.reload(); } catch (e) { toast((e as Error).message, "error"); } }}>
        <p>{del.title}</p></Confirm>}
    </>
  );
}
