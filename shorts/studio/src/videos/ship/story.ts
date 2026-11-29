// "Miss Unsinkable" (Violet Jessop: Olympic 1911, Titanic 1912, Britannic 1916): timeline, places, cameras and lens,
// timed to the Adam voice-over (shorts/unsinkable/voice/segments.json). Ricks-clips camera grammar: one camera that
// keeps moving, whips between places, kicks on impacts. Sinkings are shown as ships tilting, no one is shown hurt.
export const FPS = 30;
export const TOTAL = 2130; // 71 s
export const G = 0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ---------------- places ----------------
/** the liner: centred at the origin, bow toward +x, hull x -30..30, main deck y 7, boat deck y 10 */
export const DECK_Y = 7, BOAT_Y = 10;
export const VD: V3 = [6, DECK_Y, 3.0]; // Violet's spot on the starboard promenade
export const CABIN: V3 = [300, 0, 300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
/** key moments (s) */
export const T_RAM = 13.05, T_ICE = 24.62, T_BABY = 28.6, T_GRAB = 37.0, T_MINE = 48.8, T_BRUSH = 54.0, T_JUMP = 58.1, T_HEAD = 59.66, T_LIVE = 60.86, T_MISS = 69.6;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "sea" | "cabin";
export type Variant = "olympic" | "titanic" | "britannic" | "carpathia";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; ship: Variant; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 153, light: "golden", set: "sea", ship: "olympic", sunAz: 140, sunEl: 14 }, // collected disasters
  { id: 2, a: 153, b: 303, light: "day", set: "sea", ship: "olympic" }, // 1911, stewardess on the Olympic
  { id: 3, a: 303, b: 372, light: "day", set: "sea", ship: "olympic" }, // life is good
  { id: 4, a: 372, b: 441, light: "day", set: "sea", ship: "olympic" }, // a warship rams it
  { id: 5, a: 441, b: 518, light: "day", set: "sea", ship: "olympic" }, // nobody dies, shrug
  { id: 6, a: 518, b: 616, light: "day", set: "sea", ship: "titanic" }, // brand-new ship: the Titanic
  { id: 7, a: 616, b: 779, light: "night", set: "sea", ship: "titanic" }, // the ice finds them
  { id: 8, a: 779, b: 904, light: "night", set: "sea", ship: "titanic" }, // lifeboat, a baby
  { id: 9, a: 904, b: 1070, light: "night", set: "sea", ship: "titanic" }, // she watches it sink
  { id: 10, a: 1070, b: 1203, light: "golden", set: "sea", ship: "carpathia", sunAz: 120, sunEl: 10 }, // rescue ship, baby taken
  { id: 11, a: 1203, b: 1289, light: "day", set: "sea", ship: "olympic" }, // she goes back
  { id: 12, a: 1289, b: 1452, light: "day", set: "sea", ship: "britannic" }, // 1916, nurse on the Britannic
  { id: 13, a: 1452, b: 1520, light: "day", set: "sea", ship: "britannic" }, // a mine
  { id: 14, a: 1520, b: 1650, light: "lamp", set: "cabin", ship: "britannic" }, // the toothbrush
  { id: 15, a: 1650, b: 1766, light: "day", set: "sea", ship: "britannic" }, // propellers, she jumps
  { id: 16, a: 1766, b: 1865, light: "day", set: "sea", ship: "britannic" }, // hits her head, survives
  { id: 17, a: 1865, b: 1967, light: "golden", set: "sea", ship: "olympic", sunAz: 130, sunEl: 16 }, // thirty more years at sea
  { id: 18, a: 1967, b: 2070, light: "day", set: "sea", ship: "olympic" }, // three disasters, three ships
  { id: 19, a: 2070, b: TOTAL, light: "golden", set: "sea", ship: "olympic", sunAz: 140, sunEl: 14 }, // Miss Unsinkable
];
export const XFADE: Record<number, number> = {};
export const WHIP: number[] = [153, 372, 518, 616, 779, 1070, 1203, 1289, 1520, 1650, 1766, 1865, 1967, 2070];
/** white flashes: [frame, length] (the mine) */
export const FLASHES: [number, number][] = [[Math.round(T_MINE * FPS), 8]];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];

// ---------------- the ships' poses ----------------
export type Pose = { x: number; y: number; z: number; tilt: number; list: number; yaw: number };
const P0: Pose = { x: 0, y: 0, z: 0, tilt: 0, list: 0, yaw: 0 };
/** tilt: bow-down pitch (rad, + = bow under); list: roll toward starboard (+z) */
export const linerPose = (id: number, t: number): Pose => {
  const bob = 0.06 * Math.sin(t * 1.3);
  switch (id) {
    case 4: return { ...P0, y: bob, list: t > T_RAM ? 0.025 * smooth((t - T_RAM) / 0.6) : 0 };
    case 9: { const u = smooth((t - 30.1) / 5.0); return { ...P0, y: -1.5 - 6 * u, tilt: 0.07 + 0.2 * u }; }
    case 13: { const u = smooth((t - T_MINE) / 1.8); return { ...P0, y: bob - 0.6 * u, tilt: 0.05 * u, list: 0.03 * u }; }
    case 15: case 16: return { ...P0, y: -3.5, tilt: 0.24 + 0.004 * (t - 55), list: 0.04 };
    default: return { ...P0, y: bob };
  }
};
/** the warship's bow: slides in from +z and stops in the Olympic's side */
export const warZ = (t: number) => lerp(70, 4.2, glide((t - 12.4) / 0.7));
/** the iceberg slides past the bow in shot 7 */
export const iceX = (t: number) => lerp(95, 35, smooth((t - 20.6) / 4.0));
/** lifeboat position per shot (world) */
export const BOAT: Record<number, V3> = { 8: [4, 0, 16], 9: [10, 0, 62], 15: [-26, 0, 9], 16: [-10, 0, 30] };
export const boatAt = (id: number, t: number): V3 | null => {
  const b = BOAT[id];
  if (!b) return null;
  if (id === 15) return [b[0] + 4 * smooth((t - 55.2) / 3), b[1], b[2] - 3.5 * smooth((t - 55.2) / 3)];
  return b;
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
    cur = k.cut ? full(k.s(f)) : mixC(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 10)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number) => Math.exp(-rate * Math.max(0, f - f0));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const C = (x: number, y: number, z: number) => h(CABIN, x, y, z);
const V = (x: number, y: number, z: number): V3 => h(VD, x, y, z);
/** orbit around a point: angle a (rad, 0 = +z side), radius r, height y */
const orb = (c: V3, a: number, r: number, y: number, rest: Partial<Cam> = {}): Shot => ({ pos: [c[0] + Math.sin(a) * r, y, c[2] + Math.cos(a) * r], look: c, ...rest });

const fwd = (f: number, f0: number, d: number, y = 1.6, rest: Partial<Cam> = {}) => dolly(V(d, y, 0.2), V(0, 1.25, -0.1), pushK(f, f0, 0.003), { fov: 42, ...rest });
const out = (f: number, f0: number, rest: Partial<Cam> = {}) => dolly(V(2.2, 2.4, 5.2), V(0, 1.15, 0), pushK(f, f0, 0.003), { fov: 42, ...rest });
const S1 = (f: number) => fwd(f, 0, 4.6, 1.55, { roll: 0.02 });
const S2a = (f: number): Shot => { const u = (f - 153) / 150; return { pos: [lerp(70, 34, u), lerp(26, 18, u), lerp(52, 40, u)], look: [lerp(10, 2, u), 6, 0], fov: 44 }; };
const S2b = (f: number) => out(f, 240);
const S3 = (f: number) => orb(V(0, 1.2, 0), 0.55 - 0.004 * (f - 303), 5.0, VD[1] + 2.5, { fov: 42 });
const S4a = (f: number) => dolly([-10 + 30, 22, 52], [-10, 4, 8], pushK(f, 372, 0.0025), { fov: 46 });
const S4b = (f: number) => dolly([-10 + 7, 9, 16], [-10, 5, 3.6], pushK(f, 400, 0.004), { fov: 46, roll: -0.04 });
const S5 = (f: number) => fwd(f, 441, 4.2, 1.5, { roll: 0.02 });
const S6a = (f: number): Shot => { const u = glide((f - 518) / 60); return { pos: [lerp(60, 44, u), lerp(3, 20, u), lerp(30, 48, u)], look: [lerp(20, 0, u), lerp(8, 10, u), 0], fov: 46 }; };
const S6b = (f: number) => out(f, 585, { roll: -0.02 });
const S7a = (f: number): Shot => { const u = (f - 616) / 100; return { pos: [lerp(74, 66, u), 2.6, lerp(46, 40, u)], look: [lerp(40, 46, u), 7, 4], fov: 46 }; };
const S7b = (f: number) => dolly([56, 20, 42], [32, 5, 6], pushK(f, 716, 0.003), { fov: 42, roll: 0.03 });
const S8 = (f: number) => { const b = BOAT[8]; return dolly([b[0] + 2.2, 2.0, b[2] + 3.0], [b[0], 1.05, b[2]], pushK(f, 779, 0.003), { fov: 42 }); };
const S9a = (f: number) => { const b = BOAT[9]; return dolly([b[0] + 1.2, 1.9, b[2] + 3.4], [b[0] - 2, 1.0, b[2] - 6], pushK(f, 904, 0.002), { fov: 42 }); };
const S9b = (f: number) => { const b = BOAT[9]; return dolly([b[0] + 0.8, 1.6, b[2] + 1.5], [0, 4, 0], pushK(f, 960, 0.0015), { fov: 34 }); };
const S10 = (f: number) => dolly(V(3.2, 2.6, 7.2), V(2.3, 1.1, 0), pushK(f, 1070, 0.0015), { fov: 50 });
const S11 = (f: number) => fwd(f, 1203, 3.4, 0.55, { roll: -0.03 });
const S12a = (f: number): Shot => { const u = (f - 1289) / 110; return { pos: [lerp(-60, -30, u), lerp(14, 24, u), lerp(44, 50, u)], look: [lerp(-14, 6, u), 6, 0], fov: 44 }; };
const S12b = (f: number) => out(f, 1395);
const S13 = (f: number) => dolly([40, 12, 40], [21, 4, 3], pushK(f, 1452, 0.002), { fov: 46 });
const S14 = (f: number) => dolly(C(1.4, 1.5, -2.2), C(-0.2, 1.25, 0.8), pushK(f, 1520, 0.003), { fov: 44 });
const S15a = (f: number) => dolly([-14, 5, 30], [-28, 3, 5], pushK(f, 1650, 0.002), { fov: 46 });
const S15b = (f: number): Shot => { const b = boatAt(15, T(f))!; return dolly([b[0] + 5, 4.5, b[2] + 8], [b[0] - 1, 2, b[2] - 2], pushK(f, 1735, 0.004), { fov: 44, roll: 0.04 }); };
const S16 = (f: number) => { const b = BOAT[16]; return dolly([b[0] + 2.2, 1.9, b[2] + 2.8], [b[0], 1.1, b[2]], pushK(f, 1766, 0.003), { fov: 42 }); };
const S17 = (f: number) => orb(V(0.8, 1.2, 0), -0.5 + 0.004 * (f - 1865), 5.4, VD[1] + 2.4, { fov: 42 });
const S18 = (f: number): Shot => { const u = glide((f - 1967) / 103); return { pos: [lerp(-14, 10, u), lerp(128, 112, u), lerp(96, 84, u)], look: [lerp(-2, 2, u), 0, -12], fov: 50 }; };
const S19 = (f: number) => fwd(f, 2070, 4.8, 1.7);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 153, s: S2a }, { f: 232, dur: 14, s: S2b }], 3: [{ f: 303, s: S3 }],
  4: [{ f: 372, s: S4a }, { f: 396, dur: 6, s: S4b }], 5: [{ f: 441, s: S5 }], 6: [{ f: 518, s: S6a }, { f: 580, dur: 12, s: S6b }],
  7: [{ f: 616, s: S7a }, { f: 716, dur: 14, s: S7b }], 8: [{ f: 779, s: S8 }], 9: [{ f: 904, s: S9a }, { f: 955, dur: 18, s: S9b }],
  10: [{ f: 1070, s: S10 }], 11: [{ f: 1203, s: S11 }], 12: [{ f: 1289, s: S12a }, { f: 1392, dur: 12, s: S12b }], 13: [{ f: 1452, s: S13 }],
  14: [{ f: 1520, s: S14 }], 15: [{ f: 1650, s: S15a }, { f: 1716, dur: 12, s: S15b }], 16: [{ f: 1766, s: S16 }], 17: [{ f: 1865, s: S17 }],
  18: [{ f: 1967, s: S18 }], 19: [{ f: 2070, s: S19 }],
};
const KICKS: [number, number][] = [[T_RAM, 1.8], [T_ICE, 1.6], [T_MINE, 2.0], [T_JUMP + 0.5, 0.8], [T_HEAD, 0.9], [41.67, 0.5]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) { const n = Math.floor((t - t0) * FPS + 1e-6); if (n >= 0 && n < 9) a += g * (n % 2 ? -1 : 1) * (1 - n / 9) ** 1.5; }
  return a;
};
const whipAt = (f: number) => { for (const w of WHIP) { const k = (f - w) / 7; if (k >= 0 && k < 1) return 1 - glide(k); } return 0; };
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
  const L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / hh) * m], roll: c.roll + a * 0.004 };
};
export const whipAmount = whipAt;

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 12 }, { f: 153, cInf: 0 }, { f: 232, dur: 14, cInf: 12 }, { f: 372, cInf: 0 }, { f: 396, cInf: 4 }, { f: 441, cInf: 12 },
  { f: 518, cInf: 0 }, { f: 580, dur: 12, cInf: 12 }, { f: 616, cInf: 0 }, { f: 779, cInf: 10 }, { f: 955, dur: 18, cInf: 2 },
  { f: 1070, cInf: 10 }, { f: 1289, cInf: 0 }, { f: 1392, dur: 12, cInf: 12 }, { f: 1452, cInf: 0 }, { f: 1520, cInf: 8 },
  { f: 1650, cInf: 0 }, { f: 1716, dur: 12, cInf: 4 }, { f: 1766, cInf: 10 }, { f: 1865, cInf: 12 }, { f: 1967, cInf: 0 }, { f: 2070, cInf: 14 },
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
/** a point fixed to the liner's deck, moved with the liner's pose (bob, tilt, list) */
export const onShip = (id: number, t: number, p: V3): V3 => {
  const q = linerPose(id, t), c = Math.cos(-q.tilt), s = Math.sin(-q.tilt);
  let [x, y, z] = p;
  [x, y] = [x * c - y * s, x * s + y * c];
  const cl = Math.cos(q.list), sl = Math.sin(q.list);
  [y, z] = [y * cl - z * sl, y * sl + z * cl];
  return [x + q.x, y + q.y, z + q.z];
};
