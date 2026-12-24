# Sound for the bank that came in the mail: a bouncing parcel-post march in C, its overloaded C minor twin, and a lot of cardboard.
import sys, os, wave, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2370
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1917)
mus = np.zeros((2, N))
# word times straight from the picture's story.ts, so sound and picture share one clock
_st = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../studio/src/videos/bank/story.ts")).read()
for line in _st.splitlines():
    if line.startswith("export const T_"):
        for k, v in re.findall(r"(T_[A-Z0-9]+) = ([0-9.]+)", line): globals()[k] = float(v)
        for k, v in re.findall(r"(T_[A-Z0-9]+) = \[([0-9., ]+)\]", line): globals()[k] = [float(q) for q in v.split(",")]
SHOT_A = [int(a) for a in re.findall(r"^  \[(\d+), \"", _st[_st.index("const L0"):_st.index("];", _st.index("const L0"))], re.M)] + [TOTAL]
assert len(SHOT_A) == 36, len(SHOT_A)
S = [a / FPS for a in SHOT_A]
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
CH = {"C": [36, 52, 55, 60], "F": [41, 53, 57, 60], "G7": [43, 50, 53, 59], "Am": [45, 52, 57, 60], "Dm": [38, 50, 53, 57], "A7": [45, 49, 52, 55], "Gm": [43, 50, 55, 58], "Bb": [46, 50, 53, 58], "E7": [40, 50, 56, 59]}
def oompah(t0, t1, seq, vel=0.5, bpm=112, tune=None, snare=False, base=0):
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 4) % len(seq)]]
        if k % 2 == 0: note(I.brass(F(c[0] + base - (0 if k % 4 == 0 else -7)), B * 0.42, vel * 0.8, r, kind="tuba"), t, -0.1)
        else: note(sum(I.pluck(F(m + base), vel * 0.22, r, dur=0.22, bright=0.6) for m in c[1:]), t, 0.25)
        if tune is not None:
            m = tune[k % len(tune)] + base
            note(I.brass(F(m - 12), B / 2 * 0.8, vel * 0.4, r, kind="horn"), t, 0.1)
            note(I.fife(F(tune[(k + 1) % len(tune)] + base), B / 2 * 0.8, vel * 0.2, r), t + B / 2, 0.1)
        if snare: note(I.snare(vel * (0.3 if k % 2 else 0.18), r, dur=0.14, tune=0.9, snappy=0.6), t, -0.05)
        k += 1; t += B
SPY = [50, 0, 53, 0, 57, 0, 58, 57, 0, 53, 0, 52, 50, 0, 0, 0]
def stab(t, ms, vel=0.8, kind="stab"):
    for m in ms: note(I.brass(F(m), 0.45, vel, r, kind=kind), t, 0.1 * (m % 3 - 1))
def wah(t, m0=58, g=0.6):
    for k, (m, d) in enumerate([(m0, 0.25), (m0 - 1, 0.25), (m0 - 2, 0.25), (m0 - 3, 0.8)]): note(I.brass(F(m - 12), d, g, r, kind="horn", fall=(-2.0 if k == 3 else 0.0)), t + k * 0.25, 0.0)
def fanfare(t, root=58, g=0.6):
    for k, m in enumerate([root, root + 4, root + 7, root + 12]): note(I.brass(F(m - 12), 0.15 if k < 3 else 0.9, g, r, kind="horn"), t + 0.12 * k, 0.1)
# ---------------------------------------------------------------- SFX
sfx = np.zeros((2, N))
def fx(x, t, p=0.0, g=1.0, name=None):
    place(sfx, pan(x, p) if x.ndim == 1 else x, t, g)
    if name: cues.append(f"| sfx | {name} | {t:.2f} s |")
def bed(x, t0, t1, g=1.0, fade=0.3, name=None):
    x = x if x.ndim == 2 else pan(x, 0.0)
    n = min(x.shape[1], ns(t1 - t0)); y = x[:, :n].copy(); k = min(ns(fade), n // 2)
    y[:, :k] *= np.linspace(0, 1, k)[None]; y[:, -k:] *= np.linspace(1, 0, k)[None]
    place(sfx, y, t0, g)
    if name: cues.append(f"| sfx | {name} | {t0:.2f}-{t1:.2f} s |")
def murmur(t0, t1, g=0.3, voices=6):
    for k in range(voices): bed(G.babble(t1 - t0 + 0.4, r, float(r.uniform(100, 220)), float(r.uniform(0.9, 1.15))), t0, t1, g * float(r.uniform(0.6, 1.0)), fade=0.5)
def feet(t0, t1, rate=2.0, g=0.35, spread=0.0):
    t = t0
    while t < t1: fx(G.stroll_step(r, 0.6), t + float(r.uniform(-spread, spread)), float(r.uniform(-0.4, 0.4)), g); t += 1 / rate
def gulp():
    n = ns(0.35); tt = np.arange(n) / SR; f = 520 - 380 * (tt / 0.35) ** 0.7
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.12) + lp(colored(n, r, -0.5), 600) * np.exp(-tt / 0.05) * 0.5) * 0.7
def growl_snd(d=1.0):
    n = ns(d); tt = np.arange(n) / SR; f = 70 + 25 * np.sin(2 * np.pi * 3.1 * tt) + 15 * smooth_noise(n, r, 8)
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.4 + lp(colored(n, r, -0.6), 300)
    return lp(x, 700) * np.sin(np.pi * tt / d) ** 0.6 * (0.6 + 0.4 * smooth_noise(n, r, 6)) * 0.7
def crackle(d):
    out = np.zeros(ns(d))
    for k in range(int(d * 9)):
        i = int(r.uniform(0, len(out) - 500)); m = ns(0.01); tt = np.arange(m) / SR
        out[i:i + m] += hp(colored(m, r, 0.2), 1500) * np.exp(-tt / 0.002) * float(r.uniform(0.2, 1.0))
    return out + lp(colored(len(out), r, -0.8), 400) * 0.2
def stamp():
    n = ns(0.3); tt = np.arange(n) / SR
    return (lp(colored(n, r, -0.4), 1200) * np.exp(-tt / 0.03) + np.sin(2 * np.pi * 140 * tt) * np.exp(-tt / 0.06)) * 1.0
def paper(d=0.35):
    n = ns(d); tt = np.arange(n) / SR
    return bp(colored(n, r, 0.2), 1500, 7000) * np.sin(np.pi * tt / d) * (0.5 + 0.5 * np.abs(smooth_noise(n, r, 40))) * 0.6
def tick(hi):
    n = ns(0.05); tt = np.arange(n) / SR
    return bp(colored(n, r, 0), 2500 if hi else 1800, 7000) * np.exp(-tt / 0.006) * 0.8
def pop_snd():
    n = ns(0.15); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * (900 - 2000 * tt) * tt) * np.exp(-tt / 0.03) + hp(colored(n, r, 0), 800) * np.exp(-tt / 0.01)) * 0.8
def ding(f=1800):
    n = ns(0.8); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tt)) * np.exp(-tt / 0.25) * 0.5
def laughs(t, n=5, g=0.2):
    for k in range(n): fx(G.hurrah(r, 1.0 + 0.1 * k, 1.05), t + 0.08 * k, -0.4 + 0.2 * k, g)

def crackle(d, rate=12):
    out = np.zeros(ns(d))
    for k in range(int(d * rate)):
        i = int(r.uniform(0, len(out) - 500)); m = ns(0.01); tt = np.arange(m) / SR
        out[i:i + m] += hp(colored(m, r, 0.2), 1500) * np.exp(-tt / 0.002) * float(r.uniform(0.2, 1.0))
    return out + lp(colored(len(out), r, -0.8), 400) * 0.35
def roar(d):
    n = ns(d); return lp(colored(n, r, -1.1), 500) * (0.7 + 0.3 * smooth_noise(n, r, 2)) * 0.8
def sneeze():
    n = ns(0.6); tt = np.arange(n) / SR
    ah = bp(colored(n, r, 0), 500, 2500) * np.clip(tt / 0.3, 0, 1) * (tt < 0.3) * 0.4
    choo = bp(colored(n, r, 0.3), 800, 6000) * np.exp(-np.maximum(0, tt - 0.32) / 0.08) * (tt >= 0.32) * 1.2
    return ah + choo
def hoof():
    n = ns(0.08); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0), 800, 3000) * np.exp(-tt / 0.01) + np.sin(2 * np.pi * 300 * tt) * np.exp(-tt / 0.015)) * 0.7
def bell():
    n = ns(1.2); tt = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) * a for f, d, a in [(880, 0.6, 0.5), (1980, 0.3, 0.25), (2640, 0.2, 0.2)]) * 0.6
def clack():
    n = ns(0.12); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0), 1000, 5000) * np.exp(-tt / 0.012) + np.sin(2 * np.pi * 600 * tt) * np.exp(-tt / 0.02)) * 0.8
def cluck(f0=620):
    n = ns(0.13); tt = np.arange(n) / SR; f = f0 * (1.25 - 0.45 * tt / 0.13)
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5 + bp(colored(n, r, 0), 600, 3000) * 0.4
    return bp(x, 500, 3200) * np.exp(-tt / 0.045) * 0.8
def gurgle(d=0.5):
    return G.bubbles(d, r, 40, f_lo=200, f_hi=900) * 0.8
def cough():
    n = ns(0.28); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0.1), 300, 2500) * np.exp(-tt / 0.06) + np.sin(2 * np.pi * 180 * tt) * np.exp(-tt / 0.04) * 0.4) * 0.9
def flashpop():
    n = ns(0.5); tt = np.arange(n) / SR
    return (hp(colored(n, r, 0.2), 2000) * np.exp(-tt / 0.02) + np.sin(2 * np.pi * (3000 + 2500 * tt) * tt) * np.exp(-tt / 0.15) * 0.2) * 0.8
def tap():
    n = ns(0.05); tt = np.arange(n) / SR
    return bp(colored(n, r, 0), 1500, 6000) * np.exp(-tt / 0.008) * 0.6
def drip():
    n = ns(0.15); tt = np.arange(n) / SR; f = 900 + 1400 * tt / 0.15
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.04) * 0.5
def engine(d, f0=48.0, f1=None, g=1.0):
    n = ns(d); tt = np.arange(n) / SR; f = np.linspace(f0, f1 or f0, n) * (1 + 0.03 * smooth_noise(n, r, 3))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.mod(ph / (2 * np.pi), 1.0) - 0.5) * 0.8 + 0.3 * np.sin(2 * ph) + lp(colored(n, r, -0.5), 400) * 0.3
    return lp(x, 900) * (0.85 + 0.15 * np.sin(4 * ph)) * g
def passby(t, d=2.2, p0=-0.8, p1=0.8, g=0.5, f=55.0):
    n = ns(d); tt = np.arange(n) / SR; env = np.exp(-((tt - d / 2) / (d / 3.2)) ** 2)
    x = engine(d, f * 1.08, f * 0.92) * env
    st = np.vstack([x * (0.5 - 0.5 * np.linspace(p0, p1, n)), x * (0.5 + 0.5 * np.linspace(p0, p1, n))])
    place(sfx, st, t, g)
def horn(d=0.35, f=420.0):
    n = ns(d); tt = np.arange(n) / SR
    x = np.sign(np.sin(2 * np.pi * f * tt)) * 0.5 + np.sign(np.sin(2 * np.pi * f * 1.26 * tt)) * 0.5
    return bp(x, 300, 2400) * np.clip(tt / 0.01, 0, 1) * np.clip((d - tt) / 0.03, 0, 1) * 0.6
def screech(d=0.7):
    n = ns(d); tt = np.arange(n) / SR; f = 1900 - 500 * tt / d
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * smooth_noise(n, r, 30)) + bp(colored(n, r, 0.1), 1200, 4000) * 0.6
    return x * np.sin(np.pi * tt / d) ** 0.4 * 0.5
def traffic(t0, t1, g=0.3, every=1.1, f=55.0):
    t = t0
    while t < t1 - 1.0: passby(t, 2.2, float(r.uniform(-0.9, -0.3)), float(r.uniform(0.3, 0.9)), g * float(r.uniform(0.6, 1.0)), f * float(r.uniform(0.9, 1.15))); t += every * float(r.uniform(0.7, 1.3))
def meow(d=0.6, f0=520.0, up=1.25, g=1.0):
    """a cartoon meow: a voiced glide up then down through an 'ee-ow' formant sweep"""
    n = ns(d); tt = np.arange(n) / SR; u = tt / d
    f = f0 * (1 + (up - 1) * np.sin(np.pi * np.clip(u * 1.3, 0, 1)) ) * (1 - 0.25 * u)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) / k ** 1.2 for k in range(1, 9))
    fc = 2600 - 1800 * u
    y = bp(x, 400, 3500) * 0.5 + bp(x * (0.5 + 0.5 * np.sin(2 * np.pi * fc / 6000)), 900, 2400) * 0.5
    return y * np.sin(np.pi * u) ** 0.5 * g * 0.6
def boing(d=0.6):
    n = ns(d); tt = np.arange(n) / SR; f = 180 + 120 * np.sin(2 * np.pi * 9 * tt) * np.exp(-tt / 0.2)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.25) * 0.7
def thud():
    n = ns(0.4); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * (90 - 50 * tt) * tt) * np.exp(-tt / 0.08) + lp(colored(n, r, -0.6), 900) * np.exp(-tt / 0.04)) * 1.0
def beep(f=1400, d=0.12):
    n = ns(d); tt = np.arange(n) / SR
    return np.sign(np.sin(2 * np.pi * f * tt)) * 0.25 * np.clip((d - tt) / 0.01, 0, 1)
def slide(d=0.6):
    n = ns(d); tt = np.arange(n) / SR
    return (bp(colored(n, r, -0.2), 300, 2500) * (0.6 + 0.4 * smooth_noise(n, r, 25)) * np.sin(np.pi * tt / d) ** 0.5 + 0) * 0.6
def scrape(d):
    n = ns(d); tt = np.arange(n) / SR
    return bp(colored(n, r, -0.3), 200, 1800) * (0.5 + 0.5 * np.abs(smooth_noise(n, r, 12))) * 0.7
def register():
    n = ns(0.9); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 2600 * tt) + 0.5 * np.sin(2 * np.pi * 3900 * tt)) * np.exp(-tt / 0.3) * 0.4
def paws(t0, t1, rate=4.0, g=0.25):
    t = t0
    while t < t1: fx(tap(), t, float(r.uniform(-0.2, 0.2)), g); t += 1 / rate
def plop(g=0.5):
    n = ns(0.18); tt = np.arange(n) / SR
    return lp(colored(n, r, -0.4), 900) * np.exp(-tt / 0.04) * g + np.sin(2 * np.pi * (220 - 400 * tt) * tt) * np.exp(-tt / 0.05) * g * 0.6
def splats(t0, t1, every, g=0.3):
    t = t0
    while t < t1: fx(plop(g * float(r.uniform(0.6, 1.0))), t, float(r.uniform(-0.6, 0.6)), 0.5); t += every * float(r.uniform(0.6, 1.4))
def flaps(t0, t1, every=0.4, g=0.3, p=0.0):
    t = t0
    while t < t1: fx(G.whoosh(0.18, r, 0.3, 300, 1400), t, p, g); t += every

# ---- new sound makers ----
def boom_snd(d=2.2):
    n = ns(d); tt = np.arange(n) / SR
    low = np.sin(2 * np.pi * np.cumsum(55 * np.exp(-tt / 0.5) + 28) / SR) * np.exp(-tt / 0.7)
    nz = lp(colored(n, r, -0.4), 1800) * np.exp(-tt / 0.9) * 1.2
    return (low + nz) * 0.9
def mg(d=0.7, rate=17):
    n = ns(d); x = np.zeros(n); k = ns(0.03); tt = np.arange(k) / SR
    for i in range(int(d * rate)):
        a = ns(i / rate); seg = bp(colored(k, r, 0.0), 400, 5000) * np.exp(-tt / 0.008)
        x[a:a + k] += seg[: max(0, min(k, n - a))]
    return x * 0.8
def chug(t0, t1, rate=4.0, g=0.3):
    t = t0
    while t < t1:
        n = ns(0.16); tt = np.arange(n) / SR; fx(bp(colored(n, r, 0.0), 300, 3000) * np.exp(-tt / 0.06), t, -0.2, g); t += 1 / rate
def plane_pass(t, d=2.6, p0=-0.9, p1=0.9, g=0.6, f=95.0):
    passby(t, d, p0, p1, g, f); passby(t + 0.05, d, p0, p1, g * 0.7, f * 1.33)
def whistle_fall(d=0.9, f0=2200, f1=700):
    n = ns(d); tt = np.arange(n) / SR; f = np.linspace(f0, f1, n)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d) * 0.25
def pressclunk():
    n = ns(0.3); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 90 * tt) * np.exp(-tt / 0.06) + bp(colored(n, r, 0.0), 800, 4000) * np.exp(-tt / 0.02)) * 0.7
def bark(f0=520.0):
    n = ns(0.22); tt = np.arange(n) / SR; f = f0 * (1.2 - 0.5 * tt / 0.22)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR * 2))
    return bp(x * np.exp(-tt / 0.07) + 0.3 * colored(n, r, 0.0) * np.exp(-tt / 0.05), 300, 3000) * 0.6
def snore(d=1.6):
    n = ns(d); tt = np.arange(n) / SR; env = np.clip(np.sin(np.pi * tt / d), 0, 1) ** 2
    return lp(colored(n, r, -1.0), 400) * env * (0.6 + 0.4 * np.sin(2 * np.pi * 38 * tt)) * 0.8
def shot():
    n = ns(0.5); tt = np.arange(n) / SR
    return (hp(colored(n, r, 0.0), 400) * np.exp(-tt / 0.03) + np.sin(2 * np.pi * 70 * tt) * np.exp(-tt / 0.08)) * 0.9
def crunch():
    n = ns(0.2); tt = np.arange(n) / SR
    return bp(colored(n, r, 0.0), 1500, 6000) * (np.exp(-tt / 0.04) + 0.5 * np.exp(-((tt - 0.07) / 0.02) ** 2)) * 0.7
def crowd(t0, t1, g=0.4):
    bed(bp(colored(ns(t1 - t0), r, -0.5), 300, 2500) * 0.6, t0, t1, g)
def coo(g=0.5, f0=380.0):
    n = ns(0.5); tt = np.arange(n) / SR; f = f0 * (1 + 0.25 * np.sin(2 * np.pi * 3 * tt)) * (1 - 0.15 * tt)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * np.sin(2 * np.pi * 18 * tt))
    return lp(x, 900) * np.sin(np.pi * tt / 0.5) ** 2 * g
def pecks(t0, t1, rate=3.0, g=0.35, p=0.0):
    t = t0
    while t < t1: fx(tap(), t, p, g); t += 1 / rate
def sea(t0, t1, g=0.35):
    bed(lp(colored(ns(t1 - t0), r, -1.0), 700) * 0.7, t0, t1, g, name="sea wash")
def gull(f0=1500.0, g=0.5):
    """a herring-gull 'kyow': a harsh voiced glide down"""
    d = float(r.uniform(0.25, 0.4)); n = ns(d); tt = np.arange(n) / SR; f = f0 * (1.15 - 0.45 * tt / d)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) / k for k in range(1, 7)) + 0.3 * bp(colored(n, r, 0.1), 1500, 5000)
    return bp(x, 900, 5000) * np.sin(np.pi * tt / d) ** 0.5 * g * 0.6
def gulls(t0, t1, every=1.2, g=0.35):
    t = t0 + float(r.uniform(0, every))
    while t < t1 - 0.4:
        for k in range(int(r.integers(1, 4))): fx(gull(float(r.uniform(1200, 1800))), t + 0.32 * k, float(r.uniform(-0.7, 0.7)), g)
        t += every * float(r.uniform(0.6, 1.5))
def surf(t0, t1, g=0.35):
    n = ns(t1 - t0); tt = np.arange(n) / SR
    x = lp(colored(n, r, -0.8), 1400) * (0.45 + 0.55 * np.clip(np.sin(2 * np.pi * tt / 5.5) * 0.5 + 0.5, 0, 1) ** 2)
    bed(x * 0.8, t0, t1, g, name="surf")
def buzz(d):
    n = ns(d); tt = np.arange(n) / SR; f = 210 + 40 * smooth_noise(n, r, 3)
    return bp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 200, 3000) * (0.5 + 0.5 * smooth_noise(n, r, 2) ** 2) * 0.15
def ring(d=1.2):
    n = ns(d); tt = np.arange(n) / SR; on = (np.mod(tt, 0.6) < 0.4)
    return (np.sin(2 * np.pi * 1300 * tt) + np.sin(2 * np.pi * 1600 * tt)) * on * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 22 * tt))) * 0.15
def mega_boom():
    x = boom_snd(4.0); n = ns(4.0); tt = np.arange(n) / SR
    crack = hp(colored(n, r, 0.0), 500) * np.exp(-tt / 0.05) * 1.2
    sub = np.sin(2 * np.pi * np.cumsum(38 * np.exp(-tt / 1.2) + 22) / SR) * np.exp(-tt / 1.3) * 1.2
    return (x + crack + sub) * 0.9
def scream(t, n=6, g=0.25):
    for k in range(n): fx(G.whoa(r), t + 0.1 * k, -0.6 + 0.24 * k, g)
def glass():
    n = ns(0.6); tt = np.arange(n) / SR; out = np.zeros(n)
    for k in range(14):
        i = int(r.uniform(0, n * 0.6)); m = ns(0.08); u = np.arange(m) / SR; m = min(m, n - i)
        out[i:i + m] += (np.sin(2 * np.pi * float(r.uniform(2500, 6000)) * u) * np.exp(-u / 0.02))[:m] * float(r.uniform(0.2, 0.6))
    return out + hp(colored(n, r, 0.2), 2500) * np.exp(-tt / 0.1) * 0.5

def squeak(d=0.25, f0=900.0):
    n = ns(d); tt = np.arange(n) / SR; f = f0 * (1 + 0.6 * np.sin(np.pi * tt / d))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d) * 0.35
def hiss(d=0.8):
    n = ns(d); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.3), 2500) * np.sin(np.pi * tt / d) ** 0.5 * 0.5
def static(d):
    n = ns(d); return bp(colored(n, r, 0.2), 1200, 5000) * (0.4 + 0.6 * np.abs(smooth_noise(n, r, 25))) * 0.3
def slide_whistle(d=1.0, f0=1500.0, f1=300.0):
    n = ns(d); tt = np.arange(n) / SR; f = np.geomspace(f0, f1, n)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d) ** 0.4 * 0.35
def bikebell():
    n = ns(0.8); tt = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.25) * a for f, a in [(2400, 0.5), (3300, 0.3)]) * 0.5
def clink():
    n = ns(0.4); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 3200 * tt) + 0.5 * np.sin(2 * np.pi * 4700 * tt)) * np.exp(-tt / 0.08) * 0.4
def paddle():
    return plop(0.4)
def bong():
    n = ns(1.4); tt = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) * a for f, d, a in [(310, 0.7, 0.6), (742, 0.4, 0.4), (1190, 0.25, 0.3), (1810, 0.12, 0.2)]) + hp(colored(n, r, 0.2), 1500) * np.exp(-tt / 0.03)) * 0.9
def quill(d):
    n = ns(d); tt = np.arange(n) / SR
    return bp(colored(n, r, 0.3), 2500, 8000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 3.2 * tt))) * 0.3

def lamp_hum(d):
    n = ns(d); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 100 * tt) * 0.3 + np.sin(2 * np.pi * 200 * tt) * 0.12) * 0.25 + lp(colored(n, r, -1.0), 400) * 0.1
def room_tone(t0, t1, g=0.2): bed(lp(colored(ns(t1 - t0 + 0.3), r, -1.0), 500) * 0.3, t0, t1, g)
def clock(t0, t1, g=0.3):
    t, k = t0, 0
    while t < t1: fx(tick(k % 2 == 0), t, 0.3, g); t += 0.5; k += 1
def shutter():
    n = ns(0.12); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0.1), 2000, 7000) * (np.exp(-tt / 0.008) + 0.7 * np.exp(-((tt - 0.06) / 0.006) ** 2))) * 0.6
def tiptoe(t0, t1, rate=2.2, g=0.25):
    t = t0
    while t < t1: fx(tap(), t, float(r.uniform(-0.2, 0.2)), g); fx(G.creak(0.2, r), t + 0.05, 0.0, g * 0.25); t += 1 / rate
def street(t0, t1, g=0.22, birds=True):
    bed(G.breeze(t1 - t0 + 0.3, r, 0.3), t0, t1, g); murmur(t0, t1, g * 0.8, 3)
    if birds: bed(G.bird_chirps(t1 - t0 + 0.3, r, 0.4), t0, t1, g * 0.7)
def steam(d=1.2):
    n = ns(d); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.2), 900) * np.sin(np.pi * tt / d) ** 0.5 * 0.5
def chuff(t0, t1, rate0=1.5, rate1=4.5, g=0.4):
    t = t0
    while t < t1:
        u = (t - t0) / max(0.1, t1 - t0); n = ns(0.22); tt = np.arange(n) / SR
        fx(bp(colored(n, r, 0.0), 300, 3500) * np.exp(-tt / 0.07), t, 0.2, g); t += 1 / (rate0 + (rate1 - rate0) * u)
def train_whistle(d=1.0):
    n = ns(d); tt = np.arange(n) / SR; env = np.clip(tt / 0.05, 0, 1) * np.clip((d - tt) / 0.15, 0, 1)
    return sum(np.sin(2 * np.pi * f * tt) * a for f, a in [(880, 0.5), (1108, 0.4), (1318, 0.3)]) * env * 0.35 + hp(colored(n, r, 0.2), 2000) * env * 0.08
def police_whistle(d=0.8):
    n = ns(d); tt = np.arange(n) / SR; f = 2800 * (1 + 0.04 * np.sign(np.sin(2 * np.pi * 28 * tt)))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(tt / 0.02, 0, 1) * np.clip((d - tt) / 0.05, 0, 1) * 0.3
def foghorn(d=2.0):
    n = ns(d); tt = np.arange(n) / SR; env = np.clip(tt / 0.2, 0, 1) * np.clip((d - tt) / 0.5, 0, 1)
    x = sum(np.sin(2 * np.pi * f * tt) / k for k, f in enumerate([110, 220, 330, 440], 1))
    return lp(x, 700) * env * 0.6
def ship_horn(d=1.6):
    return foghorn(d) * 0.8 + lp(sum(np.sin(2 * np.pi * f * np.arange(ns(d)) / SR) for f in [147, 294]), 600) * np.clip(np.arange(ns(d)) / SR / 0.1, 0, 1) * np.clip((d - np.arange(ns(d)) / SR) / 0.4, 0, 1) * 0.3
def typewriter(t0, t1, g=0.3):
    t = t0
    while t < t1: fx(clack(), t, 0.1, g); t += float(r.uniform(0.07, 0.16))
def coinflip():
    n = ns(0.5); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * 4200 * tt) * np.exp(-tt / 0.12) * (0.6 + 0.4 * np.sin(2 * np.pi * 30 * tt)) * 0.3
def fan_hum(d):
    n = ns(d); tt = np.arange(n) / SR
    return lp(colored(n, r, -0.8), 600) * (0.7 + 0.3 * np.sin(2 * np.pi * 2.2 * tt)) * 0.3

def glocks(t0, t1, seq, bpm, vel=0.35, kind="glock"):
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        m = seq[k % len(seq)]
        if m: note((I.glock if kind == "glock" else I.musicbox)(F(m), vel, r, dur=1.0), t, 0.2)
        k += 1; t += B
def plucks(t0, t1, bpm, vel=0.3, ch=("C", "Am", "F", "G7")):
    B = 60 / bpm / 2; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[ch[(k // 8) % len(ch)]]
        note(I.pluck(F(c[1 + k % 3] + 12), vel * (0.9 if k % 2 == 0 else 0.6), r, dur=0.25, bright=0.7), t, 0.25 if k % 2 else -0.25)
        if k % 4 == 0: note(I.pluck(F(c[0]), vel * 0.8, r, dur=0.5, bright=0.3), t, -0.1)
        k += 1; t += B
def swell(t, d, ms, g=0.12, warm=900): note(I.pad([F(m) for m in ms], d, g, r, att=min(0.6, d * 0.3), rel=0.6, warm=warm), t)
def drumline(t0, t1, bpm=120, vel=0.3):
    B = 60 / bpm / 2; t, k = t0, 0
    while t < t1 - 0.05: note(I.snare(vel * (1.0 if k % 4 == 0 else 0.55), r, dur=0.14, tune=1.0, snappy=0.7), t, -0.1); k += 1; t += B
def thunder(d=3.0):
    n = ns(d); tt = np.arange(n) / SR
    crack = hp(colored(n, r, 0.0), 1200) * np.exp(-tt / 0.06) * 0.6
    roll = lp(colored(n, r, -1.2), 260) * (np.exp(-tt / 1.2) * (0.6 + 0.4 * np.abs(smooth_noise(n, r, 5))))
    return (crack + roll * 2.2) * 0.9
def rain_bed(t0, t1, g=0.35, name=None):
    bed(bp(colored(ns(t1 - t0 + 0.4), r, 0.2), 900, 9000) * 0.5 + lp(colored(ns(t1 - t0 + 0.4), r, -0.6), 700) * 0.3, t0, t1, g, fade=0.4, name=name)
def rustle(d, g=1.0):
    """a million balloons: a broad rubbery rush with squeaks in it"""
    n = ns(d); tt = np.arange(n) / SR
    x = bp(colored(n, r, -0.2), 250, 3500) * (0.6 + 0.4 * np.abs(smooth_noise(n, r, 18)))
    for k in range(int(d * 14)):
        i = int(r.uniform(0, n - ns(0.2))); s = squeak(float(r.uniform(0.06, 0.16)), float(r.uniform(700, 1600)))
        x[i:i + len(s)] += s * float(r.uniform(0.1, 0.35))
    return x * np.clip(tt / 0.4, 0, 1) * g
def bumps(t0, t1, every, g=0.3):
    """balloons landing: soft rubbery thumps"""
    t = t0
    while t < t1:
        n = ns(0.12); tt = np.arange(n) / SR
        fx((np.sin(2 * np.pi * float(r.uniform(140, 260)) * tt) * np.exp(-tt / 0.03) + lp(colored(n, r, -0.3), 1200) * np.exp(-tt / 0.02) * 0.5), t, float(r.uniform(-0.7, 0.7)), g)
        t += every * float(r.uniform(0.5, 1.5))
def neigh(d=1.1, f0=620.0):
    n = ns(d); tt = np.arange(n) / SR; u = tt / d
    f = f0 * (1.25 - 0.55 * u) * (1 + 0.06 * np.sin(2 * np.pi * 11 * tt))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) / k for k in range(1, 10))
    return bp(x, 500, 3800) * np.sin(np.pi * u) ** 0.6 * (0.7 + 0.3 * np.sin(2 * np.pi * 16 * tt)) * 0.45
def gallop(t0, t1, g=0.35):
    t = t0
    while t < t1:
        for dt in (0.0, 0.07, 0.15): fx(hoof(), t + dt, float(r.uniform(-0.3, 0.3)), g)
        t += 0.42
def boat_engine(t0, t1, g=0.3): bed(engine(t1 - t0 + 0.3, 38.0, 40.0), t0, t1, g, name="boat engine")
def clap_snd():
    n = ns(0.15); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0.1), 700, 4000) * np.exp(-tt / 0.02) + np.sin(2 * np.pi * 220 * tt) * np.exp(-tt / 0.03) * 0.3) * 0.8
def hooves(t0, t1, rate=2.2, g=0.3, p=0.0):
    t = t0
    while t < t1: fx(hoof(), t, p, g); fx(hoof(), t + 0.12, p, g * 0.8); t += 1 / rate
# 1-2 the street: breeze, birds, murmurs; pigeons burst up on 'Emperor'; chuckles on 'Your Majesty'
# ---------------------------------------------------------------- Smalls cues
_w = [int(x) for x in re.search(r"\[([0-9, ]+)\]\.includes\(s\.id\)", _st).group(1).split(",")]
WHIPS = [SHOT_A[k - 1] for k in _w]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.32)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
CH.update({"Dm": [38, 50, 53, 57], "A7": [45, 49, 52, 55], "Gm": [43, 50, 55, 58], "Bb": [46, 50, 53, 58], "F": [41, 53, 57, 60]})
def gun_boom(d=1.8):
    n = ns(d); tt = np.arange(n) / SR
    crack = hp(colored(n, r, 0.0), 600) * np.exp(-tt / 0.03) * 1.1
    body = np.sin(2 * np.pi * np.cumsum(62 * np.exp(-tt / 0.25) + 30) / SR) * np.exp(-tt / 0.45)
    return (crack + body + lp(colored(n, r, -0.8), 900) * np.exp(-tt / 0.6)) * 0.9
def far_boom(): return lp(boom_snd(2.4), 500) * 0.7
def crate_thump():
    n = ns(0.3); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 110 * tt) * np.exp(-tt / 0.05) + bp(colored(n, r, -0.2), 300, 2500) * np.exp(-tt / 0.03)) * 0.8
def bear_huff(d=0.5):
    n = ns(d); tt = np.arange(n) / SR
    return lp(colored(n, r, -0.4), 700) * np.sin(np.pi * tt / d) ** 0.8 * 0.6 + growl_snd(d) * 0.25
def cub_squeal():
    a = squeak(0.3, 700); a[:ns(0.25)] += squeak(0.25, 900) * 0.6; return a
def suck(d=1.4):
    out = np.zeros(ns(d))
    for k in range(int(d * 2.5)):
        x = gulp() * 0.5; i = ns(k / 2.5); out[i:i + len(x)] += x[: len(out) - i]
    return out
def tent_flap(d=1.0): return G.flag_flutter(d, r) * 0.6
def engine_idle(t0, t1, g=0.25): bed(engine(t1 - t0 + 0.3, 42.0, 44.0), t0, t1, g, name="truck engine idles")
def gun_line(t0, t1, every=2.2, g=0.18):
    t = t0 + float(r.uniform(0.3, 1.0))
    while t < t1 - 0.6: fx(far_boom(), t, float(r.uniform(-0.8, 0.8)), g * float(r.uniform(0.6, 1.0))); t += every * float(r.uniform(0.7, 1.4))


CH.update({"Am": [45, 52, 57, 60], "Em": [40, 52, 55, 59], "Dm": [38, 50, 53, 57], "F": [41, 53, 57, 60], "G": [43, 50, 55, 59], "C": [36, 52, 55, 60], "E7": [40, 50, 56, 59]})
TOGO = [69, 72, 76, 74, 72, 71, 72, 69]      # Togo's theme, A minor
def gallop_mus(t0, t1, seq, bpm=150, vel=0.4, tune=None, drum=True):
    """the running music: a gallop on low plucks, timpani on the bar, horns singing Togo's theme"""
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 4) % len(seq)]]
        for j, (d, v) in enumerate([(0, 1.0), (0.5, 0.55), (0.75, 0.7)]):
            note(I.pluck(F(c[0] + (12 if j else 0)), vel * 0.75 * v, r, dur=0.22, bright=0.5), t + d * B, -0.15)
        if k % 2: note(sum(I.pluck(F(m), vel * 0.2, r, dur=0.2, bright=0.6) for m in c[1:]), t, 0.25)
        if drum and k % 4 == 0: note(I.timpani(F(c[0] if c[0] > 37 else c[0] + 12), vel * 0.9, r, dur=0.8), t, 0.0)
        if drum: note(I.snare(vel * (0.22 if k % 2 else 0.12), r, dur=0.1, tune=1.0, snappy=0.7), t + 0.5 * B, 0.1)
        if tune is not None and k % 2 == 0: note(I.brass(F(tune[(k // 2) % len(tune)] - 12), B * 1.8, vel * 0.55, r, kind="horn"), t, 0.1)
        k += 1; t += B
def pant(d, rate=5.0):
    """a dog panting: short breathy bursts"""
    n = ns(d); tt = np.arange(n) / SR; e = np.maximum(0, np.sin(2 * np.pi * rate * tt)) ** 1.5
    return bp(colored(n, r, -0.1), 700, 3600) * e * 0.5
def pants(t0, t1, g=0.2, p=0.0, name=None): bed(pan(pant(t1 - t0 + 0.2), p), t0, t1, g, name=name)
def howl_wind(t0, t1, g=0.4, name=None):
    """a gale: broad roar plus two wandering whistles"""
    d = t1 - t0 + 0.3; n = ns(d); tt = np.arange(n) / SR
    base = lp(colored(n, r, -0.6), 900) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.37 * tt + 1))
    out = base * 0.9
    for f0, sp in ((520, 0.21), (760, 0.33)):
        w = f0 * (1 + 0.22 * np.sin(2 * np.pi * sp * tt + f0)); ph = 2 * np.pi * np.cumsum(w) / SR
        out = out + np.sin(ph) * lp(np.abs(colored(n, r, -0.5)), 3) * 0.25
    bed(out, t0, t1, g, name=name)
def ice_crack(d=0.9):
    n = ns(d); tt = np.arange(n) / SR
    snap = hp(colored(n, r, 0.1), 1500) * np.exp(-tt / 0.02) * 1.0; out = snap + np.sin(2 * np.pi * np.cumsum(180 * np.exp(-tt / 0.2) + 45) / SR) * np.exp(-tt / 0.22) * 0.9
    for _ in range(5):
        i = ns(float(r.uniform(0.03, d * 0.6))); m = min(n - i, ns(0.08)); out[i:i + m] += hp(colored(m, r, 0.1), 1200) * np.exp(-np.arange(m) / SR / 0.012) * float(r.uniform(0.3, 0.7))
    return out * 0.8
def sledrun(t0, t1, g=0.25, name=None):
    """runners hissing on snow, many paws"""
    n = ns(t1 - t0 + 0.3); tt = np.arange(n) / SR
    bed(bp(colored(n, r, -0.1), 1800, 6500) * (0.6 + 0.4 * np.sin(2 * np.pi * 2.7 * tt) ** 2) * 0.35, t0, t1, g, name=name); paws(t0, t1, 9.0, g * 0.75)
def dig(t0, t1, g=0.3):
    t = t0
    while t < t1: fx(crunch(), t, float(r.uniform(-0.3, 0.3)), g); t += float(r.uniform(0.2, 0.28))

# ---- music
CH.update({"F": [41, 53, 57, 60], "Bb": [46, 50, 53, 58], "C": [36, 52, 55, 60], "Dm": [38, 50, 53, 57], "Gm": [43, 50, 55, 58], "A7": [45, 49, 52, 55]})
# Auld Lang Syne in F from its first full bar: (note, beats)
AULD = [(65, 1.5), (65, .5), (65, 1), (69, 1), (67, 1.5), (65, .5), (67, 1), (69, 1), (65, 1.5), (65, .5), (69, 1), (72, 1), (74, 3), (74, 1), (72, 1.5), (69, .5), (69, 1), (65, 1), (67, 1.5), (65, .5), (67, 1), (69, 1), (65, 1.5), (62, .5), (62, 1), (60, 1), (65, 3), (74, 1)]
DECK = AULD
def timp(t, m=41, v=0.6, d=1.4): note(I.timpani(F(m), v, r, dur=d), t, 0.0)
def deck(t0, t1, bpm=138, vel=0.34, voice="horn", bass=True, tr=0, wob=0.0, tune=DECK, drums=False, minor=False):
    """the carol; wob makes the player drunk (late, bent notes)"""
    B = 60 / bpm; t, k, b = t0, 0, 0.0
    fl = {}
    while t < t1 - 0.08:
        m, d = tune[k % len(tune)]; m = (fl.get(m, m) if minor else m) + tr; dl = float(r.uniform(0, wob)) * B; L = min(d * B * 0.9, t1 - t)
        if voice == "horn": note(I.brass(F(m - 12), L, vel, r, kind="horn", fall=(-1.2 if wob and k % 3 == 2 else 0.0)), t + dl, 0.1); note(I.fife(F(m + 12 if m < 70 else m), L, vel * 0.3, r), t + dl, 0.2)
        elif voice == "tuba": note(I.brass(F(m - 24), L, vel, r, kind="tuba", fall=(-1.5 if wob and k % 3 == 2 else 0.0)), t + dl, -0.05)
        elif voice == "box": note(I.musicbox(F(m + 12), vel, r, dur=1.2), t + dl, 0.15)
        elif voice == "vibes": note(I.vibes(F(m), vel, r, dur=1.2), t + dl, 0.1)
        elif voice == "pluck": note(I.pluck(F(m), vel, r, dur=0.3, bright=0.6), t + dl, 0.1)
        t += d * B; k += 1
    if bass:
        t, k, seq = t0, 0, ("F", "C", "F", "Bb", "F", "C", "Dm", "F")
        while t < t1 - 0.1:
            c = CH[seq[(k // 4) % len(seq)] if not minor else ("Dm", "Gm", "Dm", "A7")[(k // 4) % 4]]
            note(I.pluck(F(c[0] + (7 if k % 2 else 0) + tr), vel * 1.05, r, dur=0.3, bright=0.4), t, -0.12)
            if k % 2: note(sum(I.pluck(F(m + tr), vel * 0.28, r, dur=0.18, bright=0.6) for m in c[1:]), t, 0.25)
            if drums: note(I.snare(vel * (0.5 if k % 2 else 0.3), r, dur=0.12, tune=1.0, snappy=0.7), t, -0.1); note(I.snare(vel * 0.22, r, dur=0.08, tune=1.0, snappy=0.7), t + B / 2, -0.1)
            t += B; k += 1
def creep(t0, t1, bpm=104, vel=0.34, tune=None, seq=("Dm", "Dm", "Gm", "A7")):
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 4) % len(seq)]]
        note(I.pluck(F(c[0] + (7 if k % 2 else 0)), vel, r, dur=0.4, bright=0.35), t, -0.1); note(I.brush(vel * 0.6, r), t + B / 2, 0.2)
        if tune and k % 2 == 0: note(I.brass(F(tune[(k // 2) % len(tune)] - 12), B * 1.6, vel * 0.75, r, kind="horn"), t, 0.1)
        k += 1; t += B
def sleigh(t0, t1, bpm=138, g=0.16):
    B = 60 / bpm / 2; t, k = t0, 0
    while t < t1 - 0.05: note(I.triangle(g * (1.0 if k % 2 == 0 else 0.5), r, dur=0.16, f=2900.0), t, 0.35); t += B; k += 1
def pipes(t0, t1, bpm=120, g=0.2, tr=0):
    """bagpipes: a reedy chanter with grace notes over two drones"""
    d = t1 - t0; n = ns(d); tt = np.arange(n) / SR
    reed = lambda f, tv: sum(np.sin(2 * np.pi * f * k * tv) / k ** 0.7 for k in range(1, 9))
    out = (reed(F(41 + tr), tt) * 0.35 + reed(F(53 + tr), tt * 1.002) * 0.3) * np.clip(tt / 0.25, 0, 1)
    B = 60 / bpm; t, k = 0.0, 0
    while t < d - 0.08:
        m, b = AULD[k % len(AULD)]; L = min(b * B, d - t); a = ns(t); q = np.arange(min(ns(L), n - a)) / SR
        x = reed(F(m + 12 + tr), q); gq = ns(0.035); x[:gq] = reed(F(m + 16 + tr), q[:gq]); out[a:a + len(q)] += x * 0.75 * np.clip((L - q) / 0.02, 0, 1); t += b * B; k += 1
    out = bp(out, 250, 5200) * np.clip((d - tt) / 0.12, 0, 1); note(out * g, t0, 0.1)
LURK = [62, 65, 64, 62, 57, 58, 57, 0]
def lurk(t0, t1, bpm=112, vel=0.36): creep(t0, t1, bpm, vel, [62, 65, 64, 62, 61, 62, 57, 57])

def honk(d=0.5, f0=210.0):
    """a giant penguin: a brassy, gravelly bray"""
    n = ns(d); tt = np.arange(n) / SR; f = f0 * (1 + 0.25 * np.sin(np.pi * np.clip(tt / d * 1.2, 0, 1))) * (1 + 0.05 * np.sign(np.sin(2 * np.pi * 27 * tt)))
    ph = 2 * np.pi * np.cumsum(f) / SR; x = sum(np.sin(k * ph) / k ** 0.8 for k in range(1, 12)) + 0.5 * colored(n, r, -0.2)
    return bp(x, 180, 3000) * np.sin(np.pi * tt / d) ** 0.4 * 0.5

def splosh(d=0.7):
    n = ns(d); tt = np.arange(n) / SR
    return (bp(colored(n, r, -0.1), 350, 5000) * np.clip(tt / 0.02, 0, 1) * np.exp(-tt / 0.18) + np.sin(2 * np.pi * (170 - 120 * tt) * tt) * np.exp(-tt / 0.07) * 0.5) * 0.8

# the Berners Street reel, F major, and its sneaky D minor cousin (Hook): (note, beats)
REEL = [(65, .5), (67, .5), (69, 1), (72, .5), (69, .5), (72, 1), (74, .5), (72, .5), (70, .5), (69, .5), (67, 2), (64, .5), (65, .5), (67, 1), (70, .5), (67, .5), (70, 1), (72, .5), (70, .5), (69, .5), (67, .5), (65, 2)]
SLY = [(62, .5), (64, .5), (65, 1), (69, .5), (65, .5), (68, 1), (69, .5), (68, .5), (65, .5), (64, .5), (62, 2), (61, .5), (62, .5), (64, 1), (67, .5), (64, .5), (65, 1), (64, .5), (62, .5), (61, 1), (62, 2)]
def reel(t0, t1, bpm=144, vel=0.36, voice="pluck", drums=False, bass=True, tr=0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=REEL, drums=drums, tr=tr)
def sly(t0, t1, bpm=112, vel=0.34, voice="pluck", bass=True): deck(t0, t1, bpm, vel, voice, bass=bass, tune=SLY, minor=True)
def pipe_snd(m, d, g=0.3, wheeze=0.0):
    """one church-organ note: stacked flue pipes with a breathy start; wheeze lets the wind run out"""
    n = ns(d); tt = np.arange(n) / SR; f = F(m) * (1 - wheeze * np.clip((tt - 0.4 * d) / (0.6 * d), 0, 1) ** 2); ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(a * np.sin(ph * h) for h, a in ((0.5, 0.5), (1, 1.0), (2, 0.7), (3, 0.28), (4, 0.36), (6, 0.12), (8, 0.14))) + bp(colored(n, r, 0), 800, 4000) * 0.12 * np.exp(-tt / 0.06)
    return x * np.clip(tt / 0.025, 0, 1) * np.clip((d - tt) / 0.06, 0, 1) * g * 0.4
def organ_chord(t, ms, d, g=0.3, to=None, wheeze=0.0):
    for m in ms:
        x = pan(pipe_snd(m, d, g, wheeze), 0.1 * (m % 3 - 1)); place(mus if to is None else to, x, t, 1.0)
def organ_tune(t0, t1, bpm=144, g=0.22):
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.1:
        m, d = REEL[k % len(REEL)]; L = min(d * B, t1 - t); organ_chord(t, [m, m + 12], L * 0.95, g); t += d * B; k += 1
# a village brass band tune in F: a proud, slightly overweight march; it turns green (minor, late, bent) as the cheese does
BIG = [(60, .5), (65, 1), (65, .5), (69, 1), (67, .5), (65, .5), (70, 1), (69, .5), (67, .5), (72, 2), (74, 1), (72, .5), (70, .5), (69, 1), (65, 1), (67, .5), (69, .5), (67, .5), (64, .5), (65, 2)]
SOUR = [(57, .5), (62, 1), (62, .5), (65, 1), (64, .5), (62, .5), (68, 1), (65, .5), (64, .5), (69, 2), (70, 1), (69, .5), (68, .5), (65, 1), (62, 1), (64, .5), (65, .5), (64, .5), (61, .5), (62, 2)]
def band(t0, t1, bpm=132, vel=0.42, voice="horn", drums=True, bass=True, tr=0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=BIG, drums=drums, tr=tr)
def sour(t0, t1, bpm=100, vel=0.38, voice="tuba", wob=0.0, bass=True): deck(t0, t1, bpm, vel, voice, bass=bass, tune=SOUR, minor=True, wob=wob)
T3 = 1 / 3
def tamb(t0, t1, bpm=138, g=0.14):
    t, k = t0, 0
    while t < t1 - 0.05: note(I.triangle(g * (1.0 if k % 3 == 0 else 0.5), r, dur=0.1, f=3600.0), t, 0.35); t += 20 / bpm; k += 1
def toll(t, m=50, g=0.4): note(I.glock(F(m + 12), g, r, dur=2.4), t, 0.0); note(I.pad([F(m - 12), F(m)], 1.6, g * 0.4, r, att=0.02, rel=0.9, warm=700), t)
T3 = 1 / 3
# the ship's hornpipe in F: dotted, proud, a little too much gold on it; HEEL is the same tune falling over in D minor
SHIP = [(65, .75), (67, .25), (69, .5), (72, .5), (77, 1), (76, .5), (74, .5), (72, .75), (70, .25), (69, .5), (67, .5), (69, 1), (65, 1), (70, .75), (72, .25), (74, .5), (70, .5), (72, 1), (69, .5), (65, .5), (67, .75), (69, .25), (67, .5), (64, .5), (65, 2)]
HEEL = [(62, .75), (64, .25), (65, .5), (69, .5), (74, 1), (72, .5), (70, .5), (69, .75), (67, .25), (65, .5), (64, .5), (65, 1), (62, 1), (67, .75), (69, .25), (70, .5), (67, .5), (69, 1), (65, .5), (62, .5), (61, .75), (62, .25), (64, .5), (61, .5), (62, 2)]
def ship_t(t0, t1, bpm=126, vel=0.42, voice="horn", drums=True, bass=True, tr=0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=SHIP, drums=drums, tr=tr)
def heel(t0, t1, bpm=92, vel=0.4, voice="horn", bass=True, wob=0.0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=HEEL, minor=True, wob=wob)
def hit(t, ms=(53, 57, 60, 65), g=0.44): stab(t, list(ms), g, "horn"); timp(t, ms[0] - 12 if ms[0] - 12 > 35 else ms[0], 0.9, 1.6)
# the bat squadron's swing march: BATS in F (brassy, swung), NIGHT is its sneaky D minor cousin
T3 = 1 / 3; T6 = 2 / 3
BATS = [(72, T6), (69, T3), (72, T6), (74, T3), (72, 1), (69, 1), (70, T6), (67, T3), (70, T6), (72, T3), (70, 2), (69, T6), (65, T3), (69, T6), (72, T3), (77, 1), (74, 1), (72, T6), (70, T3), (69, T6), (67, T3), (65, 2)]
NIGHT = [(62, T6), (65, T3), (69, 1), (68, T6), (69, T3), (65, 1), (62, T6), (65, T3), (70, 1), (69, T6), (70, T3), (67, 1), (64, T6), (67, T3), (69, 1), (65, T6), (64, T3), (62, 1), (61, T6), (64, T3), (62, 2)]
def ride(t0, t1, bpm=144, g=0.2):
    """swung brushes: ding, ding-a, ding"""
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        note(I.brush(g, r), t, 0.3)
        if k % 2: note(I.brush(g * 0.6, r), t + B * T6, 0.3); note(I.snare(g * 0.5, r, dur=0.1, tune=1.1, snappy=0.6), t, -0.1)
        t += B; k += 1
def swing(t0, t1, bpm=144, vel=0.42, voice="horn", drums=True, bass=True, tr=0):
    deck(t0, t1, bpm, vel, voice, bass=bass, tune=BATS, tr=tr)
    if drums: ride(t0, t1, bpm, 0.36)
def night(t0, t1, bpm=116, vel=0.38, voice="pluck", bass=True, wob=0.0, drums=False):
    deck(t0, t1, bpm, vel, voice, bass=bass, tune=NIGHT, minor=True, wob=wob)
    if drums: ride(t0, t1, bpm, 0.3)
def hit(t, ms=(53, 57, 60, 65), g=0.44): stab(t, list(ms), g, "horn"); timp(t, ms[0] - 12 if ms[0] - 12 > 35 else ms[0], 0.9, 1.6)
# the stork galop: a racetrack bugle turned into a tune; WILL is the same legs tiptoeing in D minor; CRADLE rocks it to sleep
STORK = [(65, .5), (65, .25), (69, .25), (72, .5), (69, .5), (72, .5), (77, .5), (76, .5), (74, .5), (72, .5), (74, .25), (72, .25), (70, .5), (67, .5), (70, 1), (67, .5), (72, .5), (69, .5), (69, .25), (70, .25), (72, .5), (69, .5), (74, .5), (72, .5), (70, .5), (67, .5), (64, .5), (67, .5), (70, .5), (64, .5), (65, 1), (77, 1)]
WILLT = [(62, .5), (0, .5), (65, .5), (64, .5), (62, .5), (69, 1), (68, .5), (69, .5), (70, .5), (69, .5), (65, .5), (67, 1), (64, 1), (61, .5), (0, .5), (64, .5), (67, .5), (65, .5), (64, .5), (62, .5), (57, .5), (61, .5), (62, .5), (64, .5), (61, .5), (62, 2)]
CRADLE = [(69, 1), (72, .5), (69, 1), (65, .5), (67, 1), (70, .5), (67, 1.5), (65, 1), (69, .5), (72, 1), (77, .5), (74, 1), (72, .5), (69, 1.5)]
def galop(t0, t1, bpm=152, vel=0.42, voice="horn", drums=True, bass=True, tr=0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=STORK, drums=drums, tr=tr)
def will(t0, t1, bpm=112, vel=0.38, voice="pluck", bass=True, wob=0.0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=WILLT, minor=True, wob=wob)
def cradle(t0, t1, bpm=96, vel=0.36, voice="box", bass=False, tr=0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=CRADLE, tr=tr)
def bugle(t, g=0.5, tr=0):
    for m, a, d in [(60, 0, .13), (65, .14, .13), (69, .28, .13), (72, .42, .13), (72, .56, .07), (72, .64, .07), (69, .72, .13), (72, .86, .45)]: note(I.brass(F(m + tr - 12), d, g, r, kind="horn"), t + a, 0.1)
def button(t, ms=(41, 53, 57, 65), g=0.45, d=0.6): note(sum(I.pluck(F(m), g, r, dur=d, bright=0.5) for m in ms), t, 0.0)
# the goat polka: big flat feet and a silly skip; MATCH is the same goat seen by somebody with a lighter; HYMN is it asleep in the snow
GOATP = [(65, .5), (65, .5), (69, .5), (72, .5), (74, 1), (72, 1), (70, .5), (70, .5), (67, .5), (70, .5), (69, 1), (65, 1), (67, .5), (69, .5), (70, .5), (72, .5), (74, .5), (77, .5), (72, 1), (70, .5), (69, .5), (67, .5), (64, .5), (65, 1), (77, .5), (65, .5)]
MATCHT = [(62, .5), (62, .5), (65, .5), (69, .5), (70, 1), (69, 1), (67, .5), (67, .5), (64, .5), (67, .5), (65, 1), (62, 1), (64, .5), (65, .5), (67, .5), (68, .5), (69, .5), (74, .5), (69, 1), (67, .5), (65, .5), (64, .5), (61, .5), (62, 2)]
HYMN = [(65, 1), (69, 1), (72, 2), (74, 1), (72, 1), (69, 2), (70, 1), (69, 1), (67, 1), (65, 1), (64, 1), (67, 1), (65, 2)]
def polka(t0, t1, bpm=144, vel=0.42, voice="horn", drums=True, bass=True, tr=0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=GOATP, drums=drums, tr=tr)
def matchm(t0, t1, bpm=112, vel=0.38, voice="pluck", bass=True, wob=0.0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=MATCHT, minor=True, wob=wob)
def hymn(t0, t1, bpm=100, vel=0.36, voice="box", bass=False, tr=0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=HYMN, tr=tr)
def blazem(t0, t1, g=0.46):
    hit(t0, (50, 53, 57, 62), g); matchm(t0 + 0.25, t1, 160, 0.44, "horn"); drumline(t0 + 0.25, t1, 160, 0.3)
COURT = [(65, 1), (72, .5), (70, .5), (69, 1), (72, 1), (74, .5), (72, .5), (70, .5), (69, .5), (67, 1), (72, 1), (65, 1), (69, .5), (70, .5), (72, 1), (77, 1), (74, .5), (72, .5), (70, .5), (67, .5), (65, 2)]
CRACKT = [(62, 1), (69, .5), (67, .5), (65, 1), (64, .5), (62, .5), (61, 1), (64, .5), (65, .5), (62, 1), (57, 1), (62, .5), (64, .5), (65, .5), (67, .5), (69, 1), (70, 1), (69, .5), (67, .5), (64, .5), (61, .5), (62, 2)]
def court(t0, t1, bpm=126, vel=0.42, voice="horn", drums=True, bass=True, tr=0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=COURT, drums=drums, tr=tr)
def crackm(t0, t1, bpm=108, vel=0.4, voice="pluck", bass=True): deck(t0, t1, bpm, vel, voice, bass=bass, tune=CRACKT, minor=True)
def tumble(t0, t1, g=0.46): hit(t0, (50, 53, 56, 62), g); crackm(t0 + 0.25, t1, 176, 0.44, "horn"); drumline(t0 + 0.25, t1, 176, 0.32)
JACKT = [(65, .5), (69, .5), (72, 1), (70, .5), (69, .5), (67, 1), (67, .5), (70, .5), (74, 1), (72, .5), (70, .5), (69, 1), (69, .5), (72, .5), (77, 1), (76, .5), (74, .5), (72, 1), (70, .5), (69, .5), (67, .5), (64, .5), (65, 2)]
MUDT = [(62, 1.5), (61, .5), (62, 1), (57, 1), (65, 1.5), (64, .5), (62, 1), (61, 1), (62, .5), (64, .5), (65, 1), (69, 1.5), (67, .5), (65, 1), (64, 1), (62, 2)]
def jack(t0, t1, bpm=132, vel=0.42, voice="horn", drums=True, bass=True, tr=0): deck(t0, t1, bpm, vel, voice, bass=bass, tune=JACKT, drums=drums, tr=tr)
def mud(t0, t1, bpm=92, vel=0.42, voice="tuba", bass=True): deck(t0, t1, bpm, vel, voice, bass=bass, tune=MUDT, minor=True)
def e(k): return S[k] - 0.05
# the boater two-step (syncopated, cocky) and PROWL, the same swagger on tiptoe in D minor
STRUT = [(72, .75), (69, 1.25), (70, .75), (67, 1.25), (69, .5), (70, .5), (71, .5), (72, 1), (74, .5), (72, 1), (77, .75), (74, 1.25), (72, .75), (69, 1.25), (70, .5), (69, .5), (67, .5), (64, .5), (65, 2)]
PROWLT = [(62, .5), (0, .5), (62, .5), (65, .5), (64, .75), (61, 1.25), (62, .5), (0, .5), (65, .5), (69, .5), (68, 2), (70, .75), (69, 1.25), (65, .75), (64, 1.25), (62, .5), (61, .5), (57, .5), (61, .5), (62, 2)]
def strut(t0, t1, bpm=168, vel=0.42, voice="horn", drums=True, bass=True, tr=0):
    deck(t0, t1, bpm, vel, voice, bass=bass, tune=STRUT, tr=tr)
    if drums: ride(t0, t1, bpm, 0.32)
def prowl(t0, t1, bpm=116, vel=0.42, voice="pluck", bass=True): deck(t0, t1, bpm, vel, voice, bass=bass, tune=PROWLT, minor=True)
def rumpus(t0, t1, bpm=184, g=0.46): hit(t0, (50, 53, 57, 62), g); prowl(t0 + 0.2, t1, bpm, 0.46, "horn"); drumline(t0 + 0.2, t1, bpm, 0.3)
# MAIL: the postman's march; HEAVY: the same march with too much to carry, in C minor
MAIL = [(67, .5), (72, .5), (72, 1), (74, .5), (76, .5), (72, 1), (76, .5), (77, .5), (79, 1), (76, 1), (77, .5), (76, .5), (74, 1), (71, 1), (67, 1), (69, .5), (71, .5), (72, 1), (67, 1), (64, .5), (67, .5), (72, 1), (76, 1), (74, .5), (72, .5), (74, 1), (71, 1), (72, 2), (0, 1)]
HEAVYT = [(60, 1), (63, .5), (62, .5), (60, 1), (55, 1), (63, 1), (67, .5), (65, .5), (63, 2), (62, 1), (65, .5), (63, .5), (62, 1), (59, 1), (60, 2), (55, 1), (0, 1)]
def march(t0, t1, bpm=126, vel=0.44, voice="pluck", drums=True, bass=True, tr=0):
    deck(t0, t1, bpm, vel, voice, bass=bass, tune=MAIL, tr=tr)
    if drums: drumline(t0, t1, bpm, 0.24)
def heavy(t0, t1, bpm=100, vel=0.42, voice="tuba", bass=True): deck(t0, t1, bpm, vel, voice, bass=bass, tune=HEAVYT, minor=True)
# 1-4
swell(0.02, T_DROP, [48, 55, 60, 64], 0.2, 1400); hit(T_DROP, (48, 52, 55, 60), 0.58); march(T_DROP + 0.45, e(1), 132, 0.46, "horn"); [button(t, (48 + 2 * k, 60 + 2 * k, 64 + 2 * k), 0.42, 0.3) for k, t in enumerate((2.73, 3.02, 3.32))]; heavy(S[2], e(3), 126, 0.44, "tuba"); march(S[3], e(4), 126, 0.44, "horn"); sec("a bank in the mail", 0, S[4])
# 5-8
march(S[4], T_FANCY - 0.05, 112, 0.4, "vibes", False); swell(T_FANCY, S[5] - T_FANCY, [60, 64, 67, 72], 0.26, 1600); march(S[5], 13.4, 112, 0.4, "pluck", False); wah(13.5, 60, 0.44); heavy(S[6], e(7), 96, 0.42, "tuba"); heavy(S[7], 17.1, 96, 0.38, "pluck", False); hit(17.2, (48, 51, 55, 60), 0.46); wah(T_WORTH, 58, 0.36); sec("no railway", S[4], S[8])
# 9-12
march(S[8], e(9), 132, 0.46, "horn"); march(S[9], 22.55, 132, 0.42, "box", False); hit(T_RULE - 0.3, (47, 53, 55, 59), 0.44); swell(T_RULE, S[10] - T_RULE, [43, 50, 53, 59], 0.18, 900); march(S[10], T_FIFTY - 0.05, 120, 0.38, "box", False); button(T_FIFTY, (48, 60, 64, 67), 0.42); glocks(S[11] + 0.1, 26.7, (72, 76, 79, 76, 74, 77, 79, 0), 260, 0.26); button(26.75, (48, 60, 64, 72), 0.48); sec("one rule", S[8], S[12])
# 13-18
march(S[12], T_LB - 0.05, 138, 0.44, "pluck"); button(T_LB, (48, 60, 64, 72), 0.48); swell(S[13], S[14] - S[13], [48, 55, 60, 64], 0.14, 900); button(T_STAMP + 0.05, (36, 48, 55), 0.5, 0.4); march(S[14], e(15), 150, 0.46, "horn"); hit(S[15] + 0.2, (48, 51, 55, 60), 0.54); heavy(S[15] + 0.5, e(16), 126, 0.46, "horn"); heavy(S[16], e(17), 92, 0.42, "tuba"); march(S[17], 38.5, 112, 0.38, "vibes", False); wah(38.6, 58, 0.42); sec("fifteen thousand bricks", S[12], S[18])
# 19-22
march(S[18], e(19), 152, 0.48, "horn"); march(S[19], e(20), 108, 0.42, "box", True, True, 2); march(S[20], e(21), 160, 0.46, "pluck"); glocks(S[21] + 0.05, 47.9, (60, 62, 64, 65, 67, 69, 71, 72), 300, 0.24); button(47.95, (48, 60, 64, 72), 0.44); wah(48.6, 60, 0.42); march(49.7, e(22), 112, 0.36, "vibes", False); sec("the long way round", S[18], S[22])
# 23-27
heavy(S[22], 51.9, 100, 0.44, "tuba"); hit(52.05, (48, 51, 55, 60), 0.42); heavy(52.4, e(23), 112, 0.4, "tuba"); heavy(S[23], e(24), 184, 0.46, "horn"); drumline(S[23], e(24), 184, 0.34); hit(S[24] + 0.2, (47, 50, 53, 59), 0.48); drumline(S[24] + 0.4, e(25), 120, 0.36); swell(S[24] + 0.3, S[25] - S[24] - 0.3, [43, 50, 55, 59], 0.24, 900); hit(T_TWOH, (43, 50, 55, 59), 0.5); drumline(T_TWOH + 0.3, T_NOT1, 120, 0.3); button(T_NOT1 + 0.07, (43, 55, 59), 0.46); wah(58.7, 55, 0.34); march(S[26], e(27), 132, 0.48, "horn"); sec("too late", S[22], S[27])
# 28-32
march(S[27], e(28), 112, 0.42, "pluck", False); march(S[28], e(29), 112, 0.42, "vibes", False); button(T_NOST, (43, 55, 59), 0.44); wah(67.2, 60, 0.4); drumline(S[30], T_OPEN - 0.05, 132, 0.4); march(T_OPEN, e(31), 138, 0.5, "horn"); swell(S[31], S[32] - S[31], [48, 55, 60, 64], 0.26, 1400); march(S[31] + 0.1, e(32), 100, 0.38, "vibes", False); sec("the bank opens", S[27], S[32])
# 33-35
march(S[32], 73.85, 104, 0.4, "box", False); wah(73.95, 57, 0.4); swell(S[33], T_ONCE + 0.1 - S[33], [47, 53, 55, 59], 0.22, 1200); hit(T_ONCE + 0.2, (48, 52, 55, 60), 0.58); drumline(T_ONCE + 0.6, T_CAME - 0.15, 132, 0.36); swell(T_ONCE + 0.6, T_CAME - T_ONCE - 0.7, [43, 50, 55, 59], 0.24, 1200); hit(T_CAME - 0.1, (48, 60, 64, 67), 0.58); march(T_CAME + 0.2, 78.3, 144, 0.46, "horn"); button(78.4, (36, 48, 60, 64, 72), 0.6, 0.6); note(I.glock(F(84), 0.3, r, dur=0.6), 78.42, 0.1); sec("and it came", S[32], DUR)

# ---- SFX
def yell(t, n=4, g=0.3):
    for k in range(n): fx(G.hurrah(r, 0.6 + 0.1 * k, 0.9), t + 0.05 * k, -0.5 + 0.3 * k, g)
def chirp():
    n = ns(0.07); tt = np.arange(n) / SR; f = 5200 - 2600 * tt / 0.07
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.07) * 0.35
def bats_s(t0, t1, every=0.09, g=0.45, wing=0.6):
    """a colony: leathery wing beats and small chirps"""
    t = t0
    while t < t1:
        p = float(r.uniform(-0.8, 0.8)); fx(G.whoosh(0.12, r, 0.3, 250, 1600), t, p, wing * float(r.uniform(0.5, 1.0)))
        if r.uniform() < 0.55: fx(chirp(), t + 0.03, p, g * float(r.uniform(0.4, 1.0)))
        t += every * float(r.uniform(0.6, 1.4))
def fire_s(t0, t1, g=0.6, name=None): bed(roar(t1 - t0 + 0.3) + crackle(t1 - t0 + 0.3, 16) * 0.8, t0, t1, g, fade=0.15, name=name)
def field(t0, t1, g=0.4, birds=True):
    bed(G.breeze(t1 - t0 + 0.3, r, 0.4), t0, t1, g)
    if birds: bed(G.bird_chirps(t1 - t0 + 0.3, r, 0.3), t0, t1, g * 0.5)
def bang(t, g=1.0, name=None): fx(mega_boom(), t, 0.0, g, name=name); [fx(crate_thump(), t + 0.35 + 0.11 * k, -0.5 + 0.2 * k, 0.5) for k in range(5)]
def drill(d):
    n = ns(d); tt = np.arange(n) / SR; f = 900 + 160 * np.sin(2 * np.pi * 1.6 * tt); ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.4 * bp(colored(n, r, 0.1), 2000, 6000)) * 0.2
def snores(t0, t1, every=1.0, g=0.5):
    t, k = t0, 0
    while t < t1 - 0.4: fx(snore(0.9), t, -0.4 + 0.4 * (k % 3), g); t += every; k += 1
def cry(d=0.7, f0=430.0, g=1.0):
    """a newborn's 'waah': nasal harmonics that rise, hang and sag, with a flutter"""
    n = ns(d); tt = np.arange(n) / SR; u = tt / d
    f = f0 * (0.82 + 0.3 * np.sin(np.pi * np.clip(u * 1.15, 0, 1)) ** 0.7) * (1 + 0.02 * np.sin(2 * np.pi * 7 * tt)); ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) / k ** 0.9 for k in range(1, 10)); y = bp(x, 900, 1700) + 0.6 * bp(x, 2600, 3900) + 0.25 * bp(x, 350, 700)
    return y * np.clip(u / 0.08, 0, 1) * np.clip((1 - u) / 0.25, 0, 1) * (0.8 + 0.2 * np.sin(2 * np.pi * 19 * tt)) * g * 0.5
def giggle(k=4, f0=560.0, g=1.0):
    out = np.zeros(ns(0.13 * k + 0.12))
    for j in range(k):
        n = ns(0.09); tt = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.05 * j) * (1.18 - 0.3 * tt / 0.09)) / SR
        x = sum(np.sin(q2 * ph) / q2 for q2 in range(1, 7)); a = ns(0.13 * j); out[a:a + n] += bp(x, 500, 3000) * np.sin(np.pi * tt / 0.09) ** 0.7
    return out * g * 0.5
def babies(t0, t1, every=0.6, g=0.45, cryp=0.4):
    t = t0
    while t < t1:
        p = float(r.uniform(-0.7, 0.7)); f = float(r.uniform(400, 500))
        fx(cry(float(r.uniform(0.5, 0.8)), f, 1.0) if r.uniform() < cryp else giggle(int(r.integers(3, 6)), f * 1.3), t, p, g * float(r.uniform(0.7, 1.0))); t += every * float(r.uniform(0.7, 1.3))
def bill_clap(n=5):
    """a stork's bill clatter"""
    out = np.zeros(ns(0.07 * n + 0.1))
    for k in range(n): x = clack() * (0.6 + 0.4 * (k % 2)); a = ns(0.065 * k); out[a:a + len(x)] += x[: len(out) - a]
    return out
def wings(t0, t1, every=0.16, g=0.5):
    t = t0
    while t < t1: fx(G.whoosh(0.2, r, 0.4, 180, 1300), t, float(r.uniform(-0.7, 0.7)), g * float(r.uniform(0.6, 1.0))); t += every * float(r.uniform(0.7, 1.3))
def gavel(t, g=0.9): fx(stamp(), t, 0.0, g); fx(clack(), t, 0.0, g * 0.7)
def bleat(d=0.8, f0=300.0, g=1.0):
    """a giant straw goat: a deep, wobbling 'me-e-e-eh'"""
    n = ns(d); tt = np.arange(n) / SR; u = tt / d
    f = f0 * (1.08 - 0.22 * u) * (1 + 0.035 * np.sin(2 * np.pi * 8.5 * tt)); ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(q * ph) / q ** 0.75 for q in range(1, 13)) + 0.35 * colored(n, r, -0.2)
    y = bp(x, 500, 1100) + 0.7 * bp(x, 1500, 2600) + 0.4 * bp(x, 180, 500)
    return y * np.clip(u / 0.07, 0, 1) * np.clip((1 - u) / 0.25, 0, 1) * (0.62 + 0.38 * np.sin(2 * np.pi * 8.5 * tt)) * g * 0.5
def strike(t, g=1.0): fx(hiss(0.45) * 1.2, t, 0.1, g); fx(rustle(0.3), t - 0.05, 0.1, g); bed(crackle(0.9), t + 0.15, t + 1.0, g * 0.7)
def whump(t, g=1.0): fx(lp(boom_snd(1.6), 420), t, 0.0, g); fx(G.whoosh(0.7, r, 0.35, 150, 1800), t - 0.1, 0.0, g)
def night_s(t0, t1, g=0.4): howl_wind(t0, t1, g)
def caw(f0=900.0, d=0.13):
    n = ns(d); tt = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f0 * (1.15 - 1.6 * tt)) / SR
    return bp(sum(np.sin(q * ph) / q ** 0.6 for q in range(1, 7)) + 0.4 * colored(n, r, 0), 700, 4200) * np.sin(np.pi * tt / d) ** 0.6 * 0.4
def flock(t0, t1, every=0.09, g=0.5):
    t = t0
    while t < t1: fx(caw(float(r.uniform(760, 1250))), t, float(r.uniform(-0.8, 0.8)), g * float(r.uniform(0.4, 1.0))); t += every * float(r.uniform(0.6, 1.5))
def chopper(t0, t1, g=0.8):
    n = ns(t1 - t0 + 0.3); tt = np.arange(n) / SR; e = np.maximum(0, np.sin(2 * np.pi * 11.0 * tt)) ** 3
    bed((lp(colored(n, r, -0.4), 700) * e * 1.6 + lp(engine(t1 - t0 + 0.3, 60.0, 62.0)[:n] if len(engine(0.5, 60.0, 62.0)) else colored(n, r, -1), 900) * 0.35), t0, t1, g, fade=0.25, name="helicopter")
def indoor(t0, t1, g=0.5): room_tone(t0, t1, g)
def pit_s(t0, t1, g=0.6):
    room_tone(t0, t1, g); t = t0 + 0.1
    while t < t1 - 0.3: fx(gurgle(0.4), t, float(r.uniform(-0.5, 0.5)), g * 1.1); t += float(r.uniform(0.45, 0.9))
def buzzing(t0, t1, g=0.35): bed(buzz(t1 - t0 + 0.2) * (0.6 + 0.4 * smooth_noise(ns(t1 - t0 + 0.2), r, 5)), t0, t1, g)
def smash(t, g=1.1, name=None):
    fx(G.timber_tear(r, 0.9), t - 0.04, 0.0, g, name=name); fx(G.wood_crack(r), t, -0.2, g); fx(lp(boom_snd(1.4), 420), t + 0.02, 0.0, g * 0.8)
    for k in range(8): fx(crate_thump(), t + 0.18 + 0.1 * k + float(r.uniform(0, 0.05)), float(r.uniform(-0.6, 0.6)), g * 0.5)
def dunk(t, p=0.0, g=0.9): fx(splosh(0.7), t, p, g); fx(plop(0.6), t + 0.04, p, g * 0.8)
def ratchet(t0, t1, every=0.2, g=0.7, name=None):
    t, k = t0, 0
    while t < t1:
        fx(clack(), t, 0.25 * (-1) ** k, g * (1.0 if k % 2 else 0.75)); t += every; k += 1
        if k % 5 == 0: fx(G.creak(0.3, r, 90, 200), t, 0.0, g * 0.6)
    if name: cues.append(f"| sfx | {name} | {t0:.2f}-{t1:.2f} s |")
def squelch(t0, t1, every=0.4, g=0.8):
    t = t0
    while t < t1: fx(gurgle(0.3), t, float(r.uniform(-0.4, 0.4)), g); fx(plop(0.5), t + 0.12, 0.0, g * 0.7); t += every
def crush(t, p=0.0, g=1.0, name=None):
    """a straw boater under a boot"""
    fx(crunch(), t, p, g * 1.3, name=name); fx(crunch(), t + 0.05, p, g * 0.9); fx(G.wood_crack(r), t + 0.01, p, g * 0.25); fx(thud(), t, p, g * 0.7)
def pok(t, p=0.0, g=0.9): fx(tap(), t, p, g * 1.3); fx(crunch(), t + 0.01, p, g * 0.7); fx(G.whoosh(0.18, r, 0.4, 400, 2600), t - 0.12, p, g * 0.6)
def cheer(t0, t1, every=0.5, g=0.4):
    t = t0
    while t < t1: yell(t, 3, g); t += every * float(r.uniform(0.7, 1.3))
def brawl(t0, t1, every=0.17, g=0.8):
    t = t0
    while t < t1:
        p = float(r.uniform(-0.6, 0.6)); k = int(r.integers(0, 4))
        if k == 0: fx(thud(), t, p, g)
        elif k == 1: crush(t, p, g * 0.6)
        elif k == 2: fx(G.oof(r), t, p, g * 0.6)
        else: pok(t, p, g * 0.8)
        t += every * float(r.uniform(0.6, 1.4))
def shiver(t0, t1, every=0.09, g=0.6): [fx(tick(k % 2 == 0), t0 + every * k, 0.0, g) for k in range(int((t1 - t0) / every))]
def drips(t0, t1, every=0.28, g=0.8):
    t = t0
    while t < t1: fx(drip(), t, float(r.uniform(-0.6, 0.6)), g * float(r.uniform(0.6, 1.0))); t += every * float(r.uniform(0.6, 1.4))
def flyby(t, d=2.2, g=0.7, f=95.0): plane_pass(t, d, -0.8, 0.8, g, f)
def box(t, g=0.8, p=0.0):
    """a heavy parcel set down: cardboard thump and paper"""
    fx(thud(), t, p, g); fx(crate_thump(), t + 0.01, p, g * 0.6); fx(paper(0.16), t, p, g * 0.5)
def brk(t, g=0.9, p=0.0): fx(clack(), t, p, g); fx(thud(), t, p, g * 0.8); fx(crunch(), t + 0.01, p, g * 0.4)
def boxes(t0, t1, every=0.16, g=0.7):
    t = t0
    while t < t1: box(t, g * float(r.uniform(0.6, 1.0)), float(r.uniform(-0.6, 0.6))); t += every * float(r.uniform(0.6, 1.4))
# 1-4
street(0, S[1], 0.35); fx(slide_whistle(0.7, 1700, 500), 0.02, 0.0, 0.6); fx(G.whoosh(0.7, r, 0.4, 200, 1800), 0.05, 0.0, 0.9); fx(lp(boom_snd(1.6), 420), T_DROP, 0.0, 1.2, name="a bank lands in the street"); box(T_DROP, 1.4); fx(G.whoa(r), T_DROP + 0.15, -0.4, 0.5); fx(G.whoa(r), T_DROP + 0.25, 0.4, 0.5); murmur(1.0, S[1], 0.4, 5); fx(rustle(0.5), 1.2, 0.0, 0.6)
indoor(S[1], S[2], 0.4); [brk(t, 1.2, p) for t, p in ((2.73, -0.4), (3.02, 0.0), (3.32, 0.4))]; cues.append("| sfx | brick by brick | 2.7-3.3 s |"); street(S[2], S[3], 0.35); feet(S[2], S[3], 3.4, 0.8); [fx(G.creak(0.35, r, 160, 340), 3.8 + 0.5 * k, 0.1, 0.6) for k in range(4)]; [fx(G.oof(r), t, 0.0, 0.5) for t in (4.2, 5.2)]
street(S[3], S[4], 0.4); [fx(clink(), 6.0 + 0.41 * k, 0.4 * (-1) ** k, 0.8) for k in range(8)]; cues.append("| sfx | trowels on the scaffold | 6.0-9.0 s |"); [fx(scrape(0.3), 6.3 + 0.9 * k, 0.3, 0.6) for k in range(3)]; feet(5.9, 8.8, 2.4, 0.4); fx(paper(0.4), 7.6, 0.0, 0.9)
# 5-8
indoor(S[4], S[5], 0.45); [fx(ding(2100 + 260 * k), T_FANCY + 0.13 * k, 0.1 * k, 0.6) for k in range(4)]; cues.append("| sfx | one very fancy brick | 10.2 s |"); fx(G.whoa(r), T_FANCY + 0.1, -0.3, 0.45); fx(giggle(3, 300.0), 11.2, 0.4, 0.4); howl_wind(S[5], S[6], 0.7, name="desert wind"); [fx(rustle(0.32), 12.6 + 0.5 * k, 0.4 - 0.25 * k, 0.5) for k in range(4)]; fx(G.creak(0.7, r, 120, 260), 13.55, 0.0, 0.8, name="the station sign creaks"); fx(gull(700.0), 14.2, 0.5, 0.4)
howl_wind(S[6], S[7], 0.25); gallop(S[6], S[7], 0.5); bed(lp(colored(ns(2.0), r, -0.8), 500), S[6], S[7], 0.8, name="the wagon rumbles"); [fx(G.creak(0.3, r, 90, 200), 15.1 + 0.45 * k, 0.0, 0.7) for k in range(4)]; fx(neigh(0.7), 15.4, 0.5, 0.35); indoor(S[7], S[8], 0.4); fx(G.creak(0.35, r, 200, 420), 17.15, 0.0, 0.8); [fx(clink(), 17.25 + 0.09 * k, 0.4, 0.9) for k in range(4)]; fx(thud(), 17.4, 0.4, 1.0, name="four bags of money"); fx(gulp(), 18.4, 0.0, 0.8)
# 9-12
indoor(S[8], S[14], 0.45); murmur(S[8], S[9], 0.4, 4); [box(t, 0.9, p) for t, p in ((19.0, -0.4), (19.5, 0.4), (20.3, -0.3), (20.8, 0.3))]; fx(bell(), 18.95, 0.2, 0.6, name="post office bell"); fx(coinflip(), 21.95, 0.2, 1.0, name="cheap"); fx(pop_snd(), 21.95, 0.2, 0.7); fx(G.whoosh(0.3, r, 0.4, 300, 2200), 22.55, 0.2, 0.7); fx(clack(), 22.85, 0.2, 1.1, name="one rule"); box(23.7, 1.0); [fx(G.creak(0.22, r, 260, 520), 23.75 + 0.2 * k, 0.0, 0.5) for k in range(3)]; fx(ding(1900), T_FIFTY, 0.0, 0.7, name="fifty pounds"); typewriter(25.45, 26.6, 0.25); [fx(quill(0.3), t, 0.1, 1.3) for t in (25.55, 25.95, 26.35)]; cues.append("| sfx | chalk on the board | 25.5-26.6 s |"); fx(ding(2500), 26.75, 0.0, 0.8, name="idea")
# 13-18
[brk(T_TEN + 0.045 * k, 0.75, -0.4 + 0.09 * k) for k in range(10)]; cues.append("| sfx | ten bricks | 27.3-27.8 s |"); fx(rustle(0.45), T_WRAP + 0.22, 0.0, 1.0, name="wrapped in paper"); [fx(paper(0.22), T_WRAP + 0.25 + 0.13 * k, 0.3 * (-1) ** k, 0.9) for k in range(4)]; box(T_LB - 0.05, 0.9); fx(ding(1900), T_LB + 0.12, 0.0, 0.7); fx(stamp(), T_STAMP + 0.05, 0.0, 1.6, name="stamp"); fx(thud(), T_STAMP + 0.05, 0.0, 1.0); clock(30.3, S[14], 0.5)
indoor(S[14], S[17], 0.45); [box(t, 0.95, p) for t, p in ((30.98, -0.3), (31.2, 0.1), (31.62, 0.4), (31.9, -0.1), (32.15, 0.2), (32.34, 0.0), (32.5, 0.4))]; cues.append("| sfx | parcel after parcel | 31.0-32.5 s |"); bed(roar(1.6), S[15], S[16], 0.7); boxes(S[15], 34.4, 0.1, 0.95); fx(lp(boom_snd(1.4), 420), 33.0, 0.0, 0.9, name="fifteen thousand bricks"); fx(G.whoa(r), 33.2, 0.0, 0.5); [fx(G.creak(0.6, r, 70, 170), 34.9 + 0.8 * k, 0.0, 0.8) for k in range(3)]; fx(stamp(), 34.97, 0.0, 1.2); fx(G.oof(r), 36.4, 0.2, 0.5)
indoor(S[17], S[18], 0.4); [fx(tap(), 37.4 + 0.1 * k, -0.3 + 0.08 * k, 1.1) for k in range(8)]; [fx(quill(0.22), 38.55 + 0.17 * k, 0.0, 1.5) for k in range(2)]; cues.append("| sfx | not the short way | 38.6 s |"); fx(G.oof(r), 38.75, -0.3, 0.5)
# 19-22
field(S[18], S[19], 0.35); chuff(S[18], S[19], 5.0, 6.0, 0.8); fx(train_whistle(0.8), 39.95, 0.1, 0.8, name="the train to Colorado"); bed(lp(colored(ns(2.2), r, -0.9), 500), S[18], S[19], 0.9); [fx(clack(), 39.8 + 0.28 * k, 0.0, 0.5) for k in range(7)]; field(S[19], S[20], 0.4); chuff(S[19], S[20], 2.6, 2.0, 0.8); fx(train_whistle(0.45) * 0.8, 41.85, 0.0, 0.6, name="the tiny railway climbs"); fx(steam(0.8), 42.7, 0.0, 0.6); fx(G.creak(0.6, r, 120, 260), 43.0, 0.0, 0.6)
bed(engine(2.8, 52.0, 58.0), S[20], S[21], 0.9, name="the mail truck"); howl_wind(S[20], S[21], 0.2); [fx(crate_thump(), 43.95 + 0.56 * k, 0.0, 1.0) for k in range(5)]; [fx(squeak(0.18, 700), 44.1 + 0.56 * k, 0.0, 0.4) for k in range(4)]; fx(horn(0.3, 430), 44.9, 0.2, 0.5); fx(G.whoa(r), 45.0, 0.0, 0.45); indoor(S[21], S[22], 0.4); [fx(tick(k % 2 == 0), 46.4 + 0.08 * k, -0.4 + 0.04 * k, 0.9) for k in range(18)]; cues.append("| sfx | four hundred miles round | 46.4-47.8 s |"); fx(pop_snd(), 47.1, 0.0, 0.9); fx(pop_snd(), 48.55, -0.2, 0.9); fx(boing(0.4), 48.9, 0.2, 0.5); clock(49.1, S[22], 0.45)
# 23-27
indoor(S[22], S[24], 0.45); boxes(S[22], S[23], 0.3, 0.7); [fx(G.creak(0.6, r, 70, 170), 50.4 + 0.9 * k, 0.0, 0.7) for k in range(3)]; fx(rustle(0.4), 50.9, 0.0, 0.8); box(52.05, 1.3); fx(G.oof(r), 52.1, 0.0, 0.7, name="one more on the head"); feet(S[23], S[24], 7.0, 0.7); boxes(S[23], S[24], 0.2, 0.7); [fx(squeak(0.2, 800), 52.95 + 0.33 * k, 0.4 * (-1) ** k, 0.6) for k in range(6)]; cues.append("| sfx | barrows at a run | 52.9-54.8 s |"); fx(G.whoa(r), 53.5, 0.0, 0.4)
indoor(S[24], S[26], 0.45); fx(thud(), 55.35, 0.0, 1.2, name="Washington bangs the desk"); [fx(paper(0.3), 55.35 + 0.12 * k, 0.4 * (-1) ** k, 0.9) for k in range(6)]; feet(54.9, S[25], 4.0, 0.5); fx(G.whoosh(0.3, r, 0.4, 300, 2200), 55.9, 0.2, 0.7); fx(clack(), T_NEW, 0.2, 1.2); fx(stamp(), T_TWOH, 0.0, 1.5, name="two hundred pounds a day"); fx(stamp(), T_NOT1, 0.0, 1.2); fx(scrape(0.5), 57.75, -0.4, 0.8); fx(clack(), 58.38, -0.2, 1.4, name="not one brick more"); fx(G.whoosh(0.35, r, 0.4, 300, 2200), 58.4, -0.5, 0.8); brk(59.0, 0.8, -0.7)
howl_wind(S[26], S[27], 0.2); bed(engine(2.8, 46.0, 52.0), S[26], S[27], 0.8, name="trucks to the horizon"); [passby(59.7 + 0.5 * k, 2.0, -0.6, 0.6, 0.5, 48.0 + 4 * k) for k in range(3)]; [fx(horn(0.25, 380 + 50 * k), 60.3 + 0.45 * k, -0.4 + 0.3 * k, 0.5) for k in range(4)]
# 28-32
street(S[27], S[30], 0.45); feet(S[27], S[28], 2.2, 0.4); fx(tap(), 63.3, 0.1, 1.4); fx(tap(), 63.5, 0.1, 1.4, name="knock on the brick"); [fx(scrape(0.28), 64.85 + 0.42 * k, 0.4, 0.8) for k in range(4)]; [fx(clink(), 65.0 + 0.42 * k, 0.4, 0.8) for k in range(4)]; [fx(squeak(0.14, 1200), 64.8 + 0.3 * k, -0.4, 0.35) for k in range(6)]; cues.append("| sfx | polish and mortar | 64.8-66.5 s |"); fx(thud(), T_NOST, 0.3, 0.9); fx(slide_whistle(0.6, 700, 300), 67.2, -0.3, 0.4); feet(67.2, S[30], 3.0, 0.5)
street(S[30], S[31], 0.35); murmur(S[30], S[31], 0.4, 6); fx(G.whoosh(0.15, r, 0.4, 2000, 6000), T_OPEN - 0.05, 0.0, 0.9); fx(clack(), T_OPEN, 0.0, 1.2, name="ribbon cut"); cheer(T_OPEN + 0.05, S[31], 0.45, 0.5); [fx(pop_snd(), T_OPEN + 0.1 + 0.16 * k, -0.4 + 0.2 * k, 0.6) for k in range(5)]; street(S[31], S[32], 0.35); passby(70.8, 1.8, -0.8, 0.8, 0.8, 70.0); fx(shutter(), 72.0, 0.1, 1.2, name="photo of the bank today")
# 33-35
field(S[32], S[33], 0.45); [fx(tap(), 72.75 + 0.18 * k, 0.1, 1.0) for k in range(10)]; fx(beep(1400), 73.9, 0.1, 0.6); fx(beep(1100), 74.05, 0.1, 0.6, name="parcel: late"); fx(growl_snd(0.5), 74.6, 0.0, 0.4); field(S[33], DUR, 0.4); fx(slide_whistle(0.75, 1700, 450), T_ONCE - 0.55, 0.0, 0.6); fx(G.whoosh(0.7, r, 0.4, 200, 1800), T_ONCE - 0.5, 0.0, 0.9); fx(lp(boom_snd(1.6), 420), T_ONCE + 0.2, 0.0, 1.3, name="the parcel lands on the lawn"); box(T_ONCE + 0.2, 1.5); fx(G.whoa(r), T_ONCE + 0.35, -0.3, 0.6); feet(76.2, 76.9, 4.0, 0.7); fx(quill(0.3), 76.95, 0.2, 1.2)
fx(rustle(0.9), T_CAME - 0.2, 0.0, 1.3, name="the paper bursts"); [fx(paper(0.35), T_CAME - 0.12 + 0.1 * k, 0.5 * (-1) ** k, 1.0) for k in range(6)]; fx(G.whoosh(0.5, r, 0.4, 200, 2600), T_CAME - 0.15, 0.0, 1.0); cheer(T_CAME, 78.4, 0.4, 0.45); fx(register(), 77.8, 0.0, 0.6); fx(bell(), 78.4, 0.1, 0.6)
# ---------------------------------------------------------------- mix
v, sr = read_wav("../voice/voice48.wav")
assert sr == SR, sr
v = v if v.ndim == 1 else v.mean(0)
voice = np.zeros((2, N)); place(voice, pan(v[:N], 0.0), 0.0)
voice = norm_to(voice, -16.0, "integrated")
mus = norm_to(mus, -20.0, "integrated")
sfx = norm_to(sfx, -24.0, "integrated")
def level(x, lo, hi, most):
    """per-shot rider: nudges a stem into [lo, hi] dB in every shot, at most `most` dB, with soft joins"""
    g = np.zeros(N)
    for a, b in zip(S, S[1:]):
        i, j = ns(a), min(N, ns(b)); q = 20 * np.log10(np.sqrt((x[:, i:j].mean(0) ** 2).mean()) + 1e-6); g[i:j] = np.clip(np.clip(q, lo, hi) - q, -most, most)
    n = ns(0.12); return x * dbg(np.convolve(np.pad(g, n, mode="edge"), np.ones(n) / n, "same")[n:-n])[None]
mus = level(mus, -25.5, -22.0, 9.0)
sfx = level(sfx, -31.0, -25.0, 7.0)
env = np.abs(voice[0]); k = ns(0.08); env = np.convolve(env, np.ones(k) / k, "same")
mus *= dbg(-3.0 * np.clip(env / (env.max() * 0.15), 0, 1))
ir = make_ir(1.4, 7)
mus = 0.8 * mus + 0.2 * convolve_st(mus, ir)[:, :N]
mix = voice + mus + sfx
tail = np.ones(N); a = ns(DUR - 1.2); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
mix = norm_to(mix * tail[None], -14.0, "integrated")
A = np.abs(mix); mix = np.sign(mix) * np.where(A > 0.6, 0.6 + 0.35 * np.tanh((A - 0.6) / 0.35), A)
def save(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1).T * 32767).astype(np.int16).tobytes())
os.makedirs("stems", exist_ok=True)
save("mix.wav", mix); save("stems/music.wav", mus); save("stems/sfx.wav", sfx); save("stems/voice.wav", voice)
open("cues.md", "w").write("| type | what | when |\n|---|---|---|\n" + "\n".join(cues) + "\n")
print(f"mix {integrated(mix):.1f} LUFS (voice {integrated(voice):.1f}, music {integrated(mus):.1f}, sfx {integrated(sfx):.1f}), {N / SR:.1f} s")
