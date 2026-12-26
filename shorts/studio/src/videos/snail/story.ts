// "The Man Who Sent Messages by Snail" (Jacques Benoit, Paris, 1850): timeline, places, cameras and lens, timed to the voice
// (shorts/snail/voice/captions.json, ElevenLabs Adam, 65.3 s). Clean cuts, a new framing about every 2 s, moves land and hold.
export const FPS = 30;
export const TOTAL = 1990; // 66.3 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "flat" | "street" | "field" | "garden" | "west" | "gym" | "press";
export const INSIDE: Record<string, boolean> = { flat: true, gym: true, press: true };
export const ORIGIN: Record<Set, V3> = { flat: [0, 0, 0], street: [6000, 0, 0], field: [12000, 0, 0], garden: [18000, 0, 0], west: [24000, 0, 0], gym: [30000, 0, 0], press: [36000, 0, 0] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; room?: number; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "lamp", "flat", "hook: a snail gets glued in"],
  [49, "lamp", "flat", "the machine"],
  [97, "lamp", "flat", "he called it a telegraph"],
  [146, "lamp", "flat", "one snail for every letter"],
  [208, "day", "street", "Paris, 1850"],
  [274, "day", "field", "a real telegraph needed wires"],
  [344, "lamp", "flat", "Jacques Benoit's idea"],
  [408, "golden", "garden", "once two snails mate"],
  [468, "golden", "garden", "they stay connected"],
  [505, "lamp", "flat", "touch one in Paris"],
  [544, "day", "west", "its partner feels it"],
  [594, "lamp", "flat", "two machines"],
  [650, "lamp", "flat", "somebody else's money"],
  [704, "day", "gym", "the gym owner"],
  [754, "day", "gym", "believed him"],
  [786, "golden", "flat", "tired of waiting"],
  [855, "golden", "flat", "show me"],
  [884, "day", "flat", "both machines, in one apartment"],
  [985, "day", "flat", "they touched the snails"],
  [1025, "day", "flat", "the French word for gym"],
  [1093, "day", "flat", "gymnase"],
  [1129, "day", "flat", "gymoate"],
  [1196, "day", "flat", "the reporter was amazed"],
  [1248, "day", "press", "it worked!"],
  [1294, "day", "flat", "Triat was not watching the snails"],
  [1369, "day", "flat", "he was watching Benoit"],
  [1416, "day", "flat", "from one machine to the other"],
  [1499, "day", "flat", "his theory"],
  [1529, "day", "flat", "not by snail"],
  [1605, "day", "flat", "by shoe"],
  [1657, "golden", "flat", "a stricter test"],
  [1735, "golden", "flat", "Benoit agreed"],
  [1776, "day", "flat", "when the day came"],
  [1816, "day", "flat", "he was gone"],
  [1853, "day", "street", "nobody ever moved that fast"],
  [1928, "day", "street", "because of a snail"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 132, sunEl: 50, ...o }));
/** short dissolves only where time or place jumps; everything else is a clean cut */
export const XFADE: Record<number, number> = Object.fromEntries([5, 7, 8, 14, 16, 18, 31, 33].map((i) => [i, 6]));
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** Benoit's walk from the left machine to the right one and back (x of his feet), one step every 9 frames; the two machines */
export const MA = -2.5, MB = 2.5;
export const walkX = (f: number) => { const u = (((f - 1300) / 72) % 2 + 2) % 2; return lerp(MA + 1.0, MB - 1.0, smooth(u < 1 ? u : 2 - u)); };
export const walkD = (f: number) => (walkX(f + 1) >= walkX(f) ? 1 : -1);
/** he runs for it along the street */
export const runX = (f: number) => -3.4 + 0.085 * (f - 1853);

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
const mixC = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixC(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 12)));
  }
  return cur;
};

const crane = (f: number, f0: number, n: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0: number, fov1: number, roll = 0): Shot => {
  const u = glide((f - f0) / n);
  return { pos: lerp3(p0, p1, u), look: lerp3(l0, l1, u), fov: lerp(fov0, fov1, u), roll };
};
const at = (i: number) => SHOTS[i - 1].a;
const sway = (f: number, k = 1) => k * 0.008 * Math.sin(f * 0.045);
/** move, land, hold: from p0 to p1 in n frames (starting d frames into the shot), then only a tiny drift */
/** the flat is one room: these shots stand in front of another part of its wall (a window instead of the door) */
export const DX: Record<number, number> = { 7: 2.35, 10: -2.35, 13: -2.35, 17: 2.35, 21: -2.35, 25: 2.35, 28: -2.35, 32: 2.35 };
const mv = (set: Set, i: number, p0: V3, l0: V3, p1: V3, l1: V3, fov: number, n: number, d = 0, roll = 0) => (f: number): Shot => {
  const o = ORIGIN[set], w = (v: V3): V3 => [v[0] + o[0] + (DX[i] ?? 0), v[1] + o[1], v[2] + o[2]], c = crane(f, at(i) + d, n, w(p0), w(l0), w(p1), w(l1), fov, fov, roll), k = 1 - 0.0004 * (f - at(i)), dx = 0.05 * Math.sin((f - at(i)) * 0.035);
  return { ...c, pos: [c.look[0] + (c.pos[0] - c.look[0]) * k + dx, c.look[1] + (c.pos[1] - c.look[1]) * k, c.look[2] + (c.pos[2] - c.look[2]) * k], roll: roll + sway(f) };
};
const CAMF: ((f: number) => Shot)[] = [
  mv("flat", 1, [0.75, 1.5, 4.0], [0.05, 1.5, 0], [0.3, 1.45, 3.1], [0, 1.45, 0], 50, 26, 0, -0.02),
  mv("flat", 2, [0.2, 1.5, 3.0], [0.1, 1.4, 0], [-0.5, 1.7, 6.2], [0.1, 1.6, -1], 52, 26),
  mv("flat", 3, [-0.9, 1.0, 4.6], [0.1, 1.5, -0.4], [-0.3, 1.15, 4.1], [0.1, 1.55, -0.4], 50, 22, 0, 0.02),
  mv("flat", 4, [-1.1, 1.55, 1.3], [-0.35, 1.6, -1], [0.55, 1.5, 1.5], [0.3, 1.42, -1], 50, 44),
  mv("street", 5, [2.6, 5.4, 13], [0, 6.2, -10], [0.6, 1.6, 7.4], [0.05, 2.2, -3], 52, 40),
  mv("field", 6, [-1.6, 1.1, 8.6], [0.6, 2.6, -3], [0.5, 1.5, 6.6], [0.2, 2.2, -3], 52, 40),
  mv("flat", 7, [0.6, 1.6, 4.3], [0.2, 1.6, -0.6], [-0.2, 1.5, 3.5], [0.12, 1.55, -0.6], 50, 30),
  mv("garden", 8, [-1.0, 0.9, 4.0], [0, 0.95, 0], [0.1, 1.0, 3.3], [0, 0.95, 0], 50, 34),
  mv("garden", 9, [0.1, 1.0, 3.3], [0, 0.95, 0], [0.3, 1.3, 5.6], [0, 1.15, 0], 50, 26, 2),
  mv("flat", 10, [0.5, 1.6, 2.6], [0, 1.45, -0.4], [0.15, 1.5, 2.1], [0, 1.42, -0.4], 50, 16),
  mv("west", 11, [-1.2, 0.7, 5.4], [0, 1.5, -1], [0.25, 1.0, 4.0], [0, 1.25, 0], 50, 28),
  mv("flat", 12, [-0.5, 1.3, 4.0], [0, 1.45, 0], [0.2, 1.5, 4.5], [0.05, 1.5, 0], 50, 24, 0, 0.02),
  mv("flat", 13, [0.5, 1.2, 3.5], [0, 1.3, 0], [0.2, 1.3, 3.1], [0, 1.32, 0], 50, 20),
  mv("gym", 14, [1.6, 1.0, 7.6], [0, 2.0, -1.5], [0.3, 1.5, 5.0], [0, 1.7, -1], 52, 34),
  mv("gym", 15, [-0.6, 1.7, 3.7], [0, 1.25, 0], [0.1, 1.65, 3.4], [0.05, 1.34, 0], 50, 18),
  mv("flat", 16, [0.9, 1.5, 3.4], [0.35, 1.5, 0], [0.0, 1.6, 5.0], [0, 1.55, -0.4], 50, 34, 6),
  mv("flat", 17, [0.25, 1.6, 2.5], [0.05, 1.62, 0], [0.12, 1.6, 1.95], [0.04, 1.62, 0], 50, 9),
  mv("flat", 18, [0.4, 1.7, 3.6], [0.1, 1.6, -1.4], [0.1, 1.9, 6.6], [0, 1.7, -1.4], 54, 44),
  mv("flat", 19, [-2.0, 1.6, 3.2], [-2.4, 1.5, -1], [-2.3, 1.55, 2.6], [-2.42, 1.46, -1], 50, 18),
  mv("flat", 20, [-1.2, 1.4, 5.0], [-2.1, 1.5, -0.6], [-1.8, 1.5, 4.4], [-2.05, 1.5, -0.6], 50, 26, 0, -0.02),
  mv("flat", 21, [0.3, 1.5, 3.0], [0, 1.55, 0], [0.1, 1.5, 2.7], [0, 1.55, 0], 50, 12),
  mv("flat", 22, [2.7, 1.5, 3.3], [2.3, 1.5, -0.8], [2.0, 1.5, 4.0], [2.28, 1.5, -0.8], 50, 28, 10),
  mv("flat", 23, [0.5, 1.3, 4.1], [0.1, 1.45, 0], [0.15, 1.4, 3.5], [0.08, 1.48, 0], 50, 20),
  mv("press", 24, [1.2, 1.1, 5.6], [0, 1.6, -0.6], [0.2, 1.5, 4.4], [0.05, 1.55, -0.6], 50, 24),
  mv("flat", 25, [-1.6, 1.5, 4.6], [0, 1.5, 0], [0.1, 1.55, 2.7], [0.0, 1.56, 0], 50, 34),
  mv("flat", 26, [-0.5, 1.6, 4.6], [0.2, 1.45, -1], [-0.3, 1.6, 4.2], [0.3, 1.45, -1], 50, 16),
  (f) => { const x = walkX(f); return { pos: [x * 0.82, 1.45, 5.4], look: [x * 0.86, 1.45, -0.6], fov: 52, roll: 0.01 }; }, // tracks him from machine to machine
  mv("flat", 28, [-0.5, 1.4, 3.4], [0, 1.55, 0], [-0.15, 1.5, 2.8], [0, 1.55, 0], 50, 14),
  mv("flat", 29, [0.9, 1.5, 3.4], [0, 1.42, 0], [0.2, 1.5, 2.9], [0, 1.4, 0], 48, 26),
  (f) => { const x = walkX(f); return { pos: [x * 0.96 + 0.2, 0.42, 2.2], look: [x * 0.98, 0.5, 0], fov: 50, roll: -0.02 }; }, // his shoes
  mv("flat", 31, [0.8, 1.5, 4.4], [0, 1.5, 0], [0.1, 1.6, 3.8], [0, 1.52, 0], 50, 24),
  mv("flat", 32, [-0.6, 1.4, 3.5], [0, 1.45, 0], [-0.2, 1.45, 3.1], [0, 1.45, 0], 50, 18),
  mv("flat", 33, [0.9, 1.7, 6.8], [0, 1.6, -0.6], [0.2, 1.6, 5.4], [0, 1.55, -0.6], 52, 24),
  mv("flat", 34, [0.2, 1.6, 4.6], [0, 1.5, -0.6], [0.0, 1.45, 4.2], [0, 1.4, -0.6], 50, 14),
  (f) => { const o = ORIGIN.street[0], x = runX(f), u = smooth((f - 1856) / 50); return { pos: [o + x * 0.9 + lerp(1.2, -0.4, u), lerp(0.9, 1.5, u), lerp(3.9, 5.6, u)], look: [o + x * 0.92, 1.4, 0], fov: 52, roll: 0.02 }; },
  mv("street", 36, [0.6, 0.55, 2.6], [0, 0.42, 0.4], [0.15, 0.5, 2.2], [0, 0.55, 0.4], 50, 26),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[41, 0.8], [505, 0.7], [568, 1.2], [1605, 1.2], [1816, 1.4]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / hh) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([1, 4, 10, 17, 19, 26, 29, 36]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: CLOSE.has(id) ? 1.8 : 0.9 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
