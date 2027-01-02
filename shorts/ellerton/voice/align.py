# Adam at normal speed, captions pinned to the pauses: [from, to] in adam_full.mp3 | words | pause after.
import json, re, subprocess, numpy as np, soundfile as sf
S="""0.055 2.805|He walked fifty miles with a rock on his head.|.42
3.395 3.96|And then|.26
4.275 5.175|he did it again.|.72
6.185 6.65|England,|.2
6.91 7.985|the 1700s.|.34
8.57 10.22|This is Simeon Ellerton.|.34
10.67 12.925|And everybody asked him the same thing.|.4
13.52 14.055|Why?|.62
14.77 15.115|You see,|.2
15.355 16.505|there were no trains.|.3
16.78 19.005|So when rich men needed something from London,|.18
19.225 20.11|they sent Simeon.|.42
20.7 22.0|Two hundred miles there.|.28
22.315 23.505|Two hundred miles back.|.36
24.0 24.57|On foot.|.6
25.32 26.32|But on the way home,|.18
26.505 27.25|he went shopping.|.38
27.695 28.315|For a rock.|.5
28.835 30.605|And only the best one would do.|1.05
31.175 32.185|He put it on his head,|.24
32.42 33.07|and he walked.|.46
33.605 34.47|Up the hills.|.28
34.695 35.595|Through the rain.|.34
35.92 37.135|All the way home.|.62
37.81 38.41|At home,|.2
38.63 39.715|the pile got bigger.|.36
40.1 40.88|And bigger.|.42
41.32 42.265|Until one day,|.26
42.545 43.23|he had enough.|.42
43.7 45.01|Enough for a house.|.5
45.43 46.445|He built it himself.|.85
47.03 49.19|He had carried his whole house home.|.32
49.515 50.29|On his head.|.6
50.86 51.98|So now he could stop.|.34
52.315 52.565|Right?|.85
53.28 55.5|But walking without a rock felt wrong.|.42
55.95 56.875|So he picked one up,|.28
57.175 57.94|and kept going.|.55
58.46 59.87|And when people asked him why,|.24
60.12 62.02|he always gave the same answer.|.62
62.56 63.66|To keep my hat on.|1.9"""
subprocess.run("ffmpeg -v error -y -i adam_full.mp3 -ar 48000 -ac 1 /tmp/ellerton_full.wav",shell=True,check=True)
f,sr=sf.read("/tmp/ellerton_full.wav",dtype="float32"); out=[]; P=[]; T=0
for l in S.split("\n"):
    r,s,g=l.split("|"); x0,x1=map(float,r.split()); g=float(g); pre=min(.05,x0); c=f[int((x0-pre)*sr):int((x1+.07)*sr)].copy()
    n=int(.02*sr); c[:n]*=np.linspace(0,1,n); c[-n:]*=np.linspace(1,0,n); P.append((round(T+pre,3),round(T+pre+x1-x0,3),s)); out+=[c,np.zeros(int(max(0,g-.12)*sr),"float32")]; T=sum(map(len,out))/sr
sf.write("voice48.wav",np.concatenate(out),sr); print("length",round(T,2))
SY={"1700s.":4,"walked":1,"walked.":1,"asked":1,"needed":2,"miles":1.4,"hundred":2,"Simeon":3,"Simeon.":3,"Ellerton.":3,"everybody":4,"something":2,"London,":2,"wealthy":2,"people":2,"himself.":2,"carried":2,"always":2,"answer.":2,"picked":1,"bigger.":2,"trains.":1.2,"whole":1,"house":1,"home":1,"home,":1,"home.":1.2,"a":0.5,"the":0.6,"of":0.6,"to":0.6,"To":0.7}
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
