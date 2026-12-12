# Sound for "Waka Waka 2027" (tour promo): an upbeat marimba-and-drums groove under the voice the whole way, SFX on
# every action (jeep, lion roar, jet, fire, dancers, elephants, waves, pops for the inclusions, a ding on the price).
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2550
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(2027)
mus = np.zeros((2, N))
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
# I - V - vi - IV in C, bright and sunny
CH = {"C": [36, 52, 55, 60], "G": [43, 50, 55, 59], "Am": [45, 52, 57, 60], "F": [41, 53, 57, 60], "Dm": [38, 50, 53, 57]}
PROG = ["C", "G", "Am", "F"]
MEL = [72, 0, 76, 74, 72, 0, 67, 0, 69, 0, 72, 0, 74, 72, 69, 67]
def shaker(vel, d=0.08):
    n = ns(d); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.3), 4000) * np.exp(-tt / 0.025) * vel
def drum_lo(vel):  # a djembe bass tone
    return I.timpani(F(43), vel, r, dur=0.4)
def drum_hi(vel):  # a djembe slap
    n = ns(0.12); tt = np.arange(n) / SR
    return (bp(colored(n, r, 0.1), 600, 3500) * np.exp(-tt / 0.02) + np.sin(2 * np.pi * 330 * tt) * np.exp(-tt / 0.04) * 0.6) * vel
def groove(t0, t1, vel=0.5, bpm=116, mel=True, drums=True, marimba=True):
    B = 60 / bpm / 2; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[PROG[(k // 8) % 4]]
        if k % 4 == 0: note(I.pluck(F(c[0]), vel * 0.6, r, dur=0.4, bright=0.3), t, -0.1)
        if k % 8 == 3: note(I.pluck(F(c[0] + 7), vel * 0.45, r, dur=0.25, bright=0.3), t, -0.1)
        if marimba:
            m = [c[1], c[2], c[3], c[2] + 12, c[3], c[2], c[1] + 12, c[2]][k % 8]
            note(I.vibes(F(m + 12), vel * 0.22, r, dur=0.35, damp=0.12, trem_depth=0.0), t, 0.3 * (-1) ** k)
        if mel and MEL[k % 16]: note(I.musicbox(F(MEL[k % 16]), vel * 0.22, r, dur=0.5), t, 0.15)
        if drums:
            if k % 8 in (0, 3, 6): note(drum_lo(vel * 0.4), t, -0.05)
            if k % 4 == 2: note(drum_hi(vel * 0.45), t, 0.15)
            if k % 8 == 7: note(drum_hi(vel * 0.3), t, -0.2)
            note(shaker(vel * (0.25 if k % 2 else 0.15)), t, 0.35)
        k += 1; t += B
def stab(t, ms, vel=0.7, kind="horn"):
    for m in ms: note(I.brass(F(m), 0.5, vel, r, kind=kind), t, 0.1 * (m % 3 - 1))
def rise(t0, t1, v0=0.1, v1=0.4):
    for tt, vv in I.snare_roll(t0, t1, v0, v1, r, rate=16.0): note(drum_hi(vv * 0.8), tt, 0.0)

# 0-5.4 hook: drums + horn stab on "adventure"
groove(0.0, 5.4, 0.5, mel=False)
stab(4.09, [48, 55, 60, 64], 0.75); note(I.cymbal(0.4, r, dur=1.6), 4.09, 0.2); note(I.timpani(F(36), 0.8, r, dur=1.2), 4.09)
sec("drums and marimba; horn stab on 'adventure'", 0, 5.4)
# 5.4-29.6 the trip: the full groove
groove(5.45, 29.6, 0.5)
note(I.glock(F(84), 0.4, r, dur=1.0), 7.98, 0.2); note(I.glock(F(88), 0.4, r, dur=1.0), 10.44, 0.2)
sec("full groove with the musicbox tune", 5.45, 29.6)
# 29.6-31.7 safari time: a drum roll into a big hit
rise(28.9, 30.2, 0.1, 0.5); stab(30.25, [48, 55, 60, 64, 67], 0.8); note(I.cymbal(0.45, r, dur=1.6), 30.25, -0.2)
groove(30.25, 57.6, 0.52)
sec("drum roll, hit on 'safari', groove on", 28.9, 57.6)
# lion: a low hit
note(I.timpani(F(33), 0.8, r, dur=1.4), 41.3)
# 57.6-75.5 the details: lighter groove (no tune) so the words carry
groove(57.65, 75.5, 0.42, mel=False)
note(I.glock(F(84), 0.5, r, dur=1.4), 64.8, 0.0); note(I.glock(F(91), 0.4, r, dur=1.4), 64.95, 0.0)
sec("lighter groove under the inclusions and price", 57.65, 75.5)
# 75.5-77.0 seats are limited: drums only, a stab
groove(75.55, 77.0, 0.45, mel=False, marimba=False); stab(76.05, [45, 52, 57, 60], 0.6, "stab")
# 77.0-85 the call to action: the full groove, a big finish on "together"
groove(77.0, 83.3, 0.55)
stab(83.3, [48, 55, 60, 64, 72], 0.85); note(I.cymbal(0.5, r, dur=2.0), 83.3, 0.0); note(I.timpani(F(36), 0.9, r, dur=1.6), 83.3)
sec("full groove for the call to action; big finish", 77.0, 85.0)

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
def engine(d, f0=48.0, f1=None, g=1.0):
    n = ns(d); tt = np.arange(n) / SR; f = np.linspace(f0, f1 or f0, n) * (1 + 0.03 * smooth_noise(n, r, 3))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.mod(ph / (2 * np.pi), 1.0) - 0.5) * 0.8 + 0.3 * np.sin(2 * ph) + lp(colored(n, r, -0.5), 400) * 0.3
    return lp(x, 900) * (0.85 + 0.15 * np.sin(4 * ph)) * g
def roar(d=1.4):
    n = ns(d); tt = np.arange(n) / SR; f = 110 + 40 * np.sin(np.pi * tt / d) + 20 * smooth_noise(n, r, 10)
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.4 + bp(colored(n, r, -0.3), 150, 1800) * 0.8
    return lp(x, 1500) * np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 0.5 * 0.9
def jet(d):
    n = ns(d); tt = np.arange(n) / SR; env = np.exp(-((tt - d * 0.45) / (d / 3.0)) ** 2)
    return (lp(colored(n, r, -0.6), 1800) * 0.9 + np.sin(2 * np.pi * (2400 + 600 * tt / d) * tt) * 0.05) * env
def crackle(d, rate=14):
    out = np.zeros(ns(d))
    for k in range(int(d * rate)):
        i = int(r.uniform(0, len(out) - 400)); m = ns(0.01); tt = np.arange(m) / SR
        out[i:i + m] += hp(colored(m, r, 0.2), 1500) * np.exp(-tt / 0.002) * float(r.uniform(0.2, 1.0))
    return out + lp(colored(len(out), r, -0.8), 400) * 0.35
def pop_snd():
    n = ns(0.15); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * (900 - 2000 * tt) * tt) * np.exp(-tt / 0.03) + hp(colored(n, r, 0), 800) * np.exp(-tt / 0.01)) * 0.8
def ding(f=1800):
    n = ns(0.9); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tt)) * np.exp(-tt / 0.3) * 0.5
def clink():
    n = ns(0.6); tt = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) for f, d in [(2900, 0.25), (4100, 0.15), (5300, 0.1)]) * 0.3
def trumpet(d=1.0):
    n = ns(d); tt = np.arange(n) / SR; f = 420 + 160 * np.sin(np.pi * tt / d)
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5 + bp(colored(n, r, 0), 400, 2500) * 0.3
    return bp(x, 300, 3000) * np.sin(np.pi * tt / d) ** 0.4 * 0.6
def bark(f0=380):
    n = ns(0.22); tt = np.arange(n) / SR; f = f0 * (1.1 - 0.3 * tt / 0.22)
    return bp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 300, 2500) * np.exp(-tt / 0.07) * 0.5
def honk(f=520, d=0.3):
    n = ns(d); tt = np.arange(n) / SR
    return bp(np.sign(np.sin(2 * np.pi * f * tt)) * 0.5 + np.sign(np.sin(2 * np.pi * f * 1.26 * tt)) * 0.5, 300, 2400) * np.clip((d - tt) / 0.03, 0, 1) * 0.5
def tick():
    n = ns(0.06); tt = np.arange(n) / SR
    return bp(colored(n, r, 0), 2000, 7000) * np.exp(-tt / 0.008) * 0.8
def murmur(t0, t1, g=0.3, voices=6):
    for k in range(voices): bed(G.babble(t1 - t0 + 0.4, r, float(r.uniform(110, 230)), float(r.uniform(0.9, 1.15))), t0, t1, g * float(r.uniform(0.6, 1.0)), fade=0.5)
def feet(t0, t1, rate=2.0, g=0.35):
    t = t0
    while t < t1: fx(G.stroll_step(r, 0.6), t, float(r.uniform(-0.4, 0.4)), g); t += 1 / rate
def whoosh(t, g=0.35): fx(G.whoosh(0.35, r, peak=0.15), t - 0.12, 0.0, g)

SHOTS_A = [68, 163, 335, 400, 470, 540, 665, 772, 885, 950, 1030, 1150, 1228, 1278, 1330, 1395, 1445, 1535, 1605, 1670, 1728, 1810, 1895, 2040, 2145, 2265, 2305, 2462]
for a in SHOTS_A: whoosh(a / FPS, 0.25)
cues.append("| sfx | a whoosh on every place change | - |")
# jeep + savanna
bed(engine(2.4, 52, 62), 0.0, 2.3, 0.7, name="jeep engine past"); bed(G.breeze(5.5, r, 0.5), 0.0, 5.4, 0.3); bed(G.bird_chirps(5.0, r, 0.6), 0.2, 5.3, 0.25)
fx(roar(1.5), 3.8, -0.2, 0.9, name="lion roar")
# airport + jet
murmur(5.5, 11.1, 0.18, 6); fx(ding(1500), 7.98, 0.1, 0.35, name="board chime Cebu"); fx(ding(1700), 10.44, 0.1, 0.35, name="board chime Davao")
fx(jet(3.2), 11.15, 0.0, 1.0, name="jet takeoff roar"); bed(lp(colored(ns(2.4), r, -0.8), 600), 13.33, 15.6, 0.35, name="wind above the clouds")
# square, fire pit
murmur(15.7, 18.0, 0.2, 6); feet(15.7, 18.0, 3.4, 0.3)
bed(crackle(4.2), 18.0, 22.1, 0.6, name="fire crackle"); murmur(18.6, 22.1, 0.2, 5); fx(clink(), 18.9, 0.2, 0.4)
# lion walk, dancers
bed(G.breeze(3.6, r, 0.4), 22.2, 25.7, 0.25); feet(22.2, 25.7, 3.0, 0.3); fx(roar(0.8) * 0.4, 24.1, -0.3, 0.4, name="lion grumble")
t = 25.75
while t < 29.5: fx(G.stroll_step(r, 0.2), t, -0.2, 0.5); fx(G.stroll_step(r, 0.2), t + 0.02, 0.2, 0.45); t += 60 / 116
cues.append("| sfx | dancers stamp on the beat | 25.8-29.5 s |")
fx(G.hurrah(r, 1.0, 1.0), 27.6, 0.3, 0.35)
# safari time
bed(engine(2.2, 50, 70), 29.6, 31.7, 0.8, name="jeep bursts out"); fx(G.hurrah(r, 1.1, 1.05), 30.3, 0.0, 0.4); fx(G.hurrah(r, 0.9, 1.0), 30.4, 0.3, 0.3)
bed(G.crickets(2.8, r, 3), 31.7, 34.4, 0.25, name="dusk crickets at the lodge"); fx(clink(), 32.8, 0.2, 0.4)
bed(engine(4.0, 46, 50), 34.4, 38.3, 0.4); bed(G.bird_chirps(4.0, r, 0.6), 34.4, 38.3, 0.3)
fx(trumpet(1.1), 38.7, 0.3, 0.6, name="elephant trumpet")
t = 39.2
while t < 40.9: fx(tick() * 0.6, t, -0.3, 0.4); t += 0.12
fx(roar(1.2), 41.6, -0.2, 0.9, name="lion roar")
# Cape Town
fx(jet(2.0) * 0.6, 42.6, 0.0, 0.6); bed(G.breeze(2.2, r, 0.5), 44.3, 46.5, 0.3, name="wind at the cable car")
fx(clink(), 46.75, 0.0, 0.8, name="glasses clink")
bed(engine(3.0, 92, 96) * (0.7 + 0.3 * np.sin(2 * np.pi * 14 * np.arange(ns(3.0)) / SR)), 48.2, 51.2, 0.6, name="helicopter")
for k in range(4): fx(bark(520 + 40 * k), 51.6 + 0.45 * k, -0.3 + 0.2 * k, 0.3)
cues.append("| sfx | penguin brays | 51.6-53.0 s |")
bed(G.water_bed(4.0, r, 0.8), 53.5, 57.6, 0.5, name="waves and spray")
for k in range(5): fx(bark(380 + 30 * k), 56.3 + 0.3 * k, -0.4 + 0.2 * k, 0.4)
cues.append("| sfx | seals bark | 56.3-57.6 s |")
# inclusions: pops
for tt in [58.19, 58.75, 59.09, 59.69]: fx(pop_snd(), tt - 0.05, 0.1, 0.5)
cues.append("| sfx | pops for flights, hotels, tours, meals | 58.1-59.7 s |")
murmur(57.7, 63.1, 0.12, 4)
# price, group
fx(ding(2000), 64.8, 0.0, 0.6, name="ding on the price")
fx(G.hurrah(r, 1.0, 1.05), 69.4, -0.2, 0.4); fx(G.hurrah(r, 1.2, 1.0), 69.5, 0.2, 0.35); fx(G.applause(1.6, r, 36), 69.6, 0.0, 0.3)
# not included: ticks
for tt in [71.64, 72.1, 72.77, 73.5]: fx(tick(), tt, 0.0, 0.6)
cues.append("| sfx | pen ticks for each extra | 71.6-73.5 s |")
fx(tick(), 76.05, 0.0, 0.5)
# storefront, finale
bed(engine(5.0, 60, 64) * 0.4, 77.0, 81.9, 0.4); fx(honk(), 78.3, -0.5, 0.35, name="jeepney horn"); feet(77.0, 81.9, 3.0, 0.22)
fx(G.hurrah(r, 1.0, 1.05), 82.6, -0.3, 0.45, name="the group cheers"); fx(G.hurrah(r, 1.2, 1.0), 82.7, 0.3, 0.4); fx(G.applause(2.0, r, 30), 83.3, 0.0, 0.35)
bed(engine(2.8, 52, 54), 82.1, 84.9, 0.3)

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
tail = np.ones(N); a = ns(84.2); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
mix = norm_to(mix * tail[None], -14.0, "integrated")
A = np.abs(mix); mix = np.sign(mix) * np.where(A > 0.6, 0.6 + 0.35 * np.tanh((A - 0.6) / 0.35), A)
def save(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1).T * 32767).astype(np.int16).tobytes())
os.makedirs("stems", exist_ok=True)
save("mix.wav", mix); save("stems/music.wav", mus); save("stems/sfx.wav", sfx)
open("cues.md", "w").write("| type | what | when |\n|---|---|---|\n" + "\n".join(cues) + "\n")
print(f"mix {integrated(mix):.1f} LUFS (voice {integrated(voice):.1f}, music {integrated(mus):.1f}, sfx {integrated(sfx):.1f}), {N / SR:.1f} s")
