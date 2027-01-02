"""the stage: camera, light rig, snow, puffs, flying things. Everything is a function of time."""
import sys,json,os,soundfile as sf
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *;import town,chars,giant
R_=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'));FPS=24
J=json.load(open(R_+'/voice/words.json'));B=J['beats'];DUR=J['dur'];WD=J['words']
def wt(beat,i=0): return [w for w in WD if w['beat']==beat][i]['t']
_a,_sr=sf.read(R_+'/voice/voice.wav');_n=int(_sr*.02);_e=np.sqrt((_a[:len(_a)//_n*_n].reshape(-1,_n)**2).mean(1));_e=np.convolve(_e/np.percentile(_e,96),[.25,.5,.25],'same')
def env(t): i=int(t/.02);return float(min(1,_e[i])) if 0<=i<len(_e) else 0
class Stage:
    def __init__(s,pct=67,spp=16):
        reset();s.S=town.build();s.C=chars.cast();s.G=giant.Giant();S=s.S;sc=s.sc=bpy.context.scene
        sc.render.engine='CYCLES';c=sc.cycles;c.samples=spp;c.use_adaptive_sampling=True;c.adaptive_threshold=.05;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.denoising_input_passes='RGB_ALBEDO_NORMAL';c.max_bounces=3;c.diffuse_bounces=1;c.glossy_bounces=2;c.transmission_bounces=1;c.transparent_max_bounces=40;c.sample_clamp_indirect=2.5;c.sample_clamp_direct=12;c.caustics_reflective=False;c.caustics_refractive=False
        sc.render.resolution_x=1080;sc.render.resolution_y=1920;sc.render.resolution_percentage=pct;sc.render.fps=FPS;sc.render.use_persistent_data=True;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
        s.cam=bpy.data.objects.new('cam',bpy.data.cameras.new('c'));sc.collection.objects.link(s.cam);sc.camera=s.cam;s.cam.data.sensor_fit='HORIZONTAL';s.cam.data.clip_end=600;s.cam.data.clip_start=.02
        s.L={k:light(k,'AREA',(0,0,5),0,(1,1,1),1) for k in('K','F','R')};s.L['P']=light('P','POINT',(0,0,5),0,(1,.6,.3),.3);s.sky=bpy.context.scene.world.node_tree
        # puffs
        m=s.pm=bpy.data.materials.new('puff');m.use_nodes=True;T=NT(m.node_tree);T.n.remove(T.n['Principled BSDF']);uv=T.add('ShaderNodeUVMap',uv_map='uv');sd=T.add('ShaderNodeUVMap',uv_map='seed');at=T.add('ShaderNodeVertexColor',layer_name='col');M=lambda op,a,b=0.:T.add('ShaderNodeMath',operation=op,ins={0:a,1:b}).outputs[0]
        vs=T.add('ShaderNodeVectorMath',operation='ADD',ins={0:uv.outputs[0],1:sd.outputs[0]}).outputs[0];nz=T.add('ShaderNodeTexNoise',ins={'Vector':vs,'Scale':2.6,'Detail':5,'Roughness':.6}).outputs[0];ln=T.add('ShaderNodeVectorMath',operation='DISTANCE',ins={0:uv.outputs[0],1:(.5,.5,0)}).outputs[1]
        rd=T.add('ShaderNodeMapRange',ins={'Value':M('ADD',ln,M('MULTIPLY',M('SUBTRACT',nz,.5),.62)),'From Min':.46,'From Max':.12},interpolation_type='SMOOTHSTEP').outputs[0];edge=T.add('ShaderNodeMapRange',ins={'Value':ln,'From Min':.5,'From Max':.4}).outputs[0];al=M('MULTIPLY',M('MULTIPLY',rd,edge),at.outputs[1])
        em=T.add('ShaderNodeEmission',ins={0:at.outputs[0]});sh=T.add('ShaderNodeMapRange',ins={'Value':nz,'From Min':.3,'From Max':.7,'To Min':.72,'To Max':1.25}).outputs[0];T.l.new(sh,em.inputs[1]);tr=T.add('ShaderNodeBsdfTransparent');mx=T.add('ShaderNodeMixShader',ins={0:al,1:tr.outputs[0],2:em.outputs[0]});T.l.new(mx.outputs[0],T.n['Material Output'].inputs[0])
        s.po=obj('puffs',pyd([(0,0,-50),(.01,0,-50),(0,.01,-50)],[(0,1,2)]),m);s.po.visible_shadow=s.po.visible_diffuse=s.po.visible_glossy=False
        fm=mat('flake','#eef4ff',.9,emit=.42,fog=False);s.fo=obj('flakes',pyd([(0,0,-50),(.01,0,-50),(0,.01,-50)],[(0,1,2)]),fm);s.fo.visible_shadow=s.fo.visible_diffuse=s.fo.visible_glossy=False
        r=np.random.default_rng(11);s.fb=r.random((2600,3));s.fs=r.uniform(.011,.028,2600);s.fp=r.random((2600,2))*6.28
        # flying things
        sb=mat('snowblock');s.pool={'ball':[obj('ball',sph(.13,16,1,.08),sb) for _ in range(16)],'chunk':[obj('chunk',sph(.14,10,.8,.5,i),sb) for i in range(60)],'cake':[obj('fcake',S['cakem'],None) for _ in range(7)],'sled':[obj('fsled',S['sledm'],None)],'sman':[obj('fsman',S['smmesh'],None)],'block':[obj('blk',box(.9,.7,.42,.09),sb) for _ in range(3)],'rod':[obj('rod',merge([(cyl(.035,2.0,n=10),TR((0,0,0),(pi/2,0,0)),mat('crate')),(cyl(.19,.16,n=16,b=.03),TR((0,-1.0,0),(pi/2,0,0)),mat('strap','#5b3a22',.7))]),None)],
         'knob':[obj('kn',merge([(sph(.085,16),TR((0,.1,0)),mat('brass')),(cyl(.04,.16,n=12),TR((0,0,0),(pi/2,0,0)),mat('brass')),(cyl(.1,.02,n=16),TR((0,-.02,0),(pi/2,0,0)),mat('brass')),(box(.2,.05,.34,.02),TR((.02,-.06,-.02),(0,.15,0)),mat('door9'))]),None)],
         'gbox':[obj('gb',merge([(box(.62,.62,.04,.01),TR((0,0,.02)),mat('wrap#b3241f'))]+[(box(.62 if k<2 else .04,.04 if k<2 else .62,.3,.01),TR(((0,0,-.29,.29)[k],(-.29,.29,0,0)[k],.15)),mat('wrap#b3241f')) for k in range(4)]+[(box(.64,.1,.305,.005),TR((0,0,.15)),mat('rib#e8c35a'))][:0]),None)],'glid':[obj('gl',merge([(box(.68,.68,.1,.02),TR((0,0,.05)),mat('wrap#b3241f')),(box(.69,.1,.105,.005),TR((0,0,.05)),mat('rib#e8c35a')),(box(.1,.69,.105,.005),TR((0,0,.05)),mat('rib#e8c35a'))]+[(tube([(q*(.02+.2*math.sin(a)),.05*math.sin(2*a),.11+.13*(1-math.cos(a))/1.3) for a in np.linspace(0,pi*1.9,12)],.032,6),TR(),mat('rib#e8c35a')) for q in(-1,1)]),None)],
         'mug':[obj('mug',merge([(cyl(.085,.17,.095,16,.01),TR(),mat(f'mug{i}',c,.35)),(tube([(.09,0,.05),(.15,0,.03),(.15,0,-.04),(.085,0,-.06)],.016,6),TR(),mat(f'mug{i}'))]),None) for i,c in enumerate(('#b3241f','#e6ddc8','#3a5fa8','#d08a2c'))]}
        H=town.HOUSES[0];s.door=empty('opend',loc=(H[0],H[1],0));s.door.rotation_euler[2]=H[2];f=H[4]/2;obj('hallp',box(1.06,.04,2.05,0),mat('hall'),s.door,(0,f+.14,1.12));obj('leaf',merge([(box(1.0,.09,2.02,.03),TR((.5,0,0)),mat('door0'))]+[(box(.7,.05,.55,.03),TR((.5,.05,z)),mat('door0')) for z in(-.42,.43)]),None,s.door,(-.52,f+.16,1.12),(0,0,1.85))
        st=s.stump=empty('stump',loc=(-4.7,-1.6,0));g=mat('timber');P=[(cyl(.2,.3,.17,12),TR((0,0,.22)),g)]+[(cyl(.05,.25,.0,5),TR((.13*math.cos(a),.13*math.sin(a),.42),(.2*math.sin(a),.2*math.cos(a),0)),g) for a in np.linspace(0,6,6)]
        for i in range(9):a=i*2.3;P.append((sph(.09,12),TR((.9*math.cos(a)*(1+.2*(i%3)),.7*math.sin(a),.1)),mat(f'bauble{i%4}')))
        for i in range(12):a=i*1.7;P.append((box(.05,.5,.05,.02),TR((1.1*math.cos(a),.9*math.sin(a),.07),(0,0,a)),mat('fir')))
        obj('stm',merge(P),None,st);s.prints=None
        s.tr=sorted([o for o in S['forest'] if abs(o.location.x+2-(o.location.y-64)*-.12)<6 and o.location.y<118],key=lambda o:-o.location.y);s.trb=[(o.location.copy(),o.rotation_euler.copy(),o.scale.copy()) for o in s.tr];s.bake=[o for o in S['head'] ] if 'head' in S else [];s.quiet()
    def quiet(s):
        for m in bpy.data.materials:m.cycles.emission_sampling='NONE'
    def begin(s,t):
        s.t=t;s.P=[];s.used={k:0 for k in s.pool};S=s.S
        for c in s.C.values():
            if not c.hidden:c.hide(True)
        if not s.G.hidden:s.G.hide(True)
        s.G.sackhide(True);s.G.root.scale=(1,1,1)
        for k,v in s.pool.items():
            for o in v:o.hide_render=True
        for l in s.L.values():l.data.energy=0;l.hide_render=True
        for o in s.door.children:o.hide_render=True
        for o in s.stump.children:o.hide_render=True
        for o in S['tree'].children:o.hide_render=False
        for o in S['presents']+[S['hero'],S['fort'],S['pile']]+S['snowmen']:o.hide_render=False
        S['hero'].location=(3.3,3.95,.02);S['hero'].rotation_euler=(0,0,.3);S['cannon']['root'].location=(0,3.0,0);S['cannon']['barrel'].rotation_euler=(.06,0,0)
        for o in S['cannon']['root'].children_recursive:o.hide_render=False
        S['treelight'].data.energy=45
        for i,l in enumerate(S['lamps']):town.lampset(l,1+.05*wob(t*2,i))
        for l in S['winl']:l.data.energy=19
        for o in S['tcakes']+S['tpres']:o.hide_render=False
        town.flagwave(S,t);s.night();s.noflake=False;s.fade=0;s.blur=0;s.shk=0
        for o,(a,b,c) in zip(s.tr,s.trb):o.rotation_euler=b
    def night(s,moon=3.0,amb=1.5,src=(-20,16,24),fog=.011,fcol=(.030,.065,.16)):
        S=s.S;S['sun'].data.energy=moon;S['sun'].data.color=(.46,.64,1);S['sun'].data.angle=.02;S['sun'].location=src;aim(S['sun'],(0,0,0));setfog(fog,fcol);s.sky.nodes['Background'].inputs[1].default_value=amb;e=s.sky.nodes['sky'].color_ramp.elements;e[0].color=(.045,.085,.2,1);e[1].color=(.006,.013,.045,1);s.sky.nodes['stars'].inputs[1].default_value=1.6;S['moonball'].hide_render=False
    def dawn(s):
        S=s.S;s.night(3.2,1.0,(-14,20,9),.016,(.50,.50,.60));S['sun'].data.color=(1,.66,.45);S['sun'].data.angle=.05;e=s.sky.nodes['sky'].color_ramp.elements;e[0].color=(.75,.55,.48,1);e[1].color=(.20,.30,.52,1);s.sky.nodes['stars'].inputs[1].default_value=0;S['moonball'].hide_render=True
        for l in S['lamps']:town.lampset(l,0)
        for l in S['winl']:l.data.energy=4
    def li(s,k,loc,tg,e,col,size=1.2):
        l=s.L[k];l.hide_render=e<=0;l.location=loc;l.data.energy=e;l.data.color=col
        if k=='P':l.data.shadow_soft_size=size
        else:l.data.size=size;aim(l,tg)
    def camera(s,p,tg,lens=35,roll=0,shake=0,hand=1,dof=None,f=2.8):
        t=s.t;c=s.cam;n=lambda a,k:wob(t*a,k);p=V(p)+V((n(.6,1),n(.7,2),n(.5,3)))*.012*hand;tg=V(tg)+V((n(.5,4),n(.6,5),n(.55,6)))*.018*hand
        if shake:p+=V((math.sin(t*71),math.sin(t*83+1),math.sin(t*67+2)))*.05*shake;roll+=math.sin(t*59)*.018*shake
        c.location=p;aim(c,tg);c.rotation_euler=(c.rotation_euler.to_matrix()@Matrix.Rotation(roll,3,'Z')).to_euler();c.data.lens=lens;d=c.data.dof;d.use_dof=dof is not None
        if dof is not None:d.focus_distance=dof if isinstance(dof,(int,float)) else (V(dof)-p).length;d.aperture_fstop=f
    def use(s,k,loc,rot=(0,0,0),sc=1):
        i=s.used[k]
        if i>=len(s.pool[k]):return None
        s.used[k]+=1;o=s.pool[k][i];o.hide_render=False;o.location=loc;o.rotation_euler=rot;o.scale=(sc,)*3;return o
    def puff(s,p,size,a,col=(.35,.45,.7),seed=0,rot=0):
        if a>.004 and size>.01:s.P.append((*p,size,a,*col,seed,rot))
    def burst(s,p,t0,n=14,speed=3.4,size=1.0,col=(.42,.52,.78),seed=0,chunks=8,up=1.0,life=1.1,cs=1,dirv=(0,0,0)):
        """snow powder and real chunks"""
        u=s.t-t0
        if u<0 or u>life*1.4:return
        r=np.random.default_rng(seed+5);k=u/life
        for i in range(n):
            d=r.normal(0,1,3);d/=np.linalg.norm(d);d[2]=abs(d[2])*up;e=(1-math.exp(-u*4.5))/4.5*speed*r.uniform(.3,1);B_=r.uniform(.62,1.1);q=V(p)+V(d)*e+V(dirv)*u*.5+V((0,0,-.35*u*u));s.puff(q,size*(.5+1.7*min(1,u*2.2))*r.uniform(.7,1.25),max(0,1-k)**1.3*.55*min(1,u*16+.35),[c*B_ for c in col],r.random()*9,r.random()*6)
        for i in range(chunks):
            d=r.normal(0,1,3);d/=np.linalg.norm(d);d[2]=abs(d[2])*1.2+.25;v=V(d)*speed*r.uniform(.5,1.2)+V(dirv);q=V(p)+v*u+V((0,0,-4.9*u*u));g=float(town.height(q.x,q.y))+.02
            if q.x>200:g=-99
            if q.z<g:q.z=g
            s.use('chunk',q,tuple(r.uniform(0,6,3)+(r.uniform(-7,7,3)*min(u,.7))),cs*r.uniform(.35,1.25))
    def breath(s,name,every=2.3,col=(.33,.42,.62),off=0,a=.26):
        c=s.C[name];m=c.root.matrix_basis@c.p['head'].matrix_basis;p=c.root.matrix_world@c.p['head'].matrix_basis@V((0,.42*c.headk,.20*c.headk));f=(c.root.matrix_world.to_3x3()@c.p['head'].matrix_basis.to_3x3()@V((0,1,0))).normalized();u=((s.t+off+len(name)*.7)%every)
        if u<1.5:
            for i in range(3):w=max(0,u-i*.09);s.puff(p+f*(.1+.42*(1-math.exp(-w*2.2)))+V((.03*i,0,.05+.16*w)),.10+.34*w,.62*a*max(0,1-u/1.5)*min(1,w*8),col,i+name.__hash__()%1*0+i*3.1,i)
    def smoke(s,idx=(0,1,2,3,4,5,7,8,9,10,11),a=.35):
        for h in idx:
            p=s.S['houses'][h]['chim']
            for i in range(7):u=((s.t*.16+i/7+h*.13)%1);s.puff(p+V((1.5*u*u+.15*math.sin(u*7+h),.3*u,3.6*u)),.45+1.5*u,a*min(1,u*8)*(1-u),(.10,.135,.23),h*1.7+i,u)
    def mist(s,pts,a=.13,size=5,col=(.10,.16,.32)):
        for i,p in enumerate(pts):s.puff(V(p)+V((math.sin(s.t*.25+i*2)*.9,0,0)),size*(1+.15*math.sin(i*3)),a,col,i*2.7+s.t*.02,0)
    def cloud(s,c,amt=1,rad=4.2,h=7.5,flash=0,col=(.20,.28,.46),n=56,front=1.0):
        """the thing's storm of snow"""
        r=np.random.default_rng(21);c=V(c)
        for i in range(n):
            a=r.random()*6.28+s.t*(.5+.5*r.random())*(1 if i%2 else .7);q=rad*(.25+.75*r.random()**.6);z=h*r.random()**.9;k=.55+.65*z/h;B_=r.uniform(.8,1.12);cc=[x*k*B_ for x in col]
            if flash:F_=min(.9,flash*(1-z/h*.8));cc=[lerp(a_,b_,F_) for a_,b_ in zip(cc,(.95,.48,.20))]
            s.puff(c+V((q*math.cos(a),q*math.sin(a)*.6*front,z+.25*math.sin(s.t*2+i))),r.uniform(3.0,4.6)*(1.1-.35*z/h),amt*r.uniform(.35,.62),cc,i*1.37+s.t*.08,a*.3)
    def flakes(s,n=1500,box_=(11,13,9),wind=(-.5,.35),fall=1.15,slow=1,center=None,gain=1):
        t=s.t*slow;cm=s.cam.matrix_world if 0 else Matrix.LocRotScale(s.cam.location,s.cam.rotation_euler,V((1,1,1)));fw=cm.to_3x3()@V((0,0,-1));rt=cm.to_3x3()@V((1,0,0));up=cm.to_3x3()@V((0,1,0));b=np.array(box_,float);ctr=np.array(s.cam.location)+np.array(fw)*b[1]*.42
        q=s.fb[:n]*b;q=q+np.array([wind[0]*t,wind[1]*t,-fall*t])+np.stack([.22*np.sin(t*1.3+s.fp[:n,0]),.22*np.cos(t*1.1+s.fp[:n,1]),0*s.fp[:n,0]],1);q=(q-ctr+b/2)%b+ctr-b/2
        d=np.linalg.norm(q-np.array(s.cam.location),axis=1);q=q[(d>.7)];sz=(s.fs[:n]*gain*np.clip(d/4.5,.28,1))[d>.7];a=np.arange(6)*pi/3;rt,up=np.array(rt),np.array(up);off=np.cos(a)[:,None]*rt+np.sin(a)[:,None]*up;co=(q[:,None,:]+off[None]*sz[:,None,None]).reshape(-1,3);m=len(q)
        me=bpy.data.meshes.new('fl');me.from_pydata(co.tolist(),[],(np.arange(m*6).reshape(-1,6)).tolist());old=s.fo.data;me.materials.append(old.materials[0]);s.fo.data=me;bpy.data.meshes.remove(old)
    def finish(s):
        cm=s.cam.rotation_euler.to_matrix();rt,up=np.array(cm@V((1,0,0))),np.array(cm@V((0,1,0)));old=s.po.data;P=np.array(s.P,float).reshape(-1,10)
        if not len(P):P=np.array([[0,0,-90,.01,0,0,0,0,0,0]],float)
        n=len(P);me=bpy.data.meshes.new('pf');c,sn=np.cos(P[:,9]),np.sin(P[:,9]);co=[];
        for a,b in((-1,-1),(1,-1),(1,1),(-1,1)):x=(a*c-b*sn)*P[:,3]/2;y=(a*sn+b*c)*P[:,3]/2;co.append(P[:,:3]+x[:,None]*rt+y[:,None]*up)
        me.from_pydata(np.stack(co,1).reshape(-1,3).tolist(),[],np.arange(n*4).reshape(-1,4).tolist());u=me.uv_layers.new(name='uv');u.data.foreach_set('uv',np.tile([0,0,1,0,1,1,0,1],n).astype(float));u=me.uv_layers.new(name='seed');u.data.foreach_set('uv',np.repeat(np.stack([P[:,8]*3.1,P[:,8]*1.7],1),4,0).ravel());ca=me.color_attributes.new('col','FLOAT_COLOR','CORNER');ca.data.foreach_set('color',np.repeat(P[:,[5,6,7,4]],4,0).ravel());me.materials.append(s.pm);s.po.data=me;bpy.data.meshes.remove(old)
    def prints_(s,ks):
        ks=tuple(round(k,2) for k in ks)
        if ks!=s.prints:s.prints=ks;town.gprint(s.S['ground'],ks)
def throwpose(t,ph,P=1.15):
    p=((t+ph)%P)/P
    a=[(0,(.55,.35,-.45),-.1,.1),(.32,(.72,-.38,.42),-.55,-.12),(.46,(.30,.92,.30),.5,.28),(.62,(.05,.55,-.4),.55,.3),(1,(.55,.35,-.45),-.1,.1)]
    for (p0,h0,t0,l0),(p1,h1,t1,l1) in zip(a,a[1:]):
        if p<=p1:k=smooth((p-p0)/(p1-p0));return dict(hr=tuple(lerp(x,y,k) for x,y in zip(h0,h1)),twist=lerp(t0,t1,k),lean=lerp(l0,l1,k),hl=(-.55,.5,-.1-.3*math.sin(p*3.14)),fl=(0,.16,0),fr=(0,-.14,0)),p
def volley(s,src,tgt,P=1.15,fl=.85,spread=1.6,t0=-9):
    for i,(x,y,z,ph) in enumerate(src):
        for n in range(-1,120):
            tr=(n+.43)*P-ph;u=s.t-tr
            if u<0 or u>fl+1.2 or tr<t0:continue
            r=np.random.default_rng(i*131+n);q=V(tgt)+V(r.normal(0,1,3))*spread*.6;a=V((x,y,z))
            if u<fl:k=u/fl;p=a.lerp(q,k);p.z+=2.0*4*k*(1-k)*.55;s.use('ball',p,(u*7,u*5,0),r.uniform(.8,1.1))
            else:s.burst(q,tr+fl,6,2.2,.8,(.5,.6,.85),i+n,3,life=.7)
