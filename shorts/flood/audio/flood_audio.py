# Sound for "The Great Molasses Flood" (the user's corrected script): the ragtime score from The Sweetest Disaster
# re-cut to the new timeline: chase on the hook and the wave, a tense pad for the flashback, near silence for the
# dead, court stabs, the rag for the title and a warm final chord. Output: mix.wav, stems/, cues.md.
# Run: python3 -I flood_audio.py (from this folder)
import sys, os, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, lp, hp, bp, colored, smooth_noise, integrated, norm_to, read_wav, make_ir, convolve_st
import sfx_gen as G
import instruments as I

FPS, TOTAL = 30, 2085
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
cues = []
r = rng(1915)

# ---------------------------------------------------------------- music
mus = np.zeros((2, N))
def note(x, t, p=0.0, g=1.0): place(mus, pan(x, p) if x.ndim == 1 else x, t, g)
def sec(name, a, b): cues.append(f"| music | {name} | {a:.2f}-{b:.2f} s |")
B = 60 / 112  # ragtime two-step
CH = {"C": [48, 52, 55, 60], "G7": [43, 47, 50, 53], "F": [41, 45, 48, 53], "A7": [45, 49, 52, 55], "Dm": [50, 53, 57, 62], "D7": [50, 54, 57, 60]}
MEL = [72, 76, 79, 76, 77, 76, 74, 72, 71, 74, 77, 74, 76, 74, 72, None]
def rag(t0, t1, seq, vel=0.5, mel=True, base=0):
    t, k = t0, 0
    while t < t1 - 0.05:
        c = CH[seq[(k // 4) % len(seq)]]
        if k % 2 == 0: note(I.brass(F(c[0] - 12 + base), B * 0.9, vel * 0.8, r, kind="tuba"), t, -0.1)  # oom
        else: [note(I.pluck(F(m + base), vel * 0.5, r, dur=0.35, bright=0.55), t, 0.15) for m in c[1:]]  # pah
        if mel and MEL[k % 16] is not None: note(I.pluck(F(MEL[k % 16] + base), vel * 0.75, r, dur=0.5, bright=0.6), t + (B * 0.5 if k % 4 == 3 else 0), 0.3)
        if k % 2 == 1: note(G.clink(r, 1400, 0.03, 0.6), t + B * 0.5, -0.3, 0.12)  # woodblock-ish tick
        k += 1; t += B
def chase(t0, t1, vel=0.7):
    t, k = t0, 0
    while t < t1 - 0.05:
        note(I.pluck(F([45, 52, 48, 52][k % 4]), vel, r, dur=0.3, bright=0.3), t, -0.1)
        if k % 4 == 0: note(I.timpani(F(33), 0.6, r, dur=0.7), t, 0)
        k += 1; t += B / 2
def pop_snd():
    n = ns(0.15); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * (900 - 2000 * tt) * tt) * np.exp(-tt / 0.03) + hp(colored(n, r, 0), 800) * np.exp(-tt / 0.01)) * 0.8
# 0-4.97 hook: the chase under the roar
chase(0.0, 4.9, 0.75)
sec("hook chase (A minor)", 0, 4.9)
# 4.97-8.33 the newsboy: a bright bar of rag
rag(5.05, 8.2, ["C", "G7"], 0.5)
sec("newsboy rag", 5.05, 8.2)
# 8.33-12.62 the tank: a rising tremolo, then stop dead for the burst
for k in range(20): note(I.vibes(F(57 + k // 2), 0.2 + 0.02 * k, r, dur=0.35), 8.4 + k * 0.21, 0.2 * (-1) ** k)
note(I.timpani(F(33), 0.9, r, dur=1.6), 12.62); note(I.brass(F(33), 0.8, 0.9, r, kind="tuba"), 12.62)
sec("rising tremolo; hit on the burst", 8.4, 13.4)
# 13-33.2 the wave: chase, louder on the bridge
chase(13.0, 33.1, 0.72)
note(I.timpani(F(31), 0.9, r, dur=1.4), 27.93); note(I.timpani(F(29), 1.0, r, dur=1.6), 29.83)
sec("the wave chase; hits on the shed and the bridge", 13.0, 33.2)
# 33.2-40.5 the flashback: a tense low pad, a sting on 'strangest part', the groan
note(I.brass(F(40), 0.6, 0.7, r, kind="tuba"), 33.13); note(I.vibes(F(76), 0.4, r, dur=1.5), 33.3, 0.2)
note(I.pad([F(38), F(44), F(50)], 7.2, 0.17, r, att=0.8, rel=1.0, warm=500), 33.4)
for k, m in enumerate([62, 63, 62, 61]): note(I.vibes(F(m), 0.22, r, dur=1.3, trem_depth=0.15), 34.4 + k * 1.5, 0.3)
sec("flashback: tense pad, sting", 33.13, 40.5)
# 40.5-44.8 the cover-up: a sly little rag phrase; a stab on the reveal
rag(40.6, 43.2, ["C", "G7"], 0.38)
note(I.brass(F(41), 0.5, 0.7, r, kind="tuba"), 43.3); [note(I.pluck(F(m), 0.45, r, dur=0.8, bright=0.4), 43.3, 0.2) for m in (53, 56, 60)]
sec("sly rag; stab on the brown tank", 40.6, 44.8)
# 44.8-49.8 the dead: almost silence, one low bell per number
note(I.pad([F(38), F(45), F(50)], 5.0, 0.1, r, att=1.0, rel=1.2, warm=500), 44.9)
note(I.musicbox(F(62), 0.3, r, dur=2.0), 45.49, -0.2); note(I.musicbox(F(57), 0.28, r, dur=2.0), 48.03, 0.2)
sec("near silence; bells on 21 and 150", 44.9, 49.8)
# 49.8-51.5 the question: a suspended hit
note(I.vibes(F(66), 0.4, r, dur=1.4), 50.03, 0.0); note(I.timpani(F(38), 0.6, r, dur=1.0), 50.03)
# 51.5-58.2 the court: low pad, two tuba stabs with the gavel
note(I.pad([F(41), F(48), F(53)], 6.6, 0.13, r, att=0.8, rel=1.0, warm=600), 51.5)
note(I.brass(F(41), 0.45, 0.7, r, kind="tuba"), 52.95); note(I.brass(F(40), 0.5, 0.7, r, kind="tuba"), 57.3)
sec("court pad; stabs on the gavel", 51.5, 58.2)
# 58.2-69.5 the title and the ending: the rag, then a warm final chord
rag(58.3, 68.2, ["C", "F", "G7", "C", "Dm", "G7", "C", "C"], 0.42)
note(I.pluck(F(48), 0.6, r, dur=1.6, bright=0.2), 68.4); [note(I.pluck(F(m), 0.4, r, dur=1.4, bright=0.5), 68.4, 0.2) for m in (64, 67, 72)]
sec("title rag; final chord 68.4", 58.3, 69.5)

# ---------------------------------------------------------------- SFX
sfx = np.zeros((2, N))
def fx(x, t, p=0.0, g=1.0, name=None):
    place(sfx, pan(x, p) if x.ndim == 1 else x, t, g)
    if name: cues.append(f"| sfx | {name} | {t:.2f} s |")
def bed(x, t0, t1, g=1.0, fade=0.4, name=None):
    x = x if x.ndim == 2 else pan(x, 0.0)
    n = min(x.shape[1], ns(t1 - t0)); y = x[:, :n].copy(); k = ns(fade)
    y[:, :k] *= np.linspace(0, 1, k)[None]; y[:, -k:] *= np.linspace(1, 0, k)[None]
    place(sfx, y, t0, g)
    if name: cues.append(f"| sfx | {name} | {t0:.2f}-{t1:.2f} s |")
def drip(): n = ns(0.12); tt = np.arange(n) / SR; f0 = r.uniform(700, 1100); return np.sin(2 * np.pi * (f0 + 1800 * tt) * tt) * np.exp(-tt / 0.03) * 0.6
def roar(dur): n = ns(dur); return lp(colored(n, r, -0.8), 900) * (0.7 + 0.3 * smooth_noise(n, r, 4)) * 1.2
def boom(): n = ns(2.2); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * (55 - 15 * tt) * tt) * np.exp(-tt / 0.5) + lp(colored(n, r, -0.5), 400) * np.exp(-tt / 0.35)) * 1.2
def squelch(): n = ns(0.35); tt = np.arange(n) / SR; return bp(colored(n, r, 0), 200, 1200) * np.exp(-tt / 0.08) * np.sin(2 * np.pi * 9 * tt) ** 2 * 1.5
def swish(): return G.whoosh(0.35, r, 0.3, 600, 3000)
def sniff(): n = ns(0.4); tt = np.arange(n) / SR; return hp(colored(n, r, 0), 1500) * (np.sin(np.pi * tt / 0.4) ** 2) * 0.5
def gavel(): return G.hammer_hit(r, 1.0)
WHIPS = [149, 250, 440, 690, 775, 1000, 1215, 1345, 1495, 1545, 1745, 1935]
for f in WHIPS: fx(G.whoosh(0.32, r, 0.45, 400, 3200), f / FPS - 0.12, 0.0, 0.7)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
# hook: the roar behind the runners, panicked steps, label pops
bed(roar(5.2), 0.0, 5.0, 0.8, name="wave roar (hook)")
for k in range(11): fx(G.stroll_step(r, 0.6), 0.1 + k * 0.42, 0.2 * (-1) ** k, 0.5)
for t in (0.15, 1.31, 4.0): fx(pop_snd(), t, 0.0, 0.35)
# the newsboy: street, paper rustle
bed(G.breeze(3.4, r, 0.5) + G.bird_chirps(3.4, r, 0.3), 4.97, 8.33, 0.4, name="street")
fx(G.whoosh(0.3, r, 0.3, 2000, 7000), 5.0, 0.2, 0.4, name="paper rustle")
for t in (4.99, 6.83): fx(pop_snd(), t, 0.0, 0.35)
# the tank: groaning, rivets, the boom
bed(G.breeze(4.3, r, 0.5), 8.33, 12.6, 0.4)
fx(G.chain_groan(1.8, r, 0.2, 0.7), 10.6, -0.2, 0.6, name="tank groans")
fx(pop_snd(), 10.44, 0.0, 0.3)
for k in range(6): fx(G.bolt_snap(r), 12.02 + k * 0.1, 0.3 * (-1) ** k, 0.6)
fx(boom(), 12.62, 0.0, 1.0, name="tank bursts")
fx(pop_snd(), 13.46, 0.0, 0.3)
# the wave: roar, panicked steps, screams, the shed, the bridge
bed(roar(20.8), 12.7, 33.3, 1.0, name="wave roar")
for k in range(20): fx(G.stroll_step(r, 0.6), 14.8 + k * 0.4, 0.2 * (-1) ** k, 0.35)
for t in (18.3, 20.15, 20.83): fx(pop_snd(), t, 0.0, 0.3)
fx(G.whoa(r), 23.6, -0.2, 0.45, name="caught off guard"); fx(G.whoa(r), 24.2, 0.3, 0.4)
fx(G.timber_tear(r, 0.9), 27.93, -0.3, 0.9, name="shed crunch"); fx(G.wood_crack(r), 28.1, -0.2, 0.7)
fx(G.chain_groan(1.6, r, 0.4, 1.0), 29.75, 0.2, 0.9, name="girders bend")
# the flashback: drips, the groan
bed(G.breeze(7.2, r, 0.3, bright=700), 33.3, 40.5, 0.35, name="quiet street")
for k in range(10): fx(drip(), 33.5 + k * 0.5, 0.2, 0.7)
cues.append("| sfx | drips | 33.5-38.0 s |")
fx(pop_snd(), 35.07, 0.0, 0.3); fx(pop_snd(), 37.97, 0.0, 0.3)
fx(G.chain_groan(1.8, r, 0.3, 0.9), 39.3, 0.0, 0.8, name="GROAN"); fx(G.creak(1.2, r), 39.6, 0.2, 0.5)
# the cover-up: brush strokes
for k in range(6): fx(swish(), 41.95 + k * 0.28, 0.1, 0.45)
cues.append("| sfx | brush strokes | 41.95-43.4 s |")
fx(pop_snd(), 40.66, 0.0, 0.3); fx(pop_snd(), 43.3, 0.0, 0.35)
# the dead: cold night wind, slow squelches
bed(G.breeze(5.0, r, 0.4, bright=600), 44.83, 49.8, 0.5, name="cold wind")
for k, t in enumerate([45.9, 47.2, 48.6]): fx(squelch(), t, 0.3 * (-1) ** k, 0.5)
# the question, the court
fx(pop_snd(), 50.03, 0.0, 0.35)
bed(lp(colored(ns(6.7), r, -1.0), 300) * 0.1, 51.5, 58.2, 0.6, name="court room tone")
fx(pop_snd(), 51.17, 0.0, 0.3)
fx(gavel(), 52.95, 0.2, 0.9, name="gavel"); fx(G.hammer_hit(r, 0.8), 53.02, 0.0, 0.6, name="RESPONSIBLE stamp")
for t in (54.79, 56.27): fx(pop_snd(), t, 0.0, 0.3)
fx(gavel(), 57.3, 0.2, 0.9)
# the title, the ending
bed(G.breeze(6.3, r, 0.6) + G.bird_chirps(6.3, r, 0.3), 58.2, 64.5, 0.4, name="aerial wind")
fx(pop_snd(), 58.41, 0.0, 0.35); fx(pop_snd(), 60.74, 0.0, 0.3)
bed(G.bird_chirps(5.0, r, 0.6), 64.5, 69.5, 0.5, name="summer birds"); fx(sniff(), 65.2, 0.0, 0.8, name="sniff"); fx(sniff(), 66.0, 0.0, 0.7)
fx(pop_snd(), 64.2, 0.0, 0.3)

# ---------------------------------------------------------------- mix
v, sr = read_wav("../voice/voice48.wav")
assert sr == SR, sr
v = v if v.ndim == 1 else v.mean(0)
voice = np.zeros((2, N)); place(voice, pan(v, 0.0), 0.0)
voice = norm_to(voice, -16.0, "integrated")
mus = norm_to(mus, -20.0, "integrated")                 # ~6 dB under the voice after ducking (ricks-clips-style)
sfx = norm_to(sfx, -24.0, "integrated")
env = np.abs(voice[0]); k = ns(0.08); env = np.convolve(env, np.ones(k) / k, "same")
mus *= dbg(-3.0 * np.clip(env / (env.max() * 0.15), 0, 1))
ir = make_ir(1.0, 7)
mus = 0.85 * mus + 0.15 * convolve_st(mus, ir)[:, :N]
mix = voice + mus + sfx
tail = np.ones(N); a = ns(68.9); tail[a:] = np.linspace(1, 0, N - a) ** 1.5
mix = norm_to(mix * tail[None], -14.0, "integrated")
A = np.abs(mix); mix = np.sign(mix) * np.where(A > 0.6, 0.6 + 0.35 * np.tanh((A - 0.6) / 0.35), A)  # soft limiter for the boom
def save(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1).T * 32767).astype(np.int16).tobytes())
save("mix.wav", mix); save("stems/music.wav", mus); save("stems/sfx.wav", sfx); save("stems/voice.wav", voice)
open("cues.md", "w").write("# Cue sheet\n\n| layer | cue | time |\n|---|---|---|\n" + "\n".join(cues) + "\n")
print("mix", round(integrated(mix), 1), "LUFS; voice", round(integrated(voice), 1), "music", round(integrated(mus), 1), "sfx", round(integrated(sfx), 1), "len", mix.shape[1] / SR)
