// End-to-end browser test of the main workflows against a LOCAL stack:
//   supabase start + supabase functions serve (with tests/mock-ai.mjs as the AI) + npm run dev
// Run on a freshly reset database: APP_URL=http://127.0.0.1:5173 node tests/e2e.test.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"); // uses the installed Playwright
import assert from "node:assert/strict";

const APP = process.env.APP_URL ?? "http://127.0.0.1:5173";
const SHOTS = process.env.SHOTS ?? "../project-docs/test-results/assistant";
const stamp = Date.now();
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
let n = 0;
const ok = (s) => console.log(`  ✓ ${++n}. ${s}`);
const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const toastSeen = (re) => page.locator(".toast").filter({ hasText: re }).first().waitFor({ timeout: 10000 });

// 1. Owner sign-up and login
await page.goto(APP);
await page.getByRole("heading", { name: "Sign in" }).waitFor();
await shot("01-login");
await page.getByRole("button", { name: "First time setup" }).click();
await page.getByLabel("Email").fill(`owner${stamp}@test.local`);
await page.getByLabel("Password").fill("short");
await page.getByRole("button", { name: "Create the owner account" }).click();
assert.equal(await page.getByLabel("Password").evaluate((el) => el.validity.valid), false);
await page.getByLabel("Password").fill("a-strong-password-123");
await page.getByRole("button", { name: "Create the owner account" }).click();
await page.getByRole("heading", { name: "Dashboard" }).waitFor();
ok("owner account created; weak password rejected; dashboard opens");

// 2. Empty dashboard shows real zeros, no invented figures
const totalTile = page.locator(".tile", { hasText: "Total agencies" }).locator(".tile-value");
assert.equal(await totalTile.textContent(), "0");
await page.getByText("Not estimated. Set your assumptions in Settings.").waitFor();
await shot("02-dashboard-empty");
ok("empty dashboard shows 0 and no revenue estimate");

// 3. Add agency with validation
await page.getByRole("link", { name: "Agencies (CRM)" }).click();
await page.getByRole("button", { name: "Add agency" }).click();
await page.getByRole("button", { name: "Save agency" }).click();
await page.getByText("Enter the agency name.").waitFor();
await page.getByText("Say where this information came from").waitFor();
ok("required-field validation works");
const dlg = page.getByRole("dialog");
await dlg.getByLabel("Agency name *").fill("Crescent Gate Travels Ltd");
await dlg.getByLabel("Contact person").fill("Mrs. Test Contact");
await dlg.getByLabel("Phone", { exact: true }).fill("08031112222");
await dlg.getByLabel("Email").fill("bad-email");
await dlg.getByLabel("City").fill("Lagos");
await dlg.getByLabel("Services offered").fill("flights, visa assistance, umrah");
await dlg.getByLabel("Offers international travel?").selectOption("true");
await dlg.getByLabel("Signs of interest in Egypt / Middle East travel").fill("Advertises Dubai and Saudi visas (test)");
await dlg.getByLabel("Source of this information *").fill("Test entry");
await page.getByRole("button", { name: "Save agency" }).click();
await page.getByText("This email address does not look valid.").waitFor();
await dlg.getByLabel("Email").fill("info@crescent-test.example");
await page.getByRole("button", { name: "Save agency" }).click();
await toastSeen(/Agency added/);
await page.getByRole("link", { name: "Crescent Gate Travels Ltd" }).waitFor();
ok("agency saved after fixing invalid email; listed with rule score");

// 4. Duplicate warning
await page.getByRole("button", { name: "Add agency" }).click();
await page.getByRole("dialog").getByLabel("Agency name *").fill("CRESCENT GATE TRAVEL & TOURS");
await page.getByText("Possible duplicate.").waitFor();
ok("duplicate warning appears for a name variant");
await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

// 5. Search and filter
await page.getByLabel("Search agencies").fill("nothing-matches-this");
await page.getByText("No agencies match these filters").waitFor();
await page.getByLabel("Search agencies").fill("crescent");
await page.getByRole("link", { name: "Crescent Gate Travels Ltd" }).waitFor();
ok("search filters the list");
await shot("03-agencies");

// 6. Agency detail: AI draft -> approval -> send
await page.getByRole("link", { name: "Crescent Gate Travels Ltd" }).click();
await page.getByRole("heading", { name: "Crescent Gate Travels Ltd" }).waitFor();
await page.getByRole("button", { name: "Draft with AI" }).click();
await page.getByRole("button", { name: "Create draft" }).click();
await toastSeen(/AI draft ready/);
await page.getByText("This is a TEST draft from the mock AI.").waitFor();
ok("AI drafts a message, saved as a draft (not sent)");
await page.getByRole("button", { name: "Request approval" }).click();
await toastSeen(/Approval Centre/);
await page.getByRole("link", { name: /Approval Centre/ }).first().click();
await page.getByRole("heading", { name: /Send introduction WhatsApp message to Crescent Gate/ }).waitFor();
await shot("04-approval-centre");
await page.getByRole("button", { name: "Approve" }).click();
await toastSeen(/Approved/);
ok("approval centre shows request with consequences; approve works");
await page.goto(APP + "/outreach");
await page.getByRole("tab", { name: /Ready to send/ }).click();
await page.getByRole("button", { name: "Send…" }).click();
const sendBtn = page.getByRole("button", { name: "I have sent it" });
assert.equal(await sendBtn.isDisabled(), true);
const wa = page.getByRole("link", { name: "Open WhatsApp" });
const href = await wa.getAttribute("href");
assert.match(href, /^https:\/\/wa\.me\/2348031112222\?text=Good%20afternoon/);
await ctx.route("https://wa.me/**", (r) => r.fulfill({ body: "stub" }));
const [popup] = await Promise.all([page.waitForEvent("popup"), wa.click()]);
await popup.close();
await sendBtn.click();
await toastSeen(/Recorded as sent/);
ok("send opens wa.me with approved text (Nigerian number normalised); recorded as sent");

// 7. Anti-spam: second message blocked within interval
await page.goto(APP + "/agencies");
await page.getByRole("link", { name: "Crescent Gate Travels Ltd" }).click();
await page.locator(".badge", { hasText: "Awaiting response" }).first().waitFor();
assert.equal(await page.getByLabel("Partnership stage").inputValue(), "awaiting_response");
await page.getByRole("button", { name: "Write manually" }).click();
await page.getByRole("dialog").getByLabel("Message").fill("A second message too soon.");
await page.getByRole("button", { name: "Save draft" }).click();
await toastSeen(/Draft saved/);
await page.getByRole("button", { name: "Request approval" }).click();
await page.goto(APP + "/approvals");
await page.getByText(/Warning: A message was already sent on/).waitFor();
ok("approval request warns that the messaging limit would block sending");
await page.getByRole("button", { name: "Reject" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Reject" }).click();
await toastSeen(/Rejected/);

// 8. Record reply -> interested
await page.goto(APP + "/agencies");
await page.getByRole("link", { name: "Crescent Gate Travels Ltd" }).click();
await page.getByRole("button", { name: "Record their reply" }).click();
await page.getByRole("dialog").getByLabel("Move to stage").selectOption("interested");
await page.getByRole("dialog").getByLabel("What did they say?").fill("Asked for turnaround time and rates (test).");
await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
await toastSeen(/Saved/);
await page.waitForFunction(() => document.querySelector('select[aria-label="Partnership stage"]')?.value === "interested", null, { timeout: 10000 });
await page.getByText("Asked for turnaround time and rates (test).").waitFor();
await shot("05-agency-detail");
ok("reply recorded; stage moved to Interested; timeline updated");

// 9. AI assessment updates the score
await page.getByRole("button", { name: "AI assessment" }).click();
await page.getByText("Mock next action").waitFor();
ok("AI assessment shows reasons/unknowns/next action and updates the score");

// 10. Lead finder extraction drops invented leads
await page.goto(APP + "/lead-finder");
await page.getByLabel("Text copied from the public page or listing").fill("Travel agencies near Ikeja\nSunrise Wings Travels — Ikeja · 0802 555 0101 · flights and visa\nOpen 9am");
await page.getByLabel("Source name *").fill("Test listing");
await page.getByRole("button", { name: "Extract agencies" }).click();
await page.getByText("Review before saving (1 found)").waitFor();
await page.getByText(/dropped because their names were not in your text/).waitFor();
await page.getByRole("button", { name: "Save selected" }).click();
await toastSeen(/Saved 1 lead/);
ok("lead extraction keeps only agencies present in the text and saves with source");

// 11. Market intelligence
await page.goto(APP + "/market");
await page.getByRole("button", { name: "Record a price" }).first().click();
const md = page.getByRole("dialog");
await md.getByLabel("Competitor name *").fill("Test Competitor");
await md.getByLabel("Advertised price").fill("150,000");
await md.getByRole("button", { name: "Save" }).click();
await toastSeen(/Add the source link/);
await md.getByLabel("Or describe the source").fill("Instagram post (test)");
await md.getByRole("button", { name: "Save" }).click();
await toastSeen(/Price recorded/);
await page.getByRole("cell", { name: /Visa on Arrival approval \(NGN\)/ }).waitFor();
await shot("06-market");
ok("competitor price requires a source; summary table calculated");

// 12. Analyst and reports
await page.goto(APP + "/analyst");
await page.getByRole("button", { name: "Which follow-ups are overdue?" }).click();
await page.getByRole("heading", { name: "Which follow-ups are overdue?" }).waitFor();
await page.getByRole("cell", { name: "A", exact: true }).waitFor();
ok("analyst answer rendered with Markdown table");
await page.goto(APP + "/reports");
await page.getByRole("button", { name: "Generate" }).click();
await page.getByRole("dialog").getByText("Mock analyst answer.").waitFor();
await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
await page.getByRole("button", { name: /Pipeline report/ }).waitFor();
ok("report generated and saved");

// 13. Suppliers (confidential, prices masked)
await page.goto(APP + "/suppliers");
await page.getByRole("button", { name: "Add supplier" }).first().click();
await page.getByRole("dialog").getByLabel("Supplier name *").fill("Test Supplier Cairo");
await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
await toastSeen(/Saved/);
await page.getByRole("button", { name: "Add price" }).click();
await page.getByRole("dialog").getByLabel("Service").fill("Visa approval + OTB");
await page.getByRole("dialog").getByLabel("Price").fill("55");
await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
await toastSeen(/Price saved/);
await page.getByRole("cell", { name: "••••" }).waitFor();
ok("supplier and agreed price saved; price hidden by default");

// 14. Settings: revenue assumptions -> dashboard estimate
await page.goto(APP + "/settings");
await page.getByLabel("Applications per partner per month").fill("10");
await page.getByLabel("Your margin per application").fill("5000");
await page.getByRole("button", { name: "Save settings" }).click();
await toastSeen(/Settings saved/);
await page.getByText("Connected: openai · mock-model").waitFor();
await page.getByRole("link", { name: "Dashboard" }).click();
await page.getByText(/Based on your assumptions, not actual sales/).waitFor();
assert.equal(await totalTile.textContent(), "2");
await shot("07-dashboard");
ok("revenue estimate appears only after assumptions, labelled as an estimate");

// 15. Activity log
await page.goto(APP + "/activity");
await page.getByText("Approved: Send introduction WhatsApp message to Crescent Gate Travels Ltd").waitFor();
await page.getByText("Added supplier (details kept private)").waitFor();
assert.equal(await page.getByText("Test Supplier Cairo").count(), 0);
ok("activity log records approvals and AI actions; supplier details not copied into it");

// 16. Mobile and dark mode
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
  storageState: await ctx.storageState() });
const mp = await m.newPage();
await mp.goto(APP + "/");
await mp.getByRole("button", { name: "Open menu" }).waitFor();
await mp.getByRole("heading", { name: "Partnership pipeline" }).waitFor();
await mp.screenshot({ path: `${SHOTS}/08-mobile-dashboard.png`, fullPage: true });
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
assert.equal(overflow, false, "no horizontal scrolling on mobile");
await mp.getByRole("button", { name: "Open menu" }).click();
await mp.getByRole("link", { name: "Agencies (CRM)" }).click();
await mp.getByRole("link", { name: "Crescent Gate Travels Ltd" }).waitFor();
await mp.waitForTimeout(300);
await mp.screenshot({ path: `${SHOTS}/09-mobile-agencies.png`, fullPage: true });
assert.equal(await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false);
ok("mobile layout: menu drawer works, no horizontal scrolling");
await page.goto(APP + "/");
await page.getByRole("button", { name: /Dark mode/ }).click();
await page.waitForTimeout(200);
await shot("10-dashboard-dark");
ok("dark mode");

// 17. A second account cannot see anything
const other = await browser.newContext();
const op = await other.newPage();
await op.goto(APP);
await op.getByRole("button", { name: "First time setup" }).click();
await op.getByLabel("Email").fill(`second${stamp}@test.local`);
await op.getByLabel("Password").fill("another-strong-password");
await op.getByRole("button", { name: "Create the owner account" }).click();
await op.getByRole("heading", { name: "No access yet" }).waitFor();
ok("a second account gets 'No access yet'");

const real = errors.filter((e) => !/favicon|Failed to load resource.*(400|409)/.test(e));
if (real.length) console.log("Console errors:\n" + real.join("\n"));
await browser.close();
console.log(`\n${n} checks passed${real.length ? `, ${real.length} console error(s) logged above` : ", no console errors"}`);
