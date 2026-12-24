import re,sys
Q='/tmp/claude-0/s/582937440022/scratchpad/'
SOFT='''pop=t=>t<0?0:.86+.14*eo(t/.3),slam=t=>t<0?0:1+.05*(1-eo(t/.32));'''
CSS='''.h{text-transform:none!important;font-family:P,'DejaVu Sans'!important;font-weight:800!important;letter-spacing:-1px;line-height:1.16!important}
.h s{-webkit-text-stroke:0!important;filter:drop-shadow(0 6px 18px rgba(0,0,0,.45))!important}.h .rd{color:#ff8073!important}#fl{display:none}#cd{display:none}#beam{opacity:.5}</style>'''
def make(src,out,rep,warp):
    s=open(src).read()
    for a,b in rep:
        assert a in s,(src,a); s=s.replace(a,b)
    i=s.index('pop=t=>'); j=s.index(';',s.index('slam=t=>')); s=s[:i]+SOFT[:-1]+s[j:]
    s=s.replace('</style>',CSS,1); s=re.sub(r'const shakes=\[.*?\]\]',"const shakes=[]",s,1); s=s.replace("if(t>6.2&&t<7)sx+=Math.sin(t*70)*7;","")
    # headline in normal case, smaller base size, soft fade-in
    s=s.replace("bl=HL.map((","SM=/^(KE|KA|SE|MEIN|HAI|BHI|YA|AND|LE|PAR|NAHI|HOTA|LINE|LIKHI)\\W*$/,TC=(w,j)=>w.split(' ').map((x,i)=>/^GST/.test(x)?x:SM.test(x)&&(i||j)?x.toLowerCase():x[0]+x.slice(1).toLowerCase()).join(' '),bl=HL.map((",1)
    s=s.replace("${w[0]}</s>","${TC(w[0],j)}</s>").replace("${w[0].replace(","${TC(w[0],j).replace(").replace("font-size:${sz}px","font-size:${sz*.76}px")
    s=s.replace("l.map(w=>`","l.map((w,j)=>`"); s=re.sub(r"s\.style\.opacity=q<0\?0:1","s.style.opacity=cl(q/.22)",s)
    s=s.replace('</script>',f"\nconst WA={warp};window.WP=T=>{{let i=0;while(i<WA.length-2&&T>=WA[i+1][0])i++;const a=WA[i],b=WA[i+1];return a[1]+(b[1]-a[1])*(T-a[0])/(b[0]-a[0])}};\n</script>")
    open(out,'w').write(s)
W1=[[0,.56],[.6,.95],[2.9,2.5],[3.0,2.6],[4.75,5.84],[4.9,5.94],[5.42,6.5],[6.15,7.32],[6.9,7.95],[7.65,8.67],[8.38,9.15],[9.2,9.8],[10.2,10.45],[11.45,11.76],[12.6,12.6],[13.62,13.5],[13.85,13.95],[15.2,15.2],[15.9,16.25],[18.1,18.3],[18.45,18.6],[19.85,20.36],[20.3,20.6],[21.0,21.1],[21.2,21.2],[24.2,24.2]]
W2=[[0,.5],[2.55,1.88],[2.7,1.95],[3.2,3.0],[4.0,4.15],[4.05,4.25],[4.9,5.15],[4.95,5.25],[5.7,6.12],[5.8,6.25],[6.6,7.15],[6.7,7.25],[7.5,8.0],[8.2,8.68],[8.35,8.72],[8.7,9.0],[10.25,11.04],[10.28,11.69],[10.35,11.72],[11.6,12.35],[13.05,13.25],[13.12,13.32],[14.22,14.68],[14.27,14.74],[15.32,16.05],[15.38,16.14],[16.15,17.0],[17.05,18.07],[17.12,18.13],[18.0,18.9],[19.2,20.05],[20.4,21.05],[20.6,21.15],[20.88,21.58],[20.93,21.65],[24.3,25]]
W3=[[0,0],[2.45,2.1],[4.1,3.3],[4.15,3.37],[5.05,4.28],[5.3,4.5],[6.0,5.2],[6.85,6.1],[6.95,6.16],[8.7,7.9],[8.78,8.0],[9.2,8.5],[10.25,9.75],[10.75,10.25],[11.85,11.35],[12.5,11.95],[13.7,13.1],[15.6,14.33],[17.3,16.1],[17.4,16.15],[18.95,17.4],[20.9,19.5],[21.0,19.57],[21.6,20.1],[24.6,23.1]]
if __name__=='__main__':
    make(Q+'q1/v2.html',Q+'q1/p.html',[
     ("[0,.56,1180,440,[[['RUKO!',-.2,'y']]]]","[-2,-1,0,100,[[['X',-2]]]]"),
     ("[.56,2.52,120,168,[[['ISS',.56],['QUOTATION',.72],['MEIN',1.18]],[['1 LINE',1.36,'y'],['GAYAB',1.68,'rd'],['HAI',2.02,'y']]]]","[.5,2.52,120,190,[[['AAPKI',.1],['QUOTATION',.3]],[['MEIN',.95],['YE LINE',1.3,'y'],['HAI?',1.95,'y']]]]"),
     ("[['3 SECOND',2.58,'y'],['MEIN',2.98]],[['DHUNDO!',3.12]]","[['DHYAN SE',2.62]],[['DEKHIYE',2.95,'y']]"),
     ("[['SAAMAN',10.42,'y']],[['CHADHTE HI',10.85,'y']]","[['SAAMAN',10.35,'y']],[['CHADHNE KE BAAD',10.75,'y']]"),
     ("Sir, ye to<br><u>EXTRA</u> lagega!","Sir, iska charge<br><u>extra</u> hoga"),('EXTRA!</div>','Extra</div>'),
     ("LIKHWA LIYA ✓","Likhkar mil gaya ✓"),("BOOKING SE PEHLE LIKHWAO</div>","BOOKING SE PEHLE LIKHWAIYE</div>"),("font:400 82px/150px A","font:400 74px/150px A"),
     ("font:400 116px/1 A;padding:22px 44px 30px","font:800 74px/1.1 P;padding:26px 40px"),
     ("[['LE LO',21.65]]","[['LE LIJIYE',21.6]]")],W1)
    make(Q+'m2/v.html',Q+'m2/p.html',[
     ("[0,.52,1200,440,[[['RUKO!',-.2,'y']]]]","[-2,-1,0,100,[[['X',-2]]]]"),
     ("[.52,1.9,110,190,[[['GADDA',.55],['AISE',.85]],[['MAT BHEJNA!',1.18,'rd']]]]","[.4,1.9,110,190,[[['SHIFTING MEIN GADDA',.1]],[['KHARAB KYUN HOTA HAI?',.75,'y']]]]"),
     ("[['RAASTE MEIN ISKE',1.95]],[['3 DUSHMAN',3.0,'y']]","[['ISKI',1.95],['3 WAJAH',2.3,'y'],['HAIN',2.75]]"),
     ("['DHOOL!'","['1. DHOOL'"),("['NAMI!'","['2. NAMI'"),("['RAGAD!'","['3. RAGAD'"),
     ("[11.05,11.66,1200,400,[[['NAHI!',11.1,'rd']]]]","[-2,-1,0,100,[[['X',-2]]]]"),
     ("[['MUDA, TO',11.72]],[['ANDAR SE KHARAB',12.35,'rd']]","[['MODNE SE GADDA',11.72]],[['ANDAR SE KHARAB',12.2,'rd']]"),
     ("[['BAS 1 SAWAAL',18.9,'y']]","[['1 SAWAAL POOCHIYE',18.7,'y']]"),("[['SAVE KAR LO',21.67,'y']]","[['SAVE KAR LIJIYE',21.67,'y']]"),
     ("Arre, <u>mod ke</u><br>baandh do!","Madam, <u>mod ke</u><br>baandh dete hain"),("font:700 104px/1.2 P;padding:44px 64px","font:700 84px/1.25 P;padding:36px 54px"),
     ("Mover se poocho<","Mover se poochiye<"),("const s='Gadde ka cover laoge?'","const s='Kya aap gadde ka cover laayenge?'"),("height:264px","height:300px"),("font:700 74px/1.3 P;color:#1d2a17","font:700 60px/1.3 P;color:#1d2a17"),("left:44px;top:520px","left:44px;top:560px")],W2)
    make(Q+'m3/v.html',Q+'m3/p.html',[
     ("[['PEHLE YE',2.14]],[['DEKHO!',2.62,'y']]","[['KYA SACH MEIN',2.14]],[['SASTA PADTA HAI?',2.6,'y']]"),
     ("[['SABSE SASTA',-.2,'y']],[['PACKERS AND MOVERS?',.62]]","[['SABSE SASTA',-.4,'y']],[['PACKERS AND MOVERS',.75]]"),
     ("[['LO! SASTA WALA',13.15]],[['₹19,000 KE PAAS!',14.35,'rd']]","[['SASTA QUOTATION',13.15]],[['₹19,000 KE PAAS',14.35,'rd']]"),
     ("[['RATE NAHI',16.15,'rd']],[['TOTAL POOCHO',17.4,'gn']]","[['SIRF RATE NAHI',16.15]],[['TOTAL POOCHIYE',17.4,'gn']]"),
     ("[['YE VIDEO',19.6]],[['USE BHEJO',20.1,'y']]","[['YE VIDEO',19.6]],[['SHARE KIJIYE',20.1,'y']]"),
     ("Sir, hamara<br><u>sabse sasta</u> hai!","Sir, hamara rate<br><u>sabse kam</u> hai"),("'Wo to lagega hi!'","'Wo alag se lagega'"),
     ("'Wo alag hai…'","'Wo alag hai'"),("'Wo bhi alag…'","'Wo bhi alag hai'"),("'MEHENGA!'","'MEHENGA'"),("RATE NAHI, TOTAL POOCHO</div>","POORA TOTAL POOCHIYE</div>"),
     ("for(const o of[0,14.35])","for(const o of[0])")],W3)
