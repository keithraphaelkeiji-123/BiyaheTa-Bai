// "Tarrare's Spy Mission" (1790s): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/spy/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2145; // 71.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The French camp (origin): grass, rows of white tents, flags; the mess table at the origin, the general's tent
// behind it (+z). The border (FRONT): a dirt road along x with the striped Prussian border post. The German village
// (VILLAGE): a cobbled street along x with half-timbered houses at z = +-STREET_W. The Prussian guardroom (GUARD).
export const STREET_W = 5.5;
export const CAMP: V3 = [0, 0, 0];
export const FRONT: V3 = [400, 0, 0];
export const VILLAGE: V3 = [-400, 0, 0];
export const GUARD: V3 = [0, 0, 400];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const TABLE_Y = 0.82;

// ---------------- key times (s, from the captions) ----------------
export const T_SECRET1 = 2.62, T_STOMACH = 6.33, T_TARRARE = 8.43, T_CORKS = 10.71, T_STONES = 10.92, T_BASKET = 11.27, T_APPLES = 12.65;
export const T_JOINED = 13.8, T_FOUR = 15.56, T_ENOUGH = 17.15, T_IDEA = 19.16, T_IF = 19.89, T_SECRET2 = 22.38;
export const T_SEALED = 23.66, T_BOX = 25.36, T_GULP = 26.74, T_DOWN = 27.25, T_CROSSED = 28.36, T_DISGUISE = 30.33;
export const T_PROBLEM = 33.04, T_GERMAN1 = 34.65, T_SUSP = 36.32, T_PRUSS = 38.48, T_NOTHING = 40.3, T_WAITED = 41.18;
export const T_OPENED = 44.69, T_MSG = 45.5, T_CONFIRM = 47.16, T_ARRIVED = 48.08, T_TEST = 49.38, T_FAKE = 51.67, T_BACK = 52.77;
export const T_SPOF = 56.54, T_PLAN = 58.04, T_WEAK1 = 59.7, T_WEAK2 = 61.45, T_HELLO = 62.3, T_GERMAN2 = 63.15;
export const T_BEGGED = 64.51, T_CURE = 65.5, T_DONE = 67.36, T_STOMACH2 = 68.73;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "camp" | "front" | "village" | "guard";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 200, light: "day", set: "camp" }, // the army hid a secret... in a man's stomach
  { id: 2, a: 200, b: 400, light: "day", set: "camp" }, // Tarrare swallows corks, stones, a basket of apples
  { id: 3, a: 400, b: 540, light: "day", set: "camp" }, // he joins the army; four rations aren't enough
  { id: 4, a: 540, b: 700, light: "day", set: "camp", sunAz: 120 }, // the general's idea: swallow a secret
  { id: 5, a: 700, b: 840, light: "day", set: "camp", sunAz: 120 }, // the message in a wooden box; gulp
  { id: 6, a: 840, b: 960, light: "golden", set: "front", sunAz: 70, sunEl: 14 }, // across the border, disguised
  { id: 7, a: 960, b: 1065, light: "day", set: "village" }, // one problem: no German
  { id: 8, a: 1065, b: 1180, light: "day", set: "village" }, // the locals hand him to the Prussians
  { id: 9, a: 1180, b: 1300, light: "lamp", set: "guard" }, // searched, nothing; they wait
  { id: 10, a: 1300, b: 1470, light: "lamp", set: "guard" }, // the box opened: "please confirm this arrived"
  { id: 11, a: 1470, b: 1610, light: "golden", set: "village", sunAz: 60, sunEl: 16 }, // a test; the fake execution
  { id: 12, a: 1610, b: 1740, light: "night", set: "village" }, // it's called a single point of failure
  { id: 13, a: 1740, b: 1890, light: "night", set: "village" }, // the weakest link couldn't say hello in German
  { id: 14, a: 1890, b: TOTAL, light: "golden", set: "camp", sunAz: 70, sunEl: 15 }, // begging the doctor; couldn't stomach it
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 6, 4: 6, 6: 6, 7: 6, 9: 6, 11: 6, 12: 8, 14: 6 };
export const WHIP: number[] = [200, 400, 540, 700, 840, 960, 1065, 1180, 1300, 1470, 1610, 1740, 1890];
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
const Fr = (x: number, y: number, z: number) => h(FRONT, x, y, z);
const Vi = (x: number, y: number, z: number) => h(VILLAGE, x, y, z);
const Gu = (x: number, y: number, z: number) => h(GUARD, x, y, z);

// stage marks shared with cast.ts (camera looks along +z, so +x is screen LEFT)
export const GEN1: V3 = [0.75, 0, 0.35]; // the general at the mess table
export const TAR1: V3 = [-0.6, 0, 0.3]; // Tarrare at the mess table
export const BARREL: V3 = [3.2, 0, 4.0]; // the show barrel (shot 2)
export const RATION: V3 = [-12.0, 0, -2.0]; // the ration line (shot 3)
export const GTENT: V3 = [6.0, 0, 9.0]; // the general's tent (shots 4-5)
export const MED: V3 = [-8.0, 0, 6.0]; // the surgeon's tent (shot 14)

// 1 high over the camp; crane down to the table, then snap in on Tarrare's stomach
const S1a = (f: number) => crane(f, 0, 165, [-16, 13, -22], [0, 2.5, 6], [0.1, 1.75, -4.3], [0.05, 1.45, 0.35], 52, 42);
const S1b = (_f: number): Shot => ({ pos: [-0.62, 1.2, -2.9], look: [-0.6, 1.12, 0.3], fov: 40, roll: 0.03 });
// 2 Tarrare's show at the barrel: push in, then closer for the apples
const S2a = (f: number) => dolly([BARREL[0] + 1.2, 1.7, BARREL[2] - 5.0], [BARREL[0] - 0.2, 1.45, BARREL[2] + 0.2], pushK(f, 200, 0.0025), { fov: 44 });
const S2b = (f: number) => dolly([BARREL[0] + 0.1, 1.6, BARREL[2] - 2.9], [BARREL[0] - 0.4, 1.55, BARREL[2] + 0.2], pushK(f, 338, 0.003), { fov: 40, roll: 0.02 });
// 3 track along the ration line to Tarrare and his plate
const S3 = (f: number) => { const x = lerp(RATION[0] + 4.5, RATION[0] + 0.3, glide((f - 400) / 110)); return { pos: [x, 1.6, RATION[2] - 4.2], look: [x - 0.3, 1.35, RATION[2] + 0.2], fov: 44 } as Shot; };
// 4 the general's tent: push in on the general and Tarrare
const S4 = (f: number) => dolly([GTENT[0] - 0.4, 1.65, GTENT[2] - 6.0], [GTENT[0] - 0.6, 1.55, GTENT[2] - 1.6], pushK(f, 540, 0.0028), { fov: 44, roll: -0.02 });
// 5 close on the table: the letter, the box, the gulp
const S5a = (f: number) => dolly([GTENT[0] - 0.4, 1.6, GTENT[2] - 6.4], [GTENT[0] - 0.4, 1.35, GTENT[2] - 1.4], pushK(f, 700, 0.0022), { fov: 42 });
const S5b = (_f: number): Shot => ({ pos: [GTENT[0] - 1.05, 1.62, GTENT[2] - 3.1], look: [GTENT[0] - 1.05, 1.5, GTENT[2] - 1.5], fov: 38, roll: 0.03 });
// 6 golden: the border road; Tarrare walks past the striped post, the camera tracks with him
const S6 = (f: number) => { const x = lerp(5.0, -1.0, (f - 840) / 120); return { pos: Fr(x + 2.5, 1.6, -5.2), look: Fr(x - 0.6, 1.4, 0.0), fov: 46 } as Shot; };
// 7 the village street: Tarrare meets a local; snap in on his blank face
const S7a = (f: number) => dolly(Vi(0.2, 1.65, -4.4), Vi(0.0, 1.5, 0.4), pushK(f, 960, 0.002), { fov: 44 });
const S7b = (_f: number): Shot => ({ pos: Vi(-0.55, 1.55, -1.9), look: Vi(-0.62, 1.48, 0.4), fov: 40, roll: -0.03 });
// 8 wider: the suspicious locals, the Prussians march in
const S8 = (f: number) => dolly(Vi(1.4, 2.3, -8.8), Vi(-0.9, 1.4, 0.4), pushK(f, 1065, 0.0022), { fov: 46 });
// 9 the guardroom: Tarrare on the stool, the guards, the clock
const S9 = (f: number) => dolly(Gu(0.0, 1.7, -5.6), Gu(-0.6, 1.4, 0.8), pushK(f, 1180, 0.0022), { fov: 46, roll: 0.02 });
// 10 the table: the box opened, the message
const S10a = (f: number) => dolly(Gu(0.0, 1.9, -4.4), Gu(0.0, 1.45, 0.4), pushK(f, 1300, 0.002), { fov: 44 });
const S10b = (_f: number): Shot => ({ pos: Gu(0.0, 1.75, -2.2), look: Gu(0.0, 1.9, 0.2), fov: 40, roll: 0.02 });
// 11 golden: the yard; the firing line and Tarrare at the wall
const S11 = (f: number) => dolly(Vi(0.9, 1.75, -3.6), Vi(0.9, 1.4, 4.0), pushK(f, 1470, 0.0018), { fov: 48 });
// 12 night fog: push down the street to the one figure under the amber lamp
const S12 = (f: number) => crane(f, 1610, 120, Vi(16, 1.9, -0.6), Vi(0, 1.8, 0), Vi(4.8, 1.75, -0.5), Vi(0, 1.9, 0), 44, 42);
// 13 night: the chain, the weak link, Tarrare
const S13a = (f: number) => dolly(Vi(4.6, 1.85, -0.3), Vi(0, 1.95, 0), pushK(f, 1740, 0.0016), { fov: 44 });
const S13b = (f: number) => dolly(Vi(2.6, 1.6, -0.15), Vi(0, 1.6, 0), pushK(f, 1845, 0.003), { fov: 40, roll: 0.03 });
// 14 golden: the surgeon's tent; begging, then the snap zoom on "stomach"
const S14a = (f: number) => dolly([MED[0] + 0.3, 1.65, MED[2] - 5.0], [MED[0] + 0.1, 1.45, MED[2] - 0.4], pushK(f, 1890, 0.0018), { fov: 44 });
const S14b = (_f: number): Shot => ({ pos: [MED[0] + 0.5, 1.05, MED[2] - 2.3], look: [MED[0] + 0.5, 0.98, MED[2] - 0.4], fov: 40, roll: 0.03 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 178, dur: 5, s: S1b }],
  2: [{ f: 200, s: S2a }, { f: 338, dur: 6, s: S2b }],
  3: [{ f: 400, s: S3 }],
  4: [{ f: 540, s: S4 }],
  5: [{ f: 700, s: S5a }, { f: 796, dur: 5, s: S5b }],
  6: [{ f: 840, s: S6 }],
  7: [{ f: 960, s: S7a }, { f: 1020, dur: 5, s: S7b }],
  8: [{ f: 1065, s: S8 }],
  9: [{ f: 1180, s: S9 }],
  10: [{ f: 1300, s: S10a }, { f: 1338, dur: 10, s: S10b }],
  11: [{ f: 1470, s: S11 }],
  12: [{ f: 1610, s: S12 }],
  13: [{ f: 1740, s: S13a }, { f: 1840, dur: 6, s: S13b }],
  14: [{ f: 1890, s: S14a }, { f: 2056, dur: 5, s: S14b }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_STOMACH, 1.0], [T_DOWN, 1.0], [T_GERMAN1, 1.0], [T_PRUSS, 0.9], [T_ARRIVED, 1.1], [T_FAKE, 1.2], [T_GERMAN2, 0.9], [T_STOMACH2 + 0.2, 1.1]];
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
  { f: 0, cInf: 0 }, { f: 120, dur: 40, cInf: 10 }, { f: 178, cInf: 16 }, { f: 200, cInf: 10 }, { f: 338, cInf: 14 },
  { f: 400, cInf: 10 }, { f: 540, cInf: 10 }, { f: 700, cInf: 14 }, { f: 840, cInf: 6 }, { f: 960, cInf: 10 }, { f: 1020, cInf: 16 },
  { f: 1065, cInf: 8 }, { f: 1180, cInf: 10 }, { f: 1300, cInf: 12 }, { f: 1470, cInf: 8 }, { f: 1610, cInf: 8 },
  { f: 1740, cInf: 8 }, { f: 1840, cInf: 12 }, { f: 1890, cInf: 10 }, { f: 2056, cInf: 16 },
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
void Fr; void Gu;
