# Adam at normal speed, captions pinned to the pauses: [from, to] in adam_full.mp3 | words | pause after.
import json, re, subprocess, numpy as np, soundfile as sf
S="""0.08 1.885|He rolled into a fancy party,|.13
2.06 3.14|playing the violin.|.34
3.495 4.415|On wheels.|.24
4.71 6.02|And he could not stop.|.5
7.085 7.59|London,|.2
7.795 9.51|about 250 years ago.|.34
10.195 12.11|Joseph Merlin was an inventor.|.24
12.43 14.03|And he loved to show off.|.34
14.535 16.585|He went to one ball as Lady Luck,|.1
16.685 18.195|with her wheel of fortune.|.32
18.76 20.415|He went to another as a doctor,|.18
20.64 22.89|and gave the dancers electric shocks.|.36
23.44 24.11|But one night,|.2
24.405 25.49|he brought something new.|.3
25.955 26.71|Shoes,|.18
26.915 28.42|with little metal wheels.|.36
28.925 29.3|You see,|.2
29.63 31.21|Merlin had thought of everything.|.34
31.665 32.795|Except how to turn.|.28
33.125 33.925|And how to stop.|.42
34.61 35.5|In he came,|.13
35.63 36.515|playing away.|.32
36.935 38.575|And straight ahead hung a mirror,|.2
38.825 40.585|worth five hundred pounds.|.65
43.785 44.53|Crash!|.6
44.925 45.74|The mirror broke.|.3
46.165 47.235|The violin broke.|.24
47.51 49.225|And Merlin was badly hurt.|.55
52.505 53.045|But then,|.2
53.31 55.1|Merlin put wheels on a chair.|.28
55.44 56.755|For people who could not walk.|.38
57.38 59.045|It had two small handles.|.24
59.335 59.895|Turn them,|.2
60.11 61.42|and you could drive yourself.|.34
61.875 62.645|It rolled.|.2
62.88 63.655|It turned.|.26
63.955 64.765|And this time,|.24
65.0 65.755|it stopped.|.6
66.26 67.87|For almost a hundred years,|.2
68.13 69.985|people called it the Merlin chair.|.38
70.535 72.15|So the man who could not stop|.2
72.39 73.895|got everyone else moving.|1.0"""
subprocess.run("ffmpeg -v error -y -i adam_full.mp3 -ar 48000 -ac 1 /tmp/merlin_full.wav",shell=True,check=True)
f,sr=sf.read("/tmp/merlin_full.wav",dtype="float32"); out=[]; P=[]; T=0
for l in S.split("\n"):
    r,s,g=l.split("|"); x0,x1=map(float,r.split()); g=float(g); pre=min(.05,x0); c=f[int((x0-pre)*sr):int((x1+.07)*sr)].copy()
    n=int(.02*sr); c[:n]*=np.linspace(0,1,n); c[-n:]*=np.linspace(1,0,n); P.append((round(T+pre,3),round(T+pre+x1-x0,3),s)); out+=[c,np.zeros(int(max(0,g-.12)*sr),"float32")]; T=sum(map(len,out))/sr
sf.write("voice48.wav",np.concatenate(out),sr); print("length",round(T,2))
SY={"250":6,"wheels.":1,"wheels":1,"rolled":1,"rolled.":1,"loved":1,"called":1,"turned.":1,"stopped.":1,"touched":1,"people":2,"little":2,"handles.":2,"violin":3,"violin.":3,"everything.":3,"everyone":3,"fortune.":2,"else":1,"Merlin":2,"thought":1,"Joseph":2,"shocks.":1,"a":0.5,"the":0.6,"of":0.6,"to":0.6}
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
