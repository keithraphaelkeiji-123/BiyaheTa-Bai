// "The Eggnog Riot" (West Point, Christmas 1826): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/eggnog/voice/captions.json, voice 74.0 s).
export const FPS = 30;
export const TOTAL = 2316; // 77.2 s (voice 74.0 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "yard" | "field" | "capitol" | "rooms";
export const ORIGIN: Record<Set, V3> = { yard: [0, 0, 0], field: [4000, 0, 0], capitol: [0, 0, 4000], rooms: [0, 0, -4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the party room, 1 Hitchcock's bedroom, 2 the corridor, 3 the stair hall, 4 the court, 5 the general's tent */
export const ROOM_X = [-75, -45, -15, 15, 45, 75];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the barracks front: its wall plane, window columns and rows */
export const BZ = -14, WX = [-17.5, -14, -10.5, -7, -3.5, 3.5, 7, 10.5, 14, 17.5], WY = [2.2, 5.6, 9.0, 12.4];

// ---------------- word times (voice/captions.json) ----------------
export const T_WAR = 4.41, T_BAN = 7.47, T_EVEN = 8.78, T_JUGS = 11.29, T_HID = 11.97, T_MID = 14.28, T_FOUR = 15.15, T_SING = 16.37, T_WOKE = 16.69, T_JEFF = 21.68, T_BURST = 21.9, T_PUT = 24.04, T_OLD = 25.44, T_ALR = 26.81, T_ORD = 28.95, T_BED = 29.91, T_BED2 = 31.09, T_OTH = 31.79;
export const T_SENT = 33.62, T_COM = 35.34, T_BOMB = 38.0, T_ART = 39.54, T_GRAB = 41.37, T_FROM = 42.96, T_SMASH = 44.66, T_RIP = 46.04, T_FORCE = 48.76, T_SHOT = 50.36, T_MISS = 51.4, T_DRUM = 53.06, T_OUT = 53.83, T_NINE = 56.93, T_ELEV = 58.98, T_NOT = 60.56, T_34 = 63.7, T_NAME = 67.05, T_DAVIS = 67.76, T_HITCH = 71.19, T_GEN = 72.42, T_SIDE = 73.14;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "lamp", "rooms", "hook: the corridor charge"],
  [62, "lamp", "rooms", "a future officer, with an eggnog moustache"],
  [119, "night", "yard", "the barracks at war"],
  [174, "day", "yard", "the superintendent nails up the ban", { sunAz: 140, sunEl: 38 }],
  [262, "day", "yard", "not even at Christmas", { sunAz: 130, sunEl: 40 }],
  [301, "night", "yard", "jugs through the snow"],
  [358, "lamp", "rooms", "into the chest"],
  [404, "lamp", "rooms", "waiting for midnight"],
  [452, "lamp", "rooms", "the party"],
  [487, "lamp", "rooms", "Captain Hitchcock wakes"],
  [546, "lamp", "rooms", "up the stairs with a candle"],
  [583, "lamp", "rooms", "a cadet named Jeff"],
  [655, "lamp", "rooms", "he bursts in"],
  [719, "lamp", "rooms", "put away the grog, boys"],
  [802, "lamp", "rooms", "Old Hitch was already in the room"],
  [866, "lamp", "rooms", "off to bed"],
  [908, "lamp", "rooms", "and Jeff went to bed"],
  [952, "lamp", "rooms", "the others did not"],
  [996, "lamp", "rooms", "send for the commandant"],
  [1052, "lamp", "rooms", "the com"],
  [1096, "lamp", "rooms", "they heard bombardiers"],
  [1168, "golden", "field", "the artillery (imagined)", { sunAz: 35, sunEl: 12 }],
  [1229, "lamp", "rooms", "the barricade"],
  [1286, "night", "yard", "from nobody"],
  [1332, "night", "yard", "the windows"],
  [1374, "lamp", "rooms", "the banisters"],
  [1439, "lamp", "rooms", "Hitchcock forces the door"],
  [1492, "lamp", "rooms", "a shot"],
  [1535, "lamp", "rooms", "and missed"],
  [1565, "golden", "yard", "the morning drum", { sunAz: 140, sunEl: 14 }],
  [1612, "golden", "yard", "out they stumbled", { sunAz: 130, sunEl: 16 }],
  [1705, "lamp", "rooms", "court-martialed"],
  [1767, "day", "yard", "eleven thrown out", { sunAz: 135, sunEl: 34 }],
  [1814, "day", "yard", "but not Jeff", { sunAz: 140, sunEl: 38 }],
  [1908, "golden", "capitol", "a much bigger rebellion", { sunAz: 30, sunEl: 11 }],
  [2008, "golden", "capitol", "his full name", { sunAz: 140, sunEl: 20 }],
  [2130, "lamp", "rooms", "Old Hitch, a general"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, s.id === 37 ? 10 : 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 4, 6, 9, 11, 13, 18, 22, 23, 25, 26, 30, 32, 33, 35].includes(s.id)).map((s) => s.a);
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
const Y = (x: number, y: number, z: number) => at3("yard", x, y, z), F = (x: number, y: number, z: number) => at3("field", x, y, z), C = (x: number, y: number, z: number) => at3("capitol", x, y, z);
const R = Rm;
const CAMF: ((f: number) => Shot)[] = [
  go(1, R(2, 0.15, 0.95, 3.5), R(2, 0, 1.55, -2), R(2, 0.1, 1.15, 3.1), R(2, 0, 1.5, -2), 54, 50, 0.03),
  push(2, R(0, 0.25, 1.6, 0.95), R(0, 0.12, 1.36, -1.4), 0.004, 38, -0.02),
  go(3, Y(-3, 2.0, 7.5), Y(0, 5.6, BZ), Y(-1.2, 2.6, 3.0), Y(0, 5.0, BZ), 54, 54, 0.02),
  go(4, Y(2.7, 1.3, -6.9), Y(2.1, 1.75, BZ), Y(2.35, 1.5, -7.9), Y(2.12, 1.78, BZ), 42, 40),
  push(5, Y(2.75, 1.72, -8.6), Y(2.75, 1.7, BZ), 0.004, 42),
  (f) => { const u = (f - at(6)) / len(6); return { pos: Y(-6.2 + 3.4 * u, 0.9, -2.6), look: Y(-5.0 + 3.4 * u, 1.45, -8.4), fov: 44, roll: sway(f) }; },
  push(7, R(0, 0.75, 1.75, 2.6), R(0, 0.1, 1.05, -0.6), 0.006, 42),
  go(8, R(0, -2.75, 2.1, 1.7), R(0, -2.95, 1.35, -3.9), R(0, -2.95, 2.0, 0.8), R(0, -2.95, 1.5, -3.9), 44, 42),
  go(9, R(0, 0.9, 1.6, 4.0), R(0, 0, 1.45, -1.5), R(0, 0.1, 1.7, 3.3), R(0, 0, 1.4, -1.5), 54, 50),
  go(10, R(1, 0.3, 2.2, 1.6), R(1, 0, 1.15, -3.5), R(1, 0.1, 1.85, 0.0), R(1, 0, 1.3, -3.5), 42, 38, 0.02),
  (f) => { const u = (f - at(11)) / len(11), x = -1.9 + 1.95 * u; return { pos: R(3, x + 0.7, 1.0 + 0.9 * u, 1.5), look: R(3, x + 0.12, 1.36 + 1.05 * u, -3), fov: 44, roll: sway(f) }; },
  (f) => { const u = (f - at(12)) / len(12), z = -9 + 6.5 * u; return { pos: R(2, 0.35, 1.45, z + 2.75), look: R(2, 0.05, 1.36, z), fov: 42, roll: 0.03 * Math.sin(f * 0.3) }; },
  go(13, R(0, 1.35, 1.75, 1.7), R(0, 2.6, 1.35, -4), R(0, 1.6, 1.7, 1.0), R(0, 2.75, 1.4, -4), 46, 42),
  push(14, R(0, 2.75, 1.5, -0.7), R(0, 2.85, 1.33, -3.1), 0.004, 36, -0.03),
  (f) => { const u = glide((f - at(15) - 3) / 20); return { pos: lerp3(R(0, 2.62, 1.55, -0.6), R(0, 2.1, 1.6, 0.75), u), look: lerp3(R(0, 2.62, 1.4, -3.1), R(0, 2.2, 1.38, -3.1), u), fov: 38, roll: sway(f) }; },
  push(16, R(0, 1.7, 1.1, 0.5), R(0, 2.26, 1.4, -3.1), 0.003, 42, 0.03),
  go(17, R(0, -3.4, 2.3, -0.4), R(0, -3.7, 1.0, -3.6), R(0, -3.6, 2.0, -1.1), R(0, -3.7, 1.12, -3.6), 42, 38),
  go(18, R(2, -0.1, 0.7, 2.6), R(2, 0, 1.5, -2), R(2, 0.0, 0.85, 2.2), R(2, 0, 1.45, -2), 52, 50, -0.03),
  push(19, R(3, -1.7, 1.5, 3.4), R(3, -1.35, 1.35, -0.6), 0.004, 40),
  push(20, R(3, -1.75, 1.6, 1.75), R(3, -1.75, 1.36, -0.6), 0.006, 36, 0.02),
  push(21, R(2, 0.0, 1.55, 2.2), R(2, 0.0, 1.62, -1.2), 0.003, 42, -0.02),
  go(22, F(-2.0, 0.9, 6.0), F(0.1, 1.7, -4), F(-1.0, 1.0, 5.0), F(0.1, 1.6, -4), 52, 50, 0.03),
  go(23, R(2, -0.6, 1.6, 3.2), R(2, 0, 1.3, -1.4), R(2, 0.25, 1.45, 2.5), R(2, 0, 1.35, -1.4), 50, 46),
  go(24, Y(1.6, 0.75, 1.5), Y(0.2, 3.4, BZ), Y(1.2, 0.8, -0.2), Y(0.2, 3.0, BZ), 48, 46),
  push(25, Y(-6.2, 5.2, -8.6), Y(-7, 5.65, BZ), 0.005, 40, -0.03),
  go(26, R(3, -0.9, 1.5, 4.0), R(3, 0.1, 1.55, -2.4), R(3, 0.1, 1.4, 4.0), R(3, 0.0, 1.5, -2.4), 54, 54, 0.02),
  push(27, R(2, 0.55, 1.5, 0.9), R(2, -0.75, 1.3, -2.2), 0.004, 42, 0.02),
  push(28, R(0, 0.25, 1.4, 2.3), R(0, 0.14, 1.42, -1.2), 0.005, 42, -0.02),
  push(29, R(2, 1.55, 1.62, -2.3), R(2, -1.6, 1.42, -2.7), 0.004, 40),
  go(30, Y(-1.6, 1.0, -4.9), Y(-1.9, 1.35, -8), Y(-1.8, 1.1, -5.2), Y(-1.9, 1.3, -8), 40, 38, 0.02),
  go(31, Y(1.4, 1.2, -3.6), Y(0, 1.7, BZ), Y(0.4, 1.45, -4.4), Y(0, 1.35, BZ), 48, 48),
  go(32, R(4, 0.7, 2.75, 4.1), R(4, 0, 1.15, -2.6), R(4, 0.1, 2.55, 3.3), R(4, 0, 1.2, -2.6), 42, 38),
  go(33, Y(14.8, 1.2, 9.0), Y(13.2, 1.6, 0), Y(14.0, 1.4, 8.2), Y(13.2, 1.5, 0), 46, 44),
  go(34, Y(-0.9, 1.1, -4.4), Y(0.0, 1.65, BZ), Y(0.3, 1.45, -5.9), Y(0.05, 1.45, BZ), 42, 38),
  go(35, C(-0.2, 2.75, -7.0), C(0.6, 2.2, 6), C(-0.1, 3.1, -7.8), C(0.4, 2.1, 6), 50, 50, 0.02),
  go(36, C(0.9, 2.2, 0.4), C(0.1, 2.75, -4), C(0.3, 2.55, -0.9), C(0.08, 2.82, -4), 44, 41),
  go(37, R(5, 1.2, 1.8, 2.9), R(5, 0, 1.45, -1.6), R(5, 0.25, 1.55, 1.3), R(5, 0.15, 1.36, -1.6), 44, 40),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_WAR + 0.05, 1.3], [T_BURST + 0.08, 1], [T_ART + 0.1, 1.4], [T_SMASH + 0.03, 1.2], [T_RIP + 0.3, 1], [T_FORCE + 0.05, 0.8], [T_SHOT + 0.03, 1.2]];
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
const CINF = [3, 6, 0.6, 2, 2, 1.5, 4, 3, 3, 3, 2, 5, 3, 5, 4, 3, 4, 3, 4, 6, 4, 0.8, 3, 1.5, 2, 2, 4, 5, 4, 4, 2, 3, 2, 2.5, 1, 3, 4];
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
