// "The Priest in the Silk Vest" (Casimir Zeglen, Chicago, 1897): timeline, places, cameras and lens, timed to the voice
// (shorts/zeglen/voice/captions.json, ElevenLabs Adam, 67.7 s). Clean cuts, a new framing about every 2 s, moves land and hold.
export const FPS = 30;
export const TOTAL = 2046; // 68.2 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "square" | "shop" | "house" | "rooms" | "west" | "clinic" | "show" | "modern";
export const INSIDE: Record<string, boolean> = { shop: true, rooms: true, clinic: true, show: true };
export const ORIGIN: Record<Set, V3> = { square: [0, 0, 0], shop: [6000, 0, 0], house: [12000, 0, 0], rooms: [18000, 0, 0], west: [24000, 0, 0], clinic: [30000, 0, 0], show: [36000, 0, 0], modern: [42000, 0, 0] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; room?: number; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "square", "hook: the vest and the gun"],
  [59, "day", "square", "shoot me, right here"],
  [113, "day", "square", "and he was a priest"],
  [162, "day", "shop", "the calendar, 1897"],
  [218, "day", "shop", "what stops a bullet"],
  [286, "day", "shop", "steel"],
  [320, "day", "shop", "silk was for neckties"],
  [389, "night", "house", "the mayor's house"],
  [450, "night", "house", "shot dead"],
  [515, "night", "house", "a priest named Casimir Zeglen"],
  [574, "lamp", "rooms", "hide it under a coat"],
  [662, "lamp", "rooms", "steel shavings"],
  [722, "lamp", "rooms", "moss"],
  [758, "lamp", "rooms", "hair"],
  [797, "lamp", "rooms", "nothing was good enough"],
  [852, "golden", "west", "a doctor out west"],
  [914, "golden", "clinic", "the endless handkerchief"],
  [1008, "golden", "clinic", "through the man"],
  [1061, "golden", "clinic", "never through the silk"],
  [1122, "lamp", "rooms", "sewing"],
  [1186, "lamp", "rooms", "layer on top of layer"],
  [1238, "lamp", "rooms", "half an inch"],
  [1282, "day", "square", "somebody had to test it"],
  [1345, "day", "square", "he put it on himself"],
  [1402, "day", "square", "eight steps"],
  [1480, "day", "square", "raised his revolver"],
  [1534, "day", "square", "bang"],
  [1564, "day", "square", "every bullet stopped"],
  [1632, "day", "square", "fine"],
  [1684, "lamp", "show", "steel blocks"],
  [1737, "lamp", "show", "silk catches"],
  [1809, "day", "modern", "soft vests today"],
  [1902, "day", "square", "he went first"],
  [1947, "day", "square", "a lot of faith"],
  [2001, "day", "square", "a necktie"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 132, sunEl: 50, ...o }));
/** short dissolves only where time or place jumps; everything else is a clean cut */
export const XFADE: Record<number, number> = Object.fromEntries([4, 8, 11, 16, 20, 23, 30, 32, 33].map((i) => [i, 6]));
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** the three hits on the vest; the shooter's walk (x runs left to right, one step every 9 frames, eight steps) */
export const HITS = [1536, 1544, 1552];
export const walkU = (f: number) => clamp01((f - 1404) / 72);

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
  const o = ORIGIN[set], w = (v: V3): V3 => [v[0] + o[0], v[1] + o[1], v[2] + o[2]], c = crane(f, at(i) + d, n, w(p0), w(l0), w(p1), w(l1), fov, fov, roll), k = 1 - 0.0004 * (f - at(i)), dx = 0.05 * Math.sin((f - at(i)) * 0.035);
  return { ...c, pos: [c.look[0] + (c.pos[0] - c.look[0]) * k + dx, c.look[1] + (c.pos[1] - c.look[1]) * k, c.look[2] + (c.pos[2] - c.look[2]) * k], roll: roll + sway(f) };
};
const CAMF: ((f: number) => Shot)[] = [
  mv("square", 1, [0.5, 1.35, 4.9], [0.3, 1.4, 0], [0.4, 1.4, 4.3], [0.3, 1.4, 0], 50, 24, 0, -0.02),
  mv("square", 2, [0.35, 1.75, 5.2], [0.05, 1.3, 0], [0.25, 1.7, 4.5], [0.05, 1.3, 0], 50, 20),
  mv("square", 3, [-0.7, 1.35, 3.6], [0, 1.6, 0], [0.15, 1.4, 2.9], [0, 1.66, 0], 50, 20, 0, 0.02),
  mv("shop", 4, [0.0, 2.75, -0.7], [0.0, 2.75, -3.5], [0.25, 1.75, 4.6], [0.05, 1.85, -1.5], 52, 24, 14),
  mv("shop", 5, [-1.9, 1.5, 3.2], [-1.35, 1.5, -1.6], [-1.0, 1.55, 2.5], [-1.2, 1.5, -1.6], 50, 28, 0, 0.02),
  mv("shop", 6, [-1.5, 1.65, 0.75], [-1.62, 1.62, -1.6], [-1.45, 1.65, 0.45], [-1.62, 1.62, -1.6], 48, 12),
  mv("shop", 7, [2.5, 1.7, 3.6], [1.5, 1.55, -1.4], [1.15, 1.5, 2.9], [1.45, 1.55, -1.4], 50, 30),
  mv("house", 8, [2.2, 1.0, 12.5], [0.2, 4.4, -8], [0.6, 1.5, 8.0], [0, 2.9, -4], 52, 48),
  mv("house", 9, [0.3, 1.75, 2.6], [0.0, 1.2, 0], [0.15, 1.65, 3.3], [0.0, 1.38, 0], 50, 22),
  mv("house", 10, [1.4, 1.35, 4.6], [0.3, 1.5, 0], [0.4, 1.45, 3.4], [0.1, 1.5, 0], 50, 30, 0, -0.02),
  mv("rooms", 11, [-1.4, 1.4, 4.4], [0, 1.4, 0], [0.5, 1.5, 4.0], [0.05, 1.4, 0], 50, 34),
  mv("rooms", 12, [0.8, 1.9, 3.6], [0.05, 1.3, 0], [0.2, 1.6, 3.9], [0.05, 1.35, 0], 50, 20, 0, 0.02),
  mv("rooms", 13, [-0.5, 1.2, 4.3], [0, 1.4, 0], [-0.2, 1.3, 4.0], [0, 1.45, 0], 50, 14),
  mv("rooms", 14, [0.5, 1.3, 4.4], [0, 1.35, 0], [0.2, 1.4, 3.9], [0, 1.4, 0], 50, 14, 0, -0.02),
  mv("rooms", 15, [0.2, 1.35, 3.0], [0.0, 1.25, 0], [0.45, 1.6, 5.0], [0.05, 1.45, -0.4], 50, 26, 8),
  mv("west", 16, [-1.2, 0.8, 9.0], [0.2, 2.3, -4], [0.6, 1.5, 6.6], [0.15, 1.9, -4], 52, 40),
  mv("clinic", 17, [0.9, 1.5, 3.2], [-0.1, 1.45, -0.6], [-0.3, 1.55, 4.4], [0.0, 1.45, -0.6], 50, 46),
  mv("clinic", 18, [-0.8, 1.7, 3.4], [0.0, 1.75, -1.4], [0.15, 1.7, 2.7], [0.0, 1.72, -1.4], 50, 22),
  mv("clinic", 19, [0.4, 1.45, 3.1], [0.05, 1.36, 0], [0.12, 1.45, 2.6], [0.06, 1.36, 0], 48, 24),
  mv("rooms", 20, [1.3, 1.1, 4.4], [0.05, 1.25, 0], [0.4, 1.4, 4.1], [0.05, 1.3, 0], 50, 26, 0, 0.02),
  mv("rooms", 21, [0.6, 1.0, 3.4], [0.2, 1.0, 0], [-0.1, 1.7, 5.0], [0.05, 1.6, 0], 50, 34),
  mv("rooms", 22, [0.4, 1.35, 2.9], [0.05, 1.36, 0], [0.25, 1.4, 2.5], [0.04, 1.38, 0], 48, 18),
  mv("square", 23, [-1.4, 2.4, 7.6], [0, 1.5, -0.8], [0.3, 1.6, 5.4], [0, 1.5, -0.8], 52, 34),
  mv("square", 24, [0.5, 1.0, 3.7], [0, 1.4, 0], [0.15, 1.2, 3.3], [0, 1.42, 0], 50, 24, 0, -0.02),
  (f) => { const x = lerp(-2.3, 2.6, walkU(f)), u = smooth((f - 1402) / 60); return { pos: [x + lerp(0.5, -0.2, u), lerp(0.42, 1.0, u), lerp(3.9, 5.6, u)], look: [x - 0.05, lerp(0.85, 1.35, u), 0], fov: 52, roll: 0.02 }; },
  mv("square", 26, [-2.0, 1.3, 3.6], [0.0, 1.35, 0], [-1.6, 1.35, 3.2], [0.05, 1.4, 0], 50, 26, 0, 0.02),
  mv("square", 27, [2.3, 1.15, 4.2], [0, 1.45, 0], [2.0, 1.2, 3.9], [0, 1.45, 0], 50, 12),
  mv("square", 28, [0.25, 1.25, 2.6], [0, 1.2, 0], [0.1, 1.3, 2.25], [0, 1.25, 0], 48, 40),
  mv("square", 29, [0.2, 1.4, 3.4], [0, 1.45, 0], [0.6, 1.7, 5.9], [0, 1.6, 0], 52, 24, 14),
  mv("show", 30, [-0.9, 1.5, 4.7], [0, 1.6, -0.6], [0.2, 1.6, 4.2], [0.05, 1.6, -0.6], 50, 18),
  mv("show", 31, [0.9, 1.6, 4.1], [0.1, 1.55, -0.6], [-0.2, 1.6, 4.4], [0.02, 1.55, -0.6], 50, 40, 0, -0.02),
  mv("modern", 32, [0.9, 1.0, 6.2], [0.3, 1.55, 0], [0.25, 1.4, 4.7], [0.1, 1.45, 0], 50, 44),
  mv("square", 33, [0.6, 1.6, 3.2], [0, 1.5, 0], [0.8, 1.9, 6.0], [0, 1.55, -0.6], 52, 30),
  mv("square", 34, [-0.4, 1.9, 3.0], [0.05, 1.45, 0], [0.3, 1.7, 4.2], [0.36, 1.4, 0], 50, 30),
  mv("square", 35, [-1.6, 1.3, 3.4], [0, 1.4, 0], [-1.2, 1.35, 3.0], [0, 1.42, 0], 50, 16),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[270, 1.2], [292, 1.4], [616, 0.8], [1536, 3.4], [1544, 2.4], [1552, 2.6], [1702, 3.0], [1768, 1.0]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / hh) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([2, 3, 6, 9, 19, 22, 28, 34]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: CLOSE.has(id) ? 1.8 : 0.9 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
