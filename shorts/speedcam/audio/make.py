# all sounds made here from scratch: putt-putt engine, brake squeal, tiptoe plucks, camera clicks, sad slide. Timed to act.ts (30 fps)
import numpy as np, wave, sys
SR=48000; N=345; L=int(SR*N/30); out=np.zeros(L); rng=np.random.default_rng(3); t=np.arange(L)/SR; f=t*30
ease=lambda x:(lambda u:u*u*(3-2*u))(np.clip(x,0,1))
def put(at,x,g): i=int(at/30*SR); x=x[:max(0,L-i)]; out[i:i+len(x)]+=g*x
def lp(x,k): 
    from scipy.signal import butter,sosfilt
    return sosfilt(butter(2,k,fs=SR,output='sos'),x)
def bp(x,a,b):
    from scipy.signal import butter,sosfilt
    return sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),x)
sp=np.where(f<78,1,np.where(f<98,1-0.8*ease((f-78)/20),np.where(f<258,0.2+0.05*np.sin((f-98)*.42),0.2*(1-ease((f-262)/16)))))
ph=np.cumsum((8+22*sp)/SR); saw=(ph%1); eng=np.exp(-saw*7)*np.sin(2*np.pi*(62+45*sp)*saw/ (8+22*sp)*1.0)+0.25*lp(rng.normal(size=L),500)*np.exp(-saw*5)
out+=eng*(0.10+0.10*sp)*(f<276)*np.clip((276-f)/10,0,1)
def env(n,a,d): u=np.arange(n)/SR; return np.minimum(1,u/a)*np.exp(-u/d)
# brake squeal, gliding up then down with a wobble
n=int(.72*SR);u=np.arange(n)/SR; fr=1500+260*np.sin(np.pi*u/.72)+35*np.sin(2*np.pi*31*u); s=np.sin(2*np.pi*np.cumsum(fr)/SR)+.4*np.sin(4*np.pi*np.cumsum(fr)/SR); put(79,s*np.sin(np.pi*np.clip(u/.72,0,1))**.6,.075); put(79,bp(rng.normal(size=n),700,2600)*np.sin(np.pi*u/.72),.10)
def pluck(h,d=.16): n=int(.4*SR);u=np.arange(n)/SR; return (np.sin(2*np.pi*h*u)+.35*np.sin(4*np.pi*h*u)+.12*np.sin(6*np.pi*h*u))*env(n,.003,d)
# eyes pop: quick double note as he spots it
put(70,pluck(880,.07),.13); put(73,pluck(1245,.09),.13)
# tiptoe: one pluck per creep step
notes=[196,233,196,262,196,233,277,262,247]
for i,k in enumerate(np.arange(126,232,2*np.pi/.42*.8)): put(k,pluck(notes[i%9],.12),.17)
# relief: happy up-run
for i,h in enumerate([523,659,784,1047]): put(235+i*3,pluck(h,.16),.12)
def click(g,at):
    n=int(.02*SR); put(at,rng.normal(size=n)*np.exp(-np.arange(n)/SR/.004),.28*g); put(at+1.6,rng.normal(size=n)*np.exp(-np.arange(n)/SR/.003),.2*g)
    n=int(.5*SR);u=np.arange(n)/SR; put(at,bp(rng.normal(size=n),2500,9000)*np.exp(-u/.07),.22*g); put(at+2,np.sin(2*np.pi*(2500*u+3800*u*u))*np.exp(-u/.16)*np.minimum(1,u/.02),.035*g)
click(1,258); click(.8,267); click(.8,333)
# landing thump, sad slide
n=int(.3*SR);u=np.arange(n)/SR; put(269,np.sin(2*np.pi*(95*u-90*u*u))*np.exp(-u/.07),.42)
for i,h in enumerate([392,370,349,311]):
    d=.34 if i<3 else .95; n=int(d*SR);u=np.arange(n)/SR; fr=h*(1+.012*np.sin(2*np.pi*5.5*u)-(.05*u/d if i==3 else 0)); s=np.sin(2*np.pi*np.cumsum(fr)/SR); s=np.tanh(1.8*s+.5*np.sin(4*np.pi*np.cumsum(fr)/SR)); put(294+i*10.5,lp(s,1400)*np.minimum(1,u/.03)*np.minimum(1,(d-u)/.06),.13)
out[-int(.12*SR):]*=np.linspace(1,0,int(.12*SR))
out=np.tanh(out*1.6)/np.tanh(1.6); out*=.84/np.abs(out).max()
w=wave.open(sys.argv[1],'wb'); w.setparams((1,2,SR,L,'NONE','')); w.writeframes((out*32767).astype('<i2').tobytes())
r=[20*np.log10(np.sqrt((out[int(a/30*SR):int(b/30*SR)]**2).mean())+1e-9) for a,b in ((0,70),(79,98),(126,230),(235,250),(258,275),(294,344))]; print('loudness by part dB',np.round(r,1))
