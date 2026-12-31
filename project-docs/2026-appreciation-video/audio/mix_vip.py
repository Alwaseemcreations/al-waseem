"""Soundtrack for the VIP booking sequence."""
import numpy as np,subprocess,wave,os
H=os.path.dirname(os.path.abspath(__file__));A=os.path.join(H,'../assets/audio');SR=48000;DUR=31.0;N=int(SR*DUR);rng=np.random.default_rng(11);ANNOUNCE=(25.4,31.0)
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
TAPS=[3.0, 4.45, 8.42, 10.58, 13.78, 15.25, 16.32]
KEY=[.75+i*2/25 for i in range(25)]
for x in KEY:P(click(),x,-23,rng.uniform(-.2,.2))
for x in TAPS:P(click(),x,-12)
for x in[17.3,18.6,20.7,21.6,22.45]:P(pop(560),x,-13)
for x in[.45,.95,1.25,6.0,6.2,6.4,6.6,13.9,14.2,14.35]:P(pop(rng.uniform(470,650)),x,-17,rng.uniform(-.4,.4))
for i in range(5):P(pop(480+i*70),13.75+i*.12,-14,(i-2)*.2)
for x in[.02,4.7,9.8,13.05,15.3,16.55,16.95,23.4,25.45,26.95]:P(whoosh(.55),x,-15,rng.uniform(-.3,.3))
for x in[10.95,11.75]:P(click(),x,-10);P(pop(700),x,-16)
P(ding(),3.45,-13);P(thump(),8.55,-3);P(shimmer(587.33,3),8.55,-14);P(thump(),12.1,-10)
P(ding(),23.5,-13);P(thump(),24.4,0);P(shimmer(440),24.4,-14);P(ding(),25.6,-13);P(thump(),26.15,-4)
P(thump(),27.55,-3);P(jet(3.0),27.5,-7);P(shimmer(659.25,3),28.6,-13)
for x in[29.0,29.2,29.4]:P(pop(600),x,-15)
mus=load(f'{A}/brand-sound.mp3')[:N];t=np.arange(N)/SR;env=np.interp(t,[0,.02,2.6,4.6,23.2,24.2,30.2,31],[-60,0,0,-6,-6,-1,-1,-60])
q=np.arange(0,DUR,.01);e=np.interp(q,t,env);k=np.hanning(35);k/=k.sum();s=np.convolve(np.pad(e,35,mode='edge'),k,'same')[35:-35];env2=np.interp(t,q,s);env2[t<1]=env[t<1]
mix=mus*db(env2)[:,None]+fx
if False:
    v=load(ann,'loudnorm=I=-15:TP=-2');put(mix,v[:int((ANNOUNCE[1]-ANNOUNCE[0])*SR)],ANNOUNCE[0]);print('announcement placed')
w=wave.open(f'{H}/vip_pre.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(mix*.6,-1,1)*32767).astype('<i2').tobytes());w.close()
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{H}/vip_pre.wav','-af','volume=5.4dB,alimiter=limit=0.84:attack=4:release=80:level=false','-ar','48000',f'{H}/vip_mix.wav'],check=True)
