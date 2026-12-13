# 0-5 hook: a soaring fife tune over a warm pad; stab + timpani on 'neck'
note(I.pad([F(48), F(55), F(60), F(64)], 5.0, 0.14, r, att=0.6, rel=0.5, warm=1200), 0.0)
for k, m in enumerate([72, 76, 79, 84, 83, 79, 76, 79]): note(I.fife(F(m), 0.3, 0.32, r), 0.3 + 0.42 * k, 0.1)
stab(T_NECK, [44, 50, 56], 0.8); note(I.timpani(F(36), 0.9, r, dur=1.2), T_NECK)
sec("soaring fife; stab on 'neck'", 0, 5.0)
# 5-8.3 the landing and the mystery: glock sparkle, a mysterious minor chord
for j, m in enumerate([84, 88, 91]): note(I.glock(F(m), 0.4, r, dur=1.2), 5.75 + 0.08 * j, 0.15)
note(I.pad([F(45), F(52), F(57), F(60)], 2.6, 0.16, r, att=0.3, rel=0.8, warm=700), T_MYSTERY)
sec("glock on the landing; mystery chord", 5.0, 8.3)
# 8.3-14 autumn: a wistful music box; the birds vanish with a falling glock
for k, m in enumerate([76, 74, 72, 71, 72, 69, 67, 69]): note(I.musicbox(F(m), 0.3, r, dur=1.2), 8.4 + 0.55 * k, 0.15 * (-1) ** k)
for j, m in enumerate([96, 91, 88, 84]): note(I.glock(F(m), 0.35, r, dur=0.9), T_VANISH + 0.07 * j, 0.15)
note(I.pad([F(41), F(48), F(53)], 3.6, 0.1, r, att=0.4, rel=0.8, warm=600), 10.5)
sec("wistful music box; falling glock on 'vanished'", 8.4, 14.0)
# 14-27.2 the guesses: a cheeky tuba oompah; harp-ish plucks for Aristotle, bubbly plucks underwater, dreamy glock for the Moon
oompah(14.0, 20.0, ["C", "G7", "C", "G7", "F", "C"], 0.42, bpm=108, tune=[72, 74, 76, 72, 77, 76, 74, 72], lead="fife")
stab(T_TURNED, [48, 55, 60], 0.5, "horn")
for k in range(12): note(I.pluck(F([64, 67, 71, 74][k % 4] - 12 * (k % 2)), 0.4, r, dur=0.25, bright=0.5), 20.1 + 0.3 * k, 0.2 * (-1) ** k)
note(I.pad([F(52), F(59), F(64), F(71)], 3.4, 0.14, r, att=0.6, rel=0.8, warm=1800), 23.8)
for k, m in enumerate([84, 88, 91, 96, 91, 88]): note(I.glock(F(m), 0.35, r, dur=1.2), 24.0 + 0.4 * k, 0.15 * (-1) ** k)
stab(T_MOON, [52, 59, 64], 0.45, "horn")
sec("cheeky oompah; underwater plucks; dreamy Moon glock", 14.0, 27.2)
# 27.2-36.5 'but then': a drum, tense snare, the shot, the spear, Africa
note(I.timpani(F(38), 0.8, r, dur=1.0), 27.45)
for t, v in I.snare_roll(27.7, 29.1, 0.1, 0.45, r, rate=14): note(I.snare(v, r, dur=0.1, buzz=True), t, 0.0)
stab(T_SHOT, [38, 44, 50], 0.9); note(I.cymbal(0.6, r, dur=1.2), T_SHOT, 0.2)
note(I.pad([F(38), F(45), F(50)], 4.0, 0.12, r, att=0.4, rel=0.6, warm=500), 30.0)
stab(T_STUCK, [41, 47, 53], 0.6, "horn"); stab(T_GERMAN, [43, 49, 55], 0.5, "horn")
for k in range(6): note(I.timpani(F([38, 43][k % 2]), 0.35, r, dur=0.5), 34.0 + 0.4 * k)
stab(T_AFRICA, [45, 52, 57, 61], 0.75, "horn")
sec("drum; tense roll; shot stab; spear stabs; Africa brass", 27.4, 36.5)
# 36.5-41.2 the flight home: a heroic march; a big fanfare on 'survived'
oompah(36.6, 40.0, ["C", "G7", "C", "F", "G7", "C"], 0.55, bpm=124, tune=[67, 72, 76, 79, 76, 72, 74, 79], lead="horn", snare=True)
stab(T_SURVIVED, [48, 55, 60, 64, 67], 0.95); note(I.cymbal(0.7, r, dur=1.6), T_SURVIVED, 0.2)
for dt, m, d in [(0, 72, 0.15), (0.15, 76, 0.15), (0.3, 79, 0.6)]: note(I.brass(F(m - 12), d, 0.55, r, kind="horn"), T_SURVIVED + 0.1 + dt, 0.1)
sec("heroic march; fanfare on 'survived'", 36.6, 41.2)
# 41.2-48.9 the explanation: a low pulse; glock on 'physical evidence'; a stab when the scale tips
note(I.pad([F(41), F(48), F(53), F(57)], 7.6, 0.12, r, att=1.0, rel=0.5, warm=500), 41.2)
for k in range(9): note(I.timpani(F(41), 0.22 + (0.1 if k % 2 == 0 else 0), r, dur=0.6), 41.3 + k * 0.8)
for k, m in enumerate([65, 69, 72, 77]): note(I.glock(F(m), 0.5, r, dur=1.6), T_PHYS + k * 0.08, 0.15 * (-1) ** k)
stab(T_BEAT, [41, 48, 53, 57], 0.8)
sec("explanation pulse; glock on 'physical evidence'; stab on 'beat'", 41.2, 48.9)
# 48.9-61.7 the museum: a gentle music box; glock on 'Pfeilstorch'; a comic tuba sting on 'warning'
for k, m in enumerate([72, 76, 79, 77, 76, 74, 72, 74, 76, 72]): note(I.musicbox(F(m), 0.28, r, dur=1.2), 49.0 + 0.55 * k, 0.15 * (-1) ** k)
for j, m in enumerate([84, 88, 91]): note(I.glock(F(m), 0.4, r, dur=1.2), T_PFEIL + 0.08 * j, 0.15)
oompah(55.4, 58.8, ["C", "G7", "C", "G7"], 0.35, bpm=100, tune=[72, 71, 72, 74, 76, 74, 72, 67], lead="fife")
note(I.brass(F(31), 0.9, 0.7, r, kind="tuba", fall=-3.0), T_WARNING, 0.0); stab(T_WARNING + 0.6, [36, 43, 48], 0.55)
sec("museum music box; glock on 'Pfeilstorch'; tuba sting on 'warning'", 49.0, 61.7)

