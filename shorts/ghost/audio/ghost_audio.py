# Sound for "The Ghost Army": a snare hook, a brisk camp march, a sneaky pizz for the tricks, a minor march at the Rhine,
# a night pad for the lesson, a fanfare for the medal and a deflating toy tank.
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2070
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1944)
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




T_TANK, T_CARRY, T_AWAY, T_SEE, T_RUBBER, T_GHOST, T_1100, T_FAKE = 3.54, 4.22, 5.35, 6.27, 7.63, 9.53, 10.85, 13.41
T_ARTISTS, T_WEAP, T_INFL, T_TANKS, T_TRUCKS, T_CANNONS, T_GIANT = 15.93, 16.96, 17.57, 18.42, 18.68, 19.2, 20.21
T_BLAST, T_ENGINES, T_FIFTEEN, T_MILES, T_RADIO, T_PAINT, T_MARK = 21.02, 22.26, 23.23, 23.82, 25.36, 27.28, 28.39
T_RUMOR, T_CAFES, T_SAW, T_FLY, T_TOLD, T_AMER, T_STRONG = 29.9, 30.82, 32.53, 33.34, 34.32, 35.44, 36.67
T_THEN, T_1945, T_SHOW, T_RHINE, T_PRET, T_DIV, T_RUB, T_NOISE = 37.41, 38.37, 39.89, 41.15, 42.37, 43.73, 44.57, 45.94
T_FRADIO, T_GERM, T_WRONG, T_REAL, T_CROSS, T_NORTH, T_HOW = 46.72, 48.07, 48.99, 50.45, 50.91, 52.79, 53.74
T_CONF, T_BIAS, T_EXPECT, T_SEE2, T_SECRET, T_FIFTY, T_UNTIL = 56.09, 56.85, 58.28, 58.79, 60.5, 61.46, 62.52
T_2024, T_GOLD, T_REALONE, T_NOT, T_NOTRUB = 62.91, 65.35, 66.5, 67.46, 67.67
CH.update({"Eb": [39, 51, 55, 58], "Bb7": [34, 50, 53, 56]})

# 0-6.2 hook: a snare roll and low brass; a stab on 'a tank'; a bouncy march as they carry it away
for tt, vv in I.snare_roll(0.05, 3.4, 0.1, 0.45, r, rate=20.0): note(I.snare(vv, r, dur=0.12, tune=1.0, snappy=0.7), tt, -0.05)
for k, m in enumerate([46, 46, 41, 46]): note(I.brass(F(m), 0.45, 0.45, r, kind="tuba"), 0.05 + 0.85 * k, -0.1)
stab(T_TANK, [46, 53, 58, 62], 0.8, "horn"); note(I.timpani(F(46), 0.9, r, dur=1.2), T_TANK); note(I.cymbal(0.4, r, dur=1.0), T_TANK, 0.2)
oompah(T_CARRY, 6.2, ["Bb", "F"], 0.4, bpm=132, tune=[70, 74, 77, 74, 70, 69, 70, 65], lead="fife", snare=True)
sec("snare roll; stab on 'a tank'; bouncy march as they carry it off", 0, 6.2)
# 6.2-8.4 rubber: the march stops; a wah on 'rubber'
wah(T_RUBBER - 0.05, 58, 0.5); note(I.glock(F(82), 0.4, r, dur=0.8), T_RUBBER + 0.9, 0.15)
sec("wah on 'rubber'", 6.2, 8.4)
# 8.4-16.7 the camp: a brisk Bb march with fife and snare; a glock 'ding' on 'artists'
oompah(8.45, 16.6, ["Bb", "F", "Bb", "F", "Eb", "Bb", "F", "Bb"], 0.42, bpm=124, tune=[70, 74, 77, 74, 75, 74, 72, 70], lead="fife", snare=True)
note(I.glock(F(84), 0.5, r, dur=1.2), T_ARTISTS, 0.15); note(I.glock(F(88), 0.35, r, dur=1.0), T_ARTISTS + 0.12, -0.15)
sec("brisk camp march; ding on 'artists'", 8.45, 16.7)
# 16.7-20 the inflation: rising plucks for each thing that puffs up
for t0 in [T_INFL + 0.2, T_TRUCKS, T_CANNONS]:
    for k, m in enumerate([58, 62, 65, 70]): note(I.pluck(F(m + 12), 0.4, r, dur=0.25, bright=0.8), t0 + 0.09 * k, 0.15)
banjo(16.75, 19.9, ["Bb", "F"], 0.32, bpm=150)
sec("banjo + rising plucks as they inflate", 16.75, 20.0)
# 20-24.5 the sound truck: big brass stabs with the roar
stab(T_BLAST, [34, 46, 53, 58], 0.85, "stab"); stab(T_ENGINES, [36, 48, 55, 60], 0.7); note(I.timpani(F(34), 0.9, r, dur=1.2), T_BLAST)
oompah(22.9, 24.45, ["Bb", "F"], 0.4, bpm=132, snare=True)
sec("brass stabs for the loudspeakers", 20.0, 24.5)
# 24.5-31.4 radio, paint, cafe: the sneaky pizz
spy(24.55, 31.35, 0.42, bpm=118)
sec("sneaky pizz for the tricks", 24.55, 31.4)
# 31.4-37.3 the Frenchmen: a wah on 'fly'; a proud little fanfare on 'very strong'
wah(T_FLY + 0.05, 60, 0.45); lazy(34.2, 36.4, 0.4)
for k, m in enumerate([65, 70, 74, 77]): note(I.brass(F(m - 12), 0.18 if k < 3 else 0.7, 0.55, r, kind="horn"), T_STRONG - 0.15 + 0.12 * k, 0.1)
sec("wah on 'fly'; fanfare on 'very strong'", 31.4, 37.3)
# 37.3-47.7 the Rhine: a minor march building, snare, stabs on 'divisions' and the three 'fakes'
oompah(37.35, 47.6, ["Dm", "A7", "Dm", "A7", "Gm", "Dm", "A7", "Dm"], 0.44, bpm=108, tune=[62, 65, 69, 65, 62, 61, 62, 57], lead="horn", snare=True)
stab(T_DIV, [38, 45, 50, 53], 0.7); note(I.timpani(F(38), 0.8, r, dur=1.0), T_DIV)
for t0 in [T_RUB, T_NOISE - 0.6, T_FRADIO]: note(I.timpani(F(38), 0.6, r, dur=0.6), t0)
sec("minor march at the Rhine", 37.35, 47.7)
# 47.7-53.2 the wrong spot / the real crossing: a held pad, then a hopeful horn line
note(I.pad([F(38), F(45), F(50), F(53)], 2.5, 0.12, r, att=0.3, rel=0.6, warm=600), 47.75)
for k, m in enumerate([62, 65, 69, 70, 69, 74]): note(I.brass(F(m - 12), 0.5, 0.42, r, kind="horn"), 50.0 + 0.5 * k, 0.1)
note(I.pad([F(41), F(48), F(53), F(57)], 3.2, 0.1, r, att=0.4, rel=0.8, warm=700), 50.0)
sec("suspense pad; hopeful horn for the real crossing", 47.7, 53.2)
# 53.2-59.5 the lesson: a night pad, slow plucks; a stab on 'bias'
note(I.pad([F(38), F(45), F(50), F(53)], 6.2, 0.12, r, att=0.5, rel=0.8, warm=600), 53.25)
for k in range(13): note(I.pluck(F([50, 57, 53, 57][k % 4]), 0.3, r, dur=0.2, bright=0.5), 53.3 + 0.46 * k, 0.2 * (-1) ** k)
stab(T_BIAS, [38, 45, 50, 53], 0.5)
sec("night pad + plucks for confirmation bias", 53.25, 59.5)
# 59.5-62.3 secret: a low pad; a timpani as the drawer slams
note(I.pad([F(34), F(41), F(46)], 2.8, 0.1, r, att=0.3, rel=0.6, warm=500), 59.55); note(I.timpani(F(34), 0.9, r, dur=1.2), T_FIFTY + 0.05)
sec("low pad; timpani on the drawer", 59.5, 62.3)
# 62.3-69 the medal: a stately fanfare march; twinkle on 'gold'; stops for 'not rubber', then a final stab
oompah(62.35, 67.3, ["Bb", "F", "Eb", "Bb"], 0.4, bpm=104, tune=[70, 74, 77, 82, 77, 74, 75, 74], lead="horn")
for k, m in enumerate([84, 88, 91]): note(I.glock(F(m), 0.45, r, dur=1.2), T_GOLD + 0.08 * k, 0.15 * (-1) ** k)
stab(68.3, [46, 53, 58, 62], 0.6, "horn")
sec("fanfare for the medal; final stab after 'not rubber'", 62.35, 69.0)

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
WHIPS = [122, 186, 252, 450, 500, 600, 735, 795, 905, 990, 1060, 1120, 1245, 1335, 1430, 1495, 1595, 1700, 1785, 1870]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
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
# ---- the field ----
bed(G.breeze(8.4, r, 0.4) + G.bird_chirps(8.4, r, 0.35), 0.0, 8.4, 0.3, name="Normandy breeze, birds")
fx(bikebell(), 0.3, -0.4, 0.4, name="bike bell")
for k in range(4): fx(G.oof(r, "oof"), 2.7 + 0.08 * k, -0.4 + 0.25 * k, 0.3, name="lift grunts" if k == 0 else None)
fx(G.whoosh(0.4, r, 0.4, 300, 1800), 2.8, 0.0, 0.4); feet(4.0, 8.3, 3.0, 0.3, 0.05)
fx(squeak(0.3, 800), T_RUBBER, 0.1, 0.6, name="rubber squeak"); fx(boing(0.6), T_RUBBER + 0.05, 0.1, 0.35)
# ---- the camp ----
bed(G.breeze(11.6, r, 0.3) + G.bird_chirps(11.6, r, 0.15), 8.4, 20.0, 0.25); murmur(8.5, 16.6, 0.2, 5); feet(8.6, 15.0, 2.4, 0.2, 0.2)
for k in range(5): fx(hammer := thud(), 9.0 + 1.3 * k, 0.4, 0.15)
fx(paper(0.4), 15.2, -0.2, 0.35, name="brush strokes"); fx(paper(0.35), 15.8, -0.2, 0.3)
t = 16.8
while t < 19.9: fx(squeak(0.18, 600), t, 0.3, 0.3); t += 0.42
for t0 in [T_INFL + 0.2, T_TRUCKS, T_CANNONS]: fx(hiss(0.8), t0, 0.0, 0.5, name="inflation hiss" if t0 < 18 else None)
# ---- the sound truck ----
fx(engine(4.3, 45.0, 52.0, 1.0), 20.2, 0.0, 0.7, name="loudspeaker tank engines"); fx(roar(4.0), 20.5, 0.0, 0.5)
for k in range(10): fx(clack(), 21.3 + 0.32 * k, float(r.uniform(-0.6, 0.6)), 0.3)
# ---- radio, paint, cafe ----
bed(static(2.2), 24.5, 26.6, 0.4, name="radio static"); [fx(beep(1200 + 300 * (k % 2), 0.07), 24.7 + 0.18 * k, 0.3, 0.25) for k in range(6)]
bed(lp(colored(ns(4.0), r, -1.0), 600) * 0.3, 26.5, 30.2, 0.2); fx(paper(0.5), T_PAINT - 0.3, 0.2, 0.4, name="paint brush"); fx(paper(0.5), T_PAINT + 0.4, 0.2, 0.4); fx(paper(0.4), T_MARK, 0.2, 0.35)
murmur(30.2, 33.0, 0.25, 6); fx(clink(), 30.4, -0.3, 0.4, name="glasses"); fx(clink(), 31.6, 0.3, 0.3); fx(G.whoa(r), T_RUMOR + 0.35, 0.2, 0.3, name="barman gasp")
# ---- the Frenchmen again ----
bed(G.breeze(4.3, r, 0.4) + G.bird_chirps(4.3, r, 0.3), 33.0, 37.3, 0.3)
fx(G.whoosh(0.8, r, 0.5, 300, 2200), T_FLY - 0.2, 0.3, 0.5, name="tank tossed"); fx(G.whoa(r), T_FLY + 0.1, -0.2, 0.4, name="gasps"); fx(G.whoa(r), T_FLY + 0.2, 0.2, 0.35)
laughs(T_STRONG + 0.3, 3, 0.2)
# ---- the Rhine ----
bed(G.water_bed(16.0, r, 0.4), 37.3, 53.2, 0.3, name="river")
bed(G.breeze(7.8, r, 0.3), 37.3, 44.5, 0.2); t = 41.6
while t < 44.4: fx(squeak(0.18, 600), t, -0.3, 0.2); t += 0.42
bed(G.crickets(8.7, r), 44.5, 53.2, 0.2, name="night crickets")
fx(engine(3.0, 40.0, 46.0, 1.0), T_NOISE - 0.5, 0.0, 0.6, name="fake noise"); fx(roar(3.0), T_NOISE - 0.4, 0.0, 0.4)
bed(static(1.4), T_FRADIO - 0.2, T_FRADIO + 1.2, 0.35)
fx(G.whoosh(0.6, r, 0.3, 200, 1200), T_WRONG - 0.1, 0.0, 0.25)
for k in range(10): fx(paddle(), 50.0 + 0.3 * k, float(r.uniform(-0.6, 0.6)), 0.35, name="paddles" if k == 0 else None)
fx(engine(3.0, 60.0, 64.0, 0.6), 50.0, 0.4, 0.2)
# ---- the lesson in the tent ----
t = 53.3
while t < 59.4: fx(tick(int((t - 53.3) * 2) % 2), t, 0.4, 0.15); t += 0.5
fx(paper(0.4), T_CONF - 0.3, 0.0, 0.3); fx(paper(0.4), T_EXPECT - 0.2, 0.0, 0.3)
# ---- top secret ----
fx(paper(0.5), T_SECRET - 0.5, 0.0, 0.4, name="folder"); fx(scrape(0.5), T_FIFTY - 0.55, 0.0, 0.5, name="drawer slides"); fx(thud(), T_FIFTY + 0.03, 0.0, 0.8, name="drawer slams")
# ---- the medal ----
bed(lp(colored(ns(6.7), r, -1.0), 600) * 0.3, 62.3, 69.0, 0.2); fx(G.applause(3.5, r, 30), T_GOLD - 0.4, 0.0, 0.45, name="applause")
for k in range(5): fx(flashpop(), 63.2 + 0.7 * k + float(r.uniform(0, 0.2)), float(r.uniform(-0.6, 0.6)), 0.3, name="camera flashes" if k == 0 else None)
fx(ding(2200), T_GOLD + 0.05, 0.0, 0.35, name="medal shine")
fx(hiss(0.9), T_NOTRUB, 0.2, 0.6, name="toy tank deflates"); fx(slide_whistle(0.9), T_NOTRUB + 0.02, 0.2, 0.5); laughs(T_NOTRUB + 0.4, 4, 0.25)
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
tail = np.ones(N); a = ns(68.4); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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






