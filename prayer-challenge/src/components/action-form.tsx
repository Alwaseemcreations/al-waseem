'use client';
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type ReactNode } from 'react';
import type { Result } from '@/actions/result';

const Pending = createContext(false);

/**
 * A form backed by a server action. It still submits without JavaScript, keeps what
 * was typed when there is an error, and announces the outcome.
 */
export function ActionForm({ action, children, className, resetOnSuccess }: {
  action: (state: Result, form: FormData) => Promise<Result>; children: ReactNode; className?: string; resetOnSuccess?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && resetOnSuccess) form.current?.reset(); }, [state, resetOnSuccess]);
  return (
    <form ref={form} action={dispatch} className={className} onSubmit={(e) => {
      e.preventDefault();
      if (pending) return;
      const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      startTransition(() => dispatch(data));
    }}>
      <Pending.Provider value={pending}>{children}</Pending.Provider>
      <div aria-live="polite">{state && !pending && <Message state={state} />}</div>
    </form>
  );
}

export function Message({ state }: { state: NonNullable<Result> }) {
  return state.error
    ? <p role="alert" className="mt-3 rounded-lg border border-danger/40 bg-red-50 px-4 py-3 text-danger">{state.error}</p>
    : <p className="mt-3 rounded-lg bg-emerald-50 px-4 py-3 text-emerald-800">{state.ok}</p>;
}

/** With `confirm`, asks before submitting. */
export function SubmitButton({ children, name, value, className = 'btn', confirm, label }: {
  children: ReactNode; name?: string; value?: string; className?: string; label?: string;
  confirm?: { title: string; body: string; action: string };
}) {
  const pending = useContext(Pending);
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const agreed = useRef(false);
  return (
    <>
      <button ref={button} type="submit" name={name} value={value} className={className} disabled={pending} aria-label={label}
        onClick={(e) => {
          if (!confirm || agreed.current) { agreed.current = false; return; }
          e.preventDefault();
          if (button.current?.form?.reportValidity()) dialog.current?.showModal();
        }}>
        {pending ? 'Please wait…' : children}
      </button>
      {confirm && (
        <dialog ref={dialog} className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl bg-white p-6 text-left text-ink shadow-xl">
          <h2 className="text-xl">{confirm.title}</h2>
          <p className="mt-2 font-normal whitespace-normal">{confirm.body}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" className="btn-quiet" onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="button" className="btn !min-h-11 !text-base" onClick={() => {
              dialog.current?.close(); agreed.current = true; button.current?.click();
            }}>{confirm.action}</button>
          </div>
        </dialog>
      )}
    </>
  );
}
