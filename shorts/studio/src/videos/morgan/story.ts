// Garrett Morgan and his safety hood (Cleveland, 1916): timeline, places, cameras and lens, timed to the voice
// (shorts/morgan/voice/captions.json, Kokoro am_adam, 62.6 s). Clean cuts, a new framing about every 1.7 s, moves land and hold.
export const FPS = 30;
export const TOTAL = 1902; // 63.4 s
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
const SETS = ["tunnel", "cut", "crib", "shop", "burn", "office", "fair", "hall", "plant"] as const;
export type Set = (typeof SETS)[number];
export const INSIDE: Record<string, boolean> = { tunnel: true, cut: true, shop: true, burn: true, office: true };
export const ORIGIN = Object.fromEntries(SETS.map((k, i) => [k, [6000 * i, 0, 0]])) as Record<Set, V3>;
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz: number; sunEl: number; fog?: [number, number]; disc?: number; what: string };
const IN = { sunAz: 142, sunEl: 52 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "lamp", "tunnel", "he walked into a tunnel full of deadly gas", IN], // 1
  [61, "lamp", "tunnel", "with a bag on his head", IN], // 2
  [118, "day", "cut", "1916, deep under Lake Erie", { sunAz: 150, sunEl: 40 }], // 3
  [200, "lamp", "tunnel", "men digging a water tunnel", IN], // 4
  [233, "lamp", "tunnel", "hit a pocket of gas", IN], // 5
  [268, "lamp", "tunnel", "and it blew", IN], // 6
  [294, "night", "crib", "one rescue team went in", { sunEl: 46 }], // 7
  [343, "night", "crib", "then another", { sunEl: 46 }], // 8
  [363, "night", "crib", "most of them never came back", { sunEl: 46 }], // 9
  [425, "lamp", "shop", "so near dawn", IN], // 10
  [463, "lamp", "shop", "somebody called Garrett Morgan", IN], // 11
  [508, "day", "shop", "Garrett had invented a hood", IN], // 12
  [565, "day", "shop", "it looked ridiculous", IN], // 13
  [603, "lamp", "burn", "but in a fire, smoke rises", IN], // 14
  [660, "lamp", "burn", "and the good air hides down by the floor", IN], // 15
  [725, "day", "shop", "so he gave his hood a long tail", IN], // 16
  [778, "lamp", "burn", "to drink the good air", IN], // 17
  [820, "lamp", "burn", "it worked", IN], // 18
  [840, "day", "office", "but Garrett was Black", IN], // 19
  [884, "day", "office", "some people wouldn't buy it from him", IN], // 20
  [929, "day", "fair", "he hired a white actor"], // 21
  [984, "day", "fair", "to play the inventor"], // 22
  [1013, "day", "fair", "Garrett played the helper"], // 23
  [1045, "day", "fair", "and walked into the smoke himself"], // 24
  [1103, "golden", "crib", "but at the lake there was no actor", { sunEl: 24 }], // 25
  [1158, "golden", "crib", "Garrett pulled on his hood", { sunEl: 24 }], // 26
  [1198, "golden", "crib", "his brother pulled on another", { sunEl: 24 }], // 27
  [1238, "golden", "crib", "and down they went", { sunEl: 24 }], // 28
  [1272, "golden", "crib", "everybody waited", { sunEl: 24 }], // 29
  [1320, "lamp", "tunnel", "then a hood came out of the dark", IN], // 30
  [1375, "lamp", "tunnel", "with a man on its back", IN], // 31
  [1410, "golden", "crib", "they went in again", { sunEl: 24 }], // 32
  [1426, "day", "cut", "and again", { sunAz: 150, sunEl: 40 }], // 33
  [1455, "golden", "crib", "two men came out alive", { sunEl: 24 }], // 34
  [1508, "day", "hall", "other rescuers got the medals"], // 35
  [1565, "lamp", "shop", "some towns even canceled their orders", IN], // 36
  [1626, "day", "office", "once they saw who made the hood", IN], // 37
  [1680, "day", "plant", "but today"], // 38
  [1744, "day", "plant", "is named after Garrett Morgan"], // 39
  [1806, "day", "plant", "this time the right name is on the sign"], // 40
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

// ---------------- where things are (cast and camera share these) ----------------
const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
/** he walks 0.05 m a frame through the tunnel */
export const Z1 = (f: number) => -9 + 0.05 * f, Z30 = (f: number) => -13.5 + 0.105 * (f - 1320), X31 = (f: number) => -11 + 0.04 * (f - 1375);
/** the blast, the iron bucket in the shaft (height of its floor), the smoke line in the burning room, the sheet over the sign */
export const BLAST = 279, VEIL = 1772, SMOKE_Y = 1.02;
export const bucketY = (id: number, f: number) => (id === 7 ? 0.9 - 2.5 * smooth(seg(f, 312, 343)) : id === 8 ? 0.45 - 1.6 * smooth(seg(f, 345, 366)) : id === 9 ? -2.6 + 3.5 * smooth(seg(f, 364, 390)) : id === 28 ? 0.9 - 3.6 * smooth(seg(f, 1246, 1276)) : id === 32 ? 0.9 - 3 * seg(f, 1411, 1428) ** 1.6 : 0.9);
export const X24 = (f: number) => lerp(0.4, 3.3, smooth(seg(f, 1047, 1090)));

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
  /* 1 */ free("tunnel", (f) => [lerp(0.55, 0.2, g2(f, 0, 50)), lerp(0.55, 0.95, g2(f, 0, 50)), Z1(f) + lerp(2.9, 3.5, g2(f, 0, 50))], (f) => [0.02, lerp(1.2, 1.1, g2(f, 0, 50)), Z1(f)], 50, -0.03),
  /* 2 */ free("tunnel", (f) => [lerp(-0.5, -0.12, g2(f, 61, 22)), 1.25, Z1(f) + lerp(2.2, 1.85, g2(f, 61, 26))], (f) => [-0.06, 1.16, Z1(f)], 50, 0.02),
  /* 3 */ free("cut", (f) => [lerp(-4.2, 0.4, g2(f, 150, 46)), lerp(1.5, -14.4, g2(f, 150, 46)), lerp(13.5 - 0.012 * (f - 118), 9.6, g2(f, 150, 46))], (f) => [lerp(-4.0, 0.5, g2(f, 150, 46)), lerp(1.1, -14.55, g2(f, 150, 46)), 0]),
  /* 4 */ mv("tunnel", 4, [0.9, 1.5, 3.1], [0.1, 1.05, -1.8], [0.35, 1.3, 2.5], [0.02, 1.12, -1.8], 50, 24),
  /* 5 */ mv("tunnel", 5, [-0.5, 1.0, 2.5], [0.18, 1.15, -2.6], [-0.1, 1.05, 2.15], [0.2, 1.17, -2.6], 50, 16),
  /* 6 */ free("tunnel", (f) => [0.1, 1.15, 0.9 + 2.6 * (1 - (1 - seg(f, 277, 288)) ** 3)], () => [0, 1.25, -3], 50, (f) => 0.03 * Math.sin(f * 1.7) * Math.exp(-Math.max(0, f - 279) / 6)),
  /* 7 */ mv("crib", 7, [1.6, 2.5, 5.4], [0.1, 1.3, -1.6], [0.3, 2.15, 5.0], [0.0, 1.15, -1.6], 50, 30),
  /* 8 */ mv("crib", 8, [-0.5, 2.7, 1.7], [0, 1.25, -1.6], [-0.2, 2.5, 1.55], [0, 1.1, -1.6], 50, 14),
  /* 9 */ mv("crib", 9, [0.3, 1.9, 2.0], [0, 1.35, -1.6], [0.05, 1.7, 6.1], [0, 1.4, -1.6], 50, 26, 18),
  /* 10 */ mv("shop", 10, [-0.7, 1.35, 1.0], [-1.45, 1.2, -2.1], [-1.25, 1.25, 0.35], [-1.42, 1.17, -2.1], 50, 24),
  /* 11 */ mv("shop", 11, [-0.1, 1.5, 2.8], [-0.95, 1.2, -1.2], [-0.72, 1.35, 1.6], [-0.95, 1.18, -1.2], 50, 30),
  /* 12 */ mv("shop", 12, [-0.5, 1.2, 3.0], [-0.15, 1.3, -0.6], [-0.05, 1.3, 3.5], [0.1, 1.28, -0.6], 50, 24),
  /* 13 */ mv("shop", 13, [0.3, 1.2, 1.9], [0.15, 1.25, -0.4], [0.1, 1.45, 4.3], [0.05, 1.3, -0.4], 50, 18, 6),
  /* 14 */ mv("burn", 14, [0.7, 1.7, 5.5], [0.1, 1.5, -0.8], [0.05, 1.55, 4.9], [0, 1.45, -0.8], 50, 28),
  /* 15 */ free("burn", (f) => [lerp(0.1, 0.25, g2(f, 660, 34)), lerp(1.75, 0.52, g2(f, 662, 30)), lerp(4.2, 3.5, g2(f, 660, 40))], (f) => [lerp(0, 0.12, g2(f, 660, 34)), lerp(1.7, 0.72, g2(f, 662, 30)), -0.4]),
  /* 16 */ mv("shop", 16, [-0.9, 1.4, 3.9], [-0.45, 1.15, -0.4], [0.3, 1.4, 5.8], [0.35, 1.2, -0.4], 50, 40),
  /* 17 */ mv("burn", 17, [0.5, 0.75, 3.2], [0.15, 0.6, 0.3], [0.15, 0.62, 2.6], [0.1, 0.56, 0.3], 50, 24),
  /* 18 */ mv("burn", 18, [-0.15, 1.35, 3.5], [0, 1.2, -0.2], [0, 1.3, 3.3], [0, 1.18, -0.2], 50, 14),
  /* 19 */ mv("office", 19, [-0.7, 1.3, 3.9], [0, 1.2, -0.6], [-0.05, 1.4, 4.7], [0.05, 1.25, -0.6], 50, 26),
  /* 20 */ mv("office", 20, [0.35, 1.45, 4.7], [-0.15, 1.2, -0.4], [-0.25, 1.35, 4.1], [-0.32, 1.2, -0.2], 50, 24, 10),
  /* 21 */ mv("fair", 21, [-1.9, 1.3, 4.0], [-1.2, 1.9, -2], [-1.15, 1.7, 5.0], [-1.15, 2.05, -2], 50, 30),
  /* 22 */ mv("fair", 22, [-0.5, 1.8, 0.7], [-1.0, 1.85, -1.9], [-0.9, 1.85, 0.9], [-1.0, 1.82, -1.9], 50, 16),
  /* 23 */ mv("fair", 23, [0.9, 1.3, 2.6], [0.35, 1.2, 0], [0.5, 1.3, 2.25], [0.38, 1.18, 0], 50, 18),
  /* 24 */ mv("fair", 24, [1.3, 1.4, 4.1], [1.0, 1.4, -1.2], [2.6, 1.6, 4.9], [2.75, 1.75, -1.6], 50, 38),
  /* 25 */ mv("crib", 25, [-1.1, 1.3, 7.2], [0.0, 1.35, 2.0], [0.0, 1.4, 6.2], [0.02, 1.3, 2.0], 50, 28),
  /* 26 */ mv("crib", 26, [0.5, 0.85, 4.7], [0, 1.4, 2.0], [0.12, 1.15, 4.3], [0, 1.36, 2.0], 50, 22),
  /* 27 */ mv("crib", 27, [0.0, 1.35, 5.3], [0.5, 1.25, 2.0], [0.4, 1.4, 6.0], [0.33, 1.24, 2.0], 50, 22),
  /* 28 */ mv("crib", 28, [0.9, 4.4, 1.6], [0, 0.9, -1.6], [0.25, 4.7, 0.8], [0, 0.1, -1.6], 50, 30),
  /* 29 */ free("crib", (f) => [lerp(-0.75, 0.75, g2(f, 1272, 40)), 1.4, 5.0], (f) => [lerp(-0.72, 0.72, g2(f, 1272, 40)), 1.25, 0.9]),
  /* 30 */ free("tunnel", (f) => [0.15, lerp(0.8, 1.1, g2(f, 1320, 46)), -4.2 - 0.008 * (f - 1320)], (f) => [0.02, lerp(1.25, 1.2, g2(f, 1320, 46)), -9]),
  /* 31 */ free("tunnel", (f) => [lerp(0.75, 0.35, g2(f, 1375, 22)), 1.25, X31(f) + lerp(3.2, 2.7, g2(f, 1375, 24))], (f) => [0.05, 1.2, X31(f)]),
  /* 32 */ mv("crib", 32, [2.6, 1.3, 2.6], [0, 1.2, -1.6], [2.4, 1.3, 2.4], [0, 1.1, -1.6], 50, 12, 0, 0.03),
  /* 33 */ free("cut", (f) => [lerp(1.4, 2.6, g2(f, 1426, 26)), -14.3, 9.2], (f) => [lerp(1.6, 2.8, g2(f, 1426, 26)), -14.5, 0]),
  /* 34 */ mv("crib", 34, [0.4, 1.0, 5.4], [0.05, 1.15, 2.0], [0, 1.5, 6.6], [0, 1.35, 1.6], 50, 28),
  /* 35 */ free("hall", (f) => [lerp(0.2, -2.55, g2(f, 1534, 22)), lerp(1.9, 1.75, g2(f, 1534, 22)), lerp(2.5 - 0.003 * (f - 1508), -0.9, g2(f, 1534, 22))], (f) => [lerp(0.25, -2.75, g2(f, 1534, 22)), lerp(1.95, 1.9, g2(f, 1534, 22)), -3.7]),
  /* 36 */ mv("shop", 36, [-1.0, 1.7, 0.9], [-1.9, 1.1, -2.0], [-1.6, 1.5, 1.5], [-1.75, 1.25, -2.0], 50, 40),
  /* 37 */ mv("office", 37, [0.4, 1.55, 3.0], [0.35, 1.35, -1.3], [0.15, 1.5, 2.1], [0.16, 1.36, -1.3], 50, 24, 8),
  /* 38 */ mv("plant", 38, [-0.5, 5.6, 13], [0, 3.6, -12], [0, 2.6, 8.4], [0, 2.6, -8], 50, 48),
  /* 39 */ mv("plant", 39, [0.3, 1.2, 4.2], [0.1, 1.75, -2], [0.0, 1.85, 7.6], [0, 2.0, -2], 50, 26, 20),
  /* 40 */ mv("plant", 40, [-0.95, 1.45, 3.9], [-1.05, 1.5, -1], [-0.03, 1.9, 7.2], [0, 1.98, -3], 50, 24, 34),
];
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[214, 0.8], [226, 0.8], [238, 1.6], [279, 5], [286, 2], [432, 1], [444, 1], [456, 1], [1188, 1.2], [1222, 1.2], [1577, 1.2], [1590, 1.2], [1603, 1.4], [1612, 1.6], [1776, 1.2]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c: Cam = { fov: 50, roll: 0, ...CAMF[id - 1](f) }, a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m * 0.5, c.look[1] + m, c.look[2] + (d[0] / hh) * m * 0.5], roll: c.roll + a * 0.003 };
};

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([2, 8, 10, 11, 17, 23]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: CLOSE.has(id) ? 1.6 : 0.7 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = 0;
