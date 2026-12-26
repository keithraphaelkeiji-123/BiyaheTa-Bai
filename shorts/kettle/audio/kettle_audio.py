# Sound for "The Kettle War": an imperial fanfare, a cannon and a soup kettle, a sneaky pizz for the Dutch, marches that never meet, a musicbox treaty.
# a gavel in court and a bandwagon march for the lesson.
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2000
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1784)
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




T_WAR, T_DUTCH, T_SHOT, T_SOUP, T_SCHELDT, T_ANTWERP, T_SEA = 1.91, 2.56, 4.08, 5.7, 7.42, 8.19, 9.13
T_MOUTH, T_1648, T_CLOSED, T_SHIPS, T_JOSEPH, T_OPEN = 11.58, 12.18, 13.76, 14.65, 16.84, 19.24
T_SHIP, T_FLAG, T_DARING, T_STOP, T_WARSHIP, T_FIRED, T_ONE = 20.85, 22.47, 22.67, 23.61, 25.21, 25.83, 26.43
T_BALL, T_SMASHED, T_KETTLE, T_SURR, T_FURIOUS, T_DECLARED = 27.63, 28.13, 29.63, 31.25, 32.94, 33.67
T_SOLDIERS, T_NORTH, T_ARMY, T_FRANCE, T_CALM, T_TWIST = 35.03, 35.4, 37.05, 38.61, 39.41, 41.84
T_NEVER, T_BATTLE, T_1785, T_SIGNED, T_TREATY, T_RCLOSED = 42.89, 43.88, 44.7, 45.54, 46.31, 48.02
T_PAID, T_DROP, T_HOW, T_NOBODY, T_SAVING, T_FACE = 49.33, 50.23, 51.28, 52.32, 54.61, 55.06
T_EACH, T_WIN, T_MONEY, T_SHUT, T_CASUALTY, T_SOUP2 = 55.68, 58.01, 59.59, 61.35, 62.96, 64.92
HOOK_FIRE, HOOK_HIT, FIRE, HIT = 4.02, 5.64, 26.5, 29.56
CH.update({"Eb": [39, 51, 55, 58], "Bb7": [34, 50, 53, 56], "Am": [45, 52, 57, 60]})
def fanfare(t, root=60, g=0.6):
    for k, m in enumerate([root, root + 4, root + 7, root + 12]): note(I.brass(F(m - 12), 0.15 if k < 3 else 0.9, g, r, kind="horn"), t + 0.12 * k, 0.1)

# 0-2.1 the emperor: a snare roll into a horn fanfare; tutti stab + timpani on "war"
for tt, vv in I.snare_roll(0.05, 1.8, 0.15, 0.45, r, rate=20.0): note(I.snare(vv, r, dur=0.12, tune=0.9, snappy=0.6), tt, -0.05)
fanfare(0.35, 60, 0.55)
stab(T_WAR - 0.04, [36, 48, 52, 55, 60], 0.85, "horn"); note(I.timpani(F(36), 0.95, r, dur=1.4), T_WAR - 0.04); note(I.cymbal(0.4, r, dur=1.3), T_WAR - 0.04, 0.2)
sec("snare roll, fanfare; stab + timpani on 'war'", 0, 2.6)
# 2.6-6.6 the hook: suspense pad + creeping pizz; silence for the cannon; a slide-whistle-ish wah after 'soup'
note(I.pad([F(38), F(45), F(50)], 1.6, 0.08, r, att=0.3, rel=0.3, warm=500), 2.3)
for k in range(4): note(I.pluck(F([38, 45, 41, 45][k % 4]), 0.4, r, dur=0.35, bright=0.3), 2.4 + 0.4 * k, -0.1)
wah(T_SOUP + 0.25, 58, 0.5)
sec("suspense pizz; wah after 'soup'", 2.3, 7.0)
# 7.0-11.3 the river: a lazy, sunny tune
lazy(7.0, 11.2, 0.36)
sec("lazy river tune", 7.0, 11.3)
# 11.3-16.6 the Dutch close the mouth: the sneaky pizz; a sour stab on 'closed'
spy(11.35, 16.5, 0.42, bpm=118)
stab(T_CLOSED, [38, 44, 50, 53], 0.65, "stab"); note(I.timpani(F(38), 0.7, r, dur=1.0), T_CLOSED)
sec("sneaky pizz; sour stab on 'closed'", 11.35, 16.6)
# 16.6-24.9 Joseph and the dare: fanfare on his name, a proud march as the ship sails
fanfare(T_JOSEPH - 0.25, 65, 0.55)
oompah(17.6, 24.85, ["F", "C7", "Bb", "F", "C7", "F"], 0.44, bpm=124, tune=[69, 72, 77, 72, 74, 72, 70, 69], lead="horn", snare=True)
note(I.cymbal(0.35, r, dur=1.0), T_OPEN, 0.2); stab(T_STOP, [41, 53, 57, 60], 0.5, "horn")
sec("fanfare for Joseph; proud march down the river", 16.6, 24.9)
# 24.9-29.6 the warship: low drone, a snare build to the shot; the ball's flight; all stops at the hit
note(I.pad([F(38), F(44), F(50)], 4.5, 0.1, r, att=0.3, rel=0.2, warm=500), 24.9)
for tt, vv in I.snare_roll(26.9, 29.45, 0.1, 0.5, r, rate=18.0): note(I.snare(vv, r, dur=0.12, tune=0.9, snappy=0.6), tt, -0.05)
note(I.timpani(F(38), 0.8, r, dur=1.2), FIRE)
sec("warship drone; snare build to the hit", 24.9, 29.55)
# 29.6-32.2 the surrender: a sad wah
wah(T_SURR - 0.1, 60, 0.5)
sec("wah for the surrender", 30.2, 32.3)
# 32.2-38.5 war: angry stabs, a minor march for the armies
stab(T_FURIOUS, [38, 50, 53, 56], 0.7, "stab"); stab(T_DECLARED + 0.05, [38, 50, 53, 57], 0.75, "horn"); note(I.timpani(F(38), 0.9, r, dur=1.2), T_DECLARED + 0.05)
oompah(34.8, 38.45, ["Dm", "A7", "Dm", "A7"], 0.46, bpm=132, tune=[62, 65, 69, 65, 64, 65, 62, 61], lead="fife", snare=True)
sec("stabs on 'furious'/'declared'; minor march", 32.9, 38.5)
# 38.5-41.8 France: a polite lazy tune
lazy(38.55, 41.6, 0.34)
sec("polite France", 38.55, 41.7)
# 41.8-44.6 the twist: stab, then a deflating wah on 'battle'
stab(T_TWIST, [41, 53, 57, 60], 0.6, "horn")
wah(T_BATTLE + 0.1, 57, 0.45)
sec("stab on 'twist'; wah on 'never fought'", 41.8, 44.6)
# 44.6-51.2 the treaty: a musicbox minuet; ding on 'paid'
oompah(44.65, 51.1, ["F", "C7", "Bb", "F", "C7", "F"], 0.34, bpm=104, tune=[69, 72, 77, 72, 74, 72, 70, 69], lead="musicbox")
note(I.glock(F(86), 0.45, r, dur=1.2), T_PAID + 0.1, 0.1)
sec("musicbox treaty; glock on 'paid'", 44.65, 51.2)
# 51.2-55.6 the question: night pad and soft plucks
note(I.pad([F(41), F(48), F(53), F(57)], 4.4, 0.1, r, att=0.4, rel=0.6, warm=600), 51.25)
for k in range(8): note(I.pluck(F([53, 60, 57, 60][k % 4]), 0.3, r, dur=0.2, bright=0.5), 51.3 + 0.55 * k, 0.2 * (-1) ** k)
note(I.glock(F(84), 0.4, r, dur=1.0), T_FACE, 0.1)
sec("pad + plucks for the question; glock on 'face'", 51.25, 55.6)
# 55.6-62.9 the wins: a jaunty march; stab on 'shut'
oompah(55.65, 62.8, ["F", "C7", "Bb", "F", "C7", "F"], 0.46, bpm=128, tune=[69, 72, 77, 72, 74, 72, 70, 69], lead="horn", snare=True)
note(I.cymbal(0.35, r, dur=1.0), T_WIN, 0.2); stab(T_SHUT + 0.02, [41, 53, 57, 60], 0.6, "horn")
sec("jaunty march for the wins", 55.65, 62.9)
# 62.9-66.7 the casualty: a mock-solemn horn, then a musicbox sting on 'soup'
note(I.pad([F(38), F(45), F(50)], 3.8, 0.1, r, att=0.4, rel=1.0, warm=500), 62.9)
for k, (m, d) in enumerate([(62, 0.5), (60, 0.5), (57, 1.0)]): note(I.brass(F(m - 12), d, 0.45, r, kind="horn"), 63.0 + [0, 0.5, 1.0][k], 0.0)
note(I.musicbox(F(77), 0.5, r, dur=1.6), T_SOUP2 + 0.05, 0.1); note(I.musicbox(F(72), 0.4, r, dur=1.6), T_SOUP2 + 0.3, -0.1); note(I.musicbox(F(65), 0.4, r, dur=2.0), T_SOUP2 + 0.55, 0.0)
sec("mock-solemn horn; musicbox sting on 'soup'", 62.9, 66.7)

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
WHIPS = [62, 198, 288, 446, 525, 600, 740, 815, 910, 965, 1045, 1092, 1150, 1235, 1330, 1415, 1460, 1530, 1605, 1680, 1770, 1830, 1870]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.5)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
def bong():
    n = ns(1.4); tt = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) * a for f, d, a in [(310, 0.7, 0.6), (742, 0.4, 0.4), (1190, 0.25, 0.3), (1810, 0.12, 0.2)]) + hp(colored(n, r, 0.2), 1500) * np.exp(-tt / 0.03)) * 0.9
def quill(d):
    n = ns(d); tt = np.arange(n) / SR
    return bp(colored(n, r, 0.3), 2500, 8000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 3.2 * tt))) * 0.3
# ---- palace: the slam ----
bed(lp(colored(ns(2.2), r, -1.0), 500) * 0.3, 0.0, 2.1, 0.2, name="hall tone")
fx(thud(), T_WAR - 0.05, 0.0, 0.9, name="fist slams the table"); fx(clink(), T_WAR + 0.05, 0.2, 0.4); fx(G.whoa(r), T_WAR + 0.1, -0.3, 0.3, name="advisers flinch")
# ---- the hook: cannon, flight, kettle ----
sea(2.05, 6.6, 0.3); gulls(2.3, 6.5, 1.4, 0.25)
fx(boom_snd(2.0), HOOK_FIRE, 0.2, 0.85, name="cannon boom"); fx(whistle_fall(HOOK_HIT - HOOK_FIRE - 0.1, 1800, 700), HOOK_FIRE + 0.1, 0.0, 0.35, name="ball whistles in")
fx(bong(), HOOK_HIT, 0.0, 0.9, name="BONG: the soup kettle"); fx(G.splash_big(r), HOOK_HIT + 0.02, 0.0, 0.45, name="soup splash"); fx(plop(0.4), HOOK_HIT + 0.5, 0.2, 0.4)
fx(G.oof(r, "oof"), HOOK_HIT + 0.15, -0.2, 0.35, name="cook: oof")
# ---- the river and the boom ----
bed(G.breeze(7.0, r, 0.4), 6.6, 14.9, 0.25); sea(6.6, 14.9, 0.22); gulls(7.0, 14.6, 1.6, 0.22)
fx(G.rattle(0.8, r, 30, heavy=True), T_CLOSED - 0.3, 0.1, 0.45, name="chain rattles on the boom"); fx(thud(), T_CLOSED, 0.0, 0.5, name="CLOSED board thud")
fx(G.creak(1.0, r), 12.0, -0.2, 0.25)
# ---- palace: the map ----
bed(lp(colored(ns(5.2), r, -1.0), 500) * 0.3, 14.85, 20.0, 0.2); fx(paper(0.5), 17.6, 0.1, 0.35, name="map rustle"); fx(slide(0.8), 18.2, 0.1, 0.35, name="toy ship slides")
# ---- Le Louis sails; the Dolfijn fires ----
sea(20.0, 30.3, 0.3); bed(G.flag_flutter(4.7, r), 20.0, 24.7, 0.3, name="flag flutter"); gulls(20.2, 24.6, 1.3, 0.25)
for k in range(3): fx(G.creak(0.9, r), 20.6 + 1.4 * k, -0.3, 0.22, name="hull creaks" if k == 0 else None)
fx(G.creak(1.2, r), 25.0, 0.3, 0.3); fx(boom_snd(2.2), FIRE, 0.3, 0.9, name="warship's one shot")
fx(whistle_fall(HIT - FIRE - 0.15, 2000, 650), FIRE + 0.25, 0.0, 0.32, name="ball whistles")
fx(bong(), HIT, 0.0, 1.0, name="BONG: kettle smashed"); fx(G.splash_big(r), HIT + 0.02, 0.0, 0.5); fx(G.oof(r, "oof"), HIT + 0.2, 0.2, 0.4, name="cook yelps")
fx(clink(), HIT + 0.45, -0.2, 0.4); fx(plop(0.4), HIT + 0.7, 0.2, 0.35)
bed(G.flag_flutter(1.8, r), 30.3, 32.1, 0.35, name="white flag up"); fx(squeak(0.4, 900), 30.4, 0.0, 0.25); fx(squeak(0.4, 820), 30.85, 0.0, 0.22)
# ---- war ----
bed(lp(colored(ns(2.7), r, -1.0), 500) * 0.3, 32.15, 34.8, 0.2); fx(thud(), T_FURIOUS, 0.0, 0.5); fx(paper(0.5), T_DECLARED - 0.15, 0.2, 0.45, name="declaration")
t = 34.85
while t < 38.3: fx(G.column_stomp(r, 0.6)[0] if isinstance(G.column_stomp(r, 0.6), tuple) else G.column_stomp(r, 0.6), t, 0.0, 0.35); t += 60 / 132
cues.append("| sfx | marching boots | 34.9-38.3 s |")
fx(G.hurrah(r, 1.0, 1.05), T_ARMY + 0.2, 0.0, 0.25, name="Dutch army cheers")
bed(G.breeze(3.3, r, 0.4), 38.3, 41.2, 0.25); feet(38.5, 41.0, 2.0, 0.3)
# ---- no battle: birds, a snore ----
bed(G.breeze(3.2, r, 0.3) + G.bird_chirps(3.2, r, 0.5), 41.15, 44.3, 0.28, name="birds over the idle lines"); fx(snore(1.6), 42.3, 0.2, 0.3, name="soldier snores")
# ---- the treaty ----
bed(lp(colored(ns(3.0), r, -1.0), 500) * 0.3, 44.3, 47.2, 0.2); fx(quill(1.2), T_SIGNED - 0.05, 0.1, 0.45, name="quill scratch"); fx(paper(0.4), T_TREATY + 0.2, 0.0, 0.3)
sea(47.15, 48.7, 0.25); gulls(47.2, 48.6, 0.8, 0.22)
fx(scrape(1.0), 48.9, 0.2, 0.4, name="chest slides"); for_k = [fx(clink(), 49.4 + 0.18 * k, 0.1 * k, 0.35) for k in range(4)]; fx(register(), T_DROP, 0.2, 0.3, name="cha-ching")
# ---- night camps ----
bed(G.crickets(2.6, r), 51.0, 53.5, 0.3, name="crickets"); bed(crackle(2.6), 51.0, 53.5, 0.3, name="campfire")
# ---- mirror, envoys, gold, padlock ----
fx(ding(2400), T_FACE + 0.02, 0.2, 0.35, name="sparkle ding")
feet(56.1, 58.9, 2.4, 0.3, 0.05); fx(laughs and None or G.hurrah(r, 1.1, 1.1), T_WIN + 0.15, 0.0, 0.18)
for k in range(5): fx(clink(), 59.1 + 0.25 * k, 0.2 * (-1) ** k, 0.35, name="coins" if k == 0 else None)
laughs(T_MONEY + 0.2, 3, 0.2)
sea(61.0, 66.7, 0.25); fx(G.rattle(0.5, r, 30, heavy=True), T_SHUT - 0.3, 0.0, 0.35); fx(G.hammer_hit(r, 0.6), T_SHUT, 0.0, 0.55, name="padlock snaps shut")
# ---- finale ----
gulls(62.4, 66.4, 1.8, 0.18); fx(drip(), 63.8, 0.1, 0.3, name="soup drip"); fx(drip(), 65.1, 0.1, 0.3)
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
tail = np.ones(N); a = ns(65.6); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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






