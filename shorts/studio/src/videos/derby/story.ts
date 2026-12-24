// "The Will That Started a Baby Race" (the Great Stork Derby, Toronto 1926-36): timeline, places, cameras and lens, timed to the
// Adam voice (shorts/derby/voice/captions.json, voice 69.2 s).
export const FPS = 30;
export const TOTAL = 2150; // 71.7 s (voice 69.2 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "town" | "track" | "beach" | "rooms";
export const ORIGIN: Record<Set, V3> = { town: [0, 0, 0], track: [3000, 0, 0], beach: [0, 0, 3000], rooms: [4000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 Millar's office, 1 the reading of the will, 2 the church, 3 the court, 4 the nursery, 5 a poor kitchen */
export const ROOM_X = [-60, -30, 0, 30, 60, 90];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the town: the shut shops at x SHOP, the big steps at x STEP */
export const SHOP = -90, STEP = 90;

// ---------------- word times (voice/captions.json) ----------------
export const T_DIED = 1.82, T_FORT = 2.62, T_BAB = 4.68, T_CHAS = 6.29, T_RICH = 7.32, T_WIFE = 8.96, T_KIDS = 9.56, T_JOKE = 11.09, T_WILL = 13.39, T_PULL = 14.84, T_THREE = 15.9, T_HOUSE = 18.15, T_SHARE = 19.73, T_GAMB = 21.88, T_HORSE = 23.4, T_MIN = 26.06, T_BREW = 27.25, T_NEVER = 28.59, T_SOLD = 31.36, T_LAST = 32.9, T_NOJ = 33.42, T_ELSE = 34.67, T_MOTH = 36.83, T_MOST = 38.0, T_TEN = 39.04, T_REL = 40.11, T_JUD = 41.31, T_KEPT = 43.0, T_NEWS = 44.83, T_DERBY = 45.96, T_DEP = 47.88, T_FAM = 49.71, T_RACE = 50.99, T_FORT2 = 51.8, T_HALL = 53.08, T_36 = 53.62, T_OUT = 56.01, T_TIE = 57.94, T_FOUR = 58.41, T_NINE = 59.29, T_TOOK = 61.06, T_110 = 61.96, T_NOKID = 66.0, T_LEFT = 66.79, T_36K = 67.68;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const DAY = { sunAz: 140, sunEl: 42 }, GOLD = { sunAz: 140, sunEl: 24 }, GREY = { sunAz: 140, sunEl: 42, storm: 0.8 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "golden", "town", "hook: storks charge down the street with babies", GOLD],
  [76, "golden", "town", "a fortune, and babies landing on it", GOLD],
  [168, "day", "rooms", "Charles Millar at his desk"],
  [262, "day", "rooms", "no wife, no kids: two empty frames"],
  [306, "day", "town", "the dollar bill on the pavement", DAY],
  [386, "lamp", "rooms", "the will is opened"],
  [470, "lamp", "rooms", "three lawyers who can't stand each other"],
  [531, "day", "beach", "a house in Jamaica", DAY],
  [584, "day", "beach", "to share", DAY],
  [614, "day", "track", "men against gambling", DAY],
  [668, "day", "track", "the horses go by", DAY],
  [738, "day", "rooms", "the ministers at church"],
  [792, "day", "rooms", "a piece of a brewery"],
  [840, "day", "beach", "the lawyers race for the house", DAY],
  [918, "day", "beach", "already sold", DAY],
  [968, "lamp", "rooms", "the last page"],
  [1034, "lamp", "rooms", "everything else he had"],
  [1100, "day", "town", "a Toronto mother", DAY],
  [1194, "lamp", "rooms", "relatives fight over the will"],
  [1234, "day", "rooms", "judges argue"],
  [1277, "night", "rooms", "the babies keep coming"],
  [1334, "day", "town", "the newspapers", DAY],
  [1374, "day", "track", "the Stork Derby", DAY],
  [1420, "day", "town", "the Great Depression", GREY],
  [1472, "day", "rooms", "families with nothing"],
  [1524, "golden", "track", "racing for a fortune", GOLD],
  [1580, "golden", "town", "Halloween 1936", GOLD],
  [1634, "golden", "track", "time runs out", GOLD],
  [1712, "golden", "track", "a tie", GOLD],
  [1748, "golden", "town", "four mothers, nine babies each", GOLD],
  [1816, "lamp", "rooms", "a cheque arrives"],
  [1856, "lamp", "rooms", "110,000 dollars"],
  [1936, "lamp", "rooms", "the man with no children"],
  [2018, "golden", "town", "thirty-six of them", GOLD],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 5, 6, 8, 10, 12, 14, 16, 18, 19, 22, 24, 26, 27, 30, 31, 34].includes(s.id)).map((s) => s.a);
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
const A = (x: number, y: number, z: number) => at3("town", x, y, z), K = (x: number, y: number, z: number) => at3("track", x, y, z), B = (x: number, y: number, z: number) => at3("beach", x, y, z);
const R = Rm;
/** the lens rides along with the race: both ends of a move shifted by the same track speed */
const CAMF: ((f: number) => Shot)[] = [
  go(1, A(-41.0, 0.9, -1.4), A(-56, 2.6, -1.7), A(-41.6, 1.1, -1.6), A(-56, 2.5, -1.7), 60, 58, -0.05),
  go(2, A(1.4, 1.0, 1.2), A(0, 1.7, -5), A(0.2, 1.4, 0.2), A(0, 1.75, -5), 54, 52, 0.03),
  go(3, R(0, -0.9, 1.4, 1.4), R(0, 0, 1.55, -2.6), R(0, -0.1, 1.5, 0.25), R(0, 0, 1.68, -2.6), 50, 48, -0.03),
  go(4, R(0, 0.3, 1.6, 0.3), R(0, 0, 1.45, -2.6), R(0, 0.05, 1.55, -0.1), R(0, 0, 1.45, -2.6), 50, 48, 0.03),
  go(5, A(18.6, 0.7, -1.6), A(17.7, 1.2, -8), A(18.2, 1.0, -2.3), A(17.65, 1.25, -8), 56, 54, 0.02),
  go(6, R(1, 0.5, 1.8, 1.1), R(1, 0, 1.45, -2.6), R(1, 0.05, 1.6, 0.4), R(1, 0, 1.5, -2.6), 50, 48, -0.03),
  go(7, R(1, -1.6, 1.5, 0.6), R(1, -0.35, 1.45, -2.7), R(1, 0.7, 1.5, 0.6), R(1, 0.25, 1.45, -2.7), 52, 50, 0.02),
  go(8, B(-4.6, 1.2, 4.0), B(-0.3, 2.9, -12), B(-1.6, 1.6, -1.2), B(0.0, 2.3, -12), 60, 56, -0.02),
  push(9, B(0.25, 1.9, -7.7), B(0, 1.8, -11), 0.003, 50, 0.04),
  go(10, K(-0.8, 1.1, 2.4), K(0.0, 1.5, -2), K(-0.1, 1.35, 1.6), K(0.0, 1.55, -2), 52, 50, -0.03),
  go(11, K(-2.0, 0.7, 0.8), K(0.6, 1.5, -8), K(0.4, 1.0, 0.4), K(-0.2, 1.6, -8), 62, 60, 0.05),
  go(12, R(2, 0.0, 1.3, 2.7), R(2, 0, 2.1, -3), R(2, 0.0, 1.5, 1.7), R(2, 0, 1.75, -3), 56, 52, 0.0),
  go(13, R(2, -0.6, 1.2, 1.2), R(2, 0, 1.4, -2.6), R(2, 0.0, 1.35, 0.8), R(2, 0, 1.45, -2.6), 54, 52, 0.04),
  go(14, B(1.6, 0.8, 3.4), B(-0.6, 1.9, -9), B(0.4, 1.0, 1.6), B(-0.3, 1.8, -9), 60, 58, -0.04),
  go(15, B(0.85, 1.4, -5.1), B(0.3, 1.6, -10), B(0.5, 1.5, -5.7), B(0.15, 1.6, -10), 52, 50, 0.02),
  go(16, R(1, 0.05, 1.85, -0.6), R(1, 0, 1.32, -2.0), R(1, 0, 1.7, -0.8), R(1, 0, 1.32, -2.0), 48, 47, -0.05),
  go(17, R(0, 2.0, 1.2, 0.9), R(0, 2.55, 1.35, -3.2), R(0, 2.45, 1.45, 0.3), R(0, 2.6, 1.35, -3.2), 54, 52, 0.03),
  go(18, A(-6.0, 0.9, -1.4), A(-5.0, 1.5, -7.2), A(-3.0, 1.2, -1.6), A(-2.55, 1.5, -7.2), 56, 55, -0.02),
  push(19, R(1, 0.35, 1.4, 1.0), R(1, 0, 1.4, -2.6), 0.004, 52, 0.05),
  go(20, R(3, -0.7, 1.5, 0.9), R(3, 0, 2.1, -3), R(3, 0.1, 1.7, 0.3), R(3, 0, 2.05, -3), 54, 52, -0.04),
  go(21, R(4, 0.9, 1.9, 2.6), R(4, 0, 1.6, -3), R(4, 0.1, 1.6, 1.7), R(4, 0, 1.6, -3), 58, 56, 0.03),
  go(22, A(-0.6, 1.2, -2.6), A(0.0, 1.4, -7), A(-0.1, 1.45, -3.3), A(0.02, 1.4, -7), 52, 50, -0.03),
  go(23, K(-2.2, 0.8, -0.6), K(0.6, 1.8, -9), K(1.0, 1.0, -1.5), K(0.3, 1.7, -9), 62, 60, 0.05),
  go(24, A(SHOP - 3.0, 1.0, 0.8), A(SHOP, 2.3, -9), A(SHOP - 0.6, 1.5, -0.8), A(SHOP + 0.2, 1.7, -9), 58, 55, -0.02),
  go(25, R(5, 0.6, 1.7, 1.2), R(5, 0, 1.2, -2.4), R(5, 0.03, 1.5, 0.75), R(5, 0, 1.2, -2.4), 52, 50, 0.03),
  go(26, K(1.6, 0.8, -0.2), K(-0.7, 1.9, -9), K(-0.8, 1.1, -1.0), K(0.2, 1.6, -9), 62, 60, -0.05),
  go(27, A(8.9, 0.7, -2.2), A(8.0, 1.5, -8.5), A(8.2, 1.1, -2.9), A(8.0, 1.45, -8.5), 56, 54, 0.03),
  go(28, K(-9.4, 1.0, 1.0), K(-10, 1.7, -4), K(-10, 1.35, 0.5), K(-10, 1.75, -4), 54, 50, -0.03),
  go(29, K(30.3, 0.8, 0.8), K(30, 2.5, -7), K(30.0, 1.0, -0.4), K(30, 2.35, -7), 58, 58, 0.04),
  go(30, A(-27.4, 1.6, -1.2), A(-27.0, 1.25, -8), A(-22.7, 1.6, -0.4), A(-22.95, 1.25, -8), 58, 58, 0.0),
  go(31, R(5, -0.5, 1.45, 0.2), R(5, 0, 1.45, -2.4), R(5, 0, 1.5, -0.2), R(5, 0, 1.45, -2.4), 50, 48, 0.04),
  go(32, R(5, 0.12, 1.62, -0.35), R(5, 0, 1.38, -1.7), R(5, 0, 1.55, -0.55), R(5, 0, 1.4, -1.7), 46, 46, -0.03),
  go(33, R(0, 0.1, 1.7, 1.9), R(0, 0, 2.2, -4), R(0, 0, 2.1, -0.4), R(0, 0, 2.32, -4), 50, 47, 0.0),
  (f) => { const u = glide((f - at(34)) / 70); return { pos: A(STEP + lerp(0.0, 0, u), lerp(1.7, 2.6, u), lerp(-3.2, 2.6, u)), look: A(STEP, lerp(1.5, 2.75, u), -10), fov: lerp(50, 47, u), roll: sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[0.4, 0.4], [1.0, 0.4], [T_BAB, 0.6], [T_WIFE, 0.3], [T_KIDS, 0.3], [T_SHARE, 0.5], [T_HORSE, 0.6], [T_BREW, 1.0], [T_SOLD, 0.6], [T_NOJ, 0.4], [T_REL, 0.6], [T_JUD, 0.5], [T_JUD + 0.45, 0.5], [T_DERBY, 0.6], [T_RACE, 0.5], [T_OUT, 0.6], [T_TIE, 0.9], [T_110, 0.5], [T_36K, 0.6]];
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
const CINF = [1.3, 2.4, 2.4, 2.4, 2.4, 2.2, 2.2, 2.0, 2.2, 2.4, 3, 2.2, 2.4, 2.6, 2.4, 1.8, 2.2, 2.4, 2.4, 2.4, 2.2, 2.4, 3, 2.4, 2.4, 3, 2.6, 2.4, 3, 2.2, 2.2, 1.8, 1.8, 1.6];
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
