import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { stageLabel } from "../lib/types";

/* ---------------- Toasts ---------------- */
type Toast = { id: number; text: string; kind: "ok" | "error" };
const ToastCtx = createContext<(text: string, kind?: Toast["kind"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast["kind"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 7000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------------- Basics ---------------- */
export const Spinner = ({ label = "Loading…" }: { label?: string }) => (
  <div className="loading" role="status"><span className="spinner" aria-hidden="true" />{label}</div>
);

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-title">{title}</div>
      {children && <div className="empty-text">{children}</div>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export const ErrorBox = ({ error, retry }: { error: string; retry?: () => void }) => (
  <div className="alert alert-error" role="alert">
    <strong>Something went wrong.</strong> {error}
    {retry && <button className="btn btn-sm" onClick={retry}>Try again</button>}
  </div>
);

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

const STAGE_TONE: Record<string, string> = {
  new_lead: "neutral", researching: "neutral", message_prepared: "info", awaiting_approval: "warn",
  contacted: "info", awaiting_response: "info", responded: "info", interested: "good",
  negotiating: "good", partnership_agreed: "strong", not_interested: "muted",
  draft: "neutral", approved: "good", rejected: "bad", sent: "strong", cancelled: "muted",
  pending: "warn", executed: "strong", done: "good", skipped: "muted",
};
export function Badge({ status, label }: { status: string; label?: string }) {
  return <span className={`badge badge-${STAGE_TONE[status] ?? "neutral"}`}>{label ?? stageLabel(status).replace(/_/g, " ")}</span>;
}
export const DemoTag = () => <span className="badge badge-demo" title="Demonstration data, not a real record">DEMO</span>;

export function Score({ value, title }: { value: number | null; title?: string | null }) {
  if (value == null) return <span className="muted">—</span>;
  const tone = value >= 70 ? "high" : value >= 40 ? "mid" : "low";
  return <span className={`score score-${tone}`} title={title ?? undefined}>{value}</span>;
}

/* ---------------- Modal ---------------- */
export function Modal({ title, onClose, children, footer, wide }: {
  title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    ref.current?.querySelector<HTMLElement>("input,select,textarea,button:not(.modal-close)")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
      prev?.focus();
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ title, children, confirmLabel = "Confirm", danger, requireText, onConfirm, onClose }: {
  title: string; children: ReactNode; confirmLabel?: string; danger?: boolean; requireText?: string;
  onConfirm: () => Promise<void> | void; onClose: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const can = !requireText || typed.trim().toLowerCase() === requireText.trim().toLowerCase();
  return (
    <Modal title={title} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className={`btn ${danger ? "btn-danger" : "btn-primary"}`} disabled={!can || busy}
        onClick={async () => { setBusy(true); try { await onConfirm(); onClose(); } finally { setBusy(false); } }}>
        {busy ? "Working…" : confirmLabel}
      </button>
    </>}>
      <div className="stack">{children}</div>
      {requireText && (
        <label className="field">
          <span>Type <strong>{requireText}</strong> to confirm</span>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </label>
      )}
    </Modal>
  );
}

/* ---------------- Form fields ---------------- */
export function Field({ label, hint, error, children, span }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; span?: 1 | 2 }) {
  return (
    <label className={`field ${span === 2 ? "span-2" : ""} ${error ? "has-error" : ""}`}>
      <span>{label}</span>
      {children}
      {hint && !error && <small className="hint">{hint}</small>}
      {error && <small className="field-error">{error}</small>}
    </label>
  );
}

/* ---------------- Async loader hook ---------------- */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setLoading(true);
    fn().then((d) => { if (live) { setData(d); setError(null); } })
      .catch((e: Error) => { if (live) setError(e.message); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, loading, reload: () => setTick((t) => t + 1), setData };
}
