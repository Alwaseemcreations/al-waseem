import { useState } from "react";
import { check, supabase } from "../lib/supabase";
import { parseCSV } from "../lib/csv";
import { cleanAgency, findDuplicates, validateAgency, type AgencyDraft } from "./AgencyForm";
import { Modal, useToast } from "./ui";

const ALIASES: Record<string, keyof AgencyDraft> = {
  name: "name", agency: "name", agency_name: "name", company: "name", company_name: "name",
  contact: "contact_person", contact_person: "contact_person", contact_name: "contact_person",
  phone: "phone", phone_number: "phone", telephone: "phone", whatsapp: "whatsapp", whatsapp_number: "whatsapp",
  email: "email", email_address: "email", website: "website", url: "website", social: "social_links", social_links: "social_links",
  instagram: "social_links", facebook: "social_links", city: "city", state: "state", country: "country",
  services: "services", services_offered: "services", source: "source", source_url: "source_url", notes: "notes",
  egypt_interest_signals: "egypt_interest_signals",
};

type Row = { draft: AgencyDraft; errors: string[]; dup: string | null; include: boolean };

export default function ImportAgencies({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [defaultSource, setDefaultSource] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(file: File) {
    if (file.size > 2_000_000) return toast("That file is too large (max 2 MB).", "error");
    const parsed = parseCSV(await file.text()).slice(0, 1000);
    const out: Row[] = [];
    for (const r of parsed) {
      const d: AgencyDraft = {};
      for (const [k, v] of Object.entries(r)) {
        const f = ALIASES[k];
        if (f && v) (d as Record<string, unknown>)[f] = f === "social_links" && d.social_links ? `${d.social_links} ${v}` : v;
      }
      out.push({ draft: d, errors: [], dup: null, include: true });
    }
    setRows(out);
    // Duplicate check against existing records and within the file.
    const seen = new Set<string>();
    for (const row of out) {
      const key = (row.draft.name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const d = await findDuplicates(row.draft).catch(() => []);
      row.dup = d.length ? `Matches ${d[0].name} (${d[0].match_reason})` : seen.has(key) ? "Repeated in this file" : null;
      if (row.dup) row.include = false;
      seen.add(key);
    }
    setRows([...out]);
  }

  async function importNow() {
    if (!rows) return;
    setBusy(true);
    const ready = rows.filter((r) => r.include).map((r) => ({ ...r.draft, source: r.draft.source || defaultSource }));
    const bad = ready.map(validateAgency).filter((e) => Object.keys(e).length);
    if (bad.length) { setBusy(false); return toast(`${bad.length} row(s) have problems (usually a missing name or source). Untick them or set a default source.`, "error"); }
    try {
      const inserted = check(await supabase.from("agencies").insert(ready.map(cleanAgency)).select("id")) as { id: string }[];
      await Promise.all(inserted.map((r) => supabase.rpc("apply_rule_score", { p_id: r.id })));
      toast(`Imported ${inserted.length} agencies`);
      onDone(); onClose();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }

  const count = rows?.filter((r) => r.include).length ?? 0;
  return (
    <Modal wide title="Import agencies from CSV" onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn btn-primary" disabled={!count || busy} onClick={importNow}>{busy ? "Importing…" : `Import ${count} agencies`}</button>
    </>}>
      <p className="muted">Use a spreadsheet saved as CSV with a header row. Recognised columns: name, contact_person, phone, whatsapp, email, website,
        social_links, city, state, services, source, source_url, notes. Only import information from legitimate public sources or your own contacts.</p>
      <div className="form-grid">
        <label className="field"><span>CSV file</span><input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} /></label>
        <label className="field"><span>Source for rows without one</span><input value={defaultSource} placeholder="e.g. NANTA member list, Dec 2026" onChange={(e) => setDefaultSource(e.target.value)} /></label>
      </div>
      {rows && (
        <div className="table-wrap scroll-y">
          <table className="table table-compact">
            <thead><tr><th>Import</th><th>Name</th><th>City</th><th>Phone</th><th>Source</th><th>Check</th></tr></thead>
            <tbody>{rows.map((r, i) => (
              <tr key={i}>
                <td><input type="checkbox" checked={r.include} aria-label={`Import ${r.draft.name ?? "row"}`}
                  onChange={(e) => { r.include = e.target.checked; setRows([...rows]); }} /></td>
                <td>{r.draft.name ?? <span className="text-bad">missing</span>}</td>
                <td>{r.draft.city ?? "—"}</td><td>{r.draft.phone ?? r.draft.whatsapp ?? "—"}</td>
                <td>{r.draft.source ?? (defaultSource ? <span className="muted">{defaultSource}</span> : <span className="text-bad">missing</span>)}</td>
                <td className="small">{r.dup ? <span className="text-warn">{r.dup}</span> : "OK"}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
