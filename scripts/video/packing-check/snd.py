import json,subprocess,os
J='/tmp/claude-0/s/582937440022/scratchpad/'; os.chdir(J+'jan')
from scipy.io import wavfile; import numpy as np
SR,x=wavfile.read('vo/pk.wav'); x=x.astype(float)/32768; k=1
G=[[(.25,1.93),(2.61,4.26)],[(4.93,5.28),(5.65,6.35),(6.9,7.81),(8.11,9.1)],[(9.78,10.19),(10.58,11.11),(11.59,12.6),(12.85,13.86)],[(14.64,14.99),(15.31,15.68),(16.17,17.62),(17.89,18.64)],[(19.33,19.72),(19.95,21.14),(21.58,22.75)],[(23.32,25.33),(25.69,27.09)],[(27.78,29.92)]]
out=[]; t=.1; T=[]
def sil(d):
    global t
    out.append(np.zeros(int(d*SR))); t+=int(d*SR)/SR
out.append(np.zeros(int(.1*SR)))
for i,l in enumerate(G):
    t0=t; st=[]
    for j,(a,b) in enumerate(l):
        if j: sil(.14)
        st.append(t); y=x[int((a/k-.05)*SR):int((b/k+.09)*SR)].copy(); m=500; y[:m]*=np.linspace(0,1,m); y[-3*m:]*=np.linspace(1,0,3*m); out.append(y); t+=len(y)/SR
    T.append((t0,t,st)); 
    if i<6: sil(.24)
D=round(np.ceil((t+1.5)*30)/30,3); y=np.concatenate(out+[np.zeros(SR*4)])[:int(D*SR)]; wavfile.write('vo/pkm.vo.wav',SR,(y/np.abs(y).max()*30000).astype('int16'))
TL=dict(T=[[round(a,3),round(b,3),[round(v,3) for v in c]] for a,b,c in T],D=D); open(J+'pk/tl.js','w').write('const TL='+json.dumps(TL)); print(TL)
src=open('../rt/sv.py').read(); src=src[:src.index('# tension')]; q1=open('../q1/s2.py').read(); fx=q1[q1.index('def tick'):q1.index('add(slam(),0,.75)')]
ns={}; exec(src.replace('D=26.0','D=%s'%D),ns); exec(fx,ns); add=ns['add']
pr=[(41,[57,60,65,69]),(43,[55,59,62,67]),(45,[57,60,64,69]),(48,[55,60,64,67])]; q=60/104; E=[]; nb=int((D-1)/q)
for i in range(nb):
    b0=.05+i*q; r,c=pr[(i//4)%4]
    if i%4==0: E+=[(3,b0,q*4.1,p,40) for p in c]
    if i%2==0: E.append((2,b0,q*.9,r-12 if r>41 else r,78))
    for h in(0,1): E.append((1,b0+h*q/2,q*.7,c[[0,2,1,3,2,3,1,2][(i*2+h)%8]]+12,56 if h else 70))
    E+=[(9,b0,.1,36 if i%2==0 else 37,64 if i%2==0 else 50),(9,b0+q/2,.1,42,38)]
E+=[(1,.05+nb*q,1,p+12,62) for p in pr[0][1]]
os.chdir('vo'); add(ns['syn']('m_pk',E),0,.46); os.chdir('..')
for n in range(1,5): add(ns['ding'](),T[n][2][1]-.02 if n<4 else T[n][2][2]-.02,.3); add(ns['whoo'](.45),T[n][0]-.25,.14)
add(ns['whoo'](.5),T[6][0]-.3,.14)
m=np.tanh(ns['mix']*1.1); w=int(.5*SR); m[-w:]*=np.linspace(1,0,w)[:,None]; wavfile.write('vo/pkm.bed.wav',SR,(m/np.abs(m).max()*32000).astype('int16'))
exec(open('../m3/chain.txt').read().replace('vo.wav','vo/pkm.vo.wav').replace('bed.wav','vo/pkm.bed.wav').replace('song.wav','vo/pkm.mix.wav'),{'subprocess':subprocess})
o=subprocess.run('ffmpeg -hide_banner -i vo/pkm.mix.wav -af ebur128=peak=true -f null -',shell=True,capture_output=True,text=True).stderr; print([l.strip() for l in o.splitlines() if 'I: ' in l or 'Peak:' in l][-2:])
