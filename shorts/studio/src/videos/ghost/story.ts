// "The Ghost Army": timeline, places, cameras and lens, timed to the plain Adam voice (shorts/ghost/voice/segments.json).
export const FPS = 30;
export const TOTAL = 2070; // 69 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// FIELD = a Normandy farm lane along x at z 0, hedgerows at z -9 and z 12, the rubber tank at (0, 0, 4), the two Frenchmen
// with bicycles at z -5.5. CAMP = the Ghost Army camp: tents at z 12..16, rubber tanks in a row at z 6, the pump tank at
// the origin, the sound truck at (7, 0, -2), the easel at (-3, 0, -3), the jeep at (-9, 0, -6). CAFE = a French cafe
// (bar along x at z 3). RHINE = the west bank (z < 6, rubber tanks in rows), the river z 8..60, the east bank z > 60;
// the real crossing is far up the river at x -150. OFFICE = a canvas map tent (map table at the origin, filing cabinet at
// (3.5, 0, 3)). HALL = the Capitol hall (podium at z 4).
export const FIELD: V3 = [600, 0, 0];
export const CAMP: V3 = [300, 0, 300];
export const CAFE: V3 = [-300, 0, -300];
export const RHINE: V3 = [-600, 0, 0];
export const OFFICE: V3 = [300, 0, -300];
export const HALL: V3 = [0, 0, 600];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Fd = (x: number, y: number, z: number) => h(FIELD, x, y, z);
export const Cp = (x: number, y: number, z: number) => h(CAMP, x, y, z);
export const Cf = (x: number, y: number, z: number) => h(CAFE, x, y, z);
export const Rh = (x: number, y: number, z: number) => h(RHINE, x, y, z);
export const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
export const Hl = (x: number, y: number, z: number) => h(HALL, x, y, z);

// ---------------- word times (voice/captions.json) ----------------
export const T_TANK = 3.54, T_CARRY = 4.22, T_AWAY = 5.35, T_SEE = 6.27, T_RUBBER = 7.63, T_GHOST = 9.53, T_1100 = 10.85, T_FAKE = 13.41;
export const T_ARTISTS = 15.93, T_WEAP = 16.96, T_INFL = 17.57, T_TANKS = 18.42, T_TRUCKS = 18.68, T_CANNONS = 19.2, T_GIANT = 20.21;
export const T_BLAST = 21.02, T_ENGINES = 22.26, T_FIFTEEN = 23.23, T_MILES = 23.82, T_RADIO = 25.36, T_PAINT = 27.28, T_MARK = 28.39;
export const T_RUMOR = 29.9, T_CAFES = 30.82, T_SAW = 32.53, T_FLY = 33.34, T_TOLD = 34.32, T_AMER = 35.44, T_STRONG = 36.67;
export const T_THEN = 37.41, T_1945 = 38.37, T_SHOW = 39.89, T_RHINE = 41.15, T_PRET = 42.37, T_DIV = 43.73, T_RUB = 44.57, T_NOISE = 45.94;
export const T_FRADIO = 46.72, T_GERM = 48.07, T_WRONG = 48.99, T_REAL = 50.45, T_CROSS = 50.91, T_NORTH = 52.79, T_HOW = 53.74;
export const T_CONF = 56.09, T_BIAS = 56.85, T_EXPECT = 58.28, T_SEE2 = 58.79, T_SECRET = 60.5, T_FIFTY = 61.46, T_UNTIL = 62.52;
export const T_2024 = 62.91, T_GOLD = 65.35, T_REALONE = 66.5, T_NOT = 67.46, T_NOTRUB = 67.67;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "field" | "camp" | "cafe" | "rhine" | "office" | "hall";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 122, light: "day", set: "field", sunAz: 120, sunEl: 38 }, // hook: four GIs lift a tank, two Frenchmen watch
  { id: 2, a: 122, b: 186, light: "day", set: "field", sunAz: 150, sunEl: 38 }, // low tracking: they carry it away
  { id: 3, a: 186, b: 252, light: "day", set: "field", sunAz: 100, sunEl: 40 }, // macro: a poke, the tank wobbles: rubber
  { id: 4, a: 252, b: 450, light: "day", set: "camp", sunAz: 130, sunEl: 40 }, // wide crane over the Ghost Army camp
  { id: 5, a: 450, b: 500, light: "day", set: "camp", sunAz: 140, sunEl: 40 }, // close: the artist at his easel
  { id: 6, a: 500, b: 600, light: "day", set: "camp", sunAz: 110, sunEl: 40 }, // low: a tank, a truck, a cannon inflate
  { id: 7, a: 600, b: 735, light: "day", set: "camp", sunAz: 160, sunEl: 35 }, // hero low: the sound truck blasts
  { id: 8, a: 735, b: 795, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // close: fake radio chatter
  { id: 9, a: 795, b: 905, light: "day", set: "camp", sunAz: 120, sunEl: 40 }, // over the shoulder: painting fake markings
  { id: 10, a: 905, b: 990, light: "lamp", set: "cafe", sunAz: 120, sunEl: 40 }, // the cafe: a rumor whispered
  { id: 11, a: 990, b: 1060, light: "day", set: "field", sunAz: 120, sunEl: 38 }, // close: the Frenchmen gape, the tank flies
  { id: 12, a: 1060, b: 1120, light: "day", set: "field", sunAz: 60, sunEl: 38 }, // low hero: "very strong"
  { id: 13, a: 1120, b: 1245, light: "golden", set: "rhine", sunAz: 200, sunEl: 15 }, // wide crane: the Rhine at dusk
  { id: 14, a: 1245, b: 1335, light: "golden", set: "rhine", sunAz: 210, sunEl: 15 }, // tracking along the rubber divisions
  { id: 15, a: 1335, b: 1430, light: "night", set: "rhine", sunAz: 150, sunEl: 30 }, // night: noise and radio
  { id: 16, a: 1430, b: 1495, light: "night", set: "rhine", sunAz: 200, sunEl: 30 }, // the Germans watch the wrong spot
  { id: 17, a: 1495, b: 1595, light: "golden", set: "rhine", sunAz: 60, sunEl: 38 }, // high: the real army crosses, far north
  { id: 18, a: 1595, b: 1700, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // high: the map; confirmation bias
  { id: 19, a: 1700, b: 1785, light: "night", set: "rhine", sunAz: 180, sunEl: 30, scope: true }, // binocular POV
  { id: 20, a: 1785, b: 1870, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // macro: TOP SECRET, the drawer shuts
  { id: 21, a: 1870, b: TOTAL, light: "day", set: "hall", sunAz: 140, sunEl: 40 }, // the medal; a toy tank deflates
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

/** the carried tank's x on the lane (shots 1-2): lifted at 2.9 s, walked off along -x from 4.0 s */
export const tankX = (t: number) => -1.3 * Math.max(0, t - 4.0);
export const tankY = (t: number) => 1.45 * smooth((t - 2.45) / 0.6);
// 1 hook: behind the Frenchmen, slow push at the four GIs lifting the tank
const S1 = (f: number) => crane(f, 0, 122, Fd(-1.3, 1.5, -6.4), Fd(0, 1.6, 4), Fd(-1.0, 1.45, -5.0), Fd(-0.35, 1.6, 4), 56, 56, -0.02);
// 2 low tracking with the carriers along the lane
const S2 = (f: number) => { const x = tankX(f / FPS); return { pos: Fd(x + 2.2, 0.45, -4.6), look: Fd(x - 0.6, 1.5, 4), fov: 52, roll: 0.04 } as Shot; };
// 3 macro on the rubber flank, a finger poke
const S3 = (f: number) => { const x = tankX(f / FPS); return dolly(Fd(x - 2.6, 1.25, -1.8), Fd(x - 0.6, 1.0, 2.6), pushK(f, 186, 0.004), { fov: 46, roll: -0.03 }); };
// 4 wide crane over the camp
const S4 = (f: number) => crane(f, 252, 198, Cp(-16, 13, -20), Cp(0, 0.5, 6), Cp(-6, 3.0, -10.5), Cp(-1, 1.3, 2), 54, 48);
// 5 the artist at his easel, close
const S5 = (f: number) => dolly(Cp(-4.0, 1.55, -5.6), Cp(-2.8, 1.35, -3.0), pushK(f, 450, 0.004), { fov: 46, roll: 0.02 });
// 6 low and wide on the inflating row
const S6 = (f: number) => dolly(Cp(0.4, 1.3, -13), Cp(0, 1.2, 2.5), pushK(f, 500, 0.0015), { fov: 54 });
// 7 hero low on the sound truck's horn; the rings fly at the lens
const S7 = (f: number) => crane(f, 600, 135, Cp(1.2, 0.8, -8.0), Cp(7, 2.4, -1.8), Cp(2.6, 1.1, -6.6), Cp(7, 2.5, -1.8), 52, 48, -0.05);
// 8 the radio desk in the tent, close
const S8 = (f: number) => dolly(Of(-2.1, 1.7, -1.1), Of(-2.95, 1.15, 1.6), pushK(f, 735, 0.004), { fov: 46, roll: 0.03 });
// 9 over the painter's shoulder at the jeep's bumper
const S9 = (f: number) => crane(f, 795, 110, Cp(-8.1, 1.6, -11.8), Cp(-8.5, 1.05, -6.3), Cp(-8.3, 1.45, -11.0), Cp(-8.6, 0.95, -6.3), 50, 48, 0.02);
// 10 the cafe: along the bar to the whisper
const S10 = (f: number) => crane(f, 905, 85, Cf(2.4, 1.6, -2.2), Cf(0, 1.4, 3), Cf(1.0, 1.6, -1.7), Cf(0, 1.6, 3), 50, 47);
// 11 close on the Frenchmen
const S11 = (f: number) => dolly(Fd(-1.0, 1.6, -4.7), Fd(-1.0, 1.9, -0.8), pushK(f, 990, 0.003), { fov: 44, roll: -0.02 });
// 12 low hero on the strong man
const S12 = (f: number) => dolly(Fd(-2.2, 0.5, -3.6), Fd(-5.3, 1.9, 4.0), pushK(f, 1060, 0.002), { fov: 52, roll: 0.05 });
// 13 wide crane over the Rhine at dusk
const S13 = (f: number) => crane(f, 1120, 125, Rh(-22, 20, -34), Rh(0, 0, 30), Rh(-9, 4.5, -15), Rh(0, 1.0, 4), 56, 50);
// 14 tracking along the rubber tanks
const S14 = (f: number) => { const t = f / FPS, x = 10 - 2.0 * (t - 41.5); return { pos: Rh(x, 1.2, -6.5), look: Rh(x - 2.5, 1.2, 1.5), fov: 50, roll: 0 } as Shot; };
// 15 night: low behind the sound truck
const S15 = (f: number) => dolly(Rh(-1.4, 1.4, -11.5), Rh(-6.0, 2.3, 1.0), pushK(f, 1335, 0.002), { fov: 52, roll: -0.04 });
// 16 the east bank: behind the German officer
const S16 = (f: number) => dolly(Rh(0.45, 1.45, 59.8), Rh(0.4, 1.5, 65), pushK(f, 1430, 0.002), { fov: 54 });
// 17 high over the real crossing, far up the river
const S17 = (f: number) => crane(f, 1495, 100, Rh(-128, 14, -6), Rh(-150, 0, 30), Rh(-136, 9, 2), Rh(-150, 0.5, 30), 52, 48);
// 18 top-down onto the map table
const S18 = (f: number) => crane(f, 1595, 105, Of(-0.7, 2.9, -2.5), Of(-0.1, 0.95, 0.3), Of(0.5, 2.7, -2.3), Of(-0.1, 0.95, 0.3), 54, 52);
// 19 binocular POV across the river at the rubber tanks
const S19 = (f: number) => dolly(Rh(0.5, 2.2, 64), Rh(-1.0, 1.0, 2), pushK(f, 1700, 0.0006), { fov: 14 });
// 20 macro on the TOP SECRET drawer
const S20 = (f: number) => dolly(Of(2.7, 1.7, 0.0), Of(3.5, 1.3, 3.0), pushK(f, 1785, 0.001), { fov: 46, roll: 0.02 });
// 21 the hall: wide, then close on the medal and the toy tank
const S21 = (f: number) => run([{ f: 1870, s: (g) => crane(g, 1870, 90, Hl(-2.5, 1.8, -6), Hl(0, 1.5, 3.5), Hl(-0.9, 1.6, -0.8), Hl(-0.2, 1.4, 3.2), 50, 46) },
  { f: 1985, dur: 20, s: () => ({ pos: Hl(-0.5, 1.45, 0.9), look: Hl(0.0, 1.3, 3.2), fov: 46 }) }], f);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[2.9, 0.4], [T_RUBBER, 0.3], [T_BLAST, 0.9], [T_ENGINES, 0.6], [T_FLY, 0.6], [T_STRONG, 0.5], [T_RUB, 0.4], [T_NOISE, 0.7], [T_FRADIO, 0.4], [T_WRONG, 0.3], [T_GOLD, 0.3], [T_NOTRUB, 0.3]];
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
  { f: 0, cInf: 2 }, { f: 122, cInf: 3 }, { f: 186, cInf: 7 }, { f: 252, cInf: 1 }, { f: 450, cInf: 6 }, { f: 500, cInf: 2 },
  { f: 600, cInf: 3 }, { f: 735, cInf: 7 }, { f: 795, cInf: 5 }, { f: 905, cInf: 5 }, { f: 990, cInf: 6 }, { f: 1060, cInf: 3 },
  { f: 1120, cInf: 1 }, { f: 1245, cInf: 3 }, { f: 1335, cInf: 3 }, { f: 1430, cInf: 4 }, { f: 1495, cInf: 1 }, { f: 1595, cInf: 4 },
  { f: 1700, cInf: 1 }, { f: 1785, cInf: 7 }, { f: 1870, cInf: 4 },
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
