// "The City That Picked Itself Up" (Chicago, 1850s and 60s): timeline, places, cameras and lens, timed to the
// Adam voice (shorts/chicago/voice/captions.json, voice 81.5 s).
export const FPS = 30;
export const TOTAL = 2535; // 84.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "hotel" | "brick" | "lake" | "mud" | "road" | "cut" | "rail" | "rooms";
export const ORIGIN: Record<Set, V3> = { hotel: [0, 0, 0], brick: [2000, 0, 0], lake: [4000, 0, 0], mud: [6000, 0, 0], road: [8000, 0, 0], cut: [10000, 0, 0], rail: [12000, 0, 0], rooms: [6000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the sick ward, 1 the engineer's office, 2 the shop, 3 the senator's suite, 4 the sleeping car */
export const ROOM_X = [0, 60, 120, 180, 240];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the raised blocks: trench floor, the plank walk's front edge, the street's lip, the full lift; the new street's height */
export const PIT = -1.1, WALK = 1.3, LIP = 3.0, SIX = 1.83, NEW = 1.9;

// ---------------- word times (voice/captions.json) ----------------
export const T_UPW = 2.2, T_GUEST = 4.46, T_PROB = 7.13, T_SOUP = 9.62, T_SIGN = 11.91, T_CHINA = 14.67, T_FUN = 16.52, T_KILL = 18.99, T_SEW = 22.0, T_DRAIN = 24.81, T_PIPE = 26.09, T_BURY = 28.05, T_NEW = 29.04, T_SOLV = 30.82, T_EXC = 31.61, T_HOLE = 33.4, T_SENS = 35.87, T_PICK = 36.94, T_SLID = 39.9, T_CRANK = 42.57, T_SCR = 44.92, T_COCK = 46.32, T_HALF = 47.09, T_600 = 48.43, T_TURN = 50.62, T_OPEN = 53.3, T_SHOP = 54.71, T_SEN = 57.41, T_UNDER = 59.25, T_ROLL = 64.64, T_SAW = 67.3, T_NINE = 70.64, T_PULL = 74.16, T_RICH = 75.61, T_SLEPT = 76.94, T_TRAIN = 77.86, T_PRAC = 80.96;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; what: string };
const DAY = { sunAz: 140, sunEl: 42 }, LOW = { sunAz: 125, sunEl: 30 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "hotel", "hook: the hotel goes up", DAY],
  [116, "day", "hotel", "with the guests still inside", DAY],
  [177, "day", "mud", "Chicago had a problem", LOW],
  [231, "day", "mud", "its streets were soup", LOW],
  [306, "day", "mud", "the mud hole gets a sign", LOW],
  [372, "day", "mud", "no bottom here", LOW],
  [466, "day", "mud", "the funny part", LOW],
  [523, "lamp", "rooms", "cholera"],
  [567, "night", "mud", "fourteen hundred people"],
  [634, "day", "rooms", "the city needed sewers"],
  [676, "day", "cut", "too low and too flat", DAY],
  [760, "day", "cut", "pipes on top of the streets", DAY],
  [828, "day", "cut", "bury them, new streets above", DAY],
  [911, "day", "cut", "problem solved", DAY],
  [946, "day", "cut", "the front door in a hole", DAY],
  [1033, "day", "brick", "the only sensible thing", DAY],
  [1106, "day", "brick", "it picked up the buildings", DAY],
  [1154, "day", "brick", "two hundred jackscrews", DAY],
  [1269, "day", "brick", "cranked it up", DAY],
  [1333, "day", "brick", "not a scratch", DAY],
  [1373, "day", "lake", "half a street at once", DAY],
  [1450, "day", "lake", "six hundred men", DAY],
  [1509, "day", "lake", "one tiny turn", DAY],
  [1571, "day", "lake", "the shops stayed open", DAY],
  [1616, "day", "rooms", "people kept shopping"],
  [1670, "day", "hotel", "the Tremont House", DAY],
  [1715, "day", "rooms", "a senator inside"],
  [1775, "day", "hotel", "under him, five hundred men", DAY],
  [1865, "day", "road", "wooden buildings were easier", DAY],
  [1912, "day", "road", "on rollers down the road", DAY],
  [1998, "day", "road", "one visitor", DAY],
  [2091, "day", "mud", "he counted nine", DAY],
  [2146, "day", "brick", "young George Pullman", DAY],
  [2246, "lamp", "rooms", "moving people while they slept"],
  [2333, "night", "rail", "on trains"],
  [2400, "golden", "lake", "just practice", { sunAz: 150, sunEl: 20 }],
];
/** how high each block stands off its old footing, shot by shot; it climbs in small cranks, never smoothly */
const crank = (u: number, n = 14) => { const k = clamp01(u) * n, i = Math.floor(k); return clamp01((i + smooth((k - i) * 1.6)) / n); };
export const liftAt = (id: number, t: number): number => {
  switch (id) {
    case 1: return 0.1 + (SIX - 0.1) * crank((t - 0.15) / 3.4, 9);
    case 2: return SIX - 0.25 + 0.25 * crank((t - 3.9) / 1.9, 4);
    case 17: return 1.25 * crank((t - T_PICK) / 1.1, 4);
    case 19: return 0.15 + (SIX - 0.15) * crank((t - T_CRANK + 0.1) / 1.45, 6);
    case 20: case 33: return SIX;
    case 21: return 1.42 * crank((t - T_HALF) / 1.5, 6);
    case 22: return 0.86 + 0.12 * crank((t - T_600) / 1.8, 5);
    case 23: return 1.0 + 0.1 * crank((t - T_TURN) / 1.4, 2);
    case 24: return 1.2;
    case 26: return 0.3 + 0.3 * crank((t - 55.8) / 1.4, 3);
    case 28: return 0.9 + 0.5 * crank((t - 59.3) / 2.6, 8);
    case 36: return 1.42 * crank((t - 80.05) / 3.0, 11);
    default: return 0;
  }
};
/** the sewer street: when each pipe length lands, and how far the fill has come up */
export const pipeT = (k: number) => 25.55 + 0.2 * k;
export const fillAt = (id: number, t: number) => (id < 13 ? 0 : id === 13 ? glide((t - T_BURY + 0.1) / 1.5) : 1);
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 10, 11, 16, 21, 25, 27, 29, 32, 35, 36].includes(s.id)).map((s) => s.a);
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
const S3 = (s: Set) => (x: number, y: number, z: number) => at3(s, x, y, z);
const H = S3("hotel"), B = S3("brick"), K = S3("lake"), M = S3("mud"), D = S3("road"), C = S3("cut"), Q = S3("rail");
/** the train's speed over the ground (shot 35) and the house's (shots 29 to 31) */
export const TRAINX = (t: number) => 15 * (t - T_TRAIN);
export const HOUSEX = (id: number, t: number) => (id === 29 ? -2.4 + 0.9 * (t - 62.2) : id === 30 ? -3.2 + 1.5 * (t - 63.7) : -9 + 3.4 * (t - 66.6));
const CAMF: ((f: number) => Shot)[] = [
  go(1, H(2.4, 1.75, 8.0), H(0.2, 1.5, 0), H(1.5, 2.3, 11.6), H(0, 4.0, 0), 58, 60, -0.04),
  go(2, H(-2.7, 7.7, 5.2), H(-1.9, 7.5, -0.4), H(-1.3, 7.55, 3.9), H(-1.02, 7.02, -0.4), 44, 38, 0.02),
  go(3, M(-1.5, 9.5, 15), M(0, 1.5, -14), M(0.8, 3.4, 11), M(0, 2.4, -16), 52, 50),
  go(4, M(1.7, 0.85, 4.3), M(0.1, 1.0, -1.2), M(-0.8, 1.0, 3.2), M(0, 1.05, -1.2), 48, 46, 0.03),
  go(5, M(-1.6, 2.7, 7.0), M(0.15, 0.95, 0), M(-0.3, 2.3, 6.0), M(0.2, 1.05, 0), 46, 44, -0.02),
  push(6, M(0.4, 1.95, 5.4), M(0.35, 1.2, 0), 0.0022, 43),
  go(7, M(-4.9, 1.6, 1.6), M(-5.5, 1.6, -3.6), M(-5.4, 1.75, 0.5), M(-5.52, 1.7, -3.6), 46, 42, 0.02),
  go(8, Rm(0, -1.4, 2.5, 5.2), Rm(0, 0.1, 0.95, -1.8), Rm(0, 0.6, 2.2, 4.2), Rm(0, 0.1, 1.0, -1.8), 54, 52),
  go(9, M(2.2, 1.3, 7.6), M(-0.9, 1.3, -2.6), M(1.0, 1.5, 7.2), M(0, 1.35, -2.6), 52, 50, -0.02),
  go(10, Rm(1, 1.3, 1.9, 3.6), Rm(1, 0.15, 1.6, -2.0), Rm(1, 0.4, 1.8, 2.7), Rm(1, 0.15, 1.65, -2.0), 50, 46),
  go(11, C(-2.6, 2.0, 6.2), C(0.2, 0.75, -1.4), C(0.5, 2.2, 5.0), C(0.2, 0.85, -1.4), 48, 45, 0.02),
  go(12, C(4.2, 4.0, 11.5), C(0, 0.9, -5), C(0.6, 2.1, 7.6), C(0, 0.9, -4), 52, 50),
  go(13, C(-0.8, 1.3, 7.6), C(0, 0.7, -4), C(1.4, 5.4, 9.8), C(0, 1.6, -6), 50, 52),
  push(14, C(0.2, NEW + 1.75, 1.5), C(0, NEW + 1.4, -3.4), 0.003, 42),
  go(15, C(0.7, NEW + 3.7, -6.8), C(-4.3, 1.2, -9.6), C(-1.7, NEW + 2.6, -7.7), C(-4.4, 1.15, -9.6), 50, 46, -0.03),
  go(16, B(-1.8, 1.6, 12.0), B(0, 1.5, 4.4), B(0.5, 1.6, 10.6), B(0.1, 1.6, 4.4), 48, 46),
  go(17, B(-4.6, 1.2, 14.5), B(0, 4.2, 0), B(-3.4, 1.0, 13.2), B(0, 4.9, 0), 58, 60, 0.04),
  go(18, B(-5.4, 0.85, 4.4), B(-2.4, -0.2, 1.0), B(0.4, 0.95, 4.7), B(2.9, -0.15, 1.0), 50, 48),
  go(19, B(3.4, 2.8, 15.5), B(0, 4.6, 0), B(1.6, 2.6, 17.5), B(0, 5.4, 0), 56, 58),
  go(20, B(1.7, SIX + 1.75, 3.9), B(0.35, SIX + 1.5, 0.5), B(0.9, SIX + 1.7, 2.9), B(0.3, SIX + 1.52, 0.5), 44, 40),
  go(21, K(-25, 7.0, 17.5), K(-9, 4.9, 0), K(-15, 4.4, 14), K(1, 5.0, 0), 58, 56, 0.02),
  go(22, K(-11.5, 0.15, 2.5), K(-4, -0.25, 1.2), K(-5.5, 0.2, 2.5), K(2.4, -0.25, 1.2), 56, 54),
  go(23, K(1.1, 0.6, 4.5), K(0.35, -0.3, 1.0), K(0.5, 0.5, 3.9), K(0.25, -0.3, 1.0), 44, 40, 0.03),
  go(24, K(5.6, 2.2, 9.4), K(0.4, 1.5, 0.8), K(2.4, 2.3, 10.4), K(0.1, 1.9, 0.8), 50, 50),
  go(25, Rm(2, -1.1, 1.9, 3.7), Rm(2, 0.05, 1.45, -1.6), Rm(2, 0.6, 1.8, 3.0), Rm(2, 0.05, 1.5, -1.6), 50, 47),
  go(26, H(-5.2, 1.0, 15.5), H(0, 5.6, 0), H(-2.4, 1.4, 12.8), H(0, 4.6, 0), 56, 54, -0.02),
  go(27, Rm(3, 1.5, 1.8, 4.3), Rm(3, 0.7, 1.5, -1.9), Rm(3, 0.5, 1.6, 3.3), Rm(3, 0.55, 1.5, -1.9), 48, 46),
  go(28, H(-1.0, 6.7, 5.4), H(-1.1, 6.3, -0.4), H(-0.3, 0.75, 6.4), H(0, -0.2, 1.6), 44, 56),
  go(29, D(5.4, 1.5, 9.5), D(4.4, 1.7, -1), D(0.6, 1.5, 11.5), D(0.9, 2.5, -1), 50, 54, -0.02),
  (f) => { const x = HOUSEX(30, f / FPS), u = glide((f - at(30)) / len(30)); return { pos: D(lerp(x + 5.6, x + 1.6, u), lerp(1.0, 1.9, u), lerp(8.6, 11.0, u)), look: D(lerp(x + 2.4, x + 1.1, u), lerp(1.7, 2.3, u), -1), fov: 52, roll: sway(f) }; },
  go(31, D(0.9, 1.9, 9.6), D(0.35, 1.9, 4.5), D(0.1, 1.85, 8.9), D(0.4, 1.95, 4.5), 48, 46),
  go(32, M(-1.6, 6.4, 16.5), M(-0.2, 1.8, -8), M(-0.6, 8.6, 18.5), M(0, 1.2, -9), 50, 50),
  go(33, B(1.6, 0.95, 10.4), B(0.1, 1.9, 4.2), B(-0.5, 1.2, 7.7), B(0, 1.72, 4.2), 48, 44, 0.02),
  go(34, Rm(4, -0.9, 1.8, 3.4), Rm(4, 0.05, 1.7, -2.0), Rm(4, 0.5, 1.75, 2.6), Rm(4, 0.05, 1.7, -2.0), 52, 50),
  (f) => { const u = glide((f - at(35)) / len(35)); return { pos: Q(lerp(9.5, 2.0, u), lerp(1.3, 2.1, u), lerp(7.5, 9.0, u)), look: Q(lerp(-1.5, 0, u), lerp(2.6, 2.7, u), 0), fov: 54, roll: -0.03 + sway(f) }; },
  go(36, K(0.7, 1.75, 6.6), K(0.1, 1.3, 3.9), K(-0.9, 2.4, 14.0), K(0, 4.1, 0), 44, 56),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[0.25, 0.8], [1.0, 0.7], [T_UPW, 1.0], [T_SIGN, 0.5], [T_KILL, 0.5], ...[0, 1, 2, 3, 4].map((k) => [pipeT(k) + 0.3, 0.7] as [number, number]), [T_PICK, 1.5], [T_CRANK, 1.0], [T_HALF, 1.0], [T_TURN, 0.5], [T_UNDER + 0.9, 0.5], [T_ROLL, 0.4]];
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
const CINF = [1.2, 2.2, 1.2, 2.2, 2.0, 2.4, 2.4, 2.0, 1.8, 2.0, 2.0, 1.2, 1.2, 2.4, 1.6, 2.0, 1.2, 1.8, 1.0, 2.6, 1.0, 1.4, 2.8, 1.6, 2.2, 1.0, 2.4, 1.4, 1.4, 1.4, 2.4, 1.2, 2.2, 2.2, 1.4, 1.4];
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
