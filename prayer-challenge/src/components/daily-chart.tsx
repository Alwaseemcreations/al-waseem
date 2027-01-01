'use client';
import { useState } from 'react';

/** Days recorded by the whole group, one bar per challenge day. */
export function DailyChart({ data, max }: { data: { day: number; count: number }[]; max: number }) {
  const [at, setAt] = useState<number | null>(null);
  const shown = data.find((d) => d.day === at);
  return (
    <figure>
      <p className="h-7 text-muted" aria-live="off">{shown ? <><strong className="text-ink">Day {shown.day}:</strong> {shown.count} recorded</> : 'Point to or tap a bar to see its day.'}</p>
      <div className="relative mt-2 h-44 border-b border-[#8b968e] pl-9" onPointerLeave={() => setAt(null)}>
        {[1, 0.5].map((f) => <div key={f} className="absolute right-0 left-9 border-t border-line" style={{ bottom: `${f * 100}%` }}><span className="absolute -left-9 w-7 -translate-y-1/2 text-right text-sm text-muted">{Math.round(max * f)}</span></div>)}
        <div className="relative flex h-full items-end" aria-hidden="true">
          {Array.from({ length: 100 }, (_, i) => { const d = data[i]; return (
            <div key={i} className="flex h-full min-w-0 flex-1 items-end sm:px-px" onPointerEnter={() => d && setAt(d.day)} onPointerDown={() => d && setAt(d.day)}>
              {d && d.count > 0 && <div className={`w-full rounded-t-[3px] ${at === d.day ? 'bg-emerald-950' : 'bg-emerald-700'}`} style={{ height: `${(d.count / max) * 100}%` }} />}
            </div>); })}
        </div>
      </div>
      <div className="flex justify-between pl-9 text-sm text-muted" aria-hidden="true"><span>Day 1</span><span>Day 50</span><span>Day 100</span></div>
      <details className="mt-3"><summary className="link">Show as a table</summary><div className="mt-2 max-h-72 overflow-auto"><table className="table"><thead><tr><th scope="col">Day</th><th scope="col">Recorded</th></tr></thead><tbody>{data.map((d) => <tr key={d.day}><td>{d.day}</td><td className="tabular-nums lining-nums">{d.count}</td></tr>)}</tbody></table></div></details>
    </figure>
  );
}
