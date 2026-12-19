# AL WASEEM GLOBAL SOLUTIONS — Website Delivery Guide

Stages 2–7: strategy, content, design, development, testing and handover.
Status: **built and tested on the development branch. Not yet published.** The live site is unchanged.

Contents
1. What was built
2. File structure
3. SEO preservation and improvement report
4. Testing results (functional, Lighthouse, devices)
5. How the HTML, CSS and JavaScript work
6. Deploying to GitHub Pages safely (and rolling back)
7. Google Search Console setup
8. Google Analytics 4 setup (optional, free)
9. Maintenance guide (common edits)
10. Image and font credits and licences
11. Future improvements (no rebuild needed)

---

## 1. What was built

A single-page website at the **same address** (`https://alwaseemcreations.github.io/al-waseem/`).

| Section | Anchor | Notes |
|---|---|---|
| Top bar: both phone numbers and email | — | Email is hidden on small phones (it still appears in the menu, contact section and footer) |
| Header: SVG logo, navigation, Call and WhatsApp buttons | — | Collapses to a hamburger menu below 1080 px |
| Hero with the **tabbed enquiry panel**: Flights · Egypt Visa · Study in Egypt · Hotels · Tours | `#hero`, panel `#guide` | Booking-style search panel; each tab is a short form that ends in WhatsApp |
| Fact strip | — | WhatsApp lines in both countries, all visa types, reservations and tickets, university applications |
| Services: five photo cards | `#services` | Each card jumps to its section |
| **Egypt Visa Services**: three categories (Visa on Arrival with OK to Board, Sticker Visa, Student Visa), each with requirements and a 4-step process | `#visa` | Buttons: **Request Price** and **Apply Now** on each; Student Visa also has **Admission Processing Enquiry** |
| **Flight Reservations & Tickets**: 8 popular-route cards, what we arrange, reservation vs ticket table | `#flights` | A route card fills in the flight search (e.g. Lagos (LOS) → Cairo (CAI)) |
| **Study in Egypt**: 4-step timeline and a **university explorer** (13 universities, search, Public / Al-Azhar / Private filter, official website links) | `#study` | "Enquire" on a university opens the study tab with that university filled in |
| **Egypt Student Travel Package** | `#student-package` (inside Study) | Inclusions list, separate admission-processing-fees panel, Request package price and Admission Processing Enquiry |
| **Egypt Tour Packages**: Standard, Premium, VIP | `#packages` | Cards come from the `PACKAGES` list; "Price on request" until a price is entered. Inline quote form with automatic length-of-stay and total-travellers calculation |
| **Hotels, Transfers & More**: flight quotes, hotels, airport pickup & transfers, travel consultation, sightseeing & excursions | `#tourism` (also `#hotels`, `#tours`) | Each has its own enquiry button and form |
| How It Works | `#how` | 4 steps |
| Why AL WASEEM | `#why` | 4 points, all verifiable. No statistics or reviews. |
| About | `#about` | |
| FAQ (7 questions, including the corrected OK to Board answer and a visa-price question) | `#faq` | Mirrored in FAQPage structured data |
| Contact: Nigeria, Egypt and email | `#contact` | Both numbers have WhatsApp and Call buttons |
| Footer: privacy notice and service terms | `#privacy`, `#terms` | Collapsible |
| WhatsApp chat widget | — | Floating button opens a small chat card with 7 topics and a Nigeria / Egypt line switch |
| Mobile action bar | — | On phones: Call · WhatsApp · Enquire, fixed at the bottom of the screen |

**Enquiry panel fields**

| Tab | Required | Optional / extras |
|---|---|---|
| Flights | departure city, destination, travel date, WhatsApp number | one way / return with return date, travellers (adults, children, infants) and cabin class, airport suggestions with IATA codes, swap button |
| Egypt Visa (quick price request) | full name, nationality, visa type, WhatsApp number | planned travel date; **student fields (university, admission status) appear only for Student visa** |
| Study in Egypt | full name, country, preferred course, WhatsApp number | level of study, preferred university |
| Hotels | city, check-in, check-out, WhatsApp number | guests, rooms, budget |
| Tours | experience, preferred date, WhatsApp number | travellers |

**Service forms** (open in a pop-up sheet that fills the screen on phones; defined in `FORMS` in the script)

| Form | Opened from | Main contents | Conditional fields |
|---|---|---|---|
| Visa on Arrival: Request Price | Visa → Visa on Arrival | name, nationality, WhatsApp, departure city, travel date, travellers | — |
| Visa on Arrival: Apply Now | Visa → Visa on Arrival | personal details, passport number / issue / expiry, departure city, arrival airport, travel and return dates, airline, flight number, purpose, hotel, travellers | airline and flight number only if the ticket is already booked |
| Sticker Visa: Request Price / Apply Now | Visa → Sticker Visa | as above, plus country of application, previous visit, documents already held, documents to arrange | — |
| Student Visa: Request Price / Apply Now | Visa → Student Visa | personal, passport, preferred university, course, level, admission status, academic session, travel | letter reference if admitted; "need admission processing?" if not yet admitted |
| Admission Processing Enquiry | Student Visa, Student Travel Package | qualification, first and second-choice university, course, level, session, other help needed | — |
| Student Travel Package: price | Student Travel Package | admission status, university, departure city, travel date, items to include | admission-fee note if not yet admitted |
| Airport Pickup & Transfers | Hotels, Transfers & More | airport, service, dates, times, flight number, hotel, passengers, luggage | arrival or departure fields depending on the service |
| Travel Consultation | Hotels, Transfers & More | topic, travel date, contact preference, question | university and course for "Studying in Egypt" |
| Tour package quote (on the page) | Tour Packages | name, nationality, WhatsApp, departure country and city, dates, **length of stay (automatic)**, adults, children, **total (automatic)**, package, accommodation, room, requests | children's ages if children > 0 |

**Passport details:** at your request the Apply Now forms now collect passport number, issue and expiry dates as text. They travel only inside the WhatsApp message the customer chooses to send; the site still stores nothing and takes no file uploads, and the privacy notice says so.

Every form blocks incomplete or invalid submissions (required fields, phone numbers, email, passport number format, flight number format, past/future dates, return after departure, passport valid beyond travel) and produces a WhatsApp message with a greeting, the request and labelled sections (*PERSONAL DETAILS*, *PASSPORT DETAILS*, …). No form takes payment.

**Enquiry flow:** customer fills in a tab of the enquiry panel → validation → a **"Review your enquiry"** dialog shows the exact message → the customer chooses the Nigeria or Egypt line → WhatsApp opens with the message pre-filled through the official `https://wa.me/<number>?text=` format. **Nothing is stored, sent or logged by the website.** There is no backend, database, login or cookie, and analytics stay off until you enable them.

---

## 2. File structure

```
al-waseem/
├── index.html               ← the whole website (HTML + embedded CSS + embedded JS)
├── favicon.svg              ← new: "A" monogram on forest green (same filename as before)
├── favicon-32x32.png        ← regenerated
├── apple-touch-icon.png     ← regenerated
├── sitemap.xml              ← fixed (valid XML, one URL)
├── robots.txt               ← fixed sitemap line (see SEO note)
├── _config.yml              ← new: stops GitHub Pages publishing project-docs/
├── assets/
│   ├── logo.svg             ← your logo, vectorised, forest green (13 KB)
│   ├── logo-white.svg       ← white version for dark backgrounds
│   ├── logo.png             ← raster logo used in structured data
│   ├── mark.svg             ← "A" monogram only
│   ├── og-image.jpg         ← 1200×630 social-share image
│   ├── fonts/               ← Outfit (headings) + Plus Jakarta Sans (text), self-hosted, 59 KB total
│   └── img/                 ← 7 photos × 2–3 sizes, WebP
└── project-docs/            ← reports, tests, Lighthouse results (NOT published)
```

Total page weight measured by Lighthouse on a phone: **463 KB** (before GitHub's compression), most of it photos. The old site loaded about 2.5 MB of images plus Font Awesome.

---

## 3. SEO preservation and improvement report

### 3.1 Preserved
| Item | Status |
|---|---|
| URL `https://alwaseemcreations.github.io/al-waseem/` | **Unchanged** |
| Canonical URL | Unchanged |
| Old section anchors `#hero #services #study #tourism #packages #how #why #about #contact` | **All still exist.** `#packages` now lands on Hotels & Tours. Tested by deep-linking. |
| Keywords: Study in Egypt, Al-Azhar, Cairo University, Ain Shams, American University in Cairo, Nile cruise, Luxor, Aswan, Hurghada, Pyramids | Kept in accurate copy |
| Favicon file names | Same names, new artwork |
| Google verification meta tag | Kept: **both** the original and the later version (see 3.3) |

### 3.2 Fixed or improved
| Before | After |
|---|---|
| Title "Al Waseem Global Solutions \| Study, Travel & Explore" (no service keywords) | **"Egypt Visa, Flights & Study in Egypt \| AL WASEEM Global Solutions"** (65 characters) |
| 199-character description that advertised translation and business registration | 153-character description covering the three main services |
| H1 "Study, Travel & Explore with Confidence" | H1 "Egypt Visa Assistance, Flight Reservations & Study in Egypt" |
| Visa and flights hidden inside a tab | Full, visible sections with their own H2 and H3 headings |
| Invalid sitemap (missing `<?`) with `#fragment` URLs | Valid sitemap, one canonical URL |
| `robots.txt` sitemap line `https://https://…` | Corrected |
| Organization schema with services not offered, a photo as logo and empty addresses | `TravelAgency` + `WebSite` + `FAQPage`, using only verified facts (name, slogan, email, both phones, areas served, five real services) |
| Images hot-linked from postimg.cc, about 2.5 MB, one possibly copied from a tour company | Licensed, self-hosted WebP images with `srcset`, width/height set and lazy loading |
| No Open Graph image design | Branded 1200×630 share image |
| Unverifiable claims ("hundreds of students", package inclusions) | Removed |

### 3.3 Important notes
- **Verification code:** commit `5c021cf` added a 43-character code. Commit `c376293` changed it to a 42-character version with four different characters (the HTML you uploaded has the 42-character version). Google ignores a tag that doesn't match, so both are kept and nothing breaks. **Check the exact code in Search Console**, then delete the wrong line (see section 9).
- **robots.txt:** crawlers only read `robots.txt` at the **root of the domain** (`alwaseemcreations.github.io/robots.txt`). A project site can't control that file, so submit the sitemap directly in Search Console (section 7). Crawling is allowed by default.
- **No ranking guarantee.** The site has little existing search presence, so expect weeks before Google reflects the new content.

---

## 4. Testing results

### 4.1 Automated functional tests: **185 / 185 passed**
Script: `project-docs/test-results/site-tests.js` (Playwright).

- **SEO:** title length, description length, canonical, one H1, JSON-LD parses, schema types, FAQ schema equals the visible FAQ
- **Anchors:** all 17 anchors exist (including every legacy anchor), every internal link resolves, no duplicate IDs
- **Images:** all have alt text and width/height, and all 10 load
- **Links:** every `wa.me` link uses a valid number and correct encoding, `tel:` and `mailto:` links are valid, `target=_blank` links use `rel=noopener`
- **Enquiry panel:** tabs switch with mouse and arrow keys, with correct `aria-selected` and roving focus
- **Forms:**
  - an empty visa form shows 4 errors and moves focus to the first field
  - invalid phone numbers, past dates, a return date before departure and a check-out before check-in are rejected
  - the review dialog appears and contains every filled field; empty optional fields are left out
  - the WhatsApp text survives encoding and decoding exactly, including `&` and `+`
  - "Edit details" closes without opening WhatsApp; "Open WhatsApp" is a normal link so pop-up blockers cannot stop it
  - the Egypt line selector works
  - all five tabs (flights, visa, study, hotels, tours) produce a correct message
- **Flight search:** airport suggestions appear, can be picked by keyboard or mouse, free text is still allowed, swap works, the travellers counter enforces at least 1 adult and no more infants than adults
- **Prefill:** a popular route, a visa type button and a university "Enquire" button each open the right tab with the right values
- **University explorer:** lists 13, filters by type and by search, shows an empty state
- **Service forms:** each of the 10 forms opens, blocks an empty submission, accepts a complete one, produces a message with greeting and section headings, encodes it exactly into the WhatsApp link, and "Edit details" returns to the filled-in form
- **Conditional fields:** student fields in the hero visa form, airline/flight number, admission questions, transfer arrival/departure fields, consultation study fields, admission-fee note, children's ages
- **Specific checks:** invalid passport number, invalid flight number, future date of birth and passport expiring before travel are rejected
- **Tour packages:** 3 packages with "Price on request", "Choose VIP" selects the package, 7-night stay calculated as "7 nights · 8 days", total travellers, return-before-departure rejected, full message content
- **FAQ:** the removed question appears nowhere; the new OK to Board answer is shown
- **Chat widget:** opens, has 6 topics on the Nigeria line, switches to the Egypt line, closes on Esc and returns focus
- **Privacy:** no localStorage, sessionStorage or cookies are created
- **Errors:** no console errors, no failed requests, no 4xx/5xx responses
- **Keyboard:** the skip link is the first Tab stop; the mobile menu opens, sets `aria-expanded`, closes on Esc and on link tap, and traps focus
- **Mobile:** touch targets are at least 44 px, inputs use a 16 px font (no iOS zoom), the bottom action bar replaces the floating button and its WhatsApp and Enquire buttons work, and the legacy `#packages` deep link works

### 4.2 Lighthouse (Lighthouse 13, local server)
| | Performance | Accessibility | Best Practices | SEO | LCP | CLS | Page weight |
|---|---|---|---|---|---|---|---|
| **Mobile** (slow 4G, mid-range phone) | **95** | **100** | **100** | **100** | 2.7 s | 0 | about 470 KB |
| **Desktop** | **100** | **100** | **100** | **100** | 0.6 s | 0 | 500 KB |

The full reports are `project-docs/test-results/lighthouse-*.html`. The only remaining suggestions are about caching and compression, and they come from the local test server. GitHub Pages applies gzip and caching automatically.

### 4.3 Devices and browsers
- **Tested** with the Chromium engine in Pixel 7 (Android), iPhone 13 (Safari user agent and viewport), 820 px tablet and 1440 px desktop profiles. There was no horizontal overflow and no layout errors.
- **Not tested on real Safari or Firefox engines** (they aren't available in this environment). The code uses only widely supported features: CSS grid, `<dialog>` (Safari 15.4+, Firefox 98+, Chrome 37+), `<details>` and WebP (all current browsers). Very old browsers without `<dialog>` go straight to WhatsApp. **Please open the preview on your own iPhone and Android phone before approving.**
- **Colour contrast:** all text meets WCAG AA (4.5:1 or higher).

---

## 5. How the HTML, CSS and JavaScript work

`index.html` is organised in labelled blocks. Search for the `=====` comment headings.

**`<head>`:** title and meta, the verification tags, Open Graph and Twitter tags, icons, a preload for the body font and hero image, and the JSON-LD structured data.

**CSS (inside `<style>`):**
1. *Design tokens:* all colours, fonts, radii and shadows live in `:root`. **Change the brand colours here only.**
2. *Base:* typography, buttons, focus styles, skip link.
3. *Header and navigation:* sticky header and mobile drawer.
4. *Hero and enquiry panel:* tabs, form grid, airport suggestions, travellers popover.
5. *Services:* photo cards.
6. *Visa:* visa-type switcher and checklists.
7. *Flights:* popular routes and the comparison table.
8. *Study:* timeline and university explorer.
9. *Hotels & Tours, How It Works, Why, FAQ, contact.*
10. *Footer, chat widget, mobile action bar, dialog, consent banner.*

Responsive breakpoints are at 1080, 960, 900, 860, 700, 600, 560 and 520 px. Reduced-motion preferences are respected.

**Icons:** an inline SVG sprite at the top of `<body>`. Use one with `<svg class="i"><use href="#i-phone"/></svg>`. The available names are: arrow-left-right, plane, graduation-cap, bed-double, stamp, landmark, ticket, phone, mail, map-pin, check, arrow-right, menu, x, shield-check, clock, file-text, message-circle, help-circle, calendar, lock, compass, sun-medium, globe, users, info, layers, whatsapp.

**JavaScript (bottom of the file):**
- **Data you can edit** (top of the script):
  - `CONFIG`: WhatsApp numbers, the default line and the GA4 ID.
  - `AIRPORTS`: `[code, city, country]` used for flight suggestions. Add a line to add an airport.
  - `ROUTES`: the popular-route cards, as pairs of airport codes.
  - `UNIS`: `[name, city, type, website]` for the university explorer. The type must be `Public`, `Al-Azhar` or `Private`.
  - `TOPICS`: the chat widget's topic buttons and their opening messages.
  - `PACKAGES`: the Standard / Premium / VIP cards: name, one-line description, inclusions and `price` (leave `""` for "Price on request").
  - `FORMS`: every service form. Each has a title, intro, the first line of the WhatsApp message (`ask`), button text and groups of fields. Add, remove or reorder fields here; the label you give a field is also its label in the WhatsApp message. The comment above `FORMS` lists the field options (optional, conditional `show`, date rules, formats).
- Drawer: open and close, Esc, focus trap, `aria-expanded`.
- `tabs()`: accessible tabs (arrow keys, Home, End) for the enquiry panel and the visa types.
- `openPanel()`: any element with `data-open="flight|visa|study|hotel|tour"` opens that tab and scrolls to it; `data-visa`, `data-uni`, `data-from` and `data-to` pre-fill fields.
- Airport combobox: ARIA combobox with keyboard support; free text is allowed for cities not in the list.
- `waUrl(line, text)`: builds `https://wa.me/<digits>?text=<encodeURIComponent(text)>`.
- Validation: required fields, phone numbers (8–15 digits, `+`, spaces, dashes and brackets allowed), dates of today or later, return after departure, check-out after check-in.
- Form submit: builds the message and shows the `<dialog>`. Its "Open WhatsApp" control is a normal link whose address updates with the chosen line, so pop-up blockers and in-app browsers cannot stop it.
- `track()`: sends GA4 events only if analytics is enabled and accepted. The events are `whatsapp_click`, `call_click`, `email_click`, `panel_tab`, `chat_open`, `form_start`, `form_submit_whatsapp` and `service_view`.

**Forms are plain HTML.** To add a field, copy a `<div class="fld">…</div>` block. The `name` attribute becomes the label in the WhatsApp message.

**FAQ:** when you edit a question in the HTML, edit the same text in the `FAQPage` block of the JSON-LD in `<head>`. They must match.

---

## 6. Deploying to GitHub Pages safely

The finished site is on branch **`claude/beautiful-euler-k4a4ib`**. GitHub Pages publishes from **`main`**.

> ⚠️ **Push status:** pushing this branch to GitHub was refused because Claude doesn't have write access. To fix this, connect GitHub at https://claude.ai/connect-github and install the Claude GitHub App on `alwaseemcreations/al-waseem`. Once that's done, the branch can be pushed and you can review it on GitHub.

**Option A: pull request (recommended, one-click rollback)**
1. When the branch is on GitHub, open the repository → **Pull requests → New pull request**.
2. Base: `main`. Compare: `claude/beautiful-euler-k4a4ib`. Review the files and click **Merge**.
3. Wait 1–3 minutes, then open https://alwaseemcreations.github.io/al-waseem/ and refresh (Ctrl+F5, or clear the cache on a phone).
4. **Rollback:** on the merged pull request, click **Revert** and then merge the revert. The previous site returns within minutes.

**Option B: manual upload in the browser**
1. First save a backup of the current `index.html`, `sitemap.xml` and `robots.txt` (download them from GitHub).
2. On GitHub, **Add file → Upload files**. Drag in `index.html`, `favicon.svg`, `favicon-32x32.png`, `apple-touch-icon.png`, `sitemap.xml`, `robots.txt`, `_config.yml` and the whole **`assets`** folder (keep the folder structure).
3. Commit to `main`.
4. **Rollback:** open the repository's commit history, then "Revert", or re-upload your backup files.

The `project-docs/` folder doesn't need to be uploaded. If it is, `_config.yml` keeps it off the public site.

**After publishing, check:** WhatsApp from a phone, both call buttons, the email link, and the social preview at https://www.opengraph.xyz (paste the URL).

---

## 7. Google Search Console

1. Go to https://search.google.com/search-console with the Google account that owns the property.
2. If a URL-prefix property `https://alwaseemcreations.github.io/al-waseem/` already exists, go to **Settings → Ownership verification** and confirm it shows *Verified*. If it doesn't, choose **HTML tag**, copy the `content="…"` value and send it to me, or replace the verification lines yourself (section 9).
3. If no property exists, use **Add property → URL prefix →** `https://alwaseemcreations.github.io/al-waseem/` → **HTML tag** method → put the tag in `<head>` → publish → click **Verify**.
4. **Sitemaps → enter `sitemap.xml` → Submit.**
5. **URL inspection →** paste the home page URL → **Request indexing**.
6. After 1–2 weeks, check **Performance** (searches and clicks) and **Pages** (indexing status).

---

## 8. Google Analytics 4 (free, optional)

1. Go to https://analytics.google.com → **Admin → Create → Property** (name: AL WASEEM Website, time zone: Africa/Lagos, currency: NGN).
2. **Data streams → Web →** URL `alwaseemcreations.github.io/al-waseem`. Copy the **Measurement ID** (`G-XXXXXXXXXX`).
3. In `index.html`, set `ga4Id: "G-XXXXXXXXXX"` in `CONFIG`.
4. Visitors then see a consent banner. Analytics only loads after they click **Accept**, and the privacy notice updates automatically.
5. In GA4, go to **Admin → Events** and mark `form_submit_whatsapp` and `whatsapp_click` as **Key events** (conversions).
6. Useful reports: **Reports → Acquisition** (traffic sources), **Engagement → Events** (WhatsApp clicks, forms, `service_view` by section).

Your account access is needed for this. No paid tools are involved.

---

## 9. Maintenance guide (common edits)

All edits can be done in the GitHub web editor: open the file → pencil icon → edit → **Commit changes**.

| Task | What to edit |
|---|---|
| Change a WhatsApp number | `CONFIG.whatsapp` in the script **and** the static `wa.me/...` links (search for `2348149945127` or `201279994345`) and the `tel:` links |
| Make the Egypt line the default | `CONFIG.defaultLine`: set it to `"eg"` |
| Add an airport, popular route or university | `AIRPORTS`, `ROUTES` or `UNIS` at the top of the script |
| Change package inclusions or add a confirmed price | `PACKAGES` in the script (e.g. `price: "From ₦1,500,000"`) |
| Add a question to a service form | Copy a line inside that form's `fields` in `FORMS`, e.g. `{ k: "Marital status", type: "select", opt: ["Single", "Married"] }` |
| Change the wording of a WhatsApp message | the form's `ask` line in `FORMS`; field labels are used as written |
| Fix the verification code | Delete the wrong `google-site-verification` line in `<head>` |
| Change brand colours | `:root` tokens at the top of `<style>` |
| Replace a photo with your own | Export your photo as WebP at **800×600** (and 480×360) for service images, or 1600×1000, 1024×768 and 640×800 for the hero. Use the same file names in `assets/img/` and update the `alt` text. Free tool: https://squoosh.app |
| Add an FAQ | Copy a `<details>` block in `#faq` **and** add the matching entry to the JSON-LD `FAQPage` |
| Change visa document checklists | The `vp-1` … `vp-4` panels in `#visa` |
| Update the sitemap date | Change `<lastmod>` in `sitemap.xml` after significant content changes |
| Enable analytics | Section 8 |

Avoid: renaming or removing the section IDs listed in 3.1, moving the site to another repository, or adding prices, statistics or reviews that aren't verified.

---

## 10. Image and font credits and licences
- **Photos:** Unsplash, under the Unsplash License (free for commercial use, no attribution required). They are placeholders, and the footer says so. Image IDs: hero `1572252009286-268acec5ca0a`, visa `1539650116574-8efeb43e2750`, flights `1436491865332-7a61a109cc05`, study `1541339907198-e08756dedf3f`, hotels `1566073771259-6a8506099945`, tours `1503177119275-0aa32b3a9368`, about `1556388158-158ea5ccacbd`. The photographers' names weren't recorded because Unsplash's pages couldn't be browsed from this environment.
- **Fonts:** Outfit and Plus Jakarta Sans, SIL Open Font License, self-hosted.
- **Prices:** none are shown, because none are confirmed. Every service uses Request Price or a quote form.
- **University links:** each university's own official website. Listing a university does not imply a partnership.
- **Icons:** Lucide (ISC licence). WhatsApp glyph from Simple Icons (CC0). The WhatsApp name and logo are trademarks of Meta and are used only to identify the chat channel.
- **Logo:** traced from your supplied PNG files.

---

## 11. Future improvements (no rebuild needed)
1. Replace the stock photos with real AL WASEEM photos (staff, office, students who have consented).
2. Add a dedicated `/egypt-visa-nigeria/` page (and possibly `/study-in-egypt/`) for stronger rankings. Link it from the main page and add it to the sitemap.
3. Arabic and French language versions (for Egyptian and Francophone West African audiences).
4. A Google Business Profile, once an address or service area is confirmed. This is free and helps local search.
5. Show the company registration number (CAC / Egyptian commercial registry) once it's confirmed.
6. A custom domain (e.g. `alwaseemglobal.com`, about ₦15,000–25,000 a year). **Only with your approval**, and with redirects planned to protect SEO.
7. Real customer feedback, **only** through a verifiable channel such as Google reviews, and only after it exists.
8. A WhatsApp Business catalogue and quick replies that match the form message formats.
9. Seasonal notices (for example, university application windows), added as a small banner.
