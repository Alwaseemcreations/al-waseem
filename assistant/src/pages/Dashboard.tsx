import { Link } from "react-router-dom";
import { useState } from "react";
import { check, supabase } from "../lib/supabase";
import type { DashboardStats } from "../lib/types";
import { STAGES } from "../lib/types";
import { fmtDateTime, fmtMoney, relDay, today } from "../lib/format";
import { Empty, ErrorBox, PageHeader, Spinner, useLoad, DemoTag } from "../components/ui";
import BarChart from "../components/BarChart";

type Rec = { text: string; to: string; tone?: "warn" | "info" };

export default function Dashboard() {
  const [includeDemo, setIncludeDemo] = useState(true);
  const { data, error, loading, reload } = useLoad(async () => {
    const [stats, logs, due, top, prices, interestedNoFu] = await Promise.all([
      supabase.rpc("dashboard_stats", { p_include_demo: includeDemo }),
      supabase.from("activity_logs").select("id,actor,summary,created_at").order("created_at", { ascending: false }).limit(8),
      supabase.from("follow_ups").select("id,due_date,reason,agency_id,agencies(name,is_demo)").eq("status", "pending")
        .lte("due_date", today()).order("due_date").limit(6),
      supabase.from("agencies").select("id,name,lead_score,city,is_demo").in("status", ["new_lead", "researching"])
        .order("lead_score", { ascending: false, nullsFirst: false }).limit(3),
      supabase.from("competitor_prices").select("id", { count: "exact", head: true }),
      supabase.from("agencies").select("id,name").in("status", ["interested", "negotiating"]).is("next_follow_up", null).limit(3),
    ]);
    return {
      stats: check(stats) as DashboardStats, logs: check(logs) ?? [], due: (check(due) ?? []) as any[],
      top: check(top) ?? [], priceCount: prices.count ?? 0, interestedNoFu: check(interestedNoFu) ?? [],
    };
  }, [includeDemo]);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} retry={reload} />;
  if (!data) return null;
  const s = data.stats;

  const recs: Rec[] = [];
  if (s.approvals_pending) recs.push({ text: `${s.approvals_pending} item(s) are waiting for your approval.`, to: "/approvals", tone: "warn" });
  if (s.follow_ups_overdue) recs.push({ text: `${s.follow_ups_overdue} follow-up(s) are overdue. Agencies that hear back quickly are more likely to engage.`, to: "/follow-ups", tone: "warn" });
  data.interestedNoFu.forEach((a: any) => recs.push({ text: `${a.name} is interested but has no follow-up scheduled. Send a proposal or set a date.`, to: `/agencies/${a.id}` }));
  data.top.forEach((a: any) => recs.push({ text: `Approach ${a.name}${a.city ? " (" + a.city + ")" : ""}: highest-scored uncontacted lead${a.lead_score != null ? " (score " + a.lead_score + ")" : ""}.`, to: `/agencies/${a.id}` }));
  if (s.total === 0) recs.push({ text: "Add your first prospective agencies, manually or from a public directory listing.", to: "/lead-finder" });
  if (data.priceCount === 0) recs.push({ text: "Record advertised Egypt visa prices from competitors to understand the market.", to: "/market" });
  if (!s.revenue) recs.push({ text: "Set your revenue assumptions to see estimated potential revenue.", to: "/settings" });

  const tiles: [string, number, string, string?][] = [
    ["Total agencies", s.total, "/agencies"],
    ["New leads (to contact)", s.new_leads, "/agencies?status=new_lead", `${s.new_leads_30d} added in last 30 days`],
    ["Agencies contacted", s.contacted, "/agencies", `${s.contacted_this_month} this month`],
    ["Pending responses", s.pending_responses, "/agencies?status=awaiting_response"],
    ["Interested", s.interested, "/agencies?status=interested", "incl. negotiating"],
    ["Confirmed partnerships", s.partners, "/agencies?status=partnership_agreed"],
    ["Follow-ups due", s.follow_ups_due, "/follow-ups", s.follow_ups_overdue ? `${s.follow_ups_overdue} overdue` : undefined],
    ["Awaiting approval", s.approvals_pending, "/approvals"],
  ];

  return (
    <>
      <PageHeader title="Dashboard" subtitle={new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        actions={s.demo_rows > 0 && (
          <label className="check"><input type="checkbox" checked={includeDemo} onChange={(e) => setIncludeDemo(e.target.checked)} /> Include demo data</label>
        )} />
      {s.demo_rows > 0 && includeDemo && (
        <div className="alert alert-info"><DemoTag /> {s.demo_rows} demonstration agencies are included in these figures. They are not real. Remove them in <Link to="/settings">Settings</Link>.</div>
      )}

      <div className="tiles">
        {tiles.map(([label, n, to, sub]) => (
          <Link to={to} className="tile" key={label}>
            <span className="tile-label">{label}</span>
            <span className="tile-value">{n}</span>
            {sub && <span className="tile-sub">{sub}</span>}
          </Link>
        ))}
        <Link to="/settings" className="tile tile-wide">
          <span className="tile-label">Estimated potential revenue (monthly)</span>
          {s.revenue ? <>
            <span className="tile-value">{fmtMoney(s.revenue.partners_monthly, s.revenue.currency)}</span>
            <span className="tile-sub">Estimate: {s.partners} partner(s) × {s.revenue.applications} applications × {fmtMoney(s.revenue.margin, s.revenue.currency)} margin.
              Pipeline (interested): +{fmtMoney(s.revenue.pipeline_monthly, s.revenue.currency)}. Based on your assumptions, not actual sales.</span>
          </> : <span className="tile-sub">Not estimated. Set your assumptions in Settings.</span>}
        </Link>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2>Partnership pipeline</h2>
          {s.total === 0 ? <Empty title="No agencies yet" action={<Link className="btn btn-primary" to="/lead-finder">Add agencies</Link>} /> :
            <BarChart caption="Agencies by partnership stage" rows={STAGES.map(([k, label]) => ({ label, value: s.by_status[k] ?? 0 }))} />}
        </section>

        <section className="card">
          <h2>Recommended next actions</h2>
          <p className="muted small">Worked out from your records by fixed rules. For deeper analysis, ask the <Link to="/analyst">AI Business Analyst</Link>.</p>
          {recs.length === 0 ? <Empty title="Nothing urgent">You are up to date.</Empty> : (
            <ul className="rec-list">
              {recs.slice(0, 7).map((r, i) => <li key={i} className={r.tone ? `rec-${r.tone}` : ""}><Link to={r.to}>{r.text}</Link></li>)}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head"><h2>Follow-ups due</h2><Link to="/follow-ups" className="small">All follow-ups</Link></div>
          {data.due.length === 0 ? <Empty title="No follow-ups due today" /> : (
            <ul className="list">
              {data.due.map((f) => (
                <li key={f.id}>
                  <Link to={`/agencies/${f.agency_id}`}>{f.agencies?.name}</Link> {f.agencies?.is_demo && <DemoTag />}
                  <span className={`small ${f.due_date < today() ? "text-bad" : "muted"}`}> · {relDay(f.due_date)}</span>
                  {f.reason && <div className="muted small">{f.reason}</div>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head"><h2>Recent activity</h2><Link to="/activity" className="small">Full log</Link></div>
          {data.logs.length === 0 ? <Empty title="No activity yet" /> : (
            <ul className="list">
              {data.logs.map((l: any) => (
                <li key={l.id}><span className={`actor actor-${l.actor}`}>{l.actor}</span> {l.summary}
                  <div className="muted small">{fmtDateTime(l.created_at)}</div></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
