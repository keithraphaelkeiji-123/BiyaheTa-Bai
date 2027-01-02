# Sound for "Wrong Way" Corrigan: an original 1930s aviator march in F, a sly version for the paperwork, and a rattling little engine.
import sys, os, wave, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2670
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1938)
mus = np.zeros((2, N))
# word times straight from the picture's story.ts, so sound and picture share one clock
_st = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../studio/src/videos/corrigan/story.ts")).read()
for line in _st.splitlines():
    if line.startswith("export const T_"):
        line = re.sub(r"\s+", " ", line)
        for k, v in re.findall(r"(T_[A-Z0-9]+) = ([0-9.]+)", line): globals()[k] = float(v)
        for k, v in re.findall(r"(T_[A-Z0-9]+) = \[([0-9., ]+)\]", line): globals()[k] = [float(q) for q in v.split(",")]
SHOT_A = [int(a) for a in re.findall(r"^  \[(\d+), \"", _st[_st.index("const L0"):_st.index("];", _st.index("const L0"))], re.M)] + [TOTAL]
assert len(SHOT_A) == 42, len(SHOT_A)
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
def sly(t0, t1, bpm=112, vel=0.34, voice="pluck", bass=True): deck(t0, t1, bpm, vel, voice, bass=bass, tune=SLY, minor=True)
def pipe_snd(m, d, g=0.3, wheeze=0.0):
    """one church-organ note: stacked flue pipes with a breathy start; wheeze lets the wind run out"""
    n = ns(d); tt = np.arange(n) / SR; f = F(m) * (1 - wheeze * np.clip((tt - 0.4 * d) / (0.6 * d), 0, 1) ** 2); ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(a * np.sin(ph * h) for h, a in ((0.5, 0.5), (1, 1.0), (2, 0.7), (3, 0.28), (4, 0.36), (6, 0.12), (8, 0.14))) + bp(colored(n, r, 0), 800, 4000) * 0.12 * np.exp(-tt / 0.06)
    return x * np.clip(tt / 0.025, 0, 1) * np.clip((d - tt) / 0.06, 0, 1) * g * 0.4
def organ_chord(t, ms, d, g=0.3, to=None, wheeze=0.0):
    for m in ms:
        x = pan(pipe_snd(m, d, g, wheeze), 0.1 * (m % 3 - 1)); place(mus if to is None else to, x, t, 1.0)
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
def button(t, ms=(41, 53, 57, 65), g=0.45, d=0.6): note(sum(I.pluck(F(m), g, r, dur=d, bright=0.5) for m in ms), t, 0.0)
# the goat polka: big flat feet and a silly skip; MATCH is the same goat seen by somebody with a lighter; HYMN is it asleep in the snow
GOATP = [(65, .5), (65, .5), (69, .5), (72, .5), (74, 1), (72, 1), (70, .5), (70, .5), (67, .5), (70, .5), (69, 1), (65, 1), (67, .5), (69, .5), (70, .5), (72, .5), (74, .5), (77, .5), (72, 1), (70, .5), (69, .5), (67, .5), (64, .5), (65, 1), (77, .5), (65, .5)]
MATCHT = [(62, .5), (62, .5), (65, .5), (69, .5), (70, 1), (69, 1), (67, .5), (67, .5), (64, .5), (67, .5), (65, 1), (62, 1), (64, .5), (65, .5), (67, .5), (68, .5), (69, .5), (74, .5), (69, 1), (67, .5), (65, .5), (64, .5), (61, .5), (62, 2)]
HYMN = [(65, 1), (69, 1), (72, 2), (74, 1), (72, 1), (69, 2), (70, 1), (69, 1), (67, 1), (65, 1), (64, 1), (67, 1), (65, 2)]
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

def e(k): return S[k] - 0.05
# ---------------------------------------------------------------- the tune (original)
FLY = [(65, .5), (69, .5), (72, 1), (72, .5), (74, .5), (72, 1), (69, .5), (70, .5), (72, .5), (69, .5), (67, 2), (64, .5), (67, .5), (70, 1), (70, .5), (72, .5), (70, 1), (69, .5), (67, .5), (64, .5), (67, .5), (65, 2)]
SNK = [(62, 1), (65, .5), (64, .5), (62, 1), (57, 1), (62, .5), (65, .5), (68, 1), (69, 2), (70, 1), (69, .5), (65, .5), (64, 1), (61, 1), (62, 2)]
def march(a, b, bpm=126, v=0.44, voice="horn", drums=True, bass=True, tr=0): deck(a, b, bpm, v, voice, bass=bass, tune=FLY, drums=drums, tr=tr)
def sneak(a, b, bpm=108, v=0.44, voice="pluck"): deck(a, b, bpm, v, voice, bass=True, tune=SNK, minor=True)
def ticks(a, b, every=0.25, g=0.5):
    k = 0
    while a + k * every < b: fx(tick(k % 2 == 0), a + k * every, 0.15 * (-1) ** k, g); k += 1
def cogs(a, b, every=0.13, g=0.5, name=None):
    t, k = a, 0
    while t < b: fx(clack(), t, 0.2 * (-1) ** k, g * (0.7 + 0.3 * (k % 2))); fx(tick(k % 2 == 0), t + every / 2, 0.0, g * 0.8); t += every; k += 1
    if name: cues.append(f"| sfx | {name} | {a:.2f}-{b:.2f} s |")
def piece(t, g=1.0, p=0.0): fx(clack(), t, p, g); fx(tap(), t + 0.015, p, g)
def arm(t, d=0.6, g=0.7): fx(G.creak(d, r, 80, 210), t, 0.1, g); cogs(t, t + d, 0.09, g * 0.5)
def door(t, p=0.0, g=0.9): fx(G.creak(0.32, r, 120, 330), t, p, g); fx(clack(), t, p, g * 0.8); fx(thud(), t + 0.3, p, g * 0.5)
def gasp(t, p=0.0, g=0.5): fx(G.whoa(r), t, p, g)
def blink_s(t): fx(pop_snd(), t, 0.0, 0.5)
# ---------------------------------------------------------------- music, shot by shot
def eng(k0, k1, f=70.0, g=0.5, name=None): bed(engine(S[k1] - S[k0] + 0.3, f, f * 1.02), S[k0], S[k1], g, fade=0.12, name=name)
hit(0.02, (53, 57, 60, 65), 0.46); march(0.35, e(1), 138); march(S[1], e(2), 126, 0.42, "vibes", False); march(S[2], e(3), 138); button(S[3] + 0.05, (50, 56, 59, 62), 0.42); sneak(S[3] + 0.4, e(4), 100, 0.42); sec("off to Ireland", 0, S[4])
march(S[4], e(5), 112, 0.42, "pluck"); march(S[5], e(6), 112, 0.42, "horn", True, True, 0); swell(S[6], S[7] - S[6], [53, 60, 65, 69], 0.22, 1100); march(S[6] + 0.1, e(7), 88, 0.4, "vibes", False); sec("the mechanic", S[4], S[7])
march(S[7], 18.25, 120, 0.42, "tuba"); wah(18.45, 57, 0.42); march(S[8], e(9), 144, 0.42, "pluck"); sec("a used plane", S[7], S[9])
sneak(S[9], T_ASK - 0.1, 100); march(T_ASK, e(10), 100, 0.4, "vibes", False); sneak(S[10], 25.15, 104); wah(25.3, 56, 0.4); hit(T_NO, (45, 52, 57, 61), 0.52); sec("the government", S[9], S[12])
march(S[12], e(13), 160, 0.42, "horn"); sneak(S[13], T_NO2 - 0.05, 108); hit(T_NO2, (45, 52, 57, 61), 0.48); wah(T_NO2 + 0.4, 55, 0.36); sneak(S[14], 32.2, 92, 0.42, "vibes"); glocks(32.4, 33.0, (65, 69, 72, 77), 420, 0.28); march(33.0, e(15), 126, 0.4, "pluck"); sec("still no", S[12], S[15])
drumline(S[15], S[15] + 0.4, 126, 0.3); march(S[15] + 0.3, e(16), 132, 0.46); march(S[16], e(17), 120, 0.42, "vibes", False); button(S[17] + 0.05, (50, 56, 59, 62), 0.42); march(S[17] + 0.45, e(18), 144, 0.44); swell(S[18], S[19] - S[18], [53, 60, 65, 69, 72], 0.26, 1300); march(S[18], e(19), 92, 0.46, "horn", False); sec("he flew east", S[15], S[19])
march(S[19], T_RADIO - 0.2, 112, 0.42, "pluck", False); wah(T_RADIO + 0.05, 56, 0.34); sneak(S[21], e(22), 88, 0.4, "vibes"); swell(S[22], S[24] - S[22], [45, 52, 58, 61], 0.28, 1000); hit(S[23], (45, 51, 57, 60), 0.5); drumline(S[23] + 0.3, S[24], 150, 0.26); sec("the leak", S[19], S[24])
sneak(S[24], T_PUNCH - 0.1, 144, 0.46, "horn"); drumline(S[24], T_PUNCH, 144, 0.3); hit(T_PUNCH, (50, 53, 57, 62), 0.5); hit(T_POKE, (45, 52, 57, 61), 0.46); swell(S[26] + 0.2, S[28] - S[26], [45, 52, 57, 61], 0.24, 1000); sneak(S[27], e(28), 120, 0.42); hit(T_BANG, (45, 51, 57, 60), 0.54); march(57.85, e(29), 126, 0.4, "vibes", False); sec("the screwdriver", S[24], S[29])
march(S[29], T_LAND - 0.05, 138, 0.44); hit(T_LAND, (53, 57, 60, 65), 0.46); wah(61.1, 58, 0.36); march(S[31], T_WHERE - 0.1, 120, 0.42, "pluck"); button(T_WHERE, (50, 56, 59, 62), 0.42); sec("where am I?", S[29], S[32])
sneak(S[32], e(33), 108); sneak(S[33], e(34), 108, 0.42, "vibes"); sneak(S[34], e(35), 84, 0.42, "tuba"); hit(T_TOOK, (45, 52, 57, 61), 0.44); wah(T_TOOK + 0.4, 57, 0.36); march(71.2, e(36), 104, 0.36, "vibes", False); sec("nobody believed him", S[32], S[36])
march(S[36], e(37), 132, 0.42, "horn"); fanfare(S[37], 65, 0.42); march(S[37] + 0.55, e(38), 138, 0.52); march(S[38], T_BACK - 0.35, 120, 0.4, "pluck"); glocks(T_BACK - 0.3, T_BACK + 0.35, (65, 69, 72, 77, 81), 480, 0.28); march(T_BACK + 0.3, e(39), 126, 0.42); sec("the parade", S[36], S[39])
swell(S[39], S[40] - S[39], [53, 57, 60, 65], 0.22, 1000); march(S[39], e(40), 84, 0.42, "box", False); march(S[40], T_WRONG - 0.1, 92, 0.42, "vibes", False); button(T_WRONG, (50, 56, 59, 62), 0.4); swell(T_THREE - 0.1, 3.0, [53, 60, 65, 69, 72], 0.3, 1400); march(T_THREE, 87.6, 126, 0.5); hit(87.75, (53, 57, 60, 65), 0.46); sec("three thousand miles long", S[39], DUR)
# ---------------------------------------------------------------- sound effects
def sheeps(t0, n, every=0.35, g=0.6): [fx(bleat(float(r.uniform(0.45, 0.7)), float(r.uniform(330, 480))), t0 + every * k, float(r.uniform(-0.6, 0.6)), g) for k in range(n)]
def props(t, d=0.8, g=0.6): fx(slide_whistle(d, 1500.0, 260.0), t, 0.1, g)
bed(engine(1.9, 62.0, 96.0), 0, 1.85, 0.8, fade=0.05, name="the engine roars closer"); flyby(1.15, 2.4, 1.3, 100.0); fx(G.whoosh(0.8, r, 0.5, 150, 2200), 1.85, 0.0, 1.3); field(S[1], S[2], 0.35); paper_t = 3.0; fx(paper(0.3), paper_t, -0.2, 0.7); flyby(2.6, 2.0, 0.5, 90.0)
eng(2, 3, 78.0, 0.5, "putters in"); [fx(squeak(0.25, 800), t, 0.0, 0.6) for t in (4.75, 5.25)]; [fx(thud(), t, 0.0, 1.0) for t in (4.75, 5.25)]; sheeps(4.8, 4, 0.33, 0.6); field(S[3], S[4], 0.35); fx(gulp(), 7.0, 0.1, 0.7); sheeps(7.6, 1)
indoor(S[4], S[6], 0.4); [fx(clink(), 8.35 + 0.42 * k, 0.2, 0.8) for k in range(4)]; fx(rustle(0.3), 9.9, 0.0, 0.8); [fx(clink(), 11.05 + 0.2 * k, 0.2, 0.8) for k in range(2)]; [fx(squeak(0.14, 1200 + 80 * (k % 2)), 11.6 + 0.24 * k, 0.1, 0.4) for k in range(8)]; fx(ding(2100), 12.4, -0.2, 0.5); [fx(tap(), 12.65 + 0.2 * k, 0.3, 0.7) for k in range(3)]
clock(S[6], S[7], 0.4); bed(quill(1.2), 14.3, 15.5, 0.8, name="the red line crosses the map"); fx(ding(1900), 15.55, 0.4, 0.6)
field(S[7], S[8], 0.35); fx(register(), 17.9, 0.3, 0.8); fx(G.creak(0.5, r, 120, 260), 17.2, 0.0, 0.6); props(18.32, 0.4, 0.6); fx(crate_thump(), 18.73, 0.0, 1.4, name="the propeller falls off"); [fx(clack(), 18.9 + 0.13 * k, 0.1, 0.8) for k in range(3)]; fx(cluck(), 18.6, 0.5, 0.8); fx(gulp(), 18.95, -0.2, 0.6)
field(S[8], S[9], 0.3); [(fx(scrape(0.3), t, 0.0, 1.0), fx(boing(0.5), t + 0.24, 0.0, 0.6), fx(thud(), t + 0.24, 0.0, 1.1), fx(G.oof(r), t, -0.2, 0.5)) for t in (19.72, 20.38)]; cues.append("| sfx | tanks squeezed in | 19.7-20.8 s |")
indoor(S[9], S[10], 0.4); clock(S[9], S[10], 0.3); fx(paper(0.35), 21.2, -0.3, 0.8); fx(clink(), 22.6, 0.3, 0.7); fx(paper(0.3), T_ASK - 0.1, -0.2, 0.8); gasp(23.0, 0.3, 0.5)
eng(10, 11, 44.0, 0.35); fx(hiss(0.6), 24.4, 0.1, 0.5); fx(pop_snd(), 25.18, 0.0, 0.8, name="the wheel comes off"); fx(boing(0.5), 25.3, -0.1, 0.6); fx(thud(), 25.25, 0.1, 1.0); fx(crate_thump(), 25.5, 0.1, 0.8); [fx(cluck(), 25.4 + 0.2 * k, 0.4, 0.6) for k in range(3)]
gavel(T_NO, 1.5); fx(paper(0.3), T_NO + 0.4, 0.0, 0.7); cues.append(f"| sfx | the stamp: no | {T_NO:.2f} and {T_NO2:.2f} s |"); field(S[12], S[13], 0.3); [fx(clink(), 27.35 + 0.385 * k, 0.1, 1.0) for k in range(4)]; [fx(paper(0.3), t, 0.2, 0.9) for t in (27.35, 28.0)]
indoor(S[13], S[15], 0.4); fx(paper(0.25), 28.8, -0.3, 0.6); gavel(T_NO2, 1.4); fx(paper(0.3), T_NO2 + 0.4, 0.1, 0.7); fx(growl_snd(0.5), 31.0, 0.0, 0.5); fx(ding(2200), 32.5, 0.2, 0.7); fx(paper(0.35), 32.35, 0.0, 0.8)
eng(15, 16, 80.0, 0.6, "take-off"); flyby(34.2, 2.2, 0.9, 92.0); field(S[16], S[17], 0.35); gulls(S[16], S[17], 0.8, 0.3); [fx(G.whoosh(0.2, r, 0.4, 400, 2200), t, -0.3, 0.6) for t in (36.3, 36.9, 37.45)]; flyby(37.3, 2.4, 1.2, 95.0); fx(G.whoosh(0.8, r, 0.45, 150, 2000), 38.2, 0.2, 1.1, name="the wrong way"); gasp(38.45, -0.2, 0.5)
surf(S[18], S[19], 0.4); eng(18, 19, 66.0, 0.35); gulls(S[18], S[19], 0.7, 0.35)
for a, b, g in ((19, 20, 0.28), (20, 21, 0.28), (21, 22, 0.28), (22, 23, 0.28), (23, 24, 0.3), (24, 25, 0.3), (25, 26, 0.3), (28, 29, 0.35)): eng(a, b, 60.0, g)
fx(crunch(), 41.55, -0.1, 0.9); fx(crunch(), 41.8, -0.1, 0.8); fx(paper(0.25), 42.3, -0.1, 0.8); fx(crunch(), 43.35, 0.0, 0.8); [fx(static(0.12), t, -0.2, 0.7) for t in (43.95, 44.25, 44.6)]; cues.append("| sfx | loose wires where the radio should be | 43.9-44.7 s |")
drips(S[21], S[22], 0.17, 1.0); fx(shiver_x := squeak(0.2, 1500), 46.3, 0.0, 0.2); shiver(46.0, 46.35, 0.08, 0.5); drips(S[22], S[23], 0.25, 0.7); gasp(T_DOWN + 0.1, 0.0, 0.5); drips(S[23], S[26], 0.13, 1.0); [fx(gurgle(0.5), 48.5 + 0.55 * k, 0.0, 0.8) for k in range(4)]; cues.append("| sfx | gasoline drips and gurgles | 45-53 s |")
fx(G.whoosh(0.35, r, 0.4, 300, 2600), 51.02, 0.2, 1.0); fx(ding(2400), 51.28, 0.3, 0.8, name="the screwdriver"); [(fx(clack(), t, 0.0, 1.2), fx(crate_thump(), t, 0.0, 1.2)) for t in (T_PUNCH, T_PUNCH + 0.48)]
fx(G.wood_crack(r), T_POKE, 0.0, 1.3, name="through the belly"); fx(clink(), T_POKE + 0.02, 0.0, 1.0); bed(hiss(1.4) if True else None, T_POKE + 0.12, S[27], 0.9, name="fuel sprays out"); howl_wind(S[26], S[28], 0.35); eng(26, 28, 64.0, 0.3); fire_s(S[27], S[28], 0.6, "exhaust flames")
whump(T_BANG, 1.3); fire_s(S[28], S[29], 0.45); fx(G.whoa(r), 57.2, -0.2, 0.5); fx(hiss(0.5), 58.0, -0.1, 0.4, name="phew")
eng(29, 30, 58.0, 0.45, "sputtering in to land"); [fx(squeak(0.3, 750), T_LAND + 0.03 + 0.28 * k, 0.0, 0.7 - 0.2 * k) for k in range(2)]; fx(thud(), T_LAND, 0.0, 1.3); fx(glass(), 59.86, 0.4, 0.7, name="a teacup"); sheeps(58.6, 3, 0.5, 0.5); field(S[29], S[31], 0.3)
fx(G.creak(0.2, r, 150, 360), 60.95, 0.0, 0.8); fx(crate_thump(), 61.28, 0.0, 1.4, name="the door falls off"); fx(thud(), 61.5, 0.1, 1.0); sheeps(61.6, 1)
field(S[31], S[35], 0.35); gasp(62.95, -0.4, 0.5); gasp(63.3, 0.4, 0.5); sheeps(64.7, 1, 0.3, 0.7); fx(ding(2300), 65.5, -0.2, 0.5); ticks(S[33], S[34], 0.07, 0.7); fx(growl_snd(0.4), 67.8, 0.0, 0.4); laughs(68.3, 4, 0.3); sheeps(68.45, 1)
indoor(S[35], S[36], 0.4); fx(G.whoosh(0.25, r, 0.4, 400, 2600), T_TOOK - 0.02, 0.2, 1.0); fx(paper(0.25), T_TOOK + 0.05, 0.1, 1.2, name="licence gone"); fx(sneeze() * 0.4, 71.3, -0.2, 0.4); fx(clink(), 71.5, 0.2, 0.3)
surf(S[36], S[37], 0.4); gulls(S[36], S[37], 0.7, 0.4); fx(ship_horn(1.6), 72.35, -0.3, 0.6, name="the ship's horn"); fx(paper(0.3), 73.4, 0.1, 0.9); fx(boing(0.4), 73.6, -0.1, 0.4); feet(73.6, 74.8, 4.6, 0.5)
crowd(S[37], S[39], 0.7); cheer(S[37], S[38], 0.3, 0.55); bed(G.applause(S[39] - S[37], r, 60), S[37], S[39], 0.7, name="a million people"); murmur(S[37], S[39], 0.3, 6); eng(37, 38, 42.0, 0.25); [fx(horn(0.3, 420.0), t, 0.0, 0.5) for t in (75.2, 76.6)]
fx(rustle(0.4), 77.6, -0.3, 0.9); [fx(paper(0.2), t, -0.3, 0.7) for t in (78.2, 78.9)]; laughs(77.9, 4, 0.25); fx(ding(2300), T_BACK + 0.05, 0.3, 0.8, name="readable in a mirror"); laughs(79.85, 5, 0.3)
field(S[39], S[40], 0.45); [fx(G.creak(0.45, r, 90, 200), 80.9 + 0.68 * k, 0.0, 0.5) for k in range(5)]; cues.append("| sfx | rocking chair | 80.9-84 s |"); fx(cluck(), 81.6, -0.5, 0.6); fx(quill(0.4), 81.9, 0.4, 0.6); laughs(83.3, 4, 0.22)
surf(S[40], DUR, 0.45); howl_wind(S[40], T_THREE, 0.3); bed(engine(DUR - S[40] + 0.2, 64.0, 58.0) * np.linspace(1.0, 0.25, ns(DUR - S[40] + 0.2)), S[40], DUR, 0.5, fade=0.2, name="flying off the wrong way"); fx(G.whoosh(0.9, r, 0.5, 150, 1800), 86.0, 0.1, 1.1); gulls(86.6, DUR, 0.7, 0.4); fx(bell(), 87.75, -0.3, 0.6, name="the buoy")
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
