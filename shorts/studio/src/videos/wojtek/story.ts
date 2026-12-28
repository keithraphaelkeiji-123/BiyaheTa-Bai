// "Wojtek, the soldier bear" (Iran 1942 - Monte Cassino 1944 - Edinburgh 1963): timeline, places, cameras and lens,
// timed to the Adam voice (shorts/wojtek/voice/captions.json, voice 68.3 s).
export const FPS = 30;
export const TOTAL = 2130; // 71 s (voice 68.3 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// CAMP = Iran, 1942: a desert railway halt. Rails run along x at z 0 (the train stands on them, x -36..20), the plank
// platform z -8..-2 (deck y PL), a mud-brick station behind it (z -18..-10); the army tents south-west around CAMPC.
// PORT = the troopship's quay: quay edge along z 0 (water z > 0, deck y QY); the grey ship lies along x with its side at
// z SHIP_Z; the gangway climbs along x from (GW0) to the deck (GW1).
// ROOMS = two army tents side by side (0 the sleeping tent, 1 the company office), each 8 x 8 m.
// CASS = Monte Cassino, 1944: a supply point on a road along z; the ammunition truck (tail at +z), crate stacks, the guns
// further up the road; the monastery mountain far ahead (+z), a ridge to the west with shell bursts.
// ZOO = Edinburgh Zoo: the bear enclosure x -8..8, z -8..8 behind a low wall + railing at z WALL_Z; visitors' path north.
export const CAMP: V3 = [0, 0, 0];
export const PORT: V3 = [3000, 0, 0];
export const ROOMS: V3 = [0, 0, -3000];
export const CASS: V3 = [-3000, 0, 0];
export const ZOO: V3 = [0, 0, 3000];
export const PL = 0.5;
export const QY = 1.5;
export const SHIP_Z = 3.4;
export const DECK = 7.4;
export const WALL_Z = 8;
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Ca = (x: number, y: number, z: number) => h(CAMP, x, y, z);
export const Po = (x: number, y: number, z: number) => h(PORT, x, y, z);
export const Cs = (x: number, y: number, z: number) => h(CASS, x, y, z);
export const Zo = (x: number, y: number, z: number) => h(ZOO, x, y, z);
export const ROOM_X = [-15, 15];
export const Rm = (k: number, x: number, y: number, z: number) => h(ROOMS, ROOM_X[k] + x, y, z);
export const CAMPC: V3 = [-26, 0, -34];
export const Cc = (x: number, y: number, z: number) => Ca(CAMPC[0] + x, y, CAMPC[2] + z);
export const GW0: V3 = [-12, QY, 2.4];
export const GW1: V3 = [2, DECK, 2.4];
/** the ammunition truck at the supply point: centre, facing -z (cab at -z, open tail at +z) */
export const TRUCK: V3 = [1.6, 0, 2];
export const TAIL_Z = 5.4;
/** the second truck, cab door facing -x: the badge is painted on it */
export const TRUCK2: V3 = [8, 0, 16];
export const BADGE_L: V3 = [TRUCK2[0] - 1.25, 1.32, TRUCK2[2] + 2.05];
export const BADGE: V3 = Cs(BADGE_L[0], BADGE_L[1], BADGE_L[2]);
export const MOUNT = { x: 60, z: 1100, r: 640, k: 0.72 }; // Monte Cassino: a scaled half-sphere, monastery on top
export const MONAST: V3 = [MOUNT.x, MOUNT.r * MOUNT.k - 6, MOUNT.z];
export const RIDGE = { x: -330, z: 160, r: 220, k: 0.42 };
export const SUNSET_L: V3 = [-6, 0, 46];
export const SUNSET_HILL: V3 = Cs(-6, 1.2, 46); // the low knoll by the guns (final image)

// ---------------- word times (voice/captions.json) ----------------
export const T_1944 = 0.03, T_SOLDIER = 1.85, T_SHELLS = 3.28, T_BATTLE = 4.04, T_CASSINO = 4.8, T_HEWAS = 5.9, T_BEAR = 6.2;
export const T_STORY = 7.01, T_IRAN = 7.99, T_1942 = 8.53, T_POLISH = 10.29, T_FREED = 11.17, T_CAMPS = 12.45, T_BOY = 13.23;
export const T_TRAIN = 14.02, T_HOLDING = 14.9, T_ORPHAN = 15.55, T_CUB = 16.46;
export const T_TOOK = 17.81, T_NAMED = 18.88, T_WOJTEK = 19.38;
export const T_DRANK = 20.27, T_MILK = 21.16, T_VODKA = 22.0, T_WRESTLED = 22.9, T_SLEPT = 23.78, T_TENTS = 24.44, T_GREW = 25.12, T_GREW2 = 26.25;
export const T_BY44 = 26.96, T_UNIT = 28.08, T_SHIPPING = 28.81, T_ITALY = 29.98, T_BUT = 30.93, T_RULES = 31.31, T_NOANIM = 31.64, T_SHIPS = 32.87;
export const T_SO = 33.62, T_ENLISTED = 34.23, T_HIM = 34.63, T_PRIVATE = 35.26, T_RANK = 36.33, T_NUMBER = 36.66, T_PAY = 37.87;
export const T_AT = 38.81, T_WATCHED = 39.66, T_UNLOAD = 40.63, T_JOINED = 42.32, T_CARRY = 43.35, T_HEAVY = 43.72, T_CRATES = 44.15;
export const T_SWORE = 45.98, T_NEVER = 46.41, T_DROPPED = 46.78;
export const T_AFTER = 48.01, T_BADGE = 49.57, T_BEAR2 = 50.37, T_SHELL2 = 51.18;
export const T_WAR = 52.17, T_HOME = 53.68, T_POLAND = 54.15, T_NEITHER = 54.94, T_MEN = 56.04, T_RAISED = 56.38;
export const T_SPENT = 57.36, T_EDIN = 58.63, T_ZOO = 59.13, T_OLD = 59.94, T_VISIT = 61.34, T_CALLED = 62.14, T_POLISH2 = 63.1;
export const T_DIED = 63.94, T_1963 = 64.36, T_CORPORAL = 65.86, T_WOJ3 = 66.35, T_END = 67.68;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "camp" | "port" | "rooms" | "cass" | "zoo";
/** storm 0..1 greys the day (haze, overcast); snow > 0 snowfall */
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; snow?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 102, light: "golden", set: "cass", sunAz: 150, sunEl: 9 }, // hook: the gun fires at dawn, crane up to the mountain
  { id: 2, a: 102, b: 177, light: "golden", set: "cass", sunAz: 25, sunEl: 8 }, // behind the carrier: a big shape with a crate, walking up the road
  { id: 3, a: 177, b: 210, light: "golden", set: "cass", sunAz: 150, sunEl: 10 }, // "He was a bear": whip round to his grin
  { id: 4, a: 210, b: 300, light: "golden", set: "camp", sunAz: 150, sunEl: 14 }, // Iran 1942: the train steams into the desert halt
  { id: 5, a: 300, b: 396, light: "day", set: "camp", sunAz: 120, sunEl: 40 }, // thin soldiers step down: tracking along the platform
  { id: 6, a: 396, b: 498, light: "day", set: "camp", sunAz: 130, sunEl: 40 }, // the boy; push in: the cub in his arms
  { id: 7, a: 498, b: 600, light: "day", set: "camp", sunAz: 140, sunEl: 38 }, // the soldier takes the cub: "Wojtek"
  { id: 8, a: 600, b: 684, light: "lamp", set: "rooms" }, // macro: condensed milk from the bottle
  { id: 9, a: 684, b: 711, light: "day", set: "camp", sunAz: 110, sunEl: 36 }, // wrestling in the dust, low and shaking
  { id: 10, a: 711, b: 750, light: "lamp", set: "rooms" }, // high angle: asleep in the tent
  { id: 11, a: 750, b: 807, light: "golden", set: "camp", sunAz: 120, sunEl: 12 }, // "and grew. And grew.": low, the hand on his head
  { id: 12, a: 807, b: 925, light: "day", set: "port", sunAz: 130, sunEl: 36 }, // 1944: the troopship, men up the gangway
  { id: 13, a: 925, b: 1008, light: "day", set: "port", sunAz: 150, sunEl: 34 }, // the officer's palm: NO ANIMALS
  { id: 14, a: 1008, b: 1056, light: "lamp", set: "rooms" }, // the office tent: the stamp comes down
  { id: 15, a: 1056, b: 1140, light: "lamp", set: "rooms" }, // macro top-down: the pay book
  { id: 16, a: 1140, b: 1230, light: "day", set: "cass", sunAz: 130, sunEl: 30, storm: 0.25 }, // the supply point, men unloading; he watches
  { id: 17, a: 1230, b: 1320, light: "day", set: "cass", sunAz: 140, sunEl: 30, storm: 0.25 }, // he joins in: the crate goes up
  { id: 18, a: 1320, b: 1395, light: "day", set: "cass", sunAz: 120, sunEl: 26, storm: 0.25 }, // tracking: carrying, a shell burst on the ridge
  { id: 19, a: 1395, b: 1440, light: "day", set: "cass", sunAz: 150, sunEl: 28, storm: 0.25 }, // the men swear; he sets it down gently
  { id: 20, a: 1440, b: 1548, light: "day", set: "cass", sunAz: 140, sunEl: 34, storm: 0.1 }, // the badge painted on a truck door
  { id: 21, a: 1548, b: 1645, light: "golden", set: "camp", sunAz: 10, sunEl: 4 }, // war's end: alone at sunset
  { id: 22, a: 1645, b: 1710, light: "golden", set: "camp", sunAz: 160, sunEl: 3 }, // the men at the fire, close
  { id: 23, a: 1710, b: 1770, light: "day", set: "zoo", sunAz: 140, sunEl: 26, storm: 0.4 }, // Edinburgh Zoo: crane over the gate
  { id: 24, a: 1770, b: 1830, light: "day", set: "zoo", sunAz: 150, sunEl: 26, storm: 0.4 }, // over his shoulder: the old soldiers at the rail
  { id: 25, a: 1830, b: 1890, light: "day", set: "zoo", sunAz: 140, sunEl: 26, storm: 0.4 }, // he stands and answers them
  { id: 26, a: 1890, b: 1965, light: "night", set: "zoo", snow: 1 }, // 1963: snow on the empty enclosure, a beret on the rail
  { id: 27, a: 1965, b: TOTAL, light: "golden", set: "cass", sunAz: 0, sunEl: 11 }, // the final image: his silhouette with a shell, a salute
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
/** shots 2-3: the bear carries a crate up the road toward the guns (+z) */
export const carry2 = (t: number): V3 => Cs(-0.6, 0, lerp(9, 15.5, clamp01((t - 3.3) / 2.7)));
/** shot 4: the train rolls in along +x and stops (loco front x) */
export const trainX = (t: number) => lerp(-30, 20, 1 - (1 - clamp01((t - 7.0) / 2.9)) ** 2);
/** shot 5: the freed soldiers walk along the platform toward -x */
export const walk5 = (t: number, k: number): V3 => Ca(lerp(5, 0.4, clamp01((t - 10.0) / 3.2)) + 1.5 * k, PL, -3.6 - 0.9 * (k % 2));
/** shots 17-18: the bear's carry from the truck tail toward the guns */
export const carry17 = (t: number): V3 => Cs(lerp(0.4, -1.0, clamp01((t - 42.6) / 0.6)), 0, lerp(6.2, 7.2, clamp01((t - 42.6) / 0.6)));
export const carry18 = (t: number): V3 => Cs(-1.2, 0, lerp(8, 13, clamp01((t - 44.0) / 2.5)));
/** shot 12: men marching up the gangway with kit bags (u 0..1 along it) */
export const gang = (u: number): V3 => lerp3(GW0, GW1, clamp01(u));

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
export const add = (a: V3, x: number, y: number, z: number): V3 => [a[0] + x, a[1] + y, a[2] + z];

/** shot 1: the 25-pounder by the road and its crew */
export const GUN: V3 = Cs(-7, 0, 34);
// 1 hook: low beside the gun as it fires, then crane up and out to the mountain and its monastery
const S1 = (f: number) => run([
  { f: 0, s: (g) => dolly(Cs(-3.6, 0.75, 29.8), Cs(-7.2, 1.5, 35.2), pushK(g, 0, 0.003), { fov: 50, roll: 0.05 }) },
  { f: 26, dur: 74, s: () => ({ pos: Cs(-2.4, 7.0, 26.0), look: Cs(MOUNT.x * 0.4, 70, 400), fov: 46, roll: 0.02 }) }], f);
// 2 behind the carrier, low, following him up the road toward the mountain
const S2 = (f: number) => { const p = carry2(T(f)); return { pos: add(p, 0.5, 1.05, -3.3), look: add(p, -0.5, 1.6, 6), fov: 48, roll: -0.03 } as Shot; };
// 3 the reveal: in front of him, close, his grin over the crate
const S3 = (f: number) => { const p = carry2(T(f)); return dolly(add(p, 0.55, 1.6, 2.5), add(p, 0.1, 1.55, 0), pushK(f, 177, 0.006), { fov: 46, roll: 0.04 }); };
// 4 Iran: high wide over the halt, the train steaming in; crane down to the platform
const S4 = (f: number) => crane(f, 210, 90, Ca(14, 10, 24), Ca(-6, 2, -4), Ca(7, 3.2, 13), Ca(-4, 2.2, -4), 52, 48, 0.02);
// 5 tracking along the platform with the freed men
const S5 = (f: number) => { const p = walk5(T(f), 0); return { pos: [p[0] - 2.4, PL + 1.45, -8.6] as V3, look: [p[0] + 0.6, PL + 1.35, -3.0] as V3, fov: 50, roll: 0.02 } as Shot; };
/** shot 6-7: the boy on the platform, and the soldier who takes the cub */
export const BOY: V3 = Ca(-6, PL, -5.2);
export const PIOTR7: V3 = Ca(-5.0, PL, -6.0);
// 6 the boy: medium, then push in to the cub in his arms on "orphaned bear cub"
const S6 = (f: number) => run([
  { f: 396, s: (g) => dolly(Ca(-4.0, PL + 1.5, -2.4), Ca(-6.0, PL + 1.25, -5.2), pushK(g, 396, 0.002), { fov: 48, roll: -0.02 }) },
  { f: 458, dur: 26, s: () => ({ pos: Ca(-5.35, PL + 1.15, -3.55), look: Ca(-5.95, PL + 1.05, -5.1), fov: 42, roll: -0.04 }) }], f);
// 7 two-shot: the soldier holds up the cub, the boy beside him
const S7 = (f: number) => dolly(Ca(-3.2, PL + 1.3, -2.6), Ca(-4.95, PL + 1.5, -6.0), pushK(f, 498, 0.0015), { fov: 46, roll: 0.03 });
// 8 macro: the cub on the blanket, the bottle
const S8 = (f: number) => dolly(Rm(0, 0.55, 0.85, 1.35), Rm(0, 0.0, 0.42, 0.0), pushK(f, 600, 0.003), { fov: 44, roll: 0.04 });
// 9 wrestling: low and close, a shaking hand-held push
const S9 = (f: number) => { const k = pushK(f, 684, 0.01); return dolly(Cc(2.6, 0.7, 2.6), Cc(0, 1.0, 0), 0.7 + 0.3 * k, { fov: 50, roll: -0.06 + 0.02 * Math.sin(f * 0.9) }); };
// 10 asleep: high angle down on the cot and the bear on the floor beside it
const S10 = (f: number) => dolly(Rm(0, 0.7, 1.3, 1.4), Rm(0, 0.75, 0.45, -1.8), pushK(f, 711, 0.002), { fov: 50, roll: 0.03 });
// 11 "and grew": low, looking up at the soldier's hand on top of the bear's head
const S11 = (f: number) => dolly(Cc(2.2, 0.55, 3.4), Cc(0.25, 1.45, 0), pushK(f, 750, 0.003), { fov: 50, roll: 0.04 });
// 12 the troopship: high and wide over the quay, craning down along the gangway
const S12 = (f: number) => crane(f, 807, 118, Po(-34, 13, -23.5), Po(-4, 6, 8), Po(-24, 5.0, -14), Po(-6, 4.0, 3), 54, 50, -0.02);
// 13 the gangway foot: the officer's palm; over the soldier's shoulder
export const OFFICER13: V3 = Po(-11.2, QY, 1.0);
export const BEAR13: V3 = Po(-13.0, QY, -0.4);
const S13 = (f: number) => run([
  { f: 925, s: (g) => dolly(Po(-15.0, QY + 1.4, -3.4), Po(-11.6, QY + 1.5, 1.0), pushK(g, 925, 0.0025), { fov: 48, roll: 0.03 }) },
  { f: 968, dur: 12, s: (g) => dolly(Po(-12.0, QY + 1.2, -2.9), Po(-13.0, QY + 1.2, -0.4), pushK(g, 968, 0.0035), { fov: 44, roll: -0.04 }) }], f);
// 14 the office tent: side two-shot across the desk
const S14 = (f: number) => dolly(Rm(1, 1.5, 1.5, 3.3), Rm(1, -0.38, 0.9, -0.3), pushK(f, 1008, 0.0015), { fov: 54, roll: 0.02 });
// 15 the pay book: top-down macro on the desk
const S15 = (f: number) => dolly(Rm(1, 0.05, 2.15, 0.3), Rm(1, 0.05, 0.8, -0.05), pushK(f, 1056, 0.001), { fov: 42, roll: 0.0 });
// 16 the supply point: high wide, craning down past the crates to the bear sitting by the road
export const BEAR16: V3 = Cs(-1.4, 0, 7.6);
const S16 = (f: number) => crane(f, 1140, 90, Cs(-6, 7, 18), Cs(0, 1.2, 6), Cs(-1.2, 1.6, 13.0), Cs(0.2, 1.2, 6.6), 56, 54, -0.03);
// 17 he joins in: low by the truck tail as he reaches up for a crate
const S17 = (f: number) => dolly(Cs(-3.0, 0.8, 11.0), Cs(0.4, 1.6, 5.8), pushK(f, 1230, 0.003), { fov: 50, roll: 0.04 });
// 18 tracking from the side as he carries; the ridge and its shell bursts behind
const S18 = (f: number) => { const p = carry18(T(f)); return { pos: add(p, 3.6, 0.95, 0.4), look: add(p, -0.4, 1.55, 0.1), fov: 50, roll: -0.03 } as Shot; };
// 19 the men swear: two soldiers close, the bear setting his crate down behind them
const S19 = (f: number) => dolly(Cs(1.6, 1.5, 21.0), Cs(-2.0, 1.35, 25.0), pushK(f, 1395, 0.004), { fov: 48, roll: 0.03 });
// 20 the badge: the painter at the truck door, push in to the painted emblem
const S20 = (f: number) => run([
  { f: 1440, s: (g) => dolly(Cs(2.6, 1.6, 14.4), add(BADGE, 0, 0, -0.2), pushK(g, 1440, 0.0015), { fov: 54, roll: -0.03 }) },
  { f: 1488, dur: 40, s: () => ({ pos: add(BADGE, -1.55, 0.02, -0.05), look: BADGE, fov: 44, roll: 0 }) }], f);
// 21 war's end: low behind him as he sits on the rise at sunset (his back view), the men behind
export const BEAR21: V3 = Cc(6, 0, 12);
const S21 = (f: number) => crane(f, 1548, 97, add(BEAR21, -0.9, 1.1, -3.6), add(BEAR21, 0.3, 1.2, 4), add(BEAR21, -0.2, 1.5, -2.9), add(BEAR21, -0.1, 1.4, 6), 48, 46, 0.02);
// 22 the fire: close on the soldier's face, the others behind
const S22 = (f: number) => dolly(Cc(1.4, 1.05, 4.6), Cc(0.6, 1.0, 1.6), pushK(f, 1645, 0.0015), { fov: 52, roll: -0.03 });
// 23 the zoo gate: crane up and over the sign
const S23 = (f: number) => crane(f, 1710, 60, Zo(-0.4, 1.8, 38), Zo(-0.4, 3.4, 21), Zo(-0.2, 6.5, 30), Zo(0, 1.5, 4), 52, 50, 0.0);
// 24 over the bear's shoulder (inside the enclosure) to the old soldiers at the rail
export const BEARZ: V3 = Zo(0.2, 0, 5.0);
const S24 = (f: number) => dolly(Zo(-0.75, 2.0, 0.5), Zo(-0.12, 1.45, 9.2), pushK(f, 1770, 0.001), { fov: 46, roll: 0.02 });
// 25 reverse: from the path over the rail, he stands and lifts a paw
const S25 = (f: number) => dolly(Zo(1.2, 1.8, 11.6), Zo(0.2, 1.2, 5.0), pushK(f, 1830, 0.004), { fov: 46, roll: -0.03 });
// 26 1963: snow on the empty enclosure, the beret on the rail post; slow push
export const POSTZ: V3 = Zo(-1.6, 0, WALL_Z);
const S26 = (f: number) => dolly(Zo(-0.4, 1.9, 10.8), add(POSTZ, 0, 1.45, 0), pushK(f, 1890, 0.003), { fov: 46, roll: 0.02 });
// 27 the final image: low, a saluting soldier in the foreground, the bear on the knoll with a shell against the sun
const S27 = (f: number) => crane(f, 1965, 165, add(SUNSET_HILL, 1.6, 1.0, -9.4), add(SUNSET_HILL, 0.6, 2.1, 0), add(SUNSET_HILL, 1.2, 1.1, -6.6), add(SUNSET_HILL, 0.6, 1.55, 0), 46, 44, 0.02);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23, S24, S25, S26, S27].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[0.15, 0.6], [1.85, 0.4], [T_BEAR, 0.4], [T_HIM, 0.5], [T_CRATES, 0.8], [T_PRIVATE - 0.4, 0.3]];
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
  { f: 0, cInf: 4 }, { f: 40, dur: 50, cInf: 1 }, { f: 102, cInf: 4 }, { f: 177, cInf: 6 }, { f: 210, cInf: 1.5 }, { f: 300, cInf: 4 },
  { f: 396, cInf: 4 }, { f: 458, dur: 20, cInf: 6 }, { f: 498, cInf: 5 }, { f: 600, cInf: 6 }, { f: 684, cInf: 5 }, { f: 711, cInf: 4 },
  { f: 750, cInf: 5 }, { f: 807, cInf: 1.5 }, { f: 925, cInf: 5 }, { f: 1008, cInf: 4 }, { f: 1056, cInf: 5 }, { f: 1140, cInf: 2 },
  { f: 1230, cInf: 4 }, { f: 1320, cInf: 4 }, { f: 1395, cInf: 4, focus: () => Cs(-1.6, 1.5, 24.0) }, { f: 1440, cInf: 4 }, { f: 1548, cInf: 3 },
  { f: 1645, cInf: 6 }, { f: 1710, cInf: 2 }, { f: 1770, cInf: 4, focus: () => Zo(0.4, 1.5, 9.2) }, { f: 1830, cInf: 4 }, { f: 1890, cInf: 4 }, { f: 1965, cInf: 3 },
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
