import { useState } from "react";
import { check, supabase } from "../lib/supabase";
import { fmtDate, fmtMoney } from "../lib/format";
import { Confirm, Empty, ErrorBox, Field, Modal, PageHeader, Spinner, useLoad, useToast } from "../components/ui";

type Supplier = { id: string; name: string; country: string; contact_name: string | null; phone: string | null; email: string | null; services: string | null;
  processing_requirements: string | null; turnaround: string | null; payment_terms: string | null; refund_conditions: string | null; notes: string | null; active: boolean };
type Quote = { id: string; supplier_id: string; service: string; price: number; currency: string; valid_from: string | null; valid_until: string | null; notes: string | null };

const FIELDS: [keyof Supplier, string, boolean?][] = [
  ["name", "Supplier name *"], ["country", "Country"], ["contact_name", "Contact person"], ["phone", "Phone"], ["email", "Email"],
  ["services", "Services offered", true], ["processing_requirements", "Processing requirements", true], ["turnaround", "Turnaround estimate"],
  ["payment_terms", "Payment terms", true], ["refund_conditions", "Refund conditions", true], ["notes", "Internal notes", true],
];

export default function Suppliers() {
  const toast = useToast();
  const [editing, setEditing] = useState<Supplier | "new" | null>(null);
  const [quoteFor, setQuoteFor] = useState<Supplier | null>(null);
  const [del, setDel] = useState<{ kind: "supplier" | "quote"; id: string; label: string } | null>(null);
  const [reveal, setReveal] = useState(false);
  const { data, error, loading, reload } = useLoad(async () => {
    const [s, q] = await Promise.all([supabase.from("suppliers").select("*").order("name"), supabase.from("supplier_quotes").select("*").order("created_at", { ascending: false })]);
    return { suppliers: check(s) as Supplier[], quotes: check(q) as Quote[] };
  });

  return (
    <>
      <PageHeader title="Suppliers" subtitle="Confidential. Visible only to the owner account."
        actions={<><button className="btn" onClick={() => setReveal(!reveal)}>{reveal ? "Hide prices" : "Show prices"}</button>
          <button className="btn btn-primary" onClick={() => setEditing("new")}>Add supplier</button></>} />
      <div className="alert alert-warn"><strong>Confidential.</strong> Supplier records are never given to the AI and never appear in drafted messages, proposals or reports.
        Do not share them unless you decide to. Changes are logged without copying their contents.</div>
      {error ? <ErrorBox error={error} retry={reload} /> : loading ? <Spinner /> : !data?.suppliers.length ? (
        <Empty title="No suppliers recorded" action={<button className="btn btn-primary" onClick={() => setEditing("new")}>Add supplier</button>} />
      ) : (
        <div className="stack">{data.suppliers.map((s) => {
          const qs = data.quotes.filter((q) => q.supplier_id === s.id);
          return (
            <section className="card" key={s.id}>
              <div className="card-head"><h2>{s.name} <span className="muted small">{s.country}{!s.active && " · inactive"}</span></h2>
                <div className="row gap-s"><button className="btn btn-sm" onClick={() => setEditing(s)}>Edit</button>
                  <button className="btn btn-sm btn-ghost-danger" onClick={() => setDel({ kind: "supplier", id: s.id, label: s.name })}>Delete</button></div></div>
              <dl className="dl">{FIELDS.slice(2).flatMap(([k, l]) => s[k] ? [<dt key={k + "t"}>{l}</dt>, <dd key={k} className="pre">{String(s[k])}</dd>] : [])}</dl>
              <div className="card-head"><h3>Agreed prices</h3><button className="btn btn-sm" onClick={() => setQuoteFor(s)}>Add price</button></div>
              {qs.length === 0 ? <p className="muted small">None recorded.</p> : (
                <div className="table-wrap"><table className="table table-compact">
                  <thead><tr><th>Service</th><th className="num">Price</th><th>Valid</th><th>Notes</th><th /></tr></thead>
                  <tbody>{qs.map((q) => (
                    <tr key={q.id}><td>{q.service}</td><td className="num">{reveal ? fmtMoney(q.price, q.currency) : "••••"}</td>
                      <td className="small">{fmtDate(q.valid_from)} – {q.valid_until ? fmtDate(q.valid_until) : "open"}</td><td className="small">{q.notes}</td>
                      <td><button className="btn btn-sm btn-ghost-danger" onClick={() => setDel({ kind: "quote", id: q.id, label: q.service })}>Delete</button></td></tr>))}</tbody>
                </table></div>
              )}
            </section>
          );
        })}</div>
      )}
      {editing && <SupplierForm initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {quoteFor && <QuoteForm supplier={quoteFor} onClose={() => setQuoteFor(null)} onSaved={reload} />}
      {del && <Confirm title={`Delete ${del.kind}?`} danger confirmLabel="Delete" requireText={del.kind === "supplier" ? del.label : undefined} onClose={() => setDel(null)}
        onConfirm={async () => { try { check(await supabase.from(del.kind === "supplier" ? "suppliers" : "supplier_quotes").delete().eq("id", del.id)); toast("Deleted"); reload(); } catch (e) { toast((e as Error).message, "error"); } }}>
        <p>Delete <strong>{del.label}</strong>{del.kind === "supplier" ? " and all its prices" : ""}? This cannot be undone.</p></Confirm>}
    </>
  );
}

function SupplierForm({ initial, onClose, onSaved }: { initial?: Supplier; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<Partial<Supplier>>(initial ?? { country: "Egypt", active: true });
  async function save() {
    if (!f.name?.trim()) return toast("Enter the supplier name.", "error");
    const row: Record<string, unknown> = Object.fromEntries(Object.entries(f).filter(([k]) => k !== "id" && k !== "created_at" && k !== "updated_at").map(([k, v]) => [k, typeof v === "string" ? v.trim() || null : v]));
    try {
      check(initial ? await supabase.from("suppliers").update(row as never).eq("id", initial.id) : await supabase.from("suppliers").insert(row as never));
      toast("Saved"); onSaved(); onClose();
    } catch (e) { toast((e as Error).message, "error"); }
  }
  return (
    <Modal wide title={initial ? "Edit supplier" : "Add supplier"} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></>}>
      <div className="form-grid">
        {FIELDS.map(([k, l, long]) => <Field key={k} label={l} span={long ? 2 : 1}>
          {long ? <textarea rows={2} value={(f[k] as string) ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            : <input value={(f[k] as string) ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</Field>)}
        <label className="check"><input type="checkbox" checked={f.active ?? true} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active supplier</label>
      </div>
    </Modal>
  );
}

function QuoteForm({ supplier, onClose, onSaved }: { supplier: Supplier; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ service: "", price: "", currency: "USD", valid_from: new Date().toISOString().slice(0, 10), valid_until: "", notes: "" });
  async function save() {
    const price = Number(f.price.replace(/,/g, ""));
    if (!f.service.trim() || isNaN(price) || price < 0 || f.price === "") return toast("Enter the service and a valid price.", "error");
    try {
      check(await supabase.from("supplier_quotes").insert({ supplier_id: supplier.id, service: f.service.trim(), price, currency: f.currency,
        valid_from: f.valid_from || null, valid_until: f.valid_until || null, notes: f.notes.trim() || null }));
      toast("Price saved"); onSaved(); onClose();
    } catch (e) { toast((e as Error).message, "error"); }
  }
  return (
    <Modal title={`Agreed price: ${supplier.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></>}>
      <div className="form-grid">
        <Field label="Service" span={2}><input value={f.service} onChange={(e) => setF({ ...f, service: e.target.value })} placeholder="e.g. Visa approval + OTB, single entry" /></Field>
        <Field label="Price"><input inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
        <Field label="Currency"><select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}><option>USD</option><option>EGP</option><option>NGN</option></select></Field>
        <Field label="Valid from"><input type="date" value={f.valid_from} onChange={(e) => setF({ ...f, valid_from: e.target.value })} /></Field>
        <Field label="Valid until"><input type="date" value={f.valid_until} onChange={(e) => setF({ ...f, valid_until: e.target.value })} /></Field>
        <Field label="Notes" span={2}><input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
