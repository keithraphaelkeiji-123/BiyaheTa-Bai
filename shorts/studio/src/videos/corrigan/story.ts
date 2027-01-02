// "He Flew the Wrong Way" (Douglas "Wrong Way" Corrigan, 1938): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/corrigan/voice/captions.json, voice 87.7 s).
export const FPS = 30;
export const TOTAL = 2670; // 89 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "rooms" | "field" | "dublin" | "sky" | "street" | "grove";
export const ORIGIN: Record<Set, V3> = { rooms: [0, 0, 0], field: [6000, 0, 0], dublin: [12000, 0, 0], sky: [18000, 0, 0], street: [24000, 0, 0], grove: [30000, 0, 0] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the hangar, 1 the government office, 2 the cockpit, 3 his room at night */
export const ROOM_X = [0, 60, 120, 180];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);

// ---------------- word times (voice/captions.json) ----------------
export const T_CAL = 3.02, T_IRE = 5.17, T_SWORE = 6.59, T_TAG = 18.09, T_TANK = 19.41, T_ASK = 22.78, T_LOOK = 25.16, T_NO = 26.3, T_NO2 = 29.71, T_FINE = 31.01, T_OFF = 35.42, T_WEST = 37.23, T_EAST = 38.75, T_CHOC = 41.45, T_FIG = 43.3, T_RADIO = 44.17, T_COLD = 46.01, T_DOWN = 47.5, T_GRAB = 50.88, T_PUNCH = 52.2, T_POKE = 53.21, T_EXH = 56.17, T_BANG = 57.1, T_LAND = 60.04, T_OUT = 61.13, T_JUST = 62.08, T_WHERE = 63.92, T_CLOUD = 65.89, T_COMP = 66.5, T_NOB = 67.56, T_TOOK = 69.66, T_SHIP = 73.69, T_MIL = 75.75, T_BACK = 79.66, T_NEVER = 82.59, T_WRONG = 85.21, T_THREE = 86.0;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "field", "hook: a plane roars over us"],
  [84, "day", "field", "flight plan: California"],
  [122, "day", "dublin", "the next day: Ireland"],
  [186, "day", "dublin", "he swore it was an accident"],
  [247, "lamp", "rooms", "a mechanic"],
  [343, "lamp", "rooms", "Lindbergh's plane"],
  [408, "lamp", "rooms", "cross the Atlantic himself"],
  [493, "day", "field", "a used plane, 310 dollars"],
  [580, "day", "field", "stuffed with gas tanks"],
  [628, "day", "rooms", "asked the government"],
  [728, "day", "field", "one look at the plane"],
  [786, "day", "rooms", "No"],
  [817, "golden", "field", "two more years"],
  [861, "day", "rooms", "still no"],
  [928, "day", "rooms", "fine, then California"],
  [1014, "golden", "field", "one July morning"],
  [1087, "day", "field", "California was west"],
  [1135, "day", "field", "Corrigan flew east"],
  [1173, "golden", "sky", "straight out over the ocean"],
  [1227, "day", "rooms", "chocolate and fig bars"],
  [1310, "day", "rooms", "no radio"],
  [1348, "golden", "rooms", "his feet got cold"],
  [1391, "golden", "rooms", "he looked down"],
  [1445, "golden", "rooms", "gasoline on the floor"],
  [1514, "golden", "rooms", "a screwdriver"],
  [1558, "golden", "rooms", "punched a hole"],
  [1594, "golden", "sky", "through the belly"],
  [1640, "golden", "sky", "away from the hot exhaust"],
  [1695, "golden", "rooms", "so he wouldn't explode"],
  [1749, "day", "dublin", "landed near Dublin"],
  [1832, "day", "dublin", "climbed out"],
  [1862, "day", "dublin", "where am I?"],
  [1952, "day", "dublin", "he blamed the clouds"],
  [1982, "day", "dublin", "and his compass"],
  [2016, "day", "dublin", "nobody believed him"],
  [2078, "day", "rooms", "took his licence"],
  [2167, "day", "sky", "his ship got home"],
  [2247, "day", "street", "a million people"],
  [2323, "day", "street", "the headline, backwards"],
  [2421, "golden", "grove", "he never changed his story"],
  [2526, "golden", "sky", "one wrong turn"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 132, sunEl: 50, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 5, 7, 8, 10, 13, 14, 16, 19, 20, 27, 30, 36, 37, 38, 40, 41].includes(s.id)).map((s) => s.a);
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
/** the hook: the plane comes down the runway, lifts off and passes over us */
export const hookAt = (t: number): V3 => [0.25, 0.42 * Math.max(0, t - 0.75) ** 2.2, -17 + 8.6 * t];
/** the shots in the air: how far a plane has flown past the camera */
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
const Fd = (x: number, y: number, z: number) => at3("field", x, y, z), Db = (x: number, y: number, z: number) => at3("dublin", x, y, z), Sk = (x: number, y: number, z: number) => at3("sky", x, y, z), St = (x: number, y: number, z: number) => at3("street", x, y, z), Gr = (x: number, y: number, z: number) => at3("grove", x, y, z);
/** height of the planes over the sea */
export const FLY = 60;
const CAMF: ((f: number) => Shot)[] = [
  (f) => { const t = f / FPS, h = hookAt(t), u = glide(t / 2.6); return { pos: Fd(1.7 - 0.7 * u, 0.6, 5.2), look: Fd(0.0, 1.55 + 0.85 * h[1], Math.min(h[2], 0.2)), fov: lerp(30, 56, u), roll: lerp(-0.05, 0.05, u) }; },
  go(2, Fd(0.4, 1.5, 0.75), Fd(0.0, 1.3, -2.2), Fd(0.1, 1.45, 0.35), Fd(0.0, 1.27, -2.2), 48, 47, -0.02),
  go(3, Db(-2.6, 2.2, 11.5), Db(-1.6, 1.7, -5), Db(-0.6, 1.6, 10.2), Db(0.6, 1.5, -5), 46, 44, 0.02),
  go(4, Db(0.5, 1.5, 0.75), Db(0.1, 1.22, -2), Db(0.12, 1.42, 0.05), Db(0.06, 1.3, -2), 50, 46, -0.02),
  go(5, Rm(0, -1.2, 1.7, 2.3), Rm(0, 0.0, 1.15, -1.7), Rm(0, -0.3, 1.35, 1.75), Rm(0, 0.05, 1.2, -1.7), 50, 48, 0.02),
  go(6, Rm(0, 1.2, 2.0, 3.0), Rm(0, 0.2, 1.75, -2.6), Rm(0, 0.0, 1.5, 2.5), Rm(0, 0.1, 1.68, -2.6), 50, 50, -0.02),
  go(7, Rm(3, 0.8, 1.9, 2.8), Rm(3, 0.18, 1.72, -3.2), Rm(3, 0.1, 1.6, 2.2), Rm(3, 0.15, 1.7, -3.2), 50, 48, 0.02),
  go(8, Fd(-1.6, 1.9, 4.4), Fd(0.0, 1.45, -4), Fd(-0.1, 1.45, 2.5), Fd(0.0, 1.42, -4), 50, 48, -0.02),
  go(9, Fd(0.9, 1.5, 3.4), Fd(0.0, 1.15, -4), Fd(0.2, 1.4, 2.7), Fd(0.05, 1.2, -4), 48, 46, 0.03),
  go(10, Rm(1, -0.5, 1.8, 2.6), Rm(1, 0.0, 1.2, -1.8), Rm(1, 0.15, 1.5, 1.75), Rm(1, 0.0, 1.22, -1.8), 50, 49, -0.02),
  go(11, Fd(0.1, 1.6, 4.4), Fd(-0.05, 1.5, -5), Fd(-0.05, 1.6, 3.4), Fd(-0.05, 1.45, -5), 48, 44, 0.01),
  go(12, Rm(1, 0.1, 1.35, 0.35), Rm(1, 0.4, 1.12, -2.2), Rm(1, 0.3, 1.4, -0.05), Rm(1, 0.4, 1.12, -2.2), 48, 46, 0.04),
  go(13, Fd(1.9, 1.1, 1.6), Fd(0.25, 1.5, -4), Fd(0.8, 1.3, 0.8), Fd(0.15, 1.5, -4), 50, 48, -0.04),
  go(14, Rm(1, 0.75, 1.5, 1.9), Rm(1, 0.0, 1.25, -1.8), Rm(1, 0.2, 1.45, 1.6), Rm(1, 0.0, 1.24, -1.8), 50, 49, 0.03),
  go(15, Rm(1, -0.9, 1.5, 0.5), Rm(1, -0.55, 1.2, -1.75), Rm(1, -0.62, 1.42, 0.05), Rm(1, -0.55, 1.2, -1.75), 47, 45, -0.02),
  go(16, Fd(-3.0, 1.2, 6.8), Fd(-2.9, 1.9, -7), Fd(-1.0, 1.5, 6.4), Fd(1.8, 2.7, -7), 46, 48, 0.02),
  go(17, Fd(0.5, 1.4, 3.2), Fd(0.0, 1.62, -2.2), Fd(0.1, 1.45, 2.5), Fd(-0.05, 1.62, -2.2), 48, 46, -0.02),
  go(18, Fd(-0.4, 1.15, 2.9), Fd(0.05, 1.75, -2.2), Fd(0.1, 1.05, 3.2), Fd(0.1, 1.95, -2.2), 48, 50, 0.04),
  go(19, Sk(-5.0, FLY + 2.0, 13.5), Sk(0, FLY + 1.2, 0), Sk(3.0, FLY + 5.6, 19), Sk(0, FLY - 0.2, -6), 46, 50, -0.05),
  go(20, Rm(2, 0.35, 1.32, 1.75), Rm(2, 0.02, 0.92, -0.3), Rm(2, 0.02, 1.22, 1.45), Rm(2, 0.0, 0.95, -0.3), 52, 50, 0.02),
  go(21, Rm(2, 0.95, 1.35, 1.45), Rm(2, -0.14, 0.94, -0.3), Rm(2, 0.6, 1.3, 1.4), Rm(2, -0.12, 0.96, -0.3), 50, 49, -0.03),
  go(22, Rm(2, -0.5, 0.66, 1.4), Rm(2, 0.0, 0.3, -0.2), Rm(2, -0.15, 0.52, 1.1), Rm(2, 0.0, 0.2, -0.2), 50, 48, 0.03),
  go(23, Rm(2, 0.25, 0.8, 1.1), Rm(2, 0.02, 1.05, -0.3), Rm(2, 0.08, 0.82, 0.8), Rm(2, 0.0, 1.06, -0.3), 48, 46, -0.02),
  go(24, Rm(2, -0.55, 1.62, 1.45), Rm(2, 0.0, 0.6, -0.3), Rm(2, -0.1, 1.66, 1.3), Rm(2, 0.0, 0.52, -0.25), 54, 52, 0.04),
  go(25, Rm(2, 0.5, 0.62, 1.3), Rm(2, 0.08, 1.05, -0.3), Rm(2, 0.2, 0.6, 1.15), Rm(2, 0.1, 1.1, -0.3), 54, 52, -0.05),
  go(26, Rm(2, -0.7, 0.85, 1.35), Rm(2, 0.0, 0.65, -0.25), Rm(2, -0.35, 0.72, 1.2), Rm(2, 0.0, 0.62, -0.25), 54, 52, 0.05),
  go(27, Sk(-2.5, FLY - 0.6, 3.5), Sk(-0.25, FLY + 0.75, 0.6), Sk(-1.75, FLY - 0.75, 2.9), Sk(-0.3, FLY + 0.55, 0.5), 50, 48, -0.05),
  go(28, Sk(1.7, FLY + 0.3, 8.2), Sk(0.0, FLY + 1.35, 0), Sk(-0.6, FLY + 0.15, 7.4), Sk(0, FLY + 1.3, 0), 48, 47, 0.04),
  go(29, Rm(2, -0.35, 1.25, 1.5), Rm(2, 0.12, 0.98, -0.3), Rm(2, -0.15, 1.2, 1.3), Rm(2, 0.12, 1.0, -0.3), 52, 50, 0.02),
  go(30, Db(-0.2, 1.1, 7.6), Db(0.0, 2.1, -9), Db(-0.5, 1.4, 6.4), Db(0.1, 1.75, -9), 48, 46, -0.02),
  go(31, Db(-0.8, 1.2, 2.9), Db(0.2, 1.2, -3.3), Db(0.0, 1.25, 2.4), Db(0.25, 1.15, -3.3), 50, 49, 0.03),
  go(32, Db(0.45, 1.5, 1.1), Db(0.02, 1.25, -2), Db(0.05, 1.42, 0.35), Db(0.02, 1.27, -2), 50, 47, -0.02),
  go(33, Db(0.5, 0.72, 0.9), Db(0.0, 1.62, -2), Db(0.2, 0.7, 0.7), Db(-0.02, 1.7, -2), 54, 53, 0.05),
  go(34, Db(0.2, 1.3, -0.5), Db(0.02, 1.2, -2), Db(0.06, 1.24, -0.55), Db(0.02, 1.2, -2), 46, 45, -0.03),
  go(35, Db(-0.5, 1.4, 1.9), Db(-0.06, 1.24, -2), Db(0.15, 1.38, 1.7), Db(0.0, 1.24, -2), 49, 48, 0.02),
  go(36, Rm(1, 0.3, 1.5, 2.0), Rm(1, 0.04, 1.2, -1.8), Rm(1, 0.0, 1.42, 1.3), Rm(1, 0.04, 1.24, -1.8), 50, 48, 0.03),
  go(37, Sk(-300 - 1.6, 11.9, 4.8), Sk(-300 + 0.3, 11.7, -4), Sk(-300 - 0.1, 11.6, 3.9), Sk(-300 + 0.05, 11.6, -4), 50, 48, -0.02),
  go(38, St(-1.4, 3.2, 6.5), St(0, 2.3, -9), St(0.4, 1.7, 0.2), St(0, 1.75, -8), 52, 50, 0.03),
  go(39, St(6.1, 1.45, 5.6), St(6.08, 1.3, 2.4), St(6.1, 1.45, 5.35), St(6.1, 1.28, 2.4), 48, 45, -0.02),
  go(40, Gr(-1.2, 1.5, 4.2), Gr(0.1, 1.2, -2), Gr(0.05, 1.3, 2.3), Gr(0.12, 1.12, -2), 48, 46, 0.02),
  (f) => { const u = glide((f - 2566) / 46), v = (f - 2526) / 144; return { pos: lerp3(Sk(2.9 + 0.3 * v, 7.9, 4.6 - 0.3 * v), Sk(-0.2 + 0.2 * v, 1.7, 14.2), u), look: lerp3(Sk(0.72, 7.74, 0.9), Sk(0.1 + 0.3 * v, 3.5 + 0.4 * v, 0), u), fov: lerp(44, 50, u), roll: lerp(0.05, -0.02, u) + sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[2.25, 1.1], [4.75, 1.0], [5.25, 0.6], [18.35, 0.9], [19.9, 0.8], [T_NO, 2.0], [T_NO2, 1.8], [38.4, 0.7], [T_PUNCH, 1.0], [T_PUNCH + 0.5, 1.2], [T_POKE, 1.4], [T_BANG, 1.8], [T_LAND, 1.2], [T_OUT + 0.25, 1.0], [T_TOOK, 0.9], [T_MIL, 0.6], [T_BACK, 0.8]];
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
const CINF = [0.9, 1.8, 1.0, 1.8, 1.6, 1.2, 1.4, 1.0, 1.2, 1.4, 1.0, 2.0, 1.2, 1.4, 2.0, 0.9, 1.4, 1.2, 0.8, 1.6, 1.6, 2.0, 2.0, 1.4, 1.8, 1.6, 1.2, 1.0, 1.6, 0.9, 1.4, 1.6, 1.4, 2.4, 1.6, 1.4, 1.2, 1.0, 1.8, 1.6, 0.8];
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
