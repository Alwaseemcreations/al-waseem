import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEmail, type Claimed } from '../src/lib/email-content.ts';
import { validateRegistration } from '../src/lib/validate.ts';
import { formatDate, formatHour } from '../src/lib/format.ts';

const n: Claimed = { id: '1', kind: 'daily_reminder', payload: { day: 5 }, email: 'a@example.org', full_name: '<b>Aisha</b>', unsubscribe_token: 'tok',
  subject: 'Day {{day}}\r\nBcc: x', body: 'Salam {{name}},\n\nDay {{day}} {{unknown}}.', challenge_title: 'Challenge' };
test('email values are escaped and subjects cannot inject headers', () => {
  const m = buildEmail(n, 'https://site.example');
  assert.equal(m.subject, 'Day 5 Bcc: x');
  assert.ok(!m.html.includes('<b>Aisha'));
  assert.ok(m.html.includes('/unsubscribe?token=tok'));
  assert.ok(m.text.includes('Day 5 .'));
});
test('only reminders carry an unsubscribe link', () => assert.equal(buildEmail({ ...n, kind: 'application_approved' }, 'https://s').unsubscribe, null));
test('registration validation', () => {
  const ok = { full_name: 'Aisha Bello', email: 'a@b.co', phone: '', country: 'NG', time_zone: 'Africa/Lagos', password: '12345678', agree: true };
  assert.deepEqual(validateRegistration(ok), {});
  assert.deepEqual(Object.keys(validateRegistration({ full_name: '', email: 'a', phone: 'x', country: '', time_zone: '', password: '1', agree: false })).length, 7);
});
test('dates do not shift between time zones', () => { assert.equal(formatDate('2030-03-01'), '1 March 2030'); assert.equal(formatHour(12), '12 noon'); });
