# AL WASEEM GLOBAL SOLUTIONS — Phase 1 & 2 Report
### Existing Website Audit · Competitor Research · Recommended Plan

Prepared: 19 December 2026 · Status: **for review, nothing on the live site has been changed**

> These project documents are on the development branch `claude/beautiful-euler-k4a4ib` only. They are **not** published on the live site. (GitHub Pages publishes from `main`, so do not merge the `project-docs/` folder into `main`; the final deployment instructions will exclude it.)

---

## 0. How this research was done

| Source | Access | Method |
|---|---|---|
| GitHub repository `alwaseemcreations/al-waseem` | ✅ Full | Read all files and the complete commit history (21 commits, June–July 2026) |
| Live site https://alwaseemcreations.github.io/al-waseem/ | ✅ | Downloaded and rendered in headless Chromium (Pixel 7 profile). **The live file is byte-for-byte identical to `index.html` in `main`** |
| Asedeeq Travels | ✅ | Home page, visa list, flights page, contact page rendered and analysed |
| Flydestinations | ✅ | Home page, Egypt OK-To-Board page, study-abroad page rendered and analysed |
| Wakanow | ✅ | Home page and visa page rendered and analysed |
| **Revie (hellorevie.com)** | ❌ **Blocked** | The site sits behind a Cloudflare "verify you are human" challenge that rejects automated browsers. Web search also returned nothing useful. See §6 for what I need. |
| Official: Egypt e-Visa portal (visa2egypt.gov.eg, Ministry of Interior) | ✅ | Home page read |
| Official: Study in Egypt (admission.study-in-egypt.gov.eg, Ministry of Higher Education) | ✅ | Portal read |
| Google Search Console / Analytics | ❌ | Requires your Google account. See §6. |

---

## 1. Existing website audit

### 1.1 Snapshot

| Item | Finding |
|---|---|
| Structure | Single page, `index.html` (60 KB), plus `favicon.svg`, two PNG icons, `robots.txt`, `sitemap.xml` |
| Hosting | GitHub Pages, served from `main`, public repository |
| Title | `Al Waseem Global Solutions | Study, Travel & Explore` (52 characters) |
| Meta description | 199 characters, so it gets cut off in Google. It also advertises **Translation Services and Business Registration, which appear nowhere on the page** |
| H1 | "Study, Travel & Explore with Confidence". It contains no service or location keyword. |
| H2s | Our Services · Study in Egypt · Explore Egypt · Why Choose… · How It Works · Featured Packages · About… · Start Your Enquiry Today |
| Section anchors (indexed/linked) | `#hero` `#services` `#study` `#tourism` `#why` `#how` `#packages` `#about` `#contact` |
| Contact details found | Nigeria +234 814 994 5127 (call and WhatsApp) · Egypt +20 127 999 4345 (call only) · **No email address anywhere** · No physical address |
| WhatsApp | 37 `wa.me` links, all to the Nigerian number. Messages are pre-filled, but none collect any customer details. |
| Forms | None |
| JavaScript | Hamburger menu, services tabs, navbar shadow, scroll-reveal |
| Images | 15 distinct images hot-linked from **postimg.cc** (a free third-party image host): about **2.5 MB** in total, no width/height attributes, unoptimised JPEGs of up to 350 KB each |
| Icons | Full Font Awesome 6.0.0 CSS from cdnjs, **render-blocking**, used for 74 icons |
| Fonts | System Georgia/Arial (fast, but looks generic) |
| Analytics | None |
| Branding asset | A logo banner (1280×256) exists, with a green "A" monogram, a wordmark and an airliner. **This logo is not used in the navigation, structured data or social preview.** |

### 1.2 What is working (keep)
- **The URL and single-page architecture.** It is simple, fast to host and free.
- **The section anchors** `#study`, `#tourism`, `#about`, `#contact` (listed in the sitemap) and `#services`, `#packages`, `#how`, `#why`, `#hero`. All of them will be preserved.
- **WhatsApp-first enquiry model**, phone `tel:` links and the floating WhatsApp button. These match how competitors and customers actually work.
- **Green and gold identity** and the logo monogram.
- **Canonical URL** is correct: `https://alwaseemcreations.github.io/al-waseem/`.
- **Favicons** (SVG, 32 px and 180 px Apple icons) are present and correct.
- **Responsive grid** that collapses to one column on mobile, and a sticky navigation bar.
- **Useful search-relevant content:** "Study in Egypt", the Al-Azhar, Ain Shams, Cairo University and AUC names, Nile cruise, Luxor, Hurghada, Pyramids. These keywords should be kept, but rewritten accurately.

### 1.3 Critical defects (fix during the rebuild)

| # | Problem | Impact |
|---|---|---|
| C1 | **Google verification code was corrupted.** Commit `5c021cf` (22 June) added a 43-character code. Commit `c376293` (23 June, "Fix HTML structure…") replaced it with a **42-character version in which four characters differ**. | If Search Console was verified with the meta-tag method, verification is probably now failing. **I need the exact code from your Search Console.** |
| C2 | **`sitemap.xml` is invalid XML.** The first line reads `xml version="1.0"…?>` and is missing the opening `<?`. | Search Console will reject the sitemap. |
| C3 | **The sitemap lists `#fragment` URLs.** Google treats `/#study` as the same page as `/`. | Duplicate, meaningless entries. One URL is correct. |
| C4 | **`robots.txt` sitemap line reads `https://https://…`**. Also, crawlers only read `robots.txt` at the **domain root** (`alwaseemcreations.github.io/robots.txt`). That file returns 404, so the copy inside `/al-waseem/` is never read. | Harmless (crawling is allowed by default), but the sitemap is not discovered through robots. The fix is to submit the sitemap directly in Search Console. |
| C5 | **Unsupported or unverifiable claims:** "Hundreds of students and travellers have trusted us", "Trusted Since Day One", "genuine relationships in-country", "based across Nigeria and Egypt", "seven days a week", "Free Consultation… at no charge", "Competitive flight bookings… business class", "End-to-end visa application support for Egypt **and other destinations**", and package inclusions such as "all meals aboard" and "Abu Simbel". | Breaches your accuracy rules and creates consumer-protection risk. |
| C6 | **University content implies more than assistance.** "Full admission processing", "manages your admission process", "follow-up communication with the university on your behalf", and university cards that read like partnerships. | Could imply an affiliation that has not been confirmed. |
| C7 | **Image copyright risk.** At least one image is named `Hurghada-Marina-Egypt-Tours-Portal.jpg`, which suggests it was taken from another tour company's website. University photos come from unknown sources. All images are hosted on postimg.cc, which you don't control. | Copyright complaints, broken images if postimg removes them, and slow loading. |
| C8 | **Metadata and structured data advertise services that are not offered** (Translation, Business Registration, Travel Consultation). The `Organization.logo` is a landscape photo rather than the logo, and `address` entries contain only country codes. | Mismatch signals, possible loss of rich-result eligibility. |
| C9 | **The Egypt visa offer for Nigerians is not explained at all.** The page says "visa assistance". Competitors rank for "Egypt OK-To-Board for Nigerians" (see §3). | This is the biggest SEO and commercial gap. |

### 1.4 Should be improved
- **Flights** are described as "Flight Ticket Booking", and nothing distinguishes a *reservation/itinerary* from a *paid, ticketed booking*.
- **Weak equal-prominence structure:** visa and flights are buried in a second tab ("Travel & Tourism") that is hidden until clicked. **Content inside inactive tabs carries less SEO and accessibility weight.** Study is repeated three times (services tab, Study section, Packages).
- **Duplicate card:** "Cairo University" appears twice, once with a "Guidance" description.
- **Accessibility:** gold `#D4AF37` eyebrow text on white has a contrast of **2.1:1** (WCAG requires 4.5:1). White on WhatsApp green `#25D366` is **1.98:1**. The hamburger has no `aria-expanded`. The mobile menu doesn't trap focus or close on Esc. The floating buttons have no accessible names because their tooltip text is hidden. The scroll-reveal script hides cards with `opacity:0` until JavaScript runs.
- **Performance:** render-blocking Font Awesome, no image dimensions (layout shift), oversized JPEGs, and the banner image loaded above the navigation bar.
- **H1 and title** don't mention Egypt visa, flights or Nigeria.
- **Footer** shows "© 2025", which is out of date.
- **No privacy note, no service terms and no disclaimers**, which competitors have.
- **The Egypt number is call-only.** Whether it is also on WhatsApp needs confirmation.

### 1.5 Should be removed
- Fake-sounding or unverified statistics and trust lines (C5). The previously removed "stats" sections should stay removed.
- "Featured Packages" with invented inclusions. The `#packages` **anchor** will be kept and pointed at the new tourism/packages block, so old links still work.
- Translation, Business Registration and Travel Consultation from the metadata, unless you confirm them.
- Unlicensed or third-party images.
- Font Awesome (to be replaced with a small set of inline SVG icons).

### 1.6 Missing
- Enquiry forms (visa, flights, study) that prepare a WhatsApp message
- Egypt visa explainer for Nigerians: OK-To-Board / visa on arrival, sticker visa, student visa
- Flight reservation vs ticket explanation
- Study-in-Egypt process tied to the **official Study in Egypt portal**
- FAQ section (also eligible for FAQ structured data)
- Disclaimers ("We are not an embassy, university or airline")
- Privacy note
- Email address
- Logo in the header
- Open Graph share image designed for the brand (1200×630)
- Analytics and click tracking
- Valid sitemap

### 1.7 What could damage existing SEO if handled badly
1. **Changing the URL or moving to a new repository or domain.** Do not do this. The rebuild stays at `/al-waseem/index.html`.
2. **Removing anchors** that are already in the sitemap or used in shared links (`#study`, `#tourism`, `#about`, `#contact`, `#services`, `#packages`, `#how`, `#why`, `#hero`). All will be kept as real section IDs or aliases.
3. **Losing the keywords** "Study in Egypt", Al-Azhar, Cairo University, Ain Shams, AUC, Nile cruise, Luxor, Hurghada, Pyramids. They will be kept in accurate copy.
4. **Removing or breaking the verification meta tag.** It will be kept and corrected with the exact code from Search Console.
5. **Moving content into hidden tabs, accordions or JavaScript-only rendering.** Primary content will stay in the HTML and be visible by default.
6. **Adding many thin extra pages.** This is not needed. One strong page is the right choice at this stage.

**Indexing reality check:** a web search for "Al Waseem Global Solutions" found **no result for this site** (only unrelated Doha companies with similar names). The site therefore appears to have **little or no established ranking yet**. That lowers the risk of the rebuild, but the URL and anchors should still be protected, and only Search Console can confirm the real figures.

---

## 2. Official-source findings (what the site may and may not say)

| Topic | Official source | Finding | Website treatment |
|---|---|---|---|
| Egypt e-Visa | visa2egypt.gov.eg (Ministry of Interior) | The official portal exists. Applications must be created **at least 7 days before departure**. Eligibility depends on nationality. Third-party sources consistently say **Nigerian passports are not eligible for the e-Visa**, but I could not read the nationality list without starting an application. | Link to the official portal. Never call AL WASEEM "the e-Visa portal". Don't state Nigerian e-Visa eligibility as fact. |
| Egypt OK-To-Board (OKTB) / visa on arrival for Nigerians | **No official Egyptian page found.** Competitors describe OKTB as an **airline pre-clearance** (EgyptAir / Ethiopian), followed by a visa fee paid on arrival. | Real and widely used, but **not officially documented online**. | Describe it carefully: "Where airline pre-clearance (OK-To-Board) applies, we help prepare and submit…". Requires **your confirmation** that AL WASEEM offers it and how. |
| Sticker (embassy) visa | Embassy of Egypt, Abuja; Consulate General, Lagos | Standard route for Nigerian passport holders. Fees and processing times vary, and sources contradict each other. | "Document preparation and guidance". No fees or timelines. |
| Student visa / residence | Linked to university admission | Requires admission first. Residence is handled in Egypt. | Explain the order: admission → visa → arrival. |
| University admission | **admission.study-in-egypt.gov.eg** (Ministry of Higher Education "Study in Egypt"). The portal lists 131 universities. University notices (e.g. Ain Shams, Alexandria, Mansoura) direct international applicants to apply through this portal. Contact: info@study-in-egypt.gov.eg, hotline 19064. | Make the official portal the centre of the study explainer: "We help you prepare and submit your application through the official portal". |
| Al-Azhar | Has its own admission arrangements for foreign students (exact route to be verified on Al-Azhar's official site before publication). | Mention as an option with "subject to the university's own requirements". |
| AUC | Private university with its own application process (to be verified on aucegypt.edu). | Same treatment. |

Every visa or university statement on the new site will carry a short note: *"Requirements and decisions are made by the Egyptian authorities, airlines and universities. AL WASEEM provides assistance only."*

---

## 3. Competitor comparison

| | **Asedeeq Travels** | **Flydestinations** | **Wakanow** | **Revie** |
|---|---|---|---|---|
| Type | Lagos visa agency (WordPress) | Lagos visa and study agency (WordPress) | Large online travel agency (app plus booking engine) | ❌ Not reachable |
| Home H1 | "Need A Visa For Next Trip?" | "Get Your Visa. Approved. Not Refused." | "One shop, Multiple deals" | — |
| Title / SEO | "Nigerians Trusted Online Visa Agent": keyword-led | "Visa Agency in Nigeria for Visas, Study Abroad & PR": strong keyword targeting, one page per country | Brand-led, strong schema (`TravelAgency`, `WebSite`) | — |
| Architecture | Multi-page: Visa · Flights · Hotels · Tours · About · Contact · Blog | Very deep mega-menu (40+ links, a page per visa) | Product tabs: Flights · Hotels · Packages · Tours · Visa | — |
| Egypt | "Egypt Visa (okay to board)", **₦200,000**, "3 days processing" | Dedicated **Egypt OK-To-Board** page, **₦190,000**, "94% approval rate", "same day / next day" | Generic visa checker | — |
| Lead capture | WhatsApp everywhere with pre-filled text. Contact form (name, email, phone, service, message). | WhatsApp with **page-specific pre-filled text**, "Fill form for quote" | Search widgets, account and payment | — |
| Trust signals | Street address, email, Google review link, **displayed 4.9★ reviews**, "1,000+ happy travelers", "170+ airline partners", "Best Price Guarantee" | Google 4.9★, video reviews, "500+ visas", "94% approval", Ltd company name in refund policy | "IATA certified", "2M+ travellers", "95% approval rate" | — |
| Visa disclaimer | Weak | Good: **"Airline Pre-Clearance, Not an Embassy Visa"** | Basic | — |
| Mobile performance (headless, Pixel 7) | ~3.0 MB, 55 requests | ~3.0–4.1 MB, 108 requests, Facebook, HubSpot, YouTube and Ahrefs trackers | ~3.2 MB, 169 requests | — |
| Weaknesses | Many unverifiable numbers ("500+ destinations", "Best Price Guarantee"), indicative fares that become outdated, emoji-heavy copy | Aggressive "Approved. Not Refused." promise, approval-rate statistics, cluttered mega-menu, very heavy pages | Heavy and app-pushing. Visa is self-serve and impersonal. No WhatsApp. Generic for Egypt. | — |

### 3.1 What AL WASEEM should learn and adopt
1. **From Flydestinations:** explain **OK-To-Board in plain language**, with a heading in the form "What it is / what it is not". This is also the best long-tail keyword ("Egypt OK to board Nigeria"). Use **service-specific pre-filled WhatsApp messages** and set clear expectations about the steps.
2. **From Asedeeq:** **show contact details prominently** (phone, email, WhatsApp in the header and footer). Use a **simple 4-step process**, keyword-led page titles and a visible list of services.
3. **From Wakanow:** clean **product-style navigation** (Visa · Flights · Study as equal tabs or tiles), **eVisa vs sticker visa explained side by side**, strong structured data and a restrained, corporate visual system.
4. **Everyone:** WhatsApp is the main sales channel in Nigeria, and the new design should lean into it.

### 3.2 What AL WASEEM should NOT copy
- Approval-rate percentages, "Approved. Not Refused.", "Best Price Guarantee", customer-count claims, or star ratings shown without a verifiable link (your rules forbid these, and they carry legal risk).
- Published visa prices and processing times (they go out of date quickly and are not confirmed).
- Indicative airfares ("London from ₦1,380,000").
- Mega-menus, blogs and dozens of thin pages.
- Heavy tracking scripts and multi-megabyte pages.
- Any text, imagery or layout from these sites.

### 3.3 How AL WASEEM can stand out
1. **The Nigeria ⇄ Egypt specialist.** Competitors are generalists covering 20+ countries. AL WASEEM can be *the* focused bridge between Nigeria and Egypt, with a presence in both countries (if confirmed). This fits the tagline **"Your Bridge to Global Connections"**.
2. **Honesty as the trust signal.** Clear limits ("we are not an embassy"), a transparent process, privacy-respecting forms (no passport uploads) and no inflated numbers. This is rare in this market and credible.
3. **Study-in-Egypt depth.** None of the Nigerian visa agencies reviewed covers studying in Egypt (Flydestinations covers the UK, Canada, Ireland and USA only). This is an open niche: **study in Egypt for Nigerian students** combined with the student visa and the flight.
4. **Speed and quality.** A page around 300–400 KB that loads fast on Nigerian mobile networks, against competitors at about 3 MB.

---

## 4. Keyword research (starting set)

Based on competitor targeting, search suggestions and the existing site's content. Volumes need confirming in Search Console after launch, and no ranking is guaranteed.

| Cluster | Primary target phrases | Placement |
|---|---|---|
| Egypt visa (Nigeria) | Egypt visa for Nigerians · Egypt visa assistance in Nigeria · Egypt OK to board · Egypt visa on arrival Nigerians · Egypt student visa · Egypt sticker visa Abuja | Title, H1 support line, H2 "Egypt Visa Assistance", FAQ |
| Flights | flight reservation Nigeria · flight booking Lagos to Cairo · Abuja to Cairo flights · international flight reservation · domestic flights Nigeria | H2 "Flight Reservations", FAQ |
| Study | study in Egypt for Nigerian students · Egypt university admission · Al-Azhar admission for Nigerians · Cairo University international students · Study in Egypt portal | H2 "Study in Egypt", university list (retained keywords) |
| Secondary | hotel reservations Cairo · Egypt tours from Nigeria · Nile cruise · Luxor · Hurghada · Pyramids tour | H2 "Hotels" / "Egypt Tours" |
| Brand | AL WASEEM Global Solutions · Al Waseem Nigeria Egypt | Title, logo alt, Organization schema |

**Proposed title (58 characters):** `Egypt Visa, Flights & Study in Egypt | AL WASEEM Global Solutions`. This might be shortened to `Egypt Visa Assistance, Flights & Study in Egypt | AL WASEEM` depending on how it renders.
**Proposed meta description (about 150 characters):** Egypt visa assistance, flight reservations and Study in Egypt admission support for Nigerians. Quick WhatsApp enquiries. Serving Nigeria & Egypt.

---

## 5. Recommended plan

### 5.1 Architecture: one high-quality page (recommended)
A single `index.html` keeps the URL and all anchors, matches your preference, and suits a three-service business. Each main service gets a **full, visible section** that is substantial enough to rank on its own (unlike tabs). No extra pages are needed now. If you later want stronger rankings for "Egypt visa for Nigerians", a separate `/egypt-visa/` page can be added without rebuilding (listed as a future improvement).

### 5.2 Page structure (top to bottom)

| # | Section | Anchor(s) | Purpose |
|---|---|---|---|
| 1 | Header: logo, nav (Visa · Flights · Study · Hotels & Tours · About · FAQ · Contact), WhatsApp button | — | Brand and navigation |
| 2 | **Hero**: H1 "Egypt Visa Assistance, Flight Reservations & Study in Egypt", tagline, 3 equal service tiles, WhatsApp CTA | `#hero` | Equal prominence for the 3 services immediately |
| 3 | Services overview (3 primary + 2 secondary) | `#services` | Preserved anchor |
| 4 | **Egypt Visa Assistance**: categories (tourist, OKTB / visa-on-arrival guidance, sticker, student), what we do / what authorities decide, **form → WhatsApp** | `#visa` (new) | Primary 1 |
| 5 | **Flight Reservations**: domestic and international, reservation vs paid ticket explained, **form → WhatsApp** | `#flights` (new) | Primary 2 |
| 6 | **Study in Egypt**: official portal, process steps, universities you can apply to (factual, no partnerships), **form → WhatsApp** | `#study` (kept) | Primary 3 |
| 7 | Hotels & Egypt Tours: concise cards with WhatsApp enquiry buttons, no prices or inclusions | `#tourism` (kept), `#packages` (kept as alias) | Secondary |
| 8 | How it works (4 steps) | `#how` (kept) | Clear expectations |
| 9 | Why AL WASEEM (only verifiable statements) | `#why` (kept) | Credibility |
| 10 | Interactive enquiry guide ("What do you need?" → routes to the right form) | `#guide` | Conversion |
| 11 | About | `#about` (kept) | Company introduction |
| 12 | FAQ (8–10 concise questions) | `#faq` | SEO and objections |
| 13 | Contact (WhatsApp, phone NG/EG, email) | `#contact` (kept) | — |
| 14 | Footer: services, disclaimer, privacy note, terms summary | `#privacy`, `#terms` | Compliance |
| — | Floating WhatsApp button and enquiry confirmation dialog | — | — |

### 5.3 WhatsApp enquiry design
- Short forms with only the fields you specified. Native validation plus friendly error messages. A Nigerian/Egyptian phone number format hint.
- On submit, a **confirmation dialog shows the exact message** → "Open WhatsApp" → `https://wa.me/<number>?text=<encodeURIComponent(message)>`.
- Nothing is stored, sent or logged. There is no backend and no cookies other than analytics (if you approve analytics).
- The number per service is configurable in one JavaScript object (e.g. visa → Nigeria line, study → Egypt line, if you want that).

### 5.4 Design direction
- Forest Green `#0B5D3B` primary, emerald accent, white and ivory surfaces, **soft gold used sparingly** (dividers and small labels, only where contrast passes).
- Typography: a refined serif for headings with a clean sans-serif for body text, self-hosted in subset WOFF2 files or system fallbacks, around 40–60 KB in total.
- The existing **"A" monogram logo** recreated as crisp SVG (needs your approval, or an original high-resolution file from you).
- Photography: licensed free stock (Unsplash or Pexels licence) for Cairo, the Pyramids, aviation and a university campus, compressed to WebP of about 60–120 KB each, stored **in the repository** (no hot-linking). The page will be built so your own photos can be swapped in by replacing files.
- No testimonials, statistics, badges or ratings.

### 5.5 Technical approach
- `index.html` with embedded CSS and JavaScript, plus an `assets/` folder for images, the logo and fonts. Vanilla JavaScript, **zero frameworks and zero libraries**.
- Target page weight: **under 500 KB** on first load. Target Lighthouse score: 95+ in all four categories, with honest results reported.
- SEO: corrected title and meta, one H1, logical H2/H3 structure, alt text, canonical, Open Graph and Twitter cards with a 1200×630 brand image, JSON-LD (`TravelAgency` / `Organization`, `WebSite`, `FAQPage`, `Service` items) with **only verified fields**, a valid one-URL sitemap, a cleaned robots.txt, and the verification meta tag with the correct code.
- Analytics: Google Analytics 4 (free) with events `whatsapp_click`, `form_start`, `form_submit_whatsapp`, `call_click`, `email_click`, `service_view`. It loads only after you supply the measurement ID. A lightweight consent notice will be added if you want one.
- Testing: Playwright across mobile (Android and iPhone profiles), tablet and desktop. Link, form and encoding tests. Lighthouse. Structured-data validation.
- Deployment: developed on the branch. **The live site is replaced only after your explicit approval**, by merging into `main`, with a one-step rollback.

---

## 6. What I need from you (essential items only)

**A. Access and verification**
1. **Search Console verification code:** open Search Console → Settings → Ownership verification → HTML tag, and paste the `content="…"` value. The current code appears to have been mistyped (see C1). If you haven't set up Search Console, say so and I'll include setup steps.
2. **Revie:** if you want it included, send screenshots of its home page and the visa/flight pages, or confirm it can be dropped. (Asedeeq, Flydestinations and Wakanow are complete.)
3. **GA4 measurement ID** (`G-XXXXXXX`), if you want analytics. It's free, and I'll give you the setup steps.

**B. Business facts to confirm** (nothing is published until confirmed)
1. Phone numbers: are **+234 814 994 5127** and **+20 127 999 4345** both correct? Which one(s) are on **WhatsApp**? Should enquiries be routed per service?
2. **Business email address.** None exists on the current site.
3. Egypt visa: which of these do you **actually provide**: OK-To-Board / visa-on-arrival processing, embassy sticker-visa document preparation, student visa support? For Nigerians only, or other nationalities too?
4. Flights: do you issue **paid tickets**, or only reservations/itineraries? Domestic Nigerian flights as well?
5. Study: which universities have you actually assisted students with? Is the first consultation free (the current site says so)?
6. Do you have offices or staff physically in Nigeria and/or Egypt? Which city or cities (shown as city only, no street address)?
7. Translation services and business registration are in the current metadata. Should they be dropped? (My recommendation is yes, unless they are operational.)
8. Is the business registered (CAC in Nigeria / commercial registry in Egypt)? This is shown only if you want it shown and can provide the number.
9. Do you have an original, high-resolution logo file? If not, I'll redraw the existing monogram as SVG.

Anything you don't answer will be written conservatively and kept in the confirmation list.

---

### Sources
- Official: [Egypt e-Visa Portal (Ministry of Interior)](https://visa2egypt.gov.eg/eVisa/) · [Study in Egypt admission portal (Ministry of Higher Education)](https://admission.study-in-egypt.gov.eg/)
- Competitors: [Asedeeq Travels](https://asedeeqtravels.com/) · [Flydestinations](https://www.flydestinations.com.ng/) · [Flydestinations Egypt OK-To-Board](https://www.flydestinations.com.ng/visa-requirement/egypt-visit-visa-requirements/) · [Wakanow](https://www.wakanow.com/) · [Wakanow Visa](https://www.wakanow.com/visa)
- Secondary (used only to identify conflicting claims, not as fact): [Visaja – Egypt visa for Nigerians](https://ng.visaja.com/blog/egypt-visa-2026-nigerians) · [Embassies.net](https://embassies.net/egypt-visa-for-nigeria-citizens) · [GOV.UK Nigeria entry requirements](https://www.gov.uk/foreign-travel-advice/nigeria/entry-requirements) · [Ahram Online – foreign enrolment](https://english.ahram.org.eg/NewsContentP/1/513937/Egypt/Egypt-reports-a--surge-in-foreign-enrolments-in-Eg.aspx) · [EgyptToday – Study in Egypt platform](https://www.egypttoday.com/Article/1/145566/%E2%80%9CStudy-in-Egypt%E2%80%9D-platform-aims-to-make-Egyptian-universities-easier)
