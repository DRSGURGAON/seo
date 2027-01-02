#!/usr/bin/env python3
"""YouTube check of both channels from public data (no login).
python3 scripts/youtube-stats.py          views and likes of every video, views per day, change since the last run
python3 scripts/youtube-stats.py --rank   also: position in YouTube search for the main keyword of each live video
Writes out/youtube/stats.csv, ranks.csv and REPORT.md. Keywords: out/youtube/keywords.json (title part -> keyword)."""
import sys,os,re,json,csv,time,datetime as dt,urllib.request,urllib.parse
import xml.etree.ElementTree as ET
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','out','youtube'); CH={'drs':'UCvATkVhtdJGGuN9nS3z6SPQ','amex':'UCwfACCKM9MRx_8Ifo2vvAqw'}
IST=dt.timezone(dt.timedelta(hours=5,minutes=30)); now=dt.datetime.now(IST); day=now.date().isoformat()
H={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36','Accept-Language':'en-US,en','Cookie':'SOCS=CAI; PREF=gl=IN&hl=en'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=30).read().decode('utf8','replace')
def data(t):
    i=t.find('ytInitialData = '); return json.JSONDecoder().raw_decode(t[i+16:])[0] if i>0 else {}
def walk(o,k):
    if isinstance(o,dict):
        for a,b in o.items():
            if a==k: yield b
            yield from walk(b,k)
    elif isinstance(o,list):
        for x in o: yield from walk(x,k)
def num(s):
    m=re.search(r'([\d.,]+)\s*(thousand|million|K|M)?\s*views?',s or '',re.I); 
    if not m: return 0 if re.search('no views',s or '',re.I) else None
    return int(float(m[1].replace(',',''))*{'t':1e3,'k':1e3,'m':1e6}.get((m[2] or ' ')[0].lower(),1))
N={'a':'http://www.w3.org/2005/Atom','m':'http://search.yahoo.com/mrss/','y':'http://www.youtube.com/xml/schemas/2015'}
def channel(c,cid):
    R={}
    for kind,pre in(('short','UUSH'),('long','UULF')):
        try: f=ET.fromstring(get('https://www.youtube.com/feeds/videos.xml?playlist_id='+pre+cid[2:]))
        except Exception as e: print('feed',c,kind,e); continue
        for e in f.findall('a:entry',N): R[e.find('y:videoId',N).text]=dict(kind=kind,title=e.find('a:title',N).text,pub=e.find('a:published',N).text,views=int(e.find('.//m:statistics',N).get('views')),likes=int(e.find('.//m:starRating',N).get('count')))
    try:
        d=data(get(f'https://www.youtube.com/channel/{cid}/shorts'))
        for x in walk(d,'shortsLockupViewModel'):
            v=x['entityId'][-11:]
            if v not in R: R[v]=dict(kind='short',title=x['overlayMetadata']['primaryText']['content'],pub='',views=num(x.get('accessibilityText')),likes='')
    except Exception as e: print('shorts tab',c,e)
    return R
def rank(k,ids):
    L=[]; d=data(get('https://www.youtube.com/results?'+urllib.parse.urlencode({'search_query':k,'gl':'IN','hl':'en'})))
    def go(o):
        if isinstance(o,dict):
            for a,b in o.items():
                if a=='videoRenderer' and b.get('videoId') not in L: L.append(b['videoId'])
                elif a=='shortsLockupViewModel' and b.get('entityId','')[-11:] not in L: L.append(b['entityId'][-11:])
                elif a not in('adSlotRenderer',): go(b)
        elif isinstance(o,list): [go(x) for x in o]
    go(d.get('contents',{})); return len(L),[(i+1,v) for i,v in enumerate(L) if v in ids]
def rows(f):
    p=os.path.join(O,f); return list(csv.DictReader(open(p,encoding='utf8'))) if os.path.exists(p) else []
def save(f,F,R):
    with open(os.path.join(O,f),'w',encoding='utf8',newline='') as h: w=csv.DictWriter(h,F); w.writeheader(); w.writerows(R)
old=[r for r in rows('stats.csv') if r['date']!=day]; A=[]; prev={r['id']:r for r in old}
for c,cid in CH.items():
    for v,r in channel(c,cid).items(): A.append(dict(date=day,channel=c,id=v,**r))
if not A: sys.exit('No data: YouTube did not answer')
save('stats.csv',['date','channel','id','kind','title','pub','views','likes'],old+A)
K=json.load(open(os.path.join(O,'keywords.json'),encoding='utf8')); kw=lambda t:next((b for a,b in K.items() if a.lower() in t.lower()),'')
RK={}
if '--rank' in sys.argv:
    ids={r['id'] for r in A}; ro=[r for r in rows('ranks.csv') if r['date']!=day]; rn=[]
    for r in A:
        k=kw(r['title'])
        if not k or k in RK: continue
        try: n,h=rank(k,ids)
        except Exception as e: print('rank',k,e); n,h=0,[]
        RK[k]=(n,h); rn.append(dict(date=day,keyword=k,checked=n,position=h[0][0] if h else '',video=h[0][1] if h else '')); time.sleep(3)
    save('ranks.csv',['date','keyword','checked','position','video'],ro+rn)
def days(p): return max(1,(now-dt.datetime.fromisoformat(p)).total_seconds()/86400) if p else None
M=[f'# YouTube check, {day}','','Public data. Views per day is counted from the publish time; "Since" is against the previous run.','']
for c in CH:
    R=[r for r in A if r['channel']==c]; M+=[f'## {c.upper()}: {len(R)} videos, {sum(r["views"] or 0 for r in R)} views','','| Views | Per day | Since | Likes | Type | Published | Search position | Title |','|---|---|---|---|---|---|---|---|']
    R.sort(key=lambda r:-((r['views'] or 0)/(days(r['pub']) or 999)))
    for r in R:
        d=days(r['pub']); p=prev.get(r['id']); k=kw(r['title']); q=''
        if k in RK: n,h=RK[k]; o=[i for i,v in h if v==r['id']]; q=f'{k}: '+(f'#{o[0]}' if o else f'not in first {n}' if n else 'not read')
        M.append(f"| {r['views']} | {round((r['views'] or 0)/d,1) if d else ''} | {'+'+str((r['views'] or 0)-int(p['views'] or 0)) if p else 'new'} | {r['likes']} | {r['kind']} | {r['pub'][:10]} | {q} | {r['title'].replace('|','/')} |")
    M.append('')
open(os.path.join(O,'REPORT.md'),'w',encoding='utf8').write('\n'.join(M)); print('\n'.join(M))
