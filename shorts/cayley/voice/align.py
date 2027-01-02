# Captions pinned to Adam's measured pauses (silencedetect -38 dB): [start, end, phrase]; words spread by syllables over the voiced audio inside.
import json, re, numpy as np, soundfile as sf
P=[(0.0,3.814,"He put his coachman in a flying machine, and launched him off a hill."),(4.437,6.017,"It was 1853."),(6.476,8.096,"There was no such thing as a pilot."),(8.688,9.058,"You see,"),
(9.393,14.697,"Sir George Cayley was a rich old Englishman who thought a machine could fly without flapping."),(15.274,17.049,"Most inventors copied birds."),(17.373,20.011,"They strapped on wings, flapped like crazy,"),(20.2,21.5,"and dropped like bricks."),
(22.002,25.433,"But Cayley noticed that a gliding bird barely flaps at all."),(25.87,28.026,"So he built wings that stayed still,"),(28.267,29.594,"and a tail to steer."),(30.057,31.25,"First, a little one."),(31.633,34.992,"Then, one that lifted a ten-year-old boy off the ground."),
(35.56,36.009,"Next,"),(36.211,37.191,"he needed a grown-up."),(37.687,39.033,"Cayley was seventy-nine."),(39.409,40.217,"So he turned,"),(40.454,42.563,"and looked at the man who drove his carriage."),
(43.032,44.203,"As the story goes,"),(44.452,46.076,"a horse took off at a gallop,"),(46.346,47.359,"the rope went tight,"),(47.623,48.614,"and up he went."),(49.009,50.738,"He sailed right across the valley."),(51.194,52.556,"Then came the landing."),
(52.964,54.929,"Fifty years before the Wright brothers,"),(55.15,57.692,"a grown man had flown on wings."),(58.115,59.023,"And what did he say?"),(59.584,60.604,'"Please, Sir George,'),(60.905,62.007,"I wish to give notice."),(62.335,63.675,"I was hired to drive."),(63.906,64.77,'Not to fly."')]
SY={"1853.":5,"Cayley":2,"machine":2,"machine,":2,"coachman":2,"George":1,"George,":1,"Englishman":3,"inventors":3,"gliding":2,"seventy-nine.":4,"ten-year-old":3,"carriage.":2,"gallop,":2,"strapped":1,"flapped":1,"dropped":1,"launched":1,"looked":1,"turned,":1,"noticed":2,"stayed":1,"needed":2,"lifted":2,"sailed":1,"hired":1,"notice.":2,"copied":2,"a":0.5,"the":0.6,"of":0.6,"to":0.6}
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
e=[float(np.sqrt(np.mean(a[int(f/30*sr):int((f+1)/30*sr)]**2))) for f in range(1780,1950)]; m=max(e); print("LOUD",[round(x/m,2) for x in e])
