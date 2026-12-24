// "The Rainmaker Who Flooded San Diego" (Charles Hatfield, 1916): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/rain/voice/captions.json, voice 80.5 s).
export const FPS = 30;
export const TOTAL = 2475; // 82.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "street" | "hills" | "valley" | "river" | "rooms";
export const ORIGIN: Record<Set, V3> = { street: [0, 0, 0], hills: [6000, 0, 0], valley: [12000, 0, 0], river: [12000, 0, 4000], rooms: [6000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the council, 1 the city lawyers, 2 the court, 3 the weather bureau, 4 the sewing machine shop */
export const ROOM_X = [0, 60, 120, 180, 240];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the tower: x, height of its floor, z (in "hills") */
export const TOWER: V3 = [4.5, 5.2, -2];

// ---------------- word times (voice/captions.json) ----------------
export const T_LOW = 8.0, T_BANGV = 21.0, T_RAIN = 28.79, T_POUR = 30.9, T_BRIDGE = 35.2, T_BREAK = 39.5, T_WAVE = 40.37, T_FULL = 47.08, T_PROB = 53.31, T_SIGN = 59.49, T_BLAME = 60.47, T_THREE = 60.83, T_NOT = 63.4, T_NOB = 65.74, T_STORM = 68.71, T_SOAK = 70.17, T_GAVEL = 73.56, T_CENT = 75.3, T_SENT = 78.61;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const DAY = { sunAz: 140, sunEl: 46 }, GOLD = { sunAz: 150, sunEl: 24 };
const ST = (storm: number, rain = storm) => ({ ...DAY, storm, rain });
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "hills", "hook: he makes it rain", ST(0.75, 0.5)],
  [96, "day", "street", "then it would not stop", ST(0.9)],
  [150, "day", "street", "the city was growing fast", DAY],
  [208, "day", "hills", "reservoirs were running low", DAY],
  [256, "golden", "street", "along came Charles Hatfield", GOLD],
  [304, "day", "rooms", "sewing machine salesman"],
  [345, "lamp", "rooms", "rainmaker on the side"],
  [392, "day", "rooms", "his offer was simple"],
  [487, "day", "rooms", "ten thousand dollars"],
  [525, "day", "rooms", "no rain, no fee"],
  [576, "day", "rooms", "four to one"],
  [628, "lamp", "rooms", "what could go wrong"],
  [672, "day", "hills", "up into the hills", DAY],
  [724, "day", "hills", "a wooden tower", DAY],
  [777, "golden", "hills", "his secret chemicals", GOLD],
  [847, "day", "hills", "days later, it rained", ST(0.45, 0.25)],
  [884, "day", "street", "lovely", ST(0.35, 0.25)],
  [924, "day", "street", "then it poured", ST(0.9)],
  [954, "lamp", "rooms", "it kept on pouring"],
  [1000, "day", "valley", "rivers swallowed roads", ST(0.8)],
  [1044, "day", "river", "bridges washed away", ST(0.85)],
  [1088, "day", "river", "the railway was cut", ST(0.6)],
  [1140, "day", "valley", "the dam broke", ST(0.75, 0.7)],
  [1206, "day", "valley", "a wall of water", ST(0.8, 0.6)],
  [1283, "day", "valley", "about twenty people died", ST(0.7, 0.4)],
  [1340, "golden", "hills", "he looked at his reservoir: full", GOLD],
  [1408, "golden", "hills", "job done", GOLD],
  [1460, "day", "valley", "sixty miles of mud", ST(0.4, 0)],
  [1512, "day", "rooms", "to collect his money"],
  [1568, "lamp", "rooms", "the city had a problem"],
  [1614, "lamp", "rooms", "it became their flood"],
  [1688, "lamp", "rooms", "sure, take your ten thousand"],
  [1782, "lamp", "rooms", "just sign here"],
  [1822, "lamp", "rooms", "three and a half million"],
  [1898, "lamp", "rooms", "he did not sign"],
  [1944, "lamp", "rooms", "nobody had signed that either"],
  [2026, "day", "rooms", "the storm was coming anyway"],
  [2102, "day", "rooms", "it soaked the whole coast"],
  [2156, "day", "rooms", "an act of God"],
  [2236, "day", "street", "never got a cent", DAY],
  [2293, "day", "street", "ordered rain, got a flood", ST(0.4, 0)],
  [2355, "golden", "street", "sent the bill to God", GOLD],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [2, 3, 4, 5, 6, 8, 13, 16, 17, 19, 20, 21, 23, 26, 28, 29, 30, 37, 39, 40, 42].includes(s.id)).map((s) => s.a);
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
const S = S3("street"), H = S3("hills"), Y = S3("valley"), R = S3("river");
const CAMF: ((f: number) => Shot)[] = [
  go(1, H(0.4, 2.4, 7.4), H(4.0, 6.2, -2), H(3.3, 4.8, 3.6), H(4.6, 6.75, -2), 54, 52, -0.05),
  go(2, S(-2.6, 3.6, 13), S(0.2, 1.7, -4), S(-0.7, 2.5, 9.0), S(0.1, 2.1, -4), 56, 54, 0.04),
  go(3, S(3.6, 6.2, 17), S(0.0, 2.8, -20), S(1.4, 3.4, 12.0), S(0, 2.3, -12), 52, 50),
  go(4, H(-2.0, 2.6, 0.4), H(0.3, -0.4, -10), H(-0.4, 0.95, -3.9), H(0.05, 0.42, -8.4), 54, 48, 0.02),
  go(5, S(0.9, 0.5, 7.2), S(0, 1.5, -3), S(0.4, 0.75, 6.2), S(0, 1.55, 0), 52, 46, -0.03),
  go(6, Rm(4, 1.2, 1.5, 2.5), Rm(4, 0.1, 1.45, -1.2), Rm(4, 0.45, 1.5, 1.9), Rm(4, 0.05, 1.5, -1.2), 50, 48, 0.02),
  go(7, Rm(4, -0.9, 1.25, 1.6), Rm(4, 0.05, 1.6, -1.2), Rm(4, -0.35, 1.4, 1.2), Rm(4, 0.05, 1.7, -1.2), 50, 48, -0.03),
  go(8, Rm(0, -1.0, 1.7, 4.4), Rm(0, 0.0, 1.55, -1.2), Rm(0, 0.0, 1.7, 3.3), Rm(0, -0.06, 1.5, -1.2), 52, 48),
  go(9, Rm(0, 0.5, 1.5, 2.1), Rm(0, 0.0, 1.5, -0.6), Rm(0, 0.12, 1.5, 1.65), Rm(0, 0.0, 1.5, -0.6), 46, 44, 0.03),
  go(10, Rm(0, -0.3, 1.9, 2.4), Rm(0, 0.1, 1.5, -2), Rm(0, 0.25, 1.75, 1.8), Rm(0, 0.12, 1.5, -2), 50, 47, -0.02),
  go(11, Rm(0, 0.0, 1.55, 3.7), Rm(0, 0, 1.6, -2.2), Rm(0, 0.0, 1.6, 2.9), Rm(0, 0, 1.62, -2.2), 54, 54),
  go(12, Rm(0, 1.6, 1.45, 0.8), Rm(0, 2.2, 1.75, -2.6), Rm(0, 1.95, 1.5, 0.35), Rm(0, 2.3, 1.85, -2.6), 50, 47, 0.03),
  go(13, H(-3.4, 1.0, 9.0), H(-2.2, 1.4, 2), H(-0.1, 1.1, 8.2), H(0.75, 1.45, 2), 52, 50, 0.02),
  go(14, H(2.4, 0.9, 5.4), H(4.3, 2.4, -1), H(3.5, 1.4, 5.0), H(4.4, 2.0, -1), 54, 50, -0.04),
  go(15, H(6.9, 7.0, 2.6), H(4.4, 6.5, -2), H(5.2, 6.8, 1.0), H(4.45, 6.75, -2), 52, 50, 0.03),
  go(16, H(-0.4, 1.0, 4.6), H(0.5, 1.7, 1.2), H(0.2, 1.2, 4.0), H(0.5, 1.75, 1.2), 50, 48, -0.02),
  go(17, S(1.0, 1.0, 8.6), S(0, 1.6, 2), S(0.2, 1.2, 7.4), S(0, 1.6, 2), 52, 50, 0.03),
  go(18, S(-0.6, 0.9, 7.6), S(0, 1.6, 2), S(-0.1, 1.1, 6.6), S(0, 1.6, 2), 54, 52, -0.05),
  go(19, Rm(0, -0.9, 2.2, 3.4), Rm(0, 0.0, 1.35, -1.2), Rm(0, -0.2, 1.8, 2.3), Rm(0, 0.0, 1.5, -1.2), 54, 50, 0.02),
  go(20, Y(5.0, 4.2, 10.5), Y(0, 1.3, 0), Y(2.5, 3.0, 7.4), Y(0.1, 1.6, 0), 52, 50, -0.03),
  go(21, R(-4.6, 2.6, 9), R(0, 0.6, -8), R(-1.8, 1.6, 5.4), R(0, 0.7, -6), 56, 56, 0.04),
  go(22, R(-2.0, 5.0, -24), R(-9.0, 2.8, -48), R(-7.0, 3.6, -27.5), R(-10.6, 3.0, -48), 52, 48),
  go(23, Y(8, 6.0, -6), Y(0, 8.0, -74), Y(2.2, 4.4, -15), Y(0, 8.0, -74), 48, 50, 0.02),
  go(24, Y(3.0, 2.0, 11), Y(0, 4.6, -30), Y(0.8, 2.3, 23), Y(0, 5.4, -10), 60, 60, -0.04),
  go(25, Y(-1.2, 1.4, 8.4), Y(0, 1.5, 0), Y(-0.4, 1.7, 6.9), Y(0, 1.6, 0), 48, 46),
  go(26, H(-4.4, 2.4, 6.6), H(0.6, 1.3, -12), H(-1.8, 1.8, 0.9), H(0.1, 1.4, -10), 54, 50),
  go(27, H(0.7, 1.3, -0.2), H(0, 1.5, -4.2), H(0.2, 1.45, -1.3), H(0, 1.6, -4.2), 46, 44, 0.03),
  go(28, Y(-3.2, 1.1, 6.4), Y(-1.6, 1.25, 0), Y(-0.2, 1.0, 5.4), Y(0.6, 1.3, 0), 52, 50, 0.02),
  go(29, Rm(0, 0.8, 1.45, 3.0), Rm(0, 0.0, 1.45, -1), Rm(0, 0.3, 1.5, 2.0), Rm(0, -0.05, 1.52, -1), 52, 47, -0.02),
  go(30, Rm(1, -0.7, 1.9, 2.8), Rm(1, 0.0, 1.55, -1.2), Rm(1, -0.1, 1.65, 2.2), Rm(1, 0, 1.6, -1.2), 52, 50, 0.03),
  go(31, Rm(1, 0.0, 1.5, 2.9), Rm(1, 0, 1.5, -0.8), Rm(1, 0.05, 1.5, 2.3), Rm(1, 0, 1.5, -0.8), 50, 48, -0.02),
  go(32, Rm(1, 1.0, 1.65, 3.0), Rm(1, 0.0, 1.4, -1), Rm(1, 0.1, 1.6, 2.5), Rm(1, 0.0, 1.4, -1), 52, 49, 0.02),
  go(33, Rm(1, 0.35, 2.6, 0.35), Rm(1, 0.0, 0.86, -0.75), Rm(1, 0.1, 2.5, 0.05), Rm(1, 0.0, 0.86, -0.75), 44, 42, -0.05),
  go(34, Rm(1, -0.3, 1.8, 2.0), Rm(1, 0, 1.8, -0.8), Rm(1, 0.0, 1.4, 2.9), Rm(1, 0, 1.42, -0.8), 48, 54, 0.02),
  go(35, Rm(1, 0.6, 1.35, 1.5), Rm(1, 0, 1.55, -1), Rm(1, 0.2, 1.4, 0.85), Rm(1, 0, 1.58, -1), 46, 43, -0.03),
  go(36, Rm(1, 0.3, 1.7, 1.9), Rm(1, 0, 1.45, -0.9), Rm(1, -0.05, 1.55, 1.5), Rm(1, 0, 1.42, -0.9), 50, 48),
  go(37, Rm(3, -0.9, 1.6, 3.0), Rm(3, 0.1, 1.9, -2.6), Rm(3, -0.2, 1.75, 1.9), Rm(3, 0.05, 1.95, -2.6), 52, 48, 0.02),
  go(38, Rm(3, 0.1, 3.0, 0.2), Rm(3, 0.25, 2.75, -3.46), Rm(3, 0.3, 2.1, 0.4), Rm(3, 0.28, 2.2, -3.46), 50, 49, 0.03),
  go(39, Rm(2, 0.7, 1.7, 2.6), Rm(2, 0.0, 2.25, -2.9), Rm(2, 0.1, 1.95, 1.5), Rm(2, 0.0, 2.35, -2.9), 50, 50, -0.03),
  go(40, S(-0.9, 1.3, 7.4), S(0, 1.35, 3), S(-0.3, 1.4, 5.9), S(0, 1.45, 3), 50, 46, 0.03),
  go(41, S(3.4, 5.0, 14), S(0, 1.6, 0), S(1.0, 3.0, 8.4), S(0, 1.7, 0), 52, 50, -0.02),
  (f) => { const c = go(42, S(0.5, 1.5, 9.8), S(0, 2.2, 3), S(0.1, 2.2, 9.6), S(0, 7.6, 0), 50, 54)(f); return c; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[2.6, 0.8], [T_POUR, 1.0], [T_BRIDGE, 1.0], [T_BREAK, 1.8], [T_WAVE + 1.1, 1.2], [T_PROB, 0.8], [T_THREE + 0.4, 0.6], [T_GAVEL, 1.4]];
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
const CINF = [1.2, 1.2, 1.0, 1.6, 1.8, 1.8, 2.2, 1.6, 2.4, 1.8, 1.4, 2.4, 1.4, 1.6, 1.8, 2.0, 1.6, 1.6, 1.6, 1.2, 1.0, 1.0, 0.8, 0.8, 1.8, 1.0, 2.4, 1.6, 1.8, 1.6, 1.6, 1.6, 1.8, 1.6, 2.4, 2.0, 1.4, 1.2, 2.0, 1.8, 1.0, 1.4];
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
