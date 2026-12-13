// "Mike the Headless Chicken" (1945): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/mike/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2130; // 71.0 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The town street (origin): brick fronts along x at z = +-STREET_W (Fruita's main street for the festival, and the foggy
// street of the explanation). The Olsen farm (FARM), the farmhouse kitchen (HOUSE), the Utah lab (LAB), the night
// sideshow (TENT) and the Phoenix motel (MOTEL) are far away. Cameras mostly look along +z.
export const STREET_W = 6.0;
export const FARM: V3 = [0, 0, -600];
export const HOUSE: V3 = [300, 0, 300];
export const LAB: V3 = [300, 0, -300];
export const TENT: V3 = [-300, 0, 300];
export const MOTEL: V3 = [-300, 0, -300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const BLOCK: V3 = h(FARM, 0, 0, 2.0); // the chopping block
export const LLOYD_AT: V3 = h(FARM, 0.62, 0, 2.5);
export const STAGE_Y = 0.6; // the sideshow stage top

// ---------------- key times (s, from the captions) ----------------
export const T_FARMER = 1.07, T_CHOP = 1.83, T_HEAD = 2.97, T_CHICKEN = 4.06, T_WALK = 4.84, T_LLOYD = 6.12, T_FRUITA = 6.87, T_DINNER = 8.76;
export const T_SWUNG = 10.05, T_AXE = 10.49, T_MISSED = 11.82, T_JUGULAR = 12.38, T_BRAIN = 14.34, T_CLOT = 15.72, T_STOPPED = 16.34;
export const T_MORNING = 18.36, T_THERE = 19.57, T_PECK = 20.87, T_CROW = 21.43, T_NOHEAD = 21.99, T_NAMED = 22.86, T_MIKE = 23.42;
export const T_FED = 24.23, T_MILK = 24.85, T_DROPPER = 26.04, T_CORN = 28.14, T_THROAT = 28.97, T_CLEARED = 29.81, T_SYRINGE = 31.15;
export const T_SCIENTISTS = 32.01, T_UTAH = 32.39, T_MAGS = 34.03, T_PHOTO = 34.66, T_SIDESHOW = 36.31, T_TOUR = 37.83, T_CROWDS = 38.21;
export const T_LIVED = 40.24, T_EIGHTEEN = 40.81, T_NOHEAD2 = 42.0, T_NIGHT = 42.93, T_1947 = 43.6, T_PHOENIX = 44.92, T_MOTEL = 45.31;
export const T_CHOKING = 46.31, T_SYRINGE2 = 47.65, T_LEFT = 48.68, T_BEHIND = 49.02, T_SURVIVED = 50.56, T_AXE2 = 51.22, T_BEATEN = 51.95;
export const T_SYRINGE3 = 53.04, T_HOW = 54.07, T_CALLED = 56.23, T_MORBID = 56.56, T_CURIOSITY = 56.9, T_LOOK = 58.67, T_AWAY = 58.86;
export const T_IMPOSSIBLE = 60.45, T_GROSS = 62.94, T_TODAY = 63.79, T_HOMETOWN = 64.3, T_FESTIVAL = 65.13, T_YEAR = 66.43, T_LOST = 67.87;
export const T_HEAD3 = 68.22, T_KEPT = 69.07, T_JOB = 69.52;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "farm" | "house" | "lab" | "tent" | "motel" | "town";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; moon?: V3; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 160, light: "day", set: "farm" }, // a farmer chopped off a chicken's head... it kept walking
  { id: 2, a: 160, b: 288, light: "day", set: "farm" }, // Lloyd Olsen of Fruita, Colorado wanted chicken for dinner
  { id: 3, a: 288, b: 336, light: "day", set: "farm" }, // so he swung the axe
  { id: 4, a: 336, b: 525, light: "day", set: "farm" }, // missed the jugular, left the brain stem, a blood clot
  { id: 5, a: 525, b: 675, light: "golden", set: "farm", sunAz: 150, sunEl: 20 }, // next morning: trying to peck, crow
  { id: 6, a: 675, b: 725, light: "golden", set: "farm", sunAz: 150, sunEl: 20 }, // Lloyd named him Mike
  { id: 7, a: 725, b: 955, light: "lamp", set: "house" }, // eyedropper, corn, syringe
  { id: 8, a: 955, b: 1068, light: "day", set: "lab" }, // scientists in Utah, magazines
  { id: 9, a: 1068, b: 1200, light: "night", set: "tent" }, // the sideshow tour, crowds lined up
  { id: 10, a: 1200, b: 1280, light: "night", set: "tent" }, // eighteen months, without a head
  { id: 11, a: 1280, b: 1460, light: "night", set: "motel" }, // a Phoenix motel, choking, the syringe left behind
  { id: 12, a: 1460, b: 1615, light: "night", set: "tent" }, // survived an axe, beaten by a missing syringe
  { id: 13, a: 1615, b: 1670, light: "night", set: "town" }, // so how does this keep happening?
  { id: 14, a: 1670, b: 1905, light: "night", set: "town" }, // morbid curiosity
  { id: 15, a: 1905, b: TOTAL, light: "day", set: "town" }, // the festival: lost his head, kept his job
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 6, 3: 4, 4: 6, 5: 8, 6: 4, 7: 6, 8: 6, 9: 6, 10: 6, 11: 6, 12: 6, 13: 8, 14: 6, 15: 8 };
export const WHIP: number[] = [160, 288, 336, 525, 675, 725, 955, 1068, 1200, 1280, 1460, 1615, 1670, 1905];
export const FLASH_AT = 315;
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
const Fa = (x: number, y: number, z: number) => h(FARM, x, y, z);
const Ho = (x: number, y: number, z: number) => h(HOUSE, x, y, z);
const La = (x: number, y: number, z: number) => h(LAB, x, y, z);
const Te = (x: number, y: number, z: number) => h(TENT, x, y, z);
const Mo = (x: number, y: number, z: number) => h(MOTEL, x, y, z);
/** the headless chicken's walk in shot 1: still by the block, then off to the right (+x is screen LEFT looking +z,
 *  so he walks toward -x) */
export const mike1X = (t: number) => (t < 3.3 ? 0.0 : -0.45 * (t - 3.3));

// 1 the farmyard: low on the chopping block, then pan off with the walking chicken
const S1 = (f: number) => { const mx = mike1X(f / FPS), u = glide((f - 20) / 120); return { pos: Fa(0.75 + 0.8 * mx, lerp(1.05, 0.8, u), -1.5), look: Fa(lerp(0.35, 0.0, u) + mx, lerp(0.85, 0.45, u), 2.0), fov: 46 } as Shot; };
// 2 wide on the farm, push toward Lloyd and the farmhouse
const S2 = (f: number) => dolly(Fa(2.6, 1.9, -5.4), Fa(0.4, 1.4, 2.6), pushK(f, 160, 0.004), { fov: 50 });
// 3 hero low angle up at the swing
const S3 = (f: number) => dolly(Fa(-0.6, 0.35, -0.9), Fa(0.8, 1.7, 2.4), pushK(f, 288, 0.012), { fov: 56, roll: -0.05 });
// 4 macro on the standing chicken: slow orbit
export const MIKE4: V3 = [-0.95, 0, 1.4];
const S4 = (f: number) => { const a = lerp(-0.25, 0.5, glide((f - 336) / 189)); return { pos: Fa(MIKE4[0] + 1.9 * Math.sin(a), 0.75, MIKE4[2] - 1.9 * Math.cos(a)), look: Fa(MIKE4[0], 0.62, MIKE4[2]), fov: 46 } as Shot; };
// 5 sunrise: side track along the fence with the pecking chicken
const S5 = (f: number) => { const x = lerp(-0.2, -2.0, glide((f - 525) / 150)); return { pos: Fa(x + 0.6, 0.85, 0.6), look: Fa(x, 0.55, 3.8), fov: 46 } as Shot; };
// 6 snap in on Lloyd and Mike
const S6 = (f: number) => dolly(Fa(-1.3, 1.3, -0.6), Fa(-1.5, 0.95, 3.4), pushK(f, 675, 0.01), { fov: 44 });
// 7 the kitchen table: side track
const S7 = (f: number) => { const x = lerp(1.6, -0.8, glide((f - 725) / 230)); return { pos: Ho(x, 1.55, -0.6), look: Ho(x * 0.2, 1.05, 2.7), fov: 44 } as Shot; };
// 8 the Utah lab: orbit around the table
const S8 = (f: number) => { const a = lerp(0.4, -0.35, glide((f - 955) / 113)); return { pos: La(3.8 * Math.sin(a), 2.0, 2.9 - 3.8 * Math.cos(a)), look: La(0, 1.45, 3.0), fov: 50 } as Shot; };
// 9 the sideshow at night: crane up along the queue to the banner
const S9 = (f: number) => crane(f, 1068, 132, Te(5.0, 1.2, -2.4), Te(1.0, 1.3, 2.0), Te(3.2, 2.4, -4.4), Te(0.0, 2.6, 3.0), 50, 52);
// 10 the stage: push in on Mike under the spotlight
const S10 = (f: number) => dolly(Te(0.6, 1.4, -1.8), Te(0.0, 1.25, 2.5), pushK(f, 1200, 0.004), { fov: 42 });
// 11 the Phoenix motel at night: slow push past the neon sign to the lit window
const S11 = (f: number) => crane(f, 1280, 180, Mo(-4.2, 1.6, -3.4), Mo(-3.6, 3.6, 4.0), Mo(1.8, 1.8, -0.8), Mo(0.8, 1.7, 5.8), 52, 50);
// 12 the empty stage: push in on the forgotten syringe
const S12 = (f: number) => dolly(Te(-0.9, 1.7, 0.2), Te(0.0, 0.8, 2.0), pushK(f, 1460, 0.002), { fov: 46 });
// 13 night fog: push to the figure under the amber lamp
const S13 = (f: number) => crane(f, 1615, 55, [12, 1.9, -0.6], [0, 1.8, 0], [5.6, 1.75, -0.5], [0, 1.9, 0], 44, 42);
// 14 night fog: track along the leaning crowd
const S14 = (f: number) => { const z = lerp(-1.6, 1.8, glide((f - 1670) / 235)); return { pos: [5.0, 1.6, z], look: [0, 1.45, z], fov: 48 } as Shot; };
// 15 the festival on main street: crane up from the statue to the banner
const S15 = (f: number) => crane(f, 1905, 225, [4.6, 1.0, -1.2], [-1.0, 1.2, 0.6], [6.4, 2.6, -2.4], [-1.0, 3.6, 1.0], 50, 54);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 160, s: S2 }], 3: [{ f: 288, s: S3 }], 4: [{ f: 336, s: S4 }], 5: [{ f: 525, s: S5 }],
  6: [{ f: 675, s: S6 }], 7: [{ f: 725, s: S7 }], 8: [{ f: 955, s: S8 }], 9: [{ f: 1068, s: S9 }], 10: [{ f: 1200, s: S10 }],
  11: [{ f: 1280, s: S11 }], 12: [{ f: 1460, s: S12 }], 13: [{ f: 1615, s: S13 }], 14: [{ f: 1670, s: S14 }], 15: [{ f: 1905, s: S15 }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_HEAD, 1.0], [T_WALK, 0.6], [T_AXE, 1.2], [T_NOHEAD, 0.9], [T_MIKE, 0.8], [T_SYRINGE, 0.6], [T_PHOTO, 0.7], [T_EIGHTEEN, 0.9], [T_CHOKING, 1.0], [T_BEHIND, 0.8], [T_SYRINGE3, 1.0], [T_CURIOSITY, 0.9], [T_GROSS, 1.0], [T_JOB, 0.9]];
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
  { f: 0, cInf: 10 }, { f: 160, cInf: 6 }, { f: 288, cInf: 8 }, { f: 336, cInf: 16 }, { f: 525, cInf: 12 }, { f: 675, cInf: 10 },
  { f: 725, cInf: 12 }, { f: 955, cInf: 9 }, { f: 1068, cInf: 5 }, { f: 1200, cInf: 10 }, { f: 1280, cInf: 4 }, { f: 1460, cInf: 12 },
  { f: 1615, cInf: 8 }, { f: 1670, cInf: 8 }, { f: 1905, cInf: 4 },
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
