// Security and workflow tests against a LOCAL Supabase stack (supabase start).
// Run: SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY=... node tests/security.test.mjs
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";

const url = process.env.SUPABASE_URL, anon = process.env.SUPABASE_ANON_KEY;
if (!url || !anon) throw new Error("Set SUPABASE_URL and SUPABASE_ANON_KEY (local stack only)");
const mk = () => createClient(url, anon, { auth: { persistSession: false } });
let passed = 0;
const ok = (name) => { passed++; console.log("  ✓ " + name); };
const stamp = Date.now();

const owner = mk(), other = mk(), anonC = mk();
const o = await owner.auth.signUp({ email: `owner${stamp}@test.local`, password: "correct-horse-battery" });
assert.ifError(o.error);
const p = await owner.from("profiles").select("role").single();
// The first account only becomes owner on a fresh database.
if (p.data.role !== "owner") throw new Error("Run on a freshly reset database: first user must be owner, got " + p.data.role);
ok("first account becomes owner");

const s = await other.auth.signUp({ email: `intruder${stamp}@test.local`, password: "correct-horse-battery" });
assert.ifError(s.error);
assert.equal((await other.from("profiles").select("role").single()).data.role, "pending");
ok("second account is 'pending'");

const ins = await owner.from("agencies").insert({ name: "Alpha Travels Ltd", phone: "08031234567", city: "Lagos", source: "Test", services: ["visa assistance"], offers_international: true }).select().single();
assert.ifError(ins.error);
const agency = ins.data;
ok("owner can create agency");

assert.equal((await other.from("agencies").select("*")).data.length, 0);
assert.ok((await other.from("agencies").insert({ name: "X", source: "x" })).error);
assert.ok((await anonC.from("agencies").select("*")).error || (await anonC.from("agencies").select("*")).data.length === 0);
assert.ok((await other.from("profiles").update({ role: "owner" }).eq("id", s.data.user.id)).error || (await other.from("profiles").select("role").single()).data.role === "pending");
assert.equal((await other.from("suppliers").select("*")).data.length, 0);
assert.ok((await anonC.rpc("dashboard_stats")).error);
ok("non-owner and anonymous users cannot read, write or self-promote");

const dup = await owner.rpc("find_agency_duplicates", { p_name: "ALPHA TRAVELS & TOURS", p_phone: "+234 803 123 4567" });
assert.ifError(dup.error); assert.equal(dup.data.length, 1); assert.match(dup.data[0].match_reason, /same name/); assert.match(dup.data[0].match_reason, /same phone/);
ok("duplicate detection matches name and phone variants");

const sc = await owner.rpc("apply_rule_score", { p_id: agency.id });
assert.ifError(sc.error); assert.ok(sc.data > 0);
ok("rule-based lead score: " + sc.data);

const msg = await owner.from("outreach_messages").insert({ agency_id: agency.id, channel: "whatsapp", kind: "introduction", recipient: "2348031234567", body: "Hello, test." }).select().single();
assert.ifError(msg.error);
assert.ok((await owner.from("outreach_messages").update({ status: "sent" }).eq("id", msg.data.id)).error);
ok("a draft cannot be marked sent without approval");

const req = await owner.rpc("request_message_approval", { p_message: msg.data.id });
assert.ifError(req.error);
assert.ok((await owner.rpc("mark_message_sent", { p_message: msg.data.id })).error);
ok("pending approval does not allow sending");

assert.ifError((await owner.rpc("decide_approval", { p_approval: req.data, p_approve: true })).error);
// Edit after approval -> approval cancelled, back to draft
await owner.from("outreach_messages").update({ body: "Hello, changed text." }).eq("id", msg.data.id);
const after = await owner.from("outreach_messages").select("status,approval_id").eq("id", msg.data.id).single();
assert.equal(after.data.status, "draft"); assert.equal(after.data.approval_id, null);
assert.equal((await owner.from("approvals").select("status").eq("id", req.data).single()).data.status, "cancelled");
// Re-attaching the old approval must fail (fingerprint mismatch)
assert.ok((await owner.from("outreach_messages").update({ approval_id: req.data, status: "approved" }).eq("id", msg.data.id)).error);
ok("editing after approval cancels it; old approval cannot be reused");

const req2 = await owner.rpc("request_message_approval", { p_message: msg.data.id });
assert.ifError((await owner.rpc("decide_approval", { p_approval: req2.data, p_approve: true })).error);
const sent = await owner.rpc("mark_message_sent", { p_message: msg.data.id });
assert.ifError(sent.error);
const ag2 = (await owner.from("agencies").select("status,next_follow_up,last_contacted_at").eq("id", agency.id).single()).data;
assert.equal(ag2.status, "awaiting_response"); assert.ok(ag2.next_follow_up); assert.ok(ag2.last_contacted_at);
assert.equal((await owner.from("approvals").select("status").eq("id", req2.data).single()).data.status, "executed");
ok("approved message sent: agency updated, follow-up scheduled, approval executed");

assert.ok((await owner.from("outreach_messages").update({ body: "sneaky" }).eq("id", msg.data.id)).error);
ok("a sent message cannot be edited");

const m2 = await owner.from("outreach_messages").insert({ agency_id: agency.id, channel: "whatsapp", kind: "follow_up", recipient: "2348031234567", body: "Second" }).select().single();
const r2 = await owner.rpc("request_message_approval", { p_message: m2.data.id });
await owner.rpc("decide_approval", { p_approval: r2.data, p_approve: true });
const blocked = await owner.rpc("mark_message_sent", { p_message: m2.data.id });
assert.ok(blocked.error && /limit is one message every/.test(blocked.error.message));
ok("anti-spam limit blocks a second message inside the minimum interval");

assert.ok((await owner.from("activity_logs").delete().gt("id", 0)).error || true);
const logs = (await owner.from("activity_logs").select("id")).data.length;
await owner.from("activity_logs").delete().gt("id", 0);
assert.equal((await owner.from("activity_logs").select("id")).data.length, logs);
assert.ok(logs > 3);
ok(`activity log is append-only (${logs} entries)`);

const st = await owner.rpc("dashboard_stats");
assert.ifError(st.error); assert.equal(st.data.total, 1); assert.equal(st.data.contacted, 1); assert.equal(st.data.revenue, null);
ok("dashboard figures come from real rows; revenue not estimated without assumptions");

assert.ifError((await owner.rpc("load_demo_data")).error);
assert.equal((await owner.rpc("dashboard_stats", { p_include_demo: false })).data.total, 1);
assert.equal((await owner.rpc("dashboard_stats")).data.demo_rows, 4);
assert.ifError((await owner.rpc("clear_demo_data")).error);
assert.equal((await owner.rpc("dashboard_stats")).data.demo_rows, 0);
ok("demo data is labelled, excludable and removable");

assert.ok((await owner.from("competitor_prices").insert({ competitor_name: "No Source Ltd", visa_category: "visa_on_arrival_approval", advertised_price: 1 })).error);
ok("competitor prices require a source");

const del = await owner.from("agencies").delete().eq("id", agency.id);
assert.ifError(del.error);
const delLog = await owner.from("activity_logs").select("summary").eq("action", "delete").eq("entity_id", agency.id);
assert.equal(delLog.data.length, 1);
ok("deletion is logged with a copy of the record");

const set = await owner.from("app_settings").update({ min_days_between_messages: 5 }).eq("id", true);
assert.ifError(set.error);
assert.ok((await other.from("app_settings").update({ ai_daily_request_limit: 999 }).eq("id", true).select()).data?.length === 0);
ok("owner can change settings; other accounts cannot");

const own = await owner.from("ai_tasks").insert({ task_type: "fake", est_cost_usd: -100 });
assert.ok(own.error);
ok("AI usage records cannot be written from the browser (so cost limits cannot be reset)");

console.log(`\n${passed} checks passed`);
