// "Tales of Lapland 2027" tour promo (Biyahe Ta Bai Travel and Tours): timeline, places, cameras and lens,
// timed to the user's own voice (shorts/lapland/voice/words.json, forced alignment).
export const FPS = 30;
export const TOTAL = 3623; // 120.764 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// ARC = Arctic Lapland (one snowy world): the glass cabins at CB, the trail arch at AR, the three-country signpost at SP,
// Santa Claus Village at SC (Arctic Circle line along x at SC z -6), the long sled trail along x at z 150 (TRZ), the
// campfire and kota at FC, the Icehotel vault at IH, the Abisko viewpoint at AB (Lapporten far to +z), the log hotel at LH.
// FJ = the fjords: Kirkenes sea ice at KC, Narvik town on the shore and the cable car NB -> NT. CITY = Helsinki's square
// (HEL), Oslo (PAL, AKE, OPE, VIG) and the shopping street SHOP. AIR = Cebu airport. SKY = above the clouds.
// OFF = the agency office. HUT = the warm wooden hut (sauna corner, dining table). FRONT = the agency storefront street.
export const ARC: V3 = [0, 0, 0];
export const AIR: V3 = [3000, 0, 0];
export const CITY: V3 = [-3000, 0, 0];
export const FJ: V3 = [0, 0, 3000];
export const SKY: V3 = [3000, 0, 3000];
export const OFF: V3 = [0, 0, -3000];
export const FRONT: V3 = [600, 0, -3000];
export const HUT: V3 = [-600, 0, -3000];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Ac = (x: number, y: number, z: number) => h(ARC, x, y, z);
export const Ai = (x: number, y: number, z: number) => h(AIR, x, y, z);
export const Ci = (x: number, y: number, z: number) => h(CITY, x, y, z);
export const Fj = (x: number, y: number, z: number) => h(FJ, x, y, z);
export const Sk = (x: number, y: number, z: number) => h(SKY, x, y, z);
export const Of = (x: number, y: number, z: number) => h(OFF, x, y, z);
export const Fr = (x: number, y: number, z: number) => h(FRONT, x, y, z);
export const Hu = (x: number, y: number, z: number) => h(HUT, x, y, z);
// sub-places (local to their set)
export const CB: V3 = [0, 0, 0];
export const AR: V3 = [0, 0, -70];
export const SP: V3 = [-40, 0, -50];
export const SC: V3 = [120, 0, -60];
export const TRZ = 150;
export const FC: V3 = [-80, 0, 60];
export const IH: V3 = [-70, 0, -170];
export const AB: V3 = [0, 0, 320];
export const LH: V3 = [80, 0, 80];
export const KC: V3 = [-150, 0, -40];
export const NB: V3 = [60, 3, 40];
export const NT: V3 = [96, 118, 250];
export const HEL: V3 = [0, 0, 0];
export const PAL: V3 = [-200, 0, -300];
export const AKE: V3 = [0, 0, -300];
export const OPE: V3 = [200, 0, -300];
export const VIG: V3 = [400, 0, -300];
export const SHOP: V3 = [0, 0, 300];
export const at = (base: V3, o: V3, x: number, y: number, z: number): V3 => [base[0] + o[0] + x, base[1] + o[1] + y, base[2] + o[2] + z];

// ---------------- word times (voice/words.json) ----------------
export const T_GREEN = 2.06, T_DANCE = 3.91, T_FROM = 4.95, T_ARCTIC = 6.9, T_THIS = 8.23, T_2027 = 9.92, T_TWELVE = 11.34;
export const T_NOR = 12.44, T_SWE = 13.01, T_FIN = 13.73, T_FLYING = 14.46, T_CEBU2 = 15.02, T_EMI = 15.87, T_TRIP = 16.89;
export const T_MAR = 17.75, T_17 = 18.68, T_HEL = 19.82, T_TOUR = 21.74, T_NORTH = 22.76, T_ROV = 23.89, T_SANTA = 25.0;
export const T_VIL = 27.24, T_CROSS = 28.27, T_CERT = 30.1, T_SAAR = 31.72, T_REIN = 33.24, T_SLEDGE = 34.3, T_HUNT = 35.72;
export const T_MARSH = 37.47, T_FIRE = 38.88, T_INARI = 39.89, T_HUSK = 41.15, T_SNOW = 42.51, T_NORWAY = 43.73, T_CRAB = 45.04;
export const T_KIRK = 46.34, T_YES = 47.37, T_LUNCH = 48.98, T_LEVI = 50.3, T_SAUNA = 51.84, T_RACE = 53.04, T_SNOWMO = 53.74;
export const T_KIRU = 55.06, T_STEP = 56.21, T_ICE = 57.66, T_CHASE = 58.96, T_AGAIN = 59.77, T_PHOTO = 60.87, T_ABI = 61.81;
export const T_RIDE = 63.09, T_CABLE = 64.18, T_NARV = 65.74, T_OSLO = 66.7, T_PALACE = 67.83, T_AKER = 68.95, T_OPERA = 70.44;
export const T_VIGE = 71.34, T_AFTER = 72.65, T_SHOP = 74.08, T_HOME = 74.95, T_NIGHT = 76.36, T_GLASS = 77.98, T_SKY = 79.67;
export const T_BED = 80.98, T_INCL = 81.89, T_INTL = 82.82, T_HELS2 = 84.65, T_ROV2 = 85.41, T_NARV2 = 86.51, T_OSLO2 = 87.02;
export const T_NINE = 87.96, T_MEALS = 89.29, T_TOURS = 90.8, T_ENG = 92.66, T_FIL = 94.38, T_PRICES = 96.24, T_5588 = 97.06;
export const T_DOLL = 99.26, T_40 = 100.55, T_20 = 102.51, T_RUN = 103.9, T_VISA = 104.69, T_TIPS = 105.33, T_INS = 106.24;
export const T_WATER = 107.34, T_TAXES = 108.22, T_EXTRA = 108.82, T_SNOWACT = 109.79, T_WEATHER = 111.5, T_SEATS = 112.27;
export const T_LIMITED = 112.72, T_CEBU3 = 113.23, T_INQ = 114.11, T_BIYAHE = 115.04, T_TOURS2 = 116.49, T_BECAUSE = 117.26;
export const T_LIGHTS = 117.91, T_SEE = 118.63, T_EYES = 120.08;

// ---------------- moving things ----------------
/** S2 the airliner's take-off run at Cebu: x, height, nose-up pitch */
export const planeRun = (t: number): [number, number, number] => {
  const x = -70 + 40 * (t - 4.87), y = Math.max(0, x + 14) ** 1.25 * 0.1;
  return [x, y, x > -14 ? -Math.min(0.16, (x + 14) * 0.02) : 0];
};
/** S28 the airliner landing at Cebu (rolls out along +x) */
export const planeLand = (t: number): [number, number, number] => {
  const x = -60 + 34 * (t - 74.83), y = Math.max(0, -(x - 2)) ** 1.2 * 0.16;
  return [x, y, x < 2 ? -0.05 : 0];
};
/** S5 the airliner above the clouds */
export const planeSky = (t: number): V3 => Sk(-30 + 36 * (t - 14.4), 34 + 1.2 * Math.sin(t * 0.9), 0);
/** S8 the plane north over the forest */
export const planeNorth = (t: number): V3 => Ac(-70 + 40 * (t - 22.7), 70, -330);
/** S3 the group walking under the arch (local z of the leader, walking toward -z) */
export const archZ = (t: number) => 4.4 - 1.5 * (t - 8.17);
/** S11 the reindeer sledge x on the trail */
export const rdX = (t: number) => -14 + 5.2 * (t - 31.67);
/** S14 the husky sled x */
export const hkX = (t: number) => 60 + 7.5 * (t - 39.73);
/** S18 the snowmobile x */
export const smX = (t: number) => -60 + 15 * (t - 53.0);
/** S12 the group walking out to hunt the lights (local z at FC, toward -z) */
export const huntZ = (t: number) => -5 - 1.1 * (t - 34.67);
/** S22 the cable car's progress, 0..1 */
export const cabU = (t: number) => 0.12 + 0.5 * clamp01((t - 62.6) / 3.8);
export const cabPos = (t: number): V3 => { const u = cabU(t); return Fj(lerp(NB[0], NT[0], u), lerp(NB[1], NT[1], u) - 2.4, lerp(NB[2], NT[2], u)); };
/** S27 shoppers along the street (toward -z) */
export const shopZ = (t: number) => 6 - 1.3 * (t - 72.53);

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "arc" | "air" | "city" | "fj" | "sky" | "office" | "hut" | "front";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 146, light: "night", set: "arc", sunAz: 150, sunEl: 30 }, // hook: the aurora wakes over the glass cabins
  { id: 2, a: 146, b: 245, light: "day", set: "air", sunAz: 120, sunEl: 40 }, // Cebu: the airliner lifts off
  { id: 3, a: 245, b: 338, light: "golden", set: "arc", sunAz: 10, sunEl: 8 }, // the trail arch: TALES OF LAPLAND 2027
  { id: 4, a: 338, b: 432, light: "day", set: "arc", sunAz: 130, sunEl: 22 }, // the three-country signpost
  { id: 5, a: 432, b: 505, light: "golden", set: "sky", sunAz: 30, sunEl: 8 }, // above the clouds
  { id: 6, a: 505, b: 592, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // the calendar: March 6 to 17
  { id: 7, a: 592, b: 681, light: "day", set: "city", sunAz: 140, sunEl: 25 }, // Helsinki: the white cathedral
  { id: 8, a: 681, b: 748, light: "day", set: "arc", sunAz: 120, sunEl: 20 }, // flying north over the snow forest
  { id: 9, a: 748, b: 850, light: "golden", set: "arc", sunAz: 150, sunEl: 9 }, // Santa Claus Village
  { id: 10, a: 850, b: 950, light: "golden", set: "arc", sunAz: 60, sunEl: 9 }, // over the Arctic Circle; certificate
  { id: 11, a: 950, b: 1040, light: "day", set: "arc", sunAz: 110, sunEl: 18 }, // the reindeer sledge
  { id: 12, a: 1040, b: 1100, light: "night", set: "arc", sunAz: 150, sunEl: 30 }, // hunting the lights
  { id: 13, a: 1100, b: 1192, light: "night", set: "arc", sunAz: 150, sunEl: 30 }, // marshmallows by the fire
  { id: 14, a: 1192, b: 1300, light: "day", set: "arc", sunAz: 120, sunEl: 18 }, // the husky team
  { id: 15, a: 1300, b: 1410, light: "day", set: "fj", sunAz: 130, sunEl: 15 }, // Kirkenes: king crab from the ice
  { id: 16, a: 1410, b: 1495, light: "lamp", set: "hut", sunAz: 120, sunEl: 40 }, // the crab is lunch
  { id: 17, a: 1495, b: 1590, light: "lamp", set: "hut", sunAz: 120, sunEl: 40 }, // the sauna
  { id: 18, a: 1590, b: 1646, light: "day", set: "arc", sunAz: 100, sunEl: 16 }, // the snowmobile
  { id: 19, a: 1646, b: 1760, light: "night", set: "arc", sunAz: 150, sunEl: 30 }, // the Icehotel
  { id: 20, a: 1760, b: 1822, light: "night", set: "arc", sunAz: 150, sunEl: 30 }, // chasing the lights again
  { id: 21, a: 1822, b: 1885, light: "day", set: "arc", sunAz: 120, sunEl: 16 }, // Abisko photo stop
  { id: 22, a: 1885, b: 1992, light: "day", set: "fj", sunAz: 120, sunEl: 20 }, // Narvik cable car
  { id: 23, a: 1992, b: 2068, light: "day", set: "city", sunAz: 140, sunEl: 25 }, // Oslo: the Royal Palace
  { id: 24, a: 2068, b: 2113, light: "day", set: "city", sunAz: 120, sunEl: 25 }, // Akershus Fortress
  { id: 25, a: 2113, b: 2140, light: "day", set: "city", sunAz: 130, sunEl: 25 }, // the Opera House
  { id: 26, a: 2140, b: 2176, light: "day", set: "city", sunAz: 120, sunEl: 25 }, // Vigeland Park
  { id: 27, a: 2176, b: 2245, light: "golden", set: "city", sunAz: 20, sunEl: 10 }, // shopping
  { id: 28, a: 2245, b: 2285, light: "day", set: "air", sunAz: 120, sunEl: 40 }, // home to Cebu
  { id: 29, a: 2285, b: 2455, light: "night", set: "arc", sunAz: 150, sunEl: 30 }, // the glass roof cabin
  { id: 30, a: 2455, b: 2630, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // the route map: what's included
  { id: 31, a: 2630, b: 2676, light: "golden", set: "arc", sunAz: 160, sunEl: 8 }, // nine hotel nights
  { id: 32, a: 2676, b: 2722, light: "lamp", set: "hut", sunAz: 120, sunEl: 40 }, // meals
  { id: 33, a: 2722, b: 2785, light: "day", set: "arc", sunAz: 120, sunEl: 18 }, // tours and entrances
  { id: 34, a: 2785, b: 2885, light: "day", set: "city", sunAz: 120, sunEl: 25 }, // the guide and our escort
  { id: 35, a: 2885, b: 3063, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // the price board
  { id: 36, a: 3063, b: 3139, light: "golden", set: "arc", sunAz: 30, sunEl: 8 }, // at least 20 people
  { id: 37, a: 3139, b: 3290, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // not included
  { id: 38, a: 3290, b: 3366, light: "day", set: "arc", sunAz: 120, sunEl: 15 }, // snowstorm: weather changes plans
  { id: 39, a: 3366, b: 3420, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // seats are limited
  { id: 40, a: 3420, b: 3516, light: "day", set: "front", sunAz: 120, sunEl: 45 }, // the storefront
  { id: 41, a: 3516, b: TOTAL, light: "night", set: "arc", sunAz: 150, sunEl: 30 }, // finale: the lights, with your own eyes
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
/** aurora strength 0..1 for a night shot at time t (world.ts draws the curtains, cast.ts tints faces) */
export const auroraAt = (id: number, t: number) => {
  if (id === 1) return 0.15 + 0.85 * smooth((t - T_GREEN + 0.5) / 1.2);
  if (id === 12 || id === 13 || id === 20 || id === 29 || id === 41) return 1;
  if (id === 19) return 0.55;
  return 0;
};
/** how hard the aurora dances (swirl speed multiplier) */
export const auroraDance = (id: number, t: number) => (id === 1 ? 0.25 + 1.2 * smooth((t - T_DANCE + 0.3) / 0.8) : id === 41 ? 1.1 : 0.8);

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
const Cb = (x: number, y: number, z: number) => at(ARC, CB, x, y, z);
const Ar = (x: number, y: number, z: number) => at(ARC, AR, x, y, z);
const Sp = (x: number, y: number, z: number) => at(ARC, SP, x, y, z);
const Sc = (x: number, y: number, z: number) => at(ARC, SC, x, y, z);
const Tr = (x: number, y: number, z: number) => Ac(x, y, TRZ + z);
const Fc = (x: number, y: number, z: number) => at(ARC, FC, x, y, z);
const Ih = (x: number, y: number, z: number) => at(ARC, IH, x, y, z);
const Ab = (x: number, y: number, z: number) => at(ARC, AB, x, y, z);
const Lh = (x: number, y: number, z: number) => at(ARC, LH, x, y, z);
const Kc = (x: number, y: number, z: number) => at(FJ, KC, x, y, z);
const He = (x: number, y: number, z: number) => at(CITY, HEL, x, y, z);
const Pa = (x: number, y: number, z: number) => at(CITY, PAL, x, y, z);
const Ak = (x: number, y: number, z: number) => at(CITY, AKE, x, y, z);
const Op = (x: number, y: number, z: number) => at(CITY, OPE, x, y, z);
const Vg = (x: number, y: number, z: number) => at(CITY, VIG, x, y, z);
const Sh = (x: number, y: number, z: number) => at(CITY, SHOP, x, y, z);

// 1 hook: low behind the escort's shoulder, the sky over the glass cabin turns green; crane up as the lights dance
const S1 = (f: number) => run([{ f: 0, s: (g) => crane(g, 0, 140, Cb(1.6, 1.15, -9.6), Cb(0.2, 3.2, 6), Cb(3.2, 2.6, -15.5), Cb(0, 9.5, 20), 50, 58, 0.03) }], f);
// 2 Cebu: low on the runway edge, the airliner thunders past and lifts off over the palms
const S2 = (f: number) => { const [x, y] = planeRun(T(f)); return { pos: Ai(4, 0.4, -27), look: Ai(lerp(x, 4, 0.3), y + 3.4, -40), fov: 58, roll: -0.04 } as Shot; };
// 3 the trail arch into the low sun: the group walks toward us under TALES OF LAPLAND 2027; push in on the sign
const S3 = (f: number) => run([{ f: 245, s: (g) => crane(g, 245, 93, Ar(1.4, 1.3, -11.5), Ar(0, 2.6, 2), Ar(0.8, 1.9, -7.2), Ar(0, 3.2, 1), 54, 48, 0.02) }], f);
// 4 the signpost: low hero angle, the escort points to each arrow; slow orbit
const S4 = (f: number) => crane(f, 338, 94, Sp(2.4, 0.8, -6.4), Sp(0, 2.55, 0.2), Sp(-1.4, 1.0, -6.6), Sp(0, 2.65, 0.2), 52, 50, -0.03);
// 5 above the clouds: chase alongside the airliner, golden
const S5 = (f: number) => { const p = planeSky(T(f)); return { pos: add(p, -16, 7, -30), look: add(p, 10, -3, 10), fov: 52, roll: 0.06 } as Shot; };
// 6 the office: macro on the wall calendar, the marker circles 6 then 17
const S6 = (f: number) => dolly(Of(1.6, 1.85, 3.5), Of(2.35, 2.05, 5.95), pushK(f, 505, 0.004), { fov: 44, roll: -0.02 });
// 7 Helsinki: wide low on the square, the white cathedral up the steps, then in to the guide's group
const S7 = (f: number) => run([{ f: 592, s: (g) => crane(g, 592, 60, He(12, 2.2, -30), He(0, 14, 40), He(3.4, 1.5, -5.2), He(0.4, 3.2, 20), 58, 52, 0.02) },
  { f: 640, dur: 36, s: (g) => dolly(He(3.2, 1.5, -5.4), He(0.4, 1.8, 1.8), pushK(g, 640, 0.003), { fov: 50 }) }], f);
// 8 flying north: chase above and behind the plane over the snow forest
const S8 = (f: number) => { const p = planeNorth(T(f)); return { pos: add(p, -26, 12, -20), look: add(p, 12, -10, 8), fov: 54, roll: -0.05 } as Shot; };
// 9 Santa Claus Village: high wide over the red lodges, then down to Santa at his door
const S9 = (f: number) => run([{ f: 748, s: (g) => dolly(Sc(0.5, 1.4, 1.4), Sc(-0.2, 1.5, 6.2), pushK(g, 748, 0.003), { fov: 48, roll: 0.02 }) },
  { f: 790, dur: 50, s: (g) => crane(g, 790, 60, Sc(0.5, 1.6, 0.6), Sc(-0.2, 1.8, 6.2), Sc(9, 6.5, -17), Sc(0, 2.6, 6), 48, 56, 0) }], f);
// 10 low on the Arctic Circle line: the group steps over toward us; the escort lifts the certificate to the lens
const S10 = (f: number) => run([{ f: 850, s: (g) => dolly(Sc(2.8, 0.45, -12.5), Sc(0, 1.3, -6), pushK(g, 850, 0.002), { fov: 50, roll: -0.03 }) },
  { f: 896, dur: 22, s: () => ({ pos: Sc(0.6, 1.5, -11.6), look: Sc(0.2, 1.62, -8.6), fov: 46, roll: 0.02 }) }], f);
// 11 tracking beside the reindeer sledge
const S11 = (f: number) => { const x = rdX(T(f)); return { pos: Tr(x + 4.6, 1.35, -7.8), look: Tr(x + 1.2, 1.1, 0), fov: 50, roll: 0.02 } as Shot; };
// 12 night: low hero angle, the group with headlamps walks out under the lights
const S12 = (f: number) => { const z = huntZ(T(f)); return { pos: Fc(1.2, 0.35, z - 5.2), look: Fc(-0.2, 4.0, z + 6), fov: 58, roll: 0.04 } as Shot; };
// 13 close on the fire: marshmallows on sticks, the lights overhead; tilt up
const S13 = (f: number) => run([{ f: 1100, s: (g) => crane(g, 1100, 92, Fc(1.4, 0.75, -2.6), Fc(0, 0.75, 0.4), Fc(1.8, 0.9, -3.4), Fc(0, 1.9, 1.2), 46, 50, -0.02) }], f);
// 14 low tracking with the husky team, snow spraying
const S14 = (f: number) => { const x = hkX(T(f)); return { pos: Tr(x + 10.5, 0.7, -3.4), look: Tr(x + 2.2, 0.75, 0.2), fov: 50, roll: -0.04 } as Shot; };
// 15 Kirkenes: wide over the sea ice, then low at the ice hole as the crab pot comes up
const S15 = (f: number) => run([{ f: 1300, s: (g) => crane(g, 1300, 50, Kc(14, 8, -26), Kc(0, 1, 4), Kc(4, 2.2, -9), Kc(0, 0.9, 1), 56, 52) },
  { f: 1350, dur: 30, s: (g) => dolly(Kc(1.6, 1.0, -3.2), Kc(0.2, 1.1, 0.8), pushK(g, 1350, 0.003), { fov: 48, roll: 0.03 }) }], f);
// 16 the hut: high onto the crab feast, then the escort's laughing face
const S16 = (f: number) => run([{ f: 1410, s: (g) => crane(g, 1410, 50, Hu(2.9, 2.7, 0.9), Hu(2.8, 0.85, 2.1), Hu(2.4, 1.9, 0.4), Hu(2.8, 1.1, 2.2), 50, 48, 0.04) },
  { f: 1462, dur: 20, s: () => ({ pos: Hu(2.2, 1.45, 0.9), look: Hu(3.3, 1.45, 3.0), fov: 42, roll: -0.02 }) }], f);
// 17 the sauna: warm low key, the ladle tips onto the stones, steam rolls up
const S17 = (f: number) => dolly(Hu(-2.4, 1.3, -1.6), Hu(-4.6, 1.15, 2.2), pushK(f, 1495, 0.003), { fov: 48, roll: 0.03 });
// 18 the snowmobile races past the lens
const S18 = (f: number) => { const x = smX(T(f)); return { pos: Tr(Math.min(x + 7, -24), 0.7, -4.2), look: Tr(x + 1, 1.0, 0), fov: 56, roll: -0.06 } as Shot; };
// 19 the Icehotel: wide on the glowing vault, then glide in through the door into the ice hall
const S19 = (f: number) => run([{ f: 1646, s: (g) => crane(g, 1646, 46, Ih(8, 3.2, -22), Ih(0, 2.4, 2), Ih(2.0, 1.6, -9.5), Ih(0, 1.9, 2), 56, 52) },
  { f: 1690, dur: 52, s: (g) => crane(g, 1690, 70, Ih(0.4, 1.7, -6), Ih(0, 1.9, 6), Ih(0.3, 1.6, 6.5), Ih(0, 1.9, 22), 52, 56) }], f);
// 20 night: low as the group runs from the bus up the bank, arms up at the lights
const S20 = (f: number) => crane(f, 1760, 62, Tr(63.2, 0.45, -3.4), Tr(58.5, 2.6, 6), Tr(62.6, 0.5, -2.4), Tr(59, 4.2, 8), 60, 62, 0.05);
// 21 Abisko: over the photographers' shoulders to Lapporten, then round to their selfie
const S21 = (f: number) => crane(f, 1822, 63, Ab(2.6, 3.4, -9.5), Ab(0, 14, 200), Ab(0.2, 1.5, -4.8), Ab(0, 6, 120), 52, 46, 0.02);
// 22 Narvik: tracking beside the cable car as it climbs, then turn out over the fjord
const S22 = (f: number) => { const c = cabPos(T(f)), k = smooth((f - 1940) / 45);
  return { pos: add(c, -5.0 - 2 * k, -1.0 + 1.5 * k, -7.5 + 2 * k), look: add(c, lerp(0.8, -40, k), lerp(2.0, -40, k), lerp(6, -160, k)), fov: lerp(54, 60, k), roll: 0.04 - 0.03 * k } as Shot; };
// 23 Oslo: crane down from the sky to the Royal Palace and its guard
const S23 = (f: number) => crane(f, 1992, 44, Pa(-10, 40, -60), Pa(0, 20, 30), Pa(10.6, 1.5, 12.6), Pa(8.8, 2.4, 22), 60, 48, 0.02);
// 24 Akershus: low along the fortress walls, a tracking push
const S24 = (f: number) => crane(f, 2068, 45, Ak(-12, 1.2, -8), Ak(2, 6, 22), Ak(-4, 1.6, -4), Ak(4, 7, 22), 54, 52, -0.03);
// 25 the Opera House: low on the white roof as the group climbs past
const S25 = (f: number) => crane(f, 2113, 27, Op(0.6, 1.4, -3.8), Op(2.6, 6, 40), Op(1.4, 1.9, -1.8), Op(2.8, 7, 40), 52, 50, 0.04);
// 26 Vigeland: low hero angle up the monolith; the group copies a statue pose
const S26 = (f: number) => crane(f, 2140, 36, Vg(2.4, 0.5, -10), Vg(0, 7, 6), Vg(1.4, 0.7, -8), Vg(0, 8, 6), 58, 56, -0.03);
// 27 the shopping street at golden hour, tracking back as the group walks out laden with bags
const S27 = (f: number) => { const z = shopZ(T(f)); return { pos: Sh(1.2, 1.5, z - 4.8), look: Sh(0.1, 1.6, z + 2), fov: 50, roll: 0.02 } as Shot; };
// 28 Cebu: the airliner touches down; low on the runway
const S28 = (f: number) => { const [x, y] = planeLand(T(f)); return { pos: Ai(10, 0.5, -28), look: Ai(lerp(x, 10, 0.25), y + 3, -40), fov: 58, roll: 0.04 } as Shot; };
// 29 the glass roof cabin: wide in the snow at night, then inside, over the bed, looking up through the glass
const S29 = (f: number) => run([{ f: 2285, s: (g) => crane(g, 2285, 50, Cb(7, 2.6, -14), Cb(0, 2.4, 0), Cb(3.6, 2.4, -7.5), Cb(0, 2.6, 0), 54, 50) },
  { f: 2335, cut: true, s: (g) => crane(g, 2335, 110, Cb(0.2, 1.75, -2.1), Cb(0, 0.9, 1.0), Cb(0.1, 1.7, -2.2), Cb(0, 6.0, 4), 52, 60, 0.02) }], f);
// 30 the office: the escort traces the route on the big map; push from wide to the map
const S30 = (f: number) => run([{ f: 2455, s: (g) => crane(g, 2455, 60, Of(2.0, 1.7, 0.4), Of(-0.9, 2.0, 5.95), Of(0.4, 1.9, 2.6), Of(-1.1, 2.1, 5.95), 52, 48) },
  { f: 2560, dur: 40, s: (g) => dolly(Of(-0.4, 2.05, 3.4), Of(-1.1, 2.15, 5.95), pushK(g, 2560, 0.002), { fov: 46 }) }], f);
// 31 the log hotel at golden hour, windows glowing; slow push
const S31 = (f: number) => dolly(Lh(-8, 2.0, -22), Lh(0, 3.6, 4), pushK(f, 2630, 0.004), { fov: 54, roll: 0.02 });
// 32 the hut: dinner is served, high angle down the table
const S32 = (f: number) => dolly(Hu(2.78, 2.0, 0.7), Hu(2.8, 1.05, 2.6), pushK(f, 2676, 0.004), { fov: 50, roll: -0.03 });
// 33 tours and entrances: the escort hands out tickets at the Icehotel door, by day
const S33 = (f: number) => dolly(Ih(3.4, 1.4, -10.5), Ih(0.2, 1.8, -4.4), pushK(f, 2722, 0.003), { fov: 48, roll: 0.02 });
// 34 close: the English-speaking guide, then a track across to our Filipino escort with the flag
const S34 = (f: number) => run([{ f: 2785, s: () => ({ pos: He(4.4, 1.5, -12.0), look: He(5.0, 1.75, -8.4), fov: 40, roll: -0.02 }) },
  { f: 2828, dur: 24, s: () => ({ pos: He(7.1, 1.2, -11.8), look: He(6.75, 1.85, -8.6), fov: 40, roll: 0.03 }) }], f);
// 35 the office: push in on the price board as the escort reveals it
const S35 = (f: number) => run([{ f: 2885, s: (g) => crane(g, 2885, 60, Of(2.6, 1.75, -4.2), Of(-1.4, 1.5, 3.4), Of(0.6, 1.6, -1.6), Of(-2.2, 1.55, 3.4), 50, 46) },
  { f: 2950, dur: 40, s: (g) => dolly(Of(-1.3, 1.45, -0.9), Of(-2.85, 1.35, 3.2), pushK(g, 2950, 0.0015), { fov: 46 }) }], f);
// 36 at least 20: high angle as travellers stream in and fill the snow in front of the hotel
const S36 = (f: number) => crane(f, 3063, 76, Lh(0, 9, -24), Lh(0, 0.5, -6), Lh(0.6, 3.0, -15.5), Lh(0, 1.3, -7), 54, 50);
// 37 top-down macro on the desk: the NOT INCLUDED card, a water bottle, the passport
const S37 = (f: number) => { const u = glide((f - 3139) / 150); return { pos: Of(-0.13 - 0.07 * u, 2.5 - 0.2 * u, 2.05), look: Of(-0.13 - 0.07 * u, 0.85, 2.33), fov: 46, roll: 0.08 - 0.06 * u } as Shot; };
// 38 the storm: snow howls across the trail, the snowmobiles wait; the escort shrugs to camera
const S38 = (f: number) => dolly(Tr(4.2, 1.4, -6.2), Tr(0.5, 1.5, 0), pushK(f, 3290, 0.003), { fov: 48, roll: 0.03 * Math.sin(T(f) * 7) });
// 39 low key: the seat chart and the escort's face
const S39 = (f: number) => dolly(Of(0.7, 1.6, 1.2), Of(2.3, 2.0, 5.9), pushK(f, 3366, 0.004), { fov: 46, roll: -0.04 });
// 40 the storefront: wide down the street, then low up to the sign
const S40 = (f: number) => run([{ f: 3420, s: (g) => crane(g, 3420, 50, Fr(14, 7, -18), Fr(0, 3, 6), Fr(7, 3.2, -15), Fr(0.6, 3.4, 6), 56, 56) },
  { f: 3470, dur: 30, s: (g) => dolly(Fr(1.4, 1.5, -11.5), Fr(0.9, 3.2, 6), pushK(g, 3470, 0.0006), { fov: 62, roll: 0.02 }) }], f);
// 41 finale: close on the escort's face lit green, then a slow crane up past the cabin into the lights
const S41 = (f: number) => run([{ f: 3516, s: () => ({ pos: Cb(0.9, 1.5, -8.1), look: Cb(0.6, 1.65, -5.6), fov: 42, roll: 0.02 }) },
  { f: 3546, dur: 70, s: (g) => crane(g, 3546, 77, Cb(2.2, 1.4, -12), Cb(0.3, 4.0, 4), Cb(4, 5.5, -22), Cb(0, 16, 30), 54, 62, 0.02) }], f);

const ALL = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23, S24, S25, S26, S27, S28,
  S29, S30, S31, S32, S33, S34, S35, S36, S37, S38, S39, S40, S41];
const CAMS: Record<number, Key[]> = Object.fromEntries(ALL.map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_DANCE, 0.5], [T_SANTA + 0.3, 0.3], [T_HUSK, 0.6], [T_RACE + 0.4, 0.9], [T_LUNCH, 0.35], [T_5588, 0.4],
  [T_20, 0.35], [T_SNOWACT + 0.4, 0.6], [T_LIMITED, 0.4], [T_BIYAHE, 0.4]];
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
  { f: 0, cInf: 2 }, { f: 146, cInf: 1 }, { f: 245, cInf: 3 }, { f: 338, cInf: 4 }, { f: 432, cInf: 0.5 }, { f: 505, cInf: 5 },
  { f: 592, cInf: 1 }, { f: 640, dur: 30, cInf: 4 }, { f: 681, cInf: 0.5 }, { f: 748, cInf: 1 }, { f: 793, dur: 30, cInf: 5 },
  { f: 850, cInf: 4 }, { f: 896, dur: 20, cInf: 7 }, { f: 950, cInf: 3 }, { f: 1040, cInf: 2 }, { f: 1100, cInf: 6 }, { f: 1192, cInf: 3 },
  { f: 1300, cInf: 1 }, { f: 1350, dur: 30, cInf: 5 }, { f: 1410, cInf: 4 }, { f: 1462, dur: 20, cInf: 7 }, { f: 1495, cInf: 5 },
  { f: 1590, cInf: 2 }, { f: 1646, cInf: 1 }, { f: 1690, dur: 40, cInf: 3 }, { f: 1760, cInf: 2 }, { f: 1822, cInf: 2, focus: () => Ab(-0.2, 1.6, -0.7) },
  { f: 1885, cInf: 1 }, { f: 1992, cInf: 0.5 }, { f: 2040, dur: 28, cInf: 5 }, { f: 2068, cInf: 2 },
  { f: 2113, cInf: 2, focus: () => Op(2.4, 1.8, 2.5) }, { f: 2140, cInf: 2 }, { f: 2176, cInf: 4 }, { f: 2245, cInf: 1 }, { f: 2285, cInf: 1 }, { f: 2335, dur: 30, cInf: 3 },
  { f: 2455, cInf: 3 }, { f: 2630, cInf: 1.5 }, { f: 2676, cInf: 5 }, { f: 2722, cInf: 4 }, { f: 2785, cInf: 6 }, { f: 2885, cInf: 3 },
  { f: 3063, cInf: 1.5 }, { f: 3139, cInf: 3 }, { f: 3290, cInf: 3 }, { f: 3366, cInf: 6 }, { f: 3420, cInf: 1 }, { f: 3470, dur: 30, cInf: 3 },
  { f: 3516, cInf: 6 }, { f: 3546, dur: 50, cInf: 1 },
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
