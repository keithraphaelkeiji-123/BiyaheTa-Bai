// "The Warship That Sank on Day One" (the Vasa, Stockholm, 10 August 1628): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/vasa/voice/captions.json).
export const FPS = 30;
export const TOTAL = 2445; // 81.5 s (voice 78.9 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "sea" | "rooms" | "deep" | "hall" | "yard";
export const ORIGIN: Record<Set, V3> = { sea: [0, 0, 0], rooms: [4000, 0, 4000], deep: [-4000, 0, 0], hall: [0, 0, 6000], yard: [4000, 0, -4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** rooms: 0 the king's hall, 1 the lower gun deck, 2 the carvers' shop, 3 the inquiry */
export const ROOM_X = [-40, 0, 40, 80];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
/** quay top, shore top, the ship's waist deck above her waterline */
export const QY = 1.6, SY = 1.3, DK = 5.2;

// ---------------- the ship's motion: bow = local +z, port side = local +x (she fell to port) ----------------
export type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number };
const st = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
export const T_LEAN = 43.8, T_BACK = 44.45, T_AGAIN = 45.6;
/** the test at the dock: every sprint tips her further (positive = toward the quay) */
const rock = (t: number) => { const k = 0.07 + 0.25 * st(t, 21.2, 23.6); return k * Math.sin((t - 19.6) * 2.35); };
export const pose = (id: number, t: number): Pose => {
  const p: Pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0.012 * Math.sin(t * 1.3) };
  const bob = 0.02 * Math.sin(t * 1.5);
  switch (id) {
    case 1: return { ...p, x: 3 - 1.2 * t, z: -16 + 4.2 * t, yaw: -0.42, roll: -0.05 + bob, pitch: 0.015 * Math.sin(t * 1.9) };
    case 2: { const u = st(t, 2.9, 7.9); return { ...p, y: -0.4 - 3.6 * u, yaw: -1.15, roll: -0.36 - 0.6 * u, pitch: -0.05 * u }; }
    case 8: return { ...p, roll: 0.02 * Math.sin(t * 1.6) };
    case 9: case 10: case 11: return { ...p, roll: rock(t) };
    case 12: return { ...p, roll: 0.24 * Math.sin((t - 19.6) * 2.35) * (1 - 0.35 * st(t, 26, 27.5)) };
    case 13: return { ...p, roll: 0.1 + 0.2 * st(t, 27.5, 28.9) + 0.03 * Math.sin(t * 3) };
    case 14: case 15: return { ...p, roll: 0.13 * Math.sin(t * 2.1) };
    case 18: return { ...p, x: 6 - 1.6 * (t - 38), yaw: -Math.PI / 2, roll: 0.02 + 0.05 * Math.exp(-Math.max(0, t - 38.75) * 2) * (t > 38.75 ? 1 : 0) };
    case 19: case 20: case 21: return { ...p, roll: bob - 0.02 };
    case 22: return { ...p, yaw: -0.3, x: 1, z: -8 + 1.5 * (t - 43.6), roll: -0.03 - 0.4 * st(t, 43.65, 44.4) };
    case 23: return { ...p, roll: -0.4 * (1 - st(t, 44.35, 45.0)) + 0.03 * Math.exp(-Math.max(0, t - 45)) * Math.sin((t - 45) * 6) };
    case 24: return { ...p, roll: -0.02 - 0.42 * st(t, 45.5, 46.7) };
    case 25: return { ...p, y: -0.2 - 0.9 * st(t, 46.8, 48.1), roll: -0.24 - 0.2 * st(t, 46.7, 48.1) };
    case 27: { const u = st(t, 49.3, 51.6); return { ...p, x: 4, y: -1.6 - 8.0 * u, z: -10, yaw: -Math.PI / 2, roll: -0.7 - 0.55 * u, pitch: 0.1 * u }; }
    case 29: return { ...p, x: 3, y: -17.5, z: -14, yaw: -Math.PI / 2 + 0.3, roll: -0.16, pitch: 0.05 };
    case 36: return { ...p, y: -9.5 + 8.3 * st(t, 67.3, 69.6), z: -6, yaw: -0.35, roll: -0.05 };
    default: return p;
  }
};
/** a point fixed to the ship -> the world */
export const W = (id: number, t: number, x: number, y: number, z: number): V3 => {
  const p = pose(id, t), cr = Math.cos(p.roll), sr = Math.sin(p.roll), cp = Math.cos(p.pitch), sp = Math.sin(p.pitch), cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
  const x1 = x * cr - y * sr, y1 = x * sr + y * cr, y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
  return [p.x + x1 * cy + z2 * sy, p.y + y2, p.z - x1 * sy + z2 * cy];
};

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const DAY = { sunAz: 140, sunEl: 40 }, GOLD = { sunAz: 140, sunEl: 22 };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "sea", "hook: under full sail", DAY],
  [139, "day", "sea", "she goes over", DAY],
  [236, "day", "sea", "Vasa: the golden stern", DAY],
  [262, "day", "rooms", "the king wants cannons"],
  [328, "day", "sea", "two whole decks", DAY],
  [374, "day", "rooms", "painted carvings"],
  [453, "day", "rooms", "one problem: top-heavy"],
  [525, "day", "sea", "the admiral's test", DAY],
  [585, "day", "sea", "thirty men sprint", DAY],
  [642, "day", "sea", "and back, and across", DAY],
  [696, "day", "sea", "the whole ship rolls", DAY],
  [764, "day", "sea", "make them stop", DAY],
  [831, "day", "sea", "she might tip over at the dock", DAY],
  [915, "day", "sea", "what did he do", DAY],
  [974, "day", "sea", "nothing", DAY],
  [997, "day", "rooms", "the king was waiting"],
  [1040, "day", "sea", "thousands on the shore", DAY],
  [1146, "day", "sea", "a salute", DAY],
  [1190, "day", "sea", "up go the sails", DAY],
  [1221, "day", "sea", "then came the wind", DAY],
  [1269, "day", "sea", "a breeze", DAY],
  [1308, "day", "sea", "she leaned over", DAY],
  [1332, "day", "sea", "she stood back up", DAY],
  [1364, "day", "sea", "she leaned again", DAY],
  [1400, "day", "sea", "the sea finds the ports", DAY],
  [1442, "lamp", "rooms", "the flood"],
  [1480, "day", "sea", "down she goes", DAY],
  [1528, "day", "sea", "in front of everybody", DAY],
  [1562, "golden", "sea", "about thirty died", GOLD],
  [1618, "day", "rooms", "whose fault"],
  [1674, "day", "rooms", "blame the shipbuilder"],
  [1720, "golden", "yard", "dead for a year", GOLD],
  [1766, "day", "rooms", "the king approved the plans"],
  [1838, "day", "rooms", "nobody punished"],
  [1888, "day", "deep", "in the dark mud"],
  [2013, "day", "sea", "1961", DAY],
  [2090, "day", "sea", "almost whole", DAY],
  [2134, "day", "hall", "her own museum"],
  [2198, "day", "hall", "a million visitors"],
  [2282, "day", "hall", "she hasn't tipped over once"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [3, 4, 5, 6, 8, 16, 17, 19, 26, 27, 30, 32, 33, 35, 36, 38].includes(s.id)).map((s) => s.a);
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
const A = (x: number, y: number, z: number) => at3("sea", x, y, z);
const R = Rm;
/** a camera that rides on the ship: positions in ship coordinates, rolling with her (dir = -1 looking aft, +1 looking forward) */
const ride = (i: number, p0: V3, l0: V3, p1: V3, l1: V3, f0: number, f1: number, dir: -1 | 1, roll = 0, k = 1) => (f: number): Shot => {
  const u = glide((f - at(i)) / len(i)), p = lerp3(p0, p1, u), l = lerp3(l0, l1, u), t = f / FPS, ps = pose(i, t);
  return { pos: W(i, t, ...p), look: W(i, t, ...l), fov: lerp(f0, f1, u), roll: roll + sway(f) - dir * ps.roll * k };
};
const H = (x: number, y: number, z: number) => at3("hall", x, y, z), Y = (x: number, y: number, z: number) => at3("yard", x, y, z), U = (x: number, y: number, z: number) => at3("deep", x, y, z);
const CAMF: ((f: number) => Shot)[] = [
  go(1, A(10.5, 1.3, 43), A(0.5, 12, 0), A(8.5, 1.8, 40), A(-0.5, 12.5, 0), 60, 60, -0.05),
  go(2, A(9, 4, 50), A(4.5, 8, 0), A(6, 2.6, 42), A(4.5, 6.2, 0), 56, 54, 0.05),
  go(3, A(-3.2, 3.0, -34), A(0, 7.2, -24), A(2.0, 9.6, -36.5), A(0, 8.6, -24), 50, 50, 0.03),
  go(4, R(0, 0.7, 1.6, 1.5), R(0, 0.06, 1.38, -1.9), R(0, 0.2, 1.7, 1.05), R(0, 0.05, 1.4, -1.9), 52, 49, -0.03),
  go(5, A(8.6, 1.0, 16), A(4.4, 3.1, 4), A(9.6, 1.7, 9), A(4.6, 3.2, -5), 56, 56, 0.04),
  go(6, R(2, -2.2, 1.35, 1.5), R(2, -0.95, 1.35, -1.9), R(2, -0.8, 1.6, 0.9), R(2, -0.95, 1.4, -1.9), 50, 47, 0.03),
  go(7, R(2, 1.9, 1.9, 0.9), R(2, 1.75, 1.35, -1.9), R(2, 1.7, 1.65, 0.3), R(2, 1.75, 1.35, -1.9), 50, 47, -0.03),
  ride(8, [2.2, DK + 1.0, 6.6], [0.6, DK + 1.7, -1], [1.0, DK + 1.35, 5.2], [0.55, DK + 1.55, -1], 50, 46, -1, 0.02),
  ride(9, [-2.7, DK + 0.6, 6.4], [-2.3, DK + 1.35, 0], [2.3, DK + 0.75, 6.2], [2.7, DK + 1.35, 0], 60, 58, -1),
  ride(10, [-0.8, DK + 4.9, -1.0], [0, DK + 0.1, 5.2], [0.8, DK + 4.5, -0.9], [0, DK + 0.2, 5.2], 64, 62, 1),
  go(11, A(3, 3.4, 52), A(-2.6, 10.5, 8), A(0, 2.4, 47), A(-2.4, 10.0, 8), 56, 56, 0.02),
  ride(12, [1.5, DK + 1.55, 3.0], [0.3, DK + 1.6, 0.4], [0.7, DK + 1.55, 2.3], [0.3, DK + 1.6, 0.4], 46, 44, -1, 0.03, 0.55),
  go(13, A(-15.4, QY + 0.7, 21.5), A(-9.5, 7.5, 6), A(-14.4, QY + 0.9, 20.5), A(-10, 8.6, 6), 62, 62, -0.06),
  push(14, A(-10.2, QY + 1.6, 15.7), A(-10.0, QY + 1.62, 13), 0.004, 46, -0.03),
  go(15, A(-11.6, QY + 1.2, 18.6), A(-10.2, QY + 2.2, 11), A(-11.8, QY + 1.3, 19.4), A(-11.2, QY + 2.3, 11), 54, 54, 0.02),
  go(16, R(0, -1.0, 1.0, 0.5), R(0, 0.1, 1.45, -2.3), R(0, -0.4, 1.3, 0.1), R(0, 0.05, 1.5, -2.3), 50, 46, 0.03),
  go(17, A(-8, SY + 1.5, -30.4), A(-6.5, SY + 1.95, -37), A(5.5, SY + 1.8, -31.0), A(4.5, SY + 2.0, -37), 54, 56, 0.02),
  go(18, A(17, 2.4, 42), A(1.5, 11, 0), A(9, 3.2, 38), A(0, 10.6, 0), 60, 60, -0.03),
  ride(19, [2.6, DK + 0.9, 8.6], [0.2, DK + 9, 0], [1.4, DK + 1.2, 9.4], [0, DK + 13.5, 0], 62, 64, -1, 0.05),
  ride(20, [-1.6, DK + 1.2, 5.4], [0.1, DK + 1.9, -0.6], [-0.4, DK + 1.3, 4.4], [0.1, DK + 1.6, -0.6], 52, 50, -1, -0.03),
  ride(21, [0.5, DK + 1.55, 2.9], [0.1, DK + 1.6, 0], [0.25, DK + 1.6, 2.6], [0.1, DK + 1.62, 0], 46, 44, -1, 0.03),
  go(22, A(4, 1.6, 44), A(1, 13, 0), A(2.5, 1.3, 41), A(2.6, 12, 0), 60, 58),
  ride(23, [0.9, DK + 1.35, 4.2], [0.05, DK + 1.5, 0], [0.2, DK + 1.45, 3.7], [0.05, DK + 1.5, 0], 50, 48, -1, 0, 0.45),
  ride(24, [-2.4, DK + 1.9, 6.4], [0.8, DK + 0.9, -1], [-1.6, DK + 1.6, 6.0], [1.2, DK + 0.8, -1], 58, 60, -1, 0, 0.3),
  go(25, A(11.4, 1.7, 21), A(5.0, 2.6, 0), A(10.6, 1.4, 18), A(5.6, 2.2, 0), 54, 54, 0.05),
  go(26, R(1, -0.6, 1.5, 2.3), R(1, 0.05, 1.2, -3), R(1, 0.05, 1.6, 1.9), R(1, 0.02, 1.25, -3), 58, 56, 0.09),
  go(27, A(9, 6, 42), A(3, 8, -10), A(5, 4.4, 38), A(3, 6, -10), 58, 56, 0.04),
  go(28, A(1.8, SY + 1.5, -30.8), A(0.2, SY + 1.55, -37), A(0.9, SY + 1.6, -32.0), A(0.2, SY + 1.6, -37), 52, 48, -0.03),
  go(29, A(-1.6, 1.0, 11), A(1.4, 5.6, -10), A(0.2, 1.4, 9.8), A(1.4, 6.0, -10), 56, 56, 0.02),
  go(30, R(3, -0.7, 1.75, 3.5), R(3, 0, 1.45, -2.2), R(3, 0.4, 1.65, 2.9), R(3, 0, 1.45, -2.2), 56, 54, 0.02),
  go(31, R(3, 0.35, 1.55, 2.95), R(3, -0.5, 1.22, -1.6), R(3, 0.0, 1.45, 2.5), R(3, -0.55, 1.2, -1.6), 55, 53, -0.04),
  go(32, Y(-1.2, 1.0, 4.0), Y(0.16, 0.92, -0.9), Y(-0.3, 1.2, 3.6), Y(0.2, 0.86, -0.9), 52, 51, 0.02),
  go(33, R(3, 0.6, 1.5, 1.2), R(3, 0, 1.26, -2.3), R(3, 0.1, 1.5, 0.75), R(3, 0, 1.24, -2.3), 48, 46, 0.03),
  go(34, R(3, -0.9, 1.35, 1.6), R(3, 0, 1.45, -2.2), R(3, 0.3, 1.7, 2.3), R(3, 0, 1.4, -2.2), 54, 56, -0.02),
  go(35, U(24, 14, 38), U(4.5, 5, 6), U(17, 8, 39), U(4, 5.4, 6), 58, 58, 0.03),
  go(36, A(7, 2.4, 42), A(-0.5, 7, 0), A(3, 1.8, 38), A(-1.6, 6.6, 0), 58, 58, -0.02),
  go(37, A(-11.7, 3.0, 25.4), A(-11.27, 3.1, 20), A(-11.1, 3.1, 24.7), A(-11.27, 3.15, 20), 50, 48, 0.03),
  go(38, H(-11, 1.8, 27), H(0, 10, -2), H(-6, 4.4, 30), H(0, 11, -2), 62, 62, 0.02),
  go(39, H(-3.8, 2.0, 22.4), H(-1.4, 2.6, 12), H(3.2, 2.1, 21.8), H(1.6, 2.8, 12), 54, 54, -0.02),
  (f) => { const u = glide((f - at(40)) / 40), w = glide((f - at(40) - 70) / 90); return { pos: H(lerp(0.6, 0.3, u) - 1.95 * w, lerp(1.6, 1.7, u) + 1.0 * w, lerp(17.6, 17.2, u) + 9 * w), look: H(lerp(0.08, 0.12, u), lerp(1.5, 1.6, u) + 6.6 * w, 13 - 10 * w), fov: lerp(48, 47, u) + 13 * w, roll: sway(f) + 0.03 * (1 - u) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[4.75, 0.9], [9.5, 0.6], [11.2, 0.5], [11.7, 0.5], [16.6, 0.8], [27.07, 0.7], [38.83, 1.0], [39.05, 0.8], [39.25, 0.8], [48.2, 1.0], [49.42, 1.0], [55.88, 0.5], [57.4, 0.6], [68.52, 0.5], [77.9, 0.4]];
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
const CINF = [0.25, 4, 3.5, 2.4, 3, 2, 2, 2.4, 2, 2.4, 1.6, 2.4, 1.4, 2.2, 3, 2.4, 3, 4, 3, 2.6, 2, 4, 2.4, 3, 2.6, 2.4, 4, 2.6, 3.5, 2.6, 2.4, 2.4, 2.2, 2.6, 1.6, 0.25, 2.2, 2, 2, 2.6];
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
