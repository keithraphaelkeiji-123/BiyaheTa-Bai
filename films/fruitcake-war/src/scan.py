import sys,numpy as np
from PIL import Image
from scipy.ndimage import median_filter
D=sys.argv[1];import re
cuts=[round(float(a)*24+.499) for a in re.findall(r'^@shot\(([\d.]+)',open('shots.py').read(),re.M)];F=[np.asarray(Image.open(f'{D}/{f:05d}.png').convert('L').resize((68,120)),float) for f in range(1714)]
d=np.array([0]+[np.abs(a-b).mean() for a,b in zip(F,F[1:])]);ng=[i for i in range(1,1714) if min(abs(i-c) for c in cuts)>1];m=median_filter(d,9)
print('cuts',len(cuts),'jumps:',[(i,round(d[i],1),round(m[i],1)) for i in ng if d[i]>2.6*m[i]+1.2]);print('frozen:',[i for i in ng if d[i]<.15])
