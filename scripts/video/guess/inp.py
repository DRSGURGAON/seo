import cv2,glob,numpy as np
U='/root/.claude/uploads/1393680a-c6eb-5f2d-9524-c13dc4fbc9e1/'
def go(f,box,o,up=1):
    m=cv2.imread(glob.glob(U+f+'*')[0]); h,w=m.shape[:2]; x0,y0,x1,y1=[int(a*b) for a,b in zip(box,(w,h,w,h))]
    k=np.zeros((h,w),'uint8'); r=m[y0:y1,x0:x1]; k[y0:y1,x0:x1]=(r.max(2)<95)*255; k=cv2.dilate(k,np.ones((9,9)))
    k2=np.zeros_like(k); k2[y0:y1,x0:x1]=k[y0:y1,x0:x1]
    m=cv2.inpaint(m,k2,7,cv2.INPAINT_TELEA)
    if up>1: m=cv2.resize(m,None,fx=up,fy=up,interpolation=cv2.INTER_LANCZOS4)
    cv2.imwrite(o,m,[1,95])
go('77cbab49',(.15,.375,.84,.505),'glass.jpg',1.6)
go('d3889b82',(.32,.25,.66,.64),'sofa.jpg',2)
c=cv2.imread(glob.glob(U+'c52e6dcd*')[0]); cv2.imwrite('chair.jpg',c[:int(c.shape[0]*.915)],[1,95])
