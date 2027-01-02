// "The Exploding Whale": timeline, places, cameras and lens, timed to the plain Adam voice (shorts/whale/voice/segments.json).
export const FPS = 30;
export const TOTAL = 1880; // 62.7 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// BEACH = the sand near Florence: the whale lies along x at the origin, the surf at z < -16, the dunes at z 16..30 (crest y 3
// at z 22, the crowd on it), the parking lot behind them at z 32..48. The blasting box at (-9, 0, 13). ROAD = a mountain road
// along x with a boulder at the origin. OFFICE = the Highway Division office (desk at z 2.6..3.8). ROOM = the town hall.
// PARK = the riverside park with its sign at the origin, facing -z.
export const BEACH: V3 = [600, 0, 0];
export const ROAD: V3 = [300, 0, 300];
export const OFFICE: V3 = [-300, 0, -300];
export const ROOM: V3 = [-600, 0, 0];
export const PARK: V3 = [300, 0, -300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Bc = (x: number, y: number, z: number) => h(BEACH, x, y, z);
export const Rd = (x: number, y: number, z: number) => h(ROAD, x, y, z);
export const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
export const Rm = (x: number, y: number, z: number) => h(ROOM, x, y, z);
export const Pk = (x: number, y: number, z: number) => h(PARK, x, y, z);
/** the dune surface height at z (beach set) */
export const duneY = (z: number) => z < 14 ? 0 : z < 22 ? 3 * smooth((z - 14) / 8) : z < 31 ? 3 * (1 - smooth((z - 22) / 9)) + 0.0 : 0;

// ---------------- word times (voice/captions.json) ----------------
export const T_WHALE = 2.56, T_HALF = 3.12, T_DYN = 4.44, T_SEE = 5.54, T_SPERM = 6.82, T_FLOR = 8.96, T_EIGHT = 9.78, T_STINK = 11.73;
export const T_JOB = 12.64, T_HWY = 13.62, T_THORN = 15.84, T_PLAN = 16.57, T_BOULDER = 17.91, T_ROAD = 18.65;
export const T_BLOW = 19.38, T_TINY = 20.4, T_GULLS = 21.93, T_NOV = 23.7, T_PACKED = 24.89, T_CROWD = 26.47, T_DUNES = 27.84;
export const T_TV = 28.62, T_ROLL = 29.78, T_THEN = 30.77, T_BOOM = 31.11, T_UP = 32.46, T_DOWN = 33.86, T_ALL = 34.03;
export const T_CHUNKS = 35.16, T_SNOW = 37.5, T_PIECE = 38.57, T_CRUSH = 38.77, T_LOT = 40.24, T_PAY = 41.61;
export const T_MOST = 42.77, T_STILL = 43.7, T_HOW = 45.57, T_LAW = 47.78, T_CONS = 48.86, T_FIX = 49.97, T_BIGGER = 51.5;
export const T_TODAY = 52.54, T_BURIES = 53.65, T_FIFTY = 55.62, T_VOTE = 57.15, T_PARK = 58.08, T_WINNER = 58.92, T_EXPL = 59.52, T_END = 60.96;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "beach" | "road" | "office" | "room" | "park";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 87, light: "day", set: "beach", sunAz: 140, sunEl: 35 }, // hook: fast low push at the whale, crates stacked against it
  { id: 2, a: 87, b: 162, light: "day", set: "beach", sunAz: 120, sunEl: 35 }, // macro: the DYNAMITE crates, a stick slid in
  { id: 3, a: 162, b: 370, light: "day", set: "beach", sunAz: 150, sunEl: 35 }, // wide crane: the whale on the beach, people hold their noses
  { id: 4, a: 370, b: 527, light: "day", set: "office" }, // the Highway Division: Thornton at his desk, then the plan
  { id: 5, a: 527, b: 580, light: "day", set: "road", sunAz: 130, sunEl: 40 }, // the idea: a boulder in the road goes boom
  { id: 6, a: 580, b: 700, light: "day", set: "beach", sunAz: 100, sunEl: 35 }, // Thornton at the whale; the seagulls land
  { id: 7, a: 700, b: 790, light: "day", set: "beach", sunAz: 160, sunEl: 35 }, // tracking: the crew carries the crates in
  { id: 8, a: 790, b: 855, light: "day", set: "beach", sunAz: 60, sunEl: 35 }, // high: the crowd on the dunes
  { id: 9, a: 855, b: 905, light: "day", set: "beach", sunAz: 120, sunEl: 35 }, // over the TV camera's shoulder
  { id: 10, a: 905, b: 933, light: "day", set: "beach", sunAz: 200, sunEl: 25 }, // close: the plunger... down
  { id: 11, a: 933, b: 995, light: "day", set: "beach", sunAz: 150, sunEl: 35 }, // HUGE: the whale goes up
  { id: 12, a: 995, b: 1050, light: "day", set: "beach", sunAz: 60, sunEl: 35 }, // low on the crowd: it comes down
  { id: 13, a: 1050, b: 1150, light: "day", set: "beach", sunAz: 90, sunEl: 35 }, // tracking: running through the blubber snowstorm
  { id: 14, a: 1150, b: 1278, light: "day", set: "beach", sunAz: 120, sunEl: 35 }, // the parking lot: a chunk crushes the car
  { id: 15, a: 1278, b: 1358, light: "day", set: "beach", sunAz: 150, sunEl: 30 }, // the smoke clears: most of the whale is still there
  { id: 16, a: 1358, b: 1575, light: "lamp", set: "office" }, // night: Thornton alone; the law of unintended consequences
  { id: 17, a: 1575, b: 1658, light: "day", set: "beach", sunAz: 130, sunEl: 40 }, // today: a bulldozer buries a whale
  { id: 18, a: 1658, b: 1760, light: "day", set: "room" }, // the town hall vote
  { id: 19, a: 1760, b: TOTAL, light: "golden", set: "park", sunAz: 200, sunEl: 18 }, // the park sign, a seagull lands on it
];
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = [];
export const FLASH_AT = 934;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  if (FPS) return [{ id: shotAt(f).id, alpha: 1 }]; // clean cuts, no double pictures
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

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
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number) => Math.exp(-rate * Math.max(0, f - f0));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const crane = (f: number, f0: number, n: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0: number, fov1: number, roll = 0): Shot => {
  const u = glide((f - f0) / n);
  return { pos: lerp3(p0, p1, u), look: lerp3(l0, l1, u), fov: lerp(fov0, fov1, u), roll };
};

// 1 hook: fast low push across the sand at the whale and its stack of crates
const S1 = (f: number) => crane(f, 0, 87, Bc(-4, 0.5, -11), Bc(0, 1.4, 0), Bc(-2.2, 0.9, -5.2), Bc(0.6, 1.6, 0), 52, 46, -0.04);
// 2 macro: up the crate stack
const S2 = (f: number) => crane(f, 87, 75, Bc(1.3, 0.5, -3.3), Bc(1.6, 0.4, -1.9), Bc(1.2, 1.5, -3.2), Bc(1.6, 1.2, -1.9), 44, 44, 0.03);
// 3 wide: from high over the surf, crane down toward the dunes; the whale in the middle
const S3 = (f: number) => crane(f, 162, 208, Bc(-16, 12, -24), Bc(0, 0.5, 2), Bc(-9, 2.6, -11), Bc(1, 1.8, 6), 54, 48);
// 4 the office: push across the desk at Thornton
const S4 = (f: number) => dolly(Of(1.1, 1.6, -0.2), Of(0, 1.45, 3.8), pushK(f, 370, 0.004), { fov: 48, roll: 0.02 });
// 5 the road: low and wide on the boulder
const S5 = (f: number) => dolly(Rd(-7, 1.0, -6), Rd(0, 1.2, 0), pushK(f, 527, 0.003), { fov: 50, roll: -0.04 });
// 6 at the whale: low over the sand, Thornton in front, gulls landing on the whale
const S6 = (f: number) => dolly(Bc(-2.8, 1.3, -5.6), Bc(-2.5, 2.2, 0.2), pushK(f, 580, 0.002), { fov: 50, roll: 0.03 });
// 7 tracking with the crew carrying crates along the whale
const S7 = (f: number) => { const t = f / FPS, x = -7 + 1.1 * (t - 23.3); return { pos: Bc(x - 1.0, 1.4, -4.6), look: Bc(x + 1.2, 1.1, -1.4), fov: 50, roll: 0 } as Shot; };
// 8 high over the crowd on the dune, the whale small below
const S8 = (f: number) => crane(f, 790, 65, Bc(-8, 7, 4), Bc(0, 3, 21), Bc(-6, 5.5, 8), Bc(0, 3.2, 21), 52, 50);
// 9 over the TV camera's shoulder at the whale
const S9 = (f: number) => dolly(Bc(-3.0, 5.0, 26.2), Bc(-2.7, 2.6, 10), pushK(f, 855, 0.002), { fov: 46 });
// 10 the plunger: low and close, push in
const S10 = (f: number) => dolly(Bc(-7.85, 1.15, 11.67), Bc(-9, 1.12, 13.2), pushK(f, 905, 0.005), { fov: 48, roll: 0.05 });
// 11 the blast: very wide from the dunes' end
const S11 = (f: number) => crane(f, 933, 62, Bc(-30, 4, 26), Bc(0, 8, 0), Bc(-34, 5, 30), Bc(0, 12, 0), 58, 62);
// 12 low on the crowd looking up
const S12 = (f: number) => dolly(Bc(-0.9, 3.0, 29.0), Bc(0.1, 4.6, 21), pushK(f, 995, 0.0012), { fov: 62, roll: -0.04 });
// 13 tracking with the running crowd along the dune crest
const S13 = (f: number) => { const t = f / FPS, x = 8 - 2.2 * (t - 35); return { pos: Bc(x + 1.5, 3.4, 18.6), look: Bc(x - 3.5, 3.2, 23.5), fov: 58, roll: 0.06 * Math.sin(t * 9) } as Shot; };
// 14 the parking lot: the car, then the owner
const S14 = (f: number) => run([{ f: 1150, s: (g) => dolly(Bc(4.6, 1.7, 34.6), Bc(1.5, 1.2, 39.5), pushK(g, 1150, 0.003), { fov: 50 }) },
  { f: 1215, dur: 18, s: () => ({ pos: Bc(3.0, 1.6, 35.4), look: Bc(1.75, 1.6, 39.0), fov: 48 }) }], f);
// 15 the smoke clears: side on the whale, Thornton small in front
const S15 = (f: number) => crane(f, 1278, 80, Bc(-6, 2.0, -10), Bc(0, 1.2, 0), Bc(-8, 3.0, -13), Bc(0, 1.0, 0), 50, 50);
// 16 night office: low across the desk
const S16 = (f: number) => crane(f, 1358, 200, Of(1.2, 1.6, -0.9), Of(0.05, 1.45, 3.8), Of(-0.5, 1.45, 0.7), Of(0.0, 1.62, 3.8), 50, 48, 0.02);
// 17 today: a bulldozer burying a whale (high side)
const S17 = (f: number) => crane(f, 1575, 83, Bc(13, 6, -15), Bc(0.3, 0.8, -4.0), Bc(10, 4, -13), Bc(0.2, 1.0, -3.4), 54, 52);
// 18 the town hall: the ballot box on the table
const S18 = (f: number) => dolly(Rm(1.0, 1.7, -2.4), Rm(0.05, 1.25, 3.3), pushK(f, 1658, 0.0012), { fov: 48 });
// 19 the park: rise up to the sign, then push in as the gull lands
const S19 = (f: number) => run([{ f: 1760, s: (g) => crane(g, 1760, 60, Pk(-2.5, 0.6, -9.5), Pk(0, 1.4, 0), Pk(-0.6, 1.3, -8.3), Pk(0, 1.9, 0), 52, 50) },
  { f: 1830, dur: 40, s: () => ({ pos: Pk(-0.15, 1.3, -8.0), look: Pk(0, 1.9, 0), fov: 50 }) }], f);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_DYN, 0.4], [T_BOULDER + 0.3, 0.8], [T_BOOM, 1.4], [T_BOOM + 0.25, 1.0], [T_UP, 0.8], [T_ALL, 0.6], [T_CRUSH + 0.1, 1.0], [T_BIGGER, 0.5], [T_EXPL, 0.3]];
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
export const DOF: Dof[] = [
  { f: 0, cInf: 2 }, { f: 87, cInf: 7 }, { f: 162, cInf: 1 }, { f: 370, cInf: 5 }, { f: 527, cInf: 2 }, { f: 580, cInf: 4 },
  { f: 700, cInf: 4 }, { f: 790, cInf: 1 }, { f: 855, cInf: 2, focus: () => Bc(-3.15, duneY(18.9) + 1.3, 18.9) }, { f: 905, cInf: 8 }, { f: 933, cInf: 1 }, { f: 995, cInf: 4 },
  { f: 1050, cInf: 3 }, { f: 1150, cInf: 4 }, { f: 1278, cInf: 2 }, { f: 1358, cInf: 6 }, { f: 1575, cInf: 1 }, { f: 1658, cInf: 5 }, { f: 1760, cInf: 4 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
