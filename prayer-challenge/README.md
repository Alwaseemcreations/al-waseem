# 100 Days Prayer Consistency Challenge

The web application for Al Waseem Foundation for Da'wah and Islamic Research. Up to 100 approved participants each choose the voluntary prayers they will keep, set an alarm for each, and privately record them for 100 days.

It lives in its own folder so the travel website at the top of this repository is unaffected (`_config.yml` excludes this folder from that site).

- **Put it online:** [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- **Progress and next steps:** [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md)

## How it is built

Next.js 16, TypeScript, Tailwind CSS 4, Supabase (PostgreSQL and Auth), email over SMTP, phone alarms over Web Push. Installable as a Progressive Web App.

| Place | What it holds |
| --- | --- |
| `supabase/migrations/` | The database: tables, rules, access control, starting content. **The rules live here.** |
| `supabase/templates/` | The sign-in emails to paste into Supabase |
| `supabase/scripts/` | One-off setup: first administrator, schedule for alarms and emails |
| `src/app/` | Pages. `(member)` is for participants, `admin` is for administrators |
| `src/actions/` | Everything a form can do |
| `src/lib/` | Session, email delivery, wording of error messages |
| `src/proxy.ts` | Session refresh and Content Security Policy |

## Decisions worth knowing

- **The database decides.** Capacity, dates, duplicates, approval and permissions are enforced in PostgreSQL, so a fault in the website cannot bypass them. Participants have no direct write access to records: they call functions that check everything.
- **Capacity.** A trigger locks the challenge row before counting, so simultaneous approvals cannot exceed the limit.
- **Privacy.** Administrators cannot read daily records, by design. They see totals, and those are withheld while fewer than five people are approved. Certificate screens show who qualifies, not how many days they recorded.
- **Days.** A day is a calendar day in the participant's own time zone. Yesterday can be recorded until noon (adjustable). Undo lasts 30 minutes (adjustable). Anything later is a request that an administrator decides.
- **Several prayers.** Each chosen prayer is recorded separately. A day counts as completed when at least one is recorded, so choosing more never makes the 100 days harder.
- **Alarms.** One per prayer, at the participant's own clock time, worked out in absolute time so clock changes are handled. Sent to their devices, or by email if no device accepts it. Skipped if the prayer is already recorded or the alarm is over ten minutes late.
- **Streaks.** A streak ends only when a day has closed without being recorded.
- **Emails.** The database queues each message once, and `/api/cron/notifications` delivers them with retries.
- **Audit log.** Append-only. Holds reference numbers and settings, never names or prayer records.
- **Roles.** Viewer (reports), manager (runs the challenge), super administrator (everything). Two-step verification is enforced by the database for anyone who turns it on.

## Run it on your computer

Needs Node 22+ and Docker.

```bash
npm install
npm run stack      # starts a fresh local Supabase and test mailbox, writes .env.local. Deletes the previous local data.
npm run dev        # http://localhost:3000, mailbox at http://localhost:8025
```

## Tests

```bash
npm run typecheck
npm run test:unit
npm run test:db                                   # needs: npm run stack
npm run stack && npm run build && npm start       # then, in another terminal:
npm run test:e2e                                  # needs a fresh stack each time; screenshots go to test-results/
```

The tests refuse to run against anything but a local database.
