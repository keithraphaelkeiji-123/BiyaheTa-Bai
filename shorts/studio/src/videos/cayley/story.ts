// "The Coachman Who Was Launched Off a Hill" (Sir George Cayley, 1853): timeline, places, cameras and lens, timed to the voice
// (shorts/cayley/voice/captions.json, ElevenLabs Adam, 65.0 s). Clean cuts, a new framing about every 2 s, moves land and hold.
export const FPS = 30;
export const TOTAL = 1968; // 65.6 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "dale" | "yard" | "rooms" | "tower" | "cliff" | "lawn" | "dune";
export const ORIGIN: Record<Set, V3> = { dale: [0, 0, 0], yard: [6000, 0, 0], rooms: [12000, 0, 0], tower: [18000, 0, 0], cliff: [24000, 0, 0], lawn: [30000, 0, 0], dune: [36000, 0, 0] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
/** the dale: a flat hilltop on the left, a drop to the valley floor (-13 m), the far side rising on the right, hills at the back */
export const DROP = 13;
export const dale = (x: number, z: number) => -DROP * smooth((x - 5) / 21) + 15 * smooth((x - 78) / 40) + (smooth((-z - 26) / 60) * (9 + 5 * Math.sin(x * 0.05))) * smooth((x + 30) / 60);
/** the garden slope behind the hall */
export const lawn = (x: number, z: number) => -3.4 * smooth((x - 0.5) / 15) + 0 * z;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; room?: number; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "dale", "hook: stuffed into the machine"],
  [38, "day", "dale", "a flying machine"],
  [74, "day", "dale", "launched off a hill"],
  [131, "day", "yard", "1853 in the paper"],
  [192, "lamp", "rooms", "pilot wanted"],
  [259, "day", "yard", "Sir George Cayley"],
  [341, "lamp", "rooms", "a machine could fly"],
  [411, "lamp", "rooms", "without flapping"],
  [456, "day", "tower", "three inventors"],
  [519, "day", "tower", "strapped on wings"],
  [563, "day", "tower", "flapped like crazy"],
  [605, "day", "tower", "dropped like bricks"],
  [659, "golden", "cliff", "Cayley noticed"],
  [702, "golden", "cliff", "the gliding bird"],
  [775, "lamp", "rooms", "wings that stay still"],
  [846, "lamp", "rooms", "a tail to steer"],
  [901, "day", "lawn", "a little one"],
  [948, "day", "lawn", "the boy in the bigger one"],
  [1006, "day", "lawn", "off the ground"],
  [1066, "day", "yard", "he needed a grown-up"],
  [1130, "day", "yard", "seventy-nine"],
  [1181, "day", "yard", "he turned"],
  [1213, "day", "yard", "the man who drove his carriage"],
  [1289, "day", "dale", "as the story goes"],
  [1332, "day", "dale", "the horse gallops"],
  [1389, "day", "dale", "the rope goes tight"],
  [1427, "day", "dale", "up he went"],
  [1469, "day", "dale", "right across the valley"],
  [1535, "day", "dale", "the landing"],
  [1588, "golden", "dune", "fifty years before the Wrights"],
  [1653, "day", "dale", "a grown man had flown"],
  [1742, "day", "dale", "what did he say"],
  [1787, "day", "dale", "please, Sir George"],
  [1826, "day", "dale", "I wish to give notice"],
  [1869, "day", "dale", "hired to drive"],
  [1916, "day", "dale", "not to fly"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 132, sunEl: 50, ...o }));
/** short dissolves only where time or place jumps; everything else is a clean cut */
export const XFADE: Record<number, number> = Object.fromEntries([4, 9, 13, 17, 24, 30, 31].map((i) => [i, 6]));
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- the machine: where it is and how it tilts (p = nose up, yaw = turned to the lens, bank = one wing down) ----------------
export type Fly = { x: number; y: number; z: number; p: number; yaw: number; bank: number };
/** the wreck lies here, on the valley floor */
export const WX = 60, HIT = 1560;
export const flyAt = (id: number, f: number): Fly => {
  const wob = Math.sin(f * 0.16), o = (x: number, y: number, p = 0, yaw = 0, bank = 0): Fly => ({ x, y, z: 0, p, yaw, bank });
  if (id === 1) return o(0, 0.012 * Math.sin(f * 0.9), 0, -0.35); if (id === 2) return o(0, 0, 0, -0.62);
  if (id === 3) { const u = (f - 74) / 57, x = lerp(-1.5, 27, u ** 1.5), t = clamp01((x - 4) / 23); return o(x, 0.05 * Math.abs(Math.sin(f * 0.8)) * (1 - smooth(t * 8)) + 1.6 * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.5) - 2.4 * t * t, 0.24 * Math.sin(Math.min(1, t * 1.6) * Math.PI), -0.3 * smooth(t * 2), 0.09 * wob * smooth(t * 3)); }
  if (id === 24) return o(0, 0, 0, -0.35); if (id === 26) return o(0, 0, 0, 0);
  if (id === 27) { const u = clamp01((f - 1430) / 39), x = lerp(-0.8, 13, u ** 1.7), t = clamp01((x - 1.5) / 11); return o(x, 0.05 * Math.abs(Math.sin(f * 0.8)) * (1 - smooth(t * 9)) + 3.4 * t ** 1.1, 0.3 * smooth(t * 4), -0.42 * smooth(u * 3), 0.05 * wob); }
  if (id === 28) { const u = (f - 1469) / 66; return o(lerp(13, 45, u), lerp(3.6, -2.0, u) + 0.5 * Math.sin(f * 0.11), -0.03 + 0.08 * Math.sin(f * 0.11 + 1), -0.35, 0.12 * Math.sin(f * 0.13)); }
  if (id === 29) { const u = clamp01((f - 1535) / (HIT - 1535)), n = f - HIT; return n < 0 ? o(lerp(54.6, WX - 1.6, u), lerp(-9.6, -DROP + 0.05, u ** 1.25), lerp(-0.12, -0.32, u), -0.3, 0.16 * Math.sin(f * 0.5)) : o(WX - 1.6 + 1.6 * (1 - Math.exp(-n / 4)), -DROP + 0.45 * Math.abs(Math.sin(n * 0.42)) * Math.exp(-n / 5), -0.3 + 0.16 * Math.exp(-n / 6) * Math.sin(n), -0.3, 0); }
  return { ...o(WX, -DROP, -0.14, -0.3, 0), z: id > 32 ? -2.6 : 0 };
};
/** a point of the machine (x to the nose, y up, z to the side) in the dale */
export const onFly = (k: Fly, x: number, y: number, z = 0): V3 => { const c = Math.cos(k.p), s = Math.sin(k.p), X = x * c - y * s, Y = x * s + y * c, cy = Math.cos(k.yaw), sy = Math.sin(k.yaw); return [k.x + X * cy + z * sy, k.y + Y, k.z - X * sy + z * cy]; };

/** the galloping horse, the boy's little machine */
export const horseX = (f: number) => lerp(3.0, 15.5, clamp01((f - 1332) / 57) ** 1.15);
export const boyX = (f: number) => lerp(0.2, 8.5, clamp01((f - 1006) / 60) ** 1.4), boyY = (f: number) => 1.15 * smooth((f - 1018) / 26) + 0.08 * Math.sin(f * 0.25) * smooth((f - 1018) / 26);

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
/** the same, but flying along with the machine */
const fly = (i: number, p0: V3, l0: V3, p1: V3, l1: V3, fov: number, n: number, d = 0, roll = 0, ky = 1) => { const m = mv("dale", i, p0, l0, p1, l1, fov, n, d, roll); return (f: number): Shot => { const c = m(f), k = flyAt(i, f); return { ...c, pos: [c.pos[0] + k.x, c.pos[1] + k.y * ky, c.pos[2]], look: [c.look[0] + k.x, c.look[1] + k.y * ky, c.look[2]] }; }; };
const Y = -DROP;
const CAMF: ((f: number) => Shot)[] = [
  mv("dale", 1, [0.9, 1.35, 4.5], [0.0, 1.62, 0], [0.55, 1.5, 3.9], [-0.05, 1.58, 0], 50, 22, 0, -0.03),
  mv("dale", 2, [1.4, 1.3, 5.6], [0.2, 1.9, 0], [3.0, 0.95, 9.7], [-0.2, 1.95, 0], 52, 24),
  (f) => { const k = flyAt(3, f), u = smooth((f - 74) / 45); return { pos: [lerp(4.5, 15, u), lerp(1.2, -3.4, u), lerp(10.5, 12.5, u)], look: [lerp(1.2, k.x - 1.5, smooth((f - 76) / 26)), lerp(1.7, k.y + 0.6, u), 0], fov: 52, roll: -0.02 }; },
  mv("yard", 4, [-5.6, 1.62, 2.3], [-5.75, 1.36, 0], [-4.9, 2.0, 6.4], [-5.2, 2.0, 0], 50, 24, 20),
  mv("rooms", 5, [0.35, 1.9, 1.6], [0.05, 2.25, -3], [-0.4, 1.9, 6.1], [0, 1.85, -1.5], 52, 22, 10),
  mv("yard", 6, [1.6, 3.4, 13.5], [0, 3.4, -4], [0.35, 1.7, 3.9], [0, 1.75, -0.6], 50, 40, 6),
  mv("rooms", 7, [0.7, 1.35, 2.6], [0, 1.65, -0.6], [-0.35, 1.45, 3.6], [0.05, 1.9, -0.6], 50, 26, 4, 0.02),
  mv("rooms", 8, [-0.3, 1.7, 2.5], [0, 1.62, -0.6], [0.1, 1.75, 2.0], [0, 1.6, -0.6], 48, 12),
  mv("tower", 9, [3.8, 3.0, 13.0], [0, 9.4, -1], [1.6, 14.6, 7.2], [0, 14.0, -1], 52, 34),
  mv("tower", 10, [-0.68, 14.4, 2.6], [-0.53, 14.35, -1], [0.5, 14.5, 4.0], [0.19, 14.2, -1], 50, 24, 4),
  mv("tower", 11, [2.4, 10.4, 8.4], [0, 13.6, 1], [2.0, 9.4, 9.4], [0, 13.2, 2], 54, 16, 4, 0.05),
  mv("tower", 12, [1.0, 1.0, 9.6], [0, 3.4, 3], [0.25, 0.7, 8.1], [0, 1.4, 3], 52, 16, 0),
  mv("cliff", 13, [-0.5, 1.2, 3.9], [0.3, 1.35, 0], [0.7, 1.5, 3.5], [0.35, 1.4, 0], 50, 26),
  mv("cliff", 14, [0.4, 2.0, 5.2], [0.4, 2.3, -3], [-0.2, 2.2, 6.4], [0.1, 2.25, -3], 50, 28, 0, 0.02),
  mv("rooms", 15, [1.6, 2.6, 5.4], [0, 2.1, -0.8], [-0.45, 1.75, 4.45], [0, 1.9, -0.8], 52, 64),
  mv("rooms", 16, [-0.7, 1.5, 3.1], [-0.2, 1.85, -0.3], [0.4, 1.5, 3.9], [0.05, 1.75, -0.3], 50, 24),
  mv("lawn", 17, [-0.8, 1.3, 3.8], [-0.4, 1.6, 0], [1.4, 1.5, 6.4], [1.0, 1.75, 0], 50, 24, 10),
  mv("lawn", 18, [2.0, 0.9, 6.0], [0.0, 1.4, 0], [0.8, 1.1, 6.5], [0.05, 1.6, 0], 50, 28, 0, -0.02),
  (f) => { const x = boyX(f), u = smooth((f - 1006) / 44); return { pos: at3("lawn", x + lerp(1.6, 2.6, u), lerp(0.7, 0.5, u), lerp(5.6, 9.2, u)), look: at3("lawn", x + lerp(0.1, 0.35, u), lerp(1.4, 1.6, u) + boyY(f) * 0.6, 0), fov: 52, roll: 0.02 }; },
  mv("yard", 20, [-0.6, 1.6, 5.0], [-0.3, 1.6, 0], [0.6, 1.1, 8.0], [0.2, 1.8, 0], 52, 24, 14),
  mv("yard", 21, [3.0, 1.3, 4.9], [2.2, 1.4, 0.5], [2.5, 1.35, 4.6], [2.2, 1.5, 0.5], 50, 18, 0, -0.02),
  mv("yard", 22, [0.15, 1.7, 2.5], [0, 1.62, 0], [0.05, 1.7, 2.15], [0, 1.6, 0], 48, 14),
  mv("yard", 23, [9.0, 1.7, 10.8], [9.25, 2.1, 0], [7.75, 2.75, 3.9], [7.72, 2.5, 0.2], 50, 30, 14),
  mv("dale", 24, [-0.6, 1.5, 4.4], [0.1, 1.5, 0], [0.7, 1.4, 5.3], [0.1, 1.5, 0], 50, 22, 0, 0.02),
  (f) => { const x = horseX(f), u = smooth((f - 1332) / 34); return { pos: [x + lerp(3.2, 1.0, u), dale(x + 1, 0) + lerp(0.75, 1.1, u), lerp(4.6, 6.0, u)], look: [x + lerp(0.3, -0.2, u), dale(x, 0) + 1.55, 0], fov: 52, roll: 0.03 }; },
  mv("dale", 26, [1.3, 1.5, 3.0], [2.4, 0.95, 0], [1.75, 1.25, 2.3], [2.3, 1.12, 0], 50, 16),
  (f) => { const k = flyAt(27, f), u = smooth((f - 1429) / 34); return { pos: [k.x + lerp(3.4, 4.4, u), lerp(0.7, 0.4, u), lerp(6.4, 9.4, u)], look: [k.x + lerp(1.0, 0.1, u), k.y + 1.5, 0], fov: 52, roll: -0.03 }; },
  (f) => { const k = flyAt(28, f), u = smooth((f - 1469) / 40), a = fly(28, [1.6, 1.9, 5.0], [0.1, 1.5, 0], [4.8, 4.2, 12.4], [0.5, 0.1, 0], 52, 36, 8, 0.02)(f); void k; void u; return a; },
  (f) => { const u = smooth((f - 1535) / 24), k = flyAt(29, f); return { pos: [lerp(WX + 2.6, WX + 2.0, u), Y + lerp(0.8, 1.2, u), lerp(9.0, 8.8, u)], look: [lerp(k.x + 0.2, WX + 0.2, smooth((f - 1552) / 12)), lerp(k.y + 1.4, Y + 1.5, u), 0], fov: 52, roll: 0.02 }; },
  mv("dune", 30, [-0.3, 1.0, 6.6], [0.42, 1.6, 0], [0.9, 0.9, 7.6], [0.0, 1.85, -0.4], 52, 58, 2),
  mv("dale", 31, [WX + 0.6, Y + 1.5, 5.0], [WX, Y + 1.5, 0], [WX + 1.0, Y + 2.3, 9.8], [WX + 0.05, Y + 1.75, 0], 52, 22, 0),
  mv("dale", 32, [WX - 1.0, Y + 2.0, 5.6], [WX + 0.05, Y + 1.45, 0], [WX - 0.3, Y + 1.7, 5.1], [WX + 0.05, Y + 1.45, 0], 50, 16),
  mv("dale", 33, [WX + 0.35, Y + 1.4, 2.6], [WX + 0.02, Y + 1.24, 0], [WX + 0.2, Y + 1.42, 2.3], [WX + 0.02, Y + 1.22, 0], 48, 12),
  mv("dale", 34, [WX - 1.7, Y + 1.3, 3.0], [WX + 0.42, Y + 1.5, 0], [WX - 1.45, Y + 1.4, 3.1], [WX + 0.42, Y + 1.5, 0], 50, 12, 0, 0.02),
  mv("dale", 35, [WX + 1.4, Y + 1.0, 3.7], [WX + 0.2, Y + 1.5, 0], [WX + 1.6, Y + 0.95, 4.7], [WX + 0.25, Y + 1.55, 0], 50, 18, 2),
  mv("dale", 36, [WX + 0.15, Y + 1.5, 3.2], [WX, Y + 1.32, 0], [WX + 0.05, Y + 1.5, 2.7], [WX, Y + 1.36, 0], 48, 14),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[97, 1.0], [612, 1.4], [620, 1.6], [630, 2.0], [1396, 1.6], [HIT, 3.4], [1570, 1.4], [1948, 1.2]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / hh) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([8, 16, 22, 26, 33, 36]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: CLOSE.has(id) ? 1.8 : 0.9 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
