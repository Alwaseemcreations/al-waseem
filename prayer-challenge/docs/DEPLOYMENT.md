# Putting the challenge online

Allow about an hour. You need accounts with:

| Service | What for | Notes |
| --- | --- | --- |
| Supabase | Database and sign-in | Create a **new** project. Do not reuse the one behind the travel assistant. The paid plan adds daily backups. |
| Vercel | Hosts the website | Sign in with GitHub. The free Hobby plan is for non-commercial, personal use. Ask Vercel whether it covers the Foundation. |
| An email sender (Brevo, Resend, Zoho or similar) | Confirmation and reminder emails | Alarms go by email to anyone who has not turned them on for a device. With 100 participants keeping several prayers that could reach several hundred a day, so choose a plan allowing 500 or more. It needs a domain you own. A Gmail address is not suitable for sending in bulk. |
| A domain or subdomain | The web address | For example `challenge.` in front of a domain you already own. |

Keep every password and secret key in a password manager. Never put them in GitHub, chat or email.

## 1. Email sender
Create the account, verify your domain by adding the DNS records it gives you, and note the SMTP host, port, username and password.

## 2. Supabase
1. Create a project in a region near your participants. Save the database password.
2. **Run the migrations.** Either open **SQL Editor** and run each file in `supabase/migrations/` in order of its number, once each, or from this folder:
   ```bash
   npx supabase init            # first time only; keep the existing files
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase db push
   ```
3. **Authentication > URL Configuration:** set *Site URL* to your web address, such as `https://challenge.example.org`.
4. **Authentication > Sign In / Providers > Email:** enabled, *Confirm email* **on**, minimum password length **8**. Turn every other provider off.
5. **Authentication > Emails > SMTP Settings:** enter the details from step 1. Supabase's built-in sender only works for testing.
6. **Authentication > Emails > Templates:** paste in the files from `supabase/templates/`. The links will not work without this. On the free plan, Supabase only allows it after step 5.

   | Template | File | Subject |
   | --- | --- | --- |
   | Confirm signup | `confirmation.html` | Confirm your email address |
   | Reset password | `recovery.html` | Reset your password |
   | Invite user | `invite.html` | You have been invited |
7. **Authentication > Rate Limits:** raise emails per hour to 200 or more before opening registration, or people registering together may not receive their email.
8. **Authentication > Multi-Factor:** make sure authenticator apps (TOTP) are enabled.
9. **Project Settings > API:** note the project URL, the publishable key and the secret key.

## 3. Vercel
1. **Add New > Project**, and import this GitHub repository.
2. Set **Root Directory** to `prayer-challenge`. This matters: the top of the repository is the travel website.
3. Under **Settings > Git**, set the production branch to the one that holds this code.
4. Add the environment variables, then deploy.

| Variable | Value | Secret? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key | No |
| `SUPABASE_SECRET_KEY` | Supabase secret key | **Yes** |
| `NEXT_PUBLIC_SITE_URL` | `https://challenge.example.org`, no slash at the end | No |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | For phone alarms. Run `npx web-push generate-vapid-keys` once and keep the pair | No |
| `VAPID_PRIVATE_KEY` | The other half of that pair | **Yes** |
| `VAPID_SUBJECT` | `mailto:` followed by the Foundation's contact email | No |
| `CRON_SECRET` | 32 or more random characters: `openssl rand -hex 32` | **Yes** |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | From step 1 (port 465 or 587) | **Password** |
| `EMAIL_FROM` | `"Al Waseem Foundation <challenge@example.org>"`, on your verified domain | No |

5. **Settings > Domains:** add your address and create the DNS record Vercel shows. HTTPS is automatic.

Variables that begin with `NEXT_PUBLIC_` are built into the site, so redeploy after changing one.

## 4. First administrator
1. Supabase: **Authentication > Users > Add user**, with *Auto Confirm User* ticked.
2. Put that email in `supabase/scripts/first-admin.sql` and run it in the SQL Editor.
3. Sign in on the website, open **My settings** and turn on two-step verification.
4. Ask a second trusted person to register, then make them a super administrator too, in case one of you is locked out.

If an administrator loses their authenticator, delete that person's factor in Supabase under Authentication > Users.

## 5. Schedule for alarms and emails
Put your address and `CRON_SECRET` in `supabase/scripts/schedule.sql` and run it in the SQL Editor. It runs every minute, inside Supabase, so Vercel's own limits on scheduled jobs do not matter. It includes a query to confirm it is working: expect status 200.

## 6. Before you open registration
- [ ] A Foundation scholar has read the prayer options, the guidelines, the questions on the home page, and every message under Admin > Emails.
- [ ] Challenge settings: start date, certificate requirement, contact details.
- [ ] Register with your own email as a test. Confirm, approve, choose two prayers, reset the password. Then delete that account.
- [ ] Open the site on an Android phone and an iPhone. On each, turn on alarms, set one two minutes ahead, lock the phone and wait for it.
- [ ] Check that emails arrive in Gmail's inbox and not spam.
- [ ] Set the status to *Registration open*.

## Backups
- Use a Supabase plan with daily backups while the challenge runs. Each record is somebody's 100 days.
- Once a week, and before any database change, also take your own copy: `npx supabase db dump --linked --data-only -f backup.sql`. It contains personal information, so keep it encrypted and delete old copies.
- Try restoring one into a spare project before the challenge starts.

## Later changes to the database
Never edit a migration that has already run. Add a new numbered file, test it with `npm run stack` and `npm run test:db`, then push it.
