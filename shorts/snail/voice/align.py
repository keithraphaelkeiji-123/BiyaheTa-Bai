# Adam at normal speed; two sentences and some pause taken out, then captions pinned to the pauses that are left: [from, to] in adam_full.mp3 | words | pause after.
import json, re, subprocess, numpy as np, soundfile as sf
S="""0 4.478|He glued twenty-four snails into a machine, and called it a telegraph.|.4
4.989 6.682|One snail for every letter.|.36
7.178 8.044|It was Paris,|.15
8.218 9.022|1850.|.38
9.665 11.629|A real telegraph needed wires.|.36
12.119 12.475|You see,|.2
12.759 16.111|Jacques Benoit believed that once two snails mate,|.23
16.345 17.255|they stay connected.|.32
18.791 19.908|Touch one in Paris,|.2
20.104 21.331|and its partner feels it.|.42
23.556 25.114|So he needed two machines.|.32
25.477 26.864|And somebody else's money.|.42
27.427 29.803|A gym owner named Triat believed him.|.34
34.0 35.968|Then Triat got tired of waiting.|.36
36.423 36.949|Show me.|.42
37.503 40.548|So Benoit set up both machines, in one apartment.|.34
40.981 42.086|They touched the snails,|.2
42.282 44.211|and spelled the French word for gym.|.34
44.631 45.433|Gymnase.|.42
45.879 46.525|Out came:|.34
46.866 47.633|gymoate.|.46
48.151 49.624|A reporter was amazed.|.27
49.897 51.013|He wrote that it worked!|.42
51.513 53.681|But Triat was not watching the snails.|.32
54.005 55.290|He was watching Benoit,|.28
55.588 57.918|who kept walking from one machine to the other.|.44
58.405 59.010|His theory?|.42
59.463 61.623|The message did not travel by snail.|.35
61.975 63.210|It traveled by shoe.|.5
63.740 66.003|So Triat asked for a stricter test.|.35
66.370 67.393|Benoit agreed.|.34
67.748 68.784|And when the day came,|.3
69.079 69.803|he was gone.|.5
70.312 73.287|Nobody has ever moved that fast because of a snail.|.6"""
subprocess.run("ffmpeg -v error -y -i adam_full.mp3 -ar 48000 -ac 1 /tmp/full.wav",shell=True,check=True)
f,sr=sf.read("/tmp/full.wav",dtype="float32"); out=[]; P=[]; T=0
for l in S.split("\n"):
    r,s,g=l.split("|"); x0,x1=map(float,r.split()); g=float(g); pre=min(.05,x0); c=f[int((x0-pre)*sr):int((x1+.07)*sr)].copy()
    n=int(.02*sr); c[:n]*=np.linspace(0,1,n); c[-n:]*=np.linspace(1,0,n); P.append((round(T+pre,3),round(T+pre+x1-x0,3),s)); out+=[c,np.zeros(int(max(0,g-.12)*sr),"float32")]; T=sum(map(len,out))/sr
sf.write("voice48.wav",np.concatenate(out),sr); print("length",round(T,2))
SY={"1850.":3,"twenty-four":3,"believed":2,"believed.":2,"glued":1,"named":1,"called":1,"needed":2,"touched":1,"spelled":1,"asked":1,"agreed.":2,"moved":1,"traveled":2,"Triat":2,"Benoit":2,"Benoit,":2,"Jacques":1,"gymoate.":3,"Gymnase.":2,"people":2,"machine":2,"machine,":2,"machines.":2,"machines,":2,"every":2,"theory?":3,"telegraph":3,"telegraph.":3,"a":0.5,"the":0.6,"of":0.6,"to":0.6}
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
