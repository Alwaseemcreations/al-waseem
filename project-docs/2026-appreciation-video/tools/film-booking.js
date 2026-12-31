// films the live booking form frame by frame (30 fps). Nothing is submitted: WhatsApp is never opened.
const {chromium}=require('playwright');(async()=>{const o=process.argv[2];const b=await chromium.launch({args:['--lang=en-GB'],env:{...process.env,LANG:'en_GB.UTF-8',LANGUAGE:'en_GB'},proxy:{server:process.env.HTTPS_PROXY}});
const c=await b.newContext({viewport:{width:390,height:773},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'en-GB'});const p=await c.newPage();p.setDefaultTimeout(12000);
await p.goto('https://alwaseemglobal.com.ng/egypt-tour-packages/',{waitUntil:'load',timeout:45000});await p.waitForTimeout(1000);
let n=0;const taps=[];const shot=async()=>p.screenshot({path:`${o}/${String(n++).padStart(4,'0')}.jpg`,type:'jpeg',quality:86});
const hold=async k=>{await shot();const fs=require('fs');const src=`${o}/${String(n-1).padStart(4,'0')}.jpg`;for(let i=1;i<k;i++)fs.copyFileSync(src,`${o}/${String(n++).padStart(4,'0')}.jpg`)};
const E=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;const Y=()=>p.evaluate(()=>scrollY);const go=y=>p.evaluate(v=>scrollTo({top:v,behavior:'instant'}),y);
const scroll=async(to,k)=>{const a=await Y();for(let i=1;i<=k;i++){await go(a+(to-a)*E(i/k));await shot()}};
const L=q=>p.locator(q);const F=x=>L(`#tour-package [name="${x}"]`);const top=async l=>(await l.boundingBox()).y+await Y();
const tap=async(l,name)=>{const r=await l.boundingBox();taps.push([name,n,r.x+r.width/2,r.y+r.height/2])};
await hold(16);const vb=L('.pkg.vip button');await scroll(await top(L('.pkg.vip'))-130,42);await hold(16);await tap(vb,'vip');await hold(6);
const y0=await Y();await vb.click();await p.waitForTimeout(1100);const y1=await Y();await go(y0);await scroll(y1,22);await hold(4);
for(const[k,v]of[['Full name','Your Name'],['Nationality','Nigerian'],['WhatsApp number','+234 801 234 5678'],['Departure country','Nigeria'],['Departure city','Lagos']]){for(let i=3;i<v.length+3;i+=3){await F(k).evaluate((e,x)=>{e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}))},v.slice(0,i));await shot()}await F(k).evaluate(e=>e.dispatchEvent(new Event('blur')));await p.waitForTimeout(200)}
await scroll(await top(F('Departure date'))-330,16);await tap(F('Departure date'),'dep');await hold(26);await F('Departure date').fill('2027-02-12');await F('Departure date').blur();await tap(F('Return date'),'ret');await hold(24);await F('Return date').fill('2027-02-19');await F('Return date').blur();await hold(26);
const ac=F('Accommodation preference');await scroll(await top(ac)-330,20);await tap(ac,'hotel');await hold(8);await ac.selectOption('5-star hotel');await hold(14);await F('Room type').selectOption({index:2});await hold(8);
const sb=L('#tour-package button[type=submit]');await scroll(await top(sb)-480,14);await tap(sb,'quote');await hold(8);await sb.click();await p.waitForTimeout(700);await hold(24);
const ow=p.getByText('Open WhatsApp',{exact:false}).last();await tap(ow,'wa');await hold(14);
require('fs').writeFileSync(o+'/taps.json',JSON.stringify({n,taps}));console.log(n,JSON.stringify(taps));await b.close()})().catch(e=>{console.log(e.message.slice(0,500));process.exit(1)})
