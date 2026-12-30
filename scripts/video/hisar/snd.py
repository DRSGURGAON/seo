# usage: snd.py hv|hf (male|female take)
import json,subprocess,os,sys
W=sys.argv[1]
J='/tmp/claude-0/s/582937440022/scratchpad/'; os.chdir(J+W)
from scipy.io import wavfile; import numpy as np
SR,x=wavfile.read('drs-hisar.wav' if W=='hv' else 'drs-hisar-f.wav'); x=x.astype(float)/32768
G=[[(.74,2.44),(3.03,4.67),(5.31,6.43)],[(8.87,10.19),(10.52,11.26),(11.88,13.15),(13.48,14.23)],[(16.56,18.77),(19.34,20.52),(21.0,21.8),(22.13,22.62)],[(25.25,27.11)],[(29.52,30.41),(30.76,31.78),(32.15,32.77)],[(35.13,37.16)],[(39.67,40.94),(41.59,42.88)]]
if W=='hf': G=[[(.31,2.06),(2.32,4.25),(4.77,5.97)],[(6.59,7.88),(8.19,8.96),(9.46,10.12),(10.32,10.95),(11.27,12.09)],[(12.69,14.96),(15.39,16.53),(16.84,17.59),(17.79,18.34)],[(18.9,20.73)],[(21.33,23.38),(23.69,24.36)],[(24.97,27.1)],[(27.67,29.02),(29.49,30.92)]]
out=[np.zeros(int(.1*SR))]; t=.1; T=[]
def sil(d):
    global t
    out.append(np.zeros(int(d*SR))); t+=int(d*SR)/SR
for i,l in enumerate(G):
    t0=t; st=[]
    for j,(a,b) in enumerate(l):
        if j: sil(.1)
        st.append(t); y=x[int((a-.05)*SR):int((b+.09)*SR)].copy(); m=500; y[:m]*=np.linspace(0,1,m); y[-3*m:]*=np.linspace(1,0,3*m); out.append(y); t+=len(y)/SR
    T.append((t0,t,st))
    if i<6: sil(.2)
D=round(np.ceil((t+1.5)*30)/30,3); y=np.concatenate(out+[np.zeros(SR*4)])[:int(D*SR)]; wavfile.write('vo.wav',SR,(y/np.abs(y).max()*30000).astype('int16'))
TL=dict(T=[[round(a,3),round(b,3),[round(v,3) for v in c]] for a,b,c in T],D=D); open('tl.js','w').write('const TL='+json.dumps(TL)); print(TL)
src=open('../rt/sv.py').read(); src=src[:src.index('# tension')]; q1=open('../q1/s2.py').read(); fx=q1[q1.index('def tick'):q1.index('add(slam(),0,.75)')]
ns={}; exec(src.replace('D=26.0','D=%s'%D),ns); exec(fx,ns); add=ns['add']
pr=[(43,[55,59,62,67]),(40,[55,59,64,67]),(48,[55,60,64,67]),(50,[57,62,66,69])]; q=60/98; E=[]; nb=int((D-1)/q)
for i in range(nb):
    b0=.05+i*q; r,c=pr[(i//4)%4]
    if i%4==0: E+=[(3,b0,q*4.1,p,40) for p in c]
    if i%2==0: E.append((2,b0,q*.9,r-12 if r>45 else r,76))
    for h in(0,1): E.append((1,b0+h*q/2,q*.7,c[[0,2,3,1,2,3,2,1][(i*2+h)%8]]+12,54 if h else 68))
    E+=[(9,b0,.1,36 if i%2==0 else 37,60 if i%2==0 else 46),(9,b0+q/2,.1,42,36)]
E+=[(1,.05+nb*q,1,p+12,62) for p in pr[0][1]]
add(ns['syn']('m_hi',E),0,.46)
for n in range(1,7): add(ns['whoo'](.45),max(0,T[n][0]-.25),.14)
for a in(T[2][2][1:]+T[4][2][-1:]): add(ns['ding'](),a-.02,.25)
m=np.tanh(ns['mix']*1.1); w=int(.5*SR); m[-w:]*=np.linspace(1,0,w)[:,None]; wavfile.write('bed.wav',SR,(m/np.abs(m).max()*32000).astype('int16'))
exec(open('../m3/chain.txt').read(),{'subprocess':subprocess})
o=subprocess.run('ffmpeg -hide_banner -i song.wav -af ebur128=peak=true -f null -',shell=True,capture_output=True,text=True).stderr; print([l.strip() for l in o.splitlines() if 'I: ' in l or 'Peak:' in l][-2:])
