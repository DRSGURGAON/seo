# DRS: one page with copy buttons + dated files, to schedule all Shorts by hand in the YouTube app
import glob,re,os,html,shutil
R='/home/user/video-folders/';K=R+'DRS-YouTube-Upload/'
S=[('30 December (aaj)','2026-12-30-ghar-shifting-packing-gurgaon-to-hisar.mp4','Ghar shifting ki packing kaise karen? Packers and movers video #shorts','''Ghar shifting ki packing kaise karen, jab naye ghar mein lift na ho? Is packers and movers packing video mein Gurgaon se Hisar ki asli shifting dekhiye: Gurgaon mein 4th floor lift ke saath, Hisar mein 1st floor bina lift ke.

Bade saaman aur furniture par mota cover, phir tape aur rassi. Nazuk saaman pehle bubble wrap mein, phir carton mein.

Doosre sheher mein shifting: https://defencerelocationservices.in/intercity-shifting/
Free survey ke liye Defence Relocation Services, Gurgaon: 85508 00801

#packersandmovers #gharshifting #gurgaon''','ghar shifting ki packing kaise karen, ghar shifting packing, packers and movers packing video, house shifting packing, furniture packing, packers and movers gurgaon, gurgaon to hisar')]
for d in sorted(glob.glob(R+'DRS-Videos-January-2027/*/')):
    v=glob.glob(d+'*.mp4');assert len(v)==1,d
    k=open(glob.glob(d+'*.md')[0]).read();g=lambda h:re.search(r'## '+re.escape(h)+r'[^\n]*\n(.*?)(?=\n## |\Z)',k,re.S).group(1).strip()
    n=int(os.path.basename(d[:-1])[:2]);f=f'2027-01-{n:02d}-'+os.path.basename(v[0]).replace('-short','');shutil.copy(v[0],K+f)
    S.append((f'{n} January',f,g('YouTube title'),g('Description'),g('Tags')))
e=html.escape;box=lambda l,t,r:f'<label>{l}<button onclick="cp(this)">Copy</button></label><textarea readonly rows={r}>{e(t)}</textarea>'
o='''<!doctype html><html lang=hi-Latn><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>DRS YouTube upload list</title><style>body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f3f5fa;color:#14204f}main{max-width:720px;margin:auto;padding:16px}h1{font-size:24px;margin:8px 0}ol{padding-left:22px}details{background:#fff;border-radius:12px;margin:10px 0;padding:12px 14px;border:1px solid #d5dbea}summary{font-weight:700;cursor:pointer}summary small{display:block;font-weight:400;color:#48527a}label{display:flex;justify-content:space-between;align-items:center;margin:14px 0 4px;font-weight:600}button{font:inherit;font-weight:700;background:#14204f;color:#fff;border:0;border-radius:8px;padding:8px 18px;min-height:44px}button.ok{background:#1f7d46}textarea{width:100%;box-sizing:border-box;font:15px/1.45 system-ui,sans-serif;color:#14204f;background:#f8f9fd;border:1px solid #d5dbea;border-radius:8px;padding:8px;resize:vertical}code{word-break:break-all}</style><main><h1>DRS YouTube upload list</h1><ol><li>YouTube app kholiye, <b>+</b> dabaiye, video chuniye (naam mein tareekh likhi hai).</li><li>Title aur description neeche se copy karke paste kijiye.</li><li>Visibility &gt; <b>Schedule</b> &gt; wahi tareekh, <b>shaam 7:00 baje</b>.</li><li>Audience: <b>No, it's not made for kids</b>.</li></ol>'''
for i,(d,f,t,de,tg) in enumerate(S):
    assert len(t)<=100 and '<' not in t+de
    o+=f'<details{" open" if i==0 else ""}><summary>{d}, 7:00 PM<small>{e(t)}</small></summary><p>File: <code>{f}</code></p>'+box('Title',t,2)+box('Description',de,8)+box('Tags (YouTube Studio)',tg,3)+'</details>'
o+='''</main><script>function cp(b){const t=b.parentNode.nextElementSibling,k=()=>{b.textContent='Ho gaya';b.className='ok';setTimeout(()=>{b.textContent='Copy';b.className=''},1500)},old=()=>{t.focus();t.select();t.setSelectionRange(0,99999);if(document.execCommand('copy'))k()};navigator.clipboard&&isSecureContext?navigator.clipboard.writeText(t.value).then(k,old):old()}</script></html>'''
open(K+'00-title-description.html','w').write(o);print(len(S));print('\n'.join(x[1]+' | '+x[2] for x in S));open('/tmp/links','w').write('\n'.join(sorted(set(re.findall(r'https://\S+',' '.join(x[3] for x in S))))))
