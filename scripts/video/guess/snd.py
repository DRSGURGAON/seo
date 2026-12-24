import json,subprocess,os
J='/tmp/claude-0/s/582937440022/scratchpad/'; os.chdir(J+'jan')
subprocess.run('ffmpeg -v error -y -i vo/xmas-gift.wav -af atempo=1.05 vo/xg.wav',shell=True,check=True)
from scipy.io import wavfile; import numpy as np
SR,x=wavfile.read('vo/xg.wav'); x=x.astype(float)/32768; k=1.05
G=[[(.31,2.14),(2.68,4.19)],[(7.45,8.41),(8.74,11.54)],[(12.88,15.77)],[(18.75,19.50),(19.85,22.03)],[(23.28,24.81),(25.52,26.79)],[(29.61,33.05)],[(34.34,35.63),(36.09,36.78)]]
CD=1.35; out=[]; t=.1; T=[]
def sil(d): global t; out.append(np.zeros(int(d*SR))); t+=int(d*SR)/SR
out.append(np.zeros(int(.1*SR)))
for i,l in enumerate(G):
    t0=t; st=[]
    for j,(a,b) in enumerate(l):
        if j: sil(.2)
        st.append(t); y=x[int((a/k-.05)*SR):int((b/k+.09)*SR)].copy(); m=500; y[:m]*=np.linspace(0,1,m); y[-3*m:]*=np.linspace(1,0,3*m); out.append(y); t+=len(y)/SR
    T.append((t0,t,st)); 
    if i in(0,2,4): sil(CD+.1)
    elif i<6: sil(.22)
D=round(np.ceil((t+1.45)*30)/30,3); y=np.concatenate(out+[np.zeros(SR*4)])[:int(D*SR)]; wavfile.write('vo/xg.vo.wav',SR,(y/np.abs(y).max()*30000).astype('int16'))
S=[]
for n in range(3):
    q,a=T[2*n],T[2*n+1]; S.append(dict(q=0 if n==0 else round(q[0]-.2,3),c=round(q[1]-.02,3),r=round(a[0]-.03,3),x=round(T[2*n+2][0]-.2,3)))
TL=dict(S=S,b=round(T[0][2][1]-.05,3),e=round(T[6][0]-.2,3),cm=round(T[6][2][1]-.05,3),D=D); open(J+'xm/tl.js','w').write('const TL='+json.dumps(TL)); print(TL)
src=open('../rt/sv.py').read(); src=src[:src.index('# tension')]; q1=open('../q1/s2.py').read(); fx=q1[q1.index('def tick'):q1.index('add(slam(),0,.75)')]
ns={}; exec(src.replace('D=26.0','D=%s'%D),ns); exec(fx,ns); add=ns['add']
pr=[(48,[55,60,64,67]),(45,[57,60,64,67]),(41,[57,60,64,65]),(43,[55,59,62,67])]; q=60/112; E=[]; nb=int((D-1)/q)
for i in range(nb):
    b0=.05+i*q; r,c=pr[(i//4)%4]
    if i%4==0: E+=[(3,b0,q*4.1,p,40) for p in c]
    if i%2==0: E.append((2,b0,q*.9,r-12 if r>41 else r,78))
    for h in(0,1): E.append((1,b0+h*q/2,q*.7,c[[0,2,1,3,2,3,1,2][(i*2+h)%8]]+12,56 if h else 70))
    E+=[(9,b0,.1,36 if i%2==0 else 37,64 if i%2==0 else 50),(9,b0+q/2,.1,42,38)]
E+=[(1,.05+nb*q,1,p+12,62) for p in pr[0][1]]
os.chdir('vo'); add(ns['syn']('m_xg',E),0,.46); os.chdir('..')
for s in S:
    for h in range(3): add(ns['pop'](660+h*110),s['c']+h*(s['r']-s['c'])/3,.5)
    add(ns['ding'](),s['r']+.03,.34); 
    if s['q']: add(ns['whoo'](.45),s['q']-.1,.16)
add(ns['whoo'](.5),TL['b']-.3,.16); add(ns['whoo'](.5),TL['e']-.25,.14)
m=np.tanh(ns['mix']*1.1); w=int(.5*SR); m[-w:]*=np.linspace(1,0,w)[:,None]; wavfile.write('vo/xg.bed.wav',SR,(m/np.abs(m).max()*32000).astype('int16'))
exec(open('../m3/chain.txt').read().replace('vo.wav','vo/xg.vo.wav').replace('bed.wav','vo/xg.bed.wav').replace('song.wav','vo/xg.mix.wav'),{'subprocess':subprocess})
o=subprocess.run('ffmpeg -hide_banner -i vo/xg.mix.wav -af ebur128=peak=true -f null -',shell=True,capture_output=True,text=True).stderr; print([l.strip() for l in o.splitlines() if 'I: ' in l or 'Peak:' in l][-2:])
