# Sound for "Dagen H" (Sweden, 1967): a bright oompah hook, a driving banjo for the country road, a hushed vote,
# a busy work-montage march, a ticking dawn, a fanfare when Sweden drives off on the right, the explanation pulse and a
# lazy tune that the crash cuts off.
# Output: mix.wav (48 kHz stereo, 60.0 s), stems/, cues.md. Run: python3 -I swap_audio.py (from this folder)
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 1800
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1967)

# ---------------------------------------------------------------- music
mus = np.zeros((2, N))
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
CH = {"F": [41, 53, 57, 60], "C7": [36, 52, 55, 58], "Bb": [46, 50, 53, 58], "Dm": [38, 50, 53, 57], "Gm": [43, 50, 55, 58],
      "A7": [45, 49, 52, 55], "C": [36, 52, 55, 60], "G7": [43, 50, 53, 59], "D": [38, 50, 54, 57], "A": [45, 49, 52, 57]}
def oompah(t0, t1, seq, vel=0.5, bpm=112, tune=None, lead="fife", snare=False, base=0, bars=1):
    """2/4 band: tuba on the beat, plucked chord off the beat; optional tune (8ths) and snare"""
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // (4 * bars)) % len(seq)]]
        if k % 2 == 0: note(I.brass(F(c[0] + base - (0 if k % 4 == 0 else -7 if c[0] < 44 else 5)), B * 0.42, vel * 0.8, r, kind="tuba"), t, -0.1)
        else: note(sum(I.pluck(F(m + base), vel * 0.22, r, dur=0.22, bright=0.6) for m in c[1:]), t, 0.25)
        if tune is not None:
            m = tune[k % len(tune)] + base
            if lead == "fife": note(I.fife(F(m), B / 2 * 0.85, vel * 0.32, r), t, 0.1)
            elif lead == "horn": note(I.brass(F(m - 12), B / 2 * 0.8, vel * 0.42, r, kind="horn"), t, 0.1)
            else: note(I.musicbox(F(m), vel * 0.35, r, dur=0.4), t, 0.1)
            if lead != "musicbox": note(I.fife(F(tune[(k + 1) % len(tune)] + base), B / 2 * 0.8, vel * 0.22, r), t + B / 2, 0.1)
        if snare and k % 2 == 1: note(I.snare(vel * 0.25, r, dur=0.14, tune=0.9, snappy=0.6), t, -0.05)
        k += 1; t += B
SPY = [50, 0, 53, 0, 57, 0, 58, 57, 0, 53, 0, 52, 50, 0, 0, 0]
def spy(t0, t1, vel=0.45, bpm=118, base=0):
    """the sneaky theme: walking pizz bass in D minor, a muted plucked tune, brushed snare on 2 and 4"""
    B = 60 / bpm / 2; t, k = t0, 0
    bass = [38, 45, 41, 45, 38, 45, 43, 45, 38, 45, 41, 45, 37, 45, 40, 45]
    while t < t1 - 0.05:
        if k % 2 == 0: note(I.pluck(F(bass[(k // 2) % 16] + base), vel * 0.55, r, dur=0.3, bright=0.3), t, -0.1)
        m = SPY[k % 16]
        if m: note(I.pluck(F(m + 12 + base), vel * 0.32, r, dur=0.18, bright=0.8), t, 0.2)
        if k % 4 == 2: note(I.brush(vel * 0.35, r, dur=0.2), t, 0.0)
        k += 1; t += B
LAZY = [65, 0, 69, 0, 67, 65, 0, 0, 64, 0, 65, 0, 60, 0, 0, 0]
def lazy(t0, t1, vel=0.42):
    B = 60 / 88; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[["F", "F", "C7", "C7", "Bb", "F", "C7", "F"][(k // 4) % 8]]
        if k % 2 == 0: note(I.brass(F(c[0]), B * 0.5, vel * 0.7, r, kind="soft"), t, -0.1)
        else: note(sum(I.pluck(F(m), vel * 0.18, r, dur=0.3, bright=0.4) for m in c[1:]), t, 0.25)
        m = LAZY[k % len(LAZY)]
        if m: note(I.fife(F(m + 12), B * 0.9, vel * 0.22, r), t, 0.15)
        k += 1; t += B
def stab(t, ms, vel=0.8, kind="stab"):
    for m in ms: note(I.brass(F(m), 0.45, vel, r, kind=kind), t, 0.1 * (m % 3 - 1))
def wah(t, m0=58, g=0.6):
    for k, (m, d) in enumerate([(m0, 0.25), (m0 - 1, 0.25), (m0 - 2, 0.25), (m0 - 3, 0.8)]): note(I.brass(F(m - 12), d, g, r, kind="horn", fall=(-2.0 if k == 3 else 0.0)), t + k * 0.25, 0.0)
def banjo(t0, t1, seq, vel=0.45, bpm=150, base=0):
    """a rolling banjo-ish pluck pattern over the chords"""
    B = 60 / bpm / 2; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 8) % len(seq)]]
        m = [c[1], c[2], c[3] + 12, c[2], c[1] + 12, c[2], c[3] + 12, c[2]][k % 8] + base
        note(I.pluck(F(m), vel * (0.42 if k % 2 == 0 else 0.3), r, dur=0.3, bright=0.85), t, 0.25 * (-1) ** k)
        if k % 4 == 0: note(I.pluck(F(c[0] + base), vel * 0.5, r, dur=0.4, bright=0.3), t, -0.15)
        k += 1; t += B

# 0-4.8 the hook: snare roll into a bright oompah in F; stab on 'switched'; a big hit on 'overnight'
for t, v in I.snare_roll(0.0, 0.8, 0.1, 0.5, r): note(I.snare(v, r, dur=0.12, buzz=True), t, 0.0)
oompah(0.8, 3.8, ["F", "C7", "F", "C7"], 0.5, bpm=126, tune=[72, 77, 81, 77, 79, 76, 72, 74], lead="fife", snare=True)
stab(2.08, [41, 53, 57, 60], 0.6, "horn")
stab(3.87, [41, 48, 53, 57, 60], 0.95); note(I.cymbal(0.7, r, dur=1.4), 3.87, 0.2); note(I.timpani(F(41), 0.8, r, dur=1.2), 3.87)
sec("snare roll, bright oompah; hit on 'overnight'", 0, 4.8)
# 4.8-12.2 the country road: a driving banjo; a little horn call for the neighbours; a deflating wah on 'too'
banjo(4.9, 11.4, ["C", "G7", "C", "G7", "F", "C", "G7", "C"], 0.42, bpm=150)
for dt, m, d in [(0, 60, 0.13), (0.13, 64, 0.13), (0.26, 67, 0.6)]: note(I.brass(F(m - 12), d, 0.55, r, kind="horn"), 7.45 + dt, 0.1)
wah(11.5, 60, 0.5)
sec("driving banjo; horn call on 'neighbors'; wah on 'too'", 4.9, 12.2)
# 12.2-18.0 the vote: hushed pad and plucks; low stab on 'no'; a brass slam on 'anyway'
note(I.pad([F(41), F(48), F(53), F(57)], 5.5, 0.12, r, att=0.6, rel=0.5, warm=600), 12.25)
for k in range(10): note(I.pluck(F([53, 57, 60, 57][k % 4]), 0.28, r, dur=0.5, bright=0.4), 12.3 + 0.38 * k, 0.2)
stab(15.13, [37, 44, 49], 0.85, "horn"); note(I.timpani(F(37), 0.7, r, dur=1.0), 15.13)
stab(17.26, [41, 48, 53, 57], 0.95); note(I.cymbal(0.6, r, dur=1.2), 17.26, 0.2)
sec("hushed vote; stab on 'no'; slam on 'anyway'", 12.25, 18.0)
# 18.0-27.2 the preparations: a busy work-montage march; glock on the H
oompah(18.1, 26.9, ["F", "C7", "F", "C7", "Bb", "F", "C7", "F"], 0.5, bpm=138, tune=[72, 74, 76, 77, 79, 77, 76, 74], lead="fife", snare=True)
stab(19.01, [41, 53, 57], 0.6, "horn"); stab(21.95, [43, 52, 55], 0.6, "horn")
for j, m in enumerate([84, 89, 93]): note(I.glock(F(m), 0.5, r, dur=1.4), 25.32 + 0.08 * j, 0.1)
sec("busy work-montage march; glock on the H", 18.1, 27.2)
# 27.2-37.7 the dawn: a soft pad under the ticking; hit on 'stopped'; a tiptoe line while they roll over and wait;
# bells at five; a fanfare when they drive off on the right
note(I.pad([F(41), F(48), F(53), F(60)], 3.6, 0.12, r, att=1.0, rel=0.3, warm=700), 27.2)
stab(30.71, [41, 48, 53], 0.85); note(I.timpani(F(41), 0.8, r, dur=1.2), 30.71)
spy(31.5, 35.2, 0.32, bpm=104, base=3)
for j, m in enumerate([77, 81, 84, 89]): note(I.glock(F(m), 0.5, r, dur=1.6), 35.33 + 0.1 * j, 0.1)
for dt, m, d in [(0, 60, 0.13), (0.13, 65, 0.13), (0.26, 69, 0.13), (0.39, 72, 0.9)]: note(I.brass(F(m - 12), d, 0.7, r, kind="horn"), 36.32 + dt, 0.1)
note(I.cymbal(0.6, r, dur=1.2), 36.71, 0.2)
banjo(36.8, 37.75, ["F", "C"], 0.4, bpm=170)
sec("dawn pad; hit on 'stopped'; tiptoe line; bells at five; fanfare on 'drove off'", 27.2, 37.7)
# 37.7-42.0 chaos expected: a nervous snare; the twist sting; a falling glock on 'down'
for t, v in I.snare_roll(37.8, 39.9, 0.1, 0.45, r, rate=18): note(I.snare(v, r, dur=0.1, buzz=True), t, 0.0)
stab(40.03, [40, 46, 52, 58], 0.85); note(I.cymbal(0.7, r, dur=1.6), 40.03, 0.2)
for k, m in enumerate([89, 86, 82, 77, 74]): note(I.glock(F(m), 0.45, r, dur=1.0), 41.34 + 0.09 * k, 0.1)
sec("nervous snare; twist sting; falling glock on 'down'", 37.8, 42.0)
# 42.0-52.4 the explanation: low pulse; glock on 'risk compensation'; tension under 'dangerous'
note(I.pad([F(38), F(45), F(50), F(53)], 10.0, 0.13, r, att=1.0, rel=0.5, warm=500), 42.1)
for k in range(12): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 42.2 + k * 0.84)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 45.63 + k * 0.08, 0.15 * (-1) ** k)
stab(47.88, [37, 43, 49], 0.6, "horn")
sec("explanation pulse; glock on 'risk compensation'", 42.1, 52.4)
# 51.9-56.4 relaxed: a lazy tune (cut dead by the crash); 56.5 a wah and a button
lazy(51.95, 56.4, 0.4)
wah(56.75, 58, 0.55)
note(I.brass(F(41), 0.6, 0.6, r, kind="tuba"), 57.9, 0.0); note(I.timpani(F(41), 0.7, r, dur=1.4), 57.9)
sec("lazy tune; cut by the crash; wah and a button", 51.95, 59.0)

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
WHIPS = [145, 212, 266, 366, 482, 540, 626, 722, 814, 940, 1058, 1132, 1258, 1342, 1572]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
def engine(d, f0=48.0, f1=None, g=1.0):
    """a 1960s four-cylinder: a buzzy low saw with a firing wobble, f0 -> f1 Hz"""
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
def crunch():
    n = ns(0.9); tt = np.arange(n) / SR
    body = lp(colored(n, r, -0.6), 1500) * np.exp(-tt / 0.12) * 1.2 + np.sin(2 * np.pi * 70 * tt) * np.exp(-tt / 0.1) * 0.8
    for _ in range(5):
        c = G.clink(r, f0=float(r.uniform(1200, 3500)), dur=0.3, bright=1.2); i = int(r.uniform(0, ns(0.15))); m = min(len(c), n - i); body[i:i + m] += c[:m] * 0.4
    return body
def hiss(d=0.6):
    n = ns(d); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.3), 2500) * np.exp(-tt / 0.25) * 0.6
def traffic(t0, t1, g=0.3, every=1.1, f=55.0):
    t = t0
    while t < t1 - 1.0: passby(t, 2.2, float(r.uniform(-0.9, -0.3)), float(r.uniform(0.3, 0.9)), g * float(r.uniform(0.6, 1.0)), f * float(r.uniform(0.9, 1.15))); t += every * float(r.uniform(0.7, 1.3))
# the hook: city traffic, a horn, pops on the labels
bed(G.breeze(4.8, r, 0.3) + G.bird_chirps(4.8, r, 0.2), 0.0, 4.8, 0.18, name="city air")
traffic(0.0, 5.0, 0.35, 0.8); cues.append("| sfx | traffic pass-bys | 0-5 s |")
fx(pop_snd(), 0.2, 0.0, 0.4); fx(pop_snd(), 2.08, 0.2, 0.35); fx(stamp(), 3.87, 0.0, 0.6)
# the country road: birds and wind, the Swedish car, the border honk, the truck
bed(G.bird_chirps(7.4, r, 0.4) + G.breeze(7.4, r, 0.4), 4.8, 12.2, 0.22, name="country birds + breeze")
bed(pan(engine(3.0, 52, 58), 0.1), 4.85, 7.05, 0.45, fade=0.2, name="car engine (tracking)")
passby(5.6, 2.0, 0.8, -0.8, 0.45, 60.0)
fx(horn(0.3, 430), 8.49, -0.1, 0.5, name="HONK"); fx(horn(0.4, 380), 8.62, 0.2, 0.45)
bed(pan(engine(3.4, 38, 40) * 1.2, -0.1), 8.85, 12.2, 0.5, fade=0.2, name="truck engine")
passby(9.8, 1.6, 0.8, -0.9, 0.6, 70.0)
fx(G.whoa(r), 11.2, 0.2, 0.25)
# the polling hall: room tone, murmur, a ballot drop, the stamp
bed(lp(colored(ns(5.8), r, -1.2), 400) * 0.4, 12.2, 18.0, 0.3, name="hall room tone")
murmur(12.3, 15.0, 0.12, 5)
fx(paper(0.3), 13.4, 0.1, 0.4); fx(clack(), 13.75, 0.1, 0.3, name="ballot drop")
for k in range(4): fx(G.oof(r, "oof"), 15.15 + 0.07 * k, -0.3 + 0.2 * k, 0.12)
fx(stamp(), 17.26, 0.0, 0.8, name="APPROVED stamp")
# the preparations: hammers on the signs, the bus door hiss, pops for the H badges
bed(G.breeze(9.2, r, 0.3), 18.0, 27.2, 0.15)
traffic(18.0, 26.8, 0.22, 1.4)
for k in range(9): fx(G.hammer_hit(r, 0.5), 18.4 + 0.3 * k, float(r.uniform(-0.4, 0.4)), 0.35)
cues.append("| sfx | sign hammering | 18.4-20.8 s |")
bed(pan(engine(2.0, 40, 52) * 1.2, 0.3), 20.8, 22.6, 0.4, name="old bus pulls away")
bed(pan(engine(2.2, 50, 38) * 1.2, -0.3), 22.2, 24.0, 0.4, name="new bus arrives")
fx(hiss(0.7), 23.4, -0.1, 0.5, name="bus door hiss")
for k in range(11): fx(pop_snd(), 25.32 + 0.12 * k + (0.5 if k > 5 else 0), -0.5 + 0.1 * k, 0.28)
cues.append("| sfx | H badge pops | 25.3-27.0 s |")
# the dawn: early birds, a clock ticking, brakes on 'stopped', engines idling, tyres rolling over, a bell at five, engines go
bed(G.bird_chirps(10.5, r, 0.25), 27.2, 37.7, 0.18, name="dawn birds")
for k in range(int((35.3 - 27.3) * 2)): fx(tick(k % 2 == 0), 27.3 + 0.5 * k, 0.15, 0.35)
cues.append("| sfx | clock ticking | 27.3-35.3 s |")
for k in range(4): fx(screech(0.45) * 0.4, 30.4 + 0.08 * k, -0.6 + 0.4 * k, 0.25)
cues.append("| sfx | brakes | 30.4 s |")
bed(pan(engine(6.5, 30, 30) * 0.7, 0.0), 30.8, 36.3, 0.3, name="engines idling")
fx(G.creak(1.4, r, 90, 140), 32.45, 0.0, 0.2, name="tyres rolling over")
fx(bell(), 35.33, 0.2, 0.4, name="five o'clock bell")
fx(horn(0.25, 460), 36.32, -0.3, 0.3)
bed(pan(engine(1.6, 40, 80) * 1.3, 0.0), 36.3, 37.8, 0.5, name="engines go")
# chaos expected / down: traffic, gasps, a pop on the chart
traffic(37.7, 42.0, 0.25, 1.0)
for k in range(3): fx(G.whoa(r), 38.94 + 0.1 * k, -0.3 + 0.3 * k, 0.2)
fx(stamp(), 40.03, 0.0, 0.4); fx(pop_snd(), 40.52, 0.0, 0.35); fx(pop_snd(), 41.34, 0.0, 0.4)
# the explanation: fog wind, a slow idle, a whistle when he relaxes, the car speeds off
bed(lp(colored(ns(10.5), r, -1.2), 300) * 0.6, 42.0, 52.4, 0.5, name="fog wind")
bed(pan(engine(9.6, 26, 28) * 0.8, 0.0), 42.1, 51.95, 0.3, name="slow creeping idle")
for t in (42.27, 42.82, 43.52, 47.88, 48.84, 49.75, 51.49): fx(pop_snd(), t, 0.0, 0.3)
bed(pan(engine(1.8, 40, 95) * 1.4, -0.4), 52.2, 54.0, 0.5, name="speeds off")
# two years later: busy fast traffic, the screech, the crash, stars
bed(G.breeze(7.6, r, 0.3) + G.bird_chirps(7.6, r, 0.2), 52.4, 60.0, 0.15)
traffic(52.4, 56.2, 0.3, 0.6, 62.0)
fx(screech(0.6), 55.85, 0.3, 0.55, name="tyre screech")
fx(crunch(), 56.47, 0.0, 0.9, name="CRASH")
for k in range(3): fx(ding(2200 + 300 * k), 56.8 + 0.18 * k, -0.3 + 0.3 * k, 0.2)
fx(G.oof(r, "oof"), 57.2, 0.1, 0.25)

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
tail = np.ones(N); a = ns(59.0); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
