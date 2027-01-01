# mix.py <set> [ids]: calm music + quiet effects + voice -> vo/<id>.mix.wav
import sys,json,subprocess,os,glob
st='drs'; LL=json.loads(subprocess.check_output(['node','-p',"JSON.stringify(require('./lines.cjs'))"])); src=open('../../rt/sv.py').read(); src=src[:src.index('# tension')]; q1=open('../../q1/s2.py').read(); fx=q1[q1.index('def tick'):q1.index('add(slam(),0,.75)')]
PR=[[(45,[57,60,64,67]),(41,[57,60,64,65]),(48,[55,60,64,67]),(43,[55,59,62,67])],[(43,[59,62,66,67]),(40,[59,62,64,67]),(48,[60,64,67,71]),(38,[57,60,66,69])],[(38,[57,60,65,69]),(46,[58,62,65,69]),(41,[57,60,65,69]),(48,[55,60,64,67])],[(48,[55,59,64,67]),(45,[57,60,64,67]),(41,[57,60,64,69]),(43,[55,59,62,69])]]
AR=[[0,2,1,3,2,1,3,2],[0,1,2,3,2,3,1,2],[3,2,1,0,1,2,3,1]]
for vi,n in enumerate(LL):
    if len(sys.argv)>2 and not any(n.startswith(a) for a in sys.argv[2:]): continue
    if not os.path.exists(f'tl/{n}.json'): continue
    J=json.load(open(f'tl/{n}.json')); D=J['D']; T=[x[0] for x in J['L']]; L=LL[n]; ns={}; exec(src.replace('D=26.0','D=%s'%D),ns); exec(fx,ns); np=ns['np']; SR=44100; add=ns['add']
    v=vi+1; pr=PR[v%4]; ar=AR[v%3]; tr=[0,-2,2,-1,1][v%5]; q=60/[92,88,96,90,94][v%5]; E=[]; nb=int((D-1.1)/q)
    for i in range(nb):
        t=.05+i*q; r,c=pr[(i//4)%4]; r+=tr; c=[x+tr for x in c]; b=r-12 if r>41 else r
        if i%4==0: E+=[(3,t,q*4.1,x,46) for x in c]+[(2,t,q*2.6,b,78)]
        if i%4==3: E.append((2,t,q*.8,b,62))
        for k in(0,1): E.append((1,t+k*q/2,q*.9,c[ar[(i*2+k)%8]]+12,58 if k else 68))
        if i>=4: E+=[(9,t,.1,36 if i%2==0 else 37,66 if i%2==0 else 48),(9,t+q/2,.1,42,34)]
    f=[x+tr for x in pr[0][1]]; E+=[(1,.05+nb*q,1,x+12,60) for x in f]+[(3,.05+nb*q,1,x,46) for x in f]
    os.chdir('vo'); add(ns['syn']('m_'+n,E),0,.5); os.chdir('..'); g=.4
    for i,t in enumerate(T):
        if i==0: continue
        if i==len(T)-1: add(ns['whoo'](.5),t-.4,.25*g); add(ns['ding'](),t+.05,.3*g)
        elif L[i][2]=='': add(ns['pop'](880),t-.02,.45*g)
        elif L[i][0]=='M': add(ns['pop'](520),t-.05,.4*g)
        else:
            add(ns['whoo'](.45),t-.38,.3*g)
            if '+' in L[i][2]: add(ns['ding'](),t+.12,.18*g)
    if n=='drs-delivery-hold': add(ns['shut'](),.85,1.3*g)
    if n=='drs-tv-toota':
        rg=np.random.default_rng(3); t_=np.arange(int(.7*SR))/SR; gl=sum(np.sin(2*np.pi*f*t_)*np.exp(-t_*(9+i*2))*(.5/(i+1)) for i,f in enumerate([3100,4270,5630,7010]))+rg.normal(0,.5,len(t_))*np.exp(-t_*45); add(gl,.45,.5*g); add(ns['shut'](),T[3]+.2,.6*g)
    if n=='drs-advance-gaya':
        for b in(.1,.6): t_=np.arange(int(.35*SR))/SR; add(np.sin(2*np.pi*425*t_)*.5*np.minimum(1,np.minimum(t_*60,(.35-t_)*60)),b,.5*g)
        for b in(1.2,1.4,1.6): t_=np.arange(int(.12*SR))/SR; add(np.sin(2*np.pi*480*t_)*.5*np.minimum(1,np.minimum(t_*90,(.12-t_)*90)),b,.5*g)
    m=np.tanh(ns['mix']*1.1); k=int(.5*SR); m[-k:]*=np.linspace(1,0,k)[:,None]; ns['wavfile'].write(f'vo/{n}.bed.wav',SR,(m/np.abs(m).max()*32000).astype('int16'))
    c=open('../../m3/chain.txt').read().replace('vo.wav',f'vo/{n}.vo.wav').replace('bed.wav',f'vo/{n}.bed.wav').replace('song.wav',f'vo/{n}.mix.wav'); exec(c,{'subprocess':subprocess})
    o=subprocess.run(f'ffmpeg -hide_banner -i vo/{n}.mix.wav -af ebur128=peak=true -f null -',shell=True,capture_output=True,text=True).stderr; print(n,D,[x.strip() for x in o.splitlines() if 'I: ' in x or 'Peak:' in x][-2:])
