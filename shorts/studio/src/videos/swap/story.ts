// "Dagen H" (Sweden, 3 September 1967): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/swap/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 1800; // 60.0 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The town street (origin): a Stockholm street along x, shop fronts at z = +-STREET_W, two lanes (z = -LANE and
// +LANE). Cars driving toward +x keep LEFT in the -z lane before the switch and RIGHT in the +z lane after it (and the
// other way round for -x). Cameras mostly look along +z (+x is screen LEFT). The country road (ROAD: a road along +z
// through pine woods, the Norwegian border at z = BORDER_Z) and the polling hall (HALL) are far away.
export const STREET_W = 6.0;
export const LANE = 1.9;
export const ROAD: V3 = [0, 0, -600];
export const HALL: V3 = [300, 0, 300];
export const BORDER_Z = 40;
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
/** street spots for the different town shots, so each one looks like a new place */
export const X_SIGNS = 22, X_BUS = 40, X_H = -22, X_DAWN = 58, X_TWIST = -36, X_LATER = 70;

// ---------------- key times (s, from the captions) ----------------
export const T_1967 = 0.04, T_SWITCHED = 2.08, T_OVERNIGHT = 3.87;
export const T_SWEDEN = 5.28, T_LEFT = 6.23, T_NEIGH = 7.45, T_RIGHT = 8.39, T_CARS = 9.64, T_WHEEL = 10.24, T_LEFT2 = 11.18;
export const T_ASKED = 12.96, T_PEOPLE = 13.4, T_83 = 14.22, T_NO = 15.13, T_DIDIT = 16.95, T_ANYWAY = 17.26;
export const T_SWAPPED = 18.34, T_350 = 19.01, T_SIGNS = 20.6, T_BOUGHT = 20.79, T_1000 = 21.95, T_BUSES = 22.48, T_DOORS = 23.01, T_OTHER = 23.59;
export const T_BIG = 25.13, T_H = 25.32, T_EVERYTHING = 26.04;
export const T_SEPT = 27.39, T_450 = 28.22, T_MORNING = 29.23, T_EVERY = 29.56, T_STOPPED = 30.71;
export const T_DRIVERS = 31.58, T_ROLLED = 32.45, T_SIDE = 33.42, T_WAITED = 34.54, T_FIVE = 35.33, T_DROVE = 36.32, T_RIGHT2 = 37.16;
export const T_EXPECTED = 38.38, T_CHAOS = 38.94, T_TWIST = 40.03, T_ACCIDENTS = 40.52, T_DOWN = 41.34;
export const T_HOW = 42.27, T_SCARIER = 42.82, T_SAFER = 43.52;
export const T_CALLED = 45.27, T_RISK = 45.63, T_DANGEROUS = 47.88, T_SLOW = 48.84, T_ATTENTION = 49.75, T_SAFE = 51.49, T_RELAX = 51.95;
export const T_TWO = 53.72, T_SWEDES = 54.31, T_AGAIN = 55.04, T_CRASHES = 56.27, T_BACK = 57.07;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "road" | "hall" | "town";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 145, light: "day", set: "town" }, // in 1967 a whole country switched sides. Overnight.
  { id: 2, a: 145, b: 212, light: "day", set: "road" }, // Sweden drove on the left
  { id: 3, a: 212, b: 266, light: "day", set: "road" }, // its neighbours drove on the right (the border)
  { id: 4, a: 266, b: 366, light: "day", set: "road" }, // steering wheel on the left too
  { id: 5, a: 366, b: 482, light: "lamp", set: "hall" }, // the vote: 83 % said no
  { id: 6, a: 482, b: 540, light: "lamp", set: "hall" }, // the government did it anyway
  { id: 7, a: 540, b: 626, light: "day", set: "town" }, // 350,000 road signs
  { id: 8, a: 626, b: 722, light: "day", set: "town" }, // a thousand new buses, doors on the other side
  { id: 9, a: 722, b: 814, light: "day", set: "town" }, // a big letter H on everything
  { id: 10, a: 814, b: 940, light: "golden", set: "town", sunAz: 140, sunEl: 26 }, // 3 Sept, 4:50: every car stopped
  { id: 11, a: 940, b: 1058, light: "golden", set: "town", sunAz: 140, sunEl: 26 }, // rolled to the other side, waited
  { id: 12, a: 1058, b: 1132, light: "golden", set: "town", sunAz: 140, sunEl: 28 }, // 5:00: off on the right
  { id: 13, a: 1132, b: 1258, light: "day", set: "town" }, // expected chaos... accidents went down
  { id: 14, a: 1258, b: 1342, light: "night", set: "town" }, // how could a scarier road be safer?
  { id: 15, a: 1342, b: 1572, light: "night", set: "town" }, // risk compensation
  { id: 16, a: 1572, b: TOTAL, light: "day", set: "town" }, // two years later: the crashes came back
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 8, 3: 6, 4: 6, 5: 8, 6: 6, 7: 8, 8: 6, 9: 6, 10: 8, 11: 6, 12: 6, 13: 8, 14: 8, 15: 6, 16: 8 };
export const WHIP: number[] = [145, 212, 266, 366, 482, 540, 626, 722, 814, 940, 1058, 1132, 1258, 1342, 1572];
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- traffic ----------------
/** a car on the street: x along the street, lane z, heading +1 (toward +x) or -1 */
export type CarPos = { x: number; z: number; dir: 1 | -1 };
const wrap = (v: number, a: number, b: number) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a));
/** flowing traffic around x0: n cars per direction, keeping left (k = 0) or right (k = 1), speed in m/s */
export const flow = (t: number, x0: number, n: number, k: number, speed = 6, span = 44): CarPos[] => {
  const out: CarPos[] = [];
  for (let i = 0; i < n; i++) for (const dir of [1, -1] as const) {
    const x = x0 + wrap(dir * speed * t + (i + (dir > 0 ? 0.2 : 0.65)) * (span / n), -span / 2, span / 2);
    const z = (k === 0 ? -dir : dir) * LANE;
    out.push({ x, z, dir });
  }
  return out;
};
/** the switch at dawn (shots 10-12): cars parked in a row on the LEFT (stopped at 4:50), roll across at T_ROLLED,
 *  wait, and drive off on the RIGHT at T_DROVE */
export const switchCars = (t: number, x0: number): CarPos[] => {
  const out: CarPos[] = [];
  const roll = smooth((t - T_ROLLED) / 1.6), go = Math.max(0, t - T_DROVE);
  const app = Math.min(3, Math.max(0, T_STOPPED - t)); // still rolling in (decelerating) before the stop
  for (let i = 0; i < 4; i++) for (const dir of [1, -1] as const) {
    const base = x0 + dir * (-2.6 - 6.0 * i);
    const x = base + dir * (-0.7 * app * app + 0.6 * roll + 1.6 * go * go / (1 + 0.3 * go));
    const zl = -dir * LANE, zr = dir * LANE;
    out.push({ x, z: lerp(zl, zr, roll), dir });
  }
  return out;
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
const Rd = (x: number, y: number, z: number) => h(ROAD, x, y, z);
const Ha = (x: number, y: number, z: number) => h(HALL, x, y, z);
/** the car the camera follows on the country road (shot 2): drives +z on the LEFT (x = +LANE) */
export const roadCarZ = (t: number) => 4 + 7.5 * (t - 4.83);
/** the slow truck and the car stuck behind it (shot 4) */
export const truckZ = (t: number) => 18 + 3.2 * (t - 8.87);

// 1 high over the street: traffic on the left, crane down to street level
const S1 = (f: number) => crane(f, 0, 145, [1.5, 11.5, -16], [0, 0.5, 3], [0.6, 2.6, -8.5], [0, 1.3, 2], 52, 48);
// 2 the country road: track alongside the Swedish car keeping left
const S2 = (f: number) => { const z = roadCarZ(f / FPS); return { pos: Rd(-5.6, 1.6, z - 2.6), look: Rd(LANE, 0.9, z + 2.2), fov: 48 } as Shot; };
// 3 rise over the border: Swedish lane on the left, Norway beyond drives on the right
const S3 = (f: number) => crane(f, 212, 54, Rd(-2.5, 3.2, BORDER_Z - 13), Rd(0, 0.8, BORDER_Z + 4), Rd(-3.5, 6.0, BORDER_Z - 15), Rd(0, 0.5, BORDER_Z + 6), 50, 54);
// 4 macro: the left-hand-drive car behind the truck, the driver next to the verge cannot see past
const S4 = (f: number) => { const z = truckZ(f / FPS); return dolly(Rd(7.2, 2.0, z - 13.5), Rd(LANE - 0.3, 1.3, z - 4.5), pushK(f, 266, 0.003), { fov: 48 }); };
// 5 the polling hall: push past the queue to the result board
const S5 = (f: number) => dolly(Ha(0.6, 1.8, -3.4), Ha(0.4, 2.0, 4.6), pushK(f, 366, 0.003), { fov: 50 });
// 6 the government desk: low push, the stamp
const S6 = (f: number) => dolly(Ha(-3.6, 1.5, -0.6), Ha(-4.5, 1.6, 4.6), pushK(f, 482, 0.004), { fov: 48 });
// 7 the sign crew: side track along the pavement
const S7 = (f: number) => { const x = X_SIGNS + lerp(1.2, -1.2, glide((f - 540) / 86)); return { pos: [x, 1.7, -12.5], look: [x - 0.3, 1.6, 0.0], fov: 40 } as Shot; };
// 8 the buses: low angle, the old bus then the new one with doors on the other side
const S8 = (f: number) => crane(f, 626, 96, [X_BUS + 7.0, 1.0, -10.5], [X_BUS + 1.0, 1.8, 0.0], [X_BUS + 2.0, 1.6, -11.0], [X_BUS - 1.0, 1.9, 0.0], 50, 48);
// 9 H on everything: orbit-ish swing across the street
const S9 = (f: number) => { const a = lerp(0.35, -0.35, glide((f - 722) / 92)); return { pos: [X_H + 9 * Math.sin(a), 2.2, -10.5], look: [X_H, 3.0, 5], fov: 54 } as Shot; };
// 10 dawn: high over the street, the clock, every car stopped (push down)
const S10 = (f: number) => crane(f, 814, 126, [X_DAWN + 1.0, 8.5, -11], [X_DAWN, 0.6, 2], [X_DAWN + 0.6, 4.6, -9.6], [X_DAWN, 0.9, 1.5], 54, 50);
// 11 dawn: low side view along the row of cars as they cross over
const S11 = (f: number) => crane(f, 940, 118, [X_DAWN - 1.0, 1.3, -8.0], [X_DAWN - 6, 0.9, 0.2], [X_DAWN + 0.2, 1.5, -8.6], [X_DAWN - 5, 1.0, 0.4], 50, 48);
// 12 five o'clock: wide, they drive off on the right
const S12 = (f: number) => crane(f, 1058, 74, [X_DAWN + 0.4, 2.2, -7.4], [X_DAWN - 2, 0.9, 1.0], [X_DAWN + 1.0, 3.4, -9.0], [X_DAWN - 1, 0.9, 1.0], 52, 56);
// 13 chaos expected / accidents down: push toward the chart board
const S13 = (f: number) => dolly([X_TWIST + 0.8, 1.8, -9.0], [X_TWIST, 2.2, 0.0], pushK(f, 1132, 0.003), { fov: 52 });
// 14 night fog: push to the lone car under the amber lamp
const S14 = (f: number) => crane(f, 1258, 84, [0.6, 1.7, -10.0], [0, 1.2, 0], [0.4, 1.5, -6.2], [0, 1.3, 0], 44, 42);
/** the lone car of the explanation: creeps (scared), then relaxes and speeds off */
export const nightCarX = (t: number) => { const t0 = 44.73, tr = T_RELAX + 0.25; return t < tr ? 1.8 - 0.42 * (t - t0) : 1.8 - 0.42 * (tr - t0) - 3.2 * (t - tr) ** 2; };
// 15 night fog: track beside the creeping car with the floating labels (the camera lags when it speeds off)
const S15 = (f: number) => { const x = Math.max(nightCarX(f / FPS), -3.2) - 0.2; return { pos: [x, 1.7, -6.6], look: [x, 1.6, 0.6], fov: 48 } as Shot; };
// 16 two years later: crane up and out over the busy street, the crash at the end
const S16 = (f: number) => crane(f, 1572, 228, [X_LATER + 1.2, 1.6, -6.4], [X_LATER, 1.2, 1.0], [X_LATER + 0.4, 4.2, -10.5], [X_LATER - 0.6, 0.9, 1.5], 50, 54);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 145, s: S2 }], 3: [{ f: 212, s: S3 }], 4: [{ f: 266, s: S4 }], 5: [{ f: 366, s: S5 }],
  6: [{ f: 482, s: S6 }], 7: [{ f: 540, s: S7 }], 8: [{ f: 626, s: S8 }], 9: [{ f: 722, s: S9 }], 10: [{ f: 814, s: S10 }],
  11: [{ f: 940, s: S11 }], 12: [{ f: 1058, s: S12 }], 13: [{ f: 1132, s: S13 }], 14: [{ f: 1258, s: S14 }], 15: [{ f: 1342, s: S15 }],
  16: [{ f: 1572, s: S16 }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_OVERNIGHT, 1.0], [T_RIGHT, 0.8], [T_LEFT2, 0.8], [T_NO, 1.0], [T_ANYWAY, 1.0], [T_350, 0.7], [T_H, 0.9], [T_STOPPED, 1.0], [T_DROVE, 0.9], [T_TWIST, 0.9], [T_DOWN, 0.9], [T_RISK, 0.8], [T_RELAX, 0.7], [T_CRASHES + 0.2, 1.2]];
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
  { f: 0, cInf: 5 }, { f: 145, cInf: 8 }, { f: 212, cInf: 5 }, { f: 266, cInf: 10 }, { f: 366, cInf: 10 }, { f: 482, cInf: 12 },
  { f: 540, cInf: 8 }, { f: 626, cInf: 8 }, { f: 722, cInf: 6 }, { f: 814, cInf: 5 }, { f: 940, cInf: 8 }, { f: 1058, cInf: 6 },
  { f: 1132, cInf: 8 }, { f: 1258, cInf: 8 }, { f: 1342, cInf: 8 }, { f: 1572, cInf: 5 },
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
