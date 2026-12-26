# Sound for "The Great Moon Hoax" (1835): an eerie whistle pad, a cheeky newsroom oompah, a pompous fanfare for Herschel,
# music-box wonder on the moon with a tuba waddle for the beavers, a spooky spy line for the bat people, a happy polka,
# a sneaky detective line and ping-pong plucks for the Yale runaround, a starry lullaby, the explanation pulse, a sly
# oompah for Locke, and a crickets-only ending.
# Output: mix.wav (48 kHz stereo, 70.5 s), stems/, cues.md. Run: python3 -I moon_audio.py (from this folder)
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2115
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1835)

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

# 0-6.6 the hook: an eerie theremin-like whistle over a soft pad; 'ooh' stab on 'bat people'; a comic hit on 'believed it'
note(I.pad([F(50), F(57), F(62), F(65)], 6.4, 0.11, r, att=0.6, rel=0.6, warm=700), 0.1)
t0, w = I.whistle([(0.4, 0.9, 74, 0.6), (1.3, 0.9, 79, 0.6), (2.2, 0.8, 77, 0.6)], r, gate=1.0, vib_depth=40); note(w, t0, -0.1, 0.35)
stab(3.08, [50, 56, 62], 0.7, "horn"); for_k = [note(I.glock(F(m), 0.4, r, dur=1.4), 4.32 + 0.07 * k, 0.1) for k, m in enumerate([74, 79, 86])]
stab(5.57, [38, 45, 50], 0.8); note(I.cymbal(0.5, r, dur=1.2), 5.57, 0.2)
sec("eerie whistle pad; stab on 'bat people'; glock on 'moon'; hit on 'believed it'", 0, 6.6)
# 6.7-11.4 the penny paper: a cheeky ragtime oompah; it stalls; stab on 'Fast.'
oompah(6.8, 10.5, ["F", "C7", "F", "C7", "Bb", "F", "C7", "F"], 0.48, bpm=132, tune=[72, 69, 72, 76, 74, 72, 69, 67], lead="fife", snare=True)
stab(10.81, [41, 48, 53, 60], 0.85); note(I.cymbal(0.6, r, dur=1.0), 10.81, 0.2)
sec("cheeky newsroom oompah; stab on 'Fast'", 6.8, 11.4)
# 11.5-15.4 the report: a pompous fanfare building to 'John Herschel'
for k in range(10): note(I.snare(0.25 + 0.04 * k, r, dur=0.2), 11.6 + k * 0.28, 0.1)
for dt, m, d in [(0, 60, 0.2), (0.22, 64, 0.2), (0.44, 67, 0.2), (0.66, 72, 0.8)]: note(I.brass(F(m), d, 0.65, r, kind="horn"), 14.2 + dt, 0.1)
note(I.cymbal(0.6, r, dur=1.6), 14.86, 0.2)
sec("pompous drum + fanfare on 'John Herschel'", 11.6, 15.4)
# 15.4-22.7 the moon: dreamy music-box wonder; sparkles on 'forests' and 'unicorns'; a tuba waddle for the beavers
note(I.pad([F(53), F(57), F(60), F(65)], 7.2, 0.1, r, att=0.8, rel=0.8, warm=900), 15.5)
ARP = [65, 69, 72, 77, 72, 69]
for k in range(30): note(I.musicbox(F(ARP[k % 6] + 12), 0.35, r, dur=1.0), 15.6 + k * 0.17, 0.2 * (-1) ** k)
for t in (18.45, 19.54): [note(I.glock(F(m), 0.45, r, dur=1.4), t + 0.06 * j, 0.15) for j, m in enumerate([84, 88, 91])]
for k, m in enumerate([41, 0, 36, 0, 41, 0, 36, 41]):
    if m: note(I.brass(F(m), 0.22, 0.6, r, kind="tuba"), 20.85 + k * 0.17, -0.1)
stab(21.94, [41, 48, 53], 0.6, "horn")
sec("music-box wonder; glock sparkles; tuba waddle for the beavers", 15.5, 22.7)
# 22.8-24.2 but it kept going: snare roll up into a stab
for t, v in I.snare_roll(22.8, 23.35, 0.15, 0.6, r): note(I.snare(v, r, dur=0.12, buzz=True), t, 0.0)
stab(23.35, [43, 50, 55, 62], 0.8)
sec("snare roll; stab on 'kept going'", 22.8, 24.2)
# 24.2-30.4 the bat people: a whimsical spooky waltz-spy line; stab on 'bat wings'; three plucks on flying/chatting/gossiping
spy(24.3, 30.3, 0.42, bpm=124, base=0)
stab(26.8, [44, 50, 56], 0.8, "horn"); note(I.cymbal(0.5, r, dur=1.0), 26.8, 0.2)
for t, m in [(27.75, 74), (28.48, 77), (29.6, 81)]: note(I.pluck(F(m), 0.55, r, dur=0.4, bright=0.8), t, 0.2)
sec("spooky spy line; stab on 'bat wings'; plucks on flying / chatting / gossiping", 24.3, 30.4)
# 30.5-34.8 people loved it: a happy polka, fanfare on 'biggest daily sales'
oompah(30.55, 34.5, ["C", "G7", "C", "G7", "F", "C", "G7", "C"], 0.52, bpm=136, tune=[72, 76, 79, 84, 79, 76, 77, 74], lead="horn", snare=True)
for dt, m, d in [(0, 72, 0.15), (0.15, 76, 0.15), (0.3, 79, 0.15), (0.45, 84, 0.7)]: note(I.brass(F(m - 12), d, 0.6, r, kind="horn"), 32.72 + dt, 0.1)
sec("happy polka; fanfare on 'biggest'", 30.55, 34.8)
# 34.9-43.1 Yale: a sneaky detective line; ping-pong plucks for the runaround; a deflated tuba on 'office'
spy(34.9, 39.2, 0.4, bpm=118, base=-2)
for k, (t, m) in enumerate([(39.43, 67), (40.41, 74), (41.27, 67), (42.51, 74)]): note(I.pluck(F(m), 0.55, r, dur=0.35, bright=0.9), t, 0.5 * (-1) ** k)
for k, m in enumerate([43, 42, 41, 40]): note(I.brass(F(m), 0.3 if k < 3 else 0.9, 0.6, r, kind="tuba", fall=(-2.0 if k == 3 else 0.0)), 42.51 + 0.3 * k, 0.0)
sec("sneaky detective line; ping-pong plucks; deflated tuba on 'office'", 34.9, 43.1)
# 43.2-54.3 the twist: a stab; then a calm, starry lullaby for Herschel; a grumpy tuba for the letters; hit on 'ridiculous'
stab(43.99, [38, 44, 50, 56], 0.85); note(I.cymbal(0.6, r, dur=1.4), 43.99, 0.2)
note(I.pad([F(48), F(55), F(60), F(64)], 5.0, 0.1, r, att=0.8, rel=0.8, warm=800), 44.3)
for k, m in enumerate([76, 79, 84, 83, 79, 76, 74, 72]): note(I.vibes(F(m), 0.35, r, dur=1.2), 44.6 + k * 0.55, 0.15)
lazy(49.2, 52.4, 0.4)
stab(52.48, [36, 42, 48], 0.85); note(I.timpani(F(36), 0.8, r, dur=1.2), 52.48)
sec("stab on 'twist'; starry vibes lullaby; grumpy lazy tune; hit on 'ridiculous'", 44.0, 54.3)
# 54.4-62.2 the explanation: low pulse; glock sting on 'authority bias'; a stamp hit on 'famous name'
note(I.pad([F(38), F(45), F(50), F(53)], 7.8, 0.13, r, att=1.0, rel=0.5, warm=500), 54.4)
for k in range(9): note(I.timpani(F(38), 0.25 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 54.6 + k * 0.82)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 57.23 + k * 0.08, 0.15 * (-1) ** k)
stab(58.93, [36, 43, 48], 0.85); note(I.cymbal(0.6, r, dur=1.2), 58.93, 0.2)
sec("explanation pulse; sting on 'authority bias'; hit on 'famous name'", 54.4, 62.2)
# 62.3-66.7 the real writer: a sly, light oompah; a ding on 'reporter', a wah-wah on 'not an astronomer'
oompah(62.35, 65.5, ["F", "C7", "F", "C7"], 0.4, bpm=120, tune=[72, 0, 69, 0, 72, 74, 72, 0], lead="fife")
for k, (m, d) in enumerate([(58, 0.25), (57, 0.25), (56, 0.25), (55, 0.8)]): note(I.brass(F(m - 12), d, 0.6, r, kind="horn", fall=(-2.0 if k == 3 else 0.0)), 65.77 + k * 0.25, 0.0)
sec("sly oompah; wah-wah on 'not an astronomer'", 62.35, 66.8)
# 66.8-70.5 still waiting: music drops out to crickets; a lone glock note
note(I.glock(F(79), 0.3, r, dur=2.0), 68.04, 0.1)
sec("drop-out; lone glock on 'waiting'", 66.8, 70.5)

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
WHIPS = [200, 345, 460, 545, 680, 728, 905, 1040, 1170, 1290, 1460, 1630, 1745, 1880, 2010]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
# the hook: night street, crickets, the crowd; paper snap; the gasp
bed(G.crickets(6.6, r), 0.0, 6.6, 0.25, name="night crickets"); murmur(0.0, 6.6, 0.08, 4)
fx(paper(0.4), 2.95, 0.1, 0.7, name="paper snap"); fx(pop_snd(), 3.0, 0.0, 0.4)
for k in range(5): fx(G.whoa(r), 5.55 + 0.05 * k, -0.4 + 0.2 * k, 0.25)
cues.append("| sfx | crowd gasp | 5.55 s |")
# the print shop: room tone, ticking clock, pops for the signs, the press clanks
bed(lp(colored(ns(9.4), r, -1.2), 400) * 0.4, 6.6, 15.4, 0.3, name="print shop tone")
for k in range(int(4.6 / 0.5)): fx(tick(k % 2), 6.8 + k * 0.5, 0.3, 0.3)
for t in (8.57, 10.02): fx(pop_snd(), t, 0.0, 0.4)
fx(stamp(), 10.81, 0.0, 0.7)
for k in range(8): fx(stamp(), 11.9 + k * 0.42, -0.3, 0.45); fx(paper(0.3), 12.05 + k * 0.42, -0.1, 0.35)
cues.append("| sfx | press clanks + paper | 11.9-15.2 s |")
# the Cape: night wind, crickets, an owl-ish whistle; the moon: soft wonder air, hooves for the unicorns, waddle steps
bed(G.crickets(2.9, r) + G.breeze(2.9, r, 0.4), 15.3, 18.2, 0.3, name="cape night")
bed(G.breeze(4.6, r, 0.3, bright=1600), 18.1, 22.7, 0.2, name="moon air")
for k in range(10): fx(hoof() * 0.6, 19.6 + k * 0.17, 0.3, 0.3)
for k in range(8): fx(G.stroll_step(r, 0.3), 20.9 + k * 0.22, -0.2, 0.35)
cues.append("| sfx | unicorn hooves, beaver steps | 19.6-22.6 s |")
# press again; the bat people: wing flaps, chatter
for k in range(4): fx(stamp(), 22.7 + k * 0.33, -0.3, 0.45); fx(paper(0.25), 22.8 + k * 0.33, 0.0, 0.3)
for k in range(22): fx(G.whoosh(0.18, r, 0.5, 300, 1400, tail=0.1), 24.4 + k * 0.26, float(r.uniform(-0.6, 0.6)), 0.35)
cues.append("| sfx | wing flaps | 24.4-30 s |")
bed(G.babble(2.3, r, 300, 1.4), 28.4, 30.4, 0.3, name="bat chatter")
# people loved it: crowd, cheers, paper rustle, coins
murmur(30.4, 34.8, 0.15, 6); laughs(31.0, 5, 0.18)
for k in range(6): fx(paper(0.3), 31.1 + 0.15 * k, -0.4 + 0.15 * k, 0.4)
for k in range(5): fx(G.clink(r), 31.3 + 0.2 * k, 0.3, 0.3)
cues.append("| sfx | crowd cheers, paper, coins | 30.4-34.8 s |")
# Yale: footsteps; the runaround: quick steps, door knocks
murmur(34.8, 43.1, 0.06, 3)
feet(34.9, 38.0, 2.2, 0.35)
for t in (39.3, 41.15): [fx(G.push_thump(r) * 0.6, t + 0.15 * k, 0.4 * (1 if t < 40 else -1), 0.4) for k in range(3)]
for k in range(10): fx(G.stroll_step(r, 0.6), 39.9 + k * 0.11, 0.0, 0.35)
for k in range(10): fx(G.stroll_step(r, 0.6), 41.6 + k * 0.11, 0.0, 0.35)
fx(G.oof(r, "oof"), 42.7, 0.0, 0.3, name="dizzy sigh")
# the Cape at night: crickets, wind; twinkles; letters raining; a grumble
bed(G.crickets(5.4, r) + G.breeze(5.4, r, 0.4), 43.0, 48.7, 0.3, name="cape night")
for k in range(6): fx(ding(2400 + 300 * k) * 0.5, 48.3 + 0.08 * k, 0.4 * (-1) ** k, 0.3)
bed(G.bird_chirps(5.6, r, 0.3), 48.7, 54.3, 0.15, name="evening birds")
for k in range(14): fx(paper(0.25), 49.2 + 0.25 * k, float(r.uniform(-0.5, 0.5)), 0.35)
cues.append("| sfx | letters raining | 49.2-52.7 s |")
fx(G.oof(r, "oof", base=100), 50.7, 0.0, 0.3); fx(growl_snd(0.8), 52.4, 0.0, 0.25)
# the explanation: fog wind; the stamp; checks
bed(lp(colored(ns(7.8), r, -1.2), 300) * 0.6, 54.4, 62.2, 0.5, name="fog wind")
fx(stamp(), 58.93, 0.0, 1.0, name="the famous-name stamp")
fx(pop_snd(), 61.25, 0.0, 0.4)
# the real writer: room tone, quill scratch, ding / buzz
bed(lp(colored(ns(4.4), r, -1.2), 400) * 0.4, 62.3, 66.7, 0.3)
fx(paper(1.2) * 0.5, 62.6, 0.2, 0.3, name="quill scratch")
fx(ding(1800), 64.69, -0.2, 0.6, name="ding"); fx(G.oof(r, "oof", base=90), 65.8, 0.2, 0.2)
# still waiting: crickets alone
bed(G.crickets(3.7, r), 66.8, 70.5, 0.45, name="crickets (still waiting)")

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
tail = np.ones(N); a = ns(69.6); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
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
