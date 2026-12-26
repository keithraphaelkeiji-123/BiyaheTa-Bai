# Sound for "The Mona Lisa Heist": a tiptoe pizz for the thief, a sleepy Paris waltz, a police march, flashbulbs and a homecoming fanfare.
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2010
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1911)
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





T_STOLE, T_MONA, T_LOUVRE, T_NOTICE, T_DAY, T_FAMOUS, T_THOUSANDS = 0.83, 1.63, 3.25, 3.67, 4.83, 7.96, 10.54
T_MONDAY, T_CLOSED, T_MAN, T_WORKER, T_LIFTED, T_HID, T_SMOCK = 12.41, 13.72, 14.51, 15.87, 16.18, 17.22, 18.49
T_WALKED, T_OUT, T_NEXT, T_PAINTER, T_COPY, T_FOUND, T_HOOKS = 18.85, 19.17, 20.09, 20.41, 21.14, 22.6, 23.66
T_POLICE, T_ARRESTED, T_POET, T_QUEST, T_PICASSO, T_REOPENED = 24.36, 25.05, 26.02, 26.42, 29.17, 30.89
T_THOUS2, T_LINED, T_STARE, T_EMPTY, T_TWIST, T_THIEF = 31.55, 32.34, 33.32, 34.03, 35.84, 36.78
T_PERUGGIA, T_HANDY, T_BUILD, T_GLASS, T_TRUNK, T_ROOM, T_YEARS = 37.75, 38.29, 40.12, 40.92, 42.51, 43.49, 44.0
T_OFFERED, T_FLORENCE, T_ARREST2, T_HOW, T_DISAPP, T_STORY = 45.01, 46.59, 47.44, 48.6, 50.17, 52.85
T_FACE, T_FRONT, T_WORLD, T_BEFORE, T_PAINTING, T_CELEB = 54.56, 55.21, 56.4, 57.16, 58.39, 59.95
T_HOME, T_1914, T_LINING, T_SINCE = 62.15, 62.98, 64.57, 65.87
CH.update({"Eb": [39, 51, 55, 58], "Am": [45, 52, 57, 60], "E7": [40, 50, 56, 59]})
def fanfare(t, root=60, g=0.6):
    for k, m in enumerate([root, root + 4, root + 7, root + 12]): note(I.brass(F(m - 12), 0.15 if k < 3 else 0.9, g, r, kind="horn"), t + 0.12 * k, 0.1)
WALTZ = [72, 0, 0, 76, 0, 79, 77, 0, 0, 74, 0, 72, 71, 0, 0, 72, 0, 0]
def waltz(t0, t1, seq, vel=0.4, bpm=150, lead="musicbox"):
    """a little Paris waltz (3/4): bass on 1, plucked chord on 2 and 3, a musicbox / fife tune"""
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 3) % len(seq)]]
        if k % 3 == 0: note(I.pluck(F(c[0]), vel * 0.6, r, dur=0.5, bright=0.3), t, -0.1)
        else: note(sum(I.pluck(F(m), vel * 0.2, r, dur=0.25, bright=0.6) for m in c[1:]), t, 0.25)
        m = WALTZ[k % len(WALTZ)]
        if m: note(I.musicbox(F(m), vel * 0.4, r, dur=0.7) if lead == "musicbox" else I.fife(F(m), B * 0.9, vel * 0.3, r), t, 0.1)
        k += 1; t += B

# 0-2.4 hook: a tiptoe pizz under the lamp; a sneaky stab on "stole"
spy(0.0, 2.35, 0.36, bpm=118)
stab(T_STOLE - 0.03, [38, 44, 50, 53], 0.55, "stab"); note(I.glock(F(86), 0.35, r, dur=0.8), T_MONA, 0.2)
sec("tiptoe pizz; stab on 'stole'", 0, 2.4)
# 2.4-5.5 nobody noticed: a sleepy tune, a deflating wah after 'day'
lazy(2.45, 5.0, 0.32); wah(T_DAY + 0.25, 58, 0.42)
sec("sleepy tune; wah after 'a whole day'", 2.45, 5.6)
# 5.5-11.9 one of thousands: a little Paris waltz
waltz(5.55, 11.85, ["F", "C7", "C7", "F", "Bb", "F", "C7", "F"], 0.4)
sec("Paris waltz (musicbox)", 5.55, 11.9)
# 11.9-19.8 Monday: the sneaky theme; a sour stab on 'closed', a timpani on 'lifted', a fife flourish as he strolls out
spy(11.9, 18.8, 0.42, bpm=118)
stab(T_CLOSED, [38, 44, 50, 53], 0.6, "stab"); note(I.timpani(F(38), 0.7, r, dur=1.0), T_CLOSED)
note(I.timpani(F(43), 0.6, r, dur=0.9), T_LIFTED); note(I.cymbal(0.18, r, dur=0.8), T_LIFTED, 0.2)
for k, m in enumerate([74, 77, 81, 86]): note(I.fife(F(m), 0.12, 0.3, r), T_WALKED + 0.06 * k, 0.1)
sec("sneaky pizz; stab 'closed', timp 'lifted', fife flourish out of the door", 11.9, 19.8)
# 19.8-24.2 the copyist: a whistled stroll, then the sting on 'found'
lazy(19.85, 22.45, 0.3)
stab(T_FOUND - 0.02, [37, 43, 49, 52], 0.75, "stab"); note(I.timpani(F(37), 0.85, r, dur=1.3), T_FOUND); note(I.cymbal(0.3, r, dur=1.4), T_FOUND, 0.2)
note(I.pad([F(37), F(43), F(49)], 1.5, 0.08, r, att=0.2, rel=0.4, warm=500), T_FOUND + 0.1)
for k in range(4): note(I.glock(F([81, 84, 81, 84][k]), 0.3, r, dur=0.5), T_HOOKS - 0.1 + 0.12 * k, 0.15 * (-1) ** k)
sec("stroll; sting on 'found'; four glock pings for the hooks", 19.85, 24.2)
# 24.2-30.0 the police: a minor march; stabs on 'arrested' and 'Picasso'
oompah(24.2, 29.95, ["Dm", "A7", "Dm", "A7"], 0.42, bpm=128, tune=[62, 65, 69, 65, 64, 65, 62, 61], lead="fife", snare=True)
stab(T_ARRESTED, [38, 50, 53, 57], 0.65, "horn"); stab(T_PICASSO - 0.02, [41, 53, 56, 60], 0.6, "stab"); note(I.cymbal(0.3, r, dur=1.0), T_PICASSO, 0.2)
sec("minor police march; stabs on 'arrested', 'Picasso'", 24.2, 30.0)
# 30.0-35.8 reopened: a bright march, the crowds; a wah on 'empty wall'
oompah(30.05, 33.6, ["F", "C7", "Bb", "F"], 0.44, bpm=130, tune=[69, 72, 77, 72, 74, 72, 70, 69], lead="horn", snare=True)
note(I.cymbal(0.3, r, dur=1.0), T_REOPENED, 0.2); wah(T_EMPTY - 0.1, 58, 0.45)
sec("bright march as the doors open; wah on 'empty wall'", 30.05, 35.6)
# 35.8 the twist: everything stops; a low hit and a drone; the sneaky theme comes back, lower
note(I.timpani(F(33), 0.95, r, dur=1.8), T_TWIST); stab(T_TWIST, [33, 45, 48, 52], 0.7, "stab")
note(I.pad([F(38), F(45), F(50)], 3.5, 0.09, r, att=0.4, rel=0.5, warm=450), T_TWIST + 0.2)
spy(36.7, 41.6, 0.38, bpm=112, base=-2)
note(I.glock(F(88), 0.45, r, dur=1.2), T_GLASS + 0.02, 0.1)
sec("twist: hit + drone; sneaky theme returns; glock on 'glass'", 35.8, 41.7)
# 41.7-48.4 two years in a trunk, Florence: the sneaky theme; a stab and cymbal on 'arrested'
spy(41.7, 47.3, 0.4, bpm=120)
stab(T_TRUNK + 0.15, [41, 53, 57, 60], 0.45, "horn")
stab(T_ARREST2, [38, 44, 50, 53], 0.8, "stab"); note(I.timpani(F(38), 0.9, r, dur=1.2), T_ARREST2); note(I.cymbal(0.35, r, dur=1.2), T_ARREST2, 0.2)
sec("sneaky theme through the trunk and Florence; hit on 'arrested'", 41.7, 48.4)
# 48.4-53.5 the question: a pad and soft plucks; a glock on 'story'
note(I.pad([F(41), F(48), F(53), F(57)], 5.0, 0.1, r, att=0.4, rel=0.6, warm=600), 48.45)
for k in range(9): note(I.pluck(F([53, 60, 57, 60][k % 4]), 0.3, r, dur=0.2, bright=0.5), 48.5 + 0.55 * k, 0.2 * (-1) ** k)
note(I.glock(F(84), 0.4, r, dur=1.0), T_STORY, 0.1)
sec("pad + plucks for the question; glock on 'story'", 48.45, 53.5)
# 53.5-60.8 the front pages: the waltz again, bigger; a cymbal on 'celebrity'
waltz(53.5, 59.7, ["F", "C7", "C7", "F", "Bb", "F", "C7", "F"], 0.46, bpm=160, lead="fife")
stab(T_CELEB - 0.03, [41, 53, 57, 60, 65], 0.7, "horn"); note(I.cymbal(0.4, r, dur=1.4), T_CELEB, 0.2); note(I.timpani(F(41), 0.8, r, dur=1.2), T_CELEB)
sec("the waltz, bigger, as the papers fly; stab + cymbal on 'celebrity'", 53.5, 60.8)
# 60.8-67 home: a fanfare and a homecoming march; a musicbox sting on 'since'
fanfare(60.85, 65, 0.5)
oompah(61.6, 65.7, ["F", "C7", "Bb", "F", "C7", "F"], 0.44, bpm=124, tune=[69, 72, 77, 72, 74, 72, 70, 69], lead="horn", snare=True)
note(I.cymbal(0.3, r, dur=1.0), T_1914, 0.2)
note(I.musicbox(F(77), 0.5, r, dur=1.6), T_SINCE + 0.05, 0.1); note(I.musicbox(F(72), 0.4, r, dur=1.6), T_SINCE + 0.3, -0.1); note(I.musicbox(F(65), 0.4, r, dur=2.0), T_SINCE + 0.55, 0.0)
sec("fanfare + homecoming march; musicbox sting on 'since'", 60.85, 67.0)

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
def bong():
    n = ns(1.4); tt = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) * a for f, d, a in [(310, 0.7, 0.6), (742, 0.4, 0.4), (1190, 0.25, 0.3), (1810, 0.12, 0.2)]) + hp(colored(n, r, 0.2), 1500) * np.exp(-tt / 0.03)) * 0.9
def quill(d):
    n = ns(d); tt = np.arange(n) / SR
    return bp(colored(n, r, 0.3), 2500, 8000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 3.2 * tt))) * 0.3

WHIPS = [72, 164, 272, 358, 430, 512, 594, 664, 726, 784, 900, 968, 1046, 1098, 1180, 1250, 1325, 1408, 1450, 1535, 1606, 1712, 1824, 1910]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.45)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
def lamp_hum(d):
    n = ns(d); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 100 * tt) * 0.3 + np.sin(2 * np.pi * 200 * tt) * 0.12) * 0.25 + lp(colored(n, r, -1.0), 400) * 0.1
def room_tone(t0, t1, g=0.2): bed(lp(colored(ns(t1 - t0 + 0.3), r, -1.0), 500) * 0.3, t0, t1, g)
def clock(t0, t1, g=0.3):
    t, k = t0, 0
    while t < t1: fx(tick(k % 2 == 0), t, 0.3, g); t += 0.5; k += 1
def shutter():
    n = ns(0.12); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0.1), 2000, 7000) * (np.exp(-tt / 0.008) + 0.7 * np.exp(-((tt - 0.06) / 0.006) ** 2))) * 0.6
def tiptoe(t0, t1, rate=2.2, g=0.25):
    t = t0
    while t < t1: fx(tap(), t, float(r.uniform(-0.2, 0.2)), g); fx(G.creak(0.2, r), t + 0.05, 0.0, g * 0.25); t += 1 / rate
# ---- 0-2.4 the hook: lamp hum, the hooks clink, the panel scrapes off the wall ----
room_tone(0.0, 2.4, 0.2); bed(lamp_hum(2.4), 0.0, 2.4, 0.3, name="lamp hum")
fx(G.clink(r), T_STOLE - 0.05, 0.1, 0.45, name="hooks clink as she lifts"); fx(G.clink(r), T_STOLE + 0.08, -0.1, 0.35); fx(scrape(0.5), T_STOLE + 0.1, 0.0, 0.35)
tiptoe(1.4, 2.35, 2.4, 0.25)
# ---- 2.4-5.5 the empty wall, the guard ----
room_tone(2.4, 5.5, 0.2); clock(2.5, 5.4, 0.25); cues.append("| sfx | clock ticks (a whole day) | 2.5-5.4 s |")
feet(2.5, 5.4, 1.6, 0.22); fx(G.oof(r, "oof"), T_NOTICE - 0.2, 0.1, 0.18, name="guard yawns")
# ---- 5.5-11.9 the salon: murmur and steps ----
murmur(5.5, 11.9, 0.25, 5); feet(5.6, 11.8, 2.2, 0.18, 0.1); cues.append("| sfx | gallery murmur, steps | 5.5-11.9 s |")
# ---- 11.9-14.3 Monday morning outside: pigeons, the broom, the gate ----
bed(G.breeze(2.6, r, 0.3), 11.9, 14.35, 0.22)
for k in range(3): fx(coo(0.5, float(r.uniform(330, 420))), 12.0 + 0.7 * k, 0.4 * (-1) ** k, 0.3, name="pigeons coo" if k == 0 else None)
for k in range(4): fx(scrape(0.35), 12.0 + 0.55 * k, -0.3, 0.25, name="broom sweeps" if k == 0 else None)
fx(G.rattle(0.6, r, 30, heavy=True), T_CLOSED - 0.25, 0.0, 0.35, name="gate rattles"); fx(thud(), T_CLOSED, 0.0, 0.4)
# ---- 14.3-19.8 the heist ----
room_tone(14.3, 19.8, 0.2); tiptoe(14.4, 16.1, 2.6, 0.28); cues.append("| sfx | tiptoe steps | 14.4-16.1 s |")
fx(G.clink(r), T_LIFTED, 0.0, 0.45, name="off the hooks"); fx(G.clink(r), T_LIFTED + 0.1, 0.1, 0.35); fx(G.creak(0.5, r), T_LIFTED + 0.15, 0.0, 0.3)
fx(slide(0.4), T_SMOCK - 0.15, 0.0, 0.45, name="under the smock"); fx(G.whoosh(0.25, r, 0.35, 500, 2500), T_SMOCK - 0.1, 0.0, 0.4)
feet(T_WALKED, 19.7, 2.2, 0.25); fx(G.creak(0.9, r), 19.3, -0.4, 0.3, name="door creaks")
# ---- 19.8-24.2 the copyist ----
room_tone(19.8, 24.2, 0.2); feet(19.9, 21.9, 2.0, 0.25)
st_w, w_w = I.whistle([(0.0, 0.25, 79, 0.7), (0.25, 0.25, 83, 0.7), (0.5, 0.4, 86, 0.7), (0.95, 0.3, 84, 0.7), (1.3, 0.5, 81, 0.6)], r); fx(w_w, 20.0 + st_w, 0.1, 0.3, name="Beroud whistles")
fx(G.clink(r), 21.95, -0.2, 0.3, name="easel set down")
for k in range(4): fx(ding(2200 + 200 * k), T_HOOKS - 0.1 + 0.12 * k, 0.2 * (-1) ** k, 0.22)
cues.append(f"| sfx | four pings on the hooks | {T_HOOKS:.2f} s |")
# ---- 24.2-30.0 the prefecture ----
room_tone(24.2, 30.0, 0.2); bed(lamp_hum(5.8), 24.2, 30.0, 0.22)
t = 24.25
while t < 25.6: fx(G.boot(r, 0.8), t, -0.1, 0.3); t += 60 / 128
cues.append("| sfx | gendarmes' boots | 24.25-25.6 s |")
fx(pressclunk(), T_ARRESTED - 0.08, 0.3, 0.4); fx(flashpop(), T_ARRESTED - 0.05, 0.3, 0.55, name="press flash")
clock(26.2, 29.9, 0.22); fx(thud(), 27.45, 0.1, 0.35, name="desk thump")
fx(G.whoa(r), T_PICASSO + 0.1, 0.0, 0.18)
# ---- 30.0-32.3 reopened: the gate, the crowd ----
fx(G.creak(1.2, r), T_REOPENED - 0.5, 0.0, 0.4, name="gates creak open"); fx(G.rattle(0.5, r, 30, heavy=True), T_REOPENED - 0.4, 0.0, 0.25)
murmur(30.0, 32.3, 0.3, 6); feet(30.9, 32.2, 7.0, 0.16, 0.05); fx(G.hurrah(r, 1.0, 1.05), T_REOPENED + 0.2, 0.0, 0.2, name="crowd cheers in")
# ---- 32.3-34.9 the empty wall ----
murmur(32.3, 34.9, 0.25, 5); fx(G.whoa(r), T_STARE + 0.1, -0.2, 0.2, name="gasps"); fx(G.whoa(r), T_STARE + 0.3, 0.3, 0.16)
# ---- 34.9-36.6 the attic, the twist ----
room_tone(34.9, 36.6, 0.2); bed(lamp_hum(1.7), 34.9, 36.6, 0.3)
# ---- 36.6-41.7 the glass case ----
room_tone(36.6, 41.7, 0.2)
for k in range(3): fx(G.clink(r), 37.0 + 0.6 * k, 0.2, 0.3, name="wrench clinks" if k == 0 else None)
fx(slide(1.0), 37.4, 0.0, 0.35, name="glass case slides on"); fx(G.clink(r), 39.0, 0.0, 0.3)
fx(tap(), T_GLASS - 0.1, 0.1, 0.6, name="knock knock on the glass"); fx(tap(), T_GLASS + 0.3, 0.1, 0.6); fx(ding(2600), T_GLASS + 0.05, 0.2, 0.3)
# ---- 41.7-44.2 the trunk ----
room_tone(41.7, 44.2, 0.2); bed(lamp_hum(2.5), 41.7, 44.2, 0.25)
fx(G.creak(0.6, r), T_TRUNK - 0.2, 0.0, 0.45, name="trunk lid creaks"); fx(thud(), T_TRUNK + 0.2, 0.0, 0.35); fx(ding(2400), T_TRUNK + 0.4, 0.2, 0.3)
# ---- 44.2-48.3 Florence, the arrest ----
fx(bell(), 44.25, 0.3, 0.35, name="shop bell"); room_tone(44.2, 46.9, 0.2); fx(paper(0.5), 44.6, 0.0, 0.35, name="unwrapping")
fx(G.whoa(r), T_OFFERED + 0.4, 0.2, 0.2, name="dealer gasps")
fx(thud(), 46.95, -0.2, 0.6, name="door bangs open"); fx(G.boot(r, 1.0), 47.0, -0.3, 0.4); fx(G.boot(r, 1.0), 47.25, 0.3, 0.4); fx(G.whoa(r), T_ARREST2 + 0.05, 0.0, 0.3, name="caught")
# ---- 48.3-53.5 the street: the newsboy, the bench ----
bed(G.breeze(5.3, r, 0.35), 48.3, 53.6, 0.22); murmur(48.3, 53.5, 0.2, 4); feet(48.4, 53.4, 1.8, 0.18, 0.1)
fx(G.hurrah(r, 1.5, 1.2, kid=True), 48.6, -0.2, 0.25, name="newsboy shouts"); fx(G.hurrah(r, 1.5, 1.2, kid=True), 50.0, -0.2, 0.22)
for k in range(2): fx(coo(0.5, float(r.uniform(330, 420))), 49.2 + 1.1 * k, 0.4, 0.25)
fx(paper(0.5), 51.3, 0.2, 0.4, name="paper rustles"); fx(paper(0.4), 52.4, -0.2, 0.35)
# ---- 53.5-57.1 papers over Paris ----
bed(G.breeze(3.6, r, 0.6), 53.5, 57.1, 0.3, name="wind over the roofs"); flaps(53.6, 57.0, 0.33, 0.25); cues.append("| sfx | paper flaps | 53.6-57.0 s |")
for k in range(3): fx(bell(), 54.4 + 0.9 * k, 0.5 * (-1) ** k, 0.15)
# ---- 57.1-60.8 the celebrity: flashbulbs ----
room_tone(57.1, 60.8, 0.2)
for j in range(9): fx(flashpop(), T_CELEB + 0.05 + (j % 3) * 0.42 + (j // 3) * 0.17, -0.5 + 0.5 * (j // 3), 0.4, name="flashbulbs" if j == 0 else None)
murmur(59.9, 60.8, 0.3, 5)
# ---- 60.8-63.7 home: cheering crowds ----
murmur(60.8, 63.7, 0.3, 6); fx(G.applause(2.8, r), 60.9, 0.0, 0.3, name="applause"); fx(G.hurrah(r, 1.0, 1.05), T_1914 + 0.1, 0.0, 0.25, name="hurrah")
feet(60.9, 63.6, 2.0, 0.2)
# ---- 63.7-67 today: phones, the crowd ----
murmur(63.7, 66.9, 0.25, 6)
for k in range(7): fx(shutter(), 63.9 + 0.38 * k + float(r.uniform(-0.1, 0.1)), float(r.uniform(-0.6, 0.6)), 0.3, name="phone shutters" if k == 0 else None)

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
tail = np.ones(N); a = ns(66.1); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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






