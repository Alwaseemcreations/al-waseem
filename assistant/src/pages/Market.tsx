import { useMemo, useState } from "react";
import { check, supabase } from "../lib/supabase";
import { runAI } from "../lib/ai";
import { Markdown } from "../lib/markdown";
import { VISA_CATEGORIES, visaLabel, type CompetitorPrice } from "../lib/types";
import { fmtDate, fmtMoney, safeUrl, today } from "../lib/format";
import { download, toCSV } from "../lib/csv";
import { Confirm, DemoTag, Empty, ErrorBox, Field, Modal, PageHeader, Spinner, useLoad, useToast } from "../components/ui";
import BarChart from "../components/BarChart";

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export default function Market() {
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<CompetitorPrice | null>(null);
  const [hideDemo, setHideDemo] = useState(false);
  const [report, setReport] = useState<{ title: string; content: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, error, loading, reload } = useLoad(async () =>
    check(await supabase.from("competitor_prices").select("*").order("checked_at", { ascending: false }).limit(1000)) as CompetitorPrice[]);

  const rows = useMemo(() => (data ?? []).filter((r) => !hideDemo || !r.is_demo), [data, hideDemo]);
  const summary = useMemo(() => {
    const g = new Map<string, CompetitorPrice[]>();
    rows.filter((r) => r.advertised_price != null).forEach((r) => {
      const k = r.visa_category + "|" + r.currency; g.set(k, [...(g.get(k) ?? []), r]);
    });
    return [...g.entries()].map(([k, list]) => {
      const [cat, cur] = k.split("|"); const p = list.map((r) => Number(r.advertised_price));
      return { cat, cur, n: list.length, min: Math.min(...p), med: median(p), max: Math.max(...p), avg: p.reduce((a, b) => a + b, 0) / p.length,
        otb: list.filter((r) => r.otb_mentioned).length };
    }).sort((a, b) => b.n - a.n);
  }, [rows]);
  const voa = rows.filter((r) => r.visa_category === "visa_on_arrival_approval" && r.currency === "NGN" && r.advertised_price != null);

  async function genReport() {
    setBusy(true);
    try { const r = await runAI<{ report: { title: string; content: string } }>("report", { report_type: "market" }); setReport(r.report); }
    catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Market Intelligence" subtitle="Publicly advertised competitor prices for Egypt visas. These are retail prices, never wholesale costs."
        actions={<>
          <button className="btn" onClick={() => download(`competitor-prices-${today()}.csv`, toCSV(rows as unknown as Record<string, unknown>[],
            ["competitor_name", "visa_category", "advertised_price", "currency", "price_basis", "services_included", "otb_mentioned", "processing_time", "source_url", "source_description", "checked_at", "notes", "is_demo"]))}>Export CSV</button>
          <button className="btn" onClick={genReport} disabled={busy || !rows.length}>{busy ? "Writing…" : "AI market report"}</button>
          <button className="btn btn-primary" onClick={() => setAdding(true)}>Record a price</button>
        </>} />
      <div className="alert alert-info">A competitor's advertised price includes their own margin and costs. Do not treat it as their wholesale cost or as your supplier's price.</div>
      {(data ?? []).some((r) => r.is_demo) && <label className="check"><input type="checkbox" checked={hideDemo} onChange={(e) => setHideDemo(e.target.checked)} /> Hide demo rows</label>}

      {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : !rows.length ? (
        <Empty title="No prices recorded yet" action={<button className="btn btn-primary" onClick={() => setAdding(true)}>Record the first price</button>}>
          When you see an Egypt visa price advertised (Instagram, websites, WhatsApp status, flyers), record it here with the source.
        </Empty>
      ) : (
        <>
          <div className="grid-2">
            <section className="card">
              <h2>Summary by category</h2>
              <div className="table-wrap"><table className="table table-compact">
                <thead><tr><th>Category</th><th className="num">Records</th><th className="num">Lowest</th><th className="num">Median</th><th className="num">Highest</th><th className="num">OTB mentioned</th></tr></thead>
                <tbody>{summary.map((s) => (
                  <tr key={s.cat + s.cur}><td>{visaLabel(s.cat)} ({s.cur})</td><td className="num">{s.n}</td><td className="num">{fmtMoney(s.min, s.cur)}</td>
                    <td className="num">{fmtMoney(s.med, s.cur)}</td><td className="num">{fmtMoney(s.max, s.cur)}</td><td className="num">{s.otb} of {s.n}</td></tr>))}</tbody>
              </table></div>
              <p className="muted small">Calculated from the rows below. Few records give an unreliable picture.</p>
            </section>
            <section className="card">
              <h2>Visa on Arrival approval: advertised prices (NGN)</h2>
              {voa.length ? <BarChart caption="Advertised Visa on Arrival approval prices in naira by competitor"
                rows={voa.slice(0, 12).map((r) => ({ label: r.competitor_name, value: Number(r.advertised_price), note: fmtDate(r.checked_at) }))}
                valueFormat={(n) => fmtMoney(n, "NGN")} /> : <p className="muted">No naira prices for this category yet.</p>}
            </section>
          </div>
          <section className="card">
            <h2>All records</h2>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Competitor</th><th>Category</th><th className="num">Price</th><th>OTB</th><th>Processing</th><th>Includes</th><th>Source</th><th>Checked</th><th aria-label="Actions" /></tr></thead>
              <tbody>{rows.map((r) => { const u = safeUrl(r.source_url); return (
                <tr key={r.id}>
                  <td data-label="Competitor" className="strong">{r.competitor_name} {r.is_demo && <DemoTag />}</td>
                  <td data-label="Category">{visaLabel(r.visa_category)}</td>
                  <td data-label="Price" className="num">{fmtMoney(r.advertised_price, r.currency)}{r.price_basis === "quoted_on_enquiry" && <div className="tiny muted">quoted on enquiry</div>}</td>
                  <td data-label="OTB">{r.otb_mentioned == null ? "—" : r.otb_mentioned ? "Yes" : "No"}</td>
                  <td data-label="Processing">{r.processing_time ?? "—"}</td>
                  <td data-label="Includes" className="small">{r.services_included ?? "—"}</td>
                  <td data-label="Source" className="small">{u ? <a href={u} target="_blank" rel="noopener noreferrer">link</a> : r.source_description}</td>
                  <td data-label="Checked">{fmtDate(r.checked_at)}</td>
                  <td className="row-actions"><button className="btn btn-sm btn-ghost-danger" onClick={() => setDeleting(r)}>Delete</button></td>
                </tr>); })}</tbody>
            </table></div>
          </section>
        </>
      )}

      {report && <Modal wide title={report.title} onClose={() => setReport(null)} footer={<button className="btn" onClick={() => setReport(null)}>Close</button>}>
        <p className="muted small">AI-written from your records. Saved in Documents & Reports.</p><Markdown text={report.content} /></Modal>}
      {adding && <PriceForm onClose={() => setAdding(false)} onSaved={reload} />}
      {deleting && <Confirm title="Delete this price record?" danger confirmLabel="Delete" onClose={() => setDeleting(null)}
        onConfirm={async () => { try { check(await supabase.from("competitor_prices").delete().eq("id", deleting.id)); toast("Deleted"); reload(); } catch (e) { toast((e as Error).message, "error"); } }}>
        <p>{deleting.competitor_name}: {fmtMoney(deleting.advertised_price, deleting.currency)}</p></Confirm>}
    </>
  );
}

function PriceForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ competitor_name: "", visa_category: "visa_on_arrival_approval", advertised_price: "", currency: "NGN", price_basis: "advertised_retail",
    services_included: "", otb_mentioned: "", processing_time: "", source_url: "", source_description: "", checked_at: today(), notes: "" });
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  async function save() {
    if (f.competitor_name.trim().length < 2) return toast("Enter the competitor's name.", "error");
    if (!f.source_url.trim() && !f.source_description.trim()) return toast("Add the source link or say where you saw it.", "error");
    if (f.source_url && !/^https?:\/\//i.test(f.source_url)) return toast("Start the link with https://", "error");
    const n = f.advertised_price === "" ? null : Number(f.advertised_price.replace(/,/g, ""));
    if (n != null && (isNaN(n) || n < 0)) return toast("Enter the price as a number.", "error");
    try {
      check(await supabase.from("competitor_prices").insert({ ...f, competitor_name: f.competitor_name.trim(), advertised_price: n,
        otb_mentioned: f.otb_mentioned === "" ? null : f.otb_mentioned === "true",
        services_included: f.services_included || null, processing_time: f.processing_time || null, source_url: f.source_url || null,
        source_description: f.source_description || null, notes: f.notes || null }));
      toast("Price recorded"); onSaved(); onClose();
    } catch (e) { toast((e as Error).message, "error"); }
  }
  return (
    <Modal wide title="Record an advertised price" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></>}>
      <div className="form-grid">
        <Field label="Competitor name *"><input value={f.competitor_name} onChange={(e) => set("competitor_name", e.target.value)} /></Field>
        <Field label="Visa category"><select value={f.visa_category} onChange={(e) => set("visa_category", e.target.value)}>{VISA_CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Advertised price"><input inputMode="decimal" value={f.advertised_price} onChange={(e) => set("advertised_price", e.target.value)} placeholder="e.g. 150000" /></Field>
        <Field label="Currency"><select value={f.currency} onChange={(e) => set("currency", e.target.value)}><option>NGN</option><option>USD</option><option>EGP</option></select></Field>
        <Field label="Price type"><select value={f.price_basis} onChange={(e) => set("price_basis", e.target.value)}><option value="advertised_retail">Publicly advertised</option><option value="quoted_on_enquiry">Quoted when I enquired</option></select></Field>
        <Field label="OTB mentioned?"><select value={f.otb_mentioned} onChange={(e) => set("otb_mentioned", e.target.value)}><option value="">Not stated</option><option value="true">Yes</option><option value="false">No</option></select></Field>
        <Field label="Processing time advertised"><input value={f.processing_time} onChange={(e) => set("processing_time", e.target.value)} placeholder="e.g. 3–5 working days" /></Field>
        <Field label="Date checked"><input type="date" value={f.checked_at} max={today()} onChange={(e) => set("checked_at", e.target.value)} /></Field>
        <Field label="Services included" span={2}><input value={f.services_included} onChange={(e) => set("services_included", e.target.value)} /></Field>
        <Field label="Source link"><input type="url" value={f.source_url} onChange={(e) => set("source_url", e.target.value)} placeholder="https://…" /></Field>
        <Field label="Or describe the source"><input value={f.source_description} onChange={(e) => set("source_description", e.target.value)} placeholder="e.g. WhatsApp status, 12 Dec" /></Field>
        <Field label="Research notes" span={2}><textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
