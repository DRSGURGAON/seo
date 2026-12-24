import re
src=open('../rt/sv.py').read(); head=src[:src.index('# tension')].replace('D=26.0','D=24.3')
exec(head)
E=[];q=60/116
for i in range(34):
    t=.5+i*q/2
    if t>8.7: break
    E.append((0,t,.2,[50,53,57,62,49,52,57,61][i%8]+12,86))
    if i%2==0: E+=[(9,t,.1,37,60),(2,t,.3,38 if (i//8)%2==0 else 45,88)]
    if t>1.9 and i%2==0: E.append((9,t,.1,36,84))
    if i%8==0: E+=[(3,t,q*4,n,58) for n in ((50,53,57) if i%16==0 else (49,52,57))]
for k,x in enumerate((50,54,57,61,57,54,50,54)): E.append((2,8.75+k*.28,.2,x-12,96)); E.append((0,8.75+k*.28,.2,x+12,80))   # careless mover: clumsy walk
E+=[(3,11.7,1.6,n,72) for n in(44,50,56,59)]
T0=13.33; pr=[(43,[59,62,67]),(48,[60,64,67]),(45,[60,64,69]),(50,[62,66,69])]
nb=int((23.5-T0)/q)
for i in range(nb):
    t=T0+i*q; r,c=pr[(i//4)%4]
    E+=[(9,t,.1,36 if i%2==0 else 39,108 if i%2==0 else 96),(9,t,.1,42,60),(9,t+q/2,.1,42,78),(2,t,q*.7,r-12 if r>45 else r,100),(2,t+q*.75,q*.25,r,84)]
    for k,x in enumerate((0,1,2,1)):
        if (i*4+k)%8 in(0,3,6,2,5): E.append((1,t+k*q/4,.3,c[x]+12,80))
    if i%4==0: E+=[(3,t,q*4,n,54) for n in c]
E+=[(1,T0+nb*q,1,n,95) for n in(71,74,79)]+[(2,T0+nb*q,.6,43,105),(9,T0+nb*q,.2,36,110)]
add(syn('m',E),0,.42)
def tick(f): t=tt(.12); return np.sin(2*np.pi*f*t)*np.exp(-t*55)+.4*fl(rng.randn(len(t)),'high',4000)*np.exp(-t*120)
def shut(): t=tt(.28); n=fl(rng.randn(len(t)),'high',1800); return n*np.exp(-t*60)+np.roll(n,int(.11*SR))*np.exp(-np.maximum(0,t-.11)*50)*(t>.11)
def whoo(d): t=tt(d); return fl(rng.randn(len(t)),'band',[300,3000])*np.sin(np.pi*t/d)**2
def rain(d): t=tt(d); return fl(rng.randn(len(t)),'high',2500)*np.sin(np.pi*t/d)**.6
def boing(): t=tt(.5); return np.sin(2*np.pi*(260*t+14*np.sin(2*np.pi*13*t)*np.exp(-t*3)))*np.exp(-t*7)
add(slam(),0,.75); add(whoo(.8),.5,.35); add(boom(),1.18,.6); add(boom(),3.0,.6); add(ris(.7),3.5,.35)
add(whoo(1.0),4.15,.8); add(pop(620),4.25,.25); add(rain(1.1),5.15,.16); add(pop(740),5.25,.25)
for k in range(4): add(scr(.2),6.27+.17*k,.32)
add(boom(),6.25,.6); add(boom(),8.0,.7); add(pop(520),8.7,.35); add(whoo(.8),9.0,.4); add(boom(),9.95,.6)
add(slam(),11.1,.9); add(ris(.5),11.8,.3); add(slam(),12.32,.6)
for k in range(3): add(boing(),12.38+.09*k,.38)
for t in(13.35,14.75,16.15): add(whoo(.35),t-.12,.35); add(ding(),t,.28)
add(scr(1.1),14.95,.09); add(boom(),17.0,.85); add(whoo(.5),18.05,.35); add(pop(700),18.2,.2)
for k in range(16): add(tick(1500+60*(k%3)),20.07+.062*k,.22)
add(pop(880),21.15,.35); add(ding(),21.2,.25); add(shut(),21.6,.7)
for k in range(3): add(pop(700+90*k),21.82+.15*k,.2)
mix=np.tanh(mix*1.25); mix[-int(.12*SR):]*=np.linspace(1,0,int(.12*SR))[:,None]
wavfile.write('bed.wav',SR,(mix/np.abs(mix).max()*32000).astype('int16'))
v=wavfile.read('Leda.wav')[1].astype(float)/32768; V=np.zeros(N)
for s,a,b,t in((v,0.25,0.64,0.03),(v,0.98,2.19,0.55),(v,2.68,4.15,2.22),(v,4.57,5.03,4.25),(v,5.48,5.94,5.25),(v,6.33,6.88,6.25),(v,7.47,8.47,7.38),(v,8.86,11.09,8.75),(v,11.3,11.78,11.1),(v,12.16,12.62,11.72),(v,12.76,13.69,12.33),(v,14.25,14.96,13.35),(v,15.27,15.98,14.77),(v,16.21,16.88,16.2),(v,16.95,17.69,16.98),(v,18.28,19.85,18.17),(v,20.29,21.54,20.08),(v,22.1,22.8,21.67),(v,22.93,24.2,22.42)):
    x=s[int(a*SR):int(b*SR)].copy(); k=int(.012*SR); x[:k]*=np.linspace(0,1,k); x[-k:]*=np.linspace(1,0,k); i=int(t*SR); assert not V[i:i+len(x)].any(),t; V[i:i+len(x)]=x
wavfile.write('vo.wav',SR,(V*32000).astype('int16'))
exec(src[src.index("subprocess.run('''ffmpeg"):])
