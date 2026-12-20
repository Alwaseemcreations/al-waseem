import { useState } from "react";
import { Link } from "react-router-dom";
import { check, supabase } from "../lib/supabase";
import type { FollowUp } from "../lib/types";
import { fmtDate, relDay, today } from "../lib/format";
import { Badge, DemoTag, Empty, ErrorBox, PageHeader, Spinner, useLoad, useToast } from "../components/ui";
import { AIDraftDialog } from "../components/MessageCard";

type Row = FollowUp & { block?: string | null };

export default function FollowUps() {
  const toast = useToast();
  const [tab, setTab] = useState<"due" | "upcoming" | "done">("due");
  const [drafting, setDrafting] = useState<string | null>(null);
  const { data, error, loading, reload } = useLoad(async () => {
    let q = supabase.from("follow_ups").select("*, agencies(name,status,phone,whatsapp,email,city)");
    if (tab === "due") q = q.eq("status", "pending").lte("due_date", today()).order("due_date");
    else if (tab === "upcoming") q = q.eq("status", "pending").gt("due_date", today()).order("due_date");
    else q = q.neq("status", "pending").order("completed_at", { ascending: false });
    const rows = check(await q.limit(200)) as Row[];
    if (tab === "due") {
      await Promise.all(rows.map(async (r) => {
        const { data } = await supabase.rpc("message_block_reason", { p_agency: r.agency_id, p_kind: "follow_up" });
        r.block = data as string | null;
      }));
    }
    return rows;
  }, [tab]);

  async function update(id: string, patch: Record<string, unknown>, msg: string) {
    try { check(await supabase.from("follow_ups").update(patch).eq("id", id)); toast(msg); reload(); }
    catch (e) { toast((e as Error).message, "error"); }
  }
  const later = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

  return (
    <>
      <PageHeader title="Follow-ups" subtitle="Follow-ups are scheduled automatically when you send a message. Limits in Settings stop repeated or excessive messages." />
      <div className="tabs" role="tablist">
        {([["due", "Due & overdue"], ["upcoming", "Upcoming"], ["done", "Completed"]] as const).map(([k, l]) =>
          <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : !data?.length ? <Empty title="Nothing here" /> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Agency</th><th>Due</th><th>Reason</th><th>Stage</th><th aria-label="Actions" /></tr></thead>
          <tbody>{data.map((f) => (
            <tr key={f.id}>
              <td data-label="Agency"><Link className="strong" to={`/agencies/${f.agency_id}`}>{f.agencies?.name}</Link> {f.is_demo && <DemoTag />}<div className="muted small">{f.agencies?.city}</div></td>
              <td data-label="Due">{fmtDate(f.due_date)}{f.status === "pending" && <div className={`small ${f.due_date < today() ? "text-bad" : "muted"}`}>{relDay(f.due_date)}</div>}</td>
              <td data-label="Reason" className="small">{f.reason}{f.block && <div className="text-warn">{f.block}</div>}</td>
              <td data-label="Stage">{f.status === "pending" ? <Badge status={f.agencies?.status ?? ""} /> : <Badge status={f.status} />}</td>
              <td className="row-actions">
                {f.status === "pending" ? <>
                  <button className="btn btn-sm btn-primary" disabled={!!f.block} title={f.block ?? ""} onClick={() => setDrafting(f.agency_id)}>Draft follow-up</button>
                  <button className="btn btn-sm" onClick={() => update(f.id, { status: "done" }, "Marked done")}>Done</button>
                  <button className="btn btn-sm" onClick={() => update(f.id, { due_date: later(3) }, "Moved 3 days later")}>+3 days</button>
                  <button className="btn btn-sm" onClick={() => update(f.id, { status: "skipped" }, "Skipped")}>Skip</button>
                </> : <span className="muted small">{fmtDate(f.completed_at)}</span>}
              </td>
            </tr>))}</tbody>
        </table></div>
      )}
      {drafting && <AIDraftDialog agencyId={drafting} kind="follow_up" onClose={() => setDrafting(null)} onDone={() => toast("Draft created: find it in Partnership Agent → Drafts")} />}
    </>
  );
}
