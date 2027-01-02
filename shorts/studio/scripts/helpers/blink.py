# pixels that jump away and back within 3 frames = blinking
import sys,glob; import numpy as np; from PIL import Image
S=sys.argv[1]; O=S+'/flick'; L=[]
for i in range(len(glob.glob(O+"/p?"))):
    f=open(f"{O}/p{i}").read().split(','); L+=list(zip(map(int,f),sorted(glob.glob(f"{O}/p{i}.*.png"))))
im={a:np.asarray(Image.open(p).convert('L').resize((405,720),Image.BOX)).astype(int) for a,p in L}
for a in sorted(im):
    if a+1 in im and a+2 in im:
        d1=im[a+1]-im[a]; d2=im[a+1]-im[a+2]; m=(np.abs(im[a]-im[a+2])<10)&(np.minimum(abs(d1),abs(d2))>45)&(d1*d2>0)
        ys,xs=np.nonzero(m); print(a+1,m.sum(), (int(np.median(xs)),int(np.median(ys))) if len(xs) else '')
