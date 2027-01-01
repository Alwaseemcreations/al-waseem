'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Message } from '@/components/action-form';
import { Checkbox, Field, Select } from '@/components/ui';
import { explainAuth } from '@/lib/messages';
import { browserClient } from '@/lib/supabase-browser';
import { isEmail, validateRegistration, type FieldErrors, type Registration } from '@/lib/validate';

type Outcome = { ok?: string; error?: string } | null;

/** Runs one auth step at a time, with a visible waiting state and a clear result. */
function useStep() {
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<Outcome>(null);
  async function run(step: () => Promise<Outcome | void>) {
    if (busy) return;
    setBusy(true); setState(null);
    try { const r = await step(); if (r) setState(r); }
    catch { setState({ error: 'We could not reach the server. Check your connection and try again.' }); }
    setBusy(false);
  }
  return { busy, state, setState, run };
}
const Go = ({ busy, children }: { busy: boolean; children: ReactNode }) => <button className="btn w-full" disabled={busy}>{busy ? 'Please wait…' : children}</button>;
const Status = ({ state }: { state: Outcome }) => <div aria-live="polite">{state && <Message state={state} />}</div>;
const values = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return new FormData(e.currentTarget); };
const get = (f: FormData, k: string) => String(f.get(k) ?? '');
// A full page load, so the server sees the new session cookie.
const open = (path: string) => window.location.assign(path);

export function RegisterForm({ countries, timeZones }: { countries: { code: string; name: string }[]; timeZones: string[] }) {
  const { busy, state, run } = useStep();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sentTo, setSentTo] = useState('');
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const select = form.current?.elements.namedItem('time_zone') as HTMLSelectElement | null;
    if (select && timeZones.includes(zone)) select.value = zone;
  }, [timeZones]);
  useEffect(() => { form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(); }, [errors]);

  if (sentTo) return <CheckEmail email={sentTo} />;
  return (
    <form method="post" ref={form} noValidate className="space-y-5" onSubmit={(e) => {
      const f = values(e);
      const r: Registration = {
        full_name: get(f, 'full_name'), email: get(f, 'email').trim(), phone: get(f, 'phone').trim(), country: get(f, 'country'),
        time_zone: get(f, 'time_zone'), password: get(f, 'password'), agree: f.get('agree') === 'on',
      };
      const problems = validateRegistration(r);
      setErrors(problems);
      if (Object.keys(problems).length) return;
      run(async () => {
        const { error } = await browserClient().auth.signUp({
          email: r.email, password: r.password,
          options: { data: { full_name: r.full_name.trim(), phone: r.phone, country: r.country, time_zone: r.time_zone, guidelines_accepted: true } },
        });
        if (error) return { error: explainAuth(error) };
        setSentTo(r.email);
        window.scrollTo(0, 0);
      });
    }}>
      <Field label="Full name" name="full_name" autoComplete="name" hint="As you would like it to appear on a certificate." error={errors.full_name} required />
      <Field label="Email address" name="email" type="email" autoComplete="email" inputMode="email" error={errors.email} required />
      <Field label="Phone number (optional)" name="phone" type="tel" autoComplete="tel" error={errors.phone} />
      <Select label="Country" name="country" autoComplete="country" defaultValue="" error={errors.country} required>
        <option value="" disabled>Choose your country</option>
        {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
      </Select>
      <Select label="Time zone" name="time_zone" defaultValue="" hint="We use this to know when your day begins and ends." error={errors.time_zone} required>
        <option value="" disabled>Choose your time zone</option>
        {timeZones.map((z) => <option key={z} value={z}>{z.replaceAll('_', ' ')}</option>)}
      </Select>
      <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 8 characters." error={errors.password} required />
      <div>
        <Checkbox name="agree" required aria-invalid={errors.agree ? true : undefined} label={<>I have read and agree to the <Link href="/guidelines" target="_blank" className="link">challenge guidelines</Link>.</>} />
        {errors.agree && <p className="mt-1 font-medium text-danger">{errors.agree}</p>}
      </div>
      <Go busy={busy}>Register</Go>
      <Status state={state} />
      <p>Already registered? <Link href="/login" className="link">Sign in</Link></p>
    </form>
  );
}

function CheckEmail({ email }: { email: string }) {
  const { busy, state, run } = useStep();
  return (
    <div role="status">
      <h2>One more step: check your email</h2>
      <p className="mt-3 text-lg">We have sent a message to <strong className="break-all">{email}</strong>. Open it and confirm your address, and your application will go to the Foundation for review.</p>
      <p className="mt-3">If it does not arrive within a few minutes, look in your spam folder.</p>
      <button className="btn-quiet mt-5" disabled={busy} onClick={() => run(async () => {
        const { error } = await browserClient().auth.resend({ type: 'signup', email });
        return error ? { error: explainAuth(error) } : { ok: 'Sent again. Please check your inbox.' };
      })}>{busy ? 'Please wait…' : 'Send the email again'}</button>
      <Status state={state} />
    </div>
  );
}

export function LoginForm() {
  const { busy, state, run } = useStep();
  const [unconfirmed, setUnconfirmed] = useState('');
  if (unconfirmed) return <CheckEmail email={unconfirmed} />;
  return (
    <form method="post" className="space-y-5" onSubmit={(e) => {
      const f = values(e);
      run(async () => {
        const auth = browserClient().auth;
        const email = get(f, 'email').trim();
        const { error } = await auth.signInWithPassword({ email, password: get(f, 'password') });
        if (error?.code === 'email_not_confirmed') { setUnconfirmed(email); return; }
        if (error) return { error: explainAuth(error) };
        const { data } = await auth.mfa.getAuthenticatorAssuranceLevel();
        open(data?.nextLevel === 'aal2' && data.currentLevel !== 'aal2' ? '/login/verify' : '/home');
        return { ok: 'Signed in. Opening your account…' };
      });
    }}>
      <Field label="Email address" name="email" type="email" autoComplete="email" inputMode="email" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <Go busy={busy}>Sign in</Go>
      <Status state={state} />
      <p className="flex flex-wrap justify-between gap-3"><Link href="/forgot-password" className="link">Forgot your password?</Link><Link href="/register" className="link">Register</Link></p>
    </form>
  );
}

export function VerifyCodeForm() {
  const { busy, state, run } = useStep();
  return (
    <form method="post" className="space-y-5" onSubmit={(e) => {
      const f = values(e);
      run(async () => {
        const { mfa } = browserClient().auth;
        const { data, error } = await mfa.listFactors();
        if (error) return { error: explainAuth(error) };
        const factor = data.totp[0];
        if (!factor) { open('/home'); return; }
        const r = await mfa.challengeAndVerify({ factorId: factor.id, code: get(f, 'code').replace(/\s/g, '') });
        if (r.error) return { error: explainAuth(r.error) };
        open('/home');
      });
    }}>
      <p className="text-lg">Enter the 6-digit code from your authenticator app.</p>
      <Field label="Code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required autoFocus />
      <Go busy={busy}>Continue</Go>
      <Status state={state} />
    </form>
  );
}

export function ForgotPasswordForm() {
  const { busy, state, run } = useStep();
  return (
    <form method="post" className="space-y-5" onSubmit={(e) => {
      const email = get(values(e), 'email').trim();
      run(async () => {
        if (!isEmail(email)) return { error: 'Please enter a full email address.' };
        const { error } = await browserClient().auth.resetPasswordForEmail(email);
        // The same answer whether or not the account exists.
        return error ? { error: explainAuth(error) } : { ok: 'If that address has an account, a message is on its way. Please check your inbox.' };
      });
    }}>
      <p className="text-lg">Enter your email address and we will send you a link to choose a new password.</p>
      <Field label="Email address" name="email" type="email" autoComplete="email" inputMode="email" required />
      <Go busy={busy}>Send the link</Go>
      <Status state={state} />
      <p><Link href="/login" className="link">Back to sign in</Link></p>
    </form>
  );
}

export function NewPasswordForm({ stay, askCurrent }: { stay?: boolean; askCurrent?: string }) {
  const { busy, state, run } = useStep();
  return (
    <form method="post" className="space-y-5" onSubmit={(e) => {
      const el = e.currentTarget; const f = values(e);
      run(async () => {
        if (get(f, 'password').length < 8) return { error: 'Your password needs at least 8 characters.' };
        const auth = browserClient().auth;
        if (askCurrent) {
          const check = await auth.signInWithPassword({ email: askCurrent, password: get(f, 'current') });
          if (check.error) return { error: 'Your current password is not correct.' };
        }
        const { error } = await auth.updateUser({ password: get(f, 'password') });
        if (error) return { error: error.code === 'insufficient_aal' ? 'Please sign in again with your authenticator code, then change your password.' : explainAuth(error) };
        await auth.signOut({ scope: 'others' });
        if (stay) { el.reset(); return { ok: 'Your password is changed. Other devices have been signed out.' }; }
        open('/home');
      });
    }}>
      {askCurrent && <Field label="Current password" name="current" type="password" autoComplete="current-password" required />}
      <Field label="New password" name="password" type="password" autoComplete="new-password" hint="At least 8 characters." required />
      <Go busy={busy}>Save new password</Go>
      <Status state={state} />
    </form>
  );
}

const confirmTypes = { email: 'Confirm my email', recovery: 'Choose a new password', invite: 'Set my password' } as const;
/** A button rather than an automatic step, because some mail apps open links to scan them, which would use the link up. */
export function ConfirmForm({ token, type }: { token: string; type: string }) {
  const { busy, state, run } = useStep();
  const kind = type in confirmTypes ? (type as keyof typeof confirmTypes) : null;
  if (!token || !kind) return <p className="text-lg">This link is incomplete. Please open it again from your email, or <Link className="link" href="/login">sign in</Link>.</p>;
  return (
    <form method="post" onSubmit={(e) => {
      e.preventDefault();
      run(async () => {
        const { error } = await browserClient().auth.verifyOtp({ token_hash: token, type: kind });
        if (error) return { error: `${explainAuth(error)} ${kind === 'recovery' ? 'Please ask for a new link.' : 'If you have already confirmed, you can sign in.'}` };
        open(kind === 'email' ? '/home' : '/reset-password');
      });
    }}>
      <p className="mb-5 text-lg">{kind === 'email' ? 'Press the button to confirm your email address and send your application.' : 'Press the button to continue.'}</p>
      <Go busy={busy}>{confirmTypes[kind]}</Go>
      <Status state={state} />
      {state?.error && <p className="mt-4 flex gap-6"><Link href="/login" className="link">Sign in</Link><Link href="/forgot-password" className="link">Send me a new link</Link></p>}
    </form>
  );
}

/** Two-step verification for administrators. */
export function TwoStepSetup({ enabled }: { enabled: boolean }) {
  const { busy, state, run } = useStep();
  const [factor, setFactor] = useState<{ id: string; qr: string; secret: string } | null>(null);
  if (enabled) return <p className="rounded-lg bg-emerald-50 px-4 py-3 text-emerald-800">Two-step verification is on for your account.</p>;
  if (!factor) return (
    <div>
      <p>Protect your administrator account with a code from an authenticator app, such as Google Authenticator, as well as your password.</p>
      <button className="btn-quiet mt-4" disabled={busy} onClick={() => run(async () => {
        const { mfa } = browserClient().auth;
        const list = await mfa.listFactors();
        for (const f of list.data?.all ?? []) if (f.status === 'unverified') await mfa.unenroll({ factorId: f.id });
        const { data, error } = await mfa.enroll({ factorType: 'totp', issuer: '100 Days Prayer Challenge' });
        if (error) return { error: explainAuth(error) };
        setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
      })}>{busy ? 'Please wait…' : 'Set up two-step verification'}</button>
      <Status state={state} />
    </div>
  );
  return (
    <form method="post" className="space-y-4" onSubmit={(e) => {
      const code = get(values(e), 'code').replace(/\s/g, '');
      run(async () => {
        const { error } = await browserClient().auth.mfa.challengeAndVerify({ factorId: factor.id, code });
        if (error) return { error: explainAuth(error) };
        window.location.reload();
      });
    }}>
      <p>Scan this with your authenticator app, then enter the code it shows.</p>
      <img src={factor.qr} alt="QR code for your authenticator app" width={200} height={200} className="bg-white" />
      <p className="hint">Cannot scan? Enter this key by hand: <code className="break-all select-all">{factor.secret}</code></p>
      <Field label="Code" name="code" inputMode="numeric" autoComplete="one-time-code" required />
      <Go busy={busy}>Turn on</Go>
      <Status state={state} />
    </form>
  );
}
