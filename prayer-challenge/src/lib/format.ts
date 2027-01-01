/** Formats a calendar date (YYYY-MM-DD) without shifting it between time zones. */
export function formatDate(date: string, style: 'long' | 'short' = 'long') {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: style === 'long' ? 'long' : 'short', year: style === 'long' ? 'numeric' : undefined, timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}
export function formatWeekday(date: string) {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}
export function formatMoment(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(iso));
}
export function formatTime(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone }).format(new Date(iso));
}
export const formatHour = (h: number) => (h === 0 ? '12 midnight' : h === 12 ? '12 noon' : h < 12 ? `${h} am` : `${h - 12} pm`);
/** '04:30:00' becomes '4:30 am'. */
export function formatClock(t: string) {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
