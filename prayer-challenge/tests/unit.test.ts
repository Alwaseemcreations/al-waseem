import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEmail, type Claimed } from '../src/lib/email-content.ts';
import { validateRegistration } from '../src/lib/validate.ts';
import { createECDH, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import https from 'node:https';
import { tmpdir } from 'node:os';
import ece from 'http_ece';
import * as webpush from 'web-push';
import { buildCalendar } from '../src/lib/calendar.ts';
import { sendPush } from '../src/lib/push.ts';
import { formatClock, formatDate, formatHour } from '../src/lib/format.ts';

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
test('alarm times read naturally', () => assert.deepEqual(['00:05:00', '04:30', '12:00:00', '21:15'].map(formatClock), ['12:05 am', '4:30 am', '12:00 pm', '9:15 pm']));

test('calendar file is valid, escaped and folded', () => {
  const c = buildCalendar([{ id: 'x', name: `Two rakahs, after Isha; ${'Ọláídé '.repeat(12)}\nBEGIN:VEVENT`, time: '04:30:00' }], '2030-03-01', 100, new Date('2030-01-01T00:00:00Z'));
  assert.ok(c.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.match(c, /DTSTART:20300301T043000\r\n/); assert.match(c, /DTSTAMP:20300101T000000Z/);
  assert.match(c, /SUMMARY:Two rakahs\\, after Isha\\;/);
  assert.equal(c.replace(/\r\n /g, '').split('\r\n').filter((l) => l === 'BEGIN:VEVENT').length, 1);
});
test('phone alarms are signed, encrypted for the device, and dead devices are reported', async () => {
  const dir = mkdtempSync(`${tmpdir()}/push-`);
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', `${dir}/k`, '-out', `${dir}/c`], { stdio: 'ignore' });
  const cert = readFileSync(`${dir}/c`); https.globalAgent.options.ca = cert;
  const device = createECDH('prime256v1'); device.generateKeys(); const auth = randomBytes(16);
  const seen: { body: string; authorization?: string; urgency?: unknown }[] = [];
  const server = https.createServer({ key: readFileSync(`${dir}/k`), cert }, (req, res) => {
    const parts: Buffer[] = []; req.on('data', (d) => parts.push(d)); req.on('end', () => {
      if (req.url === '/gone') { res.writeHead(410).end(); return; }
      seen.push({ body: ece.decrypt(Buffer.concat(parts), { version: 'aes128gcm', privateKey: device, authSecret: auth.toString('base64url') }).toString(), authorization: req.headers.authorization, urgency: req.headers.urgency });
      res.writeHead(201).end();
    });
  });
  await new Promise<void>((r) => server.listen(0, r)); const { port } = server.address() as { port: number };
  const keys = webpush.generateVAPIDKeys();
  Object.assign(process.env, { NEXT_PUBLIC_VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey, VAPID_SUBJECT: 'mailto:a@example.org' });
  const at = (id: string) => ({ id, endpoint: `https://localhost:${port}/${id}`, p256dh: device.getPublicKey('base64url'), auth: auth.toString('base64url') });
  const message = { title: 'It is time for Tahajjud', body: 'Salam Ọláídé', url: '/dashboard', tag: 'prayer_alarm' };
  const result = await sendPush([at('ok'), at('gone')], message);
  server.closeAllConnections(); server.close();
  assert.deepEqual(result, { delivered: 1, gone: ['gone'] });
  assert.deepEqual(JSON.parse(seen[0].body), message);
  assert.match(seen[0].authorization!, /^vapid t=/); assert.equal(seen[0].urgency, 'high');
});
