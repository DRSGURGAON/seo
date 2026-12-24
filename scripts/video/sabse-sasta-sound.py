import re
src=open('../rt/sv.py').read(); head=src[:src.index('# tension')].replace('D=26.0','D=22.8')
exec(head)
E=[];q=60/104
pr=[(45,[57,60,64]),(41,[57,60,65]),(48,[55,60,64]),(43,[55,59,62])]
def groove(T0,T1,full):
    nb=int(round((T1-T0)/q))
    for i in range(nb):
        t=T0+i*q; r,c=pr[(i//4)%4]
        E.extend([(9,t+q/2,.1,42,64),(2,t,q*.6,r-12 if r>43 else r,92)])
        if full or i%2==0: E.append((9,t,.1,36 if i%2==0 else 39,100))
        for k,z in enumerate((0,1,2,1)):
            if (i*4+k)%8 in(0,3,5,6): E.append((0 if not full else 1,t+k*q/4,.28,c[z]+12,76))
        if i%4==0: E.extend([(3,t,q*4,n,50) for n in c])
groove(.02,7.9,False)
for i in range(17):                                             # detective walk under the questions
    t=8.0+i*.29; E.append((2,t,.2,[45,48,52,51,50,48,47,44][i%8]-12,96)); E.append((0,t+.145,.12,[69,72,76,75,74,72,71,68][i%8],60))
E+=[(3,13.1,2.9,n,68) for n in(44,50,56,59)]
groove(16.12,22.4,True)
E+=[(1,22.42-.3,.9,n,92) for n in(69,72,76)]+[(9,22.12,.2,36,105)]
add(syn('m',E),0,.36)
def tick(f): t=tt(.12); return np.sin(2*np.pi*f*t)*np.exp(-t*55)+.4*fl(rng.randn(len(t)),'high',4000)*np.exp(-t*120)
def shut(): t=tt(.28); n=fl(rng.randn(len(t)),'high',1800); return n*np.exp(-t*60)+np.roll(n,int(.11*SR))*np.exp(-np.maximum(0,t-.11)*50)*(t>.11)
def whoo(d): t=tt(d); return fl(rng.randn(len(t)),'band',[300,3000])*np.sin(np.pi*t/d)**2
def coin(g=1): t=tt(.35); return sum(np.sin(2*np.pi*f*(1+.01*rng.randn())*t)*np.exp(-t*(16+k*8))/(k+1) for k,f in enumerate((2350,3720,5480,7100)))*.6
for i in range(12): 
    if -.35+i*.13>=0: add(coin(),-.35+i*.13,.16,-.3)
for i in range(15):
    if -.4+i*.115>=0: add(coin(),-.4+i*.115,.14,.3)
add(slam(),0,.6); add(boom(),2.62,.5); add(pop(620),3.38,.25); add(pop(760),4.45,.25); add(ding(),6.6,.2); add(pop(520),6.15,.3)
for t in(8.0,9.75,11.35): add(tick(1300),t,.3)
for t in(8.5,10.25,11.95): add(pop(480),t,.28)
for t in(8.95,10.7,12.4):
    add(boom(),t,.55)
    for k in range(3): add(coin(),t+.09*k,.24,-.3)
add(ris(1.1),13.25,.3); add(slam(),14.35,.75)
for k in range(14): add(coin(),14.5+.1*k+.03*rng.rand(),.10,rng.rand()-.5)
add(ding(),14.75,.2); add(whoo(.5),15.95,.35); add(boom(),16.15,.5); add(boom(),17.4,.55)
for k in range(4): add(pop(700+80*k),16.75+.16*k,.16)
add(scr(1.0),17.75,.08); add(ding(),18.8,.25); add(whoo(.5),19.35,.3); add(pop(880),20.1,.3); add(ding(),20.12,.2)
mix=np.tanh(mix*1.25); mix[-int(.12*SR):]*=np.linspace(1,0,int(.12*SR))[:,None]
wavfile.write('bed.wav',SR,(mix/np.abs(mix).max()*32000).astype('int16'))
v=wavfile.read('sA.wav')[1].astype(float)/32768; V=np.zeros(N)
for s,a,b,t in((v,0.35,2.36,0.05),(v,2.75,3.74,2.12),(v,4.33,5.04,3.35),(v,5.32,6.06,4.27),(v,6.49,7.26,5.2),(v,7.9,9.53,6.2),(v,10.15,10.57,8.0),(v,11.09,12.13,8.5),(v,12.73,13.19,9.75),(v,13.72,14.63,10.25),(v,15.19,15.76,11.35),(v,16.26,17.25,11.95),(v,17.81,18.17,13.12),(v,18.25,20.73,13.5),(v,21.29,22.45,16.15),(v,22.66,23.97,17.38),(v,24.15,24.72,18.74),(v,25.49,26.76,19.58),(v,26.88,27.92,20.9)):
    x=s[int(a*SR):int(b*SR)].copy(); k=int(.012*SR); x[:k]*=np.linspace(0,1,k); x[-k:]*=np.linspace(1,0,k); i=int(t*SR); assert not V[i:i+len(x)].any(),t; V[i:i+len(x)]=x
wavfile.write('vo.wav',SR,(V*32000).astype('int16'))
subprocess.run('''ffmpeg -v error -y -i vo.wav -i bed.wav -filter_complex "[0]highpass=f=70,equalizer=f=220:t=q:w=1:g=2,equalizer=f=3600:t=q:w=1.2:g=-2.5,highshelf=f=8000:g=-2,acompressor=threshold=-22dB:ratio=2.2:attack=12:release=140:makeup=2,loudnorm=I=-15:TP=-2,aresample=44100,pan=stereo|c0=c0|c1=c0,asplit[v][k];[1]loudnorm=I=-22:TP=-3,aresample=44100[b];[b][k]sidechaincompress=threshold=0.03:ratio=6:attack=8:release=250[d];[v][d]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-2:LRA=11,aresample=44100" song.wav''',shell=True,check=True)
