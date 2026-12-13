# Word captions without ASR: each line's words are spread by syllable weight over the VOICED part of that line
# (silences from "..." and sentence breaks are skipped), then short words paired. Writes voice/captions.json.
import json, re, numpy as np, soundfile as sf
segs = json.load(open("voice/segments.json")); a, sr = sf.read("voice/voice.wav", dtype="float32")
NUM = {"1859,": 5, "1852,": 5, "1867,": 5, "1872,": 5, "1880,": 4, "1936,": 5}
def syl(w):
    w0 = re.sub(r"[^A-Za-z0-9:-]", "", w)
    if w0 in NUM: return NUM[w0]
    n = 0
    for part in w0.lower().split("-"):
        v = re.findall(r"[aeiouy]+", part); n += max(1, len(v) - (1 if part.endswith("e") and len(v) > 1 and not part.endswith("le") else 0))
    return max(1, n)
def voiced(t0, t1, hop=0.01):
    x = a[int(t0 * sr):int(t1 * sr)]; n = int(len(x) / (hop * sr))
    e = np.array([np.sqrt(np.mean(x[int(i*hop*sr):int((i+1)*hop*sr)] ** 2)) for i in range(n)])
    on = e > max(0.012, 0.08 * e.max()); iv = []; i = 0
    while i < n:
        if on[i]:
            j = i
            while j < n and on[j]: j += 1
            if iv and t0 + i * hop - iv[-1][1] < 0.16: iv[-1][1] = t0 + j * hop
            else: iv.append([t0 + i * hop, t0 + j * hop])
            i = j
        else: i += 1
    return [v for v in iv if v[1] - v[0] > 0.04] or [[t0, t1]]
words = []
for s in segs:
    ws = s["text"].split(); iv = voiced(s["start"], s["end"])
    wt = [syl(w) + 0.35 for w in ws]; L = sum(b - a_ for a_, b in iv); tot = sum(wt)
    # pauses inside the line: break the word list at "..." / sentence ends and give each chunk the next voiced span
    chunks, cur = [], []
    for w, x in zip(ws, wt):
        cur.append((w, x))
        if re.search(r"(\.\.\.|[.!?])$", w) and not re.fullmatch(r"[A-Z]\.", w): chunks.append(cur); cur = []
    if cur: chunks.append(cur)
    if len(chunks) == len(iv):
        for ch, (p, q) in zip(chunks, iv):
            T = sum(x for _, x in ch); acc = p
            for w, x in ch: d = (q - p) * x / T; words.append({"w": w, "a": round(acc, 3), "b": round(acc + d, 3)}); acc += d
    else:  # map a syllable clock onto the voiced time
        def at(u):
            r = u * L
            for p, q in iv:
                if r <= q - p: return p + r
                r -= q - p
            return iv[-1][1]
        acc = 0
        for w, x in zip(ws, wt): words.append({"w": w, "a": round(at(acc / tot), 3), "b": round(at((acc + x) / tot), 3)}); acc += x
    s["chunks"], s["spans"] = len(chunks), len(iv)
caps = []; i = 0
while i < len(words):
    w = words[i]
    if i + 1 < len(words):
        n = words[i + 1]; same = abs(n["a"] - w["b"]) < 0.05
        short = len(re.sub(r"\W", "", w["w"])) <= 2 or len(re.sub(r"\W", "", n["w"])) <= 2
        if same and short and w["w"][-1] not in ".,?!" and len(w["w"]) + len(n["w"]) <= 11:
            caps.append({"t": w["w"] + " " + n["w"], "a": w["a"], "b": n["b"]}); i += 2; continue
    caps.append({"t": w["w"], "a": w["a"], "b": w["b"]}); i += 1
json.dump(caps, open("voice/captions.json", "w"), indent=0)
print(len(words), "words ->", len(caps), "captions"); print([(s["chunks"], s["spans"]) for s in segs])
