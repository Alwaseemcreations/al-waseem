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
 for (const a of ['hero','services','study','tourism','packages','about','contact','how','why','visa','flights','hotels','tours','guide','faq','privacy','terms']) ok(head.ids.includes(a),'anchor #'+a);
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
 await p.fill('#v-name','Aisha Bello & Sons'); await p.fill('#v-nat','Nigerian'); await p.fill('#v-wa','12ab'); await p.selectOption('#v-type',{index:2});
 await sub('p-visa');
 ok(await p.$eval('#v-wa',e=>e.closest('.fld').classList.contains('invalid')),'bad phone rejected');
 await p.fill('#v-wa','+234 801 234 5678');
 await sub('p-visa');
 ok(await p.$eval('#confirm',d=>d.open),'confirmation dialog opens');
 const msg=await p.$eval('#confirm-msg',e=>e.textContent);
 ok(/Egypt Visa Assistance/.test(msg)&&/Full name: Aisha Bello & Sons/.test(msg)&&/Visa type: Visa on arrival \(OK to Board\)/.test(msg)&&/WhatsApp number: \+234 801 234 5678/.test(msg),'message contains all fields');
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
 await p.click('#vp-3 [data-open=visa]'); await p.waitForTimeout(800);
 ok(await p.isVisible('#p-visa')&&await p.inputValue('#v-type')==='Sticker visa (embassy / consulate)','visa type button prefills visa enquiry');
 ok(await p.$$eval('#unis .uni',l=>l.length)===13,'university explorer lists 13');
 await p.click('.chip[data-type=Private]'); ok(await p.$$eval('#unis .uni',l=>l.length)===3,'type filter (private = 3)');
 await p.click('.chip[data-type=all]'); await p.fill('#u-q','alex'); ok(await p.$$eval('#unis .uni',l=>l.length)===1,'search filter');
 await p.fill('#u-q','zzz'); ok(await p.isVisible('#unis .empty'),'empty state'); await p.fill('#u-q','');
 await p.click('#unis .uni >> nth=1 >> button'); await p.waitForTimeout(800);
 ok(await p.isVisible('#p-study')&&await p.inputValue('#s-uni')==='Cairo University','university Enquire prefills study enquiry');
 // ---- Chat widget
 await p.click('#chat-btn'); ok(await p.isVisible('#chat'),'chat widget opens');
 const ch=await p.$$eval('#chat-topics a',a=>a.map(x=>x.href)); ok(ch.length===6&&ch.every(h=>h.startsWith('https://wa.me/2348149945127?text=')),'chat topics link to Nigeria line');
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
 await mp.click('.mbar .m-enq'); await mp.waitForTimeout(900); ok(await mp.isVisible('#p-flight'),'mobile Enquire opens the enquiry panel');
 // legacy anchors deep-link
 const m2=await b.newContext({...devices['iPhone 13']}); const mp2=await m2.newPage(); await mp2.goto(BASE+'#packages',{waitUntil:'networkidle'}); await mp2.waitForTimeout(2500); const t2=await mp2.$eval('#tourism',e=>Math.round(e.getBoundingClientRect().top)); ok(Math.abs(t2)<200,'legacy #packages lands on tourism ('+t2+')');
 await m.close(); await b.close();
 console.log(R.join('\n')); console.log(`\n${pass} passed, ${fail} failed`);
})();
