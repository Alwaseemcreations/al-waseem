import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { check, supabase } from "../lib/supabase";
import { STAGES, stageLabel, type Agency } from "../lib/types";
import { fmtDate, relDay, today } from "../lib/format";
import { toCSV, download } from "../lib/csv";
import { Badge, Confirm, DemoTag, Empty, ErrorBox, PageHeader, Score, Spinner, useLoad, useToast } from "../components/ui";
import AgencyForm from "../components/AgencyForm";
import ImportAgencies from "../components/ImportAgencies";

const PAGE = 25;
const EXPORT_COLS = ["name", "contact_person", "phone", "whatsapp", "email", "website", "social_links", "city", "state", "country", "services",
  "offers_international", "egypt_interest_signals", "source", "source_url", "discovered_at", "last_contacted_at", "status", "next_follow_up", "lead_score", "score_reason", "notes", "is_demo"];

function buildQuery(sel: string, f: { q: string; status: string; city: string; minScore: string; hideDemo: boolean; due: boolean }, count = false) {
  let q = supabase.from("agencies").select(sel, count ? { count: "exact" } : undefined);
  const term = f.q.replace(/[,()%*\\]/g, " ").trim();
  if (term) q = q.or(["name", "contact_person", "city", "state", "phone", "whatsapp", "email", "notes"].map((c) => `${c}.ilike.%${term}%`).join(","));
  if (f.status) q = q.eq("status", f.status);
  if (f.city) q = q.ilike("city", `%${f.city.replace(/[%*]/g, "")}%`);
  if (f.minScore) q = q.gte("lead_score", Number(f.minScore));
  if (f.hideDemo) q = q.eq("is_demo", false);
  if (f.due) q = q.lte("next_follow_up", today());
  return q;
}

export default function Agencies() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [debounced, setDebounced] = useState(q);
  const status = params.get("status") ?? "";
  const city = params.get("city") ?? "";
  const minScore = params.get("score") ?? "";
  const hideDemo = params.get("demo") === "hide";
  const due = params.get("due") === "1";
  const sort = params.get("sort") ?? "updated_at.desc";
  const page = Number(params.get("page") ?? 0);
  const [editing, setEditing] = useState<Agency | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState<Agency | null>(null);

  useEffect(() => { const t = setTimeout(() => setDebounced(q), 300); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (debounced !== (params.get("q") ?? "")) setParam("q", debounced); }, [debounced]); // eslint-disable-line

  function setParam(k: string, v: string) {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    if (k !== "page") p.delete("page");
    setParams(p, { replace: true });
  }

  const filters = { q: debounced, status, city, minScore, hideDemo, due };
  const { data, error, loading, reload } = useLoad(async () => {
    const [col, dir] = sort.split(".");
    const res = await buildQuery("*", filters, true).order(col, { ascending: dir === "asc", nullsFirst: false })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    return { rows: check(res) as unknown as Agency[], count: res.count ?? 0 };
  }, [debounced, status, city, minScore, hideDemo, due, sort, page]);

  async function exportCSV() {
    try {
      const rows = check(await buildQuery("*", filters).order("name").limit(5000)) as unknown as Record<string, unknown>[];
      download(`al-waseem-agencies-${today()}.csv`, toCSV(rows.map((r) => ({ ...r, status: stageLabel(String(r.status)) })), EXPORT_COLS));
      toast(`Exported ${rows.length} agencies`);
    } catch (e) { toast((e as Error).message, "error"); }
  }

  async function remove(a: Agency) {
    check(await supabase.from("agencies").delete().eq("id", a.id));
    toast("Agency deleted. A copy is kept in the activity log.");
    reload();
  }

  const pages = Math.ceil((data?.count ?? 0) / PAGE);
  const filtered = Boolean(debounced || status || city || minScore || hideDemo || due);

  return (
    <>
      <PageHeader title="Agencies" subtitle="Nigerian travel agencies you are researching, contacting or working with."
        actions={<>
          <button className="btn" onClick={() => setImporting(true)}>Import CSV</button>
          <button className="btn" onClick={exportCSV}>Export CSV</button>
          <button className="btn btn-primary" onClick={() => setEditing("new")}>Add agency</button>
        </>} />

      <div className="filters">
        <input type="search" placeholder="Search name, contact, phone, email, city, notes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search agencies" className="grow" />
        <select value={status} onChange={(e) => setParam("status", e.target.value)} aria-label="Stage">
          <option value="">All stages</option>
          {STAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <input placeholder="City" value={city} onChange={(e) => setParam("city", e.target.value)} aria-label="City" className="w-s" />
        <select value={minScore} onChange={(e) => setParam("score", e.target.value)} aria-label="Minimum score">
          <option value="">Any score</option><option value="70">Score 70+</option><option value="40">Score 40+</option>
        </select>
        <select value={sort} onChange={(e) => setParam("sort", e.target.value)} aria-label="Sort">
          <option value="updated_at.desc">Recently updated</option>
          <option value="lead_score.desc">Highest score</option>
          <option value="next_follow_up.asc">Next follow-up</option>
          <option value="name.asc">Name A–Z</option>
          <option value="discovered_at.desc">Newest discovered</option>
          <option value="last_contacted_at.desc">Last contacted</option>
        </select>
        <label className="check"><input type="checkbox" checked={due} onChange={(e) => setParam("due", e.target.checked ? "1" : "")} /> Follow-up due</label>
        <label className="check"><input type="checkbox" checked={hideDemo} onChange={(e) => setParam("demo", e.target.checked ? "hide" : "")} /> Hide demo</label>
      </div>

      {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : !data?.rows.length ? (
        filtered ? <Empty title="No agencies match these filters" action={<button className="btn" onClick={() => { setQ(""); setParams({}); }}>Clear filters</button>} />
          : <Empty title="No agencies yet" action={<><button className="btn btn-primary" onClick={() => setEditing("new")}>Add your first agency</button> <Link className="btn" to="/lead-finder">Open Lead Finder</Link></>}>
              Add agencies you find in public directories, Google Maps, social media or through referrals. Always record the source.
            </Empty>
      ) : (
        <>
          <div className="table-wrap">
            <table className="table table-agencies">
              <thead><tr>
                <th>Agency</th><th>Location</th><th>Contact</th><th>Stage</th><th className="num">Score</th><th>Last contact</th><th>Follow-up</th><th aria-label="Actions" />
              </tr></thead>
              <tbody>
                {data.rows.map((a) => (
                  <tr key={a.id}>
                    <td data-label="Agency"><Link to={`/agencies/${a.id}`} className="strong">{a.name}</Link> {a.is_demo && <DemoTag />}
                      {a.services.length > 0 && <div className="muted small">{a.services.slice(0, 3).join(", ")}</div>}</td>
                    <td data-label="Location">{[a.city, a.state].filter(Boolean).join(", ") || "—"}</td>
                    <td data-label="Contact">{a.contact_person && <div>{a.contact_person}</div>}<div className="muted small">{a.whatsapp || a.phone || a.email || "—"}</div></td>
                    <td data-label="Stage"><Badge status={a.status} /></td>
                    <td data-label="Score" className="num"><Score value={a.lead_score} title={a.score_reason} /></td>
                    <td data-label="Last contact">{fmtDate(a.last_contacted_at)}</td>
                    <td data-label="Follow-up">{a.next_follow_up ? <span className={a.next_follow_up < today() ? "text-bad" : ""}>{relDay(a.next_follow_up)}</span> : "—"}</td>
                    <td className="row-actions">
                      <button className="btn btn-sm" onClick={() => setEditing(a)}>Edit</button>
                      <button className="btn btn-sm btn-ghost-danger" onClick={() => setDeleting(a)} aria-label={`Delete ${a.name}`}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span className="muted">{data.count} agencies{loading ? " · updating…" : ""}</span>
            {pages > 1 && <div className="row gap-s">
              <button className="btn btn-sm" disabled={page === 0} onClick={() => setParam("page", String(page - 1))}>Previous</button>
              <span>Page {page + 1} of {pages}</span>
              <button className="btn btn-sm" disabled={page + 1 >= pages} onClick={() => setParam("page", String(page + 1))}>Next</button>
            </div>}
          </div>
        </>
      )}

      {editing && <AgencyForm initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {importing && <ImportAgencies onClose={() => setImporting(false)} onDone={reload} />}
      {deleting && (
        <Confirm title="Delete agency?" danger confirmLabel="Delete permanently" requireText={deleting.name}
          onClose={() => setDeleting(null)} onConfirm={() => remove(deleting).catch((e) => toast(e.message, "error"))}>
          <p>This permanently deletes <strong>{deleting.name}</strong> with its messages, follow-ups and history.
            A copy of the agency record is kept in the activity log.</p>
          {deleting.status === "partnership_agreed" && <div className="alert alert-warn">This agency is a confirmed partner.</div>}
        </Confirm>
      )}
    </>
  );
}
