// VIP BOOKING sequence. Times are seconds.
const DUR=31;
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


const FR=325,B0=5.95,C0=16.9,W=660,H=1354,K=W/390,f2t=f=>B0+f/30;
const frames=[...Array(FR)].map((_,i)=>{const m=new Image();m.src=`../assets/booking/${String(i).padStart(4,'0')}.jpg`;return m});
const shade='<div style="position:absolute;inset:0;background:linear-gradient(rgba(3,38,24,.78),rgba(3,38,24,.12) 26%,rgba(3,38,24,0) 60%,rgba(3,38,24,.72))"></div>';
function photo(sc,n,a,b,s0,s1,y0,y1){const d=div(sc.e,'','');d.style.cssText=`position:absolute;inset:0;overflow:hidden`;d.innerHTML=`<img src="../assets/photos/${n}.jpg" style="position:absolute;left:0;top:0;width:1080px;height:1920px;object-fit:cover;transform-origin:52% 55%">${shade}`;const i=d.firstChild;hooks.push(t=>{if(t<a||t>b)return;const q=(t-a)/(b-a);i.style.transform=`scale(${lerp(s0,s1,q)}) translateY(${lerp(y0,y1,q)}px)`});return d}

const stars=n=>Array(n).fill(0);
function burst(sc,x,y,t0,n=90,pw=1){const r=it(sc,{x:540,y:960,in:t0,fx:'none',fl:0,html:'<canvas width="1080" height="1920" style="position:static;display:block"></canvas>'}),c=r.e.firstChild.getContext('2d'),C=['#F6CF73','#fff','#1FA36B','#E0B04A','#CFEBDC'];r.fn=(p,t)=>{const k=t-t0;c.clearRect(0,0,1080,1920);if(k<0||k>2.4)return;for(let i=0;i<n;i++){const a=rnd(i,41)*6.283,v=(500+rnd(i,42)*1500)*pw,q=1-Math.exp(-2.6*k),px=x+Math.cos(a)*v*q/2,py=y+Math.sin(a)*v*q/2+620*k*k*.55;c.save();c.translate(px,py);c.rotate(a+k*(4+rnd(i,43)*9));c.scale(1,Math.cos(k*9+i));c.globalAlpha=clamp((2.3-k)/.7);c.fillStyle=C[i%5];const z=9+rnd(i,44)*17;i%4?c.fillRect(-z/2,-z/3,z,z*.66):(c.beginPath(),c.arc(0,0,z/2,0,7),c.fill());c.restore()}}}
function flash(sc,t0){const d=div(sc.e,'','');d.style.cssText='position:absolute;inset:-60px;background:#fff6da';hooks.push(t=>{const k=t-t0;d.style.display=k<0||k>.35?'none':'';d.style.opacity=.8*(1-clamp(k/.3))})}
function shake(sc,t0,a=22){hooks.push(t=>{const k=t-t0;if(k<0||k>.5)return;sc.sh=[Math.sin(k*70)*a*(1-k/.5),Math.cos(k*57)*a*(1-k/.5)]})}
const card=(sc,n,x,y,w,h,t0,o={})=>it(sc,{x,y,in:t0,fx:'left',cls:'card',css:box(w,h),html:img(n),...o});
const tile=(sc,i,x,y,t0,g,o={})=>it(sc,{x,y,in:t0,cls:'tile '+(g?'g':''),html:ICONS[i],rot:x<540?-9:9,fl:15,...o});
/* ---------- backdrops ---------- */
let b;b=scene(0,4.75,'zoom');photo(b,'lagos-tall',0,5.1,1.28,1.05,-70,0);
b=scene(13.1,15.35,'zoom');photo(b,'room',13,15.7,1.02,1.25,0,0);
b=scene(17.0,23.45,'left');photo(b,'cairo',17,23.8,1.08,1.3,0,0);
b=scene(27.55,99,'none');photo(b,'pyramids-tall',27.5,31.2,1.4,1.05,-40,0);
/* ---------- the phone: a moving camera ---------- */
const s0=scene(0,17.0,'zoom');
const kb=['qwertyuiop','asdfghjkl','zxcvbnm'].map(r=>`<div class="kr">${[...r].map(c=>`<b data-k="${c}">${c}</b>`).join('')}</div>`).join('')+'<div class="kr"><b class="sp" data-k=" ">space</b></div>';
const cal=()=>{let d='';for(let i=1;i<=28;i++)d+=`<b data-d="${i}">${i}</b>`;return `<div class="calh">February 2027</div><div class="calg">${['M','T','W','T','F','S','S'].map(x=>`<small>${x}</small>`).join('')}${d}</div>`};
const ph=phone(s0,{y:1125,in:.02,fx:'none',rot:0,fl:7},W+26,H+26,`<div class="app"><div class="v vs"><div class="sbar"><span class="qt"></span><u></u><i class="go">${ICONS.search}</i></div>
<div class="rs"><div class="r0"><div class="src"><em><img src="../assets/brand/mark.svg"></em><span>AL WASEEM Global Solutions<small>https://alwaseemglobal.com.ng</small></span></div><h4>Egypt Travel, Visa, Flights &amp; Study in Egypt | AL WASEEM</h4></div>${'<div class="sk"><p></p><p></p><p></p></div>'.repeat(3)}</div><div class="kb">${kb}</div></div>
<div class="v vh"><img src="../assets/site/m_home.jpg" style="width:100%;position:absolute;top:46px;left:0"></div>
<div class="v vb"><canvas width="780" height="1546" style="top:46px"></canvas></div>
</div>
<div class="tp"></div></div>`);

const $q=q=>ph.e.querySelector(q),V={h:$q('.vh'),b:$q('.vb')},cx=$q('canvas').getContext('2d'),QQ='alwaseem global solutions',keys=[...ph.e.querySelectorAll('[data-k]')];
const slide=(e,q)=>{e.style.display=q<=0?'none':'';e.style.transform=`translateX(${(1-q)*W}px)`};
const TP=[[3.0,588,102],[4.45,330,400],[f2t(74),330,946],[f2t(139),330,648],[f2t(235),330,648],[f2t(279),330,898],[f2t(311),420,1214]];
// t, x, y, scale, turn, tilt, roll
const CAM=[[0,540,2300,.7,-75,30,-20],[.65,540,1190,.98,-20,9,-3],[2.7,540,1210,1.06,14,6,2],[4.2,540,1230,1.02,10,5,2],[4.75,540,1500,1.9,0,0,0],[4.95,540,1190,.72,-180,0,0],[5.75,610,1180,.96,-24,7,3],[7.3,540,1170,1.02,-8,5,1],[8.45,540,1130,1.04,0,2,0],[9.1,300,1160,.8,34,6,-6],[9.8,300,1160,.8,30,6,-6],[10.3,330,1060,.86,26,6,-5],[12.8,330,1040,.86,20,6,-4],[13.4,300,1440,.86,28,5,-5],[15.0,320,1420,.88,16,5,-3],[15.5,540,1215,1.0,-12,5,2],[16.3,540,1215,1.02,0,0,0],[16.75,540,1200,.5,0,40,-12],[17.2,540,1200,.02,0,70,-50]];
const cam=t=>{let i=0;while(i<CAM.length-2&&t>CAM[i+1][0])i++;const A=CAM[i],B=CAM[i+1],q=eio(seg(t,A[0],B[0]));return A.map((v,j)=>lerp(v,B[j],q))};
ph.fn=(p,t)=>{const T0=.75,T1=2.75,n=Math.round(QQ.length*seg(t,T0,T1));$q('.qt').textContent=QQ.slice(0,n);$q('.vs u').style.opacity=t<3&&(t*2.4%1)<.6?1:0;
 const last=t<T1+.05&&n?QQ[n-1]:'';keys.forEach(k=>k.classList.toggle('on',k.dataset.k===last));$q('.kb').style.transform=`translateY(${eio(seg(t,3.05,3.35))*560}px)`;
 [...$q('.rs').children].forEach((e,i)=>{const z=spring(t-3.3-i*.08,10,9);e.style.opacity=clamp(z*2);e.style.transform=`translateY(${(1-z)*80}px)`});
 slide(V.h,t>4.85?1:0);slide(V.b,eio(seg(t,5.65,5.95)));
 const f=clamp(Math.floor((t-B0)*30+.001),0,FR-1);if(t>5.6)cx.drawImage(frames[f],0,0,780,1546);
 const tp=$q('.tp');let k=null;for(const z of TP)if(t>z[0]-.28&&t<z[0]+.32)k=z;if(k){const d=t-k[0];tp.style.display='';tp.style.left=k[1]+'px';tp.style.top=k[2]+'px';tp.style.opacity=d<0?seg(d,-.28,-.1)*.9:.9*(1-d/.32);tp.style.transform=`translate(-50%,-50%) scale(${d<0?lerp(1.5,.8,eo(seg(d,-.28,0))):lerp(.8,2.1,eo(d/.32))})`}else tp.style.display='none';
 const c=cam(t);$q('.scr').style.visibility=Math.cos(c[4]*Math.PI/180)<0?'hidden':'';p.x+=c[1]-540;p.y+=c[2]-1125;p.s=c[3];p.rot+=c[6];p.tx=` perspective(2100px) rotateY(${c[4]}deg) rotateX(${c[5]}deg)`;return p};
/* ---------- everything that bursts out ---------- */
let s;
/* search */
s=scene(0,4.75,'zoom');
hl(s,[[['Dreaming',.25,'s'],['of',.4,'s'],['EGYPT?',.55,'g']]],{y:330,size:112,out:2.75});
hl(s,[[['FOUND',3.35,'c'],['us!',3.5,'g']]],{y:330,size:130});
it(s,{x:540,y:1010,in:3.45,fx:'pop',rot:-3,fl:5,cls:'big',html:`<div class="src"><em><img src="../assets/brand/mark.svg"></em><span>AL WASEEM Global Solutions<small>alwaseemglobal.com.ng</small></span></div><h4>Egypt Travel, Visa, Flights &amp; Study in Egypt | AL WASEEM</h4>`,fn:(p,t)=>{p.s*=1-.07*clamp(1-Math.abs(t-4.42)/.13);return p}});
[['pyramid',215,1480,.95,-10],['sphinx',870,1560,1.25,9]].forEach(([n,x,y,t,r],i)=>card(s,n,x,y,330,300,t,{fx:i?'right':'left',rot:r,out:3.2,ofx:i?'right':'left'}));
/* choose VIP */
s=scene(4.8,9.85,'left');
hl(s,[[['Travel',5.35,'s'],['like',5.5,'s'],['a',5.6,'s']],[['VIP',5.8,'c']]],{y:345,size:120,out:8.55});
[['plane',130,900,6.0,1],['stamp',955,760,6.2],['bed-double',120,1420,6.4],['compass',965,1500,6.6,1]].forEach(([i,x,y,t,g])=>tile(s,i,x,y,t,g,{out:8.55}));
flash(s,8.5);burst(s,540,1000,8.5,110,1.1);
it(s,{x:640,y:1040,in:8.5,fx:'thump',rot:5,fl:6,cls:'vipc',html:`<div>${ic('star')}${ic('star')}${ic('star')}</div><b>VIP</b><span>Personalised from start to finish</span>`});
/* dates */
s=scene(9.85,13.05,'zoom');
hl(s,[[['Pick',9.95,'s'],['your',10.05,'s'],['DATES',10.2,'g']]],{y:330,size:130});
const cl=it(s,{x:640,y:1210,in:10.0,fx:'right',rot:4,fl:6,cls:'bcal',html:cal()+`<svg class="arc" viewBox="0 0 760 720"></svg>`}),days=[...cl.e.querySelectorAll('[data-d]')];
cl.fn=(p,t)=>{const a=t>10.95,B=t>11.75;days.forEach(d=>{const v=+d.dataset.d;const on=(a&&v==12)||(B&&v==19),r=B&&v>12&&v<19&&t>11.75+(v-12)*.04;d.className=on?'x':r?'r':'';const k=v==12?t-10.95:v==19?t-11.75:-1;d.style.transform=k>0?`scale(${lerp(1.9,1.12,spring(k,13,8))})`:''});p.tx=` perspective(1800px) rotateY(${lerp(-26,-7,eo(seg(t,10,11.4)))}deg) rotateX(6deg)`;return p};
it(s,{x:560,y:1665,in:12.05,fx:'thump',rot:-4,cls:'tag',css:'font-size:58px',html:tag('calendar-check','7 NIGHTS · 8 DAYS')});
/* hotel */
s=scene(13.1,15.3,'zoom');
hl(s,[[['Sleep',13.2,'s'],['in',13.3,'s']],[['5-STAR',13.45,'g']],[['STYLE',13.7,'c']]],{y:450,size:140});
stars(5).forEach((_,i)=>it(s,{x:240+i*150,y:745-Math.sin((i+.5)/5*3.14)*30,in:13.75+i*.12,fx:'thump',rot:(i-2)*7,fl:8,css:'width:128px;height:128px;color:#F6CF73;filter:drop-shadow(0 8px 0 #94701f)',html:ICONS.star.replace('fill="none"','fill="#F6CF73"')}));
card(s,'cairo',780,1250,430,380,13.9,{fx:'right',rot:7});tile(s,'bed-double',890,1560,14.2,1);tile(s,'wifi',640,1610,14.35);
/* send */
s=scene(15.35,17.0,'none');
hl(s,[[['Send',15.4,'s'],['it',15.5,'s'],['on',15.6,'s']],[['WHATSAPP',15.75,'g']]],{y:330,size:112,out:16.6});
burst(s,540,1200,16.55,50,.7);
const pp=it(s,{in:16.5,fx:'none',fl:0,css:'width:260px;height:260px;color:#fff;filter:drop-shadow(0 20px 18px rgba(0,0,0,.4))',html:'<svg viewBox="0 0 100 100"><path d="M4 52L96 6 66 94 46 62z" fill="#fff"/><path d="M96 6L46 62l2 26 12-15z" fill="#CFEBDC"/><path d="M96 6L46 62 4 52z" fill="#F6CF73"/></svg>'});
pp.fn=(p,t)=>{const q=seg(t,16.5,17.25),e=q*q*(3-2*q);p.x=540+Math.sin(e*5)*330*(1-e)+e*760;p.y=1200-e*1500;p.s=lerp(.4,1.5,Math.sin(e*3.14));p.rot=-30+Math.cos(e*5)*30;return p};
/* the conversation: big floating bubbles */
s=scene(17.0,23.4,'left');
hl(s,[[['We',17.2,'s'],['REPLY',17.35,'c']]],{y:315,size:130,out:20.6});
hl(s,[[['You',20.8,'s'],['BOOK',20.95,'g']]],{y:315,size:140});
const MSG=[[17.3,'me','Hello AL WASEEM! I want the <b>VIP package</b> to Egypt, 12 to 19 February.'],[18.6,'us','<b>Welcome!</b> Everything is arranged for you:<div class="gr">'+[['plane','Flights'],['stamp','Visa'],['bed-double','5-star hotel'],['compass','Private tours']].map(([i,x])=>`<span>${ic(i)}${x}</span>`).join('')+'</div>'],[20.7,'me','Perfect. <b>Let’s book it!</b>'],[21.6,'us','Great! Send your passport copy and relax. <b>We’ll do the rest.</b>'],[22.45,'me',`<div class="gr one"><span>${ic('book-open')}Passport copy</span></div>`]];
const wall=it(s,{x:540,y:1130,in:17.0,fx:'none',fl:4,css:'width:1000px;height:1400px',html:MSG.map(m=>`<div class="bb ${m[1]}">${m[1]=='us'?'<em><img src="../assets/brand/mark.svg"></em>':''}${m[2]}</div>`).join('')+'<div class="bb us dots"><u></u><u></u><u></u></div>'}),bs=[...wall.e.querySelectorAll('.bb')];let hh=null;
wall.fn=(p,t)=>{if(!hh)hh=bs.map(e=>e.offsetHeight+44);let tot=0;MSG.forEach((m,i)=>tot+=hh[i]*eo(seg(t,m[0]-.05,m[0]+.3)));let y=80-Math.max(0,tot-1290);MSG.forEach((m,i)=>{const k=t-m[0],z=spring(k,11,8),d=m[1]=='me'?1:-1,e=bs[i];e.style.top=y+'px';e.style.opacity=clamp(k/.1)*clamp((y+30)/90);e.style.transform=`perspective(1500px) translate3d(${(1-z)*d*620}px,${(1-z)*260}px,0) rotateY(${d*(-5-(1-z)*50)}deg) rotate(${d*(1.2+(1-z)*12)}deg)`;y+=hh[i]*eo(seg(t,m[0]-.05,m[0]+.3))});
 const D=bs[5],ty=[[18.0,18.6],[21.15,21.6]].find(([a,b])=>t>a&&t<b);D.style.display=ty?'':'none';D.style.top=y+'px';[...D.children].forEach((u,i)=>u.style.transform=`translateY(${-14*Math.max(0,Math.sin(t*11-i*.9))}px)`);return p};
/* visa: boom */
s=scene(23.45,25.45,'left');
hl(s,[[['VISA',23.55,'c'],['DONE',24.3,'g']]],{y:400,size:150});
it(s,{x:330,y:1080,in:23.5,fx:'left',rot:-10,s:1.75,html:passport});card(s,'visa',760,1000,520,480,23.6,{fx:'right',rot:7});
it(s,{x:560,y:1290,in:24.25,fx:'thump',rot:-9,fl:2,s:1.45,cls:'stp',html:'VISA APPROVED'});flash(s,24.38);burst(s,540,1250,24.38,130,1.2);shake(s,24.38,26);
it(s,{x:540,y:1610,in:24.6,cls:'tag',rot:2,html:tag('message-circle','SENT TO YOUR WHATSAPP')});
/* ticket: boom */
s=scene(25.5,27.5,'zoom');
hl(s,[[['TICKET',25.6,'c']],[['BOOKED',26.0,'g']]],{y:460,size:165});
card(s,'wing',540,1010,860,560,25.6,{fx:'right',rot:4});
it(s,{y:1330,in:25.95,fx:'up',rot:-6,s:1.42,html:bpass.replace('CLASS','PACKAGE').replace('Economy','VIP'),fn:(p,t)=>{const q=seg(t,26.9,27.5);p.y-=q*q*900;p.s*=1+q*.5;p.rot-=q*25;return p}});burst(s,540,1250,26.15,110,1.1);
/* away */
s=scene(27.55,99,'none');flash(s,27.55);
planeFly(s,'side',1250,27.6,30.6,[-650,1500,.9,2],[1750,560,1.5,-11],{e:x=>x*x*(3-2*x)});
hl(s,[[['NEXT',28.1],['STOP',28.25]],[['EGYPT',28.6,'g']]],{y:500,size:162});burst(s,540,700,28.6,120,1.2);
[['cairo',210,1420,29.0,-8],['camels',540,1560,29.2,3],['room',870,1420,29.4,8]].forEach(([n,x,y,t,r],i)=>card(s,n,x,y,340,340,t,{fx:'up',rot:r}));
hooks.push(t=>{for(const z of scenes)if(z.sh){z.e.style.left=z.sh[0]+'px';z.e.style.top=z.sh[1]+'px';z.sh=null}else if(z.e.style.left){z.e.style.left=z.e.style.top=''}});
/* ================= persistent official logo (original SVG artwork, only masked/moved) ================= */
const lg=div(stage,'it');lg.style.cssText='width:820px;height:323px;transform-origin:50% 50%';
const part=(clip,f)=>{const d=div(lg,'');d.style.cssText=`position:absolute;inset:0;overflow:hidden;clip-path:${clip}`;const i=document.createElement('img');i.src=`../assets/brand/${f}.svg`;i.style.cssText='position:absolute;width:820px;height:323px';d.appendChild(i);return i};
const parts=['inset(0 72.5% 0 0)','inset(0 0 62.8% 27.5%)','inset(37.2% 0 36.6% 27.5%)','inset(63.4% 0 0 27.5%)'].map(c=>part(c,'logo-white'));
const green=div(lg,'');green.innerHTML='<img src="../assets/brand/logo.svg" style="width:820px;height:323px">';green.style.cssText='position:absolute;inset:0';
const shine=div(lg,'');shine.style.cssText='position:absolute;inset:0;-webkit-mask:url(../assets/brand/logo-white.svg) 0 0/820px 323px no-repeat;background-repeat:no-repeat';
hooks.push(t=>{const F=900,a=F+.1,k=t-a;const reveal=t>=F;
 parts.forEach((p,i)=>{const q=reveal?eo(seg(k,i*.22,i*.22+.7)):1;p.style.transform=i?`translateY(${(1-q)*105}%)`:`translateY(${(1-q)*-100}%)`;});
 const up=1;let x=540,y=lerp(820,130,up),s=lerp(1,.375,up),op=seg(t,.2,.8);if(t>=F-.25&&t<F)op=1-seg(t,F-.25,F-.02);if(t>=F){y=800;s=lerp(.9,.96,eo(seg(k,0,1.4)))+.012*Math.sin(t*1.2)}else y+=0;
 const ivq=0;green.style.opacity=ivq;parts.forEach(p=>p.style.opacity=1-ivq);
 lg.style.zIndex=50;lg.style.opacity=op;lg.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) scale(${s})`;
 let sh=-1;for(const b of [1.2,12.8,25.2,31.6,40.6,42.6,44.2])if(t>=b&&t<b+1)sh=(t-b);shine.style.display=sh<0?'none':'';shine.style.background=`linear-gradient(105deg,transparent ${sh*140-30}%,rgba(255,222,140,.95) ${sh*140-15}%,transparent ${sh*140}%)`});
const fade=div(stage,'');fade.style.cssText='position:absolute;inset:0;background:#03180f;z-index:99;pointer-events:none';
hooks.push(t=>{fade.style.opacity=Math.max(1-seg(t,0,.35),eio(seg(t,45.0,45.9)))});
window.DUR=DUR;window.ready=Promise.all([document.fonts.load('900 40px Mont'),document.fonts.load('700 40px Manr'),...[...document.images].map(i=>i.decode().catch(e=>{throw Error('img '+i.src)})),...[...new Set([...document.querySelectorAll('.im')].map(e=>e.style.backgroundImage.slice(5,-2)))].map(u=>{const i=new Image();i.src=u;return i.decode().catch(e=>{throw Error('bg '+u)})})]);
seek(+(location.hash.slice(1)||0));

window.ready=Promise.all([window.ready,...frames.map(m=>m.decode())]);
