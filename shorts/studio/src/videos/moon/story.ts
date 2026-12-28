// "The Great Moon Hoax" (1835): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/moon/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2115; // 70.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The New York street (origin, 1835): brick and brownstone fronts along x at z = +-STREET_W. The Sun's print shop (OFFICE),
// the Cape of Good Hope hill with Herschel's telescope (CAPE) and the hoax moon (MOONSET) are far away.
export const STREET_W = 6.0;
export const OFFICE: V3 = [300, 0, 300];
export const CAPE: V3 = [-300, 0, 300];
export const MOONSET: V3 = [0, 0, -600];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
/** where the moon hangs in the sky (unit direction) per place */
export const MOON_CITY: V3 = [-0.955, 0.296, 0.0];
export const MOON_CAPE: V3 = [-0.33, 0.42, 0.845];
export const NEWSBOY: V3 = [-3.0, 0, 1.2];
export const SUN_DOOR_X = -4.0, PRINTER_X = 4.0; // the two doors of the runaround (south side, z = +STREET_W)

// ---------------- key times (s, from the captions) ----------------
export const T_BAT = 3.08, T_MOON1 = 4.32, T_BELIEVED = 5.57, T_SUN = 7.79, T_TINY = 8.35, T_PENNY = 8.67, T_READERS = 10.02, T_FAST = 10.81;
export const T_PRINTED = 11.9, T_REPORT = 12.47, T_HERSCHEL = 14.47, T_TELESCOPE = 16.28, T_AFRICA = 17.12, T_FORESTS = 18.45, T_UNICORNS = 19.54;
export const T_BEAVERS = 20.85, T_TWO = 21.94, T_KEPT = 23.35, T_DAY4 = 24.29, T_BATWINGS = 26.8, T_FLYING = 27.75, T_CHATTING = 28.48, T_GOSSIP = 29.6;
export const T_LOVED = 31.0, T_BIGGEST = 32.72, T_PLANET = 34.06, T_YALE = 35.48, T_CAME = 36.42, T_ORIGINAL = 37.75;
export const T_OFFICE1 = 39.43, T_PRINTER1 = 40.41, T_PRINTER2 = 41.27, T_OFFICE2 = 42.51, T_TWIST = 43.99, T_NOIDEA = 45.31, T_STARS = 48.48;
export const T_YEARS = 49.15, T_PESTERED = 50.7, T_RIDIC = 52.48, T_HOAX = 53.08, T_HOW = 54.73, T_CALLED = 56.89, T_BIAS = 57.23;
export const T_FAMOUS = 58.93, T_WILD = 59.67, T_STOP = 61.25, T_WRITER = 62.73, T_LOCKE = 64.02, T_REPORTER = 64.69, T_NOT = 65.77;
export const T_BATPEOPLE = 67.24, T_WAITING = 68.04;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "city" | "office" | "cape" | "moon";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; moon?: V3; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 200, light: "night", set: "city", moon: MOON_CITY }, // bat people on the moon... New York believed it
  { id: 2, a: 200, b: 345, light: "lamp", set: "office" }, // the Sun: a tiny penny paper that needed readers. Fast.
  { id: 3, a: 345, b: 460, light: "lamp", set: "office" }, // it printed a report from John Herschel
  { id: 4, a: 460, b: 545, light: "night", set: "cape", moon: MOON_CAPE }, // his giant new telescope in South Africa
  { id: 5, a: 545, b: 680, light: "day", set: "moon", scope: true }, // moon forests, unicorns, beavers on two legs
  { id: 6, a: 680, b: 728, light: "lamp", set: "office" }, // but it kept going
  { id: 7, a: 728, b: 905, light: "day", set: "moon", scope: true }, // furry men with bat wings: flying, chatting, gossiping
  { id: 8, a: 905, b: 1040, light: "day", set: "city" }, // people loved it: the biggest daily sales
  { id: 9, a: 1040, b: 1170, light: "day", set: "city" }, // scientists from Yale came to see the original
  { id: 10, a: 1170, b: 1290, light: "day", set: "city" }, // office -> printer -> office
  { id: 11, a: 1290, b: 1460, light: "night", set: "cape", moon: MOON_CAPE }, // Herschel had no idea; real stars
  { id: 12, a: 1460, b: 1630, light: "golden", set: "cape", sunAz: 60, sunEl: 10 }, // pestered from all quarters
  { id: 13, a: 1630, b: 1745, light: "night", set: "city" }, // it's called authority bias
  { id: 14, a: 1745, b: 1880, light: "night", set: "city" }, // famous name on a wild story; people stop checking
  { id: 15, a: 1880, b: 2010, light: "lamp", set: "office" }, // the real writer: Richard Adams Locke, a reporter
  { id: 16, a: 2010, b: TOTAL, light: "night", set: "city", moon: MOON_CITY }, // the bat people? still waiting
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 6, 3: 6, 4: 6, 5: 8, 6: 6, 7: 6, 8: 6, 9: 6, 10: 6, 11: 6, 12: 6, 13: 8, 14: 6, 15: 6, 16: 6 };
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
const crane = (f: number, f0: number, n: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0: number, fov1: number, roll = 0): Shot => {
  const u = glide((f - f0) / n);
  return { pos: lerp3(p0, p1, u), look: lerp3(l0, l1, u), fov: lerp(fov0, fov1, u), roll };
};
const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
const Ca = (x: number, y: number, z: number) => h(CAPE, x, y, z);
const Mo = (x: number, y: number, z: number) => h(MOONSET, x, y, z);
const far = (p: V3, d: V3, k: number): V3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
export const HERSCHEL_AT: V3 = h(CAPE, -0.5, 0, 2.0);

// 1 night: look up the street at the huge moon, then tilt down to the newsboy and his headline
const S1 = (f: number) => crane(f, 40, 62, [1.6, 4.4, 1.0], far([1.6, 4.4, 1.0], MOON_CITY, 40), [1.3, 1.45, 1.4], [NEWSBOY[0], 1.25, NEWSBOY[2]], 46, 46);
const S1b = (_f: number): Shot => ({ pos: [-0.2, 1.35, 1.45], look: [NEWSBOY[0], 1.2, NEWSBOY[2] + 0.12], fov: 46, roll: 0.02 });
// 2 the print shop: the editor at his desk, the tiny paper
const S2 = (f: number) => dolly(Of(0.0, 1.8, -4.4), Of(0.0, 1.35, 2.0), pushK(f, 200, 0.0028), { fov: 46 });
const S2b = (_f: number): Shot => ({ pos: Of(0.0, 1.55, -0.9), look: Of(0.0, 1.45, 2.0), fov: 42, roll: -0.02 });
// 3 the press prints the report; side track
const S3 = (f: number) => { const x = lerp(2.4, 0.6, glide((f - 345) / 115)); return { pos: Of(x, 1.6, -2.2), look: Of(-3.0, 1.4, 3.0), fov: 46 } as Shot; };
// 4 the Cape at night: low hero angle up the giant telescope toward the moon
const S4 = (f: number) => crane(f, 460, 85, Ca(4.6, 0.8, 0.2), Ca(-0.6, 2.6, 4.2), Ca(5.6, 1.4, -1.4), Ca(-1.4, 4.2, 5.4), 52, 56);
// 5 the moon (through the lens): glide along the forest edge by the lake
export const moonX = (f: number) => lerp(5, -5, glide((f - 545) / 135));
const S5 = (f: number) => { const x = moonX(f); return { pos: Mo(x, 1.7, -6.5), look: Mo(x - 0.8, 0.75, 1.5), fov: 48 } as Shot; };
// 6 back at the press: pages flying, PART 4
const S6 = (f: number) => dolly(Of(-0.3, 1.6, -1.1), Of(-3.0, 1.75, 3.0), pushK(f, 680, 0.004), { fov: 46, roll: 0.03 });
// 7 the moon cliffs: the bat people; slow orbit
const S7 = (f: number) => { const a = lerp(-0.35, 0.35, glide((f - 728) / 177)); return { pos: Mo(7.5 * Math.sin(a), 2.0, 3.5 - 7.5 * Math.cos(a)), look: Mo(0, 3.0, 4.0), fov: 50 } as Shot; };
// 8 day: track past the newsboy and the crowd grabbing papers
const S8 = (f: number) => { const x = lerp(0.7, -0.5, glide((f - 905) / 135)); return { pos: [x + 1.0, 1.6, -4.2], look: [x - 0.9, 1.5, 2.2], fov: 48 } as Shot; };
// 9 day: the Yale men stride up to the Sun's door
export const yale9 = (t: number) => lerp(0.8, SUN_DOOR_X + 1.2, clamp01((t - 34.67) / 3.2));
const S9 = (f: number) => { const x = yale9(f / FPS); return { pos: [x + 2.6, 1.5, -2.8 + 0.6 * clamp01((f - 1040) / 130)], look: [x + 0.25, 1.75, 3.6], fov: 48 } as Shot; };
// 10 day: the runaround; the camera pans with them between the two doors
export const yaleX = (t: number) => {
  const run = (t0: number, t1: number, x0: number, x1: number) => lerp(x0, x1, smooth((t - t0) / (t1 - t0)));
  if (t < T_PRINTER1 - 0.6) return SUN_DOOR_X + 0.4;
  if (t < T_PRINTER2) return run(T_PRINTER1 - 0.6, T_PRINTER1 + 0.4, SUN_DOOR_X + 0.4, PRINTER_X - 0.4);
  return run(T_PRINTER2 + 0.2, T_OFFICE2 + 0.1, PRINTER_X - 0.4, SUN_DOOR_X + 0.4);
};
const S10 = (f: number) => { const x = 0.92 * yaleX(f / FPS); return { pos: [x * 0.7, 1.7, -3.2], look: [x, 1.95, 4.0], fov: 50 } as Shot; };
// 11 the Cape at night: Herschel at the eyepiece, none the wiser
const S11 = (f: number) => dolly(h(HERSCHEL_AT, -1.3, 1.6, -3.0), h(HERSCHEL_AT, 0.05, 1.5, 0.2), pushK(f, 1290, 0.0016), { fov: 46 });
const S11b = (f: number) => crane(f, 1390, 70, h(HERSCHEL_AT, -1.1, 1.6, -2.5), h(HERSCHEL_AT, 0.05, 1.5, 0.2), h(HERSCHEL_AT, 1.3, 0.9, -4.2), far(h(HERSCHEL_AT, 1.3, 0.9, -4.2), [MOON_CAPE[0], MOON_CAPE[1] * 0.62, MOON_CAPE[2]], 30), 46, 58);
// 12 golden: the letters rain down on Herschel
const S12 = (f: number) => dolly(h(HERSCHEL_AT, 0.6, 1.7, -3.6), h(HERSCHEL_AT, 0.0, 1.5, 0.3), pushK(f, 1460, 0.0026), { fov: 48 });
// 13 night fog: push to the figure under the amber lamp
const S13 = (f: number) => crane(f, 1630, 110, [16, 1.9, -0.6], [0, 1.8, 0], [4.8, 1.75, -0.5], [0, 1.9, 0], 44, 42);
// 14 night fog: track along the wild story, the stamp and the nodding crowd
const S14 = (f: number) => { const z = lerp(-1.4, 1.6, glide((f - 1745) / 135)); return { pos: [5.0, 1.6, z], look: [0, 1.45, z], fov: 48 } as Shot; };
// 15 the print shop: the real writer at his desk
const S15 = (f: number) => dolly(Of(0.7, 1.7, -2.6), Of(0.0, 1.6, 2.0), pushK(f, 1880, 0.0024), { fov: 46 });
// 16 night: the crowd still waiting, the moon behind them; slow pull up
const S16 = (f: number) => crane(f, 2010, 105, [4.6, 1.3, 0.1], [-2.0, 1.9, 0.05], [6.4, 1.5, 0.1], [-1.2, 2.45, 0.05], 46, 46);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }, { f: 160, dur: 5, s: S1b }],
  2: [{ f: 200, s: S2 }, { f: 324, dur: 4, s: S2b }],
  3: [{ f: 345, s: S3 }],
  4: [{ f: 460, s: S4 }],
  5: [{ f: 545, s: S5 }],
  6: [{ f: 680, s: S6 }],
  7: [{ f: 728, s: S7 }],
  8: [{ f: 905, s: S8 }],
  9: [{ f: 1040, s: S9 }],
  10: [{ f: 1170, s: S10 }],
  11: [{ f: 1290, s: S11 }, { f: 1390, dur: 1, s: S11b }],
  12: [{ f: 1460, s: S12 }],
  13: [{ f: 1630, s: S13 }],
  14: [{ f: 1745, s: S14 }],
  15: [{ f: 1880, s: S15 }],
  16: [{ f: 2010, s: S16 }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_BAT, 1.0], [T_BELIEVED, 0.7], [T_FAST, 1.0], [T_REPORT, 0.6], [T_KEPT, 0.8], [T_BATWINGS, 0.9], [T_LOVED, 0.7], [T_OFFICE2, 0.8], [T_TWIST, 1.0], [T_RIDIC, 1.0], [T_FAMOUS, 1.1], [T_NOT, 0.9]];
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
  { f: 0, cInf: 2 }, { f: 120, dur: 30, cInf: 10 }, { f: 200, cInf: 8 }, { f: 324, cInf: 14 }, { f: 345, cInf: 10 }, { f: 460, cInf: 4 },
  { f: 545, cInf: 6 }, { f: 680, cInf: 12 }, { f: 728, cInf: 5 }, { f: 905, cInf: 8 }, { f: 1040, cInf: 8 }, { f: 1170, cInf: 6 },
  { f: 1290, cInf: 10 }, { f: 1390, dur: 40, cInf: 3 }, { f: 1460, cInf: 10 }, { f: 1630, cInf: 8 }, { f: 1745, cInf: 8 }, { f: 1880, cInf: 12 }, { f: 2010, cInf: 2 },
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
