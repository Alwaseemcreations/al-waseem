"""Builds the final soundtrack: official brand sound + approved voice-over + original synthesised effects.
Usage: python mix.py   (needs numpy, ffmpeg)"""
import numpy as np,subprocess,wave,os
H=os.path.dirname(os.path.abspath(__file__));A=os.path.join(H,'../assets/audio');SR=48000;DUR=64.0;OFF=4.3;N=int(SR*DUR);rng=np.random.default_rng(7)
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
fx=np.zeros((N,2))
P=lambda x,t,g,p=0:put(fx,x,t,db(g),p)
P(shimmer(587.33),.55,-15);P(jet(2.8),1.9,-15,.1)
for t,p in[(1.35,-.4),(1.5,.4),(1.65,-.4),(1.8,.4)]:P(pop(620),t,-21,p)
for t in[4.45,7.85,9.8,12.3,14.68,17.2,19.02,20.32,21.6,23.2,25.7,37.72,40.9,45.15,49.35,52.85]:P(whoosh(.5),t,-23,rng.uniform(-.3,.3))
P(jet(2.2),4.95,-27);P(jet(2.2),9.9,-25);P(jet(1.7),51.4,-25)
for t in[8.12,8.3,8.62,17.6,19.35,20.72,22.15,25.9,28.5,42.3,50.0]:P(whoosh(.34,500,6500),t,-27)
for i in range(11):P(flick(),12.95+i*.135,-24,(-1)**i*.2)
for t in[6.72,12.98,17.95,19.6,20.95,22.6,26.95,27.64,28.5,29.36,36.6,36.75,36.9,39.2,39.4,39.75,43.18,43.86,45.9,46.55,47.2,47.95]:P(pop(rng.uniform(480,640)),t,-24,rng.uniform(-.4,.4))
for i in range(6):P(pop(440+i*45),23.32+i*.13,-24,(-1)**i*.4);P(pop(470+i*50),50.9+i*.12,-25,-.5+i*.2)
P(thump(),18.36,-14);P(thump(),11.1,-17);P(thump(),16.1,-17);P(thump(),50.36,-14)
for t in[26.45,27.2,28.05,28.95]:P(ding(),t,-32,.2)
P(shimmer(440,3),31.8,-31);P(flick(),38.15,-17);P(shimmer(659.25),38.3,-26);P(ding(),50.02,-23)
for i in range(22):P(click(),45.95+i*.098,-32,rng.uniform(-.2,.2))
for t in[43.95,45.85,46.65,48.05]:P(click(),t,-23)
P(shimmer(440),53.1,-22);P(shimmer(587.33,4),57.05,-17);P(thump(),57.1,-19)
# official brand sound: full level -> smooth fade -> continuous low bed -> gentle return for the signature
mus=load(f'{A}/brand-sound.mp3')[:N];t=np.arange(N)/SR
BED=-19.5;env=np.interp(t,[0,.02,3.7,5.45,56.9,58.7,61.6,63.9,64],[-60,0,0,BED,BED,-5,-5,-60,-90])
# round the corners of the volume curve so no level change is audible as a step (0.35 s)
q=np.arange(0,DUR,.01);e=np.interp(q,t,env);ker=np.hanning(35);ker/=ker.sum();s=np.convolve(np.pad(e,35,mode='edge'),ker,'same')[35:-35];env2=np.interp(t,q,s);env2[t<1]=env[t<1]
bed=mus*db(env2)[:,None]
vo=np.zeros((N,2));put(vo,load(f'{A}/voice-over.wav','highpass=f=70,acompressor=threshold=-20dB:ratio=2.2:attack=8:release=140:makeup=1.6,equalizer=f=3400:t=q:w=1.1:g=1.5'),OFF)
def wr(n,x):
    x=np.clip(x,-1,1);w=wave.open(f'{H}/{n}.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((x*32767).astype('<i2').tobytes());w.close()
wr('stem_music',bed);wr('stem_voice',vo*.8);wr('stem_fx',fx)
wr('premix',(bed+vo*1.06+fx*.8)*.7)
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{H}/premix.wav','-af','volume=7.4dB,alimiter=limit=0.84:attack=4:release=80:level=false','-ar','48000',f'{H}/final_mix.wav'],check=True)
