# folders for the 3 problem Shorts: video, cover, captions, upload text
import json,subprocess,shutil,os
O='/home/user/seo/../video-folders/DRS-3-Naye-Shorts/'; L=json.loads(subprocess.check_output(['node','-p',"JSON.stringify(require('./lines.cjs'))"]))
ts=lambda t:f'{int(t//3600):02d}:{int(t%3600//60):02d}:{int(t%60):02d},{int(t%1*1000):03d}'
V=[('drs-delivery-hold',4,'1-Truck-Band','packers-and-movers-extra-charges-short',1.6,'Saaman roka, paisa maanga? Packers and movers extra charges #shorts',
'''Packers and movers extra charges delivery par maangein, to sabse pehle quotation dikhaiye. Jo paisa usmein nahi likha, uski wajah likhkar maangiye. Truck ka number aur poori chat sambhalkar rakhiye.
Baat na bane to 112, ya National Consumer Helpline 1915. Video mein rate sirf misaal hai.

Extra charges se kaise bachein: https://defencerelocationservices.in/blogs/avoid-hidden-charges-packers-movers/''','#packersandmovers #gurgaon #houseshifting','packers and movers extra charges, packers and movers hidden charges, packers and movers charges, packers and movers complaint, ghar shifting, packers and movers gurgaon','Kya aapse bhi delivery par extra paisa maanga gaya? Kitna? Comment mein bataiye.','Saaman ghar pahunch gaya, par truck nahi khul raha. Ab kya karein?'),
('drs-tv-toota',6,'2-TV-Toota','tv-packing-for-moving-short',1.5,'Naye ghar mein TV toota nikla? TV packing for moving tips #shorts',
'''TV packing for moving se pehle ek chhota sa kaam: chalte hue TV ka video bana lijiye. Saaman ki list mein TV ki haalat likhwaiye, aur delivery par sign karne se pehle TV chalakar dekhiye.
Toota mile to usi kaagaz par likhwaiye aur photo lijiye.

Nazuk saaman ki packing: https://defencerelocationservices.in/blogs/fragile-items-packing-guide/''','#packersandmovers #tvpacking #gurgaon','tv packing for moving, tv packing for shifting, how to pack tv for moving, led tv packing, tv damage in shifting, transit insurance, packers and movers gurgaon','Shifting mein aapka kaun sa saaman toota tha? Comment mein bataiye.','Naye ghar mein TV chalaya, to screen tooti hui nikli. Ab saabit kaise karenge?'),
('drs-advance-gaya',8,'3-Advance-Gaya','packers-and-movers-fraud-short',2.1,'Advance liya, phone band! Packers and movers fraud se bachein #shorts',
'''Packers and movers fraud mein online paisa chala gaya ho, to turant 1930 par call kijiye. Ye sarkari cyber helpline hai. Shikayat cybercrime.gov.in par bhi hoti hai.
Advance dene se pehle teen cheezein dekhiye: office ka pata, GST wala quotation, aur khaata company ke naam ka.

Sahi mover kaise chunein: https://defencerelocationservices.in/blogs/how-to-choose-packers-and-movers-gurgaon/''','#packersandmovers #fraudalert #gurgaon','packers and movers fraud, packers and movers fraud complaint, fake packers and movers, packers and movers scam, advance payment fraud, packers and movers gurgaon','Aap shifting mein kitna advance dete hain? Comment mein bataiye.','Advance bhej diya, aur ab mover ka phone band hai. Sabse pehle ye kijiye.')]
shutil.rmtree(O,ignore_errors=True)
for id,d,fo,fn,ct,ti,de,ht,tg,pin,hook in V:
    assert len(ti)<=70,(len(ti),ti); o=O+fo; os.makedirs(o); shutil.copy(f'out/{id}.mp4',f'{o}/{fn}.mp4')
    subprocess.run(['node','r.cjs',id,'s',str(ct)],check=True); shutil.move(f'st/{id}_00.jpg',o+'/cover.jpg')
    T=json.load(open(f'tl/{id}.json')); open(o+'/captions-hindi.srt','w').write('\n'.join(f'{i+1}\n{ts(a)} --> {ts(b)}\n{l[1]}\n' for i,((a,b),l) in enumerate(zip(T['L'],L[id]))))
    open(o+'/upload-kit.md','w').write(f"# DRS Short, {d} January 2027\n\n## YouTube title\n{ti}\n\n## Description\n{de}\nDefence Relocation Services: 85508 00801\n\n{ht}\n\n## Tags (YouTube > Show more > Tags)\n{tg}\n\n## Pinned comment\n{pin}\n\n## Schedule\n{d} January 2027, shaam 7 baje\n\n## Instagram / Facebook caption\n{hook}\nGhar shift karne walon se share kijiye.\n{ht} #houseshiftingtips\n\n## Captions\nYouTube Studio > Subtitles > Hindi > Upload file > .srt file\n")
    print(fo,len(ti),os.path.getsize(f'{o}/{fn}.mp4')//1024,'KB')
