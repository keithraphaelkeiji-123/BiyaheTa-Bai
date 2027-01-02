from lib import *
from PIL import Image,ImageDraw,ImageFilter
# ---------------- faces: drawn fresh for every frame
NEU=dict(eo=1,eo2=None,px=0,py=0,ps=1,bh=0,ba=0,br=0,mw=1,mo=0,ms=.15,teeth=0,blush=.35,bags=0,sweat=0,es=1)
EX={k:{**NEU,**v} for k,v in dict(neutral={},
 stern=dict(eo=.72,ba=.55,bh=-.35,ms=-.25,mw=.8),proud=dict(eo=.8,ba=.15,bh=.25,ms=.55,mw=1.1),scared=dict(eo=1.25,ps=.6,ba=-.6,bh=.6,ms=-.45,mw=.9,mo=.16,teeth=1,sweat=1),
 scream=dict(eo=1.3,ps=.5,ba=-.35,bh=.9,ms=-.1,mw=1.25,mo=1,teeth=.6),yell=dict(eo=.85,ba=.8,bh=-.3,mw=1.2,mo=.75,ms=.05,teeth=.6),tired=dict(eo=.42,ba=-.35,bh=.1,ms=-.2,mw=.7,bags=1,py=-.1),
 shock=dict(eo=1.35,ps=.55,bh=1,ba=-.2,mw=.55,mo=.55,ms=0),puzzled=dict(eo=.95,bh=.2,br=.7,ba=.1,ms=-.3,mw=.6),sad=dict(eo=.85,ba=-.8,bh=.2,ms=-.6,mw=.8,py=-.15),
 smile=dict(ms=.8,mw=1.1,bh=.3),joy=dict(eo=.9,ms=1,mw=1.35,mo=.5,bh=.6,teeth=.8,blush=.7),grit=dict(eo=.8,ba=.9,bh=-.4,mw=1.1,mo=.22,ms=-.1,teeth=1),deadpan=dict(eo=.55,ms=0,mw=.75,bh=-.1,bags=.4),
 sleepy=dict(eo=.3,eo2=.5,ms=-.05,mw=.5,bh=.3,ba=-.2,bags=.3),curious=dict(eo=1.15,bh=.55,ms=.1,mw=.6,ps=1.15),aww=dict(eo=1.1,ps=1.3,ba=-.45,bh=.4,ms=.45,mw=.8,blush=.8),bite=dict(eo=.12,ba=.7,bh=-.2,mw=1.25,mo=.4,teeth=1,ms=-.1,sweat=1)).items()}
def mixx(a,b,k):
    a={**a,'eo2':a['eo'] if a['eo2'] is None else a['eo2']};b={**b,'eo2':b['eo'] if b['eo2'] is None else b['eo2']};return{q:a[q]+(b[q]-a[q])*k for q in a}
N=512
def drawface(x,skin,iris,brow,lash=False,freck=False,old=False,kid=False):
    S=N*2;im=Image.new('RGBA',(S,S),(*skin,0));d=ImageDraw.Draw(im);P=lambda u,v:(u*S,(1-v)*S)
    dk=(28,18,20,255);sh=tuple(int(c*.72) for c in skin);R=.112*(1.12 if kid else 1)*x['es'];ey=.535;ex=.205
    if x['blush']>0:
        b=Image.new('RGBA',(S,S),(225,95,85,0));bd=ImageDraw.Draw(b)
        for s in(-1,1):cx,cy=P(.5+s*.30,.37);bd.ellipse((cx-95,cy-55,cx+95,cy+55),fill=(225,95,85,int(150*min(1,x['blush']))))
        im=Image.alpha_composite(im,b.filter(ImageFilter.GaussianBlur(34)));d=ImageDraw.Draw(im)
    eo2=x['eo'] if x['eo2'] is None else x['eo2']
    for s,eo in((-1,x['eo']),(1,eo2)):
        cx,cy=P(.5+s*ex,ey);w=R*S*.92;h=R*S*1.12
        if x['bags']>0:
            for q in(0,16):d.arc((cx-w*.95,cy+h*.2+q,cx+w*.95,cy+h*1.25+q),25,155,fill=(*[int(c*.62) for c in skin],int(230*min(1,x['bags']))),width=9)
        if eo<.1:
            d.arc((cx-w,cy-h*.5,cx+w,cy+h*.5),15,165,fill=dk,width=15);continue
        e=Image.new('RGBA',(S,S),(0,0,0,0));ed=ImageDraw.Draw(e);hh=h*min(1.22,max(1,eo));ed.ellipse((cx-w,cy-hh,cx+w,cy+hh),fill=(250,250,248,255))
        pr=R*S*.56*x['ps'];qx=cx+x['px']*w*.55;qy=cy-x['py']*h*.55;ir=max(pr*1.28,R*S*.5);ed.ellipse((qx-ir,qy-ir*1.08,qx+ir,qy+ir*1.08),fill=(*iris,255),outline=tuple(int(c*.45) for c in iris)+(255,),width=7);ed.ellipse((qx-pr*.78,qy-pr*.84,qx+pr*.78,qy+pr*.84),fill=dk)
        g=pr*.34+8;ed.ellipse((qx+pr*.2-g,qy-pr*.45-g,qx+pr*.2+g,qy-pr*.45+g),fill=(255,255,255,255));g*=.45;ed.ellipse((qx-pr*.45-g,qy+pr*.4-g,qx-pr*.45+g,qy+pr*.4+g),fill=(255,255,255,210))
        sd=Image.new('RGBA',(S,S),(0,0,0,0));ImageDraw.Draw(sd).ellipse((cx-w,cy-hh*1.5,cx+w,cy-hh*.45),fill=(40,40,80,70));e=Image.alpha_composite(e,sd.filter(ImageFilter.GaussianBlur(9)))
        m=Image.new('L',(S,S),0);md=ImageDraw.Draw(m);md.ellipse((cx-w,cy-hh,cx+w,cy+hh),fill=255);lid=cy-hh+(1-min(1,eo))*2*hh*.92;tl=x['ba']*s*-.0
        ld=Image.new('L',(S,S),0);tilt=x['ba']*.22*h*(1 if eo<1.1 else 0);ImageDraw.Draw(ld).polygon([(cx-w*1.1,0),(cx+w*1.1,0),(cx+w*1.1,lid-(tilt if s>0 else -tilt)),(cx-w*1.1,lid+(tilt if s>0 else -tilt))],fill=255)
        skl=Image.new('RGBA',(S,S),(*[int(c*.86) for c in skin],255));e=Image.composite(skl,e,ld);im.paste(e,(0,0),m);d=ImageDraw.Draw(im)
        d.ellipse((cx-w,cy-hh,cx+w,cy+hh),outline=dk,width=8)
        if eo<1.05 or x['ba']>.2:y0=max(cy-hh*.98,lid);hw=w*math.sqrt(max(0,1-((y0-cy)/hh)**2));d.line((cx-hw,y0+(tilt if s>0 else -tilt)*hw/w,cx+hw,y0-(tilt if s>0 else -tilt)*hw/w),fill=dk,width=17)
        else:d.arc((cx-w,cy-hh,cx+w,cy+hh),200,340,fill=dk,width=17)
        if lash:
            for k in(0,1,2):a=math.radians(20+k*20);d.line((cx+s*w*math.cos(a)*.98,cy-hh*math.sin(a)*.98,cx+s*w*math.cos(a)*1.25,cy-hh*math.sin(a)*1.22),fill=dk,width=9)
    for s in(-1,1): # brows
        by=.725+.055*x['bh']+(.06*x['br'] if s>0 else 0);a=x['ba']*.5;L=.098;c0=(.5+s*(ex-.0),by);pts=[]
        for u in np.linspace(-1,1,9):yy=by+(u*s*s*a*.075 if True else 0)+.016*(1-u*u);pts.append((c0[0]+s*u*L,by+u*a*.085+.018*(1-u*u),.027*(1-.5*max(0,u))))
        poly=[P(p[0],p[1]+p[2]) for p in pts]+[P(p[0],p[1]-p[2]) for p in pts[::-1]];d.polygon(poly,fill=(*brow,255))
    cx,cy=P(.5,.43);d.arc((cx-34,cy-34,cx+34,cy+26),25,155,fill=(*sh,255),width=11) # nose
    # mouth
    w=.125*x['mw'];my=.262;n=24;up=[];lo=[]
    for i in range(n+1):
        u=i/n*2-1;c=x['ms']*.05*(u*u-.4);k=(1-abs(u)**2.6)**.6 if abs(u)<1 else 0;up.append(P(.5+u*w,my+c+x['mo']*.045*k));lo.append(P(.5+u*w,my+c-x['mo']*.13*k))
    if x['mo']>.06:
        m=Image.new('L',(S,S),0);ImageDraw.Draw(m).polygon(up+lo[::-1],fill=255);q=Image.new('RGBA',(S,S),(72,14,20,255));qd=ImageDraw.Draw(q);cx,cy=P(.5,my-x['mo']*.13);qd.ellipse((cx-w*S*.62,cy-.035*S-x['mo']*30,cx+w*S*.62,cy+90),fill=(214,92,96,255))
        if x['teeth']>0:
            th=max(.022,x['teeth']*(.03 if x['mo']>.45 else .2*x['mo']));tp=[(a,b+th*S) for a,b in up];qd.polygon(up+tp[::-1],fill=(250,247,238,255))
            if x['mo']<.45:
                qd.polygon(lo+[(a,b-th*S*.8) for a,b in lo][::-1],fill=(250,247,238,255))
                for i in range(2,n,4):qd.line((*up[i],*lo[i]),fill=(190,180,175,255),width=5)
                qd.line(list(zip([(a[0]+b[0])/2 for a,b in zip(up,lo)],[(a[1]+b[1])/2 for a,b in zip(up,lo)])),fill=(150,135,130,255),width=6)
        im.paste(q,(0,0),m);d=ImageDraw.Draw(im);d.line(up+lo[::-1]+up[:1],fill=dk,width=12,joint='curve')
    else:d.line(up,fill=dk,width=15,joint='curve')
    for p in(up[0],up[-1]):d.ellipse((p[0]-9,p[1]-9,p[0]+9,p[1]+9),fill=dk)
    if freck:
        for s in(-1,1):
            for a,b in((.24,.41),(.29,.43),(.34,.405),(.27,.375),(.32,.37)):cx,cy=P(.5+s*a,b);d.ellipse((cx-7,cy-7,cx+7,cy+7),fill=(190,110,70,230))
    if old:
        for s in(-1,1):
            cx,cy=P(.5+s*.235,.3);d.arc((cx-60,cy-90,cx+60,cy+80),300 if s<0 else 120,60 if s<0 else 240,fill=(*sh,255),width=8)
            for q in(0,1):cx,cy=P(.5+s*.345,.53-.04*q);d.line((cx,cy,cx+s*34,cy+(-14 if q==0 else 12)),fill=(*sh,255),width=7)
    if x['sweat']>.3:
        cx,cy=P(.845,.72);d.polygon([(cx,cy-46),(cx-22,cy+4),(cx+22,cy+4)],fill=(150,205,245,255));d.ellipse((cx-24,cy-16,cx+24,cy+32),fill=(150,205,245,255))
    return im.resize((N,N),Image.LANCZOS)
def headmat(name,skin,w,h):
    img=bpy.data.images.new('face_'+name,N,N,alpha=True)
    def ex(T,p):
        sx=T.add('ShaderNodeSeparateXYZ',ins={0:T.add('ShaderNodeTexCoord').outputs['Object']});M=lambda op,a,b:T.add('ShaderNodeMath',operation=op,ins={0:a,1:b}).outputs[0]
        uv=T.add('ShaderNodeCombineXYZ',ins={0:M('ADD',M('DIVIDE',sx.outputs[0],-w),.5),1:M('ADD',M('DIVIDE',sx.outputs[2],h),.5)}).outputs[0];t=T.add('ShaderNodeTexImage',ins={'Vector':uv},image=img,extension='CLIP');t.name='face'
        x=T.add('ShaderNodeMix',data_type='RGBA');x.inputs[6].default_value=hex_(skin);T.l.new(t.outputs[0],x.inputs[7]);T.l.new(M('MULTIPLY',t.outputs[1],M('GREATER_THAN',sx.outputs[1],0)),x.inputs[0]);T.l.new(x.outputs[2],p.inputs['Base Color']);p.inputs['Subsurface Weight'].default_value=0
    return mat('head_'+name,skin,.55,extra=ex),img
# ---------------- skeleton
UA,LA,TH,SN=.40,.40,.42,.44;HIP=.98;SHZ=.78;SHX=.50
def ik(a,b,l1,l2,pole):
    d=b-a;L=min(d.length,(l1+l2)*.999);L=max(L,abs(l1-l2)+.02);u=d.normalized() if d.length>1e-6 else V((0,0,-1));p=pole-u*pole.dot(u);p=p.normalized() if p.length>1e-5 else V((1,0,0));ca=(l1*l1+L*L-l2*l2)/(2*l1*L);ca=max(-1,min(1,ca));return a+u*l1*ca+p*l1*math.sqrt(1-ca*ca),a+u*L
def bone(a,b,fwd):
    """matrix with -Z along a->b and Y towards fwd"""
    z=(a-b).normalized();x=fwd.cross(z);x=x.normalized() if x.length>1e-4 else V((1,0,0));y=z.cross(x);m=Matrix((x,y,z)).transposed().to_4x4();m.translation=a;return m
class Char:
    def __init__(s,name,sc=1,skin='#e8b48c',iris=(70,45,30),brow=(50,32,22),headk=1.0,coat=None,pants='#39415a',boot='#4a3122',mitt='#b3382d',arm=None,lash=False,freck=False,old=False,girth=1,legw=.36,build=None,coatkind='puff',coat2=None):
        s.name=name;s.sc=sc;s.headk=headk;s.root=empty(name);s.face=dict(skin=tuple(int(skin[i:i+2],16) for i in(1,3,5)),iris=iris,brow=brow,lash=lash,freck=freck,old=old,kid=headk>1.12)
        r=s.root;p={};s.p=p
        for k in('torso','head','uaL','uaR','laL','laR','thL','thR','shL','shR','ftL','ftR','haL','haR'):p[k]=empty(f'{name}.{k}',r)
        cm=mat('coat_'+name,coat,.75,kind=coatkind,col2=coat2,scale=1.6 if coatkind=='puff' else 1,bump=.6);am=cm if arm is None else mat('arm_'+name,arm,.75,kind='knit');pm=mat('pants_'+name,pants,.85,kind='fabric');bm=mat('boot_'+name,boot,.6,kind='noise',scale=2);mm=mat('mitt_'+name,mitt,.9,kind='knit',scale=1.3);s.cm,s.mm=cm,mm
        W=.84*girth;s.W=W;obj('t',box(W,.52*girth,.98,.11,4,.93,.40),cm,p['torso']);obj('hem',box(W*1.06,.57*girth,.24,.07,4,.95,-.07),cm,p['torso'])
        sk=mat('skin_'+name,skin,.55);obj('neck',cyl(.15,.2,n=14),sk,p['torso'],(0,0,.95))
        for q,S in((-1,'L'),(1,'R')):
            obj('ua',box(.33*min(1.1,girth),.35,UA+.16,.09,4,1,-UA/2+.03),am,p['ua'+S]);obj('la',box(.31*min(1.1,girth),.33,LA+.06,.08,4,1,-LA/2+.02),am,p['la'+S]);obj('cuff',box(.35*min(1.1,girth),.37,.1,.04,3,1,-LA+.04),mm,p['la'+S])
            ha=[(box(.28,.31,.27,.1,4),TR((0,0,-.14)),mm),(box(.12,.13,.2,.05,3),TR((-q*.17,.06,-.1),(0,q*.5,0)),mm)];obj('ha',merge(ha),None,p['ha'+S])
            obj('th',box(legw,legw+.03,TH+.16,.08,4,1,-TH/2+.02),pm,p['th'+S]);obj('sh',box(legw-.02,legw+.01,SN+.05,.07,4,1,-SN/2+.02),pm,p['sh'+S])
            ft=[(box(legw+.04,.56,.2,.08,4),TR((0,.08,-.04)),bm),(box(legw+.05,.4,.2,.07,4),TR((0,0,.1)),bm),(box(legw+.08,.44,.08,.035,3),TR((0,0,.2)),mat('fur','#d8cbb5',1,kind='noise',scale=6,bump=1))];obj('ft',merge(ft),None,p['ft'+S])
        hw,hd,hh=.76,.70,.74;s.hm,s.img=headmat(name,skin,hw,hh);hg=empty('hg',p['head']);hg.scale=(headk,)*3;s.hg=hg;obj('head',supell(hw,hd,hh,3.6,6),s.hm,hg,(0,0,.37));s.sw=[]
        if build:build(s)
        s.last=None;s.lastE=None;s.hide(True)
    def hide(s,h):
        s.hidden=h
        for o in s.root.children_recursive:o.hide_render=h
    def scarf(s,col,col2=None,tail=True):
        m=mat('scarf_'+s.name,col,.95,kind='stripe' if col2 else 'knit',col2=col2,scale=2.5);t=s.p['torso'];pts=[((.30+.03*math.sin(3*a))*math.cos(a),(.26+.03*math.sin(2*a))*math.sin(a),.92+.03*math.sin(a*2)) for a in np.linspace(0,2*pi,24,endpoint=False)];obj('sc',tube(pts,.1,9,True),m,t)
        if tail:
            a=empty('tail',t,(.17,.27,.88));b=empty('tail2',a,(0,.02,-.30));obj('t1',box(.2,.07,.36,.03,3,1,-.15),m,a);obj('t2',box(.21,.07,.32,.03,3,1,-.13),m,b);s.sw+=[(a,.10,0),(b,.22,.5)]
    def pose(s,t,x=0,y=0,z=None,yaw=0,lean=0,side=0,twist=0,drop=0,hx=0,hy=0,head=(0,0,0),hl=None,hr=None,fl=(0,0,0),fr=(0,0,0),ex='neutral',ex2=None,k=0,look=(0,0),talk=None,blink=True,idle=1,wind=0,hrot=(0,0),fyl=0,fyr=0,seed=None,px=None,wl=None,wr=None,**fx):
        import town
        if s.hidden:s.hide(False)
        sd=seed if seed is not None else sum(map(ord,s.name))*.37;sc=s.sc
        gz=float(town.height(x,y))-.035 if z is None else z
        R=Matrix.Translation((x,y,gz))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(sc,4);br=math.sin(t*2.1+sd)*idle
        drop=drop+.012*(1+br);hip=V((hx+.018*idle*math.sin(t*.9+sd),hy,HIP-drop))
        To=Matrix.Translation(hip)@Euler((-lean-.012*br,side+.015*idle*math.sin(t*.9+sd),-twist),'XYZ').to_matrix().to_4x4();s.p['torso'].matrix_basis=To;s.root.matrix_world=R
        hyaw,hpit,hrol=head;hyaw+=.05*idle*wob(t*.5,sd);hpit+=.03*idle*wob(t*.6,sd+2)
        He=To@Matrix.Translation((0,0,.93))@Euler((hpit+lean*.55,hrol,-hyaw+twist*.4),'ZXY' if 0 else 'XYZ').to_matrix().to_4x4();s.p['head'].matrix_basis=He
        for q,S,h in((-1,'L',hl),(1,'R',hr)):
            sh=To@V((q*(s.W/2+.10),0,SHZ))
            if h is None:h=(q*.64,.10+.02*br,-.74)
            tg=To@V((h[0],h[1],SHZ+h[2]));ww=wl if q<0 else wr;tg=tg if ww is None else R.inverted()@V(ww);pole=(To.to_3x3()@V((q*.55,-.5,-.55)));e,w=ik(sh,tg,UA,LA,pole);f=To.to_3x3()@V((0,1,.15));s.p['ua'+S].matrix_basis=bone(sh,e,f);m=bone(e,w,f);s.p['la'+S].matrix_basis=m;m=m.copy();m.translation=w;m=m@Euler((hrot[0 if q<0 else 1],0,0)).to_matrix().to_4x4();s.p['ha'+S].matrix_basis=m
        for q,S,f,fy in((-1,'L',fl,fyl),(1,'R',fr,fyr)):
            a=hip+V((q*.205,0,-.02));an=V((q*.215+f[0],f[1],.14+f[2]));e,w=ik(a,an,TH,SN,V((q*.12,1,0)));ff=V((0,1,0));s.p['th'+S].matrix_basis=bone(a,e,ff);s.p['sh'+S].matrix_basis=bone(e,w,ff);s.p['ft'+S].matrix_basis=Matrix.Translation(w)@Euler((fy,0,-q*.12)).to_matrix().to_4x4()
        for o,am,ph in s.sw:o.rotation_euler=(am*(.5*wob(t*1.6,sd+ph)+.3)+lean*.6+wind*.9,am*.7*wob(t*1.3,sd+ph+3),0)
        # face
        X=EX[ex] if isinstance(ex,str) else ex
        if ex2:X=mixx(X,EX[ex2],smooth(k))
        X=dict(X);X.update(fx);X['px']=look[0]+.06*wob(t*.8,sd);X['py']=X['py']+look[1]
        if blink:
            bt=(t+sd)%3.1
            if bt<.17:c=abs(bt-.085)/.085;X['eo']*=max(.02,c);X['eo2']=None if X['eo2'] is None else X['eo2']*c
        if talk is not None:X['mo']=max(X['mo']*.25,talk*.72);X['mw']=X['mw']*(1-.22*math.sin(t*23+sd)*min(1,talk*2));X['teeth']=max(X['teeth'],.5)
        key=tuple(None if v is None else round(v,2) for v in X.values())
        if key!=s.lastE:
            s.lastE=key;a=np.asarray(drawface(X,**s.face),np.float32)[::-1,:]/255;im=bpy.data.images.new('f',N,N,alpha=True);im.pixels.foreach_set(a.ravel());im.update();n=s.hm.node_tree.nodes['face'];o=n.image;n.image=im;bpy.data.images.remove(o)
        return R
def walk(t,speed=1,stride=.36,lift=.13,ph=0):
    """planted-feet walk in place: returns fl, fr, drop, side. Root must move at 2*stride*speed*scale per second"""
    def f(p):
        p%=1
        if p<.5:return(0,stride*(1-4*p)*.5*2*.5,0)
        q=(p-.5)*2;return(0,stride*(-.5+smooth(q))*1.0,lift*math.sin(pi*q))
    a=t*speed+ph;return dict(fl=f(a),fr=f(a+.5),drop=.03+.025*math.cos(4*pi*a),side=.05*math.sin(2*pi*a))
# ---------------- outfits
def hairblob(s,pts,col,name='hair'):
    m=mat('hair_'+s.name,col,.5,kind='wood',col2=None,scale=3,bump=.5);P=[(box(.74,.20,.56,.09,4),TR((0,-.31,.42)),m)]+[(sph(r,18,z,.12,i),TR(p),m) for i,(p,r,z) in enumerate(pts)];obj(name,merge(P),None,s.hg)
def beanie(s,col,cuff=None,pom=True):
    m=mat('hat_'+s.name,col,.95,kind='knit',scale=1.4);c=mat('cuffh_'+s.name,cuff or col,.95,kind='knit',scale=2);h=supell(.84,.78,.62,3.2,3);P=[(h,TR((0,-.01,.62)),m),(tube([(.415*math.cos(a)*1.0,.385*math.sin(a)-.01,.575) for a in np.linspace(0,2*pi,30,endpoint=False)],.075,8,True),TR(),c)]
    if pom:P.append((sph(.15,18,1,.35,4),TR((0,0,1.0)),c))
    P.append((sph(.16,12,.3,.3,5),TR((.1,-.1,.935)),mat('snow')));obj('hat',merge(P),None,s.hg)
def buttons(s,col,n=3,y=.265):
    for i in range(n):obj('b',sph(.035,10,1),mat('btn_'+s.name,col,.3),s.p['torso'],(0,y*1.0,.68-.24*i))
def b_kid(s):
    s.scarf('#e0a52c');hairblob(s,[((-.3,.16,.60),.13,1),((.28,.19,.61),.14,.9),((0,.27,.66),.15,.7),((-.15,.25,.64),.13,.8),((-.34,-.12,.42),.14,1.4),((.34,-.12,.42),.14,1.4),((0,-.27,.42),.27,1.2)],'#191419')
    ir=mat('pot','#6e7b82',.32,.85,kind='noise',col2='#4b565c',scale=3,bump=.15);prof=[(.46,.60),(.44,.60),(.43,.84),(.38,.94),(0,.96)];n=30;vs=[(r*math.cos(2*pi*i/n),r*.94*math.sin(2*pi*i/n),z) for r,z in prof for i in range(n)];fs=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(4) for i in range(n)]
    P=[(pyd(vs,fs),TR(),ir),(tube([(.455*math.cos(a),.43*math.sin(a),.60) for a in np.linspace(0,2*pi,30,endpoint=False)],.024,6,True),TR(),ir),(box(.5,.1,.045,.02),TR((-.68,0,.80),(0,.1,0)),mat('crate')),(sph(.19,12,.3,.3,5),TR((.1,-.05,.955)),mat('snow'))]
    st=mat('strap','#5b3a22',.7);P.append((tube([(.45*math.cos(a),.425*math.sin(a),.66) for a in np.linspace(0,2*pi,30,endpoint=False)],.02,5,True),TR(),st))
    for q in(-1,1):P.append((cyl(.11,.09,n=16,b=.015),TR((q*.14,.42,.70),(pi/2-.15,0,0)),mat('brass')));P.append((cyl(.08,.1,n=16),TR((q*.14,.425,.70),(pi/2-.15,0,0)),mat('lens','#3f88b0',.05)))
    obj('pot',merge(P),None,s.hg);obj('strapb',box(.1,.56,1.05,.03,2,1,.4),st,s.p['torso'],(0,0,0),(0,.62,0),(.9,1,.9));buttons(s,'#e6c35c')
def b_cindy(s):
    hc='#191419';hairblob(s,[((0,-.10,.62),.38,.62),((-.31,.10,.60),.15,1),((.31,.10,.60),.15,1),((-.12,.26,.66),.14,.7),((.13,.26,.66),.15,.7),((0,-.27,.38),.24,1.1)],hc);m=mat('hair_'+s.name)
    for q in(-1,1):
        a=empty('braid',s.hg,(q*.37,-.05,.46));P=[(sph(.10-.01*k,14,1,.1,k),TR((q*(.05+.035*k),.02*k,-.13*k)),m) for k in range(4)]+[(sph(.05,10),TR((q*.19,.07,-.50)),mat('red'))];obj('br',merge(P),None,a);s.sw.append((a,.12,q))
    bl=mat('blanket','#2f7a5a',.95,kind='plaid',col2='#e2c27a',scale=2.2);n=26;vs=[];fs=[];J=12
    for j in range(J+1):
        v=j/J
        for i in range(n+1):a=-.15*pi+(1.3*pi)*i/n;r=.50+.20*v+.035*math.sin(i*1.35+2*v)*v;vs.append((r*math.cos(a)*1.02,-r*math.sin(a)*.78,.98-.05*math.sin(pi*i/n)-1.35*v))
    fs=[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(J) for i in range(n)];o=obj('cape',pyd(vs,fs),bl,s.p['torso']);o.modifiers.new('s','SOLIDIFY').thickness=.045
    fx=mat('plush','#c9742e',1,kind='noise',scale=8,bump=.8);cr=mat('plushw','#eadbc4',1);P=[(sph(.13,14,1.15),TR((0,0,0)),fx),(sph(.11,14),TR((0,.03,.2)),fx),(cyl(.05,.1,.015,8),TR((0,.14,.19),(-pi/2,0,0)),cr),(sph(.018,8),TR((0,.195,.19)),mat('coal','#111114',.6)),(sph(.06,10,1),TR((0,.09,-.02)),cr)]
    for q in(-1,1):P+=[(cyl(.045,.11,.0,8),TR((q*.07,.02,.31)),fx),(sph(.045,8,1.6),TR((q*.13,.03,.02)),fx),(sph(.05,8,1.5),TR((q*.07,.04,-.17)),fx),(sph(.014,6),TR((q*.04,.125,.225)),mat('coal'))]
    s.plush=obj('fox',merge(P),None,s.p['haL'],(0,.08,-.2))
def b_dad(s):
    hairblob(s,[((-.36,.0,.40),.11,1.5),((.36,.0,.40),.11,1.5),((0,-.28,.38),.24,1)],'#191419');m=mat('hair_dad');P=[]
    for q in(-1,1):P+=[(sph(.095,14,.62,.15,2),TR((q*.075,.37,.275),(0,q*.35,0)),m),(sph(.065,12,.6,.1,2),TR((q*.16,.345,.25),(0,q*.5,0)),m)]
    obj('mous',merge(P),None,s.hg);f=mat('ushf','#8d7a63',1,kind='noise',col2='#5f4f3e',scale=9,bump=1);l=mat('ushl','#5a3b25',.6,kind='noise');P=[(supell(.86,.8,.5,3.5,3.5),TR((0,-.01,.70)),l),(box(.78,.14,.24,.06,3),TR((0,.38,.72),(-.1,0,0)),f)]
    for q in(-1,1):P.append((box(.13,.42,.5,.06,3),TR((q*.44,-.03,.45),(0,-q*.12,0)),f))
    P.append((sph(.24,12,.25,.3,5),TR((0,-.1,.94)),mat('snow')));obj('ush',merge(P),None,s.hg);buttons(s,'#2a1c14')
def b_mom(s):
    hairblob(s,[((0,-.07,.60),.42,.66),((-.34,.04,.42),.12,1.8),((.34,.04,.42),.12,1.8),((-.16,.27,.68),.16,.6),((.15,.27,.68),.15,.6)],'#2b1a16');a=empty('pony',s.hg,(0,-.34,.56));m=mat('hair_mom');obj('po',merge([(sph(.16-.02*k,14,1.1,.1,k),TR((0,-.1-.05*k,-.14*k)),m) for k in range(4)]),None,a);s.sw.append((a,.16,0))
    c=mat('band','#e07b2c',.95,kind='knit',scale=2);obj('band',tube([(.40*math.cos(a)*1.02,.375*math.sin(a),.56+.06*math.cos(2*a)*-.3) for a in np.linspace(0,2*pi,30,endpoint=False)],.06,8,True),c,s.hg);s.scarf('#e9dcc2');buttons(s,'#d9b45a',4)
def b_gran(s):
    hairblob(s,[((0,-.07,.60),.42,.66),((-.33,.10,.50),.13,1.3),((.33,.10,.50),.13,1.3),((-.14,.28,.67),.15,.55),((.14,.28,.67),.15,.55),((0,-.16,.97),.19,.9)],'#c9c9cf');g=mat('glass_g','#c79a45',.3,1);P=[]
    for q in(-1,1):P.append((tube([(q*.155+.125*math.cos(a),.375,.40+.115*math.sin(a)) for a in np.linspace(0,2*pi,24,endpoint=False)],.014,6,True),TR(),g));P.append((tube([(q*.28,.37,.42),(q*.39,.2,.44),(q*.39,-.05,.42)],.012,5),TR(),g))
    P.append((tube([(-.03,.378,.42),(0,.385,.435),(.03,.378,.42)],.012,5),TR(),g));obj('gl',merge(P),None,s.hg)
    ap=mat('apron','#efe7d6',.9,kind='dots',col2='#c5554d',scale=2.2);obj('ap',box(.66,.05,1.0,.02,2,.8,.16),ap,s.p['torso'],(0,.275,0));n=26;vs=[]
    for j in range(7):
        v=j/6
        for i in range(n):a=2*pi*i/n;r=.30+.30*v**.7;vs.append((r*math.cos(a)*1.12,r*math.sin(a)*.78,.98-.42*v-.05*(i%2)*(v>.9)))
    o=obj('shawl',pyd(vs,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(6) for i in range(n)]),mat('shawl','#8d4f9e',.95,kind='knit',scale=1.2,bump=.8),s.p['torso']);o.modifiers.new('s','SOLIDIFY').thickness=.04
def b_kevin(s):
    hairblob(s,[((-.34,.08,.50),.12,1.3),((.34,.08,.50),.12,1.3),((0,.285,.575),.13,.35),((.17,.27,.565),.11,.4),((0,-.30,.30),.20,.7)],'#c8571e');P=[];h=mat('helm','#2f9fb0',.25);P.append((supell(.88,.86,.56,2.6,3),TR((0,-.01,.74)),h))
    for q in(-.2,0,.2):P.append((box(.07,.62,.05,.02),TR((q,-.02,1.0-.35*abs(q))),mat('coal','#111114',.6)))
    for q in(-1,1):P.append((tube([(q*.41,.05,.6),(q*.37,.12,.25),(q*.12,.2,-.02)],.016,5),TR(),mat('coal')))
    obj('helm',merge(P),None,s.hg);obj('cord',tube([(.3,0,.95),(.2,.22,.85),(0,.3,.62),(-.2,.22,.85),(-.3,0,.95)],.014,5),mat('strap','#5b3a22',.7),s.p['torso']);obj('knob',merge([(sph(.085,16),TR((0,.37,.56)),mat('brass')),(cyl(.05,.09,n=12),TR((0,.3,.56),(pi/2,0,0)),mat('brass'))]),None,s.p['torso'])
def b_v(hat,cuff,sc,sc2=None):
    def f(s):beanie(s,hat,cuff);s.scarf(sc,sc2);buttons(s,'#e8dcc6')
    return f
def cast():
    T='#c98f63';C={}
    C['kid']=Char('kid',.72,T,(70,42,26),(25,18,20),1.24,'#c2342b',mitt='#3a5f8a',pants='#3c4660',build=b_kid)
    C['cindy']=Char('cindy',.52,T,(70,42,26),(25,18,20),1.42,'#f0cf57',mitt=T,pants='#f0cf57',boot='#8fb7d8',lash=True,coatkind='dots',coat2='#fff6dc',build=b_cindy)
    C['dad']=Char('dad',1.05,T,(60,38,24),(25,18,20),1.0,'#3c7a4a',mitt='#6b4a2e',pants='#3a3430',girth=1.18,coatkind='plaid',coat2='#16301d',build=b_dad)
    C['mom']=Char('mom',.98,T,(74,48,26),(43,26,22),1.04,'#2f4a86',mitt='#a9662e',pants='#564a48',lash=True,girth=.95,build=b_mom)
    C['gran']=Char('gran',.84,T,(80,60,40),(170,170,176),1.14,'#6e3b6f',mitt=T,pants='#5a4a63',old=True,girth=1.06,coatkind='knit',build=b_gran)
    C['kevin']=Char('kevin',1.02,'#f2c6a4',(70,120,90),(176,80,30),1.0,'#1f8d86',mitt='#d9b13c',pants='#6c5c48',freck=True,girth=.88,build=b_kevin)
    C['v1']=Char('v1',1.0,'#7b4b2e',(40,26,18),(24,16,14),1.03,'#d07a2a',mitt='#26414f',pants='#2d3a44',build=b_v('#2c5f7a','#e8dcc6','#2c5f7a','#e8dcc6'))
    C['v2']=Char('v2',.94,'#f0c9a8',(60,100,150),(120,84,40),1.05,'#8a2f4a',mitt='#e8dcc6',pants='#3d3550',lash=True,build=b_v('#d9a437','#8a2f4a','#d9a437'))
    C['v3']=Char('v3',1.08,'#a86f48',(50,32,22),(30,20,18),.98,'#5b6a3a',mitt='#7a3a24',pants='#40382e',girth=1.12,build=b_v('#a3352c','#a3352c','#3f6f8f','#dfe6ea'))
    return C
