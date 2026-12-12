# Sound for "Tales of Lapland 2027" (tour promo): a bright wintry groove (sleigh bells, pizzicato, glockenspiel,
# warm pad) under the user's own voice, SFX on every action. Music at 50 % of the voice (-6 dB), SFX at or below that.
import sys, os, wave, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "../../safari/audio"))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

J = json.load(open(os.path.join(HERE, "times.json"))); T = J["T"]; SHOT_A = J["A"]
FPS, TOTAL = 30, 3623
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(2027)
mus = np.zeros((2, N))
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
# I - V - vi - IV in D, bright and wintry
CH = {"D": [38, 54, 57, 62], "A": [45, 52, 57, 61], "Bm": [47, 54, 59, 62], "G": [43, 55, 59, 62]}
PROG = ["D", "A", "Bm", "G"]
MEL = [74, 0, 78, 76, 74, 0, 69, 0, 71, 0, 74, 0, 76, 74, 71, 69]
BPM = 112
def sleigh(vel, d=0.12):
    n = ns(d); tt = np.arange(n) / SR
    jing = sum(np.sin(2 * np.pi * f * tt + float(r.uniform(0, 6))) for f in (5200, 6300, 7400, 8900)) * 0.15
    return (hp(colored(n, r, 0.4), 5000) * 0.8 + jing) * np.exp(-tt / 0.04) * vel
def kick(vel):
    n = ns(0.3); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * (50 + 90 * np.exp(-tt / 0.03)) * tt) * np.exp(-tt / 0.12) * vel
def snap(vel):
    n = ns(0.12); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0.1), 900, 5000) * np.exp(-tt / 0.03) + np.sin(2 * np.pi * 220 * tt) * np.exp(-tt / 0.03) * 0.4) * vel
def groove(t0, t1, vel=0.5, mel=True, drums=True, bells=True, pizz=True, padv=0.0):
    B = 60 / BPM / 2; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[PROG[(k // 8) % 4]]
        if k % 8 == 0 and padv > 0: note(I.pad([F(m) for m in c[1:]], min(8 * B + 0.4, t1 - t + 0.4), padv, r, att=0.4, rel=0.6), t, 0.0)
        if k % 4 == 0: note(I.pluck(F(c[0]), vel * 0.6, r, dur=0.45, bright=0.3), t, -0.1)
        if k % 8 == 3: note(I.pluck(F(c[0] + 7), vel * 0.45, r, dur=0.25, bright=0.3), t, -0.1)
        if pizz:
            m = [c[1], c[2], c[3], c[2] + 12, c[3], c[2], c[1] + 12, c[2]][k % 8]
            note(I.pluck(F(m + 12), vel * 0.22, r, dur=0.3, bright=0.7), t, 0.3 * (-1) ** k)
        if mel and MEL[k % 16]: note(I.glock(F(MEL[k % 16]), vel * 0.2, r, dur=0.7), t, 0.15)
        if drums:
            if k % 8 in (0, 5): note(kick(vel * 0.5), t, 0.0)
            if k % 8 in (2, 6): note(snap(vel * 0.4), t, 0.1)
        if bells: note(sleigh(vel * (0.3 if k % 2 == 0 else 0.18)), t, 0.35)
        k += 1; t += B
def stab(t, ms, vel=0.7, kind="horn"):
    for m in ms: note(I.brass(F(m), 0.5, vel, r, kind=kind), t, 0.1 * (m % 3 - 1))
def sparkle(t, n=8, base=86, g=0.3):
    for k in range(n): note(I.glock(F(base + [0, 4, 7, 12, 7, 4, 12, 16][k % 8]), g, r, dur=1.0), t + 0.06 * k, -0.4 + 0.1 * k)
def rise(t0, t1, v0=0.1, v1=0.4):
    for tt, vv in I.snare_roll(t0, t1, v0, v1, r, rate=16.0): note(snap(vv * 0.7), tt, 0.0)

# 0-4 hook: a hushed shimmering pad, the glockenspiel sparkle on "green", the beat drops on "dance"
note(I.pad([F(62), F(66), F(69), F(74)], 4.2, 0.35, r, att=1.2, rel=0.8), 0.0)
sparkle(T["T_GREEN"] - 0.05, 8, 86, 0.32)
rise(T["T_DANCE"] - 0.9, T["T_DANCE"] - 0.02, 0.05, 0.35)
stab(T["T_DANCE"], [50, 57, 62, 66], 0.7); note(I.cymbal(0.4, r, dur=1.8), T["T_DANCE"], 0.2)
sec("shimmer pad; sparkle on 'green'; the beat drops on 'dance'", 0, 4.0)
# 4-81 the trip: the full groove, a lift on Santa, huskies, the snowmobile race
groove(T["T_DANCE"], 81.6, 0.5, padv=0.12)
sparkle(T["T_SANTA"] - 0.05, 6, 86, 0.26); note(I.cymbal(0.3, r, dur=1.2), T["T_SANTA"], -0.2)
note(I.glock(F(93), 0.35, r, dur=1.2), T["T_CERT"], 0.2)
stab(T["T_HUSK"], [50, 57, 62], 0.5, "stab")
rise(T["T_RACE"] - 0.8, T["T_RACE"], 0.05, 0.3); stab(T["T_RACE"], [50, 57, 62, 66], 0.55, "stab")
sparkle(T["T_ICE"] - 0.05, 6, 91, 0.22)
sparkle(T["T_SKY"] - 0.05, 8, 86, 0.26)
sec("full groove (sleigh bells, pizzicato, glockenspiel tune, pad); lifts on Santa, huskies, the race", 3.9, 81.6)
# 81.6-112 the details: lighter, no tune, so the words carry
groove(81.65, 112.2, 0.42, mel=False, padv=0.1)
note(I.glock(F(86), 0.45, r, dur=1.4), T["T_5588"], 0.0); note(I.glock(F(93), 0.35, r, dur=1.4), T["T_5588"] + 0.15, 0.0)
sec("lighter groove under the inclusions, price and extras", 81.65, 112.2)
# 112.2-113.2 seats are limited: drums only and a stab
groove(112.25, T["T_CEBU3"], 0.45, mel=False, bells=False, pizz=False); stab(T["T_LIMITED"], [47, 54, 59, 62], 0.6, "stab")
# 113.2-117.9 the call to action, a big hit on "Biyahe"
groove(T["T_CEBU3"], T["T_LIGHTS"] - 0.1, 0.55, padv=0.12)
stab(T["T_BIYAHE"], [50, 57, 62, 66, 74], 0.75); note(I.cymbal(0.45, r, dur=2.0), T["T_BIYAHE"], 0.0)
# 117.9-end: back to the hook's shimmer under the last line, a final chime on "eyes"
note(I.pad([F(62), F(66), F(69), F(74)], DUR - T["T_LIGHTS"] + 0.2, 0.35, r, att=0.6, rel=1.2), T["T_LIGHTS"] - 0.1)
sparkle(T["T_LIGHTS"] - 0.05, 8, 86, 0.25); sparkle(T["T_EYES"] - 0.05, 4, 98, 0.22)
sec("call to action groove, hit on 'Biyahe'; shimmer and a last chime on 'eyes'", T["T_CEBU3"], DUR)

# ---------------------------------------------------------------- SFX
sfx = np.zeros((2, N))
def fx(x, t, p=0.0, g=1.0, name=None):
    place(sfx, pan(x, p) if x.ndim == 1 else x, t, g)
    if name: cues.append(f"| sfx | {name} | {t:.2f} s |")
def bed(x, t0, t1, g=1.0, fade=0.3, name=None):
    x = x if x.ndim == 2 else pan(x, 0.0)
    n = min(x.shape[1], ns(t1 - t0)); y = x[:, :n].copy(); k = min(ns(fade), n // 2)
    y[:, :k] *= np.linspace(0, 1, k)[None]; y[:, n - k:] *= np.linspace(1, 0, k)[None]
    place(sfx, y, t0, g)
    if name: cues.append(f"| sfx | {name} | {t0:.2f}-{t1:.2f} s |")
def engine(d, f0=48.0, f1=None, g=1.0, cut=900):
    n = ns(d); f = np.linspace(f0, f1 or f0, n) * (1 + 0.03 * smooth_noise(n, r, 3))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.mod(ph / (2 * np.pi), 1.0) - 0.5) * 0.8 + 0.3 * np.sin(2 * ph) + lp(colored(n, r, -0.5), 400) * 0.3
    return lp(x, cut) * (0.85 + 0.15 * np.sin(4 * ph)) * g
def jet(d):
    n = ns(d); tt = np.arange(n) / SR; env = np.exp(-((tt - d * 0.45) / (d / 3.0)) ** 2)
    return (lp(colored(n, r, -0.6), 1800) * 0.9 + np.sin(2 * np.pi * (2400 + 600 * tt / d) * tt) * 0.05) * env
def wind(d, bright=700):
    n = ns(d); return lp(colored(n, r, -0.8), bright) * (0.7 + 0.3 * smooth_noise(n, r, 0.6))
def crackle(d, rate=14):
    out = np.zeros(ns(d))
    for k in range(int(d * rate)):
        i = int(r.uniform(0, len(out) - 400)); m = ns(0.01); tt = np.arange(m) / SR
        out[i:i + m] += hp(colored(m, r, 0.2), 1500) * np.exp(-tt / 0.002) * float(r.uniform(0.2, 1.0))
    return out + lp(colored(len(out), r, -0.8), 400) * 0.35
def crunch(g=1.0):  # a footstep in snow
    n = ns(0.16); tt = np.arange(n) / SR
    return bp(colored(n, r, 0.2), 1500, 7000) * (np.exp(-tt / 0.05) * (1 + 0.6 * smooth_noise(n, r, 60))) * 0.6 * g
def snowfeet(t0, t1, rate=2.4, g=0.35):
    t = t0
    while t < t1: fx(crunch(), t, float(r.uniform(-0.4, 0.4)), g); t += 1 / rate * float(r.uniform(0.85, 1.15))
def ding(f=1800):
    n = ns(0.9); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tt)) * np.exp(-tt / 0.3) * 0.5
def pop_snd():
    n = ns(0.15); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * (900 - 2000 * tt) * tt) * np.exp(-tt / 0.03) + hp(colored(n, r, 0), 800) * np.exp(-tt / 0.01)) * 0.8
def tick():
    n = ns(0.06); tt = np.arange(n) / SR
    return bp(colored(n, r, 0), 2000, 7000) * np.exp(-tt / 0.008) * 0.8
def honk(f=520, d=0.3):
    n = ns(d); tt = np.arange(n) / SR
    return bp(np.sign(np.sin(2 * np.pi * f * tt)) * 0.5 + np.sign(np.sin(2 * np.pi * f * 1.26 * tt)) * 0.5, 300, 2400) * np.clip((d - tt) / 0.03, 0, 1) * 0.5
def bark(f0=600):
    n = ns(0.2); tt = np.arange(n) / SR; f = f0 * (1.1 - 0.3 * tt / 0.2)
    return bp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 400, 3000) * np.exp(-tt / 0.06) * 0.5
def hiss(d=1.6):  # water on the sauna stones
    n = ns(d); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.3), 2500) * np.exp(-tt / (d / 3)) * np.clip(tt / 0.02, 0, 1)
def splash():
    return G.splash_big(r) * 0.5
def shutter():
    n = ns(0.12); tt = np.arange(n) / SR
    return bp(colored(n, r, 0), 1500, 6000) * (np.exp(-tt / 0.01) + 0.6 * np.exp(-np.maximum(tt - 0.06, 0) / 0.01) * (tt > 0.06)) * 0.8
def murmur(t0, t1, g=0.3, voices=6):
    for k in range(voices): bed(G.babble(t1 - t0 + 0.4, r, float(r.uniform(110, 230)), float(r.uniform(0.9, 1.15))), t0, t1, g * float(r.uniform(0.6, 1.0)), fade=0.5)
def whoosh(t, g=0.3): fx(G.whoosh(0.35, r, peak=0.15), t - 0.12, 0.0, g)
def hooray(t, g=0.4, n=2):
    for k in range(n): fx(G.hurrah(r, float(r.uniform(0.9, 1.2)), float(r.uniform(0.95, 1.08))), t + 0.08 * k, -0.3 + 0.6 * k / max(1, n - 1), g)

for a in SHOT_A[1:]: whoosh(a / FPS, 0.22)
cues.append("| sfx | a soft whoosh on every cut | - |")
T_ = T
# 1 the hook: still night wind, a hushed gasp of wonder on "dance"
bed(wind(4.9, 500), 0.0, 4.85, 0.45, name="night wind")
fx(G.whoa(r, base=180), T_["T_GREEN"] + 0.25, -0.2, 0.25, name="the escort gasps")
# 2 Cebu: the jet takes off
fx(jet(3.6), 146 / FPS - 0.2, 0.0, 0.9, name="jet take-off roar")
bed(G.bird_chirps(3.2, r, 0.5), 146 / FPS, 245 / FPS, 0.2)
# 3 the arch, 4 signpost: footsteps in snow, a pop for each arrow
snowfeet(245 / FPS, 338 / FPS, 3.0, 0.3)
for k in ("T_NOR", "T_SWE", "T_FIN"): fx(pop_snd(), T_[k] - 0.04, 0.1, 0.4)
cues.append("| sfx | pops on Norway, Sweden, Finland | 12.4-13.8 s |")
# 5 above the clouds
bed(wind(2.6, 900), 432 / FPS, 505 / FPS, 0.35, name="wind above the clouds")
# 6 calendar: marker squeaks
for t0 in (T_["T_MAR"] + 0.3, T_["T_17"]):
    n = ns(0.3); tt = np.arange(n) / SR; fx(bp(np.sin(2 * np.pi * (2200 + 400 * np.sin(30 * tt)) * tt), 1500, 4000) * np.exp(-tt / 0.15) * 0.3, t0, 0.2, 0.5)
cues.append("| sfx | marker squeaks circling 6 and 17 | 18.0, 18.7 s |")
# 7 Helsinki: city murmur, tram bell
murmur(592 / FPS, 681 / FPS, 0.15, 5); fx(ding(1300) + ding(1700) * 0.6, 20.4, -0.4, 0.4, name="tram bell")
# 8 plane north
fx(jet(2.4) * 0.6, 681 / FPS, 0.0, 0.6)
# 9 Santa: ho-ho and the crowd
fx(G.hurrah(r, 0.75, 0.9), T_["T_SANTA"] + 0.1, 0.0, 0.4, name="Santa laughs")
hooray(T_["T_SANTA"] + 0.9, 0.3, 2)
# 10 crossing the circle: a chime on the certificate
fx(ding(2100), T_["T_CERT"], 0.1, 0.4, name="chime on the certificate")
snowfeet(850 / FPS, 30.0, 3.0, 0.3)
# 11 reindeer sledge: hooves in snow, runners hissing
t = 950 / FPS
while t < 1040 / FPS: fx(crunch(0.8), t, -0.2, 0.35); t += 0.36
bed(hp(colored(ns(3.0), r, 0.2), 2500) * 0.4, 950 / FPS, 1040 / FPS, 0.35, name="sledge runners")
# 12 hunt: night wind, crunching steps
bed(wind(2.0, 500), 1040 / FPS, 1100 / FPS, 0.35); snowfeet(1040 / FPS, 1100 / FPS, 2.6, 0.3)
# 13 fire
bed(crackle(3.1), 1100 / FPS, 1192 / FPS, 0.55, name="campfire crackle")
# 14 huskies: barks, panting, runners
for k in range(6): fx(bark(560 + 50 * (k % 3)), T_["T_HUSK"] - 0.2 + 0.4 * k, -0.4 + 0.15 * k, 0.4)
bed(hp(colored(ns(3.6), r, 0.2), 2500) * 0.5, 1192 / FPS, 1300 / FPS, 0.4, name="huskies bark, sled runners hiss")
# 15 Kirkenes: wind, the crab pot hauled out with a splash
bed(wind(3.7, 800), 1300 / FPS, 1410 / FPS, 0.3); fx(splash(), 44.7, 0.0, 0.5, name="crab pot splashes out")
fx(G.whoa(r, base=170), T_["T_CRAB"] + 0.4, 0.2, 0.25)
# 16 lunch: cutlery, cheer
murmur(1410 / FPS, 1495 / FPS, 0.15, 4); fx(G.clink(r), T_["T_LUNCH"], 0.2, 0.4, name="cutlery clink"); hooray(T_["T_YES"] + 0.1, 0.25, 2)
# 17 sauna: the hiss of steam
fx(hiss(2.2), T_["T_SAUNA"] - 0.05, -0.2, 0.6, name="water hisses on the stones")
# 18 snowmobile: engine roar past
bed(engine(2.2, 70, 110, cut=1600), 1590 / FPS, 1646 / FPS, 0.75, name="snowmobile roars past")
# 19 Icehotel: steps, a crystalline shimmer
snowfeet(1646 / FPS, 1700 / FPS, 2.6, 0.3); fx(ding(2600) * 0.6 + ding(3300) * 0.4, T_["T_ICE"], 0.0, 0.35, name="ice shimmer")
# 20 chase: bus door, running in snow, cheers
fx(G.push_thump(r) * 0.6, 1760 / FPS + 0.1, 0.3, 0.4); snowfeet(1760 / FPS + 0.3, 60.5, 6.0, 0.3); hooray(T_["T_AGAIN"] + 0.3, 0.3, 3)
# 21 Abisko: camera shutter
fx(shutter(), T_["T_PHOTO"] + 0.1, 0.2, 0.6, name="camera shutter"); fx(shutter(), T_["T_ABI"] + 0.3, 0.2, 0.5)
bed(wind(2.0, 700), 1822 / FPS, 1885 / FPS, 0.3)
# 22 cable car: cable hum and a creak
bed(engine(3.6, 120, 125, cut=600) * 0.5, 1885 / FPS, 1992 / FPS, 0.4, name="cable car hum")
fx(G.creak(0.8, r) * 0.5, 64.6, -0.3, 0.35)
# 23 palace: the guard's boots, pigeons
t = 1992 / FPS + 0.5
while t < 2068 / FPS: fx(G.boot(r, 0.8), t, 0.3, 0.3); t += 0.55
cues.append("| sfx | the guard's marching boots | 66.9-68.9 s |")
murmur(1992 / FPS, 2176 / FPS, 0.1, 4)
# 25-26 opera, Vigeland: steps, a seagull-ish chirp
snowfeet(2113 / FPS, 2176 / FPS, 3.0, 0.25); bed(G.bird_chirps(2.0, r, 0.5), 2113 / FPS, 2176 / FPS, 0.2)
# 27 shopping: shop bell, bags rustle
fx(ding(2400) * 0.7, T_["T_SHOP"] - 0.1, -0.3, 0.4, name="shop door bell"); murmur(2176 / FPS, 2245 / FPS, 0.15, 5)
# 28 landing in Cebu: the jet and touchdown chirp
fx(jet(2.6) * 0.8, 2245 / FPS - 0.3, 0.0, 0.7, name="jet lands")
n = ns(0.25); tt = np.arange(n) / SR; fx(bp(colored(n, r, 0), 700, 4000) * np.exp(-tt / 0.06), 75.6, 0.0, 0.4)
# 29 glass cabin: night wind outside, a soft gasp
bed(wind(5.6, 450), 2285 / FPS, 2455 / FPS, 0.35); fx(G.whoa(r, base=190), T_["T_SKY"] + 0.3, 0.0, 0.2)
# 30 route map: a marker squeak along each flight, pops on stops
for k in ("T_INTL", "T_HELS2", "T_ROV2", "T_NARV2"): fx(pop_snd(), T_[k], 0.1, 0.35)
cues.append("| sfx | pops as each route draws | 82.8-86.5 s |")
# 31 log hotel: suitcases rolling
bed(bp(colored(ns(1.5), r, 0), 200, 1500) * 0.5, 2630 / FPS, 2676 / FPS, 0.35, name="suitcases roll in")
# 32 meals: clinks
fx(G.clink(r), T_["T_MEALS"] + 0.2, -0.2, 0.4); fx(G.clink(r), T_["T_MEALS"] + 0.5, 0.2, 0.35)
# 33 tickets: a paper flick
fx(tick() * 0.8, T_["T_TOURS"], 0.1, 0.5)
# 34 guide hello; escort, a cheer
murmur(2785 / FPS, 2885 / FPS, 0.1, 4); hooray(T_["T_FIL"] + 0.6, 0.22, 2)
# 35 price: a cash-register style ding on the number
fx(ding(2000), T_["T_5588"], 0.0, 0.55, name="ding on the price")
# 36 the crowd gathers, cheers on "20"
snowfeet(102.1, 103.7, 7.0, 0.25); hooray(T_["T_20"] + 0.1, 0.35, 3); fx(G.applause(1.6, r, 30), T_["T_RUN"], 0.0, 0.25)
# 37 not included: pen ticks
for k in ("T_VISA", "T_TIPS", "T_INS", "T_WATER", "T_TAXES"): fx(tick(), T_[k], 0.0, 0.6)
cues.append("| sfx | pen ticks for each extra | 104.7-108.2 s |")
# 38 the storm howls
bed(wind(2.6, 1400) * 1.4, 3290 / FPS, 3366 / FPS, 0.6, name="snowstorm howls")
# 39 seats: a warning blip
fx(ding(1200) * 0.6, T_["T_LIMITED"], 0.0, 0.4)
# 40 storefront: jeepneys and a horn, the door bell, cheers on Biyahe
bed(engine(3.2, 60, 64) * 0.4, 3420 / FPS, 3516 / FPS, 0.35); fx(honk(), 114.5, -0.5, 0.3, name="jeepney horn")
fx(ding(2400) * 0.7, T_["T_INQ"] + 0.3, 0.3, 0.35); hooray(T_["T_BIYAHE"] + 0.3, 0.3, 3)
# 41 finale: night wind, the group's hushed wonder
bed(wind(3.6, 450), 3516 / FPS, DUR, 0.35, fade=0.8); fx(G.whoa(r, base=200), T_["T_LIGHTS"] + 0.5, 0.0, 0.2)

# ---------------------------------------------------------------- mix: music and SFX at 50 % of the voice
v, sr = read_wav(os.path.join(HERE, "../voice/voice48.wav"))
assert sr == SR, sr
v = v if v.ndim == 1 else v.mean(0)
voice = np.zeros((2, N)); place(voice, pan(v[:N], 0.0), 0.0)
LV = integrated(voice)
mus = norm_to(mus, LV - 6.0, "integrated")
sfx = norm_to(sfx, LV - 7.0, "integrated")
vp = np.abs(voice).max(); sp = np.abs(sfx).max()
if sp > 0.7 * vp: sfx *= 0.7 * vp / sp
ir = make_ir(1.4, 7)
mus = 0.8 * mus + 0.2 * convolve_st(mus, ir)[:, :N]
mus = norm_to(mus, LV - 6.0, "integrated")
mix = voice + mus + sfx
tail = np.ones(N); a = ns(DUR - 0.5); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
mix = mix * tail[None]
g = 10 ** ((-14.0 - integrated(mix)) / 20); mix *= g
A = np.abs(mix); lim = 10 ** (-1.5 / 20); mix = np.sign(mix) * np.where(A > 0.6, 0.6 + (lim - 0.6) * np.tanh((A - 0.6) / (lim - 0.6)), A)
def save(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1).T * 32767).astype(np.int16).tobytes())
os.makedirs(os.path.join(HERE, "stems"), exist_ok=True)
save(os.path.join(HERE, "mix.wav"), mix); save(os.path.join(HERE, "stems/music.wav"), mus * g); save(os.path.join(HERE, "stems/sfx.wav"), sfx * g)
open(os.path.join(HERE, "cues.md"), "w").write("| type | what | when |\n|---|---|---|\n" + "\n".join(cues) + "\n")
print(f"mix {integrated(mix):.1f} LUFS; voice {LV:.1f}, music {integrated(mus):.1f} ({integrated(mus) - LV:+.1f} dB), sfx {integrated(sfx):.1f} ({integrated(sfx) - LV:+.1f} dB), peak {np.abs(mix).max():.3f}, {N / SR:.2f} s")
