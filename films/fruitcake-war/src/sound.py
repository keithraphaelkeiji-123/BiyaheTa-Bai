"""quiet real-world sound effects, no music. Made from filtered noise and resonances, plus one CC0 crowd cheer."""
import json,os,sys,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,resample_poly
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'));J=json.load(open(R+'/voice/words.json'));SR=48000;D=J['dur'];N=int(D*SR);out=np.zeros((N,2));r=np.random.default_rng(3)
W=lambda b,i=0:[w for w in J['words'] if w['beat']==b][i]['t']
def bp(x,a,b,o=2):return sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x)
def lp(x,a,o=2):return sosfilt(butter(o,a,'low',fs=SR,output='sos'),x)
def hp(x,a,o=2):return sosfilt(butter(o,a,'high',fs=SR,output='sos'),x)
def ns(d):return r.standard_normal(int(d*SR))
def T(d):return np.arange(int(d*SR))/SR
def put(t,x,g=1,pan=0):
    i=int(t*SR);x=np.asarray(x)/(np.abs(x).max()+1e-9)*g;a=max(0,-i);x=x[a:];i=max(0,i);x=x[:max(0,N-i)];out[i:i+len(x),0]+=x*min(1,1-pan);out[i:i+len(x),1]+=x*min(1,1+pan)
def thud(f=48,d=.9,k=5,n=.5):t=T(d);return np.sin(2*np.pi*(f*t+f*.5*(1-np.exp(-t*18))/18*3))*np.exp(-t*k)+n*lp(ns(d),240)*np.exp(-t*12)*3
def crunch(d=.16):t=T(d);return bp(ns(d)*(r.random(int(d*SR))>.6),700,5200)*np.exp(-((t-.05)/.05)**2)
def whoosh(d=.45,a=300,b=1900):t=T(d);x=ns(d);return (lp(x,b)-lp(x,a))*np.sin(np.pi*t/d)**2
def boom():t=T(2.2);return 1.5*np.sin(2*np.pi*(38*t+20*(1-np.exp(-t*14))/3))*np.exp(-t*3.2)+lp(ns(2.2),900)*np.exp(-t*7)*2.2+lp(ns(2.2),180)*np.exp(-t*2)*2.5+hp(ns(2.2),1500)*np.exp(-t*45)*.9
def splat(d=.3):t=T(d);return bp(ns(d),250,2600)*np.exp(-t*20)+.6*lp(ns(d),300)*np.exp(-t*16)
def creak(d=.7,f=210):t=T(d);ph=np.cumsum(f*(1+.35*np.sin(t*7)+.05*r.standard_normal(len(t)).cumsum()/80))/SR;return bp(((ph*1%1)-.5)*(1+.8*np.sin(2*np.pi*31*t)),200,2200)*np.sin(np.pi*t/d)
def clunk(f=520,d=.18):t=T(d);return (np.sin(2*np.pi*f*t)+.6*np.sin(2*np.pi*f*1.53*t)+.3*np.sin(2*np.pi*f*2.7*t))*np.exp(-t*38)+.3*hp(ns(d),2000)*np.exp(-t*90)
def pop():t=T(.5);return bp(ns(.5),1800,7000)*np.exp(-t*60)+.5*np.sin(2*np.pi*120*t)*np.exp(-t*25)+.25*np.sign(np.sin(2*np.pi*100*t))*np.exp(-t*9)*(r.random(len(t))>.3)
def shout(d=.7,f=230):t=T(d);ph=np.cumsum(f*(1+.25*np.sin(np.pi*t/d)+.02*np.sin(t*40)))/SR;s=((ph%1)-.5);return (bp(s,600,1100)+.7*bp(s,1200,2600))*np.sin(np.pi*np.clip(t/d,0,1))**.6
# wind: always there, follows the story
t=np.arange(N)/SR;wind=lp(r.standard_normal(N),420)-lp(r.standard_normal(N),90);wind2=bp(r.standard_normal(N),380,900)
K=[(0,.5),(3.8,.6),(6.5,.9),(8.9,.45),(12.7,.4),(21.4,.75),(23.4,1),(28.9,1.5),(30.6,1.6),(39,1.7),(41.8,1.7),(46.5,.8),(48.3,1.2),(50,.5),(53.3,.18),(57.6,.2),(65.6,.4),(69,.7),(D,.3)];g=np.interp(t,*zip(*K));sw=.7+.3*np.sin(t*.7)+.15*np.sin(t*1.9)
for c,ph in((0,0),(1,.6)):out[:,c]+=.030*g*sw*wind/np.abs(wind).std()/3+.010*g*(.5+.5*np.sin(t*.9+ph))*wind2/np.abs(wind2).std()/3
for a,b,rate,v in((0.1,1.9,3.2,.05),(2,3.8,7,.05),(14.6,17.6,2.2,.05),(21.5,23.3,1.2,.05),(30.6,41.8,7,.045),(46.6,47.6,2,.06),(65.7,69,8,.03)):  # feet in snow
    for x in np.arange(a,b,1/rate):put(x+r.uniform(-.05,.05),crunch(),v*r.uniform(.6,1),r.uniform(-.6,.6))
for x in np.arange(2.1,3.8,.45):put(x,clunk(900,.1),.045,.5)          # hammering
for i in range(9):put(4.1+i*.27,thud(40+i,.9,5),.10+.018*i);put(4.1+i*.27,splat(.5),.03+.006*i,(-1)**i*.3)   # coming downhill
for i in range(4):put(6.65+i*.58,thud(36,1.1,4),.34);put(6.7+i*.58,splat(.5),.07,.4-.25*i)
put(7.3,creak(1.0,70),.07)
put(11.62,clunk(1500,.08),.13);put(11.85,clunk(1150,.08),.12);put(12.0,creak(.3,500),.05)
put(13.1,creak(.5,130),.02);put(14.55+.25,whoosh(.35),.06);put(14.55+.72,thud(70,.5,10,1),.38);put(14.55+.74,splat(),.14)
for i in range(4):put(15.42+i*.24*.5,splat(.12),.07)
for x in(16.35,17.18):put(x,thud(95,.3,16,1),.22);put(x,clunk(300,.2),.10)
put(17.68+.5,thud(90,.25,18,1),.16);put(18.0,bp(ns(.5),2500,9000)*np.sin(np.pi*T(.5)/.5)**2,.05,.2);put(18.9,clunk(420,.1),.12);put(19.1,bp(ns(.3),3000,9000)*np.exp(-T(.3)*9),.05)
put(19.8,clunk(760,.12),.24);
for i in range(7):put(20.0+i*.11,creak(.1,300+30*i),.05)
put(20.72,clunk(980,.16),.2)
L=[W('lights',5),W('lights',6),W('one')+.05,W('by')+.05,W('one2')+.05,W('one2')+.25]
for x,v in zip(L,(.10,.13,.22,.27,.30,.3)):put(x,pop(),v);put(x+.02,thud(60,.4,10),v*.5)
for i in range(5):x=28.94+.31*i;put(x,thud(34,1.3,3.6,.8),.34+.09*i);put(x+.02,splat(.6),.10+.03*i);put(x+.1,crunch(.4),.08)
put(W('fire',2)-.02,shout(.9,300),.13)
def cheer():x,sr=sf.read(R+'/sfx/crowd_cheer.wav');x=x.mean(1) if x.ndim>1 else x;return resample_poly(x,SR,sr) if sr!=SR else x
for x,v in((32.3,.75),(39.0,.55),(W('now',9)+.04,.6)):put(x,boom(),v)
for x in np.arange(32.05,36.3,.17):put(x+r.uniform(0,.1),whoosh(.35,500,2600),.055,r.uniform(-.7,.7));put(x+.85,splat(.25),.05,r.uniform(-.5,.5))
for x in np.arange(32.1,38.6,.62):put(x,shout(r.uniform(.25,.5),r.uniform(150,290)),.035,r.uniform(-.8,.8))
put(34.45,whoosh(.8,200,1500),.16);put(34.5,creak(.25,260),.06);put(35.06,boom(),.35);put(35.1,whoosh(.75,250,1800),.18);put(35.80,thud(42,1.1,4,1.5),.6);put(35.80,splat(.7),.42);put(35.95,crunch(.5),.14)
for i in range(4):put(36.6+i*.63,thud(38,1,4.5),.16)
put(37.35,clunk(260,.25),.17);put(37.7,clunk(190,.3),.13)
for i in range(6):put(39.05+.06*i,whoosh(.7,300,2000),.06,(-1)**i*.3);put(39.9+.06*i,lp(splat(.25),900),.05)
put(40.3,bp(ns(.3),300,900)*np.exp(-((T(.3)-.1)/.05)**2),.06)      # a far off munch
for i in range(4):put(40.62+.24*i,lp(crunch(.16),1700),.05,.2)
put(42.0,creak(1.3,64),.15,.3);put(42.85,thud(50,.9,5,1),.28,.3);put(42.9,splat(.6),.14,.3);put(43.4,creak(1.0,58),.10,.3);put(44.7,creak(.45,120),.12,.3);put(45.05,bp(ns(.25),1500,6000)*np.exp(-T(.25)*16),.10,.3);put(45.35,whoosh(.8,150,900),.20,.3)
put(46.6,creak(.55,330),.08,.2);put(49.0,lp(whoosh(1.2,80,500),600),.12)
put(53.3,lp(thud(44,1.2,4),400),.16);put(54.05,splat(.2),.08,-.3);put(54.85,creak(1.0,60),.13,.1);put(55.15,thud(36,1.2,4),.22);put(55.75,thud(36,1.2,4),.16)
for i in range(5):put(56.3+.17*i,clunk(1700+130*i,.04),.022)
put(57.8,creak(1.1,72),.08,.3);put(61.15,lp(ns(.8),700)*np.sin(np.pi*T(.8)/.8)**2,.05);put(61.7,creak(.8,80),.07,.2);put(62.55,thud(80,.3,14,1),.14,.1);put(63.6,bp(ns(.15),2000,8000)*np.exp(-T(.15)*30),.04)
put(64.2,thud(55,.4,9),.06);put(64.4,creak(.7,95),.06,.2)
c=cheer();n=min(len(c),int(3.6*SR));x=c[:n]*np.minimum(1,np.arange(n)/SR/.25)*np.minimum(1,(n-np.arange(n))/SR/.9);put(65.7,x,.13)
put(69.3,whoosh(1.4,250,1500),.16);put(70.72,thud(75,.35,12,1),.32);put(70.76,lp(crunch(.3),1500),.16);put(70.98,lp(crunch(.3),1300),.10)
v,_=sf.read(R+'/voice/voice.wav');v=np.pad(v,(0,N))[:N];e=np.sqrt(np.convolve(v*v,np.ones(4800)/4800,'same'));duck=1-.42*np.clip(e/.08,0,1);duck=np.convolve(duck,np.ones(7200)/7200,'same')
m=out*duck[:,None]*.85;m[:,0]+=v*.80;m[:,1]+=v*.80;m=np.tanh(m*1.05)
f=int(.05*SR);m[-f:]*=np.linspace(1,0,f)[:,None];sf.write(R+'/out/mix.wav',m,SR);print('mix',len(m)/SR,'sfx rms',float((out*duck[:,None]).std()),'voice rms',float(v.std()))
