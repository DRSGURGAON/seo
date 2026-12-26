# Internal link check of a built site: links from page content only (menu and footer left out), weakest pages first.
# Usage: python3 scripts/internal-links.py <dist folder> <domain>
import re,os,html
from collections import defaultdict,Counter,deque
import sys
D=sys.argv[1]; DOM=sys.argv[2]
P={}
for r,_,f in os.walk(D):
    for x in f:
        if x=='index.html':
            p='/'+os.path.relpath(r,D)+'/' if r!=D else '/'
            P[p]=open(os.path.join(r,x),encoding='utf8').read()
def norm(h):
    h=re.sub(r'^https?://(www\.)?'+re.escape(DOM)+r'','',h).split('#')[0].split('?')[0]
    if not h.startswith('/'): return None
    return h if h.endswith('/') else (h+'/' if '.' not in h.split('/')[-1] else None)
def links(b): return [(norm(h),re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',t))).strip()) for h,t in re.findall(r'<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>',b,re.S|re.I)]
P={p:b for p,b in P.items() if not re.search(r'http-equiv="refresh"|noindex',b,re.I)}
allin=defaultdict(set);body=defaultdict(set);anch=defaultdict(Counter);out={};bad=Counter()
for p,b in P.items():
    for h,t in links(b):
        if h and h!=p: allin[h].add(p)
        if h and h not in P: bad[h]+=1
    m=re.sub(r'<(header|footer|nav|script|style)\b.*?</\1>',' ',b,flags=re.S|re.I)
    s={h for h,t in links(m) if h in P and h!=p}; out[p]=s
    for h,t in links(m):
        if h in P and h!=p: body[h].add(p); anch[h][t[:60]]+=1
d={'/':0};q=deque(['/'])
while q:
    x=q.popleft()
    for h,_ in links(P[x]):
        if h in P and h not in d: d[h]=d[x]+1;q.append(h)
n=len(P);import statistics as S
print('pages',n,'median body-in',S.median(len(body[p]) for p in P),'median body-out',S.median(len(out[p]) for p in P),'depth',Counter(d.get(p,99) for p in P),'bad',dict(bad))
print('total links per page median',S.median(len(links(b)) for b in P.values()))
print('SITEWIDE',[p for p in P if len(allin[p])>n*.8])
print('LEAST body-in');[print(len(body[p]),len(allin[p]),p) for p in sorted(P,key=lambda p:len(body[p]))[:28]]
print('MOST');[print(len(body[p]),p,anch[p].most_common(4)) for p in sorted(P,key=lambda p:-len(body[p]))[:16]]
print('FEWEST out',[(len(out[p]),p) for p in sorted(P,key=lambda p:len(out[p]))[:14]])
g=Counter()
for h,c in anch.items():
    for t,k in c.items():
        if re.fullmatch(r'(read more|click here|here|know more|learn more|view|more|details)\W*',t,re.I): g[t]+=k
print('generic anchors',g)
print('=====MONEY')
T=lambda p:'doc' if p.startswith('/documents') else 'blog' if p.startswith('/blogs') else 'video' if p.startswith('/videos') else 'area' if p.startswith('/packers-and-movers-') and 'price' not in p and 'bhk' not in p else 'route' if re.match(r'/gurgaon-to|/.*-to-',p) else 'service/price'
for t in [t for t in ['service/price','area','route','blog','doc','video'] if any(T(p)==t for p in P)]:
    q=[p for p in P if T(p)==t]; print(t,len(q),'median in',S.median(len(body[p]) for p in q))
for p in P:
    if T(p)=='service/price' and len(allin[p])<80 or p=='/packersmovers-gurgaon/': print(len(body[p]),p,anch[p].most_common(3),'home' if p in out['/'] else '-')
print('area pages:');[print(len(body[p]),p) for p in P if T(p)=='area']
print('blogs with no service link',[p for p in P if T(p)=='blog' and not any(T(x)=='service/price' for x in out[p])])
print('area->service',[(p,sum(T(x)=='service/price' for x in out[p]),sum(T(x)=='area' for x in out[p])) for p in P if T(p)=='area'])
