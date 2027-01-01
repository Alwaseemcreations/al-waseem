# Development status

Updated 1 January 2027.

**Online with registration closed:** https://alwaseem-prayer-challenge.vercel.app

| Piece | State |
| --- | --- |
| Supabase project `pamtefcdfysjulzswqfl` (Ireland, free plan) | All migrations applied. Legacy API keys switched off. Schedule running every minute |
| Vercel project `prayer-challenge` (Dublin, Hobby plan) | Deployed by direct upload, not linked to GitHub, so a push does **not** update the site |
| Email sender | **Not connected.** Nobody can confirm a registration or reset a password yet |
| First administrator | **Not created** |

Checked on the live site: public pages, registration refused while closed, sign-in with a temporary account (since deleted), security headers, visitors cannot read profiles, and the schedule reaching the website. The prayer, alarm and administrator pages have been tested locally but not yet on the live site.

## Complete
- Public site: landing, guidelines, privacy, registration with live capacity
- Accounts: email verification, sign-in, password recovery, two-step verification for administrators, data download, deletion
- Applications: review, approve, decline, search, add by hand, remove, 100-person limit
- Prayers: choose as many as wanted from five options, add more at any time, custom ones with approval, changes by request once the challenge begins
- Alarms: one per prayer in the participant's time zone, to phones and computers with email as the fallback, and a calendar file
- Daily tracking, undo, late recording, corrections, streaks, 100-day calendar, past editions
- Community totals, announcements, milestones
- 15 message types with editable wording, per-person choices, one-click reminder opt-out
- Certificates: requirement fixed in advance, issued by an administrator, print or save as PDF
- Admin: overview, applications, participants, requests, announcements, reports, certificates, prayer options, emails, settings, administrators, audit log
- Installable app with an offline page

## Test report
Run against real Supabase Auth, PostgREST and Supabase's own PostgreSQL 17 image, on a production build.

| Suite | Result | Covers |
| --- | --- | --- |
| `test:db` | 31 of 31 | Access rules for every role, capacity with 25 simultaneous approvals, dates, duplicates, time zones, streaks, several prayers, alarms across time zones and clock changes, corrections, certificates, reminders, retries, deletion, audit log |
| `test:e2e` | 19 of 19 | The full journey in Chromium: registration, verification, approval, choosing prayers, alarms, tracking, correction, announcement, reminder, recovery, manual add, certificate, two-step, deletion. Every main page at 340 px and 1280 px. No script or security-policy errors |
| `test:unit` | 7 of 7 | Email escaping, validation, dates, calendar file, encrypted alarm delivery to a local stand-in for a push service |
| `schedule.sql` | Worked | Run every minute: alarms were created, delivered by email, and the website answered 200 |

Not tested: an alarm arriving through Google's or Apple's own push service, real iPhones and Android phones, Safari and Firefox, screen readers, delivery through a real email provider, behaviour under heavy load.

## Decisions for the Foundation
1. **Days when a person is excused from prayer** (for example menstruation). Such days currently show as "not recorded". They never remove anyone, but they count against the certificate requirement. Needs a scholar's guidance before the requirement is set.
2. **Night prayer and the date.** A day runs midnight to midnight in the participant's time zone. Someone praying after midnight records the new day, or the previous one until noon.
3. **Religious wording.** Prayer descriptions, guidelines, home page questions and emails are drafts to review.
4. **Certificate requirement** and **start date**.
5. **Web address.**
6. **What makes a day complete.** At present, recording any one of the chosen prayers.

## Not built
- A ringing alarm that keeps sounding until it is dismissed. Websites cannot do this; it would need an app from the App Store and Play Store. On iPhone, alarms also need the site added to the home screen.
- Automatic prayer times by location. Participants set their own times.
- Changing your own email address. An administrator can change it in Supabase.
- A bot check on registration. Supabase supports Cloudflare Turnstile if spam appears. Email verification and manual approval limit the harm meanwhile.

## Next task
1. Create the first administrator (step 4 of `docs/DEPLOYMENT.md`).
2. Connect an email sender (step 1), then paste in the email templates.
3. Repeat the registration and alarm tests on the live address.
