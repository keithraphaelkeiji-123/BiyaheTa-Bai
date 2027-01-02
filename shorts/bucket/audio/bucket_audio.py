# Sound for "The War of the Bucket" (1325): a fife-and-drum march in D minor, a grumpy oompah for the feuding neighbours,
# a huge march for thirty thousand and a tiny one for seven thousand, a scrappy battle and a comic chase, a sneaky line
# for the theft, a twist sting and a curious line for the historians, a tender tune for the poet, the explanation pulse,
# and a cheerful town-square oompah to finish.
# Output: mix.wav (48 kHz stereo, 65.0 s), stems/, cues.md. Run: python3 -I bucket_audio.py (from this folder)
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 1950
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1325)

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
LAZY = [62, 0, 65, 0, 64, 62, 0, 0, 60, 0, 62, 0, 57, 0, 0, 0]
def lazy(t0, t1, vel=0.42):
    B = 60 / 88; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[["Dm", "Dm", "A7", "A7", "Gm", "Dm", "A7", "Dm"][(k // 4) % 8]]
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

# 0-5.6 the hook: snare roll into a fife-and-drum march in D minor; stab on 'war'; a deflating wah on 'bucket'
for t, v in I.snare_roll(0.0, 0.9, 0.1, 0.55, r): note(I.snare(v, r, dur=0.12, buzz=True), t, 0.0)
oompah(0.9, 4.5, ["Dm", "A7", "Dm", "A7"], 0.5, bpm=120, tune=[74, 74, 77, 74, 72, 69, 70, 69], lead="fife", snare=True)
stab(2.7, [38, 45, 50, 53], 0.9); note(I.cymbal(0.6, r, dur=1.2), 2.7, 0.2); note(I.timpani(F(38), 0.8, r, dur=1.2), 2.7)
wah(4.6, 58, 0.55); [note(I.glock(F(m), 0.4, r, dur=1.0), 4.76 + 0.07 * j, 0.1) for j, m in enumerate([84, 79])]
sec("fife-and-drum march; stab on 'war'; wah on 'bucket'", 0, 5.6)
# 5.6-12.1 the feuding neighbours: a grumpy tuba oompah; stab on 'hated'; bell for the Pope, horn call for the Emperor
oompah(5.65, 9.0, ["Dm", "A7", "Dm", "A7", "Gm", "Dm", "A7", "Dm"], 0.44, bpm=108, tune=[62, 0, 65, 0, 64, 0, 61, 0], lead="horn")
stab(7.79, [37, 43, 49], 0.75, "horn")
for j, m in enumerate([81, 86, 89]): note(I.glock(F(m), 0.4, r, dur=1.4), 9.94 + 0.08 * j, -0.2)
oompah(9.4, 11.2, ["Dm", "A7"], 0.36, bpm=108)
for dt, m, d in [(0, 62, 0.15), (0.15, 66, 0.15), (0.3, 69, 0.9)]: note(I.brass(F(m - 12), d, 0.62, r, kind="horn"), 11.34 + dt, 0.2)
sec("grumpy oompah; stab on 'hated'; bell on 'Pope', horn call on 'Emperor'", 5.65, 12.1)
# 12.1-17.8 the armies: a huge march for thirty thousand (timpani, horns), then a tiny music-box march for seven thousand
oompah(12.15, 15.1, ["Dm", "A7", "Dm", "A7"], 0.6, bpm=120, tune=[62, 62, 65, 62, 69, 69, 67, 65], lead="horn", snare=True)
for k in range(6): note(I.timpani(F(38), 0.5, r, dur=0.6), 12.15 + k * 0.5)
stab(14.17, [38, 45, 50, 57], 0.95); note(I.cymbal(0.7, r, dur=1.4), 14.17, 0.2)
for k, m in enumerate([74, 0, 77, 0, 76, 74, 0, 72, 69, 0, 70, 69, 67, 0, 69, 0]):
    if m: note(I.musicbox(F(m + 12), 0.32, r, dur=0.4), 15.25 + k * 0.16, 0.15)
note(I.brass(F(38), 0.5, 0.5, r, kind="tuba", fall=-3.0), 16.67, 0.0)
sec("huge march; hit on '30,000'; tiny music-box march for '7,000'", 12.15, 17.8)
# 17.8-23.7 the battle: snare roll, scrappy fast march; fanfare on 'won'; a comic chase as Bologna runs
for t, v in I.snare_roll(17.7, 18.2, 0.2, 0.6, r): note(I.snare(v, r, dur=0.12, buzz=True), t, 0.0)
oompah(18.2, 20.2, ["Dm", "A7"], 0.5, bpm=160, tune=[74, 77, 81, 77, 74, 77, 73, 76], lead="fife", snare=True)
for dt, m, d in [(0, 62, 0.13), (0.13, 66, 0.13), (0.26, 69, 0.13), (0.39, 74, 0.9)]: note(I.brass(F(m - 12), d, 0.7, r, kind="horn"), 20.32 + dt, 0.1)
note(I.cymbal(0.6, r, dur=1.2), 20.71, 0.2)
banjo(21.0, 23.6, ["D", "A", "D", "A"], 0.42, bpm=190)
for k in range(8): note(I.fife(F([86, 84, 83, 81, 79, 78, 76, 74][k]), 0.12, 0.3, r), 21.07 + 0.15 * k, 0.2)
sec("snare roll; scrappy battle march; fanfare on 'won'; comic chase", 17.7, 23.7)
# 23.7-33.0 the chase to the walls and the theft: a sneaky line; stab on 'walls'; glock on 'grabbed'; horn 'no'
spy(23.75, 32.0, 0.42, bpm=124, base=0)
stab(25.88, [38, 44, 50], 0.8); note(I.timpani(F(38), 0.7, r, dur=1.0), 25.88)
for j, m in enumerate([86, 91]): note(I.glock(F(m), 0.45, r, dur=1.2), 27.6 + 0.08 * j, 0.1)
for j, m in enumerate([77, 81, 84]): note(I.glock(F(m), 0.35, r, dur=1.0), 28.61 + 0.08 * j, -0.1)
note(I.brass(F(45), 0.35, 0.7, r, kind="horn"), 32.16, 0.0); note(I.brass(F(38), 0.6, 0.7, r, kind="tuba"), 32.5, 0.0)
sec("sneaky line; stab on 'walls'; glock on 'grabbed'; horn 'no'", 23.75, 33.0)
# 33.0-42.6 the twist: a cymbal-and-brass sting; a curious line for the legend and the historians; hit on 'not before'
stab(33.82, [37, 43, 49, 55], 0.85); note(I.cymbal(0.7, r, dur=1.6), 33.82, 0.2)
spy(34.4, 41.5, 0.36, bpm=112, base=-2)
for j, m in enumerate([74, 79, 83]): note(I.glock(F(m), 0.4, r, dur=1.2), 40.61 + 0.08 * j, 0.15)
stab(41.69, [38, 45, 50], 0.85, "horn"); note(I.timpani(F(38), 0.7, r, dur=1.2), 41.69)
sec("twist sting; curious line; glock on 'after'; hit on 'not before'", 33.82, 42.6)
# 42.7-48.3 the poet: a tender tune; glock on the title; a little fanfare on 'stuck'
lazy(42.7, 47.5, 0.38)
for j, m in enumerate([81, 84, 88]): note(I.glock(F(m), 0.45, r, dur=1.4), 45.51 + 0.08 * j, 0.1)
for dt, m, d in [(0, 62, 0.15), (0.15, 65, 0.15), (0.3, 69, 0.8)]: note(I.brass(F(m - 12), d, 0.6, r, kind="horn"), 47.67 + dt, 0.1)
sec("tender tune for the poet; glock on the title; fanfare on 'stuck'", 42.7, 48.3)
# 48.4-58.0 the explanation: low pulse; glock sting on 'symbolic value'; hit on 'everything'
note(I.pad([F(38), F(45), F(50), F(53)], 9.5, 0.13, r, att=1.0, rel=0.5, warm=500), 48.4)
for k in range(11): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 48.6 + k * 0.84)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 52.73 + k * 0.08, 0.15 * (-1) ** k)
note(I.brass(F(38), 0.6, 0.5, r, kind="tuba", fall=-3.0), 55.11, 0.0)
stab(56.91, [38, 45, 50, 57], 0.85, "horn"); note(I.cymbal(0.6, r, dur=1.2), 56.91, 0.2)
sec("explanation pulse; sting on 'symbolic value'; tuba drop on 'nothing'; hit on 'everything'", 48.4, 58.0)
# 58.0-65 Modena today: a cheerful town-square oompah; button on 'home'
oompah(58.05, 63.4, ["D", "A7", "D", "A7", "G7", "D", "A7", "D"], 0.48, bpm=132, tune=[74, 78, 81, 78, 76, 74, 73, 69], lead="fife", snare=True)
for dt, m, d in [(0, 62, 0.15), (0.15, 66, 0.15), (0.3, 69, 0.15), (0.45, 74, 1.4)]: note(I.brass(F(m - 12), d, 0.62, r, kind="horn"), 63.45 + dt, 0.1)
note(I.cymbal(0.6, r, dur=1.6), 63.9, 0.2); note(I.timpani(F(38), 0.7, r, dur=1.4), 63.9)
sec("cheerful town-square oompah; button on 'home'", 58.05, 65.0)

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
WHIPS = [95, 165, 268, 365, 455, 535, 625, 712, 800, 905, 990, 1140, 1275, 1450, 1550, 1738]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
def clang():
    return sum(G.clink(r, f0=float(r.uniform(900, 2600)), dur=0.35, bright=1.2) for _ in range(3)) * 0.8
# the field: birds and breeze; armour jingle; the war hit; a pop on the bucket
bed(G.bird_chirps(12.0, r, 0.35) + G.breeze(12.0, r, 0.3), 0.0, 12.0, 0.22, name="field birds + breeze")
for k in range(10): fx(G.clink(r), 0.5 + 0.2 * k, float(r.uniform(-0.5, 0.5)), 0.12)
fx(stamp(), 2.7, 0.0, 0.7, name="war hit"); fx(pop_snd(), 4.76, 0.0, 0.4)
fx(pop_snd(), 6.0, 0.3, 0.35); fx(pop_snd(), 6.59, -0.3, 0.35); fx(growl_snd(0.6), 7.79, 0.0, 0.35, name="grumble on 'hated'")
fx(bell(), 9.94, -0.3, 0.3)
# the armies: thousands of boots, then a few nervous ones
bed(G.breeze(5.8, r, 0.3), 12.0, 17.8, 0.2)
for k in range(6):
    x, pre = G.column_stomp(r, 1.0, k % 2, boots=40); fx(x, 12.15 + 0.5 * k - pre, 0.0, 0.7)
cues.append("| sfx | army boots | 12.15-15.0 s |")
fx(stamp(), 14.17, 0.0, 0.6)
for k in range(4): fx(G.stroll_step(r, 0.4), 15.4 + 0.4 * k, 0.2, 0.3)
fx(G.oof(r, "oof", base=180), 16.9, 0.0, 0.2)
# the battle: clangs and bonks, a cheer on 'won', running feet and yelps
bed(G.breeze(6.0, r, 0.3), 17.8, 23.7, 0.2)
for t in (18.2, 18.55, 19.1, 19.5): fx(clang(), t, float(r.uniform(-0.4, 0.4)), 0.5)
fx(G.hammer_hit(r, 0.8), 18.8, 0.0, 0.6, name="BONK")
for k in range(6): fx(G.hurrah(r, 1.0 + 0.08 * k, 1.05), 20.35 + 0.06 * k, -0.4 + 0.15 * k, 0.24)
cues.append("| sfx | cheer on 'won' | 20.35 s |")
feet(20.9, 23.6, 9.0, 0.3, 0.05)
for k in range(4): fx(G.whoa(r), 21.2 + 0.4 * k, -0.4 + 0.25 * k, 0.2)
# the walls: charging feet, gasps from the battlements, the rope creak, the bucket clank
bed(G.breeze(9.3, r, 0.3) + G.bird_chirps(9.3, r, 0.2), 23.7, 33.0, 0.2, name="walls breeze")
feet(23.8, 25.9, 7.0, 0.3, 0.04)
for k in range(3): fx(G.whoa(r), 25.9 + 0.08 * k, -0.3 + 0.3 * k, 0.22)
fx(G.creak(0.6, r, 120, 200), 27.0, 0.0, 0.35, name="rope creak")
fx(clack(), 27.6, 0.0, 0.6, name="bucket grab"); fx(G.clink(r, f0=1400), 27.62, 0.0, 0.3)
for k in range(3): fx(drip(), 28.2 + 0.3 * k, 0.0, 0.3)
fx(pop_snd(), 30.6, -0.2, 0.3); fx(pop_snd(), 32.16, 0.2, 0.4)
# the study: room tone, page turns, a quill, the candle
bed(lp(colored(ns(15.5), r, -1.2), 400) * 0.4, 33.0, 48.4, 0.3, name="study room tone")
fx(stamp(), 33.82, 0.0, 0.4)
for t in (34.6, 38.9, 40.6): fx(paper(0.4), t, 0.2, 0.5)
cues.append("| sfx | page turns | 34.6, 38.9, 40.6 s |")
for k in range(10): fx(paper(0.12), 43.6 + 0.22 * k, -0.1, 0.25)
cues.append("| sfx | quill scratching | 43.6-45.8 s |")
fx(paper(0.5), 45.4, 0.0, 0.5, name="scroll unroll")
# the explanation: fog wind
bed(lp(colored(ns(9.7), r, -1.2), 300) * 0.6, 48.3, 58.0, 0.5, name="fog wind")
fx(pop_snd(), 50.37, 0.0, 0.3); fx(pop_snd(), 55.11, 0.0, 0.35)
for k in range(3): fx(pop_snd(), 56.2 + 0.3 * k, -0.2 + 0.2 * k, 0.3)
# Modena today: piazza murmur, a church bell, laughs
murmur(58.0, 65.0, 0.13, 6)
fx(bell(), 58.25, 0.3, 0.3, name="town bell"); fx(bell(), 59.4, 0.3, 0.2)
laughs(62.0, 4, 0.14)
fx(G.oof(r, "oof"), 63.45, 0.1, 0.25)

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
tail = np.ones(N); a = ns(64.2); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
