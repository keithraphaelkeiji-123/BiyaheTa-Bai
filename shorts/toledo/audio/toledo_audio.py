# Sound for "The Toledo War" (Ohio vs Michigan, 1835): a fife-and-drum march for the two camps, a quiet map pad, the
# militia's drum march, warning shots, a tense evening for the only wound, a pompous Congress march with the gavel,
# a cold music box in the north, the NO/YES vote, a boom-town banjo for the copper twist, the explanation pulse and
# a jackpot button. Output: mix.wav (48 kHz stereo, 63.5 s), stems/, cues.md. Run: python3 -I toledo_audio.py
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 1905
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1835)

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


# 0-5.4 the hook: snare roll into a fife-and-drum march; hit on 'war'; stab on 'Toledo'
for t, v in I.snare_roll(0.0, 0.8, 0.1, 0.5, r): note(I.snare(v, r, dur=0.12, buzz=True), t, 0.0)
oompah(0.8, 5.2, ["F", "C7", "F", "C7"], 0.5, bpm=120, tune=[72, 74, 76, 77, 79, 77, 76, 74], lead="fife", snare=True)
stab(2.83, [41, 53, 57, 60], 0.95); note(I.cymbal(0.6, r, dur=1.4), 2.83, 0.2); note(I.timpani(F(41), 0.8, r, dur=1.2), 2.83)
stab(4.48, [41, 48, 53, 57], 0.6, "horn")
sec("snare roll, fife-and-drum march; hit on 'war'; stab on 'Toledo'", 0, 5.4)
# 5.4-10.75 the two maps: a quiet pad and plucks; glock pings for each line; a horn call on 'port'
note(I.pad([F(41), F(48), F(53), F(57)], 5.4, 0.11, r, att=0.6, rel=0.4, warm=700), 5.45)
for k in range(10): note(I.pluck(F([53, 57, 60, 57][k % 4]), 0.24, r, dur=0.5, bright=0.4), 5.5 + 0.52 * k, 0.2)
for t0, ms in [(7.39, [84, 88]), (8.08, [79, 84])]:
    for j, m in enumerate(ms): note(I.glock(F(m), 0.5, r, dur=1.4), t0 + 0.07 * j, 0.1)
for dt, m, d in [(0, 60, 0.18), (0.18, 65, 0.18), (0.36, 69, 0.6)]: note(I.brass(F(m - 12), d, 0.5, r, kind="horn"), 10.05 + dt, 0.1)
sec("map pad; glock per border line; horn call on 'port'", 5.45, 10.75)
# 10.75-14.85 the militia: a drum march in Bb; stab on '23'; hit on 'border'
oompah(10.8, 14.1, ["Bb", "F", "Bb", "F"], 0.52, bpm=116, tune=[70, 72, 74, 70, 77, 74, 72, 70], lead="fife", snare=True)
stab(11.51, [46, 58, 62, 65], 0.6, "horn")
stab(14.11, [46, 53, 58, 62], 0.85); note(I.timpani(F(46), 0.8, r, dur=1.0), 14.11)
sec("militia drum march; stab on '23'; hit on 'border'", 10.8, 14.85)
# 14.85-20.7 the surveyors: a jaunty whistle line; cut by the warning shots; tension roll; stab on 'nine'
lazy(14.9, 18.1, 0.4)
for t, v in I.snare_roll(18.9, 19.7, 0.1, 0.45, r, rate=18): note(I.snare(v, r, dur=0.1, buzz=True), t, 0.0)
stab(19.72, [41, 47, 53, 59], 0.7, "horn"); note(I.cymbal(0.4, r, dur=1.0), 19.72, 0.2)
sec("jaunty surveyor line; cut by the shots; roll; stab on 'nine'", 14.9, 20.7)
# 20.7-27.85 the only wound: a low tense pad; the stab hit; a comic wah after 'One'
note(I.pad([F(38), F(45), F(50), F(53)], 3.0, 0.12, r, att=0.6, rel=0.2, warm=500), 20.8)
stab(23.67, [37, 43, 49, 55], 0.9); note(I.timpani(F(37), 0.8, r, dur=1.0), 23.67)
spy(24.1, 27.2, 0.38, bpm=110)
note(I.glock(F(84), 0.5, r, dur=1.0), 25.29, 0.1)
wah(27.40, 58, 0.5)
sec("tense pad; hit on 'stabbed'; sneaky pluck; wah after 'One'", 20.8, 28.6)
# 27.85-33.4 Congress: a pompous slow horn march; the gavel slam
oompah(28.0, 32.8, ["F", "C7", "Bb", "F"], 0.45, bpm=92, tune=[65, 65, 69, 72, 70, 69, 67, 65], lead="horn")
stab(32.86, [41, 48, 53, 57, 60], 0.95); note(I.timpani(F(41), 0.9, r, dur=1.2), 32.86); note(I.cymbal(0.5, r, dur=1.2), 32.86, 0.2)
sec("pompous Congress march; slam on 'Ohio'", 28.0, 33.6)
# 33.4-40.0 the north: a cold music-box line over a thin pad; a sad wah on 'snows'
note(I.pad([F(40), F(47), F(52), F(55)], 6.4, 0.1, r, att=0.8, rel=0.5, warm=900), 33.5)
for k, m in enumerate([76, 79, 83, 79, 76, 74, 76, 71, 76, 79, 83, 84]): note(I.musicbox(F(m), 0.32, r, dur=0.8), 33.6 + 0.5 * k, 0.15 * (-1) ** k)
for j, m in enumerate([72, 76, 79]): note(I.glock(F(m + 12), 0.4, r, dur=1.0), 34.72 + 0.07 * j, 0.1)
wah(39.6, 57, 0.45)
sec("cold music box; glock on 'prize'; wah on 'snows'", 33.5, 40.6)
# 40.0-44.7 the vote: indignant stabs; NO slam; clock-like plucks for three months; YES chord
stab(41.13, [43, 49, 55], 0.6, "horn")
stab(42.19, [37, 44, 49], 0.9); note(I.timpani(F(37), 0.7, r, dur=1.0), 42.19)
for k in range(5): note(I.pluck(F(72 if k % 2 == 0 else 67), 0.3, r, dur=0.25, bright=0.6), 43.0 + 0.27 * k, 0.2)
stab(44.37, [41, 53, 57, 60], 0.75, "horn")
sec("indignant stab; NO slam; clock plucks; YES chord", 41.1, 45.0)
# 44.7-51.35 the twist: sting; then a happy banjo boom-town tune; fanfare on 'copper'
stab(45.80, [40, 46, 52, 58], 0.85); note(I.cymbal(0.6, r, dur=1.4), 45.80, 0.2)
banjo(46.3, 51.2, ["F", "Bb", "C7", "F"], 0.5, bpm=150)
for dt, m, d in [(0, 65, 0.13), (0.13, 69, 0.13), (0.26, 72, 0.13), (0.39, 77, 0.8)]: note(I.brass(F(m - 12), d, 0.7, r, kind="horn"), 50.66 + dt, 0.1)
sec("twist sting; boom-town banjo; fanfare on 'copper'", 45.8, 51.6)
# 51.35-59.7 the explanation: low pulse; glock on 'loss aversion'; a thud on 'hurts'; a limp horn on 'feels good'
note(I.pad([F(38), F(45), F(50), F(53)], 8.3, 0.13, r, att=1.0, rel=0.5, warm=500), 51.4)
for k in range(10): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 51.5 + k * 0.8)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 55.70 + k * 0.08, 0.15 * (-1) ** k)
stab(57.27, [38, 44, 50], 0.6, "horn")
note(I.brass(F(53 - 12), 0.5, 0.4, r, kind="horn", fall=-1.0), 59.02, 0.1)
sec("explanation pulse; glock on 'loss aversion'; stab on 'hurts'; limp horn on 'good'", 51.4, 59.7)
# 59.7-63.5 the end: the fife march returns; jackpot hit on 'lottery'; button
oompah(59.75, 61.8, ["F", "C7"], 0.48, bpm=126, tune=[72, 74, 76, 77, 79, 77, 76, 74], lead="fife", snare=True)
stab(61.90, [41, 53, 57, 60, 65], 0.95); note(I.cymbal(0.7, r, dur=1.6), 61.90, 0.2); note(I.timpani(F(41), 0.8, r, dur=1.2), 61.90)
for k, m in enumerate([84, 88, 91, 96]): note(I.glock(F(m), 0.5, r, dur=1.2), 62.0 + 0.07 * k, 0.15)
sec("fife march returns; jackpot hit on 'lottery'", 59.75, 63.5)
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
def gunshot():
    n = ns(0.9); tt = np.arange(n) / SR
    crack = hp(colored(n, r, 0.2), 1200) * np.exp(-tt / 0.012) * 1.2
    boom = lp(colored(n, r, -0.8), 500) * np.exp(-tt / 0.18) * 0.9 + np.sin(2 * np.pi * (70 - 30 * tt) * tt) * np.exp(-tt / 0.1) * 0.6
    return crack + boom
def gavel():
    a, b = clack() * 1.2, thud() * 0.6
    out = np.zeros(max(len(a), len(b))); out[:len(a)] += a; out[:len(b)] += b
    return out
def crunch(g=1.0):
    n = ns(0.14); tt = np.arange(n) / SR
    return bp(colored(n, r, 0.1), 600, 5000) * (0.4 + 0.6 * np.abs(smooth_noise(n, r, 60))) * np.exp(-tt / 0.05) * g
def coins_snd(t0, n=10, g=0.25):
    for k in range(n): fx(G.clink(r, f0=float(r.uniform(2400, 4200)), dur=0.3, bright=1.2), t0 + 0.06 * k + float(r.uniform(0, 0.03)), float(r.uniform(-0.5, 0.5)), g)
def march_feet(t0, t1, bpm=116, g=0.3):
    t = t0
    while t < t1: fx(G.boot(r, 0.8), t, float(r.uniform(-0.3, 0.1)), g); fx(G.boot(r, 0.6), t + 0.02, -0.4, g * 0.6); t += 60 / bpm
WHIPS = [162, 322, 445, 620, 835, 1000, 1200, 1340, 1540, 1650, 1790]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")

# the border: breeze, birds, two camps grumbling, flags; pops on the labels
bed(G.bird_chirps(5.6, r, 0.4) + G.breeze(5.6, r, 0.5), 0.0, 5.6, 0.22, name="border breeze + birds")
bed(G.flag_flutter(5.6, r), 0.0, 5.6, 0.12)
murmur(0.3, 5.2, 0.08, 4)
for t in (0.17, 0.98, 1.96): fx(pop_snd(), t, 0.0, 0.3)
fx(G.whoa(r), 2.85, 0.3, 0.2); fx(pop_snd(), 3.75, 0.0, 0.25)
# the maps: hall room tone, paper, a pointing 'hm'
bed(lp(colored(ns(5.5), r, -1.2), 400) * 0.4, 5.3, 10.8, 0.28, name="hall room tone")
fx(paper(0.4), 5.4, 0.0, 0.5, name="map unrolls")
for t in (7.39, 8.08, 10.05): fx(pop_snd(), t, 0.0, 0.25)
# the militia: marching boots, breeze
bed(G.breeze(4.3, r, 0.5), 10.7, 15.0, 0.2)
march_feet(10.9, 14.2, 116, 0.32); cues.append("| sfx | marching boots | 10.9-14.2 s |")
fx(pop_snd(), 11.01, 0.0, 0.25); fx(pop_snd(), 11.51, 0.0, 0.25); fx(pop_snd(), 13.21, 0.0, 0.25)
fx(scrape(0.5), 14.11, 0.2, 0.35)
# the surveyors: brush strokes, warning shots, the arrest
bed(G.bird_chirps(6.0, r, 0.3) + G.breeze(6.0, r, 0.4), 14.8, 20.8, 0.2, name="border breeze")
for k in range(7): fx(scrape(0.3) * 0.7, 15.5 + 0.38 * k, 0.2, 0.3)
cues.append("| sfx | paint brush strokes | 15.5-17.8 s |")
fx(gunshot(), 18.16, -0.3, 0.9, name="BANG (warning shot)"); fx(gunshot(), 18.84, -0.4, 0.85, name="BANG")
for k in range(4): fx(G.oof(r, "oof"), 18.3 + 0.12 * k, 0.2 - 0.1 * k, 0.15)
march_feet(19.3, 20.6, 130, 0.22)
fx(pop_snd(), 19.72, 0.0, 0.3)
# the only wound: evening crickets, the stab, an OUCH, stars; the brother's entrance
bed(G.crickets(7.3, r, 3) * 0.6 + G.breeze(7.3, r, 0.3), 20.6, 27.9, 0.2, name="evening crickets")
fx(G.whoosh(0.25, r, 0.6, 800, 4000), 23.55, 0.0, 0.6); fx(thud() * 0.6, 23.67, -0.2, 0.6, name="stab")
fx(G.oof(r, "oof"), 23.75, -0.2, 0.45)
for k in range(3): fx(ding(2200 + 300 * k), 24.1 + 0.15 * k, -0.3 + 0.3 * k, 0.18)
for t in (22.93, 25.29, 27.28): fx(pop_snd(), t, 0.0, 0.3)
t = 26.3
while t < 27.0: fx(G.stroll_step(r, 0.6), t, 0.4, 0.3); t += 0.3
# Congress: murmur, the gavel, the token slide
bed(lp(colored(ns(5.7), r, -1.2), 400) * 0.4, 27.8, 33.5, 0.28, name="hall room tone")
murmur(28.0, 33.0, 0.12, 6)
fx(paper(0.5), 30.6, 0.0, 0.5, name="statehood scroll")
fx(slide(0.9), 31.85, 0.0, 0.4, name="Toledo slides to Ohio")
fx(gavel(), 32.86, 0.1, 0.9, name="gavel BAM"); laughs(33.0, 3, 0.12)
# the north: wind, snow crunch, the newspaper, BRRR
bed(G.breeze(6.8, r, 1.4, gust=0.4, bright=1400), 33.3, 40.1, 0.4, name="cold wind")
for k in range(6): fx(crunch(), 33.8 + 0.55 * k, 0.1, 0.3)
fx(pop_snd(), 34.72, 0.0, 0.3, name="rosette pinned")
fx(paper(0.5), 37.4, 0.3, 0.55, name="newspaper")
fx(G.whoa(r), 39.6, -0.2, 0.25)
# the vote: murmur, the NO stamp, ticking, the YES stamp
bed(lp(colored(ns(4.8), r, -1.2), 400) * 0.4, 40.0, 44.8, 0.28, name="hall room tone")
murmur(40.1, 44.6, 0.14, 6)
fx(stamp(), 42.19, 0.0, 0.9, name="NO stamp")
for k in range(5): fx(tick(k % 2 == 0), 43.0 + 0.27 * k, 0.3, 0.3)
fx(stamp(), 44.37, 0.0, 0.8, name="YES stamp")
# the twist: wind, pick strikes, copper and iron clatter, coins
bed(G.breeze(6.7, r, 0.9, gust=0.3, bright=1200), 44.7, 51.4, 0.3, name="wind")
for k in range(9): fx(G.hammer_hit(r, 0.8), 46.25 + 0.625 * k, 0.3, 0.35)
cues.append("| sfx | pick strikes | 46.25-51.3 s |")
fx(register(), 47.15, 0.0, 0.5, name="copper ding"); coins_snd(47.2, 8, 0.2)
fx(thud() * 0.8, 47.88, 0.3, 0.6, name="iron clunk")
fx(pop_snd(), 48.83, 0.0, 0.3); fx(pop_snd(), 49.75, 0.0, 0.3)
# the explanation: night room hum, sniffles, the balance creaks down
bed(lp(colored(ns(8.4), r, -1.2), 300) * 0.5, 51.3, 59.7, 0.4, name="night room hum")
fx(G.oof(r, "oof") * 0.5, 53.2, 0.1, 0.2)
fx(pop_snd(), 51.71, 0.0, 0.3); fx(pop_snd(), 53.84, 0.0, 0.3)
fx(G.creak(0.6, r), 57.27, 0.0, 0.4, name="balance creaks down"); fx(thud(), 57.4, 0.0, 0.6)
# the end: wind, the cheer, the jackpot coins
bed(G.breeze(3.9, r, 0.8), 59.6, 63.5, 0.25)
fx(pop_snd(), 60.18, 0.0, 0.3)
fx(register(), 61.90, 0.0, 0.6, name="JACKPOT"); coins_snd(61.95, 16, 0.25)
laughs(62.0, 4, 0.15)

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
tail = np.ones(N); a = ns(62.9); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
