# Sound for "The Man Who Wore a Rock". One walking tune (my own) at 112.5 beats a minute, so every step of his lands on the beat and the whole village bounces
# to it. The rock is the bass: when he walks without one, the bass and the drum are gone and the tune plays wrong notes; when the rock lands, they are back.
# One real sound for every visible action. The sound makers and the mix come from the Booth film (../../booth/audio), the fiddle from the Merlin film.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); BOOTH = os.path.join(HERE, "../../booth/audio"); sys.path.insert(0, BOOTH); os.chdir(HERE)
src = open(os.path.join(BOOTH, "booth_audio.py")).read()
exec(src[: src.index("# one calm plucked bed, darker")].replace("FPS, TOTAL = 30, 1972", "FPS, TOTAL = 30, 1935").replace("studio/src/videos/booth/story.ts", "studio/src/videos/ellerton/story.ts").replace("len(SHOT_A) == 38", "len(SHOT_A) == 47").replace("rng(1901)", "rng(1702)"))
from dsp import peq
_m = open(os.path.join(HERE, "../../merlin/audio/merlin_audio.py")).read(); exec(_m[_m.index("def fiddle("): _m.index("JIG = [")])

# ---------------------------------------------------------------- the tune: 8 bars, two notes a beat (0 = the last note goes on)
MEL = [79, 0, 79, 81, 83, 0, 79, 0, 81, 0, 78, 0, 74, 0, 0, 74, 79, 0, 79, 81, 83, 0, 86, 0, 84, 83, 81, 0, 79, 0, 0, 0,
       88, 0, 86, 84, 83, 0, 79, 0, 84, 0, 83, 81, 78, 0, 74, 0, 79, 78, 79, 81, 83, 84, 86, 0, 83, 0, 81, 78, 79, 0, 0, 0]
HAR = ["G", "G", "D", "D", "G", "G", "C", "G", "C", "G", "Am", "D", "G", "G", "D", "G"]
CG = {"G": [43, 55, 59, 62], "D": [38, 54, 57, 62], "C": [36, 52, 55, 60], "Am": [45, 52, 57, 60]}
E8 = 8 / FPS  # half a beat
def tabor(v=0.6):
    n = ns(0.24); u = np.arange(n) / SR; return (np.sin(2 * np.pi * (78 * u + 6 * np.exp(-u / 0.02))) * np.exp(-u / 0.07) * 1.1 + bp(colored(n, r, 0.0), 300, 2400) * np.exp(-u / 0.018) * 0.5) * v
def tune(a, b, lead="fife", v=0.5, bass=0.6, chord=0.24, drum=0.5, clap=0.0, tr=0, tr2=0, wrong=False, tuba=False, off=0):
    """the walking tune from frame a to frame b, always on the beat of the film"""
    leads = lead.split("+"); wn = []
    for e in range(int(np.ceil(a / 8)), int(np.ceil(b / 8))):
        t, s = e * E8, (e + off) % 64; m = MEL[s]; k = 1
        while k < 4 and MEL[(s + k) % 64] == 0: k += 1
        d = min(k * E8 * 0.92, max(0.08, at(b) - t)); mm = m + tr + tr2 + (int(r.integers(-1, 2)) if wrong else 0); c = [q + tr for q in CG[HAR[s // 4]]]
        if m:
            for L in leads:
                if L == "fife": note(I.fife(F(mm), d, v * 0.42, r), t, 0.12)
                elif L == "fiddle": note(fiddle(F(mm - 12), d, v * 0.95), t, -0.15)
                elif L == "glock": note(I.glock(F(mm), v * 0.55, r, dur=0.9), t, 0.2)
                elif L == "box": note(I.musicbox(F(mm), v * 0.8, r), t, 0.1)
                elif L == "harp": note(I.pluck(F(mm - 12), v, r, dur=min(0.7, d + 0.2), bright=0.95, pos=0.08) + 0.5 * I.pluck(F(mm), v, r, dur=min(0.7, d + 0.2), bright=0.95, pos=0.08), t, 0.0)
                elif L == "horn": note(I.brass(F(mm - 12), d, v * 0.7, r, kind="horn"), t, 0.1)
                elif L == "pluck": note(I.pluck(F(mm - 12), v * 0.95, r, dur=0.4, bright=0.6), t, 0.1)
                elif L == "lips": wn.append((t, d, mm, v * 0.5))
        if bass and s % 2 == 0:
            q = c[0] if s % 4 == 0 else c[0] + (7 if c[0] < 43 else -5); note(I.pluck(F(q), bass, r, dur=0.55, bright=0.35), t, -0.12)
            if tuba: note(I.brass(F(q), E8 * 1.1, bass * 0.75, r, kind="tuba"), t, -0.05)
        if chord and s % 2: note(sum(I.pluck(F(q), chord, r, dur=0.22, bright=0.7) for q in c[1:]), t, 0.25)
        if drum:
            if s % 2 == 0: note(tabor(drum * (1.0 if s % 4 == 0 else 0.75)), t, 0.0)
            else: note(I.snare(drum * 0.16, r, dur=0.09, tune=1.1, snappy=0.4), t, 0.1)
        if clap and s % 4 == 2: note(clap_snd() * clap, t, -0.3); note(clap_snd() * clap * 0.8, t + 0.012, 0.35)
    if wn: t0, y = I.whistle(wn, r); note(y, max(0, t0), 0.0)
def hitm(f, ms=(43, 55, 59, 62, 67), v=0.6, cym=0.0): [note(I.brass(F(m), 0.5, v * 0.7, r, kind="stab"), at(f), 0.1 * (m % 3 - 1)) for m in ms]; note(I.timpani(F(43), v, r, dur=1.4), at(f)); cym and note(I.cymbal(cym, r), at(f), 0.2)
def rollm(a, b, v0=0.1, v1=0.5): [note(I.snare(x, r, dur=0.14, tune=1.0, snappy=0.7), q, 0.0) for q, x in I.snare_roll(at(a), at(b), v0, v1, r)]
def tada(f, v=0.45, tr=0): [note(I.brass(F(m + tr), 0.16 if k < 3 else 0.8, v, r, kind="horn"), at(f) + 0.1 * k, 0.1) for k, m in enumerate((55, 59, 62, 67))]

tune(0, 104, "fife+fiddle", 0.62, 0.7, 0.24, 0.7); tune(120, 166, "pluck", 0.5, 0.5, 0.2, 0.5, off=8); tune(168, 286, "fiddle", 0.56, 0.62, 0.24, 0.5, off=8); tada(247, 0.3)
tune(288, 364, "pluck", 0.5, 0.5, 0.0, 0.3, tr=-2, off=8); note(I.glock(F(79), 0.4, r), at(388)); note(I.glock(F(86), 0.4, r), at(394))
for k, f in enumerate(range(400, 462, 16)): note(I.brass(F((43, 38, 43, 38)[k]), 0.24, 0.42, r, kind="tuba"), at(f)); note(I.pluck(F(62), 0.2, r, dur=0.2), at(f + 8), 0.2)
wah(at(434), 55, 0.26); tune(464, 534, "harp", 0.5, 0.45, 0.14, 0.0); tada(537, 0.45); rollm(552, 574, 0.1, 0.35); tune(576, 620, "fife", 0.6, 0.6, 0.22, 0.6, clap=0.0); rollm(576, 616, 0.12, 0.2)
tune(624, 666, "horn+harp", 0.46, 0.6, 0.2, 0.35, tuba=True, off=16); tune(667, 702, "", 0.0, 0.7, 0.0, 0.7); tune(704, 770, "lips", 0.6, 0.5, 0.2, 0.25); note(sum(I.glock(F(m), 0.35, r) for m in (79, 83, 86)), at(786)); tune(808, 832, "pluck", 0.45, 0.4, 0.0, 0.0, tr=-2)
swell(at(832), 2.0, (55, 59, 62, 67, 71), 0.3, 1600); [note(I.glock(F(m), 0.32, r), at(836 + 4 * k), -0.3 + 0.1 * k) for k, m in enumerate((67, 71, 74, 79, 83, 86, 91, 86, 83, 79))]; rollm(892, 916, 0.06, 0.5); hitm(917, v=0.8, cym=0.5)
tune(928, 960, "fiddle+fife", 0.6, 0.7, 0.24, 0.65); tune(960, 996, "fiddle", 0.55, 0.75, 0.2, 0.75, tr=2, tuba=True); tune(996, 1032, "fiddle", 0.4, 0.4, 0.0, 0.25, tr=-3, tr2=-12); tune(1032, 1062, "horn", 0.5, 0.55, 0.2, 0.4); hitm(1062, (43, 55, 62), 0.55); note(sum(I.glock(F(m), 0.3, r) for m in (79, 83, 86)), at(1078))
for k, a in enumerate((1088, 1104, 1120, 1136, 1152, 1172)): tune(a, (1104, 1120, 1136, 1152, 1172, 1190)[k], "fife+fiddle" if k > 1 else "fiddle", 0.48 + 0.04 * k, 0.6, 0.24, 0.5 + 0.05 * k, clap=0.3 + 0.05 * k, tr=k, tuba=k > 2)
swell(at(1190), 1.9, (55, 62, 67, 74), 0.2); [note(I.pluck(F(m), 0.4, r, dur=0.4), at(f)) for f, m in ((1200, 67), (1208, 71), (1216, 74), (1224, 79), (1232, 83))]; note(I.glock(F(98), 0.6, r), at(1243)); tada(1246, 0.55); tune(1264, 1312, "glock", 0.5, 0.4, 0.18, 0.0)
tune(1312, 1334, "fife", 0.5, 0.5, 0.2, 0.5); rollm(1330, 1336, 0.2, 0.4); [hitm(f, (43 + 2 * k, 55 + 2 * k, 62 + 2 * k), 0.5 + 0.1 * k, 0.4 if k == 2 else 0) for k, f in enumerate((1336, 1344, 1352))]; tada(1354, 0.5)
[note(I.timpani(F(43), 0.35 + 0.05 * k, r, dur=1.0), at(f)) for k, f in enumerate((1376, 1392))]; swell(at(1374), 1.1, (43, 50, 55), 0.25); rollm(1386, 1401, 0.06, 0.45); hitm(1401, v=0.9, cym=0.7); tune(1401, 1446, "horn+fiddle+fife", 0.62, 0.8, 0.26, 0.8, clap=0.3, tuba=True, off=16)
[note(I.brass(F(m), 0.3, 0.5, r, kind="tuba"), at(f)) for f, m in ((1448, 43), (1456, 42), (1464, 41), (1471, 38))]; note(I.timpani(F(38), 0.7, r), at(1471)); tune(1488, 1530, "box", 0.42, 0.25, 0.0, 0.0)
tune(1564, 1640, "fife", 0.5, 0.0, 0.0, 0.0, wrong=True, tr2=5); hitm(1663, v=0.8, cym=0.4); tune(1664, 1717, "fife+fiddle", 0.64, 0.8, 0.26, 0.75, clap=0.3, tuba=True)
tune(1720, 1766, "pluck", 0.5, 0.5, 0.0, 0.3, tr=-2, off=8); tune(1768, 1800, "pluck", 0.4, 0.35, 0.0, 0.0, tr=-2); [note(I.pluck(F(m), 0.3, r, dur=0.6), at(f)) for f, m in ((1808, 50), (1816, 49), (1824, 50))]
hitm(1876, v=0.6, cym=0.6); tune(1880, 1921, "horn+fiddle+fife", 0.66, 0.85, 0.28, 0.85, clap=0.4, tuba=True, off=21); hitm(1920, (31, 43, 55, 59, 62, 67, 79), 0.9, 0.7)
cues.append("| music | one walking tune, 112.5 beats a minute, a step on every beat; no bass while he has no rock; silent before the last line | 0.00-64.50 s |")

# ---------------------------------------------------------------- sound effects
def step(f, g=0.6, heavy=0.0): fx(G.boot(r, 0.8), at(f), 0.0, g); heavy and fx(lp(thud(), 300), at(f), 0.0, heavy)
def steps(a, b, g=0.6, heavy=0.0, every=16, name=None): L = [f for f in range(int(np.ceil(a / every)) * every, b, every)]; [step(f, g, heavy) for f in L]; name and L and cues.append(f"| sfx | {name} | {at(L[0]):.2f}-{at(L[-1]):.2f} s |")
def patter(a, b, every=3.2, g=0.5, name=None): [fx(G.stroll_step(r, 0.6), at(f), 0.0, g) for f in np.arange(a, b, every)]; name and cues.append(f"| sfx | {name} | {at(a):.2f} s |")
def stone(f, g=1.0, name=None): brk(at(f), g); fx(thud(), at(f), 0.0, g); name and cues.append(f"| sfx | {name} | {at(f):.2f} s |")
def boomr(f, g=1.0, name=None): fx(boom_snd(1.1), at(f), 0.0, 0.8 * g); stone(f, g, name)
def oohs(f, n=4, g=0.35): [fx(G.whoa(r), at(f + 2.2 * k), -0.5 + 0.3 * k, g) for k in range(n)]
def yay(f, n=5, g=0.4): [fx(G.hurrah(r, float(r.uniform(120, 260)), float(r.uniform(0.95, 1.2)), k % 2 == 0), at(f + 2 * k), -0.6 + 0.3 * k, g) for k in range(n)]
def why(f, n=6, g=0.5, d=0.5):
    for k in range(n): n1 = ns(d); u = np.arange(n1) / SR; b = (105, 128, 165, 200, 235, 290)[k % 6]; fx(G.vox(b * np.interp(u, (0, d * 0.35, d), (1.0, 1.12, 1.6)), G.vowel_track(n1, [(0, "u"), (0.09, "a"), (d * 0.6, "a"), (d, "i")]), np.clip(u / 0.05, 0, 1) * np.clip((d - u) / 0.1, 0, 1), r, 1.0 + 0.03 * k, tilt=1.0, breath=0.2), at(f) + 0.015 * k, -0.6 + 0.24 * k, g)
def tweet(f, g=0.5, p=0.2): [fx(chirp(), at(f + 3 * k), p, g) for k in range(3)]
def baa(f, g=0.5, p=0.3, f0=300.0): fx(bleat(0.6, f0), at(f), p, g)
def wingsb(a, b, g=0.35): flaps(at(a), at(b), 0.09, g)
def gust(a, b, g=0.8, name=None): howl_wind(at(a), at(b), g, name=name); bed(G.breeze(at(b) - at(a) + 0.2, r, 1.0, 0.4, 1600), at(a), at(b), g * 0.8)

field(at(0), at(95), 0.35); fx(boom_snd(0.8), at(0), 0.0, 0.7, name="the first step shakes the road"); steps(0, 95, 0.7, 0.9, name="his steps, with the rock on top"); fx(scrape(0.25), at(65), -0.5, 0.6, name="the boy's stone slips"); fx(G.oof(r), at(69), -0.5, 0.35); fx(clack(), at(80), -0.5, 0.7); baa(20, 0.6, -0.5); oohs(22, 1, 0.4); [fx(G.creak(0.3, r, 70, 120), at(f), 0.0, 0.35) for f in (6, 38, 70)]; [tweet(f, 0.5) for f in (58, 70, 82)]; cues.append("| sfx | the robin sings on the rock | 1.93-3.00 s |"); baa(66, 0.45, 0.5, 340)
fx(G.oof(r), at(101), 0.0, 0.6); boomr(107, 1.3, "he drops the rock"); yay(113, 5, 0.42); bed(G.applause(0.7, r, 14), at(113), at(132), 0.5); fx(clap_snd(), at(113), 0.0, 0.6); fx(clap_snd(), at(119), 0.0, 0.6); patter(124, 142, 2.6, 0.7, "off again"); oohs(134, 3, 0.3); patter(146, 161, 2.4, 0.8); fx(scrape(0.3), at(158), 0.0, 0.6); stone(160, 0.7); oohs(150, 5, 0.5)
field(at(168), at(288), 0.4); steps(168, 230, 0.4, 0.3); [fx(honk(0.25, f0), at(f), p, 0.45) for f, f0, p in ((180, 300, -0.4), (196, 270, 0.0), (212, 320, 0.3))]; fx(bong(), at(172), -0.2, 0.45, name="church bell"); fx(bong(), at(204), -0.2, 0.4); fx(bark(), at(200), 0.4, 0.35); fx(giggle(4, 640), at(186), 0.5, 0.35); [fx(G.creak(0.2, r, 200, 300), at(f), 0.4, 0.25) for f in (190, 206, 222)]
fx(G.oof(r, "ugh"), at(243), 0.0, 0.6, name="he lifts his hat, and the rock"); fx(G.creak(0.4, r, 80, 140), at(245), 0.0, 0.5); wingsb(246, 272, 0.35); tweet(256, 0.45); oohs(250, 2, 0.35); yay(252, 2, 0.3); boomr(275, 0.9, "back on his head"); fx(squeak(0.2, 520), at(276), 0.0, 0.5); fx(giggle(3), at(282), 0.4, 0.4)
field(at(288), at(368), 0.25); steps(288, 368, 0.55, 0.5); murmur(at(288), at(368), 0.5, 6); [fx(bark(560), at(f), 0.2, 0.4) for f in (298, 322)]; cues.append("| sfx | everybody talks at once | 9.60-12.27 s |"); why(372, 6, 0.6, 0.5); cues.append("| sfx | why? | 12.40 s |")
bed(G.crickets(2.0, r), at(402), at(462), 0.5); clock(at(402), at(428), 0.7); [fx(stamp(), at(f), -0.3, 0.7) for f in (417, 425)]; oohs(430, 2, 0.4); baa(438, 0.7, 0.0, 250); fx(G.creak(0.5, r), at(406), 0.0, 0.3); fx(clap_snd(), at(450), -0.3, 0.5); fx(squeak(0.3, 760), at(454), -0.4, 0.2)
room_tone(at(462), at(574), 0.4); [fx(quill(0.18), at(f), -0.1, 1.7) for f in range(463, 498, 5)]; cues.append("| sfx | the quill: a long list | 15.43-16.60 s |"); bed(rustle(1.0), at(466), at(498), 0.6); murmur(at(464), at(498), 0.3, 2); fx(tap(), at(503), -0.4, 1.0, name="the cane taps LONDON"); fx(tap(), at(511), -0.4, 0.8); fx(ding(1900), at(518), 0.0, 0.4); oohs(523, 2, 0.35); fx(clap_snd(), at(526), 0.1, 0.4)
fx(pop_snd(), at(535), 0.0, 1.0, name="there he is"); fx(paper(0.25), at(538), 0.2, 0.9); fx(stamp(), at(541), 0.0, 0.8); patter(552, 572, 2.2, 0.8, "gone"); fx(G.whoosh(0.4, r, 0.5, 400, 2600), at(554), 0.4, 0.5); bed(rustle(0.7), at(536), at(553), 0.8); fx(G.flag_flutter(0.6, r), at(553), 0.0, 1.0, name="the list flies after him"); bed(G.applause(0.5, r, 4), at(559), at(574), 0.4)
[fx(tick(k % 2 == 0), at(576 + 2.35 * k), 0.0, 0.7) for k in range(16)]; cues.append("| sfx | tiny steps across the map | 19.20-20.40 s |"); [tweet(f, 0.35, 0.4) for f in (584, 602)]; [baa(f, 0.3, p, 420) for f, p in ((586, 0.3), (598, -0.3), (607, 0.3))]; fx(ding(2300), at(613), 0.0, 0.7, name="London"); fx(pop_snd(), at(614), 0.2, 0.6)
street(at(621), at(667), 0.5); [fx(bong(), at(f), 0.0, 0.5) for f in (622, 650)]; cues.append("| sfx | the bells of St Paul's | 20.73-21.67 s |"); hooves(at(624), at(664), 2.4, 0.35, 0.5); fx(crate_thump(), at(635), 0.1, 0.4); fx(crate_thump(), at(640), 0.0, 0.5); fx(paper(0.2), at(632), 0.2, 0.6); oohs(638, 2, 0.35); [fx(G.stroll_step(r, 0.9), at(f), 0.0, 0.8) for f in range(642, 667, 10)]; fx(giggle(3, 460), at(640), 0.5, 0.3)
field(at(667), at(702), 0.35)
for f in (672, 688): fx(G.boot(r, 1.0), at(f), 0.0, 1.1); fx(clap_snd(), at(f + 3), 0.0, 0.8); fx(lp(thud(), 260), at(f), 0.0, 0.8); fx(squeak(0.12, 420), at(f + 5), 0.1, 0.35)
cues.append("| sfx | the loose sole slaps | 22.40-23.03 s |"); [fx(squeak(0.08, 1300), at(f), 0.4, 0.2) for f in (678, 694)]
field(at(702), at(890), 0.4); steps(702, 772, 0.5); [fx(G.creak(0.15, r, 180, 260), at(f), -0.2, 0.3) for f in (712, 728, 744, 760)]; murmur(at(710), at(764), 0.3, 2); [fx(honk(0.2, 300), at(f), -0.3, 0.3) for f in (716, 738)]; baa(716, 0.4, 0.5); fx(G.whoosh(0.3, r, 0.4, 400, 2200), at(730), 0.4, 0.5); fx(pop_snd(), at(738), 0.3, 0.5, name="a loaf, right under his nose"); fx(clap_snd(), at(747), 0.2, 0.5); fx(G.whoosh(0.35, r, 0.5, 300, 1800), at(749), 0.2, 0.7, name="no, thank you"); fx(G.oof(r), at(754), 0.4, 0.4)
fx(G.oof(r, "ugh"), at(778), 0.0, 0.5); fx(scrape(0.3), at(776), 0.1, 0.7); fx(ding(2100), at(786), 0.0, 0.5, name="a rock"); oohs(787, 2, 0.35); fx(plop(0.9), at(796), -0.4, 0.8, name="the apple drops"); baa(792, 0.4, 0.6, 270)
for f in (809, 814): fx(tap(), at(f), -0.1, 1.5); fx(clack(), at(f), -0.1, 0.5)
cues.append("| sfx | tock, tock: he tests a stone | 26.97-27.13 s |"); fx(G.rattle(0.2, r), at(819), 0.0, 0.4); fx(G.whoosh(0.25, r, 0.4, 300, 1800), at(824), -0.3, 0.6); stone(834, 0.6, "over his shoulder"); baa(836, 0.7, -0.5, 380); [fx(chirp(), at(f), 0.3, 0.3) for f in (848, 860)]; patter(857, 866, 2.6, 0.6); fx(squeak(0.3, 640), at(870), 0.0, 0.5, name="he hugs it"); fx(pop_snd(), at(880), 0.0, 0.6)
field(at(890), at(961), 0.25); fx(scrape(0.4), at(893), 0.0, 0.8); [fx(G.creak(0.35, r, 60, 130), at(f), 0.0, 0.6) for f in (898, 906)]; fx(G.oof(r, "ugh"), at(901), 0.0, 0.8, name="up it goes"); fx(slide_whistle(0.45, 500, 1200), at(902), 0.0, 0.18); boomr(917, 1.4, "on his head"); fx(squeak(0.3, 420), at(919), 0.0, 0.6); yay(921, 3, 0.4); bed(G.applause(0.4, r, 4), at(920), at(932), 0.4); wingsb(917, 925, 0.4); tweet(925, 0.5); steps(928, 961, 0.6, 0.7)
field(at(961), at(996), 0.3); steps(961, 996, 0.6, 0.9); pants(at(961), at(996), 0.35, 0.1, name="uphill, out of breath"); [fx(tap(), at(f), -0.4 + 0.02 * (f - 961), 0.8) for f in range(963, 995, 8)]; cues.append("| sfx | granny's stick overtakes him | 32.10-33.10 s |"); fx(giggle(4, 520), at(980), 0.3, 0.5); baa(978, 0.5, 0.5); fx(G.oof(r, "ugh"), at(970), 0.0, 0.5)
rain_bed(at(996), at(1033), 1.1, name="rain"); fx(thunder(1.6), at(997), 0.2, 0.8, name="thunder"); [fx(splosh(0.35), at(f), 0.0, 0.5) for f in (1008, 1024)]; shiver(at(1000), at(1012), 0.07, 0.4); murmur(at(1000), at(1033), 0.25, 3); drips(at(998), at(1032), 0.2, 0.6); fx(G.flag_flutter(0.4, r), at(1012), 0.0, 0.5, name="the dog shakes itself")
field(at(1033), at(1087), 0.35); steps(1033, 1057, 0.6, 0.6); [fx(bark(520), at(f), 0.3, 0.6) for f in (1038, 1046, 1070)]; cues.append("| sfx | the dog is glad | 34.60-35.67 s |"); fx(G.oof(r), at(1057), 0.0, 0.5); boomr(1062, 1.2, "home"); yay(1052, 1, 0.35); fx(G.wood_crack(r), at(1068), 0.0, 0.7, name="his neck cracks"); fx(G.wood_crack(r), at(1075), 0.0, 0.5); fx(G.whoa(r), at(1069), 0.0, 0.5)
for k, f in enumerate((1099, 1115, 1131, 1147, 1163, 1181)):
    [lambda: fx(G.oof(r, "ugh"), at(f - 8), 0.0, 0.6), lambda: fx(boing(0.3), at(f - 8), 0.0, 0.6), lambda: (fx(stamp(), at(f - 8), 0.0, 0.9), fx(G.oof(r, "ow"), at(f - 5), 0.0, 0.4)), lambda: [fx(chirp(), at(f - 14 + 3 * q), 0.0, 0.35) for q in range(3)], lambda: fx(G.oof(r), at(f - 9), 0.0, 0.7), lambda: fx(slide_whistle(0.28, 1700, 600), at(f - 9), 0.0, 0.3)][k]()
    k < 5 and fx(G.whoosh(0.2, r, 0.4, 300, 1800), at(f - 6), 0.0, 0.5); stone(f, 0.9 + 0.08 * k); fx(lp(thud(), 240), at(f), 0.0, 0.6 + 0.12 * k); oohs(f + 2, 2, 0.3); fx(honk(0.18, 280 + 14 * k), at(f + 5), -0.4, 0.3)
cues.append("| sfx | six seasons, six throws: arms, head, foot, over the shoulder, like a cannon, from the sky | 36.63-39.37 s |"); howl_wind(at(1121), at(1138), 0.4); fx(giggle(3), at(1150), 0.4, 0.3)
field(at(1191), at(1312), 0.35); murmur(at(1191), at(1240), 0.25, 5); fx(G.stroll_step(r, 0.9), at(1206), 0.0, 0.3); fx(clink(), at(1243), 0.0, 1.0, name="the last little stone"); [tweet(f, 0.4, 0.1) for f in (1194, 1215)]; wingsb(1243, 1256, 0.3); yay(1246, 6, 0.5); bed(G.applause(0.9, r, 16), at(1246), at(1266), 0.6); fx(paper(0.35), at(1264), 0.0, 1.0, name="his plan"); fx(tap(), at(1294), 0.0, 0.8); fx(tap(), at(1300), 0.0, 0.8); fx(ding(1900), at(1290), 0.0, 0.5, name="a house"); oohs(1295, 4, 0.45); bed(G.applause(0.5, r, 4), at(1297), at(1312), 0.4)
field(at(1312), at(1372), 0.3)
for f in (1316, 1323): fx(scrape(0.22), at(f), 0.1, 1.1); fx(plop(0.8), at(f), 0.1, 0.7)
cues.append("| sfx | mortar on the wall | 43.87-44.10 s |"); fx(G.whoosh(0.3, r, 0.4, 300, 1600), at(1318), 0.3, 0.5); stone(1328, 0.8, "the boy throws, a stone goes on"); [fx(clack(), at(f), 0.1, 1.2) for f in (1331,)]; cues.append("| sfx | tap, tap | 44.37 s |")
for k, f in enumerate((1336, 1344, 1352)): fx(crate_thump(), at(f), 0.0, 0.9 + 0.2 * k); stone(f, 0.9 + 0.2 * k); patter(f + 2, f + 7, 1.8, 0.4)
cues.append("| sfx | the house goes up in three | 44.53-45.07 s |"); fx(boom_snd(1.0), at(1352), 0.0, 0.7); yay(1355, 5, 0.45); bed(G.applause(0.5, r, 10), at(1355), at(1372), 0.5)
field(at(1371), at(1486), 0.25); steps(1371, 1445, 0.7, 1.3, name="giant steps"); [fx(tick(k % 2 == 0), at(1378 + 3 * k), 0.0, 0.5) for k in range(6)]; cues.append("| sfx | crumbs fall on his hat: something is up there | 45.93-46.43 s |"); [fx(G.creak(0.6, r, 50, 100), at(f), 0.0, 0.7) for f in (1384, 1400, 1416, 1432)]; cues.append("| sfx | the house creaks on his head | 46.13-47.73 s |"); fx(G.rattle(0.4, r), at(1401), 0.0, 0.5); yay(1404, 4, 0.35); fx(bark(), at(1412), 0.4, 0.4); fx(honk(0.25, 300), at(1424), 0.5, 0.4); drips(at(1414), at(1436), 0.055, 0.8); cues.append("| sfx | granny waters the flowers, and him | 47.13-47.87 s |"); fx(splosh(0.45), at(1424), 0.0, 0.8); fx(G.oof(r, "ugh"), at(1426), 0.0, 0.5); fx(giggle(4, 520), at(1430), -0.4, 0.4)
fx(G.creak(0.8, r, 45, 90), at(1447), 0.0, 0.8); wingsb(1447, 1455, 0.4); fx(tick(True), at(1455), 0.0, 1.0, name="a robin lands"); fx(G.creak(0.4, r, 60, 40), at(1456), 0.0, 0.9); fx(G.oof(r, "ugh"), at(1457), 0.0, 0.7); wingsb(1463, 1471, 0.4); boomr(1471, 0.9, "and one more"); fx(G.rattle(0.5, r, 50, heavy=True), at(1472), 0.0, 0.7); fx(G.oof(r, "ow"), at(1473), 0.0, 0.7)
fire_s(at(1486), at(1563), 0.35, name="the fire"); clock(at(1486), at(1563), 0.45); fx(G.whoa(r, 120, 0.9), at(1489), 0.0, 0.5, name="he stretches"); fx(G.creak(0.4, r), at(1503), 0.0, 0.5); fx(giggle(3), at(1508), 0.4, 0.35); bed(G.applause(0.5, r, 3), at(1506), at(1521), 0.35)
clock(at(1530), at(1563), 1.0); [fx(tap(), at(f), 0.0, 0.6) for f in range(1534, 1562, 4)]; cues.append("| sfx | his fingers drum | 51.13-52.00 s |"); fx(boing(0.3), at(1546), 0.0, 0.4); [fx(squeak(0.12, 560), at(f), 0.0, 0.5) for f in (1552, 1558)]; fx(gulp(), at(1549), 0.4, 0.6)
gust(1563, 1662, 0.35, "wind on the lane"); [fx(boing(0.3), at(f), 0.0, 0.55) for f in (1566, 1574)]; cues.append("| sfx | far too light | 52.20-52.47 s |"); fx(slide_whistle(0.7, 500, 1300), at(1579), 0.0, 0.3, name="up he floats"); [fx(bark(600), at(f), 0.4, 0.5) for f in (1586, 1596)]; fx(G.oof(r, "ugh"), at(1583), -0.3, 0.5); oohs(1584, 2, 0.35)
[(fx(plop(0.9), at(f), 0.0, 0.9), fx(thud(), at(f), 0.0, 0.7), fx(squeak(0.12, 480), at(f + 1), 0.0, 0.4)) for f in (1605, 1617, 1629)]; fx(bark(600), at(1608), 0.0, 0.9, name="a dog?"); fx(bark(640), at(1612), 0.0, 0.7); fx(honk(0.3, 300), at(1619), 0.0, 1.0, name="a goose?"); fx(honk(0.2, 330), at(1624), 0.0, 0.7); fx(G.hurrah(r, 300, 1.2, True), at(1630), 0.0, 0.8, name="the boy?"); fx(giggle(4, 620), at(1636), 0.0, 0.5)
fx(scrape(0.3), at(1649), 0.0, 0.8); fx(G.oof(r, "ugh"), at(1652), 0.0, 0.7); boomr(1663, 1.5, "the rock is back"); fx(squeak(0.25, 420), at(1665), 0.0, 0.5); fx(G.whoa(r, 110, 0.7), at(1667), 0.0, 0.5, name="ahh"); [fx(I.glock(F(m), 0.4, r), at(1667 + 2 * k), 0.2, 0.5) for k, m in enumerate((79, 83, 86, 91))]; wingsb(1663, 1671, 0.35); tweet(1672, 0.5); yay(1666, 1, 0.35)
field(at(1678), at(1717), 0.35); steps(1678, 1717, 0.7, 0.8); [baa(f, 0.5, p, f0) for f, p, f0 in ((1684, -0.5, 300), (1693, 0.5, 270), (1702, -0.4, 340))]; tweet(1690, 0.4); fx(G.hurrah(r, 300, 1.15, True), at(1704), -0.3, 0.3)
field(at(1717), at(1842), 0.25); patter(1717, 1732, 2.0, 0.5, "they all come running"); murmur(at(1720), at(1766), 0.5, 6); why(1757, 6, 0.5, 0.36); fx(bark(560), at(1740), 0.4, 0.3); [fx(G.stroll_step(r, 0.6), at(f), p, 0.5) for f, p in ((1771, -0.4), (1774, 0.4), (1778, 0.0), (1806, -0.3), (1809, 0.3))]; oohs(1775, 1, 0.3); fx(giggle(3, 620), at(1808), -0.4, 0.35); fx(gulp(), at(1818), -0.4, 0.6); howl_wind(at(1717), at(1868), 0.3, name="a breeze on the ridge")
bed(G.bird_chirps(1.4, r, 0.3), at(1830), at(1872), 0.25); [fx(tap(), at(f), 0.1, 1.1) for f in (1847, 1855, 1863)]; cues.append("| sfx | he pats the rock | 61.73-62.00 s |"); fx(honk(0.2, 280), at(1868), -0.3, 0.4)
gust(1868, 1935, 1.3, "THE GUST"); fx(G.whoosh(0.9, r, 0.4, 200, 2600), at(1871), 0.0, 1.0)
for k, f in enumerate((1877, 1879, 1881, 1884)): fx(pop_snd(), at(f), -0.5 + 0.3 * k, 0.7); fx(G.flag_flutter(0.4, r), at(f), -0.5 + 0.3 * k, 0.5)
cues.append("| sfx | off come the hats | 62.57-62.80 s |"); oohs(1880, 5, 0.6); scream(at(1887), 4, 0.3); bed(G.flag_flutter(1.5, r), at(1889), at(1932), 0.7); fx(scrape(0.6), at(1886), 0.4, 0.6); fx(squeak(0.2, 420), at(1891), 0.2, 0.6, name="granny holds on"); fx(slide_whistle(0.9, 420, 1200), at(1893), -0.2, 0.22, name="up goes Ann"); baa(1914, 0.8, 0.0, 330); cues.append("| sfx | a sheep flies past | 63.80 s |"); fx(plop(0.8), at(1899), -0.3, 1.0, name="the wig lands on the goose"); [fx(honk(0.25, 300), at(f), -0.3, 0.8) for f in (1901, 1911, 1923)]; fx(giggle(4), at(1903), -0.4, 0.5); fx(plop(0.6), at(1916), 0.0, 1.0, name="the smallest hat lands on the robin"); tweet(1921, 0.6, 0.0); fx(bark(600), at(1906), -0.5, 0.35); [fx(tap(), at(f), 0.0, 0.9) for f in (1911, 1919, 1927)]
def up(x, L):
    """louder or softer in some places: (from frame, to frame, dB)"""
    g = np.zeros(N)
    for a, b, d in L: g[ns(at(a)): ns(at(b))] = d
    n = ns(0.02); return x * dbg(np.convolve(np.pad(g, n, mode="edge"), np.ones(n) / n, "same")[n:-n])[None]
mix = src[src.index("# ---------------------------------------------------------------- mix"):].replace("env = np.abs(voice[0])", "mus = up(mus, [(0, 95, 3), (1401, 1446, 4), (1530, 1563, -14), (1800, 1874, -10), (1876, 1935, 4)]); sfx = up(sfx, [(105, 112, 5), (916, 922, 5), (1061, 1066, 4), (1662, 1668, 5), (1801, 1845, -5), (1870, 1890, 5)])\nenv = np.abs(voice[0])", 1)
exec(mix)
