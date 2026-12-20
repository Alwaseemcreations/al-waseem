import { useState, type FormEvent } from "react";
import { supabase, friendly } from "../lib/supabase";

export default function Login({ mode: initial = "signin" }: { mode?: "signin" | "reset" | "newpass" }) {
  const [mode, setMode] = useState<"signin" | "signup" | "reset" | "newpass">(initial);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg({});
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        if (password.length < 10) throw new Error("Use at least 10 characters for your password.");
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
        if (error) throw error;
        if (!data.session) setMsg({ ok: "Account created. Check your email and click the confirmation link, then sign in." });
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/" });
        if (error) throw error;
        setMsg({ ok: "If that email has an account, a reset link is on its way." });
      } else {
        if (password.length < 10) throw new Error("Use at least 10 characters for your password.");
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setMsg({ ok: "Password updated." });
        location.replace("/");
      }
    } catch (err) {
      setMsg({ err: friendly((err as Error).message) });
    } finally {
      setBusy(false);
    }
  }

  const titles = { signin: "Sign in", signup: "Create the owner account", reset: "Reset your password", newpass: "Choose a new password" };
  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <img src="/logo.svg" alt="AL WASEEM Global Solutions" className="auth-logo" />
        <h1>{titles[mode]}</h1>
        <p className="muted">Private business assistant. Authorised access only.</p>
        {mode === "signup" && (
          <div className="alert alert-info">The first account created becomes the <strong>owner</strong>. Any later account has no access until the owner allows it.</div>
        )}
        {mode !== "newpass" && (
          <label className="field"><span>Email</span>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        )}
        {mode !== "reset" && (
          <label className="field"><span>{mode === "newpass" ? "New password" : "Password"}</span>
            <input type="password" required minLength={mode === "signin" ? 1 : 10}
              autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
            {mode !== "signin" && <small className="hint">At least 10 characters.</small>}
          </label>
        )}
        {msg.err && <div className="alert alert-error" role="alert">{msg.err}</div>}
        {msg.ok && <div className="alert alert-ok" role="status">{msg.ok}</div>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Please wait…" : titles[mode]}</button>
        <div className="auth-links">
          {mode === "signin" && <>
            <button type="button" className="link" onClick={() => setMode("reset")}>Forgot password?</button>
            <button type="button" className="link" onClick={() => setMode("signup")}>First time setup</button>
          </>}
          {(mode === "signup" || mode === "reset") && <button type="button" className="link" onClick={() => setMode("signin")}>Back to sign in</button>}
        </div>
      </form>
    </div>
  );
}
