// "Operation Paul Bunyan" (1976): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/bunyan/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 1815; // 60.5 s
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
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Dz = (x: number, y: number, z: number): V3 => [DMZ[0] + x, DMZ[1] + y, DMZ[2] + z];
const TR = (x: number, y: number, z: number): V3 => Dz(TREE[0] + x, y, TREE[2] + z);

// ---------------- key times (s, from the captions) ----------------
export const T_1976 = 0.04, T_HELI = 2.34, T_BOMB = 3.01, T_CARRIER = 3.79, T_TREE = 5.99;
export const T_ZONE = 8.83, T_POPLAR = 9.58, T_VIEW = 11.24, T_POSTS = 13.01;
export const T_CREW = 14.24, T_TRIM = 15.17, T_NK = 16.01, T_STOP = 17.68, T_FIGHT = 18.37, T_KILLED = 20.73;
export const T_THREE = 21.70, T_BACK = 23.11, T_TREE2 = 23.92;
export const T_800 = 25.63, T_27 = 26.62, T_B52 = 28.44, T_OVER = 29.82, T_CARR = 31.52, T_COAST = 32.65;
export const T_ENG = 34.21, T_SAW = 34.97, T_CUT = 35.87, T_ONE = 36.31;
export const T_40 = 38.00, T_SHOT = 39.70, T_FIRED = 40.09;
export const T_TWIST = 41.68, T_LEADER = 42.89, T_REGRET = 44.49;
export const T_WHY = 45.58, T_ARMY = 46.12, T_SHOW = 48.84, T_FORCE = 49.22, T_COULD = 50.95, T_NEVER = 51.61;
export const T_STUMP = 53.75, T_YEARS = 54.55, T_TODAY = 55.28, T_MEMORIAL = 55.63, T_NAMES = 56.72;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "park" | "lab" | "office" | "dmz";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 205, light: "day", set: "dmz" }, // hook: helicopters and bombers over one tree
  { id: 2, a: 205, b: 412, light: "day", set: "dmz" }, // the border zone, the poplar blocking the view
  { id: 3, a: 412, b: 540, light: "day", set: "dmz" }, // the work crew; North Korean soldiers order them to stop
  { id: 4, a: 540, b: 650, light: "day", set: "dmz" }, // the fight; two officers killed
  { id: 5, a: 650, b: 730, light: "day", set: "dmz", sunEl: 18 }, // three days later: the tree
  { id: 6, a: 730, b: 925, light: "day", set: "dmz" }, // 800 men, 27 helicopters, B-52s
  { id: 7, a: 925, b: 1000, light: "day", set: "park" }, // the carrier off the coast
  { id: 8, a: 1000, b: 1120, light: "day", set: "dmz" }, // engineers with chainsaws
  { id: 9, a: 1120, b: 1225, light: "day", set: "dmz" }, // the tree falls; no shots fired
  { id: 10, a: 1225, b: 1355, light: "lamp", set: "office" }, // the twist: a rare message of regret
  { id: 11, a: 1355, b: 1595, light: "night", set: "office" }, // show of force
  { id: 12, a: 1595, b: TOTAL, light: "day", set: "dmz" }, // the stump, then the memorial
];
export const XFADE: Record<number, number> = { 2: 8, 3: 6, 4: 6, 5: 8, 6: 6, 7: 8, 8: 8, 9: 6, 10: 8, 11: 8, 12: 8 };
export const WHIP: number[] = [205, 412, 540, 650, 730, 925, 1000, 1120, 1225, 1355, 1595];
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- motion ----------------
/** the crown's fall angle (radians, 0 standing .. ~1.65 down); in shot 12 the crown is gone (stump only) */
export const treeFall = (id: number, t: number) => (id === 12 ? 9 : id === 9 ? 1.65 * Math.pow(clamp01((t - 37.6) / 1.4), 2.2) : 0);
/** helicopter i's position over the DMZ at time t (a slow circling swarm) */
export const heli = (i: number, t: number): [number, number, number, number] => {
  const a = 0.25 * t + i * 0.78, r = 16 + (i % 3) * 6;
  return [DMZ[0] + TREE[0] + r * Math.cos(a), 11 + (i % 4) * 2.5 + 0.4 * Math.sin(t * 1.3 + i), DMZ[2] + TREE[2] + 8 + r * Math.sin(a), -a];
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

// 1 hook: worm's-eye at the foot of the poplar, looking up as helicopters circle; tilt down to the tree
const S1 = (f: number) => crane(f, 0, 205, TR(2.5, 0.5, -6), TR(0, 14, 4), TR(1.5, 1.2, -9), TR(0, 5, 0), 58, 52, 0.04);
// 2 establishing: high wide over the border line, the checkpoint, the poplar between the posts
const S2 = (f: number) => crane(f, 205, 207, Dz(16, 18, -18), Dz(0, 0, 10), Dz(10, 9, -12), TR(0, 3, 0), 52, 48);
// 3 the crew at the tree (side track), the soldiers arrive
const S3 = (f: number) => dolly(TR(3.2, 1.6, -5.2), TR(0.2, 2.0, 0.5), pushK(f, 412, 0.003), { fov: 48 });
// 4 the fight: tight, handheld; then down on the two caps in the grass
const S4 = (f: number) => run([{ f: 540, s: (g) => ({ pos: TR(3.2 + 0.1 * Math.sin(g * 0.9), 1.5 + 0.08 * Math.sin(g * 1.3), -3.0), look: TR(1.8, 1.2, 1.2), fov: 46, roll: 0.05 * Math.sin(g * 0.7) }) },
  { f: 612, dur: 14, s: () => ({ pos: TR(2.6, 1.5, -1.6), look: TR(1.9, 0.1, 0.2), fov: 40 }) }], f);
// 5 three days later: the lone tree at sunset, slow push from far
const S5 = (f: number) => dolly(TR(-3, 1.2, -18), TR(0, 6, 0), pushK(f, 650, 0.004), { fov: 42 });
// 6 the force: low along the road as trucks and troops roll in, helicopters and a B-52 overhead; crane up
const S6 = (f: number) => crane(f, 730, 195, Dz(4, 1.0, -26), Dz(0, 4, 6), Dz(6, 7, -30), Dz(0, 9, 8), 56, 58, -0.03);
// 7 the carrier at sea
const S7 = (f: number) => dolly([70, 24, 20], [0, 4, 120], pushK(f, 925, 0.002), { fov: 46 });
// 8 the engineers: close at the trunk, sawdust flying
const S8 = (f: number) => dolly(TR(1.8, 1.3, -2.6), TR(0, 1.1, 0), pushK(f, 1000, 0.003), { fov: 46, roll: 0.03 });
// 9 the fall: wide, low, the crown comes down; then the soldiers relax
const S9 = (f: number) => dolly(TR(9, 1.6, -12), TR(-1, 4, 0), pushK(f, 1120, 0.002), { fov: 54 });
// 10 the command room: the officer reads the message
const S10 = (f: number) => dolly(Of(0.6, 1.7, 2.0), Of(0.0, 1.5, 4.2), pushK(f, 1225, 0.003), { fov: 44 });
// 11 night: the general before the map of everything that came; slow orbit
const S11 = (f: number) => { const a = lerp(-0.3, 0.3, glide((f - 1355) / 240)); return { pos: Of(3.2 * Math.sin(a), 1.7, 3.0 - 3.2 * Math.cos(a)), look: Of(-0.6, 2.2, 4.8), fov: 52 } as Shot; };
// 12 the stump at sunset, then the memorial stone; crane up over the border
const S12a = (f: number) => dolly(TR(2.4, 1.3, -6.0), TR(0.6, 0.8, 0), pushK(f, 1595, 0.002), { fov: 44 });
const S12b = (f: number) => crane(f, 1745, 70, TR(1.8, 1.2, -4.4), TR(0.3, 0.7, 0), TR(5, 9, -16), TR(0, 0.5, 4), 44, 52);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 205, s: S2 }], 3: [{ f: 412, s: S3 }], 4: [{ f: 540, s: S4 }], 5: [{ f: 650, s: S5 }],
  6: [{ f: 730, s: S6 }], 7: [{ f: 925, s: S7 }], 8: [{ f: 1000, s: S8 }], 9: [{ f: 1120, s: S9 }], 10: [{ f: 1225, s: S10 }],
  11: [{ f: 1355, s: S11 }], 12: [{ f: 1595, s: S12a }, { f: 1745, dur: 20, s: S12b }],
};
const KICKS: [number, number][] = [[T_TREE, 0.9], [T_STOP, 0.6], [T_FIGHT, 1.0], [T_KILLED, 0.6], [T_800, 0.6], [T_B52, 0.9], [T_SAW, 0.5], [38.6, 1.4], [T_TWIST, 0.9], [T_FORCE, 0.8]];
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
  { f: 0, cInf: 2 }, { f: 205, cInf: 0 }, { f: 412, cInf: 6 }, { f: 540, cInf: 8 }, { f: 650, cInf: 4 }, { f: 730, cInf: 2 },
  { f: 925, cInf: 0 }, { f: 1000, cInf: 10 }, { f: 1120, cInf: 3 }, { f: 1225, cInf: 12 }, { f: 1355, cInf: 8 }, { f: 1595, cInf: 10 },
  { f: 1745, dur: 40, cInf: 0 },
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
