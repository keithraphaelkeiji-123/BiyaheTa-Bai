// "Togo, the dog without the statue" (the 1925 Nome serum run - Central Park 1925 - New York 2001): timeline, places,
// cameras and lens, timed to the Adam voice (shorts/togo/voice/captions.json, voice 72.8 s).
export const FPS = 30;
export const TOTAL = 2265; // 75.5 s (voice 72.8 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// ICE = the frozen Norton Sound: flat ice, the team runs along +x at z 0. SHORE = the beach (z < 0) and the ice sheet in
// front of it (z > 0) that breaks into floes. TRAIL = along x: the railhead (x -160), a neighbour's house (x -75),
// Seppala's kennel (x -40), the relay trail (x 0), the roadhouse (x 60), the blizzard trail (x 220); a long ridge at z 200.
// NOME = Front Street along z (x -6..6, hospital at the far end z 92), the frozen harbour at z < -50, a field with the
// plane at x 60. ROOMS = the ward (0) and the doctor's office (1). PARK = Central Park (x 0) and Seward Park (x 200).
export const ICE: V3 = [3000, 0, 0];
export const SHORE: V3 = [0, 0, 3000];
export const TRAIL: V3 = [0, 0, 0];
export const NOME: V3 = [-3000, 0, 0];
export const ROOMS: V3 = [0, 0, -3000];
export const PARK: V3 = [3000, 0, 3000];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Ic = (x: number, y: number, z: number) => h(ICE, x, y, z);
export const Sh = (x: number, y: number, z: number) => h(SHORE, x, y, z);
export const Tr = (x: number, y: number, z: number) => h(TRAIL, x, y, z);
export const Nm = (x: number, y: number, z: number) => h(NOME, x, y, z);
export const Pk = (x: number, y: number, z: number) => h(PARK, x, y, z);
export const ROOM_X = [-15, 15];
export const Rm = (k: number, x: number, y: number, z: number) => h(ROOMS, ROOM_X[k] + x, y, z);
export const RAILX = -160, NEIGH = -75, HOME = -40, ROADH = 60, BLIZ = 220;
export const RIDGE_Z = 200, RIDGE_Y = 14;
export const SHIPN: V3 = [8, 0, -96];
export const PLANE: V3 = [60, 0, -20];
export const ROCK = 1.7; // Central Park: the statue's boulder top
export const PED = 0.85, SEW = 200; // Seward Park: the pedestal top, its x

// ---------------- word times (voice/captions.json) ----------------
export const T_1925 = 0.3, T_ONE = 1.2, T_ANOTHER = 4.05, T_STATUE = 5.29;
export const T_NOME = 6.97, T_CHILD = 8.42, T_MEDICINE = 10.77, T_EXPIRED = 11.58;
export const T_SEA = 12.94, T_SHUT = 13.72, T_PLANES = 14.94, T_RISKY = 15.7, T_CURE = 17.29, T_SLED = 18.15, T_TWENTY = 18.36, T_SNOW = 21.28;
export const T_SEPP = 23.89, T_TOGO = 25.49, T_TWELVE = 27.04;
export const T_PUPPY = 28.41, T_AWAY = 29.2, T_JUMPED = 30.48, T_WINDOW = 31.41, T_HOME = 32.14;
export const T_GALE = 33.86, T_SEA2 = 35.53, T_WIND = 36.49, T_85 = 37.23, T_HOURS = 39.02, T_ICE = 40.49, T_BROKE = 40.68;
export const T_260 = 43.55, T_THIRTY = 46.58;
export const T_BALTO = 49.21, T_FLIP = 51.57, T_THREW = 52.62, T_SNOW2 = 53.97, T_DUG = 55.23, T_BARE = 56.3;
export const T_530 = 57.45, T_REACHED = 59.04, T_VIAL = 60.46;
export const T_DEC = 62.09, T_STAT2 = 63.42, T_CP = 64.27, T_HERO = 65.94;
export const T_TOGO3 = 67.59, T_STAT3 = 68.89, T_2001 = 69.83, T_76 = 71.4, T_LATE = 72.41;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "ice" | "shore" | "trail" | "nome" | "rooms" | "park";
/** storm 0..1 greys the day (haze, overcast); gale 0..1 = driven snow; snow > 0 = quiet snowfall; fog = [near, far] */
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; snow?: number; gale?: number; fog?: [number, number] };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 62, light: "golden", set: "ice", sunAz: 14, sunEl: 9, gale: 0.7, fog: [18, 170] }, // hook: Togo charges at the lens over cracking ice
  { id: 2, a: 62, b: 118, light: "golden", set: "ice", sunAz: 35, sunEl: 9, gale: 1, fog: [18, 170] }, // low side track down the team to the musher
  { id: 3, a: 118, b: 177, light: "day", set: "park", sunAz: 130, sunEl: 36, snow: 0.5 }, // "another dog got the statue": crane back from the bronze
  { id: 4, a: 177, b: 247, light: "golden", set: "nome", sunAz: 150, sunEl: 10, snow: 0.7 }, // Nome in winter: crane down over Front Street
  { id: 5, a: 247, b: 316, light: "lamp", set: "rooms" }, // the ward
  { id: 6, a: 316, b: 376, light: "lamp", set: "rooms" }, // the expired bottle
  { id: 7, a: 376, b: 436, light: "day", set: "nome", sunAz: 130, sunEl: 24, storm: 0.35, snow: 0.6 }, // the ship locked in the ice
  { id: 8, a: 436, b: 508, light: "day", set: "nome", sunAz: 140, sunEl: 28, storm: 0.25, snow: 0.4 }, // the open-cockpit plane, iced over
  { id: 9, a: 508, b: 556, light: "night", set: "trail", snow: 0.6 }, // the railhead at night: the package changes hands
  { id: 10, a: 556, b: 608, light: "golden", set: "trail", sunAz: 150, sunEl: 14 }, // the relay: a team bursts past through the spruces
  { id: 11, a: 608, b: 655, light: "lamp", set: "rooms" }, // the map: the red line runs west
  { id: 12, a: 655, b: 758, light: "day", set: "trail", sunAz: 130, sunEl: 26 }, // Seppala and Togo at the kennel
  { id: 13, a: 758, b: 843, light: "golden", set: "trail", sunAz: 145, sunEl: 16 }, // Togo, close: twelve years old
  { id: 14, a: 843, b: 906, light: "day", set: "trail", sunAz: 130, sunEl: 34 }, // the puppy is given away
  { id: 15, a: 906, b: 950, light: "day", set: "trail", sunAz: 140, sunEl: 34 }, // through the window
  { id: 16, a: 950, b: 984, light: "golden", set: "trail", sunAz: 140, sunEl: 16 }, // home, into Seppala's arms
  { id: 17, a: 984, b: 1088, light: "day", set: "ice", sunAz: 110, sunEl: 18, storm: 0.85, gale: 1, fog: [7, 70] }, // into the gale, the frozen sea
  { id: 18, a: 1088, b: 1166, light: "day", set: "ice", sunAz: 120, sunEl: 18, storm: 0.85, gale: 1, fog: [7, 60] }, // Seppala's frozen face
  { id: 19, a: 1166, b: 1206, light: "golden", set: "shore", sunAz: 150, sunEl: 12, gale: 0.25 }, // reaching land
  { id: 20, a: 1206, b: 1265, light: "golden", set: "shore", sunAz: 30, sunEl: 11 }, // the ice breaks up behind them
  { id: 21, a: 1265, b: 1346, light: "golden", set: "trail", sunAz: 8, sunEl: 9 }, // the long ridge at sunset
  { id: 22, a: 1346, b: 1424, light: "golden", set: "trail", sunAz: 140, sunEl: 18 }, // the roadhouse: another musher is done
  { id: 23, a: 1424, b: 1504, light: "night", set: "trail", gale: 0.8, fog: [8, 60] }, // Balto takes the last leg
  { id: 24, a: 1504, b: 1590, light: "night", set: "trail", gale: 1, fog: [8, 60] }, // the wind flips the sled
  { id: 25, a: 1590, b: 1650, light: "night", set: "trail", gale: 0.8, fog: [8, 60] }, // he digs
  { id: 26, a: 1650, b: 1714, light: "night", set: "trail", gale: 0.5, fog: [8, 60] }, // macro: bare hands find the package
  { id: 27, a: 1714, b: 1798, light: "night", set: "nome", snow: 0.7 }, // 5:30 in the morning, Front Street
  { id: 28, a: 1798, b: 1852, light: "lamp", set: "rooms" }, // the vials, all whole
  { id: 29, a: 1852, b: 1950, light: "day", set: "park", sunAz: 140, sunEl: 30, snow: 0.4 }, // the unveiling
  { id: 30, a: 1950, b: 2024, light: "day", set: "park", sunAz: 120, sunEl: 26, snow: 0.4 }, // the hero, low angle
  { id: 31, a: 2024, b: 2100, light: "day", set: "park", sunAz: 130, sunEl: 34 }, // 2001: a small park, a small bronze
  { id: 32, a: 2100, b: TOTAL, light: "golden", set: "park", sunAz: 24, sunEl: 11 }, // the final image: Togo in bronze, his team in the sky
];
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => ![2, 6, 13, 18, 20, 26, 32].includes(s.id)).map((s) => s.a);
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- motion paths (shared with cast.ts) ----------------
/** a team's lead dog runs LEAD metres ahead of the sled's centre */
export const LEAD = 6.7;
export const ice1 = (t: number): V3 => Ic(-24 + 5.2 * t, 0, 0);
export const ice17 = (t: number): V3 => Ic(20 + 4.4 * (t - 32.6), 0, 0);
/** shot 10: the relay team comes down the trail along +x past the lens */
export const relay10 = (t: number): V3 => Tr(-14 + 6.2 * (t - 18.5), 0, 0);
/** shot 19: off the ice, up the beach (along -z) */
export const land19 = (t: number): V3 => Sh(0, 0.0, 14.5 - 4.6 * (t - 38.8));
export const ridge21 = (t: number): V3 => Tr(-11 + 3.6 * (t - 42.1), RIDGE_Y, RIDGE_Z);
export const balto23 = (t: number): V3 => Tr(BLIZ - 14 + 4.6 * (t - 47.4), 0, 0);
/** shots 24-26: the sled, blown over at T_FLIP */
export const SLED24: V3 = Tr(BLIZ + 14, 0, 0);
export const sled24 = (t: number): V3 => { const u = clamp01((t - 50.0) / (T_FLIP - 50.0)); return [SLED24[0] + lerp(-6.2, 0, u) + 1.0 * smooth((t - T_FLIP) / 0.7), 0, SLED24[2] - 0.5 * smooth((t - T_FLIP) / 0.6)]; };
export const DIG: V3 = Tr(BLIZ + 15.1, 0, 3.2);
export const nome27 = (t: number): V3 => Nm(0, 0, lerp(34, 13.4, 1 - (1 - clamp01((t - 57.0) / 3.0)) ** 1.6));
/** shot 16: the puppy runs home */
export const pup16 = (t: number): V3 => Tr(lerp(HOME - 5.0, HOME - 0.75, clamp01((t - 31.55) / 0.95)), 0, -5.6);
/** when the floe at distance d from the crack lets go (shot 20) */
export const breakAt = (d: number) => T_ICE - 0.12 + 0.045 * d;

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
const shake = (f: number, k: number) => k * (Math.sin(f * 1.7) * 0.6 + Math.sin(f * 2.9 + 1) * 0.4);

/** a point in the plane's own frame (nose +z) */
export const PLYAW = -0.62;
export const PL = (x: number, y: number, z: number): V3 => Nm(PLANE[0] + x * Math.cos(PLYAW) + z * Math.sin(PLYAW), y, PLANE[2] - x * Math.sin(PLYAW) + z * Math.cos(PLYAW));
// 1 the hook: just ahead of Togo, low, he closes on the lens
const S1 = (f: number) => { const L = add(ice1(T(f)), LEAD, 0, 0), u = glide(f / 70); return { pos: add(L, lerp(3.9, 2.0, u), lerp(0.62, 0.72, u) + shake(f, 0.012), lerp(1.3, 0.62, u)), look: add(L, -1.0, lerp(0.95, 0.72, u), -0.1), fov: 50, roll: lerp(0.08, -0.03, u) } as Shot; };
// 2 low side track, sliding back from the lead dogs to Seppala on the runners
const S2 = (f: number) => { const p = ice1(T(f)), u = glide((f - 70) / 26), x = lerp(6.3, -1.25, u); return { pos: add(p, x + lerp(1.2, 0.5, u), 0.85 + shake(f, 0.012), lerp(4.6, 3.9, u) * pushK(f, 96, 0.004)), look: add(p, x, lerp(0.75, 1.05, u), 0), fov: 46, roll: -0.03 } as Shot; };
// 3 the bronze: close on the head, crane back to the children around it
const S3 = (f: number) => crane(f, 118, 59, Pk(1.0, ROCK + 0.9, 3.4), Pk(0.35, ROCK + 0.95, 0), Pk(1.4, 1.9, 8.6), Pk(0.05, ROCK + 0.0, 0), 40, 48, 0.02);
// 4 Nome: high over the roofs, down to the street
const S4 = (f: number) => crane(f, 177, 72, Nm(-3.5, 11, -20), Nm(0, 3, 40), Nm(1.0, 2.1, 0.5), Nm(0, 2.6, 30), 50, 48, 0.0);
// 5 the ward: push in on the sick child
const S5 = (f: number) => dolly(Rm(0, 0.8, 1.75, 3.6), Rm(0, 0.08, 1.05, -2.5), pushK(f, 247, 0.0022), { fov: 48, roll: -0.02 });
// 6 the bottle, held up between us and the doctor
const S6 = (f: number) => dolly(Rm(1, 0.0, 1.5, 1.85), Rm(1, -0.02, 1.44, -0.6), pushK(f, 316, 0.0025), { fov: 45, roll: 0.03 });
// 7 the ship locked in the ice: over a hunter's shoulder, craning up
const S7 = (f: number) => crane(f, 376, 62, Nm(-5.5, 1.5, -62), Nm(5, 4.2, -96), Nm(-4.2, 5.4, -61), Nm(6, 4.0, -96), 50, 50, -0.02);
// 8 the plane: three-quarter front, pushing to the open cockpit
const S8 = (f: number) => run([
  { f: 436, s: (g) => dolly(PL(-0.4, 1.45, 8.2), PL(0.0, 1.7, 0), pushK(g, 436, 0.002), { fov: 48, roll: 0.03 }) },
  { f: 464, dur: 30, s: (g) => dolly(PL(-1.9, 2.42, 2.7), PL(0.0, 2.25, 0), pushK(g, 464, 0.002), { fov: 44, roll: -0.02 }) }], f);
// 9 the railhead: the conductor hands the package to the first musher
const S9 = (f: number) => dolly(Tr(RAILX + 0.9, 1.4, 4.7), Tr(RAILX - 0.02, 1.3, -0.7), pushK(f, 508, 0.003), { fov: 46, roll: -0.03 });
// 10 the relay: ground level by the trail, the team bursts past
const S10 = (f: number) => { const p = relay10(T(f)); return { pos: Tr(5.2, 0.5, 2.7), look: [lerp(p[0] + 5, p[0] + 2.4, smooth((f - 560) / 44)), 0.95, 0], fov: 50, roll: 0.05 } as Shot; };
// 11 the map: top-down, drifting along the red line
const S11 = (f: number) => crane(f, 608, 47, Rm(1, 0.34, 2.02, 0.16), Rm(1, 0.3, 0.83, -0.12), Rm(1, -0.36, 2.0, 0.16), Rm(1, -0.32, 0.83, -0.12), 44, 43, 0.03);
// 12 the kennel yard: Seppala with his arm round Togo
const S12 = (f: number) => run([
  { f: 655, s: (g) => dolly(Tr(HOME + 3.0, 1.7, 1.2), Tr(HOME, 1.35, -5.4), pushK(g, 655, 0.002), { fov: 50, roll: 0.02 }) },
  { f: 700, dur: 44, s: (g) => dolly(Tr(HOME + 0.5, 1.0, -1.5), Tr(HOME + 0.0, 0.86, -5.4), pushK(g, 700, 0.0015), { fov: 44, roll: -0.02 }) }], f);
// 13 Togo's face
const S13 = (f: number) => dolly(Tr(HOME - 0.75, 0.95, -2.45), Tr(HOME - 0.58, 0.8, -5.1), pushK(f, 758, 0.0035), { fov: 42, roll: 0.03 });
// 14 the puppy in the neighbour's arms
const S14 = (f: number) => dolly(Tr(NEIGH + 0.9, 1.35, -1.6), Tr(NEIGH + 0.08, 1.15, -7.0), pushK(f, 843, 0.0022), { fov: 45, roll: -0.03 });
// 15 the window: low in front of it, he comes over the lens
const S15 = (f: number) => dolly(Tr(NEIGH - 4.6, 1.0, -4.4), Tr(NEIGH - 3.35, 1.4, -10), pushK(f, 906, 0.004), { fov: 46, roll: 0.05 });
// 16 home: tracking the puppy into Seppala's arms
const S16 = (f: number) => { const p = pup16(T(f)), x = p[0] + 0.45; return { pos: [x + 0.2, 0.8, -1.2] as V3, look: [x, 0.78, -5.6] as V3, fov: 46, roll: 0.03 } as Shot; };
// 17 the gale: wide and high, small against the ice, sweeping down beside them
const S17 = (f: number) => { const p = ice17(T(f)), u = glide((f - 984) / 104); return { pos: add(p, lerp(17, 11.6, u), lerp(5.2, 0.8, u) + shake(f, 0.02), lerp(8.5, 2.5, u)), look: add(p, lerp(3.2, 5.0, u), lerp(0.6, 0.8, u), 0), fov: 48, roll: lerp(-0.06, 0.05, u) } as Shot; };
// 18 Seppala's face behind the handlebar, white with frost
const S18 = (f: number) => { const p = ice17(T(f)), k = pushK(f, 1088, 0.004); return { pos: add(p, -1.72 + 2.5 * k, 1.62 + shake(f, 0.012), 1.05 * k), look: add(p, -1.72, 1.56, 0), fov: 44, roll: -0.05 } as Shot; };
// 19 the beach: they come up off the ice
const S19 = (f: number) => { const L = add(land19(T(f)), 0, 0, -LEAD); return { pos: add(L, 1.2, 0.85, -lerp(4.8, 2.9, (f - 1166) / 40)), look: add(L, 0.0, 0.85, 1.2), fov: 50, roll: 0.03 } as Shot; };
// 20 behind Seppala and Togo: the sea ice tears apart; crane up
const S20 = (f: number) => crane(f, 1206, 60, Sh(0.2, 1.6, -8.4), Sh(0.45, 1.35, 6), Sh(0.1, 4.2, -10.6), Sh(0.5, -0.6, 10), 48, 54, -0.03);
// 21 the ridge: tiny under a huge sky, tracking
const S21 = (f: number) => { const p = ridge21(T(f)), u = glide((f - 1265) / 80); return { pos: [p[0] + lerp(4.2, 2.6, u), RIDGE_Y + lerp(-0.2, 0.3, u), RIDGE_Z + lerp(21, 17.5, u)] as V3, look: [p[0] + 2.45, RIDGE_Y + lerp(3.6, 2.7, u), RIDGE_Z] as V3, fov: 50, roll: 0.03 } as Shot; };
// 22 the roadhouse: a done musher, a done team
const S22 = (f: number) => dolly(Tr(ROADH + 0.8, 1.25, -1.5), Tr(ROADH - 0.02, 1.0, -7.4), pushK(f, 1346, 0.0022), { fov: 48, roll: -0.03 });
// 23 Balto out of the dark
const S23 = (f: number) => { const L = add(balto23(T(f)), LEAD, 0, 0), u = glide((f - 1424) / 76); return { pos: add(L, lerp(4.6, 2.05, u), lerp(1.0, 0.66, u) + shake(f, 0.014), lerp(1.9, 0.7, u)), look: add(L, -0.9, 0.76, -0.1), fov: 48, roll: lerp(-0.06, 0.03, u) } as Shot; };
// 24 the gust: the sled goes over, the package flies toward us
const S24 = (f: number) => { const x = sled24(T(f))[0] + 0.2; return { pos: [x + 0.9, lerp(1.3, 1.1, smooth((f - 1504) / 40)) + shake(f, f > T_FLIP * FPS && f < T_FLIP * FPS + 24 ? 0.05 : 0.012), 10.2] as V3, look: [x, 1.05, 0.6] as V3, fov: 50, roll: lerp(0.02, 0.07, smooth((f - 1504) / 40)) } as Shot; };
// 25 he digs, facing us, snow flying
const S25 = (f: number) => dolly(add(DIG, 0.8, 1.15, 3.1), add(DIG, 0.0, 0.8, 0), pushK(f, 1590, 0.004), { fov: 44, roll: -0.04 });
// 26 macro: bare hands in the snow
const S26 = (f: number) => dolly(add(DIG, 0.0, 1.3, 2.35), add(DIG, 0.0, 0.24, 0.7), pushK(f, 1650, 0.003), { fov: 42, roll: 0.03 });
// 27 Front Street before dawn: Balto leads them in
const S27 = (f: number) => run([
  { f: 1714, s: () => crane(f, 1714, 50, Nm(-2.6, 4.6, -0.6), Nm(0, 2.0, 24), Nm(-1.7, 1.4, 2.6), Nm(0, 1.1, 13), 50, 48, 0.02) },
  { f: 1756, dur: 36, s: (g) => dolly(Nm(-1.0, 1.05, 4.2), Nm(0.0, 0.95, 9.5), pushK(g, 1756, 0.003), { fov: 47, roll: -0.02 }) }], f);
// 28 macro: the open box of vials
const S28 = (f: number) => dolly(Rm(1, 0.12, 1.68, 1.55), Rm(1, 0.0, 1.26, -0.2), pushK(f, 1798, 0.0035), { fov: 47, roll: -0.03 });
// 29 the unveiling
const S29 = (f: number) => crane(f, 1852, 98, Pk(-2.2, 1.5, 11.6), Pk(0.0, 1.7, 0), Pk(-0.5, 2.2, 8.8), Pk(0.0, ROCK + 0.15, 0), 48, 48, 0.02);
// 30 the hero: low, against the sky
const S30 = (f: number) => dolly(Pk(0.9, 0.8, 5.8), Pk(0.36, ROCK + 0.45, 0), pushK(f, 1950, 0.0018), { fov: 50, roll: -0.05 });
// 31 2001: the little park
const S31 = (f: number) => crane(f, 2024, 76, Pk(SEW - 3.0, 3.2, 10.6), Pk(SEW + 0.0, 1.5, 0), Pk(SEW - 0.4, 1.45, 7.2), Pk(SEW + 0.04, PED + 0.4, 0), 48, 46, 0.02);
// 32 the final image: low beside the bronze; tilt up to the sky and settle
const S32 = (f: number) => run([
  { f: 2100, s: (g) => dolly(Pk(SEW + 0.0, 1.1, 5.5), Pk(SEW - 0.02, PED + 0.55, 0), pushK(g, 2100, 0.002), { fov: 46, roll: 0.03 }) },
  { f: 2134, dur: 70, s: (g) => dolly(Pk(SEW + 0.2, 0.7, 5.8), Pk(SEW + 0.02, PED + 1.5, 0), pushK(g, 2134, 0.001), { fov: 50, roll: 0 }) }], f);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23, S24, S25, S26, S27, S28, S29, S30, S31, S32].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[1.0, 0.5], [T_WINDOW - 0.55, 0.7], [T_BROKE, 0.9], [T_BROKE + 0.5, 0.6], [T_FLIP, 0.9], [T_THREW + 0.5, 0.4]];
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
  { f: 0, cInf: 5, focus: (f) => add(ice1(T(f)), LEAD, 0.8, 0) }, { f: 62, cInf: 4 }, { f: 118, cInf: 5 }, { f: 177, cInf: 1.5 }, { f: 247, cInf: 4 }, { f: 316, cInf: 6, focus: () => Rm(1, 0.1, 1.45, 0.25) },
  { f: 376, cInf: 2 }, { f: 436, cInf: 3 }, { f: 508, cInf: 5 }, { f: 556, cInf: 4 }, { f: 608, cInf: 3 }, { f: 655, cInf: 3 }, { f: 758, cInf: 7 }, { f: 843, cInf: 5 }, { f: 906, cInf: 4 },
  { f: 950, cInf: 5 }, { f: 984, cInf: 2 }, { f: 1088, cInf: 6 }, { f: 1166, cInf: 4 }, { f: 1206, cInf: 1.5 }, { f: 1265, cInf: 2 }, { f: 1346, cInf: 5 },
  { f: 1424, cInf: 5, focus: (f) => add(balto23(T(f)), LEAD, 0.8, 0) }, { f: 1504, cInf: 3 }, { f: 1590, cInf: 5 }, { f: 1650, cInf: 5 }, { f: 1714, cInf: 3 }, { f: 1798, cInf: 6 },
  { f: 1852, cInf: 3 }, { f: 1950, cInf: 4 }, { f: 2024, cInf: 3 }, { f: 2100, cInf: 4 }, { f: 2134, dur: 40, cInf: 1.5 },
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
