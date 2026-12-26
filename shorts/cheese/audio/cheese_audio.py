# Sound for "The Cheese That Took Over the White House": one original brass band tune that goes sour with the cheese.
import sys, os, wave, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2220
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1837)
mus = np.zeros((2, N))
# word times straight from the picture's story.ts, so sound and picture share one clock
_st = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../studio/src/videos/cheese/story.ts")).read()
for line in _st.splitlines():
    if line.startswith("export const T_"):
        for k, v in re.findall(r"(T_[A-Z0-9]+) = ([0-9.]+)", line): globals()[k] = float(v)
SHOT_A = [int(a) for a in re.findall(r"^  \[(\d+), \"", _st[_st.index("const L0"):_st.index("];", _st.index("const L0"))], re.M)] + [TOTAL]
assert len(SHOT_A) == 40, len(SHOT_A)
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
        i = int(r.uniform(0, len(out) - 400)); m = ns(0.01); tt = np.arange(m) / SR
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
        i = int(r.uniform(0, len(out) - 400)); m = ns(0.01); tt = np.arange(m) / SR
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
# 1-3 hook: ten thousand people, one cheese
timp(0.02, 41, 0.9, 1.4); band(0.02, S[2] - 0.08, 156, 0.5); stab(S[2], [53, 57, 60, 65], 0.42, "horn"); note(I.glock(F(84), 0.45, r, dur=1.0), T_ONE + 0.03, 0.1); sec("a whole town band for one cheese", 0, S[3])
# 4-7 the farm
band(S[3] + 0.05, S[5] - 0.05, 112, 0.36, "pluck", drums=False); band(S[5], S[6] - 0.08, 126, 0.42, "tuba"); sec("the band tune on a farm: plucked, then a tuba for the cows", S[3], S[6])
for k in range(8): note(I.glock(F([65, 69, 72, 77, 81, 84, 89, 93][k]), 0.3, r, dur=0.8), S[6] + 0.15 + 0.09 * k, 0.1)
swell(S[6], S[7] - S[6], [53, 57, 60, 65], 0.2, 1200); band(S[6] + 1.0, S[7] - 0.05, 126, 0.34, "vibes", drums=False); band(S[7], S[8] - 0.08, 144, 0.4, "pluck")
# 8-10 the press and the seesaw
stab(S[8] + 0.02, [53, 57, 60], 0.34, "horn"); sour(S[8] + 0.3, T_WIDE - 0.05, 120, 0.36, "tuba"); stab(T_WIDE, [53, 60], 0.38, "horn"); stab(T_THICK, [55, 62], 0.42, "horn"); drumline(S[9], 18.7, 150, 0.36); band(S[9], 18.7, 132, 0.34, "pluck", drums=False)
timp(18.8, 36, 1.0, 2.0); stab(18.82, [41, 53, 57, 60], 0.5, "horn"); sec("a drum roll and one very heavy note", S[9], S[10])
# 11-14 the parade
band(S[10], T_FIRE - 0.1, 138, 0.52); timp(T_CHEER, 41, 0.8, 1.2); timp(T_FIRE, 36, 1.0, 2.0); sec("the parade at full blast", S[10], T_FIRE)
note(I.pluck(F(65), 0.45, r, dur=0.5, bright=0.6), 24.16, 0.0); note(I.pluck(F(60), 0.45, r, dur=0.7, bright=0.5), T_CHEESE, 0.0); note(I.glock(F(84), 0.3, r, dur=0.8), T_CHEESE + 0.25, 0.2)
# 15-17 the president
fanfare(S[14] + 0.05, 58, 0.5); drumline(S[14], S[15], 126, 0.34); swell(S[14], S[15] - S[14], [41, 53, 57, 60], 0.18, 1000); fanfare(T_AJ, 53, 0.55); band(T_AJ + 0.75, S[16] - 0.08, 126, 0.42)
band(S[16], T_FRONT - 0.05, 120, 0.4, "tuba"); timp(T_FRONT, 36, 1.0, 1.8); wah(T_FRONT + 0.25, 56, 0.42); sec("a fanfare for Jackson, a wah for his front hall", S[14], S[17])
# 18-20 the summer: the tune goes off
band(S[17], S[18] - 0.1, 92, 0.34, "box", drums=False); sour(S[18], S[19] - 0.05, 84, 0.42, "tuba", wob=0.25); swell(S[18], S[19] - S[18], [38, 45, 50, 56], 0.18, 700); sour(S[19], T_FRIDGE - 0.05, 72, 0.4, "tuba", wob=0.35); swell(S[19], S[20] - S[19], [38, 44, 50, 53], 0.24, 600); wah(T_FRIDGE + 0.02, 53, 0.34); sec("the tune melts: slow, minor and late", S[18], S[20])
# 21-26 doors open
creep(S[20], T_THREW - 0.08, 132, 0.4); fanfare(T_THREW, 58, 0.55); timp(T_THREW, 41, 1.0, 1.6); band(T_THREW + 0.7, S[23] - 0.6, 144, 0.46); stab(T_EVB, [53, 57, 60, 65, 69], 0.5, "horn")
drumline(S[23] - 0.55, S[23], 168, 0.4); deck(S[23], S[27] - 0.05, 172, 0.52, "horn", tune=BIG, drums=True, tr=2); timp(S[23], 43, 0.9, 1.4); timp(T_CAME, 43, 1.0, 1.4); timp(T_TROD, 36, 0.9, 1.4); sec("the stampede: the band at double speed", S[23], S[27])
# 28-29 gone; the smell
note(sum(I.pluck(F(m), 0.4, r, dur=1.0, bright=0.4) for m in (41, 53)), S[27] + 0.05, 0.0); band(S[27] + 0.35, S[28] - 0.25, 84, 0.34, "box", drums=False, bass=False); wah(T_GONE, 58, 0.34)
swell(S[28], S[29] - S[28], [38, 45, 50, 56], 0.24, 700); sour(S[28] + 0.05, T_NOT - 0.05, 80, 0.36, "tuba", wob=0.2); stab(T_NOT, [38, 44, 50, 56], 0.45, "horn"); sec("empty music box, then the smell", S[27], S[29])
# 30-34 Van Buren
fanfare(S[29] + 0.1, 53, 0.42); band(52.6, S[30] - 0.05, 120, 0.38); sour(S[30], S[31] - 0.05, 104, 0.4, "pluck"); wah(T_VB + 0.75, 53, 0.34); band(S[31], S[32] - 0.05, 138, 0.42, "pluck"); band(S[32], S[33] - 0.05, 146, 0.44, "tuba"); band(S[33], S[34] - 0.08, 150, 0.42, "pluck"); sec("a scrubbing polka", S[31], S[34])
timp(T_BAN, 38, 1.0, 1.6); stab(T_BAN, [38, 50, 53, 57], 0.5, "horn"); sour(T_BAN + 0.45, S[35] - 0.1, 112, 0.36, "pluck"); sec("the law is laid down", S[34], S[35])
# 36-39 the end that isn't
band(S[35], S[36] - 0.05, 88, 0.36, "box", drums=False); swell(S[35], S[36] - S[35], [41, 53, 57, 60], 0.18, 1000); note(I.pluck(F(56), 0.45, r, dur=0.6, bright=0.4), T_NOTQ, 0.0); sec("all is peace, until a sniff", S[35], S[37])
swell(S[36], S[37] - S[36], [38, 45, 50, 56], 0.16, 700); creep(S[37], T_ONE2 - 0.08, 112, 0.38, [62, 65, 64, 62, 61, 62, 57, 57]); fanfare(T_ONE2, 53, 0.5); timp(T_ONE2, 41, 0.9, 1.4)
swell(S[38], 2.2, [38, 45, 50, 56], 0.18, 700); stab(T_SEVEN, [50, 53, 56], 0.4, "horn"); stab(T_POUNDS, [38, 50, 53, 57], 0.5, "horn"); timp(T_POUNDS, 36, 1.0, 2.0); band(71.5, 73.0, 116, 0.38, "tuba", drums=False); note(sum(I.pluck(F(m), 0.45, r, dur=0.9, bright=0.5) for m in (41, 53, 57, 65)), 73.2, 0.0); sec("seven hundred more pounds, and the band shrugs", S[38], DUR)

# ---- SFX
def yell(t, n=4, g=0.3):
    for k in range(n): fx(G.hurrah(r, 0.6 + 0.1 * k, 0.9), t + 0.05 * k, -0.5 + 0.3 * k, g)
def door(t, g=0.6): fx(G.creak(0.35, r, 200, 420), t, 0.0, g * 0.8); fx(thud(), t + 0.02, 0.0, g * 0.5)
def flutter(t, n, g=0.4, every=0.12):
    for k in range(n): fx(paper(0.14), t + every * k, float(r.uniform(-0.6, 0.6)), g)
def mob(t0, t1, g=0.4, name=None):
    crowd(t0, t1, g); murmur(t0, t1, g * 0.7)
    if name: cues.append(f"| sfx | {name} | {t0:.2f}-{t1:.2f} s |")
def dawn(t0, t1, g=0.25): street(t0, t1, g)
def rap(t, g=1.0): fx(thud(), t, 0.0, 0.7 * g); fx(clack(), t, 0.0, 1.0 * g); fx(tap(), t, 0.0, 1.0 * g)
def boing_s(t, g=0.5): fx(boing(0.5), t, 0.0, g)
def flies(t0, t1, g=0.3):
    n = ns(t1 - t0); tt = np.arange(n) / SR
    for k in range(3):
        f = 190 + 37 * k + 26 * smooth_noise(n, r, 5); ph = 2 * np.pi * np.cumsum(f) / SR; x = bp(np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.4 * np.sin(3 * ph), 250, 2600) * (0.55 + 0.45 * np.sin(2 * np.pi * (0.5 + 0.23 * k) * tt + k)) * 0.35
        bed(pan(x, -0.6 + 0.6 * k), t0, t1, g, fade=0.15)
def squelch(g=1.0):
    n = ns(0.26); tt = np.arange(n) / SR; f = 420 * np.exp(-tt / 0.1) + 90
    return (bp(colored(n, r, -0.3), 250, 1900) * np.exp(-tt / 0.06) + np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.07) * 0.6) * g
def moo(d=1.1, f0=125.0):
    n = ns(d); tt = np.arange(n) / SR; u = tt / d; f = f0 * (0.9 + 0.35 * np.sin(np.pi * np.clip(u * 1.1, 0, 1))); ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) / k ** 0.9 for k in range(1, 16)); return (bp(x, 180, 900) + 0.25 * bp(x, 900, 2000) * u) * np.sin(np.pi * u) ** 0.5 * 0.5
def sniff(d=0.28):
    n = ns(d); tt = np.arange(n) / SR; return bp(colored(n, r, 0.2), 900, 6000) * (tt / d) ** 1.4 * np.clip((d - tt) / 0.03, 0, 1) * 0.7
# 1-3
mob(0.0, S[2], 0.95, "ten thousand hungry people"); yell(0.05, 5, 0.4)
for t in np.arange(0.15, S[1], 0.33): fx(squelch(), float(t), float(r.uniform(-0.4, 0.4)), 0.9)
feet(S[1], S[2], 9.0, 0.7); yell(1.75, 5, 0.35); murmur(S[2], S[3], 0.3); fx(squeak(0.3, 800), 3.95, 0.0, 0.4); fx(ding(1900), T_ONE + 0.02, 0.0, 0.35, name="one cheese")
# 4-7
dawn(S[3], S[5], 0.45); feet(S[3], 6.4, 2.2, 0.45); fx(coo(0.4), 6.6, -0.4, 0.35); fx(moo(1.0), S[4] + 0.15, 0.3, 0.7, name="one cow"); fx(squelch(), T_THOMAS + 0.35, 0.1, 1.0, name="lick"); fx(squeak(0.2, 900), T_THOMAS + 0.55, 0.0, 0.4)
dawn(S[5], S[6], 0.35)
for k in range(7): fx(moo(0.9 + 0.1 * (k % 3), 105 + 13 * k), S[5] + 0.05 + 0.23 * k, -0.7 + 0.23 * k, 0.5)
cues.append("| sfx | a hundred and forty-nine more cows | 9.30-11.10 s |"); hooves(S[5], S[6], 2.6, 0.35)
fx(pop_snd(), S[6] + 0.5, 0.0, 0.8, name="the idea"); fx(G.whoosh(0.6, r, 0.4, 300, 1800), S[6] + 0.55, 0.0, 0.4); fx(boing(0.5), 12.35, 0.0, 0.45); dawn(S[6], S[7], 0.25)
murmur(S[7], S[8], 0.7); laughs(13.6, 3, 0.25); fx(G.babble(1.4, r, 240.0, 1.1), 13.35, -0.3, 0.45, name="the whole country gossips"); fx(G.babble(1.2, r, 130.0, 0.9), 13.8, 0.4, 0.45)
# 8-10
fx(G.creak(0.8, r, 110, 240), S[8] + 0.05, -0.1, 0.9, name="the press"); fx(G.creak(0.5, r, 130, 260), 15.95, -0.1, 0.7); fx(squelch(), 15.6, 0.0, 0.7); bed(scrape(0.35), T_WIDE - 0.1, T_WIDE + 0.25, 0.5, fade=0.05, name="a tape measure"); fx(clack(), T_WIDE + 0.25, 0.3, 0.8); bed(scrape(0.3), T_THICK - 0.1, T_THICK + 0.2, 0.5, fade=0.05); fx(clack(), T_THICK + 0.2, 0.3, 0.9)
dawn(S[9], S[10], 0.35); fx(G.creak(0.7, r, 90, 200), 17.6, 0.0, 0.8); fx(G.whoosh(0.5, r, 0.6, 250, 1500), 18.35, 0.2, 0.6); fx(thud(), 18.8, 0.3, 1.5, name="the cheese lands on the seesaw"); fx(crate_thump(), 18.8, 0.3, 1.1); yell(18.86, 5, 0.45); fx(slide_whistle(0.55, 500, 1200), 18.88, -0.4, 0.3)
# 11-14
hooves(S[10], S[11], 5.0, 0.8); hooves(S[10] + 0.1, S[11], 4.1, 0.7, 0.4); bed(scrape(2.2) * 0.6, S[10], S[11], 0.35, name="twenty-four horses and one wagon"); fx(neigh(1.0), 20.4, -0.5, 0.5); fx(neigh(0.8, 700), 21.3, 0.4, 0.4); fx(bell(), 20.9, 0.3, 0.3)
mob(S[11], S[12], 1.0, "crowds cheer"); yell(22.15, 5, 0.45); yell(T_CHEER, 5, 0.5); flaps(S[11], S[12], 0.12, 0.3)
murmur(S[12], T_FIRE, 0.3); bed(hiss(0.45), S[12] + 0.02, T_FIRE, 0.45, fade=0.04, name="a fuse")
for k, t in enumerate((T_FIRE, T_FIRE + 0.12, T_FIRE + 0.22)): fx(gun_boom(1.5), t, -0.5 + 0.5 * k, 1.1 - 0.2 * k)
cues.append("| sfx | cannons | 23.55 s |")
bed(G.breeze(1.4, r, 0.5), S[13], S[14], 0.45); flaps(24.3, 24.75, 0.09, 0.4, 0.3); fx(squeak(0.12, 2300), 24.8, 0.3, 0.35, name="one robin, unimpressed"); fx(squeak(0.1, 2600), 24.98, 0.3, 0.35)
# 15-17
murmur(S[14], S[16], 0.4); fx(G.creak(0.5, r, 110, 220), 25.4, 0.0, 0.5); yell(T_PRES, 4, 0.35); fx(sniff(), 27.0, 0.1, 0.6); fx(gulp(), 27.55, 0.0, 0.6)
for k in range(4): fx(thud(), S[16] + 0.1 + 0.24 * k, 0.1, 0.6)
fx(boom_snd(1.4), T_FRONT, 0.0, 0.8, name="and there it stays"); fx(crate_thump(), T_FRONT, 0.0, 1.2); fx(clink(), T_FRONT + 0.12, 0.3, 0.7); fx(clink(), T_FRONT + 0.27, -0.3, 0.6)
# 18-20
room_tone(S[17], S[18], 0.35); clock(S[17], S[18], 0.45); flutter(S[17] + 0.1, 9, 0.8, 0.15); cues.append("| sfx | the calendar pages go by | 30.84-32.00 s |")
bed(G.crickets(2.4, r, 3) * 0.7, S[18], S[19], 0.4, name="a Washington summer"); bed(G.breeze(2.4, r, 0.3), S[18], S[19], 0.3)
for t in np.arange(S[18] + 0.2, S[19], 0.42): fx(G.whoosh(0.25, r, 0.5, 300, 1200), float(t), float(r.uniform(-0.5, 0.5)), 0.3)
flies(S[19], S[20], 0.7); cues.append("| sfx | flies | 34.20-35.80 s |")
for t in np.arange(S[19] + 0.15, S[20], 0.24): fx(drip(), float(t), float(r.uniform(-0.5, 0.5)), 0.7)
fx(gurgle(0.6), 34.9, 0.0, 0.6); fx(cough(), 35.4, 0.4, 0.5)
# 21-23
room_tone(S[20], S[21], 0.35); clock(S[20], S[21], 0.6); fx(paper(0.4), 36.55, 0.0, 0.8, name="ten days left"); fx(G.creak(0.6, r, 150, 300), 37.5, 0.0, 0.6); fx(thud(), T_THREW + 0.05, -0.4, 1.3, name="both doors fly open"); fx(thud(), T_THREW + 0.1, 0.4, 1.3); bed(G.breeze(1.0, r, 0.8), T_THREW, S[22], 0.5)
dawn(S[22], S[23], 0.35); yell(T_EVB, 5, 0.4); fx(G.babble(0.9, r, 125.0, 1.0), 39.2, 0.0, 0.5, name="come one, come all"); bed(lp(boom_snd(1.2), 300), 40.3, S[23], 0.5, name="a far rumble")
# 24-28
mob(S[23], S[27] - 0.03, 1.0, "everybody"); feet(S[23], S[24], 14.0, 0.9); yell(41.4, 5, 0.45); yell(T_CAME, 5, 0.4); fx(clink(), 42.0, 0.4, 0.8); fx(glass(), 42.5, -0.4, 0.5, name="something breaks")
for k, t in enumerate(np.arange(S[24] + 0.1, S[25], 0.19)): fx(squelch(), float(t), float(r.uniform(-0.5, 0.5)), 1.0); fx(clink(), float(t) - 0.03, float(r.uniform(-0.5, 0.5)), 0.45)
cues.append("| sfx | hacking | 43.10-44.60 s |"); feet(S[25], S[26], 7.0, 0.8); fx(gulp(), 45.1, 0.2, 0.6); fx(crunch(), 45.5, -0.2, 0.7); laughs(45.2, 3, 0.25)
for t in np.arange(S[26] + 0.1, S[27] - 0.1, 0.3): fx(squelch(1.2), float(t), float(r.uniform(-0.4, 0.4)), 1.1); fx(thud(), float(t), 0.0, 0.8)
cues.append("| sfx | boots and cheese and carpet | 46.10-47.70 s |")
room_tone(S[27], S[28], 0.45); clock(S[27], S[28], 0.5); fx(squeak(0.12, 1900), T_GONE + 0.05, 0.1, 0.5, name="one mouse"); fx(crunch(), T_GONE + 0.35, 0.1, 0.4)
flies(S[28], S[29], 0.7); fx(sniff(), 50.1, 0.0, 0.6); fx(cough(), T_NOT + 0.05, -0.3, 0.7); fx(cough(), T_NOT + 0.3, 0.3, 0.7)
# 30-34
street(S[29], S[30], 0.5); fx(neigh(0.7), 51.6, -0.5, 0.3); hooves(S[29], 52.2, 3.0, 0.45, -0.3); feet(52.2, S[30], 2.4, 0.5); fx(clack(), 52.9, 0.0, 0.7); flies(S[30], S[31], 0.5); fx(sniff(), T_VB + 0.05, 0.0, 0.9, name="Van Buren breathes in"); fx(sniff(), T_VB + 0.4, 0.0, 0.9); fx(squeak(0.35, 600), T_VB + 0.95, 0.0, 0.5, name="and regrets it")
dawn(S[31], S[32], 0.3)
for k, t in enumerate(np.arange(S[31] + 0.15, S[32], 0.36)): fx(thud(), float(t), -0.4 if k % 2 else 0.4, 1.0); fx(clap_snd(), float(t), -0.4 if k % 2 else 0.4, 0.5)
cues.append("| sfx | carpets being beaten | 55.35-57.40 s |"); fx(cough(), 56.6, 0.2, 0.5)
fx(rustle(0.5, 1.1), T_DOWN - 0.05, 0.0, 0.9, name="down come the curtains"); fx(G.whoosh(0.4, r, 0.5, 200, 1000), T_DOWN - 0.1, 0.0, 0.6); fx(thud(), T_DOWN + 0.4, 0.0, 0.9); room_tone(S[32], S[34], 0.35)
for t in np.arange(S[33] + 0.1, S[34] - 0.1, 0.34): fx(bp(colored(ns(0.26), r, 0.0), 700, 4200) * np.sin(np.pi * np.arange(ns(0.26)) / ns(0.26)), float(t), float(r.uniform(-0.4, 0.4)), 0.7)
cues.append("| sfx | whitewash brushes | 58.80-60.30 s |"); fx(drip(), 59.6, 0.2, 0.6); fx(plop(0.5), 59.95, 0.0, 0.6)
# 35-39
murmur(S[34], S[35], 0.35); fx(crate_thump(), T_BAN, 0.0, 1.4, name="NO FOOD, hammered in"); fx(thud(), T_BAN + 0.02, 0.0, 1.0); fx(gulp(), 61.9, -0.4, 0.6); fx(squeak(0.3, 600), 62.4, -0.4, 0.4)
street(S[35], S[36], 0.4); fx(clink(), 63.6, 0.1, 0.8, name="tea at last"); fx(gulp(), 64.2, 0.0, 0.5); fx(clink(), 64.75, 0.1, 0.7)
room_tone(S[36], DUR, 0.45); fx(sniff(), 65.45, 0.0, 0.9); fx(sniff(), T_NOTQ + 0.05, 0.0, 1.0, name="sniff"); fx(clink(), 66.1, 0.1, 0.8)
fx(G.creak(0.9, r, 90, 190), S[37] + 0.05, 0.3, 0.9, name="the storeroom door"); feet(67.1, 68.0, 2.4, 0.5); fx(rustle(0.4, 1.0), T_ONE2 - 0.12, 0.0, 0.9); fx(G.whoosh(0.4, r, 0.4, 250, 1400), T_ONE2 - 0.12, 0.0, 0.7, name="off comes the sheet")
flies(S[38], DUR, 0.45); fx(paper(0.3), T_SEVEN - 0.08, 0.0, 0.8); fx(boom_snd(1.2), T_POUNDS, 0.0, 0.6); fx(squeak(0.12, 1900), 71.7, 0.2, 0.5, name="the mouse approves"); fx(squeak(0.1, 2200), 71.9, 0.2, 0.5); fx(crunch(), 72.4, 0.2, 0.5); fx(squeak(0.5, 500), 72.8, -0.1, 0.45)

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
