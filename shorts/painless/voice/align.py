# Adam at normal speed, captions pinned to the pauses: [from, to] in adam_full.mp3 | words | pause after.
import json, re, subprocess, numpy as np, soundfile as sf
S="""0 3.068|He hired a brass band to help him pull out a tooth.|.38
3.492 4.384|His sign said:|.3
4.731 5.381|painless.|.42
5.895 7.124|It was the 1890s.|.36
7.543 9.945|People feared the dentist more than the toothache.|.46
10.608 10.972|You see,|.24
11.365 14.310|Edgar Parker opened his office, and for six weeks,|.28
14.623 15.541|nobody came.|.44
16.036 17.783|So he took his chair out to the street,|.24
18.078 18.985|put on a top hat,|.22
19.240 20.697|and let everybody watch.|.46
21.277 22.598|The first man sat down.|.4
23.064 24.022|Out came the tooth.|.36
24.437 25.290|He smiled!|.4
25.738 27.076|He also worked for Parker.|.5
27.654 29.351|Then came a real patient.|.36
29.722 31.110|So Parker tapped his foot.|.42
31.542 32.456|That was the signal.|.34
32.820 34.249|The band played louder.|.38
34.648 36.507|And nobody heard the scream.|.85
37.495 40.522|He wore 357 teeth around his neck.|.38
40.937 42.879|He said he pulled them all in one day.|.5
43.478 46.979|Other dentists called him a menace to the dignity of the profession.|.46
47.559 49.142|Then the law caught up with him.|.4
49.595 51.886|You cannot say painless if it hurts.|.3
52.197 53.871|That is false advertising.|.4
54.295 54.753|So,|.15
54.905 56.113|in 1915,|.25
56.386 58.249|Parker went and changed his name.|.42
58.682 59.465|His first name.|.42
59.909 60.816|To Painless.|.45
61.275 62.621|Now the sign was true.|.4
63.032 64.365|He was Painless Parker.|.46
64.836 65.770|It still hurt.|.75"""
subprocess.run("ffmpeg -v error -y -i adam_full.mp3 -ar 48000 -ac 1 /tmp/full.wav",shell=True,check=True)
f,sr=sf.read("/tmp/full.wav",dtype="float32"); out=[]; P=[]; T=0
for l in S.split("\n"):
    r,s,g=l.split("|"); x0,x1=map(float,r.split()); g=float(g); pre=min(.05,x0); c=f[int((x0-pre)*sr):int((x1+.07)*sr)].copy()
    n=int(.02*sr); c[:n]*=np.linspace(0,1,n); c[-n:]*=np.linspace(1,0,n); P.append((round(T+pre,3),round(T+pre+x1-x0,3),s)); out+=[c,np.zeros(int(max(0,g-.12)*sr),"float32")]; T=sum(map(len,out))/sr
sf.write("voice48.wav",np.concatenate(out),sr); print("length",round(T,2))
SY={"1890s.":4,"357":7,"1915,":4,"hired":1,"feared":1,"opened":2,"changed":1,"called":1,"played":1,"tapped":1,"pulled":1,"smiled!":1,"nobody":3,"everybody":4,"toothache.":2,"advertising.":4,"weeks,":1,"came.":1,"painless":2,"painless.":2,"Painless.":2,"Painless":2,"name.":1,"a":0.5,"the":0.6,"of":0.6,"to":0.6}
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
