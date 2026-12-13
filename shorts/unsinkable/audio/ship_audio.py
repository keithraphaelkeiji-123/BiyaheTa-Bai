# Sound for "Miss Unsinkable" (Violet Jessop): a jaunty sea-shanty score (G major) that turns dark at night and
# stops dead on every impact, about 6 dB under the Adam voice, plus synthesized SFX: sea, gulls, ship horns, the
# warship's ram, the iceberg, creaks, a mine, a tiptoe cabin search, a toothbrush "ding", propellers, a jump and a
# splash, a cartoon bonk, and a cheer at the end.
# Output: mix.wav (48 kHz stereo, 71 s), stems/, cues.md. Run: python3 -I ship_audio.py (from this folder)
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
r = rng(1912)

# ---------------------------------------------------------------- music
mus = np.zeros((2, N))
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
CH = {"G": [43, 55, 59, 62], "C": [36, 55, 60, 64], "D": [38, 54, 57, 62], "Em": [40, 55, 59, 64], "Am": [45, 57, 60, 64],
      "Dm": [38, 50, 53, 57], "Bb": [34, 50, 53, 58], "Gm": [43, 50, 55, 58], "A": [33, 49, 52, 57]}
SHANTY = [74, 71, 67, 71, 74, 76, 74, 71, 72, 69, 66, 69, 72, 74, 72, 69]  # 6/8-ish lilt, one note per eighth
def shanty(t0, t1, seq, vel=0.5, mel=True, bpm=118, base=0):
    B = 60 / bpm; t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 6) % len(seq)]]
        if k % 6 == 0: note(I.pluck(F(c[0] + base), vel, r, dur=0.9, bright=0.3), t, -0.2)
        if k % 6 == 3: note(I.pluck(F(c[0] + 7 + base), vel * 0.8, r, dur=0.7, bright=0.3), t, -0.2)
        if k % 3 == 1: note(I.pluck(F(c[1 + (k // 3) % 3] + base), vel * 0.4, r, dur=0.4, bright=0.6), t, 0.25)
        if mel and k % 2 == 0: note(I.glock(F(SHANTY[(k // 2) % 16] + base), vel * 0.55, r, dur=0.9), t, 0.1)
        k += 1; t += B / 2
def sadpiano(t0, t1, seq, vel=0.4, B=60 / 66):
    t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 4) % len(seq)]]
        if k % 4 == 0:
            note(I.pluck(F(c[0]), vel * 0.9, r, dur=2.6, bright=0.25), t, -0.15)
            note(I.pad([F(m) for m in c[1:]], 4 * B, 0.12, r, att=0.6, rel=0.8, warm=800), t)
        note(I.pluck(F(c[1 + k % 3] + 12), vel * 0.45, r, dur=1.2, bright=0.4), t + B * 0.5, 0.2)
        k += 1; t += B
def fanfare(t0, notes, vel=0.8):
    for dt, m, d in notes: note(I.brass(F(m), d, vel, r, kind="horn"), t0 + dt, 0.1); note(I.brass(F(m - 12), d, vel * 0.7, r, kind="tuba"), t0 + dt, -0.1)

# 0-4.5 hook: low suspense, a tick-tock pluck, then a sly little lift on "collected them"
note(I.pad([F(38), F(45), F(50)], 4.6, 0.16, r, att=1.0, rel=0.8, warm=500), 0.0)
for k in range(7): note(I.pluck(F(62 if k % 2 else 57), 0.3, r, dur=0.4, bright=0.6), 0.2 + k * 0.5, 0.3 * (-1) ** k)
for k, m in enumerate([67, 71, 74]): note(I.glock(F(m), 0.4, r, dur=1.2), 3.67 + k * 0.22, 0.2)
sec("hook (suspense, then a sly glock lift)", 0, 4.6)
shanty(5.0, 12.35, ["G", "C", "D", "G"], 0.5)
sec("Olympic: jaunty shanty in G", 5.0, 12.35)
# 12.4 the warship: music stops; 14.7 shrug: a little whistled tune
t0, w = I.whistle([(15.95, 0.18, 79, 0.8), (16.15, 0.18, 76, 0.7), (16.35, 0.4, 72, 0.7)], r)
note(w, t0, 0.2, 0.7)
note(I.pluck(F(43), 0.35, r, dur=0.6), 16.75, -0.2)
sec("shrug whistle", 15.9, 16.9)
# 17.3-20.1 excited: snare roll into a fanfare, cymbal on "Titanic!"
for k in range(int(2.1 / 0.07)): note(I.snare(0.25 + 0.4 * k / 30, r, dur=0.2), 17.3 + k * 0.07, 0.15)
fanfare(19.5, [(0, 67, 0.25), (0.25, 71, 0.25), (0.5, 74, 0.9)])
note(I.cymbal(0.7, r, dur=2.2), 19.5, 0.2)
sec("excited roll + fanfare (Titanic!)", 17.3, 20.6)
# 20.5-24.6 night: deep pad, music-box tick, timpani heartbeat; stops at the ice
note(I.pad([F(38), F(45), F(48)], 4.2, 0.18, r, att=1.2, rel=0.3, warm=420), 20.5)
for k in range(8): note(I.musicbox(F([74, 77, 76, 72][k % 4]), 0.2, r, dur=0.9), 20.7 + k * 0.48, -0.2)
for k in range(5): note(I.timpani(F(38), 0.35 + 0.08 * k, r, dur=0.9), 21.0 + k * 0.72)
sec("night suspense (stops at the ice)", 20.5, 24.6)
# 25.9-35.1 scared / sad: D minor piano
note(I.pad([F(50), F(53), F(57)], 4.0, 0.14, r, att=0.6, rel=0.8, warm=700), 25.9)
sadpiano(29.9, 35.4, ["Dm", "Bb", "Gm", "A"], 0.4)
sec("lifeboat / she watches it sink (D minor)", 25.9, 35.4)
# 35.7-39.0 rescue ship: thin pad; dead silence on "Not a word"
note(I.pad([F(50), F(57), F(62)], 3.3, 0.1, r, att=0.6, rel=0.4, warm=900), 35.6)
sec("rescue ship (silence on 'Not a word')", 35.6, 39.0)
# 40.1-42.6 determined: stabs; 'No!' hit
for t in (40.15, 40.85, 41.67): note(I.brass(F(50), 0.18, 0.85, r, kind="stab"), t, 0.0); note(I.brass(F(57), 0.18, 0.75, r, kind="stab"), t, 0.15)
note(I.timpani(F(38), 0.9, r, dur=1.4), 41.67)
sec("angry stabs ('No!')", 40.1, 42.7)
# 43-48.3 WW1: march-ish snare + shanty in minor-ish (Em/Am)
shanty(43.0, 48.35, ["Em", "Am", "D", "Em"], 0.42, mel=True)
for k in range(int(5.2 / 0.51)): note(I.snare(0.3, r, dur=0.22), 43.0 + k * 0.51, 0.15)
sec("Britannic (minor shanty + snare)", 43.0, 48.35)
# 48.8 the mine: stop. 50.7-54.6 whisper: tiptoe pizzicato, a 'ding' on the toothbrush
for k in range(14): note(I.pluck(F([55, 59, 62, 59][k % 4] + (12 if k % 7 == 6 else 0)), 0.28, r, dur=0.25, bright=0.7), 50.75 + k * 0.23, 0.3 * (-1) ** k)
note(I.glock(F(84), 0.7, r, dur=1.6), 54.05, 0.0); note(I.glock(F(91), 0.45, r, dur=1.4), 54.12, 0.2)
sec("tiptoe pizzicato, toothbrush ding", 50.7, 55.0)
# 55-58.1 scared: rising tremolo pad + timpani; stops on the jump
note(I.pad([F(50), F(53), F(56)], 3.2, 0.16, r, att=0.4, rel=0.2, warm=900, trem=lambda tt: 0.75 + 0.25 * np.sin(2 * np.pi * 9.0 * tt)), 55.0)
for k in range(8): note(I.timpani(F(38 + k), 0.3 + 0.06 * k, r, dur=0.5), 55.1 + k * 0.38)
sec("propellers (rising, stops on the jump)", 55.0, 58.2)
# 58.9-61.6 sad, then one warm chord on 'survives'
note(I.pad([F(50), F(53), F(57)], 1.9, 0.12, r, att=0.4, rel=0.6, warm=700), 58.9)
note(I.pad([F(55), F(59), F(62), F(67)], 1.8, 0.18, r, att=0.15, rel=0.9, warm=1100), 60.86)
sec("hurt / survives (warm chord)", 58.9, 62.0)
# 62.2-68.7 happy: the shanty again; 69.0 fanfare + cymbal on 'Miss Unsinkable', final chord
shanty(62.15, 68.7, ["G", "C", "D", "G"], 0.5)
fanfare(69.65, [(0, 67, 0.2), (0.2, 71, 0.2), (0.4, 74, 0.2), (0.6, 79, 1.2)], 0.85)
note(I.cymbal(0.8, r, dur=2.4), 69.65, 0.2)
for m in (43, 55, 59, 62, 67): note(I.pluck(F(m), 0.4, r, dur=2.2, bright=0.4), 70.25, 0.1)
sec("happy shanty, fanfare finale", 62.15, 71.0)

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
def boom(dur=3.5, f0=48):
    n = ns(dur); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * (f0 - 12 * tt / dur) * tt) * np.exp(-tt / 0.9) + lp(colored(n, r, -0.8), 300) * np.exp(-tt / 1.1) * 1.4) * 1.1
def rumble(dur): n = ns(dur); return lp(colored(n, r, -1.0), 160) * (0.6 + 0.4 * smooth_noise(n, r, 1.5)) * 1.6
def horn(dur=1.6, f=82):
    n = ns(dur); tt = np.arange(n) / SR; env = np.minimum(1, tt / 0.12) * np.minimum(1, (dur - tt) / 0.3)
    x = sum(np.sign(np.sin(2 * np.pi * f * k * tt)) / k ** 1.6 for k in (1, 2, 3)) + 0.6 * sum(np.sin(2 * np.pi * f * 1.5 * k * tt) / k for k in (1, 2))
    return lp(x, 900) * env * 0.5
def gull():
    n = ns(0.5); tt = np.arange(n) / SR; fq = 1900 - 900 * tt / 0.5 + 120 * np.sin(2 * np.pi * 14 * tt)
    return np.sin(2 * np.pi * np.cumsum(fq) / SR) * np.exp(-((tt - 0.18) / 0.15) ** 2) * 0.35
def gulls(t0, t1, every=1.6):
    t = t0 + 0.3
    while t < t1 - 0.5: fx(gull(), t, float(r.uniform(-0.6, 0.6)), 0.35); fx(gull(), t + 0.22, float(r.uniform(-0.6, 0.6)), 0.25); t += every * float(r.uniform(0.7, 1.3))
def sea(t0, t1, g=0.6, name=None): bed(G.water_bed(t1 - t0 + 0.5, r, close=0.5), t0, t1, g, name=name)
def creak(t, dur=1.4, g=0.5): fx(G.creak(dur, r, 70, 110), t, 0.2, g)
def bonk():
    n = ns(0.35); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * (520 - 300 * tt) * tt) * np.exp(-tt / 0.08) + bp(colored(n, r, -0.3), 200, 1500) * np.exp(-tt / 0.02)) * 0.9
def churn(dur):
    n = ns(dur); tt = np.arange(n) / SR
    return lp(colored(n, r, -0.4), 900) * (0.6 + 0.4 * np.sin(2 * np.pi * 6 * tt) ** 2) * 1.2

WHIPS = [153, 372, 518, 616, 779, 1070, 1203, 1289, 1520, 1650, 1766, 1865, 1967, 2070]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
sea(0.0, 20.4, 0.55, "sea (day)"); bed(G.breeze(20.0, r, 0.5), 0.0, 20.4, 0.35)
gulls(5.2, 12.2); fx(horn(1.8, 78), 6.0, -0.3, 0.6, name="Olympic horn")
# 13.05 the ram
fx(boom(1.6, 55), 13.0, 0.0, 0.9); fx(G.timber_tear(r, 0.9), 13.02, 0.2, 0.7); fx(G.rattle(0.6, r, heavy=True), 13.1, -0.2, 0.6); fx(G.splash_big(r), 13.25, 0.3, 0.6, name="warship ram")
creak(14.2, 1.6, 0.4)
# 17.3-20 Titanic: horn on 'Titanic!'
fx(horn(2.0, 70), 19.45, -0.2, 0.75, name="Titanic horn")
# night: calm dark sea, creaks; 24.62 the ice
sea(20.5, 35.4, 0.45, "sea (night)")
fx(G.creak(1.2, r, 60, 90), 22.0, 0.3, 0.3)
fx(G.wood_crack(r), 24.6, 0.0, 0.8); fx(boom(2.2, 42), 24.62, 0.0, 0.8); fx(G.rattle(1.2, r, heavy=True), 24.7, 0.2, 0.5, name="iceberg scrape")
fx(G.creak(2.4, r, 50, 80), 25.2, -0.2, 0.45)
# lifeboat: oars and lapping; the baby lands softly
for t in (26.2, 27.4, 29.8): fx(G.whoosh(0.35, r, 0.3, 300, 1200), t, 0.2, 0.25)
fx(G.whoosh(0.3, r, 0.25, 600, 2400), 28.2, 0.0, 0.4); fx(G.push_thump(r), 28.6, 0.0, 0.35, name="baby lands in her arms")
# sinking: deep groans, rumble, bubbles
bed(rumble(5.2), 30.2, 35.4, 0.6, name="ship sinking rumble"); fx(G.creak(2.8, r, 40, 60), 31.0, -0.3, 0.5); fx(G.creak(2.0, r, 45, 70), 33.2, 0.3, 0.4)
bed(G.bubbles(3.0, r, 20), 32.2, 35.3, 0.3)
# rescue ship at dawn: gulls, footsteps in and out
sea(35.6, 39.7, 0.4); gulls(35.6, 39.0, 1.8)
for k in range(3): fx(G.stroll_step(r, 0.3), 35.65 + k * 0.33, 0.3, 0.45)
for k in range(5): fx(G.stroll_step(r, 0.3), 37.45 + k * 0.33, -0.2 - 0.12 * k, 0.4 - 0.05 * k)
cues.append("| sfx | woman's footsteps in / away | 35.65-38.8 s |")
# 40-48 back to sea; Britannic horn
sea(40.0, 48.7, 0.5); gulls(43.0, 48.0, 2.0); fx(horn(1.8, 74), 44.2, 0.3, 0.55, name="Britannic horn")
fx(G.push_thump(r), 41.67, 0.0, 0.6, name="'No!' thump")
# 48.8 the mine
fx(boom(3.6, 40), 48.78, 0.0, 1.0); fx(G.splash_big(r), 48.95, 0.2, 0.9); fx(G.rattle(1.0, r, heavy=True), 49.0, -0.3, 0.6, name="mine explosion")
fx(G.creak(1.6, r, 45, 70), 49.6, 0.2, 0.5)
# cabin: room tone, tiptoe steps, a drawer rattle, the toothbrush grab
bed(lp(colored(ns(4.4), r, -1.0), 400) * 0.15, 50.6, 54.95, 1.0, name="cabin room tone")
for k in range(4): fx(G.stroll_step(r, 0.2), 50.9 + k * 0.45, 0.2 * (-1) ** k, 0.25)
fx(G.rattle(0.5, r), 52.7, 0.3, 0.35); fx(G.clink(r, 2600, 0.06, 0.7), 53.95, 0.1, 0.4, name="grabs the toothbrush")
# propellers: churn and close water; the jump and the splash
bed(churn(3.6), 55.0, 58.8, 0.8, name="propeller churn"); sea(55.0, 61.7, 0.6)
fx(G.whoosh(0.45, r, 0.35, 500, 3500), 57.95, 0.2, 0.7, name="jump whoosh"); fx(G.splash_big(r), 58.62, 0.3, 0.7, name="splash")
fx(bonk(), 59.66, 0.0, 0.8, name="head bonk")
for k in range(5): fx(I.musicbox(F([86, 83, 88, 84, 86][k]), 0.25, r, dur=0.6), 59.8 + k * 0.18, 0.4 * (-1) ** k)
cues.append("| sfx | cartoon stars twinkle | 59.8-60.6 s |")
# 62-71 years at sea: gulls, breeze; the cheer at the end
sea(62.0, 71.0, 0.5); bed(G.breeze(9.0, r, 0.5), 62.0, 71.0, 0.3); gulls(62.2, 68.5, 1.7)
for k in range(5): fx(G.hurrah(r, 1.0 + 0.12 * k, 1.0), 69.7 + 0.12 * k, -0.4 + 0.2 * k, 0.25)
bed(G.applause(1.6, r, people=16), 69.8, 71.0, 0.45, fade=0.4, name="cheer + applause")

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
save("mix.wav", mix); save("stems/music.wav", mus); save("stems/sfx.wav", sfx); save("stems/voice.wav", voice)
open("cues.md", "w").write("# Cue sheet\n\n| layer | cue | time |\n|---|---|---|\n" + "\n".join(cues) + "\n")
print("mix", round(integrated(mix), 1), "LUFS; voice", round(integrated(voice), 1), "music", round(integrated(mus), 1), "sfx", round(integrated(sfx), 1), "len", mix.shape[1] / SR)
