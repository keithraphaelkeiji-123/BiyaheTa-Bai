#!/bin/bash
# fin.sh <video> <dir of the render> <out dir> : finish step + QA of a remade video, then puts its 6 fps sheets together on big sheets <video>_ws0.jpg ...
cd /home/user/BiyaheTa-Bai/shorts/studio; A=$1; [ $1 = lake ] && A=lake-peigneur; [ $1 = mince ] && A=mincemeat; scripts/finish_short.sh $1 $2/r ../$A/audio/mix.wav $3/$1.mp4 > $3/$1.log 2>&1; tail -4 $3/$1.log; cat $3/$1_qa/report.md | grep -E "PASS|FAIL|loud|WARN" | cut -c1-170
python3 - $3/$1 <<'P'
import glob,sys
from PIL import Image
L=sorted(glob.glob(sys.argv[1]+'_qa/sheets/*.jpg'))
for n in range(0,len(L),4):
    I=[Image.open(p).convert('RGB') for p in L[n:n+4]]; w,h=I[0].size; H=int(h*1000/w); s=Image.new('RGB',(2000,H*2))
    for i,im in enumerate(I): s.paste(im.resize((1000,int(im.size[1]*1000/im.size[0]))),(1000*(i%2),H*(i//2)))
    s.save(f'{sys.argv[1]}_ws{n//4}.jpg',quality=88)
print(len(L),'sheets')
P
