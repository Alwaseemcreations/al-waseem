# AL WASEEM Business Assistant: build, setup and running guide

Private web app for AL WASEEM GLOBAL SOLUTIONS. Owner-only. Built in December 2026.

Contents
1. What exists in this repository
2. Architecture (and why)
3. What works now (Phase 1, plus parts of Phases 2 and 3)
4. How the approval system works
5. Security
6. Costs
7. Setup: step by step
8. Running and testing on a computer (for a developer)
9. What remains (roadmap)

---

## 1. What exists in this repository

| Folder | What it is | Published where |
|---|---|---|
| `/` (root), `_includes`, `_layouts`, `assets`, page folders | The **public website** (Jekyll, served by GitHub Pages at `alwaseemglobal.com.ng`). Unchanged. | GitHub Pages |
| `assistant/` | The **private Business Assistant** web app (React + TypeScript, built with Vite). | Cloudflare Pages (once you set it up) |
| `supabase/migrations/` | The database: tables, security rules, workflow rules. | Your Supabase project |
| `supabase/functions/ai/` | The server-side AI function. Holds the AI key; the browser never sees it. | Your Supabase project |
| `project-docs/` | Guides and test results. | Not published |

`_config.yml` excludes `assistant/` and `supabase/` from the public website, so nothing private is published by GitHub Pages.

**The repository is public.** It contains no keys, passwords, supplier data or business records, and must never contain them. All business data lives in Supabase behind your login.

## 2. Architecture (and why)

```
Your browser ──login──► Supabase Auth
     │
     ├── reads/writes ──► Supabase Postgres (Row Level Security: owner only)
     │
     └── AI requests ───► Supabase Edge Function "ai" ──► Google Gemini (free) or Groq (free); OpenAI/Anthropic optional
                               (checks owner, limits, budget; logs cost)
Hosting of the app: Cloudflare Pages (free), built from the assistant/ folder.
```

- **One backend (Supabase)** for login, database and server code, so there is one service to manage. The free tier is enough to start.
- **Cloudflare Pages** only serves the app's files. It is free with unlimited bandwidth, and needs no server.
- **No n8n yet.** Nothing in Phase 1–3 needs it. Scheduled jobs can later run in Supabase (pg_cron) without another service.
- **WhatsApp and email** are sent by *you*, from your own WhatsApp or email, using a one-tap link with the approved text pre-filled. This costs nothing and keeps you in control. Automatic sending through paid APIs is a Phase 4 option.

## 3. What works now

| Module | Status | Notes |
|---|---|---|
| Login, password reset, owner-only access | ✅ | The first account becomes owner; every other account sees "No access yet". |
| Dashboard | ✅ | Every figure is counted from database rows. Demo data can be excluded. Revenue is shown only after you enter your assumptions, and is labelled as an estimate. |
| Agency CRM | ✅ | Add, edit, delete (type the name to confirm), search, filters, sorting, pages, CSV export and CSV import, all 11 partnership stages, notes, source required. |
| Duplicate detection | ✅ | Matches name variants ("Alpha Travels Ltd" = "ALPHA TRAVEL & TOURS"), phone (0803… = +234 803…), email and website. Warns while typing, on import, and lists existing duplicates. |
| Lead score | ✅ | Free rule-based score with a written explanation; optional AI assessment. |
| Lead Finder | ✅ | Search links (Google, Maps, Instagram, Facebook, NANTA) by city; paste text from a public page and the AI extracts agencies. Any agency whose name is not in your text is discarded. You review every row before saving. |
| Partnership Agent | ✅ | AI drafts introduction, proposal, follow-up or reply messages from the agency's record only. Drafts → approval → send → logged. |
| Approval Centre | ✅ | Shows the action, reason, agency, recipient, exact text and consequences, with Approve and Reject buttons. |
| Follow-ups | ✅ | Scheduled automatically after sending, with due/overdue/upcoming views, done/skip/+3 days, and an AI follow-up draft. Limits stop over-messaging. |
| Communication history | ✅ | Sent messages, replies you record, notes. |
| Market Intelligence | ✅ | Advertised competitor prices with a required source, summary (lowest/median/highest, OTB), chart, CSV export, AI market report. Clearly separated from wholesale costs. |
| Suppliers (confidential) | ✅ | Suppliers and agreed prices. Prices hidden until you click "Show prices". Never sent to the AI; the log does not copy their contents. |
| AI Business Analyst | ✅ | Ask questions about your records. Answers separate facts, estimates and assumptions. |
| Documents & Reports | ✅ | Partnership proposal, quotation draft, agency report, pipeline, market and monthly reports. Saved, downloadable, printable to PDF. |
| Activity log | ✅ | Append-only: cannot be edited or deleted from the app. |
| Settings | ✅ | Revenue assumptions, messaging limits, AI on/off, daily limit, monthly budget, usage this month, sign-off details, demo data, password. |
| Light and dark mode, mobile layout | ✅ | Tables become cards on phones; the menu becomes a drawer. |
| Customer operations (passports etc.) | ⏳ Phase 4 | Deliberately not built. No passport data is stored. |

## 4. How the approval system works

1. A message is created as a **draft** (by you or the AI). The AI can never send anything.
2. **Request approval** creates an approval record holding a copy of the exact text, channel and recipient, plus a fingerprint (SHA-256) of them.
3. You **Approve** or **Reject** in the Approval Centre.
4. **Send…** opens WhatsApp (`wa.me`) or your email app with the approved text. After you send it there, press **I have sent it**.
5. The database checks that the fingerprint still matches and that the messaging limits allow it. It then marks the message sent and the approval "executed", updates the agency, logs the communication and schedules a follow-up.

Rules enforced **in the database** (they cannot be bypassed from the browser):
- A message cannot be marked sent without an approval matching its exact current content.
- Editing a message after approval cancels the approval; an old approval cannot be reattached.
- One approval covers one message. Decisions only move forward (pending → approved/rejected → executed).
- No second message to the same agency within *N* days (default 3); no more than *M* unanswered follow-ups (default 3); no messages to agencies marked "Not interested".

The approvals table already supports the other sensitive actions (bulk messages, final quotations, payments and refunds, supplier commitments, visa submissions, sharing customer data, confirming bookings, deleting records). They become active as those features are built in Phase 4.

## 5. Security

- **Row Level Security on every table.** Only the owner profile can read or change data. Tested: a second account and a logged-out visitor see nothing and cannot write.
- **Owner role** is set by the database for the first account only. A user cannot change their own role.
- **Keys**: the app uses only the Supabase *URL* and *anon/publishable key*, which are designed to be public. The **service-role/secret key and the AI key are never in the app or the repository**. The AI key is stored as a Supabase secret.
- **AI safety**: the AI only receives agency, follow-up, communication and competitor data, never suppliers. It is instructed never to invent facts, prices, interest or suppliers. Extracted leads are cross-checked against your pasted text.
- **Usage controls**: AI on/off, a daily request limit (default 40), a monthly budget for paid providers (default US$5), a per-minute limit (6), and a maximum length for each answer. Usage records are written only by the server, so they cannot be reset from the browser.
- **Audit trail**: approvals, status changes, AI actions, deletions (with a copy of the deleted record) and settings changes are logged permanently.
- **Hosting headers**: no indexing by search engines, no embedding in other sites.
- **Input checks** in forms *and* in the database (valid emails, a source required for every lead and price, length limits).
- CSV export protects against spreadsheet formula injection.

## 6. Costs: everything can run at US$0

| Item | Cost |
|---|---|
| GitHub | Free |
| Supabase (Free plan) | Free: 500 MB database, 500,000 Edge Function calls a month. Free projects pause after about a week without use (restore them in one click from the dashboard). **The Free plan has no automatic backups**, so download your agencies regularly with **Export CSV** (free). |
| Cloudflare Pages | Free, no card needed. |
| AI | **Free with Google Gemini** (key from Google AI Studio, no card needed) or **Groq** (free key). Free plans limit how many requests you can make per minute and per day; the app's daily limit (default 40) keeps you inside them. When the free allowance runs out, the app says so and you try again later. Note: on Google's free plan, Google may use what you send to improve its products. The AI never receives supplier records, but avoid pasting anything confidential into the AI screens. Paid providers (OpenAI, Anthropic) remain available if you ever want them. |
| WhatsApp / email | Free (sent from your own WhatsApp and email). |
| App address | Free `*.pages.dev` address. A domain is not needed. |

## 7. Setup: step by step

These are done one at a time. The assistant (Claude) will guide you through each in chat.

1. **Database.** Apply `supabase/migrations/20261220000000_business_assistant_foundation.sql` to your Supabase project, either automatically through the GitHub integration when this branch is merged to `main`, or by pasting it into Supabase → SQL Editor → Run. Choose **one** of these, not both.
2. **Lock sign-ups and create your owner account.** Supabase → Authentication → Sign In / Providers → turn off "Allow new users to sign up". Then Authentication → Users → Add user → Create new user, with your email, a strong password and "Auto confirm" ticked. Being the first account, it becomes the owner.
3. **Host the app.** Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → choose `al-waseem`. Settings: Root directory `assistant`, Build command `npm run build`, Output directory `dist`. Add two environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (from Supabase → Project Settings → API; use the **anon/publishable** key, never the service_role/secret key).
4. **Tell Supabase the app's address.** Supabase → Authentication → URL Configuration → Site URL = your Pages address (e.g. `https://al-waseem-assistant.pages.dev`). This makes password-reset links work.
5. **Free AI (optional, can wait).** Get a free key at **aistudio.google.com** → Get API key → Create API key (signed in with a Google account; no card). Then Supabase → Edge Functions → Deploy a new function → Via Editor → name it `ai` → paste the contents of `supabase/functions/ai/index.ts` → Deploy. Then Edge Functions → Secrets → add `GEMINI_API_KEY` with the key as its value. (**Recommended: add a second free key as a backup.** Free services are often overloaded; with more than one key the assistant switches to the next service automatically. Free options: a key from console.groq.com saved as `GROQ_API_KEY`, from cloud.cerebras.ai as `CEREBRAS_API_KEY`, from openrouter.ai as `OPENROUTER_API_KEY`, or a Cloudflare Workers AI token as `CLOUDFLARE_API_TOKEN` together with `CLOUDFLARE_ACCOUNT_ID`.) Optional secrets: `AI_MODEL`, `ALLOWED_ORIGINS` (your Pages address). Settings → "AI and cost controls" shows whether it is connected.

Everything except the AI works after steps 1–4.

Default AI models: `gemini-flash-latest` (Gemini, free), `llama-3.3-70b-versatile` (Groq, free), `gpt-4.1-mini` (OpenAI, paid) or `claude-haiku-5-5` (Anthropic, paid). Providers rename models from time to time: if the app says a model was not found, set the `AI_MODEL` secret to a current one listed by the provider.

## 8. Running and testing on a computer (for a developer)

Requirements: Node 20+, Docker, the Supabase CLI.

```bash
supabase start                        # local Supabase (from the repository root)
cd assistant && cp .env.example .env.local   # put the local URL and anon key from `supabase status`
npm install && npm run dev            # http://127.0.0.1:5173
```

AI locally without a real key: `npm run mock-ai` starts a fake OpenAI-compatible service for tests. Serve the function with an env file containing
`OPENAI_API_KEY=test`, `AI_BASE_URL=http://host.docker.internal:8787/v1`: `supabase functions serve --env-file <file>`.

Tests (run on a freshly reset local database: `supabase db reset`):

| Command | What it checks | Last result (20 Dec 2026) |
|---|---|---|
| `SUPABASE_URL=… SUPABASE_ANON_KEY=… npm run test:db` | Security and workflow rules in the database (19 checks): owner-only access, no self-promotion, duplicate detection, scoring, approval binding, edit-cancels-approval, anti-spam, append-only log, demo data, required sources, logged deletions, settings, AI usage records | 19/19 passed |
| `npm run test:e2e` (with the app, functions and mock AI running) | Full browser workflows (22 checks): sign-up, validation, CRM, duplicates, search, AI draft → approval → WhatsApp send, limits, replies, AI assessment, lead extraction, market prices, analyst, reports, suppliers, settings, activity log, mobile layout, dark mode, second account locked out | 22/22 passed, no console errors |

Screenshots: `project-docs/test-results/assistant/`.

## 9. What remains (roadmap)

**Phase 2–3 improvements**
- Scheduled daily summary (pending approvals and follow-ups due) by email.
- Bulk outreach (one approval per message, never one approval for many).
- Promote other team members with limited roles.

**Phase 4**
- Customer operations: customers, trips, visa/OTB status, payments. This needs encrypted storage, stricter roles and a data-protection review (Nigeria NDPA) before any passport details are stored.
- WhatsApp Business API and email-sending integration (paid per message; still approval-gated).
- Financial reporting, supplier comparison reports, quotation approval workflow.
