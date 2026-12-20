# AL WASEEM GLOBAL SOLUTIONS — Website Delivery Guide

Stages 2–7: strategy, content, design, development, testing and handover.
Status: **published on 19 December 2026** (branch `claude/beautiful-euler-k4a4ib` fast-forwarded into `main`, commit `f6f2c0a`). To roll back, revert that range on `main` or restore commit `ad63441`, the previous live version.

Contents
1. What was built
2. File structure
3. SEO preservation and improvement report
4. Testing results (functional, Lighthouse, devices)
5. How the code works
6. Deploying to GitHub Pages safely (and rolling back)
7. Google Search Console setup
8. Google Analytics 4 setup (optional, free)
9. Maintenance guide (common edits)
10. Image and font credits and licences
11. Future improvements (no rebuild needed)

---

## 1. What was built

A **nine-page website** at the same address (`https://alwaseemcreations.github.io/al-waseem/`), plus a custom "page not found" page. Every page shares one header, footer, typography, colour system, chat widget, mobile action bar and form engine.

| Page | Address | Purpose | Main actions |
|---|---|---|---|
| **Home** | `/` | Opening: "Discover Egypt. Let Us Guide Your Journey." with **Explore Our Services** and **Make an Enquiry**; **Discover Egypt** (Pyramids of Giza, Luxor and the Nile, Historic Cairo, Study in Egypt); **How we can help**: six services in the agreed order (Egypt Travel & Tourism, Egypt Visa, Study in Egypt, Hotels & Airport Transfers, Flight Reservations, Travel Consultation); featured Standard / Premium / VIP packages; How it works; Why AL WASEEM; short About; FAQ; **Make an enquiry** form; contact. The flight search is on the Flights page, not Home | Make an enquiry (choose a service, name, WhatsApp; date and message optional); "Choose Premium" opens the packages page with Premium chosen |
| **Egypt Visa Services** | `/al-waseem/egypt-visa/` | Visa on Arrival (with the Visa Approval / OK to Board statement), Sticker Visa, Student Visa: requirements and a 4-step process for each; visa FAQ | **Request Price** and **Apply Now** for each category; Student Visa also has **Admission Processing Enquiry**. `?visa=student` opens the Student tab |
| **Egypt Tourism Packages** | `/al-waseem/egypt-tour-packages/` | Standard, Premium and VIP cards ("Price on request"), quote form with **automatic length of stay and total travellers**, sightseeing & excursions | Choose a package, quote form on the page, **Plan an excursion** form |
| **Student Travel to Egypt** | `/al-waseem/study-in-egypt/` | Application-to-arrival timeline, **university explorer** (13 universities), **Egypt Student Travel Package** with the separate admission-fees panel, student FAQ | **Admission Processing Enquiry**, Request package price, "Enquire" on a university opens the admission form with it filled in |
| **Flight Reservations** | `/al-waseem/flights/` | Flight search form (airport suggestions, one way / return, travellers and cabin), 8 popular routes, what we arrange, reservation vs ticket table, FAQ | A route card fills in the search on the same page |
| **Hotels & Airport Transfers** | `/al-waseem/hotels/` | Hotel search form, destinations, **airport pickup & transfers** form | Both forms on the page |
| **Travel Consultation** | `/al-waseem/travel-consultation/` | What we can help with, question form | Form on the page |
| **About Us** | `/al-waseem/about/` | Who we are, purpose, commitment to customers, links to every service, How it works, Why AL WASEEM | General enquiry form |
| **Contact Us** | `/al-waseem/contact/` | Nigeria and Egypt numbers (WhatsApp and Call), email, message form | Form on the page |

**Shared on every page**
- **Header:** logo, Egypt Visa · Tour Packages · Student Travel · **Services ▾** (Flight Reservations, Hotels & Airport Transfers, Travel Consultation) · About · Contact, plus Call and WhatsApp buttons. The current page is highlighted. The Services menu works with mouse, touch and keyboard (arrow keys, Esc).
- **Phones and tablets (below 1180 px):** a menu button opens a drawer listing all 9 pages, with WhatsApp and both call buttons. A bottom bar shows **Call · WhatsApp · Enquire**; "Enquire" opens the form that fits the page you are on.
- **Page header** with breadcrumb (Home / page) on every page except Home.
- **Footer:** links to all six service pages, company links, contact, privacy notice and service terms.
- **WhatsApp chat widget** with 7 topics and a Nigeria / Egypt line switch.

**Quick-search fields (the flight form is on the Flights page, the hotel form on the Hotels page; the visa, study and tour fields below were on Home until December 2026 and are kept here for reference)**

| Tab | Required | Optional / extras |
|---|---|---|
| Flights | departure city, destination, travel date, WhatsApp number | one way / return with return date, travellers (adults, children, infants) and cabin class, airport suggestions with IATA codes, swap button |
| Egypt Visa (quick price request) | full name, nationality, visa type, WhatsApp number | planned travel date; **student fields (university, admission status) appear only for Student visa** |
| Study in Egypt | full name, country, preferred course, WhatsApp number | level of study, preferred university |
| Hotels | city, check-in, check-out, WhatsApp number | guests, rooms, budget |
| Tours | experience, preferred date, WhatsApp number | travellers |

**Service forms** (defined once in `FORMS` in `assets/js/config.js`; they open in a sheet that fills the screen on phones, or sit directly on the page)

| Form | Where | Main contents | Conditional fields |
|---|---|---|---|
| Visa on Arrival: Request Price | Egypt Visa | name, nationality, WhatsApp, departure city, travel date, travellers | — |
| Visa on Arrival: Apply Now | Egypt Visa | personal details, passport number / issue / expiry, departure city, arrival airport, travel and return dates, airline, flight number, purpose, hotel, travellers | airline and flight number only if the ticket is already booked |
| Sticker Visa: Request Price / Apply Now | Egypt Visa | as above, plus country of application, previous visit, documents already held, documents to arrange | — |
| Student Visa: Request Price / Apply Now | Egypt Visa | personal, passport, preferred university, course, level, admission status, academic session, travel | letter reference if admitted; "need admission processing?" if not yet admitted |
| Admission Processing Enquiry | Egypt Visa, Student Travel (and any university "Enquire") | qualification, first and second-choice university, course, level, session, other help needed | — |
| Student Travel Package: price | Student Travel | admission status, university, departure city, travel date, items to include | admission-fee note if not yet admitted |
| Tour package quote | Tour Packages (on the page) | name, nationality, WhatsApp, departure country and city, dates, **length of stay (automatic)**, adults, children, **total (automatic)**, package, accommodation, room, requests | children's ages if children > 0 |
| Sightseeing & excursions | Tour Packages | experience, date, number of days, travellers, hotel | — |
| Airport Pickup & Transfers | Hotels (on the page) | airport, service, dates, times, flight number, hotel, passengers, luggage | arrival or departure fields depending on the service |
| Travel Consultation | Travel Consultation (on the page) | topic, travel date, contact preference, question | university and course for "Studying in Egypt" |
| General message | Contact (on the page), About | name, WhatsApp, email, service, travel date, message | — |

**Passport details:** the Apply Now forms collect passport number, issue and expiry dates as text, as you asked. They travel only inside the WhatsApp message the customer chooses to send; the site stores nothing and takes no file uploads, and the privacy notice says so.

Every form blocks incomplete or invalid submissions (required fields, phone numbers, email, passport number format, flight number format, past/future dates, return after departure, passport valid beyond travel) and produces a WhatsApp message with a greeting, the request and labelled sections (*PERSONAL DETAILS*, *PASSPORT DETAILS*, …). **Each message ends with the page it came from**, e.g. "(Sent from the AL WASEEM website, Egypt Visa page)". No form takes payment, and there is no login.

**Enquiry flow:** the customer fills in a form → validation → a **"Review your enquiry"** dialog shows the exact message → the customer chooses the Nigeria or Egypt line → WhatsApp opens with the message pre-filled through the official `https://wa.me/<number>?text=` format. **Nothing is stored, sent or logged by the website.** There is no backend, database, login or cookie, and analytics stay off until you enable them.

---

## 2. File structure

GitHub Pages builds the site with **Jekyll** automatically (free, built in, nothing to install). Shared parts are written once and included in every page.

```
al-waseem/
├── _config.yml               ← site address settings; keeps project-docs/ off the public site
├── _layouts/default.html     ← the page shell: <head>, SEO tags, header, footer, scripts (one copy for all pages)
├── _includes/
│   ├── header.html           ← logo, navigation, Services menu, WhatsApp Us button, mobile drawer (the phone-number top bar was removed in December 2026; numbers stay in the drawer, phone bottom bar, contact section and footer)
│   ├── footer.html           ← footer, privacy notice, service terms
│   ├── overlays.html         ← chat widget, mobile action bar, form sheet, review dialog, consent banner, suggestion lists
│   ├── page-header.html      ← the green page header with breadcrumb
│   ├── schema.html           ← structured data (JSON-LD) built from each page's settings
│   ├── faq.html              ← renders the FAQ questions a page asks for
│   ├── form-flight.html      ← flight search (Flights page)
│   ├── form-hotel.html       ← hotel search (Hotels page)
│   ├── how.html, why.html, contact-cards.html
│   ├── sprite.html           ← all icons
│   └── r.html                ← works out relative links for each page
├── _data/faq.yml             ← every FAQ question and answer, written once
├── index.html                ← Home
├── egypt-visa/index.html     egypt-tour-packages/index.html   study-in-egypt/index.html
├── flights/index.html        hotels/index.html                travel-consultation/index.html
├── about/index.html          contact/index.html               404.html
├── sitemap.xml               ← generated automatically from the pages
├── robots.txt, favicon.svg, favicon-32x32.png, apple-touch-icon.png
├── assets/
│   ├── css/site.css          ← all styles (one file for every page)
│   ├── js/config.js          ← DATA YOU EDIT: numbers, airports, routes, universities, chat topics, packages, forms
│   ├── js/site.js            ← behaviour (menus, tabs, validation, WhatsApp)
│   ├── logo.svg, logo-white.svg, logo.png, mark.svg, og-image.jpg
│   ├── fonts/                ← Outfit + Plus Jakarta Sans, self-hosted
│   └── img/                  ← 7 photos × 2–3 sizes, WebP
└── project-docs/             ← reports, tests, Lighthouse results (NOT published)
```

Each page file starts with a short settings block (title, description, breadcrumb name, header photo, which FAQ questions to show, what the mobile "Enquire" button does), followed by that page's own content.

Page weight measured by Lighthouse on a phone: about **495 KB** for Home and less for the other pages. CSS, scripts, fonts and the logo download once and are reused from the browser cache on every other page.

---

## 3. SEO preservation and improvement report

### 3.1 Preserved
| Item | Status |
|---|---|
| URL `https://alwaseemcreations.github.io/al-waseem/` | **Unchanged** (it is the Home page) |
| Old section links (`/#visa`, `/#flights`, `/#study`, `/#student-package`, `/#tourism`, `/#packages`, `/#tours`, `/#hotels`, `/#about`, `/#contact`) | **Forwarded** to the matching new page by a small script on Home (tested one by one). `#services`, `#how`, `#why`, `#faq` and `#guide` still exist on Home |
| Canonical URL | Each page has its own canonical address; Home's is unchanged |
| Keywords: Study in Egypt, Al-Azhar, Cairo University, Ain Shams, American University in Cairo, Nile cruise, Luxor, Aswan, Hurghada, Pyramids | Kept in accurate copy, now spread over dedicated pages |
| Favicon file names | Same names |
| Google verification meta tags | Kept on Home only, **both** versions (see 3.3) |

### 3.2 Fixed or improved
| Before | After |
|---|---|
| One page competing for every search | **Nine pages, each with its own title, description, H1, canonical URL, Open Graph tags and breadcrumb** |
| Title "Al Waseem Global Solutions \| Study, Travel & Explore" | e.g. "Egypt Visa on Arrival, Sticker & Student Visa \| AL WASEEM", "Study in Egypt: Student Travel & Admission \| AL WASEEM" (all under 70 characters, all unique) |
| Invalid sitemap (missing `<?`) with `#fragment` URLs | Valid sitemap listing all 9 pages, generated automatically |
| `robots.txt` sitemap line `https://https://…` | Corrected |
| Organization schema with services not offered | `TravelAgency` + `WebSite` + per-page `WebPage`, `BreadcrumbList`, `Service` and `FAQPage` (FAQ data always matches the visible questions because both come from `_data/faq.yml`) |
| Images hot-linked from postimg.cc, about 2.5 MB | Licensed, self-hosted WebP images with `srcset`, width/height set and lazy loading |
| Unverifiable claims ("hundreds of students", package inclusions) | Removed |

### 3.3 Important notes
- **Verification code:** commit `5c021cf` added a 43-character code. Commit `c376293` changed it to a 42-character version with four different characters. Google ignores a tag that doesn't match, so both are kept on Home and nothing breaks. **Check the exact code in Search Console**, then delete the wrong line (in `_layouts/default.html`).
- **robots.txt:** crawlers only read `robots.txt` at the **root of the domain**. A project site can't control that file, so submit the sitemap directly in Search Console (section 7).
- **Old links with `#`:** search engines ignore the part after `#`, so forwarding them is for people with old bookmarks or shared links; they are all handled.
- **No ranking guarantee.** Separate pages give Google more to match, but expect weeks before results change.

---

## 4. Testing results

### 4.1 Automated functional tests: **461 / 461 passed** (re-run after the December 2026 homepage refinement)
Script: `project-docs/test-results/site-tests.js` (Playwright, Chromium). Output: `site-tests-output.txt`.

- **Every page (all 9):** title and description length, unique titles and descriptions, correct canonical and `og:url`, one H1, indexable, verification tags only on Home, JSON-LD parses with the right types (WebPage, BreadcrumbList, Service, FAQPage where shown), FAQ data equals the visible FAQ, images have alt/width/height and all load, no duplicate IDs, breadcrumb, current page marked in the menu and the drawer, links to all 9 pages present, WhatsApp/tel links valid, `rel=noopener`, no horizontal scrolling, no Hajj/Umrah text, removed FAQ absent
- **Links:** all 26 internal links and their `#` anchors resolve; the sitemap lists exactly the 9 pages; the 404 page is `noindex` and its button returns home
- **Navigation:** Services menu (click, keyboard, Esc, focus return), nav links, logo, breadcrumb, the six Home service cards and the Discover Egypt cards open the right page
- **Old links:** all 10 old `#` links forward to the right page; `#services #how #why #faq #guide` stay on Home
- **Home:** new headline, no flight panel in the opening, both hero buttons move to the right section, four Discover Egypt photos with descriptions, services in the agreed order, Make an enquiry form (only name, WhatsApp and service required; bad phone rejected; review dialog contents; exact WhatsApp encoding; "Edit details"; Nigeria/Egypt line)
- **Flight and hotel search (Flights and Hotels pages):** airport suggestions (keyboard and mouse), swap, travellers rules, return/past-date checks, check-out after check-in, correct messages
- **Every service form on its page** (visa ×7, admission, student package, excursion, general): opens, blocks an empty submission, accepts a complete one, has greeting and section headings, **names the page it was sent from**, encodes exactly into the WhatsApp link, and "Edit details" returns to the filled-in form
- **Inline forms** on Hotels (transfer and hotel search), Travel Consultation and Contact: validation, message content, source page
- **Conditional fields and specific checks:** airline/flight number, admission questions, transfer arrival/departure fields, consultation study fields, admission-fee note, children's ages; invalid passport number, flight number, future date of birth and passport expiring before travel rejected
- **Cross-page actions:** Home "Choose Premium" → packages page with Premium selected; "Student visa details" → visa page on the Student tab; university "Enquire" → admission form with the university filled in; popular routes fill the flight search
- **Tour packages:** 3 packages with "Price on request", automatic "7 nights · 8 days", total travellers, full message
- **Chat, privacy, errors, keyboard:** chat topics and line switch; nothing stored (no localStorage, sessionStorage or cookies); no console errors or failed requests; skip link is the first Tab stop
- **Phone (iPhone 13 profile), every page:** no horizontal overflow, touch targets at least 44 px, bottom action bar; drawer lists all 9 pages and closes on Esc; 16 px inputs; full-screen form sheet; the "Enquire" button opens the right form on each page; old `#student-package` link lands on the package

### 4.2 Lighthouse (Lighthouse 13, local server, mobile = slow 4G mid-range phone)
| Page | Performance | Accessibility | Best Practices | SEO | LCP |
|---|---|---|---|---|---|
| Home (mobile) | **97** | **100** | **100** | **100** | 2.5 s |
| Home (desktop) | **100** | **100** | **100** | **100** | 0.6 s |
| Egypt Visa | **99** | **100** | **100** | **100** | 2.0 s |
| Tour Packages | **100** | **100** | **100** | **100** | 1.9 s |
| Student Travel | **100** | **100** | **100** | **100** | 1.8 s |
| Flights | **100** | **100** | **100** | **100** | 1.3 s |
| Hotels | **99** | **100** | **100** | **100** | 2.1 s |
| Travel Consultation | **100** | **100** | **100** | **100** | 1.5 s |
| About | **99** | **100** | **100** | **100** | 2.2 s |
| Contact | **99** | **100** | **100** | **100** | 2.1 s |

Layout shift (CLS) is 0 on every page. The full reports for Home and Egypt Visa are `project-docs/test-results/lighthouse-*.html`.

### 4.3 Devices and browsers
- **Tested** with the Chromium engine in iPhone 13 and 1366 px desktop profiles (plus Pixel and tablet profiles in earlier rounds). There was no horizontal overflow and no layout errors.
- **Not tested on real Safari or Firefox engines** (not available here), and WhatsApp itself could not be opened from this environment. The code uses only widely supported features: CSS grid, `<dialog>` (Safari 15.4+, Firefox 98+), `<details>` and WebP. **Please open the preview on your own iPhone and Android phone, send yourself one enquiry from each page type, and check WhatsApp opens with the message.**
- **Colour contrast:** all text meets WCAG AA (4.5:1 or higher).

---

## 5. How the code works

**Pages and shared parts.** `_layouts/default.html` is the shell every page uses: it writes the `<head>` (title, description, canonical, Open Graph, structured data from each page's settings), then the header, the page's own content, the footer and the shared overlays, then the two scripts. Change the header once in `_includes/header.html` and every page changes.

**Page settings** (the block between `---` lines at the top of each page file):

| Setting | Meaning |
|---|---|
| `title`, `description` | search-result title and description |
| `h1`, `lead`, `crumb` | page heading, intro line, breadcrumb name |
| `img` | header photo (`visa`, `tours`, `study`, `flights`, `hotels`, `about`, `hero`) |
| `faq` | which questions from `_data/faq.yml` to show, e.g. `[need-visa, oktb]` |
| `service` | adds a `Service` entry to the structured data |
| `page_name` | the name used in "(Sent from the AL WASEEM website, … page)" |
| `cta` | what the phone "Enquire" button does: `data-form="voa-price"` (open a form), `data-open="flight"` (go to a search form), `data-scroll="message"` (move to a form on the page) |
| `key` | which menu item is highlighted |

**CSS** (`assets/css/site.css`): design tokens (all colours, fonts, radii and shadows) are in `:root` at the top. **Change the brand colours there only.** Then base styles, header and navigation, hero and enquiry panel, sections, footer, overlays, and at the end the multi-page parts (Services menu, page header, breadcrumb).

**Icons:** an inline SVG sprite (`_includes/sprite.html`). Use one with `<svg class="i"><use href="#i-phone"/></svg>`. Available names: arrow-left-right, car-front, headset, calendar-range, luggage, plane, graduation-cap, bed-double, stamp, landmark, ticket, phone, mail, map-pin, chevron-down, check, arrow-right, menu, x, shield-check, clock, file-text, message-circle, help-circle, calendar, lock, compass, sun-medium, globe, users, info, layers, whatsapp.

**JavaScript**
- **`assets/js/config.js` — data you can edit:**
  - `CONFIG`: WhatsApp numbers, the default line and the GA4 ID.
  - `AIRPORTS`: `[code, city, country]` for flight suggestions.
  - `ROUTES`: popular-route cards, as pairs of airport codes.
  - `UNIS`: `[name, city, type, website]`; type is `Public`, `Al-Azhar` or `Private`.
  - `TOPICS`: chat widget topics and their opening messages.
  - `PACKAGES`: Standard / Premium / VIP: name, description, inclusions and `price` (leave `""` for "Price on request"). Used on Home and the packages page.
  - `FORMS`: every service form (title, intro, first line of the message `ask`, button text, groups of fields). The comment above `FORMS` lists the field options. The label you give a field is also its label in the WhatsApp message.
- **`assets/js/site.js` — behaviour.** It works on every page and skips parts a page doesn't have:
  - drawer and Services menu (keyboard, Esc, focus);
  - `tabs()` for the enquiry panel and visa types;
  - `data-open="flight|visa|study|hotel|tour"` opens that search form on this page, or goes to the page that has it (with route details carried over);
  - `data-form="key"` opens a form from `FORMS` in the sheet; `<div data-mount="key">` puts a form directly on the page; `data-scroll="id"` moves to a form on the page;
  - `data-pkg="VIP"` chooses a package (on other pages it opens the packages page with it chosen);
  - airport combobox, validation, the review dialog and `waUrl(line, text)` = `https://wa.me/<digits>?text=<encoded text>`;
  - `track()`: GA4 events only if analytics is enabled and accepted.

**FAQ:** edit questions and answers in `_data/faq.yml` only. The visible FAQ and the structured data both come from it, so they always match. Each answer is a list of paragraphs.

**Testing locally (optional):** GitHub builds the site for you, so nothing needs installing. To preview on a computer, install Ruby and run `bundle exec jekyll serve` with the `github-pages` gem, or just push to a branch and use the preview steps below.

---

## 6. Deploying to GitHub Pages safely

GitHub Pages publishes from **`main`**. The multi-page site was published on 19 December 2026 by fast-forwarding `main` to commit `f6f2c0a`; the previous live version is commit `ad63441`. Use the steps below for future changes.

**Option A: pull request (recommended, one-click rollback)**
1. On GitHub open the repository → **Pull requests → New pull request**.
2. Base: `main`. Compare: `claude/beautiful-euler-k4a4ib`. Review the files and click **Merge**.
3. Open **Actions** to watch the "pages build and deployment" run finish (1–3 minutes), then open https://alwaseemcreations.github.io/al-waseem/ and refresh (Ctrl+F5, or clear the cache on a phone). Check two or three inner pages too, e.g. `/al-waseem/egypt-visa/`.
4. **Rollback:** on the merged pull request, click **Revert** and merge the revert. The previous site returns within minutes.

**Option B: manual upload in the browser**
1. First save a backup of the current `index.html`, `sitemap.xml` and `robots.txt`.
2. Unzip `project-docs/release/al-waseem-website-upload.zip` on your computer.
3. On GitHub, **Add file → Upload files** and drag in **everything** from the unzipped folder, keeping the folders (`_layouts`, `_includes`, `_data`, `assets`, and the page folders such as `egypt-visa`). Folders whose names start with `_` are required: they are the shared parts.
4. Commit to `main`, then follow step 3 above.
5. **Rollback:** repository commit history → "Revert", or re-upload your backup.

Do **not** add a file called `.nojekyll`: it would switch off the build and the pages would show raw `{% include %}` text.

**After publishing, check:** WhatsApp from a phone on several pages, both call buttons, the email link, an old link such as `…/al-waseem/#visa`, and the social preview at https://www.opengraph.xyz.


### 6.1 Custom domain: alwaseemglobal.com.ng

- **Registered at:** Truehost Nigeria, 19 December 2026. Renewal is ₦7,000 a year (first year ₦5,500). Keep auto-renew or a reminder on, and keep **Registrar Lock** enabled.
- **DNS:** Cloudflare, free plan, on the account of `alwaseemfoundation2020@gmail.com`. Truehost's nameservers are set to `achiel.ns.cloudflare.com` and `journey.ns.cloudflare.com`.
- **DNS records (all "DNS only", grey cloud):** four `A` records for `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`, and a `CNAME` for `www` → `alwaseemcreations.github.io`. Don't switch them to "Proxied" (orange): GitHub would then be unable to renew the free HTTPS certificate.
- **In the site files:** `CNAME` holds the domain; `_config.yml` has `url: "https://alwaseemglobal.com.ng"` and `baseurl: ""`. Canonical addresses, structured data, the sitemap and `robots.txt` all follow these settings.
- **In GitHub:** repository Settings → Pages shows the custom domain; **Enforce HTTPS** must stay ticked.
- **Old address:** GitHub forwards `alwaseemcreations.github.io/al-waseem/…` to the same page on the new domain.
- **Search Console:** add a **Domain** property for `alwaseemglobal.com.ng` (verified with a TXT record in Cloudflare DNS) and submit `https://alwaseemglobal.com.ng/sitemap.xml`. Because `robots.txt` now sits at the root of your own domain, search engines read it.
- **To change domain later:** edit `CNAME` and the two lines in `_config.yml`, update DNS, then update Settings → Pages.

---

## 7. Google Search Console

1. Go to https://search.google.com/search-console with the Google account that owns the property.
2. If a URL-prefix property `https://alwaseemcreations.github.io/al-waseem/` already exists, go to **Settings → Ownership verification** and confirm it shows *Verified*. If it doesn't, choose **HTML tag**, copy the `content="…"` value and send it to me, or replace the verification lines yourself (section 9).
3. If no property exists, use **Add property → URL prefix →** `https://alwaseemcreations.github.io/al-waseem/` → **HTML tag** method → put the tag in `<head>` → publish → click **Verify**.
4. **Sitemaps → enter `sitemap.xml` → Submit.**
5. **URL inspection →** paste the Home page URL → **Request indexing**. Repeat for the Egypt Visa, Tour Packages and Student Travel pages.
6. After 1–2 weeks, check **Performance** (searches and clicks) and **Pages** (indexing status).

---

## 8. Google Analytics 4 (free, optional)

1. Go to https://analytics.google.com → **Admin → Create → Property** (name: AL WASEEM Website, time zone: Africa/Lagos, currency: NGN).
2. **Data streams → Web →** URL `alwaseemcreations.github.io/al-waseem`. Copy the **Measurement ID** (`G-XXXXXXXXXX`).
3. In `assets/js/config.js`, set `ga4Id: "G-XXXXXXXXXX"` in `CONFIG`.
4. Visitors then see a consent banner. Analytics only loads after they click **Accept**, and the privacy notice updates automatically.
5. In GA4, go to **Admin → Events** and mark `form_submit_whatsapp` and `whatsapp_click` as **Key events** (conversions).
6. Useful reports: **Reports → Acquisition** (traffic sources), **Engagement → Events** (WhatsApp clicks, forms, `service_view` by section).

Your account access is needed for this. No paid tools are involved.

---

## 9. Maintenance guide (common edits)

All edits can be done in the GitHub web editor: open the file → pencil icon → edit → **Commit changes**.

| Task | What to edit |
|---|---|
| Change a WhatsApp number | `CONFIG.whatsapp` in `assets/js/config.js` **and** the `wa.me/...` and `tel:` links in `_includes/header.html`, `_includes/footer.html`, `_includes/overlays.html` and `_includes/contact-cards.html` (search for `2348149945127` or `201279994345`) |
| Make the Egypt line the default | `CONFIG.defaultLine`: set it to `"eg"` |
| Add an airport, popular route or university | `AIRPORTS`, `ROUTES` or `UNIS` in `assets/js/config.js` |
| Change package inclusions or add a confirmed price | `PACKAGES` in `assets/js/config.js` (e.g. `price: "From ₦1,500,000"`); Home and the packages page update together |
| Add a question to a service form | Copy a line inside that form's `fields` in `FORMS`, e.g. `{ k: "Marital status", type: "select", opt: ["Single", "Married"] }` |
| Change the wording of a WhatsApp message | the form's `ask` line in `FORMS`; field labels are used as written |
| Change a menu item or footer link | `_includes/header.html` (menu and drawer) or `_includes/footer.html` — once, for every page |
| Change a page's search title or description | the `title:` / `description:` lines at the top of that page's `index.html` |
| Add or edit an FAQ | `_data/faq.yml`, then list its `id` in the `faq:` setting of the pages that should show it |
| Change visa document checklists | the `vp-1` … `vp-3` panels in `egypt-visa/index.html` |
| Fix the verification code | delete the wrong `google-site-verification` line in `_layouts/default.html` |
| Change brand colours | `:root` tokens at the top of `assets/css/site.css` |
| Replace a photo with your own | Export as WebP at **800×600** (and 480×360) for service images (the Discover Egypt photos `luxor-504.webp` and `cairo-544.webp` are single files), or 1600×1000, 1024×768 and 640×800 for the hero. Use the same file names in `assets/img/` and update the `alt` text. Free tool: https://squoosh.app |
| Add a new page | copy a page folder (e.g. `about/`), change its settings block and content, then add it to `_includes/header.html` and `_includes/footer.html`. The sitemap updates itself |
| Enable analytics | Section 8 |

Avoid: renaming page folders (it changes their addresses), removing the old-link forwarding script in `_layouts/default.html`, adding a `.nojekyll` file, moving the site to another repository, or adding prices, statistics or reviews that aren't verified.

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
2. Further focused pages if useful, e.g. `/egypt-visa-nigeria/` or one page per university, using the "Add a new page" steps.
3. Arabic and French language versions (for Egyptian and Francophone West African audiences).
4. A Google Business Profile, once an address or service area is confirmed. This is free and helps local search.
5. Show the company registration number (CAC / Egyptian commercial registry) once it's confirmed.
6. A custom domain (e.g. `alwaseemglobal.com`, about ₦15,000–25,000 a year). **Only with your approval**, and with redirects planned to protect SEO.
7. Real customer feedback, **only** through a verifiable channel such as Google reviews, and only after it exists.
8. A WhatsApp Business catalogue and quick replies that match the form message formats.
9. Seasonal notices (for example, university application windows), added as a small banner.
