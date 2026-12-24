import re
src=open('../rt/sv.py').read(); head=src[:src.index('# tension')].replace('D=26.0','D=23.6')
exec(head)
E=[];q=60/112
# hook tension -> ticking puzzle -> groove after the line is revealed
for i in range(26):
    t=.55+i*q/2
    if t<9.6: E.append((0,t,.2,[57,60,64,69,56,59,64,68][i%8],84)); 
    if t<9.6 and i%2==0: E+=[(9,t,.1,37,62),(2,t,.3,45 if (i//8)%2==0 else 44,80)]
    if t<9.6 and i%8==0: E+=[(3,t,q*4,n,58) for n in ((45,57,60) if i%16==0 else (44,56,59))]
E+=[(3,11.75,2.1,n,70) for n in(44,50,56,59)]
T0=16.25; pr=[(41,[60,65,69]),(43,[59,62,67]),(48,[60,64,67]),(45,[60,64,69])]
nb=int((22.9-T0)/q)
for i in range(nb):
    t=T0+i*q; r,c=pr[(i//4)%4]
    E+=[(9,t,.1,36 if i%2==0 else 39,106 if i%2==0 else 94),(9,t,.1,42,60),(9,t+q/2,.1,42,76),(2,t,q*.7,r,100),(2,t+q*.75,q*.25,r+(7 if i%4==3 else 0),84)]
    for k,x in enumerate((0,1,2,1)):
        if (i*4+k)%8 in(0,3,6,2,5): E.append((1,t+k*q/4,.3,c[x]+12,80))
    if i%4==0: E+=[(3,t,q*4,n,54) for n in c]
E+=[(1,T0+nb*q,1,n,95) for n in(72,76,79)]+[(2,T0+nb*q,.6,48,105),(9,T0+nb*q,.2,36,110)]
add(syn('m',E),0,.38)
def tick(f): t=tt(.12); return np.sin(2*np.pi*f*t)*np.exp(-t*55)+.4*fl(rng.randn(len(t)),'high',4000)*np.exp(-t*120)
def shut(): t=tt(.28); n=fl(rng.randn(len(t)),'high',1800); return n*np.exp(-t*60)+np.roll(n,int(.11*SR))*np.exp(-np.maximum(0,t-.11)*50)*(t>.11)
def whoo(d): t=tt(d); return fl(rng.randn(len(t)),'band',[300,3000])*np.sin(np.pi*t/d)**2
add(slam(),0,.75); add(whoo(.9),.5,.35); add(boom(),1.68,.6)
for k in range(3): add(tick(1500),3.42+.81*k,.55); add(tick(1100),3.42+.81*k+.405,.3)
add(ris(1.0),4.85,.3)
for t in(6.55,7.95,8.2,9.15): add(pop(620),t,.22); add(ding(),t,.2)
add(ris(.6),9.2,.35); add(slam(),9.82,.85); add(boom(),10.85,.6); add(pop(880),11.75,.35)
for k in range(9): add(tick(900+90*k),12.32+.085*k,.3)
add(slam(),12.75,.8); add(whoo(.6),13.75,.4); add(boom(),15.2,.8); add(whoo(.4),14.7,.25)
add(scr(1.75),16.4,.10); add(ding(),18.2,.35); add(boom(),18.62,.5); add(slam(),20.6,.5); add(shut(),21.11,.7); add(ding(),21.25,.2)
mix=np.tanh(mix*1.25); mix[-int(.12*SR):]*=np.linspace(1,0,int(.12*SR))[:,None]
wavfile.write('bed.wav',SR,(mix/np.abs(mix).max()*32000).astype('int16'))
subprocess.run('ffmpeg -v error -y -i ../m3/qA.wav -af atempo=1.15 qf.wav',shell=True)
v=wavfile.read('../m3/qA.wav')[1].astype(float)/32768; vf=wavfile.read('qf.wav')[1].astype(float)/32768; V=np.zeros(N)
for s,a,b,t in((v,0.25,0.72,0.03),(v,1.23,3.25,0.52),(v,3.89,4.87,2.58),(v,5.61,6.1,5.88),(v,6.38,7.1,6.52),(v,7.52,8.08,7.3),(v,8.3,8.93,8.0),(v,9.38,10.03,8.69),(v,10.45,11.0,9.36),(v,11.63,13.58,9.93),(v,13.96,15.33,11.95),(v,15.81,17.88,13.96),(v,18.16,19.36,16.28),(v,19.46,20.7,17.5),(vf,18.27826086956522,19.869565217391308,18.76),(vf,20.156521739130437,20.93913043478261,20.38),(v,24.5,25.49,21.2),(v,25.73,26.75,22.22)):
    x=s[int(a*SR):int(b*SR)].copy(); k=int(.012*SR); x[:k]*=np.linspace(0,1,k); x[-k:]*=np.linspace(1,0,k); i=int(t*SR); assert not V[i:i+len(x)].any(),t; V[i:i+len(x)]=x
wavfile.write('vo.wav',SR,(V*32000).astype('int16'))
subprocess.run('''ffmpeg -v error -y -i vo.wav -i bed.wav -filter_complex "[0]highpass=f=70,equalizer=f=220:t=q:w=1:g=2,equalizer=f=3600:t=q:w=1.2:g=-2.5,highshelf=f=8000:g=-2,acompressor=threshold=-22dB:ratio=2.2:attack=12:release=140:makeup=2,loudnorm=I=-15:TP=-2,aresample=44100,pan=stereo|c0=c0|c1=c0,asplit[v][k];[1]loudnorm=I=-22:TP=-3,aresample=44100[b];[b][k]sidechaincompress=threshold=0.03:ratio=6:attack=8:release=250[d];[v][d]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-2:LRA=11,aresample=44100" song2.wav''',shell=True,check=True)
