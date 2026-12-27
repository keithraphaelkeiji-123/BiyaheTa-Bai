#!/bin/bash
# still.sh <outname> <cols> <frames,comma> : renders frames in 3 parallel pages, writes a labelled sheet
cd /home/user/BiyaheTa-Bai/shorts/studio; S=${OUT:-/tmp/shorts_qa}; mkdir -p $S; H=$PWD/scripts/helpers; O=$S/$1; C=$2; rm -rf $O; mkdir -p $O; K=${K:-0.5}
python3 - "$3" $O <<'P'
import sys; f=sys.argv[1].split(','); import os; N=int(os.environ.get("PG","3")); n=(len(f)+N-1)//N
for i in range(3):
    c=f[i*n:(i+1)*n]
    if c: open(f"{sys.argv[2]}/p{i}","w").write(",".join(c))
P
for p in $O/p?; do c=$(cat $p); m=$(($(tr -cd , <<<"$c" | wc -c))); (ENTRY=src/dev_${V:-zeglen}.tsx COMP=${C2:-ZeglenShort} node scripts/speed.mjs "{\"post\":{\"shadow\":2048,\"dpr\":$K},\"frames\":[$c]}" $K 0-$m $p.mp4 1 > $p.log 2>&1 && ffmpeg -v error -y -i $p.mp4 $p.%03d.png || tail -15 $p.log) & sleep 1; done; wait
python3 - $O $C <<'P'
import sys,glob
from PIL import Image,ImageDraw
O,C=sys.argv[1],int(sys.argv[2]); L=[]
for i in range(3):
    try: f=open(f"{O}/p{i}").read().split(',')
    except: continue
    L+=[(a,p) for a,p in zip(f,sorted(glob.glob(f"{O}/p{i}.*.png")))]
W=1900//C; H=W*16//9; R=(len(L)+C-1)//C; s=Image.new("RGB",(W*C,H*R))
for n,(a,p) in enumerate(L):
    im=Image.open(p).convert("RGB").resize((W,H)); ImageDraw.Draw(im).text((6,6),a,fill=(255,0,0)); s.paste(im,(n%C*W,n//C*H))
s.save(f"{O}.jpg",quality=88); print(len(L),"frames")
P
