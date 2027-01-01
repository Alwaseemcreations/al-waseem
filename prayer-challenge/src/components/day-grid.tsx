import type { Progress } from '@/lib/session';
import { formatDate } from '@/lib/format';

export const milestones = [7, 14, 30, 50, 75, 100];
const cell = 'flex aspect-square items-center justify-center rounded-md text-[0.65rem] min-[380px]:text-xs tabular-nums lining-nums sm:text-base';
const words = { completed: 'completed', missed: 'not recorded', open: 'can be recorded now', upcoming: 'upcoming' };
const look = {
  completed: 'bg-emerald-700 font-bold text-white',
  open: 'bg-white font-bold text-emerald-950 ring-2 ring-gold ring-inset',
  missed: 'bg-ivory-deep text-muted',
  upcoming: 'border border-line bg-white text-muted',
};

/** The participant's own 100 days. */
export function DayGrid({ progress }: { progress: Progress }) {
  return (
    <div>
      <ol className="grid grid-cols-10 gap-1 sm:gap-1.5" aria-label="Your 100 days">
        {progress.days.map((d) => (
          <li key={d.day} className={`${cell} ${look[d.state]} ${d.date === progress.today ? 'outline-2 outline-offset-2 outline-gold' : ''}`}
            title={`Day ${d.day}, ${formatDate(d.date)}: ${words[d.state]}${d.prayers.length > 1 ? `, ${d.prayers.length} prayers` : ''}`}>
            <span aria-hidden="true">{d.day}</span>
            <span className="sr-only">Day {d.day}, {formatDate(d.date)}: {words[d.state]}{d.prayers.length > 1 && `, ${d.prayers.length} prayers`}</span>
          </li>
        ))}
      </ol>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2" aria-hidden="true">
        {([['completed', 'Completed'], ['open', 'Open to record'], ['missed', 'Not recorded'], ['upcoming', 'Upcoming']] as const).map(([k, t]) => (
          <li key={k} className="flex items-center gap-2"><span className={`size-4 rounded-sm ${look[k]}`} />{t}</li>
        ))}
      </ul>
    </div>
  );
}

/** Landing page: the shape of the journey, with its milestone days marked. */
export function JourneyGrid() {
  return (
    <div role="img" aria-label="One hundred days, with milestones on days 7, 14, 30, 50, 75 and 100" className="grid grid-cols-10 gap-1 sm:gap-1.5">
      {Array.from({ length: 100 }, (_, i) => i + 1).map((n) => (
        <span key={n} className={`${cell} ${milestones.includes(n) ? 'bg-gold font-bold text-emerald-950' : 'bg-emerald-800 text-emerald-200'}`}>{n}</span>
      ))}
    </div>
  );
}
