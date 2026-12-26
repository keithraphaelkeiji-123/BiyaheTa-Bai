// "The Man Who Cut His Own Elevator Rope" (Elisha Otis, 1854): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/otis/voice/captions.json, 65.8 s). Rick's way (CLAUDE.md rule 32): clean cuts, a new framing about every 2 s, every camera move lands and
// then holds with a tiny drift, and pull-outs show the whole place on the big word.
export const FPS = 30;
export const TOTAL = 1992; // 66.4 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "palace" | "dock" | "house" | "park" | "rooms" | "roof";
export const ORIGIN: Record<Set, V3> = { palace: [0, 0, 0], dock: [6000, 0, 0], house: [12000, 0, 0], park: [18000, 0, 0], rooms: [24000, 0, 0], roof: [30000, 0, 0] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the bed factory, 1 the salesroom, 2 the New York store */
export const ROOM_X = [0, 60, 120];

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; room?: number; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "palace", "hook: he rides up"],
  [45, "day", "palace", "the axe on the rope"],
  [83, "day", "palace", "on purpose"],
  [104, "day", "palace", "in front of a crowd"],
  [139, "day", "dock", "a platform on a rope"],
  [196, "day", "dock", "riding along"],
  [263, "day", "dock", "the rope breaks"],
  [293, "day", "dock", "everything falls"],
  [336, "day", "dock", "crates, barrels, anybody"],
  [407, "day", "house", "the stairs"],
  [452, "day", "house", "up to the cheap one"],
  [543, "day", "rooms", "Elisha Otis", { room: 0 }],
  [605, "day", "rooms", "heavy machines", { room: 0 }],
  [669, "day", "rooms", "one bad accident", { room: 0 }],
  [726, "lamp", "rooms", "bolting the spring", { room: 0 }],
  [803, "golden", "dock", "the wagon"],
  [850, "lamp", "rooms", "rope tight, spring bent", { room: 0 }],
  [926, "lamp", "rooms", "it springs open", { room: 0 }],
  [974, "lamp", "rooms", "teeth into notches, both sides", { room: 0 }],
  [1058, "day", "rooms", "brilliant", { room: 1 }],
  [1083, "day", "rooms", "nobody buys", { room: 1 }],
  [1132, "day", "park", "off to the fair"],
  [1184, "day", "park", "the world's fair"],
  [1237, "day", "park", "a palace of glass"],
  [1293, "day", "palace", "up he goes"],
  [1335, "day", "palace", "high over the crowd"],
  [1365, "day", "palace", "the axe"],
  [1417, "day", "palace", "it drops"],
  [1450, "day", "palace", "and stops"],
  [1494, "day", "palace", "the crowd looks"],
  [1534, "day", "palace", "all safe, gentlemen"],
  [1599, "day", "palace", "again"],
  [1627, "day", "palace", "and again"],
  [1652, "day", "rooms", "eight", { room: 1 }],
  [1692, "day", "rooms", "fifteen", { room: 1 }],
  [1734, "day", "rooms", "a New York store", { room: 2 }],
  [1796, "day", "rooms", "shoppers ride", { room: 2 }],
  [1851, "day", "house", "not the cheap one any more"],
  [1927, "golden", "roof", "the penthouse"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 132, sunEl: 50, ...o }));
/** short dissolves only where time or place jumps; everything else is a clean cut */
export const XFADE: Record<number, number> = Object.fromEntries([5, 10, 12, 15, 22, 34, 36, 38, 39].map((i) => [i, 6]));
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- the elevator: height of the floor, spring 0..1, rope whole or not (frames) ----------------
const drop = (f: number, a: number, y0: number, y1: number, g = 9.8) => f < a ? y0 : Math.max(y1, y0 - 0.5 * g * ((f - a) / FPS) ** 2);
/** 5.42 puts the iron teeth exactly on a notch (they sit every 0.3 m) */
export const REST = 5.42, CHOP = [71, 1382, 1614, 1635], DROP = 1432;
export const carY = (id: number, f: number): number => {
  if (id === 1) return lerp(4.7, 5.35, f / 45); if (id === 2) return 5.42; if (id <= 4) return REST;
  if (id === 5) return lerp(0.25, 1.5, glide((f - 145) / 75)); if (id === 6) return lerp(1.6, 4.25, clamp01((f - 196) / 62)); if (id === 7) return 8; if (id === 8) return drop(f, 299, 6.5, 0.2, 22); if (id === 9) return 0.2;
  if (id === 13) return lerp(0.2, 1.7, glide((f - 608) / 56)); if (id === 15) return 0.02; if (id >= 17 && id <= 19) return drop(f, 945, 0.5, 0.32);
  if (id >= 20 && id <= 21) return 0.32; if (id === 25) return lerp(0.3, 3.4, smooth((f - 1309) / 34)); if (id === 26) return lerp(3.6, 5.6, clamp01((f - 1335) / 28)); if (id === 27) return 5.6; if (id === 28 || id === 29) return drop(f, DROP, 5.6, REST);
  if (id <= 31) return REST; if (id === 32) return drop(f, CHOP[2] + 1, 5.72, REST); if (id === 33) return drop(f, CHOP[3] + 1, 5.72, REST);
  if (id === 34 || id === 35) return 0.32; if (id === 36) return lerp(0.02, 0.3, glide((f - 1760) / 36)); if (id === 37) return lerp(0.5, 2.3, glide((f - 1800) / 60)); return 0;
};
export const springU = (id: number, f: number): number => { const s = (a: number) => clamp01((f - a) / 4); if (id === 3 || id === 4) return 1; if (id >= 17 && id <= 19) return s(945); if (id === 28 || id === 29) return s(DROP - 1); if (id === 30 || id === 31) return 1; if (id === 32) return s(CHOP[2]); if (id === 33) return s(CHOP[3]); return 0; };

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

const crane = (f: number, f0: number, n: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0: number, fov1: number, roll = 0): Shot => {
  const u = glide((f - f0) / n);
  return { pos: lerp3(p0, p1, u), look: lerp3(l0, l1, u), fov: lerp(fov0, fov1, u), roll };
};
const at = (i: number) => SHOTS[i - 1].a;
const sway = (f: number, k = 1) => k * 0.008 * Math.sin(f * 0.045);
/** move, land, hold: from p0 to p1 in n frames (starting d frames into the shot), then only a tiny drift */
const mv = (set: Set, i: number, p0: V3, l0: V3, p1: V3, l1: V3, fov: number, n: number, d = 0, roll = 0) => (f: number): Shot => {
  const o = ORIGIN[set], w = (v: V3): V3 => [v[0] + o[0] + (set === "rooms" ? ROOM_X[SHOTS[i - 1].room ?? 0] : 0), v[1] + o[1], v[2] + o[2]], c = crane(f, at(i) + d, n, w(p0), w(l0), w(p1), w(l1), fov, fov, roll), k = 1 - 0.0004 * (f - at(i)), dx = 0.05 * Math.sin((f - at(i)) * 0.035);
  return { ...c, pos: [c.look[0] + (c.pos[0] - c.look[0]) * k + dx, c.look[1] + (c.pos[1] - c.look[1]) * k, c.look[2] + (c.pos[2] - c.look[2]) * k], roll: roll + sway(f) };
};
/** the same, but riding with the elevator floor (y counts from the floor) */
const ride = (set: Set, i: number, p0: V3, l0: V3, p1: V3, l1: V3, fov: number, n: number, d = 0, roll = 0, follow = 1) => { const m = mv(set, i, p0, l0, p1, l1, fov, n, d, roll); return (f: number): Shot => { const c = m(f), y = carY(i, at(i)) + (carY(i, f) - carY(i, at(i))) * follow; return { ...c, pos: [c.pos[0], c.pos[1] + y, c.pos[2]], look: [c.look[0], c.look[1] + y, c.look[2]] }; }; };
const CAMF: ((f: number) => Shot)[] = [
  ride("palace", 1, [-1.1, 0.35, 3.9], [0, 1.4, 0], [-0.5, 0.7, 4.7], [0, 1.55, 0], 50, 34),
  mv("palace", 2, [0.9, 11.7, 4.5], [-0.3, 11.35, -0.6], [0.3, 11.8, 4.2], [-0.28, 11.3, -0.6], 50, 22, 0, -0.04),
  ride("palace", 3, [0.35, 1.75, 3.0], [0, 1.4, 0.2], [0.2, 1.7, 2.7], [0, 1.38, 0.2], 48, 14),
  mv("palace", 4, [1.2, 7.6, 6.0], [0, 6.6, 0], [3.6, 9.6, 13.5], [0, 4.6, 0], 52, 24, 0, 0.02),
  mv("dock", 5, [3.6, 1.2, 12.5], [0.2, 5.6, -1], [2.4, 1.5, 9.4], [0, 4.4, -1], 52, 34),
  (f) => { const a = ride("dock", 6, [-1.4, 1.5, 4.6], [0, 1.35, 0], [-0.7, 1.4, 4.3], [0, 1.45, 0], 50, 24)(f), b = mv("dock", 6, [-1.4, 7.4, 11.6], [0, 8.9, 0], [-1.4, 7.4, 11.6], [0, 8.9, 0], 50, 1)(f); return mixC(full(a), full(b), glide((f - 224) / 28)); },
  mv("dock", 7, [0.5, 11.9, 2.5], [0, 12.0, 0], [0.2, 11.9, 1.9], [0, 12.0, 0], 46, 12, 0, 0.05),
  mv("dock", 8, [1.6, 1.0, 9.0], [0, 5.4, 0], [1.0, 1.4, 8.6], [0, 2.0, 0], 52, 20, 5, -0.03),
  mv("dock", 9, [0.7, 1.3, 7.0], [0, 1.1, 0], [0.1, 1.7, 7.9], [0, 1.5, 0], 52, 30, 8),
  mv("house", 10, [0.5, 1.6, 5.4], [1.45, 1.75, -0.9], [1.1, 2.6, 5.0], [1.6, 2.7, -0.9], 48, 36),
  mv("house", 11, [0.9, 4.4, 7.8], [1.15, 4.6, -1], [-0.5, 13.0, 5.6], [-0.75, 12.95, -1], 50, 58, 0, 0.01),
  mv("rooms", 12, [0.9, 1.35, 2.4], [0, 1.45, -0.5], [0.3, 1.55, 1.75], [0, 1.5, -0.5], 50, 18, 0, -0.02),
  mv("rooms", 13, [0.2, 2.0, 5.0], [0, 1.6, -0.6], [-0.7, 2.3, 9.2], [0, 2.5, -0.8], 52, 26, 2),
  mv("rooms", 14, [-0.6, 0.9, 4.6], [0, 1.1, 0.4], [-0.3, 1.3, 5.6], [0, 1.6, 0.4], 50, 22, 2, 0.03),
  mv("rooms", 15, [1.0, 3.2, 5.6], [0, 2.9, 0], [0.35, 3.3, 4.9], [0.02, 2.95, 0], 50, 24),
  mv("dock", 16, [19.4, 0.7, 5.4], [17.7, 1.2, -2.4], [18.2, 1.15, 6.6], [18.0, 1.6, -2.4], 50, 20),
  mv("rooms", 17, [0, 3.2, 4.2], [0, 3.5, 0], [0.1, 3.1, 5.9], [0, 3.05, 0], 50, 26),
  mv("rooms", 18, [0.3, 4.0, 3.5], [0, 4.0, 0], [-0.35, 3.3, 5.0], [-0.05, 3.1, 0], 50, 15, 18, 0.02),
  mv("rooms", 19, [1.75, 3.45, 1.6], [1.18, 3.4, 0], [0.15, 3.35, 5.7], [0, 3.2, 0], 48, 26, 28, 0),
  mv("rooms", 20, [0.7, 1.2, 3.1], [0, 1.6, 0], [0.45, 1.35, 3.5], [0, 1.65, 0], 50, 12),
  mv("rooms", 21, [0.3, 1.7, 4.4], [0, 1.8, 0], [-0.6, 2.3, 8.4], [0, 2.5, -1], 52, 24, 2),
  mv("park", 22, [1.4, 1.0, 10.4], [-0.6, 1.5, 0], [0.8, 1.3, 9.2], [-0.6, 1.75, 0], 50, 24, 0, 0.02),
  mv("park", 23, [2.4, 1.5, 11.0], [-0.9, 2.2, -4], [1.2, 1.75, 9.6], [-0.35, 2.5, -4], 50, 30, 0, -0.02),
  mv("park", 24, [-0.4, 2.4, 9.0], [0, 6.5, -20], [2.5, 8.5, 26.0], [0, 11.5, -26], 54, 34, 0),
  ride("palace", 25, [-1.6, 1.0, 6.0], [0, 1.6, 0], [-0.9, 0.5, 5.2], [0, 1.5, 0], 50, 24, 0, 0, 0.85),
  ride("palace", 26, [1.4, 5.8, 4.4], [0, 0.6, 0], [2.0, 6.4, 5.6], [0, 0.2, 0.4], 54, 22, 0, 0.05),
  mv("palace", 27, [-1.0, 11.1, 4.6], [-0.1, 11.4, -0.6], [-0.4, 11.4, 4.2], [-0.28, 11.35, -0.6], 50, 12, 0, 0.04),
  mv("palace", 28, [0.3, 6.6, 5.6], [0, 7.2, 0], [0.2, 6.6, 5.2], [0, 7.05, 0], 50, 12),
  mv("palace", 29, [1.4, 7.8, 3.9], [0.66, 7.8, 0], [1.2, 7.9, 3.5], [0.7, 7.85, 0], 48, 14, 0, -0.03),
  mv("palace", 30, [1.6, 2.4, 7.4], [0, 2.2, -4], [2.2, 3.0, 11.0], [0, 4.4, -2], 52, 22, 6),
  ride("palace", 31, [-0.5, 1.5, 3.4], [0, 1.4, 0.2], [-0.15, 1.6, 2.75], [0.04, 1.36, 0.2], 48, 16),
  mv("palace", 32, [0.9, 12.1, 4.4], [-0.3, 11.3, -0.6], [0.5, 12.0, 4.1], [-0.28, 11.3, -0.6], 50, 10, 0, -0.05),
  mv("palace", 33, [-1.4, 6.8, 7.2], [0, 6.8, 0], [-2.8, 8.6, 13.0], [0, 5.0, 0], 52, 18, 2, 0.02),
  mv("rooms", 34, [-0.8, 1.7, 7.0], [0, 1.7, 0], [-0.3, 1.9, 8.2], [0, 2.0, 0], 50, 24),
  mv("rooms", 35, [1.5, 2.0, 3.0], [0.8, 2.2, 0.2], [0.2, 1.9, 7.9], [0, 2.0, 0], 50, 16, 14, 0.02),
  mv("rooms", 36, [1.4, 1.5, 4.6], [0.2, 1.9, -0.6], [0.2, 2.1, 8.6], [0, 2.7, -0.8], 52, 28, 4),
  ride("rooms", 37, [-0.9, 1.0, 4.2], [0, 1.4, 0], [-0.4, 1.3, 5.3], [0, 1.5, 0], 50, 20, 0, 0, 0.8),
  mv("house", 38, [-0.9, 12.9, 6.4], [-0.95, 13.0, -1], [-0.9, 12.9, 6.2], [-0.95, 13.0, -1], 50, 60),
  mv("roof", 39, [0.3, 1.7, 1.2], [0, 1.65, -5], [0.7, 3.8, 10.4], [-0.6, 1.6, -4], 52, 30, 14),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[71, 1.6], [278, 1.4], [322, 2.6], [340, 1.0], [353, 1.0], [384, 1.6], [945, 1.6], [980, 1.2], [1382, 1.8], [1435, 2.2], [1615, 1.6], [1639, 1.8]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / hh) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([3, 7, 12, 15, 18, 19, 29, 31]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: CLOSE.has(id) ? 1.8 : 0.9 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
