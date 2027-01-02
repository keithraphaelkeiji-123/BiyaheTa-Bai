from lib import *
import town
from chars import ik,bone,walk
def needles(w,d,h,cz,n,L,mats,seed=0,skipbottom=False,faces=None,density_snow=.06):
    """shaggy coat: thousands of separate blades over a box, combed down, snow caught in it"""
    r=np.random.default_rng(seed);vs=[];fs=[];mi=[];P=[]
    for i in range(n):
        ar=[d*h,d*h,w*h,w*h,w*d*.8,0 if skipbottom else w*d*.5];k=r.choice(6,p=np.array(ar)/sum(ar));u,v=r.uniform(-.5,.5,2);N=[(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)][k];N=np.array(N,float)
        p=np.array([N[0]*w/2 if k<2 else u*w,(u*d if k<2 else N[1]*d/2 if k<4 else v*d),(v*h if k<4 else N[2]*h/2)+cz]);tg=np.array([-N[1],N[0],0]) if k<4 else np.array([1,0,0]);dn=np.array([0,0,-1.]) if k<4 else np.array([math.copysign(.6,p[0]),math.copysign(.5,p[1]),0]);b0=i%3
        for q in range(4):
            a=(q-1.5)*.34+r.normal(0,.12);dr=dn*math.cos(a)+tg*math.sin(a)+N*(.42+.25*r.random());dr/=np.linalg.norm(dr);l=L*r.uniform(.7,1.25);wd=tg*.013*(L/.2);b=len(vs);vs+=[p-wd,p+wd,p+dr*l];fs.append((b,b+1,b+2));mi.append(b0)
    me=pyd(vs,fs,'needles',False)
    for m in mats:me.materials.append(m)
    me.polygons.foreach_set('material_index',mi);P.append((me,TR(),None));sn=[]
    for i in range(int(n*density_snow)):
        k=r.integers(0,5);u,v=r.uniform(-.5,.5,2);p=(w/2*(1 if k==0 else -1),u*d,v*h+cz) if k<2 else (u*w,d/2*(1 if k==2 else -1),v*h+cz) if k<4 else (u*w,v*d,h/2+cz);sn.append((sph(r.uniform(.03,.085),8,.55,.35,i),TR(V(p)*1.05),mat('snow')))
    return me,merge(sn) if sn else None
class Giant:
    def __init__(s,sc=2.9):
        s.sc=sc;s.root=empty('giant');r=s.root;p={};s.p=p;s.W=1.12
        for k in('torso','head','uaL','uaR','laL','laR','thL','thR','shL','shR','ftL','ftR','haL','haR'):p[k]=empty('g.'+k,r)
        gm=[mat(f'pine{i}',c,.75,emit=0) for i,c in enumerate(('#21492f','#16351f','#35613a'))];under=mat('underfur','#0d2013',1);bark=mat('bark','#75563a',.85,kind='bark',col2='#4b3422',bump=.9);barkL=mat('barkface','#a07a52',.8,kind='bark',col2='#77563a',scale=1.3,bump=.55);moss=mat('moss','#3a6a24',.95,kind='noise',col2='#2c5a1c',scale=4,bump=1)
        mossb=[mat(f'mossb{i}',c,.9) for i,c in enumerate(('#35601f','#254a17','#48742a'))];s.mats=dict(bark=bark)
        def fur(par,w,d,h,cz,n,L,seed,sb=False):
            obj('u',box(w,d,h,.12,3,1,cz),under,par);a,b=needles(w,d,h,cz,n,L,gm,seed,sb);obj('n',a,None,par)
            if b:obj('ns',b,None,par)
        fur(p['torso'],1.14,.74,1.12,.42,3600,.24,1)
        for q,S in((-1,'L'),(1,'R')):
            fur(p['ua'+S],.42,.44,.56,-.17,1100,.2,2+q);fur(p['la'+S],.40,.42,.36,-.10,800,.19,5+q);obj('wr',box(.40,.40,.24,.09,3,1,-.33),moss,p['la'+S])
            a,_=needles(.42,.42,.22,-.33,500,.06,mossb,20+q);obj('wm',a,None,p['la'+S]);fur(p['th'+S],.46,.48,.5,-.2,900,.2,8+q);fur(p['sh'+S],.44,.46,.36,-.16,800,.19,11+q)
            ft=[(box(.52,.74,.26,.09,3),TR((0,.12,-.0)),bark)]
            for k in range(3):ft.append((sph(.11,12,.85,.2,k),TR(((k-1)*.17,.48,-.04)),bark))
            obj('ft',merge(ft),None,p['ft'+S])
            for k in range(5):obj('rt',tube([((k-2)*.1,.1*((k%2)*2-1)*2,.12),((k-2)*.13,.3*((k%2)*2-1),-.02)],[.05,.02],6),bark,p['ft'+S])
        # hands
        s.fing={}
        for q,S in((-1,'L'),(1,'R')):
            h=p['ha'+S];obj('palm',box(.46,.30,.38,.12,4,1,-.18),moss,h);a,_=needles(.47,.31,.36,-.18,900,.055,mossb,30+q);obj('pm',a,None,h);F=[]
            for k in range(4):
                th=k==3;b=empty('f',h,((k-1)*.155,.02,-.36) if not th else (-q*.23,.05,-.14));L=.20 if not th else .16;t=empty('f2',b,(0,0,-L));
                obj('k0',sph(.088,14,.95,.2,k),bark,b);obj('p1',box(.135,.15,L,.055,3,1,-L/2),moss,b);obj('k1',sph(.078,14,.95,.2,k+4),bark,t);obj('p2',box(.125,.14,L*.9,.055,3,1,-L*.45),moss,t);obj('nl',sph(.05,10,1.2,.1,k),mat('claw','#3d2c1c',.5),t,(0,.03,-L*.88))
                aa,_=needles(.14,.155,L*.8,-L/2,150,.045,mossb,40+k);obj('pf',aa,None,b);aa,_=needles(.13,.145,L*.7,-L*.45,150,.045,mossb,50+k);obj('pf',aa,None,t);F.append((b,t,th))
            s.fing[S]=(F,q)
        # blanket: patched grey poncho tied with rope
        n=44;J=16;vs=[]
        for j in range(J+1):
            v=j/J
            for i in range(n):
                a=2*pi*i/n;c,sn=math.cos(a),math.sin(a);e=2/3.2;rx=(.34+.42*min(1,v*2.0)**.7+.05*v);ry=(.28+.30*min(1,v*2.0)**.7+.05*v);f=.03*math.sin(i*2.1+v*3)*v;z=1.10-.18*min(1,v*2)**2-.72*v-(.07*(i%5==0) +.04*(i%3==1))*(v>.97);vs.append(((rx+f)*math.copysign(abs(c)**e,c),(ry+f)*math.copysign(abs(sn)**e,sn),z))
        bl=mat('gblanket','#6f7178',1,kind='fabric',scale=.8,bump=.9);o=obj('blanket',pyd(vs,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(J) for i in range(n)]),bl,p['torso']);o.modifiers.new('s','SOLIDIFY').thickness=.045
        P=[];pc=['#8a5a3c','#566b86','#8a3f3c','#6f7a4a','#9a8350']
        for k,(x,z,si,ro) in enumerate(((.33,.55,1,.2),(-.30,.42,1,-.15),(.02,.33,1,.1),(-.36,.62,-1,.1),(.22,.50,-1,-.2),(.0,.72,-1,.3))):
            m=mat(f'patch{k%5}',pc[k%5],1,kind='plaid' if k%2 else 'dots',col2='#c9bda2',scale=3);P.append((box(.24,.03,.22,.008),TR((x,si*.65,z),(0,ro,0)),m))
            for g in range(5):
                for w in(-1,1):P.append((box(.007,.03,.05,0),TR((x-.1+g*.05,si*.66,z+w*.11),(0,ro,0)),mat('thread','#e6dfce',1)))
        obj('patches',merge(P),None,p['torso']);rp=mat('rope','#b08d55',1,kind='knit',scale=3,bump=1);P=[]
        for z in(.17,.24):P.append((tube([((.82+.02*math.sin(a*9))*math.copysign(abs(math.cos(a))**.63,math.cos(a)),.645*math.copysign(abs(math.sin(a))**.63,math.sin(a)),z+.02*math.sin(3*a)) for a in np.linspace(0,2*pi,40,endpoint=False)],.032,7,True),TR(),rp))
        P+=[(sph(.085,12),TR((.12,.66,.2)),rp),(tube([(.12,.68,.2),(.08,.72,.0),(.1,.70,-.2)],.028,6),TR(),rp),(tube([(.12,.68,.2),(.19,.72,.02),(.17,.70,-.13)],.028,6),TR(),rp)];obj('rope',merge(P),None,p['torso'])
        # ---- head
        H=s.H=empty('ghead',p['head'],(0,.06,0));H.scale=(1.14,1.14,1.14);n=90;m=70;vs=[]
        w,h=1.0,.98   # carved wooden mask wrapped round a block head
        base=supell(w,.82,h,3.4,4.5,120,80);co=np.empty(len(base.vertices)*3);base.vertices.foreach_get('co',co);co=co.reshape(-1,3);fr=np.clip(co[:,1]/.3,0,1);X,Z=co[:,0],co[:,2]
        gr=np.abs(vnoise(X*16+30+2*fbm(X*3+9,Z*3+9,2),Z*2.3+40)-.5)*2;D=-.035*(1-gr)**3*1.2
        for ex in(-1,1):
            dd=np.hypot((X-ex*.215)/.19,(Z-.08)/.17);D+=-.10*np.exp(-dd**4)*fr;D+=.035*np.exp(-((dd-1.25)/.18)**2)*fr+.022*np.exp(-((dd-1.72)/.12)**2)*fr*(Z<.1)
            D+=.075*np.exp(-((X-ex*.30)/.13)**2-((Z+.13)/.09)**2)*fr
        for k in range(4):D+=-.03*np.exp(-((Z-(.31+.055*k)-.03*np.cos(X*9+k))/.011)**2)*fr*(np.abs(X)<.38)   # forehead wrinkles
        nr=np.linalg.norm(co*[1,1.3,1],axis=1)[:,None];co=co+co/nr*D[:,None];base.vertices.foreach_set('co',co.ravel());obj('mask',base,barkL,H,(0,0,.47))
        obj('nose',merge([(sph(.125,30,.9,.25,3),TR((0,.47,.42)),barkL),(sph(.085,20,.8,.25,5),TR((-.1,.44,.39)),barkL),(sph(.085,20,.8,.25,6),TR((.1,.44,.39)),barkL),(sph(.07,16,1.6,.2,7),TR((0,.44,.54)),barkL)]),None,H)
        am=s.am=mat('amber','#ffa01c',.12,emit=1.05,kind='noise',col2='#ff6a00',scale=2.2,bump=0);s.eyes=[];s.lids=[];s.brow=[]
        for q in(-1,1):
            e=empty('eye',H,(q*.215,.285,.55));obj('ball',sph(.135,30),am,e);obj('ring',tube([(.064*math.cos(a),.121,.064*math.sin(a)) for a in np.linspace(0,2*pi,24,endpoint=False)],.012,6,True),mat('amberd','#a84a00',.2,emit=.5),e);pu=empty('pu',e);obj('pupil',sph(.062,16,1),mat('pupil','#0a0503',.08,spec=.8),pu,(0,.104,0),(0,0,0),(1,.62,1));obj('hl',sph(.018,10),mat('hl','#ffffff',.1,emit=4),e,(-.03,.137,.045));s.eyes.append((e,pu))
            L=[]
            for up in(1,-1):
                vv=[];J,I=10,22
                for j in range(J+1):
                    for i in range(I+1):
                        a=pi*i/I;b=(j/J)*pi/2;vv.append((.149*math.cos(a),.149*math.sin(a)*math.cos(b),up*.149*math.sin(a)*math.sin(b)))
                l=empty('lid',H,(q*.215,.285,.55));o=obj('lid',pyd(vv,[(j*(I+1)+i,j*(I+1)+i+1,(j+1)*(I+1)+i+1,(j+1)*(I+1)+i) for j in range(J) for i in range(I)]),barkL,l);o.modifiers.new('s','SOLIDIFY').thickness=.014;L.append(l)
            s.lids.append(L);b=empty('brow',H,(q*.23,.43,.755));P=[(tube([(-.2,-.02,-.015),(-.1,.03,.01),(0,.05,.02),(.1,.03,.01),(.21,-.05,-.03)],[.035,.065,.075,.062,.03],12),TR(),bark)]
            for k in range(26):x=-.18+.36*k/25;P.append((cyl(.016,.13,.0,5),TR((x,.05,.05+.02*math.sin(k)),(-.9+.3*math.sin(k*2.3),x*1.6,0)),gm[k%3]))
            P.append((box(.34,.07,.05,.02),TR((0,.0,.075)),mat('snow')));obj('brow',merge(P),None,b);s.brow.append(b)
        s.lip=obj('lip',pyd([(0,0,0),(0,0,.01),(.01,0,0)],[(0,1,2)]),mat('lipw','#8a4f3a',.6,kind='noise',scale=3),H);s.cav=obj('cav',pyd([(0,0,0),(0,0,.01),(.01,0,0)],[(0,1,2)]),mat('cavity','#2a0705',1,spec=0),H);s.tong=obj('tongue',sph(.095,16,.45),mat('tongue','#a8443f',.4),H);s.teeth=obj('teeth',merge([(box(.085,.05,.075,.02),TR((-.07,0,0)),mat('tooth','#d9c79a',.5)),(box(.07,.05,.06,.02),TR((.1,0,.005),(0,.15,0)),mat('tooth'))]),None,H)
        # beard of frost: strands and icicles on a jaw that drops
        s.jaw=empty('jaw',H,(0,0,0));r2=np.random.default_rng(6);ice=mat('gice','#d3e8f8',.12,spec=.9);fw=mat('frostw','#eef4fa',.8,kind='noise',col2='#c3d3e4',scale=5,bump=.8);P=[];F=[]
        for i in range(520):
            u=r2.uniform(-1,1);row=r2.random();x=u*.47;yy=.425*(1-abs(u)**3.2*.9)+.07*row+r2.normal(0,.018);z=.165+.10*abs(u)**2.5-.16*row+r2.normal(0,.02);L=(.42+.5*(1-abs(u)**1.5))*r2.uniform(.55,1.1);R=r2.uniform(.012,.032)
            if i%3==0:P.append((tube([(x,yy-.02,z),(x,yy+.03,z-.1),(x*.97,yy+.06,z-L*.6),(x*.95,yy+.05,z-L*1.05)],[R*.15,R*.8,R*.5,.002],6),TR(),ice))
            else:P.append((tube([(x,yy,z),(x+.02*math.sin(i),yy+.05,z-L*.35),(x*.92+.03*math.cos(i),yy+.07,z-L*.7),(x*.85,yy+.045,z-L)],[R*.25,R*1.25,R*.8,.004],6),TR(),fw))
        obj('beard',merge(P),None,s.jaw);P=[]
        for q in(-1,1):   # moustache, stays with the face
            for k in range(95):
                u=r2.random();a=r2.random();x=q*(.02+.27*u);L=(.10+.17*u)*r2.uniform(.7,1.2);y=.50-.10*u+.05*a;z=.352-.03*u+.02*a;P.append((tube([(x,y-.03,z),(x+q*(.05+.02*a),y+.02,z-.035),(x+q*(.09+.05*u),y+.01,z-L*.62),(x+q*(.13+.06*u+.03*a),y-.02,z-L+.035*a)],[.010,.021,.016,.002],6),TR(),fw if k%5 else ice))
        obj('mous',merge(P),None,H);P=[]
        ck=[mat('crumbA','#7a4220',.8),mat('crumbB','#a8682f',.8),mat('cherry','#c01525',.15),mat('fir')];s.crumbs=[];Q=[]
        for i in range(120):
            u=r2.normal(0,.5);u=max(-1,min(1,u));M_=i%2;x=u*.34;z=(.33-r2.random()*.10-.05*abs(u)) if M_ else (.13-r2.random()*.34);y=(.555-.16*abs(x)) if M_ else (.515-.35*x*x);(P if M_ else Q).append((box(*r2.uniform(.012,.034,3),.004,1),TR((x,y,z),tuple(r2.uniform(0,3,3))),ck[0 if i%7<3 else 1 if i%7<5 else 2 if i%7==5 else 3]))
        s.crumbs=[obj('crA',merge(P),None,H),obj('crB',merge(Q),None,s.jaw)]
        # pine hair + snow on the head
        a,b=needles(.98,.74,.40,.90,2100,.20,gm,60,True);obj('hair',a,None,H,(0,-.16,0));a2,_=needles(1.06,.34,.86,.50,1500,.24,gm,61,True);obj('hairb',a2,None,H,(0,-.30,0));obj('hairs',b,None,H,(0,-.16,0));obj('hu',box(.94,.72,.42,.15,3,.9,.82),under,H,(0,-.09,0));obj('hsn',merge([(sph(.26,20,.35,.3,4),TR((-.05,-.1,1.06)),mat('snow')),(sph(.2,20,.35,.3,7),TR((.25,-.14,1.04)),mat('snow'))]),None,H)
        for q in(-1,1):obj('ear',merge([(box(.09,.2,.32,.04,3),TR((q*.53,0,.5),(0,q*.25,0)),bark)]),None,H)
        # antlers
        P=[];tips=[]
        for q in(-1,1):
            main=[V((q*.26,-.05,.98)),V((q*.42,-.1,1.25)),V((q*.72,-.12,1.45)),V((q*.90,-.06,1.78)),V((q*.86,.0,2.10))];P.append((tube(main,[.085,.075,.062,.045,.015],9),TR(),bark));br=[(1,V((q*.30,.12,1.62)),.05),(2,V((q*.98,.16,1.52)),.042),(2,V((q*.64,.02,1.86)),.045),(3,V((q*1.16,.02,1.98)),.034),(1,V((q*.60,.18,1.22)),.035)]
            for k,e,rr in br:a0=main[k];md=a0.lerp(e,.5)+V((q*.05,.03,-.03));P.append((tube([a0,md,e],[rr,rr*.75,.008],7),TR(),bark));tips.append(e);P.append((tube([md,md+V((q*.07,.09,.16))],[rr*.55,.005],6),TR(),bark))
            for a0 in main[1:4]:P.append((sph(.085,12,.45,.3,int(a0.z*9)),TR(a0+V((0,0,.065))),mat('snow')))
            s.tip=tips
        obj('antl',merge(P),None,H)
        wr=[V((-.90,-.02,1.80)),V((-.72,.08,1.50)),V((-.42,.1,1.30)),V((-.30,.14,1.58)),V((-.12,.16,1.28)),V((.14,.18,1.22)),V((.34,.14,1.36)),V((.62,.16,1.26)),V((.80,.08,1.56)),V((1.0,.14,1.50))];bulbs=town.bulbs(H,wr,32,2,.042,.05,2.6);s.bulbs=bulbs
        # sack
        s.sack=empty('sack',None);q=mat('quilt','#8a6f5a',.95,kind='quilt',scale=.75,bump=.8);b=supell(1.9,1.6,2.2,2.6,2.6,70,50);co=np.empty(len(b.vertices)*3);b.vertices.foreach_get('co',co);co=co.reshape(-1,3);k=(co[:,2]/1.1);f=1-.0*k;nz=(fbm(co[:,0]*1.7+co[:,1]+20,co[:,2]*1.7+20,3)-.45);f=1+.45*nz;f=f*np.where(k>.45,1-.95*(np.clip((k-.45)/.55,0,1))**1.2*.85,1);co[:,0]*=f;co[:,1]*=f;co[:,2]=co[:,2]*(1+.25*np.clip(k,0,1));b.vertices.foreach_set('co',co.ravel());obj('sackm',b,q,s.sack,(0,0,1.02))
        obj('srope',tube([(.27*math.cos(a),.24*math.sin(a),2.10) for a in np.linspace(0,2*pi,16,endpoint=False)],.07,7,True),rp,s.sack);obj('sfr',merge([(box(.3,.06,.4,.02),TR((.16*math.cos(a),.16*math.sin(a),2.35),(.4*math.sin(a),.4*math.cos(a),a)),q) for a in np.linspace(0,2*pi,7,endpoint=False)]),None,s.sack)
        s.gifts=merge([(town.present(.5,.5,.5,'#2f6f4e','#e9e2d0',1),TR((.3,.1,1.9),(.3,.4,.2)),None)][:0] or [(box(.01,.01,.01,0),TR(),q)]);s.hide(True);s.sackhide(True)
    def hide(s,h):
        s.hidden=h
        for o in s.root.children_recursive:o.hide_render=h
    def sackhide(s,h):
        for o in s.sack.children_recursive:o.hide_render=h
    def only(s,parts):
        """show only these limbs (for the hand over the wall)"""
        for k,e in s.p.items():
            for o in e.children_recursive:o.hide_render=k not in parts
        s.hidden=False
    def mouth(s,w,o,sm):
        """w width, o open 0..1, sm smile -1..1"""
        H=.33;n=30;hw=.20*w;zc=.255-.03*o;ring=[]
        for i in range(n):
            a=2*pi*i/n;c,sn=math.cos(a),math.sin(a);x=hw*c;cu=sm*.085*((x/.2)**2-.35);z=zc+cu+((.035+.06*o)*sn if sn>0 else (.016+.21*o)*sn);y=.462-.55*x*x-.05*o*(sn<0)*abs(sn);ring.append((x,y,z))
        me=tube(ring,.026+.006*o,8,True);self_=s.lip.data;ma=self_.materials[0];me.materials.append(ma);s.lip.data=me;bpy.data.meshes.remove(self_)
        vs=[(x*1.0,y+.006,z) for x,y,z in ring]+[(0,.462,zc+sm*-.03-.07*o)];f=[(i,(i+1)%n,n) for i in range(n)];old=s.cav.data;ma=old.materials[0];me=pyd(vs,f,'cav');me.materials.append(ma);s.cav.data=me;bpy.data.meshes.remove(old)
        s.tong.hide_render=s.hidden or o<.25;s.tong.location=(0,.425,zc-.17*o);s.teeth.hide_render=s.hidden or o<.18;s.teeth.location=(0,.475-.0*o,zc+.0+.03*o+sm*-.03);s.jaw.location=(0,-.01*o,-.20*o)
    FX=dict(neutral=dict(lid=.25,low=.1,bh=0,ba=0,mw=1,mo=0,ms=0),fear=dict(lid=.1,low=0,bh=-.25,ba=.9,mw=1.2,mo=.5,ms=-.4),startled=dict(lid=0,low=0,bh=1,ba=-.3,mw=.55,mo=.45,ms=0),shy=dict(lid=.32,low=.18,bh=.35,ba=-.95,mw=.75,mo=0,ms=-.35),ashamed=dict(lid=.42,low=.1,bh=.15,ba=-1,mw=.7,mo=0,ms=-.7),soft=dict(lid=.18,low=.3,bh=.5,ba=-.6,mw=1.1,mo=0,ms=.75),joy=dict(lid=.1,low=.5,bh=.8,ba=-.5,mw=1.35,mo=.55,ms=.9),wide=dict(lid=.22,low=.35,bh=1,ba=-.25,mw=1.3,mo=1.25,ms=.2))
    def pose(s,t,x=0,y=0,z=0,yaw=0,lean=0,side=0,twist=0,drop=0,hx=0,hy=0,head=(0,0,0),hl=None,hr=None,hrot=((0,0,0),(0,0,0)),wl=None,wr=None,curl=(.35,.35),fl=(0,0,0),fr=(0,0,0),ex='neutral',ex2=None,k=0,look=(0,0),talk=None,blink=True,crumbs=True,idle=1,**kw):
        if s.hidden:s.hide(False)
        R=Matrix.Translation((x,y,z))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(s.sc,4);s.root.matrix_basis=R;br=math.sin(t*1.35)*idle;hip=V((hx,hy,.98-drop-.01*br));To=Matrix.Translation(hip)@Euler((-lean-.018*br,side,-twist)).to_matrix().to_4x4();s.p['torso'].matrix_basis=To
        hy_,hp,hr_=head;s.p['head'].matrix_basis=To@Matrix.Translation((0,.10,.92))@Euler((hp+lean*.6+.02*idle*wob(t*.4,3),hr_,-hy_+.03*idle*wob(t*.35))).to_matrix().to_4x4()
        for q,S,h,ro in((-1,'L',hl,hrot[0]),(1,'R',hr,hrot[1])):
            sh=To@V((q*.70,0,.74))
            if h is None:h=(q*.86,.16+.02*br,-.80)
            tg=To@V((h[0],h[1],.74+h[2]));ww=wl if q<0 else wr;tg=tg if ww is None else R.inverted()@V(ww);e,w=ik(sh,tg,.46,.44,To.to_3x3()@V((q*.8,-.5,-.3)));f=To.to_3x3()@V((0,1,.15));s.p['ua'+S].matrix_basis=bone(sh,e,f);m=bone(e,w,f);s.p['la'+S].matrix_basis=m;m=m.copy();m.translation=w;s.p['ha'+S].matrix_basis=m@Euler(ro).to_matrix().to_4x4()
            F,_=s.fing[S];c=curl[0 if q<0 else 1]
            for i,(b,tt,th) in enumerate(F):b.rotation_euler=(c*(1.15+.1*i),0,(i-1)*-.10*(1-c)) if not th else (c*.9,-q*(.9-.9*c),0);tt.rotation_euler=(c*1.25,0,0)
        for q,S,f in((-1,'L',fl),(1,'R',fr)):
            a=hip+V((q*.28,0,-.02));an=V((q*.30+f[0],f[1],.12+f[2]));e,w=ik(a,an,.42,.44,V((q*.15,1,0)));ff=V((0,1,0));s.p['th'+S].matrix_basis=bone(a,e,ff);s.p['sh'+S].matrix_basis=bone(e,w,ff);s.p['ft'+S].matrix_basis=Matrix.Translation(w)@Matrix.Rotation(-q*.15,4,'Z')
        X=dict(s.FX[ex])
        if ex2:u=smooth(k);X={a:lerp(X[a],s.FX[ex2][a],u) for a in X}
        X.update(kw)
        if talk is not None:X['mo']=max(X['mo']*.3,talk*.55);X['mw']*=1-.15*math.sin(t*17)*min(1,talk*2)
        lid=X['lid']
        if blink:
            bt=(t+.7)%3.7
            if bt<.25:lid=max(lid,1-abs(bt-.125)/.125)
        for i,q in enumerate((-1,1)):
            s.eyes[i][1].rotation_euler=(look[1]*.55,0,-look[0]*.6);up,lo=s.lids[i];up.rotation_euler=(lerp(.95,-.18,lid),X['ba']*q*.22*(lid>.05),0);lo.rotation_euler=(lerp(-1.15,-.25,X['low']*.5),0,0);b=s.brow[i];b.location=(q*.23,.43,.755+.05*X['bh']-.02*abs(X['ba']));b.rotation_euler=(0,(-q*.33*X['ba'])*1,0)
        s.mouth(X['mw'],X['mo'],X['ms'])
        for o in s.crumbs:o.hide_render=s.hidden or not crumbs
