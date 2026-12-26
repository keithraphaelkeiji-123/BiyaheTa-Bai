# Word captions without ASR, tighter than captions.py: in each line, phrase breaks (, . ? ! ...) are matched to real
# pauses in the voice by a DP (syllable clock vs pause centres); words are then spread by syllable weight over the
# voiced audio inside each phrase. Writes voice/captions.json (same format).
import json, re, numpy as np, soundfile as sf
segs = json.load(open("voice/segments.json")); a, sr = sf.read("voice/voice.wav", dtype="float32")
NUM = {"1850s": 4, "1854": 5, "1857": 5}
def syl(w):
    w0 = re.sub(r"[^A-Za-z0-9É:-]", "", w)
    if w0 in NUM: return NUM[w0]
    n = 0
    for part in w0.lower().split("-"):
        v = re.findall(r"[aeiouy]+", part); n += max(1, len(v) - (1 if part.endswith("e") and len(v) > 1 and not part.endswith("le") else 0))
    return max(1, n)
HOP = 0.005
def env(t0, t1):
    x = a[int(t0*sr):int(t1*sr)]; n = int(len(x)/(HOP*sr))
    return np.array([np.sqrt(np.mean(x[int(i*HOP*sr):int((i+1)*HOP*sr)]**2)) for i in range(n)])
words = []
for s in segs:
    t0, t1 = s["start"], s["end"]; e = env(t0, t1); on = e > max(0.01, 0.06*e.max())
    idx = np.where(on)[0]; v0, v1 = t0 + idx[0]*HOP, t0 + (idx[-1]+1)*HOP
    # pauses: runs of silence >= 60 ms inside the voiced range
    gaps = []; i = idx[0]
    while i < idx[-1]:
        if not on[i]:
            j = i
            while j < len(on) and not on[j]: j += 1
            if (j-i)*HOP >= 0.06: gaps.append((t0+i*HOP, t0+j*HOP))
            i = j
        else: i += 1
    ws = s["text"].split(); wt = [syl(w) + 0.35 for w in ws]
    brk = [k for k, w in enumerate(ws[:-1]) if re.search(r"[,.?!]$", w)]  # break after word k
    # DP: assign each phrase break to a distinct gap (or none), in order, minimizing time error
    speech = (v1 - v0) - sum(b - a_ for a_, b in gaps); cum = np.cumsum(wt) / sum(wt)
    def pred(k, used):  # expected time of break k on a syllable clock over speech time
        return v0 + cum[k] * speech + used
    import functools
    @functools.lru_cache(None)
    def best(bi, gi, used):
        if bi == len(brk): return (0.0, ())
        opts = []
        c, path = best(bi+1, gi, used); opts.append((c + (2.0 if re.search(r'[.?!]$', ws[brk[bi]]) else 0.25), ((brk[bi], None),) + path))  # break not voiced as a pause
        for g in range(gi, len(gaps)):
            ga, gb = gaps[g]; err = abs((ga+gb)/2 - pred(brk[bi], used))
            full = re.search(r"[.?!]$", ws[brk[bi]]) is not None
            err += (1.5 if full and gb - ga < 0.3 else 0) + (0.6 if not full and gb - ga > 0.35 else 0)
            c, path = best(bi+1, g+1, round(used + gb - ga, 3)); opts.append((c + err, ((brk[bi], g),) + path))
        return min(opts, key=lambda o: o[0])
    _, path = best(0, 0, 0.0)
    cuts = [(-1, v0)]  # (after word index, time speech resumes)
    ends = {}
    for k, g in path:
        if g is not None: ends[k] = gaps[g][0]; cuts.append((k, gaps[g][1]))
    cuts.append((len(ws)-1, None))
    for ci in range(len(cuts)-1):
        k0, start = cuts[ci]; k1 = cuts[ci+1][0]; end = ends.get(k1, v1) if ci+1 < len(cuts)-1 else v1
        ph = list(range(k0+1, k1+1)); T = sum(wt[k] for k in ph)
        # skip unmatched inner pauses proportionally: spread over voiced time only
        inner = [(ga, gb) for ga, gb in gaps if ga > start and gb < end and ga not in ends.values()]
        L = (end - start) - sum(gb-ga for ga, gb in inner)
        def at(r):
            tt = start + r
            for ga, gb in inner:
                if tt > ga: tt += gb - ga
            return tt
        acc = 0.0
        for k in ph:
            d = L * wt[k] / T; words.append({"w": ws[k], "a": round(at(acc), 3), "b": round(at(acc+d), 3)}); acc += d
caps = []; i = 0
while i < len(words):
    w = words[i]
    if i + 1 < len(words):
        n = words[i+1]; same = abs(n["a"] - w["b"]) < 0.05
        short = len(re.sub(r"\W", "", w["w"])) <= 2 or len(re.sub(r"\W", "", n["w"])) <= 2
        if same and short and w["w"][-1] not in ".,?!" and len(w["w"]) + len(n["w"]) <= 11:
            caps.append({"t": w["w"] + " " + n["w"], "a": w["a"], "b": n["b"]}); i += 2; continue
    caps.append({"t": w["w"], "a": w["a"], "b": w["b"]}); i += 1
json.dump(caps, open("voice/captions.json", "w"), indent=0)
print(len(words), "words ->", len(caps), "captions")
print(" ".join(f"{c['t']}@{c['a']:.2f}" for c in caps))
# words the syllable clock misplaced, set from the measured pauses (from, to, new times)
def retime(first, last, a, b):
    i = next(k for k, c in enumerate(caps) if c["t"].startswith(first) and abs(c["a"] - a) < 1.5); j = next(k for k in range(i, len(caps)) if caps[k]["t"].startswith(last))
    s = (b - a) / (caps[j]["b"] - caps[i]["a"]); o = caps[i]["a"]
    for c in caps[i:j+1]: c["a"], c["b"] = round(a + (c["a"] - o) * s, 3), round(a + (c["b"] - o) * s, 3)
L = {s["text"][:9]: s["start"] for s in segs}
p, d, h = L["So he bol"], L["As the st"], L["He climbe"]
retime("As the", "out", d, d + 1.32); retime('"All', "safe", d + 1.63, d + 2.08); retime("gentlemen", "gentlemen", d + 2.19, d + 2.66); retime("All", "safe", d + 2.7, d + 3.32)
retime("So he", "platform", p, p + 2.43); retime("like", "wagon", p + 2.75, p + 3.95)
json.dump(caps, open("voice/captions.json", "w"), indent=0)
