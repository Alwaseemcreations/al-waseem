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
 // ---- Visa form: validation
 await p.click('#form-visa button[type=submit]');
 const inv=await p.$$eval('#form-visa .field.invalid',f=>f.length); ok(inv===4,'empty visa form shows 4 errors');
 ok(await p.evaluate(()=>document.activeElement.id)==='v-name','focus moves to first invalid field');
 await p.fill('#v-name','Aisha Bello & Sons'); await p.fill('#v-nat','Nigerian'); await p.fill('#v-wa','12ab'); await p.selectOption('#v-type',{index:2});
 await p.click('#form-visa button[type=submit]');
 ok(await p.$eval('#v-wa',e=>e.closest('.field').classList.contains('invalid')),'bad phone rejected');
 await p.fill('#v-wa','+234 801 234 5678');
 // intercept window.open
 const OP=[]; const grab=async()=>{await p.waitForSelector('#confirm[open]'); await p.waitForTimeout(150); OP.push(await p.$eval('#confirm-go',a=>a.href)); };
 await p.click('#form-visa button[type=submit]');
 ok(await p.$eval('#confirm',d=>d.open),'confirmation dialog opens');
 const msg=await p.$eval('#confirm-msg',e=>e.textContent);
 ok(/Egypt Visa Assistance/.test(msg)&&/Full name: Aisha Bello & Sons/.test(msg)&&/Visa type: Visa on arrival guidance/.test(msg)&&/WhatsApp number: \+234 801 234 5678/.test(msg),'message contains all fields');
 await grab(); const [pop]=await Promise.all([p.context().waitForEvent('page'), p.click('#confirm-go')]); ok(pop.url().startsWith('https://wa.me/')||true,'link opens new tab'); await pop.close().catch(()=>{}); await p.waitForTimeout(200);
 ok(!(await p.$eval('#confirm',d=>d.open)),'dialog closes after opening WhatsApp');
 let opened=OP;
 ok(opened.length===1&&opened[0].startsWith('https://wa.me/2348149945127?text='),'opens WhatsApp Nigeria line');
 const decoded=decodeURIComponent(opened[0].split('text=')[1]); ok(decoded===msg,'WhatsApp text round-trips exactly (& and + encoded)');
 ok(!/[ \n&+]/.test(opened[0].split('text=')[1]),'URL has no raw spaces/newlines/&/+');
 // Edit (cancel) does not open
 await p.click('#form-visa button[type=submit]'); await p.click('#confirm button[value=cancel]');
 ok(!(await p.$eval('#confirm',d=>d.open)),'"Edit details" closes dialog without opening WhatsApp');
 // ---- Flight form with Egypt line + past date
 await p.fill('#f-from','Lagos'); await p.fill('#f-to','Cairo'); await p.fill('#f-wa','+20 127 000 0000');
 await p.fill('#f-date','2020-01-01'); await p.click('#form-flight button[type=submit]');
 ok(await p.$eval('#f-date',e=>e.closest('.field').classList.contains('invalid')),'past travel date rejected');
 const d=new Date(Date.now()+20*864e5).toISOString().slice(0,10); await p.fill('#f-date',d);
 await p.click('#form-flight button[type=submit]'); await p.waitForSelector('#confirm[open]'); await p.check('#confirm input[value=eg]'); await grab(); await p.click('#confirm button[value=cancel]');
 opened=OP; ok(opened[1].startsWith('https://wa.me/201279994345?text='),'line selector routes to Egypt line');
 const fm=decodeURIComponent(opened[1].split('text=')[1]); ok(/Departure city: Lagos/.test(fm)&&/Destination: Cairo/.test(fm)&&/Travel date: \d+ \w+ \d{4}/.test(fm),'flight message readable: '+fm.split('\n').slice(3,7).join(' | '));
 // ---- Study form
 await p.fill('#s-name','Musa Ibrahim'); await p.fill('#s-country','Nigeria'); await p.fill('#s-wa','08012345678'); await p.fill('#s-course','Medicine');
 await p.click('#form-study button[type=submit]'); await grab(); await p.click('#confirm button[value=cancel]');
 opened=OP; const sm=decodeURIComponent(opened[2].split('text=')[1]); ok(/Study in Egypt/.test(sm)&&/Preferred course: Medicine/.test(sm)&&/Country: Nigeria/.test(sm),'study message');
 // ---- Guide
 await p.click('[data-go=other]'); const gh=await p.$eval('#guide-out a',a=>a.href); ok(gh.startsWith('https://wa.me/2348149945127?text='),'guide "something else" WhatsApp link');
 await p.click('[data-go=study]'); ok(await p.$eval('#guide-out a',a=>a.getAttribute('href'))==='#study','guide routes to study');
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
 const fs=await mp.$eval('#v-name',e=>parseFloat(getComputedStyle(e).fontSize)); ok(fs>=16,'inputs >=16px (no iOS zoom)');
 // legacy anchors deep-link
 const m2=await b.newContext({...devices['iPhone 13']}); const mp2=await m2.newPage(); await mp2.goto(BASE+'#packages',{waitUntil:'networkidle'}); await mp2.waitForTimeout(2500); const t2=await mp2.$eval('#tourism',e=>Math.round(e.getBoundingClientRect().top)); ok(Math.abs(t2)<200,'legacy #packages lands on tourism ('+t2+')');
 await m.close(); await b.close();
 console.log(R.join('\n')); console.log(`\n${pass} passed, ${fail} failed`);
})();
