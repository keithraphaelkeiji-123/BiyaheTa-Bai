// "The Goat Sweden Can't Stop Burning" (the Gävle goat, 1966-today): timeline, places, cameras and lens, timed to the
// Adam voice (shorts/goat/voice/captions.json, voice 78.4 s).
export const FPS = 30;
export const TOTAL = 2420; // 80.7 s (voice 78.4 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "square" | "field" | "rooms";
export const ORIGIN: Record<Set, V3> = { square: [0, 0, 0], field: [3000, 0, 0], rooms: [4000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the shop 1966, 1 the police, 2 the cell, 3 the line-up, 4 the hackers, 5 the guard hut */
export const ROOM_X = [-60, -30, 0, 30, 60, 90];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the goat's eyes (centre of the right one, radius); must match GOAT in world_sets */
export const GOATP = { eye: [3.42, 9.98, 0.46] as V3, er: 0.46 };
/** the goat's usual turn: three quarters toward the lens */
export const GY = -0.85;

// ---------------- word times (voice/captions.json) ----------------
export const T_GIANT = 2.44, T_BURN = 5.78, T_1966 = 7.54, T_BIG = 11.24, T_GOAT = 13.52, T_43 = 14.13, T_TONS = 15.19, T_MID = 16.24, T_UP = 17.73, T_KEPT = 19.37, T_PEOP = 20.82, T_CAR = 24.62, T_THRU = 25.29, T_LEGS = 26.12, T_2001 = 27.09, T_ONFIRE = 29.46, T_SAID = 30.38, T_LEGAL = 32.31, T_JAIL = 34.28, T_ARROW = 37.25, T_SUSP = 38.55, T_SANTA = 39.97, T_GING = 41.08, T_FENCE = 43.31, T_GUARD = 43.91, T_CAMS = 44.18, T_HACK = 46.75, T_KNOCK = 47.4, T_GUESS = 48.59, T_BRIBE = 52.14, T_KID = 53.88, T_HELI = 54.92, T_FIFTY = 57.69, T_PARTY = 58.75, T_ASH = 59.93, T_NOF = 63.11, T_NOA = 63.55, T_SAFE = 65.39, T_BIRDS = 66.84, T_SEEDS = 68.16, T_ATE = 68.77, T_DOWN = 70.63, T_BUILDS = 74.05, T_BURN2 = 76.15, T_RID = 77.26;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; fire?: boolean; what: string };
const DAY = { sunAz: 140, sunEl: 38 }, GOLD = { sunAz: 140, sunEl: 22 }, NT = { sunAz: 140, sunEl: 40 }, FI = { sunAz: 140, sunEl: 40, fire: true };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "golden", "square", "hook: the crane lowers the goat's head", GOLD],
  [61, "golden", "square", "the giant face and the tiny town", GOLD],
  [117, "night", "square", "somebody strikes a match", NT],
  [162, "night", "square", "ablaze", FI],
  [209, "day", "rooms", "1966, three shopkeepers"],
  [276, "day", "rooms", "a bigger drawing"],
  [388, "day", "square", "they put up a goat", DAY],
  [424, "day", "square", "forty-three feet, three tons", DAY],
  [486, "night", "square", "midnight", NT],
  [531, "night", "square", "up in flames", FI],
  [580, "day", "square", "building it again", DAY],
  [619, "night", "square", "people coming for it", NT],
  [678, "golden", "square", "the student's car", GOLD],
  [756, "golden", "square", "through the back legs", GOLD],
  [812, "night", "square", "the tourist", NT],
  [873, "night", "square", "he set it on fire", FI],
  [911, "lamp", "rooms", "perfectly legal"],
  [989, "night", "rooms", "eighteen days"],
  [1054, "night", "square", "the flaming arrow", FI],
  [1149, "day", "rooms", "the suspects"],
  [1198, "day", "rooms", "Santa and a gingerbread man"],
  [1276, "day", "square", "fences, guards, cameras", DAY],
  [1364, "lamp", "rooms", "the hackers"],
  [1422, "lamp", "rooms", "the cameras go dark"],
  [1457, "lamp", "rooms", "guess what burned"],
  [1513, "night", "square", "the bribe", NT],
  [1584, "night", "square", "the goat hears the plan", NT],
  [1646, "night", "square", "by helicopter", NT],
  [1692, "golden", "square", "the fiftieth birthday", GOLD],
  [1785, "night", "square", "ashes", NT],
  [1845, "day", "square", "a quiet 2023", DAY],
  [1925, "day", "square", "finally safe", DAY],
  [1990, "day", "square", "a bird on the nose", DAY],
  [2028, "day", "square", "the whole flock", DAY],
  [2059, "day", "square", "eaten", DAY],
  [2091, "golden", "field", "sixty years in a row", GOLD],
  [2187, "golden", "square", "building it again", GOLD],
  [2264, "night", "square", "you can't get rid of it", NT],
];
/** how much a fire lights the square, 0..1 */
export const fireK = (id: number, t: number) => { const fl = 0.9 + 0.1 * Math.sin(t * 17) * Math.sin(t * 7.3); return fl * (id === 4 ? 1 : id === 10 ? smooth((t - T_UP) / 0.35) : id === 16 ? smooth((t - T_ONFIRE + 0.25) / 0.3) : id === 19 ? smooth((t - T_ARROW - 0.1) / 0.4) : 0); };
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 5, 7, 9, 11, 12, 13, 15, 17, 19, 20, 22, 23, 26, 29, 31, 36, 37, 38].includes(s.id)).map((s) => s.a);
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** the student's car: x along z = 7 as it races for the goat */
export const CARX = (f: number) => -26 + 0.21 * (f - 678);
export const ARROW0 = 35.1;
/** the flaming arrow's way to the goat's chest */
export const ARROW = (u: number): V3 => [lerp(-20, -0.4, u), 2.0 + lerp(0, 4.6, u) + 6.5 * u * (1 - u), lerp(13, 2.1, u)];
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
const A = (x: number, y: number, z: number) => at3("square", x, y, z), F = (x: number, y: number, z: number) => at3("field", x, y, z);
const R = Rm;
const CAMF: ((f: number) => Shot)[] = [
  go(1, A(5.5, 0.9, 21), A(0.6, 8.2, 0), A(4.4, 1.3, 18), A(0.9, 8.6, 0), 47, 45, -0.03),
  go(2, A(10.5, 13.2, 14.5), A(1.6, 7.0, 1.5), A(8.4, 11.6, 11.6), A(2.0, 8.0, 2.0), 46, 44),
  push(3, A(-0.3, 0.6, 15.7), A(0.85, 3.2, 9), 0.003, 56, 0.03),
  go(4, A(-3, 1.4, 25), A(0.4, 7.2, 0), A(-1, 1.6, 21.5), A(0.6, 7.6, 0), 48, 48),
  go(5, R(0, -0.7, 1.75, 1.7), R(0, 0.05, 1.28, -3.5), R(0, -0.3, 1.7, 0.9), R(0, 0.03, 1.28, -3.5), 46, 43),
  go(6, R(0, 0.9, 1.5, 0.5), R(0, 0, 1.32, -2.8), R(0, 0.35, 1.62, 0.9), R(0, 0, 1.42, -2.8), 44, 45),
  go(7, A(6.2, 1.2, 13.5), A(1.0, 5.6, 0), A(8.4, 8.2, 17.5), A(1.3, 7.6, 1), 50, 48),
  go(8, A(1.3, 3.2, 27.5), A(1.3, 6.1, 0), A(1.3, 3.6, 26), A(1.3, 6.2, 0), 42, 42),
  go(9, A(-9.0, 19.0, -22.5), A(-13, 18.2, -44), A(-10.2, 19.2, -25), A(-13, 18.4, -44), 54, 52, 0.03),
  (f) => ({ ...go(10, A(4.5, 1.0, 17), A(1, 7.0, 0), A(5.4, 1.4, 19.5), A(0.8, 7.8, 0), 52, 54)(f), roll: 0.02 * Math.sin(f * 1.9) }),
  go(11, A(-8, 5.5, 20), A(0, 5.8, 0), A(-3, 4.5, 21.5), A(0.4, 6.3, 0), 46, 46),
  go(12, A(6, 24, 17), A(0.6, 2, 2), A(3, 21, 15.5), A(0.6, 2.4, 2), 50, 48, 0.05),
  (f) => { const x = CARX(f); return { pos: A(x + 6.4, 0.95 + shake(f, 0.012), 9.2), look: A(x + 0.4, 1.35, 6.9), fov: 40, roll: 0.03 + 0.01 * Math.sin(f * 0.8) }; },
  go(14, A(1.0, 1.5, 24.5), A(-0.9, 5.6, 0), A(-0.4, 1.7, 23), A(-1.3, 5.4, 0), 46, 46),
  push(15, A(0.35, 1.5, 15.0), A(0.55, 1.62, 11.8), 0.0025, 42),
  go(16, A(-0.6, 0.75, 15.9), A(0.75, 3.7, 6), A(-0.8, 0.7, 16.3), A(0.75, 3.9, 6), 60, 60, -0.03),
  go(17, R(1, 0.75, 1.65, 1.0), R(1, 0, 1.34, -2.8), R(1, 0.25, 1.62, 0.4), R(1, 0, 1.36, -2.8), 44, 41),
  go(18, R(2, -0.9, 1.5, 1.5), R(2, 0, 1.45, -3), R(2, -0.3, 1.55, 0.7), R(2, 0.05, 1.5, -3), 46, 44, 0.02),
  (f) => { const u = clamp01((f / FPS - ARROW0) / (T_ARROW - ARROW0)), p = ARROW(u), k = glide((f / FPS - T_ARROW) / 0.7), a0 = A(p[0] - 0.9 + 1.4 * u, p[1] + 0.1, p[2] + 6.2), l0 = A(p[0] + 0.1, p[1] - 0.2, p[2]); return { pos: lerp3(a0, A(4.5, 2.2, 21), k), look: lerp3(l0, A(0.9, 7.4, 0), k), fov: lerp(46, 48, k), roll: 0.04 * (1 - k) }; },
  go(20, R(3, 0, 1.35, 1.9), R(3, 0, 1.25, -4), R(3, 0, 1.35, 1.3), R(3, 0, 1.25, -4), 46, 45),
  (f) => { const k = glide((f / FPS - T_GING + 0.2) / 0.35); return { pos: R(3, lerp(-0.6, 0.62, k), 1.45, lerp(-0.2, 0.25, k) - 0.004 * (f - at(21))), look: R(3, lerp(-0.45, 0.52, k), lerp(1.42, 1.02, k), -3), fov: 42, roll: 0.02 }; },
  go(22, A(-6, 7.5, 24), A(0.4, 5.6, 0), A(-2, 5.5, 22.5), A(0.6, 6.0, 0), 46, 46),
  go(23, R(4, -0.6, 1.6, 1.4), R(4, 0, 1.42, -3.3), R(4, -0.2, 1.62, 0.7), R(4, 0, 1.46, -3.3), 44, 41, -0.03),
  push(24, R(5, -1.25, 1.55, 1.1), R(5, -1.25, 1.42, -3.2), 0.005, 38),
  go(25, R(5, 0.3, 1.6, 0.9), R(5, 0.75, 1.72, -3.6), R(5, 0.5, 1.65, 0.1), R(5, 0.95, 1.75, -3.6), 44, 42),
  go(26, A(-0.6, 1.5, 14.0), A(0, 1.36, 9.4), A(-0.2, 1.48, 13.2), A(0.02, 1.36, 9.4), 42, 40),
  go(27, A(6.6, 5.6, 12.5), A(2.3, 8.0, 2.2), A(5.7, 6.8, 9.8), A(2.5, 8.9, 2.4), 48, 44, 0.03),
  go(28, A(1.6, 1.0, 24), A(0.6, 10.2, 0), A(2.6, 1.2, 25.5), A(0.6, 10.6, 0), 56, 56),
  go(29, A(-4.5, 2.4, 22), A(0.7, 6.4, 1), A(-0.4, 1.7, 21), A(0.8, 6.9, 1), 48, 48),
  go(30, A(-1.6, 1.3, 16.2), A(0.0, 4.1, 2), A(-1.1, 1.35, 17.2), A(0.0, 4.5, 2), 58, 58),
  go(31, A(-1.3, 1.6, 17.4), A(0.9, 3.5, 4), A(-0.7, 1.55, 16.6), A(0.9, 3.6, 4), 58, 57),
  push(32, A(8.4, 10.6, 9.4), A(2.7, 8.9, 2.7), 0.003, 44, -0.02),
  push(33, A(9.0, 8.9, 8.6), A(3.0, 9.0, 3.1), 0.006, 38, 0.03),
  go(34, A(7, 6.5, 19), A(1, 7, 0), A(5, 5.5, 20), A(1, 7, 0), 46, 48, 0.03),
  go(35, A(2.4, 1.1, 19), A(0.9, 5.9, 1), A(2.0, 1.2, 18), A(0.9, 5.9, 1), 50, 50),
  (f) => { const u = (f - at(36)) / len(36); return { pos: F(-35 + 60 * u, 4.6, 33), look: F(-31 + 60 * u, 5.4, 0), fov: 46, roll: sway(f) }; },
  go(37, A(9.5, 11, 17), A(0.8, 7.2, 0), A(4.6, 2.6, 22), A(0.8, 6.2, 0), 47, 48),
  (f) => { const k = glide((f / FPS - 77.45) / 0.75); return { pos: lerp3(A(-0.3, 0.6, 15.9), A(7.6, 9.6 - 0.002 * (f - at(38)), 9.6), k), look: lerp3(A(0.85, 3.2, 9), A(2.7, 8.9, 2.7), k), fov: lerp(56, 42, k), roll: 0.03 * (1 - k) + sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[1.95, 0.9], [T_BURN, 0.6], [T_BIG, 0.5], [T_TONS, 1.2], [T_UP, 1.4], [T_THRU + 0.12, 1.5], [T_LEGS + 0.1, 0.7], [T_ONFIRE, 0.8], [T_ARROW, 1.0], [T_SANTA, 0.6], [T_GING, 0.6], [T_FENCE, 0.6], [T_GUARD, 0.5], [T_CAMS, 0.5], [T_KNOCK, 0.6], [T_GUESS, 0.5], [T_HELI, 0.5], [T_ATE, 0.6], [T_RID, 0.4]];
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
const CINF = [1.6, 2.0, 1.6, 1.6, 2.2, 2.2, 1.8, 1.0, 1.4, 1.4, 1.4, 1.2, 2.2, 1.4, 2.6, 1.6, 2.2, 2.2, 1.6, 2.0, 2.4, 1.4, 2.4, 2.4, 2.2, 2.6, 2.0, 1.2, 1.6, 1.4, 1.6, 2.2, 2.4, 1.4, 1.6, 1.0, 1.6, 1.6];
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
