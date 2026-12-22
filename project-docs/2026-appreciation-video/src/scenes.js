// All times are absolute seconds in the finished film. Voice-over starts at OFF.
const OFF=4.3, DUR=64;
/* ---------- background ---------- */
const bg=document.createElement('canvas');bg.width=1080;bg.height=1920;stage.appendChild(bg);const g=bg.getContext('2d');
const cuts=[4.9,12.35,17.25,19.08,20.38,21.66,23.27,25.75,30.1,36.35,40.95,45.25,49.4,52.9];
const IV0=30.05,IV1=36.3;
function star8(c,x,y,r,rot,n=8){c.beginPath();for(let j=0;j<2;j++){for(let i=0;i<=4;i++){const a=rot+j*Math.PI/4+i*Math.PI/2;c[i?'lineTo':'moveTo'](x+Math.cos(a)*r,y+Math.sin(a)*r)}}c.stroke()}
function rays(t,cx,cy,col,al){g.save();g.translate(cx,cy);g.rotate(t*.05);const n=26;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,w=Math.PI/n*(.75+.35*rnd(i));const gr=g.createRadialGradient(0,0,90,0,0,1500);gr.addColorStop(0,`rgba(${col},0)`);gr.addColorStop(.25,`rgba(${col},${al})`);gr.addColorStop(1,`rgba(${col},${al*.25})`);g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*1700,Math.sin(a)*1700);g.lineTo(Math.cos(a+w)*1700,Math.sin(a+w)*1700);g.fill()}g.restore()}
function drawBg(t){let pulse=0;for(const c of cuts)if(t>=c)pulse=Math.max(pulse,Math.exp(-(t-c)*4.2));
 const cy=900+Math.sin(t*.4)*60,fin=seg(t,52.9,54.5);
 let gr=g.createRadialGradient(540,cy,40,540,cy,1250);const mix=(a,b)=>a.map((v,i)=>Math.round(lerp(v,b[i],pulse*.55)));
 gr.addColorStop(0,`rgb(${mix([21,142,94],[62,190,135])})`);gr.addColorStop(.42,`rgb(${mix([11,97,62],[20,130,86])})`);gr.addColorStop(1,'rgb(3,38,24)');g.fillStyle=gr;g.fillRect(0,0,1080,1920);
 rays(t,540,cy,'214,255,232',.085+.05*fin+.05*pulse);
 g.strokeStyle='rgba(232,197,115,.055)';g.lineWidth=2;for(let y=0;y<9;y++)for(let x=0;x<5;x++)star8(g,x*270+(y%2?135:0),y*240-((t*9)%480)+ (0),92,t*.03);
 gr=g.createRadialGradient(540,960,620,540,960,1200);gr.addColorStop(0,'rgba(0,20,12,0)');gr.addColorStop(1,'rgba(0,20,12,.55)');g.fillStyle=gr;g.fillRect(0,0,1080,1920);
 // ivory disc for the gratitude scene
 const r=1300*(t<33?eio(seg(t,IV0,IV0+.75)):1-eio(seg(t,IV1,IV1+.6)));
 if(r>1){g.save();g.beginPath();g.arc(540,960,r,0,7);g.clip();gr=g.createRadialGradient(540,700,60,540,900,1300);gr.addColorStop(0,'#FFFDF6');gr.addColorStop(.55,'#F7F0DD');gr.addColorStop(1,'#E9DDBB');g.fillStyle=gr;g.fillRect(0,0,1080,1920);
  rays(t*.5,540,700,'214,176,84',.10);g.strokeStyle='rgba(176,131,36,.17)';g.lineWidth=2.4;for(let y=0;y<9;y++)for(let x=0;x<5;x++){const X=x*270+(y%2?135:0),Y=y*240;star8(g,X,Y,96,Math.PI/8);star8(g,X,Y,52,Math.PI/8)}
  const lx=lerp(-600,1700,seg(t,30.8,36));gr=g.createLinearGradient(lx-320,0,lx+320,240);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.5,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,1080,1920);
  g.restore();g.strokeStyle='rgba(232,197,115,.95)';g.lineWidth=14;g.beginPath();g.arc(540,960,r,0,7);g.stroke()}
 const n=Math.round(46+70*fin+40*(1-seg(t,3.5,5)));for(let i=0;i<n;i++){const sp=16+40*rnd(i,3),x=1080*rnd(i,1)+Math.sin(t*.6+i)*26,y=1960-((rnd(i,2)*1960+t*sp)%1960),s=1.6+4.2*rnd(i,4),tw=.35+.65*Math.abs(Math.sin(t*(1+rnd(i,5))+i));g.fillStyle=`rgba(${r>900?'190,140,40':'240,208,130'},${.55*tw})`;g.beginPath();g.arc(x,y,s,0,7);g.fill()}
 // finale / opening light burst
 for(const b of [1.0,54.0,57.4]){const k=t-b;if(k>0&&k<1.3){const R=eo(k/1.3)*900;g.strokeStyle=`rgba(240,208,130,${.5*(1-k/1.3)})`;g.lineWidth=22*(1-k/1.3)+1;g.beginPath();g.arc(540,b<2?820:640,R,0,7);g.stroke()}}}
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
/* ================= SCENE 0 · opening signature ================= */
let s=scene(0,4.75,'none');
function planeFly(s,n,w,t0,t1,a,b,extra={}){return it(s,{in:t0,out:t1,fx:'none',fl:0,html:plane(n,w),...extra,fn:(p,t)=>{const q=(extra.e||(x=>x))(seg(t,t0,t1));return{x:lerp(a[0],b[0],q),y:lerp(a[1],b[1],q),s:lerp(a[2],b[2],q),rot:lerp(a[3]||0,b[3]||0,q),op:1}}})}
[['plane',175,480,1.35],['map-pin',905,470,1.5,'g'],['luggage',160,1190,1.65,'g'],['compass',920,1210,1.8]].forEach(([i,x,y,t,c])=>it(s,{x,y,in:t,out:4.35,cls:'tile sm '+(c||''),html:ICONS[i],rot:x<540?-9:9,fl:14}));
it(s,{y:1120,in:1.75,out:4.3,fx:'fade',fl:0,cls:'sub',css:'font-size:37px;color:#F0D48C;letter-spacing:.03em',html:'Your Bridge to Global Connections'});
planeFly(s,'side',820,1.9,4.7,[-520,1660,1,4],[1700,1020,1.25,-4],{e:x=>x});
/* ================= SCENE 1 · the company you trusted ================= */
s=scene(4.9,12.35,'zoom');
hl(s,[[['This',5.5,'s'],['is',6.18,'s'],['the',6.56,'s']],[['COMPANY',6.72,'c']],[['you',7.04,'s'],['TRUSTED',7.24,'g']]],{y:460,size:138,out:7.95});
hl(s,[[['The',8.1,'s'],['PARTNER',8.28,'c']],[['you',8.6,'s'],['JOURNEYED',8.94,'g']],[['with',9.38,'s']]],{y:470,size:122,out:9.85});
it(s,{y:1030,in:5.0,out:7.9,fx:'left',ofx:'right',rot:-3,fl:16,html:plane('side',900)});
it(s,{x:300,y:1470,in:6.72,out:7.9,cls:'pill',rot:-3,html:tag('shield-check','Trusted with your plans')});
it(s,{x:330,y:1010,in:8.12,out:9.85,fx:'left',ofx:'left',rot:-11,html:passport,fl:12});
it(s,{x:770,y:1030,in:8.3,out:9.85,fx:'right',ofx:'right',rot:7,html:suitcase(),s:1.1,fl:12});
it(s,{y:1450,in:8.62,out:9.85,fx:'up',ofx:'zoom',rot:-4,html:bpass,s:1.12,fl:9});
hl(s,[[['AL',10.02],['WASEEM',10.24]],[['GLOBAL',10.74,'g']],[['SOLUTIONS',11.08,'c']]],{y:760,size:152,fl:5});
planeFly(s,'front',1000,9.95,12.9,[540,1700,.45,0],[540,1360,1.12,0],{e:eo});
it(s,{y:1660,in:11.45,fx:'fade',cls:'sub',css:'font-size:36px;color:#F0D48C;letter-spacing:.03em',html:'Visas · Flights · Hotels · Tours'});
/* ================= SCENE 2 · 2026, thank you ================= */
s=scene(12.4,17.2,'left');
hl(s,[[['As',12.64,'s'],['2026',12.98,'c']],[['comes',13.6,'s'],['to',14.04,'s'],['a',14.2,'s'],['CLOSE',14.3,'g']]],{y:430,size:132,out:14.75});
const mp=[];for(let m=0;m<12;m++)mp.push([page(2026,m,m==11?31:0),m<11?12.95+m*.135:99]);
calendar(s,{y:1010,in:12.42,fx:'up',rot:2,out:14.72},mp);
[['pyramid',118,790,12.9,-10],['wing',964,770,13.15,9],['dubai',130,1330,13.4,8],['santorini',950,1350,13.65,-8]].forEach(([n,x,y,t,r])=>it(s,{x,y,in:t,out:14.7,cls:'card',css:box(225,225)+';border-radius:28px;padding:9px',rot:r,html:img(n),fl:13}));
it(s,{y:1560,in:13.5,out:14.7,cls:'tag',rot:-2,html:tag('heart','A YEAR OF TRUST')});
hl(s,[[['We',14.82,'t'],['say',14.94,'t'],['a',15.14,'t'],['heartfelt',15.42,'t']],[['THANK',15.88,'g']],[['YOU',16.1,'c']]],{y:760,size:210,fl:6});
[['heart',180,1230,14.9,'g'],['plane',400,1310,15.1],['star',660,1310,15.35,'g'],['globe',890,1230,15.6]].forEach(([i,x,y,t,c])=>it(s,{x,y,in:t,cls:'tile '+(c||''),html:ICONS[i],rot:(x-540)/40,fl:14}));
it(s,{y:1530,in:16.35,cls:'pill gold',css:'padding:20px 34px;font-size:35px',rot:-2,html:'FOR BEING PART OF OUR JOURNEY'});
/* ================= SCENE 3 · testimonies ================= */
s=scene(17.25,19.05,'left');
hl(s,[[['Every',17.44,'s'],['SUCCESSFUL',17.76,'g']],[['VISA',18.18,'c']]],{y:420,size:110});
it(s,{x:430,y:960,in:17.3,fx:'left',cls:'card',css:box(700,760),rot:-4,html:img('visa')});
it(s,{x:800,y:1130,in:17.6,fx:'right',rot:10,html:passport,s:1.12});
it(s,{x:560,y:1330,in:18.35,fx:'thump',rot:-10,fl:2,cls:'stp',html:'VISA APPROVED'});
it(s,{y:1590,in:17.95,cls:'tag',rot:-2,html:tag('stamp','VISA SUCCESS')});
s=scene(19.1,20.35,'up');
hl(s,[[['Every',19.18,'s'],['FLIGHT',19.42,'c']],[['BOOKED',19.68,'g']]],{y:420,size:128});
it(s,{y:910,in:19.1,fx:'right',cls:'card',css:box(860,660),rot:3,html:img('wing')});
it(s,{y:1250,in:19.35,fx:'up',rot:-5,s:1.18,html:bpass});
it(s,{y:1610,in:19.6,cls:'tag',rot:2,html:tag('ticket','FLIGHT RESERVATIONS')});
s=scene(20.4,21.62,'zoom');
hl(s,[[['Every',20.46,'s'],['SAFE',20.68,'g']],[['ARRIVAL',20.94,'c']]],{y:420,size:134});
it(s,{y:1010,in:20.4,fx:'up',cls:'card',css:box(900,780),rot:-3,html:img('landing','50% 40%')});
it(s,{x:860,y:1300,in:20.72,fx:'right',rot:8,html:suitcase(),s:.82});
it(s,{x:200,y:1310,in:20.9,fx:'drop',cls:'tile g',html:ICONS['map-pin'],rot:-8});
it(s,{y:1600,in:20.95,cls:'tag',rot:-2,html:tag('plane-landing','SAFE JOURNEYS')});
s=scene(21.66,23.24,'shrink');
hl(s,[[['Every',21.86,'s'],['MEMORABLE',22.24,'g']],[['ADVENTURE',22.72,'c']]],{y:420,size:106});
it(s,{x:300,y:960,in:21.7,fx:'left',cls:'card',css:box(520,680),rot:-9,html:img('camels','65% 50%')});
it(s,{x:790,y:980,in:21.9,fx:'right',cls:'card',css:box(520,680),rot:8,html:img('santorini')});
it(s,{y:1040,in:22.15,fx:'up',cls:'card',css:box(560,740),rot:-1,html:img('sphinx')});
it(s,{y:1600,in:22.6,cls:'tag',rot:2,html:tag('camera','MEMORABLE ADVENTURES')});
s=scene(23.27,25.72,'shrink');
hl(s,[[['A',23.32,'s'],['TESTIMONY',23.7,'c']],[['we',24.22,'s'],['CHERISH',24.45,'g']]],{y:400,size:120});
[['visa','stamp','VISA<br>SUCCESS'],['wing','ticket','FLIGHT<br>RESERVATIONS'],['landing','plane-landing','SAFE<br>JOURNEYS'],['room','bed-double','HOTEL<br>BOOKINGS'],['pyramid','camera','MEMORABLE<br>ADVENTURES'],['london','globe','GLOBAL<br>CONNECTIONS']].forEach(([p,i,l],j)=>it(s,{x:j%2?785:295,y:760+Math.floor(j/2)*400,in:23.3+j*.13,fx:['left','right'][j%2],cls:'card svc',css:box(460,370),rot:[-2.5,2,1.5,-2,-1.5,2.5][j],html:img(p)+`<div class="cap">${ic(i)}<span>${l}</span></div>`,fl:8}));
/* ================= SCENE 4 · appreciating customers ================= */
s=scene(25.76,30.0,'shrink');
hl(s,[[['THANK',25.86,'g'],['YOU',26.3,'g']],[['for',26.62,'s'],['your',26.78,'s'],['TRUST',26.92,'c']]],{y:400,size:132});
const ph1=phone(s,{y:1010,in:25.9,fx:'up',rot:-2,fl:9},420,840,`<div class="chat"><div class="h"><i><img src="../assets/brand/mark.svg" style="width:100%;height:100%;object-fit:contain"></i><span>AL WASEEM<br>Global Solutions<small>online</small></span></div><div class="bub" style="top:160px">Dear customers, partners and well-wishers,</div><div class="bub" style="top:272px">Thank you for choosing us in 2026 💚</div><div class="bub" style="top:384px">Every booking, big or small, means so much to us.</div><div class="bub" style="top:496px">See you in 2027 ✈️</div><div class="inp">Message</div></div>`);
const bubs=[...ph1.e.querySelectorAll('.bub')];ph1.fn=(p,t)=>{bubs.forEach((b,i)=>{const z=spring(t-[26.45,27.2,28.05,28.95][i],12,8);b.style.transform=`scale(${Math.max(0,z)})`;b.style.opacity=clamp(z*3)})};
[['shield-check','TRUST',165,830,26.95],['share-2','REFERRALS',905,890,27.64,'g'],['handshake','PATRONAGE',185,1220,28.5,'g'],['headset','SUPPORT',905,1280,29.36]].forEach(([i,l,x,y,t,c])=>{it(s,{x,y,in:t,cls:'tile '+(c||''),html:ICONS[i],rot:x<540?-6:6,fl:10});it(s,{x,y:y+118,in:t+.1,cls:'tl',html:l,rot:x<540?-3:3})});
it(s,{y:1640,in:28.5,fx:'up',cls:'card',css:box(760,340),rot:2,html:img('handshake','50% 55%')});
/* ================= SCENE 5 · gratitude to Allah ================= */
s=scene(30.3,36.2,'shrink','ivory');
const med=it(s,{y:720,in:30.4,fx:'fade',fl:0,html:`<svg viewBox="-300 -300 600 600" style="width:900px;height:900px" fill="none" stroke="#B88A2B">${[270,262,190].map((r,i)=>`<g transform="rotate(${i==2?22.5:0})"><rect class="dr" x="${-r*.72}" y="${-r*.72}" width="${r*1.44}" height="${r*1.44}" stroke-width="${i==1?1:2.4}" pathLength="1"/><rect class="dr" transform="rotate(45)" x="${-r*.72}" y="${-r*.72}" width="${r*1.44}" height="${r*1.44}" stroke-width="${i==1?1:2.4}" pathLength="1"/></g>`).join('')}<circle class="dr" r="282" stroke-width="1.5" pathLength="1"/></svg>`,css:'opacity:.5'});
const drs=[...med.e.querySelectorAll('.dr')];med.fn=(p,t)=>{drs.forEach((d,i)=>{d.style.strokeDasharray=1;d.style.strokeDashoffset=1-eio(seg(t,30.4+i*.08,32.2+i*.08))});p.rot=(t-30)*1.6;p.op*=.55;return p};
hl(s,[[['Above',30.47,'s'],['all,',30.8,'s'],['we',31.48,'s'],['thank',31.6,'s']],[['ALMIGHTY',31.82]],[['ALLAH',32.26,'g']]],{y:680,size:150,rot:0,fl:0});
hl(s,[[['for',32.56,'s'],['making',32.86,'s'],['us',33.1,'s'],['a',33.3,'s'],['means',33.5,'s'],['of',33.84,'s']],[['CONNECTING',34.08],['YOU',34.38]],[['TO',34.72],['YOUR',35.08],['DREAMS',35.24,'g']]],{y:1130,size:92,rot:0,fl:0});
globe(s,{y:1790,in:32.7,fx:'up',w:0,d:4},440,[['LOS','CAI',33.9],['CAI','DXB',34.5],['CAI','LHR',34.7],['LOS','JNB',35.0]],t=>-24-(t-33)*3);
/* ================= SCENE 6 · 2027 surprises ================= */
s=scene(36.45,40.9,'up');
hl(s,[[['And',36.76,'s'],['guess',36.88,'s']],[['WHAT?',37.12,'c']]],{y:420,size:160,out:37.75});
[[230,1010,36.6,-9,''],[850,1010,36.75,9,''],[540,960,36.9,0,'w2']].forEach(([x,y,t,r,c],i)=>it(s,{x,y,in:t,cls:'q '+c,html:'?',rot:r,s:1.25,fl:14,fn:(p,tt)=>{const q=eio(seg(tt,37.75,38.2)),d=[[150,1390],[930,1410],[540,1720]][i];p.x=lerp(p.x,d[0]+(p.x-x),q);p.y=lerp(p.y,d[1]+(p.y-y),q);p.s=lerp(p.s,i==2?.01:.92,q);if(i==2)p.op*=1-q;return p}}));
hl(s,[[['2027',37.92,'c'],['comes',38.54,'s']],[['with',38.94,'s'],['EXCITING',39.16,'g']],[['SURPRISES',39.72,'g']]],{y:460,size:132});
calendar(s,{y:1090,in:37.72,rot:-2,s:1.0,fl:8},[[page(2026,11,31),38.15],[page(2027,0,1),99]]);
[['gift',118,850,39.2,'g'],['sparkles',964,850,39.4]].forEach(([i,x,y,t,c])=>it(s,{x,y,in:t,cls:'tile '+(c||''),html:ICONS[i],rot:x<540?-9:9,fl:13}));
it(s,{y:1610,in:39.75,cls:'tag',css:'font-size:43px',rot:-2,html:tag('star','NEW YEAR. NEW POSSIBILITIES.')});
/* ================= SCENE 7+8 · the website ================= */
s=scene(40.95,49.35,'zoom');
hl(s,[[['OUR',41.08],['WEBSITE',41.56,'g']],[['IS',42.2],['LIVE!',42.42,'c']]],{y:420,size:138,out:45.2,ofx:'up'});
laptop(s,{x:575,y:1000,in:41.0,fx:'up',rot:-2,s:1.02,fl:7},[['d_home',0,[[42.6,0],[44.4,330],[45.5,330],[46.6,1010]]],['d_egypt-tour-packages',46.7,[[46.8,0],[47.6,420]]],['d_contact',48.1,[[48.1,0],[49.2,260]]]],'alwaseemglobal.com.ng');
const bar=`<div style="position:absolute;left:0;right:0;bottom:0;height:7.7%;z-index:8;overflow:hidden"><img src="../assets/site/m_home_top.jpg" style="bottom:0;top:auto"></div>`;
const ml=[['m_home',0,[[43.0,0],[44.8,560],[45.6,560],[46.6,1150]]],['m_egypt-tour-packages',46.7,[[46.9,0],[47.9,620]]],['m_contact',48.1,[[48.3,0],[49.2,330]]]];
const ph2=phone(s,{x:205,y:1080,in:42.3,fx:'up',rot:-5,fl:10},316,664,`<div style="position:absolute;left:0;right:0;top:0;height:44px;background:#fff;z-index:7"></div><div style="position:absolute;inset:44px 0 0">${ml.map(l=>site(l[0])).join('')}</div>`+bar);const v2=views(ph2.e,ml);ph2.fn=(p,t)=>{v2(t)};
it(s,{x:330,y:1500,in:43.18,out:45.2,cls:'pill gold',css:'font-size:44px;padding:18px 34px 18px 18px',rot:-3,html:tag('badge-check','FREE TO ACCESS')});
it(s,{x:745,y:1625,in:43.86,out:45.2,cls:'pill',css:'font-size:44px;padding:18px 34px 18px 18px',rot:3,html:tag('smartphone','EASY TO USE')});
hl(s,[[['VISIT',45.3,'g']]],{y:325,size:130,rot:-2});
const U='www.alwaseemglobal.com.ng';const ur=it(s,{y:510,in:45.4,fx:'pop',rot:0,fl:3,cls:'url',html:ic('lock')+'<span></span><u style="width:5px;height:66px;background:#C9A046;margin-left:-8px"></u>'});
ur.fn=(p,t)=>{const n=t<45.85?Math.round(3*seg(t,45.5,45.85)):Math.round(lerp(3,U.length,seg(t,45.95,48.1)));ur.e.children[1].textContent=U.slice(0,n);ur.e.children[2].style.opacity=(t*2.4%1)<.6?1:0;if(t>48.35)p.s*=1+.035*Math.sin(seg(t,48.35,48.75)*Math.PI);return p};
[['compass','EXPLORE OUR SERVICES',400,1475,45.9],['globe','DISCOVER TRAVEL OPPORTUNITIES',580,1575,46.55,'gold'],['package','VIEW OUR PACKAGES',400,1675,47.2],['send','SEND AN ENQUIRY',680,1775,47.95,'gold']].forEach(([i,l,x,y,t,c],j)=>it(s,{x,y,in:t,cls:'pill '+(c||''),rot:j%2?1.5:-2,html:tag(i,l),fl:5,fx:j%2?'right':'left'}));
const cur=it(s,{in:42.9,fx:'fade',fl:0,css:'width:62px;height:62px;filter:drop-shadow(0 6px 6px rgba(0,0,0,.5))',html:'<svg viewBox="0 0 24 24" fill="#fff" stroke="#0a2c1c" stroke-width="1.4"><path d="M4 2l16 9-7 2-3 7z"/></svg>'});
cur.fn=(p,t)=>{const K=[[42.9,900,1330],[43.8,640,1010],[45.4,700,1000],[45.8,880,560],[46.6,900,560],[47.1,760,1060],[48.0,820,900],[49.3,850,1100]];let x=K[0][1],y=K[0][2];for(let i=1;i<K.length;i++){const q=eio(seg(t,K[i-1][0],K[i][0]));x=lerp(x,K[i][1],q);y=lerp(y,K[i][2],q)}let c=0;for(const z of [43.95,45.85,46.65,48.05])c=Math.max(c,1-Math.abs(t-z)/.14);p.x=x;p.y=y;p.s=1-.25*clamp(c);return p};
/* ================= SCENE 9 · booking desk ================= */
s=scene(49.4,52.85,'zoom');
{const r=it(s,{y:1120,in:49.4,fx:'fade',fl:0,html:'<canvas width="1300" height="1000" style="position:static;display:block;-webkit-mask:radial-gradient(ellipse 50% 50% at 50% 50%,#000 55%,transparent 96%)"></canvas>'});const c=r.e.firstChild.getContext('2d'),pr=d3.geoNaturalEarth1().scale(560).center([28,22]).translate([650,500]),path=d3.geoPath(pr,c);
r.fn=(p,t)=>{c.clearRect(0,0,1300,1000);c.fillStyle='rgba(190,240,214,.20)';c.strokeStyle='rgba(232,197,115,.35)';c.lineWidth=2;c.beginPath();path(land);c.fill();c.stroke();const R=[['LOS','CAI',49.7],['CAI','DXB',50.4],['CAI','LHR',50.7],['LOS','JNB',50.2],['LOS','CDG',51.0],['CAI','JED',51.3]];R.forEach(([a,b,q])=>route(c,pr,a,b,eio(seg(t,q,q+.9)),.35,'#F6CF73',6));for(const k in C)pin(c,pr(C[k]),t-49.6-rnd(C[k][0])*.9,t,.8)}}
hl(s,[[['OUR',49.66,'s'],['BOOKING',49.92,'g']],[['DESK',50.24,'g'],['IS',50.52,'s'],['READY',50.84,'c']]],{y:400,size:126});
it(s,{y:650,in:50.0,fx:'drop',rot:0,fl:4,cls:'ntf',html:ic('bell-ring')+'<span><b>Booking desk</b>2027 bookings are now open</span>'});
[['cairo',160,930,51.0,-9],['dubai',920,930,51.15,8],['paris',160,1275,51.3,7],['santorini',920,1285,51.45,-8]].forEach(([n,x,y,t,r])=>{it(s,{x,y,in:t,fx:x<540?'left':'right',cls:'card',css:box(300,330)+';border-radius:32px;padding:11px',rot:r,html:img(n),fl:12})});
planeFly(s,'side',640,51.4,53.1,[-420,1420,1,2],[1500,780,1.2,-6]);
it(s,{y:1060,in:50.35,rot:-2,fl:7,cls:'book',s:.86,html:`<div class="t">${ic('calendar-check')}AL WASEEM</div><div class="y">2027</div><div class="o">BOOKINGS ARE OPEN</div>`});
hl(s,[[['for',51.28,'s'],['your',51.5,'s'],['NEXT',51.66,'g'],['JOURNEY',51.84,'c']]],{y:1490,size:80});
['stamp','plane','bed-double','tree-palm','headset','compass'].forEach((i,j)=>it(s,{x:140+j*160,y:1680,in:50.9+j*.12,cls:'tile sm '+(j%2?'g':''),html:ICONS[i],rot:j%2?5:-5,fl:9}));
/* ================= SCENE 10 · brand signature ================= */
s=scene(52.95,99,'none');
{const r=it(s,{y:600,in:53.0,fx:'none',fl:0,html:'<canvas width="1080" height="700" style="position:static;display:block"></canvas>'});const c=r.e.firstChild.getContext('2d');
r.fn=(p,t)=>{c.clearRect(0,0,1080,700);const q=eio(seg(t,53.2,55.6)),A=[130,365],B=[950,365],P=u=>[(1-u)**2*A[0]+2*u*(1-u)*540+u*u*B[0],(1-u)**2*A[1]+2*u*(1-u)*(-150)+u*u*B[1]];
 c.lineCap='round';c.strokeStyle='#F0CD79';c.shadowColor='rgba(255,214,120,.9)';c.shadowBlur=22;c.lineWidth=7;c.beginPath();for(let i=0;i<=90*q;i++)c[i?'lineTo':'moveTo'](...P(i/90));c.stroke();c.shadowBlur=0;c.lineWidth=2;c.strokeStyle='rgba(240,205,121,.28)';
 for(let i=6;i<90*q-1;i+=6){const a=P(i/90);c.beginPath();c.moveTo(...a);c.lineTo(a[0],365);c.stroke()}
 c.strokeStyle='rgba(240,205,121,.6)';c.lineWidth=4;c.beginPath();c.moveTo(130,365);c.lineTo(lerp(130,950,q),365);c.stroke();
 pin(c,A,t-53.1,t,1.1);pin(c,B,t-55.3,t,1.1);
 const u=t<55.6?q:.5+.5*Math.sin((t-55.6)*.55+Math.PI/2);if(q>.02){const a=P(u),b=P(clamp(u+.01)),d=Math.atan2(b[1]-a[1],b[0]-a[0]);c.save();c.translate(...a);c.rotate(t<55.6?d:Math.cos((t-55.6)*.55+Math.PI/2)>=0?d:d+Math.PI);c.scale(1.9,1.9);c.fillStyle='#fff';c.beginPath();[[20,0],[-4,5],[-10,20],[-15,20],[-11,4],[-18,3],[-22,9],[-25,9],[-22,0],[-25,-9],[-22,-9],[-18,-3],[-11,-4],[-15,-20],[-10,-20],[-4,-5]].forEach((v,i)=>c[i?'lineTo':'moveTo'](...v));c.fill();c.restore()}}}
hl(s,[[['AL',53.12],['WASEEM',53.36]],[['GLOBAL',53.74,'g'],['SOLUTIONS',54.06,'g']]],{y:1110,size:96,rot:0,fl:0});
hl(s,[[['YOUR',55.38],['BRIDGE',55.56],['TO',55.84]],[['GLOBAL',56.12],['CONNECTIONS',56.38]]],{y:1290,size:56,rot:0,fl:0});
it(s,{y:1465,in:57.1,cls:'tag',rot:-1.5,fl:4,css:'background:#E8C573;color:#07351f;box-shadow:0 9px 0 #94701f,0 26px 44px rgba(0,22,12,.4)',html:tag('calendar-check','2027 BOOKINGS ARE OPEN')});
it(s,{y:1640,in:57.7,cls:'url',rot:0,fl:3,css:'width:940px;height:112px;font-size:53px;justify-content:center',html:ic('globe')+'<span>alwaseemglobal.com.ng</span>'});
it(s,{y:1770,in:58.3,fx:'fade',fl:0,cls:'sub',css:'font-size:33px;letter-spacing:.02em;font-weight:600',html:'Thank you for being part of our journey'});
/* ================= persistent official logo (original SVG artwork, only masked/moved) ================= */
const lg=div(stage,'it');lg.style.cssText='width:820px;height:323px;transform-origin:50% 50%';
const part=(clip,f)=>{const d=div(lg,'');d.style.cssText=`position:absolute;inset:0;overflow:hidden;clip-path:${clip}`;const i=document.createElement('img');i.src=`../assets/brand/${f}.svg`;i.style.cssText='position:absolute;width:820px;height:323px';d.appendChild(i);return i};
const parts=['inset(0 72.5% 0 0)','inset(0 0 62.8% 27.5%)','inset(37.2% 0 36.6% 27.5%)','inset(63.4% 0 0 27.5%)'].map(c=>part(c,'logo-white'));
const green=div(lg,'');green.innerHTML='<img src="../assets/brand/logo.svg" style="width:820px;height:323px">';green.style.cssText='position:absolute;inset:0';
const shine=div(lg,'');shine.style.cssText='position:absolute;inset:0;-webkit-mask:url(../assets/brand/logo-white.svg) 0 0/820px 323px no-repeat;background-repeat:no-repeat';
hooks.push(t=>{const F=52.95,a=t<F?0.35:F+.1,k=t-a;const reveal=t<4.4||t>=F;
 parts.forEach((p,i)=>{const q=reveal?eo(seg(k,i*.22,i*.22+.7)):1;p.style.transform=i?`translateY(${(1-q)*105}%)`:`translateY(${(1-q)*-100}%)`;});
 const up=eio(seg(t,4.4,5.05));let x=540,y=lerp(820,130,up),s=lerp(1,.375,up),op=1;if(t>=F-.25&&t<F)op=1-seg(t,F-.25,F-.02);if(t>=F){y=800;s=lerp(.9,.96,eo(seg(k,0,1.4)))+.012*Math.sin(t*1.2)}else y+=0;
 const ivq=t<33?seg(t,30.3,30.6):1-seg(t,36.45,36.7);green.style.opacity=ivq;parts.forEach(p=>p.style.opacity=1-ivq);
 lg.style.zIndex=50;lg.style.opacity=op;lg.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) scale(${s})`;
 let sh=-1;for(const b of [1.9,3.3,12.4,25.8,41.0,54.7,57.0,59.5,61.6])if(t>=b&&t<b+1)sh=(t-b);shine.style.display=sh<0?'none':'';shine.style.background=`linear-gradient(105deg,transparent ${sh*140-30}%,rgba(255,222,140,.95) ${sh*140-15}%,transparent ${sh*140}%)`});
const fade=div(stage,'');fade.style.cssText='position:absolute;inset:0;background:#03180f;z-index:99;pointer-events:none';
hooks.push(t=>{fade.style.opacity=Math.max(1-seg(t,0,.35),eio(seg(t,62.9,63.9)))});
window.DUR=DUR;window.ready=Promise.all([document.fonts.load('900 40px Mont'),document.fonts.load('700 40px Manr'),...[...document.images].map(i=>i.decode().catch(e=>{throw Error('img '+i.src)})),...[...new Set([...document.querySelectorAll('.im')].map(e=>e.style.backgroundImage.slice(5,-2)))].map(u=>{const i=new Image();i.src=u;return i.decode().catch(e=>{throw Error('bg '+u)})})]);
seek(+(location.hash.slice(1)||0));
