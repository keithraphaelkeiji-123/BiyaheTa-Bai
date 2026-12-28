// "The 1904 Olympic Marathon": timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/marathon/voice/segments.json). One camera that keeps moving (push, track, orbit, crane), place changes by
// fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2025; // 67.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// ROAD = the dusty Missouri course: dirt road along x at local z = 0, fences at z = +-4.5; the +z side has the orchard
// (x 160..190), the wheat field (x 200..320) and the farmhouse (x -60); the -z side has telegraph poles, Sullivan's spot
// (x 60), the water station (x 100) and the dropouts (x 140). STAD = Francis Field: track along x, finish line at x = 0,
// grandstand on +z. OFFICE = Sullivan's office at night. BOSTON = a brick street along x (1905), buildings at z = +-5.
export const ROAD: V3 = [600, 0, 0];
export const STAD: V3 = [300, 0, 300];
export const OFFICE: V3 = [-300, 0, 300];
export const BOSTON: V3 = [-600, 0, 0];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Rd = (x: number, y: number, z: number) => h(ROAD, x, y, z);
export const St = (x: number, y: number, z: number) => h(STAD, x, y, z);
export const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
export const Bo = (x: number, y: number, z: number) => h(BOSTON, x, y, z);

// ---------------- word times (voice/captions.json) ----------------
export const T_RAT = 2.89, T_AND = 4.5, T_WIN = 5.98, T_STL = 7.89, T_HEAT = 10.59, T_DUSTY = 10.82, T_CARS = 12.38, T_DUST = 13.67;
export const T_SULL = 15.4, T_STUDY = 17.02, T_DEHY = 17.35, T_ONE = 19.35, T_WATER = 19.54, T_TWELVE = 20.53;
export const T_32 = 21.84, T_STARTED = 22.57, T_ONLY = 23.27, T_14 = 23.61;
export const T_CUBAN = 24.97, T_MAIL = 25.52, T_ORCH = 27.38, T_ATE = 27.93, T_ROTTEN = 28.57, T_NAP = 29.87, T_STILL = 30.07, T_FOURTH = 31.52;
export const T_SA = 32.3, T_LEN = 33.65, T_CHASED = 34.87, T_DOGS = 36.88;
export const T_FRED = 37.75, T_CROSSED = 38.14, T_FIRST = 39.2, T_CROWD = 40.06, T_CHEER = 40.25, T_RIDDEN = 41.77, T_CAR = 42.3, T_ELEVEN = 43.22;
export const T_GOLD = 44.91, T_HICKS = 45.83, T_TRAINERS = 46.72, T_STRYCH = 47.79, T_MIXED = 49.32, T_EGG = 49.86, T_BRANDY = 50.59, T_GOING = 51.51;
export const T_END = 52.59, T_CARRY = 53.73, T_HOW = 54.92, T_WELL = 56.33, T_LOOP = 57.1, T_NOTHING = 57.92, T_NOBODY = 59.4, T_YET = 60.72;
export const T_NEVER = 61.65, T_ANOTHER = 62.22, T_LORZ2 = 63.7, T_BOSTON = 64.12, T_FOOT = 65.11;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "road" | "stad" | "office" | "boston";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
const D = { light: "day" as Light, sunAz: 140, sunEl: 52 };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 132, set: "road", ...D }, // hook: macro on a skull bottle and a spoon; pull back to the staggering runner
  { id: 2, a: 132, b: 200, set: "stad", ...D }, // the winner holds up the cup, eyes spinning
  { id: 3, a: 200, b: 330, set: "road", ...D, sunEl: 60 }, // aerial: the pack on the dusty road, cars behind
  { id: 4, a: 330, b: 428, set: "road", ...D }, // low side track: a car roars past, dust swallows the runners
  { id: 5, a: 428, b: 540, set: "road", ...D, sunAz: 200 }, // Sullivan with his clipboard by the road
  { id: 6, a: 540, b: 650, set: "road", ...D }, // the one water station; crane up to the long dry road
  { id: 7, a: 650, b: 700, set: "stad", ...D }, // high: the start, a pistol puff, 32 men surge
  { id: 8, a: 700, b: 745, set: "road", ...D, sunAz: 110 }, // ground level: runners collapsed by the road
  { id: 9, a: 745, b: 870, set: "road", ...D, sunAz: 160 }, // the orchard: Carvajal picks and bites an apple
  { id: 10, a: 870, b: 960, set: "road", ...D, sunAz: 160 }, // top-down: he naps under the tree, then dashes off
  { id: 11, a: 960, b: 1120, set: "road", ...D, sunAz: 120 }, // fast track: Taunyane chased through the wheat by dogs
  { id: 12, a: 1120, b: 1215, set: "stad", ...D }, // low hero: Lorz breaks the tape, the crowd cheers
  { id: 13, a: 1215, b: 1330, set: "road", ...D, sunAz: 150 }, // flashback: Lorz riding in a car, waving
  { id: 14, a: 1330, b: 1395, set: "stad", ...D, sunAz: 200 }, // over the shoulder: the official points; the gold goes to Hicks
  { id: 15, a: 1395, b: 1560, set: "road", ...D }, // the trainers dose Hicks: egg, brandy, the bottle
  { id: 16, a: 1560, b: 1640, set: "stad", ...D }, // the big finish: Hicks carried across the line, flashes, hats in the air
  { id: 17, a: 1640, b: 1735, light: "lamp", set: "office" }, // night: Sullivan opens the rule book; a hole right through it
  { id: 18, a: 1735, b: 1835, light: "lamp", set: "office" }, // top-down: blank pages flip; he shrugs
  { id: 19, a: 1835, b: 1915, light: "golden", set: "road", sunAz: 160, sunEl: 18 }, // Hicks on his porch; the shoes on a nail
  { id: 20, a: 1915, b: TOTAL, set: "boston", ...D, sunAz: 210, sunEl: 40 }, // Boston 1905: Lorz runs on foot past a car
];
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = [];
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  if (FPS) return [{ id: shotAt(f).id, alpha: 1 }]; // clean cuts, no double pictures
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- where people are (shared with cast.ts) ----------------
/** Hicks shuffling along the road with his trainers (shots 1, 15) */
export const hicksX = (t: number) => (t < 10 ? 0.5 * t : 20 + 0.6 * (t - 46.5));
/** the pack in shots 3-4 */
export const packX = (t: number) => (t < 11 ? -30 + 3 * (t - 6.67) : 26 + 3 * (t - 11));
/** Taunyane in the wheat (shot 11) */
export const lenX = (t: number) => 210 + 4.6 * (t - 32);
/** the car with Lorz aboard (shot 13) */
export const carX = (t: number) => 300 + 7 * (t - 40.5);
/** Lorz in Boston, running toward -x down the street (shot 20) */
export const bostonX = (t: number) => 20 - 3.2 * (t - 63.83);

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

// 1 hook: macro on the skull bottle and the spoon at the runner's lips; pull back low to reveal him and the dusty road
const S1 = (f: number) => { const t = f / FPS, x = hicksX(t);
  return run([{ f: 0, s: () => ({ pos: Rd(x + 0.42, 1.4, -2.75), look: Rd(x + 0.42, 1.5, 0.2), fov: 46, roll: 0.03 }) },
    { f: 60, dur: 50, s: () => ({ pos: Rd(x + 2.6, 0.75, -3.6), look: Rd(x + 0.1, 1.55, 0.3), fov: 48, roll: -0.03 }) }], f); };
// 2 the stadium: low hero angle on the dazed winner holding up the cup
const S2 = (f: number) => dolly(St(1.2, 0.95, -2.7), St(0, 1.65, 1.2), pushK(f, 132, 0.004), { fov: 50, roll: 0.04 });
// 3 aerial establishing: the pack on the dusty road, the cars behind them; crane down
const S3 = (f: number) => { const t = f / FPS, x = packX(t);
  return crane(f, 200, 130, Rd(x - 18, 16, -20), Rd(x - 4, 0, 2), Rd(x - 8, 4.2, -8.5), Rd(x - 2, 0.8, 0.5), 54, 50); };
// 4 low side track at hip height; a car roars through the foreground and the dust swallows the runners
const S4 = (f: number) => { const t = f / FPS, x = packX(t); return { pos: Rd(x + 1.45, 2.5, -5.6), look: Rd(x + 0.2, 1.2, 0.9), fov: 51, roll: 0.02 } as Shot; };
// 5 Sullivan by the road: low angle, push in to his face
const S5 = (f: number) => dolly(Rd(61.0, 1.15, -4.2), Rd(60.0, 1.38, -2.4), pushK(f, 428, 0.0015), { fov: 46, roll: -0.03 });
// 6 the water station: close on the runner drinking, then crane up and back down the long empty road
const S6 = (f: number) => run([{ f: 540, s: (g) => dolly(Rd(101.3, 1.4, -0.9), Rd(99.8, 1.3, -3.3), pushK(g, 540, 0.003), { fov: 48 }) },
  { f: 575, dur: 60, s: () => ({ pos: Rd(101.5, 5.2, -7.6), look: Rd(116, 0.6, 0.2), fov: 52 }) }], f);
// 7 the start: high angle over the line
const S7 = (f: number) => dolly(St(-4, 12, -11), St(-13, 0, 0.5), pushK(f, 650, 0.003), { fov: 50 });
// 8 ground level beside the dropouts
const S8 = (f: number) => dolly(Rd(140.6, 1.5, -5.2), Rd(140.0, 0.8, 0), pushK(f, 700, 0.002), { fov: 56, roll: 0.03 });
// 9 the orchard: from the road, push in on Carvajal under the tree
const S9 = (f: number) => run([{ f: 745, s: (g) => dolly(Rd(173.2, 1.6, 1.0), Rd(169.6, 1.5, 6.6), pushK(g, 745, 0.002), { fov: 52 }) },
  { f: 808, dur: 26, s: () => ({ pos: Rd(171.5, 1.5, 3.7), look: Rd(169.6, 1.6, 6.3), fov: 48 }) }], f);
// 10 top-down on the nap; he jumps up and dashes off
const S10 = (f: number) => { const go = 3.0 * smooth((f / FPS - 30.45) / 0.5) * Math.max(0, f / FPS - 30.45); return dolly(Rd(168.6 + go, 2.5, 2.4), Rd(169.3 + go, 0.75, 6.6 - 0.25 * go), pushK(f, 870, 0.001), { fov: 48, roll: 0.03 }); };
// 11 fast low track through the wheat beside Taunyane and the dogs
const S11 = (f: number) => { const t = f / FPS, x = lenX(t); return { pos: Rd(x - 2.4, 1.0, 4.6), look: Rd(x - 0.7, 0.75, 9), fov: 52, roll: 0.05 * Math.sin(t * 9) } as Shot; };
// 12 low hero beyond the line: Lorz breaks the tape, the stand behind him
const S12 = (f: number) => dolly(St(-3.2, 0.5, -1.6), St(0.4, 1.5, 0.4), pushK(f, 1120, 0.002), { fov: 54, roll: -0.03 });
// 13 tracking alongside the car: Lorz in the passenger seat, waving at the runners he passes
const S13 = (f: number) => { const t = f / FPS, x = carX(t); return { pos: Rd(x + 0.7, 2.0, -4.0), look: Rd(x - 0.12, 1.35, 0.1), fov: 50, roll: -0.02 } as Shot; };
// 14 over the official's shoulder onto Lorz; then swing to Hicks
const S14 = (f: number) => run([{ f: 1330, s: () => ({ pos: St(0.58, 1.45, -2.4), look: St(0.58, 1.4, 0.7), fov: 60 }) },
  { f: 1356, dur: 12, s: () => ({ pos: St(-0.7, 1.5, -2.0), look: St(-2.8, 1.4, 1.4), fov: 46 }) }], f);
// 15 the trainers dose Hicks: side track, push into the cup, then up to his face
const S15 = (f: number) => { const t = f / FPS, x = hicksX(t);
  return run([{ f: 1395, s: () => ({ pos: Rd(x - 1.0, 1.3, -3.4), look: Rd(x + 0.4, 1.35, 0), fov: 48 }) },
    { f: 1478, dur: 20, s: () => ({ pos: Rd(x + 0.45, 1.4, -3.1), look: Rd(x + 0.42, 1.45, -0.1), fov: 46 }) },
    { f: 1538, dur: 14, s: () => ({ pos: Rd(x - 0.3, 1.55, -1.5), look: Rd(x, 1.65, 0.3), fov: 42, roll: 0.06 }) }], f); };
// 16 the big finish: low wide, crane up as Hicks is carried over the line
const S16 = (f: number) => crane(f, 1560, 80, St(2.6, 0.5, -2.8), St(-0.6, 1.5, 0.5), St(3.2, 1.6, -2.5), St(-0.2, 1.4, 0.6), 56, 58);
// 17 the night office: low across the desk at Sullivan and the rule book
const S17 = (f: number) => dolly(Of(0.4, 1.5, 0.9), Of(-0.12, 1.4, 3.8), pushK(f, 1640, 0.0012), { fov: 48, roll: 0.03 });
// 18 top-down on the blank pages, then pull up to his shrug
const S18 = (f: number) => run([{ f: 1735, s: () => ({ pos: Of(0.05, 2.15, 2.75), look: Of(0.03, 0.9, 3.12), fov: 49 }) },
  { f: 1775, cut: true, s: () => ({ pos: Of(-0.6, 1.5, 1.0), look: Of(0, 1.4, 3.8), fov: 48 }) }], f);
// 19 golden porch: push in on Hicks in his rocking chair
const S19 = (f: number) => dolly(Rd(-57.6, 1.25, 3.4), Rd(-60.0, 1.2, 8.6), pushK(f, 1835, 0.003), { fov: 46, roll: -0.02 });
// 20 Boston: backing up ahead of Lorz as he runs past the car; then let him come to us
const S20 = (f: number) => { const t = f / FPS, x = bostonX(t);
  return { pos: Bo(x - 4.4, 1.05, 0.9), look: Bo(x + 0.5, 1.45, -0.1), fov: 50, roll: 0.02 } as Shot; };

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_RAT, 0.5], [T_CARS + 0.2, 0.8], [T_32, 0.6], [T_ROTTEN, 0.5], [T_STILL, 0.5], [T_DOGS, 0.6], [T_CROSSED + 0.4, 0.6], [T_CARRY, 0.8], [T_LOOP, 0.6], [T_FOOT, 0.4]];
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
  { f: 0, cInf: 8 }, { f: 60, dur: 40, cInf: 4 }, { f: 132, cInf: 4 }, { f: 200, cInf: 1 }, { f: 330, cInf: 3 }, { f: 428, cInf: 5 }, { f: 540, cInf: 5 },
  { f: 575, dur: 40, cInf: 2 }, { f: 650, cInf: 2 }, { f: 700, cInf: 5 }, { f: 745, cInf: 3 }, { f: 870, cInf: 3 }, { f: 960, cInf: 4 },
  { f: 1120, cInf: 4 }, { f: 1215, cInf: 4 }, { f: 1330, cInf: 6 }, { f: 1395, cInf: 4 }, { f: 1478, dur: 20, cInf: 8 }, { f: 1538, cInf: 6 },
  { f: 1560, cInf: 3 }, { f: 1640, cInf: 6 }, { f: 1735, cInf: 7 }, { f: 1772, dur: 20, cInf: 6 }, { f: 1835, cInf: 5 }, { f: 1915, cInf: 4 },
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
