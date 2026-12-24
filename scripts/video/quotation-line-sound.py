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
add(syn('m',E),0,.42)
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
add(scr(1.75),16.4,.10); add(ding(),18.2,.35); add(boom(),18.62,.5); add(slam(),19.95,.6); add(shut(),20.86,.8); add(ding(),21.0,.2)
mix=np.tanh(mix*1.25); mix[-int(.12*SR):]*=np.linspace(1,0,int(.12*SR))[:,None]
wavfile.write('bed.wav',SR,(mix/np.abs(mix).max()*32000).astype('int16'))
subprocess.run('ffmpeg -v error -y -i P.wav -af atempo=1.15 Pf.wav',shell=True)
v=wavfile.read('P.wav')[1].astype(float)/32768; vf=wavfile.read('Pf.wav')[1].astype(float)/32768; V=np.zeros(N); f=1.15
for s,a,b,t in((v,.25,.68,.03),(v,1.16,3.1,.5),(v,4.03,4.97,2.55),(vf,5.78/f,7.37/f,5.88),(vf,7.9/f,8.74/f,7.28),(vf,9.02/f,9.78/f,8.02),(vf,10.25/f,10.93/f,8.69),(vf,11.31/f,11.88/f,9.29),(v,12.57,14.46,9.82),(v,15.3,17.28,11.76),(v,18.1,19.92,13.96),(v,20.86,22.84,16.28),(v,23.62,25.68,18.62),(v,26.5,28.66,20.84)):
    x=s[int(a*SR):int(b*SR)].copy(); k=int(.012*SR); x[:k]*=np.linspace(0,1,k); x[-k:]*=np.linspace(1,0,k); i=int(t*SR); assert not V[i:i+len(x)].any(),t; V[i:i+len(x)]=x
wavfile.write('vo.wav',SR,(V*32000).astype('int16'))
exec(src[src.index("subprocess.run('''ffmpeg"):])
