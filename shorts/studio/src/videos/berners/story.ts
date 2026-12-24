// "Half of London at One Front Door" (the Berners Street hoax, 1810): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/berners/voice/captions.json, voice 69.7 s).
export const FPS = 30;
export const TOTAL = 2190; // 73.0 s (voice 69.7 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "street" | "view" | "rooms";
export const ORIGIN: Record<Set, V3> = { street: [0, 0, 0], view: [4000, 0, 0], rooms: [4000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the letter writer's garret, 1 young Hook's rooms, 2 old Hook's study */
export const ROOM_X = [-30, 0, 30];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** Berners Street runs along x. No. 54: the door opening is x -0.65..0.65, y STEP..2.9 in the house front at z FRONT;
 *  pavement (y PAVE) to KERB, then the road (y 0); the house fronts across the road stand at z OPP */
export const FRONT = -7, STEP = 0.4, PAVE = 0.12, KERB = -4.6, OPP = 8.6, HOUSE = 6.4;
/** Hook's window (set "view"): the room floor and the window opening above the street */
export const FLOOR2 = 4.0;

// ---------------- word times (voice/captions.json) ----------------
export const T_ORD = 1.57, T_HALF = 2.02, T_DOOR = 3.34, T_FIVE = 4.03, T_SWEEP = 5.54, T_KNOCK = 5.78, T_MRS = 6.03, T_NEVER = 7.23, T_ANO1 = 9.26, T_ANO2 = 10.32, T_WAG = 11.26, T_COAL = 12.49, T_CAKE = 13.37, T_PIANO = 14.15, T_BARB = 14.83, T_WIG = 15.55, T_SIX = 15.88, T_ORG = 17.22, T_UND = 18.45, T_COFF = 19.44, T_EVERY = 20.25, T_LET = 21.18, T_POL = 22.05, T_FAKE = 23.15, T_SOME = 23.93, T_THOU = 25.5, T_MID = 26.56, T_JAM = 28.0, T_CROWD = 29.2, T_LAUGH = 30.56, T_GRAND = 32.06, T_ROLL = 32.61, T_MAYOR = 34.24, T_GOT = 35.48, T_TOO = 36.03, T_POLICE = 36.82, T_STILL = 39.13, T_CAME = 39.63, T_ACROSS = 40.54, T_YOUNG = 42.18, T_WINDOW = 43.56, T_ENJOY = 44.35, T_SECOND = 45.16, T_HOOK = 46.57, T_22 = 46.99, T_WRITER = 47.82, T_PEST = 49.02, T_BET = 50.22, T_GUIN = 51.0, T_ANY = 52.22, T_MOST = 53.01, T_TALK = 53.29, T_SUSP = 55.83, T_NOB = 56.8, T_PROVE = 57.42, T_25 = 58.86, T_WROTE = 60.27, T_NOVEL = 60.72, T_INIT = 61.52, T_BRAG = 62.4, T_SAYS = 63.84, T_IAM = 64.21, T_MAN = 64.92, T_BUT = 65.6, T_FICT = 66.42, T_COURSE = 66.75, T_SO = 67.62, T_ORDER = 68.3, T_ORGAN = 68.99;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const DAY = { sunAz: 140, sunEl: 44 }, DAWN = { sunAz: 140, sunEl: 17, fog: [9, 60] as [number, number] };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "street", "hook: she opens her front door", DAY],
  [44, "day", "street", "half of London is on the step", DAY],
  [112, "golden", "street", "five in the morning", DAWN],
  [172, "golden", "street", "the sweep knocks", DAWN],
  [258, "golden", "street", "and another. and another", DAWN],
  [325, "day", "street", "wagons of coal", DAY],
  [392, "day", "street", "a wedding cake", DAY],
  [420, "day", "street", "a piano", DAY],
  [441, "day", "street", "a barber, with a wig", DAY],
  [473, "day", "street", "six strong men and an organ", DAY],
  [540, "day", "street", "the undertaker", { ...DAY, storm: 0.55 }],
  [604, "day", "street", "every one had a letter", DAY],
  [650, "day", "street", "polite, and fake", DAY],
  [714, "lamp", "rooms", "a thousand of them"],
  [792, "day", "street", "jammed solid", DAY],
  [872, "day", "street", "crowds, just to laugh", DAY],
  [938, "day", "street", "a very grand carriage", DAY],
  [1002, "day", "street", "the Lord Mayor of London", DAY],
  [1057, "day", "street", "a letter, too", DAY],
  [1102, "day", "street", "police block the street", DAY],
  [1163, "day", "street", "and still they came", DAY],
  [1207, "day", "street", "across the road", DAY],
  [1262, "day", "view", "a young man at a window", DAY],
  [1376, "lamp", "rooms", "Theodore Hook"],
  [1428, "lamp", "rooms", "a writer, and a famous pest"],
  [1488, "golden", "street", "one guinea", { sunAz: 140, sunEl: 24 }],
  [1560, "golden", "street", "any house in London", { sunAz: 140, sunEl: 24 }],
  [1653, "day", "street", "everybody suspected him", DAY],
  [1700, "day", "street", "nobody could prove it", DAY],
  [1748, "lamp", "rooms", "twenty-five years later"],
  [1842, "lamp", "rooms", "a man brags"],
  [1912, "lamp", "rooms", "I am the man"],
  [1964, "lamp", "rooms", "only fiction, of course"],
  [2024, "golden", "street", "the organ", { sunAz: 140, sunEl: 20 }],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 6, 10, 14, 15, 17, 20, 23, 24, 26, 28, 30, 34].includes(s.id)).map((s) => s.a);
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
const A = (x: number, y: number, z: number) => at3("street", x, y, z), W = (x: number, y: number, z: number) => at3("view", x, y, z);
const R = Rm;
/** the organ's bearers (shot 10) and the Lord Mayor's coach (shot 17): x along the street */
export const organX = (t: number) => -3.6 + 1.5 * (t - 15.75);
export const coachX = (t: number) => 9.6 - 9.6 * smooth((t - 31.2) / 1.9);
const CAMF: ((f: number) => Shot)[] = [
  go(1, A(0.35, 1.95, -3.2), A(0, 1.75, -7), A(0.1, 1.95, -4.3), A(0, 1.95, -7), 46, 42, 0.02),
  go(2, A(0.2, 2.6, -6.4), A(0, 1.55, -1.5), A(-0.3, 4.3, -6.7), A(0, 1.0, 1.0), 62, 64, -0.03),
  go(3, A(9.5, 3.4, 3.6), A(0, 2.4, -6.5), A(6.2, 2.1, 1.8), A(-0.5, 1.9, -6.5), 50, 48),
  go(4, A(0.5, 1.7, -2.4), A(-0.12, 1.45, -6.6), A(0.15, 1.7, -3.0), A(-0.14, 1.55, -6.7), 50, 50),
  go(5, A(-2.9, 1.5, -2.3), A(0.3, 1.25, -5.7), A(-2.1, 1.7, -1.7), A(0.86, 1.15, -5.6), 54, 64, 0.03),
  go(6, A(-0.4, 0.7, 2.2), A(1.6, 1.5, -3.2), A(0.7, 0.8, 2.6), A(0.5, 1.5, -3.2), 52, 54, -0.04),
  go(7, A(0.5, 1.4, -1.5), A(0, 1.75, -5.2), A(0.1, 1.5, -2.0), A(0, 1.9, -5.2), 48, 46, 0.04),
  go(8, A(-1.6, 0.9, -0.9), A(0.1, 1.0, -4.6), A(-0.9, 1.0, -0.9), A(0.6, 1.0, -4.6), 52, 50, -0.03),
  go(9, A(0.1, 1.9, -3.6), A(0.06, 1.75, -6.8), A(0.05, 1.95, -4.0), A(0.05, 1.82, -6.8), 50, 50),
  (f) => { const x = organX(T(f)); return { pos: A(x + 1.6, 0.85, 2.4), look: A(x + 0.1, 1.95, -3.4), fov: 58, roll: 0.03 + sway(f) }; },
  go(11, A(-0.75, 0.75, -2.4), A(0.0, 1.4, -5.9), A(-0.4, 1.0, -2.8), A(-0.02, 1.45, -6.0), 52, 50, -0.05),
  go(12, A(0.4, 1.3, -1.0), A(0, 1.35, -4.6), A(0.1, 1.4, -1.5), A(0, 1.4, -4.6), 52, 50, 0.03),
  push(13, A(0.05, 1.7, -4.35), A(0, 1.58, -6.6), 0.003, 52, -0.03),
  go(14, R(0, 0.6, 1.5, 1.0), R(0, 0, 1.15, -2.2), R(0, -0.2, 2.1, 2.9), R(0, 0, 1.35, -2.2), 44, 50),
  go(15, A(-3.0, 7.4, 6.9), A(0.4, 0.4, -4.4), A(-0.6, 6.0, 5.4), A(0.2, 0.9, -5), 58, 54, 0.03),
  go(16, A(-1.1, 1.5, 1.3), A(0.1, 1.45, -3.4), A(0.1, 1.55, 0.7), A(0.1, 1.5, -3.4), 50, 48, -0.02),
  go(17, A(-2.6, 0.6, 2.6), A(0.8, 1.7, -2.8), A(-0.9, 0.95, 3.8), A(0.1, 1.65, -2.8), 56, 57, 0.04),
  go(18, A(0.7, 0.65, 0.3), A(0, 1.45, -3.0), A(0.3, 0.95, -0.3), A(0, 1.55, -3.0), 50, 46, -0.04),
  go(19, A(0.0, 1.75, -2.8), A(0.04, 1.7, -6.0), A(0.0, 1.8, -3.05), A(0.03, 1.75, -6.0), 50, 49, 0.02),
  go(20, A(14.4, 1.35, 1.9), A(14, 1.3, -3), A(14, 1.5, 1.3), A(14, 1.3, -3), 54, 54),
  go(21, A(14.8, 0.75, 1.7), A(14, 1.35, -3), A(14.2, 1.0, 1.9), A(14, 1.45, -3), 54, 52, 0.04),
  (f) => { const u = glide((f - at(22)) / (len(22) - 8)); return { pos: A(0.3 - 0.3 * u, lerp(1.7, 4.4, u), lerp(-2.4, 3.0, u)), look: A(0, lerp(1.9, 5.45, u), OPP), fov: lerp(54, 46, u), roll: sway(f) }; },
  go(23, W(1.15, 5.9, 12.5), W(-0.1, 5.0, 6), W(0.66, 5.75, 11.95), W(-0.16, 5.1, 6), 58, 57),
  push(24, R(1, 0.12, 1.6, 0.15), R(1, 0, 1.5, -2.1), 0.002, 54, 0.03),
  go(25, R(1, -1.0, 1.6, 2.4), R(1, 0.1, 1.45, -2.1), R(1, -0.3, 1.55, 2.0), R(1, 0.06, 1.5, -2.1), 48, 48),
  go(26, A(7.4, 1.3, -1.6), A(6.0, 1.45, -5.4), A(6.5, 1.45, -2.0), A(6.05, 1.5, -5.4), 48, 44, 0.03),
  go(27, A(1.5, 1.7, 2.6), A(1.0, 1.75, -5), A(0.2, 1.9, -0.9), A(0.0, 1.95, -7), 52, 54, -0.02),
  go(28, A(14.4, 2.9, 1.1), A(14, 1.35, -3.2), A(14.1, 2.0, 0.6), A(14, 1.4, -3.2), 52, 48, 0.03),
  push(29, A(14.05, 1.5, -0.65), A(14, 1.42, -3.2), 0.004, 46, -0.02),
  go(30, R(2, 1.7, 1.8, 2.5), R(2, 0, 1.3, -2), R(2, 0.4, 1.5, 1.2), R(2, 0, 1.32, -2), 50, 46),
  go(31, R(2, -0.25, 1.95, 0.75), R(2, 0, 1.2, -1.05), R(2, 0.0, 1.75, 0.4), R(2, 0, 1.22, -1.05), 50, 48, -0.04),
  go(32, R(2, 0.06, 1.55, 0.4), R(2, -0.05, 1.3, -1.05), R(2, -0.06, 1.45, 0.25), R(2, -0.06, 1.32, -1.05), 48, 47, 0.03),
  push(33, R(2, -0.12, 1.5, 0.15), R(2, 0, 1.44, -2.0), 0.005, 42, 0.02),
  go(34, A(0.4, 1.5, -2.8), A(0, 1.55, -6.6), A(0.9, 1.9, 1.7), A(0.25, 1.95, -6.6), 48, 54),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_KNOCK, 0.4], [T_KNOCK + 0.22, 0.4], [T_COAL, 1.0], [T_WIG, 0.6], [T_COFF, 0.8], [T_THOU, 0.8], [T_GUIN + 0.05, 0.5], [T_MAN, 0.9], [T_ORGAN + 0.1, 0.6]];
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
const CINF = [3, 1.5, 1.2, 3, 2.5, 2, 4, 3, 4, 1.8, 3, 3, 4, 3, 1, 2.5, 2, 3, 3.5, 2, 2.5, 2, 1.6, 5, 3.5, 3.5, 2, 2.5, 4, 3.5, 3, 4, 5, 2.5];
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
/** the door of No. 54: 0 shut .. 1 wide open */
export const doorAt = (id: number, t: number) => id === 1 ? smooth((t - 0.12) / 0.45) : id === 4 ? smooth((t - 6.28) / 0.3) : id === 3 ? 0 : id === 27 ? 0 : id === 26 ? 0 : 1;
