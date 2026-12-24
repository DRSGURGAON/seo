import sys,re,base64,subprocess
for f in sys.argv[1:]:
    n=None; b=''; d={}
    for l in open(f,errors='ignore'):
        l=l.rstrip('\n')
        if re.match(r'^== \w',l): n=l[3:].strip(); d[n]=['','']
        elif n and l.startswith('OK '): d[n][1]=l
        elif n and l.startswith('AUDIO:'): d[n][0]+=l[6:]
        elif 'FAILED' in l and n: print(l)
    for n,(a,o) in d.items():
        if a: open(n+'.ogg','wb').write(base64.b64decode(a)); subprocess.run(['ffmpeg','-v','error','-y','-i',n+'.ogg','-ac','1','-ar','44100',n+'.wav'])
        print(n,o,len(a))
