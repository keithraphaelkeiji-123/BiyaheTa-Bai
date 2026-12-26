# Sound for "The Cardiff Giant": a clang on stone, a sideshow oompah, a sneaky pizz for the hoax, a circus march for Barnum,
# a gavel in court and a bandwagon march for the lesson.
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 1850
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1869)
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




T_DIG, T_FARM, T_HIT, T_STONE, T_FOOT, T_TEN, T_MAN = 1.03, 3.27, 3.67, 4.17, 4.42, 6.13, 7.05
T_PEOPLE, T_PETR, T_GIANT, T_BIBLE, T_THOUS, T_CAME = 8.25, 9.39, 9.89, 11.38, 11.73, 12.76
T_FARMER, T_CHARGED, T_FIFTY, T_LOOK, T_BUT, T_FAKE = 14.18, 14.52, 14.87, 15.62, 16.4, 17.22
T_CIGAR, T_HULL, T_CARVED, T_GYPSUM, T_BURIED, T_COUSIN, T_EARLIER = 17.95, 19.43, 20.04, 21.22, 22.1, 23.07, 24.04
T_TOTAL, T_TWO, T_DOLLARS, T_SCI, T_AFAKE, T_CROWDS, T_COMING = 25.06, 25.62, 27.05, 27.89, 28.78, 29.79, 30.27
T_BARNUM, T_OFFERED, T_FIFTYK, T_FORIT, T_NO, T_COPY, T_THEIRS = 31.63, 32.0, 32.54, 33.66, 34.73, 36.8, 37.91
T_FAKE2, T_FOF, T_DREW, T_BIGGER, T_SUED, T_JUDGE, T_FINE = 38.5, 39.7, 40.53, 41.1, 42.77, 43.61, 44.43
T_COURT, T_SWEAR, T_REAL, T_HOW, T_FOOL, T_WELL, T_BAND = 45.56, 46.46, 46.91, 47.85, 48.71, 50.32, 51.28
T_EFFECT, T_BIGGERC, T_BELIEVE, T_CONF, T_TODAY, T_BOTH = 51.78, 52.75, 54.27, 55.65, 56.9, 57.3
T_MUSEUMS, T_PAY, T_THEM = 58.46, 59.79, 60.37
CH.update({"Eb": [39, 51, 55, 58], "Bb7": [34, 50, 53, 56]})

# 0-4.4 hook: low pizz creeping under the digging; a big stab + timpani on the clang
for k in range(7): note(I.pluck(F([38, 45, 41, 45][k % 4]), 0.4, r, dur=0.35, bright=0.3), 0.1 + 0.5 * k, -0.1)
note(I.pad([F(38), F(45), F(50)], 3.4, 0.08, r, att=0.5, rel=0.3, warm=500), 0.05)
stab(T_HIT + 0.05, [38, 50, 53, 57], 0.8, "horn"); note(I.timpani(F(38), 0.9, r, dur=1.4), T_HIT + 0.05); note(I.cymbal(0.35, r, dur=1.2), T_HIT + 0.05, 0.2)
sec("creeping pizz; stab + timpani on the clang", 0, 4.4)
# 4.4-8.2 the stone man: rising timpani rolls, a held horn chord on 'man'
for tt, vv in I.snare_roll(4.6, 6.9, 0.1, 0.4, r, rate=18.0): note(I.snare(vv, r, dur=0.12, tune=0.9, snappy=0.6), tt, -0.05)
stab(T_MAN, [41, 48, 53, 57], 0.75, "horn"); note(I.timpani(F(41), 0.9, r, dur=1.2), T_MAN)
sec("snare build; horn chord on 'stone man'", 4.4, 8.2)
# 8.2-16.4 the sideshow: a banjo and oompah in F; glock on 'petrified'; register ding on 'fifty cents'
note(I.glock(F(84), 0.45, r, dur=1.0), T_PETR + 0.1, 0.15)
banjo(8.25, 11.6, ["F", "C7"], 0.32, bpm=150)
oompah(11.65, 16.35, ["F", "C7", "Bb", "F", "C7", "F"], 0.42, bpm=124, tune=[69, 72, 77, 72, 74, 72, 70, 69], lead="fife", snare=True)
sec("banjo, then a sideshow oompah", 8.25, 16.4)
# 16.4-17.9 'but the giant was fake': the band stops; a wah
wah(T_FAKE - 0.05, 58, 0.55)
sec("wah on 'fake'", 16.4, 17.9)
# 17.9-27.8 Hull's scheme: the sneaky pizz; a low pad at night; a ding on the total
spy(17.95, 22.0, 0.42, bpm=118)
note(I.pad([F(38), F(45), F(50), F(53)], 5.8, 0.1, r, att=0.4, rel=0.6, warm=600), 22.0)
for k in range(10): note(I.pluck(F([50, 57, 53, 57][k % 4]), 0.3, r, dur=0.2, bright=0.5), 22.1 + 0.5 * k, 0.2 * (-1) ** k)
note(I.glock(F(86), 0.45, r, dur=1.2), T_DOLLARS - 0.1, 0.1)
sec("sneaky pizz for the carving; night pad for the burial", 17.95, 27.8)
# 27.8-31.4 the professor and the crowds: lazy brass, then the oompah back on 'crowds kept coming'
lazy(27.9, 29.7, 0.38)
oompah(29.75, 31.45, ["F", "C7"], 0.42, bpm=132, tune=[69, 72, 77, 72], lead="fife", snare=True)
sec("lazy brass; oompah returns for the crowds", 27.85, 31.45)
# 31.4-36.6 Barnum: a fanfare on his name, a register on the money, a sour stop on 'no'
for k, m in enumerate([65, 69, 72, 77]): note(I.brass(F(m - 12), 0.16 if k < 3 else 0.8, 0.6, r, kind="horn"), T_BARNUM - 0.2 + 0.11 * k, 0.1)
oompah(32.3, 34.6, ["Bb", "F"], 0.4, bpm=132, snare=True)
stab(T_NO + 0.02, [40, 46, 52, 55], 0.6, "stab")
sec("fanfare for Barnum; sour stab on 'no'", 31.45, 36.6)
# 36.6-42.7 the copy: a big circus march, bigger
oompah(36.65, 42.65, ["Bb", "F", "Eb", "Bb", "F", "Bb"], 0.46, bpm=136, tune=[70, 74, 77, 74, 75, 74, 72, 70], lead="horn", snare=True)
note(I.cymbal(0.35, r, dur=1.0), T_COPY, 0.2); stab(T_FAKE2, [46, 53, 58, 62], 0.6, "horn")
sec("circus march for Barnum's copy", 36.65, 42.7)
# 42.7-47.8 the court: stabs on 'sued', a gavel chord on 'fine', a wah after 'real'
stab(T_SUED, [38, 45, 50, 53], 0.7); note(I.timpani(F(38), 0.8, r, dur=1.0), T_SUED)
note(I.pad([F(38), F(45), F(50)], 3.2, 0.08, r, att=0.2, rel=0.5, warm=600), 43.0)
wah(T_REAL + 0.45, 60, 0.45)
sec("court: stab on 'sued', wah after 'swear he's real'", 42.7, 47.8)
# 47.8-55.6 the lesson: a pad, then the bandwagon march builds from 'bandwagon'
note(I.pad([F(41), F(48), F(53), F(57)], 3.5, 0.1, r, att=0.4, rel=0.6, warm=600), 47.85)
for k in range(6): note(I.pluck(F([53, 60, 57, 60][k % 4]), 0.3, r, dur=0.2, bright=0.5), 47.9 + 0.55 * k, 0.2 * (-1) ** k)
oompah(T_BAND - 0.05, 55.5, ["F", "C7", "Bb", "F", "C7", "F"], 0.48, bpm=128, tune=[69, 72, 77, 72, 74, 72, 70, 69], lead="horn", snare=True)
note(I.cymbal(0.35, r, dur=1.0), T_BAND, 0.2)
sec("pad for the question; bandwagon march", 47.85, 55.6)
# 55.6-61.7 confession and today: a stab, a soft musicbox reprise, a last stab after 'see them'
stab(T_CONF, [38, 50, 53, 57], 0.6, "horn")
oompah(56.85, 60.6, ["F", "C7", "Bb", "F"], 0.34, bpm=112, tune=[69, 72, 77, 72, 74, 72, 70, 69], lead="musicbox")
stab(60.95, [41, 53, 57, 60], 0.65, "horn"); note(I.timpani(F(41), 0.7, r, dur=1.0), 60.95)
sec("stab on 'confessed'; musicbox reprise; final stab", 55.6, 61.7)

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
WHIPS = [108, 150, 240, 345, 425, 482, 532, 660, 760, 830, 930, 1020, 1065, 1180, 1265, 1330, 1380, 1428, 1525, 1650, 1715]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.55)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
def clang():
    n = ns(1.2); tt = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) * a for f, d, a in [(620, 0.5, 0.5), (1430, 0.3, 0.35), (2210, 0.2, 0.25), (3100, 0.1, 0.2)]) + hp(colored(n, r, 0.2), 1500) * np.exp(-tt / 0.02)) * 0.8
def pickdig():
    n = ns(0.25); tt = np.arange(n) / SR
    return (lp(colored(n, r, -0.5), 1500) * np.exp(-tt / 0.05) + np.sin(2 * np.pi * 120 * tt) * np.exp(-tt / 0.04) * 0.5) * 0.8
def chisel():
    n = ns(0.18); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 2400 * tt) * np.exp(-tt / 0.03) * 0.5 + bp(colored(n, r, 0.1), 1500, 6000) * np.exp(-tt / 0.02)) * 0.7
def creak(d=0.7):
    n = ns(d); tt = np.arange(n) / SR; f = 180 + 60 * smooth_noise(n, r, 4)
    return bp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.5 + 0.5 * np.abs(smooth_noise(n, r, 30))), 300, 2500) * np.sin(np.pi * tt / d) * 0.25
def gavel():
    n = ns(0.3); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0.0), 600, 4000) * np.exp(-tt / 0.015) + np.sin(2 * np.pi * 420 * tt) * np.exp(-tt / 0.05) * 0.6) * 1.0
# ---- the dig ----
bed(G.breeze(8.2, r, 0.4) + G.bird_chirps(8.2, r, 0.3), 0.0, 8.3, 0.28, name="farm breeze, birds")
t = 0.2
while t < T_HIT - 0.1: fx(pickdig(), t, float(r.uniform(-0.3, 0.3)), 0.45); t += 0.77 / 2
cues.append("| sfx | pick strikes | 0.2-3.6 s |")
fx(clang(), T_HIT + 0.02, 0.0, 0.9, name="CLANG on stone"); fx(clang(), T_FOOT + 0.05, 0.1, 0.5)
fx(G.whoa(r), T_STONE + 0.2, -0.3, 0.4, name="diggers gasp"); fx(G.whoa(r), T_STONE + 0.3, 0.3, 0.35)
fx(G.whoosh(0.6, r, 0.4, 300, 1800), 4.9, 0.0, 0.4); fx(thud(), 5.3, -0.3, 0.3)
# ---- the sideshow ----
murmur(8.3, 16.3, 0.22, 6); bed(G.breeze(8.0, r, 0.3), 8.3, 16.3, 0.2); feet(11.5, 16.2, 3.0, 0.22, 0.15)
fx(G.whoa(r), T_GIANT + 0.1, -0.2, 0.35, name="farm wife gasps")
for t0 in [T_CHARGED - 0.1, T_FIFTY + 0.25, T_LOOK - 0.05]: fx(clink(), t0 + 0.42, 0.1, 0.5, name="coins in the tin" if t0 < 14.5 else None)
fx(register(), T_LOOK + 0.3, 0.2, 0.3, name="cash register")
fx(G.whoosh(0.5, r, 0.3, 200, 1200), T_FAKE - 0.2, 0.0, 0.3)
# ---- the shed and the burial ----
bed(lp(colored(ns(4.3), r, -1.0), 600) * 0.3, 17.7, 22.0, 0.2)
t = 17.85
while t < 21.9: fx(chisel(), t, float(r.uniform(-0.4, 0.4)), 0.35); t += 0.45 * float(r.uniform(0.8, 1.2))
cues.append("| sfx | chisels | 17.9-21.9 s |")
bed(G.crickets(5.9, r), 22.0, 27.9, 0.25, name="night crickets")
for k in range(3): fx(creak(0.8), 22.6 + 0.9 * k, -0.2, 0.4, name="tripod ropes creak" if k == 0 else None)
fx(thud(), 25.0, 0.0, 0.6, name="giant settles in the pit"); fx(G.oof(r, "oof"), 23.2, 0.3, 0.3)
fx(paper(0.4), 25.6, 0.1, 0.35, name="ledger page")
# ---- the professor, Barnum ----
murmur(27.9, 36.5, 0.22, 6); bed(G.breeze(8.6, r, 0.3), 27.9, 36.5, 0.2); feet(29.8, 31.4, 3.0, 0.25, 0.1)
fx(G.hurrah(r, 1.0, 1.05), T_CROWDS + 0.2, 0.0, 0.25)
feet(31.0, 33.8, 2.2, 0.35, 0.0); fx(register(), T_FIFTYK + 0.1, 0.1, 0.4, name="register on fifty thousand")
fx(stamp(), T_NO, 0.0, 0.5, name="'no' stamp")
# ---- the copy ----
bed(lp(colored(ns(6.0), r, -1.0), 600) * 0.3, 36.6, 42.6, 0.2)
fx(G.whoosh(0.7, r, 0.5, 300, 2200), T_COPY - 0.3, 0.0, 0.5, name="cloth pulled off"); fx(G.applause(2.4, r, 30), T_COPY + 0.2, 0.0, 0.4, name="applause")
crowd(39.3, 42.5, 0.35); murmur(39.3, 42.5, 0.3, 8); feet(39.4, 42.4, 4.0, 0.25, 0.2)
# ---- the court ----
bed(lp(colored(ns(5.1), r, -1.0), 500) * 0.25, 42.7, 47.8, 0.2)
fx(paper(0.4), T_SUED - 0.15, -0.2, 0.4, name="writ waved")
fx(gavel(), T_FINE + 0.02, 0.0, 0.9, name="gavel"); fx(gavel(), T_FINE + 0.3, 0.0, 0.6)
fx(thud(), T_REAL - 0.1, 0.2, 0.3); laughs(T_REAL + 0.5, 5, 0.22)
# ---- the bandwagon ----
bed(G.crickets(3.4, r), 47.85, 51.2, 0.15); murmur(47.85, 55.5, 0.18, 5)
t = T_BAND - 0.3
while t < 55.4: fx(hoof(), t, -0.1, 0.25); fx(hoof(), t + 0.12, 0.1, 0.22); t += 0.45
cues.append("| sfx | hooves for the bandwagon | 51.0-55.4 s |")
crowd(52.0, 55.5, 0.4); fx(G.hurrah(r, 1.0, 1.05), T_BIGGERC + 0.2, 0.0, 0.3, name="crowd cheers"); feet(52.0, 55.4, 5.0, 0.25, 0.2)
# ---- confession, today ----
fx(paper(0.6), T_CONF - 0.1, 0.2, 0.5, name="newspaper")
bed(lp(colored(ns(4.8), r, -1.0), 600) * 0.3, 56.9, 61.7, 0.2); murmur(57.2, 61.6, 0.15, 4)
for k in range(6): fx(flashpop(), 57.4 + 0.65 * k + float(r.uniform(0, 0.2)), float(r.uniform(-0.6, 0.6)), 0.3, name="phone camera clicks" if k == 0 else None)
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






