# align.py <set> [ids]: cuts the voice take into script lines, tightens the pauses -> eng/tl/<id>.json + vo/<id>.vo.wav
import sys,json,subprocess,re,os,glob
import numpy as np
from scipy.io import wavfile
L=json.loads(subprocess.check_output(['node','-p',"JSON.stringify(require('./lines.cjs').S)"])); SR=44100
k=list(L); G=[k[i:i+2] for i in range(0,14,2)]+[[x] for x in k[14:]]; J=[('vo/ax-'+'-'.join(n.split('-')[0] for n in g)+'.wav',g) for g in G]
for f,ns in J:
    if not os.path.exists(f): continue
    A=[l for n in ns for l in L[n]]
    x=wavfile.read(f)[1].astype(float)/32768; h=441; e=np.array([np.sqrt((x[i:i+h]**2).mean()) for i in range(0,len(x)-h,h)]); e=np.convolve(e,np.ones(3)/3,'same'); th=max(.004,np.percentile(e,95)*.05); on=e>th
    seg=[];i=0
    while i<len(on):
        if on[i]:
            j=i
            while j<len(on) and on[j:j+10].any(): j+=1
            if j-i>4: seg.append([i/100,j/100])
            i=j
        i+=1
    W=[len(re.sub(r'[^\u0900-\u097F]','',l[0])) for l in A]; tot=sum(b-a for a,b in seg); W=np.array(W)*tot/sum(W); K=len(W); S=len(seg)
    d=[b-a for a,b in seg]; g=[seg[i+1][0]-seg[i][1] for i in range(S-1)]+[1]
    INF=1e9; C=np.full((K+1,S+1),INF); B={}; C[0,0]=0
    for k in range(1,K+1):
        for s in range(k,S+1):
            for r in range(k-1,s):
                if C[k-1,r]>=INF: continue
                sp=sum(d[r:s]); c=C[k-1,r]+((sp-W[k-1])/(.35+.25*W[k-1]))**2-3.2*min(g[s-1],1.0)
                if c<C[k,s]: C[k,s]=c; B[k,s]=r
    cut=[];s=S
    for k in range(K,0,-1): r=B[k,s]; cut.append((r,s)); s=r
    cut_all=cut[::-1]; W_all=W; o=0
    for n in ns:
     K=len(L[n]); cut=cut_all[o:o+K]; W=W_all[o:o+K]; o+=K
     out=[np.zeros(int(.18*SR))]; t=.18; T=[]
     for k,(r,s) in enumerate(cut):
         t0=t
         for q in range(r,s):
             a,b=seg[q]; y=x[int(max(0,a-.05)*SR):int((b+.07)*SR)].copy(); m=int(.012*SR); y[:m]*=np.linspace(0,1,m); y[-m*3:]*=np.linspace(1,0,m*3); out.append(y); t+=len(y)/SR
             gp=min(.16,max(0,g[q]-.12)) if q<s-1 else 0; out.append(np.zeros(int(gp*SR))); t+=int(gp*SR)/SR
         T.append([round(t0,2),round(t,2)]); p=.26 if L[n][k][1]=='' or (k+1<K and L[n][k+1][1]=='') else .34; out.append(np.zeros(int(p*SR))); t+=int(p*SR)/SR
     D=round(np.ceil((T[-1][1]+1.7)*30)/30,3); y=np.concatenate(out+[np.zeros(SR*3)])[:int(D*SR)]; wavfile.write(f'vo/{n}.vo.wav',SR,(y/np.abs(y).max()*30000).astype('int16')); json.dump({'D':D,'L':T},open(f'tl/{n}.json','w'))
     print(n,D,'|',' '.join('%.1f/%.1f'%(sum(d[r:s]),w) for (r,s),w in zip(cut,W)))
