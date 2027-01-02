# AmEx YouTube channel kit: logo, banner, text, flat video batches and a prompt for Claude in Chrome
import sys,os,shutil,json,glob; from PIL import Image
A='/tmp/claude-0/s/582937440022/scratchpad/ax/v/'; os.chdir(A); sys.path.insert(0,A); import fin
O='/home/user/video-folders/AmEx-YouTube-Channel-Kit/'; shutil.rmtree(O,ignore_errors=True); C=O+'1-Channel/'; os.makedirs(C)
l=Image.open('f/amex.png').convert('RGBA'); bg=Image.new('RGBA',l.size,'white'); bg.alpha_composite(l); l=bg.convert('RGB'); px=l.load(); w,h=l.size
xs=[x for x in range(w) if sum(px[x,h//2])<200]; x1=next(x for x in range(xs[0],w) if sum(px[x,h//2])>700); ys=[y for y in range(h) if sum(px[xs[0]+12,y])<250]
e=l.crop((xs[0]+6,ys[0]+6,x1-6,ys[-1]-6)); c=e.getpixel((12,12)); s=Image.new('RGB',(800,800),c); k=600/max(e.size); e=e.resize((int(e.width*k),int(e.height*k)),Image.LANCZOS); s.paste(e,((800-e.width)//2,(800-e.height)//2)); s.save(C+'profile-photo.png')
open('ban.html','w').write('''<meta charset=utf8><style>@font-face{font-family:P;font-weight:800;src:url(f/poppins-latin-800-normal.woff2)}@font-face{font-family:P;font-weight:600;src:url(f/poppins-latin-600-normal.woff2)}@font-face{font-family:A;src:url(f/anton-latin-400-normal.woff2)}*{margin:0;box-sizing:border-box}body{width:2560px;height:1440px;position:relative;font-family:P;overflow:hidden;background:#2a0a12}img.b{position:absolute;width:2560px;height:1440px;object-fit:cover;object-position:50% 62%}.g{position:absolute;inset:0;background:linear-gradient(90deg,rgba(50,8,20,.97) 18%,rgba(70,12,30,.9) 55%,rgba(50,8,20,.45))}.s{position:absolute;left:507px;top:509px;width:1546px;height:422px;color:#fff}.s h1{font-weight:800;font-size:88px;line-height:1.1;letter-spacing:-2px}.s h1 b{color:#ffd35c}.s p{font-weight:600;font-size:38px;margin-top:14px}.r{position:absolute;right:0;top:38px;background:#fff;border-radius:30px;padding:30px 36px;text-align:center;color:#7a1830;font:400 76px/1.2 A;letter-spacing:2px}.r img{width:400px;display:block;margin-bottom:14px}.r i{display:block;font:600 27px P;color:#5a3a42;letter-spacing:0}</style><img class=b src=p/crate3.jpg><div class=g></div><div class=s style="padding-top:62px"><h1>Ghar shifting<br><b>ke asli tips</b></h1><p>Packing, bike, sofa, fridge, charges</p><div class=r><img src=f/amex.png>90085 90048<i>Packers and Movers, Gurgaon</i></div></div>''')
open('ban.cjs','w').write("const{chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']}),p=await b.newPage({viewport:{width:2560,height:1440}});await p.goto('file://'+process.cwd()+'/ban.html');await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:'ban.jpg',type:'jpeg',quality:93});await b.close()})()"); assert os.system('node ban.cjs')==0; shutil.copy('ban.jpg',C+'banner.jpg')
desc='''Ghar shift karna hai? Is channel par packing aur shifting ke chhote, kaam ke videos milenge: sofa, fridge, AC, bike, scooty aur kitchen ki packing, truck loading, transit insurance, aur mover se kya poochna chahiye. Videos mein asli photo aur clips hain.

American Express Packers and Movers, Gurgaon
House shifting, office shifting, car aur bike transport, packing, loading, unloading, aur storage. Free survey, uske baad likha hua quotation.

Call: 90085 90048
Website: https://americanpackersncr.in

Head office: I Block, 134, Old Choma Road, New Palam Vihar, Sector 110, Gurugram 122017
Sector 81 office: Shop No 22, Sector 81, Gurugram 122012'''
assert len(desc)<=1000
kw='packers and movers gurgaon, house shifting gurgaon, ghar shifting, packing tips, sofa packing, fridge packing, bike transport, scooty transport, office shifting gurgaon, transit insurance'
open(C+'channel-details.md','w').write(f'''# AmEx YouTube channel: copy-paste

## Name
American Express Packers and Movers

## Handle
@americanpackersncr-y5r (purana channel, mat badaliye)

## Description
{desc}

## Link (Customization > Profile > Links)
Website: https://americanpackersncr.in
Instagram: https://www.instagram.com/packersmoversingurgaon/
Facebook: https://www.facebook.com/americanpackersmovers

## Photo
Picture: profile-photo.png
Banner: banner.jpg

## Settings > Channel > Basic info
Country: India
Keywords: {kw}

## Settings > Channel > Advanced
Made for kids: No

## Settings > Channel > Feature eligibility
Phone number verify kijiye. Lambi video ka thumbnail lagane ke liye ye zaroori hai.

## Playlists
1. Packing Tips for House Shifting
2. Bike aur Scooty Transport
3. Ghar Shifting Guide, Gurgaon
''')
PL={'03-bike-train':2,'04-scooty':2,'w2-bike':2,'08-loading':3,'11-booking':3,'12-part-load':3,'13-insurance':3,'14-ghar-shifting':3,'w3-kaise-kaam':3,'07-washing':3}; PN=[0,'Packing Tips for House Shifting','Bike aur Scooty Transport','Ghar Shifting Guide, Gurgaon']
V=sorted(fin.V,key=lambda v:(v[1],v[0][0]!='w')); T=''
for i,v in enumerate(V):
    wd=v[0][0]=='w'; src=fin.O+('Lambe-Videos/' if wd else 'Shorts/')+f'{v[1]:02d}-Jan-{v[2]}/'; kit=open(src+'upload-kit.md').read(); sec=lambda n:kit.split('## '+n)[1].split('\n## ')[0].split('\n',1)[1].strip()
    fo=O+('2-Videos-Pehla-Batch/' if i<9 else '3-Videos-Doosra-Batch/'); os.makedirs(fo,exist_ok=True); n=v[2]+'-gurgaon.mp4'; shutil.copy(src+n,fo+n)
    for d,f in (('4-Hindi-Captions/',v[2]+'-hindi.srt'),)+((('5-Thumbnail-Lambi-Videos/',v[2]+'-cover.jpg'),) if wd else ()): os.makedirs(O+d,exist_ok=True); shutil.copy(src+f,O+d+f)
    T+=f"\n=== VIDEO {i+1} ===\nFILE: {n}\nSCHEDULE: {v[1]} January 2027, {'11:00 AM' if wd else '7:00 PM'} IST\nPLAYLIST: {PN[PL.get(v[0],1)]}\nTITLE: {sec('YouTube title')}\nTAGS: {sec('Tags')}\nDESCRIPTION:\n{sec('Description')}\n"
P1=f'''Kaam: mere purane YouTube channel "American Express Packers and movers Gurgaon" (@americanpackersncr-y5r) ki details theek karo. YouTube Chrome mein login hai.

1. youtube.com par profile photo > "Switch account" kholo aur yahi channel chuno. Na dikhe to ruk jao aur mujhe batao, main doosri email se login karunga. Naya channel kabhi mat banana.
2. DRS / Defence Relocation wale channel mein kuch mat badalna. Is channel ke purane videos bhi mat hatana.
3. YouTube Studio > Customization > Profile mein Name, Description aur Links neeche wale daalo. Purani description poori hata do, usmein purana number aur purani website hai. Handle mat badalna.
4. Picture aur Banner ki file main khud chunoonga, us jagah par rukkar mujhe batao.
5. Settings > Channel mein Country, Keywords aur "not made for kids" bharo.
6. Publish dabane se pehle mujhe dikhao. Phone verification ka code main khud daalunga.

NAME
American Express Packers and Movers

DESCRIPTION
{desc}

LINKS
Website: https://americanpackersncr.in
Instagram: https://www.instagram.com/packersmoversingurgaon/
Facebook: https://www.facebook.com/americanpackersmovers

COUNTRY
India

KEYWORDS
{kw}
'''
P2=f'''Kaam: YouTube Studio mein American Express Packers and Movers ke channel par in videos ko schedule karo. Shuru mein upar ka channel naam check karo. DRS / Defence Relocation ka channel khula ho to ruk jao.

Files main khud Create > Upload videos mein daal chuka hoon, wo Content page par draft hain. Har draft kholo, file name neeche wali list se milao, aur:
- Title, description, tags wahi daalo jo likhe hain, kuch badlo mat.
- Playlist chuno (na ho to bana lo). Audience: "No, it's not made for kids".
- Show more: Language Hindi, Category "Howto & Style", altered content ka sawaal aaye to mujhse poocho.
- Visibility > Schedule > likhi tareekh aur samay (India time) > Schedule. Public ya Publish now kabhi mat dabana.
- Jiska draft na mile use chhod do aur aakhir mein batao.
Title pehle se scheduled ho to dobara mat karna. Sab ho jaye to tareekh ke saath poori list do.
{T}'''
open(O+'PROMPT-1-Channel.txt','w').write(P1); open(O+'PROMPT-2-Schedule.txt','w').write(P2); print(len(P1),len(P2),len(desc))
