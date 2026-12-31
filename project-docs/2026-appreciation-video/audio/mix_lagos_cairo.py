"""Soundtrack for the Lagos to Cairo film. ANNOUNCE is kept clear for the airport announcement:
save it as assets/audio/announcement.wav (or .mp3), run this again, and it is placed at 25.4 s automatically."""
import numpy as np,subprocess,wave,os
H=os.path.dirname(os.path.abspath(__file__));A=os.path.join(H,'../assets/audio');SR=48000;DUR=46.0;N=int(SR*DUR);rng=np.random.default_rng(11);ANNOUNCE=(25.4,31.0)
def load(p,af='anull'):
    r=subprocess.run(['ffmpeg','-v','error','-i',p,'-af',af,'-ar',str(SR),'-ac','2','-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(r,np.float32).reshape(-1,2).astype(float)
def put(b,x,t,g=1.,pan=0.):
    i=int(t*SR);x=x if x.ndim==2 else np.stack([x*np.sqrt((1-pan)/2)*1.414,x*np.sqrt((1+pan)/2)*1.414],1)
    n=min(len(x),len(b)-i)
    if n>0:b[i:i+n]+=x[:n]*g
db=lambda d:10**(d/20)
T=lambda d:np.arange(int(d*SR))/SR
def band(x,lo,hi):
    F=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);F*=1/(1+(lo/np.maximum(f,1))**4)*1/(1+(f/hi)**4);return np.fft.irfft(F,len(x))
def norm(x):return x/np.max(np.abs(x))
def whoosh(d=.55,lo=300,hi=5000):
    t=T(d);n=rng.standard_normal(len(t));a=band(n,lo,hi*.35);b=band(n,hi*.3,hi);k=t/d;e=np.sin(np.pi*k**.75)**2;return norm((a*(1-k)+b*k*1.1)*e)
def pop(f=520):
    t=T(.14);return norm(np.sin(2*np.pi*(f*t+f*.9*(1-np.exp(-t*50))/50))*np.exp(-t*38))
def thump():
    t=T(.38);return norm(np.sin(2*np.pi*(52*t+70*(1-np.exp(-t*30))/30))*np.exp(-t*13)+.18*band(rng.standard_normal(len(t)),200,1800)*np.exp(-t*60))
def flick():
    t=T(.09);return norm(band(rng.standard_normal(len(t)),1500,8000)*np.exp(-t*55)*np.minimum(1,t*600))
def bell(f,d=1.4):
    t=T(d);return sum(a*np.sin(2*np.pi*f*m*t)*np.exp(-t*k) for m,a,k in[(1,1,3.2),(2.01,.45,5),(3.02,.2,8),(4.2,.08,12)])*np.minimum(1,t*400)
def ding():
    x=np.zeros(int(1.6*SR));a=bell(1318.5);b=bell(1975.5);x[:len(a)]+=a;i=int(.13*SR);x[i:i+len(b)]+=b[:len(x)-i];return norm(x)
def shimmer(root=587.33,d=3.):
    x=np.zeros((int(d*SR),2))
    for i,s in enumerate([0,4,7,12,16,19,24]):
        b=bell(root*2**(s/12),2.);put(x,b,i*.085,.5*(.92**i),(-1)**i*.45)
    return x/np.max(np.abs(x))
def click():
    t=T(.03);return norm(band(rng.standard_normal(len(t)),1800,6000)*np.exp(-t*220))
def jet(d=2.6):
    t=T(d);n=rng.standard_normal(len(t));k=t/d;return norm((band(n,60,420)+.35*band(n,500,2400)*k)*np.sin(np.pi*k)**1.6)
fx=np.zeros((N,2));P=lambda x,t,g,p=0:put(fx,x,t,db(g),p)
def sea(d):
    t=T(d);n=band(rng.standard_normal(len(t)),120,1400);return norm(n*(.6+.4*np.sin(2*np.pi*t/2.3))*np.sin(np.pi*t/d)**.6)
P(sea(5.2),2.8,-25);P(sea(4.8),24.8,-31)
for t in[2.85,7.3,12.5,16.7,18.62,20.6,24.65,29.2,31.3,35.25,38.9]:P(whoosh(.6),t,-19,rng.uniform(-.3,.3))
for i in range(13):P(click(),8.52+i*.096,-20,rng.uniform(-.2,.2))
for t in[12.0,15.45]:P(click(),t,-13)
for t in[1.35,7.85,10.05,10.5,13.6,13.8,14.0,14.2,17.75,19.55,36.1,36.25,36.4,36.55,36.5,36.9]:P(pop(rng.uniform(480,640)),t,-21,rng.uniform(-.4,.4))
for i in range(6):P(pop(440+i*45),32.0+i*.24,-20,(-1)**i*.4)
P(ding(),10.1,-22);P(thump(),17.61,-10);P(thump(),19.3,-14);P(ding(),17.8,-20);P(ding(),19.6,-20);P(jet(4.4),20.6,-14);P(jet(2.4),0.2,-27)
P(shimmer(440),39.2,-20);P(shimmer(587.33,4),41.7,-16);P(thump(),41.72,-17)
ann=next((f'{A}/announcement.{e}' for e in('wav','mp3','m4a') if os.path.exists(f'{A}/announcement.{e}')),None)
mus=load(f'{A}/brand-sound.mp3')[:N];t=np.arange(N)/SR;env=np.interp(t,[0,.02,2.6,4.6,24.4,25.3,31.0,31.9,43.2,45.7,46],[-60,0,0,-6,-6,-21,-21,-2,-2,-55,-90])
q=np.arange(0,DUR,.01);e=np.interp(q,t,env);k=np.hanning(35);k/=k.sum();s=np.convolve(np.pad(e,35,mode='edge'),k,'same')[35:-35];env2=np.interp(t,q,s);env2[t<1]=env[t<1]
mix=mus*db(env2)[:,None]+fx
if ann:
    v=load(ann,'loudnorm=I=-15:TP=-2');put(mix,v[:int((ANNOUNCE[1]-ANNOUNCE[0])*SR)],ANNOUNCE[0]);print('announcement placed')
w=wave.open(f'{H}/lc_pre.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(mix*.6,-1,1)*32767).astype('<i2').tobytes());w.close()
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{H}/lc_pre.wav','-af','volume=5.4dB,alimiter=limit=0.84:attack=4:release=80:level=false','-ar','48000',f'{H}/lagos_cairo_mix.wav'],check=True)
