// "Robert Smalls and the straw hat" (Charleston, May 1862 - Congress - Beaufort): timeline, places, cameras and lens,
// timed to the Adam voice (shorts/smalls/voice/captions.json, voice 69.2 s).
export const FPS = 30;
export const TOTAL = 2160; // 72 s (voice 69.2 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// HARBOUR (water at y 0): the CITY quay (x 0: the ship lies along z, quay from x 7), the JETTY (x 600), FORT SUMTER
// (x -600: the wall stands at local x 24, parapet walk y 12), the open SEA (z 1500). ROOMS: 0 the captain's cabin,
// 1 the officer's bedroom, 2 the stokehold, 3 Congress. HOUSE = the house in Beaufort.
export const HARB: V3 = [0, 0, 0], ROOMS: V3 = [0, 0, -3000], HOUSE: V3 = [3000, 0, 3000];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const ROOM_X = [-40, -15, 10, 45];
export const Rm = (k: number, x: number, y: number, z: number) => h(ROOMS, ROOM_X[k] + x, y, z);
export const Hs = (x: number, y: number, z: number) => h(HOUSE, x, y, z);
export const JET = 600, FORT = -600, SEA = 1500, QY = 1.5, WALL = 24, PAR = 12;
export const Ft = (x: number, y: number, z: number): V3 => [FORT + x, y, z];
/** the Union warship lies across the Planter's course, her side to us (her own +x along world -z) */
export const UN: V3 = [4, 0, SEA + 62];
export const Un = (x: number, y: number, z: number): V3 => [UN[0] + x, y, UN[2] + z];
/** the Planter's own frame: bow +z, main deck 1.8, upper deck 4.35, wheelhouse floor 4.6 */
export const DK = 1.8, UD = 4.35, PH = 4.6;

// ---------------- word times (voice/captions.json) ----------------
export const T_STEAL = 1.44, T_STRAW = 4.45, T_ROBERT = 9.0, T_ENSL = 10.4, T_STEER = 11.86, T_GUNS = 13.98, T_OFF = 17.61, T_BROKE = 18.18, T_SLEEP = 19.77;
export const T_THREE = 20.54, T_COAT = 22.57, T_HAT2 = 23.39, T_BOIL = 25.99, T_BUT = 26.81, T_NOTYET = 28.32, T_FIRST = 29.19, T_WIVES = 30.46, T_HARD = 32.4;
export const T_FIVE = 33.25, T_CANN = 35.02, T_SUMTER = 35.84, T_STOOD = 36.69, T_FACE = 38.09, T_PULL = 40.41, T_WHIS = 40.93, T_SIG = 42.22, T_LET = 43.38, T_PASS = 43.93;
export const T_FOG = 46.6, T_AIM = 49.09, T_UP = 50.63, T_SHEET = 51.66, T_GOOD = 52.99, T_BROUGHT = 54.77, T_OLD = 56.0, T_FREED = 57.83, T_FAM = 58.19, T_HIM = 59.25;
export const T_1500 = 60.9, T_VOTE = 63.0, T_CONG = 64.11, T_BOUGHT = 66.13, T_HOUSE = 67.41, T_OWNED = 68.33;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "harb" | "rooms" | "house";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "night", "harb", "hook: Smalls hauls the wheel over, sparks behind him"],
  [42, "night", "harb", "the stolen steamer thunders past the fort"],
  [90, "night", "harb", "the straw hat goes on"],
  [160, "golden", "harb", "Charleston, 1862: the Planter at the quay", { sunAz: 140, sunEl: 20 }],
  [266, "day", "harb", "Robert Smalls hauls rope while an officer shouts orders", { sunAz: 130, sunEl: 40 }],
  [350, "day", "harb", "over his shoulder at the wheel", { sunAz: 60, sunEl: 40 }],
  [410, "day", "harb", "a cannon swings aboard", { sunAz: 130, sunEl: 44 }],
  [474, "night", "harb", "the officers sneak down the plank"],
  [546, "lamp", "rooms", "asleep ashore"],
  [610, "lamp", "rooms", "three o'clock: the coat on its peg"],
  [664, "lamp", "rooms", "in the mirror: coat, then hat"],
  [754, "lamp", "rooms", "the stokehold"],
  [799, "night", "harb", "the Planter slips her berth"],
  [872, "night", "harb", "wives and children run down the jetty"],
  [948, "night", "harb", "the hard part: his face, his family behind him"],
  [992, "lamp", "rooms", "the chart: five forts light up"],
  [1026, "night", "harb", "along the cannons, the ship far below"],
  [1070, "night", "harb", "Fort Sumter looms"],
  [1102, "night", "harb", "he stands like the captain"],
  [1140, "night", "harb", "close: the hat's shadow"],
  [1209, "night", "harb", "the whistle"],
  [1252, "night", "harb", "the sentry listens"],
  [1292, "night", "harb", "from the wall: pass"],
  [1334, "golden", "harb", "dawn: something in the fog", { sunAz: 150, sunEl: 14, fog: [9, 75] }],
  [1398, "golden", "harb", "the Union warship", { sunAz: 40, sunEl: 10, fog: [34, 300] }],
  [1468, "golden", "harb", "her guns run out", { sunAz: 130, sunEl: 16, fog: [14, 120] }],
  [1516, "golden", "harb", "up goes a bedsheet", { sunAz: 20, sunEl: 12, fog: [30, 220] }],
  [1571, "golden", "harb", "Good morning, sir!", { sunAz: 140, sunEl: 16, fog: [30, 260] }],
  [1640, "golden", "harb", "the guns he brought", { sunAz: 130, sunEl: 18, fog: [30, 260] }],
  [1686, "golden", "harb", "the Union crew roars", { sunAz: 130, sunEl: 18, fog: [30, 260] }],
  [1728, "golden", "harb", "free: his family round him", { sunAz: 30, sunEl: 10, fog: [40, 320] }],
  [1800, "lamp", "rooms", "fifteen hundred dollars"],
  [1868, "lamp", "rooms", "Congressman Smalls"],
  [1956, "day", "house", "the keys", { sunAz: 130, sunEl: 40 }],
  [2016, "golden", "house", "the final image: his house", { sunAz: 140, sunEl: 14 }],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => ![2, 3, 11, 19, 20, 21, 26, 28, 29, 35].includes(s.id)).map((s) => s.a);
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- the ship's course (shared with cast.ts) ----------------
/** per shot: [x, z at the shot's first frame, speed m/s]; she always heads +z */
const COURSE: Record<number, V3> = {
  1: [FORT, -150, 5], 2: [FORT, -60, 6.5], 3: [FORT, -130, 4], 6: [FORT, -330, 5], 13: [0, 1, 3.2], 14: [JET, 0, 0], 15: [FORT, -170, 3.5],
  17: [FORT, 40, 5], 18: [FORT, -8, 4], 19: [FORT, -34, 3], 20: [FORT, -26, 3], 21: [FORT, -22, 3], 22: [FORT, -10, 3], 23: [FORT, 4, 5],
  24: [0, SEA - 34, 3], 25: [0, SEA - 22, 3], 26: [0, SEA - 16, 1], 27: [0, SEA, 1], 28: [0, SEA + 2, 0.5], 29: [0, SEA + 3, 0.5], 30: [0, SEA + 4, 0], 31: [0, SEA + 4, 1.5],
};
export const shipZ = (id: number, f: number): V3 | null => {
  const c = COURSE[id]; if (c) return [c[0], 0, c[1] + (c[2] * (f - SHOTS[id - 1].a)) / FPS];
  return [4, 5, 7, 8].includes(id) ? [0, 0, 0] : null;
};
/** a point in the ship's frame at frame f of shot id */
export const S = (id: number, f: number, x: number, y: number, z: number): V3 => { const p = shipZ(id, f) ?? [0, 0, 0]; return [p[0] + x, p[1] + y, p[2] + z]; };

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
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number) => Math.exp(-rate * Math.max(0, f - f0));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const crane = (f: number, f0: number, n: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0: number, fov1: number, roll = 0): Shot => {
  const u = glide((f - f0) / n);
  return { pos: lerp3(p0, p1, u), look: lerp3(l0, l1, u), fov: lerp(fov0, fov1, u), roll };
};
export const add = (a: V3, x: number, y: number, z: number): V3 => [a[0] + x, a[1] + y, a[2] + z];
const shake = (f: number, k: number) => k * (Math.sin(f * 1.7) * 0.6 + Math.sin(f * 2.9 + 1) * 0.4);

const sway = (f: number, k = 1) => k * 0.012 * Math.sin(f * 0.045);
const at = (i: number) => SHOTS[i - 1].a, len = (i: number) => SHOTS[i - 1].b - SHOTS[i - 1].a, U = (i: number, f: number) => glide((f - at(i)) / len(i));
const push = (i: number, p: V3, l: V3, rate: number, fov: number, roll = 0) => (f: number) => dolly(S(i, f, ...p), S(i, f, ...l), pushK(f, at(i), rate), { fov, roll: roll + sway(f) });
const move = (i: number, p0: V3, l0: V3, p1: V3, l1: V3, f0: number, f1: number, roll = 0) => (f: number): Shot => { const u = U(i, f); return { pos: S(i, f, ...lerp3(p0, p1, u)), look: S(i, f, ...lerp3(l0, l1, u)), fov: lerp(f0, f1, u), roll: roll + sway(f) }; };
const fixed = (i: number, p: V3, l: V3, rate: number, fov: number, roll = 0) => (f: number) => dolly(p, l, pushK(f, at(i), rate), { fov, roll });
const go = (i: number, p0: V3, l0: V3, p1: V3, l1: V3, f0: number, f1: number, roll = 0) => (f: number) => crane(f, at(i), len(i), p0, l0, p1, l1, f0, f1, roll);
const CAMF: ((f: number) => Shot)[] = [
  move(1, [-1.7, 6.3, 9.2], [0, 6.05, 3.7], [-0.75, 6.3, 7.0], [0, 6.0, 3.7], 48, 44, 0.05),
  move(2, [-17, 1.3, 30], [0, 4.4, 6], [-13, 1.7, 15], [0, 4.8, 2], 54, 54, -0.03),
  move(3, [0.6, 6.3, 7.0], [0, 6.15, 3.7], [0.35, 6.3, 6.6], [0, 6.12, 3.7], 44, 42, 0.03),
  go(4, [-27, 14, 44], [2, 7, 0], [-19, 4.5, 34], [3, 5.6, 0], 56, 52, 0.02),
  fixed(5, [14.0, 3.0, 16.6], [9.95, 2.75, 13.3], 0.0022, 46, -0.02),
  move(6, [1.05, 6.9, 0.2], [-0.05, 5.55, 7], [0.7, 6.75, 0.7], [-0.05, 5.6, 7], 50, 48, 0.02),
  go(7, [-2.4, 3.9, 20.4], [0.15, 3.9, 13], [-1.9, 3.3, 19.2], [0.1, 3.55, 13], 52, 50, -0.03),
  go(8, [12.6, 2.3, 17.0], [7.2, 2.8, 12.6], [12.2, 2.9, 15.8], [8.3, 2.7, 12.4], 50, 47, 0.03),
  fixed(9, Rm(1, 1.35, 1.75, 1.3), Rm(1, 0.05, 1.05, -2.6), 0.003, 47, -0.03),
  go(10, Rm(0, 1.1, 2.1, -0.5), Rm(0, 0.8, 2.2, -4), Rm(0, 0.45, 1.75, 1.4), Rm(0, 0.0, 1.55, -3.2), 42, 47, 0.02),
  fixed(11, Rm(0, 0, 1.62, 1.6), Rm(0, 0, 1.52, -1.2), 0.002, 45, 0),
  fixed(12, Rm(2, 0.12, 1.05, 3.9), Rm(2, 0.02, 1.5, -2.2), 0.003, 52, 0.04),
  (f) => { const u = U(13, f), z = shipZ(13, f)![2]; return { pos: [lerp(14.5, 13.0, u), lerp(2.7, 4.2, u), -17] as V3, look: [1.5, lerp(5.4, 4.8, u), z + lerp(-2, -6, u)] as V3, fov: 52, roll: 0.02 }; },
  go(14, [JET + 5.0, 3.9, 16.0], [JET + 10.5, 2.5, 11.6], [JET + 5.4, 3.0, 15.0], [JET + 8.5, 2.6, 11.6], 50, 50, -0.03),
  move(15, [-1.35, 6.15, 8.1], [0.12, 6.0, 3.4], [-0.75, 6.2, 6.7], [0.05, 6.15, 3.5], 47, 43, 0.04),
  go(16, Rm(0, -0.12, 2.75, 0.75), Rm(0, -0.03, 0.83, 0.04), Rm(0, 0.06, 2.6, 0.6), Rm(0, 0.0, 0.83, 0.02), 45, 43, 0.05),
  go(17, Ft(30.2, 14.7, -14.5), Ft(23, 12.5, 2), Ft(29.4, 14.6, -12), Ft(21.5, 12.2, 5), 52, 50, 0.04),
  go(18, Ft(-10, 1.5, 60), Ft(10, 8.5, 6), Ft(-8, 1.3, 55), Ft(13, 10, 4), 60, 58, -0.05),
  push(19, [1.0, 5.95, 9.0], [0, 6.05, 3.7], 0.004, 46, 0.03),
  move(20, [-0.85, 6.0, 6.8], [0, 6.3, 3.6], [-0.55, 6.0, 6.15], [0, 6.32, 3.6], 42, 40, -0.03),
  push(21, [-1.0, 5.95, 8.8], [0.2, 6.25, 3.75], 0.003, 48, 0.04),
  fixed(22, Ft(21.9, 13.55, 3.6), Ft(25.3, 13.5, 0.7), 0.003, 38, -0.04),
  go(23, Ft(27.6, 14.9, -5.2), Ft(4, 5.4, 8), Ft(27.3, 15.2, -4.8), Ft(3, 5.0, 11), 54, 52, 0.02),
  move(24, [1.1, 6.2, 8.2], [0.24, 6.1, 3.6], [0.7, 6.25, 7.2], [0.28, 6.2, 3.6], 46, 45, -0.03),
  move(25, [-1.6, 5.0, 9.2], [1.5, 7.0, 60], [-1.2, 4.7, 10.2], [2.5, 8.6, 60], 54, 50, 0.03),
  go(26, Un(-5.5, 2.2, -13), Un(0.4, 4.4, -3), Un(-4.9, 2.3, -11.6), Un(0.6, 4.2, -3), 50, 47, 0.05),
  move(27, [-1.9, 2.75, 12.6], [0.2, 4.6, 20], [-1.6, 2.9, 12.9], [0.15, 6.2, 20], 54, 54, -0.04),
  push(28, [0.95, 3.55, 19.2], [0.08, 3.4, 15.4], 0.002, 49, 0.03),
  move(29, [2.6, 3.7, 17.6], [0.1, 2.8, 12.4], [2.1, 3.4, 16.6], [0.1, 2.8, 12.4], 50, 48, -0.03),
  fixed(30, Un(6.1, 5.3, -8.7), Un(5.55, 4.85, -3.2), 0.002, 49, 0.03),
  move(31, [1.5, 3.3, 20.0], [0, 3.0, 15.2], [0.6, 3.4, 19.7], [0.12, 3.1, 15.2], 50, 50, 0.02),
  fixed(32, Rm(0, 0.15, 1.95, 2.6), Rm(0, -0.18, 1.45, -0.6), 0.0008, 48, -0.03),
  (f) => run([{ f: at(33), s: () => crane(f, at(33), 60, Rm(3, -4.6, 3.6, 5.6), Rm(3, 0.4, 1.7, -4), Rm(3, -1.9, 1.7, 3.4), Rm(3, 0.1, 1.6, -1), 54, 48, 0.03) }, { f: at(33) + 46, dur: 34, s: (g) => dolly(Rm(3, -0.75, 1.55, 2.0), Rm(3, 0.05, 1.62, -1), pushK(g, at(33) + 46, 0.0015), { fov: 43, roll: -0.02 }) }], f),
  fixed(34, Hs(1.0, 1.75, 13.9), Hs(0.1, 1.5, 9.4), 0.0015, 48, 0.03),
  (f) => run([{ f: at(35), s: (g) => dolly(Hs(0.7, 2.35, 7.9), Hs(0.06, 2.5, 3.0), pushK(g, at(35), 0.001), { fov: 45, roll: -0.02 }) }, { f: at(35) + 40, dur: 80, s: (g) => ({ pos: Hs(2.2 - 0.004 * (g - at(35)), 2.6, 21.5), look: Hs(0, 5.0, 0), fov: 54, roll: 0 }) }], f),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[0.5, 0.6], [T_STRAW, 0.4], [T_WHIS, 0.5], [T_AIM + 0.25, 0.9]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
/** whip: the first frames of a new place come in with a fast sideways swing (and the layer blend in the video) */
const whipAt = (f: number) => { for (const w of WHIP) { const k = (f - w) / 7; if (k >= 0 && k < 1) return (1 - glide(k)); } return 0; };
export const camAt = (id: number, f: number): Cam => {
  let c = run(CAMS[id], f);
  const w = whipAt(f);
  if (w) {
    const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
    const L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = 0.55 * L * w;
    c = { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1], c.look[2] + (d[0] / hh) * m], roll: c.roll + 0.08 * w };
  }
  const a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / hh) * m], roll: c.roll + a * 0.004 };
};
export const whipAmount = whipAt;

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
const CINF = [4, 1.5, 6, 1.5, 4, 3, 3, 3, 4, 4, 5, 4, 1.5, 3, 5, 3, 3, 1.5, 4, 6, 3, 5, 0.6, 5, 0.4, 3, 2, 5, 4, 5, 5, 5, 3, 5, 4];
export const DOF: Dof[] = [...SHOTS.map((s, i) => ({ f: s.a, cInf: CINF[i] })), { f: 2070, dur: 40, cInf: 1.5 }];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
