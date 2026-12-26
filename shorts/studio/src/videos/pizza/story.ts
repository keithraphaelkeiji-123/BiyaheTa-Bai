// "The Funeral for 30,000 Pizzas" (Ossineke, Michigan, March 1973): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/pizza/voice/captions.json, voice 70.4 s).
export const FPS = 30;
export const TOTAL = 2190; // 73.0 s (voice 70.4 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "field" | "rooms";
export const ORIGIN: Record<Set, V3> = { field: [0, 0, 0], rooms: [4000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the pizza factory, 1 the Ohio cannery, 2 the lab, 3 the grocer's, 4 inside a chest freezer, 5 the cutaway of the grave */
export const ROOM_X = [-40, 0, 40, 80, 120, 170];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the pit: x +-PX, z PZ0 (far, where the trucks back up) .. PZ1 (near), PD = 18 feet deep; the factory front stands at x = FX */
export const PX = 3.6, PZ0 = -11, PZ1 = -5.4, PD = 5.5, FX = 60;

// ---------------- word times (voice/captions.json) ----------------
export const T_FUN = 2.7, T_THIRTY = 4.34, T_FAB = 6.94, T_YUG = 8.62, T_FACT = 10.69, T_45 = 12.81, T_SWELL = 18.26, T_BOT = 20.17, T_MUSH = 24.73, T_MICE = 27.61, T_DIED = 28.95, T_BACK = 31.86, T_FREEZ = 33.89, T_GARB = 36.28, T_FUN2 = 37.98, T_HOLE = 39.27, T_DEEP = 40.38, T_GOV = 42.9, T_TRUCK = 43.97, T_SLID = 46.54, T_DARK = 47.29, T_WORDS = 49.23, T_RED = 51.69, T_WHITE = 53.6, T_LUNCH = 56.48, T_PIZZA = 57.41, T_MICE2 = 59.48, T_ELSE = 62.17, T_FIELD = 64.77, T_BURIED = 68.2, T_COMMIT = 69.56;
/** the freezer lid opens (shot 15) */
export const T_ONLID = 32.75;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const DAY = { sunAz: 140, sunEl: 42 }, GOLD = { sunAz: 140, sunEl: 24 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "field", "hook: mourners round a grave, seen from the bottom", DAY],
  [88, "day", "field", "almost thirty thousand pizzas", DAY],
  [173, "day", "rooms", "Mario Fabbrini"],
  [243, "lamp", "rooms", "from Yugoslavia"],
  [291, "day", "field", "a factory in tiny Ossineke", DAY],
  [381, "day", "rooms", "forty-five thousand a week"],
  [459, "day", "rooms", "a cannery in Ohio"],
  [512, "lamp", "rooms", "the cans swell"],
  [567, "lamp", "rooms", "botulism"],
  [632, "lamp", "rooms", "one of the deadliest poisons"],
  [702, "day", "rooms", "Mario's mushrooms"],
  [766, "day", "rooms", "two lab mice"],
  [844, "day", "rooms", "both mice died"],
  [898, "day", "rooms", "every pizza had to come back"],
  [960, "day", "rooms", "every freezer"],
  [1044, "day", "field", "a garbage truck?", DAY],
  [1119, "day", "rooms", "Mario called a funeral"],
  [1164, "day", "field", "a hole eighteen feet deep", DAY],
  [1228, "golden", "field", "he invited everybody", GOLD],
  [1272, "golden", "field", "even the governor", GOLD],
  [1316, "day", "field", "truck after truck", DAY],
  [1371, "day", "field", "slid into the dark", DAY],
  [1439, "golden", "field", "the governor said a few words", GOLD],
  [1491, "golden", "field", "over the pizza", GOLD],
  [1521, "golden", "field", "Mario brings flowers", GOLD],
  [1597, "golden", "field", "red for sauce, white for cheese", GOLD],
  [1649, "day", "field", "lunch for the mourners", DAY],
  [1718, "day", "field", "pizza", DAY],
  [1756, "night", "rooms", "it wasn't botulism"],
  [1848, "night", "rooms", "the mice shrug"],
  [1904, "golden", "field", "a field in Michigan", GOLD],
  [1984, "golden", "rooms", "under the grass"],
  [2043, "golden", "field", "buried", GOLD],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 5, 7, 11, 14, 16, 18, 21, 25, 27, 29, 33].includes(s.id)).map((s) => s.a);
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
const A = (x: number, y: number, z: number) => at3("field", x, y, z);
const R = Rm;
const CAMF: ((f: number) => Shot)[] = [
  go(1, A(0.45, -1.75, -6.3), A(0.05, 0.3, -11), A(-0.1, -1.3, -6.7), A(0, 0.75, -11), 52, 50, -0.05),
  go(2, A(3.4, 2.6, -2.6), A(0.3, -0.7, -9.6), A(1.0, 4.4, -2.4), A(0, -1.1, -9.4), 60, 62, 0.03),
  go(3, R(0, 0.9, 1.45, 0.9), R(0, 0.3, 1.5, -2.7), R(0, 0.45, 1.6, 0.5), R(0, 0.32, 1.5, -2.7), 48, 47, 0.02),
  go(4, R(0, -0.35, 1.5, 2.1), R(0, 0, 1.6, -1.0), R(0, 0.2, 1.6, 1.8), R(0, 0, 1.65, -1.0), 52, 52, -0.02),
  go(5, A(FX - 3.7, 0.8, 1.0), A(FX - 2.2, 3.4, -12), A(FX - 3.15, 1.3, 1.6), A(FX - 2.05, 3.8, -12), 60, 60, 0.02),
  go(6, R(0, -1.7, 1.75, 0.5), R(0, -0.9, 1.05, -2.1), R(0, 1.5, 1.5, 0.3), R(0, 0.8, 1.15, -2.1), 54, 54, -0.04),
  go(7, R(1, 2.3, 1.2, 2.6), R(1, 0.1, 1.5, -2.6), R(1, 1.0, 1.6, 2.0), R(1, 0, 1.45, -2.6), 54, 52, 0.02),
  go(8, R(1, -0.5, 1.15, 0.55), R(1, 0.05, 1.12, -1.3), R(1, 0.1, 1.2, 0.2), R(1, 0, 1.12, -1.3), 46, 46, 0.05),
  go(9, R(1, 0.85, 1.35, 0.7), R(1, -0.05, 1.45, -2.1), R(1, 0.35, 1.5, 0.35), R(1, -0.05, 1.45, -2.1), 48, 46, -0.04),
  push(10, R(1, 0, 1.55, 1.9), R(1, 0, 1.55, -0.4), 0.0045, 46, 0.04),
  go(11, R(0, -0.8, 1.5, 0.6), R(0, 0.1, 1.5, -2.7), R(0, -0.2, 1.6, -0.1), R(0, 0.12, 1.55, -2.7), 48, 44, -0.03),
  go(12, R(2, -1.1, 1.3, 0.9), R(2, 0.05, 1.35, -1.9), R(2, -0.1, 1.35, 0.35), R(2, 0.05, 1.32, -1.9), 50, 48, 0.03),
  go(13, R(2, 0.7, 1.6, 0.8), R(2, 0, 1.25, -1.75), R(2, 0.05, 1.4, 0.75), R(2, 0, 1.38, -1.9), 50, 50, 0.02),
  go(14, R(3, -1.4, 1.3, 2.6), R(3, 0.3, 1.45, -2.6), R(3, 0.5, 1.6, 2.1), R(3, 0.38, 1.45, -2.6), 53, 53, -0.02),
  go(15, R(4, 0.1, 0.3, 0.42), R(4, 0, 1.55, -1.1), R(4, -0.05, 0.36, 0.46), R(4, 0, 1.5, -1.1), 68, 64, 0.04),
  go(16, A(FX + 2.9, 1.3, 1.6), A(FX + 0.7, 1.8, -7), A(FX + 1.7, 1.6, 1.0), A(FX + 0.75, 1.8, -7), 57, 57, 0.03),
  push(17, R(0, 0.25, 1.35, 0.15), R(0, 0.3, 1.62, -2.7), 0.003, 47, -0.02),
  go(18, A(3.0, 3.2, -1.6), A(0.2, -0.6, -9), A(1.7, 5.2, -3.0), A(0.3, -2.9, -9.0), 58, 62, -0.03),
  go(19, A(-2.6, 1.0, -14.4), A(0.3, 1.5, -24), A(-1.0, 1.5, -14.6), A(0.2, 1.45, -24), 48, 46, 0.02),
  go(20, A(13.2, 1.1, -12.9), A(12.0, 1.6, -18.2), A(12.4, 1.5, -13.0), A(12.0, 1.65, -18.2), 48, 47, -0.03),
  go(21, A(1.8, 1.4, -5.2), A(-1.5, 1.0, -12.4), A(0.4, 2.3, -4.0), A(-1.4, 0.7, -12.4), 56, 58, 0.03),
  go(22, A(-1.0, -3.3, -5.8), A(0.1, -0.7, -11), A(0.4, -2.3, -5.7), A(0, -0.2, -11), 62, 62, 0.06),
  go(23, A(1.9, 1.3, -11.9), A(0, 1.55, -15.2), A(0.7, 1.55, -11.6), A(0, 1.6, -15.2), 48, 46, -0.02),
  go(24, A(-1.4, 0.2, -5.6), A(0.1, 0.75, -12), A(-0.4, 0.5, -5.5), A(0.1, 0.85, -12), 54, 52, 0.03),
  go(25, A(-2.6, 1.1, -8.6), A(0.05, 1.25, -12.2), A(-0.8, 1.35, -9.0), A(0.05, 1.25, -12.2), 48, 46, 0.02),
  go(26, A(0.9, 1.7, -7.0), A(0, -0.6, -8.6), A(0.1, 2.2, -6.9), A(0, -0.6, -8.6), 48, 50, 0.08),
  go(27, A(-2.4, 1.7, 5.0), A(-0.2, 1.05, 0.6), A(-0.9, 1.5, 4.3), A(0, 1.15, 0.6), 50, 48, -0.02),
  go(28, A(0.3, 1.5, 4.2), A(0, 1.25, 0.5), A(0.05, 1.45, 3.7), A(0, 1.35, 0.5), 50, 48, 0.04),
  go(29, R(2, 1.0, 1.4, 0.9), R(2, 0.05, 1.45, -2.6), R(2, 0.2, 1.55, 0.3), R(2, 0, 1.5, -2.6), 50, 46, -0.03),
  go(30, R(2, -0.35, 1.55, 0.6), R(2, 0, 1.6, -1.8), R(2, 0.1, 1.6, 0.9), R(2, 0, 1.75, -1.8), 48, 50, 0.02),
  go(31, A(-3.4, 3.4, 0.5), A(-0.6, 0.9, -12), A(-0.5, 1.4, -4.0), A(0.75, 1.15, -12), 52, 52, 0.02),
  go(32, R(5, 0.6, 1.5, 6.6), R(5, 0, 0.9, 0), R(5, 0, -2.2, 11.2), R(5, 0, -2.6, 0), 54, 56),
  (f) => { const u = glide((f - at(33)) / 78), w = glide((f - at(33) - 70) / 77); return { pos: A(lerp(1.5, 0.35, u), lerp(0.7, 1.25, u) + 0.35 * w, lerp(-4.6, -5.0, u) + 0.8 * w), look: A(0, lerp(0.85, 1.2, u) + 0.2 * w, -9), fov: lerp(50, 47, u), roll: lerp(0.05, 0, u) + sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_THIRTY - 1.2, 0.8], [T_THIRTY, 0.6], [T_SWELL, 1.1], [T_BOT, 0.7], [T_DIED, 0.9], [T_GARB, 0.6], [T_DEEP, 0.6], [T_TRUCK, 0.5], [T_SLID, 0.8], [T_PIZZA, 0.6], [T_BURIED, 0.6]];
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
const CINF = [3, 3, 2.5, 2.5, 4, 3, 3, 2, 2.2, 1.6, 2.4, 2.4, 2.2, 3, 2, 3.5, 2, 4, 3.5, 2.6, 3.5, 3, 2.6, 3, 2.6, 2.4, 3.2, 2.2, 2.4, 2.4, 4, 4, 2.4];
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
