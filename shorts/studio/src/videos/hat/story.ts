// "The Hat That Started a Riot" (New York, 1922): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/hat/voice/captions.json, voice 70.3 s).
export const FPS = 30;
export const TOTAL = 2190; // 73 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "ave" | "row" | "mill" | "dock" | "bridge" | "snow" | "rooms";
export const ORIGIN: Record<Set, V3> = { ave: [0, 0, 0], row: [2000, 0, 0], mill: [4000, 0, 0], dock: [6000, 0, 0], bridge: [8000, 0, 0], snow: [10000, 0, 0], rooms: [6000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the hat shop, 1 the exchange, 2 the police station, 3 the court */
export const ROOM_X = [0, 60, 120, 180];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);

// ---------------- word times (voice/captions.json) ----------------
export const T_DID = 3.73, T_FELT = 9.36, T_KNOCK = 13.05, T_STOMP = 14.12, T_BROK = 16.24, T_SMASH = 22.95, T_SWUNG = 30.97, T_STOP = 32.94, T_SPIKE = 38.95, T_WENT = 42.67, T_BOLD = 44.35, T_CALL = 49.71, T_SPANK = 51.27, T_NAME = 56.38, T_MAG = 57.17, T_RULED = 59.08, T_PICK = 69.33;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; what: string };
const DAY = { sunAz: 145, sunEl: 48 }, GOLD = { sunAz: 150, sunEl: 26 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "ave", "hook: the wrong hat, and the mob after it", DAY],
  [97, "day", "ave", "so it did", DAY],
  [134, "day", "ave", "straw hats all summer", DAY],
  [206, "day", "rooms", "but there was a rule"],
  [250, "day", "rooms", "you switched to felt"],
  [321, "day", "row", "it was not a law", DAY],
  [357, "day", "row", "boys knock your hat off", DAY],
  [414, "day", "row", "and stomp on it", DAY],
  [461, "day", "rooms", "even stockbrokers"],
  [523, "day", "rooms", "for fun"],
  [556, "golden", "row", "one gang got tired of waiting", GOLD],
  [621, "golden", "row", "two days early", GOLD],
  [669, "golden", "mill", "the factory workers", GOLD],
  [768, "golden", "mill", "that went well", GOLD],
  [793, "golden", "dock", "so next, the dock workers", GOLD],
  [862, "golden", "dock", "that did not go well", GOLD],
  [913, "golden", "dock", "the dockers swung back", GOLD],
  [956, "golden", "bridge", "the brawl grew", GOLD],
  [1002, "golden", "bridge", "it stopped the bridge", GOLD],
  [1064, "night", "ave", "the next night"],
  [1112, "night", "ave", "gangs roamed the streets"],
  [1152, "night", "ave", "spikes on the end"],
  [1211, "night", "ave", "hats rolled everywhere"],
  [1267, "night", "row", "off-duty policemen"],
  [1329, "night", "row", "bold choice"],
  [1371, "lamp", "rooms", "at one station"],
  [1412, "lamp", "rooms", "seven of the boys"],
  [1470, "lamp", "rooms", "the lieutenant called"],
  [1527, "lamp", "rooms", "right there"],
  [1617, "day", "rooms", "the older ones went to court"],
  [1669, "day", "rooms", "and the judge"],
  [1712, "day", "rooms", "Magistrate Hatting"],
  [1762, "day", "rooms", "Hatting ruled"],
  [1820, "day", "snow", "a January snowstorm", { ...DAY, storm: 0.55 }],
  [1913, "golden", "ave", "eight days", GOLD],
  [1963, "day", "rooms", "one date on the calendar"],
  [2027, "golden", "ave", "who picked it", GOLD],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 4, 6, 9, 11, 13, 15, 18, 20, 24, 26, 30, 34, 35, 36, 37].includes(s.id)).map((s) => s.a);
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
const A = S3("ave"), W = S3("row"), M = S3("mill"), D = S3("dock"), B = S3("bridge"), N = S3("snow");
/** the hunted man in the hook runs at the lens; the camera backs off before him */
export const RUNZ = (t: number) => -2.4 + 1.25 * t;
const CAMF: ((f: number) => Shot)[] = [
  (f) => { const t = f / FPS, z = RUNZ(t), u = glide(t / 3.2); return { pos: A(lerp(0.9, -0.5, u), lerp(0.95, 1.25, u), z + lerp(3.5, 2.75, u)), look: A(lerp(0.15, 0.1, u), lerp(1.45, 1.3, u), z), fov: 52, roll: 0.04 * Math.sin(t * 2.4) }; },
  go(2, A(0.75, 0.9, 4.2), A(0.05, 0.45, 1.6), A(0.2, 0.55, 3.7), A(0.02, 0.38, 1.6), 46, 43, -0.03),
  go(3, A(2.4, 5.6, 11.5), A(0, 1.2, -6), A(0.2, 2.3, 8.2), A(0, 1.45, -4), 52, 48),
  go(4, Rm(0, -0.7, 1.75, 1.0), Rm(0, 0.35, 1.85, -3.4), Rm(0, 0.2, 1.95, -0.9), Rm(0, 0.62, 2.05, -3.4), 46, 40, 0.02),
  go(5, Rm(0, -1.3, 1.65, 2.6), Rm(0, -0.18, 1.3, -0.9), Rm(0, -0.5, 1.55, 2.4), Rm(0, -0.13, 1.35, -0.9), 50, 48),
  go(6, W(23.2, 1.35, 5.3), W(24.1, 1.35, 1.9), W(23.7, 1.45, 4.5), W(24.1, 1.38, 1.9), 44, 42, 0.02),
  go(7, W(21.4, 1.0, 6.8), W(23.0, 1.2, 2.0), W(25.2, 1.15, 5.8), W(24.35, 1.25, 2.0), 50, 47, 0.02),
  go(8, W(24.7, 0.35, 5.6), W(24.1, 0.95, 2.0), W(24.1, 0.5, 5.0), W(24.0, 0.95, 2.0), 54, 52, -0.04),
  go(9, Rm(1, -1.9, 1.9, 4.4), Rm(1, -0.2, 1.35, -1.2), Rm(1, 0.3, 1.7, 3.0), Rm(1, 0.05, 1.35, -1.2), 54, 48),
  push(10, Rm(1, 0.55, 1.5, 1.5), Rm(1, 0.1, 1.32, -0.9), 0.006, 46),
  go(11, W(18.4, 0.9, 7.2), W(16.4, 1.25, 1.6), W(16.0, 1.05, 5.4), W(16.1, 1.3, 1.6), 50, 46, 0.02),
  go(12, W(-0.5, 1.5, 5.2), W(-1.2, 1.15, 0.2), W(-1.1, 1.5, 4.7), W(-1.3, 1.1, 0.2), 44, 42),
  go(13, M(-1.8, 3.4, 13.4), M(0, 2.3, 0), M(0.5, 1.5, 9.0), M(0, 1.15, 2), 54, 50, 0.02),
  push(14, M(-0.2, 1.0, 6.6), M(0.16, 1.32, 3.6), 0.005, 50, -0.03),
  go(15, D(-2.6, 0.75, 8.6), D(0.4, 2.0, -3), D(-1.0, 0.9, 6.8), D(0.4, 1.8, -3), 56, 54, -0.03),
  go(16, D(0.6, 0.72, 5.3), D(0.35, 1.45, 0.4), D(0.45, 0.85, 4.7), D(0.33, 1.45, 0.4), 52, 53, 0.03),
  go(17, D(-1.2, 1.2, 6.6), D(0, 1.2, 0.6), D(0.9, 1.3, 5.6), D(0.1, 1.35, 0.6), 52, 50, -0.04),
  go(18, B(2.2, 1.0, 9.5), B(0, 1.9, -8), B(0.9, 1.4, 11.0), B(0, 2.2, -8), 54, 56, 0.03),
  go(19, B(1.0, 2.6, 13.0), B(0, 2.4, -14), B(-0.6, 9.5, 21.0), B(0, 4.6, -30), 54, 56),
  go(20, A(-1.4, 5.8, 12.5), A(0, 1.6, -6), A(0.2, 2.0, 9.4), A(0, 1.7, -8), 54, 52),
  (f) => { const u = (f - at(21)) / len(21), z = -5 + 2.4 * u; return { pos: A(lerp(-0.9, 0.4, u), 0.62, z + 3.7), look: A(0.05, 1.12, z), fov: 54, roll: -0.03 + sway(f) }; },
  go(22, A(-0.35, 1.0, 4.0), A(0.12, 1.25, 1.2), A(0.1, 1.3, 3.45), A(0.3, 1.52, 1.2), 48, 43, 0.04),
  go(23, A(-0.6, 0.42, 5.6), A(0.1, 0.95, -3), A(0.4, 0.5, 4.6), A(0, 0.9, -3), 54, 54, 0.02),
  go(24, W(22.2, 1.35, 6.4), W(24.1, 1.25, 2.0), W(23.6, 1.4, 5.4), W(24.25, 1.3, 2.0), 48, 46),
  go(25, W(24.1, 1.1, 5.5), W(24.2, 1.25, 1.9), W(24.4, 1.2, 5.1), W(24.34, 1.28, 1.9), 46, 45, -0.03),
  go(26, Rm(2, 1.4, 1.5, 4.8), Rm(2, -0.1, 1.45, -1.6), Rm(2, 0.6, 1.55, 3.9), Rm(2, -0.1, 1.5, -1.6), 54, 50),
  go(27, Rm(2, -1.75, 1.25, 1.75), Rm(2, -1.7, 1.02, -0.9), Rm(2, 1.75, 1.25, 1.75), Rm(2, 1.7, 1.02, -0.9), 50, 50),
  go(28, Rm(2, -0.9, 1.85, 1.35), Rm(2, 0.0, 1.62, -1.9), Rm(2, -0.35, 1.95, 0.55), Rm(2, 0.02, 1.98, -1.9), 46, 43, 0.02),
  go(29, Rm(2, 1.0, 1.35, 4.1), Rm(2, 1.9, 1.4, -1.6), Rm(2, 1.55, 1.35, 3.4), Rm(2, 1.72, 1.4, -1.6), 52, 51, -0.02),
  go(30, Rm(3, -0.8, 1.5, 5.2), Rm(3, 0, 1.75, -2.4), Rm(3, 0.3, 1.6, 4.0), Rm(3, 0, 1.8, -2.4), 54, 52),
  go(31, Rm(3, 0.7, 2.15, 1.1), Rm(3, 0.02, 2.3, -2.85), Rm(3, 0.25, 2.2, 0.65), Rm(3, 0.02, 2.32, -2.85), 44, 42, 0.02),
  go(32, Rm(3, -0.35, 1.9, 1.0), Rm(3, 0, 2.18, -2.6), Rm(3, -0.05, 2.0, 0.45), Rm(3, 0, 2.2, -2.6), 42, 41),
  go(33, Rm(3, -0.8, 1.5, 1.7), Rm(3, 0.12, 2.15, -2.85), Rm(3, -0.4, 1.75, 1.0), Rm(3, 0.15, 2.22, -2.85), 47, 45, -0.03),
  go(34, N(-0.7, 1.35, 4.6), N(0.05, 1.3, 0.8), N(0.5, 1.7, 7.8), N(0, 1.55, 0.8), 46, 50),
  go(35, A(1.6, 1.1, 8.4), A(0, 1.2, -2), A(-0.3, 5.8, 12.0), A(0, 0.8, -4), 52, 52),
  go(36, Rm(0, 0.35, 2.0, -0.9), Rm(0, 0.62, 2.08, -3.4), Rm(0, 0.62, 2.06, -2.35), Rm(0, 0.86, 2.0, -3.4), 40, 34, 0.02),
  go(37, A(0.6, 1.15, 5.7), A(0.05, 1.2, 2.2), A(-0.2, 1.9, 9.4), A(0, 1.6, 2.2), 46, 50),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_DID, 1.5], [T_KNOCK, 1.0], [T_STOMP, 1.2], [14.55, 0.7], [T_BROK, 0.8], [T_SMASH, 0.8], [23.7, 0.6], [T_SWUNG, 1.4], [31.35, 1.0], [T_STOP, 0.8], [T_WENT, 0.8], [T_SPANK, 1.0], [51.75, 1.0], [52.3, 0.9], [T_RULED, 1.2], [T_PICK + 0.9, 0.6]];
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
const CINF = [1.6, 2.4, 1.2, 2.2, 2.0, 2.2, 1.8, 1.8, 1.6, 2.6, 1.8, 2.0, 1.2, 2.4, 1.2, 2.2, 1.8, 1.4, 1.0, 1.0, 1.8, 2.6, 1.6, 1.8, 2.4, 1.6, 2.0, 2.4, 1.6, 1.4, 2.4, 2.2, 2.2, 1.6, 1.2, 2.4, 1.6];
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
