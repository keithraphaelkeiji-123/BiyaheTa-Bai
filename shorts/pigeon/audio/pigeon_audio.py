# Sound for "Project Pigeon": a war snare hook, a goofy wah for the pigeon pilots, a minor march at sea, a curious pizz in the lab,
# an oompah at the mill, banjo for the vote, a stately march in Washington, a stamp, a night pad, a music box to end.
# Output: mix.wav, stems/, cues.md. Run: python3 -I pigeon_audio.py
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2085
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1943)
# ---------------------------------------------------------------- music
mus = np.zeros((2, N))
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
CH = {"F": [41, 53, 57, 60], "C7": [36, 52, 55, 58], "Bb": [46, 50, 53, 58], "Dm": [38, 50, 53, 57], "Gm": [43, 50, 55, 58],
      "A7": [45, 49, 52, 55], "C": [36, 52, 55, 60], "G7": [43, 50, 53, 59], "D": [38, 50, 54, 57], "A": [45, 49, 52, 57], "G": [43, 50, 55, 59], "D7": [38, 50, 54, 60]}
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



T_PIG, T_1943, T_STEER, T_TARGET, T_SKIN, T_IDEA, T_BIRD = 3.84, 5.06, 7.33, 8.5, 10.75, 11.68, 12.82
T_TRAINED, T_SHIP, T_PECK, T_GRAIN, T_FUND, T_GM, T_CEREAL = 14.01, 16.44, 17.69, 18.62, 19.9, 20.67, 21.89
T_LAB, T_FLOUR, T_MPLS, T_PACKED, T_NOSE, T_PECKED, T_TURNED = 23.57, 24.98, 25.8, 27.29, 28.59, 30.16, 30.95
T_DIS, T_OUT, T_WORKED, T_NOISE, T_DROPS = 32.62, 33.77, 35.15, 37.18, 38.54
T_1944, T_SHOWED, T_SCI, T_PERF, T_SERIOUS, T_CANCEL = 39.55, 40.54, 43.19, 45.04, 46.85, 48.26
T_HOW, T_GIGGLE, T_FUNNY, T_WORKS, T_NAVY, T_1948, T_CANCEL2 = 49.53, 51.6, 53.48, 55.5, 56.41, 58.24, 58.72
T_1953, T_ELEC, T_CAUGHT, T_NEVER, T_MISSION, T_MISSED, T_EITHER = 60.76, 61.25, 62.98, 64.53, 65.2, 66.51, 66.94

# 0-3.6 hook: a war snare roll over low brass, a horn sting as the bomb dives
for tt, vv in I.snare_roll(0.05, 3.5, 0.12, 0.5, r, rate=22.0): note(I.snare(vv, r, dur=0.12, tune=1.0, snappy=0.7), tt, -0.05)
for k, m in enumerate([38, 38, 41, 37]): note(I.brass(F(m), 0.45, 0.5, r, kind="tuba"), 0.05 + 0.85 * k, -0.1)
stab(3.45, [38, 45, 50, 53], 0.75, "horn"); note(I.timpani(F(38), 0.8, r, dur=1.0), 3.45)
sec("war snare roll; horn sting as the bomb dives", 0, 3.6)
# 3.6-5.0 'the pilots were pigeons': the war music stops, a goofy wah + glock
wah(T_PIG - 0.05, 60, 0.5); note(I.glock(F(84), 0.45, r, dur=1.0), T_PIG + 0.3, 0.15)
sec("goofy wah on 'pigeons'", 3.6, 5.0)
# 5.0-9.7 the sea: a minor military march with snare; a stab on 'target'
oompah(5.05, 9.6, ["Dm", "A7", "Dm", "A7"], 0.45, bpm=120, tune=[62, 65, 69, 65, 62, 61, 62, 57], lead="horn", snare=True)
stab(T_TARGET, [38, 45, 50], 0.6); note(I.cymbal(0.5, r, dur=1.2), T_TARGET, 0.2)
sec("minor march over the missing bombs", 5.05, 9.7)
# 9.7-19.0 the lab: the curious pizz; a glock 'ding' on 'idea'
spy(9.75, 18.95, 0.42, bpm=116)
note(I.glock(F(84), 0.55, r, dur=1.4), T_IDEA, 0.15); note(I.glock(F(88), 0.4, r, dur=1.0), T_IDEA + 0.15, -0.15)
for k, m in enumerate([72, 76, 79]): note(I.glock(F(m), 0.35, r, dur=0.6), T_GRAIN + 0.1 * k, 0.1)
sec("curious pizz in the lab; ding on 'idea'", 9.75, 19.0)
# 19.0-26.7 the mill: a cheerful 1940s oompah with fife
oompah(19.05, 26.6, ["F", "C7", "F", "C7", "Bb", "F", "C7", "F"], 0.4, bpm=120, tune=[72, 69, 65, 69, 72, 74, 72, 69], lead="fife")
sec("cheerful oompah at the flour mill", 19.05, 26.7)
# 26.7-35.0 into the nose, the vote: a bouncy banjo; a wah on 'disagreed', a stab on 'outvoted'
banjo(26.75, 32.5, ["F", "C7", "F", "C7"], 0.42, bpm=150)
wah(T_DIS + 0.1, 58, 0.5); banjo(33.75, 34.95, ["F", "C7"], 0.42, bpm=150)
stab(T_OUT, [41, 53, 57, 60], 0.65)
sec("banjo for the pigeons; wah on 'disagreed'; stab on 'outvoted'", 26.75, 35.0)
# 35.0-39.2 the shake test: a snare drive and a fanfare on 'worked'
for k, m in enumerate([65, 69, 72, 77]): note(I.brass(F(m - 12), 0.2 if k < 3 else 0.6, 0.55, r, kind="horn"), T_WORKED - 0.2 + 0.12 * k, 0.1)
for k in range(26): note(I.snare(0.25 + 0.01 * k, r, dur=0.1, tune=1.0, snappy=0.7), 35.8 + 0.13 * k, -0.05)
note(I.timpani(F(41), 0.8, r, dur=1.0), T_DROPS)
sec("fanfare on 'worked'; snare drive through the shake test", 35.0, 39.2)
# 39.2-46.8 Washington: a stately slow march; it stops dead on 'seriously'
oompah(39.25, 46.75, ["C", "G7", "C", "G7", "F", "C", "G7", "C"], 0.38, bpm=96, tune=[67, 72, 76, 72, 67, 71, 74, 71], lead="horn")
stab(T_PERF, [48, 55, 60, 64], 0.55)
sec("stately march for the committee; stops on 'seriously'", 39.25, 46.85)
# 47.0-49.3 the stamp: timpani + low horn on 'canceled'
stab(T_CANCEL, [37, 44, 49], 0.85, "horn"); note(I.timpani(F(37), 1.0, r, dur=1.6), T_CANCEL)
sec("horn + timpani on 'canceled'", 47.0, 49.3)
# 49.3-56.3 the night office: a low pad and slow plucks; a little sting on 'giggle'
note(I.pad([F(38), F(45), F(50), F(53)], 7.0, 0.12, r, att=0.5, rel=0.8, warm=600), 49.35)
for k in range(16): note(I.pluck(F([50, 57, 53, 57][k % 4]), 0.3, r, dur=0.2, bright=0.5), 49.4 + 0.42 * k, 0.2 * (-1) ** k)
wah(T_GIGGLE + 0.1, 62, 0.35); note(I.glock(F(81), 0.4, r, dur=1.0), T_WORKS + 0.1, 0.1)
sec("low pad + plucks in the night office", 49.3, 56.3)
# 56.3-59.2 the Navy: a brisk fanfare, then a wah on 'canceled'
for k, m in enumerate([60, 65, 69, 72]): note(I.brass(F(m - 12), 0.18, 0.55, r, kind="horn"), 56.4 + 0.13 * k, 0.1)
oompah(56.95, 58.6, ["F", "C7"], 0.4, bpm=130, snare=True)
wah(T_CANCEL2 + 0.05, 58, 0.5)
sec("Navy fanfare; wah on 'canceled'", 56.3, 59.2)
# 59.2-63.8 the electronics: a sneaky pizz with beeps
spy(59.3, 63.7, 0.4, bpm=120, base=-2)
sec("sneaky pizz for the electronic box", 59.3, 63.8)
# 63.8-69.5 last light: a slow music box; a glock twinkle on the wink
for k, m in enumerate([72, 69, 65, 67, 69, 65, 64, 65]): note(I.musicbox(F(m), 0.3, r, dur=1.4), 63.9 + 0.45 * k, 0.15 * (-1) ** k)
note(I.pad([F(41), F(48), F(53)], 5.4, 0.09, r, att=0.4, rel=1.0, warm=500), 63.85)
stab(T_EITHER, [41, 53, 57, 60], 0.6, "horn")
for k, m in enumerate([84, 88, 91]): note(I.glock(F(m), 0.45, r, dur=1.2), T_EITHER + 0.08 * k, 0.15 * (-1) ** k)
sec("slow music box; twinkle on the wink", 63.85, 69.5)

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
WHIPS = [108, 150, 290, 420, 570, 800, 930, 1040, 1175, 1320, 1410, 1480, 1690, 1775, 1915]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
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
# ---- the hook: wind rush on the bomb, flak, guns ----
fx(whistle_fall(3.4, 1800, 500), 0.1, 0.0, 0.6, name="falling bomb whistle")
bed(G.breeze(3.6, r, 0.7, gust=0.6), 0.0, 3.6, 0.4, name="air rush"); sea(0.0, 3.6, 0.2)
for k in range(7): fx(boom_snd(1.0), 0.35 + 0.45 * k, 0.4 * (-1) ** k, 0.35, name="flak" if k == 0 else None)
fx(mg(1.2), 1.0, -0.3, 0.3, name="deck guns"); fx(mg(1.0), 2.6, 0.3, 0.3)
# ---- inside the nose ----
bed(lp(colored(ns(1.4), r, -1.0), 300) * 0.6, 3.6, 5.0, 0.35, name="nose rumble"); pecks(3.7, 5.0, 3.2, 0.4)
fx(coo(0.5), T_PIG + 0.2, 0.1, 0.5, name="coo")
# ---- the sea: bombs whistle down and splash ----
sea(5.0, 9.7, 0.35)
for t0 in [5.3, 5.9, 6.6, 7.2, 7.8, 8.5, 9.0]: fx(whistle_fall(0.8, 1600, 600), t0 - 0.85, 0.0, 0.35); fx(plop(0.9), t0, float(r.uniform(-0.5, 0.5)), 0.6); fx(boom_snd(1.2), t0, 0.0, 0.25)
# ---- the lab ----
bed(lp(colored(ns(9.3), r, -1.2), 400) * 0.3 + G.bird_chirps(9.3, r, 0.1), 9.7, 19.0, 0.25, name="mill hum")
feet(9.7, 11.3, 2.2, 0.3); fx(pop_snd(), T_IDEA, 0.0, 0.4, name="bulb pop")
for k in range(4): fx(coo(0.3, 340 + 40 * k), 12.0 + 1.6 * k, -0.4, 0.35)
flaps(13.0, 13.8, 0.12, 0.25, -0.5)
pecks(14.0, 19.0, 3.0, 0.4, 0.1); fx(ding(1800), T_PECK, 0.0, 0.3, name="good-peck ding")
for k in range(6): fx(tap(), T_GRAIN + 0.07 * k, 0.2, 0.25)
# ---- the mill outside ----
bed(G.breeze(7.7, r, 0.4) + G.bird_chirps(7.7, r, 0.25), 19.0, 26.7, 0.3, name="evening breeze")
flaps(19.2, 26.5, 0.35, 0.2, 0.3); fx(engine(7.0, 38.0), 19.3, -0.6, 0.2, name="mill machinery")
for k in range(3): fx(coo(0.3, 360), 21.0 + 1.9 * k, 0.4, 0.3)
# ---- loading the cone; the vote ----
bed(lp(colored(ns(4.3), r, -1.2), 400) * 0.3, 26.7, 31.0, 0.25)
for t0 in [27.3, 27.9, 28.5]: fx(coo(0.35, 400), t0, 0.2, 0.35); fx(clack(), t0 + 0.15, 0.2, 0.3)
pecks(T_PECKED, 31.0, 3.0, 0.35); fx(G.creak(0.5, r), T_TURNED, 0.2, 0.45, name="cone swings")
bed(lp(colored(ns(4.0), r, -1.0), 300) * 0.5, 31.0, 35.0, 0.3); pecks(31.0, 35.0, 4.0, 0.35, -0.2)
fx(coo(0.45, 300), T_DIS + 0.1, 0.0, 0.45); fx(coo(0.5, 460), T_OUT, -0.3, 0.45); fx(coo(0.5, 500), T_OUT + 0.08, 0.3, 0.45)
# ---- the shake test ----
fx(engine(4.2, 60.0), 35.0, -0.3, 0.35, name="shake rig motor"); pecks(35.0, 39.2, 3.2, 0.35)
for k in range(10): fx(clack(), T_NOISE - 0.2 + 0.17 * k, -0.4, 0.5, name="hammer clang" if k == 0 else None)
fx(thud(), T_DROPS + 0.15, 0.0, 0.8, name="drop"); fx(boing(), T_DROPS + 0.3, 0.0, 0.35)
# ---- Washington ----
bed(lp(colored(ns(7.6), r, -1.0), 600) * 0.3, 39.2, 46.8, 0.25, name="room tone")
feet(39.3, 42.6, 2.2, 0.3); fx(thud(), 42.6, 0.0, 0.3, name="box set down")
pecks(44.0, 46.8, 3.4, 0.4); fx(ding(1800), T_PERF, 0.0, 0.3)
laughs(45.7, 4, 0.25); laughs(T_SERIOUS, 6, 0.35)
fx(screech(0.4), T_SERIOUS + 0.6, 0.0, 0.3, name="record stop")
# ---- the stamp ----
fx(stamp(), T_CANCEL, 0.0, 0.9, name="stamp")
# ---- the night office ----
t = 49.4
while t < 56.3: fx(tick(int((t - 49.4) * 2) % 2), t, 0.4, 0.15); t += 0.5
laughs(T_GIGGLE, 4, 0.15); pecks(54.0, 56.3, 3.0, 0.4, 0.1); fx(coo(0.3, 360), T_FUNNY + 0.2, 0.1, 0.35)
# ---- the Navy ----
feet(56.3, 57.9, 3.2, 0.35); flaps(56.4, 59.2, 0.3, 0.2, 0.2)
for k in range(4): fx(coo(0.3, 380 + 30 * k), 56.6 + 0.6 * k, 0.2, 0.3)
# ---- the electronics ----
fx(engine(1.6, 70.0), 60.3, 0.5, 0.3, name="cart rolls in")
for k in range(14): fx(beep(1000 + 400 * (k % 3), 0.08), 60.8 + 0.22 * k, 0.3, 0.25, name="beeps" if k == 0 else None)
fx(coo(0.4, 280), T_CAUGHT + 0.1, -0.2, 0.4)
# ---- last light ----
bed(G.breeze(5.7, r, 0.25) + G.bird_chirps(5.7, r, 0.15), 63.8, 69.5, 0.25)
fx(coo(0.4, 400), 65.6, 0.1, 0.4); fx(ding(2400), T_EITHER + 0.05, 0.0, 0.35, name="wink twinkle")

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
tail = np.ones(N); a = ns(68.0); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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






