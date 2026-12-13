# Sound for "The 1904 Olympic Marathon": a snare-roll hook with a skull sting, a 1904 brass-band oompah for the race, a sneaky
# pizzicato for Sullivan, a lazy tune for the orchard nap, a banjo chase for the dogs, fanfares at the stadium, a dark pad
# for the dose and the loophole, a slow music box on the porch and a last oompah for Boston.
# Output: mix.wav, stems/, cues.md. Run: python3 -I mara_audio.py
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2025
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1904)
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



T_RAT, T_AND, T_WIN, T_STL, T_HEAT, T_CARS, T_DUST = 2.89, 4.5, 5.98, 7.89, 10.59, 12.38, 13.67
T_SULL, T_DEHY, T_ONE, T_TWELVE, T_32, T_ONLY, T_14 = 15.4, 17.35, 19.35, 20.53, 21.84, 23.27, 23.61
T_CUBAN, T_ORCH, T_ATE, T_ROTTEN, T_NAP, T_STILL, T_FOURTH = 24.97, 27.38, 27.93, 28.57, 29.87, 30.07, 31.52
T_SA, T_CHASED, T_DOGS, T_FRED, T_CROSSED, T_CHEER, T_BUT, T_CAR, T_ELEVEN = 32.3, 34.87, 36.88, 37.75, 38.14, 40.25, 40.59, 42.3, 43.22
T_GOLD, T_HICKS, T_STRYCH, T_EGG, T_BRANDY, T_GOING, T_END, T_CARRY = 44.91, 45.83, 47.79, 49.86, 50.59, 51.51, 52.59, 53.73
T_HOW, T_WELL, T_LOOP, T_NOTHING, T_NOBODY, T_YET, T_NEVER, T_LORZ2, T_BOSTON, T_FOOT = 54.92, 56.33, 57.1, 57.92, 59.4, 60.72, 61.65, 63.7, 64.12, 65.11

# 0-4.4 hook: a snare roll over low tuba; a minor horn sting + timpani on 'rat poison'
for tt, vv in I.snare_roll(0.1, T_RAT - 0.05, 0.1, 0.45, r, rate=22.0): note(I.snare(vv, r, dur=0.12, tune=1.0, snappy=0.7), tt, -0.05)
for k, m in enumerate([38, 38, 41, 37]): note(I.brass(F(m), 0.4, 0.45 + 0.05 * k, r, kind="tuba"), 0.1 + 0.68 * k, -0.1)
stab(T_RAT, [37, 44, 49, 52], 0.8, "horn"); note(I.timpani(F(37), 0.9, r, dur=1.4), T_RAT)
note(I.pad([F(37), F(44), F(49)], 1.5, 0.1, r, att=0.2, rel=0.4, warm=500), T_RAT + 0.2)
sec("snare roll; horn sting on 'rat poison'", 0, 4.4)
# 4.4-6.7 'and it helped him win': a bright fanfare and a cymbal
for k, m in enumerate([65, 69, 72, 77]): note(I.brass(F(m - 12), 0.2 if k < 3 else 0.7, 0.6, r, kind="horn"), T_AND + 0.12 * k, 0.1)
stab(T_WIN, [41, 53, 57, 60], 0.8); note(I.cymbal(0.6, r, dur=1.6), T_WIN, 0.2)
sec("fanfare + cymbal on 'win'", 4.4, 6.7)
# 6.7-14.3 the race: a 1904 brass-band oompah with fife tune
oompah(6.75, 14.2, ["F", "C7", "F", "C7", "Bb", "F", "C7", "F"], 0.42, bpm=124, tune=[72, 69, 65, 69, 72, 74, 72, 69], lead="fife", snare=True)
sec("brass-band oompah for the race", 6.75, 14.2)
# 14.3-21.6 Sullivan: the sneaky pizzicato; a single glock 'ding' on 'one'; a sad wah on 'twelve miles'
spy(14.3, 21.5, 0.45, bpm=116)
note(I.glock(F(84), 0.5, r, dur=1.4), T_ONE, 0.15)
wah(T_TWELVE + 0.1, 58, 0.5)
sec("spy pizz for Sullivan; ding on 'one'; wah on 'twelve miles'", 14.3, 21.6)
# 21.6-24.8 the start: a snare drive; a deflating trombone on 'only fourteen'
for k in range(10): note(I.snare(0.3 + 0.02 * k, r, dur=0.12, tune=1.0, snappy=0.7), T_32 + 0.15 * k, -0.05)
for k in range(5): note(I.brass(F([41, 43, 45, 46, 48][k]), 0.2, 0.5, r, kind="stab"), T_32 + 0.28 * k, 0.1)
wah(T_14 + 0.1, 53, 0.55)
sec("snare drive at the start; wah on 'only fourteen'", 21.6, 24.8)
# 24.8-32.0 Carvajal: a lazy tune; a sour horn on 'rotten'; quick happy plucks on 'still finished fourth'
lazy(24.85, 29.8, 0.42)
stab(T_ROTTEN, [40, 46, 51], 0.5, "horn")
for k, m in enumerate([65, 69, 72, 77, 81]): note(I.pluck(F(m), 0.45, r, dur=0.2, bright=0.8), T_STILL + 0.3 + 0.12 * k, 0.15 * (-1) ** k)
oompah(30.9, 31.95, ["F", "C7"], 0.35, bpm=130)
note(I.glock(F(84), 0.45, r, dur=1.0), T_FOURTH, 0.1)
sec("lazy tune; sour horn on 'rotten'; plucks + glock on 'fourth'", 24.85, 32.0)
# 32.0-37.3 the dogs: a fast banjo chase with snare
banjo(32.05, 37.2, ["Dm", "A7", "Dm", "A7", "Gm", "Dm", "A7", "Dm"], 0.45, bpm=176)
for k in range(34): note(I.snare(0.22, r, dur=0.1, tune=1.0, snappy=0.7), 32.05 + 0.15 * k, -0.05)
stab(T_DOGS, [38, 45, 50], 0.55)
sec("banjo chase for the dogs", 32.05, 37.3)
# 37.3-40.5 Lorz at the finish: a fanfare and cymbal on 'crossed'
for k, m in enumerate([60, 65, 69, 72]): note(I.brass(F(m - 12), 0.18, 0.55, r, kind="horn"), 37.4 + 0.13 * k, 0.1)
oompah(37.95, 40.5, ["F", "Bb", "C7", "F"], 0.4, bpm=124, tune=[77, 72, 69, 72, 77, 81, 77, 72], lead="horn")
note(I.cymbal(0.7, r, dur=1.8), T_CROSSED + 0.3, 0.2)
sec("fanfare for Lorz", 37.3, 40.5)
# 40.5-44.3 'but he had ridden in a car': the music stops dead, then the sneaky pizz
spy(40.75, 44.2, 0.42, bpm=116, base=-2)
sec("stop on 'but'; sneaky pizz for the car", 40.6, 44.3)
# 44.3-46.5 the gold goes to Hicks: a wobbly fanfare
for k, m in enumerate([65, 69, 72, 77]): note(I.brass(F(m - 12), 0.22, 0.5, r, kind="horn"), 44.5 + 0.15 * k, 0.1)
stab(T_HICKS, [41, 53, 57, 60], 0.6)
sec("wobbly fanfare for Hicks", 44.3, 46.5)
# 46.5-52.0 the dose: a dark pad and pizzicato; stings on 'strychnine' and 'brandy'
note(I.pad([F(38), F(45), F(50), F(53)], 5.6, 0.12, r, att=0.4, rel=0.6, warm=600), 46.5)
for k in range(13): note(I.pluck(F([50, 53, 57, 53][k % 4]), 0.32, r, dur=0.18, bright=0.5), 46.55 + 0.42 * k, 0.2 * (-1) ** k)
stab(T_STRYCH, [37, 44, 49], 0.6, "horn"); note(I.timpani(F(37), 0.6, r, dur=1.0), T_STRYCH)
note(I.glock(F(79), 0.35, r, dur=0.8), T_EGG, 0.15); note(I.glock(F(74), 0.35, r, dur=0.8), T_BRANDY, -0.15)
sec("dark pad + pizz for the dose; stings", 46.5, 52.0)
# 52.0-54.7 the big finish: a grand wobbly march, timpani, cymbal on 'carrying'
oompah(52.05, 54.65, ["F", "C7", "F", "C7"], 0.5, bpm=100, tune=[72, 69, 65, 69, 72, 74, 72, 69], lead="horn", snare=True)
note(I.timpani(F(41), 1.0, r, dur=1.4), T_CARRY); note(I.cymbal(0.85, r, dur=2.0), T_CARRY, -0.2); stab(T_CARRY, [41, 48, 53, 57], 0.8)
sec("grand march; cymbal on 'carrying'", 52.0, 54.7)
# 54.7-61.2 the loophole: a low pad and plucks; a horn sting on 'loophole'; a little shrug of plucks on 'yet'
note(I.pad([F(38), F(45), F(50), F(53)], 6.4, 0.12, r, att=0.5, rel=0.8, warm=600), 54.8)
for k in range(15): note(I.pluck(F([50, 57, 53, 57][k % 4]), 0.3, r, dur=0.2, bright=0.5), 54.85 + 0.42 * k, 0.2 * (-1) ** k)
stab(T_LOOP, [43, 50, 55], 0.6, "horn"); wah(T_YET, 58, 0.4)
sec("low pad + plucks; sting on 'loophole'; wah on 'yet'", 54.7, 61.2)
# 61.2-64.0 the porch: a slow music box
for k, m in enumerate([72, 69, 65, 67, 69, 65]): note(I.musicbox(F(m), 0.3, r, dur=1.4), 61.3 + 0.45 * k, 0.15 * (-1) ** k)
note(I.pad([F(41), F(48), F(53)], 2.8, 0.09, r, att=0.4, rel=0.8, warm=500), 61.25)
sec("slow music box on the porch", 61.2, 64.0)
# 64.0-67.5 Boston: the oompah returns; a final stab on 'On foot.'
oompah(63.85, 65.05, ["F", "C7"], 0.42, bpm=124, tune=[72, 69, 65, 69], lead="fife", snare=True)
stab(T_FOOT, [41, 53, 57, 60], 0.85); note(I.cymbal(0.6, r, dur=2.0), T_FOOT, 0.2); note(I.timpani(F(41), 0.8, r, dur=1.6), T_FOOT)
sec("last oompah; final stab on 'On foot.'", 63.85, 67.5)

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
WHIPS = [140, 235, 380, 490, 640, 700, 790, 890, 1065, 1200, 1310, 1450, 1535]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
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
# ---- the road: dry wind, footsteps, the trainer's spoon, a crawling car ----
bed(G.breeze(4.4, r, 0.4, gust=0.3), 0.0, 4.4, 0.3, name="dry wind")
feet(0.0, 4.4, 1.6, 0.25)
fx(engine(4.4, 40.0), 0.0, -0.4, 0.25, name="car idling behind")
fx(G.clink(r), 2.4, 0.2, 0.4, name="spoon"); fx(gulp(), T_RAT + 0.1, 0.0, 0.5, name="gulp")
# ---- the stadium win ----
crowd(4.4, 6.7, 0.5); fx(roar(2.2), T_WIN - 0.3, 0.0, 0.5, name="crowd roar")
# ---- the race: wind, many feet, two cars; the foreground car roars past and honks; coughing ----
bed(G.breeze(7.6, r, 0.5, gust=0.4), 6.7, 14.3, 0.3)
feet(6.7, 14.3, 5.0, 0.3, 0.4)
fx(engine(4.3, 44.0), 6.7, -0.6, 0.3)
passby(T_CARS - 0.4, 2.0, 0.8, -0.8, 0.8, 50.0); fx(horn(0.35, 380.0), T_CARS - 0.1, 0.3, 0.6, name="horn"); fx(horn(0.3, 380.0), T_CARS + 0.35, 0.0, 0.5)
for k in range(4): fx(cough(), T_DUST - 0.2 + 0.3 * k, 0.3 * (-1) ** k, 0.45)
# ---- Sullivan; the water station; the start; the dropouts ----
bed(G.breeze(7.3, r, 0.4) + G.bird_chirps(7.3, r, 0.2), 14.3, 21.6, 0.25)
feet(14.3, 18.0, 4.0, 0.22, 0.3)
fx(paper(0.3), T_DEHY - 0.3, 0.1, 0.4, name="clipboard")
fx(gulp(), 18.3, 0.0, 0.5, name="gulp"); fx(gulp(), 18.8, 0.0, 0.45); fx(G.clink(r), 19.2, 0.1, 0.35)
crowd(21.6, 23.3, 0.35); fx(shot(), T_32 - 0.1, -0.2, 0.9, name="starting pistol"); feet(T_32, 23.3, 8.0, 0.35, 0.5)
bed(G.breeze(1.6, r, 0.4), 23.3, 24.9, 0.3); fx(cough(), 23.8, 0.2, 0.4); fx(thud(), 23.4, -0.2, 0.3)
# ---- the orchard: birds, the apple, the crunch, the nap, the dash ----
bed(G.bird_chirps(7.2, r, 0.35) + G.breeze(7.2, r, 0.3), 24.8, 32.0, 0.3, name="orchard birds")
fx(G.creak(0.3, r), T_ORCH, 0.1, 0.3, name="branch"); fx(crunch(), T_ATE + 0.05, 0.0, 0.6, name="apple crunch")
fx(gurgle(0.5), T_ROTTEN + 0.1, 0.0, 0.4, name="stomach")
fx(snore(1.2), 29.1, 0.0, 0.45, name="snore"); fx(snore(0.9), 30.2 - 0.95, 0.0, 0.3)
fx(boing(), T_STILL + 0.05, 0.0, 0.5, name="wakes"); feet(30.45, 31.6, 6.0, 0.35); fx(slide(0.4), 30.45, 0.3, 0.4)
# ---- the dogs ----
bed(G.breeze(5.3, r, 0.5), 32.0, 37.3, 0.25)
feet(32.0, 37.3, 7.0, 0.35); paws(32.0, 37.3, 8.0, 0.3)
for k in range(9): fx(bark(520 + 80 * (k % 3)), 32.3 + 0.55 * k + 0.1 * (k % 2), 0.3 * (-1) ** k, 0.55)
# ---- Lorz at the finish ----
crowd(37.3, 40.6, 0.45); feet(37.3, 38.4, 5.5, 0.3); fx(pop_snd(), T_CROSSED + 0.25, 0.0, 0.5, name="tape snaps"); fx(roar(2.4), T_CROSSED + 0.2, 0.0, 0.65, name="crowd roar")
# ---- the car ride ----
fx(screech(0.4), T_BUT - 0.05, 0.0, 0.35, name="record stop")
fx(engine(3.8, 46.0), 40.5, -0.2, 0.45, name="car"); feet(40.6, 44.3, 4.0, 0.2, 0.3); fx(horn(0.25, 420.0), T_CAR + 0.1, 0.2, 0.45)
# ---- the gold ----
crowd(44.3, 46.5, 0.35); fx(slide(0.5), T_GOLD + 0.05, -0.3, 0.4, name="wreath tossed")
# ---- the dose ----
bed(G.breeze(5.5, r, 0.4), 46.5, 52.0, 0.25); feet(46.5, 52.0, 1.6, 0.25)
fx(G.clink(r), T_STRYCH, 0.2, 0.4); fx(clack(), T_EGG, 0.2, 0.55, name="egg crack"); fx(plop(0.4), T_EGG + 0.2, 0.2, 0.4)
fx(gurgle(0.7), T_BRANDY, 0.2, 0.45, name="pour"); fx(gulp(), T_GOING - 0.3, 0.0, 0.5)
# ---- the big finish ----
crowd(52.0, 54.7, 0.5); fx(roar(2.6), 52.3, 0.0, 0.6); feet(52.0, 54.7, 2.4, 0.3)
fx(flashpop(), 52.9, 0.3, 0.6, name="flash powder"); fx(flashpop(), 53.85, -0.3, 0.6)
# ---- the office at night ----
bed(lp(colored(ns(6.5), r, -1.2), 250) * 0.35, 54.7, 61.2, 0.3, name="night office")
t = 54.8
while t < 61.2: fx(tick(int((t - 54.8) * 2) % 2), t, 0.4, 0.15); t += 0.5
fx(paper(0.4), T_LOOP - 0.1, 0.0, 0.55, name="book opens")
for k in range(6): fx(paper(0.15), 57.9 + 0.23 * k, 0.1 * (-1) ** k, 0.35)
# ---- the porch ----
bed(G.breeze(2.8, r, 0.3) + G.bird_chirps(2.8, r, 0.15), 61.2, 64.0, 0.3)
for k in range(4): fx(G.creak(0.5, r), 61.4 + 0.7 * k, 0.1, 0.3, name="rocking chair")
# ---- Boston ----
crowd(63.9, 67.5, 0.4); feet(63.9, 66.5, 2.6, 0.35); fx(horn(0.3, 440.0), 64.6, -0.3, 0.45, name="horn offer"); fx(roar(2.0), T_FOOT, 0.0, 0.5)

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
tail = np.ones(N); a = ns(66.0); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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






