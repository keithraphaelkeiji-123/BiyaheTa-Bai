// "The Subway Hidden Under Broadway" (Alfred Ely Beach, New York 1868-1912): timeline, places, cameras and lens, timed to the
// voice (shorts/subway/voice/captions.json, ElevenLabs Adam, 64.1 s). Clean cuts, a new framing about every 2 s, moves land and hold.
export const FPS = 30;
export const TOTAL = 1924; // 64.13 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "cellar" | "office" | "post" | "cut" | "station" | "tunnel" | "stock" | "street";
export const INSIDE: Record<string, boolean> = { cellar: true, office: true, post: true, station: true, tunnel: true, stock: true };
export const ORIGIN = Object.fromEntries((["cellar", "office", "post", "cut", "station", "tunnel", "stock", "street"] as Set[]).map((k, i) => [k, [6000 * i, 0, 0]])) as Record<Set, V3>;
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
export const XFADE: Record<number, number> = {};
export const FLASH_AT = -100;

// ---------------- shots: start in seconds (the voice's word onsets, captions.json) ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; room?: number; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string][] = [
  [0.00, "lamp", "cellar", "hook: Beach swings a pick under the shop"],
  [2.60, "lamp", "cellar", "in secret: he peeks out of the hole"],
  [4.34, "lamp", "cellar", "sounds like a joke: arms wide on the stairs"],
  [5.75, "lamp", "cellar", "it isn't: the rails at ground level"],
  [6.65, "day", "office", "you see, in 1868: the model tube"],
  [9.83, "day", "office", "a subway that ran on air: the model car"],
  [12.13, "day", "office", "Boss Tweed blocked his charter"],
  [14.31, "day", "office", "so Beach found a loophole: taps his temple"],
  [16.38, "day", "post", "a pneumatic mail tube under the street"],
  [19.96, "day", "office", "lawmakers gave the green light"],
  [21.91, "day", "post", "but the mail was never the point"],
  [23.98, "lamp", "tunnel", "a passenger car instead"],
  [26.65, "lamp", "tunnel", "air from a giant fan pushed it along"],
  [29.57, "lamp", "tunnel", "flip the fan, and it pulled the car back"],
  [32.47, "day", "cut", "the tunnel under a rented storefront"],
  [37.26, "lamp", "station", "a fountain and a grand piano"],
  [40.39, "lamp", "station", "February 26, 1870: he invited guests down"],
  [45.01, "lamp", "station", "they braced for a hard blast"],
  [47.35, "lamp", "station", "they got a faint breeze"],
  [49.18, "day", "stock", "the money dried up in the 1873 crash"],
  [52.72, "lamp", "tunnel", "the tunnel was sealed"],
  [55.73, "golden", "street", "until 1912"],
  [57.70, "lamp", "tunnel", "subway workers broke into it"],
  [59.71, "lamp", "tunnel", "the car was still there"],
  [61.07, "lamp", "tunnel", "largely undamaged"],
  [62.69, "lamp", "station", "and so was the piano"],
];
export const SHOTS: ShotDef[] = L0.map(([sec, light, set, what], i) => ({
  id: i + 1, a: Math.round(sec * FPS), b: i + 1 < L0.length ? Math.round(L0[i + 1][0] * FPS) : TOTAL, light, set, what, sunAz: 132, sunEl: 50,
}));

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
  mv("cellar", 1, [0.5, 1.3, 1.5], [-0.3, 1.0, -1.6], [0.3, 1.4, 1.1], [-0.3, 1.0, -1.6], 46, 40, 0, -0.02),
  mv("cellar", 2, [0.1, 1.3, 1.8], [-0.4, 1.0, -2.2], [0.0, 1.3, 1.4], [-0.4, 1.0, -2.2], 46, 16),
  mv("cellar", 3, [2.2, 0.7, 2.6], [-0.5, 1.6, -2.2], [1.6, 0.8, 1.4], [-0.6, 1.6, -2.2], 50, 22),
  mv("cellar", 4, [0.4, 0.9, 0.0], [0.0, 0.95, -3.4], [0.2, 0.95, -0.3], [0.0, 0.95, -3.4], 40, 20),
  mv("office", 5, [1.0, 1.5, 4.2], [-0.6, 1.2, -2.4], [0.6, 1.6, 3.8], [-0.6, 1.2, -2.6], 50, 34),
  mv("office", 6, [-0.2, 1.4, 4.0], [-1.0, 1.0, -1.6], [0.0, 1.45, 3.8], [-0.9, 1.0, -1.5], 50, 22),
  mv("office", 7, [0.2, 1.4, 2.8], [1.1, 1.1, -1.4], [0.0, 1.5, 2.6], [1.1, 1.1, -1.4], 46, 26),
  mv("office", 8, [0.2, 1.65, 2.6], [-0.5, 1.2, -2.5], [0.3, 1.7, 1.9], [-0.5, 1.2, -2.5], 44, 18),
  mv("post", 9, [-2.6, 1.5, 2.6], [-0.3, 1.3, -3.6], [-1.8, 1.5, 2.2], [-0.3, 1.3, -3.6], 46, 44),
  mv("office", 10, [0.0, 2.7, 4.6], [0, 1.2, -3.0], [0.5, 2.3, 3.8], [0, 1.2, -3.0], 52, 30),
  mv("post", 11, [1.4, 1.0, 2.2], [0.2, 1.0, -1.6], [1.0, 1.1, 1.9], [0.2, 1.0, -1.6], 46, 24),
  mv("tunnel", 12, [1.2, 1.5, 5.6], [0, 1.2, -1.0], [0.9, 1.5, 5.4], [0, 1.2, -2.0], 58, 36),
  mv("tunnel", 13, [0.6, 1.8, 4.2], [0, 2.1, -12], [0.4, 1.9, 4.0], [0, 2.1, -12], 56, 30),
  mv("tunnel", 14, [0.5, 1.7, 3.0], [1.0, 1.35, 0.6], [0.2, 1.9, 3.8], [0.0, 1.4, -4.0], 46, 56),
  mv("cut", 15, [-3.5, 2.2, 12.0], [-12.0, 1.6, -9.8], [-4.4, 2.1, 9.7], [-12.4, 1.5, -9.8], 50, 80),
  mv("station", 16, [0.8, 1.7, 4.4], [-2.2, 1.1, -3.8], [0.2, 1.7, 3.6], [-2.9, 1.0, -5.0], 52, 70),
  mv("station", 17, [0.0, 1.6, 3.2], [0.0, 1.5, -2.6], [0.3, 1.7, 2.7], [0.0, 1.5, -2.6], 50, 46),
  mv("station", 18, [-0.8, 1.3, 3.0], [0.2, 1.3, -2.0], [-0.5, 1.4, 2.6], [0.2, 1.3, -2.0], 48, 24),
  mv("station", 19, [0.2, 1.1, 3.6], [0.0, 0.6, -1.0], [0.1, 1.1, 3.4], [0.0, 0.6, -1.2], 46, 40),
  mv("stock", 20, [-1.3, 0.7, 3.7], [0.6, 1.5, -2.0], [-0.7, 0.9, 2.8], [0.6, 1.5, -2.0], 50, 50),
  mv("tunnel", 21, [0.2, 1.6, 7.2], [0.0, 1.4, 2.2], [0.3, 1.6, 7.0], [0.0, 1.4, 2.2], 50, 50),
  mv("street", 22, [0, 2.1, 13], [0, 1.8, -6], [0.3, 1.6, 9.5], [0, 1.6, -6], 50, 50),
  mv("tunnel", 23, [-0.6, 1.5, 5.4], [0.2, 1.3, 2.0], [-0.4, 1.6, 5.2], [0.2, 1.3, 2.0], 52, 50),
  mv("tunnel", 24, [0.4, 1.5, 5.6], [-0.1, 1.3, -1.0], [0.2, 1.5, 5.3], [-0.1, 1.3, -1.0], 46, 30),
  mv("tunnel", 25, [0.0, 1.3, 2.9], [0, 1.2, -4.0], [-0.1, 1.3, 2.8], [0, 1.2, -4.0], 46, 20),
  mv("station", 26, [-0.4, 1.6, 2.4], [3.5, 1.2, -5.8], [0.8, 1.7, 1.8], [4.0, 1.0, -5.9], 50, 40),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[172, 1.2], [364, 1.4], [599, 1.0], [887, 1.4], [1350, 1.0], [1475, 1.2], [1731, 1.4]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / hh) * m], roll: c.roll + a * 0.004 };
};
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([2, 6, 8, 14, 19, 25]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: CLOSE.has(id) ? 1.8 : 0.9 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
