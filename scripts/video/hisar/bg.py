# picks the shots, blurs the printed purple tape on cartons (not our name), sharpens to 1080x1920
import json,glob,os,sys,cv2,numpy as np
os.chdir('/tmp/claude-0/s/582937440022/scratchpad/'+sys.argv[1])
T=json.loads(open('tl.js').read()[9:]);D=T['D'];L=T['T'];N=round(D*30);c=cv2.VideoCapture(glob.glob('/root/.claude/uploads/*/aab748ca*')[0]);V=[]
while 1:
    o,m=c.read()
    if not o:break
    V.append(m)
q=lambda i,j=0:L[i][2][j]-.1
# (start, source from s, speed)
SH=[(0,.02,.5),(q(0,1),1.85,.75),(q(0,2),5.2,1.0),(q(1),7.05,.6),(q(1,2),10.6,.5),(q(2),1.95,.55),(q(2,1),22.45,.6),(q(3),7.5,.75),(q(4),33.3,1.0),(q(4,-1),36.45,.55),(q(5),5.35,.55),(q(6),20.2,.4)]
def tape(m):
    h=cv2.cvtColor(m,cv2.COLOR_BGR2HSV);k=cv2.inRange(h,(132,38,70),(172,170,255));k=cv2.morphologyEx(k,cv2.MORPH_OPEN,np.ones((3,3)))
    k=cv2.dilate(k,np.ones((15,15)));a=cv2.GaussianBlur(k,(0,0),4)[...,None]/255.;b=cv2.GaussianBlur(m,(0,0),11);return (m*(1-a)+b*a).astype('uint8')
for f in range(N):
    t=f/30;i=max(i for i,s in enumerate(SH) if t>=s[0]-1e-6);s=SH[i];x=(s[1]+(t-s[0])*s[2])*30;a=int(x);w=x-a
    m=V[min(a,len(V)-1)]
    if s[1]>30 or 10<s[1]<13:m=tape(m)
    m=cv2.resize(m,(1080,1920),interpolation=cv2.INTER_LANCZOS4);b=cv2.GaussianBlur(m,(0,0),2.2);cv2.imwrite(f'c/{f:04d}.jpg',cv2.addWeighted(m,1.5,b,-.5,0),[1,92])
print(N,[round(x[0],2) for x in SH])
