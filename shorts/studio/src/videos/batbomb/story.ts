// "The Bats That Bombed Their Own Base" (Project X-Ray, 1942-44): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/batbomb/voice/captions.json, voice 75.3 s).
export const FPS = 30;
export const TOTAL = 2330; // 77.7 s (voice 75.3 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "base" | "cave" | "town" | "rooms";
export const ORIGIN: Record<Set, V3> = { base: [0, 0, 0], cave: [3000, 0, 0], town: [0, 0, 3000], rooms: [4000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the dentist's surgery, 1 Adams's study, 2 the president's office, 3 the lab, 4 an attic, 5 the army office, 6 up in the hangar roof */
export const ROOM_X = [-60, -30, 0, 30, 60, 90, 120];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the airfield: the hangar front, the tower, the bat hut; SKY = how high the bomber flies */
export const HZ = -24, TX = -14, TZ = -22, SX = 60, SZ = -10, SKY = 70;

// ---------------- word times (voice/captions.json) ----------------
export const T_FIRE = 2.66, T_BATS = 3.54, T_AMER = 4.25, T_DENT = 6.83, T_CAVE = 10.51, T_PEARL = 12.12, T_THOUGHT = 13.77, T_TINY = 15.87, T_DROP = 16.94, T_HIDE = 19.32, T_TICK = [20.69, 21.07, 21.42], T_WROTE = 22.77, T_PRES = 24.36, T_NOTE = 25.6, T_NUT = 27.14, T_CAUGHT = 29.19, T_FRIDGE = 32.25, T_WELL = 34.13, T_DROPPED = 34.86, T_SLEEP = 36.49, T_NEW = 38.34, T_DOOR = 40.94, T_OUT = 42.27, T_WIDE = 43.02, T_ARMED = 44.07, T_DO = 45.52, T_ROOF = 49.08, T_HANG = 50.42, T_TOWER = 51.65, T_CAR = 53.24, T_LEARN = 55.13, T_WORKED = 56.2, T_TEST = 57.59, T_TEN = 60.34, T_TWO = 63.58, T_READY = 65.27, T_DROPI = 67.3, T_INST = 68.72, T_JAP = 71.39, T_BURN = 73.63, T_OWN = 74.76;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const DAY = { sunAz: 140, sunEl: 42 }, GOLD = { sunAz: 140, sunEl: 24 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "golden", "base", "hook: the base on fire, bats at the lens", GOLD],
  [98, "golden", "base", "American bats: a bat salutes", GOLD],
  [172, "day", "rooms", "a dentist's idea"],
  [240, "golden", "cave", "bats pour out of Carlsbad Caverns", GOLD],
  [332, "day", "cave", "the car radio: Pearl Harbor", DAY],
  [391, "day", "cave", "he has a thought", DAY],
  [430, "night", "town", "every bat with a tiny fire bomb"],
  [505, "night", "town", "a thousand over a city"],
  [552, "night", "town", "into the rooftops"],
  [618, "night", "rooms", "tick, tick, tick"],
  [669, "lamp", "rooms", "a letter to the White House"],
  [719, "day", "rooms", "the president passes it on"],
  [784, "day", "rooms", "this man is not a nut"],
  [834, "golden", "cave", "the army catches bats", GOLD],
  [918, "day", "rooms", "bats in the fridge"],
  [994, "day", "rooms", "fast asleep"],
  [1043, "day", "base", "dropped from a plane", DAY],
  [1084, "day", "base", "still asleep", DAY],
  [1132, "day", "base", "a new airfield", DAY],
  [1187, "day", "base", "somebody left a door open", DAY],
  [1264, "day", "base", "out came the bats", DAY],
  [1288, "day", "base", "wide awake, and armed", DAY],
  [1353, "golden", "base", "they do what they are supposed to do", GOLD],
  [1431, "night", "rooms", "a nice, dark roof"],
  [1502, "golden", "base", "up goes the hangar", GOLD],
  [1531, "golden", "base", "up goes the tower", GOLD],
  [1573, "golden", "base", "and the general's car", GOLD],
  [1636, "golden", "base", "the army learned something", GOLD],
  [1684, "golden", "base", "it worked", GOLD],
  [1713, "day", "town", "a later test, on a mock-up town", DAY],
  [1778, "day", "rooms", "ten times more fires"],
  [1897, "day", "rooms", "two million dollars later"],
  [1978, "day", "rooms", "they dropped the idea"],
  [2059, "golden", "cave", "instead of the bats", GOLD],
  [2107, "golden", "cave", "home, not Japan", GOLD],
  [2158, "golden", "base", "one airfield", GOLD],
  [2240, "golden", "base", "their own", GOLD],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 4, 7, 11, 14, 15, 17, 19, 23, 25, 26, 27, 30, 32, 35].includes(s.id)).map((s) => s.a);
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
const A = (x: number, y: number, z: number) => at3("base", x, y, z), C = (x: number, y: number, z: number) => at3("cave", x, y, z), N = (x: number, y: number, z: number) => at3("town", x, y, z);
const R = Rm;
const CAMF: ((f: number) => Shot)[] = [
  go(1, A(2.6, 0.7, 1.4), A(-1.4, 3.6, -20), A(1.0, 1.0, -1.6), A(-1.8, 3.4, -20), 62, 60, -0.05),
  go(2, A(0.2, 1.95, -0.1), A(0, 1.68, -2.9), A(0.08, 1.85, -0.75), A(0, 1.68, -2.9), 46, 42, 0.04),
  go(3, R(0, 0.5, 1.5, 1.5), R(0, 0, 1.5, -2.4), R(0, 0.12, 1.55, 1.1), R(0, 0.0, 1.55, -2.4), 50, 49, 0.02),
  go(4, C(-1.0, 0.8, 1.8), C(0.4, 4.6, -22), C(-0.3, 1.5, 0.0), C(0.0, 4.2, -22), 62, 61, -0.02),
  go(5, C(41.6, 1.3, 1.5), C(40.15, 1.35, -3.7), C(40.9, 1.5, 0.7), C(40.25, 1.4, -3.7), 50, 49, 0.02),
  push(6, C(40.3, 1.4, -0.9), C(40.0, 1.68, -3.7), 0.002, 52, -0.03),
  go(7, N(0.6, 8.6, 0.7), N(0, 8.8, -3), N(-0.15, 8.75, 0.35), N(0, 8.85, -3), 50, 48, 0.05),
  go(8, N(2.2, 43.5, 6.0), N(0, 36.2, -9), N(0.8, 42.0, 5.2), N(0, 31.0, -11), 60, 62, -0.06),
  go(9, N(1.6, 1.3, 0.4), N(-0.3, 2.95, -9), N(0.4, 1.75, -2.2), N(-0.2, 2.7, -9), 56, 52, 0.04),
  go(10, R(4, 0.6, 1.3, 1.4), R(4, 0, 1.6, -2), R(4, 0.05, 1.45, 0.95), R(4, 0, 1.6, -2), 48, 46, 0.05),
  go(11, R(1, -1.0, 1.7, 0.9), R(1, 0.05, 1.45, -2.6), R(1, -0.3, 1.6, 0.35), R(1, 0.1, 1.45, -2.6), 50, 48, -0.03),
  go(12, R(2, 0.8, 1.6, 1.2), R(2, 0.1, 1.55, -2.6), R(2, 0.3, 1.6, 0.5), R(2, 0.15, 1.6, -2.6), 50, 48, 0.02),
  go(13, R(2, 0.1, 1.55, 0.25), R(2, 0, 1.42, -1.5), R(2, 0, 1.52, 0.0), R(2, 0, 1.43, -1.5), 44, 44, -0.03),
  go(14, C(-0.9, 0.9, -5.0), C(0, 2.2, -14), C(0.3, 1.1, -5.5), C(0, 2.2, -14), 58, 58, 0.04),
  go(15, R(3, 0.7, 1.4, 3.7), R(3, 0, 1.45, -3), R(3, 0.05, 1.5, 3.0), R(3, 0, 1.45, -3), 60, 58, -0.02),
  go(16, R(3, -0.35, 1.36, -1.35), R(3, 0, 1.4, -3.4), R(3, 0.1, 1.36, -1.7), R(3, 0, 1.38, -3.4), 48, 46, 0.03),
  go(17, A(9.6, SKY - 1.6, 4.4), A(-0.3, SKY - 0.7, -8), A(8.6, SKY - 2.4, 4.8), A(0.2, SKY - 1.6, -8), 58, 60, 0.05),
  go(18, A(0.6, SKY - 20.6, 3.3), A(0, SKY - 20.5, 0), A(-0.3, SKY - 23.2, 2.6), A(0, SKY - 23.1, 0), 50, 48, -0.07),
  go(19, A(-0.6, 1.1, 11.0), A(0, 2.5, -12), A(-0.2, 1.5, 9.3), A(0, 2.4, -12), 62, 62, 0.0),
  go(20, A(SX + 2.7, 1.2, -4.0), A(SX + 0.3, 1.45, -10), A(SX + 1.4, 1.5, -5.0), A(SX + 0.35, 1.45, -10), 54, 52, -0.02),
  go(21, A(SX + 0.1, 0.7, -6.2), A(SX, 1.45, -10), A(SX, 0.8, -5.2), A(SX, 1.7, -10), 60, 62, 0.05),
  push(22, A(SX + 0.4, 1.75, -5.0), A(SX, 1.8, -8), 0.0035, 46, -0.04),
  go(23, A(-3.4, 1.0, -3.4), A(0.8, 2.4, -17), A(2.6, 1.3, -4.8), A(0.4, 2.5, -17), 60, 60, 0.03),
  go(24, R(6, -1.0, 1.75, 2.4), R(6, 0, 2.35, -1.9), R(6, 0.15, 1.95, 1.5), R(6, 0, 2.4, -1.9), 50, 48, -0.04),
  go(25, A(1.5, 1.0, -6.4), A(0, 4.0, -24), A(1.3, 0.9, -5.2), A(0, 4.4, -24), 62, 64, 0.05),
  go(26, A(-10.8, 1.0, -10.2), A(-13.8, 5.6, -22), A(-10.6, 0.9, -9.0), A(-13.9, 5.8, -22), 64, 66, -0.05),
  go(27, A(10.2, 1.2, -2.2), A(9.6, 1.5, -10.6), A(9.75, 1.35, -2.9), A(9.55, 1.55, -10.6), 56, 56, 0.02),
  go(28, A(-2.2, 1.3, -7.6), A(0.1, 1.5, -13), A(-0.6, 1.45, -8.8), A(0.05, 1.55, -13), 50, 48, -0.02),
  push(29, A(0.2, 1.5, -10.9), A(-0.45, 1.4, -13), 0.003, 46, 0.04),
  go(30, N(2.2, 1.0, 1.6), N(-0.2, 2.0, -9), N(0.8, 1.35, 0.0), N(-0.1, 1.9, -9), 58, 56, 0.02),
  go(31, R(5, -0.6, 1.45, 3.5), R(5, 0, 1.85, -3), R(5, 0.15, 1.6, 2.9), R(5, 0, 1.9, -3), 56, 56, -0.02),
  go(32, R(3, 0.6, 1.5, 1.9), R(3, 0, 1.4, -2.2), R(3, -0.05, 1.55, 1.35), R(3, 0, 1.42, -2.2), 52, 51, 0.03),
  go(33, R(5, 0.4, 1.8, 1.9), R(5, 0, 1.25, -2.2), R(5, 0.12, 1.65, 1.2), R(5, 0, 1.1, -2.2), 50, 50, -0.03),
  go(34, C(0.7, 1.5, -6.9), C(0, 1.75, -10), C(0.1, 1.65, -7.4), C(0, 1.75, -10), 48, 46, 0.05),
  go(35, C(-1.5, 1.2, -3.0), C(0.3, 3.6, -22), C(-0.2, 2.6, -8.0), C(0.2, 3.4, -22), 58, 56, -0.02),
  go(36, A(5.2, 5.2, -1.4), A(-2.0, 1.6, -22), A(1.5, 3.3, 1.2), A(-1.6, 2.2, -22), 58, 58, 0.03),
  (f) => { const u = glide((f - at(37)) / 80); return { pos: A(lerp(1.3, 0, u), lerp(1.45, 1.7, u), lerp(11.0, 10.3, u)), look: A(0, lerp(1.75, 1.85, u), 3), fov: 52, roll: sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[0.55, 0.9], [1.7, 0.7], [T_BATS, 0.5], [T_PEARL, 0.6], ...T_TICK.map((x) => [x, 0.35] as [number, number]), [T_NUT, 0.5], [T_FRIDGE, 0.4], [T_DOOR, 0.6], [T_OUT, 0.6], [T_HANG, 1.6], [T_TOWER, 1.6], [T_CAR, 1.6], [T_WORKED, 0.6], [T_TEN, 0.6], [T_DROPI, 0.5], [T_OWN, 0.4]];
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
const CINF = [3.5, 2.2, 2.4, 1.6, 2.6, 2.2, 2.4, 3, 3, 2, 2.4, 2.4, 1.6, 3, 2.6, 2, 3.5, 2.4, 3.5, 2.8, 2.8, 2.2, 3.5, 2.2, 3.5, 3.5, 2.6, 2.6, 2.2, 3.2, 2.2, 2.4, 2.4, 2.2, 3.5, 3.5, 2.2];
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
