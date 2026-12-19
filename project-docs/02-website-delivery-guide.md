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
| Header: SVG logo, navigation, Call and WhatsApp buttons | — | Collapses to a hamburger menu below 1060 px |
| Hero: tagline, H1, call to action, independence notice | `#hero` | Cairo skyline image, about 39 KB on phones |
| Three **equal** primary service tiles | — | Visa · Flights · Study |
| Services overview | `#services` | Lists all 5 services |
| **Egypt Visa Assistance**: 4 categories, what we do / cannot do, official-source notice, **form** | `#visa` | Form: full name, nationality, WhatsApp number, visa type |
| **Flight Reservations & Tickets**: domestic and international, reservation vs ticket table, **form** | `#flights` | Form: departure city, destination, travel date, WhatsApp number |
| **Study in Egypt**: 4-step process, official portal link, universities, non-affiliation notice, **form** | `#study` | Form: full name, country, WhatsApp number, preferred course |
| Hotels & Tours (secondary) | `#tourism` (also `#packages`, `#hotels`, `#tours`) | WhatsApp enquiry buttons only. No prices or inclusions. |
| How It Works | `#how` | 4 steps |
| Why AL WASEEM | `#why` | 6 points, all verifiable. No statistics or reviews. |
| Interactive enquiry guide | `#guide` | Routes the visitor to the right form |
| About | `#about` | Includes the "not an embassy, government authority, university or airline" statement |
| FAQ (9 questions) | `#faq` | Mirrored in FAQPage structured data |
| Contact: Nigeria, Egypt and email | `#contact` | Both numbers have WhatsApp and Call buttons |
| Footer: privacy notice and service terms | `#privacy`, `#terms` | Collapsible |
| Floating WhatsApp button and enquiry confirmation dialog | — | The dialog lets the customer choose the Nigeria or Egypt line |

**Enquiry flow:** customer fills in a form → validation → a **"Review your enquiry"** dialog shows the exact message → the customer chooses the Nigeria or Egypt line → WhatsApp opens with the message pre-filled through the official `https://wa.me/<number>?text=` format. **Nothing is stored, sent or logged by the website.** There is no backend, database, login or cookie, and analytics stay off until you enable them.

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
│   ├── fonts/               ← Plus Jakarta Sans + Fraunces (self-hosted, 62 KB total)
│   └── img/                 ← 7 photos × 2–3 sizes, WebP
└── project-docs/            ← reports, tests, Lighthouse results (NOT published)
```

Total first load on a phone: **283 KB** (before GitHub's compression). The old site loaded about 2.5 MB of images plus Font Awesome.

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

### 4.1 Automated functional tests: **66 / 66 passed**
Script: `project-docs/test-results/site-tests.js` (Playwright).

- **SEO:** title length, description length, canonical, one H1, JSON-LD parses, schema types, FAQ schema equals the visible FAQ
- **Anchors:** all 17 anchors exist (including every legacy anchor), every internal link resolves, no duplicate IDs
- **Images:** all have alt text and width/height, and all 10 load
- **Links:** every `wa.me` link uses a valid number and correct encoding, `tel:` and `mailto:` links are valid, `target=_blank` links use `rel=noopener`
- **Forms:**
  - an empty form shows 4 errors and moves focus to the first field
  - invalid phone numbers and past travel dates are rejected
  - the confirmation dialog appears and contains every field
  - the WhatsApp text survives encoding and decoding exactly, including `&` and `+`
  - "Edit details" closes without opening WhatsApp, "Open WhatsApp" is a normal link so pop-up blockers cannot stop it
  - the Egypt line selector works
  - the flight date is formatted as "8 January 2027"
- **Privacy:** no localStorage, sessionStorage or cookies are created
- **Errors:** no console errors, no failed requests, no 4xx/5xx responses
- **Keyboard:** the skip link is the first Tab stop; the mobile menu opens, sets `aria-expanded`, closes on Esc and on link tap, and traps focus
- **Mobile:** touch targets are at least 44 px, inputs use a 16 px font (no iOS zoom), and the legacy `#packages` deep link works

### 4.2 Lighthouse (Lighthouse 13, local server)
| | Performance | Accessibility | Best Practices | SEO | LCP | CLS | Page weight |
|---|---|---|---|---|---|---|---|
| **Mobile** (slow 4G, mid-range phone) | **99** | **100** | **100** | **100** | 2.0 s | 0.025 | 283 KB |
| **Desktop** | **100** | **100** | **100** | **100** | 0.5 s | 0.023 | 348 KB |

The full reports are `project-docs/test-results/lighthouse-*.html`. The only remaining suggestions are about caching and compression, and they come from the local test server. GitHub Pages applies gzip and caching automatically.

### 4.3 Devices and browsers
- **Tested** with the Chromium engine in Pixel 7 (Android), iPhone 13 (Safari user agent and viewport), 820 px tablet and 1440 px desktop profiles. There was no horizontal overflow and no layout errors.
- **Not tested on real Safari or Firefox engines** (they aren't available in this environment). The code uses only widely supported features: CSS grid, `<dialog>` (Safari 15.4+, Firefox 98+, Chrome 37+), `<details>` and WebP (all current browsers). Very old browsers fall back to a simple confirm box. **Please open the preview on your own iPhone and Android phone before approving.**
- **Colour contrast:** all text meets WCAG AA (4.5:1 or higher).

---

## 5. How the HTML, CSS and JavaScript work

`index.html` is organised in labelled blocks. Search for the `=====` comment headings.

**`<head>`:** title and meta, the verification tags, Open Graph and Twitter tags, icons, a preload for the body font and hero image, and the JSON-LD structured data.

**CSS (inside `<style>`):**
1. *Design tokens:* all colours, fonts, radii and shadows live in `:root`. **Change the brand colours here only.**
2. *Base:* typography, buttons, focus styles, skip link.
3. *Header and navigation:* sticky header and mobile drawer.
4. *Hero:* background image with a green overlay, and the three equal tiles.
5. *Services overview.*
6. *Service sections* (visa, flights, study) and the form card.
7. *Secondary services.*
8. *How It Works, Why, enquiry guide.*
9. *About, FAQ, contact.*
10. *Footer, policies, floating button, dialog, consent banner.*

Responsive breakpoints are at 1060, 960, 900, 860, 700, 560 and 520 px. Reduced-motion preferences are respected.

**Icons:** an inline SVG sprite at the top of `<body>`. Use one with `<svg class="i"><use href="#i-phone"/></svg>`. The available names are: plane, graduation-cap, bed-double, stamp, landmark, ticket, phone, mail, map-pin, check, arrow-right, menu, x, shield-check, clock, file-text, message-circle, help-circle, calendar, lock, compass, sun-medium, globe, users, info, layers, whatsapp.

**JavaScript (bottom of the file):**
- `CONFIG`: the **only place to edit** WhatsApp numbers, the default line per form and the GA4 ID.
- Drawer: open and close, Esc, focus trap, `aria-expanded`.
- `waUrl(line, text)`: builds `https://wa.me/<digits>?text=<encodeURIComponent(text)>`.
- Validation: required fields, phone numbers (8–15 digits, `+`, spaces, dashes and brackets allowed), travel date of today or later.
- Form submit: builds the message and shows the `<dialog>`. Its "Open WhatsApp" control is a normal link whose address updates with the chosen line, so pop-up blockers and in-app browsers cannot stop it.
- Enquiry guide: maps each option to a section or to WhatsApp.
- `track()`: sends GA4 events only if analytics is enabled and accepted. The events are `whatsapp_click`, `call_click`, `email_click`, `form_start`, `form_submit_whatsapp`, `guide_select` and `service_view`.

**Forms are plain HTML.** To add a field, copy a `<div class="field">…</div>` block. The `name` attribute becomes the label in the WhatsApp message.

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
| Route a form to the Egypt line by default | `CONFIG.defaultLine`: set `"Study in Egypt": "eg"`, for example |
| Fix the verification code | Delete the wrong `google-site-verification` line in `<head>` |
| Change brand colours | `:root` tokens at the top of `<style>` |
| Replace a photo with your own | Export your photo as WebP at **800×600** (and 480×360) for service images, or 1600×1000, 1024×768 and 640×800 for the hero. Use the same file names in `assets/img/` and update the `alt` text. Free tool: https://squoosh.app |
| Add an FAQ | Copy a `<details>` block in `#faq` **and** add the matching entry to the JSON-LD `FAQPage` |
| Update the sitemap date | Change `<lastmod>` in `sitemap.xml` after significant content changes |
| Enable analytics | Section 8 |

Avoid: renaming or removing the section IDs listed in 3.1, moving the site to another repository, or adding prices, statistics or reviews that aren't verified.

---

## 10. Image and font credits and licences
- **Photos:** Unsplash, under the Unsplash License (free for commercial use, no attribution required). They are placeholders, and the footer says so. Image IDs: hero `1572252009286-268acec5ca0a`, visa `1539650116574-8efeb43e2750`, flights `1436491865332-7a61a109cc05`, study `1541339907198-e08756dedf3f`, hotels `1566073771259-6a8506099945`, tours `1503177119275-0aa32b3a9368`, about `1556388158-158ea5ccacbd`. The photographers' names weren't recorded because Unsplash's pages couldn't be browsed from this environment.
- **Fonts:** Plus Jakarta Sans and Fraunces, SIL Open Font License, self-hosted.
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
