// "The Giant Penguin of Florida" (Clearwater Beach, 1948): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/penguin/voice/captions.json, voice 77.1 s).
export const FPS = 30;
export const TOTAL = 2400; // 80.0 s (voice 77.1 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "beach" | "bay" | "river" | "rooms";
export const ORIGIN: Record<Set, V3> = { beach: [0, 0, 0], bay: [4000, 0, 0], river: [0, 0, 4000], rooms: [4000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the radio studio, 1 the Auto Electric shop, 2 the police station, 3 the press room */
export const ROOM_X = [-45, -15, 15, 45];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the beach: sand at y 0, a slope from z -7 into the sea (surface SEA); the waterline sits near z -8.5 */
export const SEA = -0.35, SHORE = -8.5;
export const sandY = (z: number) => (z > -7 ? 0 : Math.max(-1.4, ((z + 7) / 6) * 1.4));
/** the plane's height over the bay and the river */
export const FLY = 15;

// ---------------- word times (voice/captions.json) ----------------
export const T_PENG = 1.89, T_LEAST = 3.87, T_FOOT = 4.86, T_ONE = 5.95, T_OUT = 7.27, T_THREE = 9.42, T_14 = 10.26, T_LONG = 11.06, T_MARCH = 11.98, T_VAN = 13.83, T_BACK = 14.93, T_AG1 = 15.69, T_AG2 = 16.18, T_SOON = 17.0, T_PILOT = 19.36, T_SWIM = 20.96, T_EXP = 22.6, T_IVAN = 23.96, T_RADIO = 25.67, T_MEAS = 27.13, T_FLEW = 28.52, T_SAID = 29.64, T_ANN = 31.38, T_APEN = 32.72, T_TALL = 33.75, T_INFL = 34.73, T_FORTY = 36.02, T_88 = 39.2, T_TONY = 41.34, T_SHOW = 42.32, T_OLD = 43.42, T_BLACK = 44.61, T_IRON = 45.78, T_THIRTY = 46.73, T_BOSS = 48.86, T_MAG = 49.87, T_ALL = 52.3, T_TOL = 53.53, T_ROWED = 55.44, T_LACE = 56.8, T_CLIMB = 57.85, T_LEG = 60.76, T_SWING = 62.03, T_JUMP = 64.0, T_ALLTHE = 64.89, T_DARK = 66.62, T_DRESS = 67.18, T_ANK = 68.5, T_BUT = 69.71, T_RIGHT = 71.33, T_WALK = 72.77, T_TWOF = 73.93, T_ITS = 75.65, T_NAME = 76.31;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "beach", "hook: it rises behind a sunbather", { sunAz: 130, sunEl: 40 }],
  [50, "day", "beach", "the giant penguin comes ashore", { sunAz: 130, sunEl: 40 }],
  [112, "day", "beach", "only a footprint", { sunAz: 130, sunEl: 40 }],
  [175, "golden", "beach", "tracks come out of the sea", { sunAz: 38, sunEl: 13 }],
  [279, "day", "beach", "three toes, fourteen inches", { sunAz: 130, sunEl: 40 }],
  [350, "day", "beach", "two miles, and vanished", { sunAz: 130, sunEl: 40 }],
  [440, "day", "beach", "they came back", { sunAz: 130, sunEl: 40 }],
  [508, "day", "beach", "the crowd", { sunAz: 130, sunEl: 40 }],
  [577, "day", "bay", "student pilots", { sunAz: 130, sunEl: 40 }],
  [627, "day", "bay", "swimming by the bridge", { sunAz: 130, sunEl: 40 }],
  [674, "day", "beach", "an expert", { sunAz: 130, sunEl: 40 }],
  [715, "lamp", "rooms", "radio star"],
  [808, "day", "beach", "he measured the toes", { sunAz: 130, sunEl: 40 }],
  [852, "day", "river", "he flew over a river", { sunAz: 130, sunEl: 40 }],
  [888, "day", "river", "through the binoculars", { sunAz: 130, sunEl: 40 }],
  [930, "lamp", "rooms", "his verdict"],
  [978, "lamp", "rooms", "fifteen feet tall"],
  [1040, "day", "beach", "in Florida", { sunAz: 130, sunEl: 40 }],
  [1078, "lamp", "rooms", "it got away with it"],
  [1167, "lamp", "rooms", "1988: Tony Signorini"],
  [1266, "lamp", "rooms", "his old shoes"],
  [1335, "lamp", "rooms", "sneakers on iron feet"],
  [1440, "lamp", "rooms", "his boss, Al"],
  [1494, "lamp", "rooms", "dinosaur tracks"],
  [1566, "lamp", "rooms", "Al looked at Tony"],
  [1603, "lamp", "rooms", "Tony looked at Al"],
  [1645, "night", "beach", "they rowed out"],
  [1692, "night", "beach", "lacing up the monster"],
  [1740, "night", "beach", "into the shallows"],
  [1785, "night", "beach", "on one leg"],
  [1858, "night", "beach", "swing, and jump"],
  [1946, "night", "beach", "all the way down the beach"],
  [1987, "night", "beach", "in the dark"],
  [2013, "night", "beach", "a penguin from the ankles down"],
  [2088, "lamp", "rooms", "one thing right"],
  [2160, "golden", "beach", "out of the sea", { sunAz: 38, sunEl: 13 }],
  [2216, "golden", "beach", "two enormous feet", { sunAz: 38, sunEl: 13 }],
  [2266, "golden", "beach", "its name was Tony", { sunAz: 38, sunEl: 13 }],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [4, 7, 9, 11, 12, 13, 14, 16, 18, 19, 20, 23, 27, 35, 36].includes(s.id)).map((s) => s.a);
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
const A = (x: number, y: number, z: number) => at3("beach", x, y, z), B = (x: number, y: number, z: number) => at3("bay", x, y, z), W = (x: number, y: number, z: number) => at3("river", x, y, z);
const R = Rm;
/** Tony's hop along the night beach (shot 32) */
export const hopX = (t: number) => { const u = (t - 64.87) / 0.46, n = Math.floor(u), k = Math.max(0, Math.min(1, ((u - n) - 0.25) / 0.6)); return { x: -3.4 + 1.5 * (n + smooth(k)), y: 0.75 * Math.sin(Math.PI * k), n, k }; };
/** the tracked line of shot 6: the officer's x */
export const patrolX = (t: number) => 1.5 + 2.1 * (Math.min(t, 13.95) - 11.7);
const CAMF: ((f: number) => Shot)[] = [
  go(1, A(0.45, 1.25, 1.5), A(0.2, 1.35, -3), A(0.3, 1.05, 1.9), A(0.35, 1.7, -4), 48, 54, 0.02),
  go(2, A(1.1, 0.7, 2.6), A(0.1, 2.9, -9), A(0.5, 0.8, 1.6), A(0, 3.2, -9), 58, 60, -0.05),
  go(3, A(0.25, 2.1, -0.4), A(0, 0, -2.1), A(0.05, 1.5, -0.9), A(0, 0, -2.0), 46, 44, 0.04),
  go(4, A(-1.8, 4.4, 6.4), A(0.2, 0.2, -7), A(-0.7, 2.6, 4.6), A(0.1, 0.9, -7), 54, 50),
  go(5, A(0.7, 1.55, 0.9), A(0.05, 0.62, -2.6), A(0.2, 1.35, 0.6), A(0, 0.62, -2.6), 50, 48, 0.03),
  (f) => { const x = patrolX(T(f)); return { pos: A(x - 0.9, 1.9, 3.1), look: A(x + 0.1, 1.05, -2.6), fov: 52, roll: sway(f) }; },
  go(7, A(30.6, 1.3, 2.6), A(30, 1.15, -2.6), A(30.25, 1.4, 1.7), A(30, 1.12, -2.6), 50, 47),
  go(8, A(-1.6, 1.7, 3.4), A(0.1, 1.05, -3), A(0.3, 1.55, 2.9), A(0.2, 1.05, -3), 52, 52),
  go(9, B(-0.8, FLY + 1.5, 6.4), B(0.2, FLY + 0.95, 0), B(0.4, FLY + 1.5, 4.7), B(0.16, FLY + 0.95, 0), 50, 48, 0.07),
  go(10, B(-0.8, 1.5, 6.5), B(0, 2.1, -12), B(0.5, 1.6, 5.4), B(0.4, 2.0, -12), 54, 52, -0.03),
  go(11, A(-0.7, 0.55, 2.4), A(0, 1.45, -4), A(0.35, 0.8, 1.6), A(0, 1.45, -4), 50, 50, 0.04),
  go(12, R(0, -1.0, 1.75, 2.2), R(0, -0.18, 1.3, -1.8), R(0, 0.1, 1.5, 1.0), R(0, -0.16, 1.35, -1.8), 46, 44),
  push(13, A(0.15, 1.45, 0.35), A(0, 1.42, -2.0), 0.006, 42, -0.03),
  go(14, W(1.2, FLY + 1.62, 6.2), W(0.25, FLY + 0.85, 0), W(0.4, FLY + 1.55, 4.7), W(0.16, FLY + 0.85, 0), 50, 48, -0.07),
  (f) => { const t = T(f); return { pos: W(2 + 1.2 * (t - 29.6), 11, 7), look: W(0.6 + 0.25 * Math.sin(t * 5), 0.3 + 0.2 * Math.sin(t * 7), -8), fov: 30, roll: 0.03 * Math.sin(t * 6) }; },
  go(16, R(3, -1.0, 1.05, 1.5), R(3, 0, 1.5, -2), R(3, -0.35, 1.2, 1.0), R(3, 0, 1.45, -2), 48, 46, -0.03),
  go(17, R(3, -0.4, 0.7, 1.1), R(3, -0.1, 1.0, -3.5), R(3, 0.0, 1.35, 1.8), R(3, -0.04, 1.62, -3.5), 48, 48),
  push(18, A(-14.9, 1.25, 1.3), A(-15, 1.12, -3), 0.002, 48),
  go(19, R(2, 0.75, 1.6, 2.3), R(2, 0.1, 1.45, -3.9), R(2, 0.35, 1.5, 1.7), R(2, 0.08, 1.45, -3.9), 48, 46),
  go(20, R(1, 2.0, 1.75, 2.7), R(1, 0.1, 1.35, -2), R(1, 0.4, 1.5, 1.05), R(1, 0.07, 1.36, -2), 50, 44),
  go(21, R(1, -0.6, 1.65, 1.8), R(1, 0, 1.15, -2), R(1, -0.1, 1.55, 1.5), R(1, 0, 1.15, -2), 50, 48, 0.02),
  go(22, R(1, 0.7, 1.75, 0.8), R(1, 0.02, 1.14, -1.6), R(1, 0.1, 1.6, 0.6), R(1, 0, 1.14, -1.6), 46, 44, -0.04),
  go(23, R(1, -1.3, 1.6, 2.2), R(1, 0, 1.2, -2.2), R(1, -0.5, 1.45, 1.6), R(1, 0, 1.2, -2.2), 48, 46),
  push(24, R(1, 0.03, 1.42, 0.34), R(1, 0, 1.2, -0.95), 0.0011, 46, 0.05),
  push(25, R(1, 0.12, 1.5, 0.1), R(1, 0, 1.5, -2.2), 0.007, 42, 0.03),
  push(26, R(1, -0.12, 1.52, 0.1), R(1, 0, 1.52, -2.2), 0.007, 42, -0.03),
  go(27, A(-1.4, 1.2, -9.5), A(0.4, 2.2, -19), A(-0.4, 1.1, -10.2), A(0.3, 2.0, -19), 50, 48),
  go(28, A(1.0, 1.1, -12.6), A(0, 0.72, -16), A(0.55, 1.0, -13.1), A(0.02, 0.72, -16), 48, 44),
  go(29, A(-0.9, 0.55, -6.6), A(0, 0.7, -11.5), A(-0.3, 0.6, -7.2), A(0, 0.8, -11.5), 50, 48, 0.03),
  go(30, A(0.9, 0.35, -1.1), A(0.05, 0.6, -4.6), A(0.5, 0.95, 0.2), A(0.0, 1.12, -4.6), 46, 48, -0.02),
  (f) => { const t = T(f), u = smooth((t - 64.0) / 0.5); return { pos: A(-0.5 + 1.9 * u, 0.95 + 0.25 * u, 0.5), look: A(0.1 + 2.0 * u, 1.15 + 0.15 * u, -4.6), fov: 52, roll: sway(f) }; },
  (f) => { const h = hopX(T(f)); void h; const u = (f - at(32)) / len(32); return { pos: A(lerp(-3.4, -0.3, u), 2.4, 3.2), look: A(lerp(-2.7, 0.5, u), 1.75, -5), fov: 54, roll: sway(f) }; },
  push(33, A(0, 1.4, -1.0), A(0, 1.45, -4.6), 0.004, 40),
  (f) => { const u = glide((T(f) - 67.75) / 0.95); return { pos: A(lerp(0.15, 0.45, u), lerp(1.55, 0.75, u), lerp(-1.9, -2.2, u)), look: A(0, lerp(1.5, 0.28, u), -4.6), fov: lerp(44, 46, u), roll: sway(f) }; },
  go(35, R(0, 0.9, 1.6, 1.4), R(0, 0.05, 1.3, -1.8), R(0, 0.35, 1.5, 0.85), R(0, 0.02, 1.35, -1.8), 46, 44, 0.02),
  go(36, A(0.5, 0.5, -4.2), A(0, -0.15, -9.3), A(0.3, 0.5, -3.9), A(0, 0.08, -7.7), 22, 23, 0.03),
  go(37, A(-0.5, 0.75, -4.0), A(0, -0.75, -8), A(-0.35, 0.4, -3.7), A(0, 1.3, -8), 50, 52, -0.03),
  (f) => { const u = glide((T(f) - 76.9) / 1.6); return { pos: lerp3(A(0.25, 0.95, -1.6), A(0.15, 1.15, 1.2), u), look: lerp3(A(0, 1.42, -5), A(0.55, 1.95, -6), u), fov: lerp(46, 54, u), roll: sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[1.75, 0.8], [2.35, 1.2], [2.95, 1.2], [T_IRON - 0.02, 1.2], [T_THIRTY + 0.1, 0.8], [T_JUMP + 0.5, 1.3], [T_TWOF + 0.1, 0.7]];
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
const CINF = [2, 1, 3, 1.2, 3, 2, 3, 2, 2, 1.5, 3, 4, 4, 2, 1, 4, 2, 3, 3, 4, 3, 4, 3, 3, 5, 5, 1.5, 3, 2.5, 3, 2, 1, 4, 3.5, 4, 3, 2.5, 3];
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
