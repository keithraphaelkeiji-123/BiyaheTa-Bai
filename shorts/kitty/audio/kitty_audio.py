# Sound for "Acoustic Kitty" (the CIA's spy cat, 1960s): a sneaky spy theme with walking pizzicato bass, surgery
# pings, a tiptoe for the cat that won't take orders, a money montage march with a READY fanfare, the mission tension
# cut dead by the taxi, a twist sting, the explanation pulse and a small sad button.
# Output: mix.wav (48 kHz stereo, 60.0 s), stems/, cues.md. Run: python3 -I swap_audio.py (from this folder)
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 1845
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1964)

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

# 0-5.3 the hook: snare roll, the spy theme; hit on 'spy'
for t, v in I.snare_roll(0.0, 0.7, 0.1, 0.45, r): note(I.snare(v, r, dur=0.12, buzz=True), t, 0.0)
spy(0.7, 4.7, 0.5, bpm=124)
stab(1.30, [38, 50, 53, 57], 0.5, "horn")
for j, m in enumerate([86, 89, 93]): note(I.glock(F(m), 0.45, r, dur=1.2), 2.02 + 0.08 * j, 0.1)
stab(4.71, [38, 45, 50, 53, 57], 0.95); note(I.cymbal(0.6, r, dur=1.4), 4.71, 0.2); note(I.timpani(F(38), 0.8, r, dur=1.2), 4.71)
sec("snare roll, spy theme; glock on 'millions'; hit on 'spy'", 0, 5.3)
# 5.3-11.7 the park: the sneaky theme; a sting on 'secret'; a question stab on 'cat?'
spy(5.4, 10.8, 0.45, bpm=118)
stab(8.79, [37, 44, 49], 0.45, "horn")
stab(10.91, [41, 47, 53, 59], 0.7, "horn"); note(I.cymbal(0.35, r, dur=1.0), 10.91, 0.2)
sec("sneaky spy theme; question stab on 'cat?'", 5.4, 11.7)
# 11.7-17.8 the surgery: a hushed pad; glock pings on each part
note(I.pad([F(38), F(45), F(50), F(53)], 6.0, 0.12, r, att=0.6, rel=0.5, warm=600), 11.75)
for k in range(12): note(I.pluck(F([50, 53, 57, 53][k % 4]), 0.24, r, dur=0.5, bright=0.4), 11.8 + 0.5 * k, 0.2)
for t0, ms in [(12.65, [86, 90]), (14.60, [81, 86]), (16.25, [89, 93, 98])]:
    for j, m in enumerate(ms): note(I.glock(F(m), 0.5, r, dur=1.4), t0 + 0.07 * j, 0.1)
sec("surgery pad; glock pings on mic / radio / antenna", 11.75, 17.8)
# 17.8-24.7 the cat that won't take orders: a tiptoe line; a wah on 'off'; operated again: a click and a bright stab
spy(17.85, 21.1, 0.34, bpm=104, base=3)
wah(21.25, 58, 0.5)
note(I.pad([F(41), F(48), F(53)], 2.2, 0.1, r, att=0.4, rel=0.4, warm=700), 22.0)
stab(23.68, [41, 53, 57, 60], 0.6, "horn")
sec("tiptoe; wah on 'wandered off'; stab on 'switch off'", 17.85, 24.7)
# 24.7-30.2 the money montage: a busy march building to the READY fanfare
oompah(24.75, 29.4, ["Dm", "A7", "Dm", "A7", "Gm", "Dm", "A7", "Dm"], 0.5, bpm=140, tune=[74, 76, 77, 79, 81, 79, 77, 76], lead="fife", snare=True)
stab(27.02, [38, 50, 53, 57], 0.7, "horn")
for dt, m, d in [(0, 62, 0.13), (0.13, 66, 0.13), (0.26, 69, 0.13), (0.39, 74, 0.9)]: note(I.brass(F(m - 12), d, 0.75, r, kind="horn"), 29.50 + dt, 0.1)
note(I.cymbal(0.6, r, dur=1.2), 29.89, 0.2)
sec("money montage march; READY fanfare", 24.75, 30.6)
# 30.2-38.75 the mission: the spy theme again, tension snare, cut dead by the taxi
spy(30.3, 34.1, 0.45, bpm=118)
note(I.pad([F(37), F(44), F(49), F(52)], 4.6, 0.12, r, att=0.8, rel=0.1, warm=500), 34.15)
for t, v in I.snare_roll(36.4, 38.7, 0.08, 0.5, r, rate=18): note(I.snare(v, r, dur=0.1, buzz=True), t, 0.0)
stab(38.75, [37, 43, 49, 55], 0.95); note(I.timpani(F(37), 0.9, r, dur=1.4), 38.75); note(I.cymbal(0.8, r, dur=1.6), 38.75, 0.2)
sec("mission theme; tension roll; cut by the taxi hit", 30.3, 39.6)
# 39.7-47.4 the twist: sting; a proud little horn line on 'remarkable'; a slam and a sad wah on 'not practical'
stab(40.45, [40, 46, 52, 58], 0.85); note(I.cymbal(0.6, r, dur=1.6), 40.45, 0.2)
note(I.pad([F(41), F(48), F(53), F(57)], 5.4, 0.1, r, att=0.6, rel=0.4, warm=700), 40.9)
for dt, m, d in [(0, 65, 0.2), (0.2, 69, 0.2), (0.4, 72, 0.7)]: note(I.brass(F(m - 12), d, 0.55, r, kind="horn"), 43.50 + dt, 0.1)
stab(46.10, [37, 44, 49], 0.9); note(I.timpani(F(37), 0.7, r, dur=1.0), 46.10)
wah(46.55, 58, 0.5)
sec("twist sting; proud horn on 'remarkable'; slam + wah on 'not practical'", 40.45, 47.5)
# 47.4-55.4 the explanation: low pulse; glock on 'sunk cost fallacy'; a stab on 'stop'
note(I.pad([F(38), F(45), F(50), F(53)], 8.0, 0.13, r, att=1.0, rel=0.5, warm=500), 47.4)
for k in range(10): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 47.5 + k * 0.8)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 51.50 + k * 0.08, 0.15 * (-1) ** k)
stab(54.82, [38, 44, 50], 0.6, "horn")
sec("explanation pulse; glock on 'sunk cost fallacy'; stab on 'stop'", 47.4, 55.4)
# 55.4-61.5 the end: a little march; stamp hit on 'cancelled'; a small sad button after 'report'
oompah(55.45, 57.6, ["Dm", "A7"], 0.42, bpm=120, tune=[74, 73, 74, 76, 77, 76, 74, 73], lead="musicbox")
stab(57.64, [38, 45, 50, 53], 0.85); note(I.timpani(F(38), 0.7, r, dur=1.0), 57.64)
for k, m in enumerate([74, 72, 70, 69]): note(I.musicbox(F(m), 0.4, r, dur=0.9), 58.2 + 0.45 * k, 0.1)
note(I.brass(F(38), 0.6, 0.5, r, kind="tuba"), 60.85, 0.0); note(I.pluck(F(62), 0.3, r, dur=0.6, bright=0.4), 60.85, 0.2)
sec("small march; hit on 'cancelled'; music-box descent; button", 55.45, 61.5)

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
WHIPS = [162, 300, 352, 530, 655, 740, 905, 1018, 1188, 1420, 1512, 1660]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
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
# the hook: lab room tone, beeps, a meow on 'cat', pops on labels, money rustle
bed(lp(colored(ns(5.4), r, -1.2), 400) * 0.4, 0.0, 5.4, 0.3, name="lab room tone")
for k in range(6): fx(beep(1200 + 300 * (k % 3)), 0.3 + 0.8 * k, 0.3, 0.12)
fx(pop_snd(), 0.43, 0.0, 0.35); fx(pop_snd(), 1.30, 0.2, 0.3)
for k in range(3): fx(paper(0.25), 2.02 + 0.15 * k, -0.4, 0.4)
cues.append("| sfx | money rustle | 2.02 s |")
fx(meow(0.55, 560, 1.3), 3.85, 0.1, 0.5, name="meow")
fx(stamp(), 4.71, 0.0, 0.5)
# the park: birds, breeze, distant traffic, a whisper, paws
bed(G.bird_chirps(6.5, r, 0.4) + G.breeze(6.5, r, 0.3), 5.3, 11.7, 0.22, name="park birds + breeze")
traffic(5.3, 11.7, 0.15, 1.6)
murmur(8.6, 10.2, 0.08, 2)
paws(10.0, 11.7, 4.0, 0.2); cues.append("| sfx | paws | 10.0-11.7 s |")
fx(meow(0.4, 620, 1.15), 10.95, 0.2, 0.3)
# the surgery: room tone, clinks of tools, a sparky zap per part
bed(lp(colored(ns(13.2), r, -1.2), 400) * 0.4, 11.7, 24.7, 0.3, name="lab room tone")
for k in range(8): fx(G.clink(r, f0=float(r.uniform(2000, 4000)), dur=0.25, bright=1.1), 11.9 + 0.55 * k, float(r.uniform(-0.3, 0.3)), 0.25)
for t in (12.65, 14.60, 16.25): fx(hp(colored(ns(0.2), r, 0.3), 2500) * np.exp(-np.arange(ns(0.2)) / SR / 0.05) * 0.6, t, 0.0, 0.4)
cues.append("| sfx | tool clinks + zaps | 11.9-16.3 s |")
# the orders: a pointing 'tsk', paws to the bowl, a hungry meow; operated again: the switch click
fx(G.whoa(r), 18.74, -0.2, 0.2)
paws(20.4, 21.6, 5.0, 0.25)
fx(meow(0.7, 480, 1.35), 20.45, 0.3, 0.5, name="hungry meow")
fx(clack(), 23.68, 0.1, 0.6, name="switch click")
# the montage: money thuds, calendar flips, register ding, READY
for k in range(9): fx(thud() * 0.5, 25.0 + 0.31 * k, -0.4, 0.3)
for k in range(5): fx(paper(0.2), 24.9 + 0.45 * k, 0.4, 0.4)
cues.append("| sfx | money thuds + calendar flips | 24.9-27.8 s |")
fx(register(), 27.02, 0.0, 0.5, name="cash register")
fx(meow(0.5, 600, 1.2), 29.6, 0.1, 0.35)
# the mission: park again, the van door slides, paws, the taxi comes, honk, screech, BONK
bed(G.bird_chirps(9.6, r, 0.3) + G.breeze(9.6, r, 0.3), 30.2, 39.8, 0.2, name="park birds")
traffic(30.2, 36.0, 0.15, 1.8)
fx(slide(0.6), 30.4, -0.2, 0.5, name="van door slides")
fx(thud() * 0.3, 30.95, -0.2, 0.3)
paws(36.45, 38.7, 4.5, 0.2)
bed(pan(engine(2.4, 50, 64) * 1.2, -0.6), 36.4, 38.8, 0.45, name="taxi approaches")
fx(horn(0.3, 440), 38.26, -0.3, 0.6, name="HONK"); fx(horn(0.4, 390), 38.42, -0.2, 0.5)
fx(screech(0.4), 38.4, -0.1, 0.5)
fx(thud(), 38.75, 0.0, 0.9, name="BONK"); fx(boing(), 38.78, 0.1, 0.45)
for k in range(3): fx(ding(2200 + 300 * k), 39.1 + 0.15 * k, -0.3 + 0.3 * k, 0.2)
for k in range(2): fx(G.oof(r, "oof"), 39.0 + 0.1 * k, 0.3 - 0.3 * k, 0.15)
# the twist: office clock, paper, the stamp slam
bed(lp(colored(ns(7.8), r, -1.2), 400) * 0.35, 39.7, 47.5, 0.25, name="office room tone")
for k in range(int(7.6 * 2)): fx(tick(k % 2 == 0), 39.8 + 0.5 * k, 0.3, 0.2)
fx(paper(0.4), 41.0, 0.0, 0.5, name="report slides")
fx(stamp(), 41.15, 0.0, 0.5)
fx(pop_snd(), 43.50, 0.0, 0.3)
fx(stamp(), 46.10, 0.0, 0.9, name="NOT PRACTICAL stamp")
# the explanation: night room hum, the crate scraping, money thuds stacking
bed(lp(colored(ns(8.1), r, -1.2), 300) * 0.5, 47.4, 55.5, 0.4, name="night room hum")
fx(scrape(2.6), 47.2, 0.2, 0.4, name="crate scrape")
for k in range(10): fx(thud() * 0.45, 50.45 + 0.43 * k, -0.2, 0.25)
cues.append("| sfx | money stacking | 50.4-54.3 s |")
fx(pop_snd(), 51.50, 0.0, 0.3); fx(pop_snd(), 53.30, 0.0, 0.3); fx(pop_snd(), 54.04, 0.0, 0.3)
# the end: office, stamp CANCELLED, a pop for the zero, a tiny last meow
bed(lp(colored(ns(6.0), r, -1.2), 400) * 0.35, 55.4, 61.4, 0.25, name="office room tone")
for k in range(int(5.5 * 2)): fx(tick(k % 2 == 0), 55.5 + 0.5 * k, 0.3, 0.18)
fx(stamp(), 57.64, 0.0, 0.9, name="CANCELLED stamp")
fx(pop_snd(), 59.53, 0.0, 0.35)
fx(meow(0.6, 440, 1.1, 0.8), 60.95, 0.2, 0.22, name="last little meow")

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
tail = np.ones(N); a = ns(61.0); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
