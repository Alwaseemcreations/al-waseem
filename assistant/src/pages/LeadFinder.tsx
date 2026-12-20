import { useState } from "react";
import { Link } from "react-router-dom";
import { check, supabase } from "../lib/supabase";
import { runAI } from "../lib/ai";
import { Empty, Field, PageHeader, Spinner, useLoad, useToast } from "../components/ui";
import AgencyForm, { cleanAgency, findDuplicates, type AgencyDraft } from "../components/AgencyForm";

const CITIES = ["Lagos", "Abuja", "Kano", "Port Harcourt", "Ibadan", "Kaduna", "Enugu", "Benin City", "Sokoto", "Ilorin"];
const QUERIES = ["travel agency", "Dubai visa agent", "Umrah travel agency", "international travel agency", "visa processing agency", "Egypt tour package"];

type Candidate = AgencyDraft & { evidence?: string; _dup?: string | null; _pick?: boolean };

export default function LeadFinder() {
  const toast = useToast();
  const [city, setCity] = useState("Lagos");
  const [query, setQuery] = useState(QUERIES[0]);
  const [text, setText] = useState("");
  const [srcUrl, setSrcUrl] = useState("");
  const [srcName, setSrcName] = useState("");
  const [busy, setBusy] = useState(false);
  const [cands, setCands] = useState<Candidate[] | null>(null);
  const [adding, setAdding] = useState(false);
  const dups = useLoad(async () => check(await supabase.rpc("agency_duplicate_groups")) as { match_on: string; match_value: string; agency_ids: string[]; names: string[] }[]);

  const q = `${query} ${city} Nigeria`;
  const links: [string, string][] = [
    ["Google", `https://www.google.com/search?q=${encodeURIComponent(q)}`],
    ["Google Maps", `https://www.google.com/maps/search/${encodeURIComponent(q)}`],
    ["Instagram (via Google)", `https://www.google.com/search?q=${encodeURIComponent(q + " site:instagram.com")}`],
    ["Facebook (via Google)", `https://www.google.com/search?q=${encodeURIComponent(q + " site:facebook.com")}`],
    ["NANTA members (via Google)", `https://www.google.com/search?q=${encodeURIComponent("NANTA member travel agency " + city)}`],
  ];

  async function extract() {
    if (!srcName.trim() && !srcUrl.trim()) return toast("Say where the text came from (source name or link).", "error");
    setBusy(true); setCands(null);
    try {
      const r = await runAI<{ leads: Candidate[]; dropped: number }>("extract_leads", { text, source_url: srcUrl });
      const list: Candidate[] = [];
      for (const l of r.leads) {
        const d = await findDuplicates(l).catch(() => []);
        list.push({ ...l, _dup: d.length ? `Already saved as ${d[0].name} (${d[0].match_reason})` : null, _pick: !d.length });
      }
      setCands(list);
      if (r.dropped) toast(`${r.dropped} result(s) were dropped because their names were not in your text.`);
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }

  async function saveSelected() {
    const pick = (cands ?? []).filter((c) => c._pick && c.name);
    if (!pick.length) return;
    const source = srcName.trim() || (srcUrl ? new URL(srcUrl).hostname : "Pasted public text");
    try {
      const rows = pick.map((c) => cleanAgency({
        ...c, source, source_url: srcUrl || null,
        notes: c.evidence ? `Found in source text: "${c.evidence}"` : null, status: "new_lead",
      }));
      const ins = check(await supabase.from("agencies").insert(rows).select("id")) as { id: string }[];
      await Promise.all(ins.map((r) => supabase.rpc("apply_rule_score", { p_id: r.id })));
      toast(`Saved ${ins.length} lead(s)`); setCands(null); setText(""); dups.reload();
    } catch (e) { toast((e as Error).message, "error"); }
  }

  return (
    <>
      <PageHeader title="Lead Finder" subtitle="Find real Nigerian travel agencies from public sources. Every lead keeps its source."
        actions={<button className="btn btn-primary" onClick={() => setAdding(true)}>Add a lead manually</button>} />

      <div className="alert alert-info">
        Only record information that agencies publish themselves (websites, Google Maps listings, business social pages, directories).
        Do not copy private details, and respect each website's terms. The AI only organises the text you give it. It never invents agencies or contact details.
      </div>

      <div className="grid-2">
        <section className="card">
          <h2>1. Search public sources</h2>
          <div className="form-grid">
            <Field label="City"><select value={city} onChange={(e) => setCity(e.target.value)}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Search for"><select value={query} onChange={(e) => setQuery(e.target.value)}>{QUERIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          </div>
          <p className="muted small">Opens in a new tab. Agencies that already sell Dubai, Saudi or Umrah visas are good prospects for Egypt.</p>
          <div className="row gap-s wrap">{links.map(([l, u]) => <a key={l} className="btn btn-sm" href={u} target="_blank" rel="noopener noreferrer">{l} ↗</a>)}</div>
        </section>

        <section className="card">
          <h2>2. Paste what you found (AI extraction)</h2>
          <Field label="Text copied from the public page or listing" hint="Up to about 40,000 characters. Copy business listings, not personal profiles.">
            <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <div className="form-grid">
            <Field label="Source name *"><input value={srcName} onChange={(e) => setSrcName(e.target.value)} placeholder="e.g. Google Maps: travel agency Ikeja" /></Field>
            <Field label="Source link"><input type="url" value={srcUrl} onChange={(e) => setSrcUrl(e.target.value)} placeholder="https://…" /></Field>
          </div>
          <button className="btn btn-primary" disabled={busy || text.trim().length < 20} onClick={extract}>{busy ? "Reading…" : "Extract agencies"}</button>
        </section>
      </div>

      {busy && <Spinner label="The AI is reading the text…" />}
      {cands && (
        <section className="card">
          <div className="card-head"><h2>Review before saving ({cands.length} found)</h2>
            <button className="btn btn-primary" onClick={saveSelected} disabled={!cands.some((c) => c._pick)}>Save selected</button></div>
          {cands.length === 0 ? <Empty title="No agencies found in that text" /> : (
            <div className="table-wrap"><table className="table table-compact">
              <thead><tr><th>Save</th><th>Name</th><th>City</th><th>Phone / WhatsApp</th><th>Email / web</th><th>Services</th><th>Evidence</th><th>Check</th></tr></thead>
              <tbody>{cands.map((c, i) => (
                <tr key={i}>
                  <td><input type="checkbox" checked={!!c._pick} aria-label={`Save ${c.name}`} onChange={(e) => { c._pick = e.target.checked; setCands([...cands]); }} /></td>
                  <td className="strong">{c.name}</td><td>{c.city ?? "—"}</td>
                  <td>{c.phone ?? "—"}{c.whatsapp && <div className="small">WA: {c.whatsapp}</div>}</td>
                  <td>{c.email ?? ""}{c.website && <div className="small">{c.website}</div>}</td>
                  <td className="small">{Array.isArray(c.services) ? c.services.join(", ") : c.services}</td>
                  <td className="small muted">{c.evidence}</td>
                  <td className="small">{c._dup ? <span className="text-warn">{c._dup}</span> : "New"}</td>
                </tr>))}</tbody>
            </table></div>
          )}
          <p className="muted small">Check each row against the source before saving. Details are copied as written; nothing is filled in.</p>
        </section>
      )}

      <section className="card">
        <h2>Possible duplicates in your records</h2>
        {dups.loading ? <Spinner /> : !dups.data?.length ? <p className="muted">No duplicates detected.</p> : (
          <ul className="list">{dups.data.map((g, i) => (
            <li key={i}>Same {g.match_on}: {g.names.map((n, j) => <span key={j}>{j > 0 && " · "}<Link to={`/agencies/${g.agency_ids[j]}`}>{n}</Link></span>)}</li>
          ))}</ul>
        )}
      </section>

      {adding && <AgencyForm onClose={() => setAdding(false)} onSaved={() => dups.reload()} />}
    </>
  );
}
