import { useState } from "react";
import { Link } from "react-router-dom";
import { check, supabase } from "../lib/supabase";
import type { Approval } from "../lib/types";
import { fmtDateTime } from "../lib/format";
import { Badge, DemoTag, Empty, ErrorBox, Field, Modal, PageHeader, Spinner, useLoad, useToast } from "../components/ui";

const ACTION_LABEL: Record<string, string> = {
  send_whatsapp: "Send WhatsApp message", send_email: "Send email", bulk_message: "Bulk communication", final_quotation: "Final quotation",
  payment_or_refund: "Payment or refund", supplier_commitment: "Supplier commitment", visa_submission: "Visa application / submission",
  share_customer_data: "Share customer data", confirm_booking: "Confirm booking", delete_record: "Delete record",
};

export default function Approvals() {
  const toast = useToast();
  const [tab, setTab] = useState<"pending" | "history">("pending");
  const [rejecting, setRejecting] = useState<Approval | null>(null);
  const [note, setNote] = useState("");
  const { data, error, loading, reload } = useLoad(async () => {
    let q = supabase.from("approvals").select("*").order("created_at", { ascending: false }).limit(100);
    q = tab === "pending" ? q.eq("status", "pending") : q.neq("status", "pending");
    return check(await q) as Approval[];
  }, [tab]);

  async function decide(a: Approval, approve: boolean, n?: string) {
    try {
      check(await supabase.rpc("decide_approval", { p_approval: a.id, p_approve: approve, p_note: n || null }));
      toast(approve ? "Approved. You can now send it from the Partnership Agent." : "Rejected. The draft is back with you to edit.");
      reload();
    } catch (e) { toast((e as Error).message, "error"); }
  }

  return (
    <>
      <PageHeader title="Approval Centre" subtitle="Nothing sensitive happens until you approve it. Each approval covers one exact action and its exact content." />
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "pending"} className={`tab ${tab === "pending" ? "active" : ""}`} onClick={() => setTab("pending")}>Waiting for you</button>
        <button role="tab" aria-selected={tab === "history"} className={`tab ${tab === "history" ? "active" : ""}`} onClick={() => setTab("history")}>History</button>
      </div>
      {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : !data?.length ? (
        <Empty title={tab === "pending" ? "Nothing waiting for approval" : "No decisions yet"} />
      ) : (
        <div className="stack">
          {data.map((a) => {
            const d = a.details as Record<string, string>;
            return (
              <article className="card approval" key={a.id}>
                <header className="card-head">
                  <div>
                    <div className="row gap-s wrap"><span className="chip">{ACTION_LABEL[a.action_type] ?? a.action_type}</span>
                      <Badge status={a.status} label={a.status} />{a.is_demo && <DemoTag />}
                      <span className="muted small">requested by {a.requested_by === "ai" ? "AI (draft written by AI)" : a.requested_by} · {fmtDateTime(a.created_at)}</span></div>
                    <h2>{a.title}</h2>
                  </div>
                </header>
                <dl className="dl">
                  <dt>Reason</dt><dd>{a.reason ?? "—"}</dd>
                  {d.agency && <><dt>Agency</dt><dd><Link to={`/agencies/${d.agency_id}`}>{d.agency}</Link></dd></>}
                  {d.recipient && <><dt>Goes to</dt><dd>{d.recipient}</dd></>}
                  {d.subject && <><dt>Subject</dt><dd>{d.subject}</dd></>}
                  <dt>Consequences</dt><dd>{a.consequences ?? "—"}</dd>
                </dl>
                {d.body && <div className="msg-body approval-body">{d.body}</div>}
                <p className="muted tiny">Fingerprint {a.fingerprint?.slice(0, 16)}… The approval only works for this exact text and recipient.</p>
                {a.decision_note && <p className="small"><strong>Note:</strong> {a.decision_note}</p>}
                {a.status === "pending" && (
                  <footer className="row gap-s">
                    <button className="btn btn-primary" onClick={() => decide(a, true)}>Approve</button>
                    <button className="btn btn-ghost-danger" onClick={() => { setNote(""); setRejecting(a); }}>Reject</button>
                  </footer>
                )}
              </article>
            );
          })}
        </div>
      )}
      {rejecting && (
        <Modal title="Reject request" onClose={() => setRejecting(null)} footer={<>
          <button className="btn" onClick={() => setRejecting(null)}>Cancel</button>
          <button className="btn btn-danger" onClick={() => { decide(rejecting, false, note); setRejecting(null); }}>Reject</button></>}>
          <Field label="Why? (optional, helps when you redraft)"><textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </Modal>
      )}
    </>
  );
}
