# Sound for "The Dancing Plague" (Strasbourg, 1518): a medieval jig (fife, tabor, lute drone, tambourine) that comes
# and goes with the story (cut on "No music", full on "More dancing!", frantic for the four hundred, cut dead on
# "Music is banned"), a pastoral cart ride, a low mysterious explanation, and a party at the end; about 6 dB under the
# Adam voice. SFX: whips, street murmur, night crickets, dancing feet, the hot-blood sizzle, the drop, the ban stamps,
# cart creaks and birds, stress zaps, yawns, confetti pops and a cheer.
# Output: mix.wav (48 kHz stereo, 68 s), stems/, cues.md. Run: python3 -I dance_audio.py (from this folder)
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2040
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1518)

# ---------------------------------------------------------------- music
mus = np.zeros((2, N))
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
CH = {"D": [38, 50, 54, 57], "G": [43, 50, 55, 59], "A": [45, 52, 57, 61], "Em": [40, 52, 55, 59], "Dm": [38, 50, 53, 57], "C": [36, 52, 55, 60], "Bb": [34, 50, 53, 58]}
JIG = [74, 76, 78, 76, 74, 71, 69, 71, 74, 71, 69, 66, 67, 69, 71, 69, 66, 62, 64, 66, 67, 69, 71, 73, 74, 73, 71, 69, 71, 74]
def jig(t0, t1, seq, vel=0.5, bpm=124, fife=True, drum=True, tamb=False, base=0, wild=0.0):
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 6) % len(seq)]]
        if k % 6 == 0: note(I.pluck(F(c[0] + base), vel * 0.9, r, dur=0.9, bright=0.35), t, -0.25)
        if k % 6 == 3: note(I.pluck(F(c[0] + 7 + base), vel * 0.7, r, dur=0.6, bright=0.35), t, -0.25)
        if k % 3 == 1: note(I.pluck(F(c[1 + (k // 3) % 3] + base), vel * 0.38, r, dur=0.35, bright=0.7), t, 0.3)
        if fife:
            m = JIG[k % len(JIG)] + base + (12 if wild and r.uniform() < wild else 0)
            note(I.fife(F(m), B / 2 * 0.92, vel * 0.42, r), t, 0.12)
        if drum and k % 3 == 0: note(I.snare(vel * (0.42 if k % 6 == 0 else 0.26), r, dur=0.18, tune=0.7, snappy=0.4), t, -0.05)
        if drum and k % 6 == 0: note(I.timpani(F(c[0] + base), vel * 0.4, r, dur=0.5), t, 0.0)
        if tamb and k % 3 == 2: note(hp(colored(ns(0.12), r, 0.5), 5000) * np.exp(-np.arange(ns(0.12)) / ns(0.03)) * vel * 0.5, t, 0.35)
        k += 1; t += B / 2

# 0-4.3 July street: a lute drone and a lone tabor tick, waiting; the jig starts thin on "starts dancing"
note(I.pad([F(38), F(45), F(50)], 4.5, 0.12, r, att=0.8, rel=0.6, warm=700), 0.0)
for k in range(8): note(I.pluck(F([62, 66, 69, 66][k % 4]), 0.26, r, dur=0.5, bright=0.5), 0.15 + k * 0.5, 0.25 * (-1) ** k)
jig(4.33, 8.2, ["D", "D", "G", "A"], 0.4, drum=False)
sec("street; a thin jig starts with her", 0, 8.2)
# 8.29 "No music." -> silence (only her feet)
sec("silence on 'No music'", 8.29, 11.3)
# 11.3-16.1 neighbours join: drum then fife build back in
jig(11.3, 16.1, ["D", "G", "A", "D"], 0.42, fife=True, drum=True)
sec("neighbours join: jig builds", 11.3, 16.1)
# 16.2-21.1 council: low pad, a sting on 'Hot blood'
note(I.pad([F(38), F(45), F(53)], 3.3, 0.14, r, att=0.6, rel=0.5, warm=600), 16.2)
note(I.timpani(F(38), 0.7, r, dur=1.4), T_HOT := 19.46); note(I.pad([F(50), F(53), F(57), F(61)], 1.6, 0.16, r, att=0.05, rel=0.9, warm=1400), 19.46)
sec("council; sting on 'Hot blood'", 16.2, 21.1)
# 21.16 'More dancing!': fanfare + the full jig in the guildhall
for dt, m, d in [(0, 62, 0.18), (0.18, 66, 0.18), (0.36, 69, 0.7)]: note(I.brass(F(m), d, 0.75, r, kind="horn"), 21.16 + dt, 0.1)
note(I.cymbal(0.6, r, dur=1.8), 21.16, 0.2)
jig(22.2, 27.35, ["D", "G", "D", "A"], 0.52, tamb=True)
sec("'More dancing!' fanfare, full jig in the guildhall", 21.16, 27.35)
# 27.43 'But it backfires': slide whistle down, then the jig faster and wilder
t0, w = I.whistle([(27.45, 0.5, 84, 0.8), (27.95, 0.01, 72, 0.6)], r, gate=1.0)
note(w, t0, 0.2, 0.6)
jig(28.4, 33.1, ["D", "A", "G", "A"], 0.55, bpm=146, tamb=True, wild=0.2)
sec("backfires: slide whistle, frantic jig", 27.45, 33.1)
# 33.2-37.7 bloody feet: the jig slows into a drooping pad; a bonk-free thud on 'dropped' (sfx)
note(I.pad([F(38), F(50), F(53), F(57)], 3.5, 0.12, r, att=0.4, rel=0.6, warm=600), 33.2)
for k in range(6): note(I.pluck(F([62, 61, 60, 59, 58, 57][k]), 0.28, r, dur=0.6, bright=0.3), 33.3 + k * 0.55, -0.1)
sec("tired feet: drooping pluck", 33.2, 36.8)
# 37.9-42.6 the city does a one-eighty: brass stab, then dead silence on 'Music is banned'
note(I.brass(F(45), 0.2, 0.8, r, kind="stab"), 38.91, 0.0); note(I.brass(F(52), 0.2, 0.7, r, kind="stab"), 38.91, 0.15)
jig(38.2, 39.6, ["D", "A"], 0.35, drum=False)
sec("one-eighty stab; music cut at 'banned'", 37.9, 42.6)
# 42.8-48 the cart to the shrine: slow pastoral fife over a lute, a glock ding on 'red shoes'
B = 60 / 84
for k, m in enumerate([69, 71, 74, 71, 69, 66, 64, 66, 69]): note(I.fife(F(m), B * 0.9, 0.3, r), 42.8 + k * B * 0.62, 0.15)
for k in range(7): note(I.pluck(F([50, 57, 55, 57][k % 4]), 0.3, r, dur=1.2, bright=0.3), 42.8 + k * B, -0.2)
note(I.pad([F(50), F(54), F(57), F(62)], 2.2, 0.12, r, att=0.5, rel=0.8, warm=1200), 44.3)
note(I.glock(F(86), 0.7, r, dur=1.6), 47.21, 0.0); note(I.glock(F(93), 0.45, r, dur=1.4), 47.28, 0.2)
sec("cart to the shrine (pastoral); ding on 'red shoes'", 42.8, 48.0)
# 48.1-50.3 it just stops: one held chord, then nothing
note(I.pad([F(50), F(54), F(57)], 1.6, 0.1, r, att=0.3, rel=0.4, warm=900), 48.05)
sec("held chord, then quiet on 'stops'", 48.05, 50.3)
# 50.4-63.6 explanation: low pulse, heartbeat timpani, sting on the name, the cascade back into the jig
note(I.pad([F(38), F(45), F(50), F(53)], 13.0, 0.13, r, att=1.0, rel=1.0, warm=500), 50.4)
for k in range(14): note(I.timpani(F(38), 0.28 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 50.6 + k * 0.82)
for k, m in enumerate([62, 65, 69, 74]): note(I.glock(F(m), 0.5, r, dur=1.6), 52.82 + k * 0.08, 0.15 * (-1) ** k)
for k in range(7): note(I.musicbox(F([69, 72, 74, 77, 74, 72, 69][k]), 0.3, r, dur=0.7), 57.47 + 0.28 * k, 0.5 * (k / 3 - 1))
jig(61.9, 63.6, ["D", "A"], 0.32, drum=True)
sec("explanation pulse; sting on the name; stress zaps; the dance spreads", 50.4, 63.6)
# 63.7-68 the party: full jig, cymbal on 'party', final chord
jig(63.7, 67.0, ["D", "G", "A", "D"], 0.55, tamb=True)
note(I.cymbal(0.8, r, dur=2.2), 66.03, 0.2)
for m in (38, 50, 54, 57, 62): note(I.pluck(F(m), 0.45, r, dur=2.0, bright=0.4), 67.0, 0.1)
sec("party jig, cymbal, final chord", 63.7, 68.0)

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
def thud():
    n = ns(0.4); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * (90 - 40 * tt) * tt) * np.exp(-tt / 0.09) + lp(colored(n, r, -0.6), 500) * np.exp(-tt / 0.05)) * 1.1
def sizzle(d=0.8):
    n = ns(d); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.3), 2500) * (np.minimum(1, tt / 0.05) * np.exp(-tt / 0.4)) * (0.6 + 0.4 * smooth_noise(n, r, 30)) * 0.7
def stamp():
    n = ns(0.3); tt = np.arange(n) / SR
    return (lp(colored(n, r, -0.4), 1200) * np.exp(-tt / 0.03) + np.sin(2 * np.pi * 140 * tt) * np.exp(-tt / 0.06)) * 1.0
def zap():
    n = ns(0.25); tt = np.arange(n) / SR; f = 1800 + 2400 * tt / 0.25
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.08) * 0.25
def yawn(base):
    n = ns(0.9); tt = np.arange(n) / SR; f0 = base * (1.25 - 0.45 * tt / 0.9)
    x = sum(np.sin(2 * np.pi * np.cumsum(f0 * k) / SR) / k ** 1.3 for k in range(1, 7))
    return bp(x, 250, 2500) * np.sin(np.pi * tt / 0.9) ** 1.5 * 0.35
def pop_():
    n = ns(0.08); tt = np.arange(n) / SR
    return bp(colored(n, r, 0), 800, 5000) * np.exp(-tt / 0.012) * 0.8

WHIPS = [186, 334, 482, 664, 818, 991, 1131, 1278, 1437, 1505, 1632, 1806, 1907]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
# street, July: murmur, birds; her door, then her feet
murmur(0.0, 6.2, 0.18); bed(G.bird_chirps(6.0, r, 0.4), 0.0, 6.2, 0.25)
fx(G.creak(0.6, r, 160, 240), 2.0, 0.3, 0.35, name="door creak"); feet(2.2, 3.6, 2.2, 0.3)
feet(4.33, 6.2, 3.6, 0.32); cues.append("| sfx | her dancing feet | 4.33-11.0 s |")
# night: crickets, her lonely feet (no music)
bed(G.crickets(5.0, r), 6.2, 11.2, 0.35, name="night crickets"); feet(6.3, 11.1, 3.0, 0.3)
# neighbours join: murmur, more feet
murmur(11.1, 16.1, 0.2); feet(11.4, 16.1, 6.0, 0.25, 0.08); cues.append("| sfx | crowd of dancing feet | 11.4-16.1 s |")
# council: room tone, scroll, sizzle on hot blood
bed(lp(colored(ns(5.0), r, -1.0), 400) * 0.15, 16.1, 21.1, 1.0, name="council room tone")
fx(G.whoosh(0.25, r, 0.25, 900, 3000), 18.35, 0.2, 0.35, name="scroll unrolls"); fx(sizzle(1.0), 19.46, 0.2, 0.7, name="hot-blood sizzle")
# guildhall: crowd, feet
murmur(22.1, 27.4, 0.22); feet(22.2, 27.4, 7.0, 0.22, 0.08)
# four hundred: big crowd stomp
murmur(27.4, 33.1, 0.3, 10)
for k in range(int(4.6 * 2.4)):
    x, pre = G.column_stomp(r, 0.5, k % 2, boots=24, spread=0.03); fx(x, 28.45 + k / 2.4 - pre, 0.0, 0.25)
cues.append("| sfx | crowd stomp (hundreds) | 28.45-33.1 s |")
# tired feet, the drop
feet(33.2, 36.8, 2.2, 0.28); fx(thud(), 36.92, 0.1, 0.9, name="dancer drops"); fx(G.oof(r, "oof"), 36.95, 0.1, 0.4)
for k in range(4): fx(I.musicbox(F([86, 83, 88, 84][k]), 0.22, r, dur=0.5), 37.1 + k * 0.16, 0.4 * (-1) ** k)
# the ban: crowd murmur, two stamps, a groan
murmur(37.8, 42.6, 0.18); fx(stamp(), 40.22, 0.2, 0.8, name="ban stamp (music)"); fx(stamp(), 41.89, -0.2, 0.8, name="ban stamp (dancing)")
for k in range(4): fx(G.whoa(r), 42.0 + k * 0.08, -0.4 + 0.25 * k, 0.12)
# hills: birds, breeze, cart creaks and wheels
bed(G.bird_chirps(5.3, r, 0.6), 42.7, 48.0, 0.3, name="birds in the hills"); bed(G.breeze(5.4, r, 0.6), 42.7, 48.0, 0.3)
for k in range(5): fx(G.creak(0.7, r, 90, 140), 42.9 + k * 0.75, 0.2, 0.25)
fx(G.rattle(3.0, r), 43.0, 0.1, 0.2, name="cart wheels")
# it stops: breeze only, a leaf
bed(G.breeze(2.2, r, 0.5), 48.0, 50.3, 0.35)
# explanation: low wind in the fog, zaps person to person, yawns
bed(lp(colored(ns(13.5), r, -1.2), 300) * 0.6, 50.3, 63.7, 0.5, name="fog wind")
for k in range(7): fx(zap(), 57.47 + 0.28 * k, -0.6 + 0.2 * k, 0.6)
cues.append("| sfx | stress zaps person to person | 57.47-59.2 s |")
for k in range(4): fx(yawn(float(r.uniform(110, 190))), 59.5 + 0.18 * k, -0.4 + 0.25 * k, 0.5)
cues.append("| sfx | yawns | 59.5-60.5 s |")
feet(60.4, 61.9, 3.0, 0.28); feet(61.95, 63.6, 8.0, 0.22, 0.06)
# party: crowd, feet, confetti pops, cheer
murmur(63.6, 68.0, 0.25, 8); feet(63.7, 67.5, 7.0, 0.2, 0.06)
for k in range(12): fx(pop_(), 65.85 + k * 0.05, float(r.uniform(-0.6, 0.6)), 0.5)
for k in range(5): fx(G.hurrah(r, 1.0 + 0.12 * k, 1.0), 66.1 + 0.1 * k, -0.4 + 0.2 * k, 0.25)
bed(G.applause(1.8, r, people=20), 66.2, 68.0, 0.4, fade=0.4, name="cheer + applause")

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
tail = np.ones(N); a = ns(67.4); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
mix = norm_to(mix * tail[None], -14.0, "integrated")
A = np.abs(mix); mix = np.sign(mix) * np.where(A > 0.6, 0.6 + 0.35 * np.tanh((A - 0.6) / 0.35), A)
def save(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1).T * 32767).astype(np.int16).tobytes())
os.makedirs("stems", exist_ok=True)
save("mix.wav", mix); save("stems/music.wav", mus); save("stems/sfx.wav", sfx); save("stems/voice.wav", voice)
open("cues.md", "w").write("# Cue sheet\n\n| layer | cue | time |\n|---|---|---|\n" + "\n".join(cues) + "\n")
print("mix", round(integrated(mix), 1), "LUFS; voice", round(integrated(voice), 1), "music", round(integrated(mus), 1), "sfx", round(integrated(sfx), 1), "len", mix.shape[1] / SR)
