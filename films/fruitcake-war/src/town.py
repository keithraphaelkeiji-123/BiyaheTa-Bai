from lib import *
rnd=random.Random(5)
ROADW=3.2
LAMPS=[(-3.9,9.5),(3.9,13.5),(-3.9,19),(3.9,25),(-3.9,31.5),(3.9,38.5)]   # road lamps, near to far
HOUSES=[ # x,y,rotZ,w,d,h,style
 (10.5,-3.5,pi/2,6.5,6,3.3,0),(-11,1.5,-pi/2,6,5.5,3.1,1),(10.8,5.2,pi/2,5.5,5,3.6,2),(-11,-6,-pi/2,6,5.5,3.6,3),
 (-4.6,-13,0,6,5,3.4,2),(3.0,-13.6,0,6.4,5,3.0,1),(10,-12.5,.5,6,5,3.5,3),(-11.5,-13.5,-.5,6,5,3.2,0),
 (9.2,13.5,pi/2,6,5.5,3.2,1),(-9.4,10.5,-pi/2,5.6,5.5,3.4,2),(-9.3,18.5,-pi/2,6.2,5.5,3.2,0),(9.4,21.5,pi/2,6,5.5,3.6,3),(-9.4,27,-pi/2,6,5.5,3.1,1),(9.3,30,pi/2,6,5.5,3.2,0),(-9.5,36,-pi/2,6,5.5,3.5,3),(9.6,39,pi/2,6,5.5,3.2,2)]
def height(x,y):
    x=np.asarray(x,float);y=np.asarray(y,float)
    h=(fbm(x*.23+9,y*.23+3,3)-.45)*.5+(fbm(x*1.6,y*1.6,3)-.45)*.24+(np.abs(fbm(x*.7+y*.5,y*2.3,2)-.4))*.1
    road=np.exp(-(x/2.3)**4)*(y>4)
    h=h*(1-.5*road)-.1*road
    for X,Y,R,w,d,hh,s in HOUSES: # drift against each house
        c,sn=math.cos(-R),math.sin(-R);a=(x-X)*c-(y-Y)*sn;b=(x-X)*sn+(y-Y)*c
        q=np.maximum(np.maximum(np.abs(a)-w/2,np.abs(b)-d/2),0);door=np.exp(-(a/1.0)**4)*(b>0)
        h=h+.55*np.exp(-q*1.5)*(1-.85*door)*(.6+.8*vnoise(x*.8,y*.8))
    for lx,ly in LAMPS:h=h+.22*np.exp(-((x-lx)**2+(y-ly)**2)/.25)
    return h
def snowslab(w,d,th,seed=0,n=26):
    """thick, lumpy slab of snow with rounded, drooping edges; origin at its underside"""
    vs=[];fs=[]
    for j in range(n+1):
        for i in range(n+1):
            u=i/n*2-1;v=j/n*2-1;e=(1-abs(u)**7)*(1-abs(v)**7);x=u*w/2;y=v*d/2;N=float(fbm(x*1.1+seed*7+40,y*1.1+40,3))
            k=1+.05*(N-.4);vs.append((x*k,y*k,th*(e**.35)*(.65+.8*N)-.1*(1-e**.5)*N))
    m=len(vs);vs+=[(x*.97,y*.97,-.04) for x,y,z in vs]
    I=lambda i,j:j*(n+1)+i
    for j in range(n):
        for i in range(n):fs.append((I(i,j),I(i+1,j),I(i+1,j+1),I(i,j+1)))
    ring=[I(i,0) for i in range(n)]+[I(n,j) for j in range(n)]+[I(i,n) for i in range(n,0,-1)]+[I(0,j) for j in range(n,0,-1)]
    for a,b in zip(ring,ring[1:]+ring[:1]):fs.append((a,a+m,b+m,b))
    return pyd(vs,fs,'slab')
def house(i,X,Y,R,w,d,h,style):
    root=empty(f'house{i}',loc=(X,Y,0));root.rotation_euler[2]=R
    wall=[mat('plasterA','#a8715a',.9,kind='noise',col2='#8b5745',scale=.8),mat('brickA','#8a4437',.85,kind='brick',col2='#6d342c',scale=3.2,bump=.6),mat('plasterB','#55707d',.9,kind='noise',col2='#425963',scale=.8),mat('woodwall','#7b5a3c',.8,kind='woodx',col2='#543b27',bump=.5)][style]
    tim=mat('timber','#4a3020',.8,kind='wood',col2='#2e1d12',bump=.6);sn=mat('snow','#eef3fb',kind='snow',bump=.55);roof=mat('shingle','#4a3a3c',.85,kind='brick',col2='#352a2d',scale=5,bump=.8)
    win=mat('window','#ffb55a',.3,emit=3.2,kind='noise',col2='#ff8a30',scale=.35,bump=0);fr=mat('frame','#e8dcc6',.6);doorm=mat(f'door{i%4}',['#2f6b58','#9c3329','#2d4d7c','#b07a2a'][i%4],.55,kind='wood',col2=['#1f4b3d','#6f221b','#1e3558','#7c541b'][i%4],bump=.4)
    st=mat('stone','#6c6b70',.9,kind='noise',col2='#4a4a50',scale=2,bump=.8);br=mat('brass','#c79a45',.3,1);P=[];S=[]
    P.append((box(w,d,h,0),TR((0,0,h/2)),wall));P.append((box(w+.16,d+.16,.5,.05),TR((0,0,.25)),st))
    rh=w*.42;ang=math.atan2(rh,w/2);sl=math.hypot(rh,w/2)+.55
    gab=pyd([(-w/2,-d/2,h),(w/2,-d/2,h),(0,-d/2,h+rh),(-w/2,d/2,h),(w/2,d/2,h),(0,d/2,h+rh)],[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)],sm=False);P.append((gab,TR(),wall))
    for s in(-1,1):
        ctr=V((s*(w/4+.12),0,h+rh/2-.06));P.append((box(sl,d+.9,.14,.02),TR(ctr,(0,s*ang,0)),roof))
        S.append((snowslab(sl+.12,d+1.05,.34,i*3+s),TR(ctr+V((s*math.sin(ang)*.07,0,.09)),(0,s*ang,0)),sn))
        for y in(-1,1):P.append((box(sl,.12,.2,.02),TR((s*(w/4+.12),y*(d/2+.42),h+rh/2-.1),(0,s*ang,0)),tim))
        for k in range(16): # icicles on the eaves
            L=rnd.uniform(.12,.5);P.append((cyl(.0,L,.035,6),TR((s*(w/2+.33),-d/2+(k+.5)*d/16+rnd.uniform(-.1,.1),h-.22-L/2)),mat('ice','#bcdcf5',.08,spec=.8)))
    S.append((snowslab(.9,d+1.1,.2,i),TR((0,0,h+rh+.1)),sn))
    f=d/2
    for x in(-w/2,-w/6-.35,w/6+.35,w/2):P.append((box(.17,.1,h,.02),TR((x,f+.02,h/2)),tim))
    for z in(h-.08,h*.1+.5):P.append((box(w+.1,.1,.17,.02),TR((0,f+.03,z)),tim))
    for s in(-1,1):P.append((box(.13,.08,1.5,.02),TR((s*.75,f+.02,h+rh*.33),(0,s*.5,0)),tim))
    def window(x,y,z,ww,hh,rz):
        M=TR((x,y,z),(0,0,rz));P.append((box(ww,.06,hh,0),M,win));
        for a in(-1,0,1):P.append((box(.07,.12,hh+.1,.01),M@TR((a*ww/2,.03,0)),fr));P.append((box(ww+.1,.12,.07,.01),M@TR((0,.03,a*hh/2)),fr))
        P.append((box(ww+.35,.28,.09,.02),M@TR((0,.1,-hh/2-.08)),tim));S.append((snowslab(ww+.35,.34,.13,i+int(x*9),8),M@TR((0,.12,-hh/2-.03)),sn))
        for s in(-1,1):P.append((box(.34,.06,hh+.1,.02),M@TR((s*(ww/2+.24),.04,0)),doorm))
    for x in(-w*.33,w*.33):window(x,f+.03,h*.56,.95,1.15,0)
    window(0,f+.03,h+rh*.36,.7,.75,0)
    for s in(-1,1):
        for y in(-d*.25,d*.25):window(s*(w/2+.02),y,h*.56,.9,1.1,-s*pi/2)
    if i!=1:
        P.append((box(1.05,.12,2.05,.03),TR((0,f+.05,1.12)),doorm));P.append((sph(.055,12),TR((.38,f+.15,1.1)),br))
        for z in(.7,1.55):P.append((box(.7,.05,.55,.03),TR((0,f+.115,z)),doorm))
        wr=[(.24*math.cos(a),0,.24*math.sin(a)) for a in np.linspace(0,2*pi,14,endpoint=False)];P.append((tube(wr,.075,7,True),TR((0,f+.17,1.62)),mat('fir','#1f4a2c',.9,kind='noise',col2='#0f2b18',scale=6,bump=1)));P.append((box(.2,.07,.12,.03),TR((0,f+.24,1.4)),mat('red','#b3241f',.6)))
    else: P.append((box(1.0,.05,2.0,0),TR((0,f+.03,1.12)),mat('hall','#e0903c',.8,emit=1.1,kind='noise',col2='#8a4a1c',scale=.4)))
    for s in(-1,1):P.append((box(.14,.16,2.25,.02),TR((s*.6,f+.07,1.15)),fr))
    P.append((box(1.45,.2,.16,.02),TR((0,f+.08,2.3)),fr));P.append((box(1.9,.9,.2,.03),TR((0,f+.5,.1)),st))
    P.append((box(2.0,1.0,.1,.02),TR((0,f+.5,2.62),(-.18,0,0)),tim));S.append((snowslab(2.1,1.1,.24,i+5,14),TR((0,f+.52,2.7),(-.18,0,0)),sn))
    cx,cy=w*.24,-d*.18;cz=h+rh*.62;P.append((box(.75,.75,1.9,.02),TR((cx,cy,cz+.4)),mat('brickA','#8a4437',.85,kind='brick',col2='#6d342c',scale=3.2,bump=.6)));P.append((box(.9,.9,.16,.02),TR((cx,cy,cz+1.35)),st));S.append((snowslab(.95,.95,.2,i,8),TR((cx,cy,cz+1.43)),sn))
    o=obj(f'house{i}m',merge(P),parent=root);s=obj(f'house{i}s',merge(S),parent=root)
    bulbs(root,[(-w/2-.3,f+.5,h-.12),(0,f+.5,h+rh-.05),(w/2+.3,f+.5,h-.12)],26,i)
    c,sn2=math.cos(R),math.sin(R);return dict(root=root,chim=V((X+cx*c-cy*sn2,Y+cx*sn2+cy*c,cz+1.5)),snow=s)
BULB=['#ff1408','#ff9d0a','#0fb83a','#1f5cff','#ff2f9e']
def bulbs(parent,pts,n,seed=0,r=.05,sag=.12,em=3):
    P=[V(p) for p in pts];parts=[];wire=[]
    for a,b in zip(P,P[1:]):
        m=n//(len(P)-1)
        for k in range(m):
            u=k/m;p=a.lerp(b,u)+V((0,0,-sag*abs(math.sin(u*pi*4))));wire.append(p);c=(k+seed)%5;parts.append((sph(r,8,1.35),TR(p+V((0,0,-.05))),mat(f'bulb{c}{em}',BULB[c],.3,emit=em)))
    wire.append(P[-1]);parts.append((tube(wire,.012,4),TR(),mat('wire','#14301c',.8)));return obj('bulbs',merge(parts),parent=parent)
def lamp(i,x,y):
    z=float(height(x,y));ir=mat('iron','#1d2226',.45,.8);r=empty(f'lamp{i}',loc=(x,y,z-.1));g=bpy.data.materials.new(f'lampglass{i}');P=[]
    P+=[(cyl(.2,.35,.14,12),TR((0,0,.17)),ir),(cyl(.065,3.1,.05,10),TR((0,0,1.7)),ir),(cyl(.1,.12,n=10),TR((0,0,1.1)),ir),(cyl(.1,.1,.17,8),TR((0,0,3.2)),ir),(cyl(.27,.24,.04,8),TR((0,0,3.86)),ir),(sph(.05,8),TR((0,0,4.02)),ir)]
    for k in range(4):a=k*pi/2+pi/4;P.append((box(.03,.03,.5,0),TR((.19*math.cos(a),.19*math.sin(a),3.5)),ir))
    obj('lampm',merge(P),parent=r);obj('lamps',snowslab(.5,.5,.16,i,10),mat('snow'),r,(0,0,3.9))
    gm=mat(f'lampglass{i}_','#ffb865',.3,emit=14);bpy.data.materials.remove(g);obj('lampg',cyl(.15,.46,.19,8),gm,r,(0,0,3.48))
    bw=[(.3*math.cos(a),.3*math.sin(a),2.75+.05*math.sin(3*a)) for a in np.linspace(0,2*pi,12,endpoint=False)];obj('lampw',tube(bw,.07,6,True),mat('fir'),r)
    l=light(f'lampl{i}','POINT',(x,y,z+3.3),170,(1,.62,.28),.2);return dict(light=l,mat=gm,root=r)
def lampset(L,k):
    L['light'].data.energy=170*k;L['light'].hide_render=k<.01;p=L['mat'].node_tree.nodes['Principled BSDF'];p.inputs['Emission Strength'].default_value=14*k+.0;c=.03+.97*min(1,k);p.inputs['Base Color'].default_value=(.35,.3,.25,1)
def conifer(seed,snow=True):
    r=random.Random(seed);P=[(cyl(.13,1.2,.1,8),TR((0,0,.5)),mat('timber'))];fir=mat('firtree','#1c3f2b',.9,kind='noise',col2='#0c2216',scale=3,bump=1);sn=mat('snow');L=7
    for k in range(L):
        u=k/(L-1);R=1.35*(1-u)**.85+.14;z=.75+u*3.2;n=18;vs=[(0,0,z+.85)];sv=[(0,0,z+.9)]
        for i in range(n):
            a=2*pi*i/n+k;q=R*(1.1 if i%2 else .74)*r.uniform(.9,1.08);vs.append((q*math.cos(a),q*math.sin(a),z-.12*(i%2)-.1*r.random()));q*=.8;sv.append((q*math.cos(a),q*math.sin(a),z+.2+.1*r.random()))
        f=[(0,i+1,(i+1)%n+1) for i in range(n)]+[tuple(range(n,0,-1))];P.append((pyd(vs,f,sm=False),TR(),fir));
        if snow:P.append((pyd(sv,f),TR(),sn))
    return merge(P,'conifer')
def xmastree(parent):
    """big fir made of real needle sprays, lights, baubles"""
    r=np.random.default_rng(3);fir=mat('firtree');vs=[];fs=[]
    N=5200
    for i in range(N):
        u=r.random()**.75;z=.7+u*4.4;R=(1.75*(1-u)+.08)*(.72+.28*((z*2.2)%1))*(.75+.3*r.random());a=r.random()*2*pi;c,s=math.cos(a),math.sin(a);b=len(vs);L=.34;t=np.array([-s,c,0]);d=np.array([c,s,-.35]);p=np.array([c*R*.75,s*R*.75,z])
        for k in(-1,0,1):
            dd=d+t*k*.7;q=p+dd*L;vs+=[p-t*.012,p+t*.012+np.array([0,0,.02]),q];fs.append((b+(k+1)*3,b+(k+1)*3+1,b+(k+1)*3+2))
    core=cyl(1.35,4.6,.03,14);P=[(pyd(vs,fs,sm=False),TR(),fir),(core,TR((0,0,2.9)),mat('firdark','#0c2216',1)),(cyl(.18,1,n=10),TR((0,0,.4)),mat('timber'))]
    cols=['#c8322b','#d9a437','#3f77c4','#e6e0d0']
    for i in range(70):
        u=(i+.5)/70;z=.9+u*4;R=1.72*(1-u)+.12;a=i*2.4;P.append((sph(.1,12),TR((R*math.cos(a),R*math.sin(a),z)),mat(f'bauble{i%4}',cols[i%4],.18,.3)))
    for i in range(0,230,2):
        u=(i+.5)/230;z=.8+u*4.2;R=1.78*(1-u)+.1;a=u*2*pi*7;c=(i//2)%5;P.append((sph(.05,8),TR((R*math.cos(a),R*math.sin(a),z)),mat(f'bulb{c}3',BULB[c],.3,emit=3)))
    st=[];n=10
    for i in range(n):a=pi/2+2*pi*i/n;q=.34 if i%2==0 else .15;st.append((q*math.cos(a),0,q*math.sin(a)))
    sv=st+[(0,-.1,0),(0,.1,0)];P.append((pyd(sv,[(i,(i+1)%n,n) for i in range(n)]+[((i+1)%n,i,n+1) for i in range(n)],sm=False),TR((0,0,5.45)),mat('star','#ffd05a',.3,emit=5)))
    for i in range(60):
        u=r.random();z=.9+u*3.8;R=1.5*(1-u)+.1;a=r.random()*6.28;P.append((sph(.2*(1.2-u),10,.35,.3,i),TR((R*math.cos(a),R*math.sin(a),z+.12)),mat('snow')))
    return obj('xtree',merge(P),parent=parent)
def present(w,d,h,c,rc,seed=0,dots=True):
    m=mat(f'wrap{c}',c,.45,kind='dots' if dots else 'stripe',col2='#f2e6cf',scale=1.5,bump=.05);rb=mat(f'rib{rc}',rc,.35)
    P=[(box(w,d,h,.02),TR((0,0,h/2)),m),(box(w+.02,.09,h+.02,.005),TR((0,0,h/2)),rb),(box(.09,d+.02,h+.02,.005),TR((0,0,h/2)),rb)]
    for s in(-1,1):lp=[(s*(.02+.16*math.sin(a)*1.0),.05*math.sin(2*a),h+.03+.12*(1-math.cos(a))/1.3) for a in np.linspace(0,pi*1.9,10)];P.append((tube(lp,.028,5),TR(),rb));P.append((box(.2,.07,.02,.005),TR((s*.13,-.07,h+.03),(0,s*.25,-s*.5)),rb))
    return merge(P,'present')
def fruitcake():
    ck=mat('cake','#6a3517',.55,kind='cake',col2='#3c1a0a',scale=1,bump=.7);ic=mat('icing','#f4ead8',.35);P=[(cyl(.2,.2,.18,22,.03),TR((0,0,.1)),ck)]
    n=22;vs=[(0,0,.25)]+[((.19+.02*(i%3))*math.cos(2*pi*i/n),(.19+.02*(i%3))*math.sin(2*pi*i/n),.17-.05*(i%3)/2) for i in range(n)]+[(.12*math.cos(2*pi*i/n),.12*math.sin(2*pi*i/n),.245) for i in range(n)]
    f=[(0,i+1+n,(i+1)%n+1+n) for i in range(n)]+[(i+1,(i+1)%n+1,(i+1)%n+1+n,i+1+n) for i in range(n)];P.append((pyd(vs,f),TR(),ic))
    for i in range(3):a=i*2.1;P.append((sph(.035,10),TR((.05*math.cos(a),.05*math.sin(a),.275)),mat('cherry','#c01525',.15)))
    for s in(-1,1):P.append((box(.1,.045,.012,.004),TR((s*.07,.05,.265),(0,0,s*.5)),mat('fir')))
    return merge(P,'fruitcake')
def mountain():
    n=150;xs=np.linspace(-150,150,n);ys=np.linspace(58,230,n);X,Y=np.meshgrid(xs,ys);d=np.hypot(X*.8+6,(Y-150)*.95);H=92*np.exp(-(d/52)**1.35)
    H+=34*np.exp(-(((X+75)/34)**2+((Y-165)/38)**2))+38*np.exp(-(((X-72)/36)**2+((Y-172)/38)**2));rg=1-np.abs(fbm(X*.045+5,Y*.045,5)*2-1);H=H*(.62+.62*rg)+6*(fbm(X*.09,Y*.09,4)-.4)*np.clip((Y-60)/25,0,1);H-=2*(1-np.clip((Y-58)/14,0,1))
    vs=np.stack([X,Y,H],-1).reshape(-1,3).tolist();fs=[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(n-1) for i in range(n-1)]
    def ex(T,p):
        g=T.add('ShaderNodeNewGeometry');s=T.add('ShaderNodeSeparateXYZ',ins={0:g.outputs['Normal']});nz=T.add('ShaderNodeTexNoise',ins={'Vector':T.add('ShaderNodeTexCoord').outputs['Object'],'Scale':.35,'Detail':6}).outputs[0]
        a=T.add('ShaderNodeMath',operation='ADD',ins={0:s.outputs[2],1:T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:nz,1:.45}).outputs[0]}).outputs[0];k=T.add('ShaderNodeMapRange',ins={'Value':a,'From Min':.86,'From Max':.96}).outputs[0]
        x=T.add('ShaderNodeMix',data_type='RGBA');x.inputs[6].default_value=(.05,.055,.075,1);x.inputs[7].default_value=(.8,.87,.97,1);T.l.new(k,x.inputs[0]);T.l.new(x.outputs[2],p.inputs['Base Color']);b=T.add('ShaderNodeBump',ins={'Height':nz,'Strength':.8,'Distance':1.5});T.l.new(b.outputs[0],p.inputs['Normal'])
    o=obj('mountain',pyd(vs,fs),mat('mountain','#ffffff',.9,extra=ex));o['H']=1;return o,(X,Y,H)
def crate(w=.7):
    P=[];t=mat('crate','#8a6238',.8,kind='woodx',col2='#5e3f22',bump=.5);P.append((box(w*.94,w*.94,w*.94,0),TR((0,0,w/2)),mat('timber')))
    for s in(-1,1):
        for k in range(4):P.append((box(w,.04,w/4-.02,.008),TR((0,s*w/2,w*(k+.5)/4)),t));P.append((box(.04,w,w/4-.02,.008),TR((s*w/2,0,w*(k+.5)/4)),t))
        for z in(-1,1):P.append((box(.08,.05,w*1.02,.01),TR((z*w*.44,s*(w/2+.03),w/2)),mat('timber')))
    return merge(P,'crate')
def cannon():
    ir=mat('gun','#3a4248',.38,.85,kind='noise',col2='#23282c',scale=3,bump=.15);wd=mat('crate');br=mat('brass');root=empty('cannon',loc=(0,3.0,0))
    b=empty('barrel',root,(0,0,1.0));prof=[(-1.0,.0),(-1.0,.2),(-.95,.36),(-.7,.4),(-.6,.44),(-.5,.4),(.5,.35),(.55,.4),(.66,.4),(.7,.35),(1.15,.33),(1.25,.42),(1.42,.42),(1.46,.38),(1.46,.3),(1.3,.285),(0,.28),(-.3,0)]
    n=28;vs=[(r*math.cos(2*pi*i/n),y,r*math.sin(2*pi*i/n)) for y,r in prof for i in range(n)];fs=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(prof)-1) for i in range(n)]
    me=pyd(vs,fs);me.set_sharp_from_angle(angle=.6);P=[(me,TR(),ir),(sph(.13,14),TR((0,-1.1,0)),ir)]
    for y in(-.6,.6,1.34):P.append((tube([(.415*math.cos(a),y,.415*math.sin(a)) for a in np.linspace(0,2*pi,28,endpoint=False)],.03,6,True),TR(),br))
    P.append((cyl(.09,1.2,n=12),TR((0,0,0),(0,pi/2,0)),ir));obj('barrelm',merge(P),parent=b);obj('bore',sph(.27,16),mat('black','#000000',1,spec=0,fog=False),b,(0,.1,0))
    Q=[]
    for s in(-1,1):Q.append((box(.16,1.9,.34,.03),TR((s*.52,-.1,.72),(.1,0,0)),wd));Q.append((box(.13,.5,.5,.05),TR((s*.52,0,.9)),wd))
    Q.append((box(1.0,.16,.16,.03),TR((0,-.8,.6)),wd));Q.append((box(1.0,.16,.16,.03),TR((0,.6,.75)),wd));obj('carr',merge(Q),parent=root);W=[]
    wl=[]
    for s in(-1,1):
        w=empty(f'wheel{s}',root,(s*.74,.15,.55));q=[(tube([(0,.5*math.cos(a),.5*math.sin(a)) for a in np.linspace(0,2*pi,28,endpoint=False)],.06,8,True),TR(),wd),(tube([(0,.55*math.cos(a),.55*math.sin(a)) for a in np.linspace(0,2*pi,28,endpoint=False)],.03,6,True),TR(),ir),(cyl(.11,.24,n=14,b=.02),TR((0,0,0),(0,pi/2,0)),br)]
        for k in range(8):q.append((box(.06,.06,.5,.01),TR((0,0,0),(k*pi/4,0,0))@TR((0,0,.25)),wd))
        obj('wh',merge(q),parent=w);wl.append(w)
    return dict(root=root,barrel=b,wheels=wl)
def fort(parent):
    """snow-block wall with battlements; curved round the square's mouth"""
    sn=mat('snowblock','#dfe9f6',.8,kind='snow',bump=.6);P=[];r=random.Random(2);n=17
    for row in range(4):
        for k in range(n+1):
            a=(k+(.5 if row%2 else 0)-n/2)/n*2;x=a*8.2
            if abs(x)<.95 and row>=1:continue
            if row==3 and k%2:continue
            y=6.3-1.9*(x/8.2)**2;P.append((box(.96*r.uniform(.95,1),.72,.43,.09),TR((x,y+r.uniform(-.03,.03),.22+row*.41),(r.uniform(-.03,.03),r.uniform(-.03,.03),math.atan(-1.9*2*x/67)+r.uniform(-.03,.03))),sn))
    return obj('fort',merge(P),parent=parent)
def snowman(army=True):
    sn=mat('snowblock');co=mat('coal','#111114',.6);P=[(sph(.42,30,.92,.08,1),TR((0,0,.36)),sn),(sph(.31,30,.95,.08,2),TR((0,0,.92)),sn),(sph(.23,30,1,.06,3),TR((0,0,1.34)),sn),(cyl(.045,.3,.0,8),TR((0,.34,1.34),(-pi/2,0,0)),mat('carrot','#e0701c',.6))]
    for s in(-1,1):P.append((sph(.035,8),TR((s*.085,.2,1.43)),co));P.append((box(.11,.03,.03,.008),TR((s*.085,.215,1.5),(0,s*.45,0)),co));P.append((tube([(s*.28,0,.98),(s*.55,.05,1.15),(s*.7,.08,1.35)],[.03,.022,.014],6),TR(),mat('timber')));P.append((tube([(s*.55,.05,1.15),(s*.68,-.02,1.17)],.013,5),TR(),mat('timber')))
    for z in(.8,.95,1.08):P.append((sph(.032,8),TR((0,.3-.02*(z-.8),z)),co))
    P.append((cyl(.27,.2,.2,14,.02),TR((0,0,1.56)),mat('bucket','#8d979e',.35,.8)));P.append((tube([(.24*math.cos(a),.24*math.sin(a),1.14) for a in np.linspace(0,2*pi,14,endpoint=False)],.06,7,True),TR(),mat('scred','#b3271f',.9,kind='knit')));return merge(P,'snowman')
def sled():
    w=mat('crate');r=mat('scarletw','#a52a22',.5);P=[]
    for s in(-1,1):P.append((tube([(s*.25,-.6,.06),(s*.25,.45,.06),(s*.25,.66,.14),(s*.25,.74,.28)],.03,6),TR(),r))
    for k in range(4):P.append((box(.14,1.2,.03,.008),TR(((k-1.5)*.155,0,.24)),w))
    for y in(-.4,.35):P.append((box(.6,.07,.05,.01),TR((0,y,.2)),w));P+= [(box(.04,.04,.16,.005),TR((s*.25,y,.12)),w) for s in(-1,1)]
    return merge(P,'sled')
def ground():
    nx,ny=300,330;xs=np.sinh(np.linspace(-2.2,2.2,nx))*(13/np.sinh(2.2))*1.25;ys=-16+np.linspace(0,1,ny)**1.0*66
    # finer near the square
    u=np.linspace(-1,1,ny);ys=3+np.where(u<0,u*20,u*58*(.35+.65*np.abs(u)));xs=np.linspace(-1,1,nx);xs=np.sign(xs)*(np.abs(xs)*.55+np.abs(xs)**3*.45)*26
    X,Y=np.meshgrid(xs,ys);H=height(X,Y);r=np.random.default_rng(4)
    def dent(px,py,yaw,L,W,dp):
        nonlocal H
        c,s=math.cos(yaw),math.sin(yaw);m=(np.abs(X-px)<L*2)&(np.abs(Y-py)<L*2)
        if not m.any():return
        dx,dy=X[m]-px,Y[m]-py;a=(dx*c+dy*s)/W;b=(-dx*s+dy*c)/L;q=(np.abs(a)**3+np.abs(b)**3);H[m]+=-dp*np.exp(-q**2*1.1)+dp*.3*np.exp(-((q-1.9)**2)*1.6)
    for i in range(26): # villagers' tracks
        p=np.array([r.uniform(-6.5,6.5),r.uniform(-9,4)]);a=r.uniform(0,6.28)
        for k in range(18):
            a+=r.normal(0,.16);p=p+.42*np.array([-math.sin(a),math.cos(a)])
            if abs(p[0])>7.3 or p[1]>4.7 or p[1]<-10:break
            s=.13*(-1)**k;dent(p[0]+s*math.cos(a),p[1]+s*math.sin(a),a,.2,.11,.13)
    for x0,x1,yy0,yy1 in((-5.2,-1.5,-9,3.5),(5.5,2.2,-8,3.6)): # sled tracks
        for off in(-.25,.25):
            for v in np.linspace(0,1,70):x=x0+(x1-x0)*smooth(v)+off;y=yy0+(yy1-yy0)*v;dent(x,y,0,.13,.05,.09)
    fs=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)];co=np.stack([X,Y,H],-1).reshape(-1,3)
    o=obj('ground',pyd(co.tolist(),fs),mat('snow'));return dict(o=o,co=co.copy(),X=X.ravel(),Y=Y.ravel())
GP=[(1.15*(-1)**k*1.0,33-2.55*k) for k in range(9)]  # giant footprints marching to the wall
def gprint(G,ks):
    """press giant prints into the ground: ks = depth 0..1 for each print"""
    co=G['co'].copy();X,Y=G['X'],G['Y']
    for (px,py),k in zip(GP,ks):
        if k<=0:continue
        m=(np.abs(X-px)<2.2)&(np.abs(Y-py)<2.6);a=np.abs(X[m]-px)/.72;b=np.abs(Y[m]-py)/1.0;q=(a**4+b**4)**.25;toe=.12*np.cos((X[m]-px)*13)*(Y[m]<py-.5)
        q=q+toe;co[m,2]+=k*(-.42*(1/(1+np.exp((q-1)*16)))+.17*np.exp(-((q-1.22)**2)/.02)*(.6+.8*vnoise(X[m]*5,Y[m]*5)))
    G['o'].data.vertices.foreach_set('co',co.ravel());G['o'].data.update()
def banner(parent,loc,rz,t,w=1.1):
    return None
def sky():
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;T=NT(w.node_tree);bg=T.n['Background'];g=T.add('ShaderNodeTexCoord');s=T.add('ShaderNodeSeparateXYZ',ins={0:g.outputs['Generated']})
    r=T.add('ShaderNodeValToRGB',ins={0:s.outputs[2]});r.name='sky';e=r.color_ramp.elements;e[0].position=.0;e[1].position=.6;e[0].color=(.045,.085,.2,1);e[1].color=(.006,.013,.045,1)
    v=T.add('ShaderNodeTexVoronoi',ins={'Vector':g.outputs['Generated'],'Scale':85});cr=T.add('ShaderNodeSeparateColor',ins={0:v.outputs[1]});a=T.add('ShaderNodeMapRange',ins={'Value':v.outputs[0],'From Min':.09,'From Max':.02}).outputs[0];b=T.add('ShaderNodeMapRange',ins={'Value':cr.outputs[0],'From Min':.6,'From Max':1}).outputs[0]
    lp=T.add('ShaderNodeLightPath');q=T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:a,1:b}).outputs[0];q=T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:q,1:lp.outputs['Is Camera Ray']}).outputs[0];st=T.add('ShaderNodeMath',operation='MULTIPLY',ins={0:q,1:1.6});st.name='stars'
    add=T.add('ShaderNodeMix',data_type='RGBA',blend_type='ADD');add.inputs[0].default_value=1;T.l.new(r.outputs[0],add.inputs[6]);T.l.new(st.outputs[0],add.inputs[7]);T.l.new(add.outputs[2],bg.inputs[0]);bg.inputs[1].default_value=1.5
def build():
    for a in [('crate','#8a6238',.8,0,0,'woodx','#5e3f22',1,.5),('timber','#4a3020',.8,0,0,'wood','#2e1d12',1,.6),('brass','#c79a45',.3,1),('fir','#1f4a2c',.9,0,0,'noise','#0f2b18',6,1),('red','#b3241f',.6)]: mat(*a)
    S={};sky();S['sun']=light('moon','SUN',(0,0,30),3.0,(.46,.64,1),.02);S['ground']=ground();S['mount'],MH=mountain()
    S['moonball']=obj('moonball',sph(7,40),mat('moonm','#dfe9ff',1,emit=3.2,kind='noise',col2='#a9bbdc',scale=.25,bump=0,fog=False),None,(-46,235,112))
    S['houses']=[house(i,*h) for i,h in enumerate(HOUSES)];S['lamps']=[lamp(i,*p) for i,p in enumerate(LAMPS)]
    con=[conifer(i) for i in range(4)];X,Y,H=MH;r=np.random.default_rng(1);S['forest']=[]
    for i in range(620):
        j,k=r.integers(2,95),r.integers(2,148);x,y,z=X[j,k],Y[j,k],H[j,k]
        if z>42 or abs(x)>120 :continue
        o=obj(f'pine{i}',con[i%4],None,None,(x+r.uniform(-1,1),y,z-.4),(0,0,r.random()*6),r.uniform(1.1,2.2));S['forest'].append(o)
    for i in range(46): # trees round the village
        s=-1 if i%2 else 1;x=s*r.uniform(14.5,24);y=r.uniform(-18,56);obj(f'vt{i}',con[i%4],None,None,(x,y,float(height(x,y))-.2),(0,0,i),r.uniform(1.1,1.9))
    for i in range(16):x=-22+i*3;obj(f'bt{i}',con[i%4],None,None,(x,-19-2*r.random(),0),(0,0,i),r.uniform(1.3,2))
    T=S['tree']=empty('tree',loc=(-4.7,-1.6,-.1));xmastree(T);S['treelight']=light('treel','POINT',(-3.4,-.3,1.6),45,(1,.6,.35),.8)
    S['cannon']=cannon();S['fort']=fort(None);S['fortcap']=[]
    for k in range(9):
        x=(k-4)*1.93
        if abs(x)<.9:continue
    pc=[('#b3241f','#e8c35a'),('#2f6f4e','#e9e2d0'),('#3a5fa8','#e8c35a'),('#7d3b8c','#f0e3c8'),('#d08a2c','#b3241f')];S['presents']=[]
    spots=[(-3.5,-.2,.6,.5,.45),(-2.9,-.9,.45,.45,.6),(-3.9,.35,.8,.55,.3),(-5.6,.2,.55,.5,.5),(-3.3,-1.9,.5,.7,.35),(-6.2,-.4,.5,.4,.4),(-4.6,.45,.4,.4,.35),(-2.7,-1.6,.35,.35,.3)]
    for i,(x,y,a,b,c) in enumerate(spots):p=obj(f'present{i}',present(a,b,c,*pc[i%5],i,i%2==0),None,None,(x,y,float(height(x,y))-.03),(0,0,i*.7));S['presents'].append(p)
    S['hero']=obj('heropresent',present(.62,.62,.52,'#e0528f','#ffe27a',9),None,None,(3.3,4.0,.05),(0,0,.3))   # Cindy's
    crt=crate()
    for x,y,z,rz in((-2.2,2.4,0,.2),(-2.9,2.2,0,-.3),(-2.5,2.3,.68,.5),(5.0,2.9,0,.3),(2.4,1.6,0,.1),(6.2,2.6,0,.6),(-6.6,3.0,0,.2)):obj('crate',crt,None,None,(x,y,z+float(height(x,y))-.03),(0,0,rz))
    b=sph(.15,16,1,.05);sb=mat('snowblock');pile=[]
    for cx,cy in((2.2,4.6),(-3.75,4.1),(5.5,3.9)):
        for lay,n in enumerate((4,3,2,1)):
            for i in range(n):
                for j in range(n):pile.append((b,TR((cx+(i-n/2+.5)*.27,cy+(j-n/2+.5)*.27,.14+lay*.21+float(height(cx,cy)))),sb))
    S['pile']=obj('pile',merge(pile));sm=snowman();S['snowmen']=[]
    for i,(x,y) in enumerate(((-5.2,7.9),(5.0,8.2),(-2.6,9.2),(2.8,9.4))):S['snowmen'].append(obj(f'sman{i}',sm,None,None,(x,y,float(height(x,y))-.05),(0,0,(.2,-.2,.1,-.1)[i])))
    S['smmesh']=sm;S['sledm']=sled();obj('sled',S['sledm'],None,None,(6.3,.9,float(height(6.3,.9))),(0,0,.7));obj('sled2',S['sledm'],None,None,(-7.2,2.0,.75),(1.15,0,-pi/2))
    S['cakem']=fruitcake();P=[];tb=mat('crate')  # wrapping table
    P.append((box(2.2,.95,.09,.02),TR((0,0,.82)),tb));P+=[(box(.1,.1,.8,.02),TR((x,y,.4)),tb) for x in(-.95,.95) for y in(-.36,.36)];P.append((box(1.5,1.02,.02,.005),TR((-.1,0,.875)),mat('cloth','#a9362e',.9,kind='plaid',col2='#ead9bd',scale=2)))
    # mess on the mountaintop, far away from the town
    PK=S['peak']=empty('peak',loc=(300,0,0));n=70;xs=np.linspace(-26,26,n);X,Y=np.meshgrid(xs,xs);d=np.hypot(X,Y);Z=-.9*np.clip(d-7,0,99)**1.15+1.1*(fbm(X*.35+30,Y*.35,4)-.45);obj('pk',pyd(np.stack([X,Y,Z],-1).reshape(-1,3).tolist(),[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(n-1) for i in range(n-1)]),mat('snow'),PK)
    for k in range(9):a=k*.75+.3;rr=6.4+1.3*(k%3);obj('rock',sph(1.2+.5*(k%3),30,1.3,.5,k),mat('rocky','#4a4c56',.95,kind='noise',col2='#2e3038',scale=1.5,bump=1),PK,(rr*math.cos(a),rr*math.sin(a),-.5));obj('rs',sph(1.1+.45*(k%3),30,.5,.3,k+20),mat('snow'),PK,(rr*math.cos(a),rr*math.sin(a),.75+.3*(k%3)))
    for k,(x,y,q) in enumerate(((-4.4,-3.2,1.3),(4.9,-2.8,1.6),(6.3,-4.4,1.9),(-6.2,-4.6,2.0))):obj('pp',con[k%4],None,PK,(x,y,-.4),(0,0,k),q)
    dm=mat('door9','#b5452c',.55,kind='wood',col2='#7c2a18',bump=.4);obj('kdoor',merge([(box(1.15,.12,2.2,.03),TR((0,0,1.1)),dm)]+[(box(.75,.05,.6,.03),TR((0,.07,z)),dm) for z in(.65,1.6)]+[(tube([(.24*math.cos(a),.14,1.62+.24*math.sin(a)) for a in np.linspace(0,2*pi,14,endpoint=False)],.075,7,True),TR(),mat('fir'))]),None,PK,(-3.5,.6,-.05),(.28,0,-.35),1.15)
    tn=mat('tin','#b9c0c6',.25,.9);obj('tins',merge([(cyl(.27,.05,.31,18),TR((3.0+.05*math.sin(k*3),1.9+.05*math.cos(k*5),.08+.06*k),(.05*math.sin(k),.05*math.cos(k*2),0)),tn) for k in range(9)]+[(cyl(.27,.05,.31,18),TR((2.2,2.6,.1),(.2,.3,0)),tn)]),None,PK)
    for k,(x,y) in enumerate(((3.6,.4),(4.2,.9),(-2.6,1.9))):obj('pg',present(.6,.6,.5,*[('#2f6f4e','#e9e2d0'),('#3a5fa8','#e8c35a'),('#b3241f','#e8c35a')][k],k),None,PK,(x,y,-.05),(0,0,k))
    S['table']=obj('table',merge(P),None,None,(2.6,-5.4,float(height(2.6,-5.4))+.02))
    S['tcakes']=[obj('tcake',S['cakem'],None,S['table'],(x,y,.89)) for x,y in((.55,.2),(.82,-.12),(.35,-.2),(.8,.28))];S['tpres']=[obj('tp',present(.42,.42,.3,*pc[k],k),None,S['table'],(x,y,.88),(0,0,k)) for k,(x,y) in enumerate(((-.85,.15),(-.55,.28)))]
    rl=[(cyl(.06,.5,n=12),TR((0,0,0),(0,pi/2,.3)),mat('red'))];obj('roll',merge(rl),None,S['table'],(-.75,-.3,.94))
    fl=mat('flag','#b3241f',.8,kind='fabric');S['flags']=[]
    for x in(-7.1,7.1):
        r0=empty('flagp',loc=(x,4.3,0));obj('pole',cyl(.045,3.9,n=8),mat('timber'),r0,(0,0,1.9));g=12;me=pyd([(i/g*1.2,0,-j/8*.75) for j in range(9) for i in range(g+1)],[(j*(g+1)+i,j*(g+1)+i+1,(j+1)*(g+1)+i+1,(j+1)*(g+1)+i) for j in range(8) for i in range(g)]);S['flags'].append(obj('flag',me,fl,r0,(0,0,3.75)))
    # string lights across the square
    for a,b in(((-7.9,-4,3.6),(7.4,-5.5,3.6)),((-7.9,-9,3.4),(7.4,-9,3.3))):
        A,B=V(a),V(b);bulbs(None,[A.lerp(B,u)+V((0,0,-1.0*4*u*(1-u))) for u in np.linspace(0,1,13)],60,1,.06,0)
    S['winl']=[]
    for i in(0,1,2,3,4,5,8,9,10): # window glow on the snow
        X0,Y0,R,w,d,h,s=HOUSES[i];n=V((-math.sin(R),math.cos(R),0));p=V((X0,Y0,1.7))+n*(d/2+.9);l=light(f'win{i}','AREA',p,19,(1,.66,.36),1.6,p+n*2+V((0,0,-1.2)));S['winl'].append(l)
    return S
def flagwave(S,t):
    for q,o in enumerate(S['flags']):
        g=12;co=[]
        for j in range(9):
            for i in range(g+1):u=i/g;co+=[u*1.15,.16*u*math.sin(7*u-6*t+q)+.05*u*math.sin(13*u-9*t),-j/8*.75-.12*u*u]
        o.data.vertices.foreach_set('co',co);o.data.update()
