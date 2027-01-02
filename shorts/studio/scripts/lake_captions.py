# Lake v2: word timings of the ElevenLabs read -> captions.json (one or two words, snapped to the pauses heard in the voice)
import json, re, os
R = os.path.join(os.path.dirname(__file__), "..", "..", "lake-peigneur")
W = json.load(open(f"{R}/voice/words_elevenlabs.json"))
script = re.search(r"## Script\n```\n(.*?)```", open(f"{R}/SCRIPT.md").read(), re.S).group(1).split()
key = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
assert [key(a) for a in script] == [key(w["w"]) for w in W], "script and timings differ"
# (word index, onset measured in the waveform) for pauses the aligner missed inside a sentence
def at(word, near): return min((i for i, w in enumerate(W) if key(w["w"]) == word), key=lambda i: abs(W[i]["s"] - near))
FIX = [(at("an", 1.58), 1.32), (at("and", 4.92), 4.82), (at("barely", 10.3), 10.28), (at("whole", 24.87), 24.78), (at("so", 70.46), 70.57), (at("and", 78.1), 78.37)]
s = [w["s"] for w in W] + [W[-1]["e"]]
end = [bool(re.search(r"[.?!,]$", t)) for t in script]
for i, t in FIX:  # spread the shift over the words back to the clause start and on to the clause end
    d = t - s[i]; a = i
    b = next(k for k in range(i, len(script)) if end[k]) + 1
    old = s[:]
    for k in range(a, b): s[k] = old[k] + d * (1 - (old[k] - old[a]) / max(old[b] - old[a], 1e-6))
out = []; i = 0
while i < len(script):
    j = i + 1
    while j < len(script) and j - i < 2 and s[j] - s[i] < 0.3 and not end[j - 1] and len(" ".join(script[i:j + 1])) <= 13: j += 1
    e = s[j] if j < len(script) and not (end[j - 1] and s[j] - s[j - 1] > 0.7) else min(s[j - 1] + 0.75, s[j])
    out.append({"t": " ".join(script[i:j]), "a": round(s[i], 3), "b": round(e, 3)}); i = j
json.dump(out, open(os.path.join(os.path.dirname(__file__), "../src/videos/lake/captions.json"), "w"), indent=0)
print(len(out), "captions, shortest", min(c["b"] - c["a"] for c in out)); print(" | ".join(f'{c["a"]:.2f} {c["t"]}' for c in out[:34]))
for w in ("barely", "made", "up,", "so"): print([(c["a"], c["t"]) for c in out if w in c["t"].split()])
