# finish.py <set> [ids]: joins the parts, adds sound, cover, upload kit and captions -> /home/user/video-folders/<brand>-Videos-January-2027/
import sys,json,subprocess,os,glob
from kits import K
J='/tmp/claude-0/s/582937440022/scratchpad/jan'; st=sys.argv[1]; eng='eng' if st=='drs' else 'eng2'; sh=lambda c:subprocess.run(c,shell=True,check=True,capture_output=True,text=True).stdout
BR={'drs':('DRS','Defence Relocation Services: 85508 00801'),'amex':('AmEx','American Express Packers and Movers: 90085 90048')}[st]; R=f'/home/user/video-folders/{BR[0]}-Videos-January-2027'; L=json.loads(sh(f"node -p \"JSON.stringify(require('{J}/{eng}/{st}-lines.cjs'))\""))
ts=lambda s:'%02d:%02d:%02d,%03d'%(s//3600,s//60%60,s%60,round(s%1*1000)%1000)
for n,k in K[st].items():
    if len(sys.argv)>2 and not any(n.startswith(a) for a in sys.argv[2:]): continue
    fo,slug,ti,de,ll,ln,tg,pin,hook=k; d=int(n[:2]); T=json.load(open(f'{J}/{eng}/tl/{n}.json')); F=round(T['D']*30); P=sorted(glob.glob(f'{J}/{eng}/out/{n}_*.mp4')); o=f'{R}/{d:02d}-January-{fo}'; os.makedirs(o,exist_ok=True)
    assert len(ti)<=70,(n,len(ti)); open('/tmp/claude-0/s/582937440022/scratchpad/jan/l_'+n,'w').write(''.join(f'file {p}\n' for p in P)); v=f'{o}/{slug}-short.mp4'
    sh(f'ffmpeg -v error -y -f concat -safe 0 -i {J}/l_{n} -i {J}/vo/{n}.mix.wav -map 0:v -map 1:a -af apad -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart {v}'); f=int(sh(f'ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 {v}').strip().strip(',')); e=subprocess.run(f'ffmpeg -v error -i {v} -f null -',shell=True,capture_output=True,text=True).stderr
    sh(f'ffmpeg -v error -y -ss 1.9 -i {v} -frames:v 1 -q:v 2 {o}/{d:02d}-cover.jpg')
    open(f'{o}/captions-hindi.srt','w').write('\n'.join(f'{i+1}\n{ts(a)} --> {ts(b)}\n{l[1]}\n' for i,((a,b),l) in enumerate(zip(T['L'],L[n]))))
    ht='#packersandmovers #gurgaon #houseshifting'
    open(f'{o}/upload-kit.md','w').write(f"# {BR[0]} Short, {d} January 2027\n\n## YouTube title\n{ti}\n\n## Description\n{de}\n\n{ll}: {ln}\n{BR[1]}\n\n{ht}\n\n## Tags (YouTube > Show more > Tags)\n{tg}\n\n## Pinned comment\n{pin}\n\n## Schedule\n{d} January 2027, shaam 7 baje\n\n## Instagram / Facebook caption\n{hook}\nGhar shift karne walon se share kijiye.\n{ht} #gurugram\n\n## Captions\nYouTube Studio > Subtitles > Hindi > Upload file > .srt file\n")
    print(n,'frames',f,'/',F,'OK' if f==F and not e else 'BAD '+e[:80],T['D'],os.path.getsize(v)//10**6,'MB')
