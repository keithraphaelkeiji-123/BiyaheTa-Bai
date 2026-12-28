# Sound for "The 38-Minute War": a Zanzibar oud-and-drum tune for the palace, a Royal Navy march for the fleet, a ticking clock, a broadside, and a bill.
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2160
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1896)
# ---------------------------------------------------------------- music
mus = np.zeros((2, N))
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
CH = {"D": [38, 50, 54, 57], "Gm": [43, 50, 55, 58], "Cm": [36, 51, 55, 60], "Eb": [39, 51, 55, 58], "Bb": [46, 50, 53, 58],
      "F7": [41, 51, 57, 60], "F": [41, 53, 57, 60], "Dm": [38, 50, 53, 57], "A7": [45, 49, 52, 55], "C": [36, 52, 55, 60], "G7": [43, 50, 53, 59]}
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "_t.py")).read())
SHOT_A = [0, 56, 118, 182, 262, 335, 395, 480, 570, 640, 702, 770, 845, 905, 1000, 1068, 1130, 1196, 1240, 1315, 1420, 1500, 1568, 1622, 1680, 1752, 1820, 1890, 1962, 2160]
S = [a / FPS for a in SHOT_A]
HOOK_FIRE, OPEN_FIRE, GLAS_FIRE, GLAS_HIT, POLE_HIT = 0.5, 40.05, 41.8, 42.85, 53.1
# Hijaz on D: D Eb F# G A Bb C
HIJ = [62, 0, 63, 66, 0, 67, 66, 63, 62, 0, 0, 60, 62, 63, 66, 0]
def drum(t, vel=0.5, low=True):
    note(I.timpani(F(38 if low else 50), vel * 0.5, r, dur=0.5), t, -0.05) if low else note(I.brush(vel * 0.5, r, dur=0.12), t, 0.1)
def zanz(t0, t1, vel=0.45, bpm=104, seq=("D", "D", "Cm", "D"), bold=False):
    """oud-like plucks in Hijaz over a frame-drum: DUM . tek tek DUM . tek ."""
    B = 60 / bpm / 2; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 8) % len(seq)]]
        if k % 8 in (0, 5): drum(t, vel, True)
        if k % 8 in (2, 3, 6): drum(t, vel * 0.8, False)
        m = HIJ[k % 16]
        if m: note(I.pluck(F(m), vel * 0.42, r, dur=0.35, bright=0.75), t, 0.2)
        if bold and m: note(I.fife(F(m + 12), B * 0.9, vel * 0.18, r), t, -0.15)
        if k % 4 == 0: note(I.pluck(F(c[0]), vel * 0.4, r, dur=0.5, bright=0.3), t, -0.15)
        k += 1; t += B
def oompah(t0, t1, seq, vel=0.5, bpm=112, tune=None, snare=False, base=0):
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 4) % len(seq)]]
        if k % 2 == 0: note(I.brass(F(c[0] + base - (0 if k % 4 == 0 else -7)), B * 0.42, vel * 0.8, r, kind="tuba"), t, -0.1)
        else: note(sum(I.pluck(F(m + base), vel * 0.22, r, dur=0.22, bright=0.6) for m in c[1:]), t, 0.25)
        if tune is not None:
            m = tune[k % len(tune)] + base
            note(I.brass(F(m - 12), B / 2 * 0.8, vel * 0.4, r, kind="horn"), t, 0.1)
            note(I.fife(F(tune[(k + 1) % len(tune)] + base), B / 2 * 0.8, vel * 0.2, r), t + B / 2, 0.1)
        if snare: note(I.snare(vel * (0.3 if k % 2 else 0.18), r, dur=0.14, tune=0.9, snappy=0.6), t, -0.05)
        k += 1; t += B
SPY = [50, 0, 53, 0, 57, 0, 58, 57, 0, 53, 0, 52, 50, 0, 0, 0]
def spy(t0, t1, vel=0.45, bpm=118):
    B = 60 / bpm / 2; t, k = t0, 0
    bass = [38, 45, 41, 45, 38, 45, 43, 45, 38, 45, 41, 45, 37, 45, 40, 45]
    while t < t1 - 0.05:
        if k % 2 == 0: note(I.pluck(F(bass[(k // 2) % 16]), vel * 0.55, r, dur=0.3, bright=0.3), t, -0.1)
        m = SPY[k % 16]
        if m: note(I.pluck(F(m + 12), vel * 0.32, r, dur=0.18, bright=0.8), t, 0.2)
        if k % 4 == 2: note(I.brush(vel * 0.35, r, dur=0.2), t, 0.0)
        k += 1; t += B
def stab(t, ms, vel=0.8, kind="stab"):
    for m in ms: note(I.brass(F(m), 0.45, vel, r, kind=kind), t, 0.1 * (m % 3 - 1))
def wah(t, m0=58, g=0.6):
    for k, (m, d) in enumerate([(m0, 0.25), (m0 - 1, 0.25), (m0 - 2, 0.25), (m0 - 3, 0.8)]): note(I.brass(F(m - 12), d, g, r, kind="horn", fall=(-2.0 if k == 3 else 0.0)), t + k * 0.25, 0.0)
def fanfare(t, root=58, g=0.6):
    for k, m in enumerate([root, root + 4, root + 7, root + 12]): note(I.brass(F(m - 12), 0.15 if k < 3 else 0.9, g, r, kind="horn"), t + 0.12 * k, 0.1)
MARCH = [70, 70, 74, 77, 75, 74, 72, 70]
# 0-4.0 hook: a gun goes off over breakfast
stab(HOOK_FIRE, [34, 46, 50, 53], 0.7, "stab"); note(I.cymbal(0.4, r, dur=1.6), HOOK_FIRE + 0.02, 0.0)
oompah(1.3, 4.0, ["Bb", "F7"], 0.36, bpm=128, tune=MARCH, snare=True)
note(I.glock(F(86), 0.4, r, dur=0.9), T_COLD, 0.2)
sec("stab + cymbal on the hook gun; a quick navy march; ting on 'cold'", 0, 4.0)
# 4.0-13.4 Zanzibar: the sultan dies, Khalid seizes the palace
zanz(4.05, 5.9, 0.42)
note(I.pad([F(38), F(41), F(45)], 2.4, 0.1, r, att=0.2, rel=0.6, warm=450), T_DIES - 0.05); note(I.timpani(F(38), 0.7, r, dur=1.6), T_DIES)
zanz(8.4, 13.35, 0.46, bpm=116, bold=True)
stab(T_CROWNS, [38, 50, 54, 57], 0.6, "horn"); note(I.cymbal(0.3, r, dur=1.2), T_CROWNS, 0.2)
sec("Zanzibar oud + frame drum; low hit on 'dies'; bolder as Khalid seizes; stab on 'crowns'", 4.0, 13.4)
# 13.4-19.2 the treaty and Britain's pick: the sneaky pizz
spy(13.45, 19.15, 0.4)
note(I.timpani(F(41), 0.6, r, dur=1.0), T_TREATY); stab(T_ELSE, [46, 50, 53, 58], 0.5, "horn")
sec("sly pizz for the treaty; stab on 'someone else'", 13.45, 19.2)
# 19.2-23.5 the fleet steams in: Royal Navy march
fanfare(T_FIVE - 0.05, 58, 0.5); oompah(19.75, 23.45, ["Bb", "F7", "Bb", "Eb"], 0.46, bpm=120, tune=MARCH, snare=True)
stab(T_AIM, [34, 46, 50, 53], 0.6, "stab")
sec("fanfare + navy march; stab as the guns aim", 19.25, 23.5)
# 23.5-28.2 Rawson's ultimatum: a tight snare and ticking pad
for k in range(18): note(I.snare(0.12 + 0.01 * k, r, dur=0.1, tune=1.1, snappy=0.4), 23.6 + 0.25 * k, -0.05)
note(I.pad([F(46), F(50), F(53)], 4.5, 0.08, r, att=0.4, rel=0.4, warm=600), 23.6)
stab(T_NINE, [34, 46, 49, 53], 0.6, "stab"); note(I.timpani(F(34), 0.8, r, dur=1.4), T_NINE)
sec("tight snare under the ultimatum; hit on 'nine'", 23.55, 28.2)
# 28.2-37.7 Khalid doesn't budge: the Zanzibar tune, bold, then a wah on 'bluffing'
zanz(28.3, 36.6, 0.48, bpm=120, bold=True)
stab(T_GLASGOW, [38, 50, 54, 57], 0.45, "horn")
wah(T_BLUFF - 0.05, 58, 0.42)
sec("defiant Zanzibar tune; wah on 'bluffing'", 28.3, 37.7)
# 37.7-40.0 nine o'clock: the music holds its breath
note(I.pad([F(34), F(41), F(46)], 2.4, 0.11, r, att=0.3, rel=0.3, warm=350), 37.7)
for k in range(7): note(I.timpani(F(34), 0.25 + 0.08 * k, r, dur=0.4), 38.0 + 0.3 * k, 0.0)
sec("held low pad and a building timpani as the clock reaches two past", 37.7, 40.0)
# 40.0-47.4 the bombardment: big hits; then a short horn line for the rescue
stab(OPEN_FIRE, [29, 41, 44, 48], 0.85, "stab"); note(I.cymbal(0.5, r, dur=2.0), OPEN_FIRE, 0.0)
stab(GLAS_HIT, [31, 43, 46, 50], 0.6, "stab")
for k, (m, d) in enumerate([(58, 0.4), (62, 0.4), (65, 0.8), (63, 0.4), (62, 1.0)]): note(I.brass(F(m - 12), d, 0.4, r, kind="horn"), 44.8 + [0, 0.4, 0.8, 1.6, 2.0][k], 0.1)
note(I.pad([F(46), F(50), F(53), F(58)], 2.8, 0.07, r, att=0.4, rel=0.6, warm=700), 44.8)
sec("big stab on the broadside; hit as the Glasgow sinks; brave horn for the rescue", 40.0, 47.4)
# 47.4-56.0 the palace burns, the flag falls; one sailor hurt
note(I.pad([F(33), F(40), F(45)], 5.4, 0.1, r, att=0.4, rel=0.8, warm=400), 47.5)
for k in range(10): note(I.timpani(F(33), 0.35, r, dur=0.6), 47.6 + 0.55 * k, 0.0)
stab(POLE_HIT, [29, 41, 44, 48], 0.6, "stab"); note(I.cymbal(0.35, r, dur=1.2), POLE_HIT + 0.3, 0.1)
note(I.glock(F(84), 0.35, r, dur=0.9), T_HURT, 0.2); note(I.glock(F(79), 0.3, r, dur=0.9), T_HURT + 0.25, -0.2)
sec("low drone + slow drum while the palace burns; hit as the flag falls; a small ting for one sailor hurt", 47.5, 56.0)
# 56.0-58.4 thirty-eight minutes
note(I.timpani(F(46), 0.6, r, dur=1.0), T_38); note(I.cymbal(0.3, r, dur=1.2), T_38, 0.2); fanfare(T_38 + 0.05, 58, 0.35)
sec("hit + mini fanfare on 'thirty-eight'", 56.0, 58.4)
# 58.4-63.2 Khalid slips away
spy(58.45, 63.15, 0.42, bpm=126)
sec("sneaky pizz as Khalid slips away", 58.45, 63.2)
# 63.2-66.6 Britain's pick is sultan: a warm march
fanfare(T_PICK, 58, 0.45); oompah(63.6, 66.5, ["Bb", "Eb", "F7", "Bb"], 0.4, bpm=112, tune=MARCH)
sec("warm march for the new sultan", 63.2, 66.6)
# 66.6-72 the bill
note(I.pad([F(46), F(50), F(53)], 2.2, 0.08, r, att=0.3, rel=0.4, warm=500), 66.65)
stab(T_BILL, [34, 46, 50, 53], 0.55, "horn")
wah(T_SHELLS + 0.35, 58, 0.45)
note(I.glock(F(82), 0.35, r, dur=1.4), 71.2, 0.0)
sec("hush pad; stab on 'the bill'; sad trombone wah after 'shells'", 66.65, 72.0)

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

WHIPS = []  # no whooshes on cuts (rule 32)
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
def street(t0, t1, g=0.22, birds=True):
    bed(G.breeze(t1 - t0 + 0.3, r, 0.3), t0, t1, g); murmur(t0, t1, g * 0.8, 3)
    if birds: bed(G.bird_chirps(t1 - t0 + 0.3, r, 0.4), t0, t1, g * 0.7)
def steam(d=1.2):
    n = ns(d); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.2), 900) * np.sin(np.pi * tt / d) ** 0.5 * 0.5
def chuff(t0, t1, rate0=1.5, rate1=4.5, g=0.4):
    t = t0
    while t < t1:
        u = (t - t0) / max(0.1, t1 - t0); n = ns(0.22); tt = np.arange(n) / SR
        fx(bp(colored(n, r, 0.0), 300, 3500) * np.exp(-tt / 0.07), t, 0.2, g); t += 1 / (rate0 + (rate1 - rate0) * u)
def train_whistle(d=1.0):
    n = ns(d); tt = np.arange(n) / SR; env = np.clip(tt / 0.05, 0, 1) * np.clip((d - tt) / 0.15, 0, 1)
    return sum(np.sin(2 * np.pi * f * tt) * a for f, a in [(880, 0.5), (1108, 0.4), (1318, 0.3)]) * env * 0.35 + hp(colored(n, r, 0.2), 2000) * env * 0.08
def police_whistle(d=0.8):
    n = ns(d); tt = np.arange(n) / SR; f = 2800 * (1 + 0.04 * np.sign(np.sin(2 * np.pi * 28 * tt)))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(tt / 0.02, 0, 1) * np.clip((d - tt) / 0.05, 0, 1) * 0.3
def foghorn(d=2.0):
    n = ns(d); tt = np.arange(n) / SR; env = np.clip(tt / 0.2, 0, 1) * np.clip((d - tt) / 0.5, 0, 1)
    x = sum(np.sin(2 * np.pi * f * tt) / k for k, f in enumerate([110, 220, 330, 440], 1))
    return lp(x, 700) * env * 0.6
def ship_horn(d=1.6):
    return foghorn(d) * 0.8 + lp(sum(np.sin(2 * np.pi * f * np.arange(ns(d)) / SR) for f in [147, 294]), 600) * np.clip(np.arange(ns(d)) / SR / 0.1, 0, 1) * np.clip((d - np.arange(ns(d)) / SR) / 0.4, 0, 1) * 0.3
def typewriter(t0, t1, g=0.3):
    t = t0
    while t < t1: fx(clack(), t, 0.1, g); t += float(r.uniform(0.07, 0.16))
def coinflip():
    n = ns(0.5); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * 4200 * tt) * np.exp(-tt / 0.12) * (0.6 + 0.4 * np.sin(2 * np.pi * 30 * tt)) * 0.3
def fan_hum(d):
    n = ns(d); tt = np.arange(n) / SR
    return lp(colored(n, r, -0.8), 600) * (0.7 + 0.3 * np.sin(2 * np.pi * 2.2 * tt)) * 0.3
# ---------------------------------------------------------------- story SFX
def harbour(t0, t1, g=0.3, gl=True):
    sea(t0, t1, g); bed(G.breeze(t1 - t0 + 0.3, r, 0.4), t0, t1, g * 0.6)
    if gl: gulls(t0, t1, 1.4, g * 0.8)
def naval_gun(t, p=0.0, g=0.6, big=1.0, name=None):
    fx(boom_snd(2.0 + big), t, p, g * big, name=name); fx(hp(colored(ns(0.3), r, 0.0), 600) * np.exp(-np.arange(ns(0.3)) / SR / 0.02), t, p, g * 0.7)
def shell_hit(t, p=0.0, g=0.5):
    fx(boom_snd(2.4), t, p, g); fx(G.rattle(0.8, r, 30, heavy=True), t + 0.1, p, g * 0.6); fx(G.wood_crack(r), t + 0.05, p, g * 0.5)
def oars(t0, t1, every=0.9, g=0.35):
    t = t0
    while t < t1: fx(paddle(), t, -0.2, g); fx(G.creak(0.25, r), t + 0.15, 0.1, g * 0.3); t += every
# 0-1.9 hook: the gun goes off over breakfast
harbour(0, S[2], 0.28)
naval_gun(HOOK_FIRE, 0.1, 0.6, 1.0, name="the Thrush's gun fires")
for k in range(4): fx(clink(), HOOK_FIRE + 0.05 + 0.07 * k, -0.2, 0.35, name="the teacup rattles" if k == 0 else None)
fx(G.whoa(r), 2.2, 0.2, 0.18, name="sailor yelps")
fx(clink(), T_COLD, -0.1, 0.25)
# 3: aerial over Zanzibar
fx(G.whoosh(1.2, r, 0.5, 300, 1800), S[2] + 0.1, 0.0, 0.3, name="aerial swoop")
murmur(S[2], S[3], 0.18, 3)
# 4: the empty throne, mourners
room_tone(S[3], S[4], 0.22); fx(bong(), T_DIES + 0.05, 0.0, 0.35, name="a mourning bell")
for k in range(3): fx(G.oof(r, "sigh"), 7.0 + 0.5 * k, -0.4 + 0.4 * k, 0.12)
# 5: Khalid storms the gate
street(S[4], S[5], 0.2); feet(8.75, 11.2, 2.6, 0.32); feet(8.9, 11.2, 2.4, 0.25, 0.05)
fx(G.creak(0.9, r), 9.6, 0.2, 0.35, name="palace gate creaks"); fx(G.push_thump(r), 10.55, 0.0, 0.35)
murmur(9.8, S[5], 0.25, 6)
# 6: crowned
room_tone(S[5], S[6], 0.2); fx(G.hurrah(r, 1.0, 1.05), T_CROWNS + 0.1, -0.2, 0.25, name="supporters cheer"); fx(G.hurrah(r, 1.1, 1.0), T_CROWNS + 0.2, 0.3, 0.2)
fx(ding(2600), T_CROWNS, 0.2, 0.2)
# 7-8: the consul and the treaty
room_tone(S[6], S[8], 0.2); clock(S[6], S[8], 0.15); bed(fan_hum(S[8] - S[6]), S[6], S[8], 0.15)
fx(paper(0.6), T_PROBLEM + 0.3, 0.0, 0.35, name="the treaty unrolls"); fx(tap(), T_TREATY, 0.0, 0.4); fx(tap(), T_TREATY + 0.3, 0.0, 0.35)
fx(G.creak(0.6, r), 17.1, 0.3, 0.25, name="door opens for Hamud"); feet(17.3, 18.6, 2.0, 0.22)
# 9: the fleet steams in
harbour(S[8], S[10], 0.3); chug(S[8], S[9], 3.0, 0.2); fx(ship_horn(1.4), T_STEAM, -0.3, 0.38, name="ship's horn")
bed(G.water_bed(S[9] - S[8] + 0.3, r, 0.8), S[8], S[9], 0.25, name="bow wash")
# 10: the gun swings
fx(G.chain_groan(1.6, r), 21.4, 0.0, 0.35, name="the gun turret grinds round"); fx(G.creak(1.0, r, 60, 90), 21.5, 0.1, 0.3)
fx(G.hammer_hit(r, 0.6), T_AIM + 0.15, 0.0, 0.4, name="gun locks on")
# 11-12: the admiral's cabin
room_tone(S[10], S[12], 0.2); bed(G.water_bed(S[12] - S[10] + 0.3, r, 0.3), S[10], S[12], 0.12); clock(S[10], S[12], 0.18)
fx(quill(1.4), T_SENDS - 0.3, 0.0, 0.4, name="quill scratches"); fx(stamp(), T_MSG + 0.4, 0.0, 0.45, name="the seal")
fx(paper(0.4), 25.9, 0.0, 0.3); fx(bong(), T_NINE, 0.2, 0.25, name="clock strikes in the macro")
# 13-14: Khalid refuses; men pack the courtyard
harbour(S[12], S[15], 0.24); fx(G.oof(r, "oof"), T_BUDGE, 0.0, 0.18, name="Khalid huffs")
murmur(29.5, S[14], 0.3, 8); feet(29.3, 33.0, 5.0, 0.22, 0.08); feet(29.4, 33.0, 4.4, 0.2, 0.08)
fx(G.hurrah(r, 1.0, 1.0), T_MEN + 0.1, 0.0, 0.25, name="the men cheer"); fx(G.hurrah(r, 1.2, 1.1), T_MEN + 0.3, 0.4, 0.2)
fx(G.creak(1.4, r, 40, 70), T_CANNON - 0.4, -0.2, 0.35, name="old cannon wheels"); fx(G.rattle(0.5, r, 20), T_CANNON + 0.6, -0.2, 0.25)
# 15: the Glasgow
bed(G.water_bed(S[15] - S[14] + 0.3, r, 1.0), S[14], S[15], 0.25, name="lapping at the mooring"); fx(bikebell(), T_GLASGOW + 0.1, 0.3, 0.2, name="ship's bell")
fx(G.creak(0.8, r), 34.9, -0.2, 0.25)
# 16: Khalid laughs it off
room_tone(S[15], S[16], 0.2); laughs(T_BET + 0.3, 4, 0.18)
# 17: the clock tower
harbour(S[16], S[17], 0.2, gl=False)
fx(bong(), T_NINE2, 0.0, 0.4, name="the clock strikes nine"); clock(T_NINE2 + 0.5, 40.0, 0.35); cues.append("| sfx | the clock ticks to two past | 38.2-40.0 s |")
# 18: the broadside
for k, (dt, p) in enumerate([(0.0, -0.6), (0.12, 0.5), (0.25, -0.2), (0.4, 0.7), (0.55, -0.8), (0.7, 0.2)]):
    naval_gun(OPEN_FIRE + dt, p, 0.55, 1.2 if k == 0 else 0.9, name="the broadside" if k == 0 else None)
fx(mega_boom(), OPEN_FIRE + 0.05, 0.0, 0.45)
for k in range(5): fx(whistle_fall(0.6, 2400, 900), OPEN_FIRE + 0.2 + 0.1 * k, 0.6 - 0.3 * k, 0.25)
for k in range(5): shell_hit(OPEN_FIRE + 0.85 + 0.18 * k, -0.5 + 0.25 * k, 0.5)
cues.append(f"| sfx | shells hit the palace | {OPEN_FIRE + 0.85:.2f}-{OPEN_FIRE + 1.6:.2f} s |")
# 19: the Glasgow fires back, is hit, sinks
naval_gun(GLAS_FIRE, -0.3, 0.45, 0.6, name="the Glasgow fires back")
fx(mega_boom(), GLAS_HIT, 0.0, 0.5, name="the Glasgow is hit"); fx(G.splash_big(r), GLAS_HIT + 0.2, 0.0, 0.5)
fx(G.timber_tear(r, 1.0), GLAS_HIT + 0.4, 0.2, 0.35); bed(gurgle(2.2), GLAS_HIT + 0.6, 45.0, 0.45, name="she sinks: gurgle")
bed(crackle(3.0), GLAS_HIT + 0.2, S[19], 0.25)
# 20: the rescue boat
sea(S[19], S[20], 0.3); oars(44.9, 47.3, 0.85, 0.4); cues.append("| sfx | oars | 44.9-47.3 s |")
fx(G.splash_big(r), T_PULL + 0.2, 0.3, 0.3, name="pulling a sailor out"); fx(G.oof(r, "oof"), T_PULL + 0.35, 0.3, 0.2)
for k in range(3): fx(boom_snd(1.6), 44.2 + 1.1 * k, 0.7, 0.18)
# 21-22: the palace burns
bed(crackle(S[22] - S[20], 20), S[20], S[22], 0.45, name="the palace burns"); bed(roar(S[22] - S[20]), S[20], S[22], 0.35)
for k in range(4): shell_hit(47.6 + 1.0 * k, float(r.uniform(-0.6, 0.6)), 0.35)
fx(G.wood_crack(r), 50.6, 0.3, 0.4, name="beams give way"); fx(G.rattle(1.0, r, 30, heavy=True), 50.8, 0.3, 0.35)
bed(G.breeze(S[22] - S[21], r, 0.8), S[21], S[22], 0.25)
# 23: the flag is shot down
bed(crackle(S[23] - S[22], 12), S[22], S[23], 0.3); bed(G.flag_flutter(S[23] - S[22], r), S[22], POLE_HIT, 0.35, name="the flag flutters")
shell_hit(POLE_HIT - 0.05, 0.0, 0.5); fx(G.wood_crack(r), POLE_HIT + 0.05, 0.0, 0.55, name="the flagpole snaps")
fx(G.whoosh(0.8, r, 0.5, 250, 1500), POLE_HIT + 0.2, 0.0, 0.35); fx(thud(), POLE_HIT + 0.95, 0.0, 0.5, name="the pole hits the ground")
# 24: one sailor hurt
harbour(S[23], S[24], 0.22); fx(G.oof(r, "oof"), T_HURT - 0.2, 0.2, 0.22, name="the sailor winces")
# 25: the watch
harbour(S[24], S[25], 0.15, gl=False); fx(G.clink(r), 56.1, 0.0, 0.3, name="watch lid clicks open")
for k in range(5): fx(tick(k % 2 == 0), 56.4 + 0.25 * k, 0.0, 0.45)
fx(ding(2400), T_38, 0.0, 0.3, name="ding: thirty-eight minutes")
# 26-27: Khalid slips away; the German consulate
street(S[25], S[27], 0.2, birds=False); tiptoe(58.6, 60.0, 2.6, 0.25); cues.append("| sfx | tiptoes | 58.6-60.0 s |")
fx(G.creak(1.0, r), T_CONSUL - 0.2, 0.2, 0.35, name="consulate gate creaks"); fx(G.push_thump(r), 61.0, 0.2, 0.35, name="gate shuts")
sea(61.2, S[27], 0.25); oars(61.4, S[27], 0.9, 0.3)
# 28: Hamud crowned
room_tone(S[27], S[28], 0.2); fx(G.applause(2.2, r), T_PICK + 0.2, 0.0, 0.22, name="applause"); fx(G.hurrah(r, 1.0, 1.05), T_AFTER, 0.0, 0.2)
for k in range(3): fx(boom_snd(1.4), 64.0 + 0.9 * k, 0.8, 0.12)
cues.append("| sfx | distant gun salute | 64.0-65.8 s |")
# 29: the bill
room_tone(S[28], DUR, 0.22); clock(S[28], DUR - 0.3, 0.15)
fx(paper(0.7), T_BILL - 0.3, 0.0, 0.4, name="the bill unrolls"); fx(register(), T_SHELLS + 0.1, 0.1, 0.45, name="ka-ching")
fx(G.oof(r, "oof"), T_SHELLS + 0.9, -0.2, 0.2, name="the supporters groan")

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
tail = np.ones(N); a = ns(71.2); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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







