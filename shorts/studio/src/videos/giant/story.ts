// "The Cardiff Giant": timeline, places, cameras and lens, timed to the plain Adam voice (shorts/giant/voice/segments.json).
export const FPS = 30;
export const TOTAL = 1850; // 61.7 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// FARM = Newell's farm, Cardiff NY: the well pit at the origin (x -2.1..2.1, z -1..1, 1.1 m deep), the giant lies in it along
// x (head at +x), the barn at (-13, 0, 12), the house at (15, 0, 16), the lane along z -8; later a striped tent over the pit
// (door on the -z side). SHOP = the Chicago stone shed (the block on a bench at the origin). MUSEUM = the New York hall (the
// copy on a stage at z 3). COURT = the courtroom (bench at z 4.5, witness box at (2.6, 0, 2.4)). STREET = Broadway at night
// (facades along z 9, the museum door at x 0). MODERN = today's museum shed (the giant in its pit at the origin).
export const FARM: V3 = [600, 0, 0];
export const SHOP: V3 = [300, 0, 300];
export const MUSEUM: V3 = [-300, 0, -300];
export const COURT: V3 = [300, 0, -300];
export const STREET: V3 = [-600, 0, 0];
export const MODERN: V3 = [0, 0, 600];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Fm = (x: number, y: number, z: number) => h(FARM, x, y, z);
export const Sh = (x: number, y: number, z: number) => h(SHOP, x, y, z);
export const Mu = (x: number, y: number, z: number) => h(MUSEUM, x, y, z);
export const Ct = (x: number, y: number, z: number) => h(COURT, x, y, z);
export const St = (x: number, y: number, z: number) => h(STREET, x, y, z);
export const Md = (x: number, y: number, z: number) => h(MODERN, x, y, z);
export const PIT = 1.1;

// ---------------- word times (voice/captions.json) ----------------
export const T_DIG = 1.03, T_FARM = 3.27, T_HIT = 3.67, T_STONE = 4.17, T_FOOT = 4.42, T_TEN = 6.13, T_MAN = 7.05;
export const T_PEOPLE = 8.25, T_PETR = 9.39, T_GIANT = 9.89, T_BIBLE = 11.38, T_THOUS = 11.73, T_CAME = 12.76;
export const T_FARMER = 14.18, T_CHARGED = 14.52, T_FIFTY = 14.87, T_LOOK = 15.62, T_BUT = 16.4, T_FAKE = 17.22;
export const T_CIGAR = 17.95, T_HULL = 19.43, T_CARVED = 20.04, T_GYPSUM = 21.22, T_BURIED = 22.1, T_COUSIN = 23.07, T_EARLIER = 24.04;
export const T_TOTAL = 25.06, T_TWO = 25.62, T_DOLLARS = 27.05, T_SCI = 27.89, T_AFAKE = 28.78, T_CROWDS = 29.79, T_COMING = 30.27;
export const T_BARNUM = 31.63, T_OFFERED = 32.0, T_FIFTYK = 32.54, T_FORIT = 33.66, T_NO = 34.73, T_COPY = 36.8, T_THEIRS = 37.91;
export const T_FAKE2 = 38.5, T_FOF = 39.7, T_DREW = 40.53, T_BIGGER = 41.1, T_SUED = 42.77, T_JUDGE = 43.61, T_FINE = 44.43;
export const T_COURT = 45.56, T_SWEAR = 46.46, T_REAL = 46.91, T_HOW = 47.85, T_FOOL = 48.71, T_WELL = 50.32, T_BAND = 51.28;
export const T_EFFECT = 51.78, T_BIGGERC = 52.75, T_BELIEVE = 54.27, T_CONF = 55.65, T_TODAY = 56.9, T_BOTH = 57.3;
export const T_MUSEUMS = 58.46, T_PAY = 59.79, T_THEM = 60.37;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "farm" | "shop" | "museum" | "court" | "street" | "modern";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; tent?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 108, light: "day", set: "farm", sunAz: 140, sunEl: 40 }, // hook: from the pit floor up at two diggers, dirt flying
  { id: 2, a: 108, b: 150, light: "day", set: "farm", sunAz: 120, sunEl: 40 }, // macro: the shovel clangs on stone toes
  { id: 3, a: 150, b: 240, light: "day", set: "farm", sunAz: 130, sunEl: 40 }, // crane up: a ten-foot stone man in the pit
  { id: 4, a: 240, b: 345, light: "day", set: "farm", sunAz: 160, sunEl: 35 }, // low close: the preacher and the Bible giant
  { id: 5, a: 345, b: 425, light: "day", set: "farm", sunAz: 120, sunEl: 38, tent: true }, // wide crane: the tent, the queue
  { id: 6, a: 425, b: 482, light: "day", set: "farm", sunAz: 110, sunEl: 40, tent: true }, // macro: fifty cents into the tin
  { id: 7, a: 482, b: 532, light: "lamp", set: "farm", sunAz: 120, sunEl: 40, tent: true }, // low key: push on the stone face
  { id: 8, a: 532, b: 660, light: "lamp", set: "shop", sunAz: 120, sunEl: 40 }, // the Chicago shed: Hull and the carvers
  { id: 9, a: 660, b: 760, light: "night", set: "farm", sunAz: 160, sunEl: 30 }, // night: lowering the giant into the pit
  { id: 10, a: 760, b: 830, light: "night", set: "farm", sunAz: 160, sunEl: 30 }, // macro: the ledger, $2,600
  { id: 11, a: 830, b: 930, light: "day", set: "farm", sunAz: 120, sunEl: 40, tent: true }, // over the professor's shoulder
  { id: 12, a: 930, b: 1020, light: "day", set: "farm", sunAz: 200, sunEl: 30, tent: true }, // low hero: Barnum and his money
  { id: 13, a: 1020, b: 1065, light: "day", set: "farm", sunAz: 100, sunEl: 38, tent: true }, // close: the owner says no
  { id: 14, a: 1065, b: 1180, light: "lamp", set: "museum", sunAz: 120, sunEl: 40 }, // Barnum unveils his copy
  { id: 15, a: 1180, b: 1265, light: "golden", set: "street", sunAz: 220, sunEl: 14 }, // high crane: a huge crowd on Broadway
  { id: 16, a: 1265, b: 1330, light: "day", set: "court", sunAz: 120, sunEl: 40 }, // wide: the courtroom
  { id: 17, a: 1330, b: 1380, light: "day", set: "court", sunAz: 120, sunEl: 40 }, // low close: the judge's gavel
  { id: 18, a: 1380, b: 1428, light: "day", set: "court", sunAz: 120, sunEl: 40 }, // the giant in the witness box
  { id: 19, a: 1428, b: 1525, light: "night", set: "street", sunAz: 160, sunEl: 30 }, // night: Hull under a lamp, the queue
  { id: 20, a: 1525, b: 1650, light: "night", set: "street", sunAz: 160, sunEl: 30 }, // the bandwagon rolls, everyone jumps on
  { id: 21, a: 1650, b: 1715, light: "night", set: "street", sunAz: 160, sunEl: 30 }, // close: Hull and the HOAX headline
  { id: 22, a: 1715, b: TOTAL, light: "day", set: "modern", sunAz: 130, sunEl: 45 }, // today: phones flash at the giant
];
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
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

/** the giant's height while it is lowered into the pit (shot 9): from the wagon bed to the pit floor */
export const lowerY = (t: number) => lerp(0.9, -PIT + 0.27, smooth((t - 23.0) / 2.0));
/** the bandwagon's x along Broadway (shot 20) */
export const wagonX = (t: number) => 14 - 3.0 * (t - 50.8);

// 1 hook: low in the pit, looking up past the diggers at the sky; slow rise
const S1 = (f: number) => crane(f, 0, 108, Fm(0.02, -0.85, -0.95), Fm(0.02, 0.9, 1.5), Fm(0.05, -0.6, -0.95), Fm(0.02, 1.0, 1.4), 72, 68, 0.04);
// 2 macro on the stone toes as the shovel bites
const S2 = (f: number) => dolly(Fm(-1.05, -0.62, -0.7), Fm(-1.6, -0.95, 0.05), pushK(f, 108, 0.005), { fov: 50, roll: -0.03 });
// 3 crane up and back: the whole stone man in the pit, the diggers jump back
const S3 = (f: number) => crane(f, 150, 90, Fm(-0.4, 2.8, -3.5), Fm(-0.3, -0.35, 0.3), Fm(0.15, 4.7, -4.4), Fm(0.05, -0.2, 0.5), 52, 52);
// 4 low close on the preacher with his Bible
const S4 = (f: number) => dolly(Fm(-4.3, 1.0, -4.9), Fm(-2.3, 1.62, -1.95), pushK(f, 240, 0.0016), { fov: 48, roll: 0.03 });
// 5 wide crane over the farm: the tent, the queue, buggies on the lane
const S5 = (f: number) => crane(f, 345, 80, Fm(-15, 11, -20), Fm(-1, 0.5, 0), Fm(-9, 4.5, -13), Fm(0, 1.2, -2), 54, 48);
// 6 macro: a coin drops into the tin at the tent door
const S6 = (f: number) => dolly(Fm(-1.8, 1.3, -5.4), Fm(-1.05, 1.25, -3.4), pushK(f, 425, 0.003), { fov: 46, roll: 0.02 });
// 7 low key inside the tent: push on the stone face
const S7 = (f: number) => dolly(Fm(2.4, 1.1, -1.3), Fm(1.4, -0.7, 0.0), pushK(f, 482, 0.006), { fov: 44, roll: -0.04 });
// 8 the shed: across the bench past a carver, Hull points
const S8 = (f: number) => crane(f, 532, 128, Sh(-1.2, 1.8, -4.4), Sh(0.7, 1.1, 0), Sh(-0.7, 1.6, -3.9), Sh(0.75, 1.15, 0), 50, 47, 0.02);
// 9 night: low and wide on the tripod, the giant comes down
const S9 = (f: number) => crane(f, 660, 100, Fm(-4.8, 0.7, -5.4), Fm(0, 1.0, 0.2), Fm(-4.0, 0.9, -4.8), Fm(-0.1, 0.6, 0.2), 52, 50, 0.03);
// 10 macro on the ledger by the lantern
const S10 = (f: number) => dolly(Fm(2.6, 1.55, -3.4), Fm(3.02, 0.9, -2.75), pushK(f, 760, 0.0015), { fov: 45, roll: -0.02 });
// 11 over the professor's shoulder at the queue streaming into the tent
const S11 = (f: number) => dolly(Fm(-3.2, 1.6, -9.4), Fm(-1.32, 1.45, -4.4), pushK(f, 830, 0.0008), { fov: 46, roll: 0.02 });
// 12 low hero: Barnum strides up the lane with his money
const S12 = (f: number) => { const u = glide((f - 930) / 90); return { pos: Fm(-3.6 + 1.0 * u, 0.35, -9.6 + 1.2 * u), look: Fm(-1.4, 1.9, -5.4), fov: 52, roll: -0.05 } as Shot; };
// 13 close on the owner: arms crossed, no
const S13 = (f: number) => dolly(Fm(1.35, 1.65, -7.1), Fm(0.62, 1.5, -4.6), pushK(f, 1020, 0.004), { fov: 42, roll: 0.02 });
// 14 the museum hall: past the curtain to the stage, Barnum pulls the cloth
const S14 = (f: number) => crane(f, 1065, 115, Mu(-3.0, 3.1, -5.4), Mu(-0.4, 1.7, 2.8), Mu(-2.2, 2.9, -4.0), Mu(-0.5, 1.65, 2.9), 56, 55, -0.02);
// 15 high crane over Broadway: the crowd at the museum door
const S15 = (f: number) => crane(f, 1180, 85, St(0, 13, -10), St(0, 0, 6), St(-6, 8, -6), St(0, 0.8, 6), 56, 50);
// 16 wide on the courtroom from the back
const S16 = (f: number) => crane(f, 1265, 65, Ct(-2.0, 2.9, -5.6), Ct(-0.3, 1.5, 3.4), Ct(-1.5, 2.7, -4.5), Ct(-0.2, 1.6, 3.6), 44, 40);
// 17 low close on the judge and his gavel
const S17 = (f: number) => dolly(Ct(-0.7, 1.95, 2.5), Ct(0, 2.35, 5.0), pushK(f, 1330, 0.004), { fov: 46, roll: 0.04 });
// 18 the giant stands in the witness box, its hand on the Bible
const S18 = (f: number) => dolly(Ct(1.2, 1.9, -1.4), Ct(2.7, 2.2, 2.6), pushK(f, 1380, 0.003), { fov: 48, roll: -0.02 });
// 19 night: Hull under the gas lamp, the queue behind him
const S19 = (f: number) => dolly(St(-3.2, 1.6, -2.4), St(-1.6, 1.6, 1.6), pushK(f, 1428, 0.003), { fov: 46, roll: 0.02 });
// 20 the bandwagon: tracking with it, then a high crane as the crowd piles on
const S20 = (f: number) => run([{ f: 1525, s: (g) => { const x = wagonX(g / FPS); return { pos: St(x + 3.4, 1.0, -3.2), look: St(x - 0.4, 1.9, 3.0), fov: 54, roll: 0.03 }; } },
  { f: 1585, dur: 40, s: (g) => { const x = wagonX(g / FPS); return { pos: St(x + 2.0, 9.5, -7.0), look: St(x - 1.0, 0.6, 3.0), fov: 54 }; } }], f);
// 21 close on Hull and the newspaper
const S21 = (f: number) => dolly(St(4.6, 1.6, -1.4), St(2.76, 1.5, 1.2), pushK(f, 1650, 0.0015), { fov: 44, roll: -0.03 });
// 22 today: wide on the museum shed, then close on the giant's face as the phones flash
const S22 = (f: number) => run([{ f: 1715, s: (g) => crane(g, 1715, 85, Md(-2.6, 4.6, -4.6), Md(-0.12, 0.1, 0.9), Md(-1.2, 4.1, -3.9), Md(-0.2, 0.0, 0.8), 58, 56) },
  { f: 1800, dur: 30, s: (g) => dolly(Md(0.15, 1.15, -1.0), Md(1.25, -0.5, 0.12), pushK(g, 1800, 0.006), { fov: 46, roll: 0.03 }) }], f);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_HIT + 0.45, 0.9], [T_FOOT, 0.5], [T_MAN, 0.4], [T_FAKE, 0.5], [T_GYPSUM, 0.3], [T_NO, 0.4], [T_COPY, 0.4], [T_SUED, 0.4], [T_FINE + 0.1, 0.7], [T_REAL, 0.3], [T_BAND, 0.4], [T_CONF, 0.3]];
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
  { f: 0, cInf: 3 }, { f: 108, cInf: 7 }, { f: 150, cInf: 2 }, { f: 240, cInf: 6 }, { f: 345, cInf: 1 }, { f: 425, cInf: 7 },
  { f: 482, cInf: 6 }, { f: 532, cInf: 4 }, { f: 660, cInf: 3 }, { f: 760, cInf: 7 }, { f: 830, cInf: 4 }, { f: 930, cInf: 3 },
  { f: 1020, cInf: 6 }, { f: 1065, cInf: 4 }, { f: 1180, cInf: 1 }, { f: 1265, cInf: 2 }, { f: 1330, cInf: 5 }, { f: 1380, cInf: 4 },
  { f: 1428, cInf: 5 }, { f: 1525, cInf: 3 }, { f: 1650, cInf: 6 }, { f: 1715, cInf: 3 },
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
