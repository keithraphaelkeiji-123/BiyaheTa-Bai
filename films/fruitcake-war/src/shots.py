from stage import *
from chars import walk
K1=(1,.74,.50);COLD=(.45,.62,1);FIRE=(1,.45,.14)
SH=[]
def shot(a,b):
    def d(f):SH.append((a,b,f));return f
    return d
def T(beat,i=0):return wt(beat,i)
CL=(.3,13.2,0)  # where the storm stands
def wallz(x):return 6.3-1.9*(x/8.2)**2-.72
def army(s,t,mode='wait',skip=(),ex=None,lookx=0):
    """everybody at the wall; each one has their own job"""
    C=s.C;L=dict(dad=(-4.55,wallz(-4.55)-.1),kevin=(-2.75,wallz(-2.75)-.1),v1=(-6.0,wallz(-6)-.1),v2=(4.35,wallz(4.35)-.05),v3=(6.05,wallz(6.05)-.1),mom=(-1.25,2.75),kid=(1.5,4.05),gran=(1.35,1.75));ph=dict(dad=.1,kevin=.55,v1=.8,v2=.35,v3=.0,kid=.65)
    E=dict(dad='stern',kevin='scared',v1='stern',v2='scared',v3='stern',mom='stern',kid='stern',gran='stern') if mode!='throw' else dict(dad='yell',kevin='scream',v1='grit',v2='yell',v3='grit',mom='yell',kid='yell',gran='grit')
    if ex:E.update(ex)
    src=[]
    for n,(x,y) in L.items():
        if n in skip:continue
        z=None if n!='kid' else .42
        if mode=='throw' and n in ph:
            kw,p=throwpose(t,ph[n]);C[n].pose(t,x,y,z,0,ex=E[n],blink=False,idle=.4,**kw);src.append((x+.35*C[n].sc,y+.5,2.1*C[n].sc+(z or 0),ph[n]))
            if p<.43 and p>.1:h=C[n].root.matrix_world@C[n].p['haR'].matrix_basis@V((0,.06,-.24));s.use('ball',h,(0,0,0),.85)
        elif mode=='freeze':
            kw,_=throwpose(.47 if n!='v1' else .3,0);kw['lean']*=.5;C[n].pose(t,x,y,z,0,ex=E[n],idle=.25,head=(lookx,.1,0),**kw)
        else:
            hv=dict(mom=dict(hl=(-.35,.6,-.3),hr=(.3,.62,-.25)),gran=dict(hl=(-.25,.5,-.45),hr=(.25,.5,-.45)),kid=dict(hl=(-.35,.62,-.3),hr=(.4,.6,-.35)),dad=dict(hl=(-.4,.62,-.35),hr=(.4,.62,-.35)),kevin=dict(hl=(-.15,.5,-.15),hr=(.15,.5,-.15)),v1=dict(hl=(-.4,.6,-.35)),v2=dict(hr=(.4,.6,-.3)),v3=dict(hl=(-.4,.6,-.35),hr=(.4,.6,-.35)))[n];C[n].pose(t,x,y,z,0,lean=.1,ex=E[n],head=(.10*wob(t*.45,len(n)*3+ord(n[0])),0,0),**hv)
    return src
def cannonfire(s,t,t0,strong=1,to=(0,13,4)):
    """kick, flash, smoke. returns flash 0..1"""
    u=t-t0;c=s.S['cannon'];k=0
    if u>=0:k=math.exp(-u*3.2)*min(1,u*30)
    c['root'].location=(0,3.0-.62*k,.05*math.sin(min(u*9,pi)) if 0<u<.35 else 0);c['barrel'].rotation_euler=(.10+.20*k*math.cos(u*9),0,0)
    for w in c['wheels']:w.rotation_euler=(.62*k/.55,0,0)
    fl=math.exp(-u*9) if u>=0 else 0;mz=V((0,4.55-.62*k,1.15))
    if 0<=u<2.4:
        for i in range(16):
            r=np.random.default_rng(i+50);d=V((r.normal(0,.35),1,r.normal(.15,.3)));e=(1-math.exp(-u*5))*2.6*r.uniform(.2,1)*strong;cc=[.34+1.9*fl*(i<9),.36+.85*fl*(i<9),.44+.2*fl];s.puff(mz+d*e+V((.3*u,0,1.5*u)),(.35+1.7*min(1,u*2.6))*r.uniform(.7,1.3),max(0,1-u/1.25)**1.3*.50,cc,i*2.1,i)
        if fl>.05:
            for i in range(5):s.puff(mz+V((0,.35*i+.1,0)),.9+.35*(3-abs(i-2)),fl,(5,2.3,.55),i,u*9+i)
    s.li('P',mz+V((0,.5,.3)),(0,0,0),1500*fl*strong,(1,.55,.2),.3);return fl
MIST=[(x,y,.7) for x,y in((-6,14),(4,18),(-2,24),(6,30),(-5,36),(0,44),(-9,7),(9,9))]
# 1 ---- out of the barrel
@shot(0,1.98)
def s01(s,t,u):
    k=smooth(min(1,u/1.05));y=lerp(3.62,7.05,k)+.18*max(0,u-1.0);s.camera((lerp(0,.62,k),y,lerp(1.02,1.42,k)),(lerp(0,.66,k),lerp(2.5,3.0,k),lerp(1.0,1.42,k)),lerp(24,42,k),hand=k)
    C=s.C;C['kid'].pose(t,1.18,4.0,None,.10,lean=.05,hl=(-.80,.28,-.02+.05*math.sin(t*9)*(u>1.1)),hr=(.48,.05,-.52),ex='stern',ex2='proud',k=(u-.5)/.5,talk=env(t),head=(-.08,.04,.05),look=(.0,0));s.breath('kid')
    w=walk(t,1.1);C['dad'].pose(t,-2.9+1.1*u*.8,.4,None,-pi/2,ex='stern',hl=(-.35,.62,-.12),hr=(.35,.62,-.12),**w);s.use('block',(-2.9+.88*u+.75,.4,1.75),(0,0,pi/2),.85)
    C['mom'].pose(t,-1.5,2.2,None,-.5,lean=.25,hl=(-.3,.7,-.3+.1*math.sin(t*6)),hr=(.3,.7,-.3-.1*math.sin(t*6)),ex='stern');C['v2'].pose(t,3.4,.2,None,.3+.2*math.sin(t),lean=.35,hl=(-.25,.6,-.6),hr=(.25,.6,-.5+.15*math.sin(t*7)),ex='stern');C['gran'].pose(t,2.6,-6.1,None,0,hr=(.2,.6,-.3),ex='stern')
    s.li('K',(3.6,7.2,3.0),(1.1,4,1.4),150,K1,1.0);s.li('F',(-3.5,7,2.2),(.5,4,1.2),45,COLD,2.5);s.li('R',(2.5,1.0,3.6),(1.1,4,1.4),90,(1,.6,.3),.8);s.smoke((0,1,3,4,5,6,7));s.flakes(1100);s.fade=1-min(1,u/.22)
# 2 ---- the whole fortress at work
@shot(1.98,3.85)
def s02(s,t,u):
    k=u/1.87;s.camera((lerp(4.2,2.6,k),lerp(-6.6,-4.9,k),lerp(4.9,3.9,k)),(-.3,4.0,1.5),30)
    C=s.C;C['dad'].pose(t,-4.4+.95*u,2.9+.3*u,None,-pi/2+.3,ex='stern',hl=(-.35,.62,-.05),hr=(.35,.62,-.05),**walk(t,1.15));s.use('block',(-4.4+.95*u+.72,2.95+.5*u,1.95),(0,0,1.3),.9)
    C['mom'].pose(t,-.1,1.5,None,0,lean=.3+.12*math.sin(t*5),hl=(-.25,.8,-.25),hr=(.25,.8,-.25),ex='stern');C['kid'].pose(t,1.9,2.6-.0*u,None,-.9,lean=.55,drop=.15,hl=(-.25,.6,-.55),hr=(.25,.6,-.55),ex='stern')
    C['v1'].pose(t,-5.7,4.0,None,0,hl=(-.3,.75,-.1+.2*abs(math.sin(t*4))),hr=(.3,.75,-.1+.2*abs(math.sin(t*4))),ex='stern');C['v2'].pose(t,4.6,1.4+.9*u,None,0,ex='stern',hl=(-.3,.55,-.3),hr=(.3,.55,-.3),**walk(t,1.2));s.use('sled',(4.6,.1+.9*u,.12))
    C['v3'].pose(t,5.9,4.1,None,.1,lean=.3,hr=(.35,.7,.35-.7*abs(math.sin(t*4.5))),hl=(-.3,.7,-.3),ex='stern');C['kevin'].pose(t,-2.2+1.0*u,-1.2+.2*u,None,-pi/2+.2,ex='scared',hl=(-.3,.55,-.15),hr=(.3,.55,-.15),**walk(t,1.5,.3));
    for i in range(4):s.use('ball',(-2.2+1.0*u+.55+.13*(i%2),-1.2+.2*u+.13*(i//2)-.07,1.75+.06*i))
    C['gran'].pose(t,2.6,-6.3,None,0,lean=.15,hl=(-.25,.6,-.35+.08*math.sin(t*8)),hr=(.25,.6,-.35-.08*math.sin(t*8)),ex='stern')
    s.S['sun'].data.energy=3.6;s.li('K',(7,-2,7),(0,3,1),130,(1,.84,.66),3);s.smoke();s.mist(MIST);s.flakes(1500,(15,18,13))
# 3 ---- something huge comes down the mountain
@shot(3.85,6.5)
def s03(s,t,u):
    s.night(3.4,1.6,(-60,60,70),.0065,(.035,.07,.18));k=u/2.65;s.camera((.3,7.6,1.5),(-1.5,60,lerp(18,15,k)),lerp(50,58,k),shake=.16*(math.sin(t*6)>.6))
    f=smooth((u-.15)/2.4);n=len(s.tr);head=f*(n+4)
    for i,(o,(l,r,c)) in enumerate(zip(s.tr,s.trb)):
        d=head-i
        if d>0:a=.42*math.exp(-d*.10)*math.sin(d*1.3+u*16);o.rotation_euler=(a,a*.7,r.z);o.scale=(c.x*1.25,)*3
        else:o.scale=(c.x*1.25,)*3
    X_,Y_,Z_=s.S['MH']
    def pth(q):
        y=lerp(132,63,q);x=-3+9*math.sin(q*5.2)*(1-q*.6);j_=int((y-58)/172*149);i_=int((x+150)/300*149);return V((x,y,float(Z_[j_,i_])))
    for i in range(46):
        q=i/45*1.0;age=(f*1.02-q)*2.4
        if age>0:
            p=pth(q)
            for m in range(2):s.puff(p+V((math.sin(i*2.3+m)*1.4,-3,.8+1.6*min(1,age*1.5)+m*.9)),(2.2+2.6*min(1,age*1.3))*(1.1-.35*(y_:=q)),.62*max(0,1-age/2.3)*min(1,age*9),[c*(.8+.3*m) for c in (.46,.56,.84)],i*1.9+m*4,i+m)
    C=s.C;C['kid'].pose(t,.75,9.9,None,.05,ex='stern',lean=-.05,head=(-.05,.18,0),hl=(-.3,.5,-.3),hr=(.3,.5,-.3));C['mom'].pose(t,-.95,9.9,None,0,ex='stern',lean=-.03,head=(.05,.12,0));s.breath('kid',1.6,a=.4);s.li('K',(3,7,3.2),(0,10,1.6),60,K1,1)
    s.smoke((8,9,10,11,12,13),.3);s.mist(MIST,.12);s.flakes(1300,(13,16,10))
# 4 ---- and takes everything: only his shadow
@shot(6.5,8.88)
def s04(s,t,u):
    S=s.S;s.night(.0,.55);G=s.G;G.sc=1.62;q=u/2.38;x=lerp(4.3,-2.3,q);st=walk(t,.62,.34,.14);G.pose(t,x,lerp(4.6,3.2,q),0,pi,lean=.10,hl=(-1.05,.35,.55+.12*math.sin(t*3)),hr=(1.05,.35,.50+.15*math.sin(t*3+1)),curl=(.35,.3),**st)
    for o in G.root.children_recursive:o.visible_camera=False
    for k in range(6):town.lampset(S['lamps'][k],0)
    s.li('P',(1.0,40,29.5),(0,0,0),220000,(.55,.70,1),.12);th=abs(math.sin(t*3.9))**10;s.camera((.8,lerp(-10.4,-9.8,q),lerp(9.0,8.5,q)),(-.3,-.9,.2),31,shake=.5*th)
    S['treelight'].data.energy=70;C=s.C;C['kevin'].pose(t,4.3,-1.6,None,.35,lean=-.15,ex='scared',hl=(-.2,.5,.1),hr=(.2,.5,.1),head=(0,.22,0),drop=.10+.03*th);C['v2'].pose(t,5.1,-2.5,None,.45,ex='shock',hl=(-.5,.4,.1),hr=(.5,.4,.1),head=(0,.25,0),drop=.05*th);C['gran'].pose(t,-5.6,-4.6,None,-.3,ex='stern',hl=(-.4,.3,-.5),hr=(.4,.3,-.5),head=(0,.2,0))
    for h in(7,8,9):
        H_=town.HOUSES[h]
        for i in range(5):s.puff((H_[0]*.72,H_[1]+(i-2)*1.2,4.0-1.2*((t*1.2)%1)),.9,.35*th,(.3,.38,.6),i+h,i)
    s.smoke((0,1,3),.25);s.flakes(1200,(13,16,12))
# 5 ---- last year, the morning after
@shot(8.88,11.05)
def s05(s,t,u):
    S=s.S;s.dawn()
    for o in list(S['tree'].children)+S['presents']+[S['hero'],S['fort'],S['pile']]:o.hide_render=True
    for o in S['cannon']['root'].children_recursive:o.hide_render=True
    for o in s.stump.children:o.hide_render=False
    S['treelight'].data.energy=0;k=u/2.2;s.camera((-4.35,lerp(1.5,1.05,k),1.2),(-4.72,-3,lerp(.92,.98,k)),36)
    s.C['kid'].pose(t,-5.25,-3.05,None,-.06,hl=(-.38,.15,-.62),hr=(.34,.48,-.25),ex='sad',look=(.12,-.55),head=(.12,-.12,.05));h=s.C['kid'];p=h.root.matrix_world@h.p['haR'].matrix_basis@V((0,.1,-.28));s.use('ball',p,(0,0,0),.5)
    s.C['cindy'].pose(t,-4.2,-2.85,None,.10,hl=(.02,.42,-.35),hr=(.28,.4,-.42),ex='sad',look=(-.1,-.4),head=(-.10,-.05,-.06),blush=.7);s.breath('kid',2.0,(.75,.74,.80),0,.3);s.breath('cindy',2.0,(.75,.74,.80),.9,.25)
    s.li('K',(-7.5,1.6,2.6),(-4.7,-3,1.2),95,(1,.72,.52),1.5);s.li('F',(-1,1,2),(-4.7,-3,1),30,(.6,.7,1),3);s.flakes(700,fall=.7)
# 6 ---- Kevin's front door
@shot(11.05,12.66)
def s06(s,t,u):
    s.dawn();x=-7.35;tw=.9*math.sin(min(max(0,u-.55)*9,2*pi));s.camera((lerp(-3.9,-4.2,u/1.6),1.75,1.62),(-8,1.68,1.62),40)
    K=s.C['kevin'];K.pose(t,x,2.12,.17,-pi/2+.08,ex='deadpan',hr=(.34,.62,-.22),hl=(-.40,.08,-.72),look=(.0,-.05),idle=.5,blink=u<.6,eo=.62 if u>1.0 else .55,head=(0,0,.0),hrot=(0,.0));p=K.root.matrix_world@K.p['haR'].matrix_basis@V((0,.05,-.24));s.use('knob',p+V((.07,0,0)),(0,tw*0+.0,-pi/2),1.0).rotation_euler=Euler((0,tw,-pi/2))
    for i in range(7):w=(t*1.6+i*.37)%2.4;s.puff((-5+(-3.2)*w/2.4*1.2,1.0+.25*i,.7+.3*(i%3)),.8+.4*w,.15*math.sin(pi*w/2.4),(.72,.76,.88),i,w)
    s.breath('kevin',1.9,(.75,.74,.8),.4,.16);s.li('K',(-4.6,4.4,3),(-7.4,1.5,1.7),85,(1,.74,.52),1.2);s.li('F',(-4.5,-1,2),(-7.4,1.5,1.6),25,(.6,.7,1),2);s.flakes(900,wind=(-2.2,.2))
# 7 ---- nobody sleeps
@shot(12.66,14.55)
def s07(s,t,u):
    k=smooth(u/1.9);x=lerp(-4.15,-1.6,k);C=s.C;Y=[('dad',-5.0,0),('mom',-3.85,.06),('gran',-2.72,.34),('kevin',-1.6,0),('kid',-.50,.62)]
    for i,(n,px,z) in enumerate(Y):
        nod=max(0,math.sin(t*2.1+i*1.9))**3*(n in('kevin','dad'));tr=.04*math.sin(t*(21+i))*(n in('gran','kid'));C[n].pose(t,px,wallz(px)-.25,float(town.height(px,5))+z,0.04*(2-i),ex='tired',ex2='shock' if n=='kid' else None,k=0,hl=(-.12,.48,-.17),hr=(.20,.48,-.20),head=(.05*math.sin(i),-.30*nod,.07*math.sin(i*2)),eo=.42-.3*nod if n!='gran' else .75,eo2=(.42+(.12 if i%2 else -.1)) if n!='gran' else .5+.4*abs(math.sin(t*15)),idle=.8);p=C[n].root.matrix_world@C[n].p['haR'].matrix_basis@V((-.16,.17,-.16))
        if i<4:s.use('mug',p,(0,0,i),1.25)
        for q in range(2):w=(t*.8+i*.3+q*.5)%1;s.puff(p+V((.03*math.sin(w*9),0,.15+.5*w)),.14+.3*w,.28*math.sin(pi*w),(.5,.55,.7),i+q*3,w*2)
    s.camera((x+.3,8.6,2.45),(x,5,2.13),47,dof=(x,5.2,2));s.li('K',(x+2.4,8.4,3.4),(x,5,2),130,K1,1);s.li('F',(x-3,8,2),(x,5,1.8),45,COLD,2);s.li('R',(x-1,2.5,4.2),(x,5,2),110,(1,.55,.28),1);s.smoke((4,5,6,7));s.flakes(1000)
# 8 ---- dad builds
@shot(14.55,16.02)
def s08(s,t,u):
    hit=.72;k=smooth(u/.5);d=min(1,max(0,(u-.5)/(hit-.5)))**2.2;bz=lerp(lerp(1.25,2.55,k),1.67,d);wd=u>hit;x=-2.9;y=wallz(x);by=lerp(y+.15,y+.72,max(k*.6,d));sq=.05*math.exp(-(u-hit)*9)*math.cos((u-hit)*40) if wd else 0
    s.use('block',(x,by,bz+sq),(.25*(1-d)*k,0,.03),1.0);pat=abs(math.sin((u-hit-.12)*13)) if u>hit+.12 else 0
    wl,wr=((x-.48,by-.1,bz+.02),(x+.48,by-.1,bz+.02)) if u<hit+.1 else ((x-.3,by-.05,bz+.28+.16*pat),(x+.3,by-.05,bz+.28+.16*(1-pat)))
    s.C['dad'].pose(t,x,y-.42,.32,0,lean=-.12*k*(1-d)+.28*d,drop=.14*d*math.exp(-max(0,u-hit)*3)+.02,ex='grit',ex2='proud',k=(u-hit)/.3,wl=wl,wr=wr,head=(0,-.1*d,0),fl=(0,.15,0),fr=(0,-.15,0),idle=.5);s.C['v1'].pose(t,-5.3,wallz(-5.3)-.2,None,-.3,lean=.2,hl=(-.3,.7,-.2+.15*math.sin(t*9)),hr=(.3,.7,-.2-.15*math.sin(t*9)),ex='stern')
    s.burst((x,by+.35,1.5),14.55+hit,10,2.0,.42,(.5,.6,.85),3,12,cs=.5,dirv=(0,1.2,0));s.breath('dad',.9);s.camera((-4.1,8.2,2.55),(x+.03,5.3,2.22),40,shake=.5*math.exp(-max(0,u-hit)*8)*wd);s.li('K',(-.6,8.2,3.2),(x,5.3,2),150,K1,1);s.li('F',(-6.5,8,2.4),(x,5.3,2),60,COLD,2);s.li('R',(-4,2.4,4),(x,5,2),110,(1,.55,.28),1);s.smoke((4,7,3));s.flakes(1000)
# 9 ---- mom loads
@shot(16.02,17.62)
def s09(s,t,u):
    r=max(0,math.sin(u*7.6-.9))**1.5 if u>.12 else 0;yy=lerp(6.05,5.1,r);tip=yy-1.0;s.use('rod',(0,yy,1.16),(.07,0,0));s.use('ball',(0,min(4.62,tip-.17) if u<.9 else 3.9,1.13),(0,0,0),1.6)
    s.C['mom'].pose(t,.0,6.55+.05*(1-r),None,pi,lean=.10+.34*r,ex='grit',wl=(.06,yy+.35,1.2),wr=(-.06,yy+.72,1.24),fl=(0,.30,0),fr=(0,-.22,0),drop=.08+.05*r,head=(0,.12,0),idle=.4);s.C['kid'].pose(t,1.15,3.3,None,.35,lean=.15,hl=(-.5,.5,-.15),hr=(.25,.55,-.3),ex='curious',look=(-.5,0))
    if r>.9:s.puff((0,4.75,1.2),.5,.5,(.55,.63,.85),t*3,0)
    s.breath('mom',1.1);s.camera((lerp(-2.5,-2.25,u/1.6),4.25,1.85),(.1,5.6,1.48),33);s.li('K',(-2.2,7.8,3.1),(0,5.8,1.6),130,K1,1);s.li('F',(-4,3,2),(0,5,1.3),55,COLD,2);s.li('R',(3,6.8,3.5),(0,6,1.6),120,COLD,.8);town.lampset(s.S['lamps'][1],1.3);s.smoke((2,8,11));s.flakes(1000)
# 10 --- the fruitcakes become presents
@shot(17.62,19.62)
def s10(s,t,u):
    S=s.S;tx,ty=2.6,-5.4;tz=float(town.height(tx,ty))+.90
    for o in S['tpres']:pass
    a=smooth((u-.05)/.55);cz=lerp(.62,.05,a);s.use('gbox',(tx-.12,ty+.12,tz),(0,0,.0));s.use('cake',(tx-.12,ty+.12,tz+cz),(0,0,t*.0+.4),1.25);b=smooth((u-.75)/.55);lz=lerp(.42,.30,b)+.10*math.sin(pi*b);lx=lerp(.95,-.12,smooth((u-.55)/.6));s.use('glid',(tx+lx,ty+.12,tz+lz),(0,lerp(.5,0,b),0),.97)
    if u<.66:wl,wr=(tx-.12+.30,ty+.1,tz+cz+.14),(tx-.12-.30,ty+.1,tz+cz+.14)
    else:q=smooth((u-.66)/.2);pat=.05*abs(math.sin(u*14)) if u>1.35 else 0;wl=(lerp(tx+.18,tx+lx+.33,q),ty+.02,lerp(tz+.3,tz+lz+.10+pat,q));wr=(lerp(tx-.42,tx+lx-.33,q),ty+.02,lerp(tz+.3,tz+lz+.10+pat,q))
    s.C['gran'].pose(t,tx-.1,ty-.72,None,0,lean=.20,wl=wr,wr=wl,ex='smile',ex2='proud',k=(u-1.2)/.3,look=(0,-.65) if u<1.35 else (.1,.05),head=(0,-.22+.25*smooth((u-1.3)/.25),.05),idle=.6)
    s.C['cindy'].pose(t,tx-1.35,ty-.35,.42,-.55,ex='curious',hl=(-.15,.42,-.3),hr=(.3,.5,.05),look=(.5,.3),head=(-.3,.12,0));s.breath('gran',2.1)
    s.camera((lerp(2.15,2.35,u/2),-2.95,lerp(2.1,1.98,u/2)),(2.45,-5.6,1.42),42,dof=(2.5,-5.5,1.3));s.li('K',(.4,-3.3,3),(2.5,-5.6,1.3),120,K1,.9);s.li('F',(5,-3,2),(2.5,-5.6,1.2),35,COLD,2);s.li('R',(3.6,-7.6,3.6),(2.5,-6,1.5),90,(1,.6,.3),.8);s.smoke((4,5));s.flakes(800)
# 11 --- nobody has ever finished one
@shot(19.62,21.4)
def s11(s,t,u):
    bite=ramp(u,.1,.3)*(1-ramp(u,1.05,1.2));sh=.07*math.sin(t*38)*bite*(u>.35);x,y=4.35,-4.3;K=s.C['kid'];hz=1.44;back=lerp(0,.34,1-bite);dn=smooth((u-1.15)/.25);cp=V((x+sh*.3,y+.60+back*.35,hz-.16-.42*dn))
    K.pose(t,x,y,None,0,lean=-.02-.10*bite*(u>.35)+.04*sh,twist=sh*.6,ex='bite' if u<1.05 else 'shock',ex2='deadpan' if u>1.05 else None,k=(u-1.25)/.2,wl=cp+V((-.27,-.02,.02)),wr=cp+V((.27,-.02,.02)),head=(sh,.05-.16*bite*(u>.35),sh*.8),look=(0,-.6 if u>1.15 else 0),idle=.3);s.use('cake',cp+V((0,0,-.1)),(-.95,0,.3),1.35)
    if u>.35 and u<1.1:
        for i in range(3):w=(t*3+i*.33)%1;s.puff((x+(-.3+.3*i),y+.45,1.5+.5*w),.15+.2*w,.3*(1-w),(.6,.65,.8),i,0)
    s.C['gran'].pose(t,2.55,-6.1,None,-.5,ex='stern',hl=(-.50,.18,-.50),hr=(.50,.18,-.50),look=(.5,0),head=(.35,0,0));s.camera((4.1,lerp(-1.95,-2.2,u/1.8),1.62),(4.2,-4.5,1.42),48,dof=(4.3,-4.0,1.4));s.li('K',(2.4,-2.2,3),(4.3,-4.2,1.4),110,K1,.9);s.li('F',(6.4,-2,2),(4.3,-4.2,1.3),40,COLD,2);s.li('R',(5.2,-6.6,3.4),(4.3,-4.4,1.5),90,(1,.6,.3),.8);s.smoke((5,4));s.flakes(800)
# 12 --- then, we waited
@shot(21.4,23.42)
def s12(s,t,u):
    k=u/2.02;s.camera((2.45,lerp(-1.1,-.3,k),2.75),(-.3,14,lerp(3.0,3.2,k)),31,hand=.6);army(s,t,'wait');s.night(3.3,1.5,(-26,26,30))
    for n,o in(('dad',0),('kevin',.7),('kid',1.2),('mom',.4),('v2',.9),('v1',1.5)):s.breath(n,1.9,off=o,a=.5)
    s.li('K',(6,-1,4.6),(0,4,1.2),120,K1,2);s.smoke((2,8,9,10,11),.3);s.mist(MIST,.15);s.flakes(1300,(14,16,11),wind=(-.25,.1),fall=.75)
# 13 --- the street lights went out
def lampsout(s,t,upto):
    """(lamp, time it dies)"""
    for i,td in upto:
        k=1 if t<td else (0 if t>td+.22 else (.0 if int((t-td)*30)%3==0 else .55));town.lampset(s.S['lamps'][i],k)
OUT=[(5,T('lights',5)+.02),(4,T('lights',6)+.02),(3,T('one')+.05),(2,T('by')+.05),(1,T('one2')+.05),(0,T('one2')+.25)]
def g_(t):return smooth((t-OUT[0][1])/.2)
@shot(23.42,25.66)
def s13(s,t,u):
    lampsout(s,t,OUT);s.night(1.5,1.2);k=u/2.2;s.camera((.15,lerp(1.5,2.2,k),2.45),(.0,30,lerp(3.4,3.0,k)),lerp(36,41,k),hand=.6);C=s.C;C['kid'].pose(t,.95,4.5,.42,0,ex='stern',hl=(-.3,.55,-.3),hr=(.3,.55,-.3),head=(-.06,.02+.05*g_(t),.04));C['dad'].pose(t,-1.15,4.3,None,0,ex='stern',lean=.08,head=(.1,0,0),hl=(-.3,.55,-.3),hr=(.3,.55,-.3));s.breath('kid',1.5,a=.5);s.breath('dad',1.9,a=.5);s.li('K',(3.5,3,3.5),(0,4.5,1.8),60,K1,1);s.li('F',(-3,6.5,3),(0,4.5,1.8),60,COLD,1.5);g=smooth((t-OUT[0][1]+.1)/.8)
    for i in range(14):s.puff((math.sin(i*2.1)*5,lerp(52,40,g)+i%4*2,1.5+i%5*1.3),6,.45*g,(.20,.27,.45),i+t*.1,i)
    s.smoke((8,9,10,11,12,13),.3);s.mist(MIST,.16);s.flakes(1200,wind=(-.4,-.8*g))
# 14 --- One. By. One.
@shot(25.66,28.84)
def s14(s,t,u):
    lv=1.0;lt=[T('one')+.05,T('by')+.05,T('one2')+.05]
    for td,v in zip(lt,(.58,.27,.0)):
        if t>td:lv=v if t>td+.16 else (v if int((t-td)*30)%2 else lv)
    lampsout(s,t,OUT);since=[t-x for x in lt];jolt=sum(math.exp(-q*7)*min(1,q*20) for q in since if q>0);C=s.C;fear=smooth((t-lt[1])/.5)
    lk=lerp(.0,.1,u/3);C['kid'].pose(t,.45,5.15,.38,0,ex='stern',ex2='scared',k=fear,look=(lk,.25),hl=(-.25,.5,-.28),hr=(.25,.5,-.28),drop=.05*jolt+.06*fear,head=(-.03,.05,0),mo=.0 if fear<.5 else .14)
    C['kevin'].pose(t,-.72,4.75,None,-.08,ex='scared',ex2='shock',k=fear,look=(.1,.1),hl=(-.12,.46,-.02),hr=(.14,.46,-.02),drop=.07*jolt+.05*fear,side=.05*math.sin(t*27)*.3*fear,head=(.02*math.sin(t*30)*fear,.05,0))
    C['dad'].pose(t,1.55,4.6,None,.1,ex='stern',ex2='puzzled',k=fear*.6,look=(-.05,.15),drop=.03*jolt,hl=(-.3,.5,-.3),hr=(.3,.5,-.3));C['gran'].pose(t,-1.85,4.35,.25,-.2,ex='stern',look=(.1,.1),drop=.03*jolt)
    s.use('block',(.45,5.15,.22),(0,0,.05),1.0)
    s.breath('kid',1.25,off=.2,a=.5);s.breath('kevin',.95,off=.4,a=.5);s.breath('dad',1.6,a=.4);s.night(1.2+.5*(1-lv),1.3);s.S['treelight'].data.energy=20
    s.camera((.42,lerp(8.5,7.5,u/3.2),2.05),(.3,5,1.9),43,dof=(.4,5.1,1.8),hand=.7);s.li('K',(2.6,9.0,4.2),(.2,5,1.7),270*lv,K1,.5);s.li('F',(-3.4,8.6,2.6),(0,5,1.7),42,COLD,2.5);s.li('R',(-.4,2,4),(.2,5,2),70*lv+18,(1,.55,.28) if lv>.1 else COLD,1);s.smoke((4,5,7),.25);s.flakes(900,wind=(-.3,-.5),fall=.8)
    for l in s.S['winl']:l.data.energy=19*(.35+.65*lv)
# 15 --- footprints, and nobody in them
@shot(28.84,30.52)
def s15(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    st=[.08+.31*i for i in range(5)];ks=[1 if i<4 else smooth((u-st[i-4])/.10) if i<9 else 0 for i in range(9)];s.prints_(ks);jolt=0;s.night(3.4,1.35,(-26,10,16),.012)
    for i in range(4):
        q=u-st[i]
        if q>0:jolt+=math.exp(-q*8)
        x,y=GPX(i+4);s.burst((x,y,.05),28.84+st[i]+.02,12,2.6,.62,(.44,.54,.82),i,9,.9,.9,cs=.4)
    for i in range(16):s.puff((((i%8)-3.5)*1.5+math.sin(t*.6+i)*.5,lerp(31,24,u/1.7)+(i%4)*1.5,1+(i%5)*1.25),4.6,.55,(.17,.23,.40),i+t*.1,i+t*.2)
    s.camera((.25,8.4,2.5),(-.02,15.6,.1),31,shake=.9*jolt*.5);s.li('R',(-5.5,13,1.7),(1,14.5,0),700,COLD,.5);s.li('K',(5,22,3),(0,16,0),700,(.6,.75,1),1);s.flakes(1500,wind=(-1,-2.5))
def GPX(i):return town.GP[i]
# 16 --- FIRE!
@shot(30.52,31.98)
def s16(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    f=T('fire',2);k=smooth((t-f+.18)/.16);K=s.C['kevin'];K.pose(t,-.35,5.05,None,0,ex='scared',ex2='scream',k=k,lean=-.10+.42*k,hr=(.35,lerp(.3,1.0,k),lerp(-.1,.30,k)),hl=(-.35,lerp(.4,.2,k),lerp(-.1,-.35,k)),head=(.03*math.sin(t*31)*k,.10*k,0),fl=(0,.15,0),fr=(0,-.15,0),talk=None,blink=False,idle=.6,mo=lerp(.16,1.0+.12*math.sin(t*25),k))
    s.C['kid'].pose(t,1.0,4.3,.3,.1,ex='scared',ex2='yell',k=k,hl=(-.3,.5,-.3),hr=(.35,.5,.2*k-.3));s.C['mom'].pose(t,-1.8,4.0,None,0,ex='stern',ex2='yell',k=k,hr=(.35,.45,.3*k-.3));s.breath('kevin',.8,a=.5)
    s.night(2.2,1.2);s.camera((-.05,lerp(8.0,7.15,smooth(u/.8)),2.25),(-.2,5.0,lerp(2.08,2.14,k)),43,dof=(-.35,5.4,2.1),shake=.35*k);s.li('K',(2.2,8.0,3.0),(-.3,5,2.1),90+70*k,K1,.7);s.li('F',(-3,8.2,2.6),(-.3,5,2),75,COLD,1.5);s.li('R',(.6,2.6,4),(-.3,5,2.2),130,(1,.5,.22),.8);s.flakes(1100,wind=(-.8,-2.4));s.smoke((4,5),.25)
# 17 --- everything we had
@shot(31.98,33.42)
def s17(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    src=army(s,t,'throw',skip=('gran',));volley(s,src,(.5,12.5,3.5));s.prints_([1]*9);f=cannonfire(s,t,32.3,1.2);s.cloud(CL,.95,flash=f*.6);s.night(2.4,1.25);s.camera((1.15,lerp(9.2,8.9,u),2.15),(.62,4.0,1.72),31,shake=.9*f+.1);s.li('K',(3.5,9,3.5),(0,4,1.5),150,(1,.6,.32),1);s.li('F',(-6,9,3),(0,4,1.5),110,COLD,2);s.li('R',(0,0,4.5),(0,4,1.5),160,(1,.5,.22),1.2);s.smoke((4,5,7),.25);s.flakes(1200,wind=(-1.2,-3))
# 18a -- snowballs
@shot(33.42,34.42)
def s18a(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    src=army(s,t,'throw',skip=('gran',));volley(s,src+[(x,y,z,p+.5) for x,y,z,p in src[:3]],(.3,12.2,3.6));G=s.G;G.sc=2.75;G.pose(t,.6,14.4,-.3,pi,lean=.1,hl=(-.75,.55,-.45+.1*math.sin(t*3)),hr=(.8,.75,.25+.2*math.sin(t*3+2)),ex='fear')
    hideface(s)
    for k_ in('uaL','uaR','laL','laR','haL','haR'):
        for o in G.p[k_].children_recursive:o.hide_render=True
    s.prints_([1]*9);s.cloud(CL,1.0,rad=4.6,h=8.2,flash=.25*max(0,math.sin(t*11)));s.night(2.6,1.25);s.camera((1.9,lerp(.6,1.0,u),2.55),(-.1,12,3.3),32,shake=.15);s.li('R',(-4,17.5,9),(.5,13,4),1500,COLD,3);s.li('K',(4,0,4),(0,4.5,1.5),170,(1,.55,.28),1.5);s.flakes(1300,wind=(-1.4,-3.2))
def hideface(s):
    """storm in front of his head: only antlers and bulk can be seen"""
    m=s.G.root.matrix_basis@s.G.p['head'].matrix_basis
    for o in s.G.H.children_recursive:
        if o.name.split('.')[0] not in('antl','bulbs','hair','hairb','hu'):o.hide_render=True
    c=m@V((0,.9,.5))
    for i in range(12):s.puff(c+V((1.1*math.sin(i*2.4+s.t),-.2*(i%3),1.0*math.cos(i*1.7+s.t*.7))),2.7,.95,(.17,.24,.41),i*3+s.t*.1,i+s.t*.3)
# 18b -- sleds
@shot(34.42,35.06)
def s18b(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    k=u/.64;y=lerp(3.6,11.5,k);z=1.3+4.6*k*(1-k)*1.35;s.use('sled',(-1.7,y,z),(.5-1.2*k,.18*math.sin(u*9),.15),1.35)
    for i in range(8):w=i*.05;q=k-w;yy=lerp(3.6,11.5,q);s.puff((-1.7+.1*math.sin(i*5),yy,1.15+6.2*q*(1-q)),.45+.16*i,.55*(1-i/8)*(q>0),(.55,.65,.9),i,i)
    C=s.C;C['v3'].pose(t,-2.3,4.6,None,-.1,lean=.35,hl=(-.3,.95,.0),hr=(.3,.95,.05),ex='yell',fl=(0,.25,0),fr=(0,-.25,0),blink=False);C['dad'].pose(t,-3.5,4.7,None,-.2,hl=(-.5,.3,.45),hr=(.5,.3,.45+.1*math.sin(t*20)),ex='yell');C['kid'].pose(t,1.4,4.0,.4,0,ex='joy',hr=(.5,.2,.5),hl=(-.5,.2,.5))
    s.prints_([1]*9);s.night(2.6,1.25);s.camera((-.55,9.6,1.0),(lerp(-1.6,-1.5,k),lerp(4.5,8.0,k),lerp(1.95,2.6,k)),30,shake=.2);s.li('K',(2.5,8.5,3),(-1.8,5,2),190,(1,.58,.3),1);s.li('F',(-5,9,2),(-2,5,2),90,COLD,2);s.li('R',(-1,1.4,4),(-2,5,2),170,(1,.5,.25),1);s.smoke((3,7),.25);s.flakes(1100,wind=(-1,-3))
# 19 --- even the snowmen: the big one
@shot(35.06,36.24)
def s19(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    hit=.74;G=s.G;G.sc=2.75;k=min(1,u/hit);k2=.55*k+.45*k*k*k if 0 else k;p=V((lerp(.1,.1,k),lerp(5.2,11.35,k2),1.4+3.2*k2+1.5*k2*(1-k2)))
    rec=max(0,u-hit);G.pose(t,.5,14.0,-.2,pi,lean=.12-.25*math.exp(-rec*5)*min(1,rec*14),hr=(.42,1.02,-.28),hl=(-1.0,.7,.3),hrot=((0,0,0),(1.9,0,0)),curl=(.3,.05),ex='fear');hideface(s)
    if u<hit:s.use('sman',p,(-1.15-.35*math.sin(u*6),.25*math.sin(u*5),u*2.2),1.05)
    for i in range(10):q=k-i*.03;s.puff((.1+.08*math.sin(i*4),lerp(5.2,11.35,q),1.4+3.2*q+1.5*q*(1-q)+.5),.4+.12*i,.5*(1-i/10)*(q>0)*(1 if u<hit else math.exp(-rec*5)),(.55,.66,.92),i,i)
    hp=(.1,11.5,4.95);s.burst(hp,35.06+hit,44,6.5,1.05,(.55,.66,.95),9,52,1.0,1.3,cs=1.5,dirv=(0,-2.5,.5));fl=math.exp(-rec*10)*(u>hit)
    s.cloud((.5,14.6,0),.9,rad=4.4,h=8.4,flash=fl*.5);s.prints_([1]*9);s.night(2.6,1.3);s.camera((lerp(3.5,2.7,k),lerp(3.6,6.0,k),lerp(2.2,2.5,k)),V((.1,lerp(6.6,12.2,smooth(k)),lerp(2.6,4.6,smooth(k)))),lerp(30,33,k),shake=1.1*fl+.08,roll=.06*math.sin(u*3));s.li('K',(5,5,4),(.1,10,4),520,(1,.6,.32),1.3);s.li('R',(-4,17,9),(.3,12,4),1700,COLD,2.5);s.li('F',(-5,6,5),(0,11,4),240,COLD,3);s.flakes(1300,wind=(-1,-3),slow=.6)
# 20 --- grandma loads the fruitcakes
@shot(36.24,39.0)
def s20(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    G=s.C['gran'];a=smooth((u-.75)/.45);b=smooth((u-1.75)/.3);c0=V((.0,5.72,1.50));mz=V((0,4.58,1.13));cp=c0.lerp(mz,a) if u<1.3 else mz.lerp(V((0,3.5,1.07)),smooth((u-1.25)/.18));look=(.0,-.35) if u<1.35 else (.0,.1)
    if u<1.5:s.use('cake',cp+V((0,0,-.10)),(-.9*a,0,.4),1.25)
    hh=smooth((u-1.35)/.3);pt=V((.62,.05,-.52));wl=cp+V((.26,.06,0));wr=cp+V((-.26,.06,0))
    G.pose(t,0,6.38-.15*a,None,pi,lean=.05+.28*a*(1-hh),ex='stern',ex2='grit' if u<1.6 else 'proud',k=(u-1.6)/.35 if u>1.6 else 0,look=look,head=(.10*hh,-.10*(1-hh)+.06*hh,.06*hh),idle=.6,fl=(0,.12,0),fr=(0,-.1,0),**(dict(wl=wl,wr=wr) if hh<=0 else dict(wl=wl.lerp(G_side(-1),hh),wr=wr.lerp(G_side(1),hh))))
    f=max(0,math.sin(t*7.3))**8;s.cloud((.3,15.5,0),.95,rad=5,h=8,flash=.5*f);s.C['kid'].pose(t,-1.15,4.15,None,-1.0,ex='curious',hl=(-.3,.5,-.3),hr=(.3,.5,-.3),look=(-.4,.2))
    s.breath('gran',1.3,a=.45);s.prints_([1]*9);s.night(2.4,1.25);s.camera((lerp(.95,.72,u/2.7),lerp(3.15,3.55,u/2.7),1.72),(-.05,6.2,lerp(1.50,1.62,u/2.7)),31,dof=(0,6.1,1.6),shake=.35*f);s.li('K',(2.1,4.2,3.1),(0,6.3,1.6),95,K1,.6);s.li('F',(-2.6,4.0,1.6),(0,6.2,1.5),30,(1,.5,.25),1);s.li('R',(-1.6,9.2,4),(0,6.3,1.7),330+900*f,COLD,1);s.flakes(1200,wind=(-.8,-3))
def G_side(q):return V((-q*.56,6.15,1.05))
# 21 --- into the snow
@shot(39.0,40.28)
def s21(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    for i in range(6):
        k=(u-.06*i)/.86
        if 0<k<1:
            y=lerp(4.8,13.6,k);p=(math.sin(i*2.3)*.95*k+.1,y,1.3+3.0*k+1.9*k*(1-k)*2+.45*math.cos(i*3.1)*k);s.use('cake',p,(t*6+i,t*4+i*2,i),1.5)
            for j in range(3):s.puff((p[0],y-.35*j-.3,p[2]-.1*j),.35+.1*j,.22*(1-j/3),(.55,.62,.85),i+j,j)
        q=39.0+.06*i+.86
        if t>q:s.puff((math.sin(i*2.3)*.95+.1,12.1,4.3+.45*math.cos(i*3.1)),.8+2.6*min(1,(t-q)*3),.6*max(0,1-(t-q)*2.4),(.52,.60,.85),i,t)
    s.cloud((.3,14.6,0),1.0,rad=4.9,h=8.4,n=66);fl=cannonfire(s,t,39.0,.8);s.prints_([1]*9);s.night(2.6,1.3);s.camera((.95,lerp(3.4,6.1,smooth(u/1.28)),lerp(2.3,2.8,u)),(.1,14,lerp(3.0,4.1,smooth(u/1.0))),31,shake=.8*fl+.06);s.li('K',(3,4,4),(0,10,3.5),330,(1,.62,.34),1.5);s.li('R',(-5,17,9),(0,13,4),1300,COLD,3);s.flakes(1300,wind=(-.8,-2.6))
# 22 --- and they never came out
@shot(40.28,41.86)
def s22(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    k=smooth((u-.35)/.3);s.C['kid'].pose(t,.55,5.05,.40,0,ex='curious',ex2='puzzled',k=k,hl=(-.42,.48,-.25),hr=(lerp(.35,.33,k),lerp(.5,.18,k),lerp(-.25,.68,k)),look=(lerp(-.2,.15,k),.18),head=(-.05+.06*k,.05,.20*k));s.use('block',(.55,5.05,.24),(0,0,.1),1.0);s.C['dad'].pose(t,-.75,4.55,None,-.05,ex='puzzled',hl=(-.3,.5,-.3),hr=(.3,.5,-.3),look=(lerp(0,.55,smooth((u-.9)/.2)),lerp(.1,-.3,smooth((u-.9)/.2))),head=(-.25*smooth((u-.9)/.25),0,0));s.C['gran'].pose(t,1.85,4.2,.35,.15,ex='stern',look=(-.1,.1))
    s.breath('kid',1.4,a=.45);s.breath('dad',1.7,off=.5,a=.4);s.night(1.9,1.25);s.camera((.45,lerp(8.2,7.7,u/1.6),2.1),(.3,5,1.98),48,dof=(.5,5.2,1.9));s.li('K',(2.8,8.2,3.3),(.4,5,1.8),125,K1,.9);s.li('F',(-3,8,2.5),(.2,5,1.8),70,COLD,2);s.li('R',(0,2.4,4),(.4,5,2),90,(1,.55,.28),1);s.smoke((4,5),.25);s.flakes(900,fall=.8)
# 23/24 - the hand
HP=V((3.3,3.95,.02))
def handrig(s,t,reach,grab,lift,x=3.35):
    """only the arm is real; the rest of him stays in the storm. returns present position"""
    G=s.G;G.sc=2.75;tp=V((3.3,4.15,1.75));over=V((3.35,5.75,3.05));far=V((3.5,8.6,3.9));w=far.lerp(over,smooth(min(1,reach*1.6)));w=w.lerp(tp,smooth(max(0,reach*1.6-.6)/1.0)) if reach>.375 else w;up=V((3.6,7.4,4.1));wr=w.lerp(tp+V((0,.4,1.6)),smooth(min(1,lift*1.5))).lerp(up,smooth(max(0,lift-.35)/.65)) if lift>0 else w
    G.pose(t,x-1.55,7.75,-.9,pi,lean=.72,hr=None,wl=tuple(wr),hl=None,hrot=((lerp(-.1,.95,smooth(reach*1.2)),0,0),(0,0,0)),curl=(lerp(.12+.10*math.sin(t*4),.62,grab),.3));G.only(('uaL','laL','haL'));m=G.root.matrix_basis@G.p['haL'].matrix_basis;h=m@V((0,.10,-.60));return h+V((0,0,-.42))
@shot(41.86,44.62)
def s23(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    r=min(1,max(0,(u-.25)/2.3));handrig(s,t,r,0,0);k=max(0,u-.95);ru=min(1.25,k);w=walk(t,1.75) if 0<k<1.25 else {};y=3.9-1.15*ru;s.C['kevin'].pose(t,lerp(1.75,1.35,ru/1.25),y,None,lerp(-.3,pi+.15,smooth((u-.7)/.35)),ex='scared',ex2='scream',k=(u-.75)/.2,hl=(-.35,.35,.62+.1*math.sin(t*15)) if k>0 else (-.3,.5,0),hr=(.35,.35,.62-.1*math.sin(t*15)) if k>0 else (.3,.5,0),lean=.12*(k>0),blink=False,mo=.95 if k>0 else .2,**w);w=walk(t,1.7,ph=.3) if 0<k<1.1 else {};s.C['v2'].pose(t,lerp(4.75,5.25,min(1,k)),4.0-1.0*min(1.1,k),None,lerp(.3,pi-.35,smooth((u-.65)/.4)),ex='shock',ex2='scream',k=(u-.8)/.2,hl=(-.5,.45,.1),hr=(.5,.45,.15),blink=False,**w)
    for i in range(20):s.puff((3.4+2.6*math.sin(i*2.3+t*.4),8.0+.5*(i%4),1.2+(i%7)*.95),3.1,.78,(.15,.21,.37),i+t*.1,i+t*.2)
    for i in range(6):
        t0=41.86+.95+.13*i;s.burst((3.35+(i-3)*.22,5.9,1.75),t0,3,1.4,.55,(.5,.6,.86),i,4,life=.8,cs=.45)
    for i in range(12):
        w=(t*1.3+i*.083*1.7)%1
        if u>.7:s.use('chunk',(3.3+.5*math.sin(i*3.7),lerp(5.7,4.4,r)+.3*math.cos(i*2),max(.1,3.0-2.9*w*w)),(i,w*6,0),.28)
    s.night(2.6,1.3,(-20,20,26));s.camera((lerp(2.25,2.45,u/2.8),lerp(.4,.8,u/2.8),1.15),(3.3,5.3,lerp(2.35,1.65,smooth(u/2.4))),31,shake=.25*max(0,1-abs(u-1.1)*3));s.li('K',(1.0,1.8,3.4),(3.4,5.4,2),260,K1,1);s.li('F',(6.5,2,2.5),(3.4,5,1.6),90,COLD,2);s.li('R',(5,8.4,6),(3.4,5.5,2),420,COLD,1.2);s.flakes(1100,wind=(-.5,-1.8))
@shot(44.62,46.55)
def s24(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    g=smooth((u-.10)/.38);l=min(1,max(0,(u-.72)/.95));p=handrig(s,t,1,g,l)
    if l>0:H=s.S['hero'];H.location=HP.lerp(p,smooth(min(1,l*7)));H.rotation_euler=(.25*l,.15*math.sin(u*9)*l,.3)
    for i in range(20):s.puff((3.4+2.8*math.sin(i*2.3+t*.4),8.2+.5*(i%4),1.2+(i%7)*.95),3.1,.8,(.15,.21,.37),i+t*.1,i+t*.2)
    for i in range(4):s.burst((3.3,4.0,.15),44.62+.74,3,1.3,.5,(.55,.65,.9),i+30,4,life=.7,cs=.4)
    j=smooth((u-.95)/.25);s.C['kid'].pose(t,1.85,3.1,.02+.35*max(0,math.sin((u-.95)*6.5))*(u>.95 and u<1.45),-.95,ex='shock',ex2='yell',k=(u-.8)/.2,hl=(-.3,lerp(.5,.85,j),lerp(-.2,.55,j)),hr=(.3,lerp(.5,.85,j),lerp(-.2,.55,j)),head=(0,.3*j,0),lean=.12*j)
    s.night(2.6,1.3);s.camera((lerp(5.1,4.9,u/1.9),1.55,lerp(.95,1.15,u)),V((3.1,4.2,lerp(.85,1.9,smooth((u-.7)/.8)))),30);s.li('K',(5.4,2.0,3.4),(3.2,4,1),190,K1,.9);s.li('F',(1,1,2),(3,4,1),70,COLD,2);s.li('R',(3.5,8.2,5.5),(3.3,4.5,1.5),380,COLD,1);s.flakes(1000,wind=(-.5,-1.5))
# 25 --- Cindy wakes up
@shot(46.55,48.3)
def s25(s,t,u):
    for o in s.door.children:o.hide_render=False
    rub=math.sin(t*9)*.05;w=walk(t,1.0,.20,.08) if u<.95 else dict(fl=(0,0,0),fr=(0,.05,0));x=lerp(6.95,6.45,smooth(u/1.0));f=max(0,math.sin(t*6.1))**7
    s.C['cindy'].pose(t,x,-3.5,.22 if x>6.55 else None,pi/2,ex='sleepy',eo=.05 if 1 else 0,eo2=.45+.25*smooth((u-1.1)/.3),hr=(.17+rub,.50,.43+rub*.5),hl=(-.30,.20,-.55),head=(.06*math.sin(t*2),-.03,-.10),blink=False,**w)
    s.night(1.2,.9);s.camera((lerp(3.6,4.0,u/1.75),-3.15,1.15),(7,-3.52,1.20),37,dof=(6.5,-3.5,1.1));s.li('K',(7.1,-3.4,2.3),(5.6,-3.5,.6),130,(1,.62,.28),.9);s.li('F',(4.2,-1.2,2.2),(6.5,-3.5,1.1),50+80*f,(1,.72,.5),1.0);s.li('R',(4.6,-5.6,2),(6.5,-3.5,1),22,COLD,1.5)
    s.smoke((0,),.25);s.flakes(900,fall=.8);s.breath('cindy',1.5,off=.3)
# 26 --- what she saw
@shot(48.3,50.02)
def s26(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    s.S['hero'].hide_render=True  # he already took the present
    G=s.G;G.sc=2.75;G.pose(t,1.3,12.6,-.4,pi,lean=.08,head=(.12*math.sin(t*1.5),0,0),ex='neutral',crumbs=False);
    for o in G.root.children_recursive:
        if o.name.split('.')[0] not in('beard','mous'):o.hide_render=True
    c=G.root.matrix_basis@G.p['head'].matrix_basis
    for i in range(34):s.puff((1.3+3.6*math.sin(i*2.4+t*.35),14.4+(i%3)*.6,.8+(i%9)*1.05),3.6,.85,(.16,.23,.40),i*1.3+t*.08,i+t*.15)
    for i in range(13):s.puff(c@V((.42*math.sin(i*2.4+t*.5),.62,.62+.34*math.cos(i*1.9))),2.0,.9,(.19,.27,.46),i*2.3+t*.1,i+t*.2)
    for i in range(7):s.puff((1.3+2.2*math.sin(i*2.1+t*.5),11.2,1+i*.9),2.4,.2,(.25,.34,.55),i*2.3+t*.1,i)
    s.prints_([1]*9);s.night(2.6,1.2);s.li('K',(4,6.5,5),(1.3,11.5,5.3),750,(.8,.88,1),1.5);s.camera((4.4,lerp(.2,.8,u/1.7),1.35),(1.6,11,lerp(4.5,5.0,smooth(u/1.5))),lerp(34,40,u/1.7),hand=1.6);s.flakes(1400,wind=(-.6,-1.6));s.blur=5.5*(1-smooth((u-.35)/.9))+1.0;s.lid=max(0,1-abs(u-.42)/.16,1-u/.18)
# 27 --- Santa? Why are you taking my present?
@shot(50.02,53.3)
def s27(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    sa=T('santa',8);wh=T('santa',9);end=B['santa'][1];k=smooth((t-wh)/.35);tk=env(t) if t>sa-.05 else 0
    s.C['cindy'].pose(t,3.9,1.0,None,0,ex='curious' if t<end else 'sad',ex2='sad' if t<end else None,k=k*.75,talk=tk,look=(-.05,.45),head=(.0,.17,.10*k),hl=(-.18,.42,-.42),hr=(lerp(.38,.34,k),lerp(.12,.62,smooth((t-wh-.5)/.3)*(1-smooth((t-end)/.5))),lerp(-.6,-.22,smooth((t-wh-.5)/.3)*(1-smooth((t-end)/.5)))),idle=.8)
    s.breath('cindy',1.9);s.night(2.0,1.15);s.camera((lerp(4.2,4.1,u/3.3),lerp(3.6,2.95,smooth(u/3.3)),1.18),(3.88,1.0,lerp(1.14,1.22,u/3.3)),50,dof=(3.9,1.3,1.2),hand=.5);s.li('K',(2.2,3.4,2.6),(3.9,1.1,1.1),52,(.72,.82,1),.9);s.li('F',(5.8,2.8,1.4),(3.9,1,1.1),16,K1,1.5);s.li('R',(5.3,-1.0,2.6),(3.9,1,1.2),85,(1,.6,.28),.7);s.smoke((4,5,7),.25);s.flakes(700,fall=.55,wind=(-.1,0))
# 28 --- everything stopped
@shot(53.3,54.74)
def s28(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    army(s,t,'freeze',skip=('gran','kid'),ex=dict(dad='shock',kevin='shock',v1='shock',v2='shock',v3='shock',mom='shock'),lookx=-.18);C=s.C;C['kid'].pose(t,1.5,4.05,.42,0,ex='shock',hl=(-.3,.5,-.3),hr=(.55,-.1,.45),head=(-.1,.1,0),idle=.3);C['gran'].pose(t,.95,1.9,None,0,ex='curious',hl=(-.25,.5,-.35),hr=(.25,.5,-.35),idle=.3);s.use('cake',(.95,2.33,1.30),(0,0,0),1.1)
    K=C['kevin'];h=K.root.matrix_world@K.p['haR'].matrix_basis@V((0,.06,-.24));d=max(0,u-.55);s.use('ball',h if d<=0 else V((h.x,h.y+.1*d,max(wallz(-2.75)*0+1.95,h.z-4.9*d*d))),(0,0,0),.9)
    for n in('dad','v1','v2','v3','mom'):
        h=C[n].root.matrix_world@C[n].p['haR'].matrix_basis@V((0,.06,-.24));s.use('ball',h,(0,0,0),.9)
    s.night(2.5,1.35);s.camera((lerp(-1.2,-.8,u/1.4),9.3,2.7),(-.35,4.4,1.78),35,hand=.4);s.li('K',(5,10,5),(0,4.6,1.7),330,(1,.68,.42),1.6);s.li('F',(-6,10,4),(0,4.6,1.7),170,COLD,2.5);s.li('R',(0,0,5),(0,4.4,1.8),150,(1,.55,.28),1.5);s.smoke((4,5,7,3),.25);s.flakes(900,fall=.28,wind=(0,0),box_=(12,15,10))
# 29 --- he turned around
def sackat(s,t,p,rz=0):s.G.sackhide(False);s.G.sack.location=p;s.G.sack.rotation_euler=(0,.06*math.sin(t*1.5),rz);s.G.sack.scale=(1.0,)*3
GX,GY=2.6,10.6
@shot(54.74,55.95)
def s29(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    k=smooth((u-.12)/.85);yaw=lerp(.35,pi,k);hk=smooth((u-.0)/.7);G=s.G;G.sc=2.75;stp=math.sin(pi*k);G.pose(t,GX,GY,-.3,yaw,lean=.05+.12*k,head=(-.55*(hk-k),.0,0),hr=(.55,.75,-.25),hl=(-.9,.1,-.75),curl=(.6,.55),ex='neutral',ex2='startled',k=(u-.55)/.3,look=(0,-.5*k),fl=(0,.0,.12*max(0,math.sin(k*2*pi))),fr=(0,0,.12*max(0,-math.sin(k*2*pi))),blink=False);holdpresent(s,'R');sackat(s,t,(GX+2.4,GY+1.6,-.1))
    s.C['cindy'].pose(t,3.45,1.35,None,.12,ex='curious',hl=(-.25,.3,-.5),hr=(.3,.1,-.65),head=(0,.35,0));s.prints_([1]*9)
    for i in range(10):s.puff((GX+4*math.sin(i*2.2),GY-1.5,.6+.3*(i%3)),3,.22,(.28,.37,.58),i+t*.1,i)
    s.night(2.8,1.35,(-20,8,26));s.camera((3.95,lerp(-1.2,-.9,u),1.2),(GX+.45,GY,lerp(3.4,3.6,k)),30);s.li('K',(-.5,4.5,5.5),(GX,GY,5),1050*smooth(.25+k),(1,.70,.42),1.5);s.li('R',(6,14.5,9),(GX,GY,5.5),1900,COLD,2);s.li('F',(4.8,-1.5,3),(3.4,1.3,1),30,K1,1);s.flakes(900,fall=.45,wind=(0,0),box_=(12,15,11))
def holdpresent(s,S='R'):
    G=s.G;m=G.root.matrix_basis@G.p['ha'+S].matrix_basis;H=s.S['hero'];p=m@V((0,.16,-.62));H.location=p+V((0,0,-.25));H.rotation_euler=(0,0,.3);return p
def facecam(s,t,d,side,up,lens,ty=.42,focus=True,**k):
    G=s.G;m=G.root.matrix_basis@G.p['head'].matrix_basis;c=m@V((0,.1,ty*1.14));f=(m.to_3x3()@V((0,1,0)));f.z=0;f.normalize();r=V((-f.y,f.x,0));p=c+f*d+r*side+V((0,0,up));s.camera(p,c,lens,dof=(c+f*1.3) if focus else None,f=4,**k);return c,f,r
# 30 --- covered in crumbs
@shot(55.95,57.62)
def s30(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    G=s.G;G.sc=2.75;gl=smooth((u-.75)/.25);G.pose(t,GX,GY,-.3,pi,lean=.17,ex='startled',ex2='shy',k=(u-.85)/.35,look=(lerp(-.15,.5,gl),lerp(-.45,-.15,gl)),head=(.06*gl,-.08-.05*gl,.03),hr=(.35,.70,-.35),hl=(-.35,.70,-.35),curl=(.6,.6),mo=lerp(.4,.0,smooth((u-.6)/.2))+.10*abs(math.sin(t*15))*(.25<u<.75))
    c,f,r=facecam(s,t,lerp(5.3,4.75,u/1.7),.55,-.35,36,.45,hand=.5)
    for i in range(5):
        q=u-.35-.17*i
        if 0<q<1.2:s.use('chunk',c+f*1.55+V((.3*math.sin(i*2.3),0,-.55-2.6*q*q)),(q*8,q*6,i),.16).data.materials[0]
    s.night(2.6,1.3,(-12,-6,20));s.li('K',c+f*5-r*3.4+V((0,0,1.6)),c,560,(1,.72,.45),1.2);s.li('F',c+f*4+r*4-V((0,0,1)),c,150,COLD,2);s.li('R',c-f*4+r*2.5+V((0,0,3.5)),c,1100,COLD,1.5);s.mist([(GX-4,GY+4,3),(GX+4,GY+5,5)],.25,7);s.flakes(700,fall=.45,wind=(0,0))
    bp=c+f*1.5-V((0,0,.35));w=(u+.2)%1.6
    for i in range(4):s.puff(bp+f*(.5*w+.1*i)+V((0,0,-.1+.2*w)),.4+.7*w,.10*max(0,1-w/1.5)*min(1,w*6),(.36,.45,.66),i*3,i)
# 31 --- huge him, tiny her
@shot(57.62,59.08)
def s31(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    k=smooth(u/1.1);G=s.G;G.sc=2.75;[setattr(o,'hide_render',True) for o in s.S['cannon']['root'].children_recursive];G.pose(t,2.4,9.2,-.3,pi,lean=lerp(.2,.62,k),drop=lerp(.1,.42,k),head=(0,-.05,.08*k),ex='shy',look=(0,-.5),hl=(-.25,.72,-.5),hr=(.25,.72,-.5),curl=(.6,.6));sackat(s,t,(5.4,11,-.1))
    s.S['hero'].hide_render=True;s.C['cindy'].pose(t,1.75,4.05,.52,-.15,ex='curious',hl=(-.25,.35,-.45),hr=(.3,.2,-.6),head=(0,.38,0));s.use('block',(1.75,4.05,.3),(0,0,.1),1.1);s.use('block',(1.45,3.6,.12),(0,0,.5),.8);s.C['kid'].pose(t,3.3,2.6,None,.3,ex='shock',hl=(-.3,.5,-.3),hr=(.3,.5,-.3),head=(0,.3,0));s.prints_([1]*9)
    s.night(2.8,1.35,(-22,14,24));s.camera((-2.3,lerp(3.7,4.0,k),2.5),(2.2,6.3,2.95),25,hand=.5);s.li('K',(-1.5,3.0,5.5),(3,7,3.6),650,(1,.70,.42),1.5);s.li('R',(7,12,8),(3,8,4.5),1500,COLD,2);s.li('F',(0,1,3),(3,3.5,1.4),70,K1,1);s.smoke((2,8),.25);s.mist([(0,14,1),(6,15,1.5),(3,20,2)],.22,7);s.flakes(900,fall=.45,wind=(0,0),box_=(13,15,11))
# 32 --- I was just looking for the fruitcake
@shot(59.08,61.5)
def s32(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    e=B['said'][1];k=smooth((t-T('said',12))/.3);G=s.G;G.sc=2.75;tw=.05*math.sin(t*5);G.pose(t,3.0,9.2,-.3,pi,lean=.50,drop=.38,head=(.05*math.sin(t*1.1)-.06,-.10-.10*smooth((t-e)/.3),.07),ex='shy',ex2='ashamed',k=(u-.9)/.6,talk=min(1,1.9*env(t)) if t<e+.1 else None,look=(lerp(.35,-.05,smooth((u-.25)/.2)) if t<e else .45,-.35-.25*(t>e)),hl=(-.20+tw,.80,-.28),hr=(.20+tw,.80,-.31),curl=(.75,.75));s.S['hero'].hide_render=True
    c,f,r=facecam(s,t,lerp(6.0,5.3,u/2.4),-.9,-.75,35,.34,hand=.5);s.night(2.6,1.3,(-12,-6,20));s.li('K',c+f*5+r*3.2+V((0,0,1.4)),c,600,(1,.72,.45),1.2);s.li('F',c+f*4-r*4-V((0,0,1)),c,160,COLD,2);s.li('R',c-f*4-r*2.5+V((0,0,3.5)),c,1100,COLD,1.5);s.mist([(-1,15,3),(7,16,5)],.25,7);s.flakes(700,fall=.45,wind=(0,0))
    bp=c+f*1.5-V((0,0,.35));w=u%1.3
    for i in range(3):s.puff(bp+f*(.5*w+.1*i)+V((0,0,-.1+.2*w)),.35+.6*w,.08*max(0,1-w/1.2)*min(1,w*6),(.36,.45,.66),i*3,i)
# 33 --- he gives it back
@shot(61.5,63.42)
def s33(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    k=smooth(u/1.05);rel=smooth((u-1.1)/.3);back=smooth((u-1.3)/.5);pr=V((3.35,4.6,1.95)).lerp(V((3.35,4.15,.05)),k);G=s.G;G.sc=2.75;w=pr+V((0,.20,1.73))+V((.1,.9,.9))*back;G.pose(t,3.0,8.05,-.5,pi,lean=.66,drop=.45,head=(0,.12,.05),ex='shy',ex2='soft',k=(u-.7)/.5,look=(.1,-.6),wl=tuple(w),hr=(.75,.5,-.5),curl=(lerp(.6,.2,rel),.4),hrot=((.95-.5*back,0,0),(0,0,0)));H=s.S['hero'];hp=G.root.matrix_basis@G.p['haL'].matrix_basis@V((0,.10,-.60))+V((0,0,-.42));H.location=hp.lerp(V((3.35,4.15,.05)),smooth((u-.80)/.25));H.rotation_euler=(0,0,.3)
    s.C['cindy'].pose(t,4.35,2.75,None,.38,ex='curious',ex2='joy',k=(u-.75)/.35,hl=(-.22,.42,-.35),hr=(.3,lerp(.3,.6,k),-.25),look=(-.35,lerp(.3,.0,k)),head=(-.30,.08,0));s.burst((3.35,4.15,.08),61.5+1.0,5,1.0,.4,(.55,.65,.9),4,5,cs=.35)
    s.night(2.4,1.3);s.camera((1.65,lerp(1.15,1.35,u/1.9),1.35),(3.95,4.5,1.68),27,hand=.5);s.li('K',(1.6,1.6,3.6),(3.8,4,1.4),210,(1,.72,.45),1);s.li('R',(6.6,6,4.5),(3.8,4,1.6),260,COLD,1);s.li('F',(.5,3,5),(3.4,7.5,4),260,(1,.7,.45),2);s.flakes(800,fall=.45,wind=(0,0))
# 34 --- Grandma's fruitcake
@shot(63.42,65.66)
def s34(s,t,u):
    for l in s.S['lamps']:town.lampset(l,0)
    k=smooth(u/.55);G=s.G;G.sc=2.75;[setattr(o,'hide_render',True) for o in s.S['cannon']['root'].children_recursive];G.pose(t,2.0,8.9,-.4,pi,lean=.60,drop=.38,ex='soft',ex2='joy',k=(u-.5)/.45,look=(-.05,-.55),head=(.08*math.sin(t*2.2)*k,-.05,.10*math.sin(t*2.2)*k),hl=(-.20,.66,-.42+.04*math.sin(t*9)*k),hr=(.20,.66,-.45+.04*math.sin(t*9)*k),curl=(.5,.5));gx=1.25
    s.C['gran'].pose(t,gx,4.15,.42,-.42,ex='smile',lean=-.05,hl=(-.24,.52,lerp(-.3,.74,k)),hr=(.24,.52,lerp(-.3,.74,k)),head=(.35,.10,0),look=(.3,.1));C=s.C['gran'];a=C.root.matrix_world@C.p['haL'].matrix_basis@V((0,.1,-.2));b=C.root.matrix_world@C.p['haR'].matrix_basis@V((0,.1,-.2));s.use('cake',(a+b)/2+V((0,0,.02)),(0,0,t*.2),1.55);s.S['hero'].location=(4.9,3.2,.03)
    s.C['cindy'].pose(t,2.75,3.5,.45,.1,ex='joy',hl=(-.3,.45,.05+.1*abs(math.sin(t*7))),hr=(.3,.45,.05+.1*abs(math.sin(t*7))),head=(0,.33,0));s.night(2.5,1.35);s.camera((-2.3,lerp(3.0,3.2,u/2.2),2.3),(1.55,6.0,lerp(2.75,2.9,k)),27,hand=.5);s.li('K',(-1.8,4.6,4.8),(1.9,7.6,4),560,(1,.72,.42),1.3);s.li('F',(-.9,2.2,2.4),(1.3,4.1,1.7),55,K1,.8);s.li('R',(5.5,11,7.5),(2,8,4.5),1100,COLD,2);s.flakes(900,fall=.5,wind=(0,0))
# 35 --- next year
def party(s,t,skip=()):
    C=s.C;P=dict(dad=(-3.9,4.5,0),kevin=(-2.5,4.95,0),v1=(-5.2,4.2,0),v2=(3.4,4.7,0),v3=(4.8,4.3,0),mom=(-1.25,3.5,0),cindy=(2.35,4.55,.55))
    for i,(n,(x,y,z)) in enumerate(P.items()):
        if n in skip:continue
        j=abs(math.sin(t*5.2+i*1.1));C[n].pose(t,x,y,float(town.height(x,y))+z+.10*j,.0,ex='joy',hl=(-.5,.25,.42+.22*j),hr=(.5,.25,.42+.22*(1-j)),head=(.08*math.sin(t*3+i),.08,.08*math.sin(t*4+i)),mo=.45+.25*math.sin(t*11+i),drop=.06*(1-j))
def bright(s):
    s.night(2.6,1.9,(-22,18,24),.010,(.07,.08,.20));s.S['treelight'].data.energy=160
    for l in s.S['lamps']:town.lampset(l,1.3)
    for l in s.S['winl']:l.data.energy=55
@shot(65.66,67.55)
def s35(s,t,u):
    bright(s);party(s,t);s.C['gran'].pose(t,-.05,5.75,None,pi-.15,ex='joy',hl=(-.24,.55,-.1),hr=(.24,.55,-.1),lean=.1+.1*math.sin(t*4),head=(.1,0,.05)) if 0 else None
    s.C['kid'].pose(t,1.2,4.0,None,.08,ex='smile',ex2='proud',k=(u-1)/.5,talk=env(t),hl=(-.80,.25,.0),hr=(.5,.2,.35+.1*math.sin(t*6)),head=(-.04,.05,.05));s.C['gran'].pose(t,.62,2.35,.5,0,ex='joy',hl=(-.24,.5,.15),hr=(.24,.5,.15),mo=.3);s.use('cake',(.62,2.86,1.72),(0,0,t),1.3)
    s.breath('kid',1.8);s.camera((lerp(1.0,.55,u/1.9),lerp(8.3,7.7,u/1.9),1.95),(.3,4,1.66),34);s.li('K',(4,8.6,4),(.3,4.2,1.5),260,K1,1.4);s.li('F',(-4.5,8.6,3),(.3,4.2,1.5),90,(.7,.75,1),2.5);s.li('R',(0,0,5),(0,4,1.7),200,(1,.6,.3),1.5);s.smoke((4,5,6,7,3,1));s.flakes(900,fall=.7,wind=(-.1,0))
@shot(67.55,69.02)
def s35b(s,t,u):
    bright(s);tf=T('now',9)+.04;party(s,t);s.C['kid'].pose(t,1.35,3.5,None,.15,ex='joy',hl=(-.5,.3,.5),hr=(.5,.3,.5),mo=.6);f=cannonfire(s,t,tf,1);s.C['gran'].pose(t,.95,1.9,.3,0,ex='proud',hl=(-.3,.4,.2),hr=(.3,.4,.2))
    k=(t-tf)/.95
    if 0<k<1.4:
        p=V((.0-.2*k,4.7+9.5*k,1.25+6.5*k-1.2*k*k));s.use('cake',p,(t*7,t*3,0),1.6)
        for j in range(7):q=k-.04*j;s.puff((-.2*q,4.7+9.5*q,1.25+6.5*q-1.2*q*q),.4+.1*j,.35*(1-j/7)*(q>0),(1.0,.75,.5),j,j)
    s.camera((.95,lerp(8.3,8.8,u/1.4),2.25),(lerp(.62,.35,u),lerp(3.9,5.6,smooth((u-.75)/.5)),lerp(1.65,3.0,smooth((u-.75)/.5))),31,shake=.9*f);s.li('K',(3.4,8.6,3.6),(.3,4.2,1.6),260,K1,1.3);s.li('F',(-5,8.6,3),(.3,4.2,1.5),100,(.7,.75,1),2.5);s.li('R',(0,0,5),(0,4,1.7),200,(1,.6,.3),1.5);s.smoke((4,5,6,7,3,0));s.flakes(900,fall=.7,wind=(-.1,0))
# 36 --- he just opens wide
@shot(69.02,DUR+.1)
def s36(s,t,u):
    X=300;G=s.G;G.sc=2.75;op=smooth((t-T('wide',2)+.25)/.45);s.night(3.0,1.7,(X-14,16,16),.004,(.05,.08,.2));s.S['sun'].location=(-14,16,16);aim(s.S['sun'],(0,0,0))
    G.pose(t,X,0,-.95,0,lean=.06-.12*op,drop=.30,head=(0,.16*op,.05*(1-op)),ex='joy',ex2='wide',k=op,look=(0,.35*op),hl=(-.55,.62,-.30+.12*op),hr=(.55,.62,-.30+.12*op),curl=(.35,.35),fl=(-.1,.45,.0),fr=(.1,.45,.0));sackat(s,t,(X+2.9,-1.6,.1),.5);m=G.root.matrix_basis@G.p['head'].matrix_basis;mo=m@V((0,.50*1.14+.06,.19*1.14));inn=m@V((0,.30*1.14+.06,.17*1.14))
    tm=70.72;a=V((X+2.2,15.5,9.4));kk=(t-69.35)/(tm-69.35);zoom=smooth((t-70.25)/.62)
    if 0<kk<1:
        p=a.lerp(mo,kk)+V((0,0,2.4*kk*(1-kk)));s.use('cake',p,(t*7,t*4,0),1.55)
        for j in range(5):q=kk-.03*j;s.puff(a.lerp(mo,q)+V((0,0,2.4*q*(1-q))),.25+.07*j,.2*(1-j/5)*(q>0),(.8,.75,.8),j,j)
    f=(m.to_3x3()@V((0,1,0))).normalized();cs=V((X+1.1,11.8-.5*u,3.9));ce=mo+f*.10;cam=cs.lerp(ce,zoom**1.6);tg=V((X,0,3.9)).lerp(inn-f*1.0,smooth(zoom*1.6));s.camera(cam,tg,lerp(33,24,zoom),hand=1-zoom)
    bx=X;s.li('K',(bx-5,8,7),(bx,0,5),1100*(1-.3*zoom),(1,.72,.42),1.5);s.li('F',(bx+6,7,3),(bx,0,4),240,COLD,3);s.li('R',(bx+4,-6,9),(bx,0,5),1500,COLD,2);s.li('P',(bx-4.6,2.6,1.2),(0,0,0),160,(1,.55,.25),.4)
    s.flakes(900,fall=.6,wind=(-.2,0));s.fade=smooth((t-70.80)/.28)
SH.sort(key=lambda x:x[0])
def frame(s,f):
    t=f/FPS
    for a,b,fn in SH:
        if a<=t<b:break
    s.begin(t);s.lid=0;pr=s.prints
    if fn.__name__ not in('s15','s17','s18a','s18b','s19','s20','s21','s26','s29','s31'):s.prints_([0]*9 if t<30.5 else [1]*9) if fn.__name__ not in('s05','s06') else s.prints_([0]*9)
    if fn.__name__!='s04':
        for o in s.G.root.children_recursive:
            if not o.visible_camera:o.visible_camera=True
    fn(s,t,t-a);s.finish();return fn.__name__,dict(fade=s.fade,blur=s.blur,lid=s.lid)
