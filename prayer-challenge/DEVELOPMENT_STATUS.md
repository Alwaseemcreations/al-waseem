# Development status

Updated 1 January 2027.

**Built and tested locally. Not deployed.** No hosted Supabase project, Vercel project or email account has been connected.

## Complete
- Public site: landing, guidelines, privacy, registration with live capacity
- Accounts: email verification, sign-in, password recovery, two-step verification for administrators, data download, deletion
- Applications: review, approve, decline, search, add by hand, remove, 100-person limit
- Commitments: five options, custom ones with approval, changes by request
- Daily tracking, undo, late recording, corrections, streaks, 100-day calendar, past editions
- Community totals, announcements, milestones
- 14 email types with editable wording, per-person choices, one-click reminder opt-out
- Certificates: requirement fixed in advance, issued by an administrator, print or save as PDF
- Admin: overview, applications, participants, requests, announcements, reports, certificates, prayer options, emails, settings, administrators, audit log
- Installable app with an offline page

## Test report
Run against real Supabase Auth, PostgREST and Supabase's own PostgreSQL 17 image, on a production build.

| Suite | Result | Covers |
| --- | --- | --- |
| `test:db` | 28 of 28 | Access rules for every role, capacity with 25 simultaneous approvals, dates, duplicates, time zones, streaks, corrections, certificates, reminders, retries, deletion, audit log |
| `test:e2e` | 17 of 17 | The full journey in Chromium: registration, verification, approval, tracking, correction, announcement, reminder, recovery, manual add, certificate, two-step, deletion. Every main page at 340 px and 1280 px. No script or security-policy errors |
| `test:unit` | 4 of 4 | Email escaping, validation, dates |
| `schedule.sql` | Worked | The database called the website on schedule and got 200 |

Not tested: real iPhones and Android phones, Safari and Firefox, screen readers, delivery through a real email provider, behaviour under heavy load.

## Decisions for the Foundation
1. **Days when a person is excused from prayer** (for example menstruation). Such days currently show as "not recorded". They never remove anyone, but they count against the certificate requirement. Needs a scholar's guidance before the requirement is set.
2. **Night prayer and the date.** A day runs midnight to midnight in the participant's time zone. Someone praying after midnight records the new day, or the previous one until noon.
3. **Religious wording.** Prayer descriptions, guidelines, home page questions and emails are drafts to review.
4. **Certificate requirement** and **start date**.
5. **Web address.**

## Not built
- Browser push notifications. Email comes first, as the brief asked. An iPhone only receives them after the site is added to the home screen.
- Changing your own email address. An administrator can change it in Supabase.
- A bot check on registration. Supabase supports Cloudflare Turnstile if spam appears. Email verification and manual approval limit the harm meanwhile.

## Next task
Follow `docs/DEPLOYMENT.md` from step 1, then repeat the registration test on the live address.
