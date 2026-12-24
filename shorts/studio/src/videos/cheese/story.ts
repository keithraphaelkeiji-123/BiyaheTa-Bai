// "The Cheese That Took Over the White House" (Andrew Jackson, 1835-1837): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/cheese/voice/captions.json, voice 71.4 s).
export const FPS = 30;
export const TOTAL = 2220; // 74.0 s (voice 71.4 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "farm" | "house" | "rooms";
export const ORIGIN: Record<Set, V3> = { farm: [0, 0, 0], house: [4000, 0, 0], rooms: [4000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the White House entrance hall, 1 the farm dairy, 2 the dark storeroom, 3 the president's office */
export const ROOM_X = [-40, 0, 40, 80];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** White House north front: the wall at z HF, the porch floor (y PORCH) from HF to z PF, steps down to PF + 1.5; the door is x +-1.2 */
export const HF = -14, PF = -7, PORCH = 0.9;
/** the entrance hall: back wall (front door) at z HB, side walls at x +-HW */
export const HB = -6, HW = 7;
/** where the cheese stands in the hall, and the height of its stand */
export const CZ = -1.4, STAND = 0.42;

// ---------------- word times (voice/captions.json) ----------------
export const T_TEN = 1.17, T_EAT = 3.92, T_ONE = 4.14, T_THOMAS = 8.26, T_WIDE = 16.3, T_THICK = 16.9, T_LBS = 19.25, T_CHEER = 22.38, T_FIRE = 23.55, T_CHEESE = 24.6, T_PRES = 26.13, T_AJ = 26.8, T_FRONT = 29.27, T_YEAR = 31.48, T_SUMMER = 33.16, T_FRIDGE = 35.32, T_THREW = 38.15, T_EVB = 39.84, T_CAME = 42.22, T_HACK = 43.31, T_CHUNK = 45.75, T_TROD = 46.34, T_GONE = 48.98, T_NOT = 50.66, T_VB = 53.83, T_AIRED = 55.82, T_DOWN = 57.84, T_WHITE = 58.96, T_BAN = 61.15, T_NOTQ = 65.79, T_FARMER = 67.18, T_ONE2 = 68.37, T_SEVEN = 69.72, T_POUNDS = 70.68;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const DAY = { sunAz: 140, sunEl: 44 }, GOLD = { sunAz: 140, sunEl: 24 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "lamp", "rooms", "hook: a mob and one enormous cheese"],
  [47, "day", "house", "ten thousand people at the White House", DAY],
  [113, "lamp", "rooms", "one cheese"],
  [149, "day", "farm", "a New York farm", DAY],
  [230, "day", "farm", "Thomas Meacham", DAY],
  [279, "day", "farm", "a hundred and fifty cows", DAY],
  [332, "day", "rooms", "a very big idea"],
  [400, "day", "farm", "the whole country would talk", DAY],
  [450, "day", "rooms", "four feet wide, two feet thick"],
  [516, "day", "farm", "fourteen hundred pounds", DAY],
  [593, "golden", "farm", "twenty-four grey horses", GOLD],
  [660, "golden", "farm", "crowds cheered", GOLD],
  [692, "golden", "farm", "cannons fired", GOLD],
  [722, "golden", "farm", "for a cheese", GOLD],
  [755, "day", "house", "a present for the president", DAY],
  [801, "day", "house", "Andrew Jackson", DAY],
  [842, "day", "rooms", "into the front hall"],
  [918, "day", "rooms", "more than a year"],
  [961, "day", "house", "a Washington summer", { sunAz: 140, sunEl: 58 }],
  [1026, "day", "rooms", "no fridge"],
  [1075, "day", "rooms", "ten days left"],
  [1122, "day", "house", "the doors fly open", DAY],
  [1174, "day", "house", "everybody is invited", DAY],
  [1237, "day", "house", "and everybody came", DAY],
  [1292, "lamp", "rooms", "knives"],
  [1336, "day", "house", "chunks", DAY],
  [1384, "lamp", "rooms", "into the carpet"],
  [1434, "lamp", "rooms", "gone in two hours"],
  [1496, "lamp", "rooms", "the smell was not"],
  [1540, "day", "house", "the new president", DAY],
  [1612, "day", "rooms", "Martin Van Buren breathes in"],
  [1660, "day", "house", "airing the carpets", DAY],
  [1721, "day", "rooms", "down come the curtains"],
  [1761, "day", "rooms", "whitewash"],
  [1811, "lamp", "rooms", "no food"],
  [1893, "day", "rooms", "peace at last"],
  [1960, "day", "rooms", "not quite"],
  [1997, "night", "rooms", "one for him, too"],
  [2089, "night", "rooms", "seven hundred pounds"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [2, 4, 7, 11, 13, 15, 19, 22, 25, 27, 30, 32, 35, 38].includes(s.id)).map((s) => s.a);
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

const T = (f: number) => f / FPS;
const at = (i: number) => SHOTS[i - 1].a, len = (i: number) => SHOTS[i - 1].b - SHOTS[i - 1].a;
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
const push = (i: number, p: V3, l: V3, rate: number, fov: number, roll = 0) => (f: number) => dolly(p, l, pushK(f, at(i), rate), { fov, roll: roll + sway(f) });
const go = (i: number, p0: V3, l0: V3, p1: V3, l1: V3, f0: number, f1: number, roll = 0) => (f: number) => { const c = crane(f, at(i), len(i), p0, l0, p1, l1, f0, f1, roll); return { ...c, roll: roll + sway(f) }; };
const A = (x: number, y: number, z: number) => at3("farm", x, y, z), H = (x: number, y: number, z: number) => at3("house", x, y, z);
const R = Rm;
/** the team of twenty-four (shots 11, 14): x of the wagon; it rolls to the left */
export const teamX = (t: number) => 15.5 - 2.1 * (t - 19.7);
const CAMF: ((f: number) => Shot)[] = [
  go(1, R(0, 1.0, 1.3, 2.6), R(0, 0, 1.15, CZ), R(0, 0.2, 1.7, 1.9), R(0, 0, 1.05, CZ), 52, 50, -0.04),
  go(2, H(6.5, 1.6, 15), H(0, 3.6, -9), H(2.5, 7.5, 17), H(0, 3.0, -8), 54, 52, 0.02),
  push(3, R(0, 0, 1.75, 1.3), R(0, 0, 0.98, CZ), 0.006, 46),
  go(4, A(3.8, 1.2, 4.6), A(-1.6, 1.9, -8), A(1.8, 1.9, 2.8), A(-0.9, 1.6, -8), 54, 50),
  go(5, A(1.15, 1.45, -0.6), A(-0.05, 1.5, -4.1), A(0.45, 1.6, -1.3), A(0.02, 1.55, -4.1), 46, 44, 0.03),
  go(6, A(-4.2, 2.0, -4.2), A(1.0, 0.9, -13), A(-2.4, 3.6, -3.0), A(1.2, 0.9, -14), 54, 56, -0.02),
  go(7, R(1, 1.5, 1.6, 1.9), R(1, 0.1, 1.55, -2.2), R(1, 0.5, 1.5, 1.4), R(1, 0.05, 1.75, -2.2), 50, 52),
  go(8, A(10.8, 1.6, 1.0), A(9.95, 1.65, -4), A(9.7, 1.6, 0.8), A(10.0, 1.65, -4), 54, 53, 0.02),
  go(9, R(1, -1.6, 0.8, 1.6), R(1, 0, 1.2, -1.7), R(1, 0.7, 2.3, 1.8), R(1, 0, 1.05, -1.7), 52, 52, -0.03),
  go(10, A(-2.3, 1.5, 3.9), A(-9.7, 1.35, 0.4), A(-2.0, 2.0, 5.5), A(-9.4, 1.25, 0.4), 61, 61, 0.02),
  (f) => { const x = teamX(T(f)), u = glide((f - at(11)) / len(11)); return { pos: A(x - 27.5 + 7 * u, lerp(0.8, 3.0, u), lerp(1.2, 3.4, u)), look: A(x - 21 + 7.5 * u, lerp(1.5, 1.1, u), -2.4), fov: 56, roll: sway(f) }; },
  go(12, A(1.4, 1.0, -0.6), A(0, 1.7, -5.6), A(-0.9, 1.35, -0.4), A(-0.2, 1.75, -5.6), 54, 54, 0.05),
  go(13, A(19.4, 0.9, 3.8), A(20.4, 1.2, -3.0), A(19.9, 1.0, 3.5), A(20.4, 1.3, -3.0), 56, 54, -0.05),
  (f) => { const u = glide((f - at(14)) / len(14)); return { pos: A(-19.4 - 0.5 * u, 2.0 + 0.2 * u, lerp(1.2, 0.5, u)), look: A(-20, 2.0, -2.6), fov: 46, roll: 0.02 + sway(f) }; },
  go(15, H(-2.2, 2.3, -3.7), H(-0.35, 2.1, -10.6), H(-1.1, 2.5, -3.9), H(-0.3, 2.15, -10.6), 54, 53, 0.02),
  push(16, H(0.95, 1.95, -7.55), H(0.72, 2.42, -10.3), 0.003, 40, -0.02),
  go(17, R(0, -2.6, 1.3, 4.2), R(0, 0.3, 1.5, -2.4), R(0, -1.0, 1.7, 3.4), R(0, 0.1, 1.5, -2.4), 52, 52),
  go(18, R(0, 1.7, 1.5, 2.3), R(0, 0.1, 1.45, -2.5), R(0, 0.3, 1.5, 2.6), R(0, 0, 1.5, -2.6), 50, 52, -0.02),
  go(19, H(0.7, 1.0, -3.9), H(-0.1, 2.05, 1.5), H(0.1, 1.15, -3.3), H(-0.1, 1.95, 1.5), 60, 59, 0.03),
  go(20, R(0, -0.6, 1.5, 2.7), R(0, 0.05, 1.25, CZ), R(0, 0.35, 1.8, 2.2), R(0, 0, 1.3, CZ), 50, 50, 0.03),
  go(21, R(3, 1.2, 1.7, 1.9), R(3, 0, 1.4, -2.3), R(3, 0.3, 1.6, 1.4), R(3, 0.1, 1.45, -2.3), 50, 48),
  go(22, H(0.3, 1.5, -6.9), H(0, 2.35, -14), H(0, 1.8, -9.5), H(0, 2.3, -14), 50, 50, -0.02),
  go(23, H(1.0, 1.35, -5.7), H(0, 2.3, -9.4), H(-0.3, 1.9, -5.2), H(0, 2.4, -9.4), 48, 52, 0.04),
  go(24, H(-1.0, 1.1, -4.8), H(0.2, 1.3, 6), H(0.3, 3.8, -6.6), H(0.1, 0.9, 6), 60, 62, 0.03),
  go(25, R(0, -0.75, 1.15, 1.3), R(0, 0.1, 1.25, CZ), R(0, 0.3, 1.9, 1.4), R(0, 0, 1.15, CZ), 52, 52, 0.06),
  go(26, H(-1.7, 1.35, 0.6), H(0.1, 1.5, -5), H(-0.4, 1.4, 1.0), H(0.1, 1.45, -5), 52, 50, -0.03),
  go(27, R(0, 0.8, 0.45, 2.3), R(0, 0, 0.32, 0.4), R(0, 0.2, 0.4, 2.1), R(0, -0.1, 0.34, 0.4), 40, 40, 0.05),
  go(28, R(0, 0.12, 1.45, 1.3), R(0, 0, 0.95, CZ), R(0, 0.1, 2.5, 3.8), R(0, 0, 0.85, CZ), 44, 50),
  go(29, R(0, -1.2, 1.3, 3.1), R(0, 0.1, 1.4, -1.8), R(0, -0.5, 1.5, 2.7), R(0, 0.08, 1.5, -1.8), 54, 53, -0.04),
  go(30, H(2.8, 1.0, 2.2), H(0.2, 1.7, -4.4), H(1.2, 1.4, 1.0), H(0, 1.7, -4.4), 52, 48, 0.03),
  push(31, R(0, 0.35, 1.7, -0.5), R(0, 0, 1.58, -3.2), 0.004, 44, -0.02),
  go(32, H(-7.0, 1.3, 3.6), H(-10, 1.6, -1.6), H(-9.0, 1.5, 3.2), H(-10, 1.6, -1.6), 54, 52, 0.02),
  go(33, R(0, -1.7, 1.3, -1.0), R(0, -3.5, 2.1, -5.6), R(0, -2.7, 1.5, -0.5), R(0, -3.5, 1.8, -5.6), 56, 56, -0.03),
  go(34, R(0, 1.1, 1.5, 0.3), R(0, 2.2, 1.85, -5.4), R(0, 1.9, 1.7, 0.0), R(0, 2.25, 1.9, -5.4), 52, 52, 0.03),
  go(35, R(0, 1.3, 1.6, 1.6), R(0, -0.1, 1.5, -2.2), R(0, 0.35, 1.65, 1.35), R(0, -0.16, 1.5, -2.2), 52, 56),
  go(36, R(0, 1.8, 2.0, 3.6), R(0, 0, 1.4, -2.2), R(0, 0.3, 1.5, 1.2), R(0, 0, 1.4, -2.2), 52, 46),
  push(37, R(0, 0.12, 1.55, 0.75), R(0, 0.05, 1.22, -2.0), 0.005, 46, 0.02),
  go(38, R(2, -1.3, 1.2, 2.3), R(2, 0.15, 1.2, -2), R(2, -0.5, 1.45, 2.5), R(2, 0, 1.25, -2), 52, 52, -0.03),
  go(39, R(2, 0.2, 1.3, 2.3), R(2, 0, 1.2, -1.5), R(2, 0, 1.8, 2.9), R(2, 0, 1.25, -1.5), 50, 50, 0.02),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[0.4, 0.7], [T_ONE, 0.5], [T_LBS - 0.2, 0.8], [T_FIRE - 0.35, 1.4], [T_FIRE + 0.12, 1.2], [T_FRONT, 0.6], [T_THREW, 1.2], [T_CAME, 0.7], [T_HACK, 0.6], [T_TROD, 0.7], [T_TROD + 0.45, 0.6], [T_BAN, 0.7], [T_ONE2, 0.7], [T_POUNDS, 0.8]];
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
const CINF = [2.5, 4, 2, 3.5, 2.5, 3.5, 2.5, 2.5, 2.5, 3.5, 4, 3, 3, 2, 3, 2, 3, 2.5, 3.5, 2.2, 2.5, 3, 2.5, 4, 2.5, 2.5, 1.6, 2, 3, 3, 1.8, 3.5, 3, 3, 2.5, 3, 1.6, 2.5, 2.2];
export const DOF: Dof[] = [...SHOTS.map((s, i) => ({ f: s.a, cInf: CINF[i] }))];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
/** the front doors: 0 shut .. 1 wide open (seen from the porch and from the hall) */
export const doorAt = (id: number, t: number) => id === 22 ? smooth((t - T_THREW + 0.1) / 0.22) : [1, 3, 15, 16, 17, 23, 24, 25, 26, 28, 30, 31].includes(id) ? 1 : 0;
/** the storeroom door (shot 38) */
export const storeAt = (id: number, t: number) => id === 38 ? smooth((t - 66.75) / 0.5) : id === 39 ? 1 : 0;
