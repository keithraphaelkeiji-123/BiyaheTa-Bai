# Sound for "Tarrare's Spy Mission" (1790s): a sneaky spy pizzicato in D minor that keeps switching to a French
# military fife-and-drum march and a circus oom-pah for the gags (the swallowing show, the four rations, the gulp), a
# tiptoe border crossing, an awkward stop on "didn't speak German", a Prussian snare march, lazy waiting music, a
# drum roll for the box, a deflating trombone on "arrived", a "BANG!" fanfare for the fake execution, a low pulse
# for the explanation and a sad-comic ending with a growl button; about 6 dB under the Adam voice.
# SFX: whips, camp murmur + birds + fire crackle, gulps, crowd laughs, bowl clinks, stomach growls, idea ding, paper,
# box thunk, the puff of the disguise, village murmur, marching boots, the grab, clock ticks, the box creak, the TEST
# stamp, trick-musket pops, chain clank, the cap whoosh.
# Output: mix.wav (48 kHz stereo, 71.5 s), stems/, cues.md. Run: python3 -I spy_audio.py (from this folder)
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2145
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1792)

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

# 0-6.7 the hook: sneaky spy pizz; a stab + cymbal on 'stomach'
spy(0.0, 6.2)
stab(6.33, [38, 50, 53]); note(I.cymbal(0.55, r, dur=1.4), 6.33, 0.2); note(I.timpani(F(38), 0.7, r, dur=1.2), 6.33)
sec("sneaky spy pizz; stab on 'stomach'", 0, 6.8)
# 6.7-13.4 the swallowing show: circus oom-pah; glock plinks on corks/stones; cymbal on 'apples'
oompah(6.95, 12.6, ["F", "C7", "F", "C7", "Bb", "F", "C7", "F"], 0.5, bpm=132, tune=[72, 76, 79, 76, 77, 74, 72, 67], lead="fife")
for k, (t, m) in enumerate([(10.71, 84), (10.92, 79)]): note(I.glock(F(m), 0.55, r, dur=0.6), t, 0.2 * (-1) ** k)
t0, w = I.whistle([(11.3, 0.9, 72, 0.7), (12.2, 0.4, 88, 0.8)], r, gate=1.0); note(w, t0, 0.1, 0.4)
note(I.cymbal(0.6, r, dur=1.4), 12.95, 0.2); note(I.brass(F(41), 0.6, 0.8, r, kind="tuba"), 12.95, 0.0); note(sum(I.pluck(F(m), 0.35, r, dur=0.8) for m in (53, 57, 60, 65)), 12.95, 0.2)
sec("circus oom-pah; plinks on corks/stones; whistle up for the basket; cymbal button", 6.95, 13.4)
# 13.4-18.0 the army: fife-and-drum march; wah-wah trombone on 'wasn't enough'
oompah(13.45, 16.9, ["C", "G7", "C", "G7"], 0.52, bpm=116, tune=MARCH, lead="fife", snare=True)
for k, (m, d) in enumerate([(58, 0.3), (57, 0.3), (56, 0.3), (55, 0.8)]): note(I.brass(F(m - 12), d, 0.7, r, kind="horn", fall=(-2.0 if k == 3 else 0.0)), 16.95 + k * 0.3, 0.0)
sec("fife-and-drum march; wah-wah on 'wasn't enough'", 13.45, 18.1)
# 18.0-23.3 the idea: ding on 'idea'; sneaky pizz again; sting on 'secret'
for k, m in enumerate([84, 88, 91]): note(I.glock(F(m), 0.5, r, dur=1.2), 19.16 + 0.07 * k, 0.15 * (-1) ** k)
spy(19.6, 22.2, 0.42)
stab(22.38, [50, 53, 57], 0.7, "horn"); note(I.vibes(F(74), 0.5, r, dur=1.2), 22.38, 0.1)
sec("ding on 'idea'; spy pizz; sting on 'secret'", 18.1, 23.3)
# 23.3-28.0 the box: snare roll into the gulp; tuba 'glug' down + ding on 'down'
for k in range(int((26.7 - 23.4) * 12)): note(I.snare(0.06 + 0.26 * k / 40, r, dur=0.1, tune=1.0, snappy=0.7), 23.4 + k / 12, -0.05)
for k, m in enumerate([45, 41, 38, 33]): note(I.brass(F(m), 0.18, 0.7, r, kind="tuba"), 26.74 + k * 0.12, 0.0)
note(I.glock(F(86), 0.55, r, dur=1.0), 27.3, 0.2)
sec("snare roll; tuba glug down on the gulp; ding on 'down'", 23.4, 28.0)
# 28.0-32.1 the border: tiptoe spy pizz at half volume; slide whistle on the disguise puff
spy(28.05, 31.9, 0.4, bpm=104)
t0, w = I.whistle([(30.3, 0.25, 79, 0.8), (30.55, 0.2, 91, 0.7)], r, gate=1.0); note(w, t0, 0.2, 0.4)
sec("tiptoe spy pizz; whistle on the disguise", 28.05, 32.1)
# 32.1-35.5 one problem: the band stops; an awkward lonely pluck; stab on 'German'
for k, m in enumerate([62, 0, 61, 0, 60]):
    if m: note(I.pluck(F(m), 0.3, r, dur=0.5, bright=0.6), 32.3 + k * 0.35, 0.2)
stab(34.65, [37, 43, 49]); note(I.timpani(F(37), 0.7, r, dur=1.0), 34.65)
sec("stop; awkward plucks; stab on 'German'", 32.2, 35.5)
# 35.5-39.3 suspicious locals: tremolo pad; the Prussian snare march comes in; hit on 'Prussians'
note(I.pad([F(50), F(53), F(56), F(59)], 3.0, 0.12, r, att=0.3, rel=0.4, warm=1200, trem=lambda t: 0.7 + 0.3 * np.sin(2 * np.pi * 9 * t)), 35.6)
for k in range(int((38.4 - 36.4) * 4)): note(I.snare(0.25, r, dur=0.12, tune=0.85, snappy=0.8), 36.4 + k * 0.25, -0.05); note(I.timpani(F(38), 0.25, r, dur=0.4), 36.4 + k * 0.5)
stab(38.48, [38, 44, 50], 0.85); note(I.cymbal(0.6, r, dur=1.2), 38.48, 0.2)
sec("tremolo; Prussian snare march; hit on 'Prussians'", 35.6, 39.3)
# 39.3-43.4 the guardroom: lazy waiting tuba waltz
lazy(39.4, 43.4)
sec("lazy waiting music", 39.4, 43.4)
# 43.4-49.0 the box: drum roll; vibes on the message; deflating trombone on 'arrived'
for k in range(int((45.4 - 43.6) * 14)): note(I.snare(0.05 + 0.3 * k / 25, r, dur=0.09, tune=1.1, snappy=0.7), 43.6 + k / 14, -0.05)
note(I.cymbal(0.5, r, dur=1.0), 45.5, 0.2); stab(45.5, [50, 53, 57, 62], 0.65, "horn")
for k, m in enumerate([74, 0, 73, 0, 72]):
    if m: note(I.vibes(F(m), 0.45, r, dur=0.6), 46.3 + k * 0.3, 0.1)
for k, (m, d) in enumerate([(58, 0.25), (57, 0.25), (56, 0.25), (55, 0.9)]): note(I.brass(F(m - 12), d, 0.75, r, kind="horn", fall=(-2.0 if k == 3 else 0.0)), 48.1 + k * 0.25, 0.0)
sec("drum roll; vibes on the message; wah-wah on 'arrived'", 43.6, 49.4)
# 49.4-53.9 the test: tense timpani; fanfare on 'BANG'; running pizz
for k in range(6): note(I.timpani(F(38), 0.3 + 0.07 * k, r, dur=0.5), 49.5 + k * 0.36)
for dt, m, d in [(0, 65, 0.14), (0.14, 69, 0.14), (0.28, 72, 0.6)]: note(I.brass(F(m), d, 0.75, r, kind="horn"), 51.67 + dt, 0.1)
note(I.cymbal(0.7, r, dur=1.6), 51.67, 0.2)
for k, m in enumerate([72, 74, 76, 77, 79, 81, 83, 84]): note(I.pluck(F(m), 0.3, r, dur=0.15, bright=0.8), 52.8 + k * 0.1, 0.2 * (-1) ** k)
sec("tense timpani; fanfare on 'BANG'; running pizz", 49.5, 53.9)
# 53.9-63.9 the explanation: low pulse; glock sting on 'single point of failure'; hit on 'German'
note(I.pad([F(38), F(45), F(50), F(53)], 9.6, 0.13, r, att=1.0, rel=0.5, warm=500), 54.0)
for k in range(11): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 54.2 + k * 0.82)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 56.54 + k * 0.08, 0.15 * (-1) ** k)
note(I.vibes(F(61), 0.45, r, dur=1.4), 59.7, 0.1)
stab(63.15, [37, 43, 49], 0.8); note(I.cymbal(0.6, r, dur=1.2), 63.15, 0.2)
sec("explanation pulse; sting on 'single point of failure'; hit on 'German'", 54.0, 63.9)
# 63.9-71.5 the ending: sad-comic plucks; fanfare up on 'done with spying'; growl + tuba button
for k, m in enumerate([69, 0, 67, 0, 65, 64, 62, 0]):
    if m: note(I.pluck(F(m), 0.32, r, dur=0.45, bright=0.6), 64.0 + k * 0.38, 0.15)
note(I.pad([F(50), F(53), F(57)], 2.8, 0.1, r, att=0.4, rel=0.5, warm=700), 64.2)
for dt, m, d in [(0, 62, 0.14), (0.14, 66, 0.14), (0.28, 69, 0.5)]: note(I.brass(F(m), d, 0.6, r, kind="horn"), 67.36 + dt, 0.1)
for k, m in enumerate([45, 44, 43]): note(I.brass(F(m - 12), 0.22, 0.7, r, kind="tuba", fall=-1.0), 68.95 + k * 0.2, 0.0)
note(I.brass(F(33), 0.3, 0.75, r, kind="tuba"), 70.2, 0.0); note(sum(I.pluck(F(m), 0.3, r, dur=0.6) for m in (49, 52, 55)), 70.2, 0.2)
note(I.brass(F(38), 0.5, 0.85, r, kind="tuba"), 70.55, 0.0); note(sum(I.pluck(F(m), 0.35, r, dur=0.8) for m in (50, 53, 57, 62)), 70.55, 0.2)
sec("sad-comic plucks; fanfare on 'done with spying'; tuba growl; button ending", 64.0, 71.4)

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

WHIPS = [200, 400, 540, 700, 840, 960, 1065, 1180, 1300, 1470, 1610, 1740, 1890]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
# the camp: murmur, birds, the campfire; flag flutter
murmur(0.0, 18.0, 0.1, 5); bed(G.bird_chirps(18.0, r, 0.4), 0.0, 18.0, 0.25, name="camp birds"); bed(crackle(6.6), 0.0, 6.6, 0.35, name="campfire crackle")
bed(G.flag_flutter(6.0, r), 0.0, 6.0, 0.15)
fx(paper(0.3), 2.55, 0.2, 0.7, name="folder snap")
# the show: gulps for the cork, the stone and the apples; the crowd laughs
fx(gulp(), 10.72, 0.0, 0.8, name="gulp (cork)"); fx(gulp(), 10.94, 0.0, 0.8, name="gulp (stone)")
for k in range(4): fx(gulp(), 11.63 + 0.22 * k, 0.0, 0.6)
fx(gulp(), 12.95, 0.0, 0.9, name="big gulp (apples)")
laughs(11.0, 5, 0.18); laughs(13.0, 5, 0.22)
cues.append("| sfx | soldiers laugh | 11.0, 13.0 s |")
# the rations: bowl clinks, the growl
for k in range(4): fx(G.clink(r, 1800 + 200 * k), 15.56 + 0.08 * k, -0.2 + 0.15 * k, 0.5)
cues.append("| sfx | bowl clinks | 15.56 s |")
fx(growl_snd(1.0), 17.2, 0.0, 0.8, name="stomach growl")
# the idea: ding; the letter; the box thunk; the gulp
fx(ding(1760), 19.16, 0.1, 0.5, name="idea ding"); fx(paper(0.3), 22.35, 0.1, 0.6, name="letter")
fx(paper(0.4), 23.7, 0.0, 0.6, name="letter folded"); fx(G.push_thump(r), 25.36, 0.0, 0.6, name="box lid thunk"); fx(G.whoosh(0.3, r, 0.3, 500, 2500), 25.3, 0.0, 0.3)
fx(G.whoosh(0.4, r, 0.5, 300, 2400), 26.74, 0.0, 0.5); fx(gulp(), 27.2, 0.0, 1.0, name="GULP (the box)")
murmur(23.3, 28.0, 0.08, 4)
# the border: breeze, birds, footsteps on the dirt road; the disguise puff; a sentry snore
bed(G.breeze(4.0, r, 0.6), 28.0, 32.0, 0.35, name="border breeze"); bed(G.bird_chirps(4.0, r, 0.5), 28.0, 32.0, 0.3)
feet(28.1, 31.9, 2.4, 0.25)
fx(G.whoosh(0.5, r, 0.3, 300, 1500), 30.2, 0.0, 0.5, name="disguise puff")
# the village: murmur; the grab
murmur(32.0, 39.3, 0.14, 6); bed(G.bird_chirps(3.4, r, 0.3), 32.0, 35.4, 0.2)
for k in range(5): fx(G.whoa(r), 36.35 + 0.08 * k, -0.4 + 0.2 * k, 0.12)
cues.append("| sfx | suspicious murmurs | 36.35 s |")
for k in range(8): fx(G.boot(r, 0.9), 36.45 + k * 0.25, -0.3, 0.35)
cues.append("| sfx | Prussian boots | 36.45-38.4 s |")
fx(G.oof(r, "oof"), 38.5, 0.0, 0.5, name="grabbed: oof"); fx(G.push_thump(r), 38.48, 0.0, 0.6)
# the guardroom: room tone, the search rustle, the clock ticks (sped up)
bed(lp(colored(ns(9.8), r, -1.2), 300) * 0.4, 39.3, 49.1, 0.4, name="guardroom tone")
fx(paper(0.5), 39.5, -0.2, 0.5, name="search rustle"); fx(paper(0.4), 39.9, 0.2, 0.4)
t = 41.2
while t < 43.3: fx(tick(int(t * 8) % 2 == 0), t, 0.2, 0.5); t += 0.125
cues.append("| sfx | clock ticks (fast) | 41.2-43.3 s |")
# the box: creak open, the paper; groan on 'arrived'
fx(G.creak(0.5, r, 90, 160), 44.65, 0.0, 0.5, name="box creaks open"); fx(paper(0.5), 45.45, 0.0, 0.7, name="message unfolds")
for k in range(3): fx(G.oof(r, "oof"), 48.15 + 0.08 * k, -0.3 + 0.3 * k, 0.25)
cues.append("| sfx | Prussian groans | 48.15 s |")
# the test: the stamp; the trick muskets; laughter; Tarrare runs
fx(stamp(), 49.38, 0.0, 0.9, name="TEST stamp")
murmur(49.4, 53.9, 0.08, 4)
for k in range(3): fx(pop_snd(), 51.67 + 0.05 * k, -0.3 + 0.3 * k, 0.8)
cues.append("| sfx | trick musket pops | 51.67 s |")
laughs(52.0, 4, 0.2); feet(52.8, 53.8, 7.0, 0.35); fx(G.whoosh(0.4, r, 0.3, 500, 2500), 52.75, -0.3, 0.45, name="runs off")
# the explanation: fog wind; chain clank; the 'no' buzz
bed(lp(colored(ns(9.6), r, -1.2), 300) * 0.6, 53.9, 63.6, 0.5, name="fog wind")
for k in range(3): fx(G.clink(r, 900 + 150 * k, dur=0.2, bright=0.6), 58.05 + 0.12 * k, 0.1, 0.35)
fx(G.wood_crack(r), 59.72, 0.0, 0.35, name="weak link cracks")
fx(pop_snd(), 62.25, 0.0, 0.5, name="speech bubble pop"); fx(stamp(), 63.15, 0.0, 0.7, name="red X stamp")
# the ending: camp birds; sniff; the cap whoosh; the big growl
bed(G.bird_chirps(7.5, r, 0.35), 63.9, 71.4, 0.22); murmur(63.9, 71.4, 0.06, 3)
fx(G.whoosh(0.6, r, 0.3, 500, 2500), 67.4, 0.2, 0.45, name="cap thrown")
fx(growl_snd(1.4), 68.85, 0.0, 1.0, name="big stomach growl")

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
tail = np.ones(N); a = ns(71.0); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
