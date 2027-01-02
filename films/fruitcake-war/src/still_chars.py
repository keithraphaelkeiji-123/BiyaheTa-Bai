import sys,time;sys.path.insert(0,'/home/user/BiyaheTa-Bai/films/fruitcake-war/src')
from lib import *;import town,chars
def setup(pct=40,spp=16):
    s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.samples=spp;c.use_denoising=True;c.max_bounces=4;c.diffuse_bounces=2;c.glossy_bounces=2;c.sample_clamp_indirect=3;s.render.resolution_x=1080;s.render.resolution_y=1920;s.render.resolution_percentage=pct;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.use_persistent_data=True
    cam=bpy.data.objects.new('cam',bpy.data.cameras.new('c'));s.collection.objects.link(cam);s.camera=cam;cam.data.sensor_fit='HORIZONTAL';return s,cam
def shot(s,cam,name,p,a,l,w=1080,h=1920):
    s.render.resolution_x=w;s.render.resolution_y=h;cam.location=p;aim(cam,a);cam.data.lens=l;s.render.filepath=f'/home/user/BiyaheTa-Bai/films/fruitcake-war/out/{name}.png';t=time.time();bpy.ops.render.render(write_still=True);print('TIME',name,round(time.time()-t,1),flush=True)
def studio():
    town.sky();setfog(0,(0,0,0));mat('crate','#8a6238',.8,0,0,'woodx','#5e3f22',1,.5);mat('timber','#4a3020',.8,0,0,'wood','#2e1d12',1,.6);mat('brass','#c79a45',.3,1);mat('fir','#1f4a2c',.9,0,0,'noise','#0f2b18',6,1);mat('red','#b3241f',.6)
    obj('fl',box(60,60,.1,0),mat('snow'),None,(0,0,-.05))
if __name__=='__main__':
    w=sys.argv[1];reset();studio();s,cam=setup()
    if w=='cast':
        C=chars.cast();light('k','AREA',(-3,7,6),500,(1,.82,.62),2.5,(0,0,1));light('f','AREA',(6,5,3),110,(.5,.65,1),4,(0,0,1));light('r','AREA',(2,-5,6),350,(.5,.68,1),2,(0,0,1))
        order=['dad','mom','v1','v3','kevin','v2','gran','kid','cindy'];ex=['proud','stern','neutral','grit','scared','shock','smile','joy','sleepy']
        for i,k in enumerate(order):x=(i-1.5)*1.35 if i<4 else(i-4)*1.35-2.7;C[k].pose(.5+i,x,-1.4 if i<4 else .3,0,0,ex=ex[i],**(dict(hl=(-.5,.45,-.35)) if k=='cindy' else {}))
        shot(s,cam,'cast_all',(0,8.5,1.9),(0,-.5,1.35),38,1920,1080)
        for k in order:C[k].hide(True)
        for a,(k,e) in enumerate((('kid','stern'),('cindy','curious'),('kevin','scream'),('gran','proud'))):
            for o in order:C[o].hide(True)
            C[k].pose(1,0,0,0,0,ex=e);z=C[k].sc*2.15;shot(s,cam,f'face_{k}',(.5,3.1*C[k].sc+.5,z+.1),(0,0,z-.05),38,900,900)
    else:
        import giant;G=giant.Giant();print('giant built',flush=True);light('k','AREA',(-7,13,10),3200,(1,.80,.58),4,(0,0,4));light('f','AREA',(9,10,4),500,(.5,.65,1),6,(0,0,4));light('r','AREA',(4,-9,11),2600,(.5,.68,1),3,(0,0,5))
        0;G.sackhide(False);G.sack.location=(-4.0,-1.0,0);G.pose(.5,ex='shy',hl=(-.95,.1,-.72),curl=(.6,.25));shot(s,cam,'g_full',(0,19,3.4),(0,0,3.9),38)
        shot(s,cam,'g_face',(.9,6.2,6.6),(0,0,6.35),36,1080,1080);G.pose(.5,ex='joy',look=(-.3,-.3));shot(s,cam,'g_joy',(-1.0,6.0,5.6),(0,0,6.2),36,1080,1080)
        G.pose(.5,hr=(.6,1.0,.1),curl=(.2,.3),hrot=((0,0,0),(-.6,0,0)));shot(s,cam,'g_hand',(-.5,8.2,6.2),(-1.7,2.6,5.0),34,1080,1080);G.pose(.5,yaw=pi-.5,ex='neutral');shot(s,cam,'g_back',(0,17,3.4),(0,0,3.9),36)
