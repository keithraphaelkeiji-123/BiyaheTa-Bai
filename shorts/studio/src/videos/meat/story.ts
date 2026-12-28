// "The Kentucky Meat Shower" (1876): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/bunyan/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 1765; // 58.8 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The DMZ set sits at DMZ: the border line along x at z = 10, the poplar at TREE (local), the UN checkpoint on the
// +x side (screen LEFT when looking +z), the far post and the bridge beyond. The coast (origin) is used for the
// carrier at sea; the office is the command room; the lab is unused.
export const DMZ: V3 = [600, 0, 0];
export const TREE: V3 = [-2, 0, 6];
export const CEM: V3 = [-35, 0, -8];
export const LAB: V3 = [300, 0, 300];
export const OFFICE: V3 = [-300, 0, 300];
/** the soap kettle in the farm yard (farm-local); NEST kept for the engine */
export const YARD: V3 = [-3, 0, 3.8];
export const NEST: V3 = [-6.5, 7.55, 9];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Dz = (x: number, y: number, z: number): V3 => [DMZ[0] + x, DMZ[1] + y, DMZ[2] + z];

// The Crouch farm is the DMZ group (farmhouse at x -6.5, z 9 with its porch; the yard and the soap kettle at YARD; the
// barn at x 7.5; rail fences). OFFICE is the 1876 study / lab, LAB the Bath County museum.
// ---------------- key times (s, from the captions) ----------------
export const T_RAINED = 1.06, T_TASTE = 4.56, T_CROUCH = 7.73, T_SOAP = 8.55, T_CLEAR = 12.12, T_CHUNKS = 13.05, T_SNOW = 15.40;
export const T_AREA = 18.97, T_PIECES = 21.23, T_INCHES = 22.27, T_MEN = 24.16, T_ATE = 26.17, T_MUTTON = 27.86, T_VENISON = 28.65;
export const T_ALGAE = 33.20, T_RAINING = 35.29, T_MICRO = 37.38, T_LUNG = 38.35, T_MUSCLE = 38.78, T_CART = 39.37;
export const T_WHERE = 40.56, T_VULTURES = 42.84, T_THREAT = 44.64, T_THROW = 45.36, T_LIGHTER = 46.80, T_AWAY = 47.57;
export const T_FLOCK = 49.02, T_RAINMEAT = 50.24, T_TODAY = 51.12, T_MUSEUM = 52.95, T_JAR = 54.72, T_LUNCH = 56.83;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "park" | "lab" | "office" | "dmz";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 140, light: "day", set: "dmz", sunAz: 180, sunEl: 40 }, // hook: meat falls from a clear sky; two men taste it
  { id: 2, a: 140, b: 235, light: "day", set: "dmz", sunAz: 180, sunEl: 35 }, // the Crouch farm, wide
  { id: 3, a: 235, b: 380, light: "day", set: "dmz", sunAz: 180, sunEl: 35 }, // Mrs Crouch stirs her soap; the clear sky
  { id: 4, a: 380, b: 490, light: "day", set: "dmz", sunAz: 180, sunEl: 35 }, // the meat starts falling, like snowflakes
  { id: 5, a: 490, b: 640, light: "day", set: "dmz", sunAz: 180, sunEl: 40 }, // aerial: flakes of flesh over the yard
  { id: 6, a: 640, b: 700, light: "day", set: "dmz", sunAz: 180, sunEl: 35 }, // macro: a piece, three or four inches
  { id: 7, a: 700, b: 790, light: "day", set: "dmz", sunAz: 180, sunEl: 35 }, // two curious men pick some up
  { id: 8, a: 790, b: 890, light: "day", set: "dmz", sunAz: 180, sunEl: 35 }, // they chew: mutton? venison?
  { id: 9, a: 890, b: 1065, light: "lamp", set: "office" }, // the scientist and the algae idea; but it wasn't raining
  { id: 10, a: 1065, b: 1200, light: "lamp", set: "office" }, // under the microscope: lung, muscle, cartilage
  { id: 11, a: 1200, b: 1310, light: "day", set: "dmz", sunAz: 180, sunEl: 40 }, // up from the yard to the circling vultures
  { id: 12, a: 1310, b: 1450, light: "day", set: "dmz", sunAz: 180, sunEl: 40 }, // a startled vulture throws up and flies off
  { id: 13, a: 1450, b: 1535, light: "day", set: "dmz", sunAz: 180, sunEl: 40 }, // the whole flock at once: it rains meat
  { id: 14, a: 1535, b: TOTAL, light: "day", set: "lab" }, // the museum: the jar; nobody's lunch
];
export const XFADE: Record<number, number> = { 2: 8, 3: 6, 4: 6, 5: 6, 6: 6, 7: 6, 8: 6, 9: 8, 10: 6, 11: 8, 12: 6, 13: 6, 14: 8 };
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
const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
const La = (x: number, y: number, z: number) => h(LAB, x, y, z);
const Yd = (x: number, y: number, z: number) => Dz(YARD[0] + x, YARD[1] + y, YARD[2] + z);

// 1 hook: worm's-eye up into a clear sky full of falling meat; down to the two men tasting it
const S1 = (f: number) => run([{ f: 0, s: () => ({ pos: Yd(2.2, 0.5, -6.0), look: Yd(0.5, 8, 4), fov: 60, roll: 0.05 }) },
  { f: 84, dur: 30, s: () => ({ pos: Yd(2.4, 1.5, -4.0), look: Yd(1.5, 1.75, -0.4), fov: 50, roll: 0.02 }) }], f);
// 2 the farm: high wide, crane down toward the yard
const S2 = (f: number) => crane(f, 140, 95, Dz(10, 9, -18), Dz(-3, 2, 6), Dz(5, 5, -10), Dz(-4, 1.5, 5), 52, 48);
// 3 Mrs Crouch at the kettle: side medium, then tilt up to the clear sky
const S3 = (f: number) => run([{ f: 235, s: (g) => dolly(Yd(3.4, 1.6, -3.6), Yd(0.4, 1.3, -0.1), pushK(g, 235, 0.003), { fov: 46 }) },
  { f: 352, dur: 22, s: () => ({ pos: Yd(3.0, 1.0, -3.6), look: Yd(0.5, 9, 6), fov: 54 }) }], f);
// 4 the meat starts falling: low close on her face, flakes drifting past
const S4 = (f: number) => dolly(Yd(2.4, 1.2, -2.8), Yd(0.9, 1.54, -0.2), pushK(f, 380, 0.003), { fov: 46, roll: -0.04 });
// 5 aerial: crane up over the yard dotted with meat
const S5 = (f: number) => crane(f, 490, 150, Yd(5, 6, -8), Yd(0, 0, 0.5), Yd(7, 14, -12), Yd(0, 0, 1), 54, 56);
// 6 macro: a piece on the fence rail by a folding rule
const S6 = (f: number) => dolly(Dz(1.62, 1.13, 0.1), Dz(2.0, 1.02, 0.5), pushK(f, 640, 0.003), { fov: 40 });
// 7 the two curious men pick some up: angle across the yard
const S7 = (f: number) => dolly(Yd(2.9, 1.5, -4.0), Yd(1.6, 1.4, -0.6), pushK(f, 700, 0.001), { fov: 50, roll: 0.03 });
// 8 chewing: close on their faces
const S8 = (f: number) => dolly(Yd(2.7, 1.6, -3.6), Yd(1.55, 1.75, -0.3), pushK(f, 790, 0.001), { fov: 54 });
// 9 the study: the scientist with a jar; over to the sunny window on 'wasn't raining'
const S9 = (f: number) => run([{ f: 890, s: (g) => dolly(Of(0.9, 1.7, 0.4), Of(-0.2, 1.5, 3.6), pushK(g, 890, 0.002), { fov: 50 }) },
  { f: 1040, dur: 18, s: () => ({ pos: Of(1.2, 1.9, 2.2), look: Of(2.2, 3.0, 5.9), fov: 50 }) }], f);
// 10 the microscope: POV into the eyepiece view
const S10 = (f: number) => dolly(Of(-0.2, 1.42, 1.65), Of(-0.2, 1.45, 3.2), pushK(f, 1065, 0.0006), { fov: 50 });
// 11 from the yard up into the sky: the vultures circling
const S11 = (f: number) => crane(f, 1200, 100, Yd(1.5, 1.2, -4.5), Yd(0, 1.5, 0), Yd(1.6, 0.8, -5.0), Yd(1, 16.5, 10), 52, 58);
// 12 up among the vultures: track one as it is startled, throws up and flaps away
const S12 = (f: number) => { const u = (f - 1310) / 140; return { pos: Yd(2.6 - 1.0 * u, 15.0, 7.0), look: Yd(0.4 - 1.0 * u, 16.75, 11.5), fov: 50, roll: 0.04 } as Shot; };
// 13 the whole flock: low hero angle from the yard as meat rains down
const S13 = (f: number) => dolly(Yd(1.6, 0.7, -2.6), Yd(0.4, 4.7, 6), pushK(f, 1450, 0.0004), { fov: 60, roll: -0.04 });
// 14 the museum: crane in to the jar, the plaque, then the guard and his lunch
const S14 = (f: number) => run([{ f: 1535, s: (g) => crane(g, 1535, 110, La(-2.4, 2.4, -3.8), La(0, 1.5, 2.6), La(-0.6, 1.6, -1.3), La(-0.1, 1.3, 2.6), 52, 48) },
  { f: 1648, dur: 18, s: () => ({ pos: La(-0.5, 1.15, -1.0), look: La(-0.27, 0.95, 2.13), fov: 46 }) },
  { f: 1700, dur: 18, s: () => ({ pos: La(-2.4, 1.5, -1.2), look: La(-3.9, 1.2, 0.8), fov: 46 }) }], f);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 140, s: S2 }], 3: [{ f: 235, s: S3 }], 4: [{ f: 380, s: S4 }], 5: [{ f: 490, s: S5 }],
  6: [{ f: 640, s: S6 }], 7: [{ f: 700, s: S7 }], 8: [{ f: 790, s: S8 }], 9: [{ f: 890, s: S9 }], 10: [{ f: 1065, s: S10 }],
  11: [{ f: 1200, s: S11 }], 12: [{ f: 1310, s: S12 }], 13: [{ f: 1450, s: S13 }], 14: [{ f: 1535, s: S14 }],
};
const KICKS: [number, number][] = [[T_TASTE, 0.7], [T_CHUNKS, 0.8], [T_ATE, 0.6], [T_RAINING, 0.5], [T_VULTURES, 0.9], [T_THROW, 1.0], [T_RAINMEAT, 1.3], [T_LUNCH, 0.6]];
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
  { f: 0, cInf: 2 }, { f: 140, cInf: 2 }, { f: 235, cInf: 6 }, { f: 380, cInf: 8 }, { f: 490, cInf: 1 }, { f: 640, cInf: 12 },
  { f: 700, cInf: 6 }, { f: 790, cInf: 8 }, { f: 890, cInf: 8 }, { f: 1065, cInf: 4 }, { f: 1200, cInf: 2 }, { f: 1310, cInf: 2 },
  { f: 1450, cInf: 2 }, { f: 1535, cInf: 6 },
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
