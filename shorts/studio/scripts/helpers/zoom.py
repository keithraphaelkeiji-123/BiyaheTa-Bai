# zoom.py <dir> <out> f:x0,y0,x1,y1 ... : cut-outs of stills, enlarged (in 1080x1920 picture units); dir = the name given to still2.sh
import sys,glob; from PIL import Image,ImageDraw
import os; S=os.environ.get('OUT','/tmp/shorts_qa')+'/'; D=S+sys.argv[1]+'/'; L=[]
for i in range(3):
    try: f=open(f"{D}p{i}").read().split(',')
    except: continue
    L+=list(zip(f,sorted(glob.glob(f"{D}p{i}.*.png"))))
P=dict(L); ims=[]
for q in sys.argv[3:]:
    a,b=q.split(':'); im=Image.open(P[a]).convert('RGB'); k=im.width/1080; im=im.crop([int(float(v)*k) for v in b.split(',')]); s=640/im.width; im=im.resize((640,int(im.height*s)),Image.LANCZOS); ImageDraw.Draw(im).text((6,6),a,fill=(255,0,0)); ims.append(im)
C=3; R=[ims[i:i+C] for i in range(0,len(ims),C)]; o=Image.new('RGB',(640*C,sum(max(i.height for i in r) for r in R))); y=0
for r in R:
    for n,i in enumerate(r): o.paste(i,(n*640,y))
    y+=max(i.height for i in r)
o.save(S+sys.argv[2]+'.jpg',quality=90); print(o.size)
