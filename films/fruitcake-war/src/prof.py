import time;from shots import *
s=Stage(67,16);c=s.sc.cycles
for q,(pct,spp,th) in enumerate([(67,16,.05),(67,10,.05),(60,12,.05),(67,12,.1)]):
    for f in(330,1362,69):
        s.sc.render.resolution_percentage=pct;s.sc.cycles.samples=spp;s.sc.cycles.adaptive_threshold=th;c.diffuse_bounces=1 if q else 2;c.max_bounces=3 if q else 4;frame(s,f);s.sc.render.filepath=f'../out/prof_{q}_{f}.png';t=time.time();bpy.ops.render.render(write_still=True);print('PROF',pct,spp,th,f,round(time.time()-t,1),flush=True)
