# Sound for "The Man Who Sold the Eiffel Tower": a sly Paris swindle waltz, a march for the police, a steam train to Vienna, a foghorn for Alcatraz.
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2205
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1925)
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





T_SOLD = 0.97; T_EIFFEL = 1.64; T_SCRAP = 2.68; T_DIDNT = 2.91; T_OWN = 3.85; T_NAME = 4.87; T_LUSTIG = 5.8; T_CON = 6.6
T_FAKE = 7.58; T_TITLE = 7.77; T_REAL = 8.5; T_TALENT = 8.7; T_READ = 9.62; T_PAPER = 10.36; T_RUST = 11.55; T_UPKEEP = 12.88
T_FORTUNE = 14.21; T_AFTER = 15.05; T_BUILT = 16.32; T_1889 = 16.91; T_FAIR = 18.03; T_NEVER = 19.09; T_LAST = 19.76
T_FORGED = 21.03; T_LETTER = 21.86; T_CALLED = 22.34; T_DEPUTY = 23.69; T_MINISTRY = 25.06; T_POSTS = 25.91; T_TELEG = 26.3
T_INVITED = 27.44; T_DEALERS = 28.71; T_FINEST = 29.84; T_HOTELS = 30.18; T_PARIS2 = 30.72
T_TOWER2 = 31.74; T_WHISPER = 32.28; T_COMING = 32.96; T_DOWN = 33.71; T_SEVEN = 33.91; T_IRON = 35.14; T_TOP = 35.48; T_SECRET = 35.68
T_ONE = 36.48; T_POISSON = 37.16; T_WANTED = 37.84; T_BADLY = 38.52; T_BUT = 39.36; T_DOUBTS = 40.48
T_CONFESS = 42.2; T_GOV = 43.0; T_TERRIBLE = 43.83; T_SIGHED = 44.29; T_GIFT = 45.61; T_HELP = 45.92
T_BRIBE = 46.81; T_SEALED = 47.0; T_REAL2 = 48.38; T_OFFICIAL = 48.56; T_ASK = 49.2
T_PAID = 50.87; T_BOARDED = 52.06; T_TRAIN = 52.63; T_VIENNA = 53.04; T_SUITCASE = 53.81; T_CASH = 54.58
T_EMBAR = 56.27; T_POLICE1 = 57.54; T_MONTHS = 58.4; T_CAMEBACK = 59.49; T_AGAIN = 61.14
T_THISTIME = 62.02; T_WENT = 62.94; T_POLICE2 = 63.52; T_ESCAPED = 64.75; T_AMERICA = 65.42; T_LATER = 66.73
T_ALCATRAZ = 67.6; T_PRINTING = 68.27; T_MONEY = 68.8; T_TOWER3 = 70.07; T_STANDING = 70.84; T_STILL2 = 71.21; T_SALE = 72.08
def fanfare(t, root=60, g=0.6):
    for k, m in enumerate([root, root + 4, root + 7, root + 12]): note(I.brass(F(m - 12), 0.15 if k < 3 else 0.9, g, r, kind="horn"), t + 0.12 * k, 0.1)
WALTZ = [72, 0, 0, 76, 0, 79, 77, 0, 0, 74, 0, 72, 71, 0, 0, 72, 0, 0]
def waltz(t0, t1, seq, vel=0.4, bpm=150, lead="musicbox"):
    """a little Paris waltz (3/4): bass on 1, plucked chord on 2 and 3, a musicbox / fife tune"""
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 3) % len(seq)]]
        if k % 3 == 0: note(I.pluck(F(c[0]), vel * 0.6, r, dur=0.5, bright=0.3), t, -0.1)
        else: note(sum(I.pluck(F(m), vel * 0.2, r, dur=0.25, bright=0.6) for m in c[1:]), t, 0.25)
        m = WALTZ[k % len(WALTZ)]
        if m: note(I.musicbox(F(m), vel * 0.4, r, dur=0.7) if lead == "musicbox" else I.fife(F(m), B * 0.9, vel * 0.3, r), t, 0.1)
        k += 1; t += B

SHOT_A = [0, 88, 146, 226, 290, 388, 450, 558, 612, 690, 808, 930, 1010, 1062, 1092, 1158, 1234, 1330, 1396, 1440, 1505, 1552, 1655, 1750, 1810, 1858, 1915, 1965, 2016, 2050, 2092, 2205]
S = [a / FPS for a in SHOT_A]
PF = ["F", "Dm", "Gm", "C7", "F", "Dm", "Bb", "C7"]
# 0-4.9 hook: the deal is done: a sly spy pizz, a stab on SOLD, a cheeky wink glock
spy(0.0, 4.8, 0.36, bpm=118)
stab(T_SOLD - 0.03, [41, 53, 57, 60], 0.6, "horn"); note(I.cymbal(0.25, r, dur=1.0), T_SOLD, 0.2)
note(I.glock(F(88), 0.4, r, dur=0.8), T_DIDNT + 0.3, 0.2); wah(T_OWN + 0.25, 58, 0.35)
sec("sneaky pizz; horn stab on 'sold'; wah on 'own it'", 0, 4.9)
# 4.9-12.9 the con man at the cafe: the Paris waltz
waltz(4.9, 12.85, ["F", "C7", "C7", "F", "Bb", "F", "C7", "F"], 0.4)
note(I.glock(F(84), 0.35, r, dur=0.8), T_REAL, 0.15)
sec("Paris waltz at the cafe; glock on 'real talent'", 4.9, 12.9)
# 12.9-15.0 the rusting tower: a lazy sigh; sting on 'fortune'
lazy(12.95, 14.9, 0.3); stab(T_FORTUNE - 0.03, [41, 45, 48, 53], 0.45, "horn")
sec("lazy tune for the painters; stab on 'fortune'", 12.95, 15.0)
# 15.0-18.6 1889: the fair: a bright march
fanfare(15.05, 60, 0.45); oompah(15.5, 18.5, ["F", "C7", "Bb", "F"], 0.44, bpm=130, tune=[69, 72, 77, 72, 74, 72, 70, 69], lead="horn", snare=True)
note(I.cymbal(0.35, r, dur=1.2), T_1889, 0.2)
sec("fanfare + fair march (1889)", 15.05, 18.6)
# 18.6-20.4 never meant to last: a deflating wah
wah(T_NEVER - 0.05, 58, 0.45)
sec("wah: never meant to last", 18.6, 20.4)
# 20.4-26.9 the forgery and the mirror: the sneaky theme; a thunk on 'forged', a flourish on the title
spy(20.4, 26.85, 0.4, bpm=120)
note(I.timpani(F(41), 0.7, r, dur=1.0), T_FORGED)
for k, m in enumerate([72, 76, 79, 84]): note(I.fife(F(m), 0.12, 0.3, r), T_CALLED + 0.3 + 0.07 * k, 0.1)
stab(T_TELEG + 0.2, [41, 53, 57, 60], 0.45, "horn")
sec("sneaky pizz; timp on 'forged'; fife flourish as he becomes the deputy director", 20.4, 26.9)
# 26.9-33.7 the grand hotel and the whisper: a posh waltz, dropping to a hush
waltz(26.95, 31.9, ["Bb", "F", "C7", "F"], 0.4, bpm=150, lead="fife")
note(I.pad([F(38), F(45), F(50)], 1.8, 0.08, r, att=0.3, rel=0.4, warm=500), T_WHISPER - 0.1)
sec("posh waltz at the hotel; hush pad on the whisper", 26.95, 33.7)
# 33.7-35.4 the dream: the tower comes down: timpani roll and a huge hit
note(I.timpani(F(33), 0.95, r, dur=2.0), T_DOWN); stab(T_DOWN, [29, 41, 44, 48], 0.75, "stab"); note(I.cymbal(0.45, r, dur=1.8), T_DOWN + 0.05, 0.0)
sec("huge hit as the tower falls", 33.7, 35.4)
# 35.4-41.1 top secret, Poisson wants it: the sneaky theme, then doubts (pad)
spy(35.45, 39.2, 0.4, bpm=118)
note(I.glock(F(86), 0.4, r, dur=1.0), T_BADLY, 0.1)
note(I.pad([F(38), F(41), F(45)], 2.2, 0.09, r, att=0.4, rel=0.6, warm=450), T_BUT)
sec("sneaky theme; glock on 'badly'; doubting pad", 35.45, 41.1)
# 41.1-48.0 the confession, the bribe, the seal: slow minor plucks, then a bright stab on the seal
for k in range(9): note(I.pluck(F([50, 53, 57, 53][k % 4]), 0.3, r, dur=0.25, bright=0.4), 41.2 + 0.5 * k, 0.2 * (-1) ** k)
lazy(45.6, 47.9, 0.3)
stab(T_SEALED, [41, 53, 57, 60], 0.55, "horn"); note(I.timpani(F(41), 0.7, r, dur=1.0), T_SEALED)
sec("sad plucks for the confession; lazy tune for the gift; stab on the seal", 41.2, 48.0)
# 48.0-51.7 the handshake and the cash: a happy oompah
oompah(48.0, 51.6, ["F", "C7", "F", "C7"], 0.42, bpm=128, tune=[69, 72, 77, 72, 74, 72, 70, 69], lead="fife")
note(I.glock(F(89), 0.45, r, dur=1.0), T_PAID, 0.15)
sec("happy oompah; ching on 'paid'", 48.0, 51.7)
# 51.7-55.2 the train to Vienna: a galloping banjo, a fanfare as it leaves
banjo(51.75, 55.1, ["F", "F", "C7", "F"], 0.45, bpm=170)
fanfare(T_VIENNA, 65, 0.4)
sec("galloping banjo for the train; fanfare on 'Vienna'", 51.75, 55.2)
# 55.2-58.3 the police door: Poisson can't: a sad wah
note(I.pad([F(41), F(44), F(48)], 2.6, 0.08, r, att=0.4, rel=0.5, warm=450), 55.25); wah(T_EMBAR + 0.2, 56, 0.4)
sec("embarrassed pad + wah", 55.25, 58.3)
# 58.3-61.9 he came back: the sneaky theme returns, bolder
spy(58.35, 61.85, 0.42, bpm=124)
stab(T_AGAIN, [41, 53, 57, 60], 0.5, "horn")
sec("sneaky theme returns; stab on 'again'", 58.35, 61.9)
# 61.9-65.5 the police, the chase: a fast minor march with snare
oompah(61.95, 65.4, ["Dm", "A7", "Dm", "A7"], 0.46, bpm=150, tune=[62, 65, 69, 65, 64, 65, 62, 61], lead="fife", snare=True)
stab(T_POLICE2, [38, 50, 53, 57], 0.65, "stab"); note(I.cymbal(0.3, r, dur=1.0), T_ESCAPED, 0.2)
sec("fast minor chase march; stab on 'police'", 61.95, 65.5)
# 65.5-67.2 to America: a broad horn tune
for k, (m, d) in enumerate([(60, 0.3), (65, 0.3), (69, 0.6), (67, 0.3), (72, 0.9)]): note(I.brass(F(m - 12), d, 0.5, r, kind="horn"), 65.55 + sum(x[1] for x in [(60, 0.3), (65, 0.3), (69, 0.6), (67, 0.3)][:k]), 0.1)
note(I.pad([F(41), F(48), F(53), F(57)], 1.7, 0.08, r, att=0.3, rel=0.4, warm=700), 65.5)
sec("broad horn tune for the liner", 65.5, 67.2)
# 67.2-69.7 Alcatraz: everything stops; a low drone and a hit
note(I.timpani(F(31), 0.9, r, dur=1.8), T_ALCATRAZ); stab(T_ALCATRAZ, [31, 43, 46, 50], 0.6, "stab")
note(I.pad([F(31), F(38), F(43)], 2.5, 0.1, r, att=0.3, rel=0.6, warm=400), T_ALCATRAZ + 0.1)
sec("Alcatraz: hit + low drone", 67.2, 69.7)
# 69.7-73.5 finale: the waltz, warm, and a musicbox sting on 'sale'
waltz(69.75, 72.3, ["F", "C7", "Bb", "F"], 0.4, bpm=150, lead="musicbox")
note(I.musicbox(F(77), 0.5, r, dur=1.6), T_SALE + 0.05, 0.1); note(I.musicbox(F(72), 0.4, r, dur=1.6), T_SALE + 0.3, -0.1); note(I.musicbox(F(65), 0.45, r, dur=2.2), T_SALE + 0.55, 0.0)
sec("warm waltz; musicbox sting on 'sale'", 69.75, 73.5)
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

WHIPS = SHOT_A[1:-1]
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
# ---- shot 1-2: the hook under the tower ----
street(0.0, S[2], 0.22); feet(0.1, 0.9, 2.0, 0.22)
fx(G.push_thump(r), T_SOLD - 0.15, 0.0, 0.4, name="the handshake"); fx(ding(2400), T_SOLD + 0.05, 0.2, 0.25)
fx(paper(0.35), 3.0, 0.2, 0.4, name="envelope into the coat"); feet(3.0, 4.8, 1.6, 0.18)
fx(coo(0.5, 380), 1.8, 0.4, 0.25); fx(coo(0.5, 340), 3.8, -0.3, 0.22)
# ---- shots 3-5: the cafe terrace ----
street(S[2], S[5], 0.22); murmur(S[2], S[5], 0.25, 5); cues.append("| sfx | cafe murmur, birds | 4.9-12.9 s |")
for k in range(5): fx(coinflip(), 5.3 + 0.62 * k, 0.3, 0.3, name="coin rolls over his knuckles" if k == 0 else None)
fx(clink(), 5.6, -0.3, 0.3, name="cups clink"); fx(clink(), 6.9, 0.3, 0.25); fx(clink(), 9.9, -0.2, 0.25)
feet(4.95, 7.4, 1.8, 0.18)
fx(coinflip(), T_REAL - 0.05, 0.1, 0.45, name="the coin flip"); fx(G.whoosh(0.25, r, 0.3, 600, 3000), T_REAL - 0.1, 0.0, 0.3)
fx(paper(0.5), 9.8, 0.0, 0.45, name="newspaper opens"); fx(paper(0.4), T_UPKEEP - 0.2, 0.0, 0.4, name="newspaper lowers")
fx(ding(2600), T_FORTUNE, 0.2, 0.3, name="idea ping")
# ---- shot 6: the painters on the leg ----
bed(G.breeze(2.2, r, 0.6), S[5], S[6], 0.28, name="wind up the leg")
for k in range(5): fx(scrape(0.4), 13.0 + 0.38 * k, -0.2 + 0.1 * k, 0.25, name="brush strokes" if k == 0 else None)
fx(G.creak(0.6, r), 13.6, 0.3, 0.25, name="rope creaks"); fx(G.clink(r), 14.4, -0.3, 0.3)
st_w, w_w = I.whistle([(0.0, 0.25, 79, 0.6), (0.25, 0.3, 76, 0.6), (0.55, 0.5, 72, 0.5)], r); fx(w_w, 13.1 + st_w, 0.1, 0.22, name="painter whistles")
# ---- shot 7-8: the 1889 fair ----
murmur(S[6], S[7], 0.3, 7); fx(G.applause(2.5, r), 15.2, 0.0, 0.25, name="fair crowd"); fx(G.hurrah(r, 1.0, 1.05), T_1889 + 0.1, 0.0, 0.22, name="hurrah")
bed(G.flag_flutter(3.6, r), S[6], S[7], 0.25, name="flags flutter")
bed(G.breeze(1.9, r, 1.0), S[7], S[8], 0.35, name="gust blows the fair away"); fx(G.whoosh(0.9, r, 0.5, 300, 2000), T_NEVER - 0.1, 0.0, 0.4)
fx(G.whoa(r), 18.9, -0.2, 0.2); fx(G.creak(0.8, r), T_NEVER + 0.2, 0.2, 0.3, name="banner falls"); fx(thud(), T_NEVER + 0.8, 0.0, 0.35)
# ---- shots 9-10: the room: forgery and mirror ----
room_tone(S[8], S[10], 0.2); bed(lamp_hum(S[10] - S[8]), S[8], S[10], 0.25, name="lamp hum")
typewriter(20.45, 20.9, 0.25)
fx(stamp(), T_FORGED, 0.0, 0.6, name="the stamp comes down"); fx(thud(), T_FORGED + 0.01, 0.0, 0.3)
clock(23.0, 26.9, 0.22); fx(G.whoosh(0.3, r, 0.35, 800, 4000), T_CALLED + 0.25, 0.0, 0.3, name="sash swish"); fx(ding(2800), T_CALLED + 0.4, 0.2, 0.3)
# ---- shot 11: the grand hotel ----
street(S[10], S[11], 0.22); feet(27.0, 30.9, 3.0, 0.22, 0.08); cues.append("| sfx | dealers' steps | 27.0-30.9 s |")
passby(27.0, 2.6, -0.8, 0.6, 0.35, 60.0); fx(horn(0.3, 420), 28.2, -0.5, 0.25, name="taxi horn"); fx(horn(0.25, 380), 28.45, -0.5, 0.22)
fx(G.creak(0.8, r), 29.9, 0.0, 0.3, name="hotel door")
# ---- shot 12-15: the salon ----
room_tone(S[11], S[15], 0.2); clock(S[11], S[12] - 0.1, 0.2)
fx(paper(0.5), 31.3, 0.0, 0.35, name="blueprint unrolls"); fx(hiss(0.5), T_WHISPER, 0.0, 0.25, name="the whisper")
fx(G.whoa(r), T_COMING + 0.15, -0.3, 0.2, name="dealers gasp"); fx(G.whoa(r), T_COMING + 0.25, 0.3, 0.18)
fx(mega_boom(), T_DOWN - 0.05, 0.0, 0.55, name="the tower crashes down"); fx(G.rattle(1.2, r, 40, heavy=True), T_DOWN + 0.2, 0.0, 0.45, name="iron clatters")
for k in range(6): fx(G.clink(r), T_DOWN + 0.3 + 0.15 * k, float(r.uniform(-0.7, 0.7)), 0.3)
fx(hiss(0.6), T_SECRET - 0.1, 0.0, 0.3, name="shh")
fx(G.oof(r, "oof"), T_WANTED + 0.1, 0.1, 0.2, name="Poisson mmm"); fx(ding(2200), T_BADLY, 0.0, 0.25)
# ---- shot 16: the scrapyard at sunset ----
bed(G.breeze(2.6, r, 0.4), S[15], S[16], 0.25); feet(38.6, 40.4, 1.6, 0.25)
fx(G.creak(1.0, r), 39.1, 0.4, 0.25, name="scrap creaks"); fx(G.clink(r), 39.8, -0.3, 0.25)
for k in range(3): fx(gull(1300 + 100 * k), 38.8 + 0.6 * k, 0.5, 0.15)
# ---- shot 17-21: by the fire, the bribe ----
room_tone(S[16], S[21], 0.2); bed(crackle(S[20] - S[16]), S[16], S[20], 0.3, name="fire crackles")
fx(slide(0.4), T_GOV - 0.1, 0.0, 0.3, name="pockets pulled out"); fx(G.oof(r, "sigh") if False else hiss(0.9), T_SIGHED, 0.0, 0.3, name="the sigh")
fx(paper(0.4), T_GIFT - 0.1, 0.2, 0.35, name="envelope slides over")
fx(stamp(), T_SEALED + 0.01, 0.0, 0.5, name="wax seal"); fx(G.creak(0.3, r), T_SEALED - 0.2, 0.0, 0.2)
fx(G.push_thump(r), 48.2, 0.0, 0.35, name="the handshake"); laughs(T_ASK + 0.1, 2, 0.15)
for k in range(3): fx(paper(0.3), 50.4 + 0.2 * k, 0.0, 0.35)
fx(register(), T_PAID, 0.2, 0.35, name="cha-ching"); fx(thud(), 51.45, 0.0, 0.45, name="suitcase snaps shut")
# ---- shot 22: the station ----
bed(steam(3.5), S[21], S[22], 0.25, name="steam hiss"); murmur(S[21], S[22], 0.22, 4)
feet(51.75, 53.1, 4.5, 0.25); cues.append("| sfx | running steps | 51.75-53.1 s |")
fx(police_whistle(0.4), T_TRAIN - 0.2, 0.3, 0.25, name="guard's whistle"); fx(train_whistle(1.1), T_TRAIN + 0.2, 0.5, 0.35, name="train whistle")
chuff(53.3, 55.1, 1.5, 4.0, 0.35); cues.append("| sfx | locomotive chuffs | 53.3-55.1 s |")
fx(bell(), 52.0, -0.4, 0.2, name="station bell")
# ---- shot 23: the police door ----
street(S[22], S[23], 0.2, birds=False); feet(55.2, 56.1, 1.6, 0.25); feet(57.3, 58.3, 1.6, 0.22)
fx(G.oof(r, "oof"), 56.8, 0.0, 0.2, name="Poisson gulps")
# ---- shot 24: autumn, the taxi ----
bed(G.breeze(2.1, r, 0.8), S[23], S[24], 0.3, name="autumn wind"); passby(57.9, 2.4, -0.9, 0.0, 0.4, 55.0)
fx(screech(0.4), 59.2, 0.0, 0.18, name="taxi brakes"); fx(thud(), 59.5, 0.0, 0.3, name="car door")
# ---- shot 25: salon again ----
room_tone(S[24], S[25], 0.2); clock(S[24], S[25], 0.2); fx(paper(0.5), 60.6, 0.0, 0.3)
# ---- shots 26-27: the police and the chase ----
street(S[25], S[27], 0.22, birds=False); feet(61.95, 62.9, 4.5, 0.3)
fx(thud(), T_POLICE2 - 0.25, 0.3, 0.5, name="police door bangs open")
fx(police_whistle(0.9), T_POLICE2 + 0.05, 0.3, 0.35, name="police whistle"); fx(police_whistle(0.7), 64.2, 0.2, 0.3)
feet(63.85, 65.4, 5.5, 0.3); feet(63.9, 65.4, 5.0, 0.25, 0.04); cues.append("| sfx | chase footsteps | 63.85-65.4 s |")
flaps(64.3, 65.0, 0.12, 0.3, 0.0); cues.append("| sfx | pigeons scatter | 64.3 s |")
# ---- shot 28: the liner ----
sea(S[27], S[28], 0.35); gulls(S[27], S[28], 0.6, 0.3); fx(ship_horn(1.4), 65.6, -0.3, 0.35, name="ship's horn")
# ---- shot 29: Alcatraz ----
sea(S[28], S[29], 0.3); fx(foghorn(2.0), T_ALCATRAZ + 0.1, 0.0, 0.4, name="foghorn")
# ---- shot 30: the press ----
room_tone(S[29], S[30], 0.2); bed(lamp_hum(1.5), S[29], S[30], 0.25)
for k in range(5): fx(pressclunk(), 68.3 + 0.32 * k, 0.1, 0.4, name="the press clunks" if k == 0 else None)
for k in range(5): fx(paper(0.2), 68.45 + 0.32 * k, 0.2, 0.3)
# ---- shot 31: the finale ----
murmur(S[30], 73.4, 0.22, 5); bed(G.breeze(3.8, r, 0.5), S[30], 73.5, 0.22)
for k in range(6): fx(shutter(), 70.0 + 0.4 * k + float(r.uniform(-0.1, 0.1)), float(r.uniform(-0.6, 0.6)), 0.3, name="phone shutters" if k == 0 else None)
fx(G.whoa(r), T_STANDING + 0.1, 0.0, 0.18, name="the lights come on")
for k in range(4): fx(ding(3000 + 300 * k), T_STANDING + 0.15 * k, 0.4 * (-1) ** k, 0.15)
fx(G.whoosh(1.0, r, 0.5, 300, 2000), T_SALE - 0.1, 0.0, 0.35, name="the SOLD sign blows away")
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
tail = np.ones(N); a = ns(72.6); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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






