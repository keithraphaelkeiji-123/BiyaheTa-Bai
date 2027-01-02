# ElevenLabs voice (voice/el/waka_wala.mp3): no ASR here, so the 17 script lines are matched to the recording's pauses.
# Speech intervals come from an energy gate; a DP picks 16 of the pauses as line breaks so each line's length best fits
# its syllable count (one global speaking rate). Writes voice/segments.json for captions.py.
import json, re, numpy as np, soundfile as sf
a, sr = sf.read("voice/voice.wav", dtype="float32")
lines = [l.strip() for l in open("script.txt") if l.strip()]
NUM = {"2027": 4, "17,": 3, "22,": 4, "4x4": 3, "3,688": 11, "35": 3}
def syl(w):
    w0 = re.sub(r"[^A-Za-z0-9:,-]", "", w).rstrip(",") if w not in NUM else w
    if w in NUM: return NUM[w]
    w0 = re.sub(r"[^A-Za-z-]", "", w); n = 0
    for part in w0.lower().split("-"):
        v = re.findall(r"[aeiouy]+", part); n += max(1, len(v) - (1 if part.endswith("e") and len(v) > 1 and not part.endswith("le") else 0))
    return max(1, n)
S = [sum(syl(w) for w in l.split()) for l in lines]
hop = 0.01; n = int(len(a) / (hop * sr))
e = np.array([np.sqrt(np.mean(a[int(i*hop*sr):int((i+1)*hop*sr)] ** 2)) for i in range(n)])
on = e > max(0.0178, 0.06 * np.percentile(e, 99))
# pauses: runs of silence >= 0.15 s
P = []; i = 0
while i < n:
    if not on[i]:
        j = i
        while j < n and not on[j]: j += 1
        if (j - i) * hop >= 0.15 and i > 0 and j < n: P.append((i * hop, j * hop))
        i = j
    else: i += 1
t0 = next(k for k in range(n) if on[k]) * hop; t1 = (n - next(k for k in range(n) if on[n - 1 - k])) * hop
print(f"speech {t0:.2f}-{t1:.2f}, {len(P)} pauses")
L = len(lines); K = len(P)
rate = (t1 - t0 - sum(q - p for p, q in P) * 0.5) / sum(S)
INF = 1e9
# dp[l][k]: line l ends at pause k (index), cost
best = {}
def cost(s, e_, l): d = e_ - s; return ((d - S[l] * rate) / (S[l] * rate)) ** 2 * S[l]
dp = [[INF] * (K + 1) for _ in range(L)]; bk = [[-1] * (K + 1) for _ in range(L)]
starts = [t0] + [q for p, q in P]; ends = [p for p, q in P] + [t1]
for k in range(K + 1):  # line 0 ends at ends[k]
    dp[0][k] = cost(t0, ends[k], 0)
for l in range(1, L):
    for k in range(l, K + 1):
        for j in range(l - 1, k):
            c = dp[l - 1][j] + cost(starts[j + 1], ends[k], l)
            if c < dp[l][k]: dp[l][k] = c; bk[l][k] = j
k = K; seg = []
for l in range(L - 1, -1, -1):
    j = bk[l][k] if l else -1
    seg.append({"text": lines[l], "start": round(starts[j + 1] if l else t0, 3), "end": round(ends[k], 3)}); k = j
seg.reverse()
for s, x in zip(seg, S): print(f"{s['start']:6.2f} {s['end']:6.2f} {x:3d} {(s['end']-s['start'])/x:.3f} {s['text'][:50]}")
json.dump(seg, open("voice/segments.json", "w"), indent=0)
