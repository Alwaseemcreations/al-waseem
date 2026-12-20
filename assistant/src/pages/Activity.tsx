import { useState } from "react";
import { check, supabase } from "../lib/supabase";
import { fmtDateTime } from "../lib/format";
import { Empty, ErrorBox, PageHeader, Spinner, useLoad } from "../components/ui";

type Log = { id: number; actor: string; action: string; entity_type: string | null; summary: string; created_at: string };
const PAGE = 50;

export default function Activity() {
  const [actor, setActor] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(async () => {
    let q = supabase.from("activity_logs").select("id,actor,action,entity_type,summary,created_at", { count: "exact" }).order("created_at", { ascending: false });
    if (actor) q = q.eq("actor", actor);
    const r = await q.range(page * PAGE, page * PAGE + PAGE - 1);
    return { rows: check(r) as Log[], count: r.count ?? 0 };
  }, [actor, page]);
  return (
    <>
      <PageHeader title="Activity Log" subtitle="A permanent record of changes, approvals and AI actions. It cannot be edited or deleted." />
      <div className="filters">
        <select value={actor} onChange={(e) => { setActor(e.target.value); setPage(0); }} aria-label="Who">
          <option value="">Everyone</option><option value="owner">Owner</option><option value="ai">AI</option><option value="system">System</option>
        </select>
      </div>
      {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : !data?.rows.length ? <Empty title="No activity yet" /> : (
        <>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>When</th><th>Who</th><th>What</th><th>Type</th></tr></thead>
            <tbody>{data.rows.map((l) => (
              <tr key={l.id}><td data-label="When" className="nowrap">{fmtDateTime(l.created_at)}</td>
                <td data-label="Who"><span className={`actor actor-${l.actor}`}>{l.actor}</span></td>
                <td data-label="What">{l.summary}</td><td data-label="Type" className="muted small">{l.action.replace(/_/g, " ")}</td></tr>))}</tbody>
          </table></div>
          <div className="pager"><span className="muted">{data.count} entries</span>
            <div className="row gap-s"><button className="btn btn-sm" disabled={!page} onClick={() => setPage(page - 1)}>Newer</button>
              <button className="btn btn-sm" disabled={(page + 1) * PAGE >= data.count} onClick={() => setPage(page + 1)}>Older</button></div></div>
        </>
      )}
    </>
  );
}
