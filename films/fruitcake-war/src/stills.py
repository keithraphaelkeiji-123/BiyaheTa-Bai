import sys;F=[int(x) for x in sys.argv[1:]];sys.argv=['x','../out/hd','x','1080','1920']
from post import *
for f in F:Image.frombytes('RGB',(1080,1920),proc(f)).save(f'../out/hdstills/hd_{f:04d}.jpg',quality=93)
