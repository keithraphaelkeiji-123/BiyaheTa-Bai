// "The Bus Driver Who Kept Going" (William Cimillo, 1947): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/busman/voice/captions.json, voice 90.9 s).
export const FPS = 30;
export const TOTAL = 2776; // 92.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "rooms" | "street" | "yard" | "bridge" | "road" | "dc" | "florida";
export const ORIGIN: Record<Set, V3> = { rooms: [0, 0, 0], street: [6000, 0, 0], yard: [12000, 0, 0], bridge: [18000, 0, 0], road: [24000, 0, 0], dc: [30000, 0, 0], florida: [36000, 0, 0] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 inside the bus, 1 the telegraph office, 2 the bus company, 3 the court, 4 the diner */
export const ROOM_X = [0, 60, 120, 180, 240];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);

// ---------------- word times (voice/captions.json) ----------------

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "street", "hook: the bus storms at us", { sunAz: 168, sunEl: 56 }],
  [136, "day", "florida", "and drove the bus to Florida"],
  [195, "day", "rooms", "his name"],
  [249, "day", "street", "seventeen years", { sunAz: 168, sunEl: 56 }],
  [326, "day", "street", "same stops", { sunAz: 168, sunEl: 56 }],
  [364, "day", "rooms", "nickels, dimes, transfers"],
  [430, "day", "yard", "out of the garage"],
  [507, "day", "yard", "the other way"],
  [561, "day", "bridge", "the bridge"],
  [602, "day", "rooms", "breakfast"],
  [657, "day", "road", "kept on going"],
  [721, "day", "dc", "near the White House"],
  [818, "day", "dc", "a policeman asked"],
  [889, "day", "dc", "union officials"],
  [976, "day", "dc", "in there, on business"],
  [1034, "day", "road", "a hitchhiking sailor"],
  [1085, "day", "rooms", "the sailor rides along"],
  [1124, "day", "rooms", "1300 miles"],
  [1164, "golden", "florida", "Hollywood"],
  [1224, "golden", "florida", "Hollywood, Florida"],
  [1261, "day", "florida", "broke"],
  [1295, "day", "rooms", "a telegram"],
  [1357, "day", "rooms", "send fifty dollars"],
  [1418, "golden", "florida", "two detectives"],
  [1473, "golden", "florida", "and a mechanic"],
  [1543, "day", "rooms", "could not handle it"],
  [1634, "day", "road", "the way back"],
  [1690, "day", "rooms", "the man who took it"],
  [1744, "day", "rooms", "grand larceny"],
  [1808, "day", "street", "a hero", { sunAz: 168, sunEl: 56 }],
  [1870, "day", "yard", "money for his lawyers"],
  [1955, "day", "rooms", "his job back"],
  [2012, "day", "rooms", "the charge was dropped"],
  [2065, "day", "street", "people lined up", { sunAz: 168, sunEl: 56 }],
  [2171, "day", "street", "autographs", { sunAz: 168, sunEl: 56 }],
  [2236, "day", "rooms", "an award"],
  [2331, "day", "rooms", "for safe driving"],
  [2378, "golden", "street", "sixteen more years", { sunAz: 160, sunEl: 40 }],
  [2443, "day", "rooms", "no detours"],
  [2482, "day", "street", "a reporter", { sunAz: 168, sunEl: 56 }],
  [2590, "day", "street", "you tell somebody a joke", { sunAz: 168, sunEl: 56 }],
  [2652, "golden", "street", "not always so funny", { sunAz: 160, sunEl: 40 }],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 132, sunEl: 50, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [2, 3, 5, 7, 9, 10, 11, 12, 16, 18, 19, 22, 23, 24, 26, 29, 30, 34, 36, 38, 40].includes(s.id)).map((s) => s.a);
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
/** where the bus is, shot by shot (cameras ride along with it) */
export const hookZ = (t: number) => t < 2.2 ? -33 + 5.4 * t : -33 + 13.5 * (t - 2.2);
export const roadX = (id: number, t: number) => id === 11 ? 14 - 10 * (t - 21.9) : id === 27 ? -16 + 10 * (t - 54.4) : id === 2 ? 9 - 6.5 * (t - 4.5) : 0;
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
const Sr = (x: number, y: number, z: number) => at3("street", x, y, z), Yd = (x: number, y: number, z: number) => at3("yard", x, y, z), Br = (x: number, y: number, z: number) => at3("bridge", x, y, z), Rd = (x: number, y: number, z: number) => at3("road", x, y, z), Dc = (x: number, y: number, z: number) => at3("dc", x, y, z), Fl = (x: number, y: number, z: number) => at3("florida", x, y, z);
const CAMF: ((f: number) => Shot)[] = [
  (f) => { const t = f / FPS, z = hookZ(t), u = glide(t / 2.2); if (t < 2.2) return { pos: Sr(lerp(0.2, -1.7, u), lerp(1.15, 1.8, u), z + lerp(11.2, 8.0, u)), look: Sr(lerp(-1.4, -1.3, u), lerp(1.95, 1.85, u), z + 4.2), fov: 50, roll: lerp(-0.06, 0.03, u) };
    const v = clamp01((t - 2.2) / 2.3), p = glide((t - 3.45) / 0.55); return { pos: Sr(lerp(-3.5, -3.95, v), 1.5, lerp(0.7, 0.2, v)), look: Sr(lerp(-3.75, -3.95, v) - 0.2 * p, 1.5, -5.5), fov: 52, roll: lerp(0.03, -0.05, p) }; },
  (f) => { const t = f / FPS, x = roadX(2, t), u = glide((t - 4.5) / 2); return { pos: Fl(x - lerp(5.2, 3.0, u), lerp(1.1, 1.5, u), lerp(3.4, 4.6, u)), look: Fl(x - lerp(2.8, 2.2, u), 2.1, -5), fov: 50, roll: lerp(0.05, -0.02, u) }; },
  go(3, Rm(0, -0.35, 1.3, 1.65), Rm(0, 0.02, 0.98, -0.3), Rm(0, -0.05, 1.22, 1.05), Rm(0, 0.02, 0.98, -0.3), 50, 48, 0.02),
  go(4, Sr(3.4, 6.2, 6), Sr(-2.2, 1.0, -8), Sr(1.4, 2.6, 4.6), Sr(-2.6, 1.4, -6), 50, 48, -0.02),
  go(5, Sr(-3.2, 1.5, 0.3), Sr(-4.6, 1.35, -6), Sr(-3.4, 1.45, -0.7), Sr(-4.6, 1.3, -6), 50, 48, 0.02),
  go(6, Rm(0, -0.55, 1.5, 1.7), Rm(0, -0.26, 0.92, -0.2), Rm(0, -0.4, 1.4, 1.5), Rm(0, -0.24, 0.95, -0.2), 50, 48, -0.03),
  go(7, Yd(-1.6, 1.0, 6.5), Yd(0.2, 2.6, -10), Yd(-0.3, 1.5, 5.4), Yd(0.0, 2.2, -8), 52, 51, 0.02),
  go(8, Yd(-0.6, 1.7, 5.8), Yd(-0.6, 1.8, -4), Yd(-2.8, 1.6, 4.4), Yd(-3.4, 1.75, -4), 48, 46, -0.03),
  go(9, Br(3.6, 2.0, 6), Br(-1.4, 4.4, -14), Br(2.6, 4.2, 7), Br(-1.4, 4.4, -14), 54, 54, 0.03),
  go(10, Rm(4, 0.5, 1.75, 1.0), Rm(4, 0.05, 1.42, -2.0), Rm(4, 0.05, 1.65, 0.45), Rm(4, 0.0, 1.42, -2.0), 50, 48, -0.02),
  (f) => { const t = f / FPS, x = roadX(11, t), u = glide((t - 21.9) / 2.1); return { pos: Rd(x + lerp(-8.6, -1.0, u), lerp(0.9, 2.6, u), lerp(1.6, 6.5, u)), look: Rd(x + lerp(-3.6, -1.6, u), lerp(1.7, 1.6, u), -5), fov: lerp(48, 52, u), roll: lerp(-0.05, 0.02, u) }; },
  go(12, Dc(-2.8, 1.6, 12), Dc(-0.2, 4.4, -20), Dc(-1.2, 1.8, 10), Dc(0.8, 4.0, -20), 52, 50, 0.01),
  go(13, Dc(-0.9, 1.7, 3.1), Dc(-0.3, 1.72, -1.4), Dc(-0.6, 1.65, 2.3), Dc(-0.35, 1.72, -1.4), 50, 48, -0.02),
  go(14, Dc(-0.5, 1.6, 2.15), Dc(-0.2, 1.7, -1.5), Dc(-0.3, 1.62, 1.8), Dc(-0.22, 1.72, -1.5), 48, 46, 0.03),
  go(15, Dc(0.3, 1.5, 4.4), Dc(-0.95, 2.3, -6), Dc(-0.2, 1.55, 3.6), Dc(-1.0, 2.25, -6), 50, 48, -0.02),
  go(16, Rd(-3.4, 1.0, 4.6), Rd(-1.2, 1.7, -4), Rd(-1.9, 1.3, 4.2), Rd(-0.6, 1.6, -4), 52, 50, 0.03),
  go(17, Rm(0, 0.15, 1.35, 1.9), Rm(0, -0.42, 1.0, -0.6), Rm(0, -0.1, 1.28, 1.7), Rm(0, -0.42, 1.0, -0.6), 52, 50, -0.03),
  go(18, Rm(2, 0.5, 2.9, 2.5), Rm(2, 0.12, 2.5, -3.0), Rm(2, 0.1, 2.3, 2.1), Rm(2, 0.12, 2.35, -3.0), 52, 51, 0.03),
  go(19, Fl(2.4, 0.9, 7.0), Fl(0.5, 3.1, -4), Fl(0.9, 1.3, 6.2), Fl(0.25, 2.7, -4), 52, 50, -0.04),
  go(20, Fl(0.5, 1.2, 5.2), Fl(0.05, 2.7, -3.4), Fl(0.0, 1.5, 4.7), Fl(0.0, 2.55, -3.4), 52, 51, 0.02),
  go(21, Fl(-0.6, 1.4, 1.3), Fl(0.0, 1.22, -2), Fl(-0.1, 1.4, 0.75), Fl(0.02, 1.24, -2), 50, 48, -0.02),
  go(22, Rm(1, -0.8, 1.65, 1.7), Rm(1, 0.06, 1.35, -2.0), Rm(1, -0.1, 1.5, 1.35), Rm(1, 0.1, 1.33, -2.0), 50, 49, 0.02),
  go(23, Rm(2, 0.4, 1.45, 1.5), Rm(2, 0.02, 1.2, -1.9), Rm(2, 0.05, 1.4, 0.45), Rm(2, 0.0, 1.16, -1.9), 50, 47, -0.03),
  go(24, Fl(0.5, 0.7, 2.4), Fl(0.0, 1.35, -2.2), Fl(0.1, 0.95, 1.9), Fl(0.0, 1.35, -2.2), 52, 50, 0.04),
  go(25, Fl(-0.9, 1.0, 2.8), Fl(-0.05, 1.5, -2.4), Fl(-0.3, 1.35, 2.1), Fl(-0.02, 1.38, -2.4), 50, 48, -0.02),
  go(26, Rm(0, 0.3, 1.25, 1.75), Rm(0, -0.12, 0.98, -0.4), Rm(0, 0.0, 1.2, 1.4), Rm(0, -0.1, 1.0, -0.4), 54, 52, 0.06),
  (f) => { const t = f / FPS, x = roadX(27, t), u = glide((t - 54.4) / 2); return { pos: Rd(x + lerp(11.6, 10.4, u), lerp(1.2, 1.9, u), lerp(-0.4, 0.6, u)), look: Rd(x + 3.4, lerp(1.8, 1.7, u), -2.7), fov: 50, roll: lerp(0.04, -0.02, u) }; },
  go(28, Rm(0, 0.1, 1.38, 1.9), Rm(0, -0.42, 0.98, -0.5), Rm(0, -0.2, 1.28, 1.7), Rm(0, -0.42, 1.0, -0.5), 52, 50, -0.02),
  go(29, Rm(3, 0.7, 1.1, 1.9), Rm(3, 0.0, 1.6, -2.6), Rm(3, 0.1, 1.3, 1.3), Rm(3, 0.0, 1.42, -2.6), 54, 53, 0.03),
  go(30, Sr(-1.6, 0.9, 4.6), Sr(0.1, 2.1, -5), Sr(0.2, 1.4, 3.0), Sr(0.0, 2.0, -5), 52, 50, -0.03),
  go(31, Yd(-0.9, 1.8, 1.7), Yd(0.0, 1.25, -3), Yd(0.0, 1.55, 0.7), Yd(0.0, 1.25, -3), 52, 50, 0.02),
  go(32, Rm(2, 0.5, 1.5, 1.6), Rm(2, 0.02, 1.2, -1.9), Rm(2, 0.08, 1.42, 1.2), Rm(2, 0.02, 1.22, -1.9), 50, 49, -0.02),
  go(33, Rm(3, -0.6, 1.5, 1.3), Rm(3, 0.0, 1.45, -2.6), Rm(3, 0.0, 1.45, 1.1), Rm(3, 0.0, 1.42, -2.6), 53, 52, 0.04),
  go(34, Sr(-2.4, 3.6, 4.6), Sr(-4.8, 1.0, -6), Sr(-3.3, 1.55, 2.0), Sr(-5.0, 1.35, -6), 50, 50, 0.02),
  go(35, Sr(0.5, 1.7, 1.4), Sr(-0.05, 1.0, -3), Sr(0.05, 1.35, 1.0), Sr(0.0, 1.1, -3), 52, 50, -0.03),
  go(36, Rm(2, -0.6, 1.55, 2.2), Rm(2, 0.02, 1.25, -1.9), Rm(2, 0.0, 1.45, 1.4), Rm(2, 0.02, 1.22, -1.9), 50, 49, 0.02),
  go(37, Rm(2, 0.25, 1.3, 0.5), Rm(2, 0.0, 0.98, -1.9), Rm(2, 0.02, 1.25, 0.15), Rm(2, 0.0, 0.98, -1.9), 48, 47, -0.03),
  go(38, Sr(1.4, 0.8, 5.0), Sr(-1.5, 2.0, -9), Sr(1.6, 1.5, 6.0), Sr(-1.6, 1.8, -7), 50, 48, 0.03),
  go(39, Rm(0, -0.8, 1.32, 1.75), Rm(0, 0.18, 1.0, -0.3), Rm(0, -0.68, 1.26, 1.65), Rm(0, 0.17, 1.0, -0.3), 52, 51, -0.02),
  go(40, Sr(0.8, 1.6, 1.3), Sr(0.0, 1.3, -2.4), Sr(0.1, 1.45, 0.95), Sr(0.0, 1.28, -2.4), 50, 48, 0.02),
  go(41, Sr(-0.3, 1.5, 0.5), Sr(-0.4, 1.3, -2.2), Sr(-0.4, 1.42, -0.1), Sr(-0.42, 1.33, -2.2), 48, 45, -0.02),
  (f) => { const u = glide((f - 2652) / 70), v = (f - 2652) / 124; return { pos: lerp3(Sr(-0.9, 1.7, 1.6), Sr(-1.0, 1.6, 3.0 + 0.4 * v), u), look: lerp3(Sr(-1.15, 1.9, -3), Sr(-1.25, 1.85, -3), u), fov: lerp(46, 50, u), roll: lerp(0.04, 0, u) + sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[1.0, 0.7], [2.4, 0.6], [4.75, 0.9], [11.0, 0.5], [15.6, 0.6], [17.25, 1.1], [26.0, 0.7], [36.2, 0.9], [40.95, 1.8], [45.3, 0.8], [47.75, 1.3], [49.2, 0.8], [52.0, 1.4], [52.7, 1.6], [53.3, 1.8], [53.9, 1.5], [58.3, 1.0], [59.3, 1.6], [66.5, 0.6], [67.65, 1.2], [77.0, 0.6]];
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
const CINF = [0.8, 0.8, 1.8, 0.8, 1.4, 1.8, 0.8, 1.0, 0.7, 1.6, 0.8, 0.7, 1.4, 1.8, 1.0, 0.9, 1.6, 1.2, 0.8, 1.2, 1.8, 1.4, 1.8, 1.4, 1.4, 1.4, 0.8, 1.4, 1.2, 1.0, 1.4, 1.6, 1.4, 0.9, 1.4, 1.5, 2.0, 0.8, 1.8, 1.6, 2.0, 1.0];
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
