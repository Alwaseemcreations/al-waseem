// LAGOS TO CAIRO film. Times are seconds.
const DUR=46;
/* ---------- background ---------- */
const bg=document.createElement('canvas');bg.width=1080;bg.height=1920;stage.appendChild(bg);const g=bg.getContext('2d');
const cuts=[7.4,12.6,16.8,18.7,31.4,35.3,39];
const IV0=900,IV1=901;
function star8(c,x,y,r,rot,n=8){c.beginPath();for(let j=0;j<2;j++){for(let i=0;i<=4;i++){const a=rot+j*Math.PI/4+i*Math.PI/2;c[i?'lineTo':'moveTo'](x+Math.cos(a)*r,y+Math.sin(a)*r)}}c.stroke()}
function rays(t,cx,cy,col,al){g.save();g.translate(cx,cy);g.rotate(t*.05);const n=26;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,w=Math.PI/n*(.75+.35*rnd(i));const gr=g.createRadialGradient(0,0,90,0,0,1500);gr.addColorStop(0,`rgba(${col},0)`);gr.addColorStop(.25,`rgba(${col},${al})`);gr.addColorStop(1,`rgba(${col},${al*.25})`);g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*1700,Math.sin(a)*1700);g.lineTo(Math.cos(a+w)*1700,Math.sin(a+w)*1700);g.fill()}g.restore()}
function drawBg(t){let pulse=0;for(const c of cuts)if(t>=c)pulse=Math.max(pulse,Math.exp(-(t-c)*4.2));
 const cy=900+Math.sin(t*.4)*60,fin=seg(t,39,40.5);
 let gr=g.createRadialGradient(540,cy,40,540,cy,1250);const mix=(a,b)=>a.map((v,i)=>Math.round(lerp(v,b[i],pulse*.55)));
 gr.addColorStop(0,`rgb(${mix([21,142,94],[62,190,135])})`);gr.addColorStop(.42,`rgb(${mix([11,97,62],[20,130,86])})`);gr.addColorStop(1,'rgb(3,38,24)');g.fillStyle=gr;g.fillRect(0,0,1080,1920);
 rays(t,540,cy,'214,255,232',.085+.05*fin+.05*pulse);
 g.strokeStyle='rgba(232,197,115,.055)';g.lineWidth=2;for(let y=0;y<9;y++)for(let x=0;x<5;x++)star8(g,x*270+(y%2?135:0),y*240-((t*9)%480)+ (0),92,t*.03);
 gr=g.createRadialGradient(540,960,620,540,960,1200);gr.addColorStop(0,'rgba(0,20,12,0)');gr.addColorStop(1,'rgba(0,20,12,.55)');g.fillStyle=gr;g.fillRect(0,0,1080,1920);
 // ivory disc for the gratitude scene
 const r=0;
 if(r>1){g.save();g.beginPath();g.arc(540,960,r,0,7);g.clip();gr=g.createRadialGradient(540,700,60,540,900,1300);gr.addColorStop(0,'#FFFDF6');gr.addColorStop(.55,'#F7F0DD');gr.addColorStop(1,'#E9DDBB');g.fillStyle=gr;g.fillRect(0,0,1080,1920);
  rays(t*.5,540,700,'214,176,84',.10);g.strokeStyle='rgba(176,131,36,.17)';g.lineWidth=2.4;for(let y=0;y<9;y++)for(let x=0;x<5;x++){const X=x*270+(y%2?135:0),Y=y*240;star8(g,X,Y,96,Math.PI/8);star8(g,X,Y,52,Math.PI/8)}
  const lx=lerp(-600,1700,seg(t,30.8,36));gr=g.createLinearGradient(lx-320,0,lx+320,240);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.5,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,1080,1920);
  g.restore();g.strokeStyle='rgba(232,197,115,.95)';g.lineWidth=14;g.beginPath();g.arc(540,960,r,0,7);g.stroke()}
 const n=Math.round(46+70*fin+40*(1-seg(t,3.5,5)));for(let i=0;i<n;i++){const sp=16+40*rnd(i,3),x=1080*rnd(i,1)+Math.sin(t*.6+i)*26,y=1960-((rnd(i,2)*1960+t*sp)%1960),s=1.6+4.2*rnd(i,4),tw=.35+.65*Math.abs(Math.sin(t*(1+rnd(i,5))+i));g.fillStyle=`rgba(${r>900?'190,140,40':'240,208,130'},${.55*tw})`;g.beginPath();g.arc(x,y,s,0,7);g.fill()}
 // finale / opening light burst
 for(const b of [31.5,40.0,42.6]){const k=t-b;if(k>0&&k<1.3){const R=eo(k/1.3)*900;g.strokeStyle=`rgba(240,208,130,${.5*(1-k/1.3)})`;g.lineWidth=22*(1-k/1.3)+1;g.beginPath();g.arc(540,b<35?820:640,R,0,7);g.stroke()}}}
hooks.push(drawBg);
/* ---------- reusable objects ---------- */
const passport=`<div class="pass"><b>PASSPORT</b><div class="em">${ICONS.globe.replace('stroke-width="2"','stroke-width="1"')}</div><div class="chip"></div></div>`;
const bpass=`<div class="bp"><div class="l"><div class="hd"><span>BOARDING PASS</span>${ic('plane')}</div><div class="rt"><span>LOS</span>${ic('plane-takeoff')}<span>CAI</span></div><div class="mt"><div><small>FROM</small><b>Lagos</b></div><div><small>CLASS</small><b>Economy</b></div><div style="text-align:right"><small>TO</small><b>Cairo</b></div></div></div><div class="r"><div class="hd"></div><div class="bar"></div><small style="text-align:center">ADMIT ONE</small></div></div>`;
let sgN=0;const suitcase=()=>`<svg viewBox="0 0 300 440" style="width:300px;height:440px"><defs><linearGradient id="sg${++sgN}" x1="0" x2="1"><stop offset="0" stop-color="#C08E2E"/><stop offset=".25" stop-color="#F3D992"/><stop offset=".7" stop-color="#DDB45A"/><stop offset="1" stop-color="#A37722"/></linearGradient></defs><ellipse cx="150" cy="428" rx="130" ry="11" fill="#00180d" opacity=".35"/><path d="M100 90V20q0-10 10-10h80q10 0 10 10v70" fill="none" stroke="#dfe6e2" stroke-width="12"/><rect x="45" y="402" width="34" height="26" rx="9" fill="#14211b"/><rect x="221" y="402" width="34" height="26" rx="9" fill="#14211b"/><rect x="22" y="84" width="256" height="326" rx="34" fill="url(#sg${sgN})"/>${[62,100,138,176,214].map(x=>`<rect x="${x}" y="104" width="22" height="286" rx="11" fill="#fff" opacity=".2"/><rect x="${x+20}" y="104" width="4" height="286" fill="#6d4d10" opacity=".25"/>`).join('')}<rect x="112" y="72" width="76" height="24" rx="10" fill="#14211b"/><rect x="22" y="236" width="256" height="9" fill="#7d5a18" opacity=".45"/><circle cx="212" cy="172" r="34" fill="#0B5D3B"/><g transform="translate(192,152) scale(1.65)" fill="none" stroke="#F3D992" stroke-width="2">${ICONS.plane.replace(/<\/?svg[^>]*>/g,'')}</g></svg>`;
const plane=(n,w)=>`<img src="../assets/cutouts/${n}.png" style="width:${w}px;display:block;filter:drop-shadow(0 40px 30px rgba(0,20,12,.4))">`;
const tag=(i,x)=>ic(i)+x;
const box=(w,h)=>`width:${w}px;height:${h}px`;
const MONTHS='JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER'.split(' ');
function page(y,m,mark){const f=new Date(Date.UTC(y,m,1)).getUTCDay(),n=new Date(Date.UTC(y,m+1,0)).getUTCDate();let h='SMTWTFS'.split('').map(d=>`<em>${d}</em>`).join('')+'<span></span>'.repeat(f);for(let d=1;d<=n;d++)h+=`<span class="${mark==d?'k':''}">${d}</span>`;return `<div class="top"><span>${MONTHS[m]}</span><b>${y}</b></div><div class="gd">${h}</div>`}
// flip calendar: pages=[html,flipAwayTime]
function calendar(sc,o,pages){const r=it(sc,{...o,cls:'cal',html:'<div class="rings"><s></s><s></s><s></s></div>'});const ps=pages.map(([h,t],i)=>{const e=div(r.e,'pg',h);e.style.zIndex=pages.length-i;return[e,t]});
 r.fn=(p,t)=>{ps.forEach(([e,ft],i)=>{const q=seg(t,ft,ft+.24);const prev=i?ps[i-1][1]:-1;e.style.display=q>=1||t<prev-.02?'none':'';e.style.transform=`rotateX(${ei(q)*96}deg)`;e.style.filter=q>0?`brightness(${1-.4*q})`:''})};return r}
/* ---------- globe ---------- */
const land=topojson.feature(LAND,LAND.objects.land);
const C={LOS:[3.4,6.5],CAI:[31.2,30],DXB:[55.3,25.2],LHR:[-.4,51.5],IST:[28.9,41],JNB:[28,-26.2],JED:[39.2,21.5],CDG:[2.4,48.9]};
function route(c,pr,a,b,q,lift,col,lw){const A=pr(C[a]),B=pr(C[b]);if(!A||!B)return;const mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2-lift*Math.hypot(A[0]-B[0],A[1]-B[1]);const P=u=>[(1-u)**2*A[0]+2*u*(1-u)*mx+u*u*B[0],(1-u)**2*A[1]+2*u*(1-u)*my+u*u*B[1]];
 c.save();c.lineCap='round';c.strokeStyle=col;c.shadowColor='rgba(255,214,120,.9)';c.shadowBlur=16;c.lineWidth=lw;c.beginPath();for(let i=0;i<=40*q;i++){const p=P(i/40);c[i?'lineTo':'moveTo'](...p)}c.lineTo(...P(q));c.stroke();c.shadowBlur=0;
 if(q>0&&q<1){const p=P(q),p2=P(Math.min(1,q+.02)),an=Math.atan2(p2[1]-p[1],p2[0]-p[0]);c.translate(...p);c.rotate(an);c.fillStyle='#fff';c.beginPath();c.moveTo(20,0);c.lineTo(-4,5);c.lineTo(-10,20);c.lineTo(-15,20);c.lineTo(-11,4);c.lineTo(-18,3);c.lineTo(-22,9);c.lineTo(-25,9);c.lineTo(-22,0);c.lineTo(-25,-9);c.lineTo(-22,-9);c.lineTo(-18,-3);c.lineTo(-11,-4);c.lineTo(-15,-20);c.lineTo(-10,-20);c.lineTo(-4,-5);c.fill()}c.restore()}
function pin(c,p,k,t,s=1){if(k<=0)return;const z=spring(k,12,7)*s;c.save();c.translate(p[0],p[1]);const pu=(t*1.1+p[0]*.01)%1;c.strokeStyle=`rgba(232,197,115,${1-pu})`;c.lineWidth=4;c.beginPath();c.ellipse(0,0,38*pu*s,17*pu*s,0,0,7);c.stroke();c.scale(z,z);c.fillStyle='#E8C573';c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-8,-16,-23,-26,-23,-42);c.arc(0,-42,23,Math.PI,0);c.bezierCurveTo(23,-26,8,-16,0,0);c.fill();c.stroke();c.fillStyle='#0B5D3B';c.beginPath();c.arc(0,-42,9,0,7);c.fill();c.restore()}
function globe(sc,o,R,T,spin){const S=R*2+160;const r=it(sc,{fl:4,...o,html:`<canvas width="${S}" height="${S}" style="position:static;display:block"></canvas>`});const c=r.e.firstChild.getContext('2d');
 r.fn=(p,t)=>{c.clearRect(0,0,S,S);const m=S/2,pr=d3.geoOrthographic().translate([m,m]).scale(R).clipAngle(90).rotate([spin(t),-20,0]),path=d3.geoPath(pr,c);
  let a=c.createRadialGradient(m,m,R*.95,m,m,R+78);a.addColorStop(0,'rgba(232,197,115,.55)');a.addColorStop(1,'rgba(232,197,115,0)');c.fillStyle=a;c.beginPath();c.arc(m,m,R+78,0,7);c.fill();
  a=c.createRadialGradient(m-R*.35,m-R*.45,R*.1,m,m,R);a.addColorStop(0,'#1fae78');a.addColorStop(.55,'#0B6742');a.addColorStop(1,'#03301e');c.fillStyle=a;c.beginPath();c.arc(m,m,R,0,7);c.fill();
  c.strokeStyle='rgba(255,255,255,.12)';c.lineWidth=1.5;c.beginPath();path(d3.geoGraticule10());c.stroke();c.fillStyle='rgba(247,240,221,.93)';c.beginPath();path(land);c.fill();
  a=c.createRadialGradient(m-R*.35,m-R*.45,R*.4,m,m,R);a.addColorStop(0,'rgba(0,30,18,0)');a.addColorStop(1,'rgba(0,30,18,.55)');c.fillStyle=a;c.beginPath();c.arc(m,m,R,0,7);c.fill();
  T.forEach(([x,y,t0])=>route(c,pr,x,y,eio(seg(t,t0,t0+.9)),.42,'#F6CF73',7));const seen={};T.forEach(([x,y,t0])=>{if(!seen[x]){seen[x]=1;pin(c,pr(C[x]),t-t0+.25,t)}if(!seen[y]){seen[y]=1;pin(c,pr(C[y]),t-t0-.8,t)}})};return r}
/* ---------- devices with the real website ---------- */
const site=n=>`<img data-n="${n}" src="../assets/site/${n}.jpg">`;
function views(root,list){// list=[name,from,[ [t,scrollPx], ...]]
 return t=>{list.forEach(([n,from,kf],i)=>{const e=root.querySelector(`[data-n="${n}"]`);const next=list[i+1]?list[i+1][1]+.12:99;e.style.display=t>=from&&t<next?'':'none';e.style.zIndex=i;e.style.opacity=i?seg(t,from,from+.1):1;let y=kf[0][1];for(let j=1;j<kf.length;j++)y=lerp(y,kf[j][1],eio(seg(t,kf[j-1][0],kf[j][0])));e.style.top=-y+'px'})}}
function laptop(sc,o,list,url){const r=it(sc,{...o,cls:'lap',html:`<div class="lid"><div class="scr"><div class="brow"><u style="background:#e0695e"></u><u style="background:#e6bd52"></u><u style="background:#53b567"></u><span>${url}</span></div><div class="vw">${list.map(l=>site(l[0])).join('')}</div></div></div><div class="base"></div>`});const v=views(r.e,list),lid=r.e.querySelector('.lid'),vw=r.e.querySelector('.vw');
 r.fn=(p,t,k)=>{v(t);const q=eo(seg(k,.25,.95));lid.style.transform=`rotateX(${lerp(-88,0,q)}deg)`;vw.style.opacity=seg(k,.7,1.0)};return r}
function phone(sc,o,w,h,inner){return it(sc,{...o,cls:'ph',css:box(w,h),html:`<div class="scr">${inner}<div class="isl"></div></div>`})}
function planeFly(s,n,w,t0,t1,a,b,extra={}){return it(s,{in:t0,out:t1,fx:'none',fl:0,html:plane(n,w),...extra,fn:(p,t)=>{const q=(extra.e||(x=>x))(seg(t,t0,t1));return{x:lerp(a[0],b[0],q),y:lerp(a[1],b[1],q),s:lerp(a[2],b[2],q),rot:lerp(a[3]||0,b[3]||0,q),op:1}}})}

/* ---------- full-screen shots ---------- */
const shade='<div style="position:absolute;inset:0;background:linear-gradient(rgba(3,38,24,.78),rgba(3,38,24,.12) 26%,rgba(3,38,24,0) 60%,rgba(3,38,24,.72))"></div>';
function photo(sc,n,a,b,s0,s1,y0,y1){const d=div(sc.e,'','');d.style.cssText=`position:absolute;inset:0;overflow:hidden`;d.innerHTML=`<img src="../assets/photos/${n}.jpg" style="position:absolute;left:0;top:0;width:1080px;height:1920px;object-fit:cover;transform-origin:52% 55%">${shade}`;const i=d.firstChild;hooks.push(t=>{if(t<a||t>b)return;const q=(t-a)/(b-a);i.style.transform=`scale(${lerp(s0,s1,q)}) translateY(${lerp(y0,y1,q)}px)`});return d}
const models={};function shot3d(sc,kind,a,b){const d=div(sc.e,'','');d.style.cssText='position:absolute;inset:0';const m=models[kind]=makeBridge(kind,1080,1920);d.appendChild(m.canvas);d.insertAdjacentHTML('beforeend',shade.replace('.78','.5').replace('.12','.04').replace('.72','.45'));hooks.push(t=>{if(t<a||t>b)return;const q=(t-a)/(b-a);m.render(clamp(lerp(q,q*q*(3-2*q),.35)),t)})}
let s;
/* 1 · Lagos: real aerial photograph */
s=scene(0,3.0,'zoom');photo(s,'lagos-tall',0,3.4,1.02,1.32,0,-90);
hl(s,[[['LAGOS',.55]],[['NIGERIA',.95,'g']]],{y:455,size:180,rot:-2});
it(s,{y:690,in:1.35,cls:'pill',rot:-2,css:'font-size:44px;padding:16px 34px 16px 16px',html:tag('map-pin','Your journey starts here')});
/* 2 · Lagos bridge fly-through */
s=scene(3.0,7.4,'zoom');shot3d(s,'lagos',3.0,7.75);
it(s,{y:1640,in:3.5,out:6.3,fx:'fade',cls:'tag',rot:0,fl:3,css:'font-size:42px',html:tag('map-pin','Lekki–Ikoyi Link Bridge')});
/* 3 · the search */
s=scene(7.4,12.55,'zoom');
hl(s,[[['Going',7.55,'s'],['to',7.7,'s'],['CAIRO?',7.85,'c']],[['Just',8.2,'s'],['SEARCH',8.4,'g']]],{y:420,size:138});
const sr=it(s,{y:1045,in:7.75,fx:'up',rot:0,fl:4,html:`<div style="width:980px;height:860px;background:#fff;border-radius:52px;box-shadow:0 14px 0 var(--gold2),0 40px 70px rgba(0,22,12,.5);position:relative;color:#1d2b24;font-family:Manr">
<div style="position:absolute;left:44px;right:44px;top:44px;height:124px;border-radius:64px;border:3px solid #dfe5e0;box-shadow:0 8px 24px rgba(10,50,30,.12);display:flex;align-items:center;gap:22px;padding:0 34px;font-weight:700;font-size:54px"><i style="width:52px;height:52px;color:#0E7A4F;flex:none">${ICONS.search}</i><span class="q1"></span><u style="width:4px;height:60px;background:#0B5D3B;margin-left:-14px"></u></div>
<div class="res" style="position:absolute;left:44px;right:44px;top:212px"><div class="r0" style="border-radius:34px;padding:32px 34px;background:#F2F8F4;border:4px solid #0E7A4F"><div style="display:flex;align-items:center;gap:20px;font-weight:700;font-size:29px;line-height:1.25;color:#33463b"><b style="width:76px;height:76px;border-radius:50%;background:#fff;display:grid;place-items:center;border:2px solid #dbe6df"><img src="../assets/brand/mark.svg" style="width:46px;height:52px;object-fit:contain"></b><span>AL WASEEM Global Solutions<br><small style="font-size:25px;color:#5c6f64">alwaseemglobal.com.ng › flights</small></span></div><div style="font-weight:800;font-size:43px;line-height:1.18;color:#0B5D3B;margin:22px 0 14px">Nigeria to Egypt Flights: Lagos &amp; Abuja to Cairo</div><div style="font-weight:600;font-size:29px;line-height:1.38;color:#4b5d53">Flight tickets and reservations from Lagos, Abuja and Kano to Cairo. Request a quote on WhatsApp.</div></div>
${[0,1].map(()=>`<div class="r1" style="padding:26px 34px 0"><div style="height:22px;width:46%;border-radius:11px;background:#e3e9e5"></div><div style="height:18px;width:88%;border-radius:9px;background:#eef2ef;margin-top:16px"></div></div>`).join('')}</div></div>`});
const Q='Lagos - Cairo',q1=sr.e.querySelector('.q1'),qc=sr.e.querySelector('u'),r0=sr.e.querySelector('.r0'),r1=[...sr.e.querySelectorAll('.r1')];
sr.fn=(p,t)=>{q1.textContent=Q.slice(0,Math.round(Q.length*seg(t,8.5,9.75)));qc.style.opacity=t<9.9&&(t*2.4%1)<.6?1:0;[r0,...r1].forEach((e,i)=>{const z=spring(t-10.05-i*.1,11,9);e.style.opacity=clamp(z*2);e.style.transform=`translateY(${(1-z)*70}px) scale(${i?1:1-.03*Math.max(0,1-Math.abs(t-12.0)/.13)})`})};
function cursor(sc,K,C){const c=it(sc,{in:K[0][0],fx:'fade',fl:0,css:'width:92px;height:92px;filter:drop-shadow(0 8px 8px rgba(0,0,0,.45))',html:'<svg viewBox="0 0 24 24" fill="#fff" stroke="#0a2c1c" stroke-width="1.4"><path d="M4 2l16 9-7 2-3 7z"/></svg>'});c.fn=(p,t)=>{let x=K[0][1],y=K[0][2];for(let i=1;i<K.length;i++){const q=eio(seg(t,K[i-1][0],K[i][0]));x=lerp(x,K[i][1],q);y=lerp(y,K[i][2],q)}let k=0;for(const z of C)k=Math.max(k,1-Math.abs(t-z)/.14);p.x=x;p.y=y;p.s=1-.25*clamp(k);return p}}
cursor(s,[[10.5,930,1560],[11.75,650,1050],[13,650,1050]],[12.0]);
it(s,{y:1620,in:10.5,cls:'tag',rot:-2,html:tag('badge-check','FOUND: AL WASEEM')});
/* 4 · the real website */
s=scene(12.6,16.75,'left');
hl(s,[[['Book',12.75,'s'],['your',12.9,'s'],['TRIP',13.05,'c']],[['with',13.4,'s'],['AL',13.55,'g'],['WASEEM',13.7,'g']]],{y:410,size:124});
{const w=560,h=1180,k=(w-26)/780;const ph=phone(s,{y:1185,in:12.65,fx:'up',rot:-3,fl:8},w,h,`<div style="position:absolute;left:0;right:0;top:0;height:52px;background:#fff;z-index:7"></div><div style="position:absolute;inset:52px 0 0"><img class="fl" src="../assets/site/m_flights.jpg"><div class="ring" style="position:absolute;left:14px;right:14px;height:127px;border:7px solid #E0B04A;border-radius:26px;box-shadow:0 0 0 1200px rgba(3,38,24,.38);z-index:4"></div></div><div style="position:absolute;left:0;right:0;bottom:0;height:7.7%;z-index:8;overflow:hidden"><img src="../assets/site/m_home_top.jpg" style="bottom:0;top:auto"></div>`);
const im=ph.e.querySelector('.fl'),ring=ph.e.querySelector('.ring'),ry=2408*k;ph.fn=(p,t)=>{const y=lerp(0,ry-430,eio(seg(t,13.5,14.9)));im.style.top=-y+'px';ring.style.top=ry-y+'px';ring.style.opacity=seg(t,14.95,15.15)}}
cursor(s,[[14.4,930,1500],[15.2,690,1085],[17,690,1085]],[15.45]);
[['plane-takeoff',140,900,13.6,'g'],['stamp',945,960,13.8],['bed-double',135,1390,14.0],['headset',950,1420,14.2,'g']].forEach(([i,x,y,t,c])=>it(s,{x,y,in:t,cls:'tile '+(c||''),html:ICONS[i],rot:x<540?-8:8,fl:13}));
/* 5 · visa done, ticket booked */
s=scene(16.8,18.7,'left');
hl(s,[[['VISA',16.95,'c']],[['DONE',17.4,'g']]],{y:460,size:170});
it(s,{x:430,y:1030,in:16.85,fx:'left',cls:'card',css:box(700,700),rot:-4,html:img('visa')});
it(s,{x:800,y:1170,in:17.1,fx:'right',rot:10,html:passport,s:1.12});
it(s,{x:560,y:1390,in:17.6,fx:'thump',rot:-10,fl:2,cls:'stp',html:'VISA APPROVED'});
it(s,{x:900,y:760,in:17.75,cls:'tile g',rot:9,html:ICONS['check-check']});
s=scene(18.75,20.65,'zoom');
hl(s,[[['TICKET',18.9,'c']],[['BOOKED',19.3,'g']]],{y:460,size:160});
it(s,{y:980,in:18.8,fx:'right',cls:'card',css:box(880,640),rot:3,html:img('wing')});
it(s,{y:1300,in:19.1,fx:'up',rot:-5,s:1.22,html:bpass});
it(s,{y:1640,in:19.55,cls:'tag',rot:2,html:tag('calendar-check','READY TO FLY')});
/* 6 · the flight */
s=scene(20.7,24.75,'zoom');photo(s,'clouds-tall',20.6,25.2,1.35,1.05,-120,60);
hl(s,[[['LAGOS',20.95],['TO',21.2,'s']],[['CAIRO',21.4,'g']]],{y:460,size:176});
planeFly(s,'side',980,20.75,25.0,[-560,1500,.85,4],[1060,860,1.2,-7],{e:x=>1-Math.pow(1-x,1.6)});
{const r=it(s,{y:1600,in:21.1,fx:'fade',fl:0,html:'<canvas width="1080" height="420" style="position:static;display:block"></canvas>'}),c=r.e.firstChild.getContext('2d');r.fn=(p,t)=>{c.clearRect(0,0,1080,420);const A=[150,330],B=[930,330],q=eio(seg(t,21.4,24.3)),P=u=>[lerp(A[0],B[0],u),330-4*190*u*(1-u)];c.setLineDash([4,20]);c.lineCap='round';c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=6;c.beginPath();for(let i=0;i<=60;i++)c[i?'lineTo':'moveTo'](...P(i/60));c.stroke();c.setLineDash([]);c.strokeStyle='#F6CF73';c.lineWidth=10;c.beginPath();for(let i=0;i<=60*q;i++)c[i?'lineTo':'moveTo'](...P(i/60));c.stroke();pin(c,A,t-21.1,t,1.3);pin(c,B,t-21.3,t,1.3);c.font='900 44px Mont';c.fillStyle='#fff';c.textAlign='center';c.fillText('LOS',A[0],400);c.fillText('CAI',B[0],400)}}
/* 7 · arrival: announcement slot 25.0 - 31.0 */
s=scene(24.8,29.3,'zoom');shot3d(s,'cairo',24.8,29.7);
it(s,{y:300,in:25.0,out:27.0,fx:'drop',ofx:'up',cls:'tag',rot:0,fl:3,css:'font-size:42px',html:tag('plane-landing','LANDED · CAIRO (CAI)')});
hl(s,[[['WELCOME',26.2]],[['TO',26.6,'s'],['CAIRO',26.8,'g']]],{y:1520,size:168});
s=scene(29.3,31.35,'zoom');photo(s,'pyramids-tall',29.2,31.8,1.0,1.18,0,-30);
hl(s,[[['CAIRO',29.45]],[['EGYPT',29.7,'g']]],{y:500,size:200});
it(s,{y:745,in:29.95,fx:'fade',fl:0,css:'font:800 92px/1.3 CairoF;color:#fff;text-shadow:0 5px 18px rgba(0,30,18,.6);white-space:nowrap;direction:rtl',html:'أهلاً بكم في القاهرة'});
/* 8 · the advert */
s=scene(31.4,35.3,'shrink');
hl(s,[[['Your',31.6,'s'],['BRIDGE',31.8,'c']],[['to',32.15,'s'],['EGYPT',32.35,'g']]],{y:410,size:138});
[['visa','stamp','VISA<br>ASSISTANCE'],['wing','ticket','FLIGHT<br>RESERVATIONS'],['room','bed-double','HOTEL<br>RESERVATIONS'],['pyramid','tree-palm','TOUR<br>PACKAGES'],['study','book-open','STUDY<br>IN EGYPT'],['handshake','headset','TRAVEL<br>CONSULTATION']].forEach(([p,i,l],j)=>it(s,{x:j%2?785:295,y:760+Math.floor(j/2)*400,in:32.0+j*.24,fx:['left','right'][j%2],cls:'card svc',css:box(460,370),rot:[-2.5,2,1.5,-2,-1.5,2.5][j],html:img(p)+`<div class="cap">${ic(i)}<span>${l}</span></div>`,fl:8}));
s=scene(35.35,38.95,'shrink');
hl(s,[[['Talk',35.5,'s'],['to',35.62,'s'],['US',35.75,'c']],[['ON',36.0,'s'],['WHATSAPP',36.15,'g']]],{y:420,size:128});
phone(s,{y:1010,in:35.4,fx:'up',rot:-3,fl:8},430,800,'<div style="position:absolute;left:0;right:0;top:0;height:44px;background:#fff;z-index:7"></div><div style="position:absolute;inset:44px 0 0"><img src="../assets/site/m_home.jpg" style="top:0"></div>');
[['plane',150,820,36.1],['stamp',930,860,36.25,'g'],['bed-double',150,1180,36.4,'g'],['tree-palm',930,1220,36.55]].forEach(([i,x,y,t,c])=>it(s,{x,y,in:t,cls:'tile '+(c||''),html:ICONS[i],rot:x<540?-8:8,fl:13}));
[['Nigeria','+234 814 994 5127',1545,36.5,-1.5],['Egypt','+20 127 999 4345',1695,36.9,1.5]].forEach(([c,n,y,t,r])=>it(s,{y,in:t,fx:r<0?'left':'right',rot:r,fl:4,cls:'tag',css:'font-size:52px;padding:16px 40px 16px 20px',html:ic('message-circle')+`<span><small style="display:block;font-size:27px;font-weight:700;color:#5c6f64;letter-spacing:0">${c}</small>${n}</span>`}));
/* 9 · signature */
s=scene(39.0,99,'none');
{const r=it(s,{y:600,in:39.05,fx:'none',fl:0,html:'<canvas width="1080" height="700" style="position:static;display:block"></canvas>'}),c=r.e.firstChild.getContext('2d');r.fn=(p,t)=>{c.clearRect(0,0,1080,700);const q=eio(seg(t,39.3,41.3)),A=[130,365],B=[950,365],P=u=>[lerp(A[0],B[0],u),365-4*257*u*(1-u)];c.lineCap='round';c.lineWidth=2;c.strokeStyle='rgba(240,205,121,.28)';for(let i=6;i<90*q-1;i+=6){const a=P(i/90);c.beginPath();c.moveTo(...a);c.lineTo(a[0],365);c.stroke()}c.strokeStyle='#F0CD79';c.shadowColor='rgba(255,214,120,.9)';c.shadowBlur=22;c.lineWidth=7;c.beginPath();for(let i=0;i<=90*q;i++)c[i?'lineTo':'moveTo'](...P(i/90));c.stroke();c.shadowBlur=0;pin(c,A,t-39.2,t,1.1);pin(c,B,t-41,t,1.1);c.font='800 30px Mont';c.fillStyle='#F0D48C';c.textAlign='center';c.fillText('LAGOS',A[0]+10,410);c.fillText('CAIRO',B[0]-10,410);if(q>.02){const u=q,a=P(u),b=P(Math.min(1.01,u+.01)),d=Math.atan2(b[1]-a[1],b[0]-a[0]);if(q<1){c.save();c.translate(...a);c.rotate(d);c.scale(1.9,1.9);c.fillStyle='#fff';c.beginPath();[[20,0],[-4,5],[-10,20],[-15,20],[-11,4],[-18,3],[-22,9],[-25,9],[-22,0],[-25,-9],[-22,-9],[-18,-3],[-11,-4],[-15,-20],[-10,-20],[-4,-5]].forEach((v,i)=>c[i?'lineTo':'moveTo'](...v));c.fill();c.restore()}}}}
hl(s,[[['AL',39.5],['WASEEM',39.65]],[['GLOBAL',39.9,'g'],['SOLUTIONS',40.1,'g']]],{y:1110,size:96,rot:0,fl:0});
hl(s,[[['YOUR',40.6],['BRIDGE',40.75],['TO',40.9]],[['GLOBAL',41.05],['CONNECTIONS',41.2]]],{y:1290,size:56,rot:0,fl:0});
it(s,{y:1465,in:41.7,cls:'tag',rot:-1.5,fl:4,css:'background:#E8C573;color:#07351f;box-shadow:0 9px 0 #94701f,0 26px 44px rgba(0,22,12,.4)',html:tag('calendar-check','2027 BOOKINGS ARE OPEN')});
it(s,{y:1640,in:42.2,cls:'url',rot:0,fl:3,css:'width:940px;height:112px;font-size:53px;justify-content:center',html:ic('globe')+'<span>alwaseemglobal.com.ng</span>'});
/* ================= persistent official logo (original SVG artwork, only masked/moved) ================= */
const lg=div(stage,'it');lg.style.cssText='width:820px;height:323px;transform-origin:50% 50%';
const part=(clip,f)=>{const d=div(lg,'');d.style.cssText=`position:absolute;inset:0;overflow:hidden;clip-path:${clip}`;const i=document.createElement('img');i.src=`../assets/brand/${f}.svg`;i.style.cssText='position:absolute;width:820px;height:323px';d.appendChild(i);return i};
const parts=['inset(0 72.5% 0 0)','inset(0 0 62.8% 27.5%)','inset(37.2% 0 36.6% 27.5%)','inset(63.4% 0 0 27.5%)'].map(c=>part(c,'logo-white'));
const green=div(lg,'');green.innerHTML='<img src="../assets/brand/logo.svg" style="width:820px;height:323px">';green.style.cssText='position:absolute;inset:0';
const shine=div(lg,'');shine.style.cssText='position:absolute;inset:0;-webkit-mask:url(../assets/brand/logo-white.svg) 0 0/820px 323px no-repeat;background-repeat:no-repeat';
hooks.push(t=>{const F=39.0,a=F+.1,k=t-a;const reveal=t>=F;
 parts.forEach((p,i)=>{const q=reveal?eo(seg(k,i*.22,i*.22+.7)):1;p.style.transform=i?`translateY(${(1-q)*105}%)`:`translateY(${(1-q)*-100}%)`;});
 const up=1;let x=540,y=lerp(820,130,up),s=lerp(1,.375,up),op=seg(t,.2,.8);if(t>=F-.25&&t<F)op=1-seg(t,F-.25,F-.02);if(t>=F){y=800;s=lerp(.9,.96,eo(seg(k,0,1.4)))+.012*Math.sin(t*1.2)}else y+=0;
 const ivq=0;green.style.opacity=ivq;parts.forEach(p=>p.style.opacity=1-ivq);
 lg.style.zIndex=50;lg.style.opacity=op;lg.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) scale(${s})`;
 let sh=-1;for(const b of [1.2,12.8,25.2,31.6,40.6,42.6,44.2])if(t>=b&&t<b+1)sh=(t-b);shine.style.display=sh<0?'none':'';shine.style.background=`linear-gradient(105deg,transparent ${sh*140-30}%,rgba(255,222,140,.95) ${sh*140-15}%,transparent ${sh*140}%)`});
const fade=div(stage,'');fade.style.cssText='position:absolute;inset:0;background:#03180f;z-index:99;pointer-events:none';
hooks.push(t=>{fade.style.opacity=Math.max(1-seg(t,0,.35),eio(seg(t,45.0,45.9)))});
window.DUR=DUR;window.ready=Promise.all([document.fonts.load('900 40px Mont'),document.fonts.load('700 40px Manr'),...[...document.images].map(i=>i.decode().catch(e=>{throw Error('img '+i.src)})),...[...new Set([...document.querySelectorAll('.im')].map(e=>e.style.backgroundImage.slice(5,-2)))].map(u=>{const i=new Image();i.src=u;return i.decode().catch(e=>{throw Error('bg '+u)})})]);
seek(+(location.hash.slice(1)||0));
