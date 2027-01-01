import { buildCalendar } from '@/lib/calendar';
import { commitmentName, confirmed, getSession, must, type Progress } from '@/lib/session';

export async function GET() {
  const s = await getSession();
  const e = s?.current;
  if (!s || e?.status !== 'approved') return new Response('Please sign in first.', { status: 401 });
  const p = must(await s.db.rpc('get_my_progress', { p_enrollment: e.id })) as Progress | null;
  const left = p?.days.filter((d) => d.date >= p.today) ?? [];
  const alarms = confirmed(e).filter((c) => c.alarm_time).map((c) => ({ id: c.id, name: commitmentName(c), time: c.alarm_time! }));
  if (!left.length || !alarms.length) return new Response('There are no alarms to add.', { status: 404 });
  return new Response(buildCalendar(alarms, left[0].date, left.length), {
    headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': 'attachment; filename="prayer-alarms.ics"' },
  });
}
