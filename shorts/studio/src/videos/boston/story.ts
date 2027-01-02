// "The Horse Flu and the Great Boston Fire" (1872): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/boston/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2055; // 68.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The street (origin): Boston brick warehouses and houses along x at z = +-STREET_W, horsecar rails down the middle.
// The firehouse (FIREHOUSE) and the stable (STABLE) are interiors far away.
export const STREET_W = 6.0;
export const FIREHOUSE: V3 = [300, 0, 300];
export const STABLE: V3 = [-300, 0, 300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];

// ---------------- key times (s, from the captions) ----------------
export const T_FIRE1 = 1.93, T_HORSE1 = 3.98, T_COLD = 4.56, T_STREETCARS = 8.81, T_DELIVERIES = 9.33, T_ENGINES = 10.9;
export const T_FLU = 12.44, T_AMERICA = 13.37, T_SICK = 15.96, T_HALT = 17.55, T_EMPTY = 18.87, T_STOPPED = 20.1, T_PLAN = 22.85;
export const T_FIVE = 23.99, T_MEN = 24.92, T_HAND = 27.17, T_CAUGHT = 30.07, T_ROPES = 31.86, T_RAN = 32.35, T_SLOW = 34.43;
export const T_ARRIVED = 36.77, T_JUMPING = 38.2, T_BUILDING = 39.22, T_CREWS = 40.13, T_TWELVE = 43.71, T_SEVEN = 45.98, T_GONE = 47.78;
export const T_ACRES = 48.5, T_CASCADE = 53.25, T_ONE = 54.57, T_NEXT1 = 56.21, T_NEXT2 = 57.38, T_NEXT3 = 58.29, T_SNIFFLE = 59.0;
export const T_HOLE = 60.38, T_REMEMBER = 62.25, T_COLD2 = 64.1, T_FIRE2 = 66.03;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "street" | "firehouse" | "stable";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; fire?: boolean; ruin?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 170, light: "night", set: "street", fire: true }, // a huge fire... a horse with a cold
  { id: 2, a: 170, b: 330, light: "day", set: "street", sunAz: 145, sunEl: 46 }, // horses did everything: streetcars, deliveries, fire engines
  { id: 3, a: 330, b: 475, light: "lamp", set: "stable" }, // the horse flu; Boston's horses get sick
  { id: 4, a: 475, b: 625, light: "day", set: "street", sunAz: 145, sunEl: 46 }, // the city grinds to a halt
  { id: 5, a: 625, b: 835, light: "lamp", set: "firehouse" }, // the chief's plan: 500 men to pull the engines
  { id: 6, a: 835, b: 930, light: "night", set: "street", fire: true }, // November 9th: a warehouse catches fire
  { id: 7, a: 930, b: 1080, light: "night", set: "street", fire: true }, // the men pull; slow
  { id: 8, a: 1080, b: 1205, light: "night", set: "street", fire: true }, // the fire jumps building to building
  { id: 9, a: 1205, b: 1340, light: "golden", set: "street", sunAz: 70, sunEl: 12, fire: true }, // crews from other towns, 12 miles
  { id: 10, a: 1340, b: 1520, light: "day", set: "street", ruin: true }, // 770 buildings, 65 acres
  { id: 11, a: 1520, b: 1660, light: "night", set: "street" }, // it's called a cascading failure
  { id: 12, a: 1660, b: 1900, light: "night", set: "street" }, // the dominoes: sniffle -> hole in Boston
  { id: 13, a: 1900, b: TOTAL, light: "day", set: "stable" }, // when the horses catch a cold... the city catches fire
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 6, 3: 6, 4: 6, 5: 6, 6: 6, 9: 6, 10: 6, 11: 8, 13: 6 };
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
const Fh = (x: number, y: number, z: number) => h(FIREHOUSE, x, y, z);
const St = (x: number, y: number, z: number) => h(STABLE, x, y, z);
export const HORSE_SICK: V3 = [-0.6, 0, 1.5]; // the sick horse in the street (shot 1)
export const WAREHOUSE_X = 4.0; // the warehouse that catches fire (south side, z = +STREET_W)

// 1 night: high over the burning street, crane down to the sick horse; snap on "cold"
const S1a = (f: number) => crane(f, 0, 115, [5.4, 0.9, -4.8], [-1.9, 5.2, 6], [-0.9, 1.5, -5.0], [HORSE_SICK[0] - 0.1, 1.25, HORSE_SICK[2]], 60, 46);
const S1b = (_f: number): Shot => ({ pos: [HORSE_SICK[0] - 0.5, 1.4, HORSE_SICK[2] - 4.3], look: [HORSE_SICK[0] - 0.55, 1.5, HORSE_SICK[2]], fov: 42, roll: 0.03 });
// 2 day: track along the busy street: horsecar, wagon, the horse-drawn engine
export const PARADE = (t: number) => 3 - 1.2 * (t - 5.7); // the streetcar's x; the wagon follows 10 m behind it, the fire engine 20 m
const S2 = (f: number) => { const x = PARADE(f / FPS) + 10 * glide((f - 262) / 20) + 9.0 * glide((f - 300) / 18), a = clamp01((f - 170) / 160); return { pos: [x - 8.0 + 0.6 * a, 1.9, -5.3], look: [x - 2.1, 1.75, 0.7], fov: 58 } as Shot; };
// 3 the stable: the sick horses; the map
const S3 = (f: number) => dolly(St(0.35, 1.8, -5.6), St(0.25, 1.75, 1.0), pushK(f, 330, 0.0025), { fov: 46 });
// 4 day: the stopped street, the empty streetcar
const S4 = (f: number) => dolly([-7.0, 1.9, -5.0], [-0.9, 1.5, 0.4], pushK(f, 475, 0.0014), { fov: 55, roll: -0.02 });
// 5 the firehouse: the chief, the plan, the men at the ropes
const S5a = (f: number) => dolly(Fh(0.0, 1.8, -6.0), Fh(0.0, 1.5, 0.8), pushK(f, 625, 0.0022), { fov: 46 });
const S5b = (f: number) => dolly(Fh(-1.9, 1.5, -4.8), Fh(0.3, 1.5, 1.8), pushK(f, 740, 0.0015), { fov: 50 });
// 6 night: the warehouse front; flames burst on "fire"
const S6 = (f: number) => dolly([WAREHOUSE_X + 0.6, 1.8, -2.0], [WAREHOUSE_X, 4.0, STREET_W], pushK(f, 835, 0.003), { fov: 50 });
// 7 night: the men hauling the engine down the street toward the glow (they run left to right)
const S7 = (f: number) => { const x = -14 + 0.75 * (f / FPS - 31); return { pos: [x + 1.7, 1.5, -5.2], look: [x + 0.15, 1.35, 0.5], fov: 54 } as Shot; };
// 8 night: wide on the burning block; pull back as the fire jumps
const S8 = (f: number) => crane(f, 1080, 125, [WAREHOUSE_X - 2, 1.4, -5.2], [WAREHOUSE_X - 0.6, 2.8, STREET_W], [WAREHOUSE_X - 3.8, 2.6, -5.4], [WAREHOUSE_X + 1.5, 4.9, STREET_W], 58, 66);
// 9 golden dawn: a far crew hauling their engine along the street
const S9 = (f: number) => { const x = 24 + 1.05 * (f / FPS - 40.17); return { pos: [x + 1.9, 1.45, -5.3], look: [x + 0.3, 1.45, 0.5], fov: 54 } as Shot; };
// 10 day: the ruins; crane up for the scale
const S10 = (f: number) => crane(f, 1340, 170, [2, 1.7, -5.0], [0, 1.9, 3.0], [-2.6, 6.2, -7.0], [0.3, 1.9, 4.0], 48, 56);
// 11 night fog: push to the figure under the amber lamp
const S11 = (f: number) => crane(f, 1520, 120, [16, 1.9, -0.6], [0, 1.8, 0], [4.8, 1.75, -0.5], [0, 1.9, 0], 44, 42);
// 12 night: the dominoes, tracking along them
const S12 = (f: number) => { // after the last domino drops in, the camera rises and dives at the hole (it used to stand still on an empty street)
  const z = lerp(2.7, -4.7, smooth((f - 1660) / 170)), k = smooth((f - 1822) / 82), e = Math.max(0, f - 1822) * 0.004;
  return { pos: [lerp(6.6, 2.5, k) - e, lerp(1.7, 4.4, k) - e, lerp(z + 0.9, -3.9, k)], look: [lerp(0, 0.1, k), lerp(1.25, 0.05, k), lerp(z, -5.1, k)], fov: 48, roll: 0.07 * k } as Shot; };
// 13 the stable: the sick horse sneezes; snap on "fire"
const S13a = (f: number) => dolly(St(-0.3, 1.6, -6.4), St(-0.15, 1.5, 0.0), pushK(f, 1900, 0.0015), { fov: 46 });
const S13b = (_f: number): Shot => ({ pos: St(-0.55, 1.5, -4.4), look: St(-0.5, 1.6, 0.0), fov: 46, roll: 0.03 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 132, dur: 5, s: S1b }],
  2: [{ f: 170, s: S2 }],
  3: [{ f: 330, s: S3 }],
  4: [{ f: 475, s: S4 }],
  5: [{ f: 625, s: S5a }, { f: 740, dur: 14, s: S5b }],
  6: [{ f: 835, s: S6 }],
  7: [{ f: 930, s: S7 }],
  8: [{ f: 1080, s: S8 }],
  9: [{ f: 1205, s: S9 }],
  10: [{ f: 1340, s: S10 }],
  11: [{ f: 1520, s: S11 }],
  12: [{ f: 1660, s: S12 }],
  13: [{ f: 1900, s: S13a }, { f: 1979, dur: 4, s: S13b }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_COLD, 1.0], [T_ENGINES, 0.7], [T_HALT, 0.8], [T_HAND, 0.8], [T_CAUGHT, 1.1], [T_ARRIVED, 0.9], [T_GONE, 1.0], [T_HOLE, 1.0], [T_FIRE2, 1.3]];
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
  { f: 0, cInf: 0 }, { f: 100, dur: 30, cInf: 10 }, { f: 132, cInf: 14 }, { f: 170, cInf: 6 }, { f: 330, cInf: 10 }, { f: 475, cInf: 8 },
  { f: 625, cInf: 10 }, { f: 835, cInf: 6 }, { f: 930, cInf: 8 }, { f: 1080, cInf: 4 }, { f: 1205, cInf: 8 }, { f: 1340, cInf: 4 },
  { f: 1520, cInf: 8 }, { f: 1660, cInf: 8 }, { f: 1900, cInf: 12 }, { f: 1979, cInf: 16 },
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
