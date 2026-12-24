import json,subprocess,glob,os,cv2,numpy as np,shutil
T=json.loads(open('tl.js').read()[9:]);D=T['D'];L=T['T'];U=glob.glob('/root/.claude/uploads/*/')[0];N=round(D*30)
P={}
for k,f in(('A','fd40dfdf'),('B','71bab533')):
    c=cv2.VideoCapture(glob.glob(U+f+'*')[0]);v=[]
    while 1:
        o,m=c.read()
        if not o:break
        v.append(m)
    P[k]=v;print(k,len(v),v[0].shape)
q=lambda i:L[i][0]-.12
# (start, source, from s, speed)
SH=[(0,'A',2.0,1.0),(L[0][2][1]-.08,'A',11.1,1.0),(q(1),'A',17.7,.85),(L[1][2][2]-.06,'B',.3,1.0),(q(2),'A',4.6,.9),(q(3),'B',2.9,.95),(q(4),'B',9.6,.72),(q(5),'P','f3a5b17f',0),(L[5][2][1]-.08,'P','fae2f8e9',0),(q(6),'A',11.2,.8)]
def up(m):
    m=cv2.fastNlMeansDenoisingColored(m,None,2,2,5,11) if 0 else m
    m=cv2.resize(m,(1080,1921),interpolation=cv2.INTER_LANCZOS4)[:1920];b=cv2.GaussianBlur(m,(0,0),2.2);return cv2.addWeighted(m,1.55,b,-.55,0)
os.makedirs('c',exist_ok=True);im={}
for f in range(N):
    t=f/30;k=max(i for i,s in enumerate(SH) if t>=s[0]-1e-6);s=SH[k];e=SH[k+1][0] if k+1<len(SH) else D;p=(t-s[0])/(e-s[0])
    if s[1]=='P':
        if s[2] not in im:im[s[2]]=cv2.imread(glob.glob(U+s[2]+'*')[0])
        m=im[s[2]];h,w=m.shape[:2]
        if s[2]=='f3a5b17f':z=max(1080/w,1920/h)*(1.12+.16*p);cx,cy=w*(.5+.05*p),h*.5
        else:z=1920/h*(1.0+.12*p);cx,cy=w*(.5+.12*p),h*(.5+.02*p)
        x=min(max(cx,540/z),w-540/z);y=min(max(cy,960/z),h-960/z)
        o=cv2.warpAffine(m,np.float32([[z,0,540-x*z],[0,z,960-y*z]]),(1080,1920),flags=cv2.INTER_CUBIC)
    else:
        v=P[s[1]];o=up(v[min(len(v)-1,int((s[2]+(t-s[0])*s[3])*30+.01))])
    cv2.imwrite(f'c/{f:04d}.jpg',o,[1,92])
print(N,[round(x[0],2) for x in SH])
