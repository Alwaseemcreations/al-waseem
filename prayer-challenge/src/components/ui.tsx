import Link from 'next/link';
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

type Common = { label: string; hint?: ReactNode; error?: string };
function Wrap({ id, label, hint, error, children }: Common & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {hint && <p id={`${id}-hint`} className="hint mb-1.5">{hint}</p>}
      {children}
      {error && <p id={`${id}-error`} className="mt-1 font-medium text-danger">{error}</p>}
    </div>
  );
}
const described = (id: string, c: Common) => [c.hint && `${id}-hint`, c.error && `${id}-error`].filter(Boolean).join(' ') || undefined;

export function Field({ label, hint, error, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <Wrap {...{ id, label, hint, error }}><input id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={described(id, { label, hint, error })} {...rest} /></Wrap>;
}
export function Select({ label, hint, error, children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return <Wrap {...{ id, label, hint, error }}><select id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={described(id, { label, hint, error })} {...rest}>{children}</select></Wrap>;
}
export function TextArea({ label, hint, error, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return <Wrap {...{ id, label, hint, error }}><textarea id={id} rows={4} className="input" aria-invalid={error ? true : undefined} aria-describedby={described(id, { label, hint, error })} {...rest} /></Wrap>;
}
export function Checkbox({ label, hint, ...rest }: { label: ReactNode; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex cursor-pointer gap-3">
      <input type="checkbox" className="check" {...rest} />
      <span>{label}{hint && <span className="hint block">{hint}</span>}</span>
    </label>
  );
}

export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 no-underline sm:gap-3">
      <img src="/logo-small.webp" width={56} height={56} alt="" className="size-11 sm:size-14" />
      <span className="font-serif leading-tight text-emerald-950">
        <strong className="block text-base leading-tight sm:text-xl">Al Waseem Foundation</strong>
        <span className="hidden text-base text-muted sm:block">100 Days Prayer Consistency Challenge</span>
      </span>
    </Link>
  );
}

export function Footer({ email, phone }: { email?: string | null; phone?: string | null }) {
  return (
    <footer className="no-print mt-auto bg-emerald-950 text-emerald-100">
      <div className="wrap flex flex-col gap-8 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <img src="/logo-small.webp" width={72} height={72} alt="" />
          <p className="max-w-64 font-serif text-lg leading-snug text-white">Al Waseem Foundation for Da&rsquo;wah and Islamic Research</p>
        </div>
        <ul className="space-y-1 sm:text-right">
          {email && <li><a className="underline underline-offset-4 hover:text-white" href={`mailto:${email}`}>{email}</a></li>}
          {phone && <li><a className="underline underline-offset-4 hover:text-white" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>{phone}</a></li>}
          <li><Link className="underline underline-offset-4 hover:text-white" href="/guidelines">Guidelines</Link></li>
          <li><Link className="underline underline-offset-4 hover:text-white" href="/privacy">Privacy</Link></li>
        </ul>
      </div>
    </footer>
  );
}

/** Centred page used by sign-in, registration and status screens. */
export function FocusPage({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-ivory">
      <header className="wrap py-4"><Brand /></header>
      <main className={`mx-auto w-full px-4 pt-4 pb-16 ${wide ? 'max-w-3xl' : 'max-w-xl'}`}>
        <div className="rounded-2xl bg-white p-6 shadow-[0_1px_0_var(--color-line)] sm:p-10">
          <h1>{title}</h1>
          <div className="mt-5">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="mb-7"><h1>{title}</h1>{children && <p className="mt-2 max-w-2xl text-lg text-muted">{children}</p>}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-ivory px-5 py-6 text-muted">{children}</p>;
}
