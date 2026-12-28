// "The Sweetest Disaster" (Boston, 1919): timeline, places, story physics, cameras and lens, timed to the Adam voice
// (shorts/molasses/voice/segments.json). Camera grammar from the user's ricks-clips-style skill: one camera that keeps
// moving (push, track, orbit, crane), place changes by fast whips instead of plain cuts, snap zooms + shake on impacts.
export const FPS = 30;
export const TOTAL = 2085; // 69.5 s
export const G = 0; // street level
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ---------------- places ----------------
// Commercial Street runs along x; brick fronts at z = +-7.5; the tank stands in its yard at the west end, the harbour
// behind it; the elevated railway crosses the street at x = RAIL_X; a wooden shed stands in a gap on the south side.
export const STREET_W = 7.5;
export const TANK: V3 = [-42, 0, 0];
export const TANK_R = 13.5, TANK_H = 15;
export const RAIL_X = 28, RAIL_Y = 6.4;
export const SHED: V3 = [18, 0, -11.2];
export const LAB: V3 = [300, 0, 300];
export const COURT: V3 = [340, 0, 300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const LADDER: V3 = [TANK[0] + TANK_R + 0.3, 0, -3.2];

// ---------------- story physics (tau = story time, s) ----------------
export const BURST = 27.75;
export const PAINT0 = 19.95, PAINT1 = 21.4; // the tank turns brown
/** front of the wave along the street (x) */
const XS: [number, number][] = [[BURST, -28.5], [BURST + 2.7, -5], [34.3, 18], [36.2, 28], [38.0, 36], [42, 44], [99, 44]];
export const waveX = (tau: number) => {
  if (tau <= XS[0][0]) return XS[0][1];
  for (let i = 1; i < XS.length; i++) if (tau <= XS[i][0]) { const [t0, x0] = XS[i - 1], [t1, x1] = XS[i]; return x0 + ((x1 - x0) * (tau - t0)) / (t1 - t0); }
  return XS[XS.length - 1][1];
};
/** wave height at its front */
export const waveH = (tau: number) => (tau < BURST ? 0 : 0.95 + 8.5 * Math.exp(-(tau - BURST) / 5.5));
/** depth of the goo left on the street */
export const GOO = 0.95;
export const SHOVE = 34.0, BEND = 35.9;
/** viscosity "cold" amount 0..1 (sunset into night) */
export const cold = (tau: number) => smooth((tau - 38.5) / 7);

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "street" | "lab" | "court";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; tau: (t: number) => number; summer?: boolean; sunAz?: number; sunEl?: number };
const real = (t: number) => t;
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 149, light: "day", set: "street", tau: (t) => 31.0 + t * 0.6 }, // hook: the wave rushes at us
  { id: 2, a: 149, b: 250, light: "day", set: "street", tau: () => 26 }, // "no, this isn't a joke": the newsboy's headline
  { id: 3, a: 250, b: 440, light: "day", set: "street", tau: (t) => t + 15.13 }, // the tank, two million gallons; burst
  { id: 4, a: 440, b: 690, light: "day", set: "street", tau: (t) => 29.6 + (t - 14.67) * 0.52 }, // the wave races down the street
  { id: 5, a: 690, b: 775, light: "day", set: "street", tau: (t) => 31.2 + (t - 23.0) * 0.4 }, // caught off guard: faces
  { id: 6, a: 775, b: 1000, light: "day", set: "street", tau: (t) => t + 6.07 }, // buildings knocked off; the girders bend
  { id: 7, a: 1000, b: 1215, light: "golden", set: "street", tau: (t) => 14 + (t - 33.33) * 0.3 }, // before: leaks, groaning
  { id: 8, a: 1215, b: 1345, light: "day", set: "street", tau: (t) => t - 22.0 }, // the company paints it brown
  { id: 9, a: 1345, b: 1495, light: "night", set: "street", tau: () => 46 }, // 21 killed, 150 injured
  { id: 10, a: 1495, b: 1545, light: "night", set: "street", tau: () => 46 }, // so what caused it?
  { id: 11, a: 1545, b: 1745, light: "lamp", set: "court", tau: () => 60 }, // the court: too thin, never tested
  { id: 12, a: 1745, b: 1935, light: "day", set: "street", tau: () => 40 }, // one of the strangest disasters: aerial
  { id: 13, a: 1935, b: TOTAL, light: "day", set: "street", tau: (t) => t, summer: true }, // Boston remembers
];
/** place changes: a fast whip (motion streak + blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 8, 3: 8, 4: 6, 5: 6, 6: 6, 7: 8, 8: 6, 9: 8, 10: 6, 11: 8, 12: 8, 13: 8 };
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
const [TX, , TZ] = TANK, TE = TX + TANK_R; // tank east face
const Lb = (x: number, y: number, z: number) => h(LAB, x, y, z);
const Ct = (x: number, y: number, z: number) => h(COURT, x, y, z);
const orbit = (c: V3, r: number, y: number, a: number, look: V3, rest: Partial<Cam> = {}): Shot => ({ pos: [c[0] + r * Math.cos(a), y, c[2] + r * Math.sin(a)], look, ...rest });

// 1 hook: very low in the street, people run at us, the brown wall right behind them; the camera races backwards
const S1 = (f: number) => { const x = waveX(31.0 + T(f) * 0.6); return { pos: [x + 15 - 0.02 * f, 1.3, 2.0], look: [x - 2, 3.4, -0.4], fov: 56, roll: 0.05 } as Shot; };
// 2 close-up: the newsboy and his headline (the day after)
const S2 = (f: number) => dolly([7.6, 1.05, 2.6], [5.6, 0.86, 0.4], pushK(f, 149, 0.0015), { fov: 36, roll: -0.03 });
// 3 establishing: low wide on the tank above the street, crane up its wall; burst
const S3a = (f: number) => { const u = glide((f - 250) / 130); return { pos: [lerp(TE + 30, TE + 22, u), lerp(1.2, 2.6, u), lerp(6, 4.5, u)], look: [TX + 2, lerp(6, TANK_H * 0.45, u), TZ], fov: lerp(56, 58, u) } as Shot; };
// 4 action: fly backwards just ahead of the wave, low and tilted
const S4 = (f: number) => { const x = waveX(29.6 + (T(f) - 14.67) * 0.52); return { pos: [x + 16, 2.2, 1.6 + 0.6 * Math.sin(f * 0.02)], look: [x - 2, 2.0, -0.4], fov: 50, roll: 0.05 * Math.sin(f * 0.015) } as Shot; };
// 5 close-ups: a man and a woman turn, the wave towering behind them
const S5 = (f: number) => { const x = waveX(31.2 + (T(f) - 23.0) * 0.4); return { pos: [x + 8.3, 1.7, 0.7], look: [x + 3.6, 1.7, 0.08], fov: 42, roll: -0.03 } as Shot; };
// 6 the shed knocked off its foundation; whip down to the bridge from below as its girders bend
const S6a = (f: number) => dolly([SHED[0] + 11, 3.0, -1.6], [SHED[0] + 1.5, 1.8, SHED[2] + 1.0], pushK(f, 775, 0.002), { fov: 48, roll: -0.04 });
const S6b = (f: number) => dolly([RAIL_X + 9, 0.9, 5.0], [RAIL_X, RAIL_Y - 0.3, 0], pushK(f, 880, 0.0025), { fov: 50, roll: 0.06 });
// 7 before: macro on the leaking seam, then a low angle up the groaning wall with the worried neighbours
const S7a = (f: number) => dolly([TE + 2.6, 1.6, 2.4], [TE, 1.5, 0.3], pushK(f, 1000, 0.003), { fov: 36 });
const S7b = (f: number) => { const u = glide((f - 1110) / 105); return { pos: [TE + 6.5, lerp(0.7, 1.0, u), lerp(4.5, 3.5, u)], look: [TE - 1, lerp(1.9, 2.7, u), -0.65], fov: lerp(50, 56, u), roll: 0.04 } as Shot; };
// 8 the painter on the ladder (orbit), then pull back to the whole brown tank
const S8a = (f: number) => orbit([LADDER[0], 0, LADDER[2]], 5.0, 3.0, 0.7 + 0.0018 * (f - 1215), [LADDER[0] - 0.2, 2.9, LADDER[2]], { fov: 42 });
const S8b = (f: number) => dolly([TE + 30, 3.5, 3.5], [TX, 8, TZ], pushK(f, 1300, -0.0012), { fov: 50 });
// 9 night: close on the stuck, tired faces; lanterns
const S9 = (f: number) => dolly([5.2, 2.2, 5.6], [-2.4, 1.1, 0.5], pushK(f, 1345, 0.0006), { fov: 42, roll: 0.02 });
// 10 night: up at the torn tank wall
const S10 = (f: number) => dolly([TE + 7, 1.0, 5.0], [TX + 4, 5.5, 0], pushK(f, 1495, 0.004), { fov: 46, roll: -0.04 });
// 11 the court: wide on the room, then close on the judge and the gavel
const S11a = (f: number) => dolly(Ct(-1.4, 1.8, -5.0), Ct(0.12, 1.5, 1.0), pushK(f, 1545, 0.0008), { fov: 50 });
const S11b = (f: number) => dolly(Ct(-0.4, 1.9, -1.4), Ct(1.4, 2.1, 2.4), pushK(f, 1640, 0.003), { fov: 42, roll: -0.03 });
// 12 aerial: rise high over the drowned North End
const S12 = (f: number): Shot => { const s = glide((f - 1745) / 190); return { pos: [lerp(34, 48, s), lerp(8, 22, s), lerp(1.5, 1.0, s)], look: [-10, 1, 0], fov: 50 }; };
// 13 summer, today: the kid and her mother breathe in; crane up over the roofs into the sky
const S13a = (f: number) => dolly([7.4, 1.5, 4.2], [2.0, 1.3, -0.2], pushK(f, 1935, 0.0012), { fov: 40 });
const S13b = (f: number): Shot => { const s = glide((f - 2005) / 80); return { pos: [lerp(6.9, 40, s), lerp(1.5, 24, s), lerp(3.9, 2, s)], look: [lerp(2.0, -10, s), lerp(1.3, 2, s), lerp(-0.2, 0, s)], fov: lerp(40, 50, s), roll: 0 }; };

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 149, s: S2 }], 3: [{ f: 250, s: S3a }], 4: [{ f: 440, s: S4 }], 5: [{ f: 690, s: S5 }],
  6: [{ f: 775, s: S6a }, { f: 880, dur: 8, s: S6b }],
  7: [{ f: 1000, s: S7a }, { f: 1110, dur: 10, s: S7b }],
  8: [{ f: 1215, s: S8a }, { f: 1300, dur: 12, s: S8b }],
  9: [{ f: 1345, s: S9 }], 10: [{ f: 1495, s: S10 }],
  11: [{ f: 1545, s: S11a }, { f: 1640, dur: 9, s: S11b }],
  12: [{ f: 1745, s: S12 }],
  13: [{ f: 1935, s: S13a }, { f: 2005, dur: 80, s: S13b }],
};
// impact kicks: sign flips every frame, gone in 7 f (rivets, burst, shed, bridge, gavel)
const KICKS: [number, number][] = [[0.15, 1.2], [12.62, 1.6], [12.87, 0.8], [18.3, 0.8], [27.93, 1.0], [29.83, 1.3], [39.6, 0.6], [53.02, 0.9], [57.32, 0.7]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
/** whip: the first frames of a new place come in with a fast sideways swing (and the layer blend in the video) */
const whipAt = (f: number) => { for (const w of WHIP) { const k = (f - w) / 7; if (k >= 0 && k < 1) return (1 - glide(k)) ; } return 0; };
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
  { f: 0, cInf: 1 }, { f: 149, cInf: 12 }, { f: 250, cInf: 2 }, { f: 440, cInf: 1.5 }, { f: 690, cInf: 10 }, { f: 775, cInf: 6 },
  { f: 880, cInf: 2 }, { f: 1000, cInf: 14 }, { f: 1110, cInf: 4 }, { f: 1215, cInf: 8 }, { f: 1300, cInf: 0 }, { f: 1345, cInf: 12 },
  { f: 1495, cInf: 4 }, { f: 1545, cInf: 8 }, { f: 1640, cInf: 10 }, { f: 1745, cInf: 0 }, { f: 1935, cInf: 12 }, { f: 2005, dur: 60, cInf: 0 },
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
