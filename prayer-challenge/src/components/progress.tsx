import type { Progress } from '@/lib/session';
import { plural } from '@/lib/format';

export function ProgressBar({ p }: { p: Progress }) {
  return (
    <div>
      <p className="mb-2 flex items-baseline justify-between"><span className="font-serif text-3xl font-bold text-emerald-950">{p.percent}%</span><span className="text-muted">{p.completed} of 100 days</span></p>
      <div role="progressbar" aria-label="Overall progress" aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100} className="h-3 overflow-hidden rounded-full bg-emerald-100">
        <div className="h-full rounded-full bg-emerald-700" style={{ width: `${p.percent}%` }} />
      </div>
    </div>
  );
}
export function Stats({ p, all }: { p: Progress; all?: boolean }) {
  const rows: [string, string][] = [
    ['Days completed', `${p.completed}`], ['Days remaining', `${p.remaining}`],
    ['Current streak', plural(p.currentStreak, 'day')], ['Longest streak', plural(p.longestStreak, 'day')],
    ...(all ? [['Days not recorded', `${p.missed}`], ['Challenge day', p.day ? `${p.day} of 100` : 'Not started']] as [string, string][] : []),
  ];
  return (
    <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
      {rows.map(([k, v]) => <div key={k} className="border-t border-line pt-2"><dt className="text-muted">{k}</dt><dd className="font-serif text-2xl font-bold text-emerald-950">{v}</dd></div>)}
    </dl>
  );
}
