// The whole journey in a real browser, against the production build and the real
// local Supabase stack. Start fresh: npm run stack && npm run build && npm start
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { chromium } from 'playwright';

const SITE = 'http://localhost:3000';
const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
assert.match(env.NEXT_PUBLIC_SUPABASE_URL, /127\.0\.0\.1/, 'refusing to test against a remote project');
const db = new pg.Pool({ connectionString: 'postgres://postgres:postgres@127.0.0.1:54322/postgres' });
const root = new pg.Pool({ connectionString: 'postgres://supabase_admin:postgres@127.0.0.1:54322/postgres' });
const shots = 'test-results'; mkdirSync(shots, { recursive: true });
const PASSWORD = 'correct-horse-9';
let browser; const problems = [];
const people = {};

before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); await db.end(); await root.end(); });

async function person(name, size = { width: 390, height: 844 }) {
  const context = await browser.newContext({ viewport: size, timezoneId: 'Africa/Lagos', locale: 'en-GB' });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|403|404|422|503)/.test(m.text())) problems.push(`${page.url()} ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`${page.url()} ${e.message}`));
  return (people[name] = page);
}
async function mail(to, subject) {
  for (let i = 0; i < 40; i++) {
    const { messages } = await (await fetch(`http://127.0.0.1:8025/api/v1/search?query=${encodeURIComponent(`to:${to} subject:"${subject}"`)}`)).json();
    if (messages?.length) return (await fetch(`http://127.0.0.1:8025/api/v1/message/${messages[0].ID}`)).json();
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`no email "${subject}" for ${to}`);
}
const linkIn = (m) => m.HTML.match(/href="([^"]*auth\/confirm[^"]*)"/)[1].replaceAll('&amp;', '&');
const sees = (page, text) => page.getByText(text).first().waitFor();
const confirmDialog = (page, name) => page.locator('dialog[open]').getByRole('button', { name }).click();
async function login(page, email, password = PASSWORD) {
  await page.goto(`${SITE}/login`);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
/** Moves the start date so that today is day `n`. Skips the guards that stop administrators doing this. */
async function today(n) {
  const c = await root.connect();
  await c.query(`begin; set local session_replication_role = replica; update public.challenges set start_date = (now() at time zone 'Africa/Lagos')::date - ${n - 1} where is_current; commit`);
  c.release();
}
const cron = (secret) => fetch(`${SITE}/api/cron/notifications`, { method: 'POST', headers: secret ? { authorization: `Bearer ${secret}` } : {} });
function totp(secret) {
  const bits = [...secret].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const t = Buffer.alloc(8); t.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac('sha1', key).update(t).digest(); const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
async function register(page, name, email) {
  await page.goto(`${SITE}/register`);
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Country').selectOption('NG');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByLabel(/I have read and agree/).check();
  await page.getByRole('button', { name: 'Register' }).click();
  await sees(page, 'One more step: check your email');
}
const A = 'aisha@example.org', B = 'bilal@example.org', ADMIN = 'admin@example.org';

// Each step builds on the one before, so stop at the first failure.
let broken = false;
const step = (name, fn) => test(name, { timeout: 60000 }, async (t) => {
  if (broken) return t.skip('an earlier step failed');
  broken = true; await fn(); broken = false;
});

step('registration is closed until an administrator opens it', async () => {
  const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/users`, { method: 'POST',
    headers: { 'content-type': 'application/json', apikey: env.SUPABASE_SECRET_KEY, authorization: `Bearer ${env.SUPABASE_SECRET_KEY}` },
    body: JSON.stringify({ email: ADMIN, password: PASSWORD, email_confirm: true, user_metadata: { full_name: 'Foundation Admin', country: 'NG', time_zone: 'Africa/Lagos' } }) });
  assert.equal(r.status, 200, await r.text());
  await db.query('select private.bootstrap_super_admin($1)', [ADMIN]);
  const v = await person('aisha');
  await v.goto(`${SITE}/register`);
  await sees(v, 'Registration opens soon.');

  const a = await person('admin', { width: 1280, height: 900 });
  await login(a, ADMIN); await a.waitForURL('**/admin');
  await sees(a, 'Before registration can open, set:');
  await a.goto(`${SITE}/admin/settings`);
  await a.getByLabel('Status').selectOption('registration_open');
  await a.getByRole('button', { name: 'Save settings' }).click(); await confirmDialog(a, 'Save');
  await sees(a, /Before opening registration, set/);
  const start = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
  await a.getByLabel('Start date (day 1)').fill(start);
  await a.getByLabel('Certificate requirement').fill('80');
  await a.getByLabel(/The Foundation has reviewed/).check();
  assert.equal(await a.getByLabel('Status').inputValue(), 'registration_open', 'typed values survive an error');
  await a.getByRole('button', { name: 'Save settings' }).click(); await confirmDialog(a, 'Save');
  await sees(a, 'Challenge settings saved.');
});

step('registration explains errors, then needs a verified email', async () => {
  const p = people.aisha;
  await p.goto(`${SITE}/register`);
  await p.getByRole('button', { name: 'Register' }).click();
  await sees(p, 'Please enter your full name.'); await sees(p, 'Please choose your country.'); await sees(p, 'Please read and agree');
  assert.equal(await p.getByLabel('Time zone').inputValue(), 'Africa/Lagos', 'time zone is detected');
  await p.screenshot({ path: `${shots}/register-errors-mobile.png` });
  await register(p, 'Aisha Ọláídé Bello', A);
  await login(p, A);
  await sees(p, 'One more step: check your email');
  await p.goto(linkIn(await mail(A, 'Confirm')));
  await p.getByRole('button', { name: 'Confirm my email' }).click();
  await p.waitForURL('**/application');
  await sees(p, 'Your application has been received. Your participation is awaiting approval from Al Waseem Foundation.');
  await p.screenshot({ path: `${shots}/pending-mobile.png`, fullPage: true });
});

step('pending applicants cannot open participant or admin pages', async () => {
  const p = people.aisha;
  for (const path of ['dashboard', 'community', 'commitment', 'journey', 'admin', 'admin/applications']) {
    await p.goto(`${SITE}/${path}`); await p.waitForURL('**/application');
  }
  const visitor = await person('visitor');
  for (const path of ['dashboard', 'settings', 'admin', 'reset-password', 'certificate']) {
    await visitor.goto(`${SITE}/${path}`); await visitor.waitForURL('**/login');
  }
  assert.equal((await visitor.request.get(`${SITE}/settings/export`)).status(), 401);
});

step('administrator searches, approves and declines; both are emailed', async () => {
  const b = await person('bilal'); await register(b, 'Bilal Musa', B);
  await b.goto(linkIn(await mail(B, 'Confirm'))); await b.getByRole('button', { name: 'Confirm my email' }).click(); await b.waitForURL('**/application');
  const a = people.admin;
  await a.goto(`${SITE}/admin/applications?q=bilal`);
  await sees(a, 'Bilal Musa');
  assert.equal(await a.getByRole('button', { name: /^Approve/ }).count(), 1);
  await a.goto(`${SITE}/admin/applications`);
  await a.screenshot({ path: `${shots}/admin-applications-desktop.png` });
  await a.getByRole('button', { name: 'Decline Bilal Musa' }).click(); await confirmDialog(a, 'Decline');
  await mail(B, 'About your application');
  await a.getByRole('button', { name: 'Approve Aisha' }).click();
  await mail(A, 'You have been approved');
  await b.reload(); await sees(b, 'Thank you for applying');
});

step('participant chooses one prayer and sees the countdown', async () => {
  const p = people.aisha;
  await p.goto(`${SITE}/home`); await p.waitForURL('**/commitment');
  await p.screenshot({ path: `${shots}/commitment-mobile.png`, fullPage: true });
  await p.getByLabel(/Salat al-Duha/).check();
  await p.getByRole('button', { name: 'Confirm my commitment' }).click(); await confirmDialog(p, 'Yes, confirm');
  await p.waitForURL('**/dashboard');
  await sees(p, /The challenge begins in (9|10|11) days/);
  assert.equal(await p.getByRole('button', { name: /I have completed/ }).count(), 0);
});

step('daily tracking: record, update at once, undo, record again', async () => {
  await today(12);
  const [{ id }] = (await db.query(`select e.id from public.enrollments e join public.profiles p on p.id=e.user_id where p.email=$1`, [A])).rows;
  for (const back of [1, 2, 3, 4, 6, 7, 8, 9, 10]) await db.query(`insert into public.daily_logs (enrollment_id, log_date) values ($1, (now() at time zone 'Africa/Lagos')::date - $2::int)`, [id, back]);
  const p = people.aisha;
  await p.goto(`${SITE}/dashboard`);
  await sees(p, 'Have you completed your prayer commitment for today?');
  await p.screenshot({ path: `${shots}/dashboard-before-mobile.png`, fullPage: true });
  await p.getByRole('button', { name: 'Yes, I have completed' }).click();
  await sees(p, 'Today is recorded'); await sees(p, '10 of 100 days');
  await p.getByRole('button', { name: /Undo until/ }).click();
  await sees(p, '9 of 100 days');
  // A second open tab must not create a duplicate.
  const tab = await p.context().newPage(); await tab.goto(`${SITE}/dashboard`);
  await p.getByRole('button', { name: 'Yes, I have completed' }).click(); await sees(p, 'Today is recorded');
  await tab.getByRole('button', { name: 'Yes, I have completed' }).click(); await sees(tab, 'Today is recorded'); await tab.close();
  assert.equal((await db.query(`select * from public.daily_logs where enrollment_id=$1 and status='completed'`, [id])).rowCount, 10);
  await p.screenshot({ path: `${shots}/dashboard-after-mobile.png`, fullPage: true });
});

step('correction request goes to the administrator and updates the journey', async () => {
  const p = people.aisha, a = people.admin;
  await p.goto(`${SITE}/journey`);
  await p.getByText('Ask for a correction').click();
  const missed = await p.getByLabel('Which day?').locator('option', { hasText: 'not recorded' }).first().getAttribute('value');
  await p.getByLabel('Which day?').selectOption(missed);
  await p.getByRole('button', { name: 'Send request' }).click(); await sees(p, 'Waiting');
  await a.goto(`${SITE}/admin/requests`); await sees(a, /as completed/);
  await a.getByRole('button', { name: 'Approve' }).click(); await sees(a, 'No corrections requested.');
  await p.reload(); await sees(p, '11 of 100 days');
});

step('announcements reach approved participants only', async () => {
  const a = people.admin;
  await a.goto(`${SITE}/admin/announcements`);
  const form = a.locator('section', { hasText: 'Write an announcement' });
  await form.getByLabel('Title').fill('Welcome to the challenge');
  await form.getByLabel('Message').fill('We are glad you are here.\n<script>alert(1)</script>');
  await form.getByLabel(/Also send it by email/).check();
  await form.getByRole('button', { name: 'Publish' }).click(); await confirmDialog(a, 'Publish');
  await mail(A, 'Welcome to the challenge');
  const p = people.aisha; await p.goto(`${SITE}/community`); await sees(p, 'We are glad you are here.');
  await p.screenshot({ path: `${shots}/community-mobile.png`, fullPage: true });
});

step('scheduled job: needs its secret, sends a reminder once', async () => {
  assert.equal((await cron()).status, 401); assert.equal((await cron('wrong')).status, 401);
  await db.query(`update public.daily_logs set status='withdrawn' where log_date=(now() at time zone 'Africa/Lagos')::date`);
  await db.query('update public.notification_preferences set reminder_hour = 0');
  const first = await (await cron(env.CRON_SECRET)).json(); assert.ok(first.sent >= 1, JSON.stringify(first));
  assert.equal((await (await cron(env.CRON_SECRET)).json()).sent, 0);
  const m = await mail(A, 'gentle reminder');
  const v = people.visitor; await v.goto(m.HTML.match(/href="([^"]*unsubscribe[^"]*)"/)[1].replaceAll('&amp;', '&'));
  await v.getByRole('button', { name: 'Stop daily reminders' }).click(); await sees(v, 'Daily reminders are off.');
});

step('settings: details, email choices, commitment change, data download', async () => {
  const p = people.aisha; await p.goto(`${SITE}/settings`);
  assert.equal(await p.getByLabel(/^Daily reminder/).isChecked(), false);
  await p.getByLabel('Phone number (optional)').fill('+234 800 000 0000');
  await p.getByRole('button', { name: 'Save my details' }).click(); await sees(p, 'Your details are saved.');
  await p.getByText('Ask to change my commitment').click();
  await p.getByLabel(/Tahajjud/).check(); await p.getByLabel('Reason', { exact: true }).fill('New working hours');
  await p.getByRole('button', { name: 'Send request' }).click(); await sees(p, 'waiting for review');
  const data = await (await p.request.get(`${SITE}/settings/export`)).json();
  assert.equal(data.profile.email, A); assert.ok(data.dailyRecords.length >= 10);
});

step('password recovery', async () => {
  const p = await person('recover'); await p.goto(`${SITE}/login`);
  await p.getByRole('link', { name: 'Forgot your password?' }).click();
  await p.getByLabel('Email address').fill(B); await p.getByRole('button', { name: 'Send the link' }).click(); await sees(p, 'If that address has an account');
  const link = linkIn(await mail(B, 'Reset'));
  await p.goto(link); await p.getByRole('button', { name: 'Choose a new password' }).click(); await p.waitForURL('**/reset-password');
  await p.getByLabel('New password').fill('a-brand-new-one-7'); await p.getByRole('button', { name: 'Save new password' }).click(); await p.waitForURL('**/application');
  await p.getByRole('button', { name: 'Sign out' }).click(); await p.waitForURL(`${SITE}/`);
  await login(p, B); await sees(p, 'That email and password do not match');
  await login(p, B, 'a-brand-new-one-7'); await p.waitForURL('**/application');
  await p.goto(link); await p.getByRole('button', { name: 'Choose a new password' }).click(); await sees(p, /expired or has already been used/);
});

step('administrator adds a participant by hand, who sets a password and accepts the guidelines', async () => {
  const a = people.admin; await a.goto(`${SITE}/admin/participants`);
  await a.getByText('Add a participant yourself').click();
  await a.getByLabel('Full name').fill('Maryam Yusuf'); await a.getByLabel('Email address').fill('maryam@example.org'); await a.getByLabel('Country').selectOption('GH');
  await a.getByRole('button', { name: 'Add participant' }).click(); await sees(a, 'They will receive an email to set their password.');
  const m = await person('maryam'); await m.goto(linkIn(await mail('maryam@example.org', 'invited')));
  await m.getByRole('button', { name: 'Set my password' }).click(); await m.waitForURL('**/reset-password');
  await m.getByLabel('New password').fill(PASSWORD); await m.getByRole('button', { name: 'Save new password' }).click(); await m.waitForURL('**/commitment');
  await m.getByLabel(/Another personal commitment/).check(); await m.getByLabel(/Describe the prayer/).fill('Two rakahs after Isha');
  await m.getByLabel(/I have read and agree/).check();
  await m.getByRole('button', { name: 'Confirm my commitment' }).click(); await confirmDialog(m, 'Yes, confirm');
  await sees(m, 'Your commitment is being reviewed');
  await a.goto(`${SITE}/admin/requests`);
  await a.locator('li', { hasText: 'Maryam Yusuf' }).getByRole('button', { name: 'Approve' }).click(); await sees(a, 'Nothing to confirm.');
  await m.reload(); await sees(m, 'Have you completed your prayer commitment for today?');
});

step('every main page fits a small phone and a desktop, without script or policy errors', async () => {
  const a = people.admin, p = people.aisha, v = people.visitor;
  // Enough people for the group totals to be shown.
  await db.query(`with u as (insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data)
      select gen_random_uuid(), 'authenticated', 'authenticated', 'seed' || g || '@example.org', now(), jsonb_build_object('full_name','Test Person ' || g,'country',(array['NG','GH','GB','EG'])[1+g%4],'time_zone','Africa/Lagos') from generate_series(1,30) g returning id) select 1`);
  await db.query(`insert into public.enrollments (user_id, challenge_id, status, guidelines_accepted_at) select p.id, c.id, 'approved', now() from public.profiles p, public.challenges c where p.email like 'seed%' and c.is_current`);
  await db.query(`insert into public.prayer_commitments (enrollment_id, type_id, status) select e.id, (select id from public.commitment_types where not requires_label order by md5(e.id::text || id::text) limit 1), 'confirmed' from public.enrollments e join public.profiles p on p.id=e.user_id where p.email like 'seed%'`);
  await db.query(`insert into public.daily_logs (enrollment_id, log_date) select e.id, (now() at time zone 'Africa/Lagos')::date - g from public.enrollments e join public.profiles p on p.id=e.user_id, generate_series(0,11) g where p.email like 'seed%' and abs(hashtext(e.id::text || g)) % 5 <> 0`);
  const pages = [[v, ['', 'guidelines', 'privacy', 'login', 'register', 'forgot-password', 'nothing-here']], [p, ['dashboard', 'journey', 'community', 'settings', 'certificate']],
    [a, ['admin', 'admin/applications', 'admin/participants', 'admin/requests', 'admin/settings', 'admin/commitments', 'admin/announcements', 'admin/notifications', 'admin/reports', 'admin/certificates', 'admin/administrators', 'admin/audit']]];
  await Promise.all(pages.map(async ([page, paths]) => {
    for (const [label, size] of [['phone', { width: 340, height: 740 }], ['desktop', { width: 1280, height: 900 }]]) {
      await page.setViewportSize(size);
      for (const path of paths) {
        await page.goto(`${SITE}/${path}`);
        await page.locator('h1').first().waitFor();
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(extra <= 0, `${path || 'landing'} is ${extra}px too wide on ${label}`);
        await page.screenshot({ path: `${shots}/${path.replaceAll('/', '-') || 'landing'}-${label}.png`, fullPage: true });
      }
    }
  }));
});

step('certificate is issued after the end and can be opened', async () => {
  await today(110);
  await root.query(`insert into public.daily_logs (enrollment_id, log_date) select e.id, c.start_date + g from public.enrollments e join public.challenges c on c.id=e.challenge_id join public.profiles p on p.id=e.user_id, generate_series(0,84) g where p.email=$1 on conflict do nothing`, [A]);
  const p = people.aisha; await p.goto(`${SITE}/dashboard`); await sees(p, 'The 100 days are complete');
  const a = people.admin; await a.goto(`${SITE}/admin/certificates`);
  await a.getByLabel(/Aisha/).waitFor(); assert.equal(await a.locator('input[name=enrollment]').count(), 1);
  await a.getByRole('button', { name: 'Issue certificates' }).click(); await confirmDialog(a, 'Issue'); await sees(a, /AWF-01-/);
  await mail(A, 'Your certificate is ready');
  await p.goto(`${SITE}/certificate`); await sees(p, 'Aisha Ọláídé Bello');
  await p.screenshot({ path: `${shots}/certificate-desktop.png` });
  await p.pdf({ path: `${shots}/certificate.pdf`, preferCSSPageSize: true, printBackground: true });
});

step('two-step verification protects the administrator', async () => {
  const a = people.admin; await a.goto(`${SITE}/settings`);
  await a.getByRole('button', { name: 'Set up two-step verification' }).click();
  const secret = await a.locator('code').innerText();
  await a.getByLabel('Code').fill(totp(secret)); await a.getByRole('button', { name: 'Turn on' }).click(); await sees(a, 'Two-step verification is on');
  const again = await person('again'); await login(again, ADMIN); await again.waitForURL('**/login/verify');
  await again.goto(`${SITE}/admin`); await again.waitForURL('**/login/verify');
  await again.getByLabel('Code').fill(totp(secret)); await again.getByRole('button', { name: 'Continue' }).click(); await again.waitForURL('**/admin');
});

step('deleting an account needs the password and removes the data', async () => {
  const p = people.aisha; await p.goto(`${SITE}/settings`);
  const box = p.locator('form', { hasText: 'Delete your account, your details' });
  await box.getByLabel('Your password').fill('wrong-password'); await box.getByRole('button', { name: 'Delete my account' }).click(); await confirmDialog(p, 'Delete everything');
  await sees(p, 'That password is not correct');
  await box.getByLabel('Your password').fill(PASSWORD); await box.getByRole('button', { name: 'Delete my account' }).click(); await confirmDialog(p, 'Delete everything');
  await sees(p, 'Your account and your records have been deleted.');
  assert.equal((await db.query('select 1 from public.profiles where email=$1', [A])).rowCount, 0);
});

test('no script errors or Content Security Policy violations anywhere', () => assert.deepEqual(problems, []));
