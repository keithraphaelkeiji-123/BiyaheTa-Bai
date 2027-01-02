# Captions from forced alignment (PocketSphinx): each script token gets the real start/end of its spoken words,
# shown ~2 frames early (LEAD) so the word appears as it is said. Short words are paired like Waka Waka.
import json, re
W = json.load(open("words_raw.json")); LEAD = 0.07
toks = open("script.txt").read().split()
rep = {"2027": 3, "5,588": 6, "40": 1, "20": 1, "6": 1, "17": 1}
words, k = [], 0
for t in toks:
    n = rep.get(t.rstrip(".,"), len(re.findall(r"[a-zA-Zäö']+", t)))
    seg = W[k:k + n]; k += n
    if t == "6": t = "6"  # "March 6 to 17": 'sixth' is one aligned word
    words.append({"w": t, "a": round(seg[0]["a"] - LEAD, 3), "b": round(seg[-1]["b"], 3)})
assert k == len(W), (k, len(W))
caps = []; i = 0
while i < len(words):
    w = words[i]
    if i + 1 < len(words):
        nx = words[i + 1]; same = nx["a"] - w["b"] < 0.12
        short = len(re.sub(r"\W", "", w["w"])) <= 2 or len(re.sub(r"\W", "", nx["w"])) <= 2
        if same and short and w["w"][-1] not in ".,?!:" and len(w["w"]) + len(nx["w"]) <= 11:
            caps.append({"t": w["w"] + " " + nx["w"], "a": w["a"], "b": nx["b"]}); i += 2; continue
    caps.append({"t": w["w"], "a": w["a"], "b": w["b"]}); i += 1
json.dump(caps, open("captions.json", "w"), indent=0, ensure_ascii=False)
json.dump(words, open("words.json", "w"), indent=0, ensure_ascii=False)
print(len(words), "words ->", len(caps), "captions")
