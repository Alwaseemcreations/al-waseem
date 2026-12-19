const { chromium, devices } = require('playwright');
const BASE='http://localhost:8765/al-waseem/';
let pass=0, fail=0; const R=[];
const ok=(c,m)=>{ if(c){pass++;R.push('PASS '+m)} else {fail++;R.push('FAIL '+m)} };
(async()=>{
 const b=await chromium.launch();
 // ---------- Desktop ----------
 const ctx=await b.newContext({viewport:{width:1366,height:900}});
 const p=await ctx.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 const bad=[]; p.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url())});
 await p.goto(BASE,{waitUntil:'networkidle'});
 // SEO head
 const head=await p.evaluate(()=>({title:document.title,desc:document.querySelector('meta[name=description]').content,canon:document.querySelector('link[rel=canonical]').href,h1:[...document.querySelectorAll('h1')].length,og:document.querySelector('meta[property="og:image"]').content,lang:document.documentElement.lang,
   ld:[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>{try{return JSON.parse(s.textContent)}catch(e){return 'ERR '+e.message}}),
   ids:[...document.querySelectorAll('[id]')].map(e=>e.id), imgsNoAlt:[...document.querySelectorAll('img:not([alt])')].length,
   imgsNoDim:[...document.querySelectorAll('img')].filter(i=>!i.getAttribute('width')||!i.getAttribute('height')).length,
   hrefs:[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href'))}));
 ok(head.title.length<=70 && /Egypt Visa/.test(head.title),'title '+head.title.length+' chars');
 ok(head.desc.length>=120&&head.desc.length<=170,'meta description '+head.desc.length+' chars');
 ok(head.canon==='https://alwaseemcreations.github.io/al-waseem/','canonical');
 ok(head.h1===1,'exactly one H1');
 ok(head.ld.length===1 && typeof head.ld[0]==='object','JSON-LD parses');
 const types=head.ld[0]['@graph'].map(g=>g['@type']); ok(types.includes('TravelAgency')&&types.includes('FAQPage'),'JSON-LD types '+types);
 const faqN=head.ld[0]['@graph'].find(g=>g['@type']==='FAQPage').mainEntity.length;
 const faqHtml=await p.$$eval('.faq details',d=>d.length); ok(faqN===faqHtml,'FAQ schema matches visible FAQ ('+faqN+')');
 for (const a of ['student-package','services','study','tourism','packages','about','contact','how','why','visa','flights','hotels','tours','guide','faq','privacy','terms']) ok(head.ids.includes(a),'anchor #'+a);
 const internal=head.hrefs.filter(h=>h.startsWith('#')); const missing=internal.filter(h=>h.length>1&&!head.ids.includes(h.slice(1))); ok(missing.length===0,'all internal links resolve '+missing);
 ok(head.imgsNoAlt===0,'all images have alt'); ok(head.imgsNoDim===0,'all images have width/height');
 const dup=head.ids.filter((x,i,a)=>a.indexOf(x)!==i); ok(dup.length===0,'no duplicate ids '+dup);
 // WhatsApp, tel, mailto links
 const wa=head.hrefs.filter(h=>h.includes('wa.me')); ok(wa.length>=6,'whatsapp links: '+wa.length);
 ok(wa.every(h=>/^https:\/\/wa\.me\/(2348149945127|201279994345)(\?text=[^ ]*)?$/.test(h)),'whatsapp links use official format + valid numbers, no spaces');
 ok(wa.every(h=>{try{decodeURIComponent(h.split('text=')[1]||'');return true}catch(e){return false}}),'whatsapp text decodes');
 const tel=head.hrefs.filter(h=>h.startsWith('tel:')); ok(tel.every(t=>t==='tel:+2348149945127'||t==='tel:+201279994345'),'tel links valid ('+tel.length+')');
 const mail=head.hrefs.filter(h=>h.startsWith('mailto:')); ok(mail.length>=3&&mail.every(m=>m.startsWith('mailto:alwaseemglobalsolutions@gmail.com')),'mailto links ('+mail.length+')');
 const ext=await p.$$eval('a[target=_blank]',as=>as.filter(a=>!/noopener/.test(a.rel)).length); ok(ext===0,'target=_blank has rel=noopener');
 // images load after scrolling
 for(let y=0;y<15000;y+=400){await p.mouse.wheel(0,400);await p.waitForTimeout(40)}
 await p.waitForTimeout(800);
 const imgs=await p.$$eval('img',is=>is.map(i=>[i.currentSrc||i.src,i.complete&&i.naturalWidth>0]));
 ok(imgs.every(x=>x[1]),'all images loaded ('+imgs.length+') '+imgs.filter(x=>!x[1]).map(x=>x[0]));
 const sub=(id)=>p.click('#'+id+' button[type=submit]');
 const OP=[]; const grab=async()=>{await p.waitForSelector('#confirm[open]'); await p.waitForTimeout(150); OP.push(await p.$eval('#confirm-go',a=>a.href)); };
 const day=(n)=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
 await p.goto(BASE,{waitUntil:'networkidle'});
 // ---- Panel tabs (ARIA + keyboard)
 ok(await p.isVisible('#p-flight') && !(await p.isVisible('#p-visa')),'flights tab shown by default');
 await p.focus('#t-flight'); await p.keyboard.press('ArrowRight');
 ok(await p.evaluate(()=>document.activeElement.id)==='t-visa' && await p.isVisible('#p-visa'),'arrow key moves to Egypt Visa tab');
 ok(await p.$eval('#t-visa',e=>e.getAttribute('aria-selected'))==='true' && await p.$eval('#t-flight',e=>e.tabIndex)===-1,'aria-selected + roving tabindex');
 // ---- Visa form: validation
 await sub('p-visa');
 const inv=await p.$$eval('#p-visa .fld.invalid',f=>f.length); ok(inv===4,'empty visa form shows 4 errors ('+inv+')');
 ok(await p.evaluate(()=>document.activeElement.id)==='v-name','focus moves to first invalid field');
 await p.fill('#v-name','Aisha Bello & Sons'); await p.fill('#v-nat','Nigerian'); await p.fill('#v-wa','12ab'); await p.selectOption('#v-type',{index:1});
 await sub('p-visa');
 ok(await p.$eval('#v-wa',e=>e.closest('.fld').classList.contains('invalid')),'bad phone rejected');
 await p.fill('#v-wa','+234 801 234 5678');
 await sub('p-visa');
 ok(await p.$eval('#confirm',d=>d.open),'confirmation dialog opens');
 const msg=await p.$eval('#confirm-msg',e=>e.textContent);
 ok(/Egypt Visa Assistance/.test(msg)&&/Full name: Aisha Bello & Sons/.test(msg)&&/Visa type: Visa on Arrival \(with OK to Board\)/.test(msg)&&/WhatsApp number: \+234 801 234 5678/.test(msg),'message contains all fields');
 ok(!/Planned travel date/.test(msg),'empty optional field left out of message');
 await grab(); const [pop]=await Promise.all([p.context().waitForEvent('page'), p.click('#confirm-go')]); await pop.close().catch(()=>{}); await p.waitForTimeout(200);
 ok(!(await p.$eval('#confirm',d=>d.open)),'dialog closes after opening WhatsApp');
 ok(OP[0].startsWith('https://wa.me/2348149945127?text='),'opens WhatsApp Nigeria line');
 ok(decodeURIComponent(OP[0].split('text=')[1])===msg,'WhatsApp text round-trips exactly (& and + encoded)');
 ok(!/[ \n&+]/.test(OP[0].split('text=')[1]),'URL has no raw spaces/newlines/&/+');
 await sub('p-visa'); await p.click('#confirm button[value=cancel]');
 ok(!(await p.$eval('#confirm',d=>d.open)),'"Edit details" closes dialog without opening WhatsApp');
 // ---- Flight form: combobox, swap, travellers, return, Egypt line
 await p.click('#t-flight');
 await p.fill('#f-from','lag'); ok(await p.isVisible('#ac-0'),'airport suggestions appear');
 ok(await p.$eval('#f-from',e=>e.getAttribute('aria-expanded'))==='true','combobox aria-expanded');
 await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); ok(await p.inputValue('#f-from')==='Lagos (LOS)','keyboard picks Lagos (LOS)');
 await p.fill('#f-to','cai'); await p.click('#ac-1 li >> nth=0'); ok(await p.inputValue('#f-to')==='Cairo (CAI)','click picks Cairo (CAI)');
 await p.click('#swap'); ok(await p.inputValue('#f-from')==='Cairo (CAI)'&&await p.inputValue('#f-to')==='Lagos (LOS)','swap exchanges cities');
 await p.click('#swap');
 await p.fill('#f-from','Ouagadougou'); ok(!(await p.isVisible('#ac-0')),'free text allowed when no airport matches'); await p.fill('#f-from','Lagos (LOS)');
 await p.click('#pax-btn'); ok(await p.isVisible('#pax'),'travellers popover opens');
 ok(await p.$eval('[data-k=ad][data-d="-1"]',b=>b.disabled),'cannot go below 1 adult');
 await p.click('[data-k=in][data-d="1"]'); ok(await p.$eval('[data-k=in][data-d="1"]',b=>b.disabled),'infants limited to number of adults');
 await p.click('[data-k=ch][data-d="1"]'); await p.selectOption('#cabin','Business'); await p.click('#pax-done');
 ok(await p.textContent('#pax-sum')==='1 adult, 1 child, 1 infant · Business','travellers summary');
 await p.check('#p-flight input[value=Return]',{force:true}); ok(await p.isVisible('#f-ret'),'return date shown for return trips');
 await p.fill('#f-date',day(20)); await p.fill('#f-ret',day(10)); await p.fill('#f-wa','+20 127 000 0000'); await sub('p-flight');
 ok(await p.$eval('#f-ret',e=>e.closest('.fld').classList.contains('invalid')),'return before departure rejected');
 await p.fill('#f-ret',day(30)); await p.fill('#f-date','2020-01-01'); await sub('p-flight');
 ok(await p.$eval('#f-date',e=>e.closest('.fld').classList.contains('invalid')),'past travel date rejected');
 await p.fill('#f-date',day(20)); await sub('p-flight'); await p.waitForSelector('#confirm[open]'); await p.check('#confirm input[value=eg]'); await grab(); await p.click('#confirm button[value=cancel]');
 ok(OP[1].startsWith('https://wa.me/201279994345?text='),'line selector routes to Egypt line');
 const fm=decodeURIComponent(OP[1].split('text=')[1]);
 ok(/Trip type: Return/.test(fm)&&/Departure city: Lagos \(LOS\)/.test(fm)&&/Destination: Cairo \(CAI\)/.test(fm)&&/Travel date: \d+ \w+ \d{4}/.test(fm)&&/Return date: /.test(fm)&&/Passengers: 1 adult, 1 child, 1 infant · Business/.test(fm),'flight message complete');
 // ---- Study, hotel, tour
 await p.click('#t-study'); await p.fill('#s-name','Musa Ibrahim'); await p.fill('#s-country','Nigeria'); await p.fill('#s-wa','08012345678'); await p.fill('#s-course','Medicine');
 await sub('p-study'); await grab(); await p.click('#confirm button[value=cancel]');
 const sm=decodeURIComponent(OP[2].split('text=')[1]); ok(/Study in Egypt/.test(sm)&&/Preferred course: Medicine/.test(sm)&&/Country: Nigeria/.test(sm),'study message');
 await p.click('#t-hotel'); await p.fill('#h-city','Cairo'); await p.fill('#h-in',day(10)); await p.fill('#h-out',day(10)); await p.fill('#h-wa','+234 801 234 5678'); await sub('p-hotel');
 ok(await p.$eval('#h-out',e=>e.closest('.fld').classList.contains('invalid')),'check-out must be after check-in');
 await p.fill('#h-out',day(14)); await sub('p-hotel'); await grab(); await p.click('#confirm button[value=cancel]');
 ok(/Hotel Reservation/.test(decodeURIComponent(OP[3].split('text=')[1]))&&/Rooms: 1/.test(decodeURIComponent(OP[3].split('text=')[1])),'hotel message');
 await p.click('#t-tour'); await p.selectOption('#r-exp',{index:2}); await p.fill('#r-date',day(30)); await p.fill('#r-wa','+234 801 234 5678'); await sub('p-tour'); await grab(); await p.click('#confirm button[value=cancel]');
 ok(/Experience: Nile cruise/.test(decodeURIComponent(OP[4].split('text=')[1])),'tour message');
 // ---- Prefill from page sections
 await p.click('.rt >> nth=1'); await p.waitForTimeout(800);
 ok(await p.isVisible('#p-flight')&&await p.inputValue('#f-from')==='Abuja (ABV)'&&await p.inputValue('#f-to')==='Cairo (CAI)','popular route prefills flight search');
 await p.click('#vt-3'); ok(await p.isVisible('#vp-3')&&!(await p.isVisible('#vp-1')),'visa type panels switch');
 ok(await p.$$eval('#unis .uni',l=>l.length)===13,'university explorer lists 13');
 await p.click('.chip[data-type=Private]'); ok(await p.$$eval('#unis .uni',l=>l.length)===3,'type filter (private = 3)');
 await p.click('.chip[data-type=all]'); await p.fill('#u-q','alex'); ok(await p.$$eval('#unis .uni',l=>l.length)===1,'search filter');
 await p.fill('#u-q','zzz'); ok(await p.isVisible('#unis .empty'),'empty state'); await p.fill('#u-q','');
 await p.click('#unis .uni >> nth=1 >> button'); await p.waitForTimeout(800);
 ok(await p.isVisible('#p-study')&&await p.inputValue('#s-uni')==='Cairo University','university Enquire prefills study enquiry');
 // ---- Hero visa: student-only fields
 await p.click('#t-visa'); ok(!(await p.isVisible('#v-adm')),'student fields hidden for other visa types');
 await p.selectOption('#v-type','Student visa'); ok(await p.isVisible('#v-adm')&&await p.isVisible('#v-uni'),'student fields appear for Student visa');
 await sub('p-visa'); ok(await p.$eval('#v-adm',e=>e.closest('.fld').classList.contains('invalid')),'admission status required when shown');
 await p.selectOption('#v-adm',{index:3}); await sub('p-visa'); await grab(); await p.click('#confirm button[value=cancel]');
 ok(/Admission status: Not yet applied/.test(decodeURIComponent(OP[OP.length-1].split('text=')[1])),'student fields included in message');
 await p.selectOption('#v-type',{index:1}); ok(!(await p.isVisible('#v-adm')),'student fields hide again');

 // ---- Service forms (generated from FORMS)
 const fill=async()=>{ for(let pass=0;pass<3;pass++){ const els=await p.$$('#sheet .fld:not([hidden]) input:not([type=checkbox]), #sheet .fld:not([hidden]) select, #sheet .fld:not([hidden]) textarea');
   for(const el of els){ const info=await el.evaluate(e=>({tag:e.tagName,type:e.type,name:e.name,v:e.value,past:e.hasAttribute('data-past'),after:e.dataset.after,pat:e.dataset.pattern,vis:!e.closest('[hidden]')}));
     if(!info.vis||info.v) continue;
     if(info.tag==='SELECT') await el.selectOption({index:1});
     else if(info.type==='date') await el.fill(info.past?(/birth/.test(info.name)?'1995-05-10':'2021-03-01'):/expiry/i.test(info.name)?day(3000):info.after?day(60):day(30));
     else if(info.type==='tel') await el.fill('+234 801 234 5678');
     else if(info.type==='email') await el.fill('test@example.com');
     else if(info.type==='number') await el.fill('2');
     else if(info.type==='time') await el.fill('14:30');
     else if(/Passport number/.test(info.name)) await el.fill('A12345678');
     else if(/[Ff]light number/.test(info.name)) await el.fill('MS876');
     else await el.fill('Test '+info.name.slice(0,12)); } } };
 const FORMKEYS=['voa-price','voa-apply','sticker-price','sticker-apply','student-price','student-apply','admission','student-package','transfer','consult'];
 for(const k of FORMKEYS){
   await p.evaluate(k=>document.querySelector('[data-form="'+k+'"]').click(),k); await p.waitForSelector('#sheet[open]');
   ok(await p.$eval('#sheet-title',e=>e.textContent.length>5),'form '+k+' opens with a title');
   await p.click('#sheet button[type=submit]'); const inv=await p.$$eval('#sheet .fld.invalid',x=>x.length);
   ok(inv>0&&!(await p.$eval('#confirm',d=>d.open)),'form '+k+' blocks empty submission ('+inv+' errors)');
   await fill(); await p.click('#sheet button[type=submit]');
   const opened=await p.waitForSelector('#confirm[open]',{timeout:2000}).then(()=>true).catch(()=>false);
   const left=await p.$$eval('#sheet .fld.invalid label',x=>x.map(l=>l.textContent));
   ok(opened,'form '+k+' valid submission opens review '+left);
   if(!opened){ await p.click('#sheet-x'); continue; }
   const m=await p.$eval('#confirm-msg',e=>e.textContent);
   ok(/^Hello AL WASEEM GLOBAL SOLUTIONS,/.test(m)&&/\n\*[A-Z ]+\*\n/.test(m)&&!/: \n/.test(m),'form '+k+' message has greeting and section headings');
   await grab(); ok(decodeURIComponent(OP[OP.length-1].split('text=')[1])===m,'form '+k+' WhatsApp link encodes message exactly');
   await p.click('#confirm button[value=cancel]'); await p.waitForTimeout(100);
   ok(await p.$eval('#sheet',d=>d.open),'form '+k+' "Edit details" returns to the form');
   await p.click('#sheet-x');
 }
 // conditional fields + specific validation
 const openF=async k=>{await p.evaluate(k=>document.querySelector('[data-form="'+k+'"]').click(),k); await p.waitForSelector('#sheet[open]');};
 const lab=(t)=>`#sheet .fld:has(> label:text-is("${t}"))`;
 await openF('voa-apply');
 await p.selectOption(lab('Flight ticket')+' select','Please book it for me'); ok(!(await p.isVisible(lab('Airline'))),'VOA: airline hidden when we book the flight');
 await p.selectOption(lab('Flight ticket')+' select','Already booked'); ok(await p.isVisible(lab('Airline'))&&await p.isVisible(lab('Flight number')),'VOA: airline and flight number shown when booked');
 await p.fill(lab('Passport number')+' input','AB 12'); await p.fill(lab('Flight number')+' input','123456789');
 await p.fill(lab('Date of birth')+' input',day(5)); await p.fill(lab('Travel date')+' input',day(40)); await p.fill(lab('Passport expiry date')+' input',day(20));
 await p.click('#sheet button[type=submit]');
 for(const f of ['Passport number','Flight number','Date of birth','Passport expiry date']) ok(await p.$eval(lab(f),e=>e.classList.contains('invalid')),'VOA: invalid '+f+' rejected');
 await p.click('#sheet-x');
 await openF('student-apply');
 await p.selectOption(lab('Admission status')+' select','Not yet applied'); ok(await p.isVisible(lab('Do you need admission processing?')),'student apply: admission processing question for applicants');
 ok(!(await p.isVisible('#sheet .fld:has(> label:has-text("Admission letter reference"))')),'student apply: letter reference hidden when not admitted');
 await p.click('#sheet-x');
 await openF('transfer'); await p.selectOption(lab('Service')+' select','Departure drop-off');
 ok(!(await p.isVisible(lab('Arrival date')))&&await p.isVisible(lab('Departure date')),'transfer: only departure fields for drop-off');
 await p.click('#sheet-x');
 const uniF='#sheet .fld:has(> label:has-text("Preferred university"))';
 await openF('consult'); ok(await p.$$(uniF).then(x=>x.length)===1&&!(await p.isVisible(uniF)),'consult: study fields hidden by default');
 await p.selectOption(lab('Topic')+' select','Studying in Egypt'); ok(await p.isVisible(uniF),'consult: study fields for Studying in Egypt'); await p.click('#sheet-x');
 await openF('student-package'); await p.selectOption(lab('Admission status')+' select',{index:3});
 ok(await p.isVisible('#sheet .fnote'),'student package: admission fee note shown when not admitted'); await p.click('#sheet-x');
 ok((await p.textContent('#student-package .fee p')).trim()==='Admission processing fees vary depending on your preferred university and programme. Contact our team for the applicable fees and further information.','student package: admission fee text exact');
 // ---- Tour packages
 ok(await p.$$eval('.pkg',x=>x.length)===3&&await p.$$eval('.pkg .price',x=>x.every(e=>e.textContent==='Price on request')),'3 packages, no unconfirmed prices');
 await p.click('[data-pkg=VIP]'); await p.waitForTimeout(700);
 ok(await p.inputValue('#tour-package select[name="Preferred package"]')==='VIP','Choose VIP selects the package');
 const tp='#tour-package ';
 await p.fill(tp+'input[name="Departure date"]',day(30)); await p.fill(tp+'input[name="Return date"]',day(37));
 ok((await p.textContent(tp+'output[data-from]'))==='7 nights · 8 days','length of stay calculated automatically');
 await p.fill(tp+'input[name="Return date"]',day(25)); ok((await p.textContent(tp+'output[data-from]'))==='Select both dates','no duration for return before departure');
 await p.fill(tp+'input[name="Children"]','2'); ok(await p.isVisible(tp+'input[name="Children’s ages"]')&&(await p.textContent(tp+'output[data-sum]'))==='4','children ages shown and total travellers = 4');
 await p.fill(tp+'input[name="Full name"]','Grace Okafor'); await p.fill(tp+'input[name="Nationality"]','Nigerian'); await p.fill(tp+'input[name="WhatsApp number"]','+234 801 234 5678');
 await p.fill(tp+'input[name="Departure country"]','Nigeria'); await p.fill(tp+'input[name="Departure city"]','Lagos (LOS)');
 await p.fill(tp+'input[name="Children’s ages"]','5 and 8'); await p.selectOption(tp+'select[name="Accommodation preference"]',{index:2});
 await p.click(tp+'button[type=submit]'); ok(await p.$eval(tp+'input[name="Return date"]',e=>e.closest('.fld').classList.contains('invalid')),'tour: return before departure rejected');
 await p.fill(tp+'input[name="Return date"]',day(37)); await p.click(tp+'button[type=submit]'); await grab(); await p.click('#confirm button[value=cancel]');
 const tm=decodeURIComponent(OP[OP.length-1].split('text=')[1]);
 ok(/Egypt tour package/.test(tm)&&/Length of stay: 7 nights · 8 days/.test(tm)&&/Total travellers: 4/.test(tm)&&/Preferred package: VIP/.test(tm)&&/Children’s ages: 5 and 8/.test(tm)&&/Departure date: \d+ \w+ \d{4}/.test(tm),'tour message complete');
 // ---- FAQ content
 const html=await p.content();
 ok(!/Is the information I type/.test(html),'removed FAQ is not anywhere on the page');
 ok(/OK to Board \(OKTB\) is a pre-clearance approval that must be provided to the airline/.test(await p.textContent('#faq')),'new OK to Board answer shown');
 // ---- Chat widget
 await p.click('#chat-btn'); ok(await p.isVisible('#chat'),'chat widget opens');
 const ch=await p.$$eval('#chat-topics a',a=>a.map(x=>x.href)); ok(ch.length===7&&ch.every(h=>h.startsWith('https://wa.me/2348149945127?text=')),'chat topics link to Nigeria line');
 await p.click('.chat__line [data-line=eg]'); ok((await p.$eval('#chat-topics a',a=>a.href)).startsWith('https://wa.me/201279994345?text='),'chat line switch to Egypt');
 await p.keyboard.press('Escape'); ok(!(await p.isVisible('#chat'))&&await p.evaluate(()=>document.activeElement.id)==='chat-btn','Esc closes chat, focus returns');
 // no storage
 const store=await p.evaluate(()=>({ls:localStorage.length,ss:sessionStorage.length,ck:document.cookie})); ok(store.ls===0&&store.ss===0&&store.ck==='','nothing stored (localStorage/session/cookies)');
 ok(errs.length===0,'no console/page errors '+errs.join('; ')); ok(bad.length===0,'no 4xx/5xx requests '+bad.join('; '));
 // keyboard: skip link
 await p.goto(BASE); await p.keyboard.press('Tab'); ok(await p.evaluate(()=>document.activeElement.className)==='skip','skip link is first tab stop');
 await ctx.close();
 // ---------- Mobile ----------
 const m=await b.newContext({...devices['iPhone 13']}); const mp=await m.newPage(); await mp.goto(BASE,{waitUntil:'networkidle'});
 ok(await mp.isVisible('.header .menu-btn'),'hamburger visible on phone'); ok(!(await mp.isVisible('.nav')),'desktop nav hidden on phone');
 await mp.click('.header .menu-btn'); ok(await mp.isVisible('#drawer .drawer__panel'),'drawer opens');
 ok(await mp.$eval('.header .menu-btn',b=>b.getAttribute('aria-expanded'))==='true','aria-expanded=true');
 await mp.keyboard.press('Escape'); ok(!(await mp.isVisible('#drawer .drawer__panel')),'Esc closes drawer');
 await mp.click('.header .menu-btn'); await mp.click('#drawer a[href="#study"]'); await mp.waitForTimeout(2500);
 ok(!(await mp.isVisible('#drawer .drawer__panel')),'drawer closes on link');
 const top=await mp.$eval('#study',e=>Math.round(e.getBoundingClientRect().top)); ok(top>=0&&top<140,'scrolled to #study below sticky header (top='+top+')');
 const small=await mp.$$eval('a,button,input,select',els=>els.filter(e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&!e.closest('.footer,.topbar,.faq,p,li,td')&&(r.height<44)}).map(e=>e.tagName+'.'+e.className+':'+Math.round(e.getBoundingClientRect().height)));
 ok(small.length===0,'touch targets >=44px (excluding inline text links) '+small.slice(0,6));
 const fs=await mp.$eval('#f-from',e=>parseFloat(getComputedStyle(e).fontSize)); ok(fs>=16,'inputs >=16px (no iOS zoom)');
 ok(await mp.isVisible('.mbar')&&!(await mp.isVisible('#chat-btn')),'mobile action bar replaces floating button');
 await mp.click('#m-wa'); ok(await mp.isVisible('#chat'),'mobile WhatsApp button opens chat'); await mp.keyboard.press('Escape');
 await mp.click('[data-form="voa-apply"]',{force:true}).catch(async()=>{await mp.evaluate(()=>document.querySelector('[data-form="voa-apply"]').click())});
 await mp.waitForSelector('#sheet[open]'); const sb=await mp.$eval('#sheet',d=>{const r=d.getBoundingClientRect();return [r.width,r.height,innerWidth,innerHeight]});
 ok(sb[0]>=sb[2]-1&&sb[1]>=sb[3]-1,'form sheet fills the phone screen ('+sb+')'); ok(await mp.isVisible('#sheet button[type=submit]'),'submit button visible on phone'); await mp.click('#sheet-x');
 await mp.click('.mbar .m-enq'); await mp.waitForTimeout(900); ok(await mp.isVisible('#p-flight'),'mobile Enquire opens the enquiry panel');
 // legacy anchors deep-link
 const m2=await b.newContext({...devices['iPhone 13']}); const mp2=await m2.newPage(); await mp2.goto(BASE+'#packages',{waitUntil:'networkidle'}); await mp2.waitForTimeout(2500); const t2=await mp2.$eval('#packages',e=>Math.round(e.getBoundingClientRect().top)); ok(Math.abs(t2)<200,'legacy #packages lands on tour packages ('+t2+')');
 await m.close(); await b.close();
 console.log(R.join('\n')); console.log(`\n${pass} passed, ${fail} failed`);
})();
