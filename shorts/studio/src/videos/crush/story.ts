// "The Railroad That Crashed Two Trains on Purpose" (Crush, Texas, 1896): timeline, places, cameras and lens, timed to
// the Adam voice (shorts/crush/voice/captions.json, voice 83.0 s).
export const FPS = 30;
export const TOTAL = 2520; // 84 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "valley" | "yard" | "rooms";
export const ORIGIN: Record<Set, V3> = { valley: [0, 0, 0], yard: [6000, 0, 0], rooms: [6000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the ticket office, 1 Crush's office, 2 the engineers' shop, 3 the boss at night, 4 the poster wall, 5 an engine cab */
export const ROOM_X = [0, 60, 120, 180, 240, 300];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);

// ---------------- word times (voice/captions.json) ----------------
export const T_HIT1 = 1.95, T_NAME = 9.43, T_POST = 18.66, T_HEAD = 20.86, T_STAT = 29.72, T_GRAND = 30.63, T_SIGN = 31.6, T_CRUSH = 32.44, T_BUT = 45.71, T_NOSE = 49.2, T_SIGNAL = 54.72, T_TIE = 56.3, T_JUMP = 57.35, T_HIT = 61.75, T_BOOM = 64.56, T_FIRED = 71.76, T_BACK = 77.9, T_LAST = 81.75;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const DAY = { sunAz: 140, sunEl: 46 }, GOLD = { sunAz: 150, sunEl: 26 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "valley", "hook: two trains crash on purpose", DAY],
  [112, "day", "valley", "forty thousand people", DAY],
  [196, "lamp", "rooms", "the man behind it"],
  [297, "day", "rooms", "he sold train trips"],
  [400, "day", "yard", "worn-out engines", DAY],
  [490, "day", "yard", "a scrapyard", DAY],
  [547, "day", "rooms", "Crush printed posters"],
  [600, "lamp", "rooms", "two trains, head on"],
  [668, "day", "rooms", "the show was free"],
  [773, "golden", "valley", "an empty valley", GOLD],
  [832, "day", "valley", "a town for one day", DAY],
  [888, "day", "valley", "a station, a grandstand", DAY],
  [965, "day", "valley", "Crush, Texas", DAY],
  [1013, "day", "valley", "bigger than almost every real city", DAY],
  [1145, "day", "yard", "a giant kettle", DAY],
  [1258, "lamp", "rooms", "would they explode"],
  [1302, "day", "rooms", "he asked the engineers"],
  [1361, "day", "rooms", "all but one said no"],
  [1412, "day", "valley", "nose to nose", DAY],
  [1532, "day", "valley", "backed up the hills", DAY],
  [1584, "day", "valley", "the white horse", DAY],
  [1672, "day", "valley", "tied the throttles and jumped", DAY],
  [1745, "day", "rooms", "nobody was driving"],
  [1792, "day", "valley", "faster", DAY],
  [1816, "day", "valley", "and faster", DAY],
  [1840, "day", "valley", "the crash he had promised", DAY],
  [1900, "day", "valley", "both boilers blew", DAY],
  [1958, "golden", "valley", "hot iron", GOLD],
  [2020, "golden", "valley", "at least two people", GOLD],
  [2068, "golden", "valley", "the photographer", GOLD],
  [2130, "lamp", "rooms", "fired that night"],
  [2204, "day", "rooms", "business boomed"],
  [2288, "lamp", "rooms", "his job back"],
  [2356, "lamp", "rooms", "until he retired"],
  [2414, "golden", "valley", "one day", GOLD],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [2, 3, 4, 5, 7, 8, 9, 10, 11, 14, 15, 16, 17, 19, 21, 23, 24, 25, 26, 31, 32, 35].includes(s.id)).map((s) => s.a);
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
const S = S3("valley"), Y = S3("yard");
/** the train the crew jumps from, and the last run: x of the red engine (the green one mirrors it) */
export const jumpX = (t: number) => 2.6 * (t - 55.7) + 0.5 * Math.max(0, t - 57) ** 2;
export const runX = (t: number) => -78 + 11 * (t - 59.6) + 2.2 * Math.max(0, t - 59.6) ** 2;
const CAMF: ((f: number) => Shot)[] = [
  go(1, S(0.4, 1.5, 9.5), S(0, 3.3, -8), S(-0.2, 1.3, 7.6), S(0, 3.4, -8), 60, 58, -0.03),
  go(2, S(-3.4, 1.7, -12.4), S(-1.0, 3.4, -24), S(2.2, 2.6, -12.2), S(0.6, 3.6, -24), 54, 52, 0.02),
  go(3, Rm(1, 0.5, 1.45, 1.5), Rm(1, 0.0, 1.35, -1.2), Rm(1, 0.0, 1.5, 1.0), Rm(1, 0.0, 1.42, -1.2), 50, 46, -0.02),
  go(4, Rm(0, -1.2, 1.7, 3.6), Rm(0, 0.0, 1.8, -1.6), Rm(0, -0.1, 1.65, 2.7), Rm(0, 0.1, 1.7, -1.6), 52, 50, 0.02),
  go(5, Y(4.0, 1.0, 2.8), Y(0.35, 2.6, -8), Y(2.2, 1.2, 3.2), Y(0.3, 2.2, -8), 56, 47, -0.02),
  go(6, Y(3.0, 1.5, 0.2), Y(1.6, 2.1, -6), Y(2.2, 1.5, -0.6), Y(1.65, 2.05, -6), 50, 48, 0.03),
  go(7, Rm(4, -0.7, 1.4, 2.6), Rm(4, 0.1, 2.1, -3), Rm(4, 0.2, 1.7, 3.4), Rm(4, 0.1, 2.2, -3), 50, 54),
  go(8, Rm(1, -0.25, 1.9, 2.0), Rm(1, 0.0, 1.4, -1.1), Rm(1, 0.0, 1.75, 1.5), Rm(1, 0.0, 1.38, -1.1), 48, 46, 0.02),
  go(9, Rm(0, 1.3, 2.3, 4.2), Rm(0, 0.1, 1.9, -1.8), Rm(0, 0.1, 1.7, 3.0), Rm(0, 0.0, 1.8, -1.8), 54, 51, -0.02),
  go(10, S(-5.5, 6.5, 10), S(0, 1.8, -16), S(-1.2, 1.7, 3.2), S(0.2, 2.2, -14), 54, 50),
  go(11, S(3.0, 0.8, 1.4), S(0.2, 2.6, -14), S(1.0, 1.4, 2.6), S(0, 2.6, -14), 56, 54, 0.03),
  go(12, S(0, 1.7, 8.2), S(0, 3.0, -13), S(0, 2.5, 9.2), S(0, 3.1, -13), 54, 54),
  go(13, S(1.6, 0.8, -2.4), S(0, 3.5, -12.4), S(0.4, 1.0, -1.4), S(0, 3.4, -12.4), 56, 56, -0.04),
  go(14, S(12, 15, 14), S(0, 1.5, -18), S(-2, 6.4, 10), S(0.5, 3.4, -20), 52, 54, 0.02),
  go(15, Y(4.2, 1.5, -1.2), Y(1.6, 2.2, -8), Y(1.75, 1.75, -1.7), Y(1.62, 2.1, -8), 54, 52, 0.03),
  go(16, Rm(1, 0.3, 1.6, 1.25), Rm(1, 0.0, 1.85, -1.2), Rm(1, 0.1, 1.65, 0.95), Rm(1, 0.0, 1.9, -1.2), 50, 49, -0.02),
  go(17, Rm(2, -0.9, 1.6, 4.0), Rm(2, 0.25, 1.75, -1.6), Rm(2, 0.1, 1.65, 3.6), Rm(2, 0.3, 1.75, -1.6), 54, 53, 0.02),
  go(18, Rm(2, 0.3, 1.5, 2.1), Rm(2, 0.2, 1.7, -1.4), Rm(2, 0.85, 1.6, 1.15), Rm(2, 0.95, 1.7, -1.4), 52, 46, -0.02),
  go(19, S(1.4, 1.0, 4.4), S(0, 2.5, -8), S(-0.3, 1.2, 2.2), S(0, 2.4, -8), 56, 54, 0.03),
  go(20, S(0, 2.0, 3.4), S(0, 2.6, -8), S(0, 5.4, 11.5), S(0, 2.8, -10), 54, 58),
  go(21, S(-3.2, 0.9, 1.4), S(0.0, 2.0, -3.4), S(-0.9, 1.2, 1.9), S(0.2, 2.1, -3.4), 54, 49, -0.03),
  (f) => { const x = Math.min(jumpX(f / 30), jumpX(57.4) + 0.5 * (f / 30 - 57.4)); return { pos: S(x - 0.9, 1.3, -2.0), look: S(x - lerp(1.6, 0.85, glide((f / 30 - 57.2) / 0.5)), lerp(2.1, 1.6, glide((f / 30 - 57.1) / 0.5)), -7), fov: 52, roll: 0.02 + sway(f) }; },
  go(23, Rm(5, 0.35, 2.3, 2.3), Rm(5, 0.0, 2.3, -2.2), Rm(5, 0.0, 2.35, 1.7), Rm(5, 0.0, 2.35, -2.2), 58, 57, 0.05),
  (f) => { const x = runX(f / 30), k = glide((f - 1792) / 24); return { pos: S(x + lerp(13.5, 11, k), 1.0 + shake(f, 0.05), -4.9), look: S(x + 3, 2.6 + shake(f + 9, 0.05), -7.8), fov: 52, roll: 0.05 + shake(f, 0.01) }; },
  (f) => { const x = -runX(f / 30), k = glide((f - 1816) / 24); return { pos: S(x - lerp(13, 10, k), 1.1 + shake(f, 0.06), -4.8), look: S(x - 3, 2.6 + shake(f + 5, 0.06), -7.8), fov: 52, roll: -0.05 + shake(f, 0.012) }; },
  go(26, S(5.6, 1.4, 1.6), S(0.4, 3.0, -8), S(3.6, 1.8, 4.0), S(0, 3.2, -8), 60, 60, 0.04),
  go(27, S(-1.4, 1.8, 6.4), S(0, 3.4, -8), S(-0.2, 2.2, 10.0), S(0, 4.6, -8), 56, 60, -0.02),
  go(28, S(0.6, 1.0, 4.6), S(0, 2.5, -8), S(-0.2, 1.3, 6.2), S(0, 2.5, -8), 56, 54, 0.04),
  go(29, S(30.9, 1.3, 3.3), S(30.1, 0.85, -1.2), S(30.3, 1.0, 2.5), S(30.0, 0.85, -1.2), 48, 46),
  go(30, S(59.6, 1.35, 1.6), S(60.12, 1.2, -1.4), S(59.95, 1.4, 1.15), S(60.14, 1.22, -1.4), 50, 48, -0.02),
  go(31, Rm(3, -0.9, 1.5, 3.3), Rm(3, 0.05, 1.7, -1.8), Rm(3, -0.1, 1.55, 2.7), Rm(3, 0.02, 1.65, -1.8), 53, 51, 0.02),
  go(32, Rm(0, 0.2, 1.7, 2.0), Rm(0, 0, 1.7, -1.2), Rm(0, -0.5, 2.2, 4.4), Rm(0, 0, 1.9, -1.4), 50, 54, 0.02),
  go(33, Rm(1, 0.8, 1.5, 2.9), Rm(1, 0.02, 1.65, -1.4), Rm(1, 0.1, 1.55, 2.3), Rm(1, 0.03, 1.65, -1.4), 51, 50, -0.02),
  go(34, Rm(1, -0.6, 1.5, 1.7), Rm(1, 0.0, 1.5, -1.2), Rm(1, 0.0, 1.55, 1.05), Rm(1, 0.0, 1.55, -1.2), 50, 46),
  go(35, S(1.0, 1.2, -1.6), S(0, 3.4, -12.4), S(-1.4, 4.0, 5.2), S(0, 3.0, -14), 56, 52),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_HIT1, 2.0], [T_NAME + 0.06, 0.9], [T_HEAD, 0.8], [T_STAT, 0.7], [T_GRAND, 0.7], [T_SIGN, 0.9], [T_HIT, 2.2], [T_BOOM, 2.6], [T_BOOM + 0.23, 1.8], [T_LAST + 0.3, 0.9]];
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
const CINF = [1.0, 1.4, 2.2, 1.8, 1.2, 1.6, 1.2, 2.0, 1.6, 1.0, 1.2, 1.0, 1.2, 1.0, 1.4, 2.2, 1.6, 2.0, 1.2, 1.0, 1.6, 1.4, 1.4, 1.2, 1.2, 1.0, 1.0, 1.4, 2.0, 2.0, 1.8, 1.6, 1.8, 2.2, 1.0];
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
