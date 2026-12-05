// "The Defenestration of Prague" (1618): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/prague/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 1710; // 57 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The castle (origin): the wing's wall faces -z at z = 9 with the council-room window at WIN (top of the opening), the
// dung heap at its foot (z ~ 6.8), the old town behind the camera (-z). The council room / throne room is HALL; the
// battlefield is NORTH. Cameras mostly look along +z (+x is screen LEFT).
export const WIN: V3 = [0, 21, 9];
export const HALL: V3 = [300, 0, 300];
export const NORTH: V3 = [-300, 0, 300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];

// ---------------- key times (s, from the captions) ----------------
export const T_THROWN = 2.02, T_PRAGUE = 3.70, T_ALL = 4.62, T_SURVIVED = 5.02;
export const T_FURIOUS = 8.50, T_CATHOLIC = 9.63, T_BREAKING = 10.70, T_FREEDOM = 12.42;
export const T_STORMED = 14.06, T_TRIAL = 15.88, T_THREW = 16.26, T_WINDOW = 19.09, T_TWENTY = 20.19;
export const T_SOMEHOW = 21.80, T_GOTUP = 22.61, T_ESCAPED = 23.16;
export const T_ANGELS = 24.95, T_CAUGHT = 25.50, T_PROT = 26.43, T_DUNG = 28.93;
export const T_EMPEROR = 30.15, T_TITLE = 32.41, T_BARON = 32.73, T_HIGHFALL = 35.04;
export const T_TWIST = 36.65, T_WAR = 39.50, T_KILLED = 39.92, T_EUROPE = 41.59;
export const T_HOW = 42.91, T_TWO = 43.84, T_EXPL = 45.16, T_MOTIV = 47.04, T_GOOD = 50.74;
export const T_NOBODY = 51.47, T_WINDOW2 = 52.53, T_WAR2 = 53.70, T_THIRTY = 54.83;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "border" | "hall" | "north";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 185, light: "day", set: "border" }, // hook: three men fall from the castle window, and get up
  { id: 2, a: 185, b: 400, light: "lamp", set: "hall" }, // the nobles are furious; the charter of freedoms is torn
  { id: 3, a: 400, b: 560, light: "lamp", set: "hall" }, // they storm in, a quick trial, out of the window
  { id: 4, a: 560, b: 640, light: "day", set: "border" }, // from the window: twenty metres down
  { id: 5, a: 640, b: 720, light: "day", set: "border" }, // they get up and run
  { id: 6, a: 720, b: 800, light: "golden", set: "border" }, // the Catholic story: angels caught them
  { id: 7, a: 800, b: 880, light: "day", set: "border" }, // the Protestant story: the dung heap
  { id: 8, a: 880, b: 1075, light: "lamp", set: "hall" }, // the emperor: Baron von Hohenfall
  { id: 9, a: 1075, b: 1265, light: "golden", set: "north", sunEl: 8 }, // the Thirty Years' War
  { id: 10, a: 1265, b: 1395, light: "night", set: "hall" }, // one event, two explanations
  { id: 11, a: 1395, b: 1530, light: "night", set: "hall" }, // motivated reasoning
  { id: 12, a: 1530, b: TOTAL, light: "day", set: "border", sunEl: 22 }, // the empty window
];
export const XFADE: Record<number, number> = { 2: 8, 3: 6, 4: 6, 5: 6, 6: 8, 7: 6, 8: 8, 9: 8, 10: 8, 11: 6, 12: 8 };
export const WHIP: number[] = [185, 400, 560, 640, 720, 800, 880, 1075, 1265, 1395, 1530];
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
/** a falling man's height: from the window sill (y ~ 19) to the heap (y ~ 1.1), gravity-ish over d seconds */
export const fallY = (t: number, t0: number, d = 1.3) => { const u = clamp01((t - t0) / d); return 19 - 17.9 * u * u; };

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
const Hl = (x: number, y: number, z: number) => h(HALL, x, y, z);
const No = (x: number, y: number, z: number) => h(NORTH, x, y, z);

// 1 hook: worm's-eye up the castle wall at the window; follow the fall down to the heap
const S1 = (f: number) => run([{ f: 0, s: () => ({ pos: [4, 1.0, -5], look: [0, 15, 9], fov: 58, roll: 0.05 }) },
  { f: 70, dur: 32, s: () => ({ pos: [3.2, 1.5, -1.8], look: [0, 1.8, 6.8], fov: 50, roll: 0.02 }) }], f);
// 2 the council room: close on the furious nobles; push to the torn charter
const S2 = (f: number) => dolly(Hl(0.6, 1.7, 0.4), Hl(0, 1.6, 3.6), pushK(f, 185, 0.0015), { fov: 48 });
// 3 they storm in: wide, then push toward the window as the men are thrown out
const S3 = (f: number) => dolly(Hl(1.2, 1.9, -1.6), Hl(0, 1.9, 5.0), pushK(f, 400, 0.0015), { fov: 52, roll: -0.02 });
// 4 from the window: straight down twenty metres
const S4 = (f: number) => { const y = Math.max(2.2, 17 - 0.3 * Math.max(0, f - 575)); return { pos: [7.5, y + 3, 1.0], look: [0, y, 7.6], fov: 54, roll: 0.06 } as Shot; };
// 5 at the heap: they climb out and run
const S5 = (f: number) => dolly([3.6, 0.9, 1.2], [0, 1.0, 6.6], pushK(f, 640, 0.002), { fov: 48 });
// 6 the Catholic story: mid-air at sunset, the angels holding them
const S6 = (f: number) => dolly([3.2, 12.5, 2.0], [0, 11.5, 8.2], pushK(f, 720, 0.003), { fov: 46, roll: 0.03 });
// 7 the Protestant story: close on the heap and the flies
const S7 = (f: number) => dolly([3.0, 1.9, 0.6], [0, 1.2, 6.0], pushK(f, 800, 0.002), { fov: 46, roll: -0.04 });
// 8 the throne room: the emperor ennobles the secretary
const S8 = (f: number) => dolly(Hl(1.3, 1.9, 0.4), Hl(0.1, 2.0, 4.0), pushK(f, 880, 0.0015), { fov: 50 });
// 9 the war: crane high over the burning field and the armies
const S9 = (f: number) => crane(f, 1075, 190, No(2.4, 1.4, 3.5), No(0, 1.7, 12), No(8, 10, -8), No(0, 0.5, 18), 50, 58);
// 10-11 night: the two pictures on easels; orbit
const S10 = (f: number) => dolly(Hl(0, 1.7, 0.4), Hl(0, 1.7, 4.0), pushK(f, 1265, 0.002), { fov: 52 });
const S11 = (f: number) => { const a = lerp(-0.25, 0.25, glide((f - 1395) / 135)); return { pos: Hl(3.4 * Math.sin(a), 1.7, 3.6 - 3.4 * Math.cos(a)), look: Hl(0, 1.6, 3.8), fov: 52 } as Shot; };
// 12 the empty window: crane from the courtyard up to the open shutters
const S12 = (f: number) => crane(f, 1530, 180, [3, 1.6, -5], [0, 8, 9], [1.0, 19.6, 3.4], [0, 19.8, 9], 52, 44);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 185, s: S2 }], 3: [{ f: 400, s: S3 }], 4: [{ f: 560, s: S4 }], 5: [{ f: 640, s: S5 }],
  6: [{ f: 720, s: S6 }], 7: [{ f: 800, s: S7 }], 8: [{ f: 880, s: S8 }], 9: [{ f: 1075, s: S9 }], 10: [{ f: 1265, s: S10 }],
  11: [{ f: 1395, s: S11 }], 12: [{ f: 1530, s: S12 }],
};
const KICKS: [number, number][] = [[3.4, 1.4], [T_FURIOUS, 0.6], [T_BREAKING, 0.8], [T_THREW, 1.0], [21.0, 1.2], [T_DUNG, 0.7], [T_BARON, 0.6], [T_TWIST, 0.9], [T_WAR, 1.0], [T_MOTIV, 0.8]];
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
  { f: 0, cInf: 2 }, { f: 185, cInf: 10 }, { f: 400, cInf: 6 }, { f: 560, cInf: 0 }, { f: 640, cInf: 8 }, { f: 720, cInf: 6 },
  { f: 800, cInf: 12 }, { f: 880, cInf: 10 }, { f: 1075, cInf: 2 }, { f: 1265, cInf: 8 }, { f: 1395, cInf: 8 }, { f: 1530, cInf: 2 },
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
