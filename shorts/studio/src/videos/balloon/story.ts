// "Balloonfest" (Cleveland, 27 September 1986): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/balloon/voice/captions.json, voice 60.4 s).
export const FPS = 30;
export const TOTAL = 1860; // 62 s (voice 60.4 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// CITY = downtown Cleveland, north = +z. Public Square is the open plaza x -45..45, z -45..45 (y 0). The Terminal
// Tower stands on the square's southwest corner (TOWER, front face at z -50). The balloon net (a city-block-sized
// frame) fills the square's southwest quadrant (NET box). The Soldiers' and Sailors' Monument column stands in the
// southeast quadrant. North of downtown: the lakeshore highway along x at z 150..166, the lakefront airport's runway
// on the landfill (z 180..230, along x), then Lake Erie (water y WY, z > 236) with a fishing pier at x 140.
// FAIR = a California fairground a year earlier (flashback). FARM = a horse farm out in the country.
// OFFICE = a lawyer's office (desk at the origin, window wall at z 4, certificate wall at x -4).
export const CITY: V3 = [0, 0, 0];
export const FAIR: V3 = [3000, 0, 0];
export const FARM: V3 = [-3000, 0, 0];
export const OFFICE: V3 = [0, 0, -3000];
export const WY = -0.6;
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Ci = (x: number, y: number, z: number) => h(CITY, x, y, z);
export const Fa = (x: number, y: number, z: number) => h(FAIR, x, y, z);
export const Fm = (x: number, y: number, z: number) => h(FARM, x, y, z);
export const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
/** the Terminal Tower: footprint centre, shaft half-width, total height to the spire tip */
export const TOWER = { x: -40, z: -64, half: 11, H: 132 };
/** the balloon net: a box frame x0..x1, z0..z1, height NET.h (the balloons fill it) */
export const NET = { x0: -40, x1: -8, z0: -42, z1: -12, h: 9 };
export const MONUMENT: V3 = [24, 0, -24];
export const HWY_Z = 158; // centre line of the lakeshore highway
export const RUNWAY_Z = 205;
export const SHORE_Z = 236;
export const PIER_X = 140;

// ---------------- word times (voice/captions.json) ----------------
export const T_CLEVE = 0.52, T_LETGO = 1.11, T_MILLION = 3.21, T_THEN = 4.54, T_SKY = 4.93, T_THREW = 5.13, T_BACK = 5.52;
export const T_FUND = 6.62, T_UNITED = 7.58, T_GOAL = 8.91, T_WORLD = 9.43, T_RECORD = 9.61;
export const T_HIRED = 10.93, T_MAN = 11.39, T_HELD = 12.13, T_YEAR = 12.99, T_LAUNCH = 14.2, T_MILL2 = 14.94, T_DISNEY = 15.69;
export const T_NIGHT = 17.16, T_VOL = 19.13, T_STUD = 20.02, T_FILLED = 20.38, T_HELIUM = 21.79, T_PACKED = 22.53, T_NET = 23.89, T_SQUARE = 24.31;
export const T_SEPT = 25.4, T_STORM = 27.02, T_ROLL = 27.68, T_LETGO2 = 28.72, T_EARLY = 29.16;
export const T_MAGIC = 31.17, T_RAINBOW = 31.88, T_SWALLOW = 32.62, T_TOWER = 33.79;
export const T_COLD = 35.07, T_HIT = 35.49, T_RAIN = 36.44, T_DRAG = 36.65, T_DOWN = 37.79;
export const T_BURIED = 38.78, T_HWY = 39.63, T_AIRPORT = 41.02, T_RUNWAY = 41.7, T_COUNTRY = 43.02, T_HORSES = 43.56, T_PANIC = 43.9;
export const T_ERIE = 45.39, T_COAST = 46.31, T_SEARCH = 46.91, T_MISSING = 47.66, T_FISH = 48.02, T_WATER = 48.95, T_FLOAT = 50.41;
export const T_BOTH = 51.57, T_DEAD = 52.72, T_LAWSUIT = 53.51, T_FOLLOW = 53.84;
export const T_RECORD2 = 55.51, T_STANDS = 56.81, T_GUINNESS = 57.53, T_TRACK = 58.41, T_ANYMORE = 59.44;
/** the two releases: the hook (shot 1, a flash-forward) and the real release in the story (shot 9 pulls the rope) */
export const REL_HOOK = T_LETGO + 0.05, REL_DAY = T_LETGO2 + 0.05;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "city" | "fair" | "farm" | "office";
/** storm 0..1 darkens the day: grey sky, flat cool light, low cloud, rain at > 0.5 */
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 136, light: "day", set: "city", sunAz: 140, sunEl: 40, storm: 0.15 }, // hook: the net lets go, a balloon geyser
  { id: 2, a: 136, b: 186, light: "day", set: "city", sunAz: 120, sunEl: 30, storm: 0.85 }, // the sky throws them back: a man looks up
  { id: 3, a: 186, b: 312, light: "day", set: "city", sunAz: 130, sunEl: 42 }, // the organizer by the record sign on the stage
  { id: 4, a: 312, b: 388, light: "day", set: "city", sunAz: 150, sunEl: 40 }, // low hero: the balloon man arrives
  { id: 5, a: 388, b: 498, light: "golden", set: "fair", sunAz: 200, sunEl: 10 }, // flashback: a million balloons at a fair
  { id: 6, a: 498, b: 610, light: "night", set: "city", sunAz: 120, sunEl: 40 }, // high: volunteers at work all night
  { id: 7, a: 610, b: 748, light: "night", set: "city", sunAz: 120, sunEl: 40 }, // close: a student fills, ties, tosses; crane to the net
  { id: 8, a: 748, b: 850, light: "day", set: "city", sunAz: 30, sunEl: 20, storm: 0.6 }, // wide: storm clouds over the lake
  { id: 9, a: 850, b: 900, light: "day", set: "city", sunAz: 120, sunEl: 34, storm: 0.3 }, // close: the rope is pulled
  { id: 10, a: 900, b: 1030, light: "day", set: "city", sunAz: 150, sunEl: 36, storm: 0.25 }, // spectacle: the rainbow wall and the tower
  { id: 11, a: 1030, b: 1150, light: "day", set: "city", sunAz: 120, sunEl: 30, storm: 1 }, // storm: balloons dragged down on the city
  { id: 12, a: 1150, b: 1206, light: "day", set: "city", sunAz: 110, sunEl: 30, storm: 0.9 }, // the highway buried, cars stopped
  { id: 13, a: 1206, b: 1266, light: "day", set: "city", sunAz: 130, sunEl: 30, storm: 0.9 }, // the runway shut
  { id: 14, a: 1266, b: 1340, light: "day", set: "farm", sunAz: 120, sunEl: 30, storm: 0.8 }, // the horses panic
  { id: 15, a: 1340, b: 1440, light: "day", set: "city", sunAz: 120, sunEl: 26, storm: 0.95 }, // aerial: the Coast Guard boat in a sea of balloons
  { id: 16, a: 1440, b: 1540, light: "day", set: "city", sunAz: 140, sunEl: 26, storm: 0.95 }, // over the shoulder: binoculars, balloons everywhere
  { id: 17, a: 1540, b: 1594, light: "golden", set: "city", sunAz: 190, sunEl: 5, storm: 0.4 }, // dusk: the empty pier
  { id: 18, a: 1594, b: 1640, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // the lawsuits pile up
  { id: 19, a: 1640, b: 1720, light: "day", set: "office", sunAz: 120, sunEl: 40 }, // the record certificate on the wall
  { id: 20, a: 1720, b: TOTAL, light: "golden", set: "city", sunAz: 15, sunEl: 8 }, // one balloon drifts up past the tower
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
const NETC: V3 = [(NET.x0 + NET.x1) / 2, NET.h / 2, (NET.z0 + NET.z1) / 2];

// 1 hook: low in the square, the bulging net in front, the tower behind; it lets go and the camera tilts up the geyser
const S1 = (f: number) => run([
  { f: 0, s: (g) => dolly(Ci(0, 2.3, 16), Ci(-26, 6, -30), pushK(g, 0, 0.003), { fov: 52, roll: 0.03 }) },
  { f: Math.round(REL_HOOK * FPS) + 2, dur: 70, s: () => ({ pos: Ci(0.5, 1.4, 15), look: Ci(-26, 46, -42), fov: 58, roll: -0.04 }) }], f);
// 2 the sky throws them back: low close on a man in the street, balloons tumbling around him, push in on his face
export const MAN2: V3 = [12, 0, 52];
const S2 = (f: number) => dolly(Ci(MAN2[0] - 1.4, 0.95, MAN2[2] + 2.6), Ci(MAN2[0] + 0.1, 1.75, MAN2[2]), pushK(f, 136, 0.006), { fov: 50, roll: 0.05 });
// 3 the organizer on the stage beside the record sign: a two-shot that glides along the stage
export const STAGE: V3 = [10, 0, -6]; // stage centre (deck 1.2 m), facing +z
const S3 = (f: number) => run([
  { f: 186, s: (g) => dolly(Ci(STAGE[0] + 1.6, 2.4, STAGE[2] + 18), Ci(STAGE[0] + 0.9, 3.6, STAGE[2] - 3), pushK(g, 186, 0.003), { fov: 50, roll: -0.02 }) },
  { f: 236, dur: 40, s: () => ({ pos: Ci(STAGE[0] - 0.2, 2.5, STAGE[2] + 6.6), look: Ci(STAGE[0], 3.2, STAGE[2] - 2.6), fov: 50, roll: 0.015 }) }], f);
// 4 low hero: the balloon man strides in (moving -z toward the stage), camera low ahead of him tracking back
export const pro = (t: number): V3 => Ci(4, 0, lerp(16, 9.5, smooth((t - 10.3) / 2.2)));
const S4 = (f: number) => { const p = pro(T(f)); return { pos: [p[0] - 1.1, 0.45, p[2] - 2.9] as V3, look: [p[0] + 0.2, 1.75, p[2]] as V3, fov: 50, roll: 0.05 } as Shot; };
// 5 flashback: golden at the fair; a balloon release behind the Ferris wheel, crane up with it
const S5 = (f: number) => crane(f, 388, 110, Fa(-14, 1.6, 26), Fa(4, 7, -10), Fa(-10, 3.2, 21), Fa(4, 22, -14), 54, 54, 0.02);
// 6 night, high over the square: rows of volunteers at helium tanks under work lights, the net half full
const S6 = (f: number) => crane(f, 498, 112, Ci(6, 26, 16), Ci(-22, 1, -24), Ci(0, 19, 8), Ci(-22, 2, -26), 50, 48);
// 7 close: a student at a helium tank fills a balloon, ties it, tosses it; the camera cranes up to reveal the full net
export const STUD: V3 = [-9.5, 0.12, -7.5]; // the student, facing the net (-z), the tank to her left
const S7 = (f: number) => run([
  { f: 610, s: (g) => dolly(Ci(STUD[0] + 0.5, 1.55, STUD[2] + 2.5), Ci(STUD[0] - 0.25, 1.5, STUD[2]), pushK(g, 610, 0.003), { fov: 44, roll: 0.02 }) },
  { f: 690, dur: 52, s: (g) => crane(g, 690, 58, Ci(STUD[0] + 0.5, 1.55, STUD[2] + 2.5), Ci(STUD[0] - 0.25, 1.5, STUD[2]), Ci(STUD[0] + 6, 12, STUD[2] + 10), Ci(NETC[0], 3, NETC[2]), 44, 52, -0.02) }], f);
// 8 on the lakefront grass: a volunteer clings to a bunch of balloons in the wind, the storm rolling in over the lake
export const LOOKOUT: V3 = [-24, 0, 224];
const S8 = (f: number) => crane(f, 748, 102, Ci(LOOKOUT[0] + 2.2, 1.0, LOOKOUT[2] - 5.6), Ci(LOOKOUT[0] - 0.3, 2.3, LOOKOUT[2]), Ci(LOOKOUT[0] + 1.0, 1.25, LOOKOUT[2] - 3.7), Ci(LOOKOUT[0] - 0.3, 1.6, LOOKOUT[2]), 54, 50, 0.03);
// 9 close: a worker's hands on the release rope; he yanks it on "let go"
export const ROPE: V3 = [NET.x1 + 3.4, 0, NET.z1 + 2.6];
const S9 = (f: number) => dolly(Ci(ROPE[0] + 2.7, 1.5, ROPE[2] - 2.7), Ci(ROPE[0] - 0.8, 1.62, ROPE[2] + 0.6), pushK(f, 850, 0.003), { fov: 46, roll: -0.04 });
// 10 spectacle: low in the square looking up, the rainbow column rises and engulfs the tower; crane up with it
const S10 = (f: number) => crane(f, 900, 130, Ci(10, 1.4, 22), Ci(-24, 14, -40), Ci(4, 7, 8), Ci(-38, 70, -60), 60, 56, 0.03);
// 11 storm over the city: high wide over the rooftops, balloons sinking in the rain onto the streets
const S11 = (f: number) => crane(f, 1030, 120, Ci(70, 38, 70), Ci(0, 8, 0), Ci(56, 30, 58), Ci(0, 4, 4), 56, 52, -0.03);
// 12 the highway: low on the shoulder, cars stopped in a carpet of balloons; a driver out of his car
export const DRIVER: V3 = [-6, 0, HWY_Z - 1.5];
const S12 = (f: number) => dolly(Ci(DRIVER[0] + 5.5, 1.1, DRIVER[2] + 6.5), Ci(DRIVER[0] - 1, 1.2, DRIVER[2] - 0.8), pushK(f, 1150, 0.004), { fov: 50, roll: 0.03 });
// 13 the runway: a ground worker crosses his arms at the barrier, balloons over the tarmac, the tower behind
export const WORKER: V3 = [20, 0, RUNWAY_Z - 18];
const S13 = (f: number) => crane(f, 1206, 60, Ci(WORKER[0] + 2.6, 1.0, WORKER[2] - 5.5), Ci(WORKER[0] - 1, 2.2, WORKER[2] + 10), Ci(WORKER[0] + 1.8, 1.6, WORKER[2] - 4.0), Ci(WORKER[0] - 0.4, 1.8, WORKER[2] + 4), 52, 46, -0.03);
// 14 the farm: across the paddock fence, two horses rear as balloons drop into the field
const S14 = (f: number) => crane(f, 1266, 74, Fm(-6, 2.6, 16), Fm(0.4, 1.3, -0.6), Fm(-3.8, 2.3, 12.2), Fm(0.4, 1.4, -0.6), 48, 42, 0.03);
// 15 aerial over the lake: the Coast Guard boat crawls through a sea of balloons, its searchlight sweeping
export const BOAT: V3 = [-20, WY, 420];
export const boatAt = (t: number): V3 => [BOAT[0] + 1.6 * (t - 44.5), WY, BOAT[2]];
const S15 = (f: number) => { const b = boatAt(T(f)); return crane(f, 1340, 100, [b[0] - 30, 34, b[2] - 26], b, [b[0] - 18, 20, b[2] - 14], [b[0], 1, b[2]], 50, 46, 0.02); };
// 16 over the shoulder of a crew member with binoculars at the bow, scanning the balloon-covered water
const S16 = (f: number) => { const b = boatAt(T(f)); return dolly([b[0] + 2.4, b[1] + 3.0, b[2] - 0.9], [b[0] + 6.1, b[1] + 2.44, b[2] + 1.5], 1, { fov: 48 - 3 * smooth((f - 1440) / 100), roll: 0.03 }); };
// 17 dusk on the empty pier: two rods and a tackle box, a lantern; a slow push along the planks
const S17 = (f: number) => dolly(Ci(PIER_X - 0.2, 1.7, SHORE_Z + 3.5), Ci(PIER_X + 0.6, 1.0, SHORE_Z + 14), pushK(f, 1540, 0.004), { fov: 46, roll: 0.0 });
// 18 the lawsuits: low across the desk, a lawyer slaps the papers down one by one
const S18 = (f: number) => dolly(Of(0.9, 1.3, -2.3), Of(-0.05, 1.05, 0.4), pushK(f, 1594, 0.006), { fov: 46, roll: 0.04 });
// 19 the certificate on the wall: push in from the room
const S19 = (f: number) => crane(f, 1640, 80, Of(1.6, 1.7, 0.4), Of(-3.9, 2.0, -0.6), Of(0.75, 1.9, -0.1), Of(-3.9, 2.0, -0.6), 48, 44, 0.0);
// 20 the final image: one red balloon rises past the Terminal Tower at sunset; the camera rises with it
export const lone = (t: number): V3 => { const u = Math.max(0, t - 57.1); return Ci(2 - 1.4 * u, 1.6 + 1.9 * u + 0.3 * u * u, 24 - 2.8 * u); };
const S20 = (f: number) => crane(f, 1720, 140, Ci(5, 1.3, 31), Ci(-12, 22, -20), Ci(4, 3.2, 30), Ci(-28, 52, -50), 54, 56, 0.02);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[REL_HOOK, 0.6], [T_THREW, 0.4], [T_RECORD, 0.25], [T_HELD, 0.25], [REL_DAY, 0.7], [T_HIT, 0.9], [T_BURIED, 0.3], [T_PANIC, 0.5], [T_LAWSUIT, 0.3]];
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
  { f: 0, cInf: 0.3 }, { f: 136, cInf: 6 }, { f: 186, cInf: 4 }, { f: 312, cInf: 4 }, { f: 388, cInf: 1 }, { f: 498, cInf: 1 },
  { f: 610, cInf: 5 }, { f: 690, dur: 40, cInf: 1 }, { f: 748, cInf: 0.5 }, { f: 850, cInf: 7 }, { f: 900, cInf: 1 }, { f: 1030, cInf: 0.5 },
  { f: 1150, cInf: 4 }, { f: 1206, cInf: 4 }, { f: 1266, cInf: 3 }, { f: 1340, cInf: 1 }, { f: 1440, cInf: 1 }, { f: 1540, cInf: 4 },
  { f: 1594, cInf: 5 }, { f: 1640, cInf: 4 }, { f: 1720, cInf: 2 },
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
