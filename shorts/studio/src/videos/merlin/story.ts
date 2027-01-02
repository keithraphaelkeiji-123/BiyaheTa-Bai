// "The Man Who Skated Into a Mirror" (Joseph Merlin, London, about 1770): timeline, places, cameras and lens, timed to the voice
// (shorts/merlin/voice/captions.json, ElevenLabs Adam, 65.9 s). Clean cuts, a new framing about every 2 s, moves land and hold.
export const FPS = 30;
export const TOTAL = 1998; // 66.6 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "ball" | "mir" | "street" | "shop" | "luck" | "doc" | "hall" | "bed" | "room" | "park" | "front";
export const INSIDE: Record<string, boolean> = { ball: true, mir: true, shop: true, luck: true, hall: true, bed: true, room: true };
export const ORIGIN = Object.fromEntries((["ball", "mir", "street", "shop", "luck", "doc", "hall", "bed", "room", "park", "front"] as Set[]).map((k, i) => [k, [6000 * i, 0, 0]])) as Record<Set, V3>;
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; room?: number; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "lamp", "ball", "hook: he rolls into a fancy party"],
  [56, "lamp", "ball", "playing the violin"],
  [98, "lamp", "ball", "on wheels"],
  [133, "lamp", "ball", "and he could not stop"],
  [186, "day", "street", "London, about 250 years ago"],
  [269, "day", "shop", "Joseph Merlin was an inventor"],
  [335, "day", "shop", "and he loved to show off"],
  [393, "day", "luck", "as Lady Luck"],
  [459, "day", "luck", "with her wheel of fortune"],
  [513, "night", "doc", "as a doctor"],
  [568, "night", "doc", "gave the dancers electric shocks"],
  [646, "day", "hall", "but one night, he brought something new"],
  [714, "day", "hall", "shoes"],
  [742, "day", "hall", "with little metal wheels"],
  [798, "lamp", "shop", "he had thought of everything"],
  [873, "day", "hall", "except how to turn"],
  [915, "day", "hall", "and how to stop"],
  [952, "lamp", "ball", "in he came, playing away"],
  [1018, "lamp", "mir", "straight ahead hung a mirror"],
  [1074, "lamp", "mir", "worth five hundred pounds"],
  [1124, "lamp", "ball", "crash"],
  [1186, "lamp", "mir", "the mirror broke"],
  [1220, "lamp", "mir", "the violin broke"],
  [1259, "day", "bed", "Merlin was badly hurt"],
  [1327, "day", "shop", "but then"],
  [1364, "day", "shop", "Merlin put wheels on a chair"],
  [1411, "day", "room", "for people who could not walk"],
  [1462, "day", "park", "two small handles"],
  [1542, "day", "park", "and you drive yourself"],
  [1592, "day", "park", "it rolled"],
  [1621, "day", "park", "it turned"],
  [1652, "lamp", "mir", "and this time"],
  [1681, "lamp", "ball", "it stopped"],
  [1724, "day", "street", "for almost a hundred years"],
  [1752, "golden", "street", "years go by"],
  [1778, "day", "front", "the Merlin chair"],
  [1845, "day", "park", "the man who could not stop"],
  [1900, "day", "park", "got everyone else moving"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 132, sunEl: 50, ...o }));
/** short dissolves only where time or place jumps; everything else is a clean cut */
export const XFADE: Record<number, number> = Object.fromEntries([5, 12, 15, 18, 24, 27, 34, 35, 36, 37].map((i) => [i, 6]));
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** how he rolls: z along the ballroom in each shot (cast and camera share these) */
export const Z1 = (f: number) => -8 + 0.105 * f, Z2 = (f: number) => -7.4 + 0.1 * (f - 56);
/** the close-up of the wheels: he crosses the picture; and the chair on its way to the new mirror */
export const X3 = (f: number) => -2.4 + 0.11 * (f - 98), Z32 = (f: number) => -4 - 0.2 * (f - 1652);
export const Z4 = (f: number) => -10 + 10.9 * clamp01((f - 133) / 52), Z18 = (f: number) => -19.2 + 0.115 * Math.max(0, f - 958), Z19 = (f: number) => -1 - 0.11 * (f - 1018);
/** the crash: he reaches the glass at 1148 */
export const HIT = 1148, Z21 = (f: number) => (f >= HIT ? 2.96 : 2.96 - 0.3 * (HIT - f) - 0.0025 * (HIT - f) ** 2);
export const Z29 = (f: number) => -6.4 + 0.062 * (f - 1542), X30 = (f: number) => -3 + 0.17 * (f - 1592);
/** the chair in front of the new mirror: brakes, and stands still at 1696 */
export const Z33 = (f: number) => 2.36 - 4.6 * (1 - clamp01((f - 1681) / 15)) ** 2;
export const Z37 = (f: number) => -8 + 0.085 * (f - 1845);
/** the last picture: the chairs brake at 1944, he does not */
export const BRAKE = 1936, Z38 = (f: number) => (f < BRAKE ? -4.65 + 0.0936 * (f - 1900) : -1.28 + 0.6 * (1 - Math.exp(-(f - BRAKE) / 5)));
export const HIT2 = 1955, ZM = (f: number) => (f < BRAKE ? Z38(f) - 1.5 : Math.min(2.02, Z38(BRAKE) - 1.5 + 0.212 * (f - BRAKE) + 0.0024 * (f - BRAKE) ** 2));
/** the close look at one handle starts here (inside shot 28) */
export const MACRO = 1498;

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
export const DX: Record<number, number> = {};
const mv = (set: Set, i: number, p0: V3, l0: V3, p1: V3, l1: V3, fov: number, n: number, d = 0, roll = 0) => (f: number): Shot => {
  const o = ORIGIN[set], w = (v: V3): V3 => [v[0] + o[0] + (DX[i] ?? 0), v[1] + o[1], v[2] + o[2]], c = crane(f, at(i) + d, n, w(p0), w(l0), w(p1), w(l1), fov, fov, roll), k = 1 - 0.0004 * (f - at(i)), dx = 0.05 * Math.sin((f - at(i)) * 0.035);
  return { ...c, pos: [c.look[0] + (c.pos[0] - c.look[0]) * k + dx, c.look[1] + (c.pos[1] - c.look[1]) * k, c.look[2] + (c.pos[2] - c.look[2]) * k], roll: roll + sway(f) };
};
const free = (set: Set, P: (f: number) => V3, L: (f: number) => V3, fov = 50, roll = 0) => (f: number): Shot => { const o = ORIGIN[set][0], p = P(f), l = L(f); return { pos: [p[0] + o, p[1], p[2]], look: [l[0] + o, l[1], l[2]], fov, roll: roll + sway(f) }; };
const g2 = (f: number, a: number, n: number) => glide((f - a) / n);
const CAMF: ((f: number) => Shot)[] = [
  free("ball", (f) => [lerp(0.7, 0.2, g2(f, 0, 40)), lerp(0.7, 1.0, g2(f, 0, 40)), Z1(f) + lerp(2.7, 3.2, g2(f, 0, 40))], (f) => [0, 1.02, Z1(f)], 50, -0.02),
  free("ball", (f) => [lerp(-0.6, 0.15, g2(f, 56, 26)), 1.4, Z2(f) + 2.1], (f) => [0.08, 1.27, Z2(f)], 50, 0.02),
  free("ball", (f) => [X3(f) + lerp(0.5, 0.12, g2(f, 98, 20)), 0.42, 1.95], (f) => [X3(f) + 0.06, 0.42, 0], 50),
  free("ball", (f) => [lerp(0.4, 0.05, g2(f, 133, 26)), lerp(1.7, 1.35, g2(f, 133, 40)), 3.0], (f) => [0, lerp(1.5, 1.25, g2(f, 140, 40)), 0], 50, 0.02),
  mv("street", 5, [0.7, 4.2, 11], [0, 5.4, -8], [0.1, 1.6, 6.0], [0, 2.0, -3], 50, 42),
  mv("shop", 6, [-0.9, 1.7, 4.8], [0.1, 1.5, -0.4], [0.05, 1.55, 3.7], [0.04, 1.42, -0.2], 50, 28),
  mv("shop", 7, [0.3, 1.3, 3.0], [0, 1.45, 0], [0, 1.5, 4.5], [0, 1.65, -0.4], 50, 22),
  mv("luck", 8, [0.6, 0.9, 3.3], [0, 1.15, 0], [0.05, 1.35, 3.9], [0, 1.25, -0.1], 50, 24),
  mv("luck", 9, [-0.6, 1.7, 5.0], [0.1, 1.7, -0.6], [0, 1.55, 4.4], [0, 1.6, -0.6], 50, 20),
  mv("doc", 10, [0.7, 1.6, 3.8], [0, 1.45, 0], [0.1, 1.4, 2.9], [0.02, 1.36, 0], 50, 24),
  mv("doc", 11, [-0.9, 1.4, 4.0], [-0.4, 1.35, 0], [0.05, 1.4, 4.75], [0.03, 1.38, -0.2], 50, 26),
  mv("hall", 12, [0.8, 1.7, 4.6], [0, 1.45, -0.3], [0.1, 1.5, 3.6], [0, 1.35, -0.1], 50, 28),
  mv("hall", 13, [0.1, 1.4, 3.1], [0, 1.4, 0], [0, 1.45, 2.95], [0, 1.45, 0], 50, 14),
  mv("hall", 14, [0.35, 1.05, 2.7], [0, 0.95, 0], [0.02, 0.98, 2.15], [0, 0.93, 0], 50, 20),
  mv("shop", 15, [-0.6, 1.7, 4.6], [0, 1.55, -0.4], [0.04, 1.55, 3.85], [0, 1.5, -0.4], 50, 28),
  mv("hall", 16, [-0.2, 1.6, 5.0], [-0.1, 1.55, -0.6], [0.15, 1.6, 4.8], [0.15, 1.55, -0.6], 50, 30, 6),
  mv("hall", 17, [0.4, 0.9, 3.9], [0.3, 1.15, 0], [-0.1, 0.95, 3.8], [-0.1, 1.15, 0], 50, 26, 2, -0.02),
  free("ball", (f) => [lerp(0.5, 0.05, g2(f, 952, 36)), lerp(3.4, 1.9, g2(f, 952, 40)), lerp(-7.4, -9.2, g2(f, 952, 40))], (f) => [0, lerp(2.4, 1.75, g2(f, 952, 40)), -18]),
  free("mir", (f) => [lerp(0.8, 0.22, g2(f, 1018, 30)), lerp(1.3, 2.0, g2(f, 1018, 34)), Z19(f) + 3.1], (f) => [0.12, lerp(1.5, 2.2, g2(f, 1018, 34)), Z19(f) - 6]),
  free("mir", (f) => [lerp(0.5, 0.06, g2(f, 1074, 26)), lerp(2.3, 1.85, g2(f, 1074, 26)), lerp(-11.4, -13.4, g2(f, 1074, 44))], () => [0.02, 2.0, -19.8]),
  free("ball", () => [0, 1.42, 4.5], () => [0, 1.36, 0]),
  free("mir", (f) => [lerp(0.12, 0, g2(f, 1186, 20)), 1.6, lerp(-13.2, -12.6, g2(f, 1186, 22))], () => [0, 1.95, -19.8]),
  free("mir", (f) => [lerp(0.4, 0.04, g2(f, 1220, 18)), 1.0, lerp(-13.9, -14.4, g2(f, 1220, 20))], () => [0, 0.98, -17.4]),
  mv("bed", 24, [0.9, 1.9, 4.8], [0, 1.45, -0.6], [0.06, 1.6, 4.3], [0.02, 1.35, -0.5], 50, 30),
  mv("shop", 25, [-0.7, 0.9, 3.7], [-0.1, 1.1, 0], [0, 1.25, 3.1], [0.02, 1.2, 0], 50, 20),
  mv("shop", 26, [0.8, 1.5, 4.3], [0.1, 1.2, 0], [0.14, 1.35, 4.15], [0.12, 1.2, 0], 50, 12),
  mv("room", 27, [-0.9, 1.7, 4.6], [0, 1.45, -0.8], [0, 1.45, 3.7], [0, 1.3, -0.5], 50, 28),
  (f) => (f < MACRO ? mv("park", 28, [0.5, 1.5, 3.3], [0, 1.05, 0], [0.02, 1.25, 2.75], [0, 1.02, 0], 50, 20)(f) : mv("park", 28, [0.46, 0.98, 1.66], [0.24, 0.69, 0], [0.34, 0.92, 1.52], [0.24, 0.68, 0], 50, 14, MACRO - 1462)(f)),
  free("park", (f) => [lerp(-0.25, 0.04, g2(f, 1542, 26)), lerp(1.0, 1.35, g2(f, 1542, 26)), Z29(f) + lerp(2.8, 3.4, g2(f, 1542, 26))], (f) => [0.02, 1.08, Z29(f)]),
  free("park", (f) => [X30(f) + 0.06, 1.1, 4.2], (f) => [X30(f) + 0.04, 1.12, 0]),
  mv("park", 31, [0, 3.2, 4.2], [0, 0.9, -0.2], [0, 2.9, 4.4], [0, 0.95, -0.3], 50, 12),
  free("mir", (f) => [lerp(0.7, 0.24, g2(f, 1652, 20)), 1.85, Z32(f) + 3.4], (f) => [0.12, 2.0, Z32(f) - 6]),
  free("ball", () => [0, 1.42, 4.5], () => [0, 1.36, 0]),
  mv("street", 34, [0, 1.45, 5.5], [0, 1.6, -2], [0, 1.45, 5.4], [0, 1.6, -2], 50, 30),
  mv("street", 35, [0, 1.45, 5.42], [0, 1.6, -2], [0, 1.45, 5.32], [0, 1.6, -2], 50, 30),
  mv("front", 36, [0.8, 1.4, 6.4], [0, 2.1, -2], [0, 1.6, 5.2], [0, 1.95, -2], 50, 28),
  free("park", (f) => [lerp(0.6, 0.1, g2(f, 1845, 30)), lerp(0.7, 1.15, g2(f, 1845, 30)), Z37(f) + 3.1], (f) => [0.03, 1.1, Z37(f)], 50, -0.02),
  free("park", (f) => [lerp(-0.4, 0, g2(f, 1900, 30)), lerp(1.7, 1.9, g2(f, 1900, 34)), lerp(0.4, 3.6, g2(f, 1900, 36))], (f) => [0, lerp(1.05, 1.15, g2(f, 1900, 36)), lerp(-4.6, -1.6, g2(f, 1900, 36))]),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[346, 0.8], [499, 1.2], [606, 1], [618, 1], [630, 1], [900, 1.2], [HIT, 3.2], [HIT + 7, 1.6], [1208, 0.8], [1240, 1], [1375, 0.8], [1381, 0.7], [1389, 1], [1696, 0.6], [1938, 0.6], [1955, 2.8], [1962, 1.2]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / hh) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([2, 14, 28]), FLAT = new globalThis.Set([21, 33, 38]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: FLAT.has(id) ? 0 : CLOSE.has(id) ? 1.6 : 0.8 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
