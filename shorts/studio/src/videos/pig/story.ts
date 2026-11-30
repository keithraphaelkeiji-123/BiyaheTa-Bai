// "The Pig War" (1859): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/pig/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2010; // 67 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// One island (origin): a meadow with Cutlar's farm (cabin, potato patch, fence) at the origin, the American camp at
// +x, the British camp at -x, the beach at z ~ 37 and the sea beyond with the warships; the explanation spot in the
// forest edge at EXPL. The Kaiser's hall (HALL) far away.
export const ISLAND: V3 = [0, 0, 0];
export const HALL: V3 = [0, 0, 400];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const BEACH_Z = 37, SEA_Z = 41, WATER_Y = -0.35;
export const PIGP: V3 = [-0.5, 0, 1.0]; // the pig in the potato patch
export const CUT: V3 = [0.9, 0, 0.9]; // Cutlar
export const USC: V3 = [24, 0, 8]; // American camp
export const UKC: V3 = [-24, 0, 8]; // British camp
export const EXPL: V3 = [0, 0, -70]; // the explanation spot (night)
export const GRAVE: V3 = [0, 0, 1.4]; // the pig's little grave (shot 15)

// ---------------- key times (s, from the captions) ----------------
export const T_PIG1 = 4.46, T_CLAIMED = 6.08, T_ISLAND = 7.12, T_AMERICA = 8.2, T_CANADA = 9.0, T_CUTLAR = 12.48, T_PIG2 = 13.59, T_POTATO = 14.34;
export const T_SHOT = 15.6, T_TEN = 17.09, T_HUNDRED = 19.41, T_ARREST = 21.22, T_ARMY = 23.59, T_WARSHIPS = 25.39;
export const T_SOLDIERS = 27.66, T_CANNONS = 28.54, T_STARING = 30.59, T_DEADPIG = 32.93, T_TWIST = 34.44, T_REFUSED = 36.05;
export const T_SQUABBLE = 40.46, T_PIG3 = 41.29, T_FIRED = 42.7, T_CAMPED = 43.95, T_TWELVE = 45.64, T_KAISER = 48.21, T_DECIDE = 48.75;
export const T_GAVE = 49.6, T_AMERICA2 = 50.55, T_SPIRAL = 54.2, T_FORCE = 58.0, T_TINY = 59.08, T_HUGE = 60.42, T_CASUALTY = 63.42, T_PIG4 = 64.72;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "island" | "hall";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 150, light: "day", set: "island" }, // two nations almost went to war... over a pig
  { id: 2, a: 150, b: 300, light: "day", set: "island" }, // the claimed island: the map
  { id: 3, a: 300, b: 460, light: "day", set: "island" }, // Cutlar finds the pig in his potatoes
  { id: 4, a: 460, b: 550, light: "day", set: "island" }, // he shoots it; offers ten dollars
  { id: 5, a: 550, b: 660, light: "day", set: "island" }, // the British want a hundred; threaten arrest
  { id: 6, a: 660, b: 730, light: "day", set: "island" }, // the Americans send in the army
  { id: 7, a: 730, b: 800, light: "day", set: "island", sunAz: 120 }, // the British send warships
  { id: 8, a: 800, b: 870, light: "day", set: "island" }, // more soldiers, and cannons
  { id: 9, a: 870, b: 1005, light: "golden", set: "island", sunAz: 80, sunEl: 15 }, // the standoff over one dead pig
  { id: 10, a: 1005, b: 1250, light: "day", set: "island", sunAz: 120 }, // the admiral refuses: a squabble about a pig
  { id: 11, a: 1250, b: 1395, light: "day", set: "island" }, // both armies camp for twelve years
  { id: 12, a: 1395, b: 1540, light: "lamp", set: "hall" }, // the German Kaiser decides
  { id: 13, a: 1540, b: 1680, light: "night", set: "island" }, // it's called an escalation spiral
  { id: 14, a: 1680, b: 1840, light: "night", set: "island" }, // a little more force, until a tiny problem is huge
  { id: 15, a: 1840, b: TOTAL, light: "golden", set: "island", sunAz: 75, sunEl: 15 }, // exactly one casualty: the pig
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 6, 3: 6, 7: 6, 8: 6, 9: 6, 10: 6, 11: 6, 12: 6, 13: 8, 15: 6 };
export const WHIP: number[] = [150, 300, 460, 550, 660, 730, 800, 870, 1005, 1250, 1395, 1540, 1680, 1840];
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
const Ha = (x: number, y: number, z: number) => h(HALL, x, y, z);
const Ex = (x: number, y: number, z: number) => h(EXPL, x, y, z);

// 1 from over the sea toward the island and the two camps; crane down to the pig, snap on "pig"
const S1a = (f: number) => crane(f, 0, 125, [6, 16, 70], [0, 2, 4], [0.6, 1.3, -3.4], [PIGP[0], 0.6, PIGP[2]], 52, 44);
const S1b = (_f: number): Shot => ({ pos: [PIGP[0] + 0.1, 0.75, PIGP[2] - 1.9], look: [PIGP[0], 0.45, PIGP[2]], fov: 40, roll: 0.03 });
// 2 the map in the sky over the strait: push in
const S2 = (f: number) => dolly([0, 6.6, 22], [0, 7.4, 36], pushK(f, 150, 0.0022), { fov: 46 });
// 3 the potato patch: Cutlar and the pig; push in
const S3 = (f: number) => dolly([0.2, 1.6, -5.4], [0.1, 1.1, 1.2], pushK(f, 300, 0.0025), { fov: 44 });
// 4 the shot; Cutlar's offer
const S4a = (f: number) => dolly([0.5, 1.45, -4.6], [0.3, 1.05, 1.1], pushK(f, 460, 0.003), { fov: 42, roll: 0.02 });
// 5 the company man and his demand; arrest
const S5 = (f: number) => dolly([0.0, 1.7, -6.0], [0.0, 1.4, 1.0], pushK(f, 550, 0.0025), { fov: 44, roll: -0.02 });
// 6 the American soldiers march in across the meadow
const S6 = (f: number) => dolly([7.5, 1.4, -5.0], [3.0, 1.3, 1.5], pushK(f, 660, 0.002), { fov: 46 });
// 7 from the beach: the warships sail in
const S7 = (f: number) => crane(f, 730, 70, [2, 3.2, 30], [-6, 6, 100], [0, 2.4, 34], [-8, 7, 100], 52, 46);
// 8 the American camp: more soldiers, the cannons roll in
const S8 = (f: number) => dolly([USC[0] + 0.5, 1.6, USC[2] - 8.5], [USC[0] + 0.6, 1.2, USC[2]], pushK(f, 800, 0.0025), { fov: 46 });
// 9 golden: the standoff, low between the lines over the dead pig; jolt on "pig"
const S9 = (f: number) => dolly([0.0, 1.2, -16.8], [0.0, 1.0, -8.0], pushK(f, 870, 0.002), { fov: 54 });
// 10 the beach: the admiral, ships behind; push in for the quote
const S10a = (f: number) => dolly([0.8, 1.6, BEACH_Z - 6.0], [0.0, 1.7, BEACH_Z + 2.0], pushK(f, 1005, 0.0015), { fov: 46 });
const S10b = (f: number) => dolly([0.4, 1.7, BEACH_Z - 3.2], [0.0, 1.85, BEACH_Z + 1.0], pushK(f, 1180, 0.002), { fov: 42 });
// 11 crane over the two camps settling in; calendar
const S11 = (f: number) => crane(f, 1250, 140, [0, 9, -27], [0, 1.2, -8], [0, 2.4, -14.0], [0, 1.4, -8], 50, 48);
// 12 the Kaiser's hall: push in to the Kaiser and the map
const S12 = (f: number) => dolly(Ha(0.0, 1.8, -6.0), Ha(0.0, 1.7, 1.0), pushK(f, 1395, 0.0025), { fov: 44 });
// 13 night fog: push to the figure under the amber lamp
const S13 = (f: number) => crane(f, 1540, 120, Ex(16, 1.9, -0.6), Ex(0, 1.8, 0), Ex(4.8, 1.75, -0.5), Ex(0, 1.9, 0), 44, 42);
// 14 night: the two soldiers, the spiral; pull back on "huge"
const S14a = (f: number) => dolly(Ex(6.0, 1.85, -0.2), Ex(0, 1.75, 0), pushK(f, 1680, 0.0015), { fov: 44 });
const S14b = (f: number) => crane(f, 1813, 14, Ex(6.0, 1.85, -0.2), Ex(0, 1.75, 0), Ex(7.5, 2.2, -0.2), Ex(0, 2.2, 0), 44, 50);
// 15 golden: the little grave, soldiers with hats off; snap on "pig"
const S15a = (f: number) => dolly([0.3, 1.5, GRAVE[2] - 5.4], [0.0, 1.0, GRAVE[2]], pushK(f, 1840, 0.002), { fov: 44 });
const S15b = (_f: number): Shot => ({ pos: [0.05, 0.75, GRAVE[2] - 1.7], look: [0.0, 0.55, GRAVE[2]], fov: 40, roll: 0.03 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 132, dur: 5, s: S1b }],
  2: [{ f: 150, s: S2 }],
  3: [{ f: 300, s: S3 }],
  4: [{ f: 460, s: S4a }],
  5: [{ f: 550, s: S5 }],
  6: [{ f: 660, s: S6 }],
  7: [{ f: 730, s: S7 }],
  8: [{ f: 800, s: S8 }],
  9: [{ f: 870, s: S9 }],
  10: [{ f: 1005, s: S10a }, { f: 1180, dur: 14, s: S10b }],
  11: [{ f: 1250, s: S11 }],
  12: [{ f: 1395, s: S12 }],
  13: [{ f: 1540, s: S13 }],
  14: [{ f: 1680, s: S14a }, { f: 1813, s: S14b }],
  15: [{ f: 1840, s: S15a }, { f: 1940, dur: 5, s: S15b }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_PIG1, 1.0], [T_SHOT, 1.2], [T_HUNDRED, 0.8], [T_WARSHIPS, 0.9], [T_CANNONS, 1.0], [T_DEADPIG, 1.0], [T_DECIDE, 0.9], [T_HUGE, 1.1], [T_PIG4, 1.0]];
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
  { f: 0, cInf: 0 }, { f: 100, dur: 30, cInf: 10 }, { f: 132, cInf: 16 }, { f: 150, cInf: 2 }, { f: 300, cInf: 10 },
  { f: 460, cInf: 12 }, { f: 550, cInf: 10 }, { f: 660, cInf: 8 }, { f: 730, cInf: 2 }, { f: 800, cInf: 8 }, { f: 870, cInf: 8 },
  { f: 1005, cInf: 6 }, { f: 1180, cInf: 10 }, { f: 1250, cInf: 4 }, { f: 1395, cInf: 10 }, { f: 1540, cInf: 8 },
  { f: 1680, cInf: 8 }, { f: 1840, cInf: 10 }, { f: 1940, cInf: 16 },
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
void Ha; void T_ISLAND; void T_AMERICA; void T_CANADA; void T_CUTLAR; void T_POTATO;
