// "The Aircraft Carrier Made of Ice" (Project Habakkuk, 1942-43): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/habakkuk/voice/captions.json, voice 76.9 s).
export const FPS = 30;
export const TOTAL = 2370; // 79 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "sea" | "lake" | "rooms";
export const ORIGIN: Record<Set, V3> = { sea: [0, 0, 0], lake: [6000, 0, 0], rooms: [6000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 Pyke's study, 1 Churchill's office, 2 the cold store, 3 the conference, 4 the map room */
export const ROOM_X = [0, 60, 120, 180, 240];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the ice carrier: bow at z = +150, flat deck at DECK */
export const DECK = 15, HW = 23;

// ---------------- word times (voice/captions.json) ----------------
export const T_SUMMER = 3.87, T_SINK = 6.98, T_REACH = 10.07, T_PARK = 13.94, T_ICE = 16.36, T_WALL = 19.78, T_LOVE = 21.94, T_CRACK = 24.53, T_PYK = 27.34, T_GUN = 40.0, T_BANG1 = 41.94, T_BANG2 = 43.72, T_BUZZ = 46.83, T_BEE = 49.06, T_FLOAT = 59.2, T_SAG = 61.48, T_FREEZ = 63.84, T_PRICE = 65.19, T_PLANES = 67.06, T_CANC = 69.86, T_MACH = 71.29, T_SUM2 = 74.89, T_THREE = 76.23;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; what: string };
const DAY = { sunAz: 140, sunEl: 46 }, GOLD = { sunAz: 150, sunEl: 24 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "sea", "hook: the ice warship", DAY],
  [64, "day", "sea", "one tiny weakness", DAY],
  [112, "day", "sea", "summer", DAY],
  [143, "night", "sea", "u-boats"],
  [205, "golden", "sea", "sinking allied ships", GOLD],
  [262, "lamp", "rooms", "where planes could not reach"],
  [340, "day", "rooms", "an inventor named Pyke"],
  [414, "day", "rooms", "park an airfield"],
  [466, "day", "rooms", "build it out of ice"],
  [520, "day", "sea", "two thousand feet long", DAY],
  [592, "day", "sea", "walls forty feet thick", DAY],
  [640, "lamp", "rooms", "Churchill loved it"],
  [692, "day", "rooms", "plain ice cracks"],
  [748, "day", "rooms", "mixed in wood pulp"],
  [838, "day", "rooms", "in secret"],
  [900, "day", "rooms", "under a meat market"],
  [1000, "day", "rooms", "the sales pitch"],
  [1095, "day", "rooms", "two blocks, a room of commanders"],
  [1188, "day", "rooms", "pulled out a gun"],
  [1252, "day", "rooms", "bang: the ice shatters"],
  [1308, "day", "rooms", "bang: the pykrete does not"],
  [1362, "day", "rooms", "round their legs"],
  [1430, "lamp", "rooms", "like an angry bee"],
  [1500, "day", "lake", "a lake in the Rockies", DAY],
  [1565, "day", "lake", "men who refused to fight", DAY],
  [1612, "day", "lake", "a test model", DAY],
  [1668, "day", "lake", "nobody told them", DAY],
  [1760, "day", "lake", "and it floated", DAY],
  [1802, "lamp", "rooms", "it would slowly sag"],
  [1885, "day", "sea", "a giant freezer", DAY],
  [1946, "lamp", "rooms", "the price kept climbing"],
  [1988, "day", "sea", "planes could fly farther", DAY],
  [2064, "lamp", "rooms", "cancelled"],
  [2118, "day", "lake", "they took the machinery out", DAY],
  [2205, "day", "lake", "its one weakness", DAY],
  [2270, "golden", "lake", "it took three", GOLD],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [4, 6, 7, 10, 12, 13, 17, 23, 24, 29, 30, 31, 32, 33, 34, 36].includes(s.id)).map((s) => s.a);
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
const S = S3("sea"), L = S3("lake");
const CAMF: ((f: number) => Shot)[] = [
  go(1, S(-34, 3.4, 196), S(-3, 13, 130), S(-15, 2.8, 177), S(-1, 14, 130), 56, 62, -0.04),
  go(2, S(-1.3, DECK + 1.5, 65.6), S(0.1, DECK + 1.5, 62), S(-0.5, DECK + 1.6, 64.8), S(0.08, DECK + 1.52, 62), 48, 44, 0.02),
  go(3, S(0.5, DECK + 0.75, 65.6), S(0.05, DECK + 1.75, 62), S(0.3, DECK + 0.65, 65.2), S(0.05, DECK + 1.7, 62), 54, 52, -0.03),
  go(4, S(7.6, 3.2, 11), S(0, 6.0, -3), S(5.6, 4.2, 6.4), S(0, 6.35, -3), 52, 48, 0.03),
  go(5, S(-26, 3.0, 58), S(0, 7, 0), S(-14, 4.2, 50), S(0, 8, 0), 54, 52, -0.02),
  go(6, Rm(4, -0.9, 1.7, 2.9), Rm(4, -0.05, 2.15, -3.4), Rm(4, 0.2, 2.0, 1.7), Rm(4, 0.05, 2.25, -3.4), 50, 47),
  go(7, Rm(0, 1.7, 1.6, 4.3), Rm(0, 0.0, 1.55, -1.4), Rm(0, 0.35, 1.6, 2.3), Rm(0, 0.02, 1.52, -1.4), 52, 47, 0.02),
  go(8, Rm(0, -1.0, 2.15, 1.95), Rm(0, 0.05, 1.4, -0.9), Rm(0, -0.3, 1.95, 1.85), Rm(0, 0.05, 1.45, -0.9), 50, 48, -0.02),
  go(9, Rm(0, 0.8, 1.3, 2.2), Rm(0, 0.0, 1.35, -0.9), Rm(0, 0.35, 1.4, 1.85), Rm(0, 0.0, 1.38, -0.9), 50, 47, 0.03),
  go(10, S(150, 66, 285), S(0, 4, 20), S(74, 44, 262), S(2, 6, 40), 46, 48),
  go(11, S(58, 4.0, 92), S(24, 8.5, 60), S(50, 3.4, 84), S(24, 8.5, 60), 52, 50, 0.03),
  go(12, Rm(1, -0.9, 1.35, 2.2), Rm(1, 0.02, 1.55, -1.7), Rm(1, -0.25, 1.45, 1.3), Rm(1, 0.02, 1.6, -1.7), 48, 44),
  go(13, Rm(2, -1.2, 1.25, 2.9), Rm(2, 0, 1.3, -0.8), Rm(2, 0.2, 1.3, 2.35), Rm(2, 0, 1.3, -0.8), 52, 49, 0.02),
  go(14, Rm(2, 1.4, 2.1, 2.9), Rm(2, 0, 1.25, -0.9), Rm(2, -0.2, 1.7, 2.4), Rm(2, 0, 1.4, -0.9), 52, 49),
  go(15, Rm(2, -0.5, 1.6, 3.2), Rm(2, 0.05, 1.5, 0.4), Rm(2, -0.1, 1.6, 2.6), Rm(2, 0.05, 1.52, 0.4), 48, 44, -0.02),
  go(16, Rm(2, -0.5, 1.5, 4.4), Rm(2, 0.3, 1.5, -2), Rm(2, 0.0, 1.6, 2.5), Rm(2, 0.02, 1.4, -2), 56, 50),
  go(17, Rm(3, -0.7, 1.7, 4.6), Rm(3, 0.25, 1.5, -1.6), Rm(3, 0.35, 2.05, 3.5), Rm(3, 0.1, 1.4, -1.2), 54, 50, 0.02),
  go(18, Rm(3, 0.3, 3.2, 3.9), Rm(3, 0, 1.2, -1.2), Rm(3, -0.1, 2.0, 2.75), Rm(3, 0, 1.4, -1.2), 56, 54),
  go(19, Rm(3, -0.75, 1.45, 1.6), Rm(3, 0.2, 1.55, -1.5), Rm(3, -0.35, 1.5, 1.15), Rm(3, 0.24, 1.6, -1.5), 47, 43, 0.03),
  go(20, Rm(3, 0.2, 1.4, 2.6), Rm(3, -0.08, 1.4, -0.8), Rm(3, 0.05, 1.4, 2.85), Rm(3, -0.08, 1.4, -0.8), 48, 50, -0.03),
  go(21, Rm(3, -0.35, 1.35, 3.0), Rm(3, -0.12, 1.4, -0.8), Rm(3, -0.16, 1.4, 2.8), Rm(3, -0.12, 1.4, -0.8), 48, 48, 0.03),
  go(22, Rm(3, -0.5, 0.45, 2.8), Rm(3, 0, 1.15, -1.4), Rm(3, 0.4, 0.5, 2.5), Rm(3, 0, 1.2, -1.4), 58, 56, 0.05),
  go(23, Rm(1, 0.85, 1.4, 1.7), Rm(1, 0.02, 1.5, -1.7), Rm(1, 0.3, 1.5, 1.0), Rm(1, 0.02, 1.55, -1.7), 48, 44, -0.02),
  go(24, L(-9, 6.5, 26), L(3, 7.5, -30), L(-3, 3.4, 18), L(1, 6.2, -30), 54, 52),
  go(25, L(-2.0, 1.2, 9.3), L(0, 1.4, 4.4), L(0.4, 1.35, 8.6), L(0.1, 1.42, 4.4), 50, 48, 0.02),
  go(26, L(5.6, 1.4, 5.0), L(1.6, 2.4, -8), L(4.0, 1.7, 4.3), L(1.5, 2.5, -8), 54, 52),
  go(27, L(0.7, 1.6, 10.9), L(0.05, 1.5, 6.2), L(0.2, 1.6, 10.1), L(0.02, 1.5, 6.2), 48, 45, -0.02),
  go(28, L(-7, 1.0, 10.4), L(0, 3.2, -8), L(-3.2, 1.35, 10.8), L(-0.2, 3.3, -8), 54, 54, 0.02),
  go(29, Rm(4, 0.9, 1.45, 2.6), Rm(4, 0, 1.5, -1.0), Rm(4, 0.05, 1.5, 1.9), Rm(4, 0, 1.45, -1.0), 52, 48),
  go(30, S(-4.6, DECK + 1.1, 71.5), S(0.5, DECK + 2.4, 62), S(-2.7, DECK + 1.4, 68.8), S(0.2, DECK + 2.1, 62), 54, 52, 0.02),
  go(31, Rm(1, 0.6, 1.4, 2.5), Rm(1, 0, 1.4, -1.6), Rm(1, 0.1, 1.65, 2.4), Rm(1, 0, 1.6, -1.6), 48, 49, -0.02),
  go(32, S(8, 22.5, 64), S(-1, 27.5, 10), S(3, 21.5, 58), S(0, 27.0, 4), 54, 54, 0.05),
  go(33, Rm(4, -0.35, 3.0, 0.5), Rm(4, 0, 0.98, -0.72), Rm(4, 0.08, 2.9, 0.2), Rm(4, 0, 0.98, -0.74), 46, 43, 0.04),
  go(34, L(3.8, 1.5, 11.6), L(0, 1.7, 0), L(1.2, 1.7, 11.0), L(0.0, 1.9, 0), 52, 50),
  go(35, L(-2.4, 0.9, 4.8), L(0, 2.2, -8), L(-1.0, 1.3, 2.6), L(0, 2.3, -8), 54, 50, -0.02),
  go(36, L(0.0, 1.25, 1.2), L(0.02, 0.8, -3.4), L(0.02, 1.7, 8.4), L(0.02, 1.15, -3.4), 46, 52),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_SINK, 1.6], [7.5, 0.8], [T_ICE + 0.1, 1.0], [T_WALL + 0.25, 1.4], [T_CRACK, 1.0], [T_PYK, 0.6], [T_BANG1, 1.6], [T_BANG2, 1.6], [T_CANC, 1.5], [T_PLANES, 0.5]];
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
const CINF = [1.0, 2.2, 2.0, 1.4, 1.2, 1.4, 1.8, 2.2, 2.2, 0.8, 1.2, 2.2, 1.8, 1.8, 2.4, 1.6, 1.6, 1.4, 2.2, 1.8, 2.2, 1.4, 2.2, 1.0, 1.8, 1.2, 2.2, 1.2, 1.8, 1.6, 2.0, 1.0, 1.8, 1.4, 1.4, 1.4];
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
