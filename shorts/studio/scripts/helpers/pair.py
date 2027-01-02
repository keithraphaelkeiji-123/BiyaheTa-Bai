# pair.py <dir> <out> <f1,f2,...> [w] : full-size stills side by side, to look at faces, hands and edges (f:y0-y1 crops); dir = the name given to still2.sh
import sys,glob; from PIL import Image,ImageDraw
import os; S=os.environ.get('OUT','/tmp/shorts_qa')+'/'; D=S+sys.argv[1]+'/'; W=int(sys.argv[4]) if len(sys.argv)>4 else 900; L=[]
for i in range(3):
    try: f=open(f"{D}p{i}").read().split(',')
    except: continue
    L+=list(zip(f,sorted(glob.glob(f"{D}p{i}.*.png"))))
P=dict(L); ims=[]
for q in sys.argv[3].split(','):
    a,*c=q.split(':'); im=Image.open(P[a]).convert('RGB')
    if c: y0,y1=map(int,c[0].split('-')); im=im.crop((0,y0,im.width,y1))
    im=im.resize((W,round(im.height*W/im.width)),Image.LANCZOS); ImageDraw.Draw(im).text((8,8),a,fill=(255,0,0)); ims.append(im)
o=Image.new('RGB',(W*len(ims),max(i.height for i in ims)))
for n,i in enumerate(ims): o.paste(i,(n*W,0))
o.save(S+sys.argv[2]+'.jpg',quality=88); print(o.size)
