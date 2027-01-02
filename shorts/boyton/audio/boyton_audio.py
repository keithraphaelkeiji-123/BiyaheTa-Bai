# Sound for the Paul Boyton film. One sea song of my own in D minor; it comes home to F major when he is still alive.
# Footsteps, splashes, doors and hits are real recordings from the Cartoon Cast Studio kit (not in this public repo: set CCS_SFX to its sfx folder).
# One quiet real sound for every visible action, no whooshes on cuts. Sound makers, tune machine and mix come from the Booth and Ellerton films.
import os
HERE = os.path.dirname(os.path.abspath(__file__)); _e = open(os.path.join(HERE, "../../ellerton/audio/ellerton_audio.py")).read()
exec(_e[: _e.index("tune(0, 104")].replace("FPS, TOTAL = 30, 1935", "FPS, TOTAL = 30, 1642").replace("videos/ellerton/story.ts", "videos/boyton/story.ts").replace("len(SHOT_A) == 47", "len(SHOT_A) == 32").replace("rng(1702)", "rng(1874)"))
exec(_e[_e.index("def step("): _e.index("field(at(0), at(95)")]); exec(_e[_e.index("def up(x, L)"): _e.index("mix = src[")])

exec("\n".join(re.findall(r"^def (?:cr|suckair)\(.*(?:\n    .*)*", src, re.M)))

MIN = ([62, 0, 69, 69, 0, 67, 69, 0, 65, 0, 64, 62, 0, 60, 62, 0, 62, 0, 69, 69, 0, 70, 72, 0, 69, 0, 67, 65, 0, 64, 62, 0] * 2, ["Dm", "Dm", "C", "Dm", "Dm", "F", "C", "Dm"] * 2)
MAJ = ([65, 0, 72, 72, 0, 70, 72, 0, 69, 0, 67, 65, 0, 67, 69, 0, 65, 0, 72, 72, 0, 74, 77, 0, 72, 0, 70, 69, 0, 67, 65, 0] * 2, ["F", "F", "C", "F", "F", "Bb", "C", "F"] * 2)
CG.update({"Dm": [38, 53, 57, 62], "Gm": [43, 55, 58, 62], "Bb": [46, 53, 58, 62], "A": [45, 52, 57, 61], "F": [41, 53, 57, 60], "C": [36, 52, 55, 60]})
def play(key, a, b, lead="pluck", v=0.5, **k):
    """the theme, in minor or major, always started from its first bar"""
    global MEL, HAR
    MEL, HAR = key; tune(a, b, lead, v, off=-int(np.ceil(a / 8)), **k)
def low(a, b, ms=(38, 45, 50), v=0.3): note(I.pad([F(m) for m in ms], at(b) - at(a), v, r, att=0.4, rel=0.5, warm=600), at(a))


# kit sounds: mono files, 1, 2, 3 by turns
import glob, subprocess
from scipy.io import wavfile; from scipy.signal import resample_poly
KIT = os.environ["CCS_SFX"]; _k = {}; _n = {}
def kit(name, f, g=0.5, p=0.0, label=None, cut=None):
    """one recorded sound at frame f, as loud as g of full scale"""
    fs = sorted(x for e in ("wav", "flac", "ogg", "mp3") for x in glob.glob(f"{KIT}/{name}/*.{e}")); assert fs, name
    _n[name] = _n.get(name, -1) + 1; q = fs[_n[name] % len(fs)]
    if q not in _k:
        raw = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", q, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float); _k[q] = raw / (np.abs(raw).max() + 1e-9)
    x = _k[q] if cut is None else _k[q][: ns(cut)] * np.minimum(1, np.linspace(6, 0, len(_k[q][: ns(cut)]))); fx(x, at(f), p, g, name=label)
def kits(name, fr, g=0.4, p=0.0, label=None): [kit(name, f, g, p, label if k == 0 else None) for k, f in enumerate(fr)]
def sea(a, b, g=0.5, name=None): bed(G.water_bed(at(b) - at(a) + 0.2, r, 0.7) , at(a), at(b), g, 0.12, name=name)
def rain(a, b, g=0.4): bed(hp(colored(ns(at(b) - at(a) + 0.1), r, 0.3), 1800) * 0.35, at(a), at(b), g, 0.15, name="rain")
def thunder(f, g=0.8): fx(lp(colored(ns(2.4), r, 1.0), 160) * np.exp(-np.arange(ns(2.4)) / SR * 1.6) * 4, at(f), 0.0, g, name="thunder")

# ---------------------------------------------------------------- music
play(MIN, 0, 100, "pluck", 0.55, bass=0.75, chord=0.2, drum=0.45); play(MAJ, 104, 142, "horn", 0.45, bass=0.6, chord=0.2, drum=0.4)
low(144, 190, (38, 45, 50), 0.34); hitm(158, (38, 50, 57), 0.5); play(MIN, 190, 250, "fife", 0.5, bass=0.75, chord=0.18, drum=0.5)
play(MAJ, 252, 297, "pluck", 0.5, bass=0.6, chord=0.2, drum=0.4); low(299, 364, (38, 45, 53), 0.3); [note(I.vibes(F(m), 0.35, r), at(f), 0.1) for f, m in ((306, 69), (322, 65), (338, 62))]
hitm(383, (38, 41, 50, 53), 0.7); wah(at(396), 50, 0.35)
play(MAJ, 416, 452, "pluck", 0.45, bass=0.5, chord=0.18, drum=0.3); [note(I.glock(F(m), 0.4, r), at(f), 0.0) for f, m in zip((455, 462, 469, 476, 483), (65, 69, 72, 77, 81))]; play(MAJ, 493, 556, "harp+fife", 0.55, bass=0.7, chord=0.24, drum=0.5, tuba=True)
low(557, 631, (38, 45, 50, 53), 0.34); play(MIN, 560, 628, "fiddle", 0.5, bass=0.6, chord=0.2, drum=0.0); play(MIN, 632, 689, "horn", 0.55, bass=0.8, chord=0.22, drum=0.65)
play(MAJ, 691, 775, "harp+fiddle", 0.5, bass=0.55, chord=0.22, drum=0.3); rollm(777, 800, 0.05, 0.45); low(777, 835, (38, 44, 50), 0.38); hitm(836, (26, 38, 45, 50), 0.9, 0.7)
low(842, 942, (38, 44, 50), 0.34); play(MIN, 872, 940, "horn+fiddle", 0.58, bass=0.85, chord=0.26, drum=0.8); play(MAJ, 942, 978, "harp", 0.42, bass=0.4, chord=0.2, drum=0.0); play(MIN, 979, 1025, "pluck+fife", 0.55, bass=0.8, chord=0.22, drum=0.6)
low(1027, 1106, (41, 48, 57), 0.3); [note(fiddle(F(m), d, 0.55), at(f), 0.0) for f, m, d in ((1030, 65, 0.8), (1054, 69, 0.8), (1080, 72, 1.0))]; hitm(1106, (38, 50, 53, 57), 0.5); play(MIN, 1108, 1166, "pluck", 0.5, bass=0.75, chord=0.2, drum=0.7)
play(MAJ, 1168, 1213, "pluck", 0.4, bass=0.5, chord=0.15, drum=0.0); low(1215, 1228, (38, 45, 50), 0.3); tada(1230, 0.6, -2); play(MAJ, 1240, 1334, "horn+fiddle+fife", 0.6, bass=0.85, chord=0.28, drum=0.7, tuba=True)
play(MAJ, 1336, 1377, "harp", 0.45, bass=0.4, chord=0.2, drum=0.0); play(MAJ, 1379, 1425, "fiddle+horn", 0.58, bass=0.75, chord=0.26, drum=0.6, tuba=True); play(MAJ, 1427, 1576, "horn+pluck", 0.5, bass=0.7, chord=0.22, drum=0.55)
low(1578, 1611, (38, 44, 50), 0.28); wah(at(1600), 53, 0.3); play(MAJ, 1612, 1632, "fife", 0.55, bass=0.7, chord=0.2, drum=0.5); hitm(1634, (29, 41, 53, 57, 60, 65, 77), 0.85, 0.6)
cues.append("| music | one sea song, minor while it is dangerous, F major when he floats and lives | 0.00-54.70 s |")

# ---------------------------------------------------------------- sound effects
sea(0, 104, 0.35, "the sea"); kit("cloth_move", 1, 0.5, 0.0, "he creeps out from under the boat"); kit("wood_creak", 8, 0.4, 0.2); kits("step_wood", (20, 27, 34), 0.25, 0.5); kit("jump_up", 50, 0.5, 0.0, "he jumps"); oohs(54, 3, 0.55); kit("splash_big", 99, 0.9, 0.0, "splash")
sea(104, 144, 0.7); fx(horn(0.9, 160), at(112), 0.3, 0.5, name="the steamer's horn"); [fx(gull(1500.0 + 90 * k, 0.5), at(f), 0.4 - 0.5 * (k % 2), 0.5) for k, f in enumerate((120, 262, 310, 510, 704, 1284))]; cues.append("| sfx | gulls | now and then |")
sea(144, 252, 0.3); kits("step_wood", (146, 152), 0.5, 0.4, "the captain comes with a lamp"); kit("wood_creak", 150, 0.5, 0.3); fx(G.oof(r, "ugh"), at(158), 0.3, 0.5, name="found"); oohs(160, 2, 0.5); kit("bonk", 161, 0.4, -0.2); murmur(at(192), at(214), 0.25, 3); [fx(squeak(0.16, 600 + 90 * k), at(f), 0.0, 0.5) for k, f in enumerate((192, 206, 222, 230))]; cues.append("| sfx | the rubber suit squeaks | 6.40-7.80 s |"); [fx(giggle(4, q), at(f), p, 0.5) for f, q, p in ((234, 420, -0.4), (241, 560, 0.3))]
sea(252, 299, 0.5); kit("jump_up", 259, 0.5); kit("land_soft", 270, 0.6, 0.0, "up on the rail"); fx(G.whoa(r, 130, 0.7), at(258), -0.2, 0.4); yay(274, 1, 0.5); fx(G.oof(r, "ugh"), at(286), -0.3, 0.45); sea(299, 363, 0.9, "wide open sea"); howl_wind(at(299), at(363), 0.4); fx(horn(0.5, 160), at(330), 0.0, 0.2)
sea(363, 416, 0.3); kits("land_heavy", (394, 402, 410), 0.55, 0.0, "he stamps his foot"); fx(G.oof(r, "ugh"), at(383), 0.0, 0.6, name="no"); fx(squeak(0.3, 420), at(399), -0.3, 0.4)
sea(416, 493, 0.25); kits("hand_slap", (434, 440, 446), 0.4, 0.0, "he slaps the rubber"); [fx(boing(0.25), at(f), 0.0, 0.25) for f in (434, 446)]
for k, f in enumerate((455, 462, 469, 476, 483)): bed(hp(colored(ns(0.2), r, 0.0), 1200) * np.hanning(ns(0.2)), at(f - 5), at(f), 0.8); kit("pop_big" if k > 2 else "pop_small", f, 0.55, 0.1 * (k - 2)); fx(squeak(0.1, 500 + 70 * k), at(f + 1), 0.0, 0.4)
cues.append("| sfx | five pockets fill up, one pop each | 15.17-16.10 s |"); bed(G.applause(0.4, r, 3), at(480), at(493), 0.4)
sea(493, 557, 0.6); kit("splash_big", 494, 0.7, -0.1, "he drops in"); kit("splash_small", 498, 0.6, 0.3, "so does the cork"); kit("pop_small", 502, 0.7, 0.3); kits("bubbles", (506,), 0.4); yay(520, 1, 0.4)
sea(557, 632, 0.6); kit("wood_creak", 560, 0.9, 0.0, "the ship groans and goes down"); kit("wood_break", 584, 0.7, 0.1); chain = [cr(f, 0.5, 0.6, 60, 110) for f in (572, 600, 618)]; scream(at(560), 2, 0.35); kits("splash_small", (557, 580, 603), 0.4); kits("bubbles", (606,), 0.5); yay(584, 3, 0.35)
sea(632, 777, 0.35); kits("land_heavy", (634, 642), 0.45); kit("cloth_grab", 648, 0.6); fx(pop_snd(), at(652), 0.0, 0.9, name="hood on"); fx(squeak(0.15, 700), at(654), 0.0, 0.5); bed(G.applause(0.7, r, 3), at(658), at(680), 0.4); yay(692, 4, 0.5); fx(G.whoa(r, 100, 1.0), at(728), 0.3, 0.5, name="the captain sighs"); fx(G.oof(r), at(750), -0.3, 0.4); yay(759, 2, 0.5)
rain(777, 1027, 0.5); howl_wind(at(777), at(1027), 0.8, "the storm"); sea(777, 827, 0.6); thunder(779, 0.9); kit("wood_creak", 786, 0.5); kit("jump_up", 792, 0.6, 0.0, "over he goes"); oohs(796, 2, 0.5); sea(827, 872, 1.0); kit("splash_big", 836, 1.0, 0.0, "the big splash"); fx(mega_boom(), at(836), 0.0, 0.35); kits("bubbles", (842,), 0.5); fx(G.oof(r), at(850), 0.0, 0.4); thunder(858, 0.7)
sea(872, 942, 1.3, "the giant wave"); bed(lp(colored(ns(2.4), r, 0.6), 420) * np.hanning(ns(2.4)) * 2.2, at(872), at(942), 1.2); scream(at(880), 1, 0.4); kits("splash_big", (892, 908, 922), 0.7, 0.2); thunder(900, 0.8)
sea(942, 979, 0.7); fx(G.whoa(r, 110, 0.9), at(944), 0.0, 0.5, name="a yawn"); kits("splash_small", (950, 963), 0.45); sea(979, 1027, 0.9); kits("splash_small", (982, 994, 1006, 1018), 0.6, 0.0, "the paddle, left and right"); thunder(1000, 0.5)
sea(1027, 1168, 0.45, "a calm morning"); bed(G.bird_chirps(4.0, r, 0.3), at(1040), at(1166), 0.25); kits("step_water", range(1033, 1104, 12), 0.55, 0.0, "he wades ashore"); oohs(1072, 2, 0.4); scream(at(1106), 3, 0.4); kits("step_grass", (1128, 1134, 1140, 1146), 0.35, 0.3); murmur(at(1110), at(1160), 0.3, 4); fx(G.whoa(r, 240, 0.7), at(1132), -0.2, 0.4)
room_tone(at(1168), at(1215), 0.4); drips(at(1168), at(1214), 0.22, 0.8); clock(at(1168), at(1215), 0.5); kits("hand_slap", (1191,), 0.4); [(fx(tap(), at(f), -0.3, 0.55)) for f in (1188, 1191, 1197, 1200, 1203, 1209, 1212)]; cues.append("| sfx | the telegraph key taps | 39.60-40.40 s |"); fx(G.oof(r), at(1172), -0.3, 0.4)
sea(1215, 1259, 0.35); kit("paper_rustle", 1217, 0.7, 0.1, "the telegram"); fx(G.whoa(r, 120, 0.7), at(1228), 0.0, 0.5); yay(1232, 4, 0.55); bed(G.applause(0.7, r, 5), at(1236), at(1259), 0.4)
sea(1259, 1336, 0.6); kits("splash_small", range(1264, 1334, 13), 0.5, 0.0, "he paddles"); yay(1264, 4, 0.4); bed(G.applause(1.6, r, 8), at(1284), at(1334), 0.35); fx(horn(0.6, 160), at(1262), -0.3, 0.35); sea(1336, 1379, 0.45); bed(G.crickets(1.2, r), at(1336), at(1379), 0.1); fx(G.whoa(r, 110, 0.9), at(1350), 0.0, 0.5, name="a long yawn"); cr(1342, 0.4, 0.4)
sea(1379, 1427, 0.6); kit("flag", 1380, 0.7, -0.2, "the sail fills"); bed(G.flag_flutter(1.5, r), at(1382), at(1425), 0.5); yay(1390, 3, 0.4); kits("splash_small", (1390, 1402, 1414), 0.4)
sea(1427, 1468, 0.3); fx(horn(0.8, 110), at(1428), 0.2, 0.5, name="a ship of today"); kits("hand_slap", (1430, 1436), 0.35); [fx(squeak(0.12, 620), at(f), 0.0, 0.4) for f in (1446, 1452)]; yay(1450, 1, 0.4); sea(1468, 1515, 0.6); kit("splash_big", 1470, 0.7); yay(1474, 3, 0.45)
sea(1515, 1642, 0.3); [fx(giggle(4, q), at(f), p, 0.5) for f, q, p in ((1517, 420, 0.3), (1530, 600, -0.3))]; kits("step_metal", range(1519, 1576, 9), 0.22, -0.2, "they dance"); bed(G.applause(0.7, r, 3), at(1554), at(1577), 0.4); kit("cloth_move", 1590, 0.5); fx(squeak(0.2, 500), at(1594), 0.0, 0.7, name="a rubber squeak under the boat"); oohs(1602, 2, 0.5); fx(pop_snd(), at(1604), 0.0, 0.6); yay(1614, 1, 0.45); kit("hand_slap", 1618, 0.5, 0.3, "he slaps his own forehead"); fx(giggle(4, 400), at(1622), -0.3, 0.6)
mix = src[src.index("# ---------------------------------------------------------------- mix"):].replace("env = np.abs(voice[0])", "mus = up(mus, [(383, 412, -5), (1168, 1215, -5), (1578, 1606, -5), (1612, 1642, 4)]); sfx = up(sfx, [(833, 845, 4)])\nenv = np.abs(voice[0])", 1)
exec(mix)
