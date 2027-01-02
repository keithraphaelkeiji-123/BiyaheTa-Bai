// "The Robot That Caught Napoleon Cheating" (the Mechanical Turk, 1770-1854): timeline, places, cameras and lens, timed to
// the Adam voice (shorts/turk/voice/captions.json, voice 86.6 s).
export const FPS = 30;
export const TOTAL = 2640; // 88 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "rooms" | "street";
export const ORIGIN: Record<Set, V3> = { rooms: [0, 0, 0], street: [6000, 0, 0] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the Vienna palace, 1 Napoleon's room, 2 the workshop, 3 the Paris salon, 4 Poe's study, 5 the theatre, 6 the burning museum, 7 inside the box */
export const ROOM_X = [0, 60, 120, 180, 240, 300, 360, 420];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);

// ---------------- word times (voice/captions.json) ----------------
export const T_CHEAT = 4.3, T_DOORS = [16.8, 17.15, 17.65, 18.0], T_KEY = 22.07, T_EYES = 23.33, T_MOVE = 25.18, T_WON = 26.38, T_BEN = 28.7, T_ILL1 = 31.7, T_BACK1 = 34.25, T_ILL2 = 35.65, T_TAKE = 37.1, T_ILL3 = 39.0, T_SWEEP = 40.72, T_MAN = 47.34, T_SLIDE = 53.0, T_LIT = 56.65, T_MAG = 57.75, T_LEVER = 59.95, T_WRONG = 68.0, T_ECHEC = 72.84, T_LAST = 85.62;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "lamp", "rooms", "hook: Napoleon against the robot"],
  [102, "lamp", "rooms", "he cheated"],
  [160, "day", "rooms", "called the Turk"],
  [211, "day", "rooms", "a wooden man behind a big box"],
  [315, "lamp", "rooms", "Kempelen builds it"],
  [400, "day", "rooms", "to amaze the empress"],
  [468, "day", "rooms", "the doors, one by one"],
  [555, "day", "rooms", "gears, cogs"],
  [580, "day", "rooms", "nobody inside"],
  [624, "day", "rooms", "wound up with a key"],
  [684, "day", "rooms", "rolled its eyes"],
  [721, "day", "rooms", "made its move"],
  [778, "day", "rooms", "it won"],
  [834, "day", "rooms", "Benjamin Franklin"],
  [902, "lamp", "rooms", "an illegal move"],
  [996, "lamp", "rooms", "politely put it back"],
  [1065, "lamp", "rooms", "took the piece away"],
  [1158, "lamp", "rooms", "a third time"],
  [1205, "lamp", "rooms", "swept every piece"],
  [1297, "lamp", "rooms", "how could a machine know"],
  [1412, "lamp", "rooms", "the man inside could"],
  [1464, "lamp", "rooms", "a chess master in the box"],
  [1555, "lamp", "rooms", "he slid his seat"],
  [1653, "lamp", "rooms", "he lit a candle"],
  [1731, "lamp", "rooms", "magnets"],
  [1795, "lamp", "rooms", "levers"],
  [1855, "day", "rooms", "people guessed"],
  [1901, "lamp", "rooms", "Poe's essay"],
  [1966, "lamp", "rooms", "a man inside"],
  [2015, "lamp", "rooms", "the wrong place"],
  [2073, "lamp", "rooms", "a voice"],
  [2181, "lamp", "rooms", "check"],
  [2233, "night", "street", "fire at the museum"],
  [2337, "lamp", "rooms", "where the Turk was kept"],
  [2391, "lamp", "rooms", "too late"],
  [2467, "lamp", "rooms", "through the flames"],
  [2562, "lamp", "rooms", "one last word"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 132, sunEl: 50, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 5, 6, 10, 13, 14, 15, 17, 20, 22, 26, 27, 28, 31, 33, 34, 35].includes(s.id)).map((s) => s.a);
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
/** Max's seat on its rails in shot 23: left to right as the first door opens, back as the second one does */
export const slideX = (t: number) => (t < 53.95 ? lerp(-0.95, 0.95, glide((t - 52.85) / 0.62)) : lerp(0.95, -0.95, glide((t - 54.15) / 0.55)));
export const slideDir = (t: number) => (t > 52.85 && t < 53.47 ? 1 : t > 54.15 && t < 54.7 ? -1 : 0);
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
const S = (x: number, y: number, z: number) => at3("street", x, y, z);
const CAMF: ((f: number) => Shot)[] = [
  (f) => { const u = glide((f - 9) / 17), v = f / 102; return { pos: lerp3(Rm(1, 0.12 - 0.06 * v, 1.66, -0.55 - 0.4 * v), Rm(1, 0.12 + 0.36 * v, 1.78 - 0.12 * v, 2.45 - 0.5 * v), u), look: lerp3(Rm(1, 0.02, 1.76, -2.3), Rm(1, 0.42, 1.42, -1.6), u), fov: lerp(46, 50, u), roll: lerp(0.07, -0.02, u) + sway(f) }; }, // the robot's rolling eyes, then back to see who dares to play it
  go(2, Rm(1, 0.78, 1.5, 0.3), Rm(1, 1.0, 1.52, -1.55), Rm(1, 0.86, 1.58, 0.0), Rm(1, 1.0, 1.58, -1.55), 48, 46, 0.03),
  go(3, Rm(0, -0.3, 1.3, 0.35), Rm(0, 0.12, 1.6, -2.3), Rm(0, 0.16, 1.5, 0.1), Rm(0, 0.14, 1.62, -2.3), 50, 48, -0.02),
  go(4, Rm(0, 0.2, 2.3, 3.25), Rm(0, 0, 1.45, -1.9), Rm(0, -0.1, 1.45, 3.6), Rm(0, 0, 1.18, -1.8), 50, 50, 0.01),
  go(5, Rm(2, 0.9, 1.7, 2.3), Rm(2, 0.12, 1.4, -1.6), Rm(2, 0.2, 1.65, 1.75), Rm(2, 0.08, 1.38, -1.6), 52, 50, 0.02),
  go(6, Rm(0, -0.5, 1.7, 3.9), Rm(0, 0.0, 1.28, -1.6), Rm(0, 0.0, 1.75, 3.6), Rm(0, 0.0, 1.3, -1.6), 50, 50, -0.02),
  go(7, Rm(0, -0.7, 1.35, 2.7), Rm(0, -0.24, 1.02, -1.4), Rm(0, -0.1, 1.2, 2.3), Rm(0, -0.24, 1.02, -1.4), 52, 51, 0.02),
  go(8, Rm(0, -0.38, 0.72, 0.0), Rm(0, -0.48, 0.6, -1.7), Rm(0, -0.45, 0.68, -0.3), Rm(0, -0.48, 0.61, -1.7), 46, 44, -0.03),
  go(9, Rm(0, 0.5, 1.15, 2.5), Rm(0, -0.05, 1.05, -1.2), Rm(0, 0.2, 1.05, 2.1), Rm(0, -0.05, 1.03, -1.2), 52, 51, 0.02),
  go(10, Rm(0, 2.8, 1.5, 1.15), Rm(0, 1.08, 1.0, -1.75), Rm(0, 2.65, 1.38, 0.85), Rm(0, 1.12, 0.98, -1.75), 52, 51, -0.02),
  go(11, Rm(0, 0.0, 1.72, -0.35), Rm(0, 0, 1.8, -2.3), Rm(0, 0, 1.76, -0.6), Rm(0, 0, 1.8, -2.3), 46, 43),
  go(12, Rm(0, 0.75, 1.95, 0.6), Rm(0, 0.0, 1.38, -1.8), Rm(0, 0.4, 1.85, 0.2), Rm(0, 0.02, 1.38, -1.8), 52, 50, 0.03),
  go(13, Rm(0, 0.2, 1.75, 2.5), Rm(0, 0.46, 1.28, -1.6), Rm(0, 0.45, 1.6, 2.1), Rm(0, 0.47, 1.28, -1.6), 51, 50, -0.02),
  go(14, Rm(3, 0.9, 1.6, 2.4), Rm(3, 0.45, 1.4, -1.6), Rm(3, 0.5, 1.62, 1.9), Rm(3, 0.47, 1.42, -1.6), 51, 50, 0.02),
  go(15, Rm(1, 1.0, 2.5, 2.3), Rm(1, 0.43, 1.32, -1.6), Rm(1, 0.65, 2.3, 1.85), Rm(1, 0.43, 1.34, -1.6), 51, 49, -0.02),
  go(16, Rm(1, -0.2, 1.5, 2.2), Rm(1, 0.42, 1.38, -1.7), Rm(1, 0.15, 1.45, 1.85), Rm(1, 0.42, 1.4, -1.7), 50, 49, 0.03),
  go(17, Rm(1, 0.35, 1.02, 0.75), Rm(1, -0.12, 1.5, -2.0), Rm(1, 0.1, 1.08, 0.45), Rm(1, -0.16, 1.56, -2.0), 52, 50, 0.05),
  go(18, Rm(1, 0.72, 1.3, 0.2), Rm(1, 1.04, 1.5, -1.55), Rm(1, 0.82, 1.36, -0.1), Rm(1, 1.04, 1.54, -1.55), 48, 46, 0.04),
  go(19, Rm(1, 0.25, 1.35, 1.9), Rm(1, 0.42, 1.36, -1.7), Rm(1, 0.45, 1.15, 2.35), Rm(1, 0.46, 1.34, -1.7), 53, 54, -0.04),
  go(20, Rm(1, 1.0, 1.5, 2.9), Rm(1, 0.42, 1.2, -1.4), Rm(1, 0.35, 1.3, 2.1), Rm(1, 0.46, 1.1, -1.4), 50, 48, 0.02),
  go(21, Rm(1, 0.25, 0.95, 0.9), Rm(1, 0.25, 0.75, -1.5), Rm(1, 0.26, 0.68, -0.42), Rm(1, 0.26, 0.61, -1.7), 50, 47),
  go(22, Rm(7, -0.8, 1.45, 2.9), Rm(7, 0, 1.22, -0.7), Rm(7, 0.05, 1.3, 2.2), Rm(7, 0, 1.27, -0.7), 54, 52, -0.03),
  (f) => { const x = slideX(f / FPS), c = go(23, Rm(7, 0, 1.4, 3.1), Rm(7, 0, 1.2, -0.7), Rm(7, 0, 1.3, 2.85), Rm(7, 0, 1.2, -0.7), 56, 56, 0.02)(f); return { ...c, pos: add(c.pos, 0.5 * x, 0, 0), look: add(c.look, 0.55 * x, 0, 0) }; },
  go(24, Rm(7, 0.55, 1.5, 1.9), Rm(7, 0.12, 1.42, -0.6), Rm(7, 0.2, 1.45, 1.45), Rm(7, 0.12, 1.42, -0.6), 50, 48, -0.02),
  go(25, Rm(7, 0.4, 0.95, 2.1), Rm(7, 0.05, 1.6, -0.6), Rm(7, -0.15, 0.9, 1.9), Rm(7, 0.04, 1.62, -0.6), 58, 57, 0.05),
  go(26, Rm(1, 0.12, 0.72, -0.35), Rm(1, 0.17, 0.56, -1.72), Rm(1, 0.3, 1.3, 1.5), Rm(1, 0.03, 1.06, -1.72), 48, 50, 0.02),
  go(27, Rm(3, -0.4, 1.6, 3.4), Rm(3, 0, 1.18, -1.5), Rm(3, 0.2, 1.6, 3.0), Rm(3, 0, 1.12, -1.5), 50, 50, -0.03),
  go(28, Rm(4, -0.7, 1.65, 1.9), Rm(4, 0.0, 1.3, -1.4), Rm(4, -0.2, 1.6, 1.35), Rm(4, 0.0, 1.34, -1.4), 51, 48, 0.02),
  go(29, Rm(4, 0.4, 1.45, 1.05), Rm(4, 0.1, 1.45, -1.5), Rm(4, 0.25, 1.45, 0.8), Rm(4, 0.1, 1.47, -1.5), 50, 48, -0.03),
  go(30, Rm(4, 0.0, 1.8, 2.0), Rm(4, -0.02, 1.7, -2.8), Rm(4, 0.0, 1.8, 1.55), Rm(4, 0.0, 1.76, -2.8), 50, 48, 0.02),
  go(31, Rm(5, 0.12, 0.74, -0.3), Rm(5, 0.17, 0.56, -1.72), Rm(5, 0.4, 1.35, 2.5), Rm(5, 0.5, 0.98, -1.6), 48, 50, 0.02),
  go(32, Rm(5, -0.35, 1.3, 0.4), Rm(5, 0.03, 1.95, -2.3), Rm(5, 0.0, 1.42, 0.1), Rm(5, 0.03, 2.0, -2.3), 52, 50, -0.03),
  go(33, S(-4.0, 1.4, 13), S(0, 5.6, -10), S(1.0, 2.6, 9.5), S(0, 5.2, -10), 56, 54, 0.02),
  go(34, Rm(6, -1.0, 1.5, 2.4), Rm(6, 0.0, 1.4, -1.9), Rm(6, -0.2, 1.4, 1.5), Rm(6, 0.0, 1.45, -1.9), 54, 50, -0.03),
  go(35, Rm(6, -0.6, 1.35, 1.6), Rm(6, -2.1, 1.35, -1.6), Rm(6, -1.4, 1.42, 1.3), Rm(6, -2.12, 1.38, -1.6), 52, 50, 0.03),
  go(36, Rm(6, 0.05, 1.5, 3.1), Rm(6, -0.2, 1.42, -1.2), Rm(6, -0.1, 1.5, 2.7), Rm(6, -0.24, 1.44, -1.2), 50, 48, 0.02),
  (f) => { const u = glide((f - 2578) / 24), v = (f - 2562) / 78; return { pos: lerp3(Rm(6, 0.14, 1.56, 0.15 + 0.1 * v), Rm(6, 0.2, 1.15, 1.35 + 0.35 * v), u), look: lerp3(Rm(6, 0.13, 1.64, -2.3), Rm(6, 0.1, 1.0, -1.8), u), fov: lerp(48, 50, u), roll: sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_MOVE, 0.7], [T_WON, 0.8], [T_ILL1 + 0.8, 0.5], [T_ILL2 + 0.55, 0.6], [T_ILL3 + 0.6, 0.9], [T_SWEEP + 0.1, 2.0], [T_MAN + 0.1, 1.2], [T_WRONG, 0.9], [T_ECHEC, 1.6], [T_LAST, 1.2]];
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
const CINF = [1.6, 2.2, 1.8, 1.2, 1.8, 1.2, 1.4, 1.6, 1.4, 1.6, 2.2, 1.8, 1.4, 1.8, 1.6, 1.8, 1.4, 2.4, 1.2, 1.4, 1.4, 1.4, 1.2, 2.0, 1.2, 1.2, 1.4, 1.8, 2.2, 1.4, 1.6, 2.0, 1.0, 1.4, 1.8, 1.8, 1.6];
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
