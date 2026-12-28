// "Emperor Norton" (San Francisco, 1849-1880): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/norton/voice/captions.json, voice 67.3 s).
export const FPS = 30;
export const TOTAL = 2070; // 69 s (voice 67.3 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// CITY = Montgomery Street, San Francisco: the street runs along z (north +z), roadway x -6..6 with horsecar rails at
// x +-0.75, plank sidewalks x +-6..+-8.5 (deck y SW), two- and three-storey fronts from x +-8.5 outward. California
// Street crosses at z -6..6. Old St. Mary's (brick, a square tower) stands on the NE corner (x 8.5..24, z 6..30).
// BAY = the waterfront: shore along z 0 (land z < 0), a wharf x -4..4 out to z 70 (deck y 1.2), the Norton & Co.
// warehouse on the shore, a grassy hill to the west (HILL top), the bay to the north/east with Goat Island (GOAT) and
// the far shore; the 1936 Bay Bridge runs from BR_A to Goat Island (final shot only).
// ROOMS = four interiors side by side (merchant's office, newspaper, restaurant, police station), each 8 x 8 m.
// CAP = the U.S. Capitol in 1859 (its new dome still in scaffolding).
export const CITY: V3 = [0, 0, 0];
export const BAY: V3 = [3000, 0, 0];
export const ROOMS: V3 = [0, 0, -3000];
export const CAP: V3 = [-3000, 0, 0];
export const WY = -0.6;
export const SW = 0.15;
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Ci = (x: number, y: number, z: number) => h(CITY, x, y, z);
export const Ba = (x: number, y: number, z: number) => h(BAY, x, y, z);
export const Ca = (x: number, y: number, z: number) => h(CAP, x, y, z);
/** rooms: 0 merchant's office, 1 newspaper, 2 restaurant, 3 police station; local x -4..4, z -4..4, back wall z -4 */
export const ROOM_X = [-45, -15, 15, 45];
export const Rm = (k: number, x: number, y: number, z: number) => h(ROOMS, ROOM_X[k] + x, y, z);
export const WHARF = { x0: -4, x1: 4, z1: 70, y: 1.2 };
export const GLYDE: V3 = [10, 0, 34]; // the rice ship moored along the wharf's east side, bow +z
export const HILL = { x: -70, z: -60, r: 50, k: 0.42 }; // hilltop at y = r * k - 2
export const HILL_TOP: V3 = [HILL.x, HILL.r * HILL.k - 2, HILL.z];
export const GOAT: V3 = [420, 0, 560];
export const BR_A: V3 = [70, 0, 40];

// ---------------- word times (voice/captions.json) ----------------
export const T_EMP = 3.1, T_US = 4.03, T_AND = 5.43, T_SAID = 6.28, T_YES = 6.47, T_MAJ = 7.03;
export const T_NAME = 8.29, T_NORTON = 8.99, T_GOLD = 10.67, T_FORTUNE = 10.93, T_BET = 11.5, T_RICE = 12.65;
export const T_1852 = 13.39, T_BOUGHT = 14.1, T_SHIP = 15.35, T_PERU = 15.94, T_CORNER = 16.45;
export const T_THEN = 17.92, T_SAILED = 18.8, T_PRICES = 19.77, T_CRASH = 19.95, T_LOST = 20.87, T_EVERY = 21.11;
export const T_SEVEN = 22.48, T_HANDED = 23.27, T_LETTER = 24.43, T_NOW = 25.74, T_EMP2 = 25.95, T_STATES2 = 27.12, T_PRINTED = 27.98;
export const T_WEEKS = 28.84, T_ORDER = 29.33, T_CONGRESS = 29.95, T_ABOL = 30.26, T_IGNORED = 31.58, T_SF = 32.62, T_DIDNT = 33.51;
export const T_PARADE = 34.31, T_BLUE = 35.35, T_UNIFORM = 35.67, T_GOLD2 = 36.32, T_EPAU = 36.48, T_INSPECT = 37.12, T_WALKS = 38.21, T_CARS = 39.0;
export const T_REST = 40.02, T_FED = 40.31, T_HOME = 41.34, T_NOTES = 41.83, T_ACCEPT = 42.92;
export const T_1867 = 44.12, T_GUARD = 45.64, T_ARREST = 46.0, T_LUNACY = 46.88, T_CHIEF = 47.91, T_FREE = 48.78, T_OFFICERS = 49.27, T_SALUTE = 50.3;
export const T_1872 = 51.59, T_ORDER2 = 52.45, T_BRIDGE = 53.5, T_BAY = 54.74, T_GOAT = 55.6;
export const T_1880 = 56.98, T_COLLAPSE = 57.99, T_CAL = 58.83, T_DIED = 59.97, T_ABOUT = 60.72, T_PEOPLE = 61.54, T_FUNERAL = 62.41;
export const T_HIS = 63.37, T_BRIDGE2 = 63.79, T_OPENED = 64.3, T_1936 = 64.9, T_THROUGH = 66.16, T_ISLAND = 66.76;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "city" | "bay" | "rooms" | "cap";
/** storm 0..1 darkens the day: grey sky, flat cool light, low cloud, rain at > 0.5 */
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 162, light: "day", set: "city", sunAz: 150, sunEl: 38 }, // hook: low hero, the Emperor raises his sword
  { id: 2, a: 162, b: 249, light: "day", set: "city", sunAz: 130, sunEl: 40 }, // the city bows: high wide down the street
  { id: 3, a: 249, b: 399, light: "golden", set: "bay", sunAz: 150, sunEl: 16 }, // 1849: the young merchant on his wharf
  { id: 4, a: 399, b: 537, light: "golden", set: "bay", sunAz: 140, sunEl: 18 }, // the rice ship: a handshake, crane up the masts
  { id: 5, a: 537, b: 591, light: "day", set: "bay", sunAz: 120, sunEl: 30 }, // more ships sail in: low tracking over the water
  { id: 6, a: 591, b: 672, light: "lamp", set: "rooms" }, // the price board falls: shock in close-up
  { id: 7, a: 672, b: 759, light: "day", set: "rooms" }, // seven years later: the letter across the newspaper counter
  { id: 8, a: 759, b: 864, light: "day", set: "rooms" }, // the press: the headline, the platen comes down
  { id: 9, a: 864, b: 936, light: "lamp", set: "rooms" }, // the decree: top-down, the stamp
  { id: 10, a: 936, b: 978, light: "day", set: "cap", sunAz: 140, sunEl: 34 }, // the Capitol ignores him
  { id: 11, a: 978, b: 1029, light: "day", set: "city", sunAz: 160, sunEl: 36 }, // San Francisco didn't: a bow, a curtsy
  { id: 12, a: 1029, b: 1113, light: "day", set: "city", sunAz: 120, sunEl: 40 }, // the parade: side tracking, push to the epaulettes
  { id: 13, a: 1113, b: 1200, light: "day", set: "city", sunAz: 140, sunEl: 32 }, // inspecting: low on the planks, the horsecar passes
  { id: 14, a: 1200, b: 1260, light: "lamp", set: "rooms" }, // the restaurant: a waiter serves the Emperor
  { id: 15, a: 1260, b: 1323, light: "lamp", set: "rooms" }, // macro: the imperial banknote on the table, taken
  { id: 16, a: 1323, b: 1437, light: "night", set: "city" }, // night: the guard grabs his arm under a gas lamp
  { id: 17, a: 1437, b: 1495, light: "lamp", set: "rooms" }, // through the bars: the chief opens the cell
  { id: 18, a: 1495, b: 1548, light: "day", set: "city", sunAz: 150, sunEl: 34 }, // low hero: officers salute as he passes
  { id: 19, a: 1548, b: 1620, light: "golden", set: "bay", sunAz: 190, sunEl: 10 }, // the bridge decree in his hands
  { id: 20, a: 1620, b: 1707, light: "golden", set: "bay", sunAz: 200, sunEl: 8 }, // over his shoulder: the bay and Goat Island
  { id: 21, a: 1707, b: 1806, light: "golden", set: "city", sunAz: 200, sunEl: 6, storm: 0.7 }, // dusk rain: he collapses by the church
  { id: 22, a: 1806, b: 1899, light: "day", set: "city", sunAz: 140, sunEl: 26, storm: 0.45 }, // the funeral: thousands line the street
  { id: 23, a: 1899, b: TOTAL, light: "golden", set: "bay", sunAz: 195, sunEl: 5 }, // his hat on the post; the bridge across the island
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

// ---------------- motion paths (shared with cast.ts) ----------------
/** shot 2: the Emperor walks up the middle of the street toward the camera */
export const walk2 = (t: number): V3 => Ci(-0.6, 0, lerp(10, 15.5, clamp01((t - 5.3) / 3.1)));
/** shot 11: walking north along the west sidewalk */
export const walk11 = (t: number): V3 => Ci(-7.2, SW, lerp(18, 21.4, clamp01((t - 32.4) / 1.9)));
/** shot 12: the parade, marching north along the west sidewalk */
export const walk12 = (t: number): V3 => Ci(-7.0, SW, lerp(24, 31.5, clamp01((t - 34.2) / 3.0)));
/** shot 13: the horsecar rolling south on the rails */
export const car13 = (t: number): V3 => Ci(-1.6, 0, lerp(66, 26, clamp01((t - 37.6) / 2.6)));
/** shot 18: walking past the line of officers */
export const walk18 = (t: number): V3 => Ci(-7.1, SW, lerp(52, 56.5, clamp01((t - 49.7) / 1.9)));
/** shot 21: the last walk up California Street (along x), the fall at T_COLLAPSE */
export const walk21 = (t: number): V3 => Ci(lerp(1, 4.6, clamp01((t - 56.8) / 1.25)), 0, 2.2);
/** shot 22: the hearse rolling north up the street */
export const hearse22 = (t: number): V3 => Ci(1.6, 0, lerp(-14, -2, clamp01((t - 60.1) / 3.2)));
/** shot 5: the arriving ships, sailing south toward the wharves */
export const ship5 = (k: number, t: number): V3 => Ba(48 + 34 * k, 0, 330 - 40 * k - 9 * clamp01((t - 17.8) / 2.0) * (1 + 0.2 * k));
/** shot 3/4: the merchant on his wharf; shot 4 the captain beside him */
export const MERCH: V3 = [-1.4, WHARF.y, 9];
export const DEAL: V3 = [1.6, WHARF.y, 30];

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
const add = (a: V3, x: number, y: number, z: number): V3 => [a[0] + x, a[1] + y, a[2] + z];

/** shot 1: where the Emperor stands (on the west sidewalk, facing the street) */
export const EMP1: V3 = Ci(-7.0, SW, 12);
// 1 hook: low under the Emperor, the street and the church tower behind; he raises the sword on "Emperor"; push in
const S1 = (f: number) => run([
  { f: 0, s: (g) => dolly(Ci(-4.6, 0.55, 14.2), Ci(-7.2, 1.55, 11.6), pushK(g, 0, 0.0035), { fov: 50, roll: 0.05 }) },
  { f: 96, dur: 60, s: () => ({ pos: Ci(-5.4, 0.7, 13.6), look: Ci(-7.3, 1.65, 11.7), fov: 48, roll: 0.03 }) }], f);
// 2 the city bows: high over the street, craning down toward the Emperor walking up the middle
const S2 = (f: number) => crane(f, 162, 87, Ci(3.0, 9.0, 34), Ci(-1.0, 1.4, 14), Ci(1.6, 3.6, 24.5), Ci(-0.6, 1.6, 14), 52, 50, -0.02);
// 3 1849 on the wharf: tracking in along the deck toward the young merchant by his warehouse sign
const S3 = (f: number) => run([
  { f: 249, s: (g) => crane(g, 249, 110, Ba(5.0, 3.4, 26), Ba(-1.0, 2.6, 4), Ba(1.8, 2.5, 14.0), Ba(-1.3, 2.4, 8.4), 52, 48, 0.02) }], f);
// 4 the rice ship: low on the wharf at the handshake, then crane up the ship's side to the masts
const S4 = (f: number) => run([
  { f: 399, s: (g) => dolly(Ba(-2.2, 2.3, 24.5), Ba(DEAL[0] + 0.6, 2.4, DEAL[2] + 0.2), pushK(g, 399, 0.003), { fov: 48, roll: -0.02 }) },
  { f: 470, dur: 64, s: () => ({ pos: Ba(-3.6, 5.5, 20.5), look: Ba(GLYDE[0], 16, GLYDE[2] + 4), fov: 54, roll: -0.03 }) }], f);
// 5 more ships: low over the water, tracking along with the incoming fleet
const S5 = (f: number) => { const u = (f - 537) / 54; return { pos: Ba(30 + 10 * u, 2.6, 196 - 6 * u), look: Ba(70 + 8 * u, 9, 290), fov: 50, roll: 0.04 } as Shot; };
// 6 the merchant's office: the price board on the back wall, rack down to the merchant's face
const S6 = (f: number) => run([
  { f: 591, s: (g) => dolly(Rm(0, -0.05, 1.6, 2.1), Rm(0, -0.25, 1.75, -3.6), pushK(g, 591, 0.002), { fov: 46, roll: 0.02 }) },
  { f: 618, dur: 22, s: () => ({ pos: Rm(0, 0.75, 1.5, -0.75), look: Rm(0, 0.5, 1.42, -2.9), fov: 44, roll: 0.04 }) }], f);
// 7 the newspaper counter: a two-shot across the counter from the editor's side, pushing in as the letter crosses
const S7 = (f: number) => dolly(Rm(1, 0.0, 1.62, 3.75), Rm(1, 0.0, 1.42, 0.25), pushK(f, 672, 0.0015), { fov: 58, roll: -0.03 });
// 8 the press: top-down macro on the sheet, then tilt up to the editor laughing behind it
const S8 = (f: number) => run([
  { f: 759, s: (g) => dolly(Rm(1, -1.85, 2.3, -2.0), Rm(1, -1.85, 0.93, -2.36), pushK(g, 759, 0.002), { fov: 44, roll: 0.0 }) },
  { f: 828, dur: 26, s: () => ({ pos: Rm(1, -0.1, 1.65, 0.3), look: Rm(1, -0.95, 1.6, -2.2), fov: 46, roll: 0.03 }) }], f);
// 9 the decree: high angle over the writing desk, push down onto the stamp
const S9 = (f: number) => dolly(Rm(0, 2.3, 2.15, 3.2), Rm(0, 2.25, 1.0, 1.25), pushK(f, 864, 0.004), { fov: 46, roll: -0.04 });
// 10 the Capitol: low on the lawn, a slow push and tilt
const S10 = (f: number) => crane(f, 936, 42, Ca(-14, 1.2, 70), Ca(0, 18, 0), Ca(-11, 1.6, 62), Ca(0, 22, 0), 50, 48, 0.02);
// 11 San Francisco didn't: low beside a gentleman who bows as the Emperor passes
const S11 = (f: number) => dolly(Ci(-6.15, 1.25, 25.6), Ci(-7.5, 1.95, 20.0), pushK(f, 978, 0.001), { fov: 58, roll: 0.03 });
// 12 the parade: side tracking from the street, then push in on the epaulettes
const S12 = (f: number) => { const p = walk12(T(f)); const k = glide((f - 1070) / 28); return { pos: add(p, lerp(4.2, 2.5, k), lerp(1.3, 1.5, k), lerp(-0.6, 0.0, k)), look: add(p, 0, lerp(1.08, 1.6, k), 0.1), fov: lerp(42, 40, k), roll: 0.02 } as Shot; };
// 13 inspecting: ground level on the planks by the shop fronts, the Emperor taps a plank with his cane; the horsecar
// rolls past behind him on the street and he turns to inspect it
export const INSP: V3 = Ci(-6.7, SW, 40);
const S13 = (f: number) => dolly(Ci(-8.15, 0.5, 42.6), Ci(-6.1, 1.3, 39.6), pushK(f, 1113, 0.003), { fov: 50, roll: -0.04 });
// 14 the restaurant: a two-shot across the table
const S14 = (f: number) => dolly(Rm(2, 0.6, 1.5, 2.9), Rm(2, 0.35, 1.2, -0.72), pushK(f, 1200, 0.0025), { fov: 54, roll: 0.02 });
// 15 the banknote: top-down macro on the tablecloth
const S15 = (f: number) => dolly(Rm(2, 0.05, 1.62, 0.35), Rm(2, 0.05, 0.78, -0.05), pushK(f, 1260, 0.003), { fov: 42, roll: 0.0 });
// 16 night: low under a gas lamp, the guard grabs the Emperor's arm; slow push
export const ARREST: V3 = Ci(-7.0, SW, 60);
const S16 = (f: number) => dolly(Ci(-3.2, 0.8, 63.0), Ci(-7.05, 1.75, 58.7), pushK(f, 1323, 0.0035), { fov: 46, roll: -0.05 });
// 17 the cell: through the bars, the chief swings the door open and steps aside
const S17 = (f: number) => dolly(Rm(3, -2.6, 1.55, -1.2), Rm(3, 0.37, 1.55, 0.94), pushK(f, 1437, 0.004), { fov: 48, roll: 0.03 });
// 18 the salute: low hero angle up at the officers' line as he passes
const S18 = (f: number) => dolly(Ci(-4.4, 0.35, 62.0), Ci(-7.4, 2.1, 54.5), pushK(f, 1495, 0.003), { fov: 52, roll: 0.05 });
// 19 the bridge decree: close on the paper in his hands, the bay soft behind
const S19 = (f: number) => dolly(BaV(add(HILL_TOP, -0.6, 1.6, -1.2)), BaV(add(HILL_TOP, 0.35, 1.45, 1.75)), pushK(f, 1548, 0.003), { fov: 44, roll: 0.02 });
// 20 over his shoulder: he points across the bay at Goat Island; crane up and out
const N20: V3 = add(HILL_TOP, -0.55, 0, -1.1);
const S20 = (f: number) => crane(f, 1620, 87, BaV(add(N20, -2.34, 1.75, -2.48)), BaV(add(N20, 10.06, 1.5, 13.22)), BaV(add(N20, -3.1, 2.15, -3.3)), BaV(add(N20, 10.06, 1.0, 13.22)), 46, 46, 0.02);
// 21 dusk rain on California Street: tracking with him, then low on the cobbles as the hat rolls
const S21 = (f: number) => run([
  { f: 1707, s: (g) => { const p = walk21(T(g)); return { pos: add(p, 0.6, 1.4, 4.2), look: add(p, 0, 1.4, 0), fov: 46, roll: 0.02 }; } },
  { f: 1748, dur: 24, s: () => ({ pos: Ci(3.2, 0.6, 6.4), look: Ci(5.6, 0.4, 2.4), fov: 46, roll: -0.05 }) }], f);
// 22 the funeral: high and wide over the street, crowds on both sidewalks, the hearse rolling up the middle
const S22 = (f: number) => crane(f, 1806, 93, Ci(4.0, 15, 30), Ci(-0.5, 1, -10), Ci(3.2, 10.5, 18), Ci(0.6, 1, -6), 54, 52, -0.03);
const BaV = (v: V3): V3 => Ba(v[0], v[1], v[2]);
// 23 the final image: his plumed hat on a post, the bridge across the island at sunset; crane up past the hat
export const POST: V3 = add(HILL_TOP, 2.6, 0, -0.4);
const S23 = (f: number) => crane(f, 1899, 150, BaV(add(POST, -1.3, 1.25, -1.6)), BaV(add(POST, 0.15, 1.3, 0.2)), BaV(add(POST, -1.5, 1.15, -2.2)), BaV(add(GOAT, -120, 30, -160)), 44, 48, 0.02);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_EMP, 0.4], [T_CRASH, 0.7], [T_PRINTED, 0.6], [T_ABOL, 0.7], [T_ARREST, 0.5], [T_COLLAPSE, 0.5]];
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
  { f: 0, cInf: 5 }, { f: 162, cInf: 2 }, { f: 249, cInf: 3 }, { f: 399, cInf: 4 }, { f: 470, dur: 40, cInf: 1 }, { f: 537, cInf: 1 },
  { f: 591, cInf: 5 }, { f: 672, cInf: 5 }, { f: 759, cInf: 4 }, { f: 864, cInf: 4 }, { f: 936, cInf: 0.5 }, { f: 978, cInf: 4 },
  { f: 1029, cInf: 4 }, { f: 1113, cInf: 5 }, { f: 1200, cInf: 4 }, { f: 1260, cInf: 5 }, { f: 1323, cInf: 5 }, { f: 1437, cInf: 4 },
  { f: 1495, cInf: 4 }, { f: 1548, cInf: 6 }, { f: 1620, cInf: 2.5, focus: () => BaV(add(N20, 0, 1.6, 0)) }, { f: 1707, cInf: 4 }, { f: 1806, cInf: 1 }, { f: 1899, cInf: 6 }, { f: 1960, dur: 60, cInf: 2, focus: () => BaV(add(POST, 0, 1.3, 0)) },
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
