// "The Great Hanoi Rat Hunt" (1902): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/rats/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 1980; // 66 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The street (origin): colonial Hanoi, ochre villas with green shutters along x at z = +-STREET_W, a sewer grate.
// The sewer tunnel (TUNNEL), the bounty office (OFFICE) and the village rat farm (VILLAGE).
export const STREET_W = 5.5;
export const GRATE: V3 = [1.5, 0, -1.8];
export const OFFICE: V3 = [300, 0, 300];
export const TUNNEL: V3 = [-300, 0, 300];
export const VILLAGE: V3 = [600, 0, 0];
export const TUN_R = 3.4, TUN_Y = 2.9; // tunnel radius and axis height (floor at y = 0)
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];

// ---------------- key times (s, from the captions) ----------------
export const T_PAID = 1.94, T_RATS1 = 3.25, T_MORE = 4.87, T_SEWERS = 8.75, T_LOVED = 10.96, T_HIGHWAY = 13.33, T_HOMES = 14.88;
export const T_HUNTERS = 16.51, T_TWENTY = 20.16, T_COMING = 22.27, T_REWARD = 24.48, T_CENT = 25.2, T_TAIL = 29.42, T_POURING = 30.81;
export const T_SUCCESS = 32.55, T_NOTICING = 34.71, T_NOTAILS = 37.52, T_CATCH = 38.87, T_CUT = 39.46, T_GO = 41.08, T_BABIES = 43.14;
export const T_TAILS2 = 43.95, T_FARMING = 46.87, T_PURPOSE = 47.85, T_PERVERSE = 51.52, T_NUMBER = 53.7, T_EASIEST = 54.91;
export const T_WANTED = 57.69, T_FEWER = 59.3, T_MORETAILS = 60.85, T_STYLE = 63.6;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "street" | "village" | "office" | "tunnel";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 175, light: "day", set: "street" }, // Hanoi paid people to get rid of rats... more rats
  { id: 2, a: 175, b: 315, light: "lamp", set: "tunnel" }, // the shiny new sewers
  { id: 3, a: 315, b: 465, light: "lamp", set: "tunnel" }, // the rats loved them: a rat highway
  { id: 4, a: 465, b: 630, light: "lamp", set: "tunnel" }, // hunters in the tunnels; 20,000 in a day
  { id: 5, a: 630, b: 790, light: "day", set: "street" }, // the rats kept coming; a reward, one cent
  { id: 6, a: 790, b: 990, light: "lamp", set: "office" }, // just the tail; tails pour in; success
  { id: 7, a: 990, b: 1130, light: "day", set: "street" }, // rats with no tails
  { id: 8, a: 1130, b: 1330, light: "golden", set: "street", sunAz: 70, sunEl: 15 }, // catch, cut, let go; babies
  { id: 9, a: 1330, b: 1460, light: "day", set: "village" }, // rat farms outside the city
  { id: 10, a: 1460, b: 1600, light: "night", set: "street" }, // it's called a perverse incentive
  { id: 11, a: 1600, b: 1755, light: "night", set: "street" }, // reward a number, people hit the number
  { id: 12, a: 1755, b: 1880, light: "lamp", set: "office" }, // fewer rats vs more tails
  { id: 13, a: 1880, b: TOTAL, light: "golden", set: "street", sunAz: 75, sunEl: 15 }, // the rats lost a little style
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 6, 5: 6, 6: 6, 7: 6, 9: 6, 10: 8, 12: 6, 13: 6 };
export const WHIP: number[] = [175, 315, 465, 630, 790, 990, 1130, 1330, 1460, 1600, 1755, 1880];
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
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
const Tu = (x: number, y: number, z: number) => h(TUNNEL, x, y, z);
const Vg = (x: number, y: number, z: number) => h(VILLAGE, x, y, z);

// 1 the street: the official with his coins; rats pour out of the grate; push in on "more rats"
const S1a = (f: number) => crane(f, 0, 120, [9, 6, -9], [0, 1.2, 0], [0.4, 1.6, -5.2], [0.2, 1.1, 0.2], 50, 44);
const S1b = (f: number) => dolly([0.3, 1.3, -3.6], [0.2, 0.9, 0.2], pushK(f, 140, 0.003), { fov: 42, roll: 0.02 });
// 2 down in the new sewer: fly along the shiny tunnel
const S2 = (f: number) => crane(f, 175, 140, Tu(-46, 2.2, 0.3), Tu(-30, 1.9, 0), Tu(-12, 1.6, -0.8), Tu(0, 1.0, 0.2), 48, 44);
// 3 low along the floor: the rat highway
const S3 = (f: number) => dolly(Tu(-6.0, 0.6, -1.4), Tu(2.0, 0.5, 0.3), pushK(f, 315, 0.002), { fov: 50 });
// 4 the hunters with lanterns and clubs; the counter
const S4 = (f: number) => dolly(Tu(-4.6, 1.7, -1.2), Tu(1.4, 1.4, 0.2), pushK(f, 465, 0.002), { fov: 46 });
// 5 the street: rats keep coming; the reward poster
const S5 = (f: number) => dolly([2.4, 1.7, -6.2], [0.4, 1.6, 0.8], pushK(f, 630, 0.0022), { fov: 46 });
// 6 the bounty office: the counter, the tail, the pile
const S6a = (f: number) => dolly(Of(0.0, 1.7, -4.6), Of(0.0, 1.4, 0.6), pushK(f, 790, 0.0022), { fov: 44 });
const S6b = (f: number) => dolly(Of(0.2, 1.5, -2.6), Of(0.0, 1.2, 0.6), pushK(f, 880, 0.002), { fov: 42 });
// 7 the street: tailless rats run past the official; snap on "no tails"
const S7a = (f: number) => dolly([1.0, 1.0, -4.8], [0.0, 0.6, 0.6], pushK(f, 990, 0.002), { fov: 46 });
const S7b = (_f: number): Shot => ({ pos: [0.3, 0.45, -1.8], look: [0.0, 0.25, 0.6], fov: 42, roll: 0.03 });
// 8 golden: a quiet corner: catch, snip, let go; the rat family
const S8 = (f: number) => dolly([-6.0, 1.3, -3.6], [-6.8, 0.9, 1.2], pushK(f, 1130, 0.002), { fov: 46 });
// 9 the village: crane over the rat pens; the official finds them
const S9 = (f: number) => crane(f, 1330, 100, Vg(8, 7, -12), Vg(0, 1.0, 2), Vg(1.4, 1.8, -6.0), Vg(0.2, 1.2, 1.0), 52, 46);
// 10 night fog: push to the figure under the amber lamp
const S10 = (f: number) => crane(f, 1460, 120, [16, 1.9, -0.6], [0, 1.8, 0], [4.8, 1.75, -0.5], [0, 1.9, 0], 44, 42);
// 11 night: the number vs the goal
const S11 = (f: number) => dolly([5.2, 1.9, -0.3], [0, 2.0, 0], pushK(f, 1600, 0.0015), { fov: 44 });
// 12 the office: the official between the tail pile and the rats
const S12 = (f: number) => dolly(Of(0.0, 1.7, -5.0), Of(0.0, 1.5, 0.6), pushK(f, 1755, 0.0025), { fov: 46, roll: -0.02 });
// 13 golden: the tailless rat strikes a pose; snap on "style"
const S13a = (f: number) => dolly([0.4, 0.8, -3.4], [0.0, 0.4, 0.6], pushK(f, 1880, 0.002), { fov: 44 });
const S13b = (_f: number): Shot => ({ pos: [0.12, 0.42, -1.3], look: [0.0, 0.3, 0.6], fov: 40, roll: 0.03 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 140, dur: 8, s: S1b }],
  2: [{ f: 175, s: S2 }],
  3: [{ f: 315, s: S3 }],
  4: [{ f: 465, s: S4 }],
  5: [{ f: 630, s: S5 }],
  6: [{ f: 790, s: S6a }, { f: 880, dur: 14, s: S6b }],
  7: [{ f: 990, s: S7a }, { f: 1124, dur: 4, s: S7b }],
  8: [{ f: 1130, s: S8 }],
  9: [{ f: 1330, s: S9 }],
  10: [{ f: 1460, s: S10 }],
  11: [{ f: 1600, s: S11 }],
  12: [{ f: 1755, s: S12 }],
  13: [{ f: 1880, s: S13a }, { f: 1902, dur: 5, s: S13b }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_MORE, 1.0], [T_TWENTY, 0.9], [T_CENT, 0.8], [T_SUCCESS, 0.9], [T_NOTAILS, 1.1], [T_CUT, 0.8], [T_PURPOSE, 1.0], [T_MORETAILS, 0.9], [T_STYLE, 1.0]];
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
  { f: 0, cInf: 0 }, { f: 100, dur: 30, cInf: 10 }, { f: 140, cInf: 14 }, { f: 175, cInf: 4 }, { f: 315, cInf: 10 },
  { f: 465, cInf: 8 }, { f: 630, cInf: 8 }, { f: 790, cInf: 10 }, { f: 880, cInf: 14 }, { f: 990, cInf: 10 }, { f: 1124, cInf: 16 },
  { f: 1130, cInf: 8 }, { f: 1330, cInf: 4 }, { f: 1460, cInf: 8 }, { f: 1600, cInf: 8 }, { f: 1755, cInf: 10 }, { f: 1880, cInf: 12 }, { f: 1902, cInf: 18 },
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
