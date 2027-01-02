// "The Man Who Sucked a Chair" (Hubert Cecil Booth, London 1901 and 1902): timeline, places, cameras and lens, timed to the voice
// (shorts/booth/voice/captions.json, ElevenLabs Adam, 65.2 s). Clean cuts, a new framing about every 2 s, moves land and hold.
export const FPS = 30;
export const TOTAL = 1972; // 65.7 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "rest" | "stage" | "stalls" | "street" | "shop" | "house" | "parlor" | "out" | "abbey" | "palace" | "modern";
export const INSIDE: Record<string, boolean> = { rest: true, stage: true, stalls: true, shop: true, parlor: true, abbey: true, modern: true };
export const ORIGIN = Object.fromEntries((["rest", "stage", "stalls", "street", "shop", "house", "parlor", "out", "abbey", "palace", "modern"] as Set[]).map((k, i) => [k, [6000 * i, 0, 0]])) as Record<Set, V3>;
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; room?: number; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "rest", "hook: he sucked a restaurant chair"],
  [60, "day", "rest", "with his mouth"],
  [100, "day", "rest", "he nearly choked"],
  [160, "day", "street", "London, 1901"],
  [222, "day", "stage", "cleaning machines blew the dust away"],
  [294, "day", "stage", "it flew up"],
  [324, "day", "stalls", "and came right back down"],
  [380, "day", "stalls", "an engineer named Hubert Booth"],
  [446, "day", "stage", "asked the inventor"],
  [488, "day", "stage", "why not suck it up instead"],
  [552, "day", "stage", "impossible"],
  [588, "day", "stage", "said the inventor"],
  [624, "day", "stage", "and he walked away"],
  [670, "day", "rest", "so Booth went to a restaurant"],
  [730, "day", "rest", "he put his lips on a chair"],
  [780, "day", "rest", "and he breathed in"],
  [830, "day", "rest", "a mouthful of dust"],
  [886, "day", "rest", "it worked"],
  [924, "lamp", "shop", "so he built a machine"],
  [966, "day", "street", "as big as a van"],
  [1005, "day", "street", "horses pulled it"],
  [1046, "day", "house", "it stayed in the street"],
  [1086, "day", "house", "and long hoses went in"],
  [1130, "day", "parlor", "through the windows"],
  [1174, "day", "house", "it was so loud"],
  [1216, "day", "street", "it scared other horses"],
  [1266, "day", "street", "Booth got fined"],
  [1312, "day", "parlor", "rich ladies loved it"],
  [1372, "day", "parlor", "they threw tea parties"],
  [1428, "day", "parlor", "watch their carpets get clean"],
  [1488, "day", "out", "then, in 1902"],
  [1550, "day", "abbey", "a new king was about to be crowned"],
  [1622, "day", "abbey", "Booth cleaned the carpet under the throne"],
  [1704, "day", "palace", "the palace wanted one, too"],
  [1772, "day", "street", "he called it the vacuum cleaner"],
  [1840, "golden", "modern", "and it all started"],
  [1888, "day", "rest", "when one man kissed a chair"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 132, sunEl: 50, ...o }));
/** short dissolves only where time or place jumps; everything else is a clean cut */
export const XFADE: Record<number, number> = Object.fromEntries([4, 14, 19, 28, 31, 36, 37].map((i) => [i, 6]));
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** the horses pull the machine; a cab horse bolts */
export const vanX = (f: number) => -2.6 + 0.075 * (f - 1005);
export const boltX = (f: number) => (f < 1236 ? 0 : -0.03 * (f - 1236) - 0.0014 * (f - 1236) ** 2);
/** the hose's end comes in through the window */
export const noseIn = (f: number) => glide((f - 1132) / 22);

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
const CAMF: ((f: number) => Shot)[] = [
  mv("rest", 1, [0.9, 1.45, 4.4], [0.1, 1.45, 0], [0.15, 1.5, 3.5], [0.05, 1.45, 0], 50, 26, 0, -0.02),
  mv("rest", 2, [0.3, 1.45, 3.0], [0.0, 1.42, 0], [0.05, 1.42, 2.5], [-0.04, 1.38, 0], 46, 16),
  mv("rest", 3, [-0.3, 1.5, 3.4], [0, 1.45, 0], [0.1, 1.6, 4.3], [0, 1.5, 0], 50, 22, 10, 0.02),
  mv("street", 4, [2.0, 3.8, 10.5], [0, 3.6, -8], [0.3, 1.6, 7.0], [0, 2.0, -3], 50, 32),
  mv("stage", 5, [-1.0, 1.6, 5.6], [0.1, 1.9, -0.6], [0.1, 1.7, 5.0], [0, 1.95, -0.6], 50, 26),
  mv("stage", 6, [0.2, 1.5, 4.6], [0, 1.9, -0.6], [0, 1.4, 5.6], [0, 2.45, -0.6], 52, 16),
  mv("stalls", 7, [0, 2.2, 5.4], [0, 2.4, 0], [0.1, 1.9, 4.9], [0, 1.55, 0], 52, 26),
  mv("stalls", 8, [0.8, 1.7, 4.0], [0, 1.7, 0], [0.1, 1.65, 3.2], [0, 1.6, 0], 50, 28),
  mv("stage", 9, [1.4, 1.6, 4.8], [0, 1.9, -0.2], [0.2, 1.8, 4.1], [0, 1.95, -0.2], 50, 22),
  mv("stage", 10, [-0.5, 1.9, 4.2], [0, 1.95, 0], [0.05, 1.95, 3.7], [0.02, 1.95, 0], 48, 20),
  mv("stage", 11, [0.2, 1.8, 3.0], [0, 2.05, 0], [0, 1.85, 2.0], [0, 2.0, 0], 50, 8),
  mv("stage", 12, [-0.5, 1.5, 4.0], [0, 1.9, 0], [-0.1, 1.6, 4.3], [0, 1.95, 0], 52, 16, 0, 0.03),
  mv("stage", 13, [0.6, 1.7, 5.2], [0.2, 1.9, -0.4], [-0.2, 1.75, 4.3], [-0.15, 1.95, -0.2], 50, 30),
  mv("rest", 14, [-1.2, 1.7, 6.4], [0, 1.95, -2], [0.1, 1.6, 5.2], [0, 1.95, -1.4], 52, 32),
  mv("rest", 15, [0.8, 0.75, 3.4], [0.1, 1.3, 0], [0.2, 0.95, 2.7], [0.02, 1.4, 0], 50, 24, 0, 0.03),
  mv("rest", 16, [0.1, 1.5, 3.4], [0, 1.5, 0], [0.1, 1.6, 4.4], [0, 1.5, -0.4], 52, 18),
  mv("rest", 17, [0.3, 1.6, 2.6], [0, 1.3, 0], [0.05, 1.55, 2.15], [0, 1.24, 0], 48, 16),
  mv("rest", 18, [0, 1.7, 3.1], [0, 1.65, 0], [0.1, 1.5, 4.1], [0, 1.6, -0.2], 50, 14, 2),
  mv("shop", 19, [-1.1, 1.6, 4.9], [0.1, 1.5, -0.6], [0.1, 1.6, 4.0], [0, 1.5, -0.4], 50, 26),
  mv("street", 20, [-0.2, 1.4, 4.6], [-0.4, 1.4, 0], [0.4, 1.2, 8.0], [0, 2.0, -1], 52, 22),
  (f) => { const o = ORIGIN.street[0], x = vanX(f); return { pos: [o + x * 0.95 + 2.6, lerp(0.9, 1.4, glide((f - 1005) / 24)), 8.6], look: [o + x * 0.98 + 2.45, 1.85, -0.6], fov: 50, roll: 0.015 }; },
  mv("house", 22, [1.6, 1.4, 6.6], [0.1, 1.5, 0], [0.3, 1.5, 5.4], [0, 1.45, 0], 50, 24),
  mv("house", 23, [0.2, 1.3, 6.2], [0.1, 1.5, 0], [0.1, 2.3, 6.8], [0, 2.68, -1], 50, 30, 4),
  mv("parlor", 24, [-0.6, 1.6, 4.4], [0.1, 1.8, -1.2], [0.1, 1.65, 4.0], [0.05, 1.7, -1.2], 50, 22),
  mv("house", 25, [-0.8, 2.0, 7.4], [0, 2.4, -1], [0.1, 1.9, 7.0], [0, 2.35, -1], 52, 20),
  mv("street", 26, [0.6, 1.3, 5.2], [0.3, 1.6, 0], [-0.4, 1.4, 6.4], [-0.45, 1.6, 0], 52, 26, 16, -0.02),
  mv("street", 27, [0.5, 1.6, 4.0], [0, 1.6, 0], [0.1, 1.55, 3.4], [0, 1.55, 0], 50, 20),
  mv("parlor", 28, [1.0, 1.6, 5.0], [0, 1.6, -0.4], [0.1, 1.6, 4.0], [0, 1.6, -0.4], 50, 28),
  mv("parlor", 29, [-0.6, 1.3, 4.2], [0, 1.3, 0], [0.05, 1.4, 4.9], [0, 1.35, 0], 50, 22),
  mv("parlor", 30, [0, 3.3, 3.9], [0, 0.8, 0], [0.1, 2.9, 3.4], [0.05, 0.8, 0.1], 50, 24),
  mv("out", 31, [1.6, 1.0, 9.0], [0, 5.0, -10], [0.2, 1.5, 6.2], [0, 2.9, -6], 54, 32),
  mv("abbey", 32, [0.3, 1.8, 3.0], [0, 1.9, 0], [0.1, 1.7, 4.3], [0, 1.9, -0.4], 50, 26, 6),
  mv("abbey", 33, [-1.4, 1.6, 6.6], [0, 2.4, -1], [0, 1.6, 5.0], [0, 1.85, -0.6], 50, 34),
  mv("palace", 34, [1.2, 1.4, 6.8], [0, 2.4, -3], [0.1, 1.6, 5.3], [0, 2.05, -2], 52, 26),
  mv("street", 35, [0.3, 1.7, 5.6], [0.1, 1.95, -0.6], [0.0, 1.6, 7.3], [-0.1, 1.95, -1], 52, 20, 22),
  mv("modern", 36, [0.9, 1.1, 5.0], [0, 1.2, 0], [0.1, 1.4, 4.2], [0, 1.3, 0], 50, 24),
  mv("rest", 37, [0.1, 1.5, 4.6], [0, 1.5, 0], [0.02, 1.42, 2.8], [-0.1, 1.46, 0], 48, 26, 4),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[104, 1.2], [128, 1], [344, 1.4], [556, 1.4], [600, 1], [890, 1.4], [936, 0.8], [950, 0.8], [980, 1.2], [1176, 1], [1186, 1], [1196, 1], [1206, 1], [1236, 1.4], [1284, 0.9], [1804, 1.4], [1914, 1]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / hh) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([2, 10, 11, 17, 37]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: CLOSE.has(id) ? 1.8 : 0.9 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
