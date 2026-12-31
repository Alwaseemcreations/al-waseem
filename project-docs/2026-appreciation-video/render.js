// node render.js stills t1,t2,... outdir   |   node render.js video from to out.mp4   (frames at 30 fps)
const {chromium}=require('playwright'),{spawn}=require('child_process'),path=require('path');
(async()=>{const [mode,a,b,c]=process.argv.slice(2);const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await br.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>{console.error('PAGE',e.message);process.exitCode=1});
await p.goto('file://'+path.join(__dirname,'src',process.env.PAGE||'index.html'));await p.evaluate(()=>window.ready.then(()=>1));
if(mode=='stills'){for(const t of a.split(',')){await p.evaluate(t=>seek(t),+t);
  const bad=await p.evaluate(()=>[...document.querySelectorAll('.w,.tag,.pill,.url,.tl,.ntf')].filter(e=>e.offsetParent!==null&&+getComputedStyle(e).opacity>.9).map(e=>[e.textContent,e.getBoundingClientRect()]).filter(([x,r])=>r.width&&(r.left<18||r.right>1062)).map(([x,r])=>x+` ${Math.round(r.left)}..${Math.round(r.right)}`));if(bad.length)console.log(t,'EDGE',bad.join(' | '));
  await p.screenshot({path:`${b}/${(+t).toFixed(2).padStart(5,'0')}.jpg`,quality:80,type:'jpeg'})}}
else{const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','fast','-crf','14','-pix_fmt','yuv420p','-r','30',c],{stdio:['pipe','inherit','inherit']});
  for(let f=+a;f<+b;f++){await p.evaluate(t=>seek(t),f/30);const s=await p.screenshot({type:'jpeg',quality:96});if(!ff.stdin.write(s))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
await br.close()})();
