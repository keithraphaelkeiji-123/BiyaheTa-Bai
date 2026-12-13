# Sound for "The Exploding Whale": a snare hook and a stab on dynamite, a lazy beach stroll, a cheerful oompah for the plan,
# a sneaky build to silence, the BOOM, a frantic minor oompah through the blubber storm, a night pad, a banjo, a fanfare for the park.
# Output: mix.wav, stems/, cues.md. Run: python3 -I whale_audio.py
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 1880
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1970)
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



T_WHALE, T_HALF, T_DYN, T_SEE, T_SPERM, T_FLOR, T_EIGHT, T_STINK = 2.56, 3.12, 4.44, 5.54, 6.82, 8.96, 9.78, 11.73
T_JOB, T_HWY, T_THORN, T_PLAN, T_BOULDER, T_ROAD = 12.64, 13.62, 15.84, 16.57, 17.91, 18.65
T_BLOW, T_TINY, T_GULLS, T_NOV, T_PACKED, T_CROWD, T_DUNES = 19.38, 20.4, 21.93, 23.7, 24.89, 26.47, 27.84
T_TV, T_ROLL, T_THEN, T_BOOM, T_UP, T_DOWN, T_ALL = 28.62, 29.78, 30.77, 31.11, 32.46, 33.86, 34.03
T_CHUNKS, T_SNOW, T_PIECE, T_CRUSH, T_LOT, T_PAY = 35.16, 37.5, 38.57, 38.77, 40.24, 41.61
T_MOST, T_STILL, T_HOW, T_LAW, T_CONS, T_FIX, T_BIGGER = 42.77, 43.7, 45.57, 47.78, 48.86, 49.97, 51.5
T_TODAY, T_BURIES, T_FIFTY, T_VOTE, T_PARK, T_WINNER, T_EXPL, T_END = 52.54, 53.65, 55.62, 57.15, 58.08, 58.92, 59.52, 60.96

# 0-5.0 hook: a snare roll over low brass; a big stab + timpani on 'dynamite'
for tt, vv in I.snare_roll(0.05, 4.3, 0.1, 0.45, r, rate=20.0): note(I.snare(vv, r, dur=0.12, tune=1.0, snappy=0.7), tt, -0.05)
for k, m in enumerate([41, 41, 44, 40, 41]): note(I.brass(F(m), 0.45, 0.45, r, kind="tuba"), 0.05 + 0.85 * k, -0.1)
stab(T_DYN, [41, 48, 53, 56], 0.8, "horn"); note(I.timpani(F(41), 0.9, r, dur=1.2), T_DYN); note(I.cymbal(0.4, r, dur=1.2), T_DYN, 0.2)
sec("snare roll; horn stab on 'dynamite'", 0, 5.0)
# 5.0-12.5 the beach: a lazy tuba stroll; a wah on 'stink'
lazy(5.3, 11.6, 0.42); wah(T_STINK, 58, 0.5)
sec("lazy beach stroll; wah on 'stink'", 5.3, 12.6)
# 12.6-23.5 the Highway Division and the plan: a cheerful oompah with fife; a stab on 'boulder'
oompah(12.65, 17.85, ["F", "C7", "F", "C7"], 0.4, bpm=120, tune=[72, 69, 65, 69, 72, 74, 72, 69], lead="fife")
stab(T_BOULDER + 0.3, [41, 53, 57, 60], 0.6)
oompah(18.7, 23.5, ["F", "C7", "Bb", "F"], 0.42, bpm=124, tune=[72, 74, 76, 77, 76, 74, 72, 69], lead="fife", snare=True)
note(I.glock(F(84), 0.45, r, dur=1.0), T_TINY, 0.15)
sec("cheerful oompah for the plan", 12.65, 23.5)
# 23.5-30.7 the setup: the sneaky pizz, then a snare roll swells to 'Then...'
spy(23.6, 28.5, 0.42, bpm=116)
for tt, vv in I.snare_roll(28.5, T_THEN - 0.05, 0.15, 0.7, r, rate=24.0): note(I.snare(vv, r, dur=0.12, tune=1.0, snappy=0.7), tt, -0.05)
note(I.pad([F(38), F(45), F(50)], T_THEN - 28.5, 0.1, r, att=1.5, rel=0.1, warm=700), 28.5)
sec("sneaky pizz; snare swell into silence on 'Then...'", 23.6, 30.77)
# 31.1 BOOM: a huge stab and timpani; then a frantic minor oompah while the blubber falls
stab(T_BOOM, [38, 45, 50, 53, 57], 0.95, "horn"); note(I.timpani(F(38), 1.0, r, dur=1.6), T_BOOM); note(I.cymbal(0.7, r, dur=2.0), T_BOOM, 0.0)
oompah(T_DOWN - 0.1, 42.6, ["Dm", "A7", "Dm", "A7"], 0.45, bpm=150, tune=[62, 65, 69, 65, 62, 61, 62, 57], lead="horn", snare=True)
stab(T_CRUSH + 0.1, [37, 44, 49], 0.7)
sec("BOOM stab; frantic minor oompah through the blubber storm", 31.1, 42.6)
# 42.7-45.5 'Still lying on the beach': a deadpan wah
wah(T_STILL + 0.3, 58, 0.55)
sec("deadpan wah on 'still'", 42.7, 45.5)
# 45.5-52.5 night: a low pad, slow plucks; a stab on 'bigger'
note(I.pad([F(38), F(45), F(50), F(53)], 6.9, 0.12, r, att=0.5, rel=0.8, warm=600), 45.55)
for k in range(15): note(I.pluck(F([50, 57, 53, 57][k % 4]), 0.3, r, dur=0.2, bright=0.5), 45.6 + 0.45 * k, 0.2 * (-1) ** k)
stab(T_BIGGER, [38, 45, 50, 53], 0.55)
sec("night pad + plucks for the lesson", 45.55, 52.5)
# 52.5-55.5 today: a banjo for the bulldozer
banjo(52.55, 55.5, ["F", "C7"], 0.42, bpm=150)
sec("banjo for the bulldozer", 52.55, 55.5)
# 55.5-62.6 the vote and the park: a happy oompah, a fanfare on 'Exploding Whale Memorial Park', a twinkle on the wink
oompah(55.6, 59.4, ["F", "C7", "F", "C7"], 0.38, bpm=120, tune=[72, 69, 65, 69, 72, 74, 72, 69], lead="musicbox")
for k, m in enumerate([65, 69, 72, 77]): note(I.brass(F(m - 12), 0.2 if k < 3 else 1.0, 0.6, r, kind="horn"), T_EXPL + 0.12 * k, 0.1)
note(I.pad([F(41), F(48), F(53)], 3.0, 0.1, r, att=0.3, rel=1.0, warm=600), T_EXPL + 0.4)
for k, m in enumerate([84, 88, 91]): note(I.glock(F(m), 0.45, r, dur=1.2), T_END + 0.4 + 0.08 * k, 0.15 * (-1) ** k)
sec("fanfare for the park; twinkle on the wink", 55.6, 62.6)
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
WHIPS = [87, 162, 370, 527, 580, 700, 790, 855, 905, 933, 995, 1050, 1150, 1278, 1358, 1575, 1658, 1760]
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
# ---- the hook on the beach ----
surf(0.0, 12.6, 0.35); bed(G.breeze(12.6, r, 0.5), 0.0, 12.6, 0.25, name="sea wind"); gulls(0.3, 12.6, 1.6, 0.3)
fx(thud(), 1.2, -0.3, 0.5, name="crate set down"); fx(thud(), T_DYN - 0.4, 0.2, 0.45)
fx(slide(0.5), T_DYN - 0.2, 0.1, 0.5, name="dynamite stick slides in")
bed(buzz(4.0), 8.5, 12.6, 0.35, name="flies over the stink"); feet(5.6, 9.3, 2.0, 0.25, 0.1)
fx(cough(), T_STINK + 0.1, -0.3, 0.45, name="coughs"); fx(cough(), T_STINK + 0.4, 0.3, 0.4); murmur(9.5, 12.5, 0.15, 4)
# ---- the Highway Division office ----
bed(lp(colored(ns(5.3), r, -1.0), 600) * 0.3, 12.35, 17.6, 0.25, name="room tone")
fx(ring(1.0), 12.7, 0.3, 0.6, name="phone ring"); fx(clack(), T_HWY - 0.1, 0.2, 0.4, name="phone pickup")
fx(pop_snd(), T_PLAN, 0.0, 0.4, name="idea pop"); fx(G.creak(0.4, r), T_PLAN - 0.1, -0.2, 0.35, name="chair creak")
# ---- the boulder in the road ----
bed(G.breeze(1.8, r, 0.4) + G.bird_chirps(1.8, r, 0.2), 17.55, 19.3, 0.3)
fx(clack(), T_BOULDER + 0.25, -0.4, 0.4, name="plunger"); fx(boom_snd(1.6), T_BOULDER + 0.3, 0.0, 0.7, name="boulder boom")
for k in range(6): fx(thud(), T_BOULDER + 0.9 + 0.12 * k, float(r.uniform(-0.6, 0.6)), 0.25)
# ---- the beach again: gulls land, the crew carries crates in ----
surf(19.3, 31.0, 0.35); bed(G.breeze(11.7, r, 0.5), 19.3, 31.0, 0.25); gulls(19.4, 31.0, 1.4, 0.3)
flaps(T_GULLS - 0.6, T_GULLS + 0.8, 0.12, 0.3, -0.2); for_k = [fx(gull(1500, 0.6), T_GULLS + 0.9 + 0.35 * k, -0.3 + 0.2 * k, 0.4) for k in range(3)]
feet(23.3, 26.3, 3.0, 0.3, 0.05); fx(G.creak(0.6, r), 24.0, 0.2, 0.3, name="crates creak")
for k in range(3): fx(thud(), T_PACKED + 0.3 * k, 0.1, 0.45, name="crates packed" if k == 0 else None)
murmur(26.3, 31.0, 0.3, 7); fx(engine(1.6, 120.0, 120.0, 0.25), T_TV, 0.3, 0.25, name="TV camera whirr")
# ---- 'Then...' silence, BOOM ----
fx(G.creak(0.35, r, 300, 200), T_THEN + 0.1, 0.0, 0.4, name="plunger squeak")
fx(mega_boom(), T_BOOM, 0.0, 1.0, name="THE BOOM"); fx(boom_snd(2.0), T_BOOM + 0.25, -0.3, 0.6); fx(boom_snd(2.0), T_BOOM + 0.25, 0.3, 0.6)
fx(G.whoosh(1.2, r, 0.5, 300, 2400), T_UP - 0.2, 0.0, 0.6, name="whale goes up")
# ---- it comes down: whistles, splats, screams ----
surf(33.0, 45.5, 0.3); bed(G.breeze(12.5, r, 0.5), 33.0, 45.5, 0.2)
for k in range(6): fx(whistle_fall(0.8, 1900 - 120 * k, 600), T_DOWN - 0.8 + 0.25 * k, float(r.uniform(-0.6, 0.6)), 0.3, name="falling chunks" if k == 0 else None)
splats(T_ALL, 38.4, 0.18, 0.45); scream(T_ALL + 0.1, 6, 0.3); murmur(34.0, 38.4, 0.3, 8)
feet(35.0, 38.3, 6.0, 0.3, 0.1)
fx(whistle_fall(1.0, 1500, 400), T_CRUSH - 1.0, 0.0, 0.4); fx(crunch(), T_CRUSH + 0.1, 0.0, 0.9, name="car crushed")
fx(thud(), T_CRUSH + 0.1, 0.0, 1.0); fx(glass(), T_CRUSH + 0.15, 0.2, 0.6); fx(horn(0.6, 380), T_CRUSH + 0.5, 0.0, 0.3, name="car horn bleats")
fx(register(), T_PAY + 0.1, 0.0, 0.5, name="cash register")
for k in range(3): fx(G.oof(r, "oof"), T_ALL + 0.6 + 0.5 * k, -0.3 + 0.3 * k, 0.3)
# ---- most of the whale still there ----
gulls(42.8, 45.5, 0.9, 0.35); fx(screech(0.4), T_STILL + 0.2, 0.0, 0.25, name="record stop")
# ---- night: the lesson ----
bed(G.crickets(7.0, r), 45.5, 52.5, 0.25, name="crickets")
t = 45.6
while t < 52.4: fx(tick(int((t - 45.6) * 2) % 2), t, 0.4, 0.15); t += 0.5
fx(boom_snd(1.2), T_BIGGER + 0.05, 0.0, 0.3)
# ---- today: the bulldozer ----
surf(52.5, 55.3, 0.3); fx(engine(2.9, 42.0, 50.0, 1.0), 52.5, 0.0, 0.5, name="bulldozer"); fx(scrape(2.0), T_BURIES, 0.0, 0.4, name="sand pushed")
gulls(52.6, 55.3, 1.0, 0.25)
# ---- the vote ----
bed(lp(colored(ns(3.4), r, -1.0), 600) * 0.3, 55.3, 58.7, 0.25); murmur(55.4, 58.6, 0.2, 5)
fx(paper(0.3), T_VOTE - 0.1, 0.1, 0.5, name="ballot dropped"); fx(clack(), T_VOTE + 0.2, 0.1, 0.4)
# ---- the park ----
bed(G.breeze(4.0, r, 0.3) + G.bird_chirps(4.0, r, 0.2), 58.6, 62.6, 0.3, name="park evening")
fx(G.applause(3.0, r, 24), T_EXPL - 0.1, 0.0, 0.4, name="cheer"); laughs(T_EXPL + 0.3, 4, 0.25)
flaps(T_EXPL - 0.2, T_EXPL + 0.7, 0.12, 0.25, 0.3); fx(gull(1600, 0.6), T_EXPL + 0.9, 0.2, 0.45, name="gull lands")
fx(ding(2400), T_END + 0.45, 0.0, 0.35, name="wink twinkle")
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
tail = np.ones(N); a = ns(61.6); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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






