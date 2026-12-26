// "The Bank That Came in the Mail" (Vernal, Utah, 1916): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/bank/voice/captions.json, voice 77.9 s).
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
export type Set = "street" | "desert" | "rail" | "pass" | "porch" | "rooms";
export const ORIGIN: Record<Set, V3> = { street: [0, 0, 0], desert: [6000, 0, 0], rail: [12000, 0, 0], pass: [12000, 0, 4000], porch: [0, 0, 4000], rooms: [6000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the post office, 1 the brick showroom, 2 Coltharp's office with the map, 3 Washington */
export const ROOM_X = [0, 60, 120, 180];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);

// ---------------- word times (voice/captions.json) ----------------
export const T_DROP = 0.72, T_FANCY = 10.18, T_WORTH = 18.21, T_RULE = 23.0, T_FIFTY = 24.44, T_TEN = 27.32, T_WRAP = 27.64, T_LB = 28.82, T_STAMP = 29.97, T_AN1 = 31.62, T_AN2 = 32.34, T_VERN = 45.47, T_FOUR = 46.5, T_NEW = 56.16, T_TWOH = 57.03, T_NOT1 = 58.31, T_LATE = 60.08, T_NOST = 66.78, T_OPEN = 69.01, T_ONCE = 75.58, T_CAME = 77.28;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const DAY = { sunAz: 140, sunEl: 46 }, GOLD = { sunAz: 150, sunEl: 24 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "street", "hook: a bank in the mail", DAY],
  [81, "day", "rooms", "brick by brick"],
  [112, "day", "street", "the post office had to deliver it", DAY],
  [176, "day", "street", "a new bank in Vernal", DAY],
  [278, "lamp", "rooms", "the fancy bricks"],
  [371, "day", "desert", "no railway", DAY],
  [450, "golden", "desert", "in by wagon", GOLD],
  [505, "lamp", "rooms", "four times what they were worth"],
  [564, "day", "rooms", "big parcels"],
  [655, "day", "rooms", "cheap ones, one rule"],
  [704, "day", "rooms", "nothing over fifty pounds"],
  [762, "lamp", "rooms", "he did the math"],
  [816, "day", "rooms", "ten bricks wrapped in paper"],
  [895, "day", "rooms", "stamp, please"],
  [932, "day", "rooms", "another and another"],
  [984, "day", "rooms", "fifteen thousand bricks"],
  [1042, "day", "rooms", "one address"],
  [1120, "lamp", "rooms", "not the short way"],
  [1191, "day", "rail", "a train into Colorado", DAY],
  [1250, "day", "pass", "a tiny railway", DAY],
  [1316, "day", "desert", "bounced across the desert", DAY],
  [1392, "lamp", "rooms", "four hundred miles"],
  [1507, "lamp", "rooms", "piled up"],
  [1585, "day", "rooms", "faster than anyone could move them"],
  [1645, "day", "rooms", "Washington"],
  [1707, "day", "rooms", "two hundred pounds a day"],
  [1792, "golden", "desert", "too late", GOLD],
  [1868, "day", "street", "only the outside", DAY],
  [1942, "day", "street", "made in town", DAY],
  [2000, "day", "street", "no stamps required", DAY],
  [2055, "day", "street", "the bank opened", DAY],
  [2121, "golden", "street", "still standing today", GOLD],
  [2179, "day", "porch", "your parcel is late", DAY],
  [2250, "day", "porch", "ordered a bank", DAY],
  [2304, "day", "porch", "and it came", DAY],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [2, 3, 4, 5, 6, 8, 9, 12, 13, 18, 19, 20, 21, 22, 23, 25, 27, 28, 33].includes(s.id)).map((s) => s.a);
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
const S = S3("street"), D = S3("desert"), L = S3("rail"), M = S3("pass"), Q = S3("porch");
const CAMF: ((f: number) => Shot)[] = [
  go(1, S(0.9, 1.0, 10.5), S(0, 4.6, -8), S(0.2, 1.3, 8.6), S(0, 3.9, -8), 58, 56, -0.03),
  go(2, Rm(0, 0.5, 1.7, 2.0), Rm(0, 0.0, 1.3, -1.1), Rm(0, 0.1, 1.6, 1.65), Rm(0, 0.0, 1.3, -1.1), 48, 46, 0.03),
  go(3, S(-1.6, 1.2, 6.2), S(-0.6, 2.0, 0), S(-0.3, 1.3, 5.8), S(0.4, 2.0, 0), 54, 52, 0.02),
  go(4, S(-3.6, 4.4, 9.5), S(0, 2.4, -12), S(-1.0, 1.8, 3.4), S(-0.2, 2.0, -8), 54, 50),
  go(5, Rm(1, 1.0, 1.6, 3.4), Rm(1, 0.0, 1.6, -1.2), Rm(1, 0.2, 1.55, 2.7), Rm(1, 0.0, 1.55, -1.2), 50, 47, -0.02),
  go(6, D(-3.0, 1.0, 9.6), D(0.4, 2.2, -3), D(-0.6, 1.5, 5.2), D(0.05, 1.95, -3), 54, 50, 0.02),
  go(7, D(3.4, 0.8, 10.4), D(-0.1, 1.9, 0), D(1.5, 1.1, 10.4), D(1.8, 1.9, 0), 56, 54, -0.03),
  go(8, Rm(2, -0.6, 1.8, 2.9), Rm(2, 0.0, 1.75, -1.2), Rm(2, 0.0, 1.8, 2.3), Rm(2, 0.0, 1.8, -1.2), 52, 50),
  go(9, Rm(0, -1.4, 2.0, 5.2), Rm(0, 0.0, 1.9, -2), Rm(0, -0.1, 1.7, 4.9), Rm(0, 0.0, 1.65, -2), 54, 51, 0.02),
  go(10, Rm(0, 0.6, 1.4, 2.4), Rm(0, 0.0, 1.6, -1.4), Rm(0, 0.1, 1.5, 2.0), Rm(0, 0.0, 1.6, -1.4), 50, 48, -0.03),
  go(11, Rm(0, 0.35, 1.8, 2.3), Rm(0, 0.0, 1.55, -1.0), Rm(0, 0.0, 1.7, 1.75), Rm(0, 0.0, 1.55, -1.0), 48, 46, 0.02),
  go(12, Rm(2, 0.8, 1.4, 2.5), Rm(2, 0.0, 1.65, -1.2), Rm(2, 0.2, 1.5, 2.1), Rm(2, 0.0, 1.7, -1.2), 50, 48, 0.03),
  go(13, Rm(0, 0.2, 2.0, 2.1), Rm(0, 0.0, 1.45, -1.0), Rm(0, 0.0, 1.9, 1.7), Rm(0, 0.0, 1.62, -1.0), 48, 46),
  go(14, Rm(0, 0.35, 1.5, 2.3), Rm(0, 0.0, 1.55, -1.4), Rm(0, 0.05, 1.55, 1.6), Rm(0, 0.0, 1.55, -1.4), 48, 46, 0.02),
  go(15, Rm(0, -0.6, 1.8, 3.5), Rm(0, 0, 1.65, -1.4), Rm(0, -0.1, 1.8, 3.0), Rm(0, 0, 1.7, -1.4), 52, 50, -0.03),
  go(16, Rm(0, 0.2, 1.8, 2.4), Rm(0, 0, 1.6, -1.4), Rm(0, 0.0, 2.6, 4.8), Rm(0, 0, 2.0, -1.4), 52, 54),
  go(17, Rm(0, -0.5, 1.9, 1.9), Rm(0, 0.0, 1.85, -1.2), Rm(0, 0.05, 1.9, 1.35), Rm(0, 0.0, 1.95, -1.2), 48, 46, 0.03),
  go(18, Rm(2, 0.0, 1.9, 3.3), Rm(2, 0, 2.3, -3.4), Rm(2, 0.0, 2.1, 2.7), Rm(2, 0, 2.3, -3.4), 54, 52, -0.02),
  go(19, L(7.5, 1.1, 5.6), L(-0.5, 3.4, -8), L(5.0, 1.5, 6.2), L(2.2, 3.2, -8), 56, 54, 0.04),
  go(20, M(3.4, 0.4, 9.2), M(-1.4, 1.2, 0), M(3.4, 1.6, 8.6), M(1.4, 2.0, 0), 54, 52),
  go(21, D(6.4, 0.9, 8.8), D(-2, 1.9, 0), D(3.4, 1.1, 9.4), D(1.3, 1.9, 0), 54, 52, 0.03),
  go(22, Rm(2, -0.3, 2.3, 3.2), Rm(2, 0.0, 2.5, -3.4), Rm(2, 0.0, 2.2, 2.8), Rm(2, 0.0, 2.35, -3.4), 54, 53),
  go(23, Rm(0, 0.0, 1.9, 4.2), Rm(0, 0, 1.8, -1.6), Rm(0, 0.0, 1.65, 1.6), Rm(0, 0, 1.6, -1.6), 54, 48, 0.02),
  go(24, Rm(0, -1.4, 1.2, 3.7), Rm(0, 0, 1.6, -1), Rm(0, 0.5, 1.5, 3.4), Rm(0, 0.1, 1.6, -1), 56, 54, -0.04),
  go(25, Rm(3, 0.8, 1.6, 3.4), Rm(3, 0, 2.0, -3), Rm(3, 0.1, 1.55, 2.1), Rm(3, 0, 1.75, -3), 54, 50, 0.02),
  go(26, Rm(0, 0.4, 1.7, 2.3), Rm(0, 0, 1.72, -1.4), Rm(0, 0.0, 1.7, 1.85), Rm(0, 0, 1.66, -1.4), 50, 48, -0.02),
  go(27, D(7.6, 1.3, 4.6), D(-6, 1.7, -0.4), D(10.6, 5.4, 6.4), D(-10, 0.8, -1), 54, 56, 0.02),
  go(28, S(-2.6, 1.5, 3.6), S(0, 2.8, -14), S(-0.5, 1.5, 2.2), S(0, 2.4, -14), 54, 52),
  go(29, S(0.5, 1.6, 6.0), S(0.1, 1.55, 0), S(0.1, 1.6, 5.2), S(0.1, 1.55, 0), 50, 49, -0.02),
  go(30, S(-0.6, 1.3, 4.4), S(-0.05, 1.55, 0), S(-0.2, 1.4, 3.9), S(-0.05, 1.55, 0), 50, 48, 0.03),
  go(31, S(2.8, 2.6, 4.6), S(0, 3.6, -14), S(0.2, 1.7, 0.9), S(0, 2.8, -14), 58, 55, -0.02),
  go(32, S(-3.0, 1.0, 1.6), S(0, 3.7, -14), S(-0.5, 2.0, 2.4), S(0, 3.6, -14), 56, 56, 0.02),
  go(33, Q(-0.4, 1.4, 2.4), Q(-2.2, 1.45, -1.6), Q(-1.6, 1.5, 1.4), Q(-2.2, 1.5, -1.6), 50, 47, -0.02),
  go(34, Q(1.7, 1.3, 9.6), Q(1.6, 2.8, -4), Q(1.8, 1.1, 11.4), Q(2.0, 3.8, -6), 56, 58, 0.03),
  go(35, Q(1.8, 1.2, 11.5), Q(2.1, 3.7, -6), Q(2.1, 1.6, 10.0), Q(2.2, 3.2, -6), 58, 57),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_DROP, 1.8], [T_WORTH, 0.8], [T_STAMP + 0.05, 1.2], [33.0, 1.0], [56.4, 1.0], [58.4, 0.8], [T_ONCE + 0.2, 1.8], [T_CAME - 0.1, 1.0]];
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
const CINF = [1.0, 2.2, 1.6, 1.4, 2.0, 1.2, 1.4, 1.8, 1.6, 2.0, 2.0, 2.2, 2.0, 2.4, 1.6, 1.2, 2.0, 1.0, 1.0, 1.0, 1.2, 1.0, 1.6, 1.4, 1.6, 1.8, 1.0, 1.4, 1.6, 1.8, 1.2, 1.0, 1.8, 1.0, 1.0];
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
