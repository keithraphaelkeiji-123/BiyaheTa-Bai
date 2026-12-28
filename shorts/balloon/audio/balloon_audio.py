# Sound for "Balloonfest '86": a bright fairground march for the fundraiser, a night pluck for the volunteers, a fanfare for the release, then thunder, rain, a storm, a search on the lake, and a lone music-box tune at the end.
import sys, os, wave, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 1860
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1986)
mus = np.zeros((2, N))
# word times straight from the picture's story.ts, so sound and picture share one clock
_st = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../studio/src/videos/balloon/story.ts")).read()
for line in _st.splitlines():
    if line.startswith("export const T_"):
        for k, v in re.findall(r"(T_[A-Z0-9]+) = ([0-9.]+)", line): globals()[k] = float(v)
SHOT_A = [0, 136, 186, 312, 388, 498, 610, 748, 850, 900, 1030, 1150, 1206, 1266, 1340, 1440, 1540, 1594, 1640, 1720, 1860]
S = [a / FPS for a in SHOT_A]
REL_HOOK, REL_DAY = T_LETGO + 0.05, T_LETGO2 + 0.05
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
    n = min(x.shape[1], ns(t1 - t0)); y = x[:, :n].copy(); k = ns(fade)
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

WHIPS = []  # no whooshes on cuts (rule 32)
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.45)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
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

# ---------------------------------------------------------------- music
TUNE = [72, 76, 79, 76, 77, 74, 71, 67]          # the fairground tune (C major)
WALTZ = [79, 76, 72, 76, 79, 84, 79, 76, 77, 74, 71, 74, 72, 0, 0, 0]
def glocks(t0, t1, seq, bpm, vel=0.35, kind="glock"):
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        m = seq[k % len(seq)]
        if m: note((I.glock if kind == "glock" else I.musicbox)(F(m), vel, r, dur=1.0), t, 0.2)
        k += 1; t += B
def plucks(t0, t1, seq, bpm, vel=0.3, ch=("C", "Am", "F", "G7")):
    B = 60 / bpm / 2; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[ch[(k // 8) % len(ch)]]
        note(I.pluck(F(c[1 + k % 3] + 12), vel * (0.9 if k % 2 == 0 else 0.6), r, dur=0.25, bright=0.7), t, 0.25 if k % 2 else -0.25)
        if k % 4 == 0: note(I.pluck(F(c[0]), vel * 0.8, r, dur=0.5, bright=0.3), t, -0.1)
        k += 1; t += B
def swell(t, d, ms, g=0.12, warm=900): note(I.pad([F(m) for m in ms], d, g, r, att=min(0.6, d * 0.3), rel=0.6, warm=warm), t)
# 0-4.5 hook: a perky march; the release gets a rising swell and a cymbal; it stops dead on "then"
oompah(0.0, T_THEN - 0.05, ["C", "C", "F", "G7"], 0.38, bpm=132, tune=TUNE, snare=True)
note(I.cymbal(0.45, r, dur=2.0), REL_HOOK, 0.0); fanfare(REL_HOOK, 60, 0.45)
note(I.timpani(F(31), 0.8, r, dur=1.8), T_THREW); wah(T_BACK, 55, 0.5)
sec("perky march; fanfare + cymbal on the release; stops on 'then'; timpani + trombone wah on 'threw them back'", 0, 6.2)
# 6.2-13.0 the fundraiser: march with tune; stab + sparkle on 'world record'; fanfare for the record holder
oompah(S[2] + 0.05, S[4] - 0.05, ["C", "F", "C", "G7"], 0.4, bpm=120, tune=TUNE, snare=True)
stab(T_RECORD, [48, 52, 55, 60], 0.55, "horn"); note(I.glock(F(88), 0.4, r, dur=1.2), T_RECORD + 0.05, 0.2)
fanfare(T_HELD, 60, 0.5)
sec("fairground march; horn stab + ting on 'world record'; fanfare for 'already held it'", S[2], S[4])
# 13.0-16.6 Disneyland: music-box waltz
glocks(S[4] + 0.05, S[5] - 0.1, WALTZ, 200, 0.4, "box"); swell(S[4], S[5] - S[4], [60, 64, 67], 0.07)
sec("music-box waltz for the Disneyland flashback", S[4], S[5])
# 16.6-24.9 the night: soft pad and busy plucks
swell(S[5] + 0.05, S[7] - S[5], [45, 52, 57, 60], 0.08, 600)
plucks(S[5] + 0.3, S[7] - 0.1, None, 112, 0.26)
note(I.glock(F(84), 0.35, r, dur=1.0), T_PACKED, 0.2)
sec("night: pad + busy plucks; ting as the balloon goes in the net", S[5], S[7])
# 24.9-28.7 the storm rolls in: low pad, timpani roll
swell(S[7] + 0.05, S[9] - S[7] - 0.3, [38, 45, 50, 53], 0.12, 500)
for k in range(10): note(I.timpani(F(38), 0.18 + 0.05 * k, r, dur=0.8), 26.6 + 0.2 * k, 0.0)
sec("storm: low Dm pad; a timpani roll into the release", S[7], S[9])
# 28.7-34.3 release + magic: fanfare, cymbal, bright pad and rippling glock
fanfare(T_LETGO2, 60, 0.6); note(I.cymbal(0.55, r, dur=2.4), T_LETGO2 + 0.05, 0.0); stab(T_LETGO2 + 0.5, [48, 52, 55, 60, 64], 0.55, "horn")
swell(S[9] + 1.0, S[10] - S[9] - 1.0, [60, 64, 67, 72], 0.12, 1400)
glocks(T_MAGIC - 0.3, S[10] - 0.1, [72, 76, 79, 84, 79, 76, 77, 81, 84, 89, 84, 81], 330, 0.32)
sec("release fanfare + cymbal; magic: bright pad and rippling glock", S[9], S[10])
# 34.3-45.1 the cold front: the music drops out on 'cold front hit', then a lurching minor oompah
note(I.timpani(F(29), 1.0, r, dur=2.4), T_HIT, 0.0)
oompah(T_RAIN - 0.2, S[14] - 0.1, ["Dm", "A7", "Dm", "Gm"], 0.34, bpm=108, tune=[62, 65, 69, 65, 64, 61, 57, 61], snare=False)
stab(T_HWY, [38, 50, 53, 57], 0.4, "horn"); wah(T_PANIC + 0.2, 57, 0.4)
sec("cuts on 'cold front'; timpani hit; lurching Dm oompah through the chaos; wah after the horses", S[10], S[14])
# 45.1-53.4 the lake: no beat, a dark pad and a slow bell
swell(S[14] + 0.05, S[17] - S[14] + 0.6, [38, 45, 50, 53], 0.1, 450)
for k, m in enumerate([62, 60, 57, 55, 53]): note(I.vibes(F(m), 0.25, r, dur=2.2), S[14] + 0.5 + 1.6 * k, 0.1)
note(I.vibes(F(50), 0.25, r, dur=3.0), T_DEAD + 0.1, 0.0)
sec("the search: dark pad, slow falling vibes; one low note on 'found dead'", S[14], S[17])
# 53.4-62 the lawsuits, the record, the lone balloon: the opening tune, slow, on the music box
stab(T_LAWSUIT, [38, 50, 53], 0.4, "horn")
swell(S[18], DUR - S[18], [60, 64, 67], 0.07, 900)
glocks(S[19] - 0.2, DUR - 0.6, [72, 0, 76, 0, 79, 0, 76, 0, 77, 0, 74, 0, 71, 0, 72, 0, 0, 0], 170, 0.36, "box")
note(I.glock(F(84), 0.35, r, dur=1.6), T_STANDS, 0.2)
sec("horn stab on 'lawsuits'; then the opening tune, slow on a music box, to the end", S[17], DUR)

# ---------------------------------------------------------------- story SFX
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
WH = SHOT_A[1:-1]
# 1 hook
crowd(0, S[1], 0.12); murmur(0, REL_HOOK, 0.22, 5)
fx(rustle(3.2), REL_HOOK - 0.05, 0.0, 0.55, name="a million balloons rush up")
for k in range(5): fx(G.hurrah(r, 1.0 + 0.08 * k, 1.05), REL_HOOK + 0.2 + 0.1 * k, -0.5 + 0.25 * k, 0.22)
fx(G.applause(2.6, r), REL_HOOK + 0.4, 0.0, 0.18, name="cheers and applause")
# 2 they come back down
rain_bed(S[1], S[2], 0.25); fx(thunder(1.6), T_THREW - 0.1, 0.2, 0.4, name="thunder on 'threw'"); bumps(S[1] + 0.1, S[2], 0.12, 0.28)
fx(G.whoa(r), T_BACK + 0.05, 0.0, 0.2, name="the man yelps")
# 3-4 the fundraiser in the square
street(S[2], S[4], 0.2); murmur(S[2], S[4], 0.18, 4)
fx(paper(0.4), 7.0, 0.1, 0.3, name="clipboard"); fx(ding(2600), T_RECORD + 0.05, 0.3, 0.25, name="sparkle on the sign")
feet(S[3] + 0.1, S[4] - 0.2, 2.4, 0.32); fx(ding(1900), T_HELD + 0.1, 0.0, 0.25, name="the trophy glints")
# 5 Disneyland
crowd(S[4], S[5], 0.15); fx(G.applause(2.4, r, 50), T_LAUNCH, 0.0, 0.22, name="Disneyland crowd"); fx(rustle(2.0, 0.7), T_LAUNCH - 0.1, 0.2, 0.35)
for k in range(3): fx(G.hurrah(r, 1.3, 1.2, kid=True), T_MILL2 + 0.2 * k, -0.4 + 0.4 * k, 0.15)
# 6-7 the night: crickets, helium hisses, squeaks, hands at work
bed(G.crickets(S[7] - S[5] + 0.3, r), S[5], S[7], 0.2, name="night crickets"); murmur(S[5], S[7], 0.1, 3)
for k in range(5): fx(hiss(0.7), 18.0 + 1.25 * k, float(r.uniform(-0.6, 0.6)), 0.12)
fx(hiss(1.3), T_FILLED - 0.1, -0.2, 0.3, name="helium hiss"); fx(squeak(0.25, 1100), T_HELIUM + 0.3, -0.2, 0.25, name="balloon squeak")
fx(G.whoosh(0.4, r, 0.4, 500, 2600), T_PACKED, 0.0, 0.3, name="toss into the net")
# 8 storm clouds over the lake
bed(G.breeze(S[8] - S[7] + 0.3, r, 1.0, gust=0.3), S[7], S[8], 0.35, name="rising wind"); sea(S[7], S[8], 0.15)
fx(thunder(3.0), T_STORM + 0.1, -0.4, 0.3, name="distant thunder")
# 9 the rope
murmur(S[8], S[10], 0.2, 5); fx(G.creak(0.5, r, 140, 220), T_LETGO2 - 0.35, 0.1, 0.35, name="rope strains")
fx(G.chain_whip(r), T_LETGO2, 0.0, 0.4, name="rope yank")
# 10 the spectacle
fx(rustle(5.0, 1.0), REL_DAY + 0.05, 0.0, 0.6, name="the balloons rush up past the tower")
for k in range(6): fx(G.hurrah(r, 0.95 + 0.08 * k, 1.05), REL_DAY + 0.4 + 0.15 * k, -0.6 + 0.24 * k, 0.24)
fx(G.applause(4.0, r, 60), REL_DAY + 0.8, 0.0, 0.22, name="crowd roars")
# 11-17 the storm: thunder, rain, falling balloons everywhere
fx(thunder(3.2), T_HIT - 0.05, 0.0, 0.6, name="thunder: the cold front hits")
rain_bed(S[10] + 0.3, S[17], 0.32, name="rain")
bumps(T_DRAG, S[13], 0.09, 0.26)
# 12 highway
passby(S[11] - 0.4, 2.4, -0.7, 0.4, 0.4, 50.0); fx(screech(0.8), T_HWY - 0.2, 0.2, 0.3, name="brakes"); fx(horn(0.5), T_HWY + 0.6, 0.0, 0.3, name="car horn")
# 13 runway
fx(police_whistle(0.7), T_RUNWAY - 0.1, 0.2, 0.25, name="ramp worker's whistle"); plane_pass(S[12] + 0.2, 2.2, -0.2, -0.9, 0.22, 85.0)
# 14 horses
fx(neigh(1.1, 640), T_HORSES + 0.1, -0.3, 0.4, name="horse whinnies"); fx(neigh(0.9, 560), T_PANIC + 0.25, 0.4, 0.3)
gallop(T_PANIC - 0.1, S[14] - 0.2, 0.32); cues.append(f"| sfx | hooves | {T_PANIC:.2f}-{S[14]:.2f} s |")
# 15-16 the lake search
sea(S[14], S[17], 0.3); boat_engine(S[14], S[16], 0.22); fx(foghorn(2.0), T_COAST - 0.2, 0.3, 0.3, name="Coast Guard horn")
fx(thunder(2.6), T_MISSING + 0.2, -0.5, 0.25); bumps(S[14] + 0.2, S[16], 0.35, 0.12)
# 17 the empty pier
bed(G.water_bed(S[17] - S[16] + 0.3, r, 0.7), S[16], S[17], 0.3, name="lapping at the pier")
# 18-19 the office
room_tone(S[17], S[19], 0.22); clock(S[17], S[19], 0.18)
fx(paper(0.6), T_LAWSUIT - 0.2, 0.0, 0.4, name="the lawsuit lifts"); fx(stamp(), T_FOLLOW + 0.3, 0.0, 0.4, name="stamp")
fx(ding(2200), T_RECORD2 + 0.1, 0.0, 0.25, name="ting on the certificate")
# 20 the lone balloon
bed(G.breeze(S[20] - S[19] + 0.3, r, 0.4), S[19], S[20], 0.25); bed(G.bird_chirps(S[20] - S[19], r, 0.3), S[19], S[20], 0.12)
fx(squeak(0.3, 900), T_ANYMORE + 0.4, 0.0, 0.15, name="the lone balloon squeaks")
# ---------------------------------------------------------------- mix
v, sr = read_wav("../voice/voice48.wav")
assert sr == SR, sr
v = v if v.ndim == 1 else v.mean(0)
voice = np.zeros((2, N)); place(voice, pan(v[:N], 0.0), 0.0)
voice = norm_to(voice, -16.0, "integrated")
mus = norm_to(mus, -20.0, "integrated")
sfx = norm_to(sfx, -24.0, "integrated")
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







