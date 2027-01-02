// "Operation Mincemeat" (1943): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/mincemeat/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2085; // 69.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The coast (origin): sand along x for z < 5, the sea toward +z, the white town on screen LEFT (+x), the cemetery on the
// right (-x) with Major Martin's grave at CEM. Cameras mostly look along +z (+x is screen LEFT). The morgue (LAB) and
// the office (OFFICE: London map room, a Spanish office, Berlin) are interiors far away.
export const CEM: V3 = [-35, 0, -8];
export const SUB: V3 = [7, 0, 22];
export const LAB: V3 = [300, 0, 300];
export const OFFICE: V3 = [-300, 0, 300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];

// ---------------- key times (s, from the captions) ----------------
export const T_1943 = 0.02, T_DEAD = 1.90, T_MISSION = 3.01, T_FOOLED = 4.21;
export const T_ALLIES = 5.96, T_SICILY = 7.14, T_OBVIOUS = 9.21, T_WAITING = 10.47;
export const T_BODY = 12.69, T_GLYN = 14.15, T_TURNED = 15.34, T_MAJOR = 16.58;
export const T_ID = 19.06, T_LOVE = 19.98, T_EXIST = 21.82, T_TICKET = 22.98;
export const T_CHAIN = 24.49, T_FAKE = 26.07, T_GREECE = 27.96, T_SARD = 28.34, T_NOT = 28.80;
export const T_SUB = 30.38, T_SEA = 31.94, T_FISH = 33.16, T_PULLED = 33.59;
export const T_NEUTRAL = 35.28, T_SPIES = 36.45, T_LETTERS = 37.69, T_BERLIN = 38.33;
export const T_HITLER = 39.18, T_TROOPS = 40.86, T_GREECE2 = 41.25;
export const T_JULY = 42.65, T_LANDED = 43.67, T_MSG = 45.34, T_MINCE = 46.44, T_WHOLE = 47.36;
export const T_TWIST = 48.82, T_EXPECT = 52.25, T_WHY = 53.49, T_EVIDENCE = 55.22;
export const T_BIAS = 57.22, T_AGREE = 59.58, T_BURIED = 61.66, T_1998 = 63.51, T_REAL = 66.30, T_GLYN2 = 67.08;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "park" | "lab" | "office";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 162, light: "night", set: "park" }, // hook: a submarine at night lowers a dead man into the sea
  { id: 2, a: 162, b: 340, light: "lamp", set: "office" }, // the map room: Sicily is obvious
  { id: 3, a: 340, b: 540, light: "lamp", set: "lab" }, // the morgue: Glyndwr Michael becomes Major William Martin
  { id: 4, a: 540, b: 720, light: "lamp", set: "office" }, // the desk, top-down: ID card, love letters, ticket stubs
  { id: 5, a: 720, b: 900, light: "lamp", set: "lab" }, // the chained briefcase and the fake letters
  { id: 6, a: 900, b: 990, light: "night", set: "park" }, // the submarine slips him into the sea
  { id: 7, a: 990, b: 1040, light: "golden", set: "park" }, // dawn: a fisherman pulls him out
  { id: 8, a: 1040, b: 1170, light: "golden", set: "office" }, // Spain: a spy photographs the letters
  { id: 9, a: 1170, b: 1275, light: "lamp", set: "office" }, // Berlin: troops to Greece and Sardinia
  { id: 10, a: 1275, b: 1355, light: "day", set: "park" }, // July: the landing on Sicily
  { id: 11, a: 1355, b: 1430, light: "lamp", set: "office" }, // London: "Mincemeat swallowed whole"
  { id: 12, a: 1430, b: 1590, light: "lamp", set: "office" }, // the twist: he saw what he expected
  { id: 13, a: 1590, b: 1815, light: "night", set: "office" }, // confirmation bias
  { id: 14, a: 1815, b: TOTAL, light: "golden", set: "park" }, // the grave in Huelva
];
export const XFADE: Record<number, number> = { 2: 8, 3: 8, 4: 6, 5: 6, 6: 8, 7: 6, 8: 8, 9: 6, 10: 8, 11: 6, 12: 6, 13: 8, 14: 8 };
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

// ---------------- motion ----------------
/** the body sliding down the submarine's side into the sea (shot 6): 0 on deck .. 1 in the water */
export const dropK = (t: number) => smooth((t - 31.2) / 0.9);
/** the soldiers wading ashore (shot 10): their z */
export const wadeZ = (t: number, i: number) => 9.5 - 1.6 * (t - 42.5) - 0.5 * (i % 3);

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
const Lb = (x: number, y: number, z: number) => h(LAB, x, y, z);
const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
const [SX, , SZ] = SUB;

// 1 hook: low on the black water, push toward the submarine; the sailors lower the dead man over the side
const S1 = (f: number) => dolly([SX - 4.0, 0.5, SZ - 8.5], [SX - 1.2, 1.4, SZ - 1.2], pushK(f, 0, 0.003), { fov: 50, roll: 0.03 });
// 2 over the shoulder of the planner at the wall map; then close on his worried face
const S2a = (f: number) => dolly(Of(-1.4, 1.9, 0.6), Of(-1.7, 2.8, 5.8), pushK(f, 162, 0.001), { fov: 48 });
const S2b = (f: number) => dolly(Of(-0.9, 1.75, 2.9), Of(-0.45, 1.42, 4.6), pushK(f, 290, 0.003), { fov: 40, roll: -0.02 });
// 3 the morgue: low angle up past the table, then close on the file and the uniform
const S3a = (f: number) => crane(f, 340, 120, Lb(0.9, 0.75, -0.6), Lb(0, 1.45, 2.8), Lb(0.6, 1.25, 0.2), Lb(0.06, 1.35, 2.8), 52, 50);
const S3b = (f: number) => dolly(Lb(0.1, 1.75, 0.1), Lb(-0.02, 1.4, 2.7), pushK(f, 470, 0.0008), { fov: 52, roll: 0.03 });
// 4 top-down on the desk: the pocket litter lands piece by piece
const S4 = (f: number) => { const u = glide((f - 540) / 180); return { pos: Of(0.1 - 0.2 * u, 3.25 - 0.2 * u, 2.6), look: Of(0, 0.86, 3.2), fov: 44, roll: 0.15 * (1 - u) } as Shot; };
// 5 close on the chained briefcase; the fake letter rises into frame
const S5 = (f: number) => dolly(Lb(0.5, 1.8, 0.0), Lb(0.04, 1.12, 2.6), pushK(f, 720, 0.001), { fov: 48 });
// 6 night, high and wide: the submarine, the splash, the lighthouse far off
const S6 = (f: number) => crane(f, 900, 90, [SX - 9, 5.5, SZ - 10], [SX - 1.6, 0.9, SZ - 0.8], [SX - 7.5, 3.5, SZ - 7.5], [SX - 1.9, 0.7, SZ - 2.0], 50, 46);
// 7 dawn, at the waterline: the fisherman's boat and the body
const S7 = (f: number) => dolly([0.2, 0.8, 4.6], [1.15, 1.0, 10.2], pushK(f, 990, 0.003), { fov: 50, roll: -0.03 });
// 8 Spain: low angle across the desk as the spy photographs the letters
const S8 = (f: number) => dolly(Of(1.6, 1.15, 0.5), Of(0.1, 1.35, 3.4), pushK(f, 1040, 0.0008), { fov: 50 });
// 9 Berlin: low hero angle on the general at the wall map
const S9 = (f: number) => dolly(Of(0.4, 0.9, 1.4), Of(-1.4, 1.85, 5.6), pushK(f, 1170, 0.002), { fov: 52, roll: 0.04 });
// 10 Sicily: wide over the beach, landing craft and men wading in
const S10 = (f: number) => crane(f, 1275, 80, [-5, 3.4, -3], [3, 0.9, 10], [-3.5, 1.8, -0.5], [2, 1.0, 8], 52, 48);
// 11 London: close on the telegram in the planner's hand
const S11 = (f: number) => dolly(Of(0.4, 1.6, 1.8), Of(0.0, 1.42, 4.0), pushK(f, 1355, 0.0015), { fov: 44 });
// 12 the general, close: he believed what he expected
const S12 = (f: number) => dolly(Of(-0.4, 1.75, 2.0), Of(-0.12, 1.72, 4.3), pushK(f, 1430, 0.0012), { fov: 52, roll: 0.02 });
// 13 night: over the desk, the clue cards sorted into "agrees" and "doesn't"
const S13 = (f: number) => crane(f, 1590, 225, Of(0.6, 2.15, 1.2), Of(0.08, 1.2, 3.2), Of(0.35, 1.85, 1.6), Of(0.05, 1.4, 3.3), 48, 44);
// 14 the cemetery at sunset: low along the grave to the headstone, then crane up over the white wall
const S14a = (f: number) => dolly([CEM[0] + 0.3, 0.6, CEM[2] + 4.2], [CEM[0], 0.75, CEM[2]], pushK(f, 1815, 0.003), { fov: 44 });
const S14b = (f: number) => crane(f, 1990, 95, [CEM[0] + 0.3, 1.0, CEM[2] + 2.6], [CEM[0], 0.75, CEM[2]], [CEM[0] + 6, 9, CEM[2] + 16], [CEM[0] - 2, 0.5, CEM[2] - 4], 44, 54);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 162, s: S2a }, { f: 290, dur: 10, s: S2b }], 3: [{ f: 340, s: S3a }, { f: 470, dur: 10, s: S3b }],
  4: [{ f: 540, s: S4 }], 5: [{ f: 720, s: S5 }], 6: [{ f: 900, s: S6 }], 7: [{ f: 990, s: S7 }], 8: [{ f: 1040, s: S8 }],
  9: [{ f: 1170, s: S9 }], 10: [{ f: 1275, s: S10 }], 11: [{ f: 1355, s: S11 }], 12: [{ f: 1430, s: S12 }], 13: [{ f: 1590, s: S13 }],
  14: [{ f: 1815, s: S14a }, { f: 1990, dur: 20, s: S14b }],
};
const KICKS: [number, number][] = [[T_FOOLED, 1.0], [T_OBVIOUS, 0.6], [T_MAJOR, 0.7], [T_NOT, 0.9], [T_SEA, 1.0], [T_PULLED, 0.6], [T_BERLIN, 0.6], [T_TROOPS, 0.7], [T_LANDED, 1.0], [T_WHOLE, 0.9], [T_TWIST, 0.9], [T_BIAS, 0.7], [T_1998, 0.6]];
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
  { f: 0, cInf: 4 }, { f: 162, cInf: 6 }, { f: 290, cInf: 12 }, { f: 340, cInf: 8 }, { f: 470, cInf: 12 }, { f: 540, cInf: 4 },
  { f: 720, cInf: 12 }, { f: 900, cInf: 2 }, { f: 990, cInf: 8 }, { f: 1040, cInf: 8 }, { f: 1170, cInf: 6 }, { f: 1275, cInf: 3 },
  { f: 1355, cInf: 12 }, { f: 1430, cInf: 12 }, { f: 1590, cInf: 8 }, { f: 1815, cInf: 12 }, { f: 1990, dur: 40, cInf: 0 },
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
