// AL WASEEM multi-page site: end-to-end checks (Playwright + Chromium).
// Usage: BASE=http://localhost:8766/al-waseem/ node mp-test.js
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8766/al-waseem/';
const SITE = process.env.SITE || 'https://alwaseemcreations.github.io/al-waseem/';
let pass = 0, fail = 0; const R = [];
const ok = (c, m) => { if (c) { pass++; R.push('PASS ' + m); } else { fail++; R.push('FAIL ' + m); } };
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const PAGES = [
  { p: '', key: 'home', name: 'Home', faq: true },
  { p: 'egypt-visa/', key: 'visa', name: 'Egypt Visa', nav: 'Egypt Visa', faq: true, service: true },
  { p: 'egypt-tour-packages/', key: 'packages', name: 'Tour Packages', nav: 'Tour Packages', service: true },
  { p: 'study-in-egypt/', key: 'study', name: 'Student Travel', nav: 'Student Travel', faq: true, service: true },
  { p: 'flights/', key: 'flights', name: 'Flights', dd: true, faq: true, service: true },
  { p: 'hotels/', key: 'hotels', name: 'Hotels', dd: true, service: true },
  { p: 'travel-consultation/', key: 'consult', name: 'Travel Consultation', dd: true, service: true },
  { p: 'about/', key: 'about', name: 'About', nav: 'About' },
  { p: 'contact/', key: 'contact', name: 'Contact', nav: 'Contact' },
];
const ALL = ['egypt-visa/', 'egypt-tour-packages/', 'study-in-egypt/', 'flights/', 'hotels/', 'travel-consultation/', 'about/', 'contact/'];

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage(); const errs = [], bad = [];
  p.on('pageerror', (e) => errs.push(p.url() + ' ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/wa\.me|ERR_TUNNEL|403/.test(m.text())) errs.push(p.url() + ' ' + m.text()); });
  p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(BASE.replace(/al-waseem\/$/, '')) && !/404\.html|nope/.test(r.url())) bad.push(r.status() + ' ' + r.url()); });
  const OP = [];
  const grab = async (pg = p) => { await pg.waitForSelector('#confirm[open]'); await pg.waitForTimeout(120); const h = await pg.$eval('#confirm-go', (a) => a.href); OP.push(h); return decodeURIComponent(h.split('text=')[1]); };
  const cancel = (pg = p) => pg.click('#confirm button[value=cancel]');
  const titles = new Set(), descs = new Set(); const linkSet = new Set();

  // ================= 1. Every page: SEO, structure, links =================
  for (const pg of PAGES) {
    await p.goto(BASE + pg.p, { waitUntil: 'networkidle' });
    const h = await p.evaluate(() => ({
      title: document.title, desc: document.querySelector('meta[name=description]').content,
      canon: document.querySelector('link[rel=canonical]').href, h1: document.querySelectorAll('h1').length,
      robots: document.querySelector('meta[name=robots]').content, verify: document.querySelectorAll('meta[name="google-site-verification"]').length,
      ogurl: document.querySelector('meta[property="og:url"]').content,
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => { try { return JSON.parse(s.textContent); } catch (e) { return null; } }),
      ids: [...document.querySelectorAll('[id]')].map((e) => e.id),
      noAlt: document.querySelectorAll('img:not([alt])').length,
      noDim: [...document.querySelectorAll('img')].filter((i) => !i.getAttribute('width') || !i.getAttribute('height')).length,
      hrefs: [...document.querySelectorAll('a[href]')].map((a) => [a.getAttribute('href'), a.href]),
      cur: [...document.querySelectorAll('.nav > [aria-current="page"], .nav .is-current')].map((a) => a.textContent.trim()),
      dcur: [...document.querySelectorAll('#drawer [aria-current="page"]')].map((a) => a.textContent.trim()),
      crumbs: [...document.querySelectorAll('.crumbs li')].map((l) => l.textContent.trim()),
      page: document.body.dataset.page, w: document.documentElement.scrollWidth,
    }));
    const n = pg.p || 'home';
    titles.add(h.title); descs.add(h.desc);
    ok(h.title.length >= 20 && h.title.length <= 70, n + ': title ' + h.title.length + ' chars');
    ok(h.desc.length >= 110 && h.desc.length <= 170, n + ': meta description ' + h.desc.length + ' chars');
    ok(h.canon === SITE + pg.p && h.ogurl === SITE + pg.p, n + ': canonical and og:url = ' + h.canon);
    ok(h.h1 === 1, n + ': exactly one H1');
    ok(/^index/.test(h.robots), n + ': indexable');
    ok(pg.p === '' ? h.verify === 2 : h.verify === 0, n + ': Search Console tags only on home');
    ok(h.ld.length === 1 && h.ld[0], n + ': JSON-LD parses');
    const types = h.ld[0]['@graph'].map((g) => g['@type']);
    ok(types.includes('TravelAgency') && types.includes('WebPage') && (pg.p === '' || types.includes('BreadcrumbList')) && (!pg.service || types.includes('Service')), n + ': JSON-LD types ' + types);
    const faqLd = h.ld[0]['@graph'].find((g) => g['@type'] === 'FAQPage');
    const faqHtml = await p.$$eval('.faq details', (d) => d.length);
    ok(pg.faq ? faqLd && faqLd.mainEntity.length === faqHtml && faqHtml > 0 : !faqLd && faqHtml === 0, n + ': FAQ schema matches visible FAQ (' + faqHtml + ')');
    ok(h.noAlt === 0 && h.noDim === 0, n + ': images have alt, width and height');
    const dup = h.ids.filter((x, i, a) => a.indexOf(x) !== i); ok(dup.length === 0, n + ': no duplicate ids ' + dup);
    ok(h.page === pg.name, n + ': page name for messages = ' + h.page);
    if (pg.p) ok(h.crumbs.length === 2 && h.crumbs[0] === 'Home', n + ': breadcrumb ' + h.crumbs.join(' / '));
    if (pg.nav) ok(h.cur.length === 1 && h.cur[0] === pg.nav, n + ': nav marks current page');
    if (pg.dd) ok(h.cur.length === 1 && /Services/.test(h.cur[0]), n + ': Services menu marked current');
    ok(h.dcur.length === 1, n + ': drawer marks current page');
    // header + footer reach every page
    const abs = h.hrefs.map((x) => x[1]);
    ok(ALL.every((x) => abs.includes(new URL(x, BASE).href)) && abs.includes(BASE), n + ': links to all 9 pages present');
    const wa = h.hrefs.map((x) => x[0]).filter((x) => x.includes('wa.me'));
    ok(wa.length >= 3 && wa.every((x) => /^https:\/\/wa\.me\/(2348149945127|201279994345)(\?text=[^ ]*)?$/.test(x)), n + ': WhatsApp links official format (' + wa.length + ')');
    const tel = h.hrefs.map((x) => x[0]).filter((x) => x.startsWith('tel:')); ok(tel.every((t) => t === 'tel:+2348149945127' || t === 'tel:+201279994345'), n + ': tel links valid');
    ok(await p.$$eval('a[target=_blank]', (as) => as.every((a) => /noopener/.test(a.rel))), n + ': target=_blank has noopener');
    ok(h.w <= 1366, n + ': no horizontal overflow');
    h.hrefs.forEach((x) => { if (x[1].startsWith(BASE.replace(/al-waseem\/$/, ''))) linkSet.add(x[1]); });
    for (let y = 0; y < 9000; y += 500) { await p.mouse.wheel(0, 500); await p.waitForTimeout(30); }
    await p.waitForTimeout(500);
    const imgs = await p.$$eval('img', (is) => is.map((i) => [i.currentSrc || i.src, i.complete && i.naturalWidth > 0]));
    ok(imgs.every((x) => x[1]), n + ': all images load (' + imgs.length + ') ' + imgs.filter((x) => !x[1]).map((x) => x[0]));
    const html = await p.content();
    ok(!/Is the information I type/.test(html), n + ': removed FAQ absent');
    ok(!/\b(Hajj|Umrah)\b/i.test(html), n + ': no Hajj/Umrah');
  }
  ok(titles.size === PAGES.length && descs.size === PAGES.length, 'every page has a unique title and description');

  // every internal link resolves, including its #anchor
  const lp = await ctx.newPage(); const broken = [];
  for (const l of linkSet) {
    const r = await lp.request.get(l.split('#')[0]); if (r.status() >= 400) { broken.push(r.status() + ' ' + l); continue; }
    const hash = l.split('#')[1];
    if (hash) { await lp.goto(l.split('#')[0]); if (!(await lp.evaluate((id) => !!document.getElementById(id), hash))) broken.push('#' + hash + ' missing on ' + l); }
  }
  ok(broken.length === 0, 'all ' + linkSet.size + ' internal links and anchors resolve ' + broken.join(', '));
  await lp.close();

  // sitemap + 404
  const sm = await (await p.request.get(BASE + 'sitemap.xml')).text();
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1]);
  ok(locs.length === 9 && PAGES.every((pg) => locs.includes(SITE + pg.p)), 'sitemap lists the 9 pages (' + locs.length + ')');
  await p.goto(BASE + '404.html', { waitUntil: 'networkidle' });
  ok(/noindex/.test(await p.$eval('meta[name=robots]', (m) => m.content)), '404 page is noindex');
  await p.click('.phead a.btn--wa'); await p.waitForLoadState('networkidle');
  ok(p.url() === BASE, '404 "home" button works from the 404 page (' + p.url() + ')');

  // ================= 2. Navigation =================
  await p.goto(BASE + 'about/', { waitUntil: 'networkidle' });
  ok(!(await p.isVisible('#dd-services')), 'Services menu closed by default');
  await p.click('.dd-btn'); ok(await p.isVisible('#dd-services') && (await p.$eval('.dd-btn', (e) => e.getAttribute('aria-expanded'))) === 'true', 'Services menu opens on click');
  ok((await p.evaluate(() => document.activeElement.textContent.trim())) === 'Hotels & Airport Transfers', 'focus moves into the menu');
  await p.keyboard.press('ArrowDown'); ok((await p.evaluate(() => document.activeElement.textContent.trim())).startsWith('Flight'), 'arrow keys move through the menu');
  await p.keyboard.press('Escape'); ok(!(await p.isVisible('#dd-services')) && (await p.evaluate(() => document.activeElement.className)).includes('dd-btn'), 'Esc closes the menu, focus returns');
  await p.click('.dd-btn'); await p.click('#dd-services a:has-text("Travel Consultation")'); await p.waitForLoadState('networkidle');
  ok(p.url() === BASE + 'travel-consultation/', 'Services menu link opens Travel Consultation');
  await p.click('.nav a:has-text("Egypt Visa")'); await p.waitForLoadState('networkidle'); ok(p.url() === BASE + 'egypt-visa/', 'nav: Egypt Visa');
  await p.click('.brand'); await p.waitForLoadState('networkidle'); ok(p.url() === BASE, 'logo returns home');
  await p.click('.crumbs a').catch(() => {});
  for (const [sel, dest] of [['.svc-list a >> nth=0', 'egypt-tour-packages/'], ['.svc-list a >> nth=1', 'egypt-visa/'], ['.svc-list a >> nth=2', 'study-in-egypt/'], ['.svc-list a >> nth=3', 'hotels/'], ['.svc-list a >> nth=4', 'flights/'], ['.svc-list a >> nth=5', 'travel-consultation/'], ['.dcard >> nth=3', 'study-in-egypt/']]) {
    await p.goto(BASE, { waitUntil: 'networkidle' }); await p.click(sel); await p.waitForLoadState('networkidle');
    ok(p.url() === BASE + dest, 'home service card → ' + dest);
  }
  await p.goto(BASE + 'egypt-visa/', { waitUntil: 'networkidle' }); await p.click('.crumbs a'); await p.waitForLoadState('networkidle'); ok(p.url() === BASE, 'breadcrumb Home link');

  // old one-page anchors forward to the new pages
  const OLD = { visa: 'egypt-visa/', flights: 'flights/', study: 'study-in-egypt/', 'student-package': 'study-in-egypt/#student-package', tourism: 'egypt-tour-packages/', packages: 'egypt-tour-packages/', tours: 'egypt-tour-packages/#excursions', hotels: 'hotels/', about: 'about/', contact: 'contact/' };
  for (const [h, d] of Object.entries(OLD)) {
    await p.goto(BASE + '#' + h, { waitUntil: 'networkidle' }); await p.waitForTimeout(150);
    ok(p.url() === BASE + d, 'old link #' + h + ' → ' + d);
  }
  for (const h of ['services', 'how', 'why', 'faq', 'guide']) {
    await p.goto(BASE + '#' + h, { waitUntil: 'networkidle' });
    ok(p.url() === BASE + '#' + h && (await p.evaluate((id) => !!document.getElementById(id), h)), 'old link #' + h + ' stays on home');
  }
  await p.goto(BASE, { waitUntil: 'networkidle' });
  await p.evaluate(() => { location.hash = 'visa'; }); await p.waitForURL(BASE + 'egypt-visa/'); ok(true, 'in-page jump to old #visa also forwards');

  // ================= 3. Home: refined opening, Discover, services, enquiry =================
  await p.goto(BASE, { waitUntil: 'networkidle' });
  const sub = (id) => p.click('#' + id + ' button[type=submit]');
  ok((await p.textContent('#hero-title')).trim() === 'Discover Egypt. Let Us Guide Your Journey.', 'home: new headline');
  ok(!(await p.$('#hero .panel')) && !(await p.$('#p-flight')), 'home: no flight search panel in the opening');
  ok(/Explore Our Services/.test(await p.textContent('#hero .btn--gold')) && /Make an Enquiry/.test(await p.textContent('#hero [data-scroll=enquire]')), 'home: two hero actions');
  ok((await p.$$eval('#discover .dcard', (x) => x.length)) === 4 && (await p.$$eval('#discover img', (x) => x.every((i) => i.alt.length > 10))), 'home: Discover Egypt shows 4 described photos');
  const order = await p.$$eval('#services .svc-list h3', (x) => x.map((e) => e.textContent.trim()));
  ok(JSON.stringify(order) === JSON.stringify(['Egypt Travel & Tourism', 'Egypt Visa Assistance', 'Study in Egypt', 'Hotels & Airport Transfers', 'Flight Reservations', 'Travel Consultation']), 'home: services in agreed order ' + order.join(' / '));
  await p.click('#hero .btn--gold'); await p.waitForTimeout(900);
  const st = await p.$eval('#services', (e) => Math.round(e.getBoundingClientRect().top)); ok(st > -40 && st < 200, 'home: Explore Our Services moves to services (top ' + st + ')');
  await p.click('#hero [data-scroll=enquire]'); await p.waitForTimeout(1600);
  const et = await p.$eval('#enquire', (e) => Math.round(e.getBoundingClientRect().top)); ok(et > -40 && et < 200, 'home: Make an Enquiry moves to the enquiry form (top ' + et + ')');
  ok((await p.evaluate(() => document.activeElement.name)) === 'Full name', 'home: enquiry focus lands on Full name');
  const svcOpts = await p.$$eval('#enquire select[name=Service] option', (x) => x.slice(1).map((o) => o.textContent));
  ok(svcOpts[0] === 'Egypt travel / tour package' && svcOpts.includes('Flight reservation') && svcOpts.length === 8, 'home enquiry: service list starts with Egypt travel');
  await sub('enquire'); ok((await p.$$eval('#enquire .fld.invalid', (x) => x.length)) === 3, 'home enquiry: only name, WhatsApp and service required');
  await p.fill('#enquire input[name="Full name"]', 'Aisha Bello & Sons'); await p.fill('#enquire input[name="WhatsApp number"]', '12ab');
  await p.selectOption('#enquire select[name=Service]', 'Egypt travel / tour package');
  await sub('enquire'); ok(await p.$eval('#enquire input[name="WhatsApp number"]', (e) => e.closest('.fld').classList.contains('invalid')), 'home enquiry: bad phone rejected');
  await p.fill('#enquire input[name="WhatsApp number"]', '+234 801 234 5678'); await sub('enquire');
  const vmsg = await p.$eval('#confirm-msg', (e) => e.textContent);
  ok(/Full name: Aisha Bello & Sons/.test(vmsg) && /Service: Egypt travel \/ tour package/.test(vmsg) && /WhatsApp number: \+234 801 234 5678/.test(vmsg), 'home enquiry: message contains the details');
  ok(/\(Sent from the AL WASEEM website, Home page\)$/.test(vmsg), 'home enquiry: message names the page it came from');
  ok(!/Planned travel date|Message:|Email:/.test(vmsg), 'home enquiry: empty optional fields left out');
  await grab();
  const [pop] = await Promise.all([p.context().waitForEvent('page'), p.click('#confirm-go')]); await pop.close().catch(() => {}); await p.waitForTimeout(200);
  ok(!(await p.$eval('#confirm', (d) => d.open)), 'dialog closes after opening WhatsApp');
  ok(OP[0].startsWith('https://wa.me/2348149945127?text='), 'opens WhatsApp Nigeria line by default');
  ok(decodeURIComponent(OP[0].split('text=')[1]) === vmsg, 'WhatsApp text round-trips exactly');
  ok(!/[ \n&+]/.test(OP[0].split('text=')[1]), 'URL has no raw spaces/newlines/&/+');
  await sub('enquire'); await cancel(); ok(!(await p.$eval('#confirm', (d) => d.open)), '"Edit details" closes the review');
  // flight search widget (now on the Flights page)
  await p.goto(BASE + 'flights/', { waitUntil: 'networkidle' });
  await p.fill('#f-from', 'lag'); ok(await p.isVisible('#ac-0'), 'airport suggestions appear');
  ok((await p.$eval('#f-from', (e) => e.getAttribute('aria-expanded'))) === 'true', 'combobox aria-expanded');
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); ok((await p.inputValue('#f-from')) === 'Lagos (LOS)', 'keyboard picks Lagos (LOS)');
  await p.fill('#f-to', 'cai'); await p.click('#ac-1 li >> nth=0'); ok((await p.inputValue('#f-to')) === 'Cairo (CAI)', 'click picks Cairo (CAI)');
  await p.click('#swap'); ok((await p.inputValue('#f-from')) === 'Cairo (CAI)' && (await p.inputValue('#f-to')) === 'Lagos (LOS)', 'swap exchanges cities'); await p.click('#swap');
  await p.click('#pax-btn'); ok(await p.isVisible('#pax'), 'travellers popover opens');
  ok(await p.$eval('[data-k=ad][data-d="-1"]', (x) => x.disabled), 'cannot go below 1 adult');
  await p.click('[data-k=in][data-d="1"]'); ok(await p.$eval('[data-k=in][data-d="1"]', (x) => x.disabled), 'infants limited to adults');
  await p.click('[data-k=ch][data-d="1"]'); await p.selectOption('#cabin', 'Business'); await p.click('#pax-done');
  ok((await p.textContent('#pax-sum')) === '1 adult, 1 child, 1 infant · Business', 'travellers summary');
  await p.check('#p-flight input[value=Return]', { force: true }); ok(await p.isVisible('#f-ret'), 'return date shown for return trips');
  await p.fill('#f-date', day(20)); await p.fill('#f-ret', day(10)); await p.fill('#f-wa', '+20 127 000 0000'); await sub('p-flight');
  ok(await p.$eval('#f-ret', (e) => e.closest('.fld').classList.contains('invalid')), 'return before departure rejected');
  await p.fill('#f-ret', day(30)); await p.fill('#f-date', '2020-01-01'); await sub('p-flight');
  ok(await p.$eval('#f-date', (e) => e.closest('.fld').classList.contains('invalid')), 'past travel date rejected');
  await p.fill('#f-date', day(20)); await sub('p-flight'); await p.waitForSelector('#confirm[open]'); await p.check('#confirm input[value=eg]');
  const fmsg = await grab(); await cancel();
  ok(OP[OP.length - 1].startsWith('https://wa.me/201279994345?text='), 'line selector routes to Egypt line');
  ok(/Trip type: Return/.test(fmsg) && /Departure city: Lagos \(LOS\)/.test(fmsg) && /Destination: Cairo \(CAI\)/.test(fmsg) && /Passengers: 1 adult, 1 child, 1 infant · Business/.test(fmsg), 'flight message complete');
  await p.goto(BASE + 'hotels/', { waitUntil: 'networkidle' });
  await p.fill('#h-city', 'Cairo'); await p.fill('#h-in', day(10)); await p.fill('#h-out', day(10)); await p.fill('#h-wa', '+234 801 234 5678'); await sub('p-hotel');
  ok(await p.$eval('#h-out', (e) => e.closest('.fld').classList.contains('invalid')), 'check-out must be after check-in');
  await p.fill('#h-out', day(14)); await sub('p-hotel'); ok(/Hotel Reservation[\s\S]*Rooms: 1/.test(await grab()), 'hotel panel message'); await cancel();
  await p.goto(BASE, { waitUntil: 'networkidle' });
  // home featured packages → packages page with the package chosen
  ok((await p.$$eval('#featured-packages .pkg', (x) => x.length)) === 3, 'home shows the 3 featured packages');
  await p.click('#featured-packages [data-pkg=Premium]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300);
  ok(p.url().startsWith(BASE + 'egypt-tour-packages/?package=Premium'), 'home "Choose Premium" opens the packages page');
  ok((await p.inputValue('#tour-package select[name="Preferred package"]')) === 'Premium', 'Premium is preselected in the quote form');
  // FAQ
  await p.goto(BASE, { waitUntil: 'networkidle' });
  ok(/OK to Board \(OKTB\) is a pre-clearance approval that must be provided to the airline/.test(await p.textContent('#faq')), 'OK to Board answer shown');
  ok(await p.$eval('#faq .faq details:nth-of-type(2) .a', (a) => a.querySelectorAll('p').length === 3), 'OK to Board answer keeps its 3 paragraphs');

  // ================= 4. Sheet forms on their pages =================
  const fillIn = async (pg, scope) => {
    for (let k = 0; k < 3; k++) {
      const els = await pg.$$(scope + ' .fld:not([hidden]) input:not([type=checkbox]):not([type=hidden]):not([type=radio]), ' + scope + ' .fld:not([hidden]) select, ' + scope + ' .fld:not([hidden]) textarea');
      for (const el of els) {
        const info = await el.evaluate((e) => ({ tag: e.tagName, type: e.type, name: e.name, v: e.value, past: e.hasAttribute('data-past'), after: e.dataset.after, vis: !e.closest('[hidden]') }));
        if (!info.vis || info.v) continue;
        if (info.tag === 'SELECT') await el.selectOption({ index: 1 });
        else if (info.type === 'date') await el.fill(info.past ? (/birth/.test(info.name) ? '1995-05-10' : '2021-03-01') : /expiry/i.test(info.name) ? day(3000) : info.after ? day(60) : day(30));
        else if (info.type === 'tel') await el.fill('+234 801 234 5678');
        else if (info.type === 'email') await el.fill('test@example.com');
        else if (info.type === 'number') await el.fill('2');
        else if (info.type === 'time') await el.fill('14:30');
        else if (/Passport number/.test(info.name)) await el.fill('A12345678');
        else if (/[Ff]light number/.test(info.name)) await el.fill('MS876');
        else await el.fill('Test ' + info.name.slice(0, 12));
      }
    }
  };
  const SHEETS = { 'egypt-visa/': ['voa-price', 'voa-apply', 'sticker-price', 'sticker-apply', 'student-price', 'student-apply', 'admission'], 'study-in-egypt/': ['admission', 'student-package'], 'egypt-tour-packages/': ['excursion'], 'about/': ['general'] };
  const PN = Object.fromEntries(PAGES.map((x) => [x.p, x.name]));
  for (const [pgp, keys] of Object.entries(SHEETS)) {
    await p.goto(BASE + pgp, { waitUntil: 'networkidle' });
    for (const k of keys) {
      const tag = pgp + ' ' + k;
      await p.evaluate((k) => { const b = [...document.querySelectorAll('[data-form="' + k + '"]')].find((x) => !x.closest('.mbar')) || document.querySelector('[data-form="' + k + '"]'); b.click(); }, k);
      await p.waitForSelector('#sheet[open]');
      ok((await p.$eval('#sheet-title', (e) => e.textContent.length)) > 5, tag + ': sheet opens with a title');
      await p.click('#sheet button[type=submit]');
      const inv = await p.$$eval('#sheet .fld.invalid', (x) => x.length);
      ok(inv > 0 && !(await p.$eval('#confirm', (d) => d.open)), tag + ': blocks empty submission (' + inv + ' errors)');
      await fillIn(p, '#sheet'); await p.click('#sheet button[type=submit]');
      const opened = await p.waitForSelector('#confirm[open]', { timeout: 2000 }).then(() => true).catch(() => false);
      ok(opened, tag + ': valid submission opens review ' + (opened ? '' : await p.$$eval('#sheet .fld.invalid label', (x) => x.map((l) => l.textContent))));
      if (!opened) { await p.click('#sheet-x'); continue; }
      const m = await p.$eval('#confirm-msg', (e) => e.textContent);
      ok(/^Hello AL WASEEM GLOBAL SOLUTIONS,/.test(m) && /\n\*[A-Z ]+\*\n/.test(m) && !/: \n/.test(m), tag + ': greeting and section headings');
      ok(m.endsWith('(Sent from the AL WASEEM website, ' + PN[pgp] + ' page)'), tag + ': names the source page');
      ok((await grab()) === m, tag + ': WhatsApp link encodes the message exactly');
      await cancel(); await p.waitForTimeout(100);
      ok(await p.$eval('#sheet', (d) => d.open), tag + ': "Edit details" returns to the form');
      await p.click('#sheet-x');
    }
  }
  // conditional fields + validation (visa page)
  await p.goto(BASE + 'egypt-visa/', { waitUntil: 'networkidle' });
  const openF = async (k) => { await p.evaluate((k) => document.querySelector('main [data-form="' + k + '"]').click(), k); await p.waitForSelector('#sheet[open]'); };
  const lab = (t) => `#sheet .fld:has(> label:text-is("${t}"))`;
  await openF('voa-apply');
  await p.selectOption(lab('Flight ticket') + ' select', 'Please book it for me'); ok(!(await p.isVisible(lab('Airline'))), 'VOA: airline hidden when we book the flight');
  await p.selectOption(lab('Flight ticket') + ' select', 'Already booked'); ok(await p.isVisible(lab('Airline')) && await p.isVisible(lab('Flight number')), 'VOA: airline and flight number shown when booked');
  await p.fill(lab('Passport number') + ' input', 'AB 12'); await p.fill(lab('Flight number') + ' input', '123456789');
  await p.fill(lab('Date of birth') + ' input', day(5)); await p.fill(lab('Travel date') + ' input', day(40)); await p.fill(lab('Passport expiry date') + ' input', day(20));
  await p.click('#sheet button[type=submit]');
  for (const f of ['Passport number', 'Flight number', 'Date of birth', 'Passport expiry date']) ok(await p.$eval(lab(f), (e) => e.classList.contains('invalid')), 'VOA: invalid ' + f + ' rejected');
  await p.click('#sheet-x');
  await openF('student-apply');
  await p.selectOption(lab('Admission status') + ' select', 'Not yet applied'); ok(await p.isVisible(lab('Do you need admission processing?')), 'student apply: admission processing question for applicants');
  ok(!(await p.isVisible('#sheet .fld:has(> label:has-text("Admission letter reference"))')), 'student apply: letter reference hidden when not admitted');
  await p.click('#sheet-x');
  ok(/assists you with obtaining the Egypt Visa Approval/.test(await p.textContent('#vp-1')), 'visa page: Visa Approval / OK to Board statement shown');
  await p.click('#vt-3'); ok(await p.isVisible('#vp-3') && !(await p.isVisible('#vp-1')), 'visa type panels switch');
  await p.goto(BASE + 'egypt-visa/?visa=student', { waitUntil: 'networkidle' }); ok(await p.isVisible('#vp-3'), '?visa=student opens the Student Visa tab');
  await p.click('.phead [data-form="voa-apply"]'); await p.waitForSelector('#sheet[open]'); ok(/Visa on Arrival/.test(await p.textContent('#sheet-title')), 'visa page header "Apply" opens VOA application'); await p.click('#sheet-x');

  // ================= 5. Study page =================
  await p.goto(BASE + 'study-in-egypt/', { waitUntil: 'networkidle' });
  ok((await p.$$eval('#unis .uni', (l) => l.length)) === 13, 'university explorer lists 13');
  await p.click('.chip[data-type=Private]'); ok((await p.$$eval('#unis .uni', (l) => l.length)) === 3, 'type filter (private = 3)');
  await p.click('.chip[data-type=all]'); await p.fill('#u-q', 'alex'); ok((await p.$$eval('#unis .uni', (l) => l.length)) === 1, 'search filter');
  await p.fill('#u-q', 'zzz'); ok(await p.isVisible('#unis .empty'), 'empty state'); await p.fill('#u-q', '');
  await p.click('#unis .uni >> nth=1 >> button'); await p.waitForSelector('#sheet[open]');
  ok(/Admission/.test(await p.textContent('#sheet-title')) && (await p.inputValue('#sheet input[name="Preferred university"]')) === 'Cairo University', 'university Enquire opens admission enquiry with the university filled in');
  await p.click('#sheet-x');
  ok((await p.textContent('#student-package .fee p')).trim() === 'Admission processing fees vary depending on your preferred university and programme. Contact our team for the applicable fees and further information.', 'student package: admission fee text exact');
  await p.click('main [data-form="student-package"]'); await p.waitForSelector('#sheet[open]'); await p.selectOption(lab('Admission status') + ' select', { index: 3 });
  ok(await p.isVisible('#sheet .fnote'), 'student package: fee note shown when not admitted'); await p.click('#sheet-x');
  await p.click('a:has-text("Student visa details")'); await p.waitForLoadState('networkidle'); ok(await p.isVisible('#vp-3'), 'study page "Student visa details" opens the Student Visa tab');

  // ================= 6. Tour packages page =================
  await p.goto(BASE + 'egypt-tour-packages/', { waitUntil: 'networkidle' });
  ok((await p.$$eval('#packages .pkg', (x) => x.length)) === 3 && await p.$$eval('.pkg .price', (x) => x.every((e) => e.textContent === 'Price on request')), '3 packages, no unconfirmed prices');
  await p.click('#packages [data-pkg=VIP]'); await p.waitForTimeout(700);
  ok((await p.inputValue('#tour-package select[name="Preferred package"]')) === 'VIP', 'Choose VIP selects the package');
  const tp = '#tour-package ';
  await p.fill(tp + 'input[name="Departure date"]', day(30)); await p.fill(tp + 'input[name="Return date"]', day(37));
  ok((await p.textContent(tp + 'output[data-from]')) === '7 nights · 8 days', 'length of stay calculated automatically');
  await p.fill(tp + 'input[name="Return date"]', day(25)); ok((await p.textContent(tp + 'output[data-from]')) === 'Select both dates', 'no duration for return before departure');
  await p.fill(tp + 'input[name="Children"]', '2'); ok(await p.isVisible(tp + 'input[name="Children’s ages"]') && (await p.textContent(tp + 'output[data-sum]')) === '4', 'children ages shown and total = 4');
  await p.fill(tp + 'input[name="Full name"]', 'Grace Okafor'); await p.fill(tp + 'input[name="Nationality"]', 'Nigerian'); await p.fill(tp + 'input[name="WhatsApp number"]', '+234 801 234 5678');
  await p.fill(tp + 'input[name="Departure country"]', 'Nigeria'); await p.fill(tp + 'input[name="Departure city"]', 'Lagos (LOS)');
  await p.fill(tp + 'input[name="Children’s ages"]', '5 and 8'); await p.selectOption(tp + 'select[name="Accommodation preference"]', { index: 2 });
  await p.click(tp + 'button[type=submit]'); ok(await p.$eval(tp + 'input[name="Return date"]', (e) => e.closest('.fld').classList.contains('invalid')), 'tour: return before departure rejected');
  await p.fill(tp + 'input[name="Return date"]', day(37)); await p.click(tp + 'button[type=submit]'); const tm = await grab(); await cancel();
  ok(/Egypt tour package/.test(tm) && /Length of stay: 7 nights · 8 days/.test(tm) && /Total travellers: 4/.test(tm) && /Preferred package: VIP/.test(tm) && /Children’s ages: 5 and 8/.test(tm) && /Tour Packages page\)$/.test(tm), 'tour message complete, names the page');
  await p.click('.phead [data-scroll="tour-package"]'); await p.waitForTimeout(900);
  ok(Math.abs(await p.$eval('#tour-package', (e) => e.getBoundingClientRect().top)) < 140, 'header "Get a package quote" scrolls to the form');

  // ================= 7. Flights page =================
  await p.goto(BASE + 'flights/', { waitUntil: 'networkidle' });
  ok((await p.$$eval('#routes .rt', (x) => x.length)) === 8, 'flights page: 8 popular routes');
  await p.click('.rt >> nth=1'); await p.waitForTimeout(800);
  ok((await p.inputValue('#f-from')) === 'Abuja (ABV)' && (await p.inputValue('#f-to')) === 'Cairo (CAI)', 'popular route fills the flight search on the same page');
  await p.fill('#f-date', day(15)); await p.fill('#f-wa', '+234 801 234 5678'); await sub('p-flight');
  ok(/Flight Reservation[\s\S]*Abuja \(ABV\)[\s\S]*Flights page\)$/.test(await grab()), 'flights page message names the page'); await cancel();
  ok(await p.isVisible('table') || (await p.$$('table')).length > 0, 'reservation vs ticket table present');

  // ================= 8. Hotels, consultation, contact: inline forms =================
  for (const [pgp, scope, rx] of [['hotels/', '#transfers', /airport pickup \/ transfer[\s\S]*Hotels page\)$/], ['travel-consultation/', '#consultation', /travel consultation[\s\S]*Travel Consultation page\)$/], ['contact/', '#message', /make an enquiry[\s\S]*Contact page\)$/]]) {
    await p.goto(BASE + pgp, { waitUntil: 'networkidle' });
    await p.click(scope + ' button[type=submit]');
    ok((await p.$$eval(scope + ' .fld.invalid', (x) => x.length)) > 0 && !(await p.$eval('#confirm', (d) => d.open)), pgp + ': inline form blocks empty submission');
    await fillIn(p, scope); await p.click(scope + ' button[type=submit]');
    const m = await grab(); ok(rx.test(m), pgp + ': inline form message correct');
    await cancel(); await p.waitForTimeout(100); ok(!(await p.$eval('#sheet', (d) => d.open)), pgp + ': "Edit details" returns to the page form');
  }
  await p.goto(BASE + 'hotels/', { waitUntil: 'networkidle' });
  await p.selectOption('#transfers select[name="Service"]', 'Departure drop-off');
  ok(!(await p.isVisible('#transfers input[name="Arrival date"]')) && await p.isVisible('#transfers input[name="Departure date"]'), 'transfer: only departure fields for drop-off');
  await p.fill('#h-city', 'Giza'); await p.fill('#h-in', day(10)); await p.fill('#h-out', day(13)); await p.fill('#h-wa', '+234 801 234 5678'); await sub('p-hotel');
  ok(/Hotel Reservation[\s\S]*City: Giza[\s\S]*Hotels page\)$/.test(await grab()), 'hotels page: hotel search message'); await cancel();
  await p.goto(BASE + 'travel-consultation/', { waitUntil: 'networkidle' });
  const uniF = '#consultation .fld:has(> label:has-text("Preferred university"))';
  ok(!(await p.isVisible(uniF)), 'consult: study fields hidden by default');
  await p.selectOption('#consultation select[name="Topic"]', 'Studying in Egypt'); ok(await p.isVisible(uniF), 'consult: study fields for Studying in Egypt');
  await p.goto(BASE + 'contact/', { waitUntil: 'networkidle' });
  const mail = await p.$$eval('a[href^="mailto:"]', (a) => a.map((x) => x.getAttribute('href')));
  ok(mail.length >= 2 && mail.every((m) => m.startsWith('mailto:alwaseemglobalsolutions@gmail.com')), 'contact: email links (' + mail.length + ')');
  ok((await p.$$eval('#contact a[href*="wa.me"]', (a) => a.length)) >= 2, 'contact: WhatsApp buttons for both lines');

  // ================= 9. Chat, storage, errors =================
  await p.goto(BASE + 'flights/', { waitUntil: 'networkidle' });
  await p.click('#chat-btn'); ok(await p.isVisible('#chat'), 'chat widget opens on a subpage');
  const ch = await p.$$eval('#chat-topics a', (a) => a.map((x) => x.href)); ok(ch.length === 7 && ch.every((h) => h.startsWith('https://wa.me/2348149945127?text=')), 'chat topics link to Nigeria line');
  await p.click('.chat__line [data-line=eg]'); ok((await p.$eval('#chat-topics a', (a) => a.href)).startsWith('https://wa.me/201279994345?text='), 'chat line switch to Egypt');
  await p.keyboard.press('Escape'); ok(!(await p.isVisible('#chat')) && (await p.evaluate(() => document.activeElement.id)) === 'chat-btn', 'Esc closes chat, focus returns');
  const store = await p.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, ck: document.cookie })); ok(store.ls === 0 && store.ss === 0 && store.ck === '', 'nothing stored (localStorage/session/cookies)');
  await p.goto(BASE + 'contact/'); await p.keyboard.press('Tab'); ok((await p.evaluate(() => document.activeElement.className)) === 'skip', 'skip link is first tab stop');
  ok(errs.length === 0, 'no console/page errors ' + errs.join('; ')); ok(bad.length === 0, 'no 4xx/5xx requests ' + bad.join('; '));
  await ctx.close();

  // ================= 10. Mobile =================
  const m = await b.newContext({ ...devices['iPhone 13'] }); const mp = await m.newPage();
  const merrs = []; mp.on('pageerror', (e) => merrs.push(e.message));
  for (const pg of PAGES) {
    const n = pg.p || 'home';
    await mp.goto(BASE + pg.p, { waitUntil: 'networkidle' });
    ok((await mp.evaluate(() => document.documentElement.scrollWidth)) <= 390, n + ' (phone): no horizontal overflow');
    const small = await mp.$$eval('a,button,input,select,textarea', (els) => els.filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.closest('.footer,.topbar,.faq,p,li,td,.crumbs') && r.height < 44; }).map((e) => e.tagName + '.' + e.className + ':' + Math.round(e.getBoundingClientRect().height)));
    ok(small.length === 0, n + ' (phone): touch targets >= 44px ' + small.slice(0, 5));
    ok(await mp.isVisible('.mbar') && !(await mp.isVisible('#chat-btn')), n + ' (phone): bottom bar (Call / WhatsApp / Enquire) shown');
  }
  await mp.goto(BASE + 'about/', { waitUntil: 'networkidle' });
  ok(await mp.isVisible('.header .menu-btn') && !(await mp.isVisible('.nav')), 'phone: hamburger replaces desktop nav');
  await mp.click('.header .menu-btn'); ok(await mp.isVisible('#drawer .drawer__panel') && (await mp.$eval('.header .menu-btn', (x) => x.getAttribute('aria-expanded'))) === 'true', 'phone: drawer opens');
  ok((await mp.$$eval('#drawer a.nl', (a) => a.length)) === 9, 'phone: drawer lists all 9 pages');
  await mp.keyboard.press('Escape'); ok(!(await mp.isVisible('#drawer .drawer__panel')), 'phone: Esc closes drawer');
  await mp.click('.header .menu-btn'); await mp.click('#drawer a.nl:has-text("Student Travel")'); await mp.waitForLoadState('networkidle');
  ok(mp.url() === BASE + 'study-in-egypt/', 'phone: drawer link opens Student Travel');
  ok((await mp.$eval('input[type=search], #u-q', (e) => parseFloat(getComputedStyle(e).fontSize))) >= 16, 'phone: inputs >= 16px (no iOS zoom)');
  await mp.click('#m-wa'); ok(await mp.isVisible('#chat'), 'phone: WhatsApp button opens chat'); await mp.keyboard.press('Escape');
  await mp.click('.mbar .m-enq'); await mp.waitForSelector('#sheet[open]');
  const sb = await mp.$eval('#sheet', (d) => { const r = d.getBoundingClientRect(); return [r.width, r.height, innerWidth, innerHeight]; });
  ok(sb[0] >= sb[2] - 1 && sb[1] >= sb[3] - 1, 'phone: Enquire opens a full-screen form sheet (' + sb + ')');
  ok(/Student Travel Package/.test(await mp.textContent('#sheet-title')), 'phone: Enquire on Student Travel opens the student package form');
  ok(await mp.isVisible('#sheet button[type=submit]'), 'phone: submit button visible'); await mp.click('#sheet-x');
  const ENQ = { '': ['#enquire', 'scroll'], 'egypt-visa/': ['Visa on Arrival', 'sheet'], 'egypt-tour-packages/': ['#tour-package', 'scroll'], 'flights/': ['#p-flight', 'panel'], 'hotels/': ['#p-hotel', 'panel'], 'travel-consultation/': ['#consultation', 'scroll'], 'about/': ['Send us a message', 'sheet'], 'contact/': ['#message', 'scroll'] };
  for (const [pgp, [want, kind]] of Object.entries(ENQ)) {
    await mp.goto(BASE + pgp, { waitUntil: 'networkidle' }); await mp.click('.mbar .m-enq'); await mp.waitForTimeout(1600);
    if (kind === 'sheet') { ok(await mp.$eval('#sheet', (d) => d.open) && (await mp.textContent('#sheet-title')).includes(want), (pgp || 'home') + ' (phone): Enquire opens "' + want + '"'); await mp.click('#sheet-x'); }
    else { const t = await mp.$eval(want, (e) => Math.round(e.getBoundingClientRect().top)); ok(t > -40 && t < 300, (pgp || 'home') + ' (phone): Enquire moves to ' + want + ' (top ' + t + ')'); }
  }
  await mp.goto(BASE + '#student-package', { waitUntil: 'networkidle' }); await mp.waitForTimeout(1500);
  ok(mp.url() === BASE + 'study-in-egypt/#student-package' && Math.abs(await mp.$eval('#student-package', (e) => e.getBoundingClientRect().top)) < 200, 'phone: old #student-package link lands on the package');
  ok(merrs.length === 0, 'phone: no page errors ' + merrs.join('; '));
  await m.close(); await b.close();
  console.log(R.join('\n')); console.log(`\n${pass} passed, ${fail} failed`);
})();
