import sys,re,os
os.chdir('/tmp/claude-0/s/582937440022/scratchpad/m3'); sys.argv+=['']; n=sys.argv[1]
import pro
W={'1':pro.W1,'2':pro.W2,'3':pro.W3}[n]; D={'1':24.2,'2':24.3,'3':24.6}[n]
base=open('../rt/sv.py').read(); base=base[:base.index('# tension')].replace('D=26.0','D=%s'%D); exec(base)
q1=open('../q1/s2.py').read(); exec(q1[q1.index('def tick'):q1.index('add(slam(),0,.75)')])
S={'1':q1[q1.index('add(slam(),0,.75)'):q1.index('mix=np.tanh')]}
a=open('../m2/s.py').read(); S['2']=a[a.index('def rain'):a.index('mix=np.tanh')]; a=open('s.py').read(); S['3']=a[a.index('def coin'):a.index('mix=np.tanh')]
# calm music: electric piano, pad, soft beat
E=[];q=60/92; pr={'1':[(45,[57,60,64,67]),(41,[57,60,64,65]),(48,[55,60,64,67]),(43,[55,59,62,67])],'2':[(43,[59,62,66,67]),(40,[59,62,64,67]),(48,[60,64,67,71]),(38,[57,60,66,69])],'3':[(38,[57,60,65,69]),(46,[58,62,65,69]),(41,[57,60,65,69]),(48,[55,60,64,67])]}[n]
nb=int((D-1.1)/q)
for i in range(nb):
    t=.05+i*q; r,c=pr[(i//4)%4]
    if i%4==0: E+=[(3,t,q*4.1,x,46) for x in c]+[(2,t,q*2.6,r-12 if r>41 else r,78)]
    if i%4==3: E.append((2,t,q*.8,r-12 if r>41 else r,62))
    for k in(0,1): E.append((1,t+k*q/2,q*.9,c[[0,2,1,3,2,1,3,2][(i*2+k)%8]]+12,58 if k else 68))
    if i>=4: E+=[(9,t,.1,36 if i%2==0 else 37,66 if i%2==0 else 48),(9,t+q/2,.1,42,34)]
E+=[(1,.05+nb*q,1,x+12,60) for x in pr[0][1]]+[(3,.05+nb*q,1,x,46) for x in pr[0][1]]
add(syn('mp'+n,E).copy()/1,0,.5)
_a=add
def IW(t):
    for (a,b),(c,d) in zip(W,W[1:]):
        if b<=t<=d and d>b: return a+(c-a)*(t-b)/(d-b)
    return None
def add(x,t,g=1,p=0):
    u=IW(t)
    if u is None or u<0: return
    _a(x,u,g*.4,p)
slam=lambda:boom()*.5; boing=lambda:np.zeros(10); shut0=shut
exec(S[n]); add=_a
mix=np.tanh(mix*1.1); mix[-int(.5*SR):]*=np.linspace(1,0,int(.5*SR))[:,None]
wavfile.write('bed%s.wav'%n,SR,(mix/np.abs(mix).max()*32000).astype('int16'))
seg={'1':[(.257,2.878,.15),(3.876,4.568,3.0),(5.589,5.915,4.9),(6.699,7.133,5.42),(7.849,8.439,6.15),(9.268,9.724,6.9),(10.55,11.12,7.65),(11.8,12.29,8.38),(13.2,15.18,9.25),(15.39,17.56,11.45),(18.11,19.82,13.9),(20.42,21.33,16.0),(21.8,22.79,17.05),(23.58,24.78,18.5),(25.28,26.13,19.85),(26.95,27.85,21.15),(28.22,29.31,22.2)],
'2':[(.342,2.601,.15),(3.411,4.506,2.7),(5.317,5.74,4.05),(6.711,7.081,4.95),(7.909,8.38,5.8),(9.033,10.39,6.7),(11.06,12.76,8.35),(13.24,13.98,10.35),(14.27,16.0,11.24),(16.97,17.66,13.2),(18.65,19.36,14.3),(20.17,20.77,15.4),(21.13,21.79,16.15),(23.45,25.29,17.15),(26.05,27.5,19.2),(28.8,29.82,20.95),(30.08,31.41,22.12)],
'3':[(.278,2.493,.15),(3.012,4.407,2.5),(5.059,5.835,4.15),(6.304,7.054,5.05),(7.89,8.568,6.0),(9.21,10.76,6.95),(11.47,11.78,8.78),(12.53,13.34,9.22),(14.01,14.37,10.25),(14.99,15.84,10.75),(16.48,16.99,11.85),(17.65,18.68,12.52),(19.32,20.94,13.78),(21.46,23.05,15.55),(23.66,25.06,17.4),(25.75,26.97,18.97),(27.34,27.81,20.35),(28.5,30.06,21.05),(30.31,31.39,22.77)]}[n]
v=wavfile.read('p%s.wav'%n)[1].astype(float)/32768; V=np.zeros(N)
for a,b,t in seg:
    x=v[int((a-.035)*SR):int((b+.05)*SR)].copy(); k=int(.015*SR); x[:k]*=np.linspace(0,1,k); x[-k:]*=np.linspace(1,0,k); i=int((t-.035)*SR); V[i:i+len(x)]+=x
wavfile.write('vo%s.wav'%n,SR,(V*32000).astype('int16'))
ch=open('chain.txt').read().replace('vo.wav','vo%s.wav'%n).replace('bed.wav','bed%s.wav'%n).replace('song.wav','pro%s.wav'%n); exec(ch)
