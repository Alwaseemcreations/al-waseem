const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, ' ');
/** Calendar lines may hold 75 bytes at most; longer ones continue on the next line. */
function fold(line: string) {
  const out: string[] = []; let now = '';
  for (const ch of line) {
    if (Buffer.byteLength(now + ch) > (out.length ? 74 : 75)) { out.push(now); now = ''; }
    now += ch;
  }
  return [...out, now].join('\r\n ');
}

/** Daily events with an alert. Times have no zone attached, so they follow the phone's own clock. */
export function buildCalendar(alarms: { id: string; name: string; time: string }[], firstDay: string, days: number, stamp = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Al Waseem Foundation//Prayer Challenge//EN'];
  for (const a of alarms) lines.push(
    'BEGIN:VEVENT', `UID:${a.id}@prayer-challenge`, `DTSTAMP:${stamp.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${firstDay.replaceAll('-', '')}T${a.time.slice(0, 5).replace(':', '')}00`, 'DURATION:PT10M', `RRULE:FREQ=DAILY;COUNT=${days}`,
    `SUMMARY:${escape(a.name)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(a.name)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
