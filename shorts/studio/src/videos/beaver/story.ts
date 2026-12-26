// "The Beavers Who Fell From the Sky" (Idaho, 1948): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/beaver/voice/captions.json, voice 70.8 s).
export const FPS = 30;
export const TOTAL = 2220; // 74 s (voice 70.8 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
// WILD = the wilderness valley: a meadow (y 0), a creek along x at z -15, forest and peaks all round, the sky above it.
// TOWN = Payette Lake: the village shore (x 0), the beavers' dam (x -120), the flooded yard (x 120).
// FIELD = the airfield. TRAIL = where the road ends (x 0), the mountain trail (x 120). ROOMS = office, warehouse, workshop, cabin.
export const WILD: V3 = [0, 0, 0], TOWN: V3 = [3000, 0, 0], FIELD: V3 = [0, 0, 3000], TRAIL: V3 = [3000, 0, 3000], ROOMS: V3 = [0, 0, -3000];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const W = (x: number, y: number, z: number) => h(WILD, x, y, z), Tn = (x: number, y: number, z: number) => h(TOWN, x, y, z);
export const Fd = (x: number, y: number, z: number) => h(FIELD, x, y, z), Tr = (x: number, y: number, z: number) => h(TRAIL, x, y, z);
export const ROOM_X = [-40, -15, 10, 45];
export const Rm = (k: number, x: number, y: number, z: number) => h(ROOMS, ROOM_X[k] + x, y, z);
export const DAM = -120, YARD = 120, PATH = 120, FLOOD = 0.42;
export const SKY = 110; // how high the plane flies over the meadow

// ---------------- word times (voice/captions.json) ----------------
export const T_THREW = 2.34, T_PLANE = 3.18, T_PURP = 4.29, T_HOMES = 5.47, T_LIVED = 8.94, T_FLOOD = 10.06, T_DEEP = 11.36, T_NOROAD = 13.91, T_MULES = 16.25, T_HEAT = 17.23, T_PANIC = 18.26;
export const T_OFF = 19.26, T_HETER = 20.77, T_IDEA = 21.37, T_HADB = 21.9, T_HADP = 23.02, T_WAR = 24.32, T_PARA = 26.38, T_WILLOW = 28.99, T_CHEW = 30.21, T_REM = 31.85, T_GROUND = 33.79;
export const T_WOOD = 35.16, T_POP = 35.85, T_LAND = 37.0, T_PICK = 38.04, T_OLD = 38.56, T_GERO = 40.6, T_DROP = 41.83, T_AGAIN = 43.68, T_AGAIN2 = 44.58, T_CLIMB = 46.17, T_PICKUP = 47.42, T_FIN = 48.66, T_GAVE = 49.75, T_SAW = 50.59, T_BACK = 51.75, T_BOX = 52.71;
export const T_FALL = 53.5, T_76 = 53.65, T_FLOAT = 54.77, T_ALLBUT = 56.94, T_FIRST = 59.09, T_GERO2 = 60.15, T_FEM = 61.36, T_LAND2 = 62.87, T_POP2 = 63.65, T_RAN = 65.43, T_GERO3 = 66.89, T_LONG = 68.66, T_CASE = 69.67;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "wild" | "town" | "field" | "trail" | "rooms";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "wild", "hook: a crate tumbles out of a plane at the lens, a beaver in it", { sunAz: 130, sunEl: 42 }],
  [64, "day", "wild", "the plane, side on: crates go out, chutes open", { sunAz: 140, sunEl: 40 }],
  [124, "lamp", "rooms", "on purpose: the man at the door"],
  [160, "day", "town", "new homes by Payette Lake", { sunAz: 135, sunEl: 34 }],
  [221, "golden", "town", "the beavers were there first: a tree comes down", { sunAz: 140, sunEl: 20 }],
  [288, "day", "town", "the flooded yard", { sunAz: 130, sunEl: 40 }],
  [337, "golden", "wild", "deep in the mountains: over the valley", { sunAz: 60, sunEl: 13 }],
  [413, "day", "trail", "no road goes there", { sunAz: 130, sunEl: 36 }],
  [463, "day", "trail", "the mule train", { sunAz: 140, sunEl: 44 }],
  [505, "day", "trail", "a hot beaver", { sunAz: 130, sunEl: 52 }],
  [535, "day", "trail", "the mules panic", { sunAz: 130, sunEl: 40 }],
  [574, "lamp", "rooms", "Elmo Heter at his desk"],
  [650, "lamp", "rooms", "he had beavers. He had an airplane"],
  [716, "lamp", "rooms", "a warehouse of parachutes"],
  [826, "lamp", "rooms", "the willow box"],
  [896, "lamp", "rooms", "chewed right through"],
  [952, "day", "wild", "what if they did not wait", { sunAz: 130, sunEl: 44 }],
  [1030, "lamp", "rooms", "the wooden box pops open"],
  [1128, "golden", "field", "the line-up", { sunAz: 140, sunEl: 24 }],
  [1192, "golden", "field", "Geronimo", { sunAz: 150, sunEl: 16 }],
  [1246, "day", "field", "drop one", { sunAz: 130, sunEl: 40 }],
  [1306, "day", "field", "again", { sunAz: 60, sunEl: 44 }],
  [1332, "golden", "field", "and again", { sunAz: 140, sunEl: 22 }],
  [1360, "day", "field", "he climbs out; a man is there", { sunAz: 130, sunEl: 38 }],
  [1454, "golden", "field", "he gives up", { sunAz: 140, sunEl: 18 }],
  [1514, "golden", "field", "he sees them coming and gets back in", { sunAz: 140, sunEl: 18 }],
  [1600, "golden", "wild", "seventy-six beavers in the sky", { sunAz: 35, sunEl: 12 }],
  [1702, "golden", "wild", "all but one", { sunAz: 12, sunEl: 8 }],
  [1752, "lamp", "rooms", "the very first plane"],
  [1834, "lamp", "rooms", "three young females"],
  [1876, "day", "wild", "they land", { sunAz: 130, sunEl: 40 }],
  [1938, "day", "wild", "the females run out", { sunAz: 140, sunEl: 42 }],
  [2002, "day", "wild", "Geronimo stays in the box", { sunAz: 130, sunEl: 40 }],
  [2046, "golden", "wild", "a long time", { sunAz: 140, sunEl: 13 }],
  [2084, "night", "wild", "the final image: two eyes in a box under the stars"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, [34, 35].includes(s.id) ? 12 : 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => ![2, 10, 13, 16, 20, 26, 28, 30, 32, 33, 34, 35].includes(s.id)).map((s) => s.a);
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- motion paths (shared with cast.ts) ----------------
const at = (i: number) => SHOTS[i - 1].a, len = (i: number) => SHOTS[i - 1].b - SHOTS[i - 1].a;
/** shot 1: the crate's fall, plane to lens */
export const crate1 = (f: number): V3 => { const u = clamp01((f + 4) / 72), k = 1 - (1 - u) ** 1.9; return W(lerp(-1.6, 0.3, k), lerp(SKY + 0.6, SKY - 7.6, k), lerp(-3.5, 12.1, k)); };
/** shot 2: the plane's x at time t */
export const plane2 = (t: number) => -6 + 11 * (t - 2.1);
/** a parachute drop: straight down onto the ground point p, touching down at t0 */
export const dropY = (t: number, t0: number, v = 3.6) => Math.max(0, v * (t0 - t));
export const X22 = -9, X23 = 9; // where the second and third drops land
export const mule9 = (t: number): number => PATH - 3.4 + 1.5 * (t - 15.4);

// ---------------- camera ----------------
const T = (f: number) => f / FPS;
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
const CAMF: ((f: number) => Shot)[] = [
  (f) => ({ pos: W(0.3 + 0.004 * f, SKY - 8.0, 15.5), look: lerp3(W(-0.6, SKY + 0.6, -3), W(0.2, SKY - 6.6, 6), glide((f + 14) / 60)), fov: 52, roll: 0.07 - 0.0016 * f }),
  (f) => { const x = plane2(T(f)); return { pos: W(x - 3.4 - 0.02 * (f - 64), SKY - 1.9, 19), look: W(x - 2.3, SKY - 1.7, 0), fov: 52, roll: -0.04 }; },
  push(3, Rm(3, 0.5, 1.6, 1.7), Rm(3, 0.12, 1.62, -2.6), 0.006, 34),
  go(4, Tn(-8, 6.4, 19), Tn(2, 2.4, -8), Tn(-2.0, 1.9, 9.6), Tn(2.6, 1.6, -4), 48, 42),
  go(5, Tn(DAM - 1.6, 1.5, 8.6), Tn(DAM + 0.4, 1.7, 0), Tn(DAM - 0.7, 1.05, 5.6), Tn(DAM + 0.5, 1.2, 0), 46, 46, 0.02),
  go(6, Tn(YARD + 2.6, 2.6, 8.4), Tn(YARD, 1.2, 0), Tn(YARD + 0.9, 1.6, 4.6), Tn(YARD - 0.05, 1.4, 0), 46, 42),
  go(7, W(-46, 46, 92), W(6, 8, -40), W(10, 20, 44), W(4, 6, -60), 50, 46, -0.03),
  go(8, Tr(-3.0, 1.5, 9.6), Tr(0.4, 1.6, 0), Tr(-1.8, 1.7, 6.4), Tr(0.7, 1.7, 0), 48, 44),
  (f) => { const x = 3000 + mule9(T(f)); return { pos: [x + 4.6 - 0.03 * (f - 463), 1.3, TRAIL[2] + 8.8], look: [x + 0.12, 1.25, TRAIL[2]], fov: 46, roll: 0.02 }; },
  push(10, Tr(PATH + 20.45, 1.5, 2.3), Tr(PATH + 20, 1.42, 0), 0.007, 36),
  (f) => ({ pos: Tr(PATH + 41.6 + 0.09 * shake(f, 1), 0.9 + 0.06 * shake(f + 5, 1), 8.6 - 0.02 * (f - 535)), look: Tr(PATH + 40.25, 1.85, 0), fov: 50, roll: 0.07 }),
  go(12, Rm(0, 1.6, 2.0, 3.6), Rm(0, 0, 1.25, -1.6), Rm(0, 0.5, 1.5, 2.0), Rm(0, 0.05, 1.16, -1.5), 42, 38),
  (f) => run([{ f: at(13), s: (g) => dolly(Rm(0, 1.25, 1.35, 0.85), Rm(0, 0.6, 1.12, -0.62), pushK(g, at(13), 0.004), { fov: 38 }) }, { f: 680, dur: 14, s: (g) => dolly(Rm(0, 0.9, 1.5, 1.75), Rm(0, 0.12, 1.32, -1.3), pushK(g, 680, 0.004), { fov: 36 }) }], f),
  (f) => run([{ f: at(14), s: (g) => dolly(Rm(1, -0.9, 1.7, 3.9), Rm(1, -0.15, 1.5, -1.2), pushK(g, at(14), 0.0025), { fov: 46 }) }, { f: 776, dur: 20, s: (g) => dolly(Rm(1, 0.7, 1.4, 4.0), Rm(1, 0, 1.25, -0.6), pushK(g, 776, 0.002), { fov: 50 }) }], f),
  go(15, Rm(2, -1.5, 1.9, 2.7), Rm(2, 0, 1.2, -1), Rm(2, -0.5, 1.6, 1.8), Rm(2, 0.05, 1.3, -1), 40, 36),
  push(16, Rm(2, 0.5, 1.5, 2.05), Rm(2, 0.12, 1.19, -0.3), 0.005, 36),
  (f) => ({ pos: W(1.0, SKY + 2.2 - 0.004 * (f - 952), 4.4 - 0.008 * (f - 952)), look: W(0.0, SKY + 0.9, 0), fov: 44, roll: 0.06 * Math.sin(f * 0.06) }),
  (f) => run([{ f: at(18), s: (g) => dolly(Rm(2, 0.7, 1.8, 4.2), Rm(2, -0.08, 1.1, 0.3), pushK(g, at(18), 0.001), { fov: 48 }) }, { f: 1062, dur: 14, s: (g) => dolly(Rm(2, 0.9, 1.0, 3.9), Rm(2, 0, 0.75, 0.9), pushK(g, 1062, 0.002), { fov: 44, roll: 0.03 }) }], f),
  (f) => ({ pos: lerp3(Fd(-3.2, 0.95, 5.2), Fd(1.3, 0.95, 4.8), glide((f - 1128) / 64)), look: lerp3(Fd(-1.5, 0.85, 0), Fd(0.85, 0.85, 0), glide((f - 1128) / 58)), fov: 46, roll: 0.01 }),
  push(20, Fd(1.35, 0.34, 2.25), Fd(1.2, 0.62, 0), 0.0055, 40, -0.03),
  (f) => { const y = dropY(T(f), T_DROP + 0.75); return { pos: Fd(2.4, 1.2, 9.6), look: Fd(0, 1.0 + 0.55 * y, 0), fov: 52, roll: 0.02 }; },
  (f) => { const y = dropY(T(f), T_AGAIN + 0.3); return { pos: Fd(X22 + 1.4, 0.5, 5.4), look: Fd(X22, 0.9 + 0.55 * y, 0), fov: 54, roll: -0.05 }; },
  (f) => { const y = dropY(T(f), T_AGAIN2 + 0.22); return { pos: Fd(X23 - 1.6, 5.6, 6.0), look: Fd(X23, 0.6 + 0.5 * y, 0), fov: 50, roll: 0.06 }; },
  (f) => run([{ f: at(24), s: (g) => dolly(Fd(-2.0, 1.0, 5.6), Fd(-0.1, 0.8, 0.4), pushK(g, at(24), 0.002), { fov: 44 }) }, { f: 1412, dur: 14, s: (g) => dolly(Fd(1.5, 1.5, 4.4), Fd(0.95, 1.08, 0.6), pushK(g, 1412, 0.004), { fov: 42, roll: 0.02 }) }], f),
  push(25, Fd(0.5, 0.75, 2.9), Fd(0.1, 0.6, 0.4), 0.0055, 38, -0.02),
  go(26, Fd(-1.9, 1.35, 5.6), Fd(0.35, 0.95, 0), Fd(-0.7, 1.05, 3.9), Fd(0.5, 0.68, 0), 46, 46),
  go(27, W(-10, SKY - 20, 62), W(4, SKY - 30, -40), W(6, SKY - 44, 46), W(0, SKY - 52, -60), 52, 56, 0.03),
  go(28, W(0, SKY - 2.0, 15), W(0.4, SKY + 1.0, 0), W(0.9, SKY - 1.0, 12.5), W(0.2, SKY + 0.6, 0), 44, 44, -0.02),
  go(29, Rm(3, -1.5, 1.35, 2.4), Rm(3, -0.2, 1.0, -1), Rm(3, -0.5, 1.12, 1.5), Rm(3, -0.3, 0.8, -1), 42, 38),
  push(30, Rm(3, 0.35, 1.15, 2.1), Rm(3, 0.98, 0.72, -1), 0.004, 40),
  (f) => { const y = dropY(T(f), T_LAND2 + 0.12, 3); return { pos: lerp3(W(-3.6, 1.6, 8.6), W(-1.0, 1.1, 4.3), glide((f - 1886) / 50)), look: W(0, 0.75 + 0.5 * y, 0), fov: 50, roll: -0.02 }; },
  go(32, W(0.9, 0.55, 5.2), W(-0.2, 0.7, 0), W(1.0, 0.75, 6.0), W(-0.1, 0.6, 0), 50, 50, 0.02),
  push(33, W(0.3, 1.2, 3.6), W(-0.02, 0.72, 0), 0.002, 40),
  push(34, W(-1.5, 0.8, 4.2), W(0, 0.62, 0), 0.004, 42, 0.02),
  (f) => { const u = glide((f - 2084) / 110); return { pos: lerp3(W(0.45, 1.0, 3.3), W(1.0, 1.15, 5.3), u), look: lerp3(W(0, 0.76, 0), W(0.22, 1.32, 0), u), fov: lerp(40, 46, u), roll: sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_LIVED + 0.45, 0.8], [T_PANIC + 0.1, 0.8], [T_POP + 0.5, 0.6], [T_DROP + 0.75, 0.9], [T_AGAIN + 0.3, 0.9], [T_AGAIN2 + 0.22, 0.9], [T_LAND2 + 0.12, 0.9]];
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
const CINF = [5, 3, 5, 2, 3, 4, 1.5, 3, 3, 6, 3, 4, 6, 3, 4, 7, 4, 3, 4, 7, 3, 3, 3, 4, 7, 4, 0.6, 3, 5, 6, 3, 3, 7, 5, 6];
export const DOF: Dof[] = [...SHOTS.map((s, i) => ({ f: s.a, cInf: CINF[i] })), { f: 2110, dur: 60, cInf: 1.5 }];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
