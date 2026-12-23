// "The Christmas Stone Heist" (Westminster Abbey, 1950): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/stone/voice/captions.json, voice 74.8 s).
export const FPS = 30;
export const TOTAL = 2340; // 78.0 s (voice 74.8 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "abbey" | "hill" | "road" | "kent" | "border" | "ruin" | "castle" | "rooms";
export const ORIGIN: Record<Set, V3> = { abbey: [0, 0, 0], hill: [4000, 0, 0], road: [0, 0, 4000], kent: [4000, 0, 4000], border: [-4000, 0, 0], ruin: [-4000, 0, 4000], castle: [4000, 0, -4000], rooms: [0, 0, -4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the abbey chapel, 1 Ian's study, 2 the garage, 3 the stonemason, 4 the court, 5 Ian's living room (1996), 6 the aisle of tombs */
export const ROOM_X = [-90, -60, -30, 0, 30, 60, 100];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the abbey front wall, the side door, the parked car, the lamp post the policeman steps under */
export const AZ = -17, DX = 13.6, DZ = -13, CX = 9.4, CZ = -4.6, LX = 4.6, LZ = -7.4;
/** the throne in the chapel */
export const TH: V3 = [0, 0, -3.2];

// ---------------- word times (voice/captions.json) ----------------
export const T_BROKE = 2.74, T_ROCK = 4.89, T_DEST = 6.79, T_CENT = 7.71, T_THEN = 10.67, T_KING = 12.43, T_TOOK = 12.52, T_BUILT = 13.01, T_AROUND = 14.02, T_SAT = 15.8, T_IAN = 19.29, T_PLAN = 20.3, T_DRIVE = 20.9, T_BREAK = 22.07, T_BRING = 22.73, T_FORCED = 23.97, T_CREPT = 25.59, T_GRAB = 27.48, T_PULL = 28.35, T_TWO = 29.66;
export const T_PICK = 30.89, T_NINETY = 32.01, T_STAG = 33.61, T_KAY = 35.31, T_COP = 37.52, T_DARK = 39.1, T_SO = 39.85, T_PRET = 42.07, T_LOVE = 43.6, T_CHAT = 45.04, T_SENT = 46.29, T_ROAD = 47.65, T_HALF = 48.91, T_OTHER = 50.19, T_BUT = 52.54, T_MASON = 54.8, T_BACK = 56.17, T_APR = 57.39, T_FLAG = 60.52, T_LONDON = 61.24, T_TRIAL = 63.62, T_96 = 64.5, T_DID = 66.88, T_STUD = 68.04, T_PUT = 69.25, T_HOME = 71.16, T_TIME = 72.06, T_NOB = 72.56, T_END = 73.82;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "night", "abbey", "hook: four heads over the wall"],
  [80, "night", "abbey", "the dash across the street"],
  [137, "night", "rooms", "a rock"],
  [168, "night", "rooms", "the Stone of Destiny"],
  [229, "day", "hill", "kings crowned on it", { sunAz: 130, sunEl: 40 }],
  [318, "golden", "hill", "the English king", { sunAz: 38, sunEl: 13 }],
  [374, "lamp", "rooms", "a throne built around it"],
  [455, "lamp", "rooms", "six and a half centuries"],
  [537, "lamp", "rooms", "Ian Hamilton's plan"],
  [625, "lamp", "rooms", "drive, break in, bring it home"],
  [712, "night", "abbey", "the side door"],
  [760, "night", "rooms", "past the tombs of kings"],
  [818, "night", "rooms", "they pulled"],
  [876, "night", "rooms", "it broke in two"],
  [921, "night", "rooms", "the small piece"],
  [1000, "night", "abbey", "staggering to the car"],
  [1057, "night", "abbey", "Kay at the wheel"],
  [1114, "night", "abbey", "a policeman"],
  [1193, "night", "abbey", "the back seat"],
  [1254, "night", "abbey", "they pretended to be in love"],
  [1330, "night", "abbey", "a little chat"],
  [1386, "night", "abbey", "on their way"],
  [1428, "night", "road", "roadblocks"],
  [1466, "day", "kent", "half in a field", { sunAz: 130, sunEl: 36 }],
  [1498, "lamp", "rooms", "half in a garage"],
  [1573, "golden", "border", "into Scotland", { sunAz: 35, sunEl: 13 }],
  [1628, "lamp", "rooms", "the stonemason"],
  [1720, "day", "ruin", "the ruined abbey", { sunAz: 120, sunEl: 34 }],
  [1778, "day", "ruin", "wrapped in a flag", { sunAz: 130, sunEl: 36 }],
  [1835, "day", "ruin", "London took it back", { sunAz: 130, sunEl: 36 }],
  [1874, "lamp", "rooms", "nobody in the dock"],
  [1928, "day", "rooms", "1996: exactly the same", { sunAz: 60, sunEl: 40 }],
  [2005, "lamp", "rooms", "Ian watches"],
  [2076, "day", "castle", "drove it home", { sunAz: 130, sunEl: 40 }],
  [2155, "day", "castle", "nobody had to pretend", { sunAz: 135, sunEl: 38 }],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [2, 5, 6, 7, 9, 11, 12, 16, 18, 23, 24, 25, 26, 27, 28, 31, 32, 34].includes(s.id)).map((s) => s.a);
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
const A = (x: number, y: number, z: number) => at3("abbey", x, y, z), H = (x: number, y: number, z: number) => at3("hill", x, y, z), D = (x: number, y: number, z: number) => at3("road", x, y, z), K = (x: number, y: number, z: number) => at3("kent", x, y, z), B = (x: number, y: number, z: number) => at3("border", x, y, z), U = (x: number, y: number, z: number) => at3("ruin", x, y, z), E = (x: number, y: number, z: number) => at3("castle", x, y, z);
const R = Rm;
/** the parade: the Land Rover's z along the street */
export const roverZ = (t: number) => -20 + 4.2 * (t - 69.2);
const CAMF: ((f: number) => Shot)[] = [
  go(1, A(-0.2, 0.95, 8.2), A(0.0, 1.95, 4), A(0.0, 1.05, 7.9), A(0.05, 1.85, 4), 52, 50, 0.02),
  (f) => { const u = (f - at(2)) / len(2); return { pos: A(lerp(-3.7, 1.0, u), 0.5, 2.4), look: A(lerp(-2.7, 1.8, u), 2.7, -8), fov: 58, roll: 0.05 + sway(f) }; },
  push(3, R(0, 0.1, 0.72, 0.95), R(0, 0, 0.76, -2), 0.005, 50),
  go(4, R(0, 0.75, 0.3, 0.3), R(0, 0, 0.75, -3.2), R(0, 0.25, 0.42, -0.35), R(0, 0, 0.9, -3.2), 50, 52, -0.03),
  go(5, H(-1.5, 1.2, 1.4), H(0, 1.75, -5), H(-0.4, 1.35, 0.5), H(0, 1.65, -5), 46, 44),
  go(6, H(1.0, 0.55, 1.6), H(0, 1.7, -6), H(0.5, 0.7, 1.0), H(0, 1.5, -6), 50, 48, 0.04),
  go(7, R(0, 0.8, 1.6, 2.1), R(0, -0.1, 0.95, -3.2), R(0, 0.25, 1.4, 1.3), R(0, 0, 1.3, -3.2), 48, 48),
  push(8, R(0, -0.3, 1.5, 1.2), R(0, 0, 1.4, -3.2), 0.003, 46),
  go(9, R(1, -1.6, 1.9, 2.1), R(1, 0.1, 1.25, -1.9), R(1, 0.35, 1.5, 0.9), R(1, 0.1, 1.28, -1.9), 46, 42),
  go(10, R(1, 0.1, 1.75, 2.3), R(1, 0.1, 1.55, -3.9), R(1, 0.1, 1.7, 1.9), R(1, 0.1, 1.55, -3.9), 44, 44),
  go(11, A(DX - 2.2, 0.9, DZ + 5.0), A(DX, 1.4, DZ), A(DX - 1.2, 1.1, DZ + 4.4), A(DX, 1.35, DZ), 46, 42, 0.03),
  (f) => { const u = (f - at(12)) / len(12); return { pos: R(6, -1.9 + 0.5 * u, 1.75, lerp(2.2, 1.1, u)), look: R(6, -1.6 + 0.12 * u, lerp(1.3, 1.22, u), -2.4), fov: 46, roll: sway(f) }; },
  go(13, R(0, 0.7, 0.75, 2.1), R(0, 0, 1.05, -2.6), R(0, 0.3, 0.95, 2.5), R(0, 0, 0.98, -2.4), 48, 48, -0.03),
  push(14, R(0, -0.15, 1.1, 1.75), R(0, 0, 0.82, -1.9), 0.003, 48, 0.03),
  push(15, R(0, 0.35, 1.05, 1.05), R(0, 0, 1.18, -1.6), 0.005, 42),
  go(16, A(DX - 5.4, 1.5, 1.6), A(DX - 3.0, 1.4, -8), A(DX - 4.8, 1.4, 1.2), A(DX - 3.1, 1.35, -8), 46, 45),
  push(17, A(CX - 0.35, 1.55, CZ + 5.6), A(CX - 0.12, 1.3, CZ), 0.004, 34),
  go(18, A(LX + 1.6, 1.0, LZ + 5.4), A(LX, 1.65, LZ), A(LX + 0.9, 1.15, LZ + 4.0), A(LX, 1.5, LZ), 44, 42, -0.03),
  push(19, A(CX + 3.2, 1.62, CZ - 0.42), A(CX, 1.22, CZ - 0.44), 0.003, 46, 0.02),
  push(20, A(CX + 0.3, 1.5, CZ + 4.9), A(CX, 1.28, CZ), 0.004, 34, -0.02),
  go(21, A(CX - 3.0, 1.6, CZ + 4.2), A(CX - 0.85, 1.35, CZ + 0.5), A(CX - 2.7, 1.55, CZ + 3.6), A(CX - 0.85, 1.35, CZ + 0.5), 38, 36),
  go(22, A(CX - 1.0, 1.1, CZ + 6.4), A(CX - 1.6, 1.5, CZ), A(CX - 2.4, 1.2, CZ + 6.4), A(CX - 2.6, 1.45, CZ), 44, 44),
  push(23, D(-0.9, 0.8, 4.6), D(0.05, 1.45, -1), 0.004, 48, 0.03),
  go(24, K(0.7, 1.45, 3.0), K(0.25, 0.66, -1.6), K(0.4, 1.3, 2.4), K(0.32, 0.66, -1.6), 48, 47),
  go(25, R(2, 1.2, 1.6, 2.7), R(2, 0.05, 1.0, -1.8), R(2, 0.5, 1.4, 2.0), R(2, 0.1, 0.98, -1.8), 46, 44),
  go(26, B(-1.4, 1.0, 5.6), B(2.35, 1.9, -6), B(-0.7, 1.1, 5.6), B(2.35, 1.75, -6), 56, 56),
  go(27, R(3, -1.1, 1.8, 2.0), R(3, 0, 1.15, -1.8), R(3, -0.2, 1.5, 1.0), R(3, 0.05, 1.2, -1.8), 46, 42),
  go(28, U(-3.4, 1.2, 9.5), U(0, 4.4, -9), U(-1.6, 1.6, 5.2), U(0, 3.0, -9), 54, 50),
  go(29, U(0.9, 1.7, -2.6), U(0, 1.15, -6.4), U(0.25, 1.55, -3.5), U(0, 1.1, -6.4), 46, 42),
  go(30, U(-0.9, 1.2, -0.2), U(-0.1, 1.45, -5), U(0.3, 1.3, 0.1), U(0.35, 1.4, -5), 48, 50, 0.02),
  go(31, R(4, 0.9, 1.9, 3.6), R(4, 0.1, 1.3, -2.2), R(4, 0.5, 1.7, 3.3), R(4, 0.2, 1.3, -2.2), 48, 46),
  go(32, R(0, 0.7, 0.75, 2.3), R(0, 0, 1.12, -2.6), R(0, 0.3, 0.85, 1.95), R(0, 0, 1.05, -2.4), 48, 48, -0.03),
  push(33, R(5, 0.5, 1.45, 3.1), R(5, 0.12, 1.15, -1.9), 0.002, 50),
  go(34, E(-2.2, 0.8, 4.6), E(0.4, 3.6, -14), E(-1.5, 1.2, 3.6), E(0.3, 2.3, -14), 54, 48),
  (f) => { const t = T(f), u = glide((t - 75.1) / 1.2); return { pos: lerp3(E(-0.35, 2.3, 3.0), E(0.1, 2.05, 1.95), u), look: lerp3(E(0, 1.72, -1.2), E(0.0, 1.66, -1.2), u), fov: lerp(46, 40, u), roll: sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_FORCED + 0.06, 1], [T_TWO, 1.4], [T_AROUND + 0.35, 1], [T_BUILT + 0.05, 0.6], [T_KAY + 0.55, 0.8], [T_ROAD + 0.35, 1.1], [T_BACK + 0.02, 0.6]];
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
const CINF = [2, 1.2, 5, 2, 2, 2, 2.5, 3, 4, 2, 2, 2.5, 3, 4, 5, 2, 3, 3, 4, 3, 3, 2, 2, 3, 3, 1.5, 3, 1, 4, 2, 3, 3, 4, 1, 3];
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
