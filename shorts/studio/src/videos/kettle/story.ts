// "The Kettle War" (1784): timeline, places, cameras and lens, timed to the Adam voice (shorts/kettle/voice/captions.json).
export const FPS = 30;
export const TOTAL = 2000; // 66.7 s (voice 65.6 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// RIVER = the Scheldt, flowing along +x: Antwerp's quay and houses at x -165..-95 on the south bank (z < -14), polders, dikes
// and windmills, the Dutch fort at x 58..84 on the south bank, the boom across the river at x 66, the open sea beyond x 95.
// Water at y WY. FIELD = a meadow on the north bank (the armies, the night camps). PALACE = Joseph's hall in Vienna (the map
// table at the origin, the back wall at z 6). HALL = the treaty room at Fontainebleau (the long table along x at z 0).
export const RIVER: V3 = [0, 0, 0];
export const FIELD: V3 = [20, 0, 80];
export const PALACE: V3 = [600, 0, 0];
export const HALL: V3 = [-600, 0, 0];
export const WY = -0.3;
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Rv = (x: number, y: number, z: number) => h(RIVER, x, y, z);
export const Fd = (x: number, y: number, z: number) => h(FIELD, x, y, z);
export const Pa = (x: number, y: number, z: number) => h(PALACE, x, y, z);
export const Ha = (x: number, y: number, z: number) => h(HALL, x, y, z);

// ---------------- word times (voice/captions.json) ----------------
export const T_WAR = 1.91, T_DUTCH = 2.56, T_SHOT = 4.08, T_SOUP = 5.7, T_SCHELDT = 7.42, T_ANTWERP = 8.19, T_SEA = 9.13;
export const T_MOUTH = 11.58, T_1648 = 12.18, T_CLOSED = 13.76, T_SHIPS = 14.65, T_JOSEPH = 16.84, T_OPEN = 19.24;
export const T_SHIP = 20.85, T_FLAG = 22.47, T_DARING = 22.67, T_STOP = 23.61, T_WARSHIP = 25.21, T_FIRED = 25.83, T_ONE = 26.43;
export const T_BALL = 27.63, T_SMASHED = 28.13, T_KETTLE = 29.63, T_SURR = 31.25, T_FURIOUS = 32.94, T_DECLARED = 33.67;
export const T_SOLDIERS = 35.03, T_NORTH = 35.4, T_ARMY = 37.05, T_FRANCE = 38.61, T_CALM = 39.41, T_TWIST = 41.84;
export const T_NEVER = 42.89, T_BATTLE = 43.88, T_1785 = 44.7, T_SIGNED = 45.54, T_TREATY = 46.31, T_RCLOSED = 48.02;
export const T_PAID = 49.33, T_DROP = 50.23, T_HOW = 51.28, T_NOBODY = 52.32, T_SAVING = 54.61, T_FACE = 55.06;
export const T_EACH = 55.68, T_WIN = 58.01, T_MONEY = 59.59, T_SHUT = 61.35, T_CASUALTY = 62.96, T_SOUP2 = 64.92;
/** the hook ball and the real ball: fired / hit times */
export const HOOK_FIRE = 4.02, HOOK_HIT = 5.64, FIRE = 26.5, HIT = 29.56;

// ---------------- the ships ----------------
// Le Louis (the emperor's brig): 16 m, bow +x, stops at x 34 when the warship fires. Local frame: bow +z, deck y 1.4 above
// the waterline, local +x = port. The soup kettle sits on deck at local (-0.6, 1.4, -4.5) (starboard, world +z side).
export const LOUIS_Z = 2;
export const louisX = (id: number, t: number) => (id === 2 ? 34 : t < 24.2 ? 34 - 2.4 * (24.2 - t) : 34 - 0.6 * Math.exp(-(t - 24.2) * 1.5) + 0.6);
/** a point on Le Louis (local -> world) */
export const LL = (id: number, t: number, lx: number, ly: number, lz: number): V3 => [louisX(id, t) + lz, WY + ly, LOUIS_Z - lx];
export const KETTLE_L: V3 = [-0.6, 1.4, -4.5];
export const kettleAt = (id: number, t: number) => LL(id, t, ...KETTLE_L);
// the Dolfijn (the Dutch warship): 22 m, broadside to the west, bow +z, at (56, -3); her starboard guns point -x
export const DOLF: V3 = [56, WY, -4];
export const GUNPORT: V3 = [56 - 3.05, WY + 1.25, -4 + 1.6];
/** the cannonball: from the gunport to the kettle, a shallow arc, fired at t0 and arriving at t1 */
export const ballAt = (id: number, t: number, t0: number, t1: number): V3 => {
  const k = kettleAt(id, t1), u = clamp01((t - t0) / (t1 - t0));
  const p = lerp3(GUNPORT, [k[0] + 0.05, k[1] + 0.75, k[2]], u);
  return [p[0], p[1] + 1.6 * Math.sin(Math.PI * u), p[2]];
};
export const louisSail = (t: number) => (t < 24.2 ? 1 : Math.max(0.35, 1 - (t - 24.2) * 0.4));

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "river" | "field" | "palace" | "hall";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 62, light: "day", set: "palace", sunAz: 130, sunEl: 40 }, // low hero: Joseph slams the map
  { id: 2, a: 62, b: 198, light: "day", set: "river", sunAz: 120, sunEl: 38 }, // hook: the gun fires, chase the ball, the soup
  { id: 3, a: 198, b: 288, light: "day", set: "river", sunAz: 150, sunEl: 40 }, // aerial: Antwerp, down the river to the sea
  { id: 4, a: 288, b: 446, light: "day", set: "river", sunAz: 120, sunEl: 40 }, // the mouth: the fort, the boom, CLOSED
  { id: 5, a: 446, b: 525, light: "day", set: "palace", sunAz: 140, sunEl: 40 }, // wide: the hall, Joseph at the window
  { id: 6, a: 525, b: 600, light: "day", set: "palace", sunAz: 120, sunEl: 40 }, // close: the map, the toy ship pushed out
  { id: 7, a: 600, b: 740, light: "day", set: "river", sunAz: 130, sunEl: 36 }, // tracking: Le Louis sails, crane up to the flag
  { id: 8, a: 740, b: 815, light: "day", set: "river", sunAz: 110, sunEl: 38 }, // low: the warship, the gun fires
  { id: 9, a: 815, b: 910, light: "day", set: "river", sunAz: 150, sunEl: 38 }, // deck: the cook, the ball, the kettle
  { id: 10, a: 910, b: 965, light: "day", set: "river", sunAz: 170, sunEl: 40 }, // low up the mast: the white flag
  { id: 11, a: 965, b: 1045, light: "lamp", set: "palace", sunAz: 120, sunEl: 40 }, // low key: Joseph furious, declares war
  { id: 12, a: 1045, b: 1092, light: "day", set: "field", sunAz: 130, sunEl: 38 }, // tracking low: soldiers march north
  { id: 13, a: 1092, b: 1150, light: "day", set: "river", sunAz: 110, sunEl: 40 }, // high: the Dutch army out of the fort
  { id: 14, a: 1150, b: 1235, light: "day", set: "field", sunAz: 140, sunEl: 40 }, // wide: France walks between the armies
  { id: 15, a: 1235, b: 1330, light: "golden", set: "field", sunAz: 200, sunEl: 10 }, // golden: no battle, a nest in the cannon
  { id: 16, a: 1330, b: 1415, light: "day", set: "hall", sunAz: 120, sunEl: 40 }, // the treaty room: the quill signs
  { id: 17, a: 1415, b: 1460, light: "day", set: "river", sunAz: 120, sunEl: 40 }, // high: the boom stays shut, ships stuck
  { id: 18, a: 1460, b: 1530, light: "day", set: "hall", sunAz: 120, sunEl: 40 }, // the chest slides to the emperor's man
  { id: 19, a: 1530, b: 1605, light: "night", set: "field", sunAz: 160, sunEl: 30 }, // night: camps by the fires, bored
  { id: 20, a: 1605, b: 1680, light: "lamp", set: "palace", sunAz: 120, sunEl: 40 }, // candle: Joseph fixes his face in a mirror
  { id: 21, a: 1680, b: 1770, light: "golden", set: "hall", sunAz: 160, sunEl: 14 }, // high: the envoys walk off, both winning
  { id: 22, a: 1770, b: 1830, light: "lamp", set: "palace", sunAz: 120, sunEl: 40 }, // Joseph and his chest of gold
  { id: 23, a: 1830, b: 1870, light: "golden", set: "river", sunAz: 200, sunEl: 12 }, // close: the guard locks the boom
  { id: 24, a: 1870, b: TOTAL, light: "golden", set: "river", sunAz: 200, sunEl: 9 }, // finale: the dented kettle at sunset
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
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// 1 low hero on Joseph behind the map table; he slams it on "war"
const S1 = (f: number) => dolly(Pa(-0.7, 1.05, -1.75), Pa(0, 1.44, 1.3), pushK(f, 0, 0.004), { fov: 50, roll: 0.04 });
// 2 hook: over the Dutch gun at the hull side, the gun fires, chase the ball across the water into the soup
const chase = (f: number): Shot => { const t = T(f), b = ballAt(2, t, HOOK_FIRE, HOOK_HIT), d = [b[0] - GUNPORT[0], 0, b[2] - GUNPORT[2]], n = Math.hypot(d[0], d[2]) || 1;
  return { pos: [b[0] - (d[0] / n) * 3.4 + 0.2, b[1] + 0.55, b[2] - (d[2] / n) * 3.4 + 1.1], look: add(b, [-(4 * d[0]) / n, -0.25, -(4 * d[2]) / n]), fov: 48, roll: -0.03 }; };
const S2 = (f: number) => run([
  { f: 62, s: (g) => dolly([GUNPORT[0] - 0.9, GUNPORT[1] + 0.55, GUNPORT[2] + 1.0], add(kettleAt(2, 5), [0, 1.0, -0.5]), pushK(g, 62, 0.0015), { fov: 46, roll: 0.02 }) },
  { f: Math.round(HOOK_FIRE * FPS) + 3, dur: 9, s: chase },
  { f: Math.round(HOOK_HIT * FPS) - 10, dur: 14, s: (g) => ({ pos: add(kettleAt(2, T(g)), [4.2, 1.45, 1.3]), look: add(kettleAt(2, T(g)), [-0.3, 0.55, -0.15]), fov: 44, roll: 0.03 }) }], f);
// 3 aerial: high over Antwerp's spire, then glide down the river toward the sea
const S3 = (f: number) => crane(f, 198, 90, Rv(-168, 34, 40), Rv(-120, 6, -14), Rv(-60, 22, 34), Rv(40, 0, 0), 50, 56);
// 4 the mouth: low over the water toward the boom, push in to the CLOSED board; the fort and the Dutch guard
const S4 = (f: number) => run([
  { f: 288, s: (g) => crane(g, 288, 100, Rv(30, 3.2, 10), Rv(66, 2.2, -2), Rv(52, 1.7, 5.5), Rv(66, 1.4, 0), 52, 46, 0.02) },
  { f: 388, dur: 40, s: () => ({ pos: Rv(59.4, 1.5, 2.6), look: Rv(66, 1.35, 0.5), fov: 42, roll: 0.02 }) }], f);
// 5 wide on the hall from the doors: crane down to Joseph at the window
const S5 = (f: number) => crane(f, 446, 79, Pa(-4.6, 4.6, -7.6), Pa(1.5, 2.2, 3.5), Pa(-2.4, 2.1, -4.2), Pa(2.6, 1.7, 3.6), 54, 46);
// 6 close: high over the map, Joseph's hand pushes the toy ship along the river and out
const S6 = (f: number) => crane(f, 525, 75, Pa(-0.2, 2.6, -2.7), Pa(0.35, 1.15, 0.5), Pa(-0.4, 2.45, -2.6), Pa(-0.3, 1.15, 0.5), 54, 52, -0.03);
// 7 tracking alongside Le Louis on the water, then craning up to the flag at the stern and her captain
const S7 = (f: number) => { const t = T(f), x = louisX(7, t);
  const a: Shot = { pos: [x + 3.5, 0.7, LOUIS_Z + 13.5], look: [x - 1.0, 3.2, LOUIS_Z], fov: 54, roll: 0.02 };
  const b: Shot = { pos: [x - 4.0, 2.7, LOUIS_Z + 3.7], look: [x - 6.4, 2.75, LOUIS_Z - 0.2], fov: 44, roll: -0.03 };
  const u = glide((f - 660) / 40); return { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(54, 46, u), roll: lerp(0.02, -0.03, u) } as Shot; };
// 8 low on the water by the warship's bow: she swings in, the gun fires on "one shot"
const S8 = (f: number) => run([
  { f: 740, s: (g) => crane(g, 740, 50, Rv(44, 0.4, 9), Rv(56, 3.5, -4), Rv(46.5, 0.5, 4.2), Rv(53.5, 2.1, -2.2), 50, 44, 0.04) },
  { f: 790, dur: 10, s: () => ({ pos: Rv(47.6, 0.9, 2.2), look: Rv(52.8, 1.0, -2.3), fov: 42, roll: 0.05 }) }], f);
// 9 on deck, low behind the cook's shoulder: the ball grows out of the smoke, then the kettle bursts
const S9 = (f: number) => { const k = kettleAt(9, 28); return run([
  { f: 815, s: (g) => dolly(add(k, [4.4, 1.55, 1.5]), add(k, [-0.5, 0.75, -0.3]), pushK(g, 815, 0.003), { fov: 44, roll: -0.03 }) },
  { f: Math.round(HIT * FPS) - 14, dur: 12, s: () => ({ pos: add(k, [4.2, 1.5, 1.3]), look: add(k, [-0.4, 0.75, -0.45]), fov: 44, roll: 0.03 }) }], f); };
// 10 low on the deck, looking up the mainmast: the white flag goes up
const S10 = (f: number) => { const st = LL(10, 31, 0, 1.4 + 3.0, -8.9); return crane(f, 910, 55, LL(10, 31, -1.7, 1.4 + 0.7, -3.4), add(st, [0.6, -1.5, 0]), LL(10, 31, -1.6, 1.4 + 0.55, -3.9), add(st, [0, -0.35, 0]), 50, 46, 0.05); };
// 11 low key: close on Joseph by candlelight, a push as he signs and points
const S11 = (f: number) => run([
  { f: 965, s: (g) => dolly(Pa(-0.6, 1.95, -0.75), Pa(0.1, 1.62, 1.45), pushK(g, 965, 0.003), { fov: 44, roll: -0.04 }) },
  { f: 1010, dur: 16, s: () => ({ pos: Pa(-1.2, 1.6, -1.9), look: Pa(-0.1, 1.6, 1.3), fov: 46, roll: 0.03 }) }], f);
// 12 tracking low with the marching column (they march +x)
export const marchX = (t: number) => -10 + 1.5 * (t - 34.8);
const S12 = (f: number) => { const x = marchX(T(f)); return { pos: Fd(x + 3.4, 0.8, -6.0), look: Fd(x - 0.4, 1.45, 0.2), fov: 50, roll: 0.04 } as Shot; };
// 13 high over the fort: the Dutch army pours out of the gate (gate on the fort's west side at x 58)
const S13 = (f: number) => crane(f, 1092, 58, Rv(46, 15, -12), Rv(60, 0, -29), Rv(48, 9.5, -16), Rv(59, 0.6, -29.5), 50, 46);
// 14 wide between the armies: France walks in from the left
const S14 = (f: number) => crane(f, 1150, 85, Fd(-15, 3.4, 0.6), Fd(4, 1.0, 0), Fd(-2.4, 1.8, 0.3), Fd(3.2, 1.35, 0), 52, 44);
// 15 golden: low past a cannon with a bird's nest to the bored lines
const S15 = (f: number) => dolly(Fd(-4.2, 0.55, -7.6), Fd(-2.6, 1.0, -4.4), pushK(f, 1235, 0.0035), { fov: 46, roll: -0.03 });
// 16 the treaty room: wide from the end, then down to the quill
const S16 = (f: number) => run([
  { f: 1330, s: (g) => crane(g, 1330, 40, Ha(-5.8, 3.6, -6.0), Ha(0, 1.2, 0.5), Ha(-3.2, 2.6, -3.4), Ha(0.3, 1.0, 0.2), 54, 48) },
  { f: 1368, dur: 18, s: () => ({ pos: Ha(0.15, 1.75, -1.05), look: Ha(0.45, 0.85, 0.0), fov: 42, roll: 0.02 }) }], f);
// 17 high over the boom: the river stays shut, the ships wait in a row
const S17 = (f: number) => crane(f, 1415, 45, Rv(48, 27, 25), Rv(63, 0, 0), Rv(50, 23, 19), Rv(63, 0, 0.5), 50, 48);
// 18 the table from the Dutch side: the chest slides across to the emperor's envoy
const S18 = (f: number) => dolly(Ha(-0.4, 2.1, -5.2), Ha(0.12, 1.2, 0.8), pushK(f, 1460, 0.0015), { fov: 50, roll: -0.03 });
// 19 night over the camps: the campfires on the meadow, crane down to the soldiers by the fire
const S19 = (f: number) => crane(f, 1530, 75, Fd(-6, 6.5, -16), Fd(0, 0.5, 0), Fd(-3.4, 1.6, -8.2), Fd(-1.4, 0.9, -3.6), 52, 46);
// 20 by candle: over Joseph's shoulder into the hand mirror
const S20 = (f: number) => dolly(Pa(3.2, 1.9, 2.6), Pa(4.42, 1.3, 4.72), pushK(f, 1605, 0.002), { fov: 48, roll: 0.03 });
// 21 high golden: the two envoys walk off to opposite doors
const S21 = (f: number) => crane(f, 1680, 90, Ha(-6.3, 2.7, 2.7), Ha(1.0, 1.1, 1.8), Ha(-6.1, 2.0, 2.6), Ha(0, 1.3, 2.1), 50, 48);
// 22 low on Joseph at his chest of gold
const S22 = (f: number) => dolly(Pa(-2.2, 0.9, -1.0), Pa(-3.6, 1.5, 1.4), pushK(f, 1770, 0.004), { fov: 48, roll: -0.04 });
// 23 close on the boom's padlock and the Dutch guard
const S23 = (f: number) => dolly(Rv(62.6, 1.4, 3.6), Rv(65.8, 1.4, 3.55), pushK(f, 1830, 0.003), { fov: 46, roll: 0.03 });
// 24 finale: macro on the dented kettle at sunset, a slow push; the cook behind it, cap in hand
const S24 = (f: number) => { const k = kettleAt(24, 63); return run([
  { f: 1870, s: (g) => dolly(add(k, [4.2, 1.5, 1.3]), add(k, [-0.6, 0.8, -0.5]), pushK(g, 1870, 0.0015), { fov: 44, roll: 0.02 }) },
  { f: 1945, dur: 50, s: () => ({ pos: add(k, [3.3, 1.2, 1.1]), look: add(k, [-0.5, 0.72, -0.4]), fov: 42, roll: 0.0 }) }], f); };

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23, S24].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_WAR - 0.05, 0.8], [HOOK_FIRE, 0.5], [HOOK_HIT, 1.0], [T_CLOSED, 0.3], [T_OPEN, 0.4], [FIRE, 0.7], [HIT, 1.0], [T_SURR, 0.3],
  [T_DECLARED + 0.3, 0.6], [T_TWIST, 0.3], [T_SIGNED + 0.4, 0.3], [T_PAID + 0.4, 0.4], [T_MONEY, 0.3], [T_SHUT, 0.6]];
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
  { f: 0, cInf: 6 }, { f: 62, cInf: 2 }, { f: 198, cInf: 0.5 }, { f: 288, cInf: 2 }, { f: 446, cInf: 3 }, { f: 525, cInf: 3 },
  { f: 600, cInf: 2 }, { f: 740, cInf: 3 }, { f: 815, cInf: 4 }, { f: 910, cInf: 3 }, { f: 965, cInf: 6 }, { f: 1045, cInf: 4 },
  { f: 1092, cInf: 1 }, { f: 1150, cInf: 2 }, { f: 1235, cInf: 5 }, { f: 1330, cInf: 3 }, { f: 1368, dur: 14, cInf: 7 }, { f: 1415, cInf: 1 },
  { f: 1460, cInf: 5 }, { f: 1530, cInf: 3 }, { f: 1605, cInf: 4 }, { f: 1680, cInf: 1 }, { f: 1770, cInf: 6 }, { f: 1830, cInf: 6 }, { f: 1870, cInf: 5 },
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
