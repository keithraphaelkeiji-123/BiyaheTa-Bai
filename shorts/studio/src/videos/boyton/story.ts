// Paul Boyton, the man who jumped off his own ship (1874): timeline, places, cameras and lens, timed to the voice
// (shorts/boyton/voice/captions.json, Kokoro am_adam, 53.5 s). Clean cuts, moves land and hold.
import { SeaDef, seaH } from "./sea";
import { SEA_OF } from "./seadefs";
export const FPS = 30;
export const TOTAL = 1642; // 54.7 s
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
const SETS = ["ship", "sea", "cove", "office", "channel", "now"] as const;
export type Set = (typeof SETS)[number];
export const INSIDE: Record<string, boolean> = { office: true };
export const ORIGIN = Object.fromEntries(SETS.map((k, i) => [k, [6000 * i, 0, 0]])) as Record<Set, V3>;
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz: number; sunEl: number; fog?: [number, number]; disc?: number; what: string };
const IN = { sunAz: 142, sunEl: 52 }, NT = { sunAz: 62, sunEl: 34 }, GO = { sunAz: 118, sunEl: 20 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "ship", "Paul Boyton hid on a steamship"], // 1
  [38, "day", "ship", "just so he could jump off it", { sunAz: 130, sunEl: 44 }], // 2
  [104, "day", "sea", "in October 1874", { sunAz: 110, sunEl: 36 }], // 3
  [144, "night", "ship", "the captain found him", NT], // 4
  [190, "night", "ship", "under a lifeboat, dressed in rubber", NT], // 5
  [252, "day", "ship", "he wanted to get off right there"], // 6
  [299, "day", "sea", "250 miles from land", { sunAz: 110, sunEl: 40 }], // 7
  [363, "day", "ship", "the captain said no"], // 8
  [416, "day", "ship", "you see, the suit had"], // 9
  [450, "day", "ship", "five pockets of air"], // 10
  [493, "day", "sea", "blow them up, and you float like a cork", { sunAz: 110, sunEl: 40 }], // 11
  [557, "golden", "sea", "it was made to save people from sinking ships", GO], // 12
  [632, "day", "ship", "Paul just had to prove it worked"], // 13
  [691, "golden", "ship", "so near Ireland", GO], // 14
  [724, "golden", "ship", "the captain finally gave in", GO], // 15
  [777, "night", "ship", "Paul went over the side", NT], // 16
  [827, "night", "sea", "at night, with a storm coming", NT], // 17
  [872, "night", "sea", "the waves threw him around for hours", { ...NT, sunAz: 40 }], // 18
  [942, "night", "sea", "he just lay on his back", NT], // 19
  [979, "night", "sea", "and paddled, feet first", { ...NT, sunAz: 40 }], // 20
  [1027, "golden", "cove", "a man made of rubber walked out of the sea", { sunAz: 62, sunEl: 20 }], // 21
  [1106, "golden", "cove", "into a tiny Irish village", { sunAz: 120, sunEl: 24 }], // 22
  [1168, "lamp", "office", "he sent the captain a telegram", IN], // 23
  [1215, "day", "ship", "still alive"], // 24
  [1259, "day", "channel", "the next year he floated from France to England", { sunAz: 120, sunEl: 36 }], // 25
  [1336, "night", "channel", "twenty three and a half hours", NT], // 26
  [1379, "golden", "channel", "with a sail on his foot", GO], // 27
  [1427, "day", "now", "today ships still carry suits that keep you floating"], // 28
  [1468, "day", "sea", "keep you floating", { sunAz: 110, sunEl: 40 }], // 29
  [1515, "day", "now", "and nobody has to hide"], // 30
  [1578, "day", "now", "under a lifeboat to wear one"], // 31
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 128, sunEl: 42, ...o }));
/** clean cuts only: every dissolve between two busy pictures turned to mud */
export const XFADE: Record<number, number> = {};
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) { const x = XFADE[s.id]; if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }]; }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- the water of every shot, and what floats on it (cast, camera and sets share these) ----------------
const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
/** the big wave of shot 18 rolls in from behind him, lifts him and goes on */
export const seaFor = (id: number, f: number): SeaDef => { const D = SEA_OF[SHOTS[id - 1].set] ?? SEA_OF.sea;
  if (id === 12) return { ...D, amp: 1.5 }; if (id === 16 || id === 14 || id === 15) return { ...D, amp: id === 16 ? 2.4 : 1.1 }; if (id === 17) return { ...D, amp: 2.2 };
  if (id === 18) return { ...D, amp: 2.4, roll: { x: 0, z: -19 + 21 * seg(f, 872, 944), d: 0, h: 5.2, l: 5.2 } }; if (id === 19 || id === 20) return { ...D, amp: 2.2 }; if (id === 3) return { ...D, amp: 1.5 }; if (id === 7) return { ...D, amp: 1.7 }; if (id === 11 || id === 29) return { ...D, amp: 0.8 }; if (id === 26) return { ...D, amp: 1.2 }; return D; };
export const HW = (id: number, x: number, z: number, f: number) => seaH(seaFor(id, f), x, z, f);
/** smoothed height: heavy things and the camera do not follow every small wave */
export const HS = (id: number, x: number, z: number, f: number, r = 2) => (HW(id, x, z, f) * 2 + HW(id, x + r, z, f) + HW(id, x - r, z, f) + HW(id, x, z + r, f) + HW(id, x, z - r, f)) / 6;
/** the steamer on the open sea: [x, y, z, turn, pitch (bow up), roll] */
export const shipPose = (id: number, f: number): [number, number, number, number, number, number] => { const s = f / 30, b = 4.2 + 0.35 * Math.sin(s * 1.1), p = 0.025 * Math.sin(s * 0.9 + 1), r = 0.05 * Math.sin(s * 0.8);
  if (id === 3) return [-10 + 0.09 * (f - 104), b, -56, 0.62, p * 1.6, r]; if (id === 7) return [0.04 * (f - 299), b, 0, 0.5, p, r]; if (id === 12) { const u = seg(f, 557, 632); return [-3, lerp(1.2, -5.2, u), -62, 0.5, lerp(0.34, 0.58, u), lerp(0.16, 0.3, u)]; }
  if (id === 17) return [6 + 0.1 * (f - 827), b + 0.3 * Math.sin(s * 1.7), -17, 0.12, p * 2, r * 1.6]; if (id === 11) return [30, b, -130, 0.3, p, r]; return [0, -60, -400, 0, 0, 0]; };
/** his way over the side (shots 2 and 16): seconds of flight in frames, from the rail into the water */
export const JUMP2 = (f: number): V3 => { const u = (f - 50) / 30; if (u < 0) return [0, 1.02, -4.05]; return [0, 1.02 + 2.7 * u - 3.2 * u * u, -4.05 - 2.4 * u]; };
export const JUMP16 = (f: number): V3 => { const u = (f - 792) / 30; if (u < 0) return [6.4, 1.02, -4.05]; return [6.4, 1.02 + 2.5 * u - 4.4 * u * u, -4.05 - 1.9 * u]; };
export const SPLASH17 = 836, SWIM = { 11: [0, 0], 19: [0, 0], 20: [0, 0], 25: [0, 0], 26: [0, 0], 27: [0, 0] } as Record<number, [number, number]>;
/** he wades out of the sea: z at frame f */
export const WADE = (f: number) => -7.6 + 0.092 * (f - 1027);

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
/** a camera that rides on the water with him */
const ride = (id: number, P: (f: number) => V3, L: (f: number) => V3, k = 0.75, roll = 0) => free(SHOTS[id - 1].set, (f) => { const p = P(f), h = HS(id, 0, 0, f, 3) * k; return [p[0], p[1] + h, p[2]]; }, (f) => { const l = L(f), h = HS(id, 0, 0, f, 3) * k; return [l[0], l[1] + h, l[2]]; }, 50, (f) => roll + 0.03 * Math.sin(f * 0.07));
const CAMF: ((f: number) => Shot)[] = [
  /* 1 */ mv("ship", 1, [1.5, 0.95, 0.1], [0.75, 0.85, -2.0], [3.0, 1.3, 1.3], [0.75, 1.1, -2.1], 50, 30),
  /* 2 */ free("ship", (f) => [lerp(1.9, 2.6, g2(f, 38, 50)), lerp(-1.2, -2.7, g2(f, 46, 40)), lerp(-9.2, -11.2, g2(f, 38, 50))], (f) => [0.1, lerp(1.3, -2.4, g2(f, 56, 44)), lerp(-4.4, -7.2, g2(f, 54, 42))], 50, 0.04),
  /* 3 */ free("sea", (f) => [lerp(9, 2, g2(f, 104, 36)), lerp(1.7, 2.6, g2(f, 104, 36)), lerp(6, 9, g2(f, 104, 36))], () => [-8, 6.5, -56]),
  /* 4 */ mv("ship", 4, [2.4, 1.5, 1.7], [0.5, 1.0, -1.6], [1.0, 1.5, 2.7], [0.5, 1.0, -1.7], 50, 26),
  /* 5 */ mv("ship", 5, [0.5, 0.95, 1.1], [0.1, 0.95, -1.5], [0.1, 1.2, 3.1], [0.05, 1.05, -1.5], 50, 24, 8),
  /* 6 */ mv("ship", 6, [8.0, 1.3, 1.1], [6.5, 1.1, -2.7], [7.0, 1.45, 2.1], [6.4, 1.15, -2.8], 50, 20),
  /* 7 */ free("sea", (f) => [lerp(16, 46, g2(f, 299, 50)), lerp(11, 46, g2(f, 299, 50)), lerp(26, 82, g2(f, 299, 50))], (f) => [0, lerp(5, 2, g2(f, 299, 50)), 0]),
  /* 8 */ mv("ship", 8, [6.0, 1.15, 0.0], [6.35, 1.15, -2.7], [6.3, 1.2, -0.5], [6.4, 1.2, -2.7], 50, 16),
  /* 9 */ mv("ship", 9, [0.3, 1.0, 0.9], [-3, 0.95, -0.2], [0.1, 1.15, 0.4], [-3, 1.0, -0.2], 50, 20),
  /* 10 */ mv("ship", 10, [-1.0, 1.1, -0.7], [-3, 0.95, -0.2], [0.5, 1.25, -0.5], [-3, 1.0, -0.2], 50, 24),
  /* 11 */ ride(11, (f) => [lerp(1.3, 0.5, g2(f, 493, 34)), lerp(0.85, 1.15, g2(f, 493, 34)), lerp(3.4, 4.5, g2(f, 493, 34))], () => [0.05, 0.62, 0], 0.7),
  /* 12 */ free("sea", (f) => [lerp(2.0, 0.5, g2(f, 557, 44)), lerp(1.5, 2.0, g2(f, 557, 44)), lerp(4.2, 6.0, g2(f, 557, 44))], () => [-0.2, 2.6, -12]),
  /* 13 */ mv("ship", 13, [6.8, 0.7, 0.3], [6.4, 1.1, -2.7], [6.5, 1.0, 0.0], [6.4, 1.15, -2.7], 50, 22),
  /* 14 */ free("ship", (f) => [lerp(7.5, 6.8, g2(f, 691, 28)), lerp(2.0, 1.75, g2(f, 691, 28)), 0.3], () => [6.6, 1.75, -6]),
  /* 15 */ mv("ship", 15, [7.0, 1.2, -0.1], [6.4, 1.15, -2.7], [6.6, 1.35, 0.7], [6.35, 1.2, -2.7], 50, 22),
  /* 16 */ free("ship", (f) => [lerp(7.6, 6.7, g2(f, 777, 28)), lerp(1.8, 2.9, g2(f, 786, 30)), lerp(0.1, -1.3, g2(f, 786, 30))], (f) => [6.4, lerp(1.45, 0.3, g2(f, 796, 24)), lerp(-4.1, -5.0, g2(f, 794, 24))]),
  /* 17 */ free("sea", (f) => [lerp(-1.4, -0.9, g2(f, 827, 30)), 1.25 + 0.5 * HS(17, 0, 0, f, 3), 5.6], (f) => [lerp(0.6, 0.3, g2(f, 827, 30)), lerp(2.6, 1.7, g2(f, 830, 22)), -3], 50, 0.03),
  /* 18 */ free("sea", (f) => [lerp(-2.4, -1.5, g2(f, 872, 50)), 1.6 + 0.35 * HS(18, 0, 6, f, 4), 9.6], (f) => [0, 1.0 + 0.62 * HS(18, 0, 0, f, 2), 0], 50, (f) => 0.07 * Math.sin((f - 872) * 0.06)),
  /* 19 */ ride(19, (f) => [lerp(1.3, 0.5, g2(f, 942, 30)), lerp(3.1, 2.7, g2(f, 942, 30)), lerp(1.5, 1.1, g2(f, 942, 30))], () => [0, 0.2, -0.75], 0.7),
  /* 20 */ ride(20, (f) => [lerp(-1.6, -0.7, g2(f, 979, 34)), lerp(2.2, 1.9, g2(f, 979, 34)), lerp(3.0, 3.9, g2(f, 979, 34))], () => [0.0, 0.5, 0], 0.7, -0.03),
  /* 21 */ free("cove", (f) => [lerp(1.2, 0.5, g2(f, 1027, 50)), lerp(0.8, 1.5, g2(f, 1027, 60)), WADE(f) + lerp(3.2, 5.6, g2(f, 1040, 62))], (f) => [0, lerp(0.35, 0.95, g2(f, 1027, 50)), WADE(f)]),
  /* 22 */ free("cove", (f) => [lerp(0.2, -0.5, g2(f, 1106, 36)), lerp(1.7, 2.3, g2(f, 1106, 36)), lerp(3.2, 1.0, g2(f, 1106, 36))], () => [-0.6, 2.2, 12]),
  /* 23 */ mv("office", 23, [0.6, 1.4, 2.0], [-0.15, 1.1, -0.8], [0.1, 1.45, 2.6], [-0.15, 1.2, -0.8], 50, 24),
  /* 24 */ mv("ship", 24, [6.8, 1.45, 0.2], [6.4, 1.2, -2.7], [6.35, 1.28, -0.1], [6.4, 1.15, -2.7], 50, 18),
  /* 25 */ free("channel", (f) => [lerp(-5, 0.6, g2(f, 1259, 54)), lerp(3.6, 1.7, g2(f, 1259, 54)), lerp(12, 6.0, g2(f, 1259, 54))], (f) => [lerp(1.5, 0.1, g2(f, 1259, 54)), lerp(3.0, 1.3, g2(f, 1259, 54)), lerp(-14, 0, g2(f, 1259, 54))]),
  /* 26 */ ride(26, (f) => [lerp(0.9, 0.4, g2(f, 1336, 26)), 1.05, lerp(3.4, 3.0, g2(f, 1336, 26))], () => [0, 0.66, 0], 0.7),
  /* 27 */ ride(27, (f) => [lerp(0.6, 1.3, g2(f, 1379, 30)), lerp(1.3, 1.7, g2(f, 1379, 30)), lerp(3.2, 4.6, g2(f, 1379, 30))], () => [-0.1, 0.85, 0.2], 0.7),
  /* 28 */ mv("now", 28, [0.9, 1.1, 1.9], [0.2, 1.15, -1.2], [0.1, 1.35, 2.5], [0, 1.25, -1.2], 50, 32),
  /* 29 */ ride(29, (f) => [lerp(1.4, 0.6, g2(f, 1468, 30)), lerp(1.5, 1.2, g2(f, 1468, 30)), lerp(4.6, 4.1, g2(f, 1468, 30))], () => [0, 0.5, 0], 0.7),
  /* 30 */ mv("now", 30, [-1.4, 1.5, 3.3], [-0.2, 1.25, -1.2], [-0.6, 1.4, 2.7], [-0.05, 1.2, -1.2], 50, 30),
  /* 31 */ mv("now", 31, [0.5, 1.0, 2.6], [0.1, 0.95, -1.7], [0.15, 0.95, 2.4], [0.0, 0.95, -1.9], 50, 30),
];
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[836, 2.2], [1186, 0.8]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c: Cam = { fov: 50, roll: 0, ...CAMF[id - 1](f) }, a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m * 0.5, c.look[1] + m, c.look[2] + (d[0] / hh) * m * 0.5], roll: c.roll + a * 0.003 };
};

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([1, 7, 9, 23]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: CLOSE.has(id) ? 1.6 : 0.7 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = 0;
