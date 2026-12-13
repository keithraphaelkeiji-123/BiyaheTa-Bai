# Sound for "The Horse Flu and the Great Boston Fire" (1872): an ominous fire pad with a comic sneeze sting, a cheerful
# clip-clop polka, a sad wobbly flu tune that stalls on 'halt', a determined firehouse march, urgent fire music with a
# straining tuba for the men hauling, a tired heroic horn and a sad chorale over the ruins, the explanation pulse with
# domino plucks, and a tiptoe build into a giant ACHOO hit on 'fire'.
# SFX: whips, fire roar and crackle, sneezes, hooves, fire bells, coughs, wind, boots, grunts, rope creaks, timber
# cracks, domino clacks.
# Output: mix.wav (48 kHz stereo, 68.5 s), stems/, cues.md. Run: python3 -I boston_audio.py (from this folder)
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2055
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1872)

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

# 0-5.8 the hook: ominous low brass and timpani over the fire; a comic stab + whistle on the horse's 'cold'
note(I.pad([F(38), F(45), F(50), F(53)], 4.4, 0.13, r, att=0.4, rel=0.5, warm=600), 0.1)
for k in range(5): note(I.timpani(F(38), 0.35 + 0.05 * k, r, dur=0.6), 0.3 + k * 0.85)
stab(4.56, [43, 49, 55], 0.75); t0, w = I.whistle([(4.6, 0.15, 86, 0.8), (4.75, 0.25, 74, 0.7)], r, gate=1.0); note(w, t0, 0.0, 0.4)
sec("ominous fire pad; stab + whistle on 'cold'", 0, 5.8)
# 5.8-11.4 horses did everything: a cheerful clip-clop polka; brass on 'fire engines'
oompah(5.85, 10.6, ["F", "C7", "F", "C7", "Bb", "F", "C7", "F"], 0.5, bpm=126, tune=[72, 76, 79, 76, 77, 74, 72, 67], lead="fife", snare=True)
stab(10.9, [53, 57, 60, 65], 0.7, "horn")
sec("cheerful clip-clop polka; brass on 'fire engines'", 5.85, 11.4)
# 11.4-21.0 the flu: a sad, wobbly minor tune; a sneeze sting; the band stalls on 'halt'
lazy(11.5, 16.7, 0.4)
for k, (m, d) in enumerate([(58, 0.3), (57, 0.3), (56, 0.3), (55, 0.9)]): note(I.brass(F(m - 12), d, 0.7, r, kind="horn", fall=(-2.0 if k == 3 else 0.0)), 17.55 + k * 0.3, 0.0)
note(I.pad([F(38), F(45), F(53)], 2.8, 0.1, r, att=0.4, rel=0.5, warm=600), 18.4)
sec("sad wobbly tune; wah-wah stall on 'halt'", 11.5, 21.0)
# 21.0-27.8 the plan: a determined march; fanfare on 'five hundred'; hit on 'by hand'
oompah(21.0, 27.0, ["C", "G7", "C", "G7"], 0.5, bpm=120, tune=MARCH, lead="horn", snare=True)
for dt, m, d in [(0, 60, 0.15), (0.15, 64, 0.15), (0.3, 67, 0.5)]: note(I.brass(F(m), d, 0.6, r, kind="horn"), 23.99 + dt, 0.1)
stab(27.17, [36, 43, 48, 55], 0.85); note(I.cymbal(0.6, r, dur=1.2), 27.17, 0.2)
sec("determined march; fanfare on '500'; hit on 'by hand'", 21.0, 27.8)
# 27.8-40.2 the fire: urgent tremolo strings-pad + racing timpani; stab on 'caught fire'; a straining slow march; stab on 'arrived'
note(I.pad([F(50), F(53), F(56), F(59)], 12.2, 0.13, r, att=0.3, rel=0.5, warm=1200, trem=lambda t: 0.7 + 0.3 * np.sin(2 * np.pi * 9 * t)), 27.9)
stab(30.07, [37, 43, 49], 0.9); note(I.cymbal(0.7, r, dur=1.6), 30.07, 0.2); note(I.timpani(F(37), 0.8, r, dur=1.2), 30.07)
for k in range(14): note(I.timpani(F(38), 0.3 + 0.02 * k, r, dur=0.4), 31.0 + k * 0.36)
for k, m in enumerate([43, 0, 41, 0, 40, 0, 38]):
    if m: note(I.brass(F(m), 0.5, 0.55, r, kind="tuba"), 33.0 + k * 0.4, -0.1)
stab(36.77, [38, 44, 50], 0.8); note(I.cymbal(0.6, r, dur=1.4), 38.2, 0.2)
sec("urgent tremolo + racing drums; stabs on 'caught fire' and 'arrived'", 27.9, 40.2)
# 40.2-50.6 help + aftermath: a tired, heroic horn line; then a quiet sad chorale over the ruins; low hit on 'gone'
for k, (m, d) in enumerate([(60, 0.6), (64, 0.6), (67, 1.0), (65, 0.6), (64, 0.6), (62, 1.2)]):
    note(I.brass(F(m - 12), d, 0.5, r, kind="horn"), 40.3 + sum(x[1] for x in [(60, 0.6), (64, 0.6), (67, 1.0), (65, 0.6), (64, 0.6), (62, 1.2)][:k]), 0.1)
note(I.pad([F(41), F(48), F(53), F(56)], 5.6, 0.12, r, att=1.0, rel=0.8, warm=700), 44.8)
note(I.timpani(F(36), 0.6, r, dur=1.6), 47.78); note(I.glock(F(72), 0.35, r, dur=1.6), 48.5, 0.1)
sec("tired heroic horn; sad chorale; low hit on 'gone'", 40.3, 50.6)
# 50.6-62.0 the explanation: low pulse; glock sting on 'cascading failure'; three domino clacks; hit on 'hole'
note(I.pad([F(38), F(45), F(50), F(53)], 11.3, 0.13, r, att=1.0, rel=0.5, warm=500), 50.7)
for k in range(13): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 50.9 + k * 0.82)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 53.25 + k * 0.08, 0.15 * (-1) ** k)
for k, (t, m) in enumerate([(54.57, 62), (56.21, 65), (57.38, 69), (58.29, 72)]): note(I.pluck(F(m), 0.4, r, dur=0.35, bright=0.8), t, 0.2 * (-1) ** k)
stab(60.38, [36, 43, 48], 0.85); note(I.cymbal(0.6, r, dur=1.2), 60.38, 0.2)
sec("explanation pulse; sting on 'cascading failure'; domino plucks; hit on 'hole'", 50.7, 62.0)
# 62.0-68.5 the button: a tiptoe build 'ah... ahh...', silence, then a big brass + cymbal 'ACHOO' on 'fire'
for k, m in enumerate([60, 62, 64, 65, 67, 69, 71]): note(I.pluck(F(m), 0.25 + 0.03 * k, r, dur=0.2, bright=0.8), 62.4 + k * 0.45, 0.15)
stab(66.03, [36, 43, 48, 55, 60], 0.95); note(I.cymbal(0.9, r, dur=2.0), 66.03, 0.2); note(I.timpani(F(36), 0.9, r, dur=1.6), 66.03)
sec("tiptoe build; big ACHOO hit on 'fire'", 62.4, 68.4)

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

WHIPS = [170, 330, 475, 625, 835, 930, 1080, 1205, 1340, 1520, 1660, 1900]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
# the hook: fire roar + crackle, crowd; the horse's sneeze
bed(roar(5.8) + crackle(5.8, 18), 0.0, 5.8, 0.55, name="fire roar + crackle"); murmur(0.0, 5.8, 0.1, 5)
fx(sneeze(), 4.25, 0.0, 0.9, name="horse sneeze")
# horses did everything: hooves, wheels, street murmur, a fire bell
murmur(5.8, 11.0, 0.12, 6)
t = 5.9
while t < 11.0: fx(hoof(), t, float(r.uniform(-0.4, 0.4)), 0.35); t += 0.25
cues.append("| sfx | clip-clop hooves | 5.9-11 s |")
fx(bell(), 10.7, 0.2, 0.5, name="fire bell")
# the flu: coughs and sneezes in the stable; the stalled street
for k, t in enumerate([11.6, 12.8, 13.9, 15.1, 16.0]): fx(sneeze() if k % 2 else G.oof(r, "oof", base=110, scale=1.3), t, -0.4 + 0.2 * k, 0.4)
cues.append("| sfx | horse sneezes and coughs | 11.6-16 s |")
bed(G.breeze(5.0, r, 0.5), 16.0, 21.0, 0.3, name="empty street wind"); murmur(16.0, 21.0, 0.05, 3)
# the firehouse: room tone, boots lining up
bed(lp(colored(ns(6.9), r, -1.2), 400) * 0.4, 20.9, 27.8, 0.3, name="firehouse tone")
for k in range(12): fx(G.boot(r, 0.9), 24.95 + k * 0.17, 0.2, 0.35)
# the fire: bell clangs, roar grows, crackle; men pulling: grunts, boots, rope creak
for k in range(4): fx(bell(), 28.1 + k * 0.55, 0.3, 0.45)
cues.append("| sfx | alarm bells | 28.1 s |")
bed(roar(12.4) + crackle(12.4, 22), 27.9, 40.3, 0.6, name="fire roar")
fx(G.whoosh(0.8, r, 0.5, 200, 1500), 30.0, 0.0, 0.6, name="flames burst")
for k in range(16): fx(G.boot(r, 1.0), 31.3 + k * 0.3, -0.3, 0.35)
for k in range(5): fx(G.oof(r, "oof"), 31.5 + 0.9 * k, -0.3 + 0.15 * k, 0.22)
fx(G.creak(2.0, r, 60, 90), 32.4, -0.2, 0.3, name="ropes strain")
fx(G.timber_tear(r), 38.3, 0.2, 0.5, name="timber cracks as fire jumps")
# help from other towns: tired boots; the ruins: wind, embers
for k in range(14): fx(G.boot(r, 0.8), 40.3 + k * 0.32, 0.2, 0.3)
bed(G.breeze(6.0, r, 0.7) + crackle(6.0, 4) * 0.4, 44.6, 50.6, 0.4, name="wind over the ruins")
# the explanation: fog wind; domino clacks; the end: stable, the big sneeze
bed(lp(colored(ns(11.3), r, -1.2), 300) * 0.6, 50.6, 61.9, 0.5, name="fog wind")
for t in (54.57, 56.21, 57.38, 58.29, 59.4): fx(clack(), t, 0.0, 0.6)
cues.append("| sfx | domino clacks | 54.6-59.4 s |")
bed(lp(colored(ns(6.5), r, -1.0), 500) * 0.3, 61.9, 68.4, 0.25)
fx(sneeze(), 65.7, 0.0, 1.0, name="the big sneeze"); fx(G.whoosh(0.8, r, 0.5, 200, 1500), 66.03, 0.0, 0.6); bed(crackle(2.2, 25) + roar(2.2) * 0.6, 66.03, 68.3, 0.5, name="fire bursts")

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
tail = np.ones(N); a = ns(67.8); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
