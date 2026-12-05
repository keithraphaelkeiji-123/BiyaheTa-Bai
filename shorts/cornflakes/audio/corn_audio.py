# Sound for "Operation Cornflakes" (1945): a snare-roll hook, a sneaky spy theme, a Rome tarantella, a march for the attack,
# a light postal oompah, a breakfast music box, a dark Trojan-horse pad and a sad music box over the ruins.
# Output: mix.wav, stems/, cues.md. Run: python3 -I corn_audio.py
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2035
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



T_BOMBED, T_DELIVER, T_CANT, T_GERMANY, T_ROME, T_ENV, T_BAGS, T_PHONE, T_STAMPS, T_NORMAL, T_SKULL, T_FUTSCH, T_RUINED = 1.85, 4.44, 13.35, 14.81, 18.84, 19.97, 21.2, 23.6, 25.55, 27.2, 28.47, 33.43, 34.74
T_FIGHTER, T_HIT, T_DROP, T_WRECK, T_PICKED, T_THEMSELVES, T_CORN, T_BREAKFAST, T_WHY, T_TROJAN, T_MESSAGE, T_WHO = 36.26, 38.25, 39.84, 41.85, 43.7, 46.62, 48.91, 51.1, 52.16, 54.38, 55.72, 57.16
T_TWIST, T_HOMES, T_NOWHERE, T_GO = 59.71, 62.52, 65.08, 65.81
CH.update({"Dm7": [38, 53, 57, 60], "Am": [45, 52, 57, 60], "E7": [40, 50, 56, 59], "Bb7": [46, 50, 53, 56]})
# 0-3.3 hook: a snare roll and low brass building to the blast; timpani + cymbal on 'bombed'
for tt, vv in I.snare_roll(0.1, T_BOMBED - 0.05, 0.12, 0.5, r, rate=24.0): note(I.snare(vv, r, dur=0.12, tune=1.0, snappy=0.7), tt, -0.05)
for k, m in enumerate([38, 38, 41, 38, 43, 44]): note(I.brass(F(m), 0.22, 0.45 + 0.05 * k, r, kind="tuba"), 0.05 + 0.29 * k, -0.1)
stab(T_BOMBED, [38, 44, 50, 53], 0.9); note(I.timpani(F(38), 1.0, r, dur=1.6), T_BOMBED); note(I.cymbal(0.8, r, dur=2.0), T_BOMBED, 0.2)
# 3.3-5.9 'so they could deliver the mail': a cheeky pluck run and a tuba boop
for k, m in enumerate([62, 65, 69, 74, 72, 69]): note(I.pluck(F(m), 0.4, r, dur=0.2, bright=0.8), 3.45 + 0.14 * k, 0.15 * (-1) ** k)
note(I.brass(F(38), 0.4, 0.6, r, kind="tuba"), T_DELIVER, 0.0); note(I.brass(F(45), 0.4, 0.55, r, kind="tuba"), T_DELIVER + 0.3, 0.0)
sec("snare roll to the blast; cheeky plucks + boop on 'deliver'", 0, 5.9)
# 5.9-16.0 the OSS: the sneaky spy theme; a sad trombone on 'can't'
spy(5.95, 13.2, 0.48, bpm=118)
wah(T_CANT + 0.05, 58, 0.55)
spy(14.4, 16.0, 0.36, bpm=118)
sec("spy theme; wah on 'can't mail it'", 5.95, 16.0)
# 16.0-24.5 Rome: a quick mandolin tarantella (Dm / A7); a glock on 'Rome'
banjo(16.05, 24.4, ["Dm", "A7", "Dm", "A7", "Gm", "Dm", "A7", "Dm"], 0.42, bpm=168)
oompah(16.05, 24.4, ["Dm", "A7", "Dm", "A7"], 0.3, bpm=112)
for j, m in enumerate([74, 78, 81]): note(I.glock(F(m), 0.4, r, dur=1.0), T_ROME + 0.08 * j, 0.15)
sec("mandolin tarantella in Rome; glock on 'Rome'", 16.05, 24.4)
# 24.5-36.0 the stamps: spy pizzicato; a sting on 'skull'; a music-box twinkle on 'Futsches'; a tuba laugh
spy(24.5, 28.3, 0.4, bpm=118, base=-2)
stab(T_SKULL, [37, 43, 49, 52], 0.75, "horn"); note(I.timpani(F(37), 0.8, r, dur=1.2), T_SKULL)
note(I.pad([F(37), F(44), F(49)], 4.6, 0.12, r, att=0.4, rel=0.6, warm=500), 28.6)
for k, m in enumerate([81, 77, 74, 77, 81, 86]): note(I.musicbox(F(m), 0.32, r, dur=0.9), T_FUTSCH + 0.12 * k, 0.15 * (-1) ** k)
for k, m in enumerate([38, 41, 38, 45]): note(I.brass(F(m), 0.18, 0.5, r, kind="tuba"), T_RUINED + 0.17 * k, 0.0)
sec("spy pizz; sting on 'skull'; music box on 'Futsches'; tuba laugh", 24.5, 36.0)
# 36.0-42.7 the attack: a driving snare march and brass ostinato, a big hit on the train, a falling figure for the bags
for k in range(14): note(I.snare(0.32 + 0.02 * k, r, dur=0.12, tune=1.0, snappy=0.7), 36.05 + 0.15 * k, -0.05); note(I.snare(0.25, r, dur=0.1, tune=1.0, snappy=0.7), 36.12 + 0.15 * k, 0.05)
for k in range(9): note(I.brass(F([38, 41, 43, 44][k % 4]), 0.2, 0.55, r, kind="stab"), 36.1 + 0.24 * k, 0.1)
stab(T_HIT, [38, 45, 50, 57], 0.95); note(I.timpani(F(38), 1.0, r, dur=1.6), T_HIT); note(I.cymbal(0.85, r, dur=2.0), T_HIT, -0.2)
for k, m in enumerate([86, 83, 79, 76, 72, 69]): note(I.glock(F(m), 0.35, r, dur=0.6), T_DROP + 0.3 + 0.27 * k, 0.15 * (-1) ** k)
sec("snare march + brass to the hit; falling glock for the bags", 36.05, 42.6)
# 42.7-51.9 the postmen and breakfast: a light German oompah march; a glock morning chime on 'breakfast'
oompah(42.7, 47.5, ["F", "C7", "F", "C7", "Bb", "F", "C7", "F"], 0.4, bpm=116, tune=[65, 69, 72, 69, 70, 67, 64, 65], lead="fife", snare=True)
oompah(47.6, 51.8, ["F", "Bb", "C7", "F"], 0.3, bpm=96, tune=[72, 77, 76, 72, 74, 70, 67, 69], lead="musicbox")
for j, m in enumerate([77, 81, 84]): note(I.glock(F(m), 0.45, r, dur=1.4), T_BREAKFAST + 0.1 * j, 0.15)
sec("postal oompah march; breakfast music box; glock on 'breakfast'", 42.7, 51.9)
# 51.9-58.9 why read it / the Trojan horse: a dark spy pad with pizzicato; a horn sting on 'Trojan'; a sly stab on 'who'
note(I.pad([F(38), F(45), F(50), F(53)], 6.9, 0.13, r, att=0.5, rel=0.6, warm=600), 52.0)
for k in range(16): note(I.pluck(F([50, 53, 57, 53][k % 4]), 0.32, r, dur=0.18, bright=0.5), 52.0 + 0.42 * k, 0.2 * (-1) ** k)
stab(T_TROJAN, [43, 50, 55], 0.6, "horn"); stab(T_WHO, [45, 52, 57], 0.5, "horn")
sec("dark pad + pizz; horn stings on 'Trojan' and 'who'", 52.0, 58.9)
# 58.9-67.8 the twist: the music drops out, a low hit, then a sad slow music box over a cold pad
note(I.timpani(F(36), 0.9, r, dur=1.8), T_TWIST); stab(T_TWIST, [36, 43, 48], 0.6, "horn")
note(I.pad([F(38), F(45), F(50), F(53)], 7.6, 0.12, r, att=1.0, rel=1.4, warm=500), 60.1)
for k, m in enumerate([74, 72, 69, 65, 67, 69, 62, 0, 65, 64, 62]):
    if m: note(I.musicbox(F(m), 0.3, r, dur=1.6), 60.4 + 0.62 * k, 0.15 * (-1) ** k)
sec("drop-out; sad music box over a cold pad", 59.7, 67.8)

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
# ---- the rail valley (0-5.9 and 36-45): wind, the train, the fighters, guns, the blast, fire, sacks in the snow ----
bed(G.breeze(5.9, r, 0.6, gust=0.4), 0.0, 5.9, 0.35, name="valley wind")
chug(0.0, T_BOMBED, 4.2, 0.22)
plane_pass(0.0, 2.8, -0.9, 0.8, 0.7)
fx(mg(0.75), T_BOMBED - 0.8, 0.2, 0.55, name="guns")
fx(boom_snd(), T_BOMBED, 0.0, 1.0, name="blast")
bed(crackle(4.0), T_BOMBED + 0.3, 5.9, 0.35, name="fire")
plane_pass(3.2, 2.2, -0.6, 0.9, 0.45)
for k in range(5): fx(whistle_fall(0.8), 3.4 + 0.22 * k, 0.2 * (-1) ** k, 0.25); fx(thud(), 4.3 + 0.22 * k, 0.1 * (-1) ** k, 0.45)
fx(thud(), T_DELIVER, -0.2, 0.7, name="sack in the snow")
bed(G.breeze(9.0, r, 0.6, gust=0.4), 36.0, 45.0, 0.35)
chug(36.0, T_HIT, 4.5, 0.25)
plane_pass(T_HIT - 2.1, 3.0, -0.9, 0.9, 0.75); plane_pass(T_HIT - 1.85, 3.0, -0.7, 0.9, 0.5)
fx(mg(0.75), T_HIT - 0.8, 0.2, 0.6, name="guns")
fx(boom_snd(), T_HIT, 0.0, 1.0, name="blast")
fx(screech(1.0), T_HIT + 0.1, 0.0, 0.25, name="brakes")
bed(crackle(7.0), T_HIT + 0.4, 45.0, 0.35, name="fire")
plane_pass(39.8, 2.6, -0.8, 0.9, 0.5)
for k in range(5): fx(whistle_fall(0.9), T_DROP + 0.3 + 0.22 * k, 0.2 * (-1) ** k, 0.25); fx(thud(), T_DROP + 1.3 + 0.22 * k, 0.1 * (-1) ** k, 0.5)
feet(42.7, 45.0, 2.2, 0.3)
fx(paper(0.3), T_PICKED, -0.2, 0.35); fx(paper(0.3), 44.3, 0.2, 0.3)
# ---- the OSS office: room tone, footsteps, folder slap, the mailbox gag ----
bed(lp(colored(ns(10.2), r, -1.2), 300) * 0.4, 5.9, 16.0, 0.3, name="office tone")
feet(5.95, 8.0, 2.6, 0.35)
fx(paper(0.35), 8.05, 0.0, 0.5, name="folder on desk")
fx(paper(0.25), 12.95, -0.3, 0.4); fx(boing(), T_CANT, -0.3, 0.55, name="letter spat out"); fx(thud(), T_CANT + 0.35, -0.2, 0.35)
# ---- Rome: the press, stamping, paper, phone-book pages ----
bed(G.bird_chirps(8.4, r, 0.25), 16.0, 24.4, 0.2)
t = 16.1
while t < 24.4: fx(pressclunk(), t, 0.3, 0.3); t += 1.0
t = 19.1
while t < T_PHONE - 1.0: fx(stamp(), t, -0.25, 0.4); t += 0.25
for k in range(5): fx(paper(0.2), T_PHONE - 0.4 + 0.25 * k, -0.3, 0.3)
t = 24.6
while t < 27.6: fx(pressclunk(), t, 0.3, 0.45); t += 0.66
fx(paper(0.4), T_STAMPS, 0.2, 0.5, name="stamp sheet")
fx(pop_snd(), T_SKULL, 0.0, 0.5, name="skull"); fx(ding(1600), T_FUTSCH, 0.0, 0.45, name="Futsches")
laughs(T_RUINED, 5, 0.35)
# ---- the town and the kitchen ----
bed(G.breeze(2.7, r, 0.3) + G.bird_chirps(2.7, r, 0.3), 45.0, 47.7, 0.3)
feet(45.0, 45.9, 2.4, 0.35); feet(47.0, 47.6, 2.4, 0.35)
fx(clack(), 46.6, 0.3, 0.6, name="letter slot")
bed(lp(colored(ns(10.0), r, -1.0), 500) * 0.3, 47.6, 54.6, 0.25, name="kitchen tone")
t = 47.7
while t < 54.6: fx(tick(int((t - 47.7) * 2) % 2), t, 0.4, 0.18); t += 0.5
fx(clack(), 47.9, -0.5, 0.6, name="letter slot"); fx(paper(0.2), 48.25, -0.5, 0.4)
feet(48.5, 50.4, 2.4, 0.3)
fx(G.clink(r), 50.6, 0.2, 0.35, name="cup")
fx(paper(0.45), T_BREAKFAST, 0.0, 0.55, name="opens the letter")
# ---- the night office: the clock, the hatch creak, a pop for the tiny postman ----
bed(lp(colored(ns(4.3), r, -1.2), 250) * 0.35, 54.6, 58.9, 0.3)
fx(G.creak(0.6, r), T_MESSAGE - 0.1, 0.0, 0.45, name="hatch")
fx(pop_snd(), T_WHO, 0.0, 0.45)
# ---- the ruins: cold wind, distant fire, slow footsteps, the letter drifting down ----
bed(G.breeze(9.0, r, 0.7, gust=0.6), 58.9, 67.8, 0.45, name="ruin wind")
bed(crackle(9.0, 6), 58.9, 67.8, 0.2, name="distant fires")
t = 59.0
while t < 62.6: fx(G.stroll_step(r, 0.4), t, 0.1, 0.25); t += 0.6
fx(paper(0.6) * 0.5, T_NOWHERE + 0.2, -0.2, 0.35, name="letter drifts down")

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
tail = np.ones(N); a = ns(66.6); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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






