// Deterministic animation engine: every frame is a pure function of time (seconds).
const stage=document.getElementById('stage');
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,k)=>a+(b-a)*k,seg=(t,a,b)=>clamp((t-a)/(b-a));
const eo=x=>1-Math.pow(1-x,3),ei=x=>x*x*x,eio=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const spring=(k,w=12,d=7.5)=>k<=0?0:1-Math.exp(-d*k)*Math.cos(w*k);
const rnd=(i,s=1)=>{const x=Math.sin(i*127.1+s*311.7)*43758.5453;return x-Math.floor(x)};
const ic=n=>`<i>${ICONS[n]}</i>`,img=(n,p='center')=>`<div class="im" style="background-image:url(../assets/photos/${n}.jpg);background-position:${p}"></div>`;
const items=[],scenes=[],hooks=[];
function div(parent,cls,html=''){const e=document.createElement('div');e.className=cls;e.innerHTML=html;parent.appendChild(e);return e}
function scene(a,b,out='shrink',cls=''){const e=div(stage,'sc '+cls);const s={e,a,b,out};scenes.push(s);return s}
let seed=0;
// it(scene, {x,y (centre), in, out, fx, rot, fl(float), s(scale), html, cls, fn})
function it(sc,o){const e=div(o.parent||sc.e,'it '+(o.cls||''),o.html||'');if(o.css)e.style.cssText+=o.css;const r={x:540,y:960,rot:0,fl:7,s:1,fx:'pop',ofx:'shrink',in:sc.a,out:99,...o,e,sd:++seed};items.push(r);return r}
// headline: lines = [[ [word,time,cls], ... ], ...]
function hl(sc,lines,o){const r=it(sc,{fx:'none',fl:3,rot:-2,...o,in:lines[0][0][1],cls:'hl',css:`font-size:${o.size||110}px`});
 r.ws=[];for(const L of lines){const l=div(r.e,'ln');for(const [w,t,c] of L){const s=document.createElement('span');s.className='w '+(c||'');s.textContent=w;l.appendChild(s);r.ws.push([s,t])}}return r}
function apply(r,t){const k=t-r.in,e=r.e;const q=seg(t,r.out,r.out+.26);if(k<0||q>=1){e.style.display='none';return}e.style.display='';
 let dx=0,dy=0,s=r.s,rot=r.rot,op=1;const sp=spring(k,r.w||12,r.d||7.5),soft=spring(k,8,6);
 switch(r.fx){case'pop':s*=Math.max(0,lerp(.25,1,sp));rot+=(1-sp)*14*(r.sd%2?1:-1);op=clamp(k/.1);break;
  case'up':dy=(1-soft)*1100;rot+=(1-soft)*8;break;case'drop':dy=-(1-soft)*1200;rot-=(1-soft)*8;break;
  case'left':dx=-(1-soft)*1150;rot-=(1-soft)*12;break;case'right':dx=(1-soft)*1150;rot+=(1-soft)*12;break;
  case'thump':{const z=eo(clamp(k/.16));s*=lerp(2.6,1,z);op=clamp(k/.08);break}
  case'fade':op=eo(clamp(k/.6));dy=(1-eo(clamp(k/.7)))*30;break}
 const f=r.fl*clamp(k/.8);dy+=Math.sin(t*1.7+r.sd*1.3)*f;dx+=Math.cos(t*1.2+r.sd*2.1)*f*.5;rot+=Math.sin(t*1.3+r.sd)*f*.09;
 if(q>0){const z=ei(q);op*=1-q;if(r.ofx=='shrink')s*=1-.3*z;if(r.ofx=='up')dy-=500*z;if(r.ofx=='left')dx-=900*z;if(r.ofx=='right')dx+=900*z;if(r.ofx=='zoom')s*=1+.6*z}
 let p={x:r.x+dx,y:r.y+dy,s,rot,op};if(r.fn)p=r.fn(p,t,k,r)||p;
 e.style.opacity=p.op;e.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-50%) rotate(${p.rot}deg) scale(${p.s})${p.tx||''}`;
 if(r.ws)for(const [w,wt] of r.ws){const j=t-wt;if(j<0){w.style.opacity=0;continue}const z=spring(j,13,9);w.style.opacity=clamp(j/.09);w.style.transform=`translateY(${(1-z)*34}px) rotate(${(1-z)*-5}deg) scale(${lerp(.45,1,z)})`}}
function seek(t){
 for(const h of hooks)h(t);
 for(const s of scenes){const on=t>=s.a&&t<s.b+.32;s.e.style.display=on?'':'none';if(!on)continue;const q=seg(t,s.b,s.b+.32),z=ei(q);let tr='';
  if(q>0){if(s.out=='shrink')tr=`scale(${1-.16*z})`;if(s.out=='zoom')tr=`scale(${1+.55*z})`;if(s.out=='up')tr=`translateY(${-700*z}px)`;if(s.out=='left')tr=`translateX(${-800*z}px) rotate(${-5*z}deg)`}
  s.e.style.transform=tr;s.e.style.opacity=1-q}
 for(const r of items)apply(r,t)}
window.seek=seek;
