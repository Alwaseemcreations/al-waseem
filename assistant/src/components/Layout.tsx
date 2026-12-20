import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { today } from "../lib/format";

type Item = { to: string; label: string; icon: string; badge?: "approvals" | "followups" };
const NAV: { group: string; items: Item[] }[] = [
  { group: "Overview", items: [{ to: "/", label: "Dashboard", icon: "M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z" }] },
  { group: "Partnerships", items: [
    { to: "/agencies", label: "Agencies (CRM)", icon: "M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.7 0-8 1.3-8 4v3h8v-3c0-1 .4-2 1.2-2.8A11 11 0 0 0 8 13zm8 0c-2.7 0-8 1.3-8 4v3h16v-3c0-2.7-5.3-4-8-4z" },
    { to: "/lead-finder", label: "Lead Finder", icon: "M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" },
    { to: "/outreach", label: "Partnership Agent", icon: "M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM6 9h12v2H6zm8 5H6v-2h8zm4-6H6V6h12z" },
    { to: "/approvals", label: "Approval Centre", icon: "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z", badge: "approvals" },
    { to: "/follow-ups", label: "Follow-ups", icon: "M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm4.2 14.2L11 13V7h1.5v5.2l4.5 2.7z", badge: "followups" },
  ] },
  { group: "Intelligence", items: [
    { to: "/market", label: "Market Intelligence", icon: "M3.5 18.5 9.5 12.5l4 4L22 6.9 20.6 5.5l-7.1 8-4-4L2 17z" },
    { to: "/analyst", label: "AI Business Analyst", icon: "M21 10.1V8l-3-1.7V3h-2.2L13 1.5 10.2 3H8v3.3L5 8v2.1L3 12l2 1.9V16l3 1.7V21h2.2l2.8 1.5 2.8-1.5H18v-3.3l3-1.7v-2.1l2-1.9zM12 16a4 4 0 1 1 4-4 4 4 0 0 1-4 4z" },
    { to: "/reports", label: "Documents & Reports", icon: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm2 16H8v-2h8zm0-4H8v-2h8zm-3-5V3.5L18.5 9z" },
  ] },
  { group: "Confidential", items: [
    { to: "/suppliers", label: "Suppliers", icon: "M12 1 3 5v6c0 5.5 3.8 10.7 9 12 5.2-1.3 9-6.5 9-12V5zm0 10.99h7c-.5 4.1-3.3 7.8-7 8.9V12H5V6.3l7-3.1z" },
  ] },
  { group: "System", items: [
    { to: "/activity", label: "Activity Log", icon: "M13 3a9 9 0 0 0-9 9H1l3.9 3.9L9 12H6a7 7 0 1 1 2.1 5l-1.4 1.4A9 9 0 1 0 13 3zm-1 5v5l4.3 2.5.7-1.2-3.5-2.1V8z" },
    { to: "/settings", label: "Settings", icon: "M19.1 12.9a7 7 0 0 0 0-1.8l2-1.6-2-3.4-2.4 1a7 7 0 0 0-1.6-.9L14.8 3h-4l-.4 2.6a7 7 0 0 0-1.5.9l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 1.8l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 1.5.9l.4 2.6h4l.4-2.6a7 7 0 0 0 1.5-.9l2.4 1 2-3.4zM12.8 15.5a3.5 3.5 0 1 1 3.5-3.5 3.5 3.5 0 0 1-3.5 3.5z" },
  ] },
];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d={d} /></svg>
);

export function useTheme() {
  const [theme, setTheme] = useState<string>(() => localStorage.getItem("theme") ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("theme", theme); }, [theme]);
  return [theme, () => setTheme((t) => (t === "dark" ? "light" : "dark"))] as const;
}

export default function Layout() {
  const { profile, session } = useAuth();
  const [open, setOpen] = useState(false);
  const [theme, toggle] = useTheme();
  const [counts, setCounts] = useState({ approvals: 0, followups: 0 });
  const loc = useLocation();

  useEffect(() => {
    setOpen(false);
    Promise.all([
      supabase.from("approvals").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("follow_ups").select("id", { count: "exact", head: true }).eq("status", "pending").lte("due_date", today()),
    ]).then(([a, f]) => setCounts({ approvals: a.count ?? 0, followups: f.count ?? 0 }));
  }, [loc.pathname]);

  const nav: ReactNode = NAV.map((g) => (
    <div className="nav-group" key={g.group}>
      <div className="nav-group-label">{g.group}</div>
      {g.items.map((it) => (
        <NavLink key={it.to} to={it.to} end={it.to === "/"} className="nav-link">
          <Icon d={it.icon} />
          <span>{it.label}</span>
          {it.badge && counts[it.badge] > 0 && <span className="nav-badge">{counts[it.badge]}</span>}
        </NavLink>
      ))}
    </div>
  ));

  return (
    <div className={`shell ${open ? "nav-open" : ""}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand">
          <img src="/mark-white.svg" alt="" className="brand-logo" />
          <div>
            <div className="brand-name">AL WASEEM</div>
            <div className="brand-sub">Business Assistant</div>
          </div>
        </div>
        <nav>{nav}</nav>
        <div className="sidebar-foot">
          <div className="who" title={session?.user.email ?? ""}>{profile?.full_name || session?.user.email}</div>
          <div className="row gap-s">
            <button className="btn btn-ghost-light btn-sm" onClick={toggle}>{theme === "dark" ? "Light mode" : "Dark mode"}</button>
            <button className="btn btn-ghost-light btn-sm" onClick={() => supabase.auth.signOut()}>Sign out</button>
          </div>
        </div>
      </aside>
      <div className="scrim" onClick={() => setOpen(false)} />
      <div className="main">
        <header className="topbar">
          <button className="menu-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            <Icon d="M3 18h18v-2H3zm0-5h18v-2H3zm0-7v2h18V6z" />
          </button>
          <span className="topbar-title">AL WASEEM Business Assistant</span>
          {counts.approvals > 0 && <NavLink to="/approvals" className="topbar-pill">{counts.approvals} to approve</NavLink>}
        </header>
        <main className="content" id="main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
