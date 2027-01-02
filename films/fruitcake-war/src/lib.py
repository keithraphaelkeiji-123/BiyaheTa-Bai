import bpy,bmesh,math,random,numpy as np
from mathutils import Vector,Matrix,Euler
import warnings; warnings.filterwarnings('ignore')
V=Vector; pi=math.pi
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def smooth(a): a=min(1,max(0,a)); return a*a*(3-2*a)
def ramp(t,a,b): return smooth((t-a)/(b-a)) if b>a else float(t>=a)
def lerp(a,b,k): return a+(b-a)*k
def hex_(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)+(1,)
# ---------- noise
_r=np.random.default_rng(7); _T=_r.random((256,256))
def vnoise(x,y):
    x=np.asarray(x,float);y=np.asarray(y,float);xi=np.floor(x).astype(int);yi=np.floor(y).astype(int);u=x-xi;v=y-yi;u=u*u*(3-2*u);v=v*v*(3-2*v)
    g=lambda a,b:_T[a&255,b&255]
    return(g(xi,yi)*(1-u)+g(xi+1,yi)*u)*(1-v)+(g(xi,yi+1)*(1-u)+g(xi+1,yi+1)*u)*v
def fbm(x,y,o=4):
    s=0;a=.5
    for i in range(o): s=s+a*vnoise(x+17*i,y+31*i);x=x*2.03;y=y*2.03;a*=.5
    return s
def wob(t,seed=0): return math.sin(t*1.7+seed)*.5+math.sin(t*2.9+seed*2.3)*.3+math.sin(t*4.7+seed*1.1)*.2
# ---------- fog: part of every material, seen by the camera only
def foggroup():
    g=bpy.data.node_groups.get('FOG')
    if g: return g
    g=bpy.data.node_groups.new('FOG','ShaderNodeTree'); I=g.interface
    I.new_socket('S',in_out='INPUT',socket_type='NodeSocketShader'); I.new_socket('S',in_out='OUTPUT',socket_type='NodeSocketShader')
    n=g.nodes;l=g.links; gi=n.new('NodeGroupInput');go=n.new('NodeGroupOutput');cd=n.new('ShaderNodeCameraData');lp=n.new('ShaderNodeLightPath');geo=n.new('ShaderNodeNewGeometry');sx=n.new('ShaderNodeSeparateXYZ')
    def val(name,v): a=n.new('ShaderNodeValue');a.name=name;a.outputs[0].default_value=v;return a.outputs[0]
    def m(op,a,b=None):
        q=n.new('ShaderNodeMath');q.operation=op
        for i,z in enumerate((a,b)):
            if z is None: continue
            if isinstance(z,(int,float)): q.inputs[i].default_value=z
            else: l.new(z,q.inputs[i])
        return q.outputs[0]
    D=val('dens',.012);H=val('low',.5);Mx=val('max',.85)
    l.new(geo.outputs['Position'],sx.inputs[0]); low=m('EXPONENT',m('MULTIPLY',m('MAXIMUM',sx.outputs[2],0),-.22))
    d=m('MULTIPLY',cd.outputs['View Distance'],m('MULTIPLY',D,m('ADD',1,m('MULTIPLY',low,H))))
    f=m('MULTIPLY',m('SUBTRACT',1,m('EXPONENT',m('MULTIPLY',d,-1))),Mx); f=m('MULTIPLY',f,lp.outputs['Is Camera Ray'])
    em=n.new('ShaderNodeEmission');em.name='col';em.inputs[0].default_value=(.03,.06,.15,1);mx=n.new('ShaderNodeMixShader')
    l.new(f,mx.inputs[0]);l.new(gi.outputs[0],mx.inputs[1]);l.new(em.outputs[0],mx.inputs[2]);l.new(mx.outputs[0],go.inputs[0]); return g
def setfog(dens,col,low=.5,mx=.85):
    n=foggroup().nodes;n['dens'].outputs[0].default_value=dens;n['low'].outputs[0].default_value=low;n['max'].outputs[0].default_value=mx;n['col'].inputs[0].default_value=(*col[:3],1)
class NT:
    def __init__(s,t): s.t=t;s.n=t.nodes;s.l=t.links
    def add(s,ty,_out=0,**k):
        a=s.n.new(ty)
        ins=k.pop('ins',{})
        for q,v in k.items(): setattr(a,q,v)
        for q,v in ins.items():
            if isinstance(v,bpy.types.NodeSocket): s.l.new(v,a.inputs[q])
            else:a.inputs[q].default_value=v
        return a
_M={}
def mat(name,col='#888888',rough=.7,metal=0,emit=0,kind=None,col2=None,scale=1,bump=.3,spec=.4,fog=True,extra=None):
    """kinds: noise, wood, knit, brick, plaid, snow, bark, stone, fabric, stars, quilt"""
    if name in _M: return _M[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;T=NT(m.node_tree);p=T.n['Principled BSDF'];out=T.n['Material Output']
    c=hex_(col) if isinstance(col,str) else col; c2=hex_(col2) if col2 else tuple(x*.6 for x in c[:3])+(1,)
    p.inputs['Base Color'].default_value=c;p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;p.inputs['Specular IOR Level'].default_value=spec
    if emit: p.inputs['Emission Color'].default_value=c;p.inputs['Emission Strength'].default_value=emit
    tc=T.add('ShaderNodeTexCoord');O=tc.outputs['Object']; h=None;color=None
    def mix(f,a,b): 
        x=T.add('ShaderNodeMix',data_type='RGBA');x.inputs[6].default_value=a if not isinstance(a,bpy.types.NodeSocket) else(0,0,0,1);x.inputs[7].default_value=b if not isinstance(b,bpy.types.NodeSocket) else(0,0,0,1)
        for i,z in((6,a),(7,b)):
            if isinstance(z,bpy.types.NodeSocket):T.l.new(z,x.inputs[i])
        T.l.new(f,x.inputs[0]);return x.outputs[2]
    def noise(s,d=3,vec=O,r=.55): return T.add('ShaderNodeTexNoise',ins={'Vector':vec,'Scale':s*scale,'Detail':d,'Roughness':r}).outputs[0]
    def rampn(f,a,b): return T.add('ShaderNodeMapRange',ins={'Value':f,'From Min':a,'From Max':b}).outputs[0]
    def vmap(sc): return T.add('ShaderNodeMapping',ins={'Vector':O,'Scale':sc}).outputs[0]
    if kind=='noise': f=noise(6);h=f;color=mix(rampn(f,.35,.65),c2,c)
    elif kind=='wood': f=noise(4,4,vmap((6,6,.5)));h=f;color=mix(rampn(f,.35,.65),c2,c)
    elif kind=='woodx': f=noise(4,4,vmap((.5,6,6)));h=f;color=mix(rampn(f,.35,.65),c2,c)
    elif kind in('knit','fabric'):
        w=T.add('ShaderNodeTexWave',ins={'Vector':O,'Scale':(14 if kind=='knit' else 45)*scale,'Distortion':.6,'Detail':1},bands_direction='Z').outputs[1]; w2=T.add('ShaderNodeTexWave',ins={'Vector':O,'Scale':16*scale if kind=='knit' else 45*scale},bands_direction='X').outputs[1]
        h=T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:w,1:w2}).outputs[0];color=mix(rampn(h,0,.7),tuple(x*.72 for x in c[:3])+(1,),c)
    elif kind=='stripe':
        w=T.add('ShaderNodeTexWave',ins={'Vector':O,'Scale':3*scale},bands_direction='Z').outputs[1];color=mix(rampn(w,.48,.52),c,c2);h=noise(30)
    elif kind=='puff':
        w=T.add('ShaderNodeTexWave',ins={'Vector':O,'Scale':2.2*scale},bands_direction='Z').outputs[1];h=w;color=mix(rampn(w,0,.3),tuple(x*.68 for x in c[:3])+(1,),c)
    elif kind=='brick':
        sx=T.add('ShaderNodeSeparateXYZ',ins={0:O});ad=T.add('ShaderNodeMath',operation='ADD',ins={0:sx.outputs[0],1:sx.outputs[1]}).outputs[0];cv=T.add('ShaderNodeCombineXYZ',ins={0:ad,1:sx.outputs[2]}).outputs[0];b=T.add('ShaderNodeTexBrick',ins={'Vector':cv,'Color1':c,'Color2':c2,'Mortar':(.35,.35,.38,1),'Scale':scale,'Mortar Size':.03});color=b.outputs[0];h=T.add('ShaderNodeMath',operation='SUBTRACT',ins={0:1.0,1:b.outputs[1]}).outputs[0]
    elif kind=='plaid':
        a=rampn(T.add('ShaderNodeTexWave',ins={'Vector':O,'Scale':2.2*scale},bands_direction='Z').outputs[1],.5,.56);b=rampn(T.add('ShaderNodeTexWave',ins={'Vector':O,'Scale':2.2*scale},bands_direction='X').outputs[1],.5,.56)
        s=T.add('ShaderNodeMath',operation='ADD',ins={0:a,1:b}).outputs[0];color=mix(T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:s,1:.5}).outputs[0],c,c2);h=noise(40)
    elif kind in('dots','stars'):
        v=T.add('ShaderNodeTexVoronoi',ins={'Vector':O,'Scale':5*scale,'Randomness':.35});color=mix(rampn(v.outputs[0],.2,.24),c2,c);h=noise(40)
    elif kind=='quilt':
        v=T.add('ShaderNodeTexVoronoi',ins={'Vector':O,'Scale':2.2*scale,'Randomness':.55},distance='CHEBYCHEV'); hs=T.add('ShaderNodeHueSaturation',ins={'Color':v.outputs[1],'Saturation':.55,'Value':.45}).outputs[0]
        ck=T.add('ShaderNodeTexChecker',ins={'Vector':O,'Scale':14*scale,'Color1':(1,1,1,1),'Color2':(.55,.5,.5,1)}).outputs[0];x=T.add('ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY');x.inputs[0].default_value=1;T.l.new(hs,x.inputs[6]);T.l.new(ck,x.inputs[7])
        color=x.outputs[2];h=T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:v.outputs[0],1:-2.5}).outputs[0]
    elif kind=='bark':
        w=noise(5,6,vmap((3,3,.55)),.65);v=T.add('ShaderNodeTexVoronoi',ins={'Vector':vmap((5*scale,5*scale,1.3*scale)),'Scale':1.6},feature='DISTANCE_TO_EDGE').outputs[0]
        k=rampn(v,0,.16);h=T.add('ShaderNodeMath',operation='ADD',ins={0:k,1:w}).outputs[0];color=mix(k,tuple(x*.25 for x in c[:3])+(1,),mix(rampn(w,.3,.7),c2,c))
    elif kind=='cake':
        v=T.add('ShaderNodeTexVoronoi',ins={'Vector':O,'Scale':13*scale});k=rampn(v.outputs[0],.22,.3);hs=T.add('ShaderNodeHueSaturation',ins={'Color':v.outputs[1],'Saturation':1.5,'Value':.8}).outputs[0];color=mix(k,hs,mix(noise(20),c2,c));h=noise(18,5)
    elif kind=='snow':
        f=noise(1.2,5);g=noise(26,4);color=mix(rampn(f,.3,.7),(.72,.80,.93,1),(.93,.95,.98,1));h=T.add('ShaderNodeMath',operation='ADD',ins={0:f,1:T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:g,1:.22}).outputs[0]}).outputs[0];h=T.add('ShaderNodeMath',operation='ADD',ins={0:h,1:T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:noise(7,3),1:.6}).outputs[0]}).outputs[0]
        v=T.add('ShaderNodeTexVoronoi',ins={'Vector':O,'Scale':34}); cr=T.add('ShaderNodeSeparateColor',ins={0:v.outputs[1]}); s1=rampn(cr.outputs[0],.965,.975); s2=rampn(v.outputs[0],.16,.08); sp=T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:s1,1:s2}).outputs[0]
        r=T.add('ShaderNodeMapRange',ins={'Value':sp,'To Min':.75,'To Max':.12}).outputs[0];T.l.new(r,p.inputs['Roughness']); es=T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:sp,1:.35}).outputs[0];p.inputs['Emission Color'].default_value=(.75,.87,1,1);T.l.new(es,p.inputs['Emission Strength'])
    if color is not None:
        T.l.new(color,p.inputs['Base Color'])
        if emit: T.l.new(color,p.inputs['Emission Color'])
    if h is not None and bump: b=T.add('ShaderNodeBump',ins={'Height':h,'Strength':bump if kind!='snow' else min(1,bump*1.5),'Distance':.05 if kind!='snow' else .25});T.l.new(b.outputs[0],p.inputs['Normal'])
    if extra: extra(T,p)
    if fog:
        g=T.add('ShaderNodeGroup');g.node_tree=foggroup();T.l.new(p.outputs[0],g.inputs[0]);T.l.new(g.outputs[0],out.inputs[0])
    _M[name]=m;return m
# ---------- meshes
COL=None
def obj(name,me,m=None,parent=None,loc=(0,0,0),rot=(0,0,0),sc=1):
    o=bpy.data.objects.new(name,me);(COL or bpy.context.scene.collection).objects.link(o)
    if m and not len(me.materials): me.materials.append(m)
    o.location=loc;o.rotation_euler=rot;o.scale=(sc,)*3 if isinstance(sc,(int,float)) else sc
    if parent:o.parent=parent
    return o
def empty(name,parent=None,loc=(0,0,0)): 
    o=bpy.data.objects.new(name,None);(COL or bpy.context.scene.collection).objects.link(o);o.parent=parent;o.location=loc;return o
def frombm(bm,name,sm=True):
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free()
    if sm: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return me
def pyd(v,f,name='m',sm=True):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(x) for x in v],[],[tuple(x) for x in f]);me.update()
    if sm: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return me
def box(x,y,z,b=.05,seg=3,taper=1,cz=0):
    """box centred on x,y; cz moves it up; taper scales the top"""
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:
        k=taper if v.co.z>0 else 1;v.co=V((v.co.x*x*k,v.co.y*y*k,v.co.z*z+cz))
    if b: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(b,.49*min(x,y,z)),segments=seg,profile=.5,affect='EDGES')
    me=frombm(bm,'box'); me.set_sharp_from_angle(angle=.9) if b==0 else None; return me
def cyl(r,h,r2=None,n=20,b=.0,cz=0):
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=h)
    if b: bmesh.ops.bevel(bm,geom=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z)<1e-5],offset=b,segments=3,profile=.5,affect='EDGES')
    for v in bm.verts:v.co.z+=cz
    me=frombm(bm,'cyl');me.set_sharp_from_angle(angle=.8);return me
def sph(r,n=20,sz=1,lump=0,seed=0):
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=3 if n<30 else 4,radius=r)
    for v in bm.verts:
        if lump: d=1+lump*(float(vnoise(v.co.x*2.2/r+seed+50,v.co.y*2.2/r+v.co.z*1.7/r+50))-.5)*2;v.co*=d
        v.co.z*=sz
    return frombm(bm,'sph')
def supell(x,y,z,e=4,ez=5,n=40,m=24):
    """rounded Roblox-style head: superellipse cross-section"""
    vs=[];fs=[]
    for j in range(m+1):
        ph=-pi/2+pi*j/m;cz=math.copysign(abs(math.cos(ph))**(2/ez),1);sz=math.copysign(abs(math.sin(ph))**(2/ez),math.sin(ph))
        for i in range(n):
            a=2*pi*i/n;c,s=math.cos(a),math.sin(a);vs.append((x/2*cz*math.copysign(abs(c)**(2/e),c),y/2*cz*math.copysign(abs(s)**(2/e),s),z/2*sz))
    for j in range(m):
        for i in range(n):fs.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    return pyd(vs,fs,'head')
def tube(pts,r,n=8,closed=False):
    """tube through points; r number or list"""
    P=[V(p) for p in pts];vs=[];fs=[];up=V((0,0,1));L=len(P)
    for i,p in enumerate(P):
        d=(P[(i+1)%L]-P[i-1]) if closed else(P[min(i+1,L-1)]-P[max(i-1,0)]);d.normalize();a=d.cross(up)
        if a.length<.05:a=d.cross(V((1,0,0)))
        a.normalize();b=a.cross(d);ri=r[i] if hasattr(r,'__len__') else r
        for k in range(n):q=2*pi*k/n;vs.append(p+a*math.cos(q)*ri+b*math.sin(q)*ri)
    for i in range(L if closed else L-1):
        for k in range(n):j=(i+1)%L;fs.append((i*n+k,i*n+(k+1)%n,j*n+(k+1)%n,j*n+k))
    if not closed:fs.append(tuple(range(n))[::-1]);fs.append(tuple((L-1)*n+k for k in range(n)))
    return pyd(vs,fs,'tube')
def merge(parts,name='merged'):
    """parts: [(mesh, Matrix, material)] joined into one mesh"""
    vs=[];fs=[];mi=[];ms=[];o=0;sm=[]
    for me,M,ma in parts:
        co=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',co);co=co.reshape(-1,3);M=np.array(M);co=co@M[:3,:3].T+M[:3,3];vs.append(co)
        if ma not in ms:ms.append(ma)
        k=ms.index(ma)
        for p in me.polygons:fs.append([i+o for i in p.vertices]);mi.append(k);sm.append(p.use_smooth)
        o+=len(co)
    me=bpy.data.meshes.new(name);me.from_pydata(np.concatenate(vs).tolist(),[],fs);me.polygons.foreach_set('material_index',mi);me.polygons.foreach_set('use_smooth',sm);me.update()
    for a in ms:me.materials.append(a)
    me.set_sharp_from_angle(angle=.9);return me
def TR(loc=(0,0,0),rot=(0,0,0),sc=(1,1,1)):
    sc=(sc,)*3 if isinstance(sc,(int,float)) else sc; return Matrix.LocRotScale(V(loc),Euler(rot),V(sc))
def light(name,ty,loc,e,col,size=.3,target=None,spot=None):
    d=bpy.data.lights.new(name,ty);d.energy=e;d.color=col
    if ty=='AREA':d.size=size
    elif ty=='SUN':d.angle=size
    else:d.shadow_soft_size=size
    if spot:d.spot_size=spot;d.spot_blend=.6
    o=bpy.data.objects.new(name,d);bpy.context.scene.collection.objects.link(o);o.location=loc
    if target is not None:aim(o,target)
    return o
def aim(o,t): o.rotation_euler=(V(t)-V(o.location)).to_track_quat('-Z','Y').to_euler()
