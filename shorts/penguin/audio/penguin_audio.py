# Sound for "The Giant Penguin of Florida": two original tunes, a waddling monster march (tuba, D minor) and its sunny beach cousin (plucks and vibes, F major).
import sys, os, wave, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2400
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1948)
mus = np.zeros((2, N))
# word times straight from the picture's story.ts, so sound and picture share one clock
_st = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../studio/src/videos/penguin/story.ts")).read()
for line in _st.splitlines():
    if line.startswith("export const T_"):
        for k, v in re.findall(r"(T_[A-Z0-9]+) = ([0-9.]+)", line): globals()[k] = float(v)
SHOT_A = [int(a) for a in re.findall(r"^  \[(\d+), \"", _st[_st.index("const L0"):_st.index("];", _st.index("const L0"))], re.M)] + [TOTAL]
assert len(SHOT_A) == 39, len(SHOT_A)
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

# the penguin's march, D minor, and the beach tune, F major: (note, beats)
WAD = [(62, 1), (65, .5), (62, .5), (69, 1), (68, 1), (69, .5), (68, .5), (65, 1), (62, 2), (60, 1), (64, .5), (60, .5), (67, 1), (65, 1), (64, .5), (62, .5), (61, 1), (62, 2)]
SUN = [(65, .5), (69, .5), (72, 1), (74, .5), (72, .5), (69, 1), (70, .5), (69, .5), (67, 1), (65, 1), (60, 1), (65, .5), (69, .5), (72, 1), (77, .5), (74, .5), (72, 1), (70, .5), (67, .5), (64, 1), (65, 2)]
def march(t0, t1, bpm=126, vel=0.4, voice="tuba", drums=False, tr=0, bass=True): deck(t0, t1, bpm, vel, voice, bass=bass, tune=WAD, drums=drums, minor=True, tr=tr)
def sun(t0, t1, bpm=138, vel=0.34, voice="pluck", drums=False, bass=True): deck(t0, t1, bpm, vel, voice, bass=bass, tune=SUN, drums=drums)
# 1-3 hook: a lazy beach, a monster, a poof
sun(0.0, 1.15, 138, 0.3); timp(1.25, 38, 0.9, 1.6); stab(1.27, [38, 45, 50, 53, 56], 0.5, "horn"); march(S[1], S[2] - 0.15, 150, 0.5, "tuba", drums=True); stab(T_PENG + 0.6, [50, 53, 56, 62], 0.42, "horn"); timp(T_PENG + 0.6, 38, 0.8, 1.2)
note(I.pluck(F(65), 0.5, r, dur=0.5, bright=0.4), T_FOOT, 0.0); note(I.pluck(F(53), 0.5, r, dur=0.6, bright=0.3), T_FOOT + 0.3, 0.0); sec("a lazy beach tune; the penguin's march barges in; two dry plucks for a footprint", 0, S[3])
# 4-7 the tracks
swell(S[3], S[4] - S[3], [38, 45, 50, 57], 0.18, 800); creep(S[3] + 0.4, S[4] - 0.1, 104, 0.34, [62, 65, 64, 62, 61, 62, 57, 57])
for k, t in enumerate([9.42, 9.62, 9.82]): note(I.glock(F([74, 77, 81][k]), 0.4, r, dur=0.8), t, 0.1)
note(I.brass(F(50), 0.4, 0.4, r, kind="tuba"), T_14 + 0.35, 0.0); wah(T_LONG + 0.05, 53, 0.26)
march(S[5], T_VAN - 0.1, 112, 0.4, "pluck", bass=True); note(I.vibes(F(62), 0.32, r, dur=1.6), T_VAN + 0.1, 0.0); note(I.vibes(F(61), 0.3, r, dur=1.6), T_VAN + 0.45, 0.0)
for k, t in enumerate([T_BACK, T_AG1, T_AG2]): stab(t, [[50, 53, 57], [51, 54, 58], [53, 56, 59, 62]][k], 0.34 + 0.06 * k, "horn"); timp(t, [38, 39, 41][k], 0.5, 0.7)
sec("creeping plucks; one two three on the bells; the march on tiptoe, then nothing; three rising stabs for three mornings", S[3], S[7])
# 8-10 everybody sees it
sun(S[7], S[8] - 0.05, 150, 0.4, "pluck", drums=True); gallop_mus(S[8], S[9] - 0.1, ["F", "Bb"], 150, 0.34, [65, 69, 72, 69]); march(S[9], S[10] - 0.05, 120, 0.36, "vibes"); sec("the beach tune turns into a fair; a little gallop for the plane; the march on vibes for a bathing penguin", S[7], S[10])
# 11-18 the expert
fanfare(S[10] + 0.1, 53, 0.42); oompah(S[10] + 0.75, S[11] - 0.05, ["F", "Bb"], 0.4, bpm=132, snare=True); deck(S[11], S[12] - 0.1, 126, 0.34, "horn", tune=SUN); creep(S[12], S[13] - 0.05, 108, 0.34, None, ("F", "C")); note(I.glock(F(84), 0.32, r, dur=0.9), 27.95, 0.1)
gallop_mus(S[13], S[14], ["F", "C"], 150, 0.34, [65, 69, 72, 74]); swell(S[14], S[15] - S[14], [38, 45, 50, 53, 56], 0.2, 800); timp(29.75, 38, 0.6, 1.2)
drumline(S[15], T_APEN - 0.15, 150, 0.9); timp(T_APEN, 38, 0.9, 1.4); stab(T_APEN + 0.02, [50, 53, 57, 62], 0.5, "horn"); march(T_APEN + 0.45, T_TALL - 0.05, 150, 0.4, "tuba", drums=True); timp(T_TALL, 38, 1.0, 1.6); stab(T_TALL, [45, 50, 53, 57, 62], 0.5, "horn")
sun(S[17] + 0.1, S[18] - 0.15, 116, 0.36, "vibes"); sec("a pompous fanfare for the expert; a drum roll; the monster chord for fifteen feet; then a lounge on the beach", S[10], S[18])
# 19-22 forty years, and Tony
plucks(S[18], S[19] - 0.3, 168, 0.32, ("Dm", "Bb", "F", "C")); note(I.vibes(F(65), 0.24, r, dur=1.8), S[19] - 0.5, 0.1); sun(S[19] + 0.3, S[20] - 0.05, 100, 0.34, "vibes"); creep(S[20], 43.0, 104, 0.32, None, ("F", "Bb")); swell(43.0, 1.3, [41, 53, 57, 60, 65], 0.24, 1500); note(I.glock(F(89), 0.36, r, dur=1.2), 43.05, 0.1)
timp(44.58, 38, 0.8, 1.2); timp(T_IRON, 36, 1.0, 1.6); stab(T_IRON, [38, 45, 50, 53], 0.4, "horn"); note(I.glock(F(84), 0.3, r, dur=0.8), T_THIRTY, 0.2); sec("years tick by; the beach tune, old and slow; a glow from a box; two very heavy drums", S[18], S[22])
# 23-26 the idea
sun(S[22], S[23] - 0.1, 126, 0.32, "pluck"); lurk(S[23], S[24] - 0.1, 108, 0.36); note(I.pluck(F(57), 0.44, r, dur=0.5, bright=0.4), T_ALL, -0.2); note(I.pluck(F(61), 0.44, r, dur=0.5, bright=0.5), T_ALL + 0.42, -0.2); note(I.pluck(F(57), 0.44, r, dur=0.5, bright=0.4), T_TOL, 0.2); note(I.pluck(F(65), 0.44, r, dur=0.5, bright=0.5), T_TOL + 0.42, 0.2); note(I.glock(F(86), 0.44, r, dur=1.2), 54.2, 0.1); note(I.glock(F(89), 0.4, r, dur=1.2), 54.32, 0.1)
sec("a slow day at the shop; a creeping idea; two looks, two plucks, one bulb", S[22], S[26])
# 27-34 the night shift
march(S[26], S[27] - 0.05, 100, 0.38, "vibes"); lurk(S[27], S[28] - 0.1, 120, 0.36); timp(58.42, 38, 0.6, 1.0); march(58.5, S[29] - 0.1, 112, 0.42, "tuba", bass=False)
note(I.brass(F(50), 0.5, 0.4, r, kind="tuba"), 60.55, -0.1); note(I.brass(F(51), 0.5, 0.4, r, kind="tuba"), 61.1, -0.1); drumline(S[30], T_JUMP - 0.12, 140, 0.34); swell(T_SWING, T_JUMP - T_SWING, [38, 45, 50, 53, 56], 0.18, 900); timp(T_JUMP + 0.48, 38, 1.0, 1.6); stab(T_JUMP + 0.48, [45, 50, 53, 57, 62], 0.46, "horn")
march(S[31], S[32] - 0.05, 130, 0.5, "horn", drums=True); note(I.pluck(F(38), 0.44, r, dur=0.6, bright=0.3), S[32] + 0.2, 0.0); note(I.pluck(F(39), 0.44, r, dur=0.6, bright=0.3), S[32] + 0.6, 0.0); sun(S[33], 68.55, 116, 0.32, "vibes"); wah(68.7, 53, 0.34)
sec("the march by moonlight; wobbling tuba; a roll and a landing; the whole band hops down the beach; two blinks in the dark; a smug trombone for the ankles", S[26], S[34])
# 35-38 the end
oompah(S[34], 71.2, ["F", "C"], 0.32, bpm=112); fanfare(71.35, 53, 0.34); swell(S[35], S[37] - S[35], [38, 45, 50, 53, 57], 0.24, 1000)
for k in range(8): timp(S[35] + 0.08 + 0.357 * 1.0 * k, 38, 0.45 + 0.05 * k, 0.8)
stab(74.2, [45, 50, 53, 57], 0.36, "horn"); note(I.pluck(F(53), 0.44, r, dur=0.5, bright=0.4), 75.7, 0.0); sun(T_NAME + 0.02, DUR - 0.35, 144, 0.5, "horn", drums=True); note(I.cymbal(0.34, r, dur=2.0), T_NAME, 0.0); note(I.glock(F(89), 0.36, r, dur=1.4), DUR - 0.8, 0.2); sec("slow drums walk out of the sea; a breath; and the beach tune with everything, for Tony", S[34], DUR)

# ---- SFX
def night(t0, t1, g=0.24, name="night wind"): bed(G.breeze(t1 - t0 + 0.3, r, 0.5), t0, t1, g, name=name)
def yell(t, n=4, g=0.3):
    for k in range(n): fx(G.hurrah(r, float(r.uniform(105, 170)), 1.0), t + 0.09 * k, -0.5 + 0.3 * k, g)
def strain(d=0.5, f0=140.0):
    n = ns(d); tt = np.arange(n) / SR; f = f0 * (1 + 0.15 * tt / d) * (1 + 0.03 * smooth_noise(n, r, 20))
    return bp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5 + 0.3 * colored(n, r, -0.3), 250, 1500) * np.sin(np.pi * tt / d) ** 0.5 * 0.5
def moo(d=1.0):
    n = ns(d); tt = np.arange(n) / SR; f = 150 * (1 + 0.18 * np.sin(np.pi * np.clip(tt / d * 1.4, 0, 1)))
    ph = 2 * np.pi * np.cumsum(f) / SR; return bp(sum(np.sin(k * ph) / k for k in range(1, 10)), 180, 1300) * np.sin(np.pi * tt / d) ** 0.5 * 0.6
def smooch(): return squeak(0.16, 1300) * 0.9
def honk(d=0.5, f0=210.0):
    """a giant penguin: a brassy, gravelly bray"""
    n = ns(d); tt = np.arange(n) / SR; f = f0 * (1 + 0.25 * np.sin(np.pi * np.clip(tt / d * 1.2, 0, 1))) * (1 + 0.05 * np.sign(np.sin(2 * np.pi * 27 * tt)))
    ph = 2 * np.pi * np.cumsum(f) / SR; x = sum(np.sin(k * ph) / k ** 0.8 for k in range(1, 12)) + 0.5 * colored(n, r, -0.2)
    return bp(x, 180, 3000) * np.sin(np.pi * tt / d) ** 0.4 * 0.5
def splosh(d=0.7):
    n = ns(d); tt = np.arange(n) / SR
    return (bp(colored(n, r, -0.1), 350, 5000) * np.clip(tt / 0.02, 0, 1) * np.exp(-tt / 0.18) + np.sin(2 * np.pi * (170 - 120 * tt) * tt) * np.exp(-tt / 0.07) * 0.5) * 0.8
def iron_step(g=1.0): return (thud()[:ns(0.3)] * 0.8 + np.pad(clink(), (0, 0))[:ns(0.3)] * 0.25 + crunch_pad()) * g
def crunch_pad(): return np.pad(crunch(), (0, ns(0.3) - ns(0.2))) * 0.5
sea(0.0, S[2], 0.5); gulls(0.0, 1.0, 0.6, 0.3); fx(gurgle(1.0), 0.15, 0.3, 0.5, name="something rises"); fx(splosh(1.0), 0.45, 0.3, 0.7); fx(honk(0.4), 1.15, 0.3, 0.7, name="the penguin brays")
for t in (1.75, 2.35, 2.95): fx(boom_snd(0.9), t, 0.0, 0.36); fx(splosh(), t, 0.1, 0.38)
cues.append("| sfx | giant steps | 1.75-2.95 s |"); fx(honk(0.9, 190), T_PENG + 0.62, 0.1, 0.6); scream(1.8, 5, 0.18)
fx(steam(0.5), S[2], 0.0, 0.5, name="poof"); surf(S[2], S[5], 0.35); _t = 4.1
while _t < S[3] - 0.1: fx(tap(), _t, 0.2, 0.45); _t += 0.09
cues.append("| sfx | a crab scuttles | 4.10-5.70 s |")
for k in range(12): fx(iron_step(0.6), 6.75 + 0.155 * k, -0.1 + 0.2 * (k % 2), 0.5)
cues.append("| sfx | tracks press themselves into the sand | 6.75-8.50 s |"); fx(splosh(0.5), 6.75, 0.0, 0.5); fx(G.whoa(r), 7.85, -0.5, 0.22); gulls(S[3], S[4], 1.5, 0.22)
for t in (9.42, 9.62, 9.82): fx(crunch(), t, 0.0, 0.6); fx(pop_snd(), t, 0.0, 0.4)
fx(scrape(0.45), T_14, 0.0, 0.45, name="the tape measure"); fx(clack(), T_14 + 0.5, 0.2, 0.7); fx(gulp(), 10.95, 0.0, 0.5)
surf(S[5], S[6], 0.32); feet(S[5], 13.9, 3.4, 0.45, 0.02); gulls(S[5], S[6], 1.2, 0.22); fx(squeak(0.3, 700), 14.05, 0.0, 0.35)
bed(G.bird_chirps(S[7] - S[6], r, 0.5), S[6], S[7], 0.3, name="morning birds")
for t in (T_BACK, T_AG1, T_AG2):
    for j in range(4): fx(iron_step(0.7), t + 0.06 * j, -0.2 + 0.13 * j, 0.5)
fx(glass(), T_AG2 + 0.62, 0.3, 0.45, name="the mug lands"); fx(G.whoa(r), T_AG2 + 0.1, 0.0, 0.3)
surf(S[7], S[8], 0.25); crowd(S[7], S[8], 0.35); murmur(S[7], S[8], 0.25, 5); yell(17.1, 4, 0.18)
for t in (17.55, 18.45): fx(flashpop(), t, 0.2, 0.55)
cues.append("| sfx | camera flashes | 17.55, 18.45 s |")
bed(engine(S[9] - S[8] + 0.3, 82.0, 88.0), S[8], S[9], 0.42, name="the little plane"); fx(G.whoa(r), 20.12, -0.2, 0.32); fx(G.whoa(r), 20.25, 0.3, 0.28); sea(S[9], S[10], 0.4); paws(S[9], S[10], 3.0, 0.2)
for t in (21.1, 21.7, 22.2): fx(plop(0.6), t, 0.0, 0.6)
fx(horn(0.3, 420), 21.55, 0.4, 0.25, name="a car horn on the bridge")
surf(S[10], S[11], 0.22); feet(S[10] + 0.05, 23.6, 3.8, 0.5, 0.02); fx(crate_thump(), 23.6, 0.2, 0.5); fx(clap_snd(), 22.8, -0.4, 0.25)
room_tone(S[11], S[12], 0.3); fx(clack(), S[11] + 0.1, 0.0, 0.5, name="on air"); fx(static(0.35), S[11] + 0.1, 0.0, 0.3); laughs(25.7, 3, 0.22)
surf(S[12], S[13], 0.25); fx(squeak(0.2, 900), 27.5, 0.2, 0.4); fx(squeak(0.2, 1100), 27.95, 0.2, 0.4, name="one enormous blink")
bed(engine(S[15] - S[13] + 0.3, 82.0, 80.0), S[13], S[15], 0.38, name="the plane again"); fx(clack(), S[14], 0.0, 0.5, name="binoculars")
for k in range(3): fx(splosh(0.5), 29.7 + 0.42 * k, 0.0, 0.5)
crowd(S[15], S[17], 0.3); murmur(S[15], T_APEN - 0.2, 0.25, 6)
for t in (31.15, 31.5, 31.8, 32.2, 32.45): fx(flashpop(), t, float(r.uniform(-0.6, 0.6)), 0.5)
cues.append("| sfx | press flashes | 31.15-32.45 s |"); fx(quill(0.35), 32.65, 0.1, 0.7, name="the chart draws itself"); fx(stamp(), 33.28, -0.2, 0.8, name="fifteen feet"); scream(T_TALL + 0.25, 5, 0.2)
surf(S[17], S[18], 0.35); gulls(S[17], S[18], 0.8, 0.28); fx(clink(), 34.9, 0.3, 0.5, name="ice in a glass"); fx(honk(0.25, 260), 35.35, 0.0, 0.3)
room_tone(S[18], S[20], 0.35); clock(36.0, 38.6, 0.45)
for k in range(12): fx(paper(0.12), 36.25 + 0.18 * k, 0.3, 0.45)
cues.append("| sfx | forty calendar pages | 36.25-38.30 s |"); fx(snore(0.9), 38.0, 0.3, 0.45, name="the officer dozes")
bed(lamp_hum(S[26] - S[19]), S[19], S[26], 0.25); fx(clack(), 39.4, 0.3, 0.3); feet(39.1, 39.9, 2.0, 0.2); fx(squeak(0.2, 800), 41.45, 0.0, 0.25)
fx(G.creak(0.4, r, 80, 200), 42.98, 0.0, 0.55, name="the box opens"); fx(ding(1500), 43.1, 0.0, 0.35); fx(G.whoa(r), 43.4, -0.4, 0.3)
for t, g in ((44.58, 0.9), (T_IRON, 1.2)): fx(thud(), t, 0.0, g); fx(bong(), t, 0.0, 0.3 * g); fx(crate_thump(), t, 0.0, g * 0.7)
cues.append(f"| sfx | iron on wood, twice | 44.58, {T_IRON:.2f} s |"); fx(pop_snd(), T_THIRTY, 0.3, 0.5); fx(squeak(0.3, 500), T_THIRTY + 0.4, 0.3, 0.25)
bed(sum(np.sin(2 * np.pi * np.cumsum(np.repeat([1174, 1320, 1397, 1174], ns(0.2))) / SR) * 0.25 for _ in (0,)), 48.05, 48.85, 0.35, fade=0.03, name="Tony whistles"); fx(paper(0.3), 48.7, -0.2, 0.5); fx(paper(0.4), S[23], 0.0, 0.7, name="the magazine"); fx(tap(), 50.8, 0.2, 0.9); fx(tap(), 51.0, 0.2, 0.9)
fx(squeak(0.3, 600), T_ALL + 0.4, -0.1, 0.3); fx(squeak(0.3, 700), T_TOL + 0.45, 0.1, 0.3); fx(ding(2100), 54.2, 0.0, 0.6, name="the same bad idea")
sea(S[26], S[29], 0.45); night(S[26], S[34], 0.2)
_t = 55.0
while _t < S[27] - 0.1: fx(G.creak(0.35, r, 80, 200), _t, 0.3, 0.3); fx(splosh(0.45), _t + 0.3, 0.3, 0.35); _t += 0.75
cues.append("| sfx | oars | 55.0-56.3 s |")
for k in range(4): fx(G.creak(0.18, r, 150, 350), 56.6 + 0.29 * k, 0.1, 0.5); fx(slide(0.15), 56.6 + 0.29 * k, 0.1, 0.4)
cues.append("| sfx | laces | 56.6-57.6 s |"); laughs(57.0, 2, 0.16); fx(splosh(1.0), 58.42, 0.0, 1.1, name="over the side"); fx(G.whoa(r), 58.35, 0.0, 0.3); fx(splosh(0.5), 58.95, 0.1, 0.5); fx(splosh(0.5), 59.25, -0.1, 0.5)
surf(S[29], S[34], 0.25); fx(G.creak(0.5, r, 90, 200), 60.6, 0.0, 0.5, name="iron leaves the ground"); fx(strain(0.5, 140), 61.0, 0.0, 0.4)
_t = T_SWING
while _t < T_JUMP - 0.1: fx(G.whoosh(0.3, r, 0.45, 250, 1500), _t, 0.3 if int((_t - T_SWING) / 0.476) % 2 else -0.3, 0.6); _t += 0.476
cues.append("| sfx | swing, swing | 62-64 s |"); fx(G.whoosh(0.45, r, 0.5, 300, 2500), T_JUMP - 0.02, 0.1, 0.8); fx(boom_snd(1.2), T_JUMP + 0.48, 0.3, 0.7, name="the landing"); fx(iron_step(1.0), T_JUMP + 0.48, 0.3, 1.0); fx(G.hurrah(r, 125, 0.8), T_JUMP + 0.65, 0.2, 0.28)
for k in range(5):
    t = 64.87 + 0.46 * k - 0.05
    if t < S[32] - 0.05: fx(boom_snd(0.7), t, -0.4 + 0.2 * k, 0.28); fx(iron_step(1.0), t, -0.4 + 0.2 * k, 0.65); fx(boing(0.35), t + 0.05, -0.4 + 0.2 * k, 0.3)
cues.append("| sfx | hop, hop, hop | 64.8-66.2 s |"); laughs(65.2, 3, 0.14)
for t in (66.62, 66.85): fx(tap(), t, 0.0, 1.0); fx(plop(0.5), t, 0.0, 0.6)
bed(sum(np.sin(2 * np.pi * np.cumsum(np.repeat([1174, 1397, 1320, 1174], ns(0.2))) / SR) * 0.25 for _ in (0,)), 67.3, 68.1, 0.35, fade=0.03, name="an innocent whistle"); fx(clink(), 68.75, -0.1, 0.6); fx(clink(), 69.0, 0.1, 0.6, name="iron toes")
room_tone(S[34], S[35], 0.3); fx(paper(0.3), S[34] + 0.2, 0.0, 0.5); fx(squeak(0.25, 700), 70.8, 0.0, 0.3); fx(G.hurrah(r, 118, 0.8), 71.4, 0.0, 0.22)
surf(S[35], DUR, 0.38); _t, _k = 72.05, 0
while _t < 74.9: fx(splosh(0.5) if _t < 73.6 else iron_step(1.0), _t, 0.15 if _k % 2 else -0.15, 0.7); fx(boom_snd(0.7), _t, 0.0, 0.3); _t += 1 / 2.8; _k += 1
cues.append("| sfx | iron feet out of the surf | 72.05-74.90 s |"); fx(honk(0.8, 180), 74.15, 0.2, 0.35)
fx(pop_snd(), T_NAME, 0.0, 0.5); fx(splosh(1.0), 77.02, 0.4, 0.9, name="and up comes the penguin"); fx(honk(0.5, 230), 77.5, 0.4, 0.6); fx(honk(0.35, 260), 78.5, 0.4, 0.4); laughs(77.4, 3, 0.2); gulls(76.5, DUR, 0.9, 0.22)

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







