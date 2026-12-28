// "The Man Who Wore a Rock" (Simeon Ellerton of Crayke, England, 1700s): timeline, places, cameras and lens, timed to the voice
// (shorts/ellerton/voice/captions.json, ElevenLabs Adam, 64.5 s). Clean cuts, a new framing about every 2 s, moves land and hold; the music beats every 16 frames.
export const FPS = 30;
export const TOTAL = 1935; // 64.5 s
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
const SETS = ["moor", "green", "sky", "plat", "study", "map", "london", "field", "hill", "inn", "yard", "ridge", "cot"] as const;
export type Set = (typeof SETS)[number];
export const INSIDE: Record<string, boolean> = { study: true, cot: true, map: true };
export const ORIGIN = Object.fromEntries(SETS.map((k, i) => [k, [6000 * i, 0, 0]])) as Record<Set, V3>;
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** the ground: flat round the roads of the moor, rising behind them; the hill he climbs; the crest of the ridge */
export const moorY = (x: number, z: number) => (z > -3.2 ? 0 : 2.8 * smooth((-z - 3.2) / 22) * (0.2 + 0.8 * smooth((Math.abs(x) - 3) / 8)) * (1 + 0.25 * Math.sin(x * 0.21) * Math.cos(z * 0.13)));
export const hillY = (x: number, z = 0) => 0.5 * x + 0.12 * Math.sin(x * 0.9) - 0.05 * Math.max(0, z - 1.2) - 0.02 * Math.max(0, -z - 2);
export const ridgeY = (x: number, z: number) => 0.18 * Math.sin(x * 0.35) - 0.34 * Math.max(0, Math.abs(z + 0.2) - 1.5) ** 1.15;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz: number; sunEl: number; storm?: number; fog?: [number, number]; disc?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "golden", "moor", "he walked fifty miles", { sunEl: 26 }], // 1
  [52, "golden", "moor", "with a rock on his head", { sunEl: 26 }], // 2
  [95, "day", "green", "and then he did it again"], // 3
  [168, "day", "green", "England, the 1700s"], // 4
  [230, "day", "green", "this is Simeon Ellerton"], // 5
  [288, "day", "green", "and everybody asked him"], // 6
  [328, "day", "green", "the same thing"], // 7
  [368, "day", "sky", "why?"], // 8
  [402, "day", "plat", "there were no trains"], // 9
  [462, "lamp", "study", "so when rich men needed something", { sunAz: 152, sunEl: 46 }], // 10
  [500, "lamp", "study", "from London", { sunAz: 152, sunEl: 46 }], // 11
  [534, "lamp", "study", "they sent Simeon", { sunAz: 152, sunEl: 46 }], // 12
  [574, "lamp", "map", "two hundred miles there"], // 13
  [621, "day", "london", "two hundred miles back"], // 14
  [667, "day", "moor", "on foot"], // 15
  [702, "day", "field", "he went shopping"], // 16
  [772, "day", "field", "for a rock"], // 17
  [805, "day", "field", "and only"], // 18
  [833, "day", "field", "the best one would do"], // 19
  [890, "day", "field", "he put it on his head"], // 20
  [928, "day", "field", "and he walked"], // 21
  [961, "day", "hill", "up the hills"], // 22
  [996, "night", "inn", "through the rain", { sunEl: 48 }], // 23
  [1033, "golden", "yard", "all the way home", { sunEl: 28 }], // 24
  [1087, "day", "yard", "at home"], // 25
  [1104, "golden", "yard", "the pile", { sunEl: 30 }], // 26
  [1121, "night", "yard", "got", { sunEl: 48 }], // 27
  [1138, "day", "yard", "bigger"], // 28
  [1155, "golden", "yard", "and bigger", { sunEl: 34 }], // 29
  [1173, "day", "yard", "and bigger still"], // 30
  [1191, "day", "yard", "one day he had enough"], // 31
  [1260, "day", "yard", "enough for a house"], // 32
  [1312, "day", "yard", "he built it"], // 33
  [1334, "day", "yard", "himself"], // 34
  [1371, "golden", "ridge", "his whole house", { sunEl: 34 }], // 35
  [1445, "golden", "ridge", "on his head", { sunEl: 34 }], // 36
  [1486, "lamp", "cot", "so now he could stop", { sunAz: 152, sunEl: 46 }], // 37
  [1530, "lamp", "cot", "right?", { sunAz: 152, sunEl: 46 }], // 38
  [1563, "day", "moor", "walking without a rock"], // 39
  [1605, "day", "moor", "felt wrong"], // 40
  [1642, "day", "moor", "so he picked one up"], // 41
  [1678, "golden", "moor", "and kept going", { sunEl: 30 }], // 42
  [1717, "golden", "ridge", "and when people asked him why", { sunEl: 34 }], // 43
  [1767, "golden", "ridge", "he always gave", { sunEl: 34 }], // 44
  [1803, "golden", "ridge", "the same answer", { sunEl: 34 }], // 45
  [1842, "golden", "ridge", "to keep my hat on", { sunEl: 34 }], // 46
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 128, sunEl: 40, ...o }));
/** clean cuts only: every dissolve between two busy pictures turned to mud */
export const XFADE: Record<number, number> = {};
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) { const x = XFADE[s.id]; if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }]; }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- where he is (cast and camera share these) ----------------
const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
/** one step takes a beat (16 frames) and 0.72 m */
export const STEP = 0.045;
export const Z1 = (f: number) => -9 + STEP * f, X2 = (f: number) => 12 + STEP * (f - 52);
/** he drops the first rock at 107, zips off at 124, is back from the other side at 146 with a bigger one */
export const X3 = (f: number) => (f < 104 ? lerp(-0.7, 0, smooth(seg(f, 95, 104))) : f < 124 ? 0 : f < 144 ? 3.4 * seg(f, 124, 139) ** 1.6 : -3.2 + 2.95 * (1 - (1 - seg(f, 144, 161)) ** 2));
export const X4 = (f: number) => -3.4 + STEP * (f - 168), X5 = 15.7, X6 = (f: number) => 4.9 + STEP * (f - 288), X7 = -9.35, Z7 = (f: number) => -3.4 + STEP * (f - 328);
/** the walk over the map: from his village at the top to London at the bottom, in a bow */
export const P13 = (f: number): V3 => { const u = seg(f, 578, 616); return [lerp(-1.5, 1.35, u) + 0.75 * Math.sin(u * 6.28), 0.03, lerp(-6.2, 1.9, u)]; };
export const X15 = (f: number) => 20 + STEP * 0.9 * (f - 667), X16 = (f: number) => -4.6 + STEP * (f - 702);
export const X22 = (f: number) => STEP * 0.86 * (f - 961), X23 = (f: number) => -1.7 + STEP * (f - 996);
export const X24 = (f: number) => (f < 1057 ? lerp(-3.0, -0.6, seg(f, 1033, 1057)) : -0.6);
export const X35 = (f: number) => STEP * 0.8 * (f - 1371), X39 = (f: number) => -22 + STEP * 0.8 * (f - 1563), Z42 = (f: number) => -4.4 - STEP * (f - 1678);
/** the gust that takes every hat but two */
export const GUST = 1874;
/** the corner of the yard where he lays the first stones */
export const X33 = 5.6;
/** where the end plays: a windy place on the ridge */
export const RX = -16;
/** how hard it blows, 0..1 */
export const windAt = (id: number, f: number) => (id === 46 ? 0.16 + 0.84 * smooth((f - GUST + 4) / 9) : id >= 43 ? 0.16 + 0.04 * Math.sin(f * 0.2) : id === 39 || id === 41 ? 0.2 : 0);
/** the mound the best rock lies on */
export const MOUND = (x: number, z: number) => 0.9 * Math.max(0, 1 - ((x - 12) / 2.7) ** 2 - ((z + 3) / 1.9) ** 2);
/** the house goes up on three beats */
export const RISE = [1336, 1344, 1352];

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
const at = (i: number) => SHOTS[i - 1].a, sway = (f: number) => 0.006 * Math.sin(f * 0.045), g2 = (f: number, a: number, n: number) => glide((f - a) / n);
/** move, land, hold: from p0 to p1 in n frames (starting d frames into the shot), then only a tiny drift */
const mv = (set: Set, i: number, p0: V3, l0: V3, p1: V3, l1: V3, fov: number, n: number, d = 0, roll = 0) => (f: number): Shot => {
  const o = ORIGIN[set], u = g2(f, at(i) + d, n), p = lerp3(p0, p1, u), l = lerp3(l0, l1, u), k = 1 - 0.0005 * (f - at(i)), dx = 0.05 * Math.sin((f - at(i)) * 0.035);
  return { pos: [o[0] + l[0] + (p[0] - l[0]) * k + dx, l[1] + (p[1] - l[1]) * k, l[2] + (p[2] - l[2]) * k], look: [o[0] + l[0], l[1], l[2]], fov, roll: roll + sway(f) };
};
const free = (set: Set, P: (f: number) => V3, L: (f: number) => V3, fov = 50, roll: number | ((f: number) => number) = 0) => (f: number): Shot => { const o = ORIGIN[set][0], p = P(f), l = L(f); return { pos: [p[0] + o, p[1], p[2]], look: [l[0] + o, l[1], l[2]], fov, roll: (typeof roll === "number" ? roll : roll(f)) + sway(f) }; };
const CAMF: ((f: number) => Shot)[] = [
  /* 1 */ free("moor", (f) => [lerp(0.28, 0.08, g2(f, 0, 44)), lerp(0.5, 1.0, g2(f, 0, 44)), Z1(f) + lerp(3.3, 3.5, g2(f, 0, 44))], (f) => [0, lerp(1.5, 1.44, g2(f, 0, 44)), Z1(f)], 50, -0.03),
  /* 2 */ free("moor", (f) => [X2(f) + lerp(0.7, 0.25, g2(f, 52, 24)), lerp(1.0, 1.28, g2(f, 52, 24)), 3.0], (f) => [X2(f) + 0.06, 1.44, 0], 50, 0.02),
  /* 3 */ mv("green", 3, [0.45, 1.4, 4.9], [0.05, 1.5, 0], [0, 1.5, 5.4], [0, 1.56, -0.2], 50, 22),
  /* 4 */ mv("green", 4, [-2.8, 10.5, 19], [0.6, 3.4, -8], [0.4, 3.9, 13.4], [0.6, 2.9, -6], 50, 50),
  /* 5 */ mv("green", 5, [X5 + 0.7, 0.75, 3.5], [X5 + 0.02, 1.5, 0], [X5 + 0.08, 1.05, 3.2], [X5, 1.54, 0], 50, 22),
  /* 6 */ free("green", (f) => [X6(f) + lerp(1.1, 0.4, g2(f, 288, 26)), 1.5, 5.3], (f) => [X6(f) + 0.35, 1.32, -0.2]),
  /* 7 */ free("green", (f) => [X7 + lerp(0.6, 0.1, g2(f, 328, 24)), 1.35, Z7(f) + lerp(5.1, 4.5, g2(f, 328, 26))], (f) => [X7 + 0.02, 1.5, Z7(f)]),
  /* 8 */ free("sky", () => [0, 30, 2.6], () => [0, 30, 0], 50, (f) => lerp(-0.16, 0.05, g2(f, 368, 30))),
  /* 9 */ mv("plat", 9, [-0.3, 1.75, 4.6], [-0.05, 1.7, -0.6], [0.05, 1.7, 5.9], [0, 1.85, -0.8], 50, 24, 4),
  /* 10 */ mv("study", 10, [-0.9, 1.7, 4.1], [-0.1, 1.34, -0.2], [-0.12, 1.6, 3.65], [-0.02, 1.28, -0.1], 50, 24),
  /* 11 */ mv("study", 11, [0.7, 1.25, 2.7], [0.1, 2.0, -1.0], [0.24, 1.35, 3.0], [0.14, 2.02, -1.0], 50, 24),
  /* 12 */ mv("study", 12, [0.3, 1.2, 4.2], [0.05, 1.35, 0], [0, 1.35, 4.5], [0.05, 1.3, 0], 50, 16),
  /* 13 */ free("map", (f) => { const p = P13(f); return [p[0] * 0.7 + lerp(0.7, 0.25, g2(f, 574, 30)) + 0.4 * g2(f, 598, 16), lerp(2.9, 2.1, g2(f, 574, 40)), p[2] + lerp(4.2, 3.6, g2(f, 574, 40))]; }, (f) => { const p = P13(f); return [p[0] * 0.8 + 0.1 + 0.42 * g2(f, 598, 16), lerp(0.35, 0.62, g2(f, 574, 40)), p[2] - 0.3]; }),
  /* 14 */ mv("london", 14, [0.8, 1.2, 4.9], [0.1, 1.6, -0.5], [0.06, 1.35, 5.6], [0, 1.72, -0.8], 50, 40),
  /* 15 */ free("moor", (f) => [X15(f) + lerp(0.35, 0.1, g2(f, 667, 18)), 0.36, 1.5], (f) => [X15(f) + 0.06, 0.36, 0], 50, -0.03),
  /* 16 */ free("field", (f) => [X16(f) + lerp(1.3, 0.45, g2(f, 702, 40)), 1.5, 4.75], (f) => [X16(f) + 0.4, 1.4, -0.4]),
  /* 17 */ mv("field", 17, [2.9, 1.1, 3.9], [1.75, 1.05, -0.3], [2.1, 1.3, 3.7], [1.75, 1.12, -0.4], 50, 16),
  /* 18 */ mv("field", 18, [1.75, 1.4, 3.1], [2.0, 1.3, 0], [2.0, 1.35, 2.8], [2.0, 1.3, 0], 50, 14),
  /* 19 */ mv("field", 19, [12.25, 0.75, 4.0], [12, 1.45, -2.6], [12, 1.25, 2.7], [12, 1.62, -2.6], 50, 34, 2),
  /* 20 */ mv("field", 20, [12.7, 1.1, 3.6], [12, 1.25, 0], [12.05, 1.2, 4.0], [12, 1.42, 0], 50, 20),
  /* 21 */ mv("field", 21, [16.42, 1.72, 4.25], [16.2, 1.46, -5], [16.2, 1.8, 4.7], [16.2, 1.5, -5], 50, 26),
  /* 22 */ free("hill", (f) => [X22(f) + 0.35, hillY(X22(f)) + 1.55, 4.9], (f) => [X22(f) + 0.12, hillY(X22(f)) + 1.22, 0], 50, -0.04),
  /* 23 */ free("inn", (f) => [X23(f) + lerp(0.7, 0.2, g2(f, 996, 24)), 1.4, 4.9], (f) => [X23(f) + 0.1, 1.4, -0.2]),
  /* 24 */ mv("yard", 24, [-1.6, 1.4, 5.2], [-1.0, 1.6, -0.4], [0.05, 1.6, 5.9], [0, 1.72, -0.8], 50, 28),
  ...[25, 26, 27, 28, 29, 30].map((i, k) => { const z = [4.7, 4.95, 5.3, 5.7, 6.1, 6.6][k], y = [1.62, 1.68, 1.75, 1.85, 1.95, 2.05][k]; return mv("yard", i, [0, 1.8, z], [0, y, -1.4], [0, 1.8, z - 0.08], [0, y, -1.4], 50, 17); }),
  /* 31 */ free("yard", (f) => { const u = g2(f, 1219, 22); return [lerp(0.28, 1.15, u), lerp(3.55, 1.1, u ** 2.4), lerp(1.2 - 0.004 * (f - 1191), 6.6, u)]; }, (f) => { const u = g2(f, 1219, 22); return [lerp(-0.08, 0.16, u), lerp(3.92, 2.55, u), -1.4]; }),
  /* 32 */ mv("yard", 32, [0.4, 1.6, 5.5], [0, 1.6, -1.4], [-0.1, 1.6, 4.9], [-0.12, 1.6, -1.4], 50, 30),
  /* 33 */ mv("yard", 33, [X33 + 0.7, 0.62, 3.7], [X33 + 0.1, 1.3, 0], [X33 + 0.2, 0.72, 3.4], [X33 + 0.08, 1.26, 0], 50, 14),
  /* 34 */ mv("yard", 34, [0, 1.8, 6.7], [0, 2.1, -1.4], [0, 1.9, 7.6], [0, 2.3, -1.4], 50, 26),
  /* 35 */ free("ridge", (f) => [X35(f) + lerp(0.4, -0.1, g2(f, 1383, 26)), lerp(0.7, 1.7, g2(f, 1383, 26)), lerp(2.1, 7.8 - 0.004 * (f - 1409), g2(f, 1383, 26))], (f) => [X35(f) + lerp(0, -0.06, g2(f, 1383, 26)), lerp(0.7, 2.36, g2(f, 1383, 26)), 0]),
  /* 36 */ mv("ridge", 36, [1.95, 0.8, 4.7], [1.5, 1.78, 0], [1.55, 1.0, 5.2], [1.5, 1.74, 0], 50, 22),
  /* 37 */ mv("cot", 37, [1.2, 1.6, 5.1], [0, 0.98, 0], [0.12, 1.35, 4.65], [0, 0.98, 0], 50, 28),
  /* 38 */ mv("cot", 38, [0.3, 1.2, 3.9], [0, 1.14, 0.2], [0, 1.2, 3.5], [0, 1.16, 0.2], 50, 28),
  /* 39 */ free("moor", (f) => [X39(f) + lerp(0.9, 0.3, g2(f, 1563, 26)), 1.5, 5.0], (f) => [X39(f) + 0.15, 1.32, 0]),
  /* 40 */ mv("moor", 40, [-19.3, 1.1, 4.5], [-19.75, 1.6, 0], [-19.72, 1.3, 4.7], [-19.72, 1.62, 0], 50, 20),
  /* 41 */ mv("moor", 41, [-19.0, 1.5, 3.9], [-19.8, 1.2, 0], [-19.7, 1.3, 3.3], [-19.8, 1.45, 0], 50, 18),
  /* 42 */ free("moor", (f) => [lerp(0.9, 0.35, g2(f, 1678, 30)), lerp(1.2, 1.6, g2(f, 1678, 30)), lerp(-0.6, -1.0, g2(f, 1678, 38))], (f) => [0.1, 1.2, Z42(f) - 1.2]),
  /* 43 */ mv("ridge", 43, [RX - 1.2, 1.1, 6.3], [RX, 1.75, 0], [RX - 0.1, 1.62, 5.7], [RX + 0.02, 1.62, 0], 50, 32),
  /* 44 */ mv("ridge", 44, [RX + 0.6, 0.8, 4.0], [RX + 0.02, 1.6, 0], [RX + 0.06, 0.95, 3.75], [RX + 0.02, 1.56, 0], 50, 24),
  /* 45 */ mv("ridge", 45, [RX + 0.4, 1.78, 4.0], [RX + 0.06, 1.52, 0], [RX + 0.1, 1.62, 3.6], [RX + 0.05, 1.5, 0], 50, 28),
  /* 46 */ /* his face; out to the whole ridge for the gust; back in to him, the boy and the faces in the wind */ free("ridge", (f) => { const u = g2(f, 1866, 17), v = g2(f, 1898, 22), d = 0.0006 * (f - 1842); return [RX + lerp(0.05, lerp(0.4, 0.02, v), u), lerp(1.55, lerp(1.7, 1.6, v), u), lerp(2.75 - d, lerp(6.4, 5.3, v) - 0.004 * Math.max(0, f - 1884), u)]; }, (f) => { const u = g2(f, 1866, 17), v = g2(f, 1898, 22); return [RX + lerp(0, lerp(0.36, 0.0, v), u), lerp(1.53, lerp(1.88, 1.62, v), u), 0]; }),
];
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[0, 0.8], [16, 0.8], [32, 0.8], [48, 0.8], [107, 3], [113, 1.2], [160, 1.4], [275, 1.4], [672, 0.7], [688, 0.7], [917, 2.8], [923, 1.2], [1062, 2.4], [1099, 1.6], [1115, 1.6], [1131, 1.6], [1147, 1.8], [1163, 2], [1181, 2.4], [1244, 0.8], [1336, 1.4], [1344, 1.6], [1352, 2.2], [1455, 1], [1471, 1.4], [1663, 2.2], [1874, 1]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c: Cam = { fov: 50, roll: 0, ...CAMF[id - 1](f) }, a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m * 0.5, c.look[1] + m, c.look[2] + (d[0] / hh) * m * 0.5], roll: c.roll + a * 0.003 };
};

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([15, 18, 33, 38, 45]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: CLOSE.has(id) ? 1.5 : 0.7 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = 0;
