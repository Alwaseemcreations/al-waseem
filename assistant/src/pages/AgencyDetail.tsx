import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { check, supabase } from "../lib/supabase";
import { runAI } from "../lib/ai";
import { STAGES, type Agency, type Communication, type FollowUp, type OutreachMessage } from "../lib/types";
import { fmtDate, fmtDateTime, relDay, safeUrl, today } from "../lib/format";
import { Badge, Confirm, DemoTag, Empty, ErrorBox, Field, Modal, PageHeader, Score, Spinner, useLoad, useToast } from "../components/ui";
import AgencyForm from "../components/AgencyForm";
import MessageCard, { AIDraftDialog, MessageEditor } from "../components/MessageCard";

type Assessment = { score: number; score_reason: string; reasons_to_approach?: string[]; concerns?: string[]; unknowns?: string[]; next_action?: string; suggested_channel?: string };

export default function AgencyDetail() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [modal, setModal] = useState<null | "edit" | "delete" | "ai" | "write" | "reply" | "note" | "followup">(null);
  const [assessing, setAssessing] = useState(false);
  const [assessment, setAssessment] = useState<Assessment | null>(null);

  const { data, error, loading, reload } = useLoad(async () => {
    const [a, msgs, comms, fus] = await Promise.all([
      supabase.from("agencies").select("*").eq("id", id).single(),
      supabase.from("outreach_messages").select("*").eq("agency_id", id).order("created_at", { ascending: false }),
      supabase.from("communications").select("*").eq("agency_id", id).order("occurred_at", { ascending: false }),
      supabase.from("follow_ups").select("*").eq("agency_id", id).order("due_date", { ascending: false }),
    ]);
    return { a: check(a) as Agency, msgs: check(msgs) as OutreachMessage[], comms: check(comms) as Communication[], fus: check(fus) as FollowUp[] };
  }, [id]);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} retry={reload} />;
  if (!data) return null;
  const { a, msgs, comms, fus } = data;

  async function setStage(status: string) {
    try { check(await supabase.from("agencies").update({ status }).eq("id", a.id)); toast("Stage updated"); reload(); }
    catch (e) { toast((e as Error).message, "error"); }
  }
  async function rescore() {
    try { await supabase.rpc("apply_rule_score", { p_id: a.id }).then(check); toast("Score recalculated"); reload(); }
    catch (e) { toast((e as Error).message, "error"); }
  }
  async function assess() {
    setAssessing(true);
    try { setAssessment(await runAI<Assessment>("assess_agency", { agency_id: a.id })); reload(); }
    catch (e) { toast((e as Error).message, "error"); } finally { setAssessing(false); }
  }

  const site = safeUrl(a.website), src = safeUrl(a.source_url);
  const pendingFu = fus.filter((f) => f.status === "pending");

  return (
    <>
      <div className="crumbs"><Link to="/agencies">Agencies</Link> / {a.name}</div>
      <PageHeader title={a.name} subtitle={<>{[a.city, a.state, a.country].filter(Boolean).join(", ")} {a.is_demo && <DemoTag />}</>}
        actions={<>
          <select value={a.status} onChange={(e) => setStage(e.target.value)} aria-label="Partnership stage" className="stage-select">
            {STAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <button className="btn" onClick={() => setModal("edit")}>Edit</button>
          <button className="btn btn-ghost-danger" onClick={() => setModal("delete")}>Delete</button>
        </>} />

      <div className="grid-detail">
        <div className="stack">
          <section className="card">
            <h2>Details</h2>
            <dl className="dl">
              <dt>Stage</dt><dd><Badge status={a.status} /></dd>
              <dt>Contact person</dt><dd>{a.contact_person ?? "—"}</dd>
              <dt>Phone</dt><dd>{a.phone ? <a href={`tel:${a.phone}`}>{a.phone}</a> : "—"}</dd>
              <dt>WhatsApp</dt><dd>{a.whatsapp ?? (a.phone ? "Same as phone (assumed)" : "—")}</dd>
              <dt>Email</dt><dd>{a.email ? <a href={`mailto:${a.email}`}>{a.email}</a> : "—"}</dd>
              <dt>Website</dt><dd>{site ? <a href={site} target="_blank" rel="noopener noreferrer">{a.website}</a> : "—"}</dd>
              <dt>Social</dt><dd className="break">{a.social_links ?? "—"}</dd>
              <dt>Services</dt><dd>{a.services.length ? a.services.join(", ") : "—"}</dd>
              <dt>International travel</dt><dd>{a.offers_international == null ? "Not known" : a.offers_international ? "Yes" : "No"}</dd>
              <dt>Egypt signals</dt><dd>{a.egypt_interest_signals ?? "None recorded"}</dd>
              <dt>Source</dt><dd>{a.source}{src && <> · <a href={src} target="_blank" rel="noopener noreferrer">link</a></>}</dd>
              <dt>Discovered</dt><dd>{fmtDate(a.discovered_at)}</dd>
              <dt>Last contact</dt><dd>{fmtDate(a.last_contacted_at)}</dd>
              <dt>Next follow-up</dt><dd>{a.next_follow_up ? `${fmtDate(a.next_follow_up)} (${relDay(a.next_follow_up)})` : "—"}</dd>
            </dl>
            {a.notes && <><h3>Notes</h3><p className="pre">{a.notes}</p></>}
          </section>

          <section className="card">
            <div className="card-head"><h2>Lead score</h2><Score value={a.lead_score} /></div>
            <p className="small">{a.score_reason ?? "Not scored yet."}</p>
            {a.score_method && <p className="muted small">Method: {a.score_method === "rules" ? "fixed rules (free)" : a.score_method === "ai" ? "AI assessment" : "owner"}</p>}
            <div className="row gap-s wrap">
              <button className="btn btn-sm" onClick={rescore}>Recalculate with rules</button>
              <button className="btn btn-sm" onClick={assess} disabled={assessing}>{assessing ? "Assessing…" : "AI assessment"}</button>
            </div>
            {assessment && (
              <div className="assessment">
                {assessment.reasons_to_approach?.length ? <><h3>Reasons to approach</h3><ul>{assessment.reasons_to_approach.map((r, i) => <li key={i}>{r}</li>)}</ul></> : null}
                {assessment.concerns?.length ? <><h3>Concerns</h3><ul>{assessment.concerns.map((r, i) => <li key={i}>{r}</li>)}</ul></> : null}
                {assessment.unknowns?.length ? <><h3>Worth finding out</h3><ul>{assessment.unknowns.map((r, i) => <li key={i}>{r}</li>)}</ul></> : null}
                {assessment.next_action && <p><strong>Next action:</strong> {assessment.next_action}</p>}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head"><h2>Follow-ups</h2><button className="btn btn-sm" onClick={() => setModal("followup")}>Schedule</button></div>
            {fus.length === 0 ? <p className="muted">None scheduled.</p> : (
              <ul className="list">{fus.slice(0, 8).map((f) => (
                <li key={f.id} className="row between">
                  <span>{fmtDate(f.due_date)} <span className="muted small">{f.reason}</span></span>
                  {f.status === "pending" ? <span className={f.due_date < today() ? "text-bad small" : "small"}>{relDay(f.due_date)}</span> : <Badge status={f.status} />}
                </li>))}</ul>
            )}
            {pendingFu.length > 0 && <Link to="/follow-ups" className="small">Manage follow-ups</Link>}
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2>Messages</h2>
              <div className="row gap-s">
                <button className="btn btn-primary btn-sm" onClick={() => setModal("ai")}>Draft with AI</button>
                <button className="btn btn-sm" onClick={() => setModal("write")}>Write manually</button>
              </div>
            </div>
            {msgs.length === 0 ? <Empty title="No messages yet">Draft an introduction. It goes to the Approval Centre before you can send it.</Empty>
              : <div className="stack">{msgs.map((m) => <MessageCard key={m.id} m={m} onChange={reload} />)}</div>}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Communication history</h2>
              <div className="row gap-s">
                <button className="btn btn-sm" onClick={() => setModal("reply")}>Record their reply</button>
                <button className="btn btn-sm" onClick={() => setModal("note")}>Add note</button>
              </div>
            </div>
            {comms.length === 0 ? <p className="muted">Nothing recorded yet.</p> : (
              <ul className="timeline">{comms.map((c) => (
                <li key={c.id} className={`tl-${c.direction}`}>
                  <div className="small muted">{fmtDateTime(c.occurred_at)} · {c.direction === "inbound" ? "From them" : c.direction === "outbound" ? "From us" : "Note"} · {c.channel}</div>
                  <div className="pre">{c.summary}</div>
                </li>))}</ul>
            )}
          </section>
        </div>
      </div>

      {modal === "edit" && <AgencyForm initial={a} onClose={() => setModal(null)} onSaved={reload} />}
      {modal === "ai" && <AIDraftDialog agencyId={a.id} onClose={() => setModal(null)} onDone={reload} />}
      {modal === "write" && <MessageEditor agencyId={a.id} defaults={{ phone: a.whatsapp ?? a.phone, email: a.email }} onClose={() => setModal(null)} onSaved={reload} />}
      {(modal === "reply" || modal === "note") && <CommDialog agency={a} kind={modal} onClose={() => setModal(null)} onDone={reload} />}
      {modal === "followup" && <FollowUpDialog agencyId={a.id} onClose={() => setModal(null)} onDone={reload} />}
      {modal === "delete" && (
        <Confirm title="Delete agency?" danger confirmLabel="Delete permanently" requireText={a.name} onClose={() => setModal(null)}
          onConfirm={async () => {
            try { check(await supabase.from("agencies").delete().eq("id", a.id)); toast("Agency deleted. A copy is kept in the activity log."); nav("/agencies"); }
            catch (e) { toast((e as Error).message, "error"); }
          }}>
          <p>This permanently deletes <strong>{a.name}</strong> with its {msgs.length} message(s), follow-ups and history.</p>
        </Confirm>
      )}
    </>
  );
}

function CommDialog({ agency, kind, onClose, onDone }: { agency: Agency; kind: "reply" | "note"; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [channel, setChannel] = useState(kind === "note" ? "other" : "whatsapp");
  const [summary, setSummary] = useState("");
  const [status, setStatus] = useState(kind === "reply" ? "responded" : "");
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!summary.trim()) return toast("Write what happened.", "error");
    setBusy(true);
    try {
      if (kind === "reply") check(await supabase.rpc("record_reply", { p_agency: agency.id, p_channel: channel, p_summary: summary.trim(), p_new_status: status || null }));
      else check(await supabase.from("communications").insert({ agency_id: agency.id, direction: "note", channel, summary: summary.trim() }));
      toast("Saved"); onDone(); onClose();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }
  return (
    <Modal title={kind === "reply" ? `Record reply from ${agency.name}` : "Add a note"} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>Save</button></>}>
      <div className="form-grid">
        <Field label="Channel"><select value={channel} onChange={(e) => setChannel(e.target.value)}>
          <option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="phone">Phone call</option><option value="meeting">Meeting</option><option value="other">Other</option>
        </select></Field>
        {kind === "reply" && <Field label="Move to stage"><select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Keep current stage</option>
          {STAGES.filter(([k]) => ["responded", "interested", "negotiating", "partnership_agreed", "not_interested"].includes(k)).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select></Field>}
        <Field label={kind === "reply" ? "What did they say?" : "Note"} span={2} hint={kind === "reply" ? "Only mark 'Interested' if they actually said so. Pending follow-ups are closed because they replied." : undefined}>
          <textarea rows={5} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function FollowUpDialog({ agencyId, onClose, onDone }: { agencyId: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const d = new Date(); d.setDate(d.getDate() + 3);
  const [due, setDue] = useState(d.toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  async function save() {
    try { check(await supabase.from("follow_ups").insert({ agency_id: agencyId, due_date: due, reason: reason.trim() || null })); toast("Follow-up scheduled"); onDone(); onClose(); }
    catch (e) { toast((e as Error).message, "error"); }
  }
  return (
    <Modal title="Schedule a follow-up" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Schedule</button></>}>
      <div className="form-grid">
        <Field label="Due date"><input type="date" value={due} min={today()} onChange={(e) => setDue(e.target.value)} /></Field>
        <Field label="Reason" span={2}><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. send rate card after their call" /></Field>
      </div>
    </Modal>
  );
}
