// "The Toledo War" (Ohio vs Michigan, 1835): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/toledo/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 1905; // 63.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The border (origin): a muddy strip (the Toledo Strip) runs along z between x = -STRIP and +STRIP, Ohio's camp on
// screen LEFT (+x), Michigan's on screen RIGHT (-x); far up the strip the village of Toledo on the river (+z).
// Cameras mostly look along +z (+x is screen LEFT). The hall of Congress (HALL) and the snowy Upper Peninsula (NORTH)
// are far away.
export const STRIP = 2.6;
export const TOWN_Z = 18;
export const HALL: V3 = [300, 0, 300];
export const NORTH: V3 = [-300, 0, 300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];

// ---------------- key times (s, from the captions) ----------------
export const T_1835 = 0.02, T_OHIO = 0.98, T_MICH = 1.96, T_WAR = 2.83, T_MUD = 3.95, T_TOLEDO = 4.48;
export const T_MAPS = 6.26, T_TWO = 7.39, T_PLACES = 8.08, T_BOTH = 8.97, T_PORT = 10.05;
export const T_GOV = 11.01, T_23 = 11.51, T_MILITIA = 13.21, T_BORDER = 14.11;
export const T_SURVEY = 15.58, T_PAINT = 16.20, T_LINE = 16.87, T_FIRED = 18.16, T_SHOTS = 18.84, T_ARREST = 19.23, T_NINE = 19.72;
export const T_WOUND = 21.40, T_WAR2 = 22.73, T_SHERIFF = 22.93, T_STAB = 23.67, T_NAMED = 24.94, T_TWO2 = 25.29, T_BRO = 26.54, T_ONE = 27.28;
export const T_CONGRESS = 28.22, T_STATE = 30.75, T_ONLY = 31.30, T_GAVE = 31.82, T_TOOHIO = 32.86;
export const T_CONSOL = 34.08, T_PRIZE = 34.72, T_UPPER = 35.71, T_PEN = 36.06, T_PAPER = 37.43, T_SNOWS = 39.55;
export const T_INSULT = 41.13, T_NO = 42.19, T_THREE = 43.08, T_YES = 44.37;
export const T_TWIST = 45.80, T_UNDER = 46.25, T_COPPER = 47.15, T_IRON = 47.88, T_FORTY = 48.83, T_LED = 49.75, T_COPPER2 = 50.66;
export const T_WHY = 51.71, T_HARD = 53.17, T_SMALLER = 53.84, T_PRIZE2 = 54.23;
export const T_CALLED = 55.38, T_LOSS = 55.70, T_HURTS = 57.27, T_GAIN = 58.57, T_GOOD = 59.02;
export const T_OHIOW = 59.80, T_WON = 60.18, T_WAR3 = 60.61, T_MICHW = 61.19, T_LOTTERY = 61.90;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "border" | "hall" | "north";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 162, light: "day", set: "border" }, // 1835: Ohio and Michigan went to war over a strip of mud: Toledo
  { id: 2, a: 162, b: 322, light: "lamp", set: "hall" }, // two old maps, two borders; both wanted the port
  { id: 3, a: 322, b: 445, light: "day", set: "border" }, // the 23-year-old governor sends his militia
  { id: 4, a: 445, b: 620, light: "day", set: "border" }, // surveyors paint a line; warning shots; nine arrested
  { id: 5, a: 620, b: 835, light: "golden", set: "border" }, // the only wound: the sheriff stabbed by Two Stickney (brother: One)
  { id: 6, a: 835, b: 1000, light: "lamp", set: "hall" }, // Congress: statehood only if Toledo goes to Ohio
  { id: 7, a: 1000, b: 1200, light: "day", set: "north" }, // the consolation prize: perpetual snows
  { id: 8, a: 1200, b: 1340, light: "lamp", set: "hall" }, // insulted: NO... three months later: YES
  { id: 9, a: 1340, b: 1540, light: "day", set: "north" }, // twist: copper, iron; forty years America's top copper
  { id: 10, a: 1540, b: 1650, light: "night", set: "hall" }, // why fight so hard for the smaller prize?
  { id: 11, a: 1650, b: 1790, light: "night", set: "hall" }, // loss aversion
  { id: 12, a: 1790, b: TOTAL, light: "day", set: "north" }, // Ohio won the war; Michigan won the lottery
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 8, 3: 8, 4: 6, 5: 8, 6: 8, 7: 8, 8: 8, 9: 8, 10: 8, 11: 6, 12: 8 };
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
/** the Michigan militia marching up to the border (shot 3): their front rank x, from far right to the strip edge */
export const marchX = (t: number) => -STRIP - 1.2 - 5.5 * (1 - smooth((t - 10.9) / 3.4));
/** the new painted line (shot 4): how far up the strip it has been painted (0..1) */
export const paintK = (t: number) => smooth((t - 15.4) / 2.0);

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

// 1 the border: crane down from high over the strip (Toledo and the river far behind) to the two camps facing off
const S1 = (f: number) => crane(f, 0, 162, [0, 12, -14], [0, 0, 12], [0, 2.2, -3.8], [0, 1.1, 4], 56, 50);
// 2 the hall: push in on the board with the two old maps
const S2 = (f: number) => dolly(Hl(0.4, 2.4, -3.2), Hl(0, 2.6, 5.6), pushK(f, 162, 0.0007), { fov: 52 });
// 3 Michigan's side: low track with the marching militia, the young governor at the strip edge
const S3 = (f: number) => { const x = marchX(T(f)); return { pos: [x - 0.8, 1.2, -4.2], look: [x + 0.1, 1.1, 3.0], fov: 54 } as Shot; };
// 4 the strip: surveyors painting up the strip; swing toward the militia when the shots ring out
const S4 = (f: number) => run([{ f: 445, s: (g) => dolly([0.2, 1.8, -4.4], [-0.85, 1.05, 3.2], pushK(g, 445, 0.002), { fov: 54 }) },
  { f: 540, dur: 18, s: () => ({ pos: [0.6, 1.9, -4.6], look: [-1.3, 1.1, 3.0], fov: 56 }) }], f);
// 5 evening: push on the sheriff and the Stickney brothers
const S5 = (f: number) => dolly([1.05, 1.7, -2.7], [0.36, 1.35, 3.4], pushK(f, 620, 0.0009), { fov: 50 });
// 6 Congress: crane down from the gallery to the podium and the deal
const S6 = (f: number) => crane(f, 835, 165, Hl(1.2, 4.6, -6.0), Hl(0, 1.6, 4.0), Hl(0.5, 2.0, -2.4), Hl(0, 1.6, 3.4), 56, 50);
// 7 the north: crane up over the snowy forest from the cold Michigan man
const S7 = (f: number) => crane(f, 1000, 200, No(0.3, 1.4, -1.6), No(0, 1.3, 3.0), No(0.5, 2.6, -3.0), No(0, 1.7, 5.0), 50, 54);
// 8 the hall: the vote, side track along the delegates
const S8 = (f: number) => { const x = lerp(0.35, -0.35, glide((f - 1200) / 140)); return { pos: Hl(x, 1.8, -2.8), look: Hl(x * 0.2, 1.5, 3.4), fov: 52 } as Shot; };
// 9 the north: dive toward the mine mouth, copper and iron glowing
const S9 = (f: number) => crane(f, 1340, 200, No(1.6, 3.0, -4.0), No(0, 1.6, 5.0), No(0.3, 1.6, -0.6), No(0, 1.4, 5.4), 54, 52);
// 10 night hall: slow orbit round the Michigan man hugging his little Toledo
const S10 = (f: number) => { const a = lerp(-0.35, 0.25, glide((f - 1540) / 110)); return { pos: Hl(3.4 * Math.sin(a), 1.6, 2.6 - 3.4 * Math.cos(a)), look: Hl(0, 1.3, 2.6), fov: 52 } as Shot; };
// 11 night hall: the scale; crane up to the scroll
const S11 = (f: number) => crane(f, 1650, 140, Hl(0.4, 1.5, -1.4), Hl(0, 1.5, 3.0), Hl(0.2, 1.8, -1.9), Hl(0.1, 1.75, 3.0), 57, 55);
// 12 the north by day: pull back from the jackpot copper pile
const S12 = (f: number) => crane(f, 1790, 115, No(0.2, 1.9, 0.0), No(0.1, 1.6, 4.6), No(0.6, 2.1, -1.2), No(0.25, 1.6, 4.6), 50, 54);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 162, s: S2 }], 3: [{ f: 322, s: S3 }], 4: [{ f: 445, s: S4 }], 5: [{ f: 620, s: S5 }],
  6: [{ f: 835, s: S6 }], 7: [{ f: 1000, s: S7 }], 8: [{ f: 1200, s: S8 }], 9: [{ f: 1340, s: S9 }], 10: [{ f: 1540, s: S10 }],
  11: [{ f: 1650, s: S11 }], 12: [{ f: 1790, s: S12 }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_WAR, 1.0], [T_TOLEDO, 0.6], [T_23, 0.7], [T_FIRED, 1.0], [T_SHOTS, 0.9], [T_ARREST, 0.6], [T_STAB, 1.2], [T_ONE, 0.8], [T_TOOHIO, 0.9], [T_SNOWS, 0.6], [T_NO, 1.0], [T_YES, 0.8], [T_TWIST, 0.9], [T_COPPER, 0.8], [T_IRON, 0.8], [T_LOSS, 0.8], [T_HURTS, 0.8], [T_LOTTERY, 1.2]];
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
  { f: 0, cInf: 6 }, { f: 162, cInf: 10 }, { f: 322, cInf: 6 }, { f: 445, cInf: 7 }, { f: 620, cInf: 8 }, { f: 835, cInf: 9 },
  { f: 1000, cInf: 6 }, { f: 1200, cInf: 10 }, { f: 1340, cInf: 8 }, { f: 1540, cInf: 9 }, { f: 1650, cInf: 9 }, { f: 1790, cInf: 8 },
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
