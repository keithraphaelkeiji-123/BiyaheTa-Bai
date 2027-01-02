# Captions pinned to Adam's measured pauses (silencedetect -38 dB): [start, end, phrase]; words spread by syllables over the voiced audio inside.
import json, re, numpy as np, soundfile as sf
P=[(0.0,1.886,"He put on a vest made of silk,"),(2.046,3.391,"and told a man to shoot him."),(3.953,4.986,"And he was a priest."),(5.494,6.984,"It was 1897."),
(7.461,9.284,"Everybody knew what stops a bullet."),(9.652,10.286,"Steel."),(10.813,12.406,"Silk was for neckties."),(13.071,13.393,"You see,"),
(13.608,16.815,"the mayor of Chicago had been shot dead in his own home."),(17.232,21.649,"And a priest named Casimir Zeglen wanted armor you could hide under a coat."),
(22.126,23.845,"So he tried steel shavings."),(24.133,25.054,"He tried moss."),(25.337,26.251,"He tried hair."),(26.633,27.868,"Nothing was good enough."),
(28.461,30.334,"Then he heard about a doctor out west,"),(30.545,33.194,"who pulled a silk handkerchief out of a bullet wound."),(33.659,35.035,"The bullet went through the man."),(35.418,36.930,"It never went through the silk."),
(37.475,39.177,"So the priest started sewing."),(39.589,41.153,"Layer on top of layer,"),(41.359,42.313,"half an inch thick."),(42.8,43.059,"Now,"),(43.3,44.475,"somebody had to test it."),(44.886,46.319,"So he put it on himself."),
(46.791,49.290,"An expert shot walked eight steps away,"),(49.412,50.725,"and raised his revolver."),(51.2,51.7,"Bang."),(52.202,53.097,"The silk stopped"),(53.241,54.05,"every bullet."),(54.478,55.676,"The priest was fine."),
(56.212,57.629,"Steel blocks a bullet."),(57.961,59.048,"Silk catches it,"),(59.267,59.882,"like a net."),(60.371,62.98,"And soft vests still work that way today."),(63.469,64.484,"But he went first."),(64.951,67.46,"That is a lot of faith to put in a necktie.")]
SY={"1897.":5,"Casimir":3,"shavings.":2,"tried":1,"named":1,"wanted":2,"stopped":1,"walked":1,"raised":1,"pulled":1,"started":2,"every":2,"Everybody":4,"people":2,"sewing.":2,"handkerchief":3,"revolver.":3,"a":0.5,"the":0.6,"of":0.6,"to":0.6}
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
