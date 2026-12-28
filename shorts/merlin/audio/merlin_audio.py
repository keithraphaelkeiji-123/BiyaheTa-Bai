# Sound for the Merlin film. His violin IS the music: it plays when he plays, and stops with a screech when he crashes. One real hit for every action,
# no whooshes on camera moves. The sound makers and the mix come from the Booth film (../../booth/audio/booth_audio.py), so only what is new is here.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); BOOTH = os.path.join(HERE, "../../booth/audio"); sys.path.insert(0, BOOTH); os.chdir(HERE)
src = open(os.path.join(BOOTH, "booth_audio.py")).read()
head = src[: src.index("# one calm plucked bed, darker")].replace("FPS, TOTAL = 30, 1972", "FPS, TOTAL = 30, 1998").replace("studio/src/videos/booth/story.ts", "studio/src/videos/merlin/story.ts").replace("len(SHOT_A) == 38", "len(SHOT_A) == 39").replace("rng(1901)", "rng(1770)")
exec(head)
from dsp import peq
CH.update({"D": [38, 54, 57, 62], "G": [43, 55, 59, 62], "A": [45, 52, 57, 61], "Bm": [47, 54, 59, 62], "Em": [40, 52, 55, 59]})

# ---------------------------------------------------------------- the fiddle: bowed strings with a wooden body, a little bow noise, vibrato on long notes
def fiddle(f, d, vel=0.6, slide_to=None):
    n = ns(d + 0.05); u = np.arange(n) / SR; vib = 1 + 0.006 * np.sin(2 * np.pi * 5.6 * u) * np.clip((u - 0.12) / 0.15, 0, 1); ff = f * vib * (1 - 0.02 * np.exp(-u / 0.02))
    if slide_to: ff = np.geomspace(f, slide_to, n) * vib
    ph = 2 * np.pi * np.cumsum(ff) / SR; x = sum(np.sin(k * ph + 0.3 * k * k) / k ** 1.05 for k in range(1, min(22, int(9000 / f)) + 1))
    x = peq(peq(peq(peq(x, 290, 5, 3), 480, 5, 4), 1150, -4, 1.2), 2700, 6, 1.6) + bp(colored(n, r, 0.0), 2000, 7000) * 0.12 * (1 + 2 * np.exp(-u / 0.03))
    env = np.clip(u / 0.022, 0, 1) * np.clip((d + 0.05 - u) / 0.05, 0, 1) * (0.8 + 0.2 * np.exp(-u / 0.12)); return lp(x, 7500) * env * vel * 0.32
JIG = [74, 78, 81, 81, 78, 81, 83, 79, 83, 81, 0, 81, 79, 76, 79, 78, 74, 78, 76, 78, 76, 73, 0, 69, 74, 78, 81, 86, 85, 83, 81, 78, 74, 79, 78, 76, 78, 76, 74, 76, 73, 69, 74, 0, 74, 74, 0, 81]
JCH = ["D", "D", "G", "D", "Em", "D", "A", "A", "D", "D", "D", "G", "D", "A", "D", "D"]
def jig(a, b, v=0.6, bpm=120, i0=0, tr=0):
    """a fast dance in six-eight: the fiddle on top, plucked chords under it"""
    B = 60 / bpm / 3; t, k = at(a), i0
    while t < at(b) - 0.04:
        m = JIG[k % len(JIG)]; long = JIG[(k + 1) % len(JIG)] == 0
        if m: note(fiddle(F(m + tr), min(B * (1.9 if long else 0.94), at(b) - t), v * (1.0 if k % 3 == 0 else 0.8)), t, 0.05)
        c = CH[JCH[(k // 3) % len(JCH)]]
        if k % 6 == 0: note(I.pluck(F(c[0] + tr), v * 0.9, r, dur=0.5, bright=0.5), t, -0.2)
        elif k % 3 == 0 or k % 3 == 2: note(sum(I.pluck(F(q + tr), v * 0.26, r, dur=0.2, bright=0.8) for q in c[1:]), t, 0.25)
        k += 1; t += B
def screechv(f, d=0.5, g=1.0): fx(fiddle(1500, d, 1.0, 420) + bp(colored(ns(d + 0.05), r, 0.1), 1500, 5000) * 0.18, at(f), 0.05, g, name="the bow screeches")
MIN = [62, 0, 65, 69, 0, 65, 64, 0, 62, 61, 0, 57, 62, 0, 65, 70, 0, 69, 67, 0, 64, 62, 0, 0]
def sad(a, b, v=0.45):
    B = 60 / 66 / 2; t, k = at(a), 0
    for m, q in [(74, 2), (77, 2), (76, 1), (74, 1), (73, 3), (69, 2), (74, 3)]:
        if t > at(b) - 0.1: break
        note(fiddle(F(m - 5), min(q * B * 0.96, at(b) - t), v), t, 0.0); note(I.pluck(F(m - 29), v * 0.7, r, dur=0.9, bright=0.3), t, -0.2); t += q * B
# ---------------------------------------------------------------- the music
jig(0, 141, 0.62); calm(at(190), at(392), 112, ("F", "C", "Dm", "C"), TUNE, lead="glock"); calm(at(396), at(510), 120, ("F", "Bb", "Gm", "C"), TUNE)
calm(at(516), at(598), 100, ("Dm", "A7"), DARK, 0.42); calm(at(650), at(870), 108, ("F", "Dm", "Bb", "C"), TUNE, lead="glock"); fanfare(at(716), 58, 0.4)
jig(956, 1134, 0.62, 120); sad(1260, 1326); calm(at(1354), at(1410), 112, ("F", "C"), TUNE); calm(at(1414), at(1438), 80, ("Dm", "Gm"), DARK, 0.32); calm(at(1440), at(1520), 104, ("F", "Dm", "Gm", "C"), TUNE, lead="glock")
calm(at(1522), at(1650), 132, ("F", "Bb", "C", "F"), TUNE, 0.46); calm(at(1704), at(1842), 112, ("F", "Dm", "Gm", "C"), TUNE); jig(1846, 1872, 0.6, 120); jig(1888, 1937, 0.64, 126, 24)
[note(I.snare(x, r, dur=0.14, tune=1.0, snappy=0.7), q, 0.0) for q, x in I.snare_roll(at(1654), at(1690), 0.12, 0.5, r)]
cues.append("| music | his violin: a fast jig whenever he plays, two slow lines after the crash; a plucked bed in between; silence for the crash and before the chair stops | 0.00-64.57 s |")
# ---------------------------------------------------------------- sound effects
def roll(a, b, g=0.6, rate=17.0, name=None, up=1.0):
    """little metal wheels on a hard floor"""
    n = ns(at(b) - at(a)); u = np.arange(n) / SR; h = np.linspace(1, up, n); p = 2 * np.pi * np.cumsum(rate * h) / SR
    x = lp(colored(n, r, -0.4), 700) * 0.8 + bp(colored(n, r, 0.1), 1800, 6500) * 0.35 * (0.35 + 0.65 * np.clip(np.sin(p), 0, 1) ** 3); fx(x * np.clip(u / 0.08, 0, 1) * np.clip((n / SR - u) / 0.1, 0, 1), at(a), 0.0, g, name=name)
def ticks(L, g=0.8, p=0.0, name=None):
    for f in L: fx(clack(), at(f), p, g * float(r.uniform(0.8, 1.0)))
    if name and len(L): cues.append(f"| sfx | {name} | {at(L[0]):.2f}-{at(L[-1]):.2f} s |")
def oohs(f, n=4, g=0.35): [fx(G.whoa(r), at(f + 2.5 * k), -0.5 + 0.3 * k, g) for k in range(n)]
def walk(a, b, step, g=0.9): [fx(G.stroll_step(r, 0.9), at(f), 0.0, g) for f in np.arange(a, b, step)]
def smash(f, g=1.0, name=None):
    fx(boom_snd(1.2), at(f), 0.0, 0.7 * g); fx(thud(), at(f), 0.0, 1.2 * g, name=name)
    for k in range(7): fx(glass(), at(f) + 0.018 * k + float(r.uniform(0, 0.03)), float(r.uniform(-0.7, 0.7)), 1.1 * g)
    n = ns(0.9); u = np.arange(n) / SR; fx(hp(colored(n, r, 0.2), 1800) * np.exp(-u / 0.16), at(f), 0.0, 0.8 * g)
def tinkle(a, b, every=3.0, g=0.5):
    f = a
    while f < b: fx(G.clink(r, float(r.uniform(2200, 5200)), 0.14), at(f), float(r.uniform(-0.7, 0.7)), g * float(r.uniform(0.5, 1.0))); f += every * float(r.uniform(0.5, 1.6))
def zap(f, d=0.4, g=0.9, name=None):
    n = ns(d); u = np.arange(n) / SR; x = np.sign(np.sin(2 * np.pi * 118 * u + 3 * smooth_noise(n, r, 60))) * (0.4 + 0.6 * np.abs(smooth_noise(n, r, 45))); fx((bp(x, 900, 7000) + hp(colored(n, r, 0.3), 3000) * 0.35 * np.abs(smooth_noise(n, r, 60))) * np.clip((d - u) / 0.05, 0, 1), at(f), 0.0, g, name=name)

murmur(at(0), at(186), 0.32, 5); roll(0, 98, 0.55, 15, "wheels on the ballroom floor"); roll(98, 133, 1.0, 21, "the wheels, close"); oohs(18, 3, 0.35); oohs(72, 2, 0.3); fx(giggle(3), at(50), -0.4, 0.35)
screechv(140, 0.4, 0.9); roll(133, 184, 0.7, 16, up=1.6); fx(slide_whistle(0.7, 700, 1500), at(143), 0.3, 0.3, name="the violin flies off"); oohs(144, 5, 0.5); fx(clack(), at(174), 0.5, 0.8)
street(at(186), at(269), 0.4); walk(190, 262, 11, 0.6); flaps(at(222), at(252), 0.09, 0.4); cues.append("| sfx | pigeons fly up | 7.40-8.40 s |"); fx(bark(), at(214), -0.5, 0.35); [fx(bell(), at(f), -0.3, 0.3) for f in (192, 208)]
clock(at(269), at(393), 0.4); ticks(range(270, 300, 3), 0.55, 0.2, "he winds up the swan"); fx(G.creak(0.6, r, 260, 420), at(301), 0.2, 0.5, name="the silver swan bends down"); fx(plop(0.8), at(311), 0.2, 0.9); fx(ding(2100), at(317), 0.2, 0.6); fx(meow(0.4), at(322), 0.4, 0.4); fx(giggle(3, 620), at(324), -0.4, 0.4)
for k, f in enumerate((346, 349, 352, 355, 360, 366, 372, 378)): fx(bong() if k % 3 == 0 else ding(1300 + 170 * k), at(f), -0.5 + 0.14 * k, 0.45)
cues.append("| sfx | every clock goes off | 11.53-12.60 s |"); [fx(fiddle(q, 0.14, 0.5), at(f), 0.2, 0.5) for f, q in ((350, 830), (356, 660), (364, 830), (370, 660))]; bed(G.applause(1.6, r, 14), at(350), at(393), 0.5)
murmur(at(393), at(513), 0.35, 5); fx(G.flag_flutter(0.4, r), at(398), 0.0, 0.7); fx(ding(1760), at(400), 0.0, 0.5, name="Lady Luck"); fx(giggle(4), at(412), 0.4, 0.45); oohs(410, 2, 0.35); fx(giggle(4, 520), at(442), -0.3, 0.45)
W = []; p0 = 0.0
for f10 in range(4620, 4980):
    a = 11 * (1 - (1 - (f10 / 10 - 462) / 36) ** 2.4)
    if a - p0 > np.pi / 8: W.append(f10 / 10); p0 = a
ticks(W, 0.85, 0.2, "the wheel of fortune slows down"); fx(bell(), at(499), 0.2, 0.7); fx(whistle_fall(0.35, 1500, 500), at(490), 0.4, 0.5); fx(plop(1.0), at(501), 0.4, 1.2, name="a fish on his head"); fx(G.oof(r), at(503), 0.4, 0.5); fx(giggle(3), at(505), -0.2, 0.5)
bed(G.crickets(4.6, r), at(513), at(646), 0.35); bed(static(4.4), at(513), at(646), 0.35); murmur(at(568), at(646), 0.3, 4); zap(546, 0.75, 0.6, "sparks over his wig"); fx(G.whoa(r), at(552), -0.4, 0.35)
for k, f in enumerate((600, 606, 612)): zap(f, (646 - f) / 30, 0.55 - 0.08 * k, "the dancers get their shock" if k == 0 else None); fx(G.oof(r, "oof"), at(f + 1), -0.1 + 0.3 * k, 0.6); fx(G.whoa(r), at(f + 9), -0.1 + 0.3 * k, 0.5)
room_tone(at(646), at(798), 0.4); murmur(at(646), at(714), 0.2, 3)
for f in (664, 671, 679, 686): fx(G.rattle(0.18, r, 60, heavy=True), at(f), 0.1, 0.8); fx(thud(), at(f + 3), 0.1, 0.4)
cues.append("| sfx | the box rattles | 22.13-22.97 s |"); fx(pop_snd(), at(690), 0.1, 0.9, name="the lid comes off"); [fx(I.glock(F(m), 0.5, r), at(692 + 3 * k), 0.2, 0.5) for k, m in enumerate((86, 90, 93, 98))]; oohs(694, 3, 0.4)
[fx(I.glock(F(m), 0.6, r), at(716 + 2 * k), 0.0, 0.5) for k, m in enumerate((81, 86, 90, 93))]; fx(clap_snd(), at(724), -0.4, 0.5); fx(tap(), at(752), 0.2, 0.9); roll(754, 798, 0.8, 24, "he spins a wheel", up=1.5); ticks(np.arange(755, 797, 1.7), 0.16, 0.1); oohs(770, 1, 0.3)
clock(at(798), at(873), 0.35)
for f in (822, 836, 848, 858): fx(quill(0.22), at(f - 3), 0.2, 1.6); fx(tap(), at(f), 0.2, 1.0)
cues.append("| sfx | chalk ticks | 27.30-28.80 s |"); fx(G.whoa(r), at(861), 0.4, 0.6, name="the boy sees what is missing"); fx(tap(), at(865), 0.4, 0.8); fx(tap(), at(869), 0.4, 0.8)
roll(873, 900, 0.9, 20, "straight past the turning"); fx(G.whoa(r), at(882), 0.0, 0.6); fx(crate_thump(), at(899), 0.8, 1.2); fx(thud(), at(899), 0.8, 1.2, name="he meets a wall"); tinkle(900, 912, 3, 0.4)
roll(915, 951, 0.9, 20); fx(G.whoa(r), at(918), 0.3, 0.7); fx(scrape(0.8), at(922), 0.0, 0.6, name="he drags a footman along"); fx(G.oof(r), at(925), 0.3, 0.6); fx(squeak(0.3, 520), at(934), 0.3, 0.5)
fx(thud(), at(953), 0.0, 1.0, name="the doors fly open"); fx(G.creak(0.4, r), at(953), 0.0, 0.5); roll(956, 1124, 0.55, 15); murmur(at(952), at(1124), 0.35, 6); oohs(960, 4, 0.4); oohs(1030, 3, 0.35)
[fx(squeak(0.16, 760 + 60 * (k % 2)), at(1076 + 5 * k), 0.4, 0.45) for k in range(4)]; cues.append("| sfx | he polishes the glass | 35.87-36.40 s |"); fx(ding(2400), at(1080), -0.2, 0.4); fx(G.whoa(r), at(1097), 0.5, 0.7)
roll(1124, 1148, 1.0, 18, up=1.7); screechv(1134, 0.42, 1.0); oohs(1136, 5, 0.5); smash(1148, 1.25, "CRASH: the mirror"); tinkle(1153, 1218, 2.2, 0.6); oohs(1190, 3, 0.4); ticks((1166, 1172), 0.4)
roll(1190, 1258, 0.18, 9, "his wheels still turn"); fx(G.wood_crack(r), at(1226), 0.0, 0.9, name="the violin in two halves"); [fx(boing(0.5), at(f), 0.1, 0.6) for f in (1236, 1242)]; [fx(I.pluck(F(m), 0.9, r, dur=0.5), at(f), 0.0, 0.7) for f, m in ((1236, 57), (1242, 50))]
room_tone(at(1259), at(1327), 0.45); [fx(clink(), at(f), -0.3, 0.45) for f in (1266, 1274, 1284)]; fx(clack(), at(1293), 0.4, 1.2, name="the doctor taps the cast"); fx(G.oof(r, "oof"), at(1295), 0.0, 0.9)
clock(at(1327), at(1411), 0.3); roll(1327, 1340, 0.7, 8, "a wheel rolls in"); fx(thud(), at(1339), 0.0, 0.7); fx(ding(1900), at(1352), -0.1, 0.8, name="the idea"); fx(giggle(3, 620), at(1356), -0.5, 0.4)
roll(1364, 1375, 0.4, 9); fx(clack(), at(1375), 0.2, 1.2, name="the big wheel goes on")
for f in (1381, 1389): fx(G.hammer_hit(r), at(f), 0.1, 1.0); fx(thud(), at(f), 0.1, 0.5)
cues.append("| sfx | two blows of the mallet | 46.03-46.30 s |"); roll(1393, 1411, 0.3, 9); bed(G.applause(0.6, r, 3), at(1396), at(1411), 0.4)
room_tone(at(1411), at(1462), 0.4); bed(G.bird_chirps(1.8, r, 0.5), at(1411), at(1462), 0.4); [fx(giggle(4, 640), at(f), -0.4, 0.22) for f in (1412, 1424)]; roll(1418, 1438, 0.5, 9); fx(giggle(3, 430), at(1440), 0.4, 0.6); fx(meow(0.4), at(1450), 0.5, 0.35)
street(at(1462), at(1652), 0.35); [fx(ding(f0), at(f), p, 0.6) for f, f0, p in ((1472, 1600, -0.3), (1480, 2000, 0.3))]; cues.append("| sfx | two handles | 49.07-49.33 s |"); fx(clack(), at(1505), 0.1, 0.7, name="she takes the handle"); ticks(np.arange(1517, 1592, 2.7), 0.45, 0.0, "the handle turns the gears"); roll(1517, 1592, 0.5, 9, up=1.4); fx(giggle(4, 430), at(1530), 0.1, 0.5); fx(G.whoa(r), at(1562), -0.4, 0.5); fx(giggle(4, 430), at(1556), 0.1, 0.5); flaps(at(1548), at(1572), 0.09, 0.35); fx(giggle(4, 620), at(1572), 0.5, 0.4)
roll(1592, 1622, 0.8, 14); ticks(np.arange(1592, 1650, 2.2), 0.35); oohs(1598, 3, 0.35); roll(1621, 1650, 0.8, 14, "round and round"); fx(slide_whistle(0.9, 500, 1300), at(1621), 0.0, 0.28); fx(giggle(5, 430), at(1632), 0.0, 0.55); fx(meow(0.35), at(1627), 0.0, 0.4)
roll(1652, 1692, 0.9, 15, "faster, at the new mirror", up=1.5); oohs(1656, 4, 0.35); fx(screech(0.4), at(1684), 0.0, 0.7, name="the chair brakes"); fx(clink(), at(1698), 0.0, 0.7, name="one inch from the glass"); fx(giggle(4, 430), at(1704), 0.0, 0.6); bed(G.applause(0.8, r, 18), at(1704), at(1724), 0.55)
street(at(1724), at(1845), 0.38); roll(1724, 1778, 0.4, 9); walk(1726, 1776, 10, 0.5); hooves(at(1726), at(1776), 2.2, 0.35, 0.4); flaps(at(1732), at(1748), 0.09, 0.35); fx(bell(), at(1754), -0.4, 0.35)
fx(bikebell(), at(1783), 0.0, 0.7, name="the shop bell"); roll(1782, 1816, 0.45, 9); fx(giggle(3), at(1798), 0.5, 0.4); fx(ding(1900), at(1814), 0.2, 0.5, name="his portrait winks"); flaps(at(1806), at(1822), 0.09, 0.3); murmur(at(1778), at(1845), 0.25, 3)
street(at(1845), at(1998), 0.3); roll(1845, 1900, 0.5, 15); fx(G.whoa(r), at(1873), 0.0, 0.8, name="he wobbles"); fx(squeak(0.3, 700), at(1878), 0.0, 0.5); oohs(1874, 2, 0.35); fx(meow(0.4), at(1890), 0.4, 0.4)
roll(1900, 1936, 0.7, 12, "everybody rolls"); ticks(np.arange(1900, 1936, 2.6), 0.3); [fx(giggle(4, f0), at(f), p, 0.45) for f, f0, p in ((1908, 430, -0.4), (1920, 330, 0.4), (1928, 560, 0.0))]; fx(screech(0.35), at(1934), -0.3, 0.6, name="the chairs brake"); fx(screech(0.3), at(1936), 0.3, 0.5)
screechv(1938, 0.4, 0.9); roll(1936, 1955, 1.0, 18, up=1.8); oohs(1941, 4, 0.5); smash(1955, 1.2, "he hits your screen"); tinkle(1959, 1980, 2.4, 0.6)
[fx(squeak(d, q), at(f), 0.0, 0.8) for f, d, q in ((1969, 0.3, 620), (1982, 0.42, 520))]; cues.append("| sfx | he slides down the glass | 65.63-66.50 s |")
def up(x, L):
    """louder where the story is about the sound: (from frame, to frame, dB)"""
    g = np.zeros(N)
    for a, b, d in L: g[ns(at(a)): ns(at(b))] = d
    n = ns(0.02); return x * dbg(np.convolve(np.pad(g, n, mode="edge"), np.ones(n) / n, "same")[n:-n])[None]
mix = src[src.index("# ---------------------------------------------------------------- mix"):].replace("env = np.abs(voice[0])", "mus = up(mus, [(0, 141, 4), (956, 1134, 4), (1846, 1937, 4)]); sfx = up(sfx, [(1146, 1150, 9), (1150, 1172, 4), (1172, 1200, 4), (1954, 1958, 8), (1958, 1998, 3), (346, 372, 3)])\nenv = np.abs(voice[0])", 1)
exec(mix)
