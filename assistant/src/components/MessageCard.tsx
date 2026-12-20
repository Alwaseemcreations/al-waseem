import { useState } from "react";
import { Link } from "react-router-dom";
import { check, supabase } from "../lib/supabase";
import { runAI } from "../lib/ai";
import type { OutreachMessage } from "../lib/types";
import { fmtDateTime, waDigits } from "../lib/format";
import { Badge, Confirm, DemoTag, Field, Modal, useToast } from "./ui";

export function sendLink(m: Pick<OutreachMessage, "channel" | "recipient" | "subject" | "body">) {
  if (m.channel === "whatsapp") return `https://wa.me/${waDigits(m.recipient)}?text=${encodeURIComponent(m.body)}`;
  return `mailto:${encodeURIComponent(m.recipient ?? "")}?subject=${encodeURIComponent(m.subject ?? "")}&body=${encodeURIComponent(m.body)}`;
}

export function MessageEditor({ agencyId, initial, defaults, onClose, onSaved }: {
  agencyId: string; initial?: OutreachMessage; defaults?: { phone?: string | null; email?: string | null };
  onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [m, setM] = useState({
    channel: initial?.channel ?? "whatsapp", kind: initial?.kind ?? "introduction",
    recipient: initial?.recipient ?? defaults?.phone ?? "", subject: initial?.subject ?? "", body: initial?.body ?? "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setM((x) => {
    const n = { ...x, [k]: v };
    if (k === "channel" && !initial) n.recipient = (v === "email" ? defaults?.email : defaults?.phone) ?? "";
    return n;
  });
  async function save() {
    if (!m.body.trim()) return toast("Write the message first.", "error");
    if (m.channel === "email" && m.recipient && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.recipient)) return toast("The email address does not look valid.", "error");
    setBusy(true);
    try {
      const row = { ...m, recipient: m.recipient.trim() || null, subject: m.channel === "email" ? m.subject.trim() || null : null, body: m.body.trim() };
      check(initial ? await supabase.from("outreach_messages").update(row).eq("id", initial.id)
        : await supabase.from("outreach_messages").insert({ ...row, agency_id: agencyId, generated_by: "owner" }));
      if (initial && initial.status !== "draft") toast("Saved. The message went back to draft, so it needs approval again.");
      else toast("Draft saved");
      onSaved(); onClose();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }
  return (
    <Modal wide title={initial ? "Edit message" : "Write a message"} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save draft"}</button>
    </>}>
      {initial && initial.status !== "draft" && <div className="alert alert-warn">Editing cancels the current approval. You will need to approve the new text.</div>}
      <div className="form-grid">
        <Field label="Channel"><select value={m.channel} onChange={(e) => set("channel", e.target.value)}><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select></Field>
        <Field label="Type"><select value={m.kind} onChange={(e) => set("kind", e.target.value)}>
          <option value="introduction">Introduction</option><option value="proposal">Proposal</option><option value="follow_up">Follow-up</option><option value="reply">Reply</option><option value="other">Other</option>
        </select></Field>
        <Field label={m.channel === "email" ? "Email address" : "WhatsApp number"} span={2}><input value={m.recipient} onChange={(e) => set("recipient", e.target.value)} /></Field>
        {m.channel === "email" && <Field label="Subject" span={2}><input value={m.subject} onChange={(e) => set("subject", e.target.value)} /></Field>}
        <Field label="Message" span={2} hint={`${m.body.length} characters`}><textarea rows={10} value={m.body} onChange={(e) => set("body", e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export function AIDraftDialog({ agencyId, kind = "introduction", onClose, onDone }: { agencyId: string; kind?: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [opt, setOpt] = useState({ channel: "whatsapp", kind, instructions: "" });
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      await runAI("draft_message", { agency_id: agencyId, ...opt });
      toast("AI draft ready. Review it, then request approval.");
      onDone(); onClose();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }
  return (
    <Modal title="Draft with AI" onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn btn-primary" disabled={busy} onClick={go}>{busy ? "Writing…" : "Create draft"}</button>
    </>}>
      <p className="muted small">The AI uses only this agency's record and history. It never sees supplier information, and nothing is sent without your approval.</p>
      <div className="form-grid">
        <Field label="Channel"><select value={opt.channel} onChange={(e) => setOpt({ ...opt, channel: e.target.value })}><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select></Field>
        <Field label="Type"><select value={opt.kind} onChange={(e) => setOpt({ ...opt, kind: e.target.value })}>
          <option value="introduction">Introduction</option><option value="proposal">Partnership proposal</option><option value="follow_up">Follow-up</option><option value="reply">Reply to their message</option>
        </select></Field>
        <Field label="Extra instructions (optional)" span={2} hint="e.g. mention 48-hour turnaround; they asked about student visas. Only give prices you are happy to share.">
          <textarea rows={3} value={opt.instructions} onChange={(e) => setOpt({ ...opt, instructions: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

export default function MessageCard({ m, showAgency, onChange }: { m: OutreachMessage; showAgency?: boolean; onChange: () => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [days, setDays] = useState(String(m.suggested_follow_up_days ?? ""));
  const [opened, setOpened] = useState(false);

  const act = async (fn: () => PromiseLike<unknown>, ok: string) => {
    try { await fn(); toast(ok); onChange(); } catch (e) { toast((e as Error).message, "error"); }
  };

  return (
    <article className={`msg msg-${m.status}`}>
      <header className="msg-head">
        <div className="row gap-s wrap">
          <Badge status={m.status} label={m.status.replace("_", " ")} />
          <span className="chip">{m.channel === "whatsapp" ? "WhatsApp" : "Email"}</span>
          <span className="chip">{m.kind.replace("_", "-")}</span>
          {m.generated_by === "ai" && <span className="chip chip-ai">AI draft</span>}
          {m.is_demo && <DemoTag />}
          {showAgency && m.agencies && <Link to={`/agencies/${m.agency_id}`} className="strong">{m.agencies.name}</Link>}
        </div>
        <span className="muted small">{m.sent_at ? "Sent " + fmtDateTime(m.sent_at) : fmtDateTime(m.created_at)}</span>
      </header>
      <div className="msg-meta small muted">To: {m.recipient || <span className="text-bad">no recipient yet</span>}{m.subject && <> · Subject: <strong>{m.subject}</strong></>}</div>
      <div className="msg-body">{m.body}</div>
      {m.ai_rationale && <div className="msg-why small"><strong>Why this angle:</strong> {m.ai_rationale}</div>}
      <footer className="msg-actions">
        {(m.status === "draft" || m.status === "rejected") && <>
          <button className="btn btn-primary btn-sm" onClick={() => act(() => supabase.rpc("request_message_approval", { p_message: m.id }).then(check), "Sent to the Approval Centre")}>Request approval</button>
          <button className="btn btn-sm" onClick={() => setEditing(true)}>Edit</button>
          <button className="btn btn-sm btn-ghost-danger" onClick={() => setDeleting(true)}>Delete</button>
        </>}
        {m.status === "awaiting_approval" && <>
          <Link className="btn btn-primary btn-sm" to="/approvals">Review in Approval Centre</Link>
          <button className="btn btn-sm" onClick={() => setEditing(true)}>Edit</button>
        </>}
        {m.status === "approved" && <>
          <button className="btn btn-primary btn-sm" onClick={() => setSending(true)}>Send…</button>
          <button className="btn btn-sm" onClick={() => setEditing(true)}>Edit</button>
        </>}
        {m.status === "sent" && <button className="btn btn-sm" onClick={() => { navigator.clipboard?.writeText(m.body); toast("Copied"); }}>Copy text</button>}
      </footer>

      {editing && <MessageEditor agencyId={m.agency_id} initial={m} onClose={() => setEditing(false)} onSaved={onChange} />}
      {deleting && <Confirm title="Delete this draft?" danger confirmLabel="Delete" onClose={() => setDeleting(false)}
        onConfirm={() => act(() => supabase.from("outreach_messages").delete().eq("id", m.id).then(check), "Draft deleted")}>
        <p>The draft will be removed. This is logged.</p></Confirm>}
      {sending && (
        <Modal title="Send approved message" onClose={() => setSending(false)} footer={<>
          <button className="btn" onClick={() => setSending(false)}>Close</button>
          <button className="btn btn-primary" disabled={!opened} title={opened ? "" : "Open WhatsApp or email first"}
            onClick={() => act(() => supabase.rpc("mark_message_sent", { p_message: m.id, p_follow_up_days: days ? Number(days) : null }).then(check), "Recorded as sent. Follow-up scheduled.").then(() => setSending(false))}>
            I have sent it
          </button>
        </>}>
          <ol className="steps">
            <li>Open {m.channel === "whatsapp" ? "WhatsApp" : "your email"} with the approved text filled in, and press send there.
              <div><a className="btn btn-primary" href={sendLink(m)} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)}>
                Open {m.channel === "whatsapp" ? "WhatsApp" : "email"}</a></div></li>
            <li>Come back and press <strong>I have sent it</strong>. The agency is updated and a follow-up is scheduled.</li>
          </ol>
          <Field label="Follow up after (days)" hint="Leave empty to use the suggested or default interval.">
            <input type="number" min={1} max={60} value={days} onChange={(e) => setDays(e.target.value)} />
          </Field>
          <p className="muted small">Nothing is sent automatically. If you change the text in WhatsApp or email before sending, it is no longer the approved version.</p>
        </Modal>
      )}
    </article>
  );
}
