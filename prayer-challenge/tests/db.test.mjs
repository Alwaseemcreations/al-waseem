// Database rules, tested against the real local stack (npm run stack).
// Each test runs in a transaction that is rolled back, with its own clock.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const url = process.env.TEST_DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:54322/postgres';
const pool = new pg.Pool({ connectionString: url, max: 30 });
after(() => pool.end());
before(async () => assert.match(url, /127\.0\.0\.1|localhost/, 'refusing to test against a remote database'));

const START = '2030-03-01';
const day = (n) => new Date(Date.parse(START) + (n - 1) * 864e5).toISOString().slice(0, 10);

class World {
  constructor(c) { this.c = c; }
  q(sql, args) { return this.c.query(sql, args).then((r) => r.rows); }
  async clock(iso) { await this.q(`select set_config('test.now', $1, true)`, [iso]); }
  async user({ tz = 'Africa/Lagos', confirmed = true, meta = {} } = {}) {
    const id = randomUUID();
    await this.q(`insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data) values ($1,'authenticated','authenticated',$2,$3,$4)`,
      [id, `${id}@example.org`, confirmed ? new Date() : null, { full_name: 'Test Person', country: 'NG', time_zone: tz, ...meta }]);
    return id;
  }
  async as(user, sql, args, claims = {}) {
    await this.q('savepoint s');
    await this.q(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(user ? { sub: user, role: 'authenticated', ...claims } : {})]);
    await this.q(`set local role ${user ? 'authenticated' : 'anon'}`);
    try {
      const r = await this.q(sql, args);
      await this.q('reset role');
      return r;
    } catch (e) { await this.q('rollback to savepoint s'); throw e; }
  }
  async admin(role = 'super_admin') {
    const id = await this.user();
    await this.q('insert into public.admin_roles (user_id, role) values ($1,$2)', [id, role]);
    return id;
  }
  async participant(opts = {}) {
    const id = await this.user(opts);
    const [e] = await this.q(`insert into public.enrollments (user_id, challenge_id, status, guidelines_accepted_at) values ($1,$2,'approved',now()) returning id`, [id, this.challenge]);
    if (opts.commit !== false) await this.as(id, 'select public.choose_commitments($1,$2)', [e.id, opts.types ?? [this.tahajjud]]);
    return { id, e: e.id };
  }
  log(p, date, types = [this.tahajjud]) { return this.as(p.id, 'select public.log_completion($1,$2,$3)', [p.e, date, types]); }
  async progress(p) { return (await this.as(p.id, 'select public.get_my_progress($1) as r', [p.e]))[0].r; }
  async backfill(p, days) {
    for (const n of days) await this.q('insert into public.daily_logs (enrollment_id, log_date, completed_at, type_id) values ($1,$2,$3,$4)', [p.e, day(n), `${day(n)}T12:00:00Z`, this.tahajjud]);
  }
}
const fails = (promise, code) => assert.rejects(promise, (e) => { assert.match(e.message, code); return true; });

function scenario(name, fn) {
  test(name, async () => {
    const c = await pool.connect();
    const w = new World(c);
    try {
      await w.q('begin');
      await w.q(`create or replace function private.app_now() returns timestamptz language sql stable set search_path = '' as
        $$ select coalesce(nullif(current_setting('test.now', true), '')::timestamptz, now()) $$`);
      await w.clock('2030-02-01T12:00:00Z');
      await w.q('update public.challenges set is_current = false');
      [{ id: w.challenge }] = await w.q(`insert into public.challenges (edition, title, status, is_current, start_date, min_completed_days, contact_email, content_approved)
        values (99, 'Test edition', 'registration_open', true, $1, 80, 'a@example.org', true) returning id`, [START]);
      [{ id: w.tahajjud }] = await w.q(`select id from public.commitment_types where name = 'Tahajjud'`);
      [{ id: w.custom }] = await w.q(`select id from public.commitment_types where requires_label`);
      [{ id: w.duha }] = await w.q(`select id from public.commitment_types where name = 'Salat al-Duha'`);
      await fn(w);
    } finally { await w.q('rollback'); c.release(); }
  });
}

scenario('application is lodged only when the email address is verified', async (w) => {
  const id = await w.user({ confirmed: false, meta: { guidelines_accepted: true } });
  assert.equal((await w.q('select * from public.enrollments where user_id=$1', [id])).length, 0);
  await w.q('update auth.users set email_confirmed_at = now() where id=$1', [id]);
  const [e] = await w.q('select * from public.enrollments where user_id=$1', [id]);
  assert.equal(e.status, 'pending');
  const [n] = await w.q('select kind from public.notifications where user_id=$1', [id]);
  assert.equal(n.kind, 'registration_received');
});

scenario('registration metadata cannot grant a role, and bad values are cleaned', async (w) => {
  const id = await w.user({ tz: 'Not/AZone', meta: { role: 'super_admin', country: '<x>', phone: 'abc', status: 'approved' } });
  const [p] = await w.q('select * from public.profiles where id=$1', [id]);
  assert.deepEqual([p.time_zone, p.country, p.phone], ['UTC', null, null]);
  assert.equal((await w.q('select * from public.admin_roles where user_id=$1', [id])).length, 0);
});

scenario('closed registration refuses applications; one application per edition', async (w) => {
  const id = await w.user();
  await w.as(id, 'select public.apply_to_challenge($1,true)', [w.challenge]);
  await fails(w.as(id, 'select public.apply_to_challenge($1,true)', [w.challenge]), /already_applied/);
  await w.q(`update public.challenges set status='registration_closed' where id=$1`, [w.challenge]);
  await fails(w.as(await w.user(), 'select public.apply_to_challenge($1,true)', [w.challenge]), /registration_closed/);
});

scenario('pending, rejected and removed people cannot track or read participant areas', async (w) => {
  const p = await w.participant();
  await w.q(`insert into public.announcements (challenge_id,title,body,published_at) values ($1,'Hello','Body text',now())`, [w.challenge]);
  await w.clock(`${day(1)}T10:00:00Z`);
  assert.equal((await w.as(p.id, 'select * from public.announcements')).length, 1);
  for (const s of ['pending', 'rejected', 'removed', 'withdrawn']) {
    await w.q('update public.enrollments set status=$1 where id=$2', [s, p.e]);
    await fails(w.log(p, day(1)), /not_approved/);
    await fails(w.as(p.id, 'select public.choose_commitments($1,$2)', [p.e, [w.tahajjud]]), /not_approved/);
    await fails(w.as(p.id, 'select public.get_community_stats($1)', [w.challenge]), /not_authorised/);
    assert.equal((await w.as(p.id, 'select * from public.announcements')).length, 0);
  }
});

scenario('several prayers can be chosen, and more added later; custom ones need approval', async (w) => {
  const p = await w.participant({ types: [w.tahajjud, w.duha] });
  const mine = () => w.as(p.id, 'select type_id, status from public.prayer_commitments');
  assert.equal((await mine()).length, 2);
  await fails(w.as(p.id, 'select public.choose_commitments($1,$2)', [p.e, [w.duha]]), /same_commitment/);
  await fails(w.as(p.id, 'select public.choose_commitments($1,$2)', [p.e, []]), /prayer_required/);
  await fails(w.as(p.id, 'select public.choose_commitments($1,$2)', [p.e, [randomUUID()]]), /commitment_unavailable/);
  await fails(w.as(p.id, 'select public.choose_commitments($1,$2)', [p.e, [w.custom]]), /label_required/);
  await w.clock(`${day(1)}T10:00:00Z`);
  await w.as(p.id, 'select public.choose_commitments($1,$2,$3)', [p.e, [w.custom], 'Two rakahs after Maghrib']);
  await fails(w.log(p, day(1), [w.custom]), /commitment_required/);
  await w.log(p, day(1), [w.duha]); // the confirmed ones are not held up
  const m = await w.admin('manager');
  const [pc] = await w.as(m, 'select id from public.prayer_commitments where enrollment_id=$1 and type_id=$2', [p.e, w.custom]);
  await fails(w.as(p.id, 'select public.review_commitment($1,true)', [pc.id]), /not_authorised/);
  await w.as(m, 'select public.review_commitment($1,true)', [pc.id]);
  await w.log(p, day(1), [w.custom]);
});

scenario('prayers come off freely before day 1, and by request afterwards', async (w) => {
  const p = await w.participant({ types: [w.tahajjud, w.duha] }); const q = await w.participant(); const m = await w.admin('manager');
  const id = async (t) => (await w.q('select id from public.prayer_commitments where enrollment_id=$1 and type_id=$2', [p.e, t]))[0]?.id;
  await fails(w.as(q.id, 'select public.remove_commitment($1)', [await id(w.duha)]), /not_found/);
  await w.as(p.id, 'select public.remove_commitment($1)', [await id(w.duha)]);
  await w.as(p.id, 'select public.choose_commitments($1,$2)', [p.e, [w.duha]]);
  await w.clock(`${day(3)}T10:00:00Z`);
  await fails(w.as(p.id, 'select public.remove_commitment($1)', [await id(w.duha)]), /commitment_fixed/);
  await fails(w.as(q.id, 'select public.request_commitment_change($1,$2,null,null,$3)', [q.e, w.tahajjud, 'Too much']), /last_commitment/);
  await fails(w.as(p.id, 'select public.request_commitment_change($1,$2,$3,null,$4)', [p.e, w.tahajjud, w.duha, 'Swap']), /same_commitment/);
  await w.as(p.id, 'select public.request_commitment_change($1,$2,null,null,$3)', [p.e, w.duha, 'New work shift']);
  await fails(w.as(p.id, 'select public.request_commitment_change($1,$2,null,null,$3)', [p.e, w.duha, 'Again']), /request_pending/);
  const next = async () => (await w.as(m, `select id from public.commitment_change_requests where state='pending'`))[0].id;
  await w.as(m, 'select public.review_commitment_change($1,true)', [await next()]);
  assert.equal(await id(w.duha), undefined);
  await w.as(p.id, `update public.prayer_commitments set alarm_time='04:00'`);
  await w.as(p.id, 'select public.request_commitment_change($1,$2,$3,null,$4)', [p.e, w.tahajjud, w.duha, 'Swap to morning']);
  await w.as(p.id, 'select public.choose_commitments($1,$2)', [p.e, [w.duha]]); // added it meanwhile
  await w.as(m, 'select public.review_commitment_change($1,true)', [await next()]);
  const rows = await w.q('select type_id, alarm_time from public.prayer_commitments where enrollment_id=$1', [p.e]);
  assert.deepEqual(rows, [{ type_id: w.duha, alarm_time: null }]);
  assert.ok((await w.q(`select 1 from public.audit_logs where entity_type='prayer_commitments' and entity_id=$1 and actor_id=$2`, [p.e, m])).length);
});

scenario('each prayer is recorded separately; one is enough for the day to count once', async (w) => {
  const p = await w.participant({ types: [w.tahajjud, w.duha] });
  await w.clock(`${day(1)}T10:00:00Z`);
  await w.log(p, day(1), [w.duha]);
  await fails(w.log(p, day(1), [w.duha]), /already_recorded/);
  let r = await w.progress(p);
  assert.deepEqual([r.completed, r.days[0].prayers, r.perPrayer], [1, [w.duha], { [w.duha]: 1 }]);
  await w.log(p, day(1), [w.duha, w.tahajjud]); // "record all" fills in the rest
  r = await w.progress(p);
  assert.deepEqual([r.completed, r.currentStreak, r.days[0].prayers.length, Object.keys(r.undo).length], [1, 1, 2, 2]);
  await w.as(p.id, 'select public.undo_completion($1,$2,$3)', [p.e, day(1), w.duha]);
  r = await w.progress(p);
  assert.deepEqual([r.completed, r.days[0].prayers], [1, [w.tahajjud]]);
  await fails(w.log(p, day(1), [w.custom]), /commitment_required/);
});

scenario('alarms ring at each person\'s own clock time, once, for each prayer', async (w) => {
  const lagos = await w.participant({ types: [w.tahajjud, w.duha] }); const ny = await w.participant({ tz: 'America/New_York' });
  const set = (p, t, at) => w.as(p.id, 'update public.prayer_commitments set alarm_time=$1 where type_id=$2', [at, t]);
  await set(lagos, w.tahajjud, '04:00'); await set(lagos, w.duha, '09:30'); await set(ny, w.tahajjud, '04:00');
  const ring = async (iso) => { await w.clock(iso); await w.q('select public.enqueue_due_notifications()');
    return (await w.q(`delete from public.notifications where kind='prayer_alarm' returning user_id, payload->>'prayer' as prayer`)); };
  await w.q(`update public.notification_preferences set daily_reminder=false`);
  assert.deepEqual(await ring('2030-02-28T03:00:30Z'), [], 'not before day 1');
  assert.deepEqual(await ring(`${day(1)}T02:59:30Z`), []);
  assert.deepEqual(await ring(`${day(1)}T03:00:10Z`), [{ user_id: lagos.id, prayer: 'Tahajjud' }]);
  assert.deepEqual(await ring(`${day(1)}T08:30:10Z`), [{ user_id: lagos.id, prayer: 'Salat al-Duha' }]);
  assert.deepEqual(await ring(`${day(1)}T09:00:10Z`), [{ user_id: ny.id, prayer: 'Tahajjud' }], 'New York is UTC-5');
  assert.deepEqual(await ring(`${day(1)}T09:20:00Z`), [], 'too late to be useful');
  // New York clocks go forward on 10 March 2030: 4 am is then 08:00 UTC.
  assert.deepEqual(await ring('2030-03-11T08:00:10Z'), [{ user_id: ny.id, prayer: 'Tahajjud' }]);
  await set(ny, w.tahajjud, '02:30'); // a time that does not exist that night still rings
  assert.equal((await ring('2030-03-10T07:30:10Z')).length, 1);
  await set(ny, w.tahajjud, '23:58'); // just before midnight, picked up just after
  assert.equal((await ring('2030-03-12T04:01:00Z')).length, 1);
  // Never twice, and not for a prayer that is already recorded.
  await w.clock(`${day(5)}T03:00:10Z`);
  await w.q('select public.enqueue_due_notifications()'); await w.q('select public.enqueue_due_notifications()');
  assert.equal((await w.q(`select 1 from public.notifications where kind='prayer_alarm'`)).length, 1);
  await w.clock(`${day(6)}T02:00:00Z`); await w.log(lagos, day(6));
  await w.q(`delete from public.notifications`);
  assert.deepEqual(await ring(`${day(6)}T03:00:10Z`), []);
});

scenario('alarm settings and devices are private, and only real push services are accepted', async (w) => {
  const a = await w.participant(); const b = await w.participant(); const s = await w.admin();
  const key = 'B'.repeat(87), auth = 'a'.repeat(22), fcm = 'https://fcm.googleapis.com/fcm/send/abc';
  for (const bad of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://evil.example/fcm.googleapis.com/', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com@evil.example/x'])
    await fails(w.as(a.id, 'select public.save_push_device($1,$2,$3)', [bad, key, auth]), /check constraint/);
  await w.as(a.id, 'select public.save_push_device($1,$2,$3)', [fcm, key, auth]);
  for (const x of [b.id, s]) assert.equal((await w.as(x, 'select id from public.push_devices')).length, 0);
  await fails(w.as(a.id, 'select auth from public.push_devices'), /permission denied/);
  await fails(w.as(null, 'select id from public.push_devices'), /permission denied/);
  await w.as(a.id, `update public.prayer_commitments set alarm_time='05:00'`);
  for (const x of [b.id, s]) await w.as(x, `update public.prayer_commitments set alarm_time='01:00' where enrollment_id='${a.e}'`);
  assert.equal((await w.q('select alarm_time from public.prayer_commitments where enrollment_id=$1', [a.e]))[0].alarm_time, '05:00:00');
  await w.as(b.id, 'select public.save_push_device($1,$2,$3)', [fcm, key, auth]); // the same phone, now used by someone else
  assert.equal((await w.as(a.id, 'select id from public.push_devices')).length, 0);
  const [{ unsubscribe_token }] = await w.q('select unsubscribe_token from public.notification_preferences where user_id=$1', [a.id]);
  assert.equal((await w.as(null, 'select public.unsubscribe_alarms($1) ok', [unsubscribe_token]))[0].ok, true);
  assert.equal((await w.q('select alarm_time from public.prayer_commitments where enrollment_id=$1', [a.e]))[0].alarm_time, null);
});

scenario('daily tracking: once a day, never the future, never outside the challenge', async (w) => {
  const p = await w.participant();
  await w.clock('2030-02-28T12:00:00Z');
  await fails(w.log(p, '2030-02-28'), /outside_challenge/);
  await fails(w.log(p, day(1)), /future_date/);
  await w.clock(`${day(5)}T15:00:00Z`);
  await w.log(p, day(5));
  await fails(w.log(p, day(5)), /already_recorded/);
  await fails(w.log(p, day(6)), /future_date/);
  await fails(w.log(p, day(4)), /day_closed/);
  await fails(w.log(p, day(1)), /day_closed/);
  await fails(w.log(p, null), /future_date/);
  await w.clock('2030-06-09T12:00:00Z');
  await fails(w.log(p, '2030-06-09'), /outside_challenge/);
});

scenario('100 consecutive days: last day is 8 June 2030, day 101 is refused', async (w) => {
  const [c] = await w.q('select end_date::text, end_date - start_date + 1 as n from public.challenges where id=$1', [w.challenge]);
  assert.deepEqual(c, { end_date: '2030-06-08', n: 100 });
  const p = await w.participant();
  await w.clock('2030-06-08T20:00:00Z');
  await w.log(p, day(100));
  assert.equal((await w.progress(p)).day, 100);
});

scenario('each participant time zone decides what "today" is', async (w) => {
  const auckland = await w.participant({ tz: 'Pacific/Auckland' }); // UTC+13 in March
  const la = await w.participant({ tz: 'America/Los_Angeles' });    // UTC-8
  await w.clock('2030-03-02T12:30:00Z');
  assert.equal((await w.progress(auckland)).day, 3);
  assert.equal((await w.progress(la)).day, 2);
  await w.log(auckland, day(3));
  await fails(w.log(la, day(3)), /future_date/);
  await w.log(la, day(2));
});

scenario('yesterday stays open until the morning cut-off', async (w) => {
  const p = await w.participant(); // Lagos, UTC+1, cut-off 12:00
  await w.clock(`${day(3)}T10:59:00Z`);
  assert.equal((await w.progress(p)).days[1].state, 'open');
  await w.log(p, day(2));
  const q = await w.participant();
  await w.clock(`${day(3)}T11:00:00Z`);
  await fails(w.log(q, day(2)), /day_closed/);
  assert.equal((await w.progress(q)).days[1].state, 'missed');
});

scenario('undo works only inside its window, and the day can be recorded again', async (w) => {
  const p = await w.participant();
  await w.clock(`${day(2)}T15:00:00Z`);
  await w.log(p, day(2));
  assert.ok((await w.progress(p)).undo[w.tahajjud]);
  await w.clock(`${day(2)}T15:10:00Z`);
  await w.as(p.id, 'select public.undo_completion($1,$2,$3)', [p.e, day(2), w.tahajjud]);
  assert.equal((await w.progress(p)).completed, 0);
  await w.log(p, day(2));
  await w.clock(`${day(2)}T15:41:00Z`);
  await fails(w.as(p.id, 'select public.undo_completion($1,$2,$3)', [p.e, day(2), w.tahajjud]), /undo_expired/);
  assert.equal((await w.q('select * from public.daily_logs where enrollment_id=$1', [p.e])).length, 1);
});

scenario('corrections are requested, decided by an administrator and logged without the date', async (w) => {
  const p = await w.participant(); const m = await w.admin('manager');
  await w.clock(`${day(20)}T15:00:00Z`);
  await fails(w.as(p.id, 'select public.request_correction($1,$2,$3,true)', [p.e, day(10), w.tahajjud]), /correction_closed/);
  await fails(w.as(p.id, 'select public.request_correction($1,$2,$3,false)', [p.e, day(18), w.tahajjud]), /nothing_to_correct/);
  await w.as(p.id, 'select public.request_correction($1,$2,$3,true)', [p.e, day(18), w.tahajjud]);
  const [r] = await w.as(m, 'select id from public.log_correction_requests where enrollment_id=$1', [p.e]);
  await fails(w.as(p.id, 'select public.review_correction($1,true)', [r.id]), /not_authorised/);
  await w.as(m, 'select public.review_correction($1,true)', [r.id]);
  await fails(w.as(m, 'select public.review_correction($1,true)', [r.id]), /already_reviewed/);
  assert.equal((await w.progress(p)).days[17].state, 'completed');
  const [a] = await w.q(`select * from public.audit_logs where entity_type='log_correction_requests' and entity_id=$1`, [r.id]);
  assert.equal(a.actor_id, m);
  assert.doesNotMatch(JSON.stringify(a.details), /2030/);
});

scenario('progress and streaks', async (w) => {
  const p = await w.participant();
  await w.clock('2030-02-20T12:00:00Z');
  let r = await w.progress(p);
  assert.deepEqual([r.phase, r.day, r.startsIn, r.completed, r.missed, r.remaining], ['upcoming', 0, 9, 0, 0, 100]);
  await w.backfill(p, [1, 2, 3, 4, 5, 8, 9]);
  await w.clock(`${day(10)}T15:00:00Z`); // day 10 itself is still open
  r = await w.progress(p);
  assert.deepEqual([r.day, r.completed, r.missed, r.remaining, r.percent, r.currentStreak, r.longestStreak], [10, 7, 2, 90, 7, 2, 5]);
  await w.log(p, day(10));
  assert.equal((await w.progress(p)).currentStreak, 3);
  await w.clock(`${day(12)}T08:00:00Z`); // morning: day 11 can still be recorded, so the streak stands
  assert.equal((await w.progress(p)).currentStreak, 3);
  await w.clock(`${day(12)}T15:00:00Z`); // day 11 has closed
  r = await w.progress(p);
  assert.deepEqual([r.currentStreak, r.longestStreak, r.missed], [0, 5, 3]);
  await w.log(p, day(12)); // missing days never blocks continuing
  assert.equal((await w.progress(p)).currentStreak, 1);
  await w.clock('2030-07-01T12:00:00Z');
  r = await w.progress(p);
  assert.deepEqual([r.phase, r.day, r.completed, r.missed, r.remaining, r.completed + r.missed], ['finished', 100, 9, 91, 0, 100]);
});

scenario('participants cannot see or change anyone else\'s records', async (w) => {
  const a = await w.participant(); const b = await w.participant();
  await w.clock(`${day(2)}T15:00:00Z`);
  await w.log(a, day(2));
  for (const t of ['daily_logs', 'prayer_commitments', 'enrollments', 'notifications', 'log_correction_requests', 'certificates'])
    for (const r of await w.as(b.id, `select * from public.${t}`)) assert.ok(r.enrollment_id === b.e || r.user_id === b.id, t);
  assert.equal((await w.as(b.id, 'select * from public.profiles')).length, 1);
  await fails(w.as(b.id, 'select public.get_my_progress($1)', [a.e]), /not_found/);
  await fails(w.as(b.id, 'select public.log_completion($1,$2,$3)', [a.e, day(2), [w.tahajjud]]), /not_found/);
  await fails(w.as(b.id, 'select public.undo_completion($1,$2,$3)', [a.e, day(2), w.tahajjud]), /not_found/);
  await fails(w.as(b.id, 'select public.request_correction($1,$2,$3,false)', [a.e, day(2), w.tahajjud]), /not_found/);
  await w.as(b.id, `update public.profiles set full_name='Changed' where id=$1`, [a.id]);
  assert.equal((await w.q('select full_name from public.profiles where id=$1', [a.id]))[0].full_name, 'Test Person');
});

scenario('participants cannot write to tables directly', async (w) => {
  const p = await w.participant();
  for (const sql of [
    `insert into public.daily_logs (enrollment_id, log_date, type_id) values ('${p.e}', '${day(50)}', '${w.tahajjud}')`,
    `update public.daily_logs set status='completed'`, `delete from public.daily_logs`,
    `update public.enrollments set status='approved'`, `update public.prayer_commitments set status='confirmed'`,
    `insert into public.admin_roles (user_id, role) values ('${p.id}','super_admin')`,
    `insert into public.certificates (enrollment_id) values ('${p.e}')`, `update public.profiles set email='x@example.org'`,
    `delete from public.audit_logs`, `insert into public.push_devices (user_id) values ('${p.id}')`, `select private.bootstrap_super_admin('x')`, `select private.app_now()`,
    `select * from public.claim_notifications()`, `select public.enqueue_due_notifications()`,
  ]) await fails(w.as(p.id, sql), /permission denied/);
  await fails(w.as(p.id, `insert into public.announcements (challenge_id,title,body) values ('${w.challenge}','abc','abc')`), /row-level security/);
  await w.as(p.id, `update public.challenges set capacity=1`);
  assert.equal((await w.q('select capacity from public.challenges where id=$1', [w.challenge]))[0].capacity, 100);
});

scenario('anonymous visitors see only public facts', async (w) => {
  await w.participant();
  for (const t of ['profiles', 'enrollments', 'daily_logs', 'challenges', 'announcements', 'audit_logs', 'admin_roles', 'notification_preferences', 'notification_templates', 'certificates'])
    await fails(w.as(null, `select * from public.${t}`), /permission denied/);
  const [{ r }] = await w.as(null, 'select public.get_current_challenge() as r');
  assert.equal(r.approved, 1);
  await fails(w.as(null, 'select public.get_admin_report($1)', [w.challenge]), /permission denied/);
});

scenario('administrators never see individual prayer records', async (w) => {
  const p = await w.participant(); const s = await w.admin();
  await w.clock(`${day(2)}T15:00:00Z`);
  await w.log(p, day(2));
  assert.equal((await w.as(s, 'select * from public.daily_logs')).length, 0);
  await fails(w.as(s, 'select public.get_my_progress($1)', [p.e]), /not_found/);
  const [{ r }] = await w.as(s, 'select public.get_admin_report($1) as r', [w.challenge]);
  assert.equal(r.activity, null, 'activity is withheld for very small groups');
  const [{ c }] = await w.as(p.id, 'select public.get_community_stats($1) as c', [w.challenge]);
  assert.deepEqual(c, { approved: 1, started: null, completions: null });
});

scenario('roles: viewer, manager and super admin limits', async (w) => {
  const v = await w.admin('viewer'); const m = await w.admin('manager'); const s = await w.admin();
  const u = await w.user(); await w.as(u, 'select public.apply_to_challenge($1,true)', [w.challenge]);
  const [e] = await w.q('select id from public.enrollments where user_id=$1', [u]);
  for (const x of [u, v]) {
    await fails(w.as(x, 'select public.review_application($1,true)', [e.id]), /not_authorised/);
    assert.equal((await w.as(x, 'select * from public.audit_logs')).length, 0);
  }
  await w.as(v, 'select public.get_admin_report($1)', [w.challenge]);
  assert.equal((await w.as(v, 'select * from public.enrollments')).length, 0);
  await w.as(m, 'select public.review_application($1,true)', [e.id]);
  await fails(w.as(m, 'select public.set_admin_role($1,$2)', ['x@example.org', 'viewer']), /not_authorised/);
  await w.as(m, `update public.challenges set title='Hacked' where id=$1`, [w.challenge]);
  assert.equal((await w.q('select title from public.challenges where id=$1', [w.challenge]))[0].title, 'Test edition');
  await w.as(s, 'select public.set_admin_role($1,$2)', [`${u}@example.org`, 'viewer']);
  assert.ok((await w.as(s, 'select * from public.audit_logs')).length > 0);
});

scenario('two-step verification is enforced by the database once it is set up', async (w) => {
  const s = await w.admin();
  await w.q(`insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at, secret) values ($1,$2,'totp','verified',now(),now(),'x')`, [randomUUID(), s]);
  await fails(w.as(s, 'select public.get_admin_report($1)', [w.challenge], { aal: 'aal1' }), /not_authorised/);
  await w.as(s, 'select public.get_admin_report($1)', [w.challenge], { aal: 'aal2' });
});

scenario('the last super administrator cannot be removed', async (w) => {
  await w.q(`delete from public.admin_roles where role <> 'super_admin'`);
  const s = await w.admin();
  const others = await w.q(`select user_id from public.admin_roles where user_id <> $1`, [s]);
  for (const o of others) await w.as(s, 'select public.remove_admin($1)', [o.user_id]);
  await fails(w.as(s, 'select public.remove_admin($1)', [s]), /last_super_admin/);
  await fails(w.as(s, 'select public.set_admin_role($1,$2)', [`${s}@example.org`, 'viewer']), /last_super_admin/);
});

scenario('challenge settings are protected', async (w) => {
  const s = await w.admin();
  await fails(w.as(s, `insert into public.challenges (edition,title,status) values (98,'Incomplete','registration_open')`), /settings_incomplete/);
  await fails(w.as(s, `update public.challenges set capacity=101 where id=$1`, [w.challenge]), /check constraint/);
  await w.participant(); await w.participant();
  await fails(w.as(s, `update public.challenges set capacity=1 where id=$1`, [w.challenge]), /capacity_below_approved/);
  await fails(w.as(s, `update public.challenges set status='draft' where id=$1`, [w.challenge]), /challenge_has_applicants/);
  await w.clock(`${day(2)}T12:00:00Z`);
  await fails(w.as(s, `update public.challenges set min_completed_days=50 where id=$1`, [w.challenge]), /challenge_started/);
  await fails(w.as(s, `update public.challenges set start_date='2031-01-01' where id=$1`, [w.challenge]), /challenge_started/);
});

scenario('the audit log is append-only, even for the database owner', async (w) => {
  await w.participant();
  await w.q('savepoint a'); await fails(w.q('delete from public.audit_logs'), /append_only/); await w.q('rollback to a');
  await fails(w.q(`update public.audit_logs set action='x'`), /append_only/); await w.q('rollback to a');
});

scenario('certificates: only after the end, only for those who qualify, once', async (w) => {
  const m = await w.admin('manager'); const s = await w.admin();
  const yes = await w.participant(); const no = await w.participant(); const waiting = await w.participant();
  const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
  await w.backfill(yes, range(80)); await w.backfill(no, range(79)); await w.backfill(waiting, range(85));
  await w.clock('2030-06-08T22:00:00Z');
  await w.as(waiting.id, 'select public.request_correction($1,$2,$3,true)', [waiting.e, day(99), w.tahajjud]);
  const all = [[yes.e, no.e, waiting.e]];
  await fails(w.as(m, 'select public.issue_certificates($1,$2)', [w.challenge, ...all]), /challenge_not_finished/);
  await w.clock('2030-06-10T01:00:00Z');
  const [{ r }] = await w.as(m, 'select public.get_certificate_candidates($1) as r', [w.challenge]);
  assert.equal(r.people.length, 2);
  assert.equal((await w.as(m, 'select public.issue_certificates($1,$2) as n', [w.challenge, ...all]))[0].n, 1);
  assert.equal((await w.as(m, 'select public.issue_certificates($1,$2) as n', [w.challenge, ...all]))[0].n, 0);
  const [c] = await w.as(yes.id, 'select * from public.certificates');
  assert.match(c.reference, /^AWF-99-[0-9A-F]{8}$/);
  await fails(w.as(m, 'select public.set_certificate_revoked($1,true)', [c.id]), /not_authorised/);
  await w.as(s, 'select public.set_certificate_revoked($1,true)', [c.id]);
});

scenario('reminders follow local time, respect choices and never repeat', async (w) => {
  const lagos = await w.participant(); const tokyo = await w.participant({ tz: 'Asia/Tokyo' });
  const off = await w.participant(); const done = await w.participant();
  const [{ unsubscribe_token }] = await w.q('select unsubscribe_token from public.notification_preferences where user_id=$1', [off.id]);
  assert.equal((await w.as(null, 'select public.unsubscribe_reminders($1) as ok', [unsubscribe_token]))[0].ok, true);
  const sent = () => w.q(`select user_id, kind from public.notifications where kind not in ('application_approved') and challenge_id=$1`, [w.challenge]);
  await w.clock(`${day(2)}T11:30:00Z`); // 20:30 in Tokyo, 12:30 in Lagos
  await w.q('select public.enqueue_due_notifications()'); await w.q('select public.enqueue_due_notifications()');
  assert.deepEqual(await sent(), [{ user_id: tokyo.id, kind: 'daily_reminder' }]);
  await w.log(done, day(2));
  await w.clock(`${day(2)}T19:30:00Z`);
  await w.q('select public.enqueue_due_notifications()');
  assert.deepEqual((await sent()).map((r) => r.user_id).sort(), [tokyo.id, lagos.id].sort());
  await w.q('delete from public.notifications');
  await w.clock(`${day(7)}T09:00:00Z`);
  await w.q('select public.enqueue_due_notifications()');
  assert.equal((await sent()).filter((r) => r.kind === 'milestone_7').length, 4);
});

scenario('the outbox delivers once, retries, then gives up', async (w) => {
  await w.q('delete from public.notifications');
  await w.participant();
  const claim = () => w.q('select * from public.claim_notifications(10)');
  const [n] = await claim();
  assert.equal(n.kind, 'application_approved');
  assert.equal((await claim()).length, 0);
  for (let i = 1; i <= 5; i++) {
    await w.q(`select public.finish_notification($1,'smtp down')`, [n.id]);
    await w.q(`update public.notifications set next_attempt_at = now()`);
    assert.equal((await claim()).length, i < 5 ? 1 : 0);
  }
  assert.equal((await w.q('select status from public.notifications where id=$1', [n.id]))[0].status, 'failed');
});

scenario('deleting an account removes every personal record but keeps the audit trail', async (w) => {
  const p = await w.participant();
  await w.clock(`${day(2)}T15:00:00Z`); await w.log(p, day(2));
  await w.q('delete from auth.users where id=$1', [p.id]);
  for (const t of ['enrollments', 'notifications', 'notification_preferences'])
    assert.equal((await w.q(`select * from public.${t} where user_id=$1`, [p.id])).length, 0);
  assert.equal((await w.q('select * from public.daily_logs where enrollment_id=$1', [p.e])).length, 0);
  assert.ok((await w.q('select * from public.audit_logs where entity_id=$1', [p.e])).length >= 1);
});

test('every public table has row level security', async () => {
  const { rows } = await pool.query(`select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity`);
  assert.deepEqual(rows, []);
});

test('25 simultaneous approvals for the last 5 places approve exactly 5', async () => {
  // Needs committed data, so it cleans up after itself.
  const w = new World(pool);
  const users = []; let ch;
  try {
    [{ id: ch }] = await w.q(`insert into public.challenges (edition,title,status,start_date,min_completed_days,contact_email,content_approved,capacity)
      values (97,'Race test','registration_open',current_date+30,80,'a@example.org',true,5) returning id`);
    const ids = [];
    for (let i = 0; i < 25; i++) {
      const u = await w.user(); users.push(u);
      ids.push((await w.q(`insert into public.enrollments (user_id,challenge_id) values ($1,$2) returning id`, [u, ch]))[0].id);
    }
    const res = await Promise.allSettled(ids.map((id) => pool.query(`update public.enrollments set status='approved' where id=$1`, [id])));
    assert.equal(res.filter((r) => r.status === 'fulfilled').length, 5);
    for (const r of res.filter((r) => r.status === 'rejected')) assert.match(r.reason.message, /capacity_reached/);
    assert.equal((await w.q(`select count(*)::int n from public.enrollments where challenge_id=$1 and status='approved'`, [ch]))[0].n, 5);
  } finally {
    await pool.query('delete from auth.users where id = any($1)', [users]);
    if (ch) await pool.query('delete from public.challenges where id=$1', [ch]);
  }
});
