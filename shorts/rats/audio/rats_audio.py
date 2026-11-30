# Sound for "The Great Hanoi Rat Hunt" (1902): a jaunty colonial march that trips on 'more rats', sneaky sewer pizz,
# a busy hunt march, a reward fanfare and a triumphant march to 'Success!', the twist (stop, sneaky pizz, stabs), a
# music-box for the babies, the explanation pulse, and a cheeky whistle for the rat's lost style.
# SFX: whips, murmur, coins, rat patter and squeaks, sewer drips and tone, clubs, poster, fan hum, tails thumping,
# cheers, snips, village birds, counter ticks.
# Output: mix.wav (48 kHz stereo, 66 s), stems/, cues.md. Run: python3 -I rats_audio.py (from this folder)
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 1980
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1902)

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

# 0-5.8 the hook: a jaunty colonial march that trips on 'more rats'
oompah(0.0, 4.7, ["F", "C7", "F", "C7"], 0.48, bpm=120, tune=[72, 76, 79, 76, 77, 74, 72, 67], lead="fife", snare=True)
for k, (m, d) in enumerate([(58, 0.25), (57, 0.25), (56, 0.25), (55, 0.7)]): note(I.brass(F(m - 12), d, 0.7, r, kind="horn", fall=(-2.0 if k == 3 else 0.0)), 4.87 + k * 0.25, 0.0)
sec("jaunty march; wah-wah on 'more rats'", 0, 5.8)
# 5.8-15.5 the sewers: echoing sneaky pizz; glock shine on 'shiny'; scurry runs on 'highway'
spy(5.9, 15.3, 0.42, bpm=120)
for k, m in enumerate([84, 88, 91]): note(I.glock(F(m), 0.45, r, dur=1.0), 8.2 + 0.07 * k, 0.15)
for k in range(12): note(I.pluck(F(74 + (k % 6) * 2), 0.25, r, dur=0.12, bright=0.9), 13.3 + k * 0.06, 0.2 * (-1) ** k)
sec("sneaky sewer pizz; shine on 'shiny'; scurry on 'highway'", 5.9, 15.5)
# 15.5-21.5 the hunt: busy march with snare; big hit on 'twenty thousand'
oompah(15.55, 20.1, ["C", "G7"], 0.52, bpm=132, tune=MARCH, lead="fife", snare=True)
stab(20.16, [36, 43, 48, 55], 0.85); note(I.cymbal(0.6, r, dur=1.2), 20.16, 0.2)
sec("busy hunt march; hit on 'twenty thousand'", 15.55, 21.5)
# 21.5-33.5 the reward: pompous announcement fanfare; cash-register ding on 'one cent'; triumphant march to 'Success!'
note(I.pad([F(50), F(53), F(56)], 1.6, 0.1, r, att=0.2, rel=0.4, warm=900), 21.5)
for dt, m, d in [(0, 60, 0.15), (0.15, 64, 0.15), (0.3, 67, 0.5)]: note(I.brass(F(m), d, 0.6, r, kind="horn"), 24.48 + dt, 0.1)
for k, m in enumerate([88, 91]): note(I.glock(F(m), 0.55, r, dur=0.8), 25.2 + 0.08 * k, 0.2)
oompah(26.4, 32.4, ["F", "Bb", "C7", "F"], 0.5, bpm=120, tune=[65, 69, 72, 69, 70, 74, 72, 67], lead="horn", snare=True)
for m in (41, 53, 57, 60, 65): note(I.brass(F(m), 0.9, 0.6, r, kind="horn" if m > 45 else "tuba"), 32.55, 0.0)
note(I.cymbal(0.7, r, dur=1.6), 32.55, 0.2)
sec("fanfare on the reward; ding on 'one cent'; march to 'Success!'", 21.5, 33.5)
# 33.5-48.6 the twist: the band stops; sneaky minor pizz; stab on 'no tails'; a cheeky waltz for the babies; stab on 'on purpose'
for k, m in enumerate([62, 65, 64, 62, 61, 62]): note(I.pluck(F(m), 0.3, r, dur=0.25, bright=0.7), 33.7 + k * 0.4, 0.2 * (-1) ** k)
stab(37.52, [37, 43, 49], 0.8); note(I.timpani(F(37), 0.7, r, dur=1.0), 37.52)
spy(38.2, 42.9, 0.4, bpm=112)
for k, m in enumerate([79, 83, 86, 91]): note(I.musicbox(F(m), 0.45, r, dur=0.8), 43.14 + 0.12 * k, 0.15)
note(I.pad([F(38), F(45), F(53)], 3.0, 0.1, r, att=0.4, rel=0.5, warm=600), 44.6)
stab(47.85, [36, 42, 48], 0.85); note(I.cymbal(0.5, r, dur=1.0), 47.85, 0.2)
sec("stop; sneaky pizz; stab on 'no tails'; music box babies; stab on 'on purpose'", 33.7, 48.6)
# 48.6-61.5 the explanation: low pulse; glock sting on 'perverse incentive'; ticking counter; deflate on 'more tails'
note(I.pad([F(38), F(45), F(50), F(53)], 12.6, 0.13, r, att=1.0, rel=0.5, warm=500), 48.7)
for k in range(15): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 48.9 + k * 0.82)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 51.52 + k * 0.08, 0.15 * (-1) ** k)
for k, (m, d) in enumerate([(58, 0.25), (57, 0.25), (56, 0.25), (55, 0.8)]): note(I.brass(F(m - 12), d, 0.7, r, kind="horn", fall=(-2.0 if k == 3 else 0.0)), 60.85 + k * 0.25, 0.0)
sec("explanation pulse; sting on 'perverse incentive'; wah-wah on 'more tails'", 48.7, 61.8)
# 61.8-66.0 style: a cheeky little pluck + whistle and the button
for k, m in enumerate([72, 76, 79]): note(I.pluck(F(m), 0.3, r, dur=0.3, bright=0.8), 61.9 + k * 0.25, 0.1)
t0, w = I.whistle([(63.6, 0.25, 79, 0.9), (63.85, 0.3, 91, 0.8)], r, gate=1.0); note(w, t0, 0.0, 0.45)
note(I.brass(F(36), 0.3, 0.75, r, kind="tuba"), 64.6, 0.0); note(sum(I.pluck(F(m), 0.3, r, dur=0.6) for m in (52, 55, 58)), 64.6, 0.2)
note(I.brass(F(41), 0.5, 0.85, r, kind="tuba"), 64.95, 0.0); note(sum(I.pluck(F(m), 0.35, r, dur=0.8) for m in (53, 57, 60, 65)), 64.95, 0.2)
sec("cheeky pluck; whistle on 'style'; button ending", 61.9, 65.8)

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

def squeak(pitch=1.0):
    n = ns(0.12); tt = np.arange(n) / SR; f = (2600 + 900 * np.sin(np.pi * tt / 0.12)) * pitch
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.12) * 0.35
def patter(d, rate=30):
    out = np.zeros(ns(d))
    for k in range(int(d * rate)):
        i = int(r.uniform(0, len(out) - 300)); m = ns(0.006); tt = np.arange(m) / SR
        out[i:i + m] += bp(colored(m, r, 0.2), 1500, 6000) * np.exp(-tt / 0.0015) * float(r.uniform(0.3, 1.0))
    return out
def drip():
    n = ns(0.2); tt = np.arange(n) / SR; f = 900 + 1400 * (tt / 0.2)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.04) * 0.4
def coins():
    out = np.zeros(ns(0.6))
    for k in range(5): x = G.clink(r, 2600 + 300 * k, dur=0.1, bright=1.2); i = ns(0.08 * k); out[i:i + len(x)] += x[: len(out) - i]
    return out
def snip():
    n = ns(0.08); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.3), 3000) * np.exp(-tt / 0.01) * 0.9

WHIPS = [175, 315, 465, 630, 790, 990, 1130, 1330, 1460, 1600, 1755, 1880]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
# the street: city murmur, birds; coins; squeaks and patter as the rats pour out
murmur(0.0, 5.8, 0.1, 5); bed(G.bird_chirps(5.8, r, 0.4), 0.0, 5.8, 0.2)
fx(coins(), 1.95, 0.2, 0.6, name="coins")
bed(patter(2.6, 40), 3.2, 5.8, 0.5, name="rat patter")
for t in (3.3, 3.9, 4.5, 4.9, 5.1, 5.3): fx(squeak(1.0 + 0.1 * (t % 1)), t, float(r.uniform(-0.5, 0.5)), 0.35)
# the sewer: drips, echo tone, water trickle; scurries
bed(lp(colored(ns(15.6), r, -1.2), 300) * 0.5, 5.8, 21.4, 0.45, name="sewer room tone"); bed(G.water_bed(15.6, r, 0.4, 0.4), 5.8, 21.4, 0.25)
for k in range(14): fx(drip(), 6.2 + k * 1.05, float(r.uniform(-0.5, 0.5)), 0.3)
bed(patter(5.0, 60), 10.5, 15.5, 0.55, name="rat highway patter")
for k in range(10): fx(squeak(float(r.uniform(0.9, 1.3))), 10.9 + k * 0.45, float(r.uniform(-0.5, 0.5)), 0.3)
for k in range(12): fx(G.hammer_hit(r, 0.6), 16.0 + k * 0.38, float(r.uniform(-0.5, 0.5)), 0.2)
cues.append("| sfx | hunters' clubs | 16.0-20.2 s |")
# the reward: street murmur; the office: fan hum, paper, tails slap, cheer
murmur(21.4, 26.4, 0.12, 6); bed(patter(5.0, 30), 21.4, 26.4, 0.35)
fx(paper(0.35), 24.45, 0.2, 0.6, name="poster slap")
bed(lp(colored(ns(6.7), r, -1.0), 500) * 0.4, 26.4, 33.1, 0.3, name="office fan hum")
fx(G.push_thump(r), 29.42, 0.0, 0.5, name="tail on the counter")
for k in range(10): fx(G.push_thump(r), 30.8 + k * 0.16, float(r.uniform(-0.3, 0.3)), 0.25)
for k in range(5): fx(G.hurrah(r, 1.0 + 0.1 * k, 1.0), 32.6 + 0.08 * k, -0.4 + 0.2 * k, 0.22)
cues.append("| sfx | tails pile up; cheer | 30.8-33 s |")
# the twist: tailless rats patter; snip; squeaks; babies
murmur(33.1, 37.7, 0.08, 4); bed(patter(4.6, 30), 33.1, 37.7, 0.4)
fx(G.whoosh(0.25, r, 0.2, 1500, 300), 33.55, 0.0, 0.45, name="record stop")
fx(squeak(1.3), 38.9, 0.0, 0.4, name="rat caught"); fx(snip(), 39.46, 0.0, 0.9, name="snip"); fx(snip(), 39.56, 0.0, 0.6)
fx(squeak(1.5), 41.1, -0.3, 0.4); bed(patter(0.8, 30), 41.1, 41.9, 0.4, name="rat runs off")
for k in range(4): fx(squeak(1.8 + 0.15 * k), 43.2 + 0.12 * k, -0.2 + 0.15 * k, 0.3)
cues.append("| sfx | baby squeaks | 43.2 s |")
# the village: rural birds, chickens of rats (many squeaks)
bed(G.bird_chirps(4.4, r, 0.6), 44.3, 48.7, 0.3, name="village birds"); bed(G.breeze(4.4, r, 0.4), 44.3, 48.7, 0.2)
for k in range(16): fx(squeak(float(r.uniform(0.9, 1.4))), 44.5 + k * 0.25, float(r.uniform(-0.6, 0.6)), 0.25)
fx(G.whoa(r), 46.9, 0.0, 0.3, name="official gasps")
# the explanation: fog wind; counter ticks
bed(lp(colored(ns(9.8), r, -1.2), 300) * 0.6, 48.7, 58.5, 0.5, name="fog wind")
t = 53.7
while t < 57.6: fx(tick(int(t * 8) % 2 == 0), t, 0.2, 0.4); t += 0.125
cues.append("| sfx | counter ticks | 53.7-57.6 s |")
# the office: patter; the end: street, a single squeak
bed(patter(3.4, 30), 58.5, 61.9, 0.35); bed(lp(colored(ns(3.4), r, -1.0), 500) * 0.3, 58.5, 61.9, 0.25)
murmur(61.9, 65.9, 0.06, 3); fx(squeak(1.2), 63.0, 0.0, 0.4, name="the rat looks back")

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
tail = np.ones(N); a = ns(65.4); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
