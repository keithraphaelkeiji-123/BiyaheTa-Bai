# Sound for "Operation Paul Bunyan" (1976): a sneaky spy theme, a hushed morgue pad, a cheeky music-box march for the
# pocket litter, the deep swell of the submarine night, a landing fanfare, a twist sting, the explanation pulse and a
# music-box farewell at the grave. Output: mix.wav, stems/, cues.md. Run: python3 -I bunyan_audio.py
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 1815
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1976)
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



# 0-6.8 hook: a big military snare and horn build; hit on 'one tree'
for t, v in I.snare_roll(0.0, 1.2, 0.1, 0.5, r): note(I.snare(v, r, dur=0.12, buzz=True), t, 0.0)
oompah(1.2, 5.8, ["Bb", "F", "Bb", "F"], 0.55, bpm=120, tune=[70, 74, 77, 74, 79, 77, 74, 70], lead="horn", snare=True)
stab(5.99, [46, 53, 58, 62], 0.9); note(I.timpani(F(46), 0.9, r, dur=1.4), 5.99); note(I.cymbal(0.6, r, dur=1.4), 5.99, 0.2)
sec("snare roll, brassy march; hit on 'one tree'", 0, 6.8)
# 6.8-13.7 the border zone: an uneasy pad and pluck
note(I.pad([F(38), F(45), F(50), F(53)], 6.9, 0.12, r, att=0.8, rel=0.5, warm=600), 6.8)
for k in range(12): note(I.pluck(F([50, 53, 57, 53][k % 4]), 0.24, r, dur=0.5, bright=0.4), 6.9 + 0.55 * k, 0.2)
sec("uneasy border pad", 6.8, 13.7)
# 13.7-21.7 the crew, the order, the fight: tension rising, a hit, then silence on 'killed'
spy(13.8, 17.6, 0.42, bpm=110)
stab(17.68, [41, 47, 53], 0.6, "horn")
for t, v in I.snare_roll(18.3, 20.4, 0.12, 0.6, r, rate=18): note(I.snare(v, r, dur=0.1, buzz=True), t, 0.0)
note(I.timpani(F(36), 0.8, r, dur=1.8), 20.5)
sec("spy line; stab on 'stop'; roll into a low boom; silence on 'killed'", 13.8, 21.7)
# 21.7-24.3 three days later: a lone horn
for dt, m, d in [(0, 58, 0.6), (0.6, 62, 0.6), (1.2, 65, 1.2)]: note(I.brass(F(m - 12), d, 0.45, r, kind="horn"), 21.8 + dt, 0.1)
CH["Eb"] = [39, 51, 55, 58]
# 24.3-33.3 the force: a full march with drums; hit on 'B-52'
oompah(24.3, 33.0, ["Bb", "F", "Bb", "Eb", "Bb", "F", "Bb", "Bb"], 0.6, bpm=126, tune=[70, 74, 77, 74, 79, 77, 74, 70], lead="horn", snare=True)
stab(28.44, [46, 53, 58, 62, 65], 0.8); note(I.cymbal(0.6, r, dur=1.4), 28.44, 0.2)
sec("full march for the task force; hit on 'B-52'", 24.3, 33.3)
# 33.3-41 the engineers, the fall: comic small music, then a big crash and a relieved chord
lazy(33.4, 37.6, 0.38)
note(I.timpani(F(34), 1.0, r, dur=2.0), 38.6); note(I.cymbal(0.8, r, dur=2.0), 38.6, 0.2)
stab(40.09, [46, 50, 53, 58], 0.55, "horn")
sec("lazy saw tune; the crash; relieved chord on 'fired'", 33.4, 41.0)
# 41-45.4 the twist: sting
stab(41.68, [40, 46, 52, 58], 0.85); note(I.pad([F(41), F(48), F(53), F(57)], 3.6, 0.1, r, att=0.4, rel=0.4, warm=700), 41.9)
sec("twist sting", 41.68, 45.4)
# 45.4-53 the explanation: low pulse; glock on 'show of force'
note(I.pad([F(38), F(45), F(50), F(53)], 7.6, 0.13, r, att=1.0, rel=0.5, warm=500), 45.4)
for k in range(9): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 45.5 + k * 0.8)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 48.84 + k * 0.08, 0.15 * (-1) ** k)
sec("explanation pulse; glock on 'show of force'", 45.4, 53.0)
# 53-60.5 the memorial: a slow horn call (taps-like, original), soft chord
for dt, m, d in [(0, 58, 0.5), (0.5, 58, 0.25), (0.75, 63, 1.4), (2.4, 58, 0.5), (2.9, 63, 0.25), (3.15, 67, 1.6)]: note(I.brass(F(m - 12), d, 0.4, r, kind="horn"), 53.3 + dt, 0.1)
note(I.pad([F(39), F(46), F(51), F(55)], 5.6, 0.11, r, att=1.2, rel=1.5, warm=800), 55.0)
note(I.pluck(F(51), 0.4, r, dur=2.0, bright=0.3), 58.7); [note(I.pluck(F(m), 0.3, r, dur=1.8, bright=0.5), 58.7, 0.2) for m in (63, 67, 70)]
sec("slow horn call; soft final chord", 53.3, 60.5)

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
WHIPS = [205, 412, 540, 650, 730, 925, 1000, 1120, 1225, 1355, 1595]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
def waves(d, g=1.0):
    n = ns(d); return lp(colored(n, r, -1.0), 700) * (0.6 + 0.4 * np.abs(smooth_noise(n, r, 0.35))) * g
def rotor(d, g=1.0, rate=11.0):
    n = ns(d); tt = np.arange(n) / SR
    chop = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * rate * tt)) * np.exp(-((tt * rate) % 1) * 4)
    return lp(colored(n, r, -0.6), 900) * (0.3 + 0.7 * chop) * g
def jet(d, g=1.0):
    n = ns(d); tt = np.arange(n) / SR; env = np.sin(np.pi * tt / d) ** 1.5
    return (lp(colored(n, r, -0.4), 1800) * env) * g
def saw(d):
    n = ns(d); tt = np.arange(n) / SR; f = 95 * (1 + 0.06 * smooth_noise(n, r, 3))
    x = (np.mod(np.cumsum(f) / SR, 1.0) - 0.5) + 0.4 * bp(colored(n, r, 0.2), 1500, 6000)
    return bp(x, 150, 5000) * 0.5
def crash():
    a = G.timber_tear(r, 1.4); b = thud(); out = np.zeros(max(len(a), len(b))); out[:len(a)] += a; out[:len(b)] += b * 1.2; return out
# hook: rotors and a jet roar over the tree
bed(rotor(6.8, 1.0), 0.0, 6.8, 0.8, name="helicopter rotors")
fx(jet(4.0, 1.0), 2.4, -0.3, 0.6, name="B-52 pass")
# border: wind, birds
bed(G.breeze(7.0, r, 0.5) + G.bird_chirps(7.0, r, 0.4), 6.8, 13.8, 0.4, name="DMZ wind + birds")
# crew: pick taps, the soldiers' boots, shouts, the scuffle
for k in range(8): fx(G.hammer_hit(r, 0.5), 14.4 + 0.45 * k, 0.2, 0.3)
t = 15.6
while t < 17.4: fx(G.boot(r, 0.7), t, -0.3, 0.3); t += 0.32
fx(G.whoa(r), 17.7, -0.2, 0.4, name="'STOP!'")
for k in range(6): fx(G.oof(r, "oof"), 18.4 + 0.3 * k, 0.3 * (-1) ** k, 0.35)
bed(lp(colored(ns(2.0), r, -0.2), 1200) * 0.5, 18.4, 20.4, 0.4, name="scuffle")
# three days later: wind
bed(G.breeze(2.6, r, 0.7), 21.7, 24.3, 0.5)
# the force: engines, rotors, boots, the bomber
bed(engine(9.0, 40, 48) * 0.6 + rotor(9.0, 0.8), 24.3, 33.3, 0.8, name="trucks + rotors")
t = 24.4
while t < 33.0: fx(G.boot(r, 0.8), t, -0.2, 0.25); t += 0.42
fx(jet(4.5, 1.2), 27.8, 0.3, 0.8, name="B-52s overhead")
# the carrier: sea and a jet
bed(waves(2.6, 0.9), 30.8, 33.4, 0.6, name="sea")
# the chainsaws and the fall
bed(saw(4.0), 33.4, 37.5, 0.6, name="chainsaws")
fx(G.creak(1.0, r), 37.5, 0.0, 0.6, name="trunk creaks"); fx(crash(), 38.6, 0.0, 1.0, name="the tree falls")
bed(G.breeze(2.2, r, 0.4), 38.8, 41.0, 0.4)
# twist, explanation: office tone, paper
bed(lp(colored(ns(11.6), r, -1.2), 300) * 0.4, 41.0, 52.9, 0.3, name="office tone")
fx(paper(0.4), 42.0, 0.0, 0.5, name="the message")
# memorial: wind, birds
bed(G.breeze(7.4, r, 0.4) + G.bird_chirps(7.4, r, 0.3), 53.1, 60.5, 0.4, name="evening wind")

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
tail = np.ones(N); a = ns(59.9); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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

