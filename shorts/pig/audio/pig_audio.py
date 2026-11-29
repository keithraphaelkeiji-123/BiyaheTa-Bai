# Sound for "The Pig War" (1859): two anthems collide in the hook (an American fife march vs a pompous British horn
# tune), a sneaky pizz map, a happy plucked farm tune, a bang and a sour bargain, a march that grows at each step of
# the escalation, a standoff heartbeat, a dignified chorale with a laughing trombone, lazy camp music, a royal
# fanfare for the Kaiser, the explanation pulse with a rising ladder, and a solemn little call for the pig.
# SFX: whips, sea, birds, oinks and munching, the musket shot, coins, cuffs, boots, ship creaks, cannon wheels,
# wind, crickets, waves, snores, the stamp, ladder pops, the giant oink.
# Output: mix.wav (48 kHz stereo, 67 s), stems/, cues.md. Run: python3 -I pig_audio.py (from this folder)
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
r = rng(1859)

# ---------------------------------------------------------------- music
mus = np.zeros((2, N))
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
CH = {"F": [41, 53, 57, 60], "C7": [36, 52, 55, 58], "Bb": [46, 50, 53, 58], "Dm": [38, 50, 53, 57], "Gm": [43, 50, 55, 58],
      "A7": [45, 49, 52, 55], "C": [36, 52, 55, 60], "G7": [43, 50, 53, 59]}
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
MARCH = [72, 72, 74, 76, 77, 76, 74, 72, 71, 72, 74, 71, 67, 67, 67, 0]
def stab(t, ms, vel=0.8, kind="stab"):
    for m in ms: note(I.brass(F(m), 0.45, vel, r, kind=kind), t, 0.1 * (m % 3 - 1))

# 0-5.0 the hook: two anthems collide: a fife march (America) against a pompous horn tune (Britain); stab + oink-whistle on 'pig'
oompah(0.0, 2.2, ["C", "G7"], 0.45, bpm=120, tune=MARCH, lead="fife", snare=True)
oompah(2.2, 4.3, ["F", "C7"], 0.45, bpm=100, tune=[65, 69, 72, 69, 70, 74, 72, 67], lead="horn", snare=True)
stab(4.46, [36, 48, 52]); note(I.cymbal(0.5, r, dur=1.2), 4.46, 0.2)
t0, w = I.whistle([(4.5, 0.12, 84, 0.9), (4.62, 0.12, 80, 0.8)], r, gate=1.0); note(w, t0, 0.0, 0.45)
sec("anthems collide; stab + oink whistle on 'pig'", 0, 5.0)
# 5.0-10.0 the map: sneaky pizz; glock plinks as the flags plant
spy(5.0, 9.9, 0.42, bpm=112, base=2)
for k, (t, m) in enumerate([(6.08, 84), (6.25, 88), (8.2, 79), (9.0, 76)]): note(I.glock(F(m), 0.5, r, dur=0.8), t, 0.2 * (-1) ** k)
sec("sneaky pizz; plinks on the claims", 5.0, 10.0)
# 10.0-15.3 the farm: a happy banjo-ish pluck tune; record-scratch stop on 'potatoes'
for k, m in enumerate([67, 71, 74, 71, 72, 76, 74, 71, 67, 71, 74, 79, 78, 74, 72, 71] * 2):
    tt = 10.0 + k * 0.17
    if tt < 14.3: note(I.pluck(F(m), 0.3, r, dur=0.25, bright=0.9), tt, 0.15 * (-1) ** k); note(I.pluck(F([43, 50][k % 2]), 0.3, r, dur=0.25, bright=0.4), tt, -0.15) if k % 2 == 0 else None
stab(14.34, [43, 49, 55], 0.7)
sec("happy pluck tune; stab on 'potatoes'", 10.0, 15.3)
# 15.3-22.0 shot and money: silence after the bang, then a tiptoe pizz bargain, a sour horn on 'hundred', a tense pad on 'arrest'
for k, m in enumerate([72, 0, 74, 0, 76]):
    if m: note(I.pluck(F(m), 0.3, r, dur=0.3, bright=0.7), 16.5 + k * 0.25, 0.2)
note(I.brass(F(44), 0.7, 0.7, r, kind="horn", fall=-1.0), 19.41, 0.0); note(I.brass(F(50), 0.7, 0.6, r, kind="horn"), 19.41, 0.1)
note(I.pad([F(50), F(53), F(56), F(59)], 1.6, 0.12, r, att=0.1, rel=0.4, warm=1200, trem=lambda t: 0.7 + 0.3 * np.sin(2 * np.pi * 9 * t)), 20.8)
sec("bang silence; bargain pizz; sour horn on 'hundred'; tense on 'arrest'", 16.4, 22.2)
# 22.0-29.3 escalation 1: a march that gets bigger at each step (army, warships, soldiers, cannons)
oompah(22.05, 24.4, ["C", "G7"], 0.45, bpm=120, tune=MARCH, lead="fife", snare=True)
oompah(24.4, 26.2, ["F", "C7"], 0.55, bpm=120, tune=[65, 69, 72, 69, 70, 74, 72, 67], lead="horn", snare=True)
note(I.cymbal(0.5, r, dur=1.0), 25.39, 0.2)
oompah(26.2, 28.5, ["C", "G7"], 0.62, bpm=126, tune=MARCH, lead="horn", snare=True)
stab(28.54, [36, 43, 48, 55], 0.9); note(I.timpani(F(36), 0.8, r, dur=1.2), 28.54); note(I.cymbal(0.7, r, dur=1.4), 28.54, 0.2)
sec("a march that grows at each step; big hit on 'cannons'", 22.05, 29.3)
# 29.3-33.6 the standoff: tremolo pad + heartbeat timpani; sting on 'pig'
note(I.pad([F(50), F(53), F(56), F(59)], 3.6, 0.13, r, att=0.3, rel=0.4, warm=1200, trem=lambda t: 0.7 + 0.3 * np.sin(2 * np.pi * 9 * t)), 29.4)
for k in range(9): note(I.timpani(F(38), 0.3 + 0.04 * k, r, dur=0.4), 29.5 + k * 0.38)
stab(32.93, [37, 43, 49], 0.8); note(I.glock(F(85), 0.4, r, dur=1.0), 32.93, 0.2)
sec("standoff tremolo + heartbeat; sting on 'dead pig'", 29.4, 33.6)
# 33.6-42.0 the twist: the band stops; a dignified horn chorale; a laughing trombone on 'squabble about a pig'
for k, (m, d) in enumerate([(60, 0.9), (64, 0.9), (67, 0.9), (65, 1.2), (64, 0.9), (62, 1.2)]):
    note(I.brass(F(m - 12), d, 0.5, r, kind="horn"), 35.0 + sum(x[1] for x in [(60, 0.9), (64, 0.9), (67, 0.9), (65, 1.2), (64, 0.9), (62, 1.2)][:k]), 0.1)
for k, m in enumerate([55, 57, 55, 57, 55]): note(I.brass(F(m - 12), 0.16, 0.6, r, kind="horn"), 40.5 + k * 0.17, 0.0)
note(I.brass(F(41), 0.6, 0.6, r, kind="horn", fall=-2.0), 41.35, 0.0)
sec("stop; dignified chorale; laughing trombone on 'squabble about a pig'", 34.4, 42.0)
# 42.0-46.6 twelve years: lazy camp waltz; a ding on 'twelve years'
lazy(42.1, 46.5)
for k, m in enumerate([84, 88, 91]): note(I.glock(F(m), 0.45, r, dur=1.0), 45.64 + 0.07 * k, 0.1)
sec("lazy camp music; ding on 'twelve years'", 42.1, 46.6)
# 46.6-51.4 the Kaiser: pompous royal fanfare; stamp hit on 'decide'; bright chord on 'America'
for dt, m, d in [(0, 60, 0.2), (0.2, 64, 0.2), (0.4, 67, 0.2), (0.6, 72, 0.7)]: note(I.brass(F(m), d, 0.6, r, kind="horn"), 46.7 + dt, 0.1)
note(I.timpani(F(36), 0.6, r, dur=1.0), 46.7)
stab(48.75, [36, 48, 55], 0.8); note(I.cymbal(0.6, r, dur=1.2), 48.75, 0.2)
for m in (48, 60, 64, 67, 72): note(I.brass(F(m), 0.9, 0.55, r, kind="horn" if m > 50 else "tuba"), 50.55, 0.0)
sec("royal fanfare; hit on 'decide'; bright chord on 'America'", 46.7, 51.5)
# 51.5-61.3 the explanation: low pulse; glock sting on 'escalation spiral'; rising plucks for the ladder; hit on 'huge'
note(I.pad([F(38), F(45), F(50), F(53)], 9.8, 0.13, r, att=1.0, rel=0.5, warm=500), 51.6)
for k in range(10): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 51.8 + k * 0.82)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 54.2 + k * 0.08, 0.15 * (-1) ** k)
for k, (t, m) in enumerate([(55.69, 62), (56.07, 65), (56.6, 69), (57.32, 72), (58.0, 76)]): note(I.pluck(F(m), 0.4, r, dur=0.35, bright=0.8), t, 0.2 * (-1) ** k)
stab(60.42, [36, 43, 48, 55], 0.9); note(I.cymbal(0.8, r, dur=1.6), 60.42, 0.2); note(I.timpani(F(36), 0.8, r, dur=1.4), 60.42)
sec("explanation pulse; sting on 'escalation spiral'; rising ladder; hit on 'huge'", 51.6, 61.3)
# 61.3-67.0 one casualty: a solemn little trumpet call (taps-like, original), then the oink-whistle button
for k, (m, d) in enumerate([(60, 0.35), (60, 0.2), (65, 0.9), (60, 0.35), (65, 0.2), (69, 1.0)]):
    note(I.brass(F(m), d, 0.45, r, kind="horn"), 61.5 + [0, 0.4, 0.62, 1.6, 2.0, 2.24][k], 0.1)
t0, w = I.whistle([(64.75, 0.12, 84, 0.9), (64.87, 0.14, 80, 0.8)], r, gate=1.0); note(w, t0, 0.0, 0.5)
note(I.brass(F(36), 0.3, 0.75, r, kind="tuba"), 65.6, 0.0); note(sum(I.pluck(F(m), 0.3, r, dur=0.6) for m in (52, 55, 58)), 65.6, 0.2)
note(I.brass(F(41), 0.5, 0.85, r, kind="tuba"), 65.95, 0.0); note(sum(I.pluck(F(m), 0.35, r, dur=0.8) for m in (53, 57, 60, 65)), 65.95, 0.2)
sec("solemn little trumpet call; oink whistle on 'pig'; button ending", 61.5, 66.8)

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

def oink(pitch=1.0):
    n = ns(0.35); tt = np.arange(n) / SR; f = (260 + 120 * np.sin(np.pi * tt / 0.35)) * pitch
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5 + bp(colored(n, r, 0), 300, 2500) * 0.6
    return bp(x, 250, 2200) * np.sin(np.pi * tt / 0.35) ** 0.5 * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 22 * tt))) * 0.7
def munch():
    n = ns(0.12); tt = np.arange(n) / SR
    return bp(colored(n, r, 0.1), 600, 4000) * np.exp(-tt / 0.03) * 0.7
def gunshot():
    n = ns(1.2); tt = np.arange(n) / SR
    return (lp(colored(n, r, -0.3), 3000) * np.exp(-tt / 0.05) + lp(colored(n, r, -1.0), 400) * np.exp(-tt / 0.35) * 0.6) * 1.2
def boom():
    n = ns(1.6); tt = np.arange(n) / SR
    return (lp(colored(n, r, -1.0), 250) * np.exp(-tt / 0.4) + np.sin(2 * np.pi * 48 * tt) * np.exp(-tt / 0.3)) * 1.0
def coins():
    out = np.zeros(ns(0.6))
    for k in range(5): x = G.clink(r, 2600 + 300 * k, dur=0.1, bright=1.2); i = ns(0.08 * k); out[i:i + len(x)] += x[: len(out) - i]
    return out

WHIPS = [150, 300, 460, 550, 660, 730, 800, 870, 1005, 1250, 1395, 1540, 1680, 1840]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
# the island: sea + gulls, wind; the pig grunting and munching
bed(G.water_bed(5.0, r, 0.5, 0.5), 0.0, 5.0, 0.25, name="sea"); bed(G.breeze(10.0, r, 0.5), 0.0, 10.0, 0.25)
bed(G.bird_chirps(15.0, r, 0.4), 0.0, 15.0, 0.25, name="birds")
for t in (1.2, 3.0, 11.0, 12.6, 13.7): fx(oink(1.0 + 0.1 * (t % 2)), t, -0.2, 0.5)
cues.append("| sfx | pig oinks | 1.2-13.7 s |")
for k in range(10): fx(munch(), 10.4 + 0.45 * k, -0.2, 0.4)
fx(paper(0.3), 6.1, 0.0, 0.5, name="flags plant")
# the shot: bang + echo; coins; the company man; arrest
fx(gunshot(), 15.6, 0.1, 1.0, name="musket shot"); fx(G.oof(r, "oof"), 15.75, -0.2, 0.15)
fx(coins(), 17.1, 0.1, 0.6, name="coins ($10)"); fx(paper(0.3), 19.4, -0.1, 0.6, name="bill snap ($100)")
for k in range(3): fx(G.clink(r, 1200 + 200 * k, dur=0.2, bright=0.7), 21.25 + 0.1 * k, 0.0, 0.5)
cues.append("| sfx | handcuff clinks | 21.25 s |")
# the build-up: marching boots, ship creaks + waves, more boots, cannon wheels + thump
for k in range(10): fx(G.boot(r, 0.9), 22.05 + k * 0.17, 0.3, 0.35)
cues.append("| sfx | boots (army) | 22.05 s |")
bed(G.water_bed(2.4, r, 1.0, 0.7), 24.3, 26.6, 0.4); fx(G.creak(0.8, r, 70, 120), 24.6, -0.2, 0.4, name="ship timbers"); fx(boom(), 25.39, -0.3, 0.5, name="ship's cannon salute (far)")
for k in range(12): fx(G.boot(r, 1.0), 26.3 + k * 0.15, 0.3, 0.4)
fx(G.creak(0.9, r, 60, 100), 27.9, 0.2, 0.5, name="cannon wheels"); fx(G.push_thump(r), 28.54, 0.0, 0.8, name="cannon thump")
# the standoff: wind, a single cricket; the twist: the band stop
bed(G.breeze(4.3, r, 0.9), 29.3, 33.6, 0.4, name="standoff wind"); bed(G.crickets(4.3, r, 1), 29.3, 33.6, 0.15)
fx(G.whoosh(0.25, r, 0.2, 1500, 300), 33.7, 0.0, 0.5, name="record stop")
# the beach: waves, gulls; the camps: snores, a harmonica-ish hum; the hall: echoey room
bed(G.water_bed(8.4, r, 0.8, 0.6), 33.6, 42.0, 0.35, name="beach waves")
bed(G.bird_chirps(4.6, r, 0.5), 42.0, 46.6, 0.25); murmur(42.0, 46.6, 0.1, 4)
for k in range(3): fx(G.oof(r, "oof", base=90, scale=0.9), 43.4 + 1.0 * k, -0.4 + 0.4 * k, 0.12)
cues.append("| sfx | snores | 43.4 s |")
bed(lp(colored(ns(4.8), r, -1.2), 300) * 0.4, 46.6, 51.4, 0.4, name="hall tone")
fx(stamp(), 48.75, 0.0, 0.9, name="Kaiser's stamp")
# the explanation: fog wind; pops for each step; the big pig 'boom'
bed(lp(colored(ns(9.8), r, -1.2), 300) * 0.6, 51.5, 61.3, 0.5, name="fog wind")
for t in (55.69, 56.07, 56.6, 57.32, 58.0): fx(pop_snd(), t, 0.0, 0.6)
cues.append("| sfx | ladder pops | 55.69-58.0 s |")
fx(oink(0.7), 60.45, 0.0, 0.9, name="giant oink"); fx(G.whoosh(0.6, r, 0.5, 200, 1500), 60.3, 0.0, 0.6)
# the ending: breeze, birds; a last tiny oink
bed(G.breeze(5.6, r, 0.5), 61.3, 66.9, 0.25); bed(G.bird_chirps(5.6, r, 0.3), 61.3, 66.9, 0.2)
fx(oink(1.4), 64.78, 0.0, 0.35, name="tiny oink (ghost)")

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
tail = np.ones(N); a = ns(66.4); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
