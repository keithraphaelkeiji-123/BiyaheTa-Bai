# strips.py <name> <perSheetCols> : contact sheets of 40 frames with frame numbers and shot numbers
import glob,sys
from PIL import Image,ImageDraw
S=__import__('os').environ.get('OUT','/tmp/shorts_qa')+'/'; n=sys.argv[1]; C=10; R=4
st=[int(l.split("[")[1].split(",")[0]) for l in open("/home/user/BiyaheTa-Bai/shorts/studio/src/videos/"+__import__("os").environ.get("V","painless")+"/story.ts") if __import__("re").match(r"  \[\d+, \"(day|golden|lamp|night)",l)]
L=[]
for i in range(len(glob.glob(f"{S}{n}/p?"))): L+=list(zip(map(int,open(f'{S}{n}/p{i}').read().split(',')),sorted(glob.glob(f'{S}{n}/p{i}.*.png'))))
W=196;H=348
for k in range(0,len(L),C*R):
    s=Image.new('RGB',(W*C,H*R))
    for j,(f,p) in enumerate(L[k:k+C*R]):
        im=Image.open(p).convert('RGB').resize((W,H)); d=ImageDraw.Draw(im); sh=sum(a<=f for a in st); d.rectangle((0,0,70,13),fill=0); d.text((3,1),f's{sh} f{f}',fill=(255,255,0)); s.paste(im,(j%C*W,j//C*H))
    s.save(f'{S}{n}_{k//(C*R)}.jpg',quality=88)
print(len(L))
