import numpy as np,mido,subprocess
from scipy.io import wavfile
from scipy.signal import butter,sosfilt
SR=44100;D=26.0;N=int(D*SR);mix=np.zeros((N,2));rng=np.random.RandomState(2)
fl=lambda a,t,c,o=2:sosfilt(butter(o,c,t,fs=SR,output='sos'),a,axis=0)
def add(x,t,g=1,p=0):
    x=np.asarray(x); x=np.stack([x*(1-max(0,p)),x*(1+min(0,p))],1) if x.ndim==1 else x
    i=int(t*SR); n=min(len(x),N-i); mix[i:i+n]+=x[:n]*g
tt=lambda d:np.arange(int(d*SR))/SR
def slam():
    t=tt(1.3); n=rng.randn(len(t)); b=np.sin(2*np.pi*(48*t+30*(1-np.exp(-t*18))/18*3))*np.exp(-t*5)
    m=sum(np.sin(2*np.pi*f*t+k)*np.exp(-t*(7+k*2))*.22 for k,f in enumerate((183,297,421,688,1130)))
    return np.tanh(1.6*(b+.9*fl(n,'low',2600)*np.exp(-t*22)+m+.25*np.roll(fl(n,'high',2500)*np.exp(-t*30),int(.07*SR))))
def boom(): t=tt(.9); return np.sin(2*np.pi*(45*t+5*(1-np.exp(-t*25))))*np.exp(-t*5)+.35*fl(rng.randn(len(t)),'low',1800)*np.exp(-t*30)
def pop(f=880): t=tt(.22); return (np.sin(2*np.pi*f*t)*np.exp(-t*26)+.7*np.sin(2*np.pi*f*1.5*np.maximum(0,t-.07))*np.exp(-np.maximum(0,t-.07)*24)*(t>.07))
def ding(): t=tt(.8); return sum(np.sin(2*np.pi*f*t)*np.exp(-t*(6+k*3))/(k+1) for k,f in enumerate((1318,2637,3951)))
def scr(d): t=tt(d); return fl(rng.randn(len(t)),'band',[2500,7000])*(.4+.6*np.abs(np.sin(2*np.pi*7*t+np.sin(9*t))))*np.minimum(1,(d-t)*20)
def ris(d): t=tt(d); return fl(rng.randn(len(t)),'band',[500,5000])*(t/d)**2.5
def syn(name,ev):
    m=mido.MidiFile(ticks_per_beat=480); tr=mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo',tempo=500000)); L=[]
    for ch,pr in ((0,45),(1,12),(2,33),(3,48),(9,0)): tr.append(mido.Message('program_change',channel=ch,program=pr))
    for ch,s,d,n,v in ev: L+=[(int(s*960),1,ch,n,v),(int((s+d)*960),0,ch,n,0)]
    L.sort(); now=0
    for s,on,ch,n,v in L: tr.append(mido.Message('note_on',channel=ch,note=n,velocity=v,time=s-now)); now=s
    m.save(name+'.mid'); subprocess.run(['fluidsynth','-ni','-q','-g','0.7','-F',name+'.wav','-r',str(SR),'/usr/share/sounds/sf2/FluidR3_GM.sf2',name+'.mid'],check=True,stdout=subprocess.DEVNULL)
    a=wavfile.read(name+'.wav')[1].astype(float)/32768; return a/np.abs(a).max()
# tension: pizzicato + clock tick, 3.0-8.5
E=[];b=.2875
for i in range(19):
    t=3.4+i*b; E.append((0,t,.2,[57,60,64,60,56,59,64,59][i%8],88)); 
    if i%2==0: E.append((9,t,.1,37,60))
    if i%8==0: E+=[(3,t,b*8,n,66) for n in ((45,57,60) if i%16==0 else (44,56,59))]
# groove 10.6-23.4, 108 bpm
q=60/108; T0=11.8; pr=[(48,[60,64,67]),(43,[59,62,67]),(45,[60,64,69]),(41,[60,65,69])]
nb=int((25.3-T0)/q)
for i in range(nb):
    t=T0+i*q; r,c=pr[(i//4)%4]
    E+=[(9,t,.1,36 if i%2==0 else 39,104 if i%2==0 else 92),(9,t,.1,42,60),(9,t+q/2,.1,42,74),(2,t,q*.7,r,100),(2,t+q*.75,q*.25,r+(7 if i%4==3 else 0),84)]
    for k,x in enumerate((0,1,2,1)): 
        if (i*4+k)%8 in (0,3,6,2,5): E.append((1,t+k*q/4,.3,c[x]+12,78))
    if i%4==0: E+=[(3,t,q*4,n,52) for n in c]
E+=[(1,T0+nb*q,1,n,95) for n in(72,76,79)]+[(2,T0+nb*q,.6,36,105),(9,T0+nb*q,.2,36,110)]
add(syn('m',E),0,.42)
add(ris(1.0),.12,.4); add(slam(),1.15,.9); add(boom(),2.5,.55)
for t,f in((3.45,880),(4.2,660),(6.45,880)): add(pop(f),t,.35)
add(ris(.5),8.5,.3); add(boom(),9.0,.8); add(boom(),10.35,.7); add(boom(),10.75,.7)
for r in(13.75,15.75,17.8): add(pop(520),r,.15); add(ding(),r+1.1,.2)
add(boom(),20.65,.75); add(boom(),21.6,.7); add(ding(),22.6,.22)
mix=np.tanh(mix*1.25); mix[-int(.35*SR):]*=np.linspace(1,0,int(.35*SR))[:,None]
wavfile.write('bed.wav',SR,(mix/np.abs(mix).max()*32000).astype('int16'))

v=wavfile.read('v1.wav')[1].astype(float)/32768; V=np.zeros(N)
for a,b,t in((.9,2.02,.06),(2.16,4.02,1.4),(4.58,6.92,3.85),(7.48,9.92,6.45),(10.5,13.12,9.08),(13.66,15.4,11.9),(15.84,17.68,13.8),(17.98,19.85,15.8),(20.27,22.96,17.85),(23.38,25.2,20.7),(25.58,27.58,22.7)):
    x=v[int(a*SR):int(b*SR)].copy(); k=int(.012*SR); x[:k]*=np.linspace(0,1,k); x[-k:]*=np.linspace(1,0,k); i=int(t*SR); assert not V[i:i+len(x)].any(),t; V[i:i+len(x)]=x; print(t,round(t+b-a,2))
wavfile.write('vo.wav',SR,(V*32000).astype('int16'))
subprocess.run('''ffmpeg -v error -y -i vo.wav -i bed.wav -filter_complex "[0]highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2,loudnorm=I=-15:TP=-2,aresample=44100,pan=stereo|c0=c0|c1=c0,asplit[v][k];[1]loudnorm=I=-20:TP=-3,aresample=44100[b];[b][k]sidechaincompress=threshold=0.03:ratio=6:attack=8:release=250[d];[v][d]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-2:LRA=11,aresample=44100" song.wav''',shell=True,check=True)
