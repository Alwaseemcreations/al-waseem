import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth";
import { isConfigured, supabase } from "./lib/supabase";
import { Spinner, ToastProvider } from "./components/ui";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Agencies from "./pages/Agencies";
import AgencyDetail from "./pages/AgencyDetail";

const LeadFinder = lazy(() => import("./pages/LeadFinder"));
const Outreach = lazy(() => import("./pages/Outreach"));
const Approvals = lazy(() => import("./pages/Approvals"));
const FollowUps = lazy(() => import("./pages/FollowUps"));
const Market = lazy(() => import("./pages/Market"));
const Suppliers = lazy(() => import("./pages/Suppliers"));
const Analyst = lazy(() => import("./pages/Analyst"));
const Reports = lazy(() => import("./pages/Reports"));
const Activity = lazy(() => import("./pages/Activity"));
const SettingsPage = lazy(() => import("./pages/Settings"));

function Gate() {
  const { session, profile, loading, recovery } = useAuth();
  if (loading) return <div className="center-screen"><Spinner /></div>;
  if (recovery) return <Login mode="newpass" />;
  if (!session) return <Login />;
  if (profile?.role !== "owner") {
    return (
      <div className="auth-page"><div className="auth-card">
        <h1>No access yet</h1>
        <p>This account ({session.user.email}) is not the owner account, so it cannot see any business data.</p>
        <button className="btn" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div></div>
    );
  }
  return (
    <Suspense fallback={<div className="content"><Spinner /></div>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="agencies" element={<Agencies />} />
          <Route path="agencies/:id" element={<AgencyDetail />} />
          <Route path="lead-finder" element={<LeadFinder />} />
          <Route path="outreach" element={<Outreach />} />
          <Route path="approvals" element={<Approvals />} />
          <Route path="follow-ups" element={<FollowUps />} />
          <Route path="market" element={<Market />} />
          <Route path="suppliers" element={<Suppliers />} />
          <Route path="analyst" element={<Analyst />} />
          <Route path="reports" element={<Reports />} />
          <Route path="activity" element={<Activity />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

function NotConfigured() {
  return (
    <div className="auth-page"><div className="auth-card">
      <img src="/logo.svg" alt="" className="auth-logo" />
      <h1>Almost ready</h1>
      <p>The app is not connected to Supabase yet. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> as
        environment variables (see <code>project-docs/04-business-assistant-guide.md</code>), then rebuild.</p>
    </div></div>
  );
}

export default function App() {
  if (!isConfigured) return <NotConfigured />;
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider><Gate /></AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
