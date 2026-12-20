import { useState } from "react";
import { Link } from "react-router-dom";
import { check, supabase } from "../lib/supabase";
import type { OutreachMessage } from "../lib/types";
import { Empty, ErrorBox, PageHeader, Spinner, useLoad } from "../components/ui";
import MessageCard, { AIDraftDialog } from "../components/MessageCard";

const TABS = [["draft", "Drafts"], ["awaiting_approval", "Awaiting approval"], ["approved", "Ready to send"], ["sent", "Sent"], ["rejected", "Rejected"]] as const;

export default function Outreach() {
  const [tab, setTab] = useState<string>("draft");
  const [agency, setAgency] = useState("");
  const [drafting, setDrafting] = useState(false);
  const counts = useLoad(async () => {
    const rows = check(await supabase.from("outreach_messages").select("status")) as { status: string }[];
    return rows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {});
  });
  const { data, error, loading, reload } = useLoad(async () =>
    check(await supabase.from("outreach_messages").select("*, agencies(name,status)").eq("status", tab).order("created_at", { ascending: false }).limit(100)) as OutreachMessage[], [tab]);
  const agencies = useLoad(async () => check(await supabase.from("agencies").select("id,name")
    .in("status", ["new_lead", "researching", "message_prepared", "responded", "interested", "negotiating", "awaiting_response", "contacted"]).order("lead_score", { ascending: false, nullsFirst: false }).limit(300)) as { id: string; name: string }[]);
  const refresh = () => { reload(); counts.reload(); };

  return (
    <>
      <PageHeader title="Partnership Agent" subtitle="AI-drafted, owner-approved outreach to Nigerian travel agencies."
        actions={<div className="row gap-s wrap">
          <select value={agency} onChange={(e) => setAgency(e.target.value)} aria-label="Agency to write to">
            <option value="">Choose an agency…</option>
            {agencies.data?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button className="btn btn-primary" disabled={!agency} onClick={() => setDrafting(true)}>Draft with AI</button>
        </div>} />
      <div className="alert alert-info">How it works: <strong>draft</strong> → <strong>request approval</strong> → you <strong>approve</strong> in the Approval Centre →
        open WhatsApp or email with the approved text and send it yourself → press <strong>I have sent it</strong>. A follow-up is then scheduled automatically.</div>
      <div className="tabs" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>
          {l}{counts.data?.[k] ? <span className="tab-count">{counts.data[k]}</span> : null}</button>)}
      </div>
      {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : !data?.length ? (
        <Empty title="Nothing here">{tab === "draft" ? <>Choose an agency above, or open an agency in <Link to="/agencies">Agencies</Link> to draft a message.</> : null}</Empty>
      ) : <div className="stack">{data.map((m) => <MessageCard key={m.id} m={m} showAgency onChange={refresh} />)}</div>}
      {drafting && agency && <AIDraftDialog agencyId={agency} onClose={() => setDrafting(false)} onDone={() => { setTab("draft"); refresh(); }} />}
    </>
  );
}
