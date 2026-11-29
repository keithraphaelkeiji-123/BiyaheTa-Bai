// "The Great Stink" (London, 1858): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/stink/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2130; // 71 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The street (origin) runs along x with brick terraces at z = +-STREET_W. The river set: the Thames along x,
// Parliament's river front at local z = PARL_Z (terrace at TERRACE_Y), the sewer outfalls in the south wall.
export const STREET_W = 5.5;
export const PUMP: V3 = [2, 0, -2.6];
export const NEWS: V3 = [3, 0, -1.4];
export const RIVER: V3 = [600, 0, 0];
export const PARL_Z = 20, TERRACE_Y = 1.6, WATER_Y = -0.3, SOUTH_Z = -12;
export const WINDOW: V3 = [12, 6.7, PARL_Z]; // the window with the curtains (local to RIVER), centre
export const COMMONS: V3 = [300, 0, 300];
export const TUNNEL: V3 = [-300, 0, 300];
export const TUN_R = 3.4, TUN_Y = 2.9; // tunnel radius and axis height (floor at y = 0)
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const OUTFALLS = [-14, -4, 6, 16];

// ---------------- key times (s, from the captions) ----------------
export const T_CURT = 5.96, T_SEWAGE = 8.18, T_HEAT = 10.35, T_NAME = 14.56, T_SOAK = 16.5, T_NOWORK = 19.14, T_MOVE = 20.73, T_LONDON = 21.83;
export const T_WORSE = 22.69, T_SMELLS = 24.97, T_CHOL = 26.69, T_TERR = 30.03, T_RIVER = 31.48;
export const T_PLAN = 33.54, T_LAW = 35.81, T_DAYS = 36.42, T_TUN = 40.37, T_ELEVEN = 41.63;
export const T_TWICE = 45.38, T_CASE = 47.16, T_TWIST = 49.3, T_WRONG = 51.0, T_WATER = 53.78, T_STOP = 58.25;
export const T_FOCUS = 61.79, T_IGNORE = 63.86, T_HITS = 65.88, T_FACE = 67.61, T_NOSE = 69.77;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "street" | "river" | "commons" | "tunnel";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 200, light: "day", set: "river" }, // summer 1858: the Thames, Parliament hides behind its curtains
  { id: 2, a: 200, b: 343, light: "day", set: "river" }, // sewage straight into the river; the heatwave cooks it
  { id: 3, a: 343, b: 457, light: "day", set: "street" }, // the newspapers name it: THE GREAT STINK
  { id: 4, a: 457, b: 594, light: "lamp", set: "commons" }, // they soak the curtains in chloride of lime; it doesn't work
  { id: 5, a: 594, b: 678, light: "lamp", set: "commons" }, // move Parliament out of London?
  { id: 6, a: 678, b: 830, light: "day", set: "river", sunAz: 110, sunEl: 40 }, // doctors: bad smells spread cholera
  { id: 7, a: 830, b: 965, light: "day", set: "river", sunAz: 120, sunEl: 40 }, // the powerful, terrified of their river
  { id: 8, a: 965, b: 1120, light: "lamp", set: "commons" }, // the ignored plan becomes law in 18 days
  { id: 9, a: 1120, b: 1325, light: "lamp", set: "tunnel" }, // Bazalgette's 82 miles of tunnels, 1,100 of street sewers
  { id: 10, a: 1325, b: 1450, light: "lamp", set: "tunnel" }, // pipes twice as wide; just in case
  { id: 11, a: 1450, b: 1637, light: "day", set: "street" }, // the twist: cholera spreads through dirty water
  { id: 12, a: 1637, b: 1774, light: "golden", set: "river", sunAz: 75, sunEl: 14 }, // the sewers fixed that too
  { id: 13, a: 1774, b: 1887, light: "night", set: "street" }, // it's called a focusing event
  { id: 14, a: 1887, b: 2045, light: "night", set: "street" }, // ignored for years, until it hits them in the face
  { id: 15, a: 2045, b: TOTAL, light: "lamp", set: "commons" }, // right in the nose
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 3: 6, 4: 6, 6: 6, 8: 6, 9: 6, 11: 6, 12: 6, 13: 8, 15: 6 };
export const WHIP: number[] = [200, 343, 457, 594, 678, 830, 965, 1120, 1325, 1450, 1637, 1774, 1887, 2045];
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
const Ri = (x: number, y: number, z: number) => h(RIVER, x, y, z);
const Co = (x: number, y: number, z: number) => h(COMMONS, x, y, z);
const Tu = (x: number, y: number, z: number) => h(TUNNEL, x, y, z);
const [WX, WY, WZ] = WINDOW;

// 1 high over the Thames toward Parliament; crane down to the window as the curtains close
const S1a = (f: number) => crane(f, 0, 150, Ri(-48, 26, -30), Ri(10, 6, 18), Ri(WX + 2.0, WY + 0.4, WZ - 9.5), Ri(WX, WY - 0.2, WZ), 50, 40);
const S1b = (f: number) => dolly(Ri(WX + 2.0, WY + 0.4, WZ - 9.5), Ri(WX, WY - 0.2, WZ), pushK(f, 150, 0.003), { fov: 40, roll: 0.02 });
// 2 low over the water at the outfalls; on "heatwave" crane up to the sun over the steaming river
const S2a = (f: number) => dolly(Ri(-1.6, 1.4, -4.6), Ri(-4.0, 0.4, SOUTH_Z + 0.5), pushK(f, 200, 0.002), { fov: 46, roll: -0.02 });
const S2b = (f: number) => crane(f, 300, 40, Ri(-1.6, 1.4, -5.0), Ri(-4.0, 0.4, SOUTH_Z + 0.5), Ri(6, 3.2, -6), Ri(-30, 12, -4), 44, 50);
// 3 the street: the newsboy and his paper; push in for the headline
const S3 = (f: number) => dolly([NEWS[0] + 4.6, 1.6, NEWS[2] - 3.2], [NEWS[0], 1.55, NEWS[2]], pushK(f, 343, 0.0028), { fov: 44 });
// 4 the Commons: from the floor toward the government benches and the curtains
const S4 = (f: number) => dolly(Co(-0.8, 2.7, -6.6), Co(-5.4, 2.9, -2.4), pushK(f, 457, 0.0022), { fov: 46 });
// 5 snap in on the member with the sign
const S5a = (f: number) => dolly(Co(-0.6, 2.0, -3.6), Co(-3.1, 2.1, -1.0), 1, { fov: 42 });
const S5b = (f: number) => dolly(Co(-1.0, 2.1, -3.0), Co(-3.1, 2.2, -1.0), pushK(f, 652, 0.003), { fov: 40, roll: 0.03 });
// 6 golden: the doctor on the terrace, the green cloud drifting in off the river
const S6 = (f: number) => dolly(Ri(-3.6, 3.7, 8.6), Ri(-7.6, 2.8, 13.6), pushK(f, 678, 0.002), { fov: 46, roll: 0.02 });
// 7 golden: low over the water toward the terrified members on the terrace; jolt on "river"
const S7 = (f: number) => dolly(Ri(2.6, 3.7, 6.2), Ri(2.0, 2.9, 15.0), pushK(f, 830, 0.0016), { fov: 38 });
// 8 the Commons table: the old plan, LAW, 18 days
const S8 = (f: number) => dolly(Co(0.9, 2.2, -4.9), Co(0.0, 2.15, -1.0), pushK(f, 965, 0.0022), { fov: 44, roll: -0.02 });
// 9 fly down the new tunnel past the bricklayers to the engineer and his map
const S9a = (f: number) => crane(f, 1120, 95, Tu(-46, 2.2, 0.3), Tu(-30, 1.9, 0), Tu(-3.6, 1.8, -1.6), Tu(1.6, 1.5, 0.2), 48, 44);
const S9b = (f: number) => dolly(Tu(-3.6, 1.8, -1.6), Tu(1.6, 1.5, 0.2), pushK(f, 1215, 0.0018), { fov: 44 });
// 10 the blueprint; on "twice" pull back down the tunnel to show its size
const S10a = (f: number) => dolly(Tu(-1.6, 1.75, -0.5), Tu(2.6, 1.5, 0.1), pushK(f, 1325, 0.002), { fov: 44 });
const S10b = (f: number) => crane(f, 1372, 34, Tu(-1.6, 1.75, -0.5), Tu(2.6, 1.5, 0.1), Tu(-11, 2.6, 0.2), Tu(2.4, 2.3, 0.2), 42, 52);
// 11 the street pump: the doctor, the cloud; then the water drop
const S11a = (f: number) => dolly([PUMP[0] + 5.2, 2.0, PUMP[2] - 1.9], [PUMP[0] + 1.3, 2.2, PUMP[2] + 0.7], pushK(f, 1450, 0.0018), { fov: 46 });
const S11b = (f: number) => dolly([PUMP[0] + 2.6, 1.5, PUMP[2] - 1.7], [PUMP[0] + 0.45, 1.35, PUMP[2] - 0.2], pushK(f, 1590, 0.003), { fov: 42, roll: 0.03 });
// 12 golden: track along the terrace crowd, the river clean, crane up on "stopped"
const S12a = (f: number) => { const x = lerp(-14, -6, smooth((f - 1637) / 140)); return { pos: Ri(x, 3.8, 6.8), look: Ri(x + 2.0, 2.9, 15.0), fov: 44 } as Shot; };
const S12b = (f: number) => crane(f, 1745, 29, Ri(-6.5, 3.8, 6.8), Ri(-4.5, 2.9, 15.0), Ri(-10, 9, 0), Ri(-2, 4, 16), 46, 52);
// 13 night fog: push down the street toward the one figure under the amber lamp
const S13 = (f: number) => crane(f, 1774, 110, [16, 1.9, -0.6], [0, 1.8, 0], [4.8, 1.75, -0.5], [0, 1.9, 0], 44, 42);
// 14 night: the row of people in charge; the problem drifts in, then hits
const S14a = (f: number) => dolly([0.5, 1.9, -8.6], [0, 1.4, 0], pushK(f, 1887, 0.0012), { fov: 46 });
const S14b = (f: number) => dolly([0.3, 1.75, -3.2], [0.0, 1.7, 0], pushK(f, 2008, 0.004), { fov: 40, roll: -0.03 });
// 15 the Commons: the member with the peg on his nose; snap zoom on "nose"
const S15a = (f: number) => dolly(Co(-0.2, 1.7, -3.8), Co(-1.0, 1.45, -0.8), pushK(f, 2045, 0.002), { fov: 40 });
const S15b = (f: number) => dolly(Co(-0.72, 1.55, -2.45), Co(-1.0, 1.42, -0.8), 1, { fov: 34, roll: 0.03 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 150, dur: 20, s: S1b }],
  2: [{ f: 200, s: S2a }, { f: 300, dur: 4, s: S2b }],
  3: [{ f: 343, s: S3 }],
  4: [{ f: 457, s: S4 }],
  5: [{ f: 594, s: S5a }, { f: 652, dur: 5, s: S5b }],
  6: [{ f: 678, s: S6 }],
  7: [{ f: 830, s: S7 }],
  8: [{ f: 965, s: S8 }],
  9: [{ f: 1120, s: S9a }, { f: 1215, dur: 10, s: S9b }],
  10: [{ f: 1325, s: S10a }, { f: 1372, dur: 4, s: S10b }],
  11: [{ f: 1450, s: S11a }, { f: 1600, dur: 8, s: S11b }],
  12: [{ f: 1637, s: S12a }, { f: 1745, dur: 4, s: S12b }],
  13: [{ f: 1774, s: S13 }],
  14: [{ f: 1887, s: S14a }, { f: 2005, dur: 6, s: S14b }],
  15: [{ f: 2045, s: S15a }, { f: 2088, dur: 5, s: S15b }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_NOWORK, 1.0], [T_RIVER, 1.0], [T_LAW, 0.9], [T_DAYS, 0.7], [T_WRONG, 1.1], [T_FACE, 1.3], [T_NOSE, 0.9]];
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
  { f: 0, cInf: 0 }, { f: 120, dur: 30, cInf: 10 }, { f: 200, cInf: 10 }, { f: 300, dur: 40, cInf: 2 }, { f: 343, cInf: 12 },
  { f: 457, cInf: 8 }, { f: 594, cInf: 14 }, { f: 678, cInf: 10 }, { f: 830, cInf: 8 }, { f: 965, cInf: 14 },
  { f: 1120, cInf: 4 }, { f: 1215, dur: 20, cInf: 10 }, { f: 1325, cInf: 12 }, { f: 1372, dur: 30, cInf: 2 },
  { f: 1450, cInf: 10 }, { f: 1600, cInf: 14 }, { f: 1637, cInf: 8 }, { f: 1745, dur: 30, cInf: 2 },
  { f: 1774, cInf: 8 }, { f: 1887, cInf: 6 }, { f: 2005, cInf: 12 }, { f: 2045, cInf: 12 }, { f: 2088, cInf: 16 },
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
