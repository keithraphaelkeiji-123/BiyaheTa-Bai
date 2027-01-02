import sys,time;sys.path.insert(0,'/home/user/BiyaheTa-Bai/films/fruitcake-war/src')
from lib import *;import town
reset();t=time.time();S=town.build();setfog(.012,(.035,.07,.17));print('build',time.time()-t)
s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.samples=16;c.use_denoising=True;c.max_bounces=4;c.diffuse_bounces=2;c.glossy_bounces=2;c.sample_clamp_indirect=3;s.render.resolution_x=1080;s.render.resolution_y=1920;s.render.resolution_percentage=40;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.use_persistent_data=True
S['sun'].rotation_euler=(.9,0,2.5)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('c'));s.collection.objects.link(cam);s.camera=cam;cam.data.sensor_fit='HORIZONTAL'
V4={'wide':((5.5,-12,7.5),(0,8,1.5),22),'road':((0,-2,2.2),(0,20,4),24),'south':((1.5,11,2.6),(-1.5,-6,1.8),24),'house':((3.2,-2,1.6),(9,-3.4,2.2),26),'close':((1.9,5.6,1.5),(-.2,3.4,1.0),30),'table':((2.4,-3.4,1.7),(2.6,-5.6,.9),30),'tree':((-1.5,2.4,1.4),(-4.6,-1.2,1.6),26)}
for k in sys.argv[1:] or V4:
    p,a,l=V4[k];cam.location=p;aim(cam,a);cam.data.lens=l;s.render.filepath=f'../out/town_{k}.png';t=time.time();bpy.ops.render.render(write_still=True);print('TIME',k,time.time()-t,flush=True)
