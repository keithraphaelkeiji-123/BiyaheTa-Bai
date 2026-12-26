# Sound for "Mike the Headless Chicken" (1945): a farmyard hoedown, a comic stab on the chop, a curious pizzicato line for
# the anatomy, a sunrise music box, a tender waltz for the eyedropper, a sneaky line for the scientists, a circus polka
# for the sideshow, an ominous night for the Phoenix motel, the explanation pulse, and a festival hoedown to finish.
# Output: mix.wav (48 kHz stereo, 71.0 s), stems/, cues.md. Run: python3 -I mike_audio.py (from this folder)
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
r = rng(1945)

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

# 0-5.6 the hook: a perky banjo roll; stab + cymbal on 'head'; a tuba waddle for the walking
banjo(0.1, 2.9, ["C", "G7", "C", "C"], 0.42)
stab(2.97, [43, 49, 55, 61], 0.9); note(I.cymbal(0.6, r, dur=1.2), 2.97, 0.2)
for k, m in enumerate([36, 0, 31, 0, 36, 0, 31, 36]):
    if m: note(I.brass(F(m), 0.2, 0.6, r, kind="tuba"), 3.4 + k * 0.26, -0.1)
t0, w = I.whistle([(4.84, 0.18, 79, 0.8), (5.02, 0.3, 84, 0.7)], r, gate=1.0); note(w, t0, 0.0, 0.35)
sec("banjo roll; stab on 'head'; tuba waddle; whistle on 'walking'", 0, 5.6)
# 5.7-9.6 Lloyd's farm: a hoedown oompah; a ding on 'dinner'
oompah(5.75, 9.5, ["F", "C7", "F", "C7", "Bb", "F", "C7", "F"], 0.46, bpm=136, tune=[72, 72, 69, 72, 74, 72, 69, 65], lead="fife", snare=True)
for k, m in enumerate([84, 88]): note(I.glock(F(m), 0.4, r, dur=1.0), 8.76 + 0.08 * k, 0.1)
sec("hoedown oompah; glock on 'dinner'", 5.75, 9.6)
# 9.6-11.2 the swing: snare roll up into a big hit
for t, v in I.snare_roll(9.6, 10.45, 0.15, 0.7, r): note(I.snare(v, r, dur=0.12, buzz=True), t, 0.0)
stab(10.49, [36, 42, 48, 54], 0.95); note(I.cymbal(0.8, r, dur=1.6), 10.49, 0.2); note(I.timpani(F(36), 0.9, r, dur=1.4), 10.49)
sec("snare roll; big hit on 'axe'", 9.6, 11.2)
# 11.2-17.6 the anatomy: a curious pizzicato line; glock pings on jugular / brain stem / clot
spy(11.25, 17.5, 0.4, bpm=120, base=0)
for t, ms in [(12.38, [74, 77]), (14.34, [77, 81]), (15.72, [81, 86])]: [note(I.glock(F(m), 0.45, r, dur=1.2), t + 0.07 * j, 0.15) for j, m in enumerate(ms)]
sec("curious pizz line; glock pings on jugular / brain stem / clot", 11.25, 17.6)
# 17.7-23.9 the next morning: a sunrise music box; a stab on 'no head'; sparkles on 'Mike'
note(I.pad([F(48), F(55), F(60), F(64)], 4.3, 0.1, r, att=0.8, rel=0.6, warm=900), 17.7)
ARP = [60, 64, 67, 72, 67, 64]
for k in range(24): note(I.musicbox(F(ARP[k % 6] + 12), 0.33, r, dur=0.9), 17.75 + k * 0.17, 0.2 * (-1) ** k)
stab(21.99, [41, 47, 53], 0.8, "horn"); note(I.cymbal(0.4, r, dur=0.8), 21.99, 0.2)
for j, m in enumerate([79, 84, 88, 91]): note(I.glock(F(m), 0.45, r, dur=1.4), 23.42 + 0.07 * j, 0.15)
sec("sunrise music box; stab on 'no head'; glock sparkles on 'Mike'", 17.7, 23.9)
# 24.2-31.7 caring for Mike: a tender, lazy waltz-ish tune; a ding on 'syringe'
lazy(24.2, 31.0, 0.38)
for j, m in enumerate([84, 91]): note(I.glock(F(m), 0.4, r, dur=1.2), 31.15 + 0.08 * j, 0.1)
sec("tender lazy tune; ding on 'syringe'", 24.2, 31.7)
# 31.9-35.6 the scientists: a sneaky detective line
spy(31.95, 35.6, 0.4, bpm=118, base=-2)
sec("sneaky detective line for the scientists", 31.95, 35.6)
# 35.7-42.6 the sideshow: a circus polka; fanfare on 'eighteen months'
oompah(35.75, 40.6, ["C", "G7", "C", "G7", "F", "C", "G7", "C"], 0.52, bpm=144, tune=[72, 76, 79, 84, 79, 76, 77, 74], lead="horn", snare=True)
for dt, m, d in [(0, 72, 0.15), (0.15, 76, 0.15), (0.3, 79, 0.15), (0.45, 84, 0.9)]: note(I.brass(F(m - 12), d, 0.65, r, kind="horn"), 40.81 + dt, 0.1)
note(I.cymbal(0.6, r, dur=1.4), 41.26, 0.2)
sec("circus polka; fanfare on 'eighteen months'", 35.75, 42.6)
# 42.7-49.7 the Phoenix motel: an ominous night pad + timpani; stab on 'choking'; wah-wah on 'left it behind'
note(I.pad([F(38), F(45), F(50), F(53)], 6.2, 0.12, r, att=0.6, rel=0.6, warm=600), 42.7)
for k in range(5): note(I.timpani(F(38), 0.3 + 0.06 * k, r, dur=0.6), 42.9 + k * 0.78)
stab(46.31, [38, 44, 50, 56], 0.85); note(I.cymbal(0.5, r, dur=1.0), 46.31, 0.2)
wah(48.68, 58, 0.6)
sec("ominous night; stab on 'choking'; wah-wah on 'left it behind'", 42.7, 49.7)
# 49.8-53.8 the irony: a bare, slow vibes line; a hit on 'syringe'
for k, m in enumerate([76, 72, 69, 67, 64, 62]): note(I.vibes(F(m), 0.35, r, dur=1.2), 49.9 + k * 0.5, 0.15)
stab(53.04, [36, 42, 48], 0.85); note(I.timpani(F(36), 0.8, r, dur=1.2), 53.04)
sec("slow vibes; hit on 'missing syringe'", 49.8, 53.8)
# 53.9-63.5 the explanation: low pulse; glock sting on 'morbid curiosity'; hit on 'gross'
note(I.pad([F(38), F(45), F(50), F(53)], 9.4, 0.13, r, att=1.0, rel=0.5, warm=500), 53.9)
for k in range(11): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 54.1 + k * 0.84)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 56.56 + k * 0.08, 0.15 * (-1) ** k)
stab(62.94, [37, 43, 49], 0.8, "horn"); note(I.cymbal(0.5, r, dur=1.0), 62.94, 0.2)
sec("explanation pulse; sting on 'morbid curiosity'; hit on 'gross'", 53.9, 63.5)
# 63.6-71 the festival: a happy hoedown with banjo; fanfare on 'kept his job'
oompah(63.65, 68.9, ["F", "C7", "F", "C7", "Bb", "F", "C7", "F"], 0.5, bpm=138, tune=[72, 76, 79, 77, 76, 74, 72, 69], lead="fife", snare=True)
banjo(63.65, 68.9, ["F", "C7", "F", "F"], 0.32, bpm=138)
for dt, m, d in [(0, 65, 0.15), (0.15, 69, 0.15), (0.3, 72, 0.15), (0.45, 77, 1.4)]: note(I.brass(F(m - 12), d, 0.65, r, kind="horn"), 69.07 + dt, 0.1)
note(I.cymbal(0.6, r, dur=1.6), 69.52, 0.2); note(I.timpani(F(41), 0.7, r, dur=1.4), 69.52)
sec("festival hoedown + banjo; fanfare on 'kept his job'", 63.65, 71.0)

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
WHIPS = [160, 288, 336, 525, 675, 725, 955, 1068, 1200, 1280, 1460, 1615, 1670, 1905]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
# the farm: birds and breeze; clucks; the chop; a headless gurgle; little chicken steps
bed(G.bird_chirps(17.6, r, 0.35) + G.breeze(17.6, r, 0.3), 0.0, 17.6, 0.25, name="farm birds + breeze")
for t in (0.4, 0.9, 1.5, 2.1): fx(cluck(float(r.uniform(560, 700))), t, 0.1, 0.35)
cues.append("| sfx | clucks | 0.4-2.1 s |")
fx(stamp(), 2.97, 0.0, 0.9, name="the chop"); fx(G.wood_crack(r) * 0.6, 2.99, 0.0, 0.5)
fx(gurgle(0.6), 3.4, 0.0, 0.35, name="headless gurgle")
for k in range(8): fx(tap(), 3.4 + k * 0.26, -0.2, 0.4)
cues.append("| sfx | chicken steps | 3.4-5.3 s |")
for t in (6.4, 7.3, 8.1): fx(cluck(float(r.uniform(560, 700))), t, 0.4, 0.25)
fx(pop_snd(), 6.12, 0.0, 0.35); fx(pop_snd(), 6.87, 0.0, 0.35)
fx(G.whoosh(0.35, r, 0.5, 300, 2600), 10.1, 0.0, 0.6, name="axe swing"); fx(G.hammer_hit(r, 1.2), 10.49, 0.0, 0.9, name="THWACK"); fx(stamp(), 10.49, 0.0, 0.8)
for t in (12.38, 14.34, 15.72): fx(pop_snd(), t, 0.0, 0.35)
fx(gurgle(0.4), 13.2, 0.0, 0.25)
# sunrise: birds; peck taps; the failed crow
bed(G.bird_chirps(6.3, r, 0.5) + G.breeze(6.3, r, 0.25), 17.6, 23.9, 0.25, name="morning birds")
for k in range(4): fx(tap(), 20.87 + 0.12 * k, 0.0, 0.5)
fx(gurgle(0.7), 21.43, 0.0, 0.5, name="the gurgled crow")
fx(ding(2400), 23.42, 0.0, 0.4)
# the kitchen: room tone, clock, drips, corn taps, the syringe
bed(lp(colored(ns(7.7), r, -1.2), 400) * 0.4, 24.0, 31.8, 0.3, name="kitchen tone")
for k in range(int(7.5 / 0.5)): fx(tick(k % 2), 24.2 + k * 0.5, 0.3, 0.25)
for k in range(6): fx(drip(), 25.0 + 0.45 * k, 0.0, 0.4)
cues.append("| sfx | drips | 25.0-27.3 s |")
for k in range(10): fx(tap(), 28.1 + 0.11 * k, 0.1, 0.4)
fx(G.whoosh(0.4, r, 0.4, 1200, 5000, tail=0.1) * 0.6, 31.1, 0.0, 0.5, name="syringe suction")
# the lab: hum; camera flashes
bed(lp(colored(ns(3.8), r, -1.0), 300) * 0.5 + 0.02 * np.sin(2 * np.pi * 120 * np.arange(ns(3.8)) / SR), 31.8, 35.6, 0.3, name="lab hum")
for k in range(3): fx(flashpop(), 34.56 + 0.28 * k, -0.3 + 0.3 * k, 0.6)
cues.append("| sfx | camera flashes | 34.56-35.2 s |")
# the sideshow: crowd murmur, cheers, applause; a gasp on 'eighteen months'
murmur(35.6, 42.7, 0.12, 6); laughs(38.3, 5, 0.16)
bed(G.applause(3.0, r), 39.5, 42.5, 0.3, name="applause")
for k in range(5): fx(G.whoa(r), 40.85 + 0.05 * k, -0.4 + 0.2 * k, 0.22)
# the motel: crickets, a car passing, coughs
bed(G.crickets(7.1, r) + G.breeze(7.1, r, 0.3), 42.6, 49.7, 0.3, name="motel night")
for k in range(4): fx(cough(), 46.31 + 0.35 * k, 0.1, 0.55)
cues.append("| sfx | coughs | 46.31-47.4 s |")
fx(pop_snd(), 47.65, 0.0, 0.35)
# the empty stage: crickets
bed(G.crickets(4.0, r), 49.7, 53.8, 0.3, name="empty stage")
fx(ding(1600), 51.22, -0.2, 0.4); fx(G.oof(r, "oof", base=90), 53.1, 0.0, 0.2)
# the explanation: fog wind; the crowd's 'ew'
bed(lp(colored(ns(9.6), r, -1.2), 300) * 0.6, 53.8, 63.4, 0.5, name="fog wind")
fx(pop_snd(), 58.67, 0.0, 0.35); fx(pop_snd(), 60.45, 0.0, 0.35)
for k in range(4): fx(G.oof(r, "oof"), 62.94 + 0.06 * k, -0.3 + 0.2 * k, 0.25)
cues.append("| sfx | crowd 'ew' | 62.94 s |")
# the festival: crowd cheers, applause, laughs
murmur(63.4, 71.0, 0.14, 7); laughs(64.0, 6, 0.18)
bed(G.applause(2.4, r), 68.8, 71.0, 0.35, name="festival applause")
for k in range(5): fx(G.hurrah(r, 1.0 + 0.1 * k, 1.05), 69.1 + 0.08 * k, -0.4 + 0.2 * k, 0.22)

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
tail = np.ones(N); a = ns(70.2); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
