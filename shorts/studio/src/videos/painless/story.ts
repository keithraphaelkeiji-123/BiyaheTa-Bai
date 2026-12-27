// "The Dentist Who Changed His Name to Painless" (Painless Parker, 1890s to 1915): timeline, places, cameras and lens, timed to the voice
// (shorts/painless/voice/captions.json, ElevenLabs Adam, 64.7 s). Clean cuts, a new framing about every 2 s, moves land and hold.
export const FPS = 30;
export const TOTAL = 1941; // 64.7 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x) ----------------
export type Set = "show" | "back" | "town" | "door" | "office" | "club" | "court" | "hall" | "desk";
export const INSIDE: Record<string, boolean> = { office: true, club: true, court: true, desk: true };
export const ORIGIN = Object.fromEntries((["show", "back", "town", "door", "office", "club", "court", "hall", "desk"] as Set[]).map((k, i) => [k, [6000 * i, 0, 0]])) as Record<Set, V3>;
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; room?: number; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; pit?: boolean; rain?: number; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "show", "hook: a brass band to help him"],
  [58, "day", "show", "pull out a tooth"],
  [101, "day", "show", "his sign said: painless"],
  [168, "day", "town", "the 1890s"],
  [218, "day", "door", "people feared the dentist"],
  [263, "day", "door", "more than the toothache"],
  [304, "day", "office", "Parker opened his office"],
  [379, "day", "office", "for six weeks"],
  [419, "golden", "office", "nobody came"],
  [459, "day", "town", "his chair out to the street"],
  [518, "day", "town", "a top hat"],
  [552, "day", "show", "let everybody watch"],
  [610, "day", "show", "the first man sat down"],
  [661, "day", "show", "out came the tooth"],
  [702, "day", "show", "he smiled"],
  [738, "day", "back", "he also worked for Parker"],
  [794, "day", "town", "a real patient"],
  [855, "day", "show", "Parker tapped his foot"],
  [909, "day", "show", "the signal"],
  [947, "day", "show", "the band played louder"],
  [1001, "day", "show", "and nobody"],
  [1042, "day", "show", "heard the scream"],
  [1082, "day", "show", "357 teeth"],
  [1140, "day", "show", "around his neck"],
  [1187, "golden", "show", "all in one day"],
  [1259, "lamp", "club", "other dentists called him a menace"],
  [1316, "lamp", "club", "the dignity of the profession"],
  [1379, "day", "town", "the law caught up with him"],
  [1438, "day", "court", "you cannot say painless"],
  [1516, "day", "court", "false advertising"],
  [1578, "day", "hall", "1915"],
  [1640, "day", "desk", "changed his name"],
  [1709, "day", "desk", "his first name"],
  [1745, "day", "desk", "to Painless"],
  [1785, "golden", "show", "now the sign was true"],
  [1838, "golden", "show", "Painless Parker"],
  [1892, "golden", "show", "it still hurt"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, sunAz: 132, sunEl: 50, ...o }));
/** short dissolves only where time or place jumps; everything else is a clean cut */
export const XFADE: Record<number, number> = Object.fromEntries([4, 7, 10, 17, 23, 26, 31, 35].map((i) => [i, 6]));
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** he pushes his chair along the street; he runs from the law */
export const pushX = (f: number) => -1.9 + 0.052 * (f - 459);
export const runX = (f: number) => -2.6 + 0.085 * (Math.min(f, 1399) - 1379);
/** when his foot comes down on the boards */
export const TAPS = [877, 886, 895];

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
export const DX: Record<number, number> = { 6: 4.6, 11: -5.2, 17: 1.6, 28: 6.5 };
const mv = (set: Set, i: number, p0: V3, l0: V3, p1: V3, l1: V3, fov: number, n: number, d = 0, roll = 0) => (f: number): Shot => {
  const o = ORIGIN[set], w = (v: V3): V3 => [v[0] + o[0] + (DX[i] ?? 0), v[1] + o[1], v[2] + o[2]], c = crane(f, at(i) + d, n, w(p0), w(l0), w(p1), w(l1), fov, fov, roll), k = 1 - 0.0004 * (f - at(i)), dx = 0.05 * Math.sin((f - at(i)) * 0.035);
  return { ...c, pos: [c.look[0] + (c.pos[0] - c.look[0]) * k + dx, c.look[1] + (c.pos[1] - c.look[1]) * k, c.look[2] + (c.pos[2] - c.look[2]) * k], roll: roll + sway(f) };
};
const CAMF: ((f: number) => Shot)[] = [
  mv("show", 1, [0.9, 1.5, 5.6], [0.05, 2.5, -0.4], [0.3, 1.6, 5.0], [0, 2.5, -0.4], 54, 28, 0, -0.02),
  mv("show", 2, [0, 1.9, 3.1], [0.1, 1.85, 0], [0.1, 1.75, 3.9], [-0.05, 1.85, 0], 48, 18),
  mv("show", 3, [0.3, 1.5, 3.9], [0.1, 1.9, -0.6], [0, 1.9, 5.7], [0, 2.8, -2], 52, 26, 4),
  mv("town", 4, [2.0, 3.6, 9.5], [0, 3.6, -10], [0.35, 1.45, 4.7], [0.05, 1.6, -3], 50, 30),
  mv("door", 5, [1.2, 1.4, 5.0], [0.1, 1.85, -1.5], [0.25, 1.5, 4.2], [0.08, 1.8, -1.5], 52, 22),
  mv("door", 6, [0.5, 1.6, 2.7], [0, 1.45, 0], [0.1, 1.5, 3.5], [0, 1.4, 0], 50, 22),
  mv("office", 7, [-0.6, 1.5, 3.5], [0.1, 1.5, -1], [0.2, 1.6, 4.3], [0, 1.55, -1], 50, 34),
  mv("office", 8, [0.1, 1.55, 4.6], [0, 1.6, -0.6], [0.05, 1.55, 4.5], [0, 1.6, -0.6], 50, 12),
  mv("office", 9, [0.5, 1.5, 3.4], [0, 1.5, 0], [0.1, 1.45, 2.8], [0, 1.45, 0], 50, 20),
  (f) => { const o = ORIGIN.town[0], x = pushX(f); return { pos: [o + x * 0.8 + 0.5, lerp(1.0, 1.5, glide((f - 459) / 30)), 5.0], look: [o + x * 0.86 + 0.2, 1.45, 0], fov: 50, roll: 0.02 }; },
  mv("town", 11, [-0.4, 1.1, 3.2], [0, 1.9, 0], [0.1, 1.3, 2.5], [0, 1.5, 0], 50, 18, 0, -0.03),
  mv("show", 12, [-0.7, 1.6, 5.8], [0.05, 2.1, -0.6], [0.2, 2.6, 7.0], [0, 2.75, -1.5], 54, 34),
  mv("show", 13, [-0.7, 1.7, 4.2], [0, 1.65, 0], [-0.1, 1.75, 3.6], [0, 1.65, 0], 50, 24),
  mv("show", 14, [0.7, 1.1, 3.6], [0, 1.8, 0], [0.3, 1.2, 3.9], [0, 2.15, 0], 52, 20, 10, 0.03),
  mv("show", 15, [0.2, 1.8, 2.6], [0, 1.72, 0], [0.05, 1.8, 2.0], [0, 1.72, 0], 48, 12),
  mv("back", 16, [0.9, 1.5, 4.6], [0.1, 1.45, 0], [0.1, 1.5, 3.7], [0, 1.45, 0], 50, 26),
  mv("town", 17, [1.2, 1.3, 4.6], [0, 1.6, -0.6], [0.15, 1.6, 3.7], [0, 1.55, -0.6], 50, 34),
  mv("show", 18, [-0.4, 0.98, 2.9], [0.1, 1.0, 0], [0.12, 0.95, 2.4], [0.12, 0.97, 0], 50, 24),
  mv("show", 19, [0.4, 2.6, 3.2], [0, 2.6, -1.9], [0, 2.65, 2.7], [0, 2.6, -1.9], 50, 16),
  mv("show", 20, [0, 2.8, 1.5], [0, 2.85, -1.9], [0.15, 1.6, 4.5], [0, 1.95, -1.2], 52, 14, 3),
  mv("show", 21, [-1.0, 1.5, 8.2], [0, 2.3, 0], [0.25, 1.7, 7.3], [0, 2.35, 0], 54, 24),
  mv("show", 22, [0.4, 1.8, 3.4], [-0.1, 1.85, 0], [0, 1.78, 2.85], [-0.12, 1.75, 0], 48, 30),
  mv("show", 23, [0.5, 1.5, 1.9], [0, 1.45, 0], [0.1, 1.9, 2.7], [0, 1.55, 0], 48, 30, 12),
  mv("show", 24, [1.3, 1.5, 4.6], [0.1, 1.6, 0], [0.25, 1.7, 4.2], [0.12, 1.7, 0], 50, 22),
  mv("show", 25, [0.3, 1.7, 4.3], [0.12, 1.65, 0], [0.12, 1.75, 4.3], [0.06, 1.55, -0.4], 50, 34, 6),
  mv("club", 26, [1.4, 1.5, 5.0], [0, 1.6, -0.6], [0.2, 1.6, 4.2], [0, 1.6, -0.6], 50, 26),
  mv("club", 27, [-0.4, 1.6, 3.7], [0, 1.6, 0], [0.05, 1.5, 3.3], [0, 1.5, 0], 50, 24),
  (f) => { const o = ORIGIN.town[0] + DX[28], x = runX(f), u = smooth((f - 1379) / 24); return { pos: [o + x * 0.8 + lerp(1.0, 0.6, u), lerp(1.0, 1.5, u), lerp(4.6, 4.0, u)], look: [o + x * 0.86 + 0.06 - 0.2 * u, 1.45, 0], fov: 50, roll: 0.02 }; },
  mv("court", 29, [1.3, 1.5, 5.4], [0, 2.0, -1.4], [0.1, 1.85, 4.1], [0, 1.86, -1.4], 52, 40),
  mv("court", 30, [-0.4, 2.1, 2.2], [0, 2.65, -1.6], [0.1, 2.35, 1.7], [0, 2.6, -1.6], 50, 16),
  mv("hall", 31, [1.8, 3.0, 8.0], [0, 3.6, -8], [0.3, 1.5, 5.4], [0, 2.05, -4], 52, 30),
  mv("desk", 32, [-1.0, 1.5, 4.8], [0, 1.6, -0.4], [0.1, 1.6, 4.0], [0, 1.55, -0.4], 50, 28),
  mv("desk", 33, [0.15, 1.75, 2.35], [0, 1.5, 0], [0.03, 1.7, 2.2], [0, 1.5, 0], 50, 14),
  mv("desk", 34, [0.3, 1.45, 3.7], [0, 1.6, 0], [0.05, 1.55, 4.1], [0, 1.68, 0], 50, 16),
  mv("show", 35, [0.9, 1.6, 5.4], [0, 3.6, -2.4], [0, 1.8, 6.2], [0, 3.3, -2], 52, 22),
  mv("show", 36, [0.6, 1.0, 4.5], [0, 2.4, -0.6], [0, 1.2, 5.0], [0, 2.75, -1], 54, 34),
  mv("show", 37, [0.2, 1.8, 2.7], [0, 1.65, 0], [0, 1.9, 5.6], [0, 2.75, -1.6], 54, 20, 8),
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
/** picture kicks on hits only: [frame, strength] */
const KICKS: [number, number][] = [[84, 1.2], [139, 0.8], [240, 1], [535, 0.8], [680, 1.2], [877, 0.7], [886, 0.7], [895, 0.9], [950, 1.6], [962, 1.1], [972, 1.1], [982, 1.1], [992, 1.1], [1050, 1.4], [1348, 1], [1399, 1.2], [1532, 1.1], [1542, 1.3], [1752, 0.8], [1801, 1.6], [1910, 1.4]];
export const kickAt = (f: number) => { let a = 0; for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / hh) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
const CLOSE = new globalThis.Set([2, 6, 9, 11, 15, 18, 22, 23, 30, 33]);
export const dofAt = (f: number, id = shotAt(f).id): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: CLOSE.has(id) ? 1.8 : 0.9 });
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
