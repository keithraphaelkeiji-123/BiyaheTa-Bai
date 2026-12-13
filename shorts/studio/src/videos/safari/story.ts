// "Waka Waka 2027" South Africa tour promo (Biyahe Ta Bai Travel and Tours): timeline, places, cameras and lens,
// timed to the user's ElevenLabs voice (shorts/safari/voice/captions.json).
export const FPS = 30;
export const TOTAL = 2550; // 85.0 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// SAV = the savanna (road along x at z 0, the kopje at (14, 0, 12), the lion-walk path at z -30, Lesedi village at
// (60, 0, -40), the game lodge at (-60, 0, 40), the crater rim far around). AIR = the home airport (terminal facade at
// z 10 facing -z, runway along x at z -40). JOB = Johannesburg (the square at the origin, the statue at (0, 0, 9), the
// skyline beyond z 30, the Carnivore fire pit at (0, 0, -70)). CAPE = Cape Town (coast along z 0, sea to -z, the city
// z 15..110, Table Mountain centred at (0, 0, 190), Constantia at (140, 0, 60), Boulders at (-90, 0, 2), Cape Point
// rock at (-170, 0, -40), Seal Island at (-60, 0, -90), the hotel and bus at (10, 0, 6)). OFF = the agency office.
// FRONT = the agency storefront street.
export const SAV: V3 = [0, 0, 0];
export const AIR: V3 = [1200, 0, 0];
export const JOB: V3 = [-1200, 0, 0];
export const CAPE: V3 = [0, 0, 1400];
export const OFF: V3 = [0, 0, -1200];
export const FRONT: V3 = [600, 0, -1200];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Sv = (x: number, y: number, z: number) => h(SAV, x, y, z);
export const Ai = (x: number, y: number, z: number) => h(AIR, x, y, z);
export const Jb = (x: number, y: number, z: number) => h(JOB, x, y, z);
export const Cp = (x: number, y: number, z: number) => h(CAPE, x, y, z);
export const Of = (x: number, y: number, z: number) => h(OFF, x, y, z);
export const Fr = (x: number, y: number, z: number) => h(FRONT, x, y, z);
// sub-places
export const KOP: V3 = [14, 0, 12];
export const LW: V3 = [0, 0, -30];
export const VIL: V3 = [60, 0, -40];
export const LODGE: V3 = [-60, 0, 40];
export const ELE: V3 = [30, 0, 0];
export const CRN: V3 = [0, 0, -70];
export const CN: V3 = [140, 0, 60];
export const BB: V3 = [-90, 0, 2];
export const CG: V3 = [-170, 0, -40];
export const CG_TOP = 12;
export const SI: V3 = [-60, 0, -90];
export const HT: V3 = [10, 0, 6];
export const GP: V3 = [-55, 0, 8];
export const CAB0: V3 = [24, 19, 124];
export const CAB1: V3 = [32, 63, 157];
export const at = (base: V3, o: V3, x: number, y: number, z: number): V3 => [base[0] + o[0] + x, base[1] + o[1] + y, base[2] + o[2] + z];

// ---------------- word times (voice/captions.json) ----------------
export const T_TEN = 0.06, T_TWO = 1.23, T_ONE = 2.35, T_AFRICA = 3.3, T_ADV = 4.09, T_WAKA = 5.47, T_2027 = 6.37, T_FLIES = 7.2;
export const T_CEBU = 7.98, T_J17 = 8.69, T_DAVAO = 10.44, T_J22 = 11.15, T_QATAR = 11.86, T_FIRST = 13.62, T_JOBURG = 14.49;
export const T_WALK = 15.85, T_MANDELA = 16.73, T_DIG = 18.05, T_BEAST = 18.93, T_CARNI = 20.75, T_NEXT = 22.42, T_LWALK = 23.66;
export const T_LIONS = 24.12, T_UKU = 24.57, T_FEEL = 25.79, T_RHYTHM = 26.24, T_DANCE = 27.48, T_LESEDI = 28.16, T_SAFARI = 30.25;
export const T_SPEND = 31.77, T_LUX = 32.73, T_LODGE = 33.56, T_TWO4 = 34.28, T_DRIVES = 35.36, T_PILA = 36.54, T_ELE = 38.59;
export const T_ZEB = 39.27, T_MAYBE = 40.03, T_LION = 41.25, T_LTWO = 41.8, T_FLY = 42.6, T_CAPE = 43.46, T_RIDE = 44.43;
export const T_CABLE = 44.86, T_TABLE = 45.67, T_TASTE = 46.66, T_GROOT = 47.31, T_SEE = 48.28, T_CITY = 49.32, T_HELI = 50.12;
export const T_HI = 51.29, T_PENG = 52.2, T_BOULD = 52.82, T_STAND = 53.68, T_GOOD = 54.82, T_HOPE = 55.36, T_CRUISE = 55.82;
export const T_SEAL = 56.5, T_INCL = 57.7, T_FLIGHTS = 58.19, T_HOTELS = 58.75, T_TOURS = 59.09, T_MEALS = 59.69, T_ENG = 60.29;
export const T_FIL = 61.91, T_ESC = 62.74, T_PRICES = 63.24, T_PRICE = 64.8, T_DOLLARS = 66.21, T_PERSON = 67.36, T_GROUPS = 68.5;
export const T_35 = 69.33, T_VISA = 71.64, T_INS = 72.1, T_TIPS = 72.77, T_TAXES = 73.5, T_EXTRA = 74.7, T_SEATS = 75.6;
export const T_LIMITED = 76.05, T_INQ = 77.03, T_BOOK = 79.13, T_BIYAHE = 80.12, T_TOURS2 = 81.54, T_LETS = 82.19, T_AFR2 = 82.58;
export const T_TOGETHER = 83.26;

// ---------------- moving things ----------------
/** S1 jeep x along the road */
export const jeep1X = (t: number) => -15 + 9.5 * t;
/** S4 the airliner's take-off run: x, height, nose-up pitch */
export const planeRun = (t: number): [number, number, number] => {
  const x = -75 + 42 * (t - 11.17), y = Math.max(0, x + 18) ** 1.25 * 0.1;
  return [x, y, x > -18 ? -Math.min(0.16, (x + 18) * 0.02) : 0];
};
/** S5 the airliner over the Johannesburg skyline */
export const planeJob = (t: number): V3 => Jb(-70 + 24 * (t - 13.33), 62 - 5 * (t - 13.33), -20);
/** S6 the group walking across the square */
export const walkX = (t: number) => -5.2 + 1.15 * (t - 15.67);
/** S8 the lion walk */
export const lwX = (t: number) => -3.2 + 0.9 * (t - 22.17);
/** S10 the jeep bursting out of the grass */
export const jeep10X = (t: number) => -24 + 11.5 * (t - 29.5);
/** S12 / S13 the game drive */
export const jeep12X = (t: number) => -14 + 6.5 * (t - 34.33);
/** S15 the airliner over the sea to Table Mountain */
export const planeCape = (t: number): V3 => Cp(-30, 44, -170 + 38 * (t - 42.6));
/** S16 the cable car's progress up the cable, 0..1 */
export const cabU = (t: number) => 0.16 + 0.34 * clamp01((t - 44.3) / 2.4);
export const cabPos = (t: number): V3 => { const u = cabU(t); return Cp(lerp(CAB0[0], CAB1[0], u), lerp(CAB0[1], CAB1[1], u) - 2.4, lerp(CAB0[2], CAB1[2], u)); };
/** S18 the helicopter over the city */
export const heliPos = (t: number): V3 => Cp(-40 + 13 * (t - 48.17), 42 + 2 * Math.sin(t * 1.3), 20 + 6 * (t - 48.17));
/** S29 the final jeep */
export const jeep29X = (t: number) => -8 + 4.2 * (t - 82.07);

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "sav" | "air" | "job" | "cape" | "office" | "front";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 68, light: "golden", set: "sav", sunAz: 145, sunEl: 12 }, // hook: the jeep tears past, flag up
  { id: 2, a: 68, b: 163, light: "golden", set: "sav", sunAz: 20, sunEl: 7 }, // the lion roars on the kopje; pull back wide
  { id: 3, a: 163, b: 335, light: "day", set: "air", sunAz: 140, sunEl: 45 }, // the airport and the departures board
  { id: 4, a: 335, b: 400, light: "day", set: "air", sunAz: 120, sunEl: 40 }, // low: the airliner roars off the runway
  { id: 5, a: 400, b: 470, light: "day", set: "job", sunAz: 130, sunEl: 35 }, // aerial: over the Johannesburg skyline
  { id: 6, a: 470, b: 540, light: "day", set: "job", sunAz: 150, sunEl: 45 }, // tracking: the group crosses the square
  { id: 7, a: 540, b: 665, light: "lamp", set: "job", sunAz: 160, sunEl: 30 }, // night: the fire pit, the feast
  { id: 8, a: 665, b: 772, light: "day", set: "sav", sunAz: 130, sunEl: 40 }, // tracking: walking with lions
  { id: 9, a: 772, b: 885, light: "golden", set: "sav", sunAz: 40, sunEl: 10 }, // low: the dancers and the drums
  { id: 10, a: 885, b: 950, light: "day", set: "sav", sunAz: 120, sunEl: 40 }, // the jeep bursts out of the grass
  { id: 11, a: 950, b: 1030, light: "golden", set: "sav", sunAz: 150, sunEl: 10 }, // dusk: the luxury lodge
  { id: 12, a: 1030, b: 1150, light: "day", set: "sav", sunAz: 140, sunEl: 40 }, // aerial: the crater, the game drive
  { id: 13, a: 1150, b: 1228, light: "day", set: "sav", sunAz: 120, sunEl: 40 }, // elephants and zebras
  { id: 14, a: 1228, b: 1278, light: "day", set: "sav", sunAz: 80, sunEl: 30 }, // low close: a lion steps out
  { id: 15, a: 1278, b: 1330, light: "day", set: "cape", sunAz: 130, sunEl: 40 }, // chase: the airliner to Table Mountain
  { id: 16, a: 1330, b: 1395, light: "day", set: "cape", sunAz: 120, sunEl: 40 }, // tracking: the cable car climbs
  { id: 17, a: 1395, b: 1445, light: "golden", set: "cape", sunAz: 150, sunEl: 14 }, // close: wine at Groot Constantia
  { id: 18, a: 1445, b: 1535, light: "day", set: "cape", sunAz: 130, sunEl: 40 }, // chase: the helicopter over the city
  { id: 19, a: 1535, b: 1605, light: "day", set: "cape", sunAz: 110, sunEl: 40 }, // low: penguins at Boulders
  { id: 20, a: 1605, b: 1670, light: "day", set: "cape", sunAz: 130, sunEl: 40 }, // wide in: the Cape of Good Hope
  { id: 21, a: 1670, b: 1728, light: "day", set: "cape", sunAz: 140, sunEl: 40 }, // the boat to Seal Island
  { id: 22, a: 1728, b: 1810, light: "day", set: "cape", sunAz: 120, sunEl: 40 }, // the tour bus: what's included
  { id: 23, a: 1810, b: 1895, light: "day", set: "cape", sunAz: 110, sunEl: 40 }, // close: the guide and our escort
  { id: 24, a: 1895, b: 2040, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // the office: the price board
  { id: 25, a: 2040, b: 2145, light: "golden", set: "cape", sunAz: 50, sunEl: 12 }, // crane back: the big group photo
  { id: 26, a: 2145, b: 2265, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // top-down: not included
  { id: 27, a: 2265, b: 2305, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // low key: the seat chart
  { id: 28, a: 2305, b: 2462, light: "day", set: "front", sunAz: 120, sunEl: 45 }, // the storefront and its sign
  { id: 29, a: 2462, b: TOTAL, light: "golden", set: "sav", sunAz: 140, sunEl: 10 }, // finale: everyone cheers into the sun
];
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).map((s) => s.a);
export const FLASH_AT = -100;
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
const add = (a: V3, x: number, y: number, z: number): V3 => [a[0] + x, a[1] + y, a[2] + z];
const K = (x: number, y: number, z: number) => at(SAV, KOP, x, y, z);
const Lw = (x: number, y: number, z: number) => at(SAV, LW, x, y, z);
const Vl = (x: number, y: number, z: number) => at(SAV, VIL, x, y, z);
const Lo = (x: number, y: number, z: number) => at(SAV, LODGE, x, y, z);
const El = (x: number, y: number, z: number) => at(SAV, ELE, x, y, z);
const Cr = (x: number, y: number, z: number) => at(JOB, CRN, x, y, z);
const Cn = (x: number, y: number, z: number) => at(CAPE, CN, x, y, z);
const Bb = (x: number, y: number, z: number) => at(CAPE, BB, x, y, z);
const Cg = (x: number, y: number, z: number) => at(CAPE, CG, x, y, z);
const Si = (x: number, y: number, z: number) => at(CAPE, SI, x, y, z);
const Ht = (x: number, y: number, z: number) => at(CAPE, HT, x, y, z);
const Gp = (x: number, y: number, z: number) => at(CAPE, GP, x, y, z);

// 1 hook: low by the road, the jeep tears past into the low sun, the escort's flag up
const S1 = (f: number) => { const x = jeep1X(T(f)); return { pos: Sv(x + 6.5 - 1.2 * T(f), 1.0, -7.2), look: Sv(x + 0.6, 1.7, 0), fov: 50, roll: 0.05 } as Shot; };
// 2 the lion on the kopje: close on the roar, then a fast pull back to the wide golden savanna
const S2 = (f: number) => run([{ f: 68, s: (g) => dolly(K(4.0, 6.4, -6.4), K(0.2, 4.3, 0), pushK(g, 68, 0.003), { fov: 42, roll: -0.03 }) },
  { f: 128, dur: 34, s: () => ({ pos: K(10, 7, -24), look: K(-3, 3.2, 8), fov: 56, roll: 0 }) }], f);
// 3 the airport: wide establishing past the parked jet, then over the escort's shoulder onto the departures board
const S3 = (f: number) => run([{ f: 163, s: (g) => crane(g, 163, 70, Ai(13, 3.4, -7), Ai(-1, 3.4, 8), Ai(6, 2.2, -1.5), Ai(-2.4, 2.9, 8), 58, 50) },
  { f: 226, dur: 34, s: (g) => dolly(Ai(-2.9, 2.2, 0.6), Ai(-2.9, 3.0, 9.8), pushK(g, 226, 0.0009), { fov: 50, roll: 0.02 }) }], f);
// 4 low on the runway: the airliner thunders past and lifts off
const S4 = (f: number) => { const [x, y] = planeRun(T(f)); return { pos: Ai(6, 0.35, -28), look: Ai(lerp(x, 6, 0.25), y + 3.2, -40), fov: 58, roll: -0.04 } as Shot; };
// 5 aerial chase over the Johannesburg skyline
const S5 = (f: number) => { const p = planeJob(T(f)); return { pos: add(p, -30, 13, -30), look: add(p, 14, -26, 40), fov: 56, roll: 0.05 } as Shot; };
// 6 tracking the group across the square, the statue towering behind
const S6 = (f: number) => { const x = walkX(T(f)); return { pos: Jb(x + 2.6, 1.0, -5.4), look: Jb(x + 1.7, 3.0, 4), fov: 54, roll: 0.02 } as Shot; };
// 7 night: low on the fire pit and its skewers, then across to the table where the meat is carved
const S7 = (f: number) => run([{ f: 540, s: (g) => dolly(Cr(-2.6, 1.6, -4.2), Cr(0, 0.9, 0.3), pushK(g, 540, 0.004), { fov: 48, roll: 0.03 }) },
  { f: 588, dur: 26, s: (g) => dolly(Cr(1.0, 1.55, -1.8), Cr(3.3, 1.25, 1.5), pushK(g, 588, 0.003), { fov: 44, roll: -0.02 }) }], f);
// 8 tracking with the lion walk, low past the lions
const S8 = (f: number) => { const x = lwX(T(f)); return { pos: Lw(x + 3.4, 0.6, -4.6), look: Lw(x + 0.1, 1.15, 0), fov: 52, roll: -0.02 } as Shot; };
// 9 low through the dust at the dancers; a slow orbit
const S9 = (f: number) => crane(f, 772, 113, Vl(-2.0, 0.55, -3.4), Vl(0, 1.5, 1.6), Vl(1.7, 0.7, -3.2), Vl(0.2, 1.55, 1.6), 50, 46, 0.03);
// 10 low on the road: the jeep bursts out of the grass at the lens
const S10 = (f: number) => { const x = jeep10X(T(f)); return { pos: Sv(7.5, 0.45, 1.6), look: Sv(Math.min(x, 4), 1.1, 0), fov: 50, roll: 0.03 } as Shot; };
// 11 dusk: the lodge, lamps on, pool aglow
const S11 = (f: number) => crane(f, 950, 80, Lo(-12, 6, -24), Lo(0, 2.4, 0), Lo(-5, 2.6, -13), Lo(0.5, 2.2, 0), 54, 48, 0.02);
// 12 aerial over the crater, then down to the jeep on the road
const S12 = (f: number) => run([{ f: 1030, s: (g) => crane(g, 1030, 70, Sv(-110, 120, -170), Sv(0, 0, 20), Sv(-60, 60, -95), Sv(5, 0, 10), 56, 54) },
  { f: 1095, dur: 50, s: (g) => { const x = jeep12X(T(g)); return { pos: Sv(x - 7, 3.6, -8), look: Sv(x + 1, 1.2, 0), fov: 50, roll: 0.02 }; } }], f);
// 13 elephants cross in front of the parked jeep; the tourists' phones are up
const S13 = (f: number) => dolly(El(4.2, 1.1, 13), El(0, 1.9, 0), pushK(f, 1150, 0.002), { fov: 52, roll: -0.02 });
// 14 low close: a lion steps out of the grass
const S14 = (f: number) => dolly(El(-0.4, 0.42, 10.2), El(-2.4, 0.9, 5.2), pushK(f, 1228, 0.004), { fov: 46, roll: 0.04 });
// 15 chase: the airliner over the sea toward Table Mountain
const S15 = (f: number) => { const p = planeCape(T(f)); return { pos: add(p, 12, 6, -26), look: add(p, -4, -8, 60), fov: 54, roll: -0.05 } as Shot; };
// 16 tracking beside the cable car as it climbs, the city below
const S16 = (f: number) => { const c = cabPos(T(f)), k = clamp01((f - 1330) / 65), e = k * k * (3 - 2 * k);
  return { pos: add(c, -4.2 - 2.6 * e, -1.4 - 2.2 * e, -8.5 - 7 * e), look: add(c, 0.3, 3.0 + 2.2 * e, 5), fov: 54, roll: 0.04 - 0.03 * e } as Shot; };
// 17 low close: glasses up at Groot Constantia
const S17 = (f: number) => dolly(Cn(1.6, 1.3, -8.6), Cn(0, 2.5, 3), pushK(f, 1395, 0.004), { fov: 50, roll: -0.03 });
// 18 chase: the helicopter over the city to the mountain
const S18 = (f: number) => { const p = heliPos(T(f)); return { pos: add(p, -3.0, 5.2, -18.5), look: add(p, 4.8, -2.6, 18), fov: 66, roll: 0.04 } as Shot; };
// 19 low on the sand among the penguins
const S19 = (f: number) => dolly(Bb(3.4, 0.38, -0.6), Bb(-2, 0.75, 1.0), pushK(f, 1535, 0.003), { fov: 46, roll: 0.02 });
// 20 wide over the sea to the cliff, then in to the group by the sign
const S20 = (f: number) => run([{ f: 1605, s: (g) => crane(g, 1605, 40, Cg(22, 11, -36), Cg(0, 10, 0), Cg(8, 14.5, -16), Cg(0, 13, -2), 52, 48) },
  { f: 1636, dur: 30, s: () => ({ pos: Cg(1.8, CG_TOP + 1.5, -8.5), look: Cg(0, CG_TOP + 1.5, -2.2), fov: 46, roll: 0 }) }], f);
// 21 low over the water by the boat, the seal rock ahead
const S21 = (f: number) => dolly(Si(4.2, 3.3, 6.0), Si(-1.2, 0.9, -8), pushK(f, 1670, 0.002), { fov: 52, roll: 0.03 * Math.sin(T(f) * 3) });
// 22 the tour bus at the hotel: the escort ticks off what's included
const S22 = (f: number) => dolly(Ht(7.5, 1.5, -8.5), Ht(1.5, 2.1, 0), pushK(f, 1728, 0.002), { fov: 50, roll: 0.02 });
// 23 close: the guide, then a track across to our escort with the flag
const S23 = (f: number) => run([{ f: 1810, s: () => ({ pos: Ht(-1.9, 1.5, -6.0), look: Ht(-1.3, 1.75, -2.6), fov: 40, roll: -0.02 }) },
  { f: 1848, dur: 26, s: () => ({ pos: Ht(0.8, 1.2, -5.8), look: Ht(0.45, 1.85, -2.8), fov: 40, roll: 0.03 }) }], f);
// 24 the office: push in on the price board as the escort reveals it
const S24 = (f: number) => run([{ f: 1895, s: (g) => crane(g, 1895, 60, Of(2.6, 1.75, -4.2), Of(-1.4, 1.5, 3.4), Of(0.6, 1.6, -1.6), Of(-2.2, 1.55, 3.4), 50, 46) },
  { f: 1960, dur: 40, s: (g) => dolly(Of(-1.0, 1.45, 0.8), Of(-2.5, 1.33, 3.3), pushK(g, 1960, 0.0015), { fov: 44 }) }], f);
// 25 the big group photo: close on the escort, then a crane back to all of them under the mountain
const S25 = (f: number) => run([{ f: 2040, s: () => ({ pos: Gp(0.3, 1.45, -3.6), look: Gp(0, 1.7, 0), fov: 44, roll: 0 }) },
  { f: 2056, dur: 44, s: (g) => crane(g, 2056, 89, Gp(0, 3.2, -10), Gp(0, 2.2, 3), Gp(0, 4.2, -13), Gp(0, 3.2, 3), 52, 54) }], f);
// 26 top-down macro on the desk: the passport and the NOT INCLUDED card
const S26 = (f: number) => { const u = glide((f - 2145) / 120); return { pos: Of(0.27 - 0.07 * u, 2.5 - 0.2 * u, 2.1), look: Of(0.27 - 0.07 * u, 0.85, 2.4), fov: 46, roll: 0.08 - 0.06 * u } as Shot; };
// 27 low key: the seat chart and the escort's face
const S27 = (f: number) => dolly(Of(1.1, 1.55, 2.4), Of(2.4, 2.0, 5.9), pushK(f, 2265, 0.006), { fov: 46, roll: -0.04 });
// 28 the storefront: wide down the street, then low up to the sign
const S28 = (f: number) => run([{ f: 2305, s: (g) => crane(g, 2305, 70, Fr(14, 7, -18), Fr(0, 3, 6), Fr(7, 3.2, -15), Fr(0.6, 3.4, 6), 56, 56) },
  { f: 2372, dur: 34, s: (g) => dolly(Fr(3.6, 1.6, -15.5), Fr(1.4, 3.4, 6), pushK(g, 2372, 0.0006), { fov: 62, roll: 0.02 }) }], f);
// 29 finale: beside the jeep full of cheering travellers, then a crane up into the sunset
const S29 = (f: number) => run([{ f: 2462, s: (g) => { const x = jeep29X(T(g)); return { pos: Sv(x + 3.4, 1.35, -4.0), look: Sv(x, 1.7, 0), fov: 46, roll: 0.02 }; } },
  { f: 2492, dur: 56, s: (g) => { const x = jeep29X(T(g)); return { pos: Sv(x + 9, 9, -18), look: Sv(x - 3, 3.2, 16), fov: 56, roll: 0 }; } }], f);

const ALL = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23, S24, S25, S26, S27, S28, S29];
const CAMS: Record<number, Key[]> = Object.fromEntries(ALL.map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_ADV - 0.3, 0.9], [T_QATAR, 0.7], [T_SAFARI, 0.9], [T_LION + 0.1, 0.6], [T_TASTE + 0.1, 0.25], [T_PRICE, 0.4],
  [T_35, 0.35], [T_LIMITED, 0.4], [T_BIYAHE, 0.4], [T_AFR2, 0.5]];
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
  { f: 0, cInf: 3 }, { f: 68, cInf: 6 }, { f: 128, dur: 30, cInf: 1 }, { f: 163, cInf: 1 }, { f: 226, dur: 30, cInf: 4 }, { f: 335, cInf: 1 },
  { f: 400, cInf: 0.5 }, { f: 470, cInf: 2 }, { f: 540, cInf: 6 }, { f: 665, cInf: 3 }, { f: 772, cInf: 4 }, { f: 885, cInf: 2 },
  { f: 950, cInf: 1.5 }, { f: 1030, cInf: 0.5 }, { f: 1095, dur: 40, cInf: 2 }, { f: 1150, cInf: 2.5 }, { f: 1228, cInf: 6 },
  { f: 1278, cInf: 0.5 }, { f: 1330, cInf: 1 }, { f: 1395, cInf: 6 }, { f: 1445, cInf: 0.5 }, { f: 1535, cInf: 5 }, { f: 1605, cInf: 1 },
  { f: 1636, dur: 30, cInf: 3 }, { f: 1670, cInf: 2 }, { f: 1728, cInf: 2 }, { f: 1810, cInf: 6 }, { f: 1895, cInf: 3 }, { f: 2040, cInf: 5 },
  { f: 2056, dur: 40, cInf: 1.5 }, { f: 2145, cInf: 3 }, { f: 2265, cInf: 6 }, { f: 2305, cInf: 1 }, { f: 2372, dur: 30, cInf: 3 }, { f: 2462, cInf: 4 },
  { f: 2492, dur: 50, cInf: 1 },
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
