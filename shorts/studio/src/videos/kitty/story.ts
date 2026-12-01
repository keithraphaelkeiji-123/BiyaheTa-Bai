// "Acoustic Kitty" (the CIA's spy cat, 1960s): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/kitty/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 1845; // 61.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The park (origin): a Washington street along x (lanes at z = -LANE and +LANE), the park beyond it (+z) with the
// bench at BENCH, the big grey Soviet building further back. A row of town houses closes the near side (z = -NEAR).
// Cameras mostly look along +z (+x is screen LEFT). The CIA lab (LAB) and the office (OFFICE) are interiors far away.
export const LANE = 1.6;
export const ROAD_W = 3.2;
export const NEAR = 13;
export const BENCH: V3 = [1.2, 0, 8.0];
export const VAN: V3 = [-3.0, 0, 1.7];
export const LAB: V3 = [300, 0, 300];
export const OFFICE: V3 = [-300, 0, 300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];

// ---------------- key times (s, from the captions) ----------------
export const T_1960 = 0.43, T_CIA = 1.30, T_MILLIONS = 2.02, T_CAT = 3.94, T_SPY = 4.71;
export const T_COLD = 6.44, T_HEAR = 8.60, T_SECRET = 8.79, T_WHO = 10.18, T_CAT2 = 10.91;
export const T_SURGEONS = 11.76, T_MIC = 12.65, T_EAR = 13.49, T_RADIO = 14.60, T_BODY = 15.30, T_ANTENNA = 16.25, T_TAIL = 17.09;
export const T_CATS = 18.06, T_ORDERS = 18.74, T_HUNGRY = 20.38, T_WANDER = 20.66, T_OFF = 21.23;
export const T_OPERATED = 22.29, T_SWITCH = 23.34, T_HOFF = 23.68, T_HUNGER = 24.01;
export const T_FIVE = 25.51, T_ESTIMATE = 26.32, T_20M = 27.02, T_KITTY = 28.08, T_READY = 29.50;
export const T_AGENTS = 30.36, T_LETOUT = 30.66, T_VAN = 31.35, T_PARK = 32.43, T_TWO = 32.77, T_BENCH = 33.29;
export const T_ACCORDING = 34.28, T_OFFICER = 36.03, T_WALKED = 36.45, T_ROAD = 37.56, T_HIT = 38.41, T_TAXI = 38.75;
export const T_TWIST = 40.45, T_REPORT = 42.00, T_REMARK = 43.50, T_ACHIEVE = 44.62, T_NOT = 46.10, T_PRACTICAL = 46.49;
export const T_HOW = 47.70, T_SMART = 48.11, T_PUSHING = 48.86, T_BAD = 49.41;
export const T_CALLED = 50.97, T_SUNK = 51.50, T_SPENT = 53.30, T_HARDER = 54.04, T_STOP = 54.82;
export const T_1967 = 55.55, T_CANCELLED = 57.64, T_NEVER = 59.19, T_FILED = 59.53, T_REPORT2 = 60.41;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "park" | "lab" | "office";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 162, light: "lamp", set: "lab" }, // the CIA spent millions turning a cat into a spy
  { id: 2, a: 162, b: 300, light: "day", set: "park" }, // the Cold War: secret conversations on a park bench
  { id: 3, a: 300, b: 352, light: "day", set: "park" }, // who suspects a cat?
  { id: 4, a: 352, b: 530, light: "lamp", set: "lab" }, // microphone, radio, antenna
  { id: 5, a: 530, b: 655, light: "lamp", set: "lab" }, // cats don't take orders; hungry, it wandered off
  { id: 6, a: 655, b: 740, light: "lamp", set: "lab" }, // operated again: hunger OFF
  { id: 7, a: 740, b: 905, light: "lamp", set: "lab" }, // five years, $20 million: ready
  { id: 8, a: 905, b: 1018, light: "day", set: "park" }, // let out of a van near two men on a bench
  { id: 9, a: 1018, b: 1188, light: "day", set: "park" }, // into the road... and a taxi
  { id: 10, a: 1188, b: 1420, light: "lamp", set: "office" }, // the twist: the report
  { id: 11, a: 1420, b: 1512, light: "night", set: "office" }, // how do smart people keep pushing a bad idea?
  { id: 12, a: 1512, b: 1660, light: "night", set: "office" }, // sunk cost fallacy
  { id: 13, a: 1660, b: TOTAL, light: "lamp", set: "office" }, // cancelled; the cat never filed a report
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 8, 3: 6, 4: 8, 5: 6, 6: 6, 7: 6, 8: 8, 9: 6, 10: 8, 11: 8, 12: 6, 13: 8 };
export const WHIP: number[] = [162, 300, 352, 530, 655, 740, 905, 1018, 1188, 1420, 1512, 1660];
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
/** the cat strolling past the bench (shot 3), along x on the path in front of it */
export const strollX = (t: number) => 4.2 - 1.15 * (t - 9.8);
/** the cat after it hops out of the van (shots 8-9): from the van door toward -z, across the near lane */
export const catZ = (t: number) => (t < T_LETOUT + 0.3 ? 0.55 : t < T_WALKED ? 0.55 - 0.25 * Math.min(1, (t - T_LETOUT - 0.3) / 1.2) : 0.3 - 0.75 * (t - T_WALKED));
export const CAT_X = -3.4;
/** the taxi along the near lane, heading -x (screen left to right), reaching the cat at T_TAXI */
export const taxiX = (t: number) => CAT_X + 14 * (T_TAXI - t);
/** the cat crossing the lab floor to the food bowl (shot 5) */
export const labCatX = (t: number) => (t < T_HUNGRY - 0.2 ? -0.4 + 0.25 * Math.sin((t - 17.7) * 2.0) : -0.4 + 1.0 * (t - T_HUNGRY + 0.2));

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

// 1 the lab: push in from the door to the cat in its little hat on the table
const S1 = (f: number) => crane(f, 0, 162, Lb(1.6, 2.6, -5.5), Lb(0, 1.4, 3.0), Lb(0.5, 1.7, -1.2), Lb(0, 1.25, 2.6), 50, 46);
// 2 the park: crane down from over the trees to the two men whispering on the bench
const S2 = (f: number) => crane(f, 162, 138, [3.0, 7.5, -6.5], [1.0, 1.0, 10], [2.2, 1.5, 2.4], [1.2, 1.15, 8.0], 54, 46);
// 3 ground level: track with the cat strolling past the bench
const S3 = (f: number) => { const x = strollX(T(f)); return { pos: [x - 0.4, 0.45, 4.6], look: [x + 0.2, 0.5, 8.4], fov: 52 } as Shot; };
// 4 the operating table: slow push past the surgeons to the cat and the wiring diagram
const S4 = (f: number) => dolly(Lb(0.6, 2.3, -1.6), Lb(0.1, 1.5, 4.0), pushK(f, 352, 0.0025), { fov: 50 });
// 5 the lab floor: low side track, the cat ignores the orders and heads for the food bowl
const S5 = (f: number) => { const x = lerp(0.2, 1.2, glide((f - 530) / 125)); return { pos: Lb(x, 0.9, -2.6), look: Lb(x + 0.1, 0.6, 3.0), fov: 54 } as Shot; };
// 6 the table again, tight: the hunger switch
const S6 = (f: number) => dolly(Lb(-0.8, 1.9, 0.0), Lb(0.0, 1.35, 3.4), pushK(f, 655, 0.004), { fov: 46 });
// 7 the money pile: orbit-ish swing round it and the ready cat
const S7 = (f: number) => { const a = lerp(-0.45, 0.25, glide((f - 740) / 165)); return { pos: Lb(-2.6 + 5.2 * Math.sin(a), 2.0, 2.6 - 5.2 * Math.cos(a)), look: Lb(-2.4, 1.5, 2.8), fov: 52 } as Shot; };
// 8 the park street: push toward the van's open door, the bench beyond
const S8 = (f: number) => dolly([-1.2, 1.5, -7.5], [-2.6, 1.1, 2.5], pushK(f, 905, 0.0035), { fov: 52 });
// 9 low beside the road: the cat walks out, the taxi comes in from the left
const S9 = (f: number) => crane(f, 1018, 90, [-1.2, 0.7, -5.2], [CAT_X, 0.45, -0.4], [-1.6, 0.8, -5.6], [CAT_X, 0.45, -1.2], 54, 56);
// 10 the office: push to the desk and the report
const S10 = (f: number) => dolly(Of(0.7, 2.2, -2.6), Of(0.0, 1.3, 3.4), pushK(f, 1188, 0.0022), { fov: 50 });
// 11 night office: side track with the men pushing the crate
const S11 = (f: number) => { const x = lerp(1.6, 0.2, glide((f - 1420) / 92)); return { pos: Of(x, 1.5, -2.4), look: Of(x - 0.4, 1.2, 3.0), fov: 50 } as Shot; };
// 12 night office: the money stack grows; crane up its side
const S12 = (f: number) => crane(f, 1512, 148, Of(1.6, 1.0, -1.8), Of(0.0, 1.4, 3.0), Of(1.2, 2.2, -2.6), Of(0.0, 2.0, 3.0), 50, 52);
// 13 the office by day: the stamp, then crane out to the empty in-tray and the portrait
const S13 = (f: number) => crane(f, 1660, 185, Of(0.4, 1.9, -0.4), Of(0.0, 1.2, 3.3), Of(-0.6, 2.2, -2.4), Of(-0.4, 1.7, 3.6), 46, 52);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 162, s: S2 }], 3: [{ f: 300, s: S3 }], 4: [{ f: 352, s: S4 }], 5: [{ f: 530, s: S5 }],
  6: [{ f: 655, s: S6 }], 7: [{ f: 740, s: S7 }], 8: [{ f: 905, s: S8 }], 9: [{ f: 1018, s: S9 }], 10: [{ f: 1188, s: S10 }],
  11: [{ f: 1420, s: S11 }], 12: [{ f: 1512, s: S12 }], 13: [{ f: 1660, s: S13 }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_SPY, 1.0], [T_CAT2, 0.7], [T_TAIL, 0.6], [T_ORDERS, 0.8], [T_HOFF, 0.8], [T_20M, 0.8], [T_READY, 0.9], [T_LETOUT, 0.6], [T_TAXI, 1.4], [T_TWIST, 0.9], [T_NOT, 1.1], [T_SUNK, 0.8], [T_STOP, 0.8], [T_CANCELLED, 1.0]];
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
  { f: 0, cInf: 10 }, { f: 162, cInf: 6 }, { f: 300, cInf: 12 }, { f: 352, cInf: 10 }, { f: 530, cInf: 10 }, { f: 655, cInf: 12 },
  { f: 740, cInf: 10 }, { f: 905, cInf: 6 }, { f: 1018, cInf: 10 }, { f: 1188, cInf: 10 }, { f: 1420, cInf: 8 }, { f: 1512, cInf: 8 },
  { f: 1660, cInf: 10 },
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
