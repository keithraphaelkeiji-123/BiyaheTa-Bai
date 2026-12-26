// "The Peace Talks That Fell Into a Toilet" (Erfurt, 26 July 1184): timeline, places, cameras and lens, timed to the
// Adam voice (shorts/erfurt/voice/captions.json, voice 66.7 s).
export const FPS = 30;
export const TOTAL = 2100; // 70.0 s (voice 66.7 s + the last drop)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "hall" | "town" | "field" | "rooms";
export const ORIGIN: Record<Set, V3> = { hall: [0, 0, 0], town: [2000, 0, 0], field: [4000, 0, 0], rooms: [6000, 0, 4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the monk's desk */
export const ROOM_X = [0];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** the cutaway: the hall's floor, the ground floor, the muck, the window seat */
export const UP = 4.4, MUCK = -3.0, SEAT: V3 = [-2.8, 5.0, -5.0];

// ---------------- word times (voice/captions.json) ----------------
export const T_DIED = 2.0, T_TOILET = 2.83, T_SAME = 3.65, T_NOB = 5.72, T_FEUD = 7.4, T_ARCH = 8.88, T_LANDG = 9.87, T_LAND = 11.14, T_STEP = 12.44, T_18 = 14.25, T_MEET = 15.63, T_CAME = 18.24, T_SQ = 19.34, T_UPST = 20.72, T_OLD = 22.08, T_ROT = 23.13, T_CESS = 26.64, T_SLIP = 29.12, T_WIN = 30.35, T_WORD = 31.83, T_BEST = 32.45, T_THEN = 34.08, T_WAY = 34.97, T_DROP = 36.63, T_HIT = 37.29, T_BROKE = 38.72, T_CRUSH = 39.93, T_DROWN = 40.59, T_THINK = 42.38, T_KING = 43.54, T_WITH = 45.07, T_NOFL = 46.5, T_LADD = 48.53, T_LGR = 49.67, T_CLIMB = 53.45, T_SETT = 55.26, T_NO = 56.24, T_LEFT = 57.1, T_LEG = 58.48, T_HEIN = 60.19, T_NEVER = 61.12, T_OATH = 63.55, T_IF = 64.17, T_MAY = 65.09, T_TOI2 = 65.74, T_CRK = 67.15, T_FALL = 67.95, T_HAT = 68.75;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; what: string };
const DAY = { sunAz: 140, sunEl: 42 }, PIT = { pit: true };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "lamp", "hall", "hook: nobles rain through two broken floors"],
  [66, "lamp", "hall", "the same toilet", PIT],
  [107, "day", "hall", "a lot of them were nobles"],
  [196, "day", "field", "a feud", DAY],
  [262, "day", "field", "the tug of war over the map", DAY],
  [353, "day", "field", "King Henry steps in", DAY],
  [415, "day", "field", "eighteen", DAY],
  [455, "day", "town", "the city of Erfurt", DAY],
  [512, "day", "town", "everybody came", DAY],
  [563, "day", "hall", "one big room upstairs"],
  [641, "lamp", "hall", "the floor was old, from below"],
  [675, "lamp", "hall", "probably rotten"],
  [723, "lamp", "hall", "way down below: the cesspit"],
  [829, "day", "hall", "to the window seat"],
  [971, "day", "hall", "best seat in the house"],
  [1002, "day", "hall", "right then"],
  [1038, "day", "hall", "the floor gave way"],
  [1080, "day", "hall", "everybody dropped"],
  [1112, "lamp", "hall", "the floor below"],
  [1144, "lamp", "hall", "that one broke too"],
  [1186, "lamp", "hall", "the pit", PIT],
  [1239, "lamp", "hall", "exactly what you think", PIT],
  [1295, "day", "hall", "still sitting in the window"],
  [1351, "day", "hall", "and no floor"],
  [1414, "day", "hall", "a ladder"],
  [1483, "lamp", "hall", "the landgrave goes down"],
  [1556, "lamp", "hall", "and climbs back out"],
  [1641, "day", "town", "did they settle it?", DAY],
  [1692, "day", "town", "the king leaves town", DAY],
  [1747, "lamp", "rooms", "the legend"],
  [1813, "lamp", "hall", "never made it out", PIT],
  [1872, "day", "hall", "a favourite oath"],
  [1924, "day", "hall", "may I drown in a toilet"],
];
/** when each floor lets go; before that the whole floor stands, after it only the stubs along the walls */
export const T_UP = 34.8, T_LO = 38.55;
export const floorsAt = (id: number, t: number): [boolean, boolean] => [!([1, 2].includes(id) || (id >= 17 && id <= 27 && t >= T_UP) || id === 31), !([1, 2].includes(id) || (id >= 20 && id <= 27 && t >= T_LO) || id === 31)];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 4, 8, 10, 11, 14, 18, 23, 26, 28, 30, 31, 32].includes(s.id)).map((s) => s.a);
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
const H = (x: number, y: number, z: number) => at3("hall", x, y, z), W = (x: number, y: number, z: number) => at3("town", x, y, z), F = (x: number, y: number, z: number) => at3("field", x, y, z);
const R = Rm;
/** the landgrave's own fall (shot 26) */
export const LFALL = (t: number) => { const u = Math.max(0, t - T_LGR + 0.12); return Math.max(MUCK + 0.15, 6.6 - 3.4 * u * u - 1.0 * u); };
/** how far the falling crowd has gone (shot 18) */
export const DROPY = (t: number) => { const u = Math.max(0, t - 36.0); return 6.4 - 2.2 * u - 1.6 * u * u; };
const CAMF: ((f: number) => Shot)[] = [
  go(1, H(1.2, -1.7, 5.4), H(0.1, 2.2, -2), H(0.4, -1.5, 4.2), H(0, 0.4, -2), 62, 60, -0.05),
  go(2, H(0.5, -1.35, 0.97), H(0.1, -2.45, -2), H(0.2, -1.65, 0.7), H(0.1, -2.42, -2), 56, 52, 0.03),
  go(3, H(-2.9, 6.1, 2.6), H(-2.5, 5.62, -2.0), H(3.1, 6.0, 2.3), H(2.7, 5.62, -2.0), 42, 42),
  go(4, F(-2.4, 1.5, 11), F(0.2, 2.3, 0), F(0.6, 1.4, 7.6), F(0, 1.75, 0), 46, 44),
  go(5, F(-1.2, 1.5, 7.3), F(0.08, 1.35, 0), F(0.4, 1.45, 6.9), F(0, 1.38, 0), 42, 41, 0.02),
  go(6, F(1.0, 1.2, 7.2), F(0, 1.42, 0), F(0.2, 1.35, 5.8), F(0, 1.45, 0), 42, 40, -0.02),
  push(7, F(0.1, 1.62, 3.35), F(0, 1.5, 0), 0.004, 36),
  go(8, W(-7, 9.5, 22), W(0.5, 7.5, -20), W(-1.5, 3.2, 16.5), W(0.4, 4.6, -10), 50, 48),
  go(9, W(3.4, 1.0, 7.2), W(-0.8, 1.6, -4), W(2.6, 1.2, 6.2), W(-0.6, 1.6, -4), 46, 46, -0.03),
  go(10, H(0.4, 7.9, 9.6), H(0, 5.3, -2), H(-0.2, 6.3, 5.6), H(0, 5.55, -2.4), 48, 46),
  go(11, H(1.5, 1.0, 5.2), H(0.1, 3.7, -1.6), H(1.0, 1.1, 4.2), H(0.1, 3.9, -1.6), 52, 50, 0.05),
  push(12, H(0.35, 5.3, 1.9), H(0.1, 4.5, -0.9), 0.005, 40, -0.03),
  (f) => { const u = glide((f - at(13)) / (len(13) - 16)); return { pos: H(lerp(0.6, 0, u), lerp(6.6, -1.15, u), lerp(9.4, 4.4, u)), look: H(0, lerp(5.6, -1.75, u), -2), fov: 46, roll: sway(f) }; },
  (f) => { const u = glide((f / FPS - 28.0) / 2.2); return { pos: H(lerp(0.8, -2.2, u), 5.95 - 0.02 * u, lerp(2.4, 0.9, u) - 0.004 * (f - at(14))), look: H(lerp(-0.6, -2.8, u), lerp(5.7, 5.88, u), lerp(-3.4, -5, u)), fov: 43, roll: sway(f) }; },
  push(15, H(-2.7, 6.02, -0.95), H(-2.8, 5.92, -5), 0.004, 40),
  go(16, H(1.5, 5.7, 3.4), H(0.15, 5.3, -1.6), H(1.0, 5.65, 2.8), H(0.15, 5.25, -1.6), 50, 48, 0.04),
  (f) => ({ ...go(17, H(0.6, 7.6, 11.6), H(0, 4.6, -2), H(0.2, 7.2, 12.6), H(0, 3.9, -2), 50, 52)(f), roll: 0.02 * Math.sin(f * 1.9) }),
  (f) => { const y = DROPY(f / FPS); return { pos: H(0.5, y + 0.1, 4.6), look: H(0, y + 0.55, -2), fov: 50, roll: 0.09 * Math.sin(f * 0.16) }; },
  go(19, H(-1.4, 1.2, 6.2), H(0, 0.95, -2), H(-0.8, 1.15, 5.4), H(0, 0.9, -2), 50, 48, -0.03),
  go(20, H(0.8, 2.6, 8.6), H(0, 0.3, -2), H(0.4, 1.2, 6.4), H(0, -0.9, -2), 50, 52, 0.03),
  go(21, H(-0.8, -0.8, 4.6), H(0, -1.1, -2), H(-0.2, -1.0, 3.4), H(0, -1.75, -2), 52, 50),
  push(22, H(0.25, -2.1, 3.0), H(0.05, -2.62, -1.0), 0.005, 40, 0.02),
  push(23, H(-2.5, 6.0, -1.2), H(-2.8, 5.85, -5), 0.002, 42),
  (f) => { const u = glide((f / FPS - 45.45) / 1.35); return { pos: H(lerp(-2.5, 0.5, u), lerp(6.0, 5.6, u), lerp(-1.3, 13.8, u)), look: H(lerp(-2.8, 0, u), lerp(5.85, 2.9, u), lerp(-5, -3, u)), fov: lerp(42, 50, u), roll: sway(f) }; },
  go(25, H(-2.2, 3.4, 5.2), H(-3.85, 3.3, -4.4), H(-2.3, 3.7, 4.7), H(-3.8, 3.6, -4.4), 50, 49, 0.02),
  (f) => { const y = LFALL(f / FPS); return { pos: H(0.9, Math.max(-1.2, y + 0.6), lerp(4.0, 5.2, clamp01((y + 2.8) / 4))), look: H(0.2, Math.max(-1.95, y + 0.95), -1.5), fov: 48, roll: 0.05 * Math.sin(f * 0.11) }; },
  go(27, H(3.0, 1.1, 5.2), H(4.6, 0.35, -0.6), H(3.7, 1.25, 4.6), H(4.95, 0.95, -0.6), 44, 42, -0.02),
  go(28, W(-0.7, 1.45, 6.7), W(0, 1.4, 0), W(-0.1, 1.5, 6.1), W(0, 1.42, 0), 42, 40),
  (f) => { const x = KINGX(f / FPS); return { pos: W(x + 2.6 - 0.05 * (f - at(29)), 1.2, 8.4), look: W(x + 0.35, 1.7, 0), fov: 46, roll: -0.02 }; },
  go(30, R(0, 0.7, 2.25, 1.4), R(0, 0, 1.55, -2.6), R(0, 0.15, 2.1, -0.4), R(0, 0.02, 1.55, -2.6), 44, 38, 0.02),
  push(31, H(0.4, -1.75, 3.4), H(0.1, -2.6, -1.4), 0.0045, 38, -0.03),
  go(32, H(1.6, 5.9, 3.8), H(0, 5.6, -2), H(0.7, 6.0, 2.7), H(0, 5.68, -2), 44, 42),
  (f) => { // push in on the oath, then follow the hat down to the hole in the floor
    const c = push(33, H(0.15, 5.95, 1.55), H(0, 5.72, -2), 0.0016, 40)(f), u = glide((f / FPS - T_HAT - 0.05) / 0.8);
    return { pos: lerp3(c.pos, H(0.1, 6.75, 2.1), u), look: lerp3(c.look, H(0, 5.0, -2.1), u), fov: 40 + 4 * u, roll: f / FPS > T_CRK ? 0.012 * Math.sin(f * 1.7) * clamp01((T_FALL + 0.3 - f / FPS) * 3) : sway(f) };
  },
];
/** the king on the run (shot 29) */
export const KINGX = (t: number) => -7 + 7.2 * (t - 56.3);
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[0.45, 0.9], [1.2, 0.8], [T_TOILET, 0.8], [T_LAND, 0.7], [T_STEP, 0.5], [T_ROT, 0.5], [T_THEN, 0.6], [T_UP, 1.6], [T_HIT, 1.6], [T_LO, 1.5], [T_CRUSH, 0.8], [T_DROWN, 0.6], [51.06, 1.2], [T_CRK, 0.7], [T_FALL, 0.9]];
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
const CINF = [1.4, 2.2, 2.2, 1.4, 2.0, 2.0, 2.4, 1.2, 1.8, 1.8, 1.6, 2.6, 1.2, 2.0, 2.4, 1.8, 1.0, 1.8, 1.8, 1.2, 1.4, 2.6, 2.4, 1.0, 1.6, 1.8, 2.0, 2.0, 1.6, 2.2, 2.6, 2.2, 2.6];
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
