import { useEffect, useState, type FormEvent } from "react";
import { check, supabase } from "../lib/supabase";
import { STAGES, type Agency } from "../lib/types";
import { Field, Modal, useToast } from "./ui";
import { Link } from "react-router-dom";

export type AgencyDraft = Partial<Omit<Agency, "services">> & { services?: string[] | string };

type Dup = { id: string; name: string; city: string | null; status: string; match_reason: string };

const empty: AgencyDraft = { country: "Nigeria", status: "new_lead", source: "", services: [] };

export function validateAgency(a: AgencyDraft) {
  const e: Record<string, string> = {};
  if (!a.name || a.name.trim().length < 2) e.name = "Enter the agency name.";
  if (!a.source || !a.source.trim()) e.source = "Say where this information came from (e.g. Google Maps, Instagram, referral).";
  if (a.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.email)) e.email = "This email address does not look valid.";
  for (const k of ["phone", "whatsapp"] as const) {
    const v = a[k];
    if (v && v.replace(/\D/g, "").length < 7) e[k] = "Enter a full phone number.";
  }
  if (a.source_url && !/^https?:\/\/\S+$/i.test(a.source_url)) e.source_url = "Start the link with https://";
  return e;
}

export function cleanAgency(a: AgencyDraft) {
  const t = (v: unknown) => (typeof v === "string" ? v.trim() || null : v ?? null);
  const services = Array.isArray(a.services) ? a.services : String(a.services ?? "").split(/[,;]/);
  return {
    name: String(a.name ?? "").trim(), contact_person: t(a.contact_person), phone: t(a.phone), whatsapp: t(a.whatsapp),
    email: t(a.email), website: t(a.website), social_links: t(a.social_links), city: t(a.city), state: t(a.state),
    country: t(a.country) ?? "Nigeria", services: services.map((s) => s.trim()).filter(Boolean),
    offers_international: a.offers_international ?? null, egypt_interest_signals: t(a.egypt_interest_signals),
    source: String(a.source ?? "").trim(), source_url: t(a.source_url), status: a.status ?? "new_lead",
    discovered_at: a.discovered_at || new Date().toISOString().slice(0, 10), notes: t(a.notes),
  };
}

export async function findDuplicates(a: AgencyDraft, exclude?: string): Promise<Dup[]> {
  if (!a.name) return [];
  return (check(await supabase.rpc("find_agency_duplicates", {
    p_name: a.name, p_phone: a.whatsapp || a.phone || null, p_email: a.email || null, p_website: a.website || null, p_exclude: exclude ?? null,
  })) ?? []) as Dup[];
}

export default function AgencyForm({ initial, onClose, onSaved }: { initial?: Agency; onClose: () => void; onSaved: (a: Agency) => void }) {
  const toast = useToast();
  const [a, setA] = useState<AgencyDraft>(initial ? { ...initial } : { ...empty });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dups, setDups] = useState<Dup[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof AgencyDraft, v: unknown) => setA((x) => ({ ...x, [k]: v }));

  // Check for duplicates while typing (debounced).
  useEffect(() => {
    const t = setTimeout(() => { findDuplicates(a, initial?.id).then(setDups).catch(() => {}); }, 500);
    return () => clearTimeout(t);
  }, [a.name, a.phone, a.whatsapp, a.email, a.website]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(e: FormEvent) {
    e.preventDefault();
    const errs = validateAgency(a);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const row = cleanAgency(a);
      const res = initial
        ? await supabase.from("agencies").update(row).eq("id", initial.id).select().single()
        : await supabase.from("agencies").insert(row).select().single();
      const saved = check(res) as Agency;
      if (!initial || saved.lead_score == null || saved.score_method === "rules") await supabase.rpc("apply_rule_score", { p_id: saved.id });
      toast(initial ? "Agency updated" : "Agency added");
      onSaved(saved);
      onClose();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  const txt = (k: keyof AgencyDraft, label: string, opts: { type?: string; hint?: string; span?: 1 | 2; ph?: string } = {}) => (
    <Field label={label} hint={opts.hint} error={errors[k as string]} span={opts.span}>
      <input type={opts.type ?? "text"} value={(a[k] as string) ?? ""} placeholder={opts.ph} onChange={(e) => set(k, e.target.value)} />
    </Field>
  );

  return (
    <Modal wide title={initial ? `Edit ${initial.name}` : "Add an agency"} onClose={onClose} footer={<>
      <button className="btn" type="button" onClick={onClose}>Cancel</button>
      <button className="btn btn-primary" form="agency-form" disabled={busy}>{busy ? "Saving…" : "Save agency"}</button>
    </>}>
      <form id="agency-form" onSubmit={save} noValidate>
        {dups.length > 0 && (
          <div className="alert alert-warn">
            <strong>Possible duplicate.</strong> Similar record(s) already exist:
            <ul>{dups.map((d) => <li key={d.id}><Link to={`/agencies/${d.id}`} target="_blank">{d.name}</Link>{d.city ? `, ${d.city}` : ""} — {d.match_reason}</li>)}</ul>
            You can still save if this is a different agency.
          </div>
        )}
        <div className="form-grid">
          {txt("name", "Agency name *", { span: 2 })}
          {txt("contact_person", "Contact person")}
          {txt("phone", "Phone", { type: "tel", ph: "+234…" })}
          {txt("whatsapp", "WhatsApp (if different)", { type: "tel" })}
          {txt("email", "Email", { type: "email" })}
          {txt("website", "Website", { ph: "example.com" })}
          {txt("social_links", "Social media links", { hint: "Instagram, Facebook, etc." })}
          {txt("city", "City")}
          {txt("state", "State")}
          <Field label="Services offered" hint="Separate with commas, e.g. flights, visa assistance, hajj & umrah" span={2}>
            <input value={Array.isArray(a.services) ? a.services.join(", ") : a.services ?? ""} onChange={(e) => set("services", e.target.value)} />
          </Field>
          <Field label="Offers international travel?">
            <select value={a.offers_international == null ? "" : String(a.offers_international)}
              onChange={(e) => set("offers_international", e.target.value === "" ? null : e.target.value === "true")}>
              <option value="">Not known yet</option><option value="true">Yes</option><option value="false">No</option>
            </select>
          </Field>
          <Field label="Partnership stage">
            <select value={a.status} onChange={(e) => set("status", e.target.value)}>
              {STAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Signs of interest in Egypt / Middle East travel" span={2} hint="Only what you actually saw, e.g. 'Advertises Cairo tour packages on Instagram'.">
            <input value={a.egypt_interest_signals ?? ""} onChange={(e) => set("egypt_interest_signals", e.target.value)} />
          </Field>
          {txt("source", "Source of this information *", { ph: "e.g. Google Maps, NANTA directory, Instagram, referral" })}
          {txt("source_url", "Source link", { type: "url", ph: "https://…" })}
          <Field label="Date discovered"><input type="date" value={a.discovered_at ?? ""} onChange={(e) => set("discovered_at", e.target.value || undefined)} /></Field>
          <Field label="Internal notes" span={2}><textarea rows={3} value={a.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></Field>
        </div>
      </form>
    </Modal>
  );
}
