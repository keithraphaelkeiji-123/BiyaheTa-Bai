# Sound for "The Great Stink" (London, 1858): a Victorian music-hall oom-pah (tuba, plucked chords, horn and fife tunes,
# snare) that follows the gags (lazy heat, a fanfare for the headline, a pompous Commons march that deflates on
# "It doesn't work", tiptoe pizzicato, an ominous cholera sting, a busy engineering march, a record-stop twist, a
# victory march, a low pulse for the explanation and a hit on "face"); about 6 dB under the Adam voice.
# SFX: whips, river slosh and flies, gushing outfalls, sizzle, newspaper, curtain swish, the bucket splash, crowd
# groans, plan unroll, stamps, calendar flip, tunnel hammers, red-X stamp, water bloop, cheers, clock ticks, the swoop
# and splat, the peg boing.
# Output: mix.wav (48 kHz stereo, 71 s), stems/, cues.md. Run: python3 -I stink_audio.py (from this folder)
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2130
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1858)

# ---------------------------------------------------------------- music
mus = np.zeros((2, N))
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
CH = {"F": [41, 53, 57, 60], "C7": [36, 52, 55, 58], "Bb": [46, 50, 53, 58], "Dm": [38, 50, 53, 57], "Gm": [43, 50, 55, 58],
      "A7": [45, 49, 52, 55], "Am": [45, 52, 57, 60], "E7": [40, 52, 56, 59]}
TUNE = [72, 69, 72, 77, 76, 74, 72, 69, 70, 74, 72, 70, 69, 67, 65, 67]
def oompah(t0, t1, seq, vel=0.5, bpm=112, tune=None, lead="fife", snare=False, base=0, bars=1):
    """2/4 music-hall: tuba on the beat, plucked chord off the beat; optional tune (8ths) and snare"""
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
LAZY = [72, 0, 69, 0, 70, 72, 69, 0, 67, 0, 65, 67, 69, 0, 0, 0]
def lazy(t0, t1, vel=0.42):
    B = 60 / 96; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[["F", "F", "C7", "C7", "Bb", "F", "C7", "F"][(k // 4) % 8]]
        if k % 2 == 0: note(I.brass(F(c[0]), B * 0.5, vel * 0.7, r, kind="soft"), t, -0.1)
        else: note(sum(I.pluck(F(m), vel * 0.18, r, dur=0.3, bright=0.4) for m in c[1:]), t, 0.25)
        m = LAZY[k % len(LAZY)]
        if m: note(I.fife(F(m), B * 0.9, vel * 0.26, r), t, 0.15)
        k += 1; t += B

# 0-6.7 summer 1858: lazy, sweaty oom-pah; slide whistle down as the curtains close
lazy(0.0, 5.7)
t0, w = I.whistle([(5.75, 0.45, 84, 0.8), (6.2, 0.01, 70, 0.6)], r, gate=1.0); note(w, t0, 0.2, 0.55)
sec("lazy summer oom-pah; slide-whistle on 'curtains'", 0, 6.4)
# 6.75-11.5 the sewage: tuba glugs down; a rising glock sting on 'heatwave'
for k, m in enumerate([41, 40, 39, 38, 36, 34, 33, 29]): note(I.brass(F(m), 0.42, 0.55, r, kind="tuba", fall=-3.0), 6.9 + k * 0.42, -0.1)
note(I.pad([F(41), F(48), F(53)], 3.4, 0.1, r, att=0.6, rel=0.4, warm=600), 7.0)
for k, m in enumerate([72, 76, 79, 84, 88]): note(I.glock(F(m), 0.5, r, dur=1.0), 10.3 + k * 0.06, 0.2 * (-1) ** k)
note(I.pad([F(53), F(57), F(60), F(65)], 1.2, 0.12, r, att=0.05, rel=0.9, warm=1600, trem=lambda t: 0.75 + 0.25 * np.sin(2 * np.pi * 7 * t)), 10.35)
sec("tuba glugs; rising sting on 'heatwave'", 6.75, 11.5)
# 11.5-15.3 the newspapers: snare roll into a horn fanfare on 'The Great Stink'
for k in range(int((14.45 - 11.6) * 12)): note(I.snare(0.08 + 0.3 * k / 34, r, dur=0.1, tune=1.0, snappy=0.7), 11.6 + k / 12, -0.05)
for dt, m, d in [(0, 65, 0.16), (0.16, 69, 0.16), (0.32, 72, 0.7)]: note(I.brass(F(m), d, 0.75, r, kind="horn"), 14.56 + dt, 0.1)
note(I.cymbal(0.55, r, dur=1.6), 14.56, 0.2)
sec("snare roll; fanfare on 'The Great Stink'", 11.6, 15.3)
# 15.3-19.9 the Commons: pompous march; deflating trombone 'wah-wah' on 'It doesn't work'
oompah(15.35, 18.75, ["F", "Bb", "C7", "F"], 0.5, bpm=104, tune=[65, 69, 72, 69, 70, 74, 72, 67], lead="horn", snare=True)
for k, (m, d) in enumerate([(58, 0.32), (57, 0.32), (56, 0.32), (55, 0.9)]): note(I.brass(F(m - 12), d, 0.7, r, kind="horn", fall=(-2.0 if k == 3 else 0.0)), 19.14 + k * 0.33, 0.0)
sec("pompous Commons march; wah-wah on 'doesn't work'", 15.35, 20.5)
# 19.9-22.6 move Parliament?: tiptoe pizzicato, a ding on 'moving'
for k, m in enumerate([65, 0, 67, 0, 69, 70, 72, 0]):
    if m: note(I.pluck(F(m), 0.32, r, dur=0.2, bright=0.8), 20.0 + k * 0.28, 0.2 * (-1) ** k)
note(I.glock(F(84), 0.55, r, dur=1.2), 20.83, 0.0); note(I.glock(F(88), 0.4, r, dur=1.0), 20.9, 0.2)
sec("tiptoe pizz; ding on the Oxford sign", 20.0, 22.5)
# 22.7-27.7 worse: ominous minor pad, timpani; low stab on 'cholera'
note(I.pad([F(38), F(45), F(50), F(53)], 5.0, 0.15, r, att=0.8, rel=0.6, warm=500), 22.7)
for k in range(5): note(I.timpani(F(38), 0.35, r, dur=0.8), 23.0 + k * 0.85)
note(I.brass(F(38), 0.6, 0.9, r, kind="stab"), 26.69, 0.0); note(I.brass(F(44), 0.6, 0.8, r, kind="stab"), 26.69, 0.15); note(I.timpani(F(38), 0.8, r, dur=1.6), 26.69)
sec("ominous minor; stab on 'cholera'", 22.7, 27.7)
# 27.8-32.2 terrified: tremolo pad + racing heartbeat; cymbal jolt on 'river'
note(I.pad([F(50), F(53), F(56), F(59)], 3.8, 0.13, r, att=0.3, rel=0.4, warm=1200, trem=lambda t: 0.7 + 0.3 * np.sin(2 * np.pi * 9 * t)), 27.8)
for k in range(10): note(I.timpani(F(41), 0.3 + 0.03 * k, r, dur=0.4), 27.9 + k * 0.36)
note(I.cymbal(0.7, r, dur=1.6), 31.48, 0.2); note(I.brass(F(41), 0.4, 0.8, r, kind="stab"), 31.48, 0.0)
sec("tremolo + heartbeat; jolt on 'river'", 27.8, 32.2)
# 32.3-37.3 suddenly: fast snare build, brass hits on LAW and 18 DAYS
for k in range(int((35.8 - 32.4) * 10)): note(I.snare(0.1 + 0.25 * k / 34, r, dur=0.1, tune=1.1, snappy=0.7), 32.4 + k / 10, -0.05)
for m in (53, 57, 60, 65): note(I.brass(F(m - 12), 0.45, 0.75, r, kind="stab"), 35.81, 0.1 * (m % 3 - 1))
for m in (55, 58, 62, 67): note(I.brass(F(m - 12), 0.7, 0.75, r, kind="horn"), 36.42, 0.1 * (m % 3 - 1))
note(I.cymbal(0.6, r, dur=1.4), 36.42, 0.2)
sec("snare build; brass hits on 'law' and 'eighteen days'", 32.4, 37.3)
# 37.4-48.3 Bazalgette builds: busy engineering march; bigger chord on 'twice'; wink ding on 'just in case'
oompah(37.45, 45.3, ["F", "F", "C7", "F", "Bb", "F", "C7", "F"], 0.52, bpm=120, tune=TUNE, lead="fife", snare=True)
for m in (41, 53, 57, 60, 65): note(I.brass(F(m), 0.9, 0.6, r, kind="horn" if m > 45 else "tuba"), 45.38, 0.0)
oompah(46.2, 47.1, ["F"], 0.4, bpm=120)
note(I.musicbox(F(84), 0.5, r, dur=1.0), 47.75, 0.3); note(I.musicbox(F(91), 0.4, r, dur=1.0), 47.85, -0.2)
sec("engineering march; big chord on 'twice'; ding on 'case'", 37.45, 48.3)
# 48.4-54.6 the twist: the band stops dead; sneaky minor pizz; stab on 'wrong'; drip on 'water'
for k, m in enumerate([62, 65, 64, 62, 61, 62, 0, 0, 62, 65, 69, 68]):
    if m: note(I.pluck(F(m), 0.3, r, dur=0.25, bright=0.7), 49.6 + k * 0.3, 0.2 * (-1) ** k)
note(I.brass(F(37), 0.4, 0.85, r, kind="stab"), 51.0, 0.0); note(I.brass(F(43), 0.4, 0.75, r, kind="stab"), 51.0, 0.1)
note(I.pad([F(38), F(45), F(53)], 3.4, 0.1, r, att=0.4, rel=0.5, warm=600), 51.4)
for k, m in enumerate([88, 84, 81]): note(I.glock(F(m), 0.45, r, dur=0.8), 53.78 + 0.12 * k, 0.0)
sec("twist: stop; sneaky pizz; stab on 'wrong'; drip on 'water'", 49.3, 54.6)
# 54.6-59.2 the sewers fixed it: victory march; cymbal + chord on 'stopped'
oompah(54.65, 58.2, ["F", "Bb", "C7", "F"], 0.58, bpm=120, tune=TUNE, lead="horn", snare=True)
for m in (41, 53, 57, 60, 65, 69): note(I.brass(F(m), 1.0, 0.7, r, kind="horn" if m > 45 else "tuba"), 58.25, 0.0)
note(I.cymbal(0.8, r, dur=2.0), 58.25, 0.2)
sec("victory march; big chord on 'stopped'", 54.65, 59.2)
# 59.2-67.6 the explanation: low pulse; glock sting on 'focusing event'; ticking build; hit on 'face'
note(I.pad([F(38), F(45), F(50), F(53)], 8.6, 0.13, r, att=1.0, rel=0.4, warm=500), 59.3)
for k in range(10): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 59.5 + k * 0.82)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 61.79 + k * 0.08, 0.15 * (-1) ** k)
for k in range(int((67.5 - 65.9) * 8)): note(I.snare(0.08 + 0.3 * k / 13, r, dur=0.08, tune=1.2, snappy=0.8), 65.9 + k / 8, -0.05)
for m in (38, 50, 53, 57): note(I.brass(F(m), 0.5, 0.85, r, kind="stab"), 67.61, 0.0)
note(I.cymbal(0.8, r, dur=1.4), 67.61, 0.2)
sec("explanation pulse; sting on 'focusing event'; build; hit on 'face'", 59.3, 68.2)
# 68.2-71 'right in the nose': a little pizz, boing on 'nose', the final oom-pah button
for k, m in enumerate([65, 69, 72]): note(I.pluck(F(m), 0.3, r, dur=0.3, bright=0.7), 68.3 + k * 0.3, 0.1)
t0, w = I.whistle([(69.77, 0.2, 72, 0.9), (69.97, 0.2, 84, 0.8)], r, gate=1.0); note(w, t0, 0.0, 0.5)
note(I.brass(F(36), 0.3, 0.75, r, kind="tuba"), 70.3, 0.0); note(sum(I.pluck(F(m), 0.3, r, dur=0.6) for m in (52, 55, 58)), 70.3, 0.2)
note(I.brass(F(41), 0.5, 0.85, r, kind="tuba"), 70.62, 0.0); note(sum(I.pluck(F(m), 0.35, r, dur=0.8) for m in (53, 57, 60, 65)), 70.62, 0.2)
sec("pizz; boing on 'nose'; oom-pah button ending", 68.3, 71.0)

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
def flies(d):
    n = ns(d); tt = np.arange(n) / SR; out = np.zeros(n)
    for k in range(3):
        f = 190 + 40 * k + 25 * smooth_noise(n, r, 3); ph = np.cumsum(f) / SR
        out += np.sign(np.sin(2 * np.pi * ph)) * (0.4 + 0.6 * np.clip(smooth_noise(n, r, 1.5), 0, 1))
    return bp(out, 300, 3000) * 0.05
def sizzle(d=0.8):
    n = ns(d); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.3), 2500) * (np.minimum(1, tt / 0.05) * np.exp(-tt / 0.4)) * (0.6 + 0.4 * smooth_noise(n, r, 30)) * 0.7
def stamp():
    n = ns(0.3); tt = np.arange(n) / SR
    return (lp(colored(n, r, -0.4), 1200) * np.exp(-tt / 0.03) + np.sin(2 * np.pi * 140 * tt) * np.exp(-tt / 0.06)) * 1.0
def paper(d=0.35):
    n = ns(d); tt = np.arange(n) / SR
    return bp(colored(n, r, 0.2), 1500, 7000) * np.sin(np.pi * tt / d) * (0.5 + 0.5 * np.abs(smooth_noise(n, r, 40))) * 0.6
def bloop():
    n = ns(0.3); tt = np.arange(n) / SR; f = 300 + 900 * (tt / 0.3) ** 0.6
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.1) * 0.6
def tick(hi):
    n = ns(0.05); tt = np.arange(n) / SR
    return bp(colored(n, r, 0), 2500 if hi else 1800, 7000) * np.exp(-tt / 0.006) * 0.8
def splat():
    n = ns(0.5); tt = np.arange(n) / SR
    return (lp(colored(n, r, -0.3), 1500) * np.exp(-tt / 0.08) * (0.6 + 0.4 * smooth_noise(n, r, 25)) + np.sin(2 * np.pi * 110 * tt) * np.exp(-tt / 0.05)) * 1.0
def gush(d):
    return G.bubbles(d, r, 30, 200, 1500) * 0.6 + lp(colored(ns(d), r, -0.5), 900) * 0.35

WHIPS = [200, 343, 457, 594, 678, 830, 965, 1120, 1325, 1450, 1637, 1774, 1887, 2045]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
# the river in summer: slosh, flies, distant city; curtains swish shut
bed(G.water_bed(6.8, r, 0.6, 0.5), 0.0, 6.7, 0.35, name="river slosh"); bed(flies(11.5), 0.0, 11.5, 0.6, name="flies buzzing")
murmur(0.0, 6.6, 0.08, 4)
fx(G.whoosh(0.4, r, 0.3, 600, 3500), 5.75, 0.1, 0.5, name="curtains swish shut")
# the outfalls: gushing sewage, bubbles; sizzle on 'heatwave'
bed(gush(4.8), 6.7, 11.5, 0.5, name="outfalls gushing"); bed(G.water_bed(4.8, r, 1.0, 0.7), 6.7, 11.5, 0.3)
fx(sizzle(1.2), 10.35, 0.1, 0.6, name="heat sizzle")
# the street: murmur, footsteps, the newsboy's paper snap
murmur(11.4, 15.3, 0.18); feet(11.6, 15.2, 2.6, 0.25)
fx(paper(0.3), 14.5, 0.2, 0.8, name="newspaper snap")
# the Commons: room murmur; the bucket splash; a groan on 'It doesn't work'
murmur(15.3, 19.1, 0.16, 8)
fx(G.splash_big(r), 16.55, -0.3, 0.45, name="bucket splash on the curtains")
for k in range(6): fx(G.oof(r, "oof"), 19.2 + 0.07 * k, -0.5 + 0.2 * k, 0.15)
cues.append("| sfx | members groan | 19.20 s |")
murmur(19.5, 22.6, 0.14, 6); fx(G.whoa(r), 21.1, -0.2, 0.18, name="'ooh' at Oxford")
# the terrace: wind, the cloud drifting; gasps on 'terrified'
bed(G.breeze(5.0, r, 0.8), 22.7, 27.7, 0.4, name="ominous breeze"); bed(flies(5.0), 22.7, 27.7, 0.4)
bed(G.water_bed(4.4, r, 0.5, 0.5), 27.8, 32.2, 0.3)
for k in range(6): fx(G.whoa(r), 30.05 + 0.06 * k, -0.5 + 0.2 * k, 0.16)
cues.append("| sfx | gasps | 30.05 s |")
# the plan: unroll + dust, the LAW stamp, the calendar flip
fx(paper(0.5), 33.5, 0.2, 0.8, name="plan unrolls"); fx(G.whoosh(0.5, r, 0.2, 300, 1200), 33.55, 0.2, 0.3, name="dust puff")
fx(stamp(), 35.81, 0.2, 0.9, name="LAW stamp"); fx(paper(0.25), 36.42, -0.2, 0.7, name="calendar flip")
murmur(35.9, 37.3, 0.12, 6)
# the tunnel: echoing hammers, a trowel scrape, rumble
bed(lp(colored(ns(11.0), r, -1.0), 250) * 0.5, 37.4, 48.3, 0.5, name="tunnel rumble")
for k in range(26): fx(G.hammer_hit(r, 0.7), 37.6 + k * 0.4 + float(r.uniform(-0.05, 0.05)), float(r.uniform(-0.5, 0.5)), 0.18)
cues.append("| sfx | bricklayers' hammers | 37.6-48 s |")
fx(G.whoosh(0.9, r, 0.4, 250, 1800), 45.4, 0.0, 0.5, name="pull-back whoosh")
# the twist: stop; the red X stamp; the drop bloop
fx(G.whoosh(0.25, r, 0.2, 1500, 300), 49.25, 0.0, 0.5, name="record stop")
murmur(49.6, 54.6, 0.12, 5)
fx(stamp(), 51.0, 0.0, 0.9, name="red X stamp"); fx(bloop(), 53.78, 0.0, 0.8, name="water drop bloop")
# the clean river: birds, happy crowd, cheer on 'stopped'
bed(G.bird_chirps(4.6, r, 0.5), 54.6, 59.2, 0.3); murmur(54.6, 59.2, 0.16, 6)
for k in range(5): fx(G.hurrah(r, 1.0 + 0.12 * k, 1.0), 58.3 + 0.1 * k, -0.4 + 0.2 * k, 0.25)
bed(G.applause(1.6, r, people=20), 58.35, 59.6, 0.35, fade=0.3, name="cheer + applause")
# the explanation: fog wind; clock ticks for the ignored years; the swoop and the splat
bed(lp(colored(ns(9.2), r, -1.2), 300) * 0.6, 59.2, 68.3, 0.5, name="fog wind")
for k in range(int((65.85 - 63.0) / 0.5)): fx(tick(k % 2 == 0), 63.0 + k * 0.5, 0.2, 0.5)
cues.append("| sfx | clock ticks (the years) | 63.0-65.8 s |")
fx(G.whoosh(1.7, r, 0.85, 300, 2600), 65.9, -0.2, 0.55, name="problem swoops in")
fx(splat(), 67.61, 0.0, 0.95, name="splat"); fx(G.oof(r, "oof"), 67.66, 0.0, 0.4)
# the nose: Commons murmur, the peg squeak
murmur(68.25, 70.4, 0.12, 6); fx(G.swing_squeak(r, 0.8), 69.77, 0.0, 0.35, name="peg squeak")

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
tail = np.ones(N); a = ns(70.4); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
