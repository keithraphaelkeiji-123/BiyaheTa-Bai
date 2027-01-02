"""render.py OUTDIR PCT SPP f1 f2 ... | a-b[:step]   resumable: skips frames that exist"""
import sys,os,time,json
from shots import *
def main():
    out,pct,spp=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);fs=[]
    for a in sys.argv[4:]:
        if a.startswith('mid'):fs+=[int((x+(min(y,DUR)-x)*q)*FPS) for x,y,f in SH for q in ([.5] if a=='mid' else [float(v) for v in a[4:].split(',')])];continue
        if '-' in a:r,_,st=a.partition(':');x,y=r.split('-');fs+=range(int(x),int(y)+1,int(st or 1))
        else:fs.append(int(a))
    os.makedirs(out,exist_ok=True);s=Stage(pct,spp);print('stage ready',flush=True);tt=time.time();n=0
    for f in fs:
        p=f'{out}/{f:05d}.png'
        if os.path.exists(p) or os.path.exists(p+'.lock') and time.time()-os.path.getmtime(p+'.lock')<900:continue
        open(p+'.lock','w').close();t0=time.time()
        try:nm,ex=frame(s,f)
        except Exception as e:
            import traceback;traceback.print_exc();os.remove(p+'.lock');continue
        t1=time.time();s.sc.cycles.seed=f;s.sc.render.filepath=p+'.tmp.png';bpy.ops.render.render(write_still=True);os.rename(p+'.tmp.png',p);json.dump(ex,open(p[:-4]+'.json','w'));os.remove(p+'.lock');n+=1;print('F',f,nm,'setup',round(t1-t0,1),'render',round(time.time()-t1,1),flush=True)
    print('DONE',n,round(time.time()-tt))
main()
