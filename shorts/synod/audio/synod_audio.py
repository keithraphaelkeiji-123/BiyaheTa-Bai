# Sound for "The Cadaver Synod" (897): a sneaky spy theme, a hushed morgue pad, a cheeky music-box march for the
# Music: organ chord, creepy music box, a grim trial march, a falling whistle into the Tiber, an angry mob march,
# a bright fanfare and a music-box button. Output: mix.wav, stems/, cues.md. Run: python3 -I synod_audio.py
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 1785
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(897)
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




T_LOST, T_NEW, T_HATED, T_ROBES, T_THRONE, T_SHOUT, T_PERJ, T_BREAK, T_TALK, T_HELP, T_GUILTY, T_WIPED, T_CUT, T_THROWN, T_ROSE, T_STRANG, T_DAMN, T_ERASE, T_BANNED, T_SAYING = 3.51, 7.68, 9.82, 13.73, 15.17, 17.75, 18.69, 19.67, 22.68, 26.84, 28.43, 32.17, 35.03, 37.11, 41.76, 44.13, 47.6, 50.55, 54.41, 57.7
# 0-4.2 hook: a low organ chord under the court; gavel stab + timpani on 'lost'; a sad tuba droop
note(I.pad([F(38), F(45), F(50), F(53)], 3.6, 0.16, r, att=0.4, rel=0.4, warm=800), 0.0)
stab(T_LOST, [38, 44, 50], 0.85); note(I.timpani(F(38), 0.9, r, dur=1.2), T_LOST)
note(I.brass(F(34), 0.6, 0.55, r, kind="tuba", fall=-2.0), 3.85, 0.0)
sec("organ chord; stab + timpani on 'lost'", 0, 4.2)
# 4.2-11.2 the graveyard and the new pope: creepy music box over a low pad; stabs on 'new pope' and 'hated'
note(I.pad([F(38), F(45), F(49)], 7.0, 0.12, r, att=0.8, rel=0.6, warm=500), 4.2)
for k, m in enumerate([74, 77, 76, 74, 73, 74, 70, 69]): note(I.musicbox(F(m), 0.28, r, dur=1.0), 4.35 + 0.42 * k, 0.15 * (-1) ** k)
stab(T_NEW, [41, 47, 53], 0.6, "horn"); stab(T_HATED, [38, 44, 50, 53], 0.75)
sec("creepy music box; stabs on 'new pope', 'hated'", 4.2, 11.2)
# 11.2-15.7 dig, robes, throne: sneaky plucks; glock sparkle on 'robes'; tuba plop on 'throne'
for k in range(14): note(I.pluck(F([50, 53, 57, 53][k % 4]), 0.4, r, dur=0.2, bright=0.6), 11.25 + 0.3 * k, 0.2 * (-1) ** k)
for j, m in enumerate([86, 89, 93]): note(I.glock(F(m), 0.4, r, dur=1.2), T_ROBES + 0.08 * j, 0.15)
note(I.brass(F(31), 0.7, 0.6, r, kind="tuba"), T_THRONE, 0.0)
sec("sneaky plucks; glock on 'robes'; tuba on 'throne'", 11.2, 15.7)
# 15.7-21.7 the trial: drum roll into a grim minor march; stabs on each charge
for t, v in I.snare_roll(15.8, 16.4, 0.1, 0.5, r, rate=16): note(I.snare(v, r, dur=0.1, buzz=True), t, 0.0)
oompah(16.4, 21.4, ["Dm", "A7", "Dm", "A7", "Gm", "Dm", "A7", "Dm"], 0.5, bpm=104, tune=[62, 65, 69, 65, 70, 69, 65, 62], lead="horn", snare=True)
for tt in (T_SHOUT, T_PERJ, T_BREAK): stab(tt, [40, 46, 52], 0.6, "horn")
sec("drum roll; grim trial march; stabs on the charges", 15.8, 21.7)
# 21.7-26.2 silence for the corpse; nervous plucks for the deacon
note(I.timpani(F(36), 0.5, r, dur=1.0), T_TALK)
for k in range(8): note(I.pluck(F([62, 61, 62, 64][k % 4]), 0.35, r, dur=0.15, bright=0.8), 23.6 + 0.3 * k, 0.2)
sec("a single drum for 'can't talk'; nervous plucks", 21.7, 26.2)
# 26.2-35.8 the verdict: tuba fall on 'didn't help'; huge stab + cymbal on 'guilty'; grim march; stab on 'cut'
note(I.brass(F(36), 0.8, 0.6, r, kind="tuba", fall=-3.0), T_HELP, 0.0)
stab(T_GUILTY, [38, 44, 50, 53, 57], 0.95); note(I.cymbal(0.7, r, dur=1.6), T_GUILTY, 0.2); note(I.timpani(F(38), 1.0, r, dur=1.6), T_GUILTY)
oompah(29.2, 34.9, ["Dm", "Dm", "A7", "Dm", "Gm", "A7"], 0.5, bpm=88, tune=[50, 50, 53, 50, 49, 50, 53, 57], lead="horn", snare=True)
stab(T_CUT, [37, 43, 49], 0.8)
sec("'guilty' hit; grim march; stab on 'cut'", 26.2, 35.8)
# 35.8-38.8 the Tiber: a long falling whistle into the splash
for k in range(12): note(I.fife(F(88 - k * 2), 0.11, 0.3, r), T_THROWN + 0.075 * k, 0.1)
note(I.timpani(F(33), 1.0, r, dur=1.6), 38.0)
sec("falling whistle; timpani on the splash", 35.8, 38.8)
# 38.8-44.8 Rome rises: a fast angry march; a low dark chord on 'strangled'
oompah(39.0, 43.0, ["Dm", "A7", "Dm", "A7", "Gm", "Dm"], 0.6, bpm=132, tune=[62, 62, 65, 69, 70, 69, 65, 62], lead="horn", snare=True)
stab(T_ROSE, [38, 45, 50], 0.8)
note(I.pad([F(26), F(33), F(38)], 1.6, 0.2, r, att=0.05, rel=1.0, warm=300), T_STRANG); note(I.timpani(F(29), 0.8, r, dur=1.4), T_STRANG)
sec("angry march; dark chord on 'strangled'", 39.0, 44.8)
# 44.8-51.5 the explanation: low pulse; glock on 'damnatio memoriae'; soft stab on 'erase'
note(I.pad([F(38), F(45), F(50), F(53)], 6.6, 0.12, r, att=1.0, rel=0.5, warm=500), 44.9)
for k in range(8): note(I.timpani(F(38), 0.22 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 45.0 + k * 0.8)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), T_DAMN + k * 0.08, 0.15 * (-1) ** k)
stab(T_ERASE, [50, 57, 62], 0.45, "horn")
sec("explanation pulse; glock on 'damnatio memoriae'", 44.9, 51.5)
# 51.5-59.5 the ending: a bright, pompous little fanfare; a music-box button on 'needed saying'
oompah(52.2, 56.6, ["C", "G7", "C", "G7", "C"], 0.45, bpm=108, tune=[72, 72, 76, 79, 77, 76, 74, 72], lead="horn")
stab(T_BANNED, [48, 55, 60, 64], 0.6, "horn")
for k, m in enumerate([84, 79, 76, 72]): note(I.musicbox(F(m), 0.35, r, dur=1.4), T_SAYING + 0.18 * k, 0.15 * (-1) ** k)
sec("bright fanfare; music-box button on 'needed saying'", 52.2, 59.5)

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
WHIPS = [128, 232, 335, 400, 470, 555, 650, 785, 905, 995, 1075, 1170, 1262, 1345, 1545]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
def zing():
    n = ns(0.35); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * (3200 + 2400 * tt) * tt) * np.exp(-tt / 0.08) * 0.5 + hp(colored(n, r, 0.3), 4000) * np.exp(-tt / 0.03) * 0.4
def toll(f0=196.0):
    n = ns(3.0); tt = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * f0 * m * tt) * np.exp(-tt / d) * a for m, d, a in [(1, 2.2, 0.6), (2.4, 1.2, 0.3), (3.0, 0.8, 0.2), (4.2, 0.5, 0.12)]) * 0.7
# hook: the hall murmur, the gavel
murmur(0.0, 4.2, 0.12, 5); fx(G.hammer_hit(r, 1.0), T_LOST, -0.1, 0.8, name="gavel")
# graveyard: night wind, a distant bell toll
bed(G.breeze(7.2, r, 0.5), 4.2, 11.2, 0.4, name="night wind"); fx(toll(), 5.0, 0.3, 0.35, name="distant bell")
# hall: murmur under Stephen
murmur(7.8, 11.2, 0.1, 4)
# the dig: pick hits and dirt
for k in range(8): fx(G.hammer_hit(r, 0.5), 11.3 + 0.27 * k, 0.2 * (-1) ** k, 0.35)
bed(lp(colored(ns(2.2), r, -0.3), 900) * 0.4, 11.2, 13.4, 0.3, name="dirt")
# robes, propping: cloth swish, a creak of the throne
fx(G.whoosh(0.4, r, 0.4, 600, 3000), T_ROBES - 0.1, 0.0, 0.4); fx(G.creak(0.8, r), 14.4, 0.0, 0.5, name="throne creak")
# the trial: hall murmur, gavel taps, shouts
murmur(15.7, 21.7, 0.14, 6)
for tt in (T_SHOUT, T_BREAK): fx(G.hammer_hit(r, 0.8), tt, -0.2, 0.6)
# 'can't talk': silence but a creak as he slumps; the deacon's steps
fx(G.creak(0.8, r), 22.3, 0.0, 0.5)
t = 23.3
while t < 24.0: fx(G.stroll_step(r, 0.6), t, 0.3, 0.3); t += 0.22
# the verdict: gavel slam, gasps
fx(G.hammer_hit(r, 1.2), T_GUILTY, -0.1, 1.0, name="gavel slam"); murmur(28.5, 30.0, 0.22, 7)
# the fire: crackle, page flutters, the flare
bed(crackle(5.6), 30.2, 35.8, 0.5, name="brazier crackle")
for k in range(5): fx(paper(0.3), 30.4 + 0.45 * k, 0.3, 0.4)
fx(G.whoosh(0.5, r, 0.6, 200, 1600), T_WIPED - 0.1, 0.0, 0.6, name="fire flare")
# the blade glint
fx(zing(), T_CUT, 0.0, 0.6, name="blade zing")
# the Tiber: river bed, the throw, the splash
bed(G.water_bed(3.0, r) if hasattr(G, "water_bed") else lp(colored(ns(3.0), r, -1.0), 700), 35.8, 38.8, 0.5, name="river")
fx(G.splash_big(r), 37.95, 0.0, 1.0, name="splash")
# the mob: crowd shouts and boots
bed(G.babble(3.8, r, 160, 1.0) if True else 0, 39.0, 42.8, 0.45, name="angry crowd")
for k in range(4): fx(G.whoa(r), 39.4 + 0.8 * k, 0.4 * (-1) ** k, 0.35)
t = 39.0
while t < 42.0: fx(G.boot(r, 0.7), t, float(r.uniform(-0.4, 0.4)), 0.25); t += 0.24
# the cell: drip, a door creak, the candle puff
bed(lp(colored(ns(2.8), r, -1.2), 300) * 0.4, 42.0, 44.8, 0.3, name="cell tone")
for tt in (42.3, 43.1, 43.9): fx(drip(), tt, 0.2, 0.4)
fx(G.creak(1.0, r), 43.6, -0.3, 0.6, name="cell door"); fx(G.whoosh(0.25, r, 0.3, 800, 3000), 44.25, 0.2, 0.3, name="candle out")
# explanation: brush strokes
bed(lp(colored(ns(6.6), r, -1.2), 300) * 0.4, 44.9, 51.5, 0.3, name="night nave tone")
for k in range(9): fx(hp(colored(ns(0.25), r, 0.1), 1200) * np.hanning(ns(0.25)) * 0.4, 47.2 + 0.38 * k, -0.3, 0.35)
# ending: bells, birds, a hammer nailing the notice
fx(toll(262.0), 51.6, 0.2, 0.4, name="church bell")
bed(G.breeze(7.8, r, 0.4) + G.bird_chirps(7.8, r, 0.3), 51.6, 59.4, 0.4, name="morning birds")
for k in range(3): fx(G.hammer_hit(r, 0.6), T_BANNED - 0.1 + 0.2 * k, 0.0, 0.5)
t = 51.6
while t < 55.0: fx(G.stroll_step(r, 0.5), t, -0.2, 0.25); t += 0.32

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
tail = np.ones(N); a = ns(58.4); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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



