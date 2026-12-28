# Sound for "The Subway Hidden Under Broadway": a calm parlour bed, one quiet real sound for each action, the piano at the end.
import sys, os, wave, re, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "../../booth/audio"))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS = 30
src = open(os.path.join(HERE, "../../studio/src/videos/subway/story.ts"), encoding="utf-8").read()
TOTAL = int(re.search(r"export const TOTAL = (\d+)", src).group(1))
DUR = TOTAL / FPS
N = ns(DUR)
SHOT_A = [round(float(a) * FPS) for a in re.findall(r'^  \[([0-9.]+), "', src, re.M)]
assert len(SHOT_A) == 26, len(SHOT_A)
S = [a / FPS for a in SHOT_A] + [DUR]
CAP = json.load(open(os.path.join(HERE, "../voice/captions.json"), encoding="utf-8"))
F = I.m2f
r = rng(1868)
cues = []
mus = np.zeros((2, N))
sfx = np.zeros((2, N))

def at(f): return f / FPS
def wt(word, after=0.0):
    w = word.strip(".,?!").lower()
    for c in CAP:
        if c["t"].strip(".,?!").lower() == w and c["a"] >= after: return c["a"]
    raise KeyError(word)
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def fx(x, t, p=0.0, g=1.0, name=None):
    place(sfx, pan(x, p) if x.ndim == 1 else x, t, g)
    if name: cues.append(f"| sfx | {name} | {t:.2f} s |")
def bed(x, t0, t1, g=1.0, fade=0.3, name=None):
    x = x if x.ndim == 2 else pan(x, 0.0)
    n = min(x.shape[1], ns(t1 - t0)); y = x[:, :n].copy(); k = min(ns(fade), n // 2)
    y[:, :k] *= np.linspace(0, 1, k)[None]; y[:, -k:] *= np.linspace(1, 0, k)[None]
    place(sfx, y, t0, g)
    if name: cues.append(f"| sfx | {name} | {t0:.2f}-{t1:.2f} s |")
def env(n, d): return np.exp(-np.arange(n) / SR / d)
def thump(d=0.2, f0=120.0, f1=50.0, g=1.0):
    n = ns(d); tt = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-tt / 0.02)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / (d * 0.35)) * g
def tick(f=2500.0, d=0.012, g=0.5):
    n = ns(d); return hp(colored(n, r, 0.0), f) * env(n, d / 3) * g
def hiss(d, g=0.12, f=2500.0):
    n = ns(d); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.0), f) * (0.6 + 0.4 * smooth_noise(n, r, 6)) * np.sin(np.pi * tt / d) ** 0.5 * g
def scrape(d=0.5, g=0.5):
    n = ns(d); tt = np.arange(n) / SR
    return bp(colored(n, r, 0.3), 600.0, 2400.0) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * tt)) * np.sin(np.pi * tt / d) ** 0.5 * g
def crack(g=0.8):
    n = ns(0.18)
    return (hp(colored(n, r, 0.0), 1500) * env(n, 0.01) + thump(0.18, 180.0, 70.0) * 0.6) * g
def boing(d=0.5, f0=700.0, f1=180.0, g=0.5):
    n = ns(d); tt = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-tt / 0.12)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.25) * g
def fan(t0, t1, g=0.12, name=None):
    n = ns(t1 - t0 + 0.2); tt = np.arange(n) / SR
    bed(bp(colored(n, r, 0.0), 400.0, 1600.0) * (0.6 + 0.4 * np.sin(2 * np.pi * 6 * tt)), t0, t1, g, fade=0.2, name=name)
def roll(t0, t1, g=0.5, rate=4.0, name=None):
    n = ns(t1 - t0 + 0.2)
    bed(lp(colored(n, r, -1.0), 220.0) * 0.5 * (0.7 + 0.3 * smooth_noise(n, r, 5)), t0, t1, g, fade=0.2, name=name)
    for t in np.arange(t0, t1, 1 / rate): fx(tick(900.0, 0.03, 0.8), float(t), float(r.uniform(-0.2, 0.2)), g * 0.6)
def chug(t0, t1, g=0.25, f=52.0, rate=4.0, name=None):
    n = ns(t1 - t0 + 0.2); tt = np.arange(n) / SR
    tone = np.sign(np.sin(2 * np.pi * f * tt)) * 0.3 + lp(colored(n, r, -0.5), 400.0) * 0.6
    bed(lp(tone, 500.0) * np.exp(-((tt * rate) % 1) * 6) * (0.7 + 0.3 * smooth_noise(n, r, 8)), t0, t1, g, fade=0.15, name=name)
def piano(t, ms, g=0.5, d=2.2, spread=0.03, bus="sfx", name=None):
    for k, m in enumerate(ms):
        x = I.pluck(F(m), g, r, dur=d, bright=0.5); p = 0.25 * (k % 2) - 0.1
        if bus == "mus": note(x, t + spread * k, p)
        else: fx(x, t + spread * k, p, 1.0, name if k == 0 else None)
def murmur(t0, t1, g=0.3, voices=6):
    for _ in range(voices): bed(G.babble(t1 - t0 + 0.4, r, float(r.uniform(100, 220)), float(r.uniform(0.9, 1.15))), t0, t1, g * float(r.uniform(0.6, 1.0)), fade=0.5)
def music(t0, t1, g=0.3, gaps=()):
    CH = {"C": [48, 52, 55, 60], "Am": [45, 52, 57, 60], "F": [41, 48, 53, 57], "G7": [43, 53, 59, 65]}
    SEQ, MEL, B = ["C", "Am", "F", "G7"], [0, 2, 1, 2, 0, 3, 2, 1], 60 / 104
    t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[SEQ[(k // 4) % 4]]
        if not any(a <= t < b for a, b in gaps):
            if k % 2 == 0: note(I.pluck(F(c[0] - 12), g, r, dur=0.9, bright=0.4), t, -0.15)
            else: note(sum(I.pluck(F(m), g * 0.4, r, dur=0.5, bright=0.6) for m in c[1:]), t, 0.2)
            note(I.pluck(F(c[MEL[k % 8] % 4] + 12), g * 0.5, r, dur=0.8, bright=0.7), t + B / 2, 0.35)
        k += 1; t += B

# ---- music: one calm parlour bed, a breath gap before "braced", the piano sting at the end
music(0.0, 62.7, g=0.35, gaps=[(45.1, 46.4)])
note(I.pad([F(m) for m in (45, 48, 52)], 3.2, 0.25, r, att=0.6, rel=0.9, warm=900.0), at(1475) + 0.1)  # the crash goes dark
# ---- sound: one real sound per action, timed to the picture and to the narrator's words
for a, b in ((0.15, 0.65), (1.0, 1.5), (1.85, 2.25)): fx(scrape(b - a, 0.5), a, -0.2, 0.8, name="the shovel digs" if a < 0.2 else None)
for t in (0.62, 1.5, 2.25): fx(thump(0.15, 170.0, 70.0, 0.6), t, -0.2, 0.7); fx(tick(1400.0, 0.02, 0.4), t + 0.05, 0.1, 0.5)
fx(thump(0.08, 300.0, 200.0, 0.3), at(78) + 0.1, 0.0, 0.8, name="his head pops out")
fx(boing(0.5, 700.0, 180.0, 0.4), wt("joke"), 0.0, 0.9, name="a cartoon boing")
fx(G.whoosh(0.45, r, 0.25, 500.0, 2500.0), wt("isn't") - 0.25, -0.1, 0.7, name="a hand waves the rails off")
bed(hiss(0.6, 0.12, 1500.0), wt("isn't") + 0.05, wt("isn't") + 0.65, name="dust puff")
bed(hiss(1.6, 0.10, 1500.0), at(200) + 1.0, at(200) + 2.6, name="air in the model tube")
roll(at(295) + 0.2, at(295) + 1.6, g=0.25, name="the model car rolls")
fx(G.flag_flutter(0.5, r), at(364) + 0.2, 0.0, 0.6, name="the charter drops")
fx(G.clink(r, 500.0, 0.2, 0.6), at(364) + 0.8, 0.0, 0.6, name="the bin")
for t in (14.75, 15.0): fx(tick(1600.0, 0.012, 0.8), t, 0.0, 0.8, name="two taps on the temple" if t < 14.8 else None)
fx(G.whoosh(0.8, r, 0.35, 300.0, 2000.0), 16.7, 0.0, 0.9, name="the canister shoots up the pipe")
fx(thump(0.12, 260.0, 120.0, 0.5), 17.5, 0.0, 0.6)
fx(tick(3000.0, 0.01, 0.9), 20.8, 0.0, 0.9, name="the lamp switches on")
bed(lp(colored(ns(1.1), r, -0.5), 180.0) * 0.2, 20.85, 21.95, name="lamp hum")
fx(thump(0.12, 300.0, 150.0, 0.6), 22.2, 0.0, 0.7, name="the canister lid pops")
fx(G.creak(0.5, r, 110.0, 180.0), 22.3, 0.0, 0.5)
roll(at(719) + 0.1, at(719) + 2.6, g=0.45, name="the car rolls onto the rails")
for t in (24.4, 24.85): fx(G.clink(r, 700.0, 0.15, 0.8), t, 0.1, 0.7, name="the wrench clanks" if t < 24.5 else None)
fan(at(800) + 0.1, at(800) + 2.9, g=0.12, name="the giant fan turns")
fx(G.whoosh(1.2, r, 0.3, 300.0, 1500.0), at(800) + 0.4, 0.0, 0.7, name="air from the fan")
fx(tick(1200.0, 0.02, 0.8), 29.8, 0.0, 0.8, name="the lever clacks")
fan(30.2, 31.7, g=0.16)
roll(30.5, 32.3, g=0.45, name="the car rolls back")
bed(lp(colored(ns(5.0), r, -1.0), 900.0) * 0.12, at(974), at(974) + 4.6, name="city street")
for t in (33.0, 33.5, 34.2, 35.0, 35.7, 36.4): fx(G.stroll_step(r, 0.6), t, float(r.uniform(-0.4, 0.4)), 0.35)
bed(hiss(1.5, 0.12, 2000.0), 33.6, 35.1, name="steam from the grate")
bed(G.water_bed(4.0, r, 0.6, 0.8) * 0.5, at(1118) + 0.2, at(1118) + 3.1, name="fountain water")
piano(wt("piano", at(1118)), (60, 64, 67, 72), g=0.5, d=2.4, name="the grand piano plays")
fx(I.glock(F(84), 0.35, r, dur=1.4), at(1212) + 0.4, 0.2, 0.6, name="the sign's bell")
murmur(at(1212) + 0.6, at(1350), g=0.25, voices=5)
bed(hiss(0.9, 0.10, 1500.0), at(1350) + 0.2, at(1350) + 1.2, name="they brace: a held breath")
fx(G.whoa(r), at(1350) + 1.4, 0.0, 0.5, name="a gasp")
fx(G.breeze(1.6, r, 0.5, 0.18, 900.0), at(1420) + 0.2, 0.0, 0.5, name="a faint breeze")
fx(G.flag_flutter(0.6, r), at(1420) + 0.8, 0.0, 0.25, name="the feather lifts")
fx(G.flag_flutter(1.1, r), at(1475) + 1.0, 0.0, 0.45, name="papers fly off the board")
fx(thump(0.6, 90.0, 35.0, 0.9), at(1475) + 1.4, 0.0, 0.9, name="the market crashes")
for t in (53.1, 53.6, 54.15, 54.7):
    fx(G.clink(r, 1800.0, 0.12, 0.8), t, 0.2, 0.5, name="the trowel taps the brick" if t < 53.2 else None)
    fx(thump(0.1, 260.0, 120.0, 0.35), t + 0.02, 0.2, 0.4)
chug(at(1672) + 0.1, at(1672) + 1.9, g=0.25, name="a motorcar drives down Broadway")
fx(I.brass(F(63), 0.35, 0.35, r, kind="horn"), at(1672) + 0.8, 0.0, 0.5, name="a horn")
for t in (57.95, 58.4, 58.85):
    fx(G.hammer_hit(r, 1.0), t, 0.0, 0.9, name="the sledgehammer hits the wall" if t < 58 else None)
    fx(bp(colored(ns(0.5), r, 0.0), 700.0, 3000.0) * env(ns(0.5), 0.18), t + 0.08, 0.0, 0.4)
fx(tick(2200.0, 0.01, 0.6), at(1791) + 0.1, 0.0, 0.6, name="the lantern is lifted")
n24 = ns(1.4)
bed(bp(colored(n24, r, 0.0), 1000.0, 3500.0) * (0.5 + 0.5 * smooth_noise(n24, r, 12)) * 0.06, at(1791) + 0.2, at(1791) + 1.4, name="lantern flame")
bed(hiss(1.4, 0.05, 3500.0), at(1832) + 0.2, at(1832) + 1.6, name="dust sifts down")
for t in (61.4, 61.8, 62.1, 62.45): fx(tick(3000.0, 0.008, 0.25), t, float(r.uniform(-0.3, 0.3)), 0.5)
piano(wt("piano", 62.0), (60, 64, 67, 72), g=0.6, d=2.6, spread=0.04, name="a piano key")

# ---- mix: voice at full level, music and sound 6-7 dB under it with per-shot riders, one limiter
def level(x, lo, hi, most):
    g = np.zeros(N)
    for a, b in zip(S, S[1:]):
        i, j = ns(a), min(N, ns(b))
        q = 20 * np.log10(np.sqrt((x[:, i:j].mean(0) ** 2).mean()) + 1e-6)
        g[i:j] = np.clip(np.clip(q, lo, hi) - q, -most, most)
    n = ns(0.12)
    return x * dbg(np.convolve(np.pad(g, n, mode="edge"), np.ones(n) / n, "same")[n:-n])[None]
v, sr = read_wav(os.path.join(HERE, "../voice/voice48.wav"))
assert sr == SR, sr
v = v if v.ndim == 1 else v.mean(0)
voice = np.zeros((2, N)); place(voice, pan(v[:N], 0.0), 0.0)
voice = norm_to(voice, -16.0, "integrated")
mus = norm_to(mus, -20.0, "integrated")
sfx = norm_to(sfx, -24.0, "integrated")
mus = level(mus, -23.5, -19.5, 9.0)
sfx = level(sfx, -31.0, -25.0, 7.0)
env_v = np.abs(voice[0]); k = ns(0.08); env_v = np.convolve(env_v, np.ones(k) / k, "same")
mus *= dbg(-3.0 * np.clip(env_v / (env_v.max() * 0.15), 0, 1))
ir = make_ir(1.4, 7)
mus = 0.8 * mus + 0.2 * convolve_st(mus, ir)[:, :N]
mix = voice + mus + sfx
tail = np.ones(N); a = ns(DUR - 0.5); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
mix = norm_to(mix * tail[None], -14.0, "integrated")
A = np.abs(mix); mix = np.sign(mix) * np.where(A > 0.6, 0.6 + 0.35 * np.tanh((A - 0.6) / 0.35), A)
def save(path, x):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1).T * 32767).astype(np.int16).tobytes())
save(os.path.join(HERE, "mix.wav"), mix)
save(os.path.join(HERE, "stems/music.wav"), mus)
save(os.path.join(HERE, "stems/sfx.wav"), sfx)
save(os.path.join(HERE, "stems/voice.wav"), voice)
open(os.path.join(HERE, "cues.md"), "w", encoding="utf-8").write("| type | what | when |\n|---|---|---|\n" + "\n".join(cues) + "\n")
print(f"mix {integrated(mix):.1f} LUFS (voice {integrated(voice):.1f}, music {integrated(mus):.1f}, sfx {integrated(sfx):.1f}), {N / SR:.2f} s, cues {len(cues)}")
