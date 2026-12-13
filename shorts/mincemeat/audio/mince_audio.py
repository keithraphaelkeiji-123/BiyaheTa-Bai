# Sound for "Operation Mincemeat" (1943): a sneaky spy theme, a hushed morgue pad, a cheeky music-box march for the
# pocket litter, the deep swell of the submarine night, a landing fanfare, a twist sting, the explanation pulse and a
# music-box farewell at the grave. Output: mix.wav, stems/, cues.md. Run: python3 -I mince_audio.py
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


# 0-5.4 hook: a low night pad, sneaky pluck, a hit on 'fooled Hitler'
note(I.pad([F(38), F(45), F(50), F(53)], 5.4, 0.13, r, att=0.6, rel=0.4, warm=500), 0.0)
spy(0.6, 4.1, 0.4, bpm=104)
stab(4.21, [38, 45, 50, 53, 57], 0.95); note(I.timpani(F(38), 0.9, r, dur=1.4), 4.21); note(I.cymbal(0.5, r, dur=1.4), 4.21, 0.2)
sec("night pad, sneaky spy line; hit on 'fooled Hitler'", 0, 5.4)
# 5.4-11.3 the map room: the spy theme; a worried low note on 'waiting'
spy(5.5, 10.3, 0.45, bpm=118)
stab(7.14, [41, 47, 53], 0.45, "horn"); stab(10.47, [37, 43, 49], 0.6, "horn")
sec("spy theme; stabs on 'Sicily' and 'waiting'", 5.5, 11.3)
# 11.3-18 the morgue: hushed pad, a bell when he becomes the Major
note(I.pad([F(40), F(47), F(52), F(55)], 6.6, 0.11, r, att=0.8, rel=0.6, warm=600), 11.4)
for k in range(10): note(I.pluck(F([52, 55, 59, 55][k % 4]), 0.22, r, dur=0.5, bright=0.4), 11.5 + 0.55 * k, 0.2)
for j, m in enumerate([76, 81, 84]): note(I.glock(F(m), 0.5, r, dur=1.4), 16.58 + 0.08 * j, 0.1)
sec("morgue pad; glock on 'Major William Martin'", 11.4, 18.0)
# 18-24 the pocket litter: a light, cheeky march with pings per item
oompah(18.05, 23.9, ["F", "C7", "F", "C7"], 0.42, bpm=120, tune=[72, 74, 76, 77, 79, 77, 76, 74], lead="musicbox")
for t0 in (19.06, 19.98, 22.98): note(I.glock(F(84), 0.45, r, dur=0.9), t0, 0.2)
wah(21.85, 58, 0.4)
sec("cheeky music-box march; pings on each item; wah on 'didn't exist'", 18.05, 24.0)
# 24-30 the briefcase: tension rising, hit on 'Not Sicily'
spy(24.1, 28.6, 0.5, bpm=124, base=2)
stab(28.80, [40, 46, 52, 58], 0.9); note(I.timpani(F(40), 0.8, r, dur=1.0), 28.80)
sec("spy theme up a step; hit on 'Not Sicily'", 24.1, 30.0)
# 30-34.6 the submarine and the fisherman: a slow deep swell
note(I.pad([F(36), F(43), F(48)], 4.6, 0.15, r, att=1.0, rel=0.8, warm=400), 30.0)
note(I.timpani(F(36), 0.7, r, dur=1.6), 31.94); note(I.vibes(F(72), 0.3, r, dur=1.6), 33.16, 0.2)
sec("deep swell; boom on the splash; bell for the fisherman", 30.0, 34.6)
# 34.6-42.5 Spain and Berlin: the spy theme, darker; a march stab on 'troops'
spy(34.7, 38.9, 0.45, bpm=118)
note(I.pad([F(37), F(44), F(49)], 3.5, 0.13, r, att=0.4, rel=0.4, warm=500), 39.0)
stab(40.86, [37, 44, 49, 56], 0.8); note(I.snare(0.4, r, dur=0.2), 40.86, 0.0)
sec("spy theme (Spain); dark pad and a stab on the troops (Berlin)", 34.7, 42.5)
# 42.5-48 the landing and the telegram: a heroic fanfare, then a triumphant button
for t, v in I.snare_roll(42.5, 43.6, 0.1, 0.5, r, rate=18): note(I.snare(v, r, dur=0.1, buzz=True), t, 0.0)
oompah(43.67, 46.3, ["Bb", "F", "Bb", "F"], 0.55, bpm=126, tune=[70, 74, 77, 74, 79, 77, 74, 70], lead="horn", snare=True)
for dt, m, d in [(0, 65, 0.13), (0.13, 70, 0.13), (0.26, 74, 0.13), (0.39, 77, 0.8)]: note(I.brass(F(m - 12), d, 0.7, r, kind="horn"), 47.36 + dt, 0.1)
note(I.cymbal(0.6, r, dur=1.4), 47.75, 0.2)
sec("landing fanfare; button on 'swallowed whole'", 42.5, 48.6)
# 48.6-53.2 the twist: sting, smug little phrase
stab(48.82, [40, 46, 52, 58], 0.85); note(I.cymbal(0.5, r, dur=1.4), 48.82, 0.2)
lazy(49.6, 53.0, 0.38)
sec("twist sting; smug lazy phrase", 48.82, 53.2)
# 53.2-60.5 the explanation: low pulse; glock on 'confirmation bias'
note(I.pad([F(38), F(45), F(50), F(53)], 7.3, 0.13, r, att=1.0, rel=0.5, warm=500), 53.2)
for k in range(9): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 53.3 + k * 0.8)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 57.22 + k * 0.08, 0.15 * (-1) ** k)
sec("explanation pulse; glock on 'confirmation bias'", 53.2, 60.5)
# 60.5-69.5 the grave: a slow, warm music-box farewell; a soft chord on the real name
for k, m in enumerate([74, 72, 69, 67, 69, 72, 74, 76, 74, 72, 69, 67]): note(I.musicbox(F(m), 0.32, r, dur=1.2), 60.6 + 0.62 * k, 0.15 * (-1) ** k)
note(I.pad([F(41), F(48), F(53), F(57)], 7.0, 0.12, r, att=1.2, rel=1.5, warm=800), 61.0)
note(I.pluck(F(53), 0.5, r, dur=2.0, bright=0.3), 67.08); [note(I.pluck(F(m), 0.35, r, dur=1.8, bright=0.5), 67.08, 0.2) for m in (65, 69, 72)]
sec("music-box farewell; final chord on 'Glyndwr Michael'", 60.6, 69.5)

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
WHIPS = [162, 340, 540, 720, 900, 990, 1040, 1170, 1275, 1355, 1430, 1590, 1815]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
def waves(d, g=1.0):
    n = ns(d); return lp(colored(n, r, -1.0), 700) * (0.6 + 0.4 * np.abs(smooth_noise(n, r, 0.35))) * g
def splash_snd():
    n = ns(1.2); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0.0), 300, 5000) * np.exp(-tt / 0.25) + G.bubbles(1.2, r, 30)[:n] * 0.6) * 0.9
def shutter():
    n = ns(0.12); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0), 2000, 8000) * np.exp(-tt / 0.01) + np.sin(2 * np.pi * 900 * tt) * np.exp(-tt / 0.02) * 0.5) * 0.8
def morse(t0, n=10):
    for k in range(n): fx(beep(1100, 0.06 if (k * 7) % 3 else 0.16), t0 + 0.16 * k, 0.2, 0.25)
# hook: sea at night, the submarine's hull creaks, a splash
bed(waves(5.6), 0.0, 5.5, 0.7, name="night sea")
fx(G.creak(1.2, r), 1.0, -0.2, 0.35); fx(splash_snd(), 4.45, 0.0, 0.7, name="splash (hook)")
# map room: room tone, clock, paper
bed(lp(colored(ns(6.0), r, -1.2), 400) * 0.35, 5.4, 11.4, 0.25, name="room tone")
for k in range(12): fx(tick(k % 2 == 0), 5.5 + 0.5 * k, 0.3, 0.18)
fx(paper(0.35), 7.0, -0.2, 0.4)
# morgue: hum, the file, the uniform rustle
bed(lp(colored(ns(6.7), r, -1.2), 300) * 0.4, 11.3, 18.0, 0.3, name="morgue hum")
fx(paper(0.4), 14.0, 0.0, 0.45, name="the file"); fx(G.whoosh(0.4, r, 0.2, 800, 3000), 16.4, 0.2, 0.4)
# pocket litter: each item lands on the desk
for t0 in (19.06, 19.98, 22.98): fx(paper(0.25), t0, 0.1, 0.5)
fx(stamp(), 21.82, 0.0, 0.5, name="NO SUCH PERSON stamp")
# briefcase: the chain, the clasp, papers
for k in range(6): fx(G.clink(r, f0=float(r.uniform(2500, 3800)), dur=0.2, bright=1.1), 24.5 + 0.09 * k, 0.2, 0.35)
cues.append("| sfx | chain | 24.5 s |")
fx(clack(), 25.0, 0.1, 0.6, name="clasp"); fx(paper(0.4), 26.1, 0.0, 0.45)
fx(stamp(), 28.8, 0.0, 0.5)
# the submarine, the splash; dawn sea, gulls, the fisherman's oars and grunt
bed(waves(4.0), 30.0, 33.0, 0.8, name="night sea")
fx(splash_snd(), 31.94, 0.0, 0.9, name="splash")
bed(waves(1.8, 0.7) + G.bird_chirps(1.8, r, 0.3), 33.0, 34.7, 0.6, name="dawn sea + gulls")
fx(G.oof(r, "oof"), 33.6, 0.2, 0.4)
# Spain: camera shutters and flashes, the envelope whoosh
for t0 in (36.6, 37.3): fx(shutter(), t0, 0.2, 0.7)
cues.append("| sfx | camera shutters | 36.6, 37.3 s |")
fx(G.whoosh(0.5, r, 0.4, 600, 4000), 37.7, -0.2, 0.5, name="envelope flies to Berlin")
# Berlin: morse, the map pins
morse(38.9, 8)
fx(G.clink(r, 1800, 0.08), 40.86, 0.0, 0.4); fx(G.clink(r, 1900, 0.08), 41.25, 0.0, 0.4)
# the landing: surf, engines, boots in water; the telegram: morse + typewriter-ish clicks
bed(waves(2.7, 1.0) + engine(2.7, 42, 52) * 0.5, 42.5, 45.2, 0.7, name="landing: surf + engines")
for k in range(8): fx(splash_snd() * 0.3, 43.0 + 0.3 * k, 0.3 * (-1) ** k, 0.35)
morse(45.2, 7)
# the twist + explanation: office tone, a chuckle, cards shuffled and thrown
bed(lp(colored(ns(12.0), r, -1.2), 300) * 0.4, 48.0, 60.5, 0.3, name="office night tone")
fx(G.hurrah(r, 0.9, 1.0) * 0.5, 50.8, 0.1, 0.25, name="smug chuckle")
for k in range(4): fx(paper(0.2), 58.0 + 0.25 * k, 0.3, 0.4)
cues.append("| sfx | cards tossed | 58.0-58.8 s |")
# the grave: evening birds, distant sea
bed(G.bird_chirps(9.0, r, 0.4) + waves(9.0, 0.4), 60.5, 69.5, 0.45, name="cemetery: birds + distant sea")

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
tail = np.ones(N); a = ns(68.9); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
