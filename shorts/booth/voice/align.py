# Adam at normal speed, captions pinned to the pauses: [from, to] in adam_full.mp3 | words | pause after.
import json, re, subprocess, numpy as np, soundfile as sf
S="""0.04 1.715|He sucked a restaurant chair.|.36
2.08 3.05|With his mouth.|.34
3.395 4.78|And he nearly choked.|.62
5.645 6.14|London,|.26
6.465 7.35|1901.|.5
8.245 10.225|Cleaning machines blew the dust away.|.4
10.645 11.395|It flew up,|.2
11.575 12.995|and came right back down.|.5
13.56 16.81|So an engineer named Hubert Booth asked the inventor:|.4
17.24 18.89|why not suck it up instead?|.46
19.415 20.285|Impossible!|.26
20.52 21.38|said the inventor.|.38
21.755 22.705|And he walked away.|.56
23.55 25.15|So Booth went to a restaurant.|.42
25.585 27.005|He put his lips on a chair.|.24
27.22 28.395|And he breathed in.|.5
28.865 30.4|He got a mouthful of dust.|.36
30.755 31.475|It worked!|.52
32.06 34.37|So he built a machine as big as a van.|.42
34.82 35.765|Horses pulled it.|.4
36.175 37.27|It stayed in the street,|.21
37.485 40.03|and long hoses went in through the windows.|.42
40.44 43.02|It was so loud, it scared other horses.|.46
43.485 44.635|Booth got fined.|.38
44.965 46.57|But rich ladies loved it.|.4
46.97 48.255|They threw tea parties,|.16
48.375 50.255|just to watch their carpets get clean.|.56
50.875 51.335|Then,|.16
51.46 52.65|in 1902,|.28
52.93 54.88|a new king was about to be crowned.|.44
55.335 57.605|Booth cleaned the carpet under the throne.|.42
58.02 59.855|And then the palace wanted one, too.|.45
60.3 60.83|He called it|.18
61.01 62.105|the vacuum cleaner.|.48
62.59 65.62|And it all started when one man kissed a chair.|.8"""
subprocess.run("ffmpeg -v error -y -i adam_full.mp3 -ar 48000 -ac 1 /tmp/full.wav",shell=True,check=True)
f,sr=sf.read("/tmp/full.wav",dtype="float32"); out=[]; P=[]; T=0
for l in S.split("\n"):
    r,s,g=l.split("|"); x0,x1=map(float,r.split()); g=float(g); pre=min(.05,x0); c=f[int((x0-pre)*sr):int((x1+.07)*sr)].copy()
    n=int(.02*sr); c[:n]*=np.linspace(0,1,n); c[-n:]*=np.linspace(1,0,n); P.append((round(T+pre,3),round(T+pre+x1-x0,3),s)); out+=[c,np.zeros(int(max(0,g-.12)*sr),"float32")]; T=sum(map(len,out))/sr
sf.write("voice48.wav",np.concatenate(out),sr); print("length",round(T,2))
SY={"1901.":4,"1902,":4,"sucked":1,"breathed":1,"walked":1,"called":1,"pulled":1,"worked!":1,"scared":1,"fined.":1,"loved":1,"cleaned":1,"crowned.":1,"started":2,"kissed":1,"named":1,"asked":1,"vacuum":2,"cleaner.":2,"engineer":3,"lips":1,"machines":2,"ladies":2,"horses.":2,"Horses":2,"hoses":2,"horses":2,"parties,":2,"a":0.5,"the":0.6,"of":0.6,"to":0.6}
a,sr=sf.read("voice48.wav",dtype="float32"); H=.005
def syl(w):
    if w in SY: return SY[w]
    v=re.findall(r"[aeiouy]+",w.lower()); return max(1,len(v)-(1 if re.sub(r"\W","",w).endswith("e") and len(v)>1 else 0))
caps=[]
for t0,t1,s in P:
    n=int((t1-t0)/H); e=np.array([np.sqrt(np.mean(a[int((t0+i*H)*sr):int((t0+(i+1)*H)*sr)]**2)) for i in range(n)]); on=e>.035*e.max()
    # a real gap at the comma inside a phrase
    ws=s.split(); wt=[syl(w)+.3 for w in ws]; segs=[(t0,t1,ws,wt)]
    k=next((i for i,w in enumerate(ws[:-1]) if w.endswith(",")),None)
    if k is not None:
        f=sum(wt[:k+1])/sum(wt); best=None; i=0
        while i<n:
            if not on[i]:
                j=i
                while j<n and not on[j]: j+=1
                if (j-i)*H>=.05 and i and j<n and abs((i+j)/2/n-f)<.2 and (best is None or j-i>best[1]-best[0]): best=(i,j)
                i=j
            else: i+=1
        if best: segs=[(t0,t0+best[0]*H,ws[:k+1],wt[:k+1]),(t0+best[1]*H,t1,ws[k+1:],wt[k+1:])]
        print(s[:30],"comma gap",best and (round(t0+best[0]*H,2),round(t0+best[1]*H,2)))
    W=[]
    for x0,x1,w2,t2 in segs:
        c=x0
        for w,q in zip(w2,t2): d=(x1-x0)*q/sum(t2); W.append([w,c,c+d]); c+=d
    i=0
    while i<len(W):
        w=W[i]
        if i+1<len(W):
            m=W[i+1]; L=lambda z:len(re.sub(r"\W","",z))
            if (L(w[0])<=2 or L(m[0])<=2) and w[0][-1] not in ".,?!" and len(w[0])+len(m[0])<=11: caps.append(dict(t=w[0]+" "+m[0],a=round(w[1],3),b=round(m[2],3))); i+=2; continue
        caps.append(dict(t=w[0],a=round(w[1],3),b=round(w[2],3))); i+=1
json.dump(caps,open("captions.json","w"),indent=0)
print(" ".join(f"{c['t']}@{c['a']*30:.0f}" for c in caps))
