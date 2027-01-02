import sys,glob,os
from PIL import Image,ImageDraw
d,out,n=sys.argv[1],sys.argv[2],int(sys.argv[3]);r=[int(x) for x in sys.argv[4].split('-')] if len(sys.argv)>4 else(0,99999);w=int(sys.argv[5]) if len(sys.argv)>5 else 250
F=[f for f in sorted(glob.glob(d+'/?????.png')) if r[0]<=int(os.path.basename(f)[:5])<=r[1]];h=w*16//9;R=(len(F)+n-1)//n;S=Image.new('RGB',(n*w,R*h))
for i,f in enumerate(F):
    im=Image.open(f).convert('RGB').resize((w,h));ImageDraw.Draw(im).text((5,5),os.path.basename(f)[:5],fill=(255,255,0));S.paste(im,(i%n*w,i//n*h))
S.save(out,quality=90);print(len(F))
