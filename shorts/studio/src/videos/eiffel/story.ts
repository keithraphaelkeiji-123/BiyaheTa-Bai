// "The Man Who Sold the Eiffel Tower" (1925): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/eiffel/voice/captions.json).
export const FPS = 30;
export const TOTAL = 2205; // 73.5 s (voice 72.5 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// PARIS = the Champ de Mars: the tower's centre at (0, 80), its feet 22 m out; the street along x at z -4..6, the
// buildings' fronts at z -10 (cafe x -14..-2, police station x 10..22 with its door at x 16, the grand hotel x -64..-30
// with its door at x -47); a scrapyard east at x 60..84, z 14..34. HOTEL = the hotel salon (x -7..7, z -5..5, the long
// table on z 0, the fireplace on the east wall). ROOM = Lustig's room (x -3..3, z -3..3, the desk at z 1.8, the cheval
// mirror at x -1.8, the press in the south-east corner). STATION = the platform (along x, the train on z 3).
// SEA = the Atlantic with New York ahead (+x). ALCA = Alcatraz in the bay at night.
export const PARIS: V3 = [0, 0, 0];
export const HOTEL: V3 = [600, 0, 0];
export const ROOM: V3 = [-600, 0, 0];
export const STATION: V3 = [0, 0, -600];
export const SEA: V3 = [0, 0, 1600];
export const ALCA: V3 = [1600, 0, 0];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Pa = (x: number, y: number, z: number) => h(PARIS, x, y, z);
export const Ho = (x: number, y: number, z: number) => h(HOTEL, x, y, z);
export const Rm = (x: number, y: number, z: number) => h(ROOM, x, y, z);
export const St = (x: number, y: number, z: number) => h(STATION, x, y, z);
export const Se = (x: number, y: number, z: number) => h(SEA, x, y, z);
export const Al = (x: number, y: number, z: number) => h(ALCA, x, y, z);
/** the tower: centre of its base, height and the half-width of its square base */
export const TOWER: V3 = Pa(0, 0, 80);
export const TH = 100, TW = 22;

// ---------------- word times (voice/captions.json) ----------------
export const T_SOLD = 0.97, T_EIFFEL = 1.64, T_SCRAP = 2.68, T_DIDNT = 2.91, T_OWN = 3.85, T_NAME = 4.87, T_LUSTIG = 5.8, T_CON = 6.6;
export const T_FAKE = 7.58, T_TITLE = 7.77, T_REAL = 8.5, T_TALENT = 8.7, T_READ = 9.62, T_PAPER = 10.36, T_RUST = 11.55, T_UPKEEP = 12.88;
export const T_FORTUNE = 14.21, T_AFTER = 15.05, T_BUILT = 16.32, T_1889 = 16.91, T_FAIR = 18.03, T_NEVER = 19.09, T_LAST = 19.76;
export const T_FORGED = 21.03, T_LETTER = 21.86, T_CALLED = 22.34, T_DEPUTY = 23.69, T_MINISTRY = 25.06, T_POSTS = 25.91, T_TELEG = 26.3;
export const T_INVITED = 27.44, T_DEALERS = 28.71, T_FINEST = 29.84, T_HOTELS = 30.18, T_PARIS2 = 30.72;
export const T_TOWER2 = 31.74, T_WHISPER = 32.28, T_COMING = 32.96, T_DOWN = 33.71, T_SEVEN = 33.91, T_IRON = 35.14, T_TOP = 35.48, T_SECRET = 35.68;
export const T_ONE = 36.48, T_POISSON = 37.16, T_WANTED = 37.84, T_BADLY = 38.52, T_BUT = 39.36, T_DOUBTS = 40.48;
export const T_CONFESS = 42.2, T_GOV = 43.0, T_TERRIBLE = 43.83, T_SIGHED = 44.29, T_GIFT = 45.61, T_HELP = 45.92;
export const T_BRIBE = 46.81, T_SEALED = 47.0, T_REAL2 = 48.38, T_OFFICIAL = 48.56, T_ASK = 49.2;
export const T_PAID = 50.87, T_BOARDED = 52.06, T_TRAIN = 52.63, T_VIENNA = 53.04, T_SUITCASE = 53.81, T_CASH = 54.58;
export const T_EMBAR = 56.27, T_POLICE1 = 57.54, T_MONTHS = 58.4, T_CAMEBACK = 59.49, T_AGAIN = 61.14;
export const T_THISTIME = 62.02, T_WENT = 62.94, T_POLICE2 = 63.52, T_ESCAPED = 64.75, T_AMERICA = 65.42, T_LATER = 66.73;
export const T_ALCATRAZ = 67.6, T_PRINTING = 68.27, T_MONEY = 68.8, T_TOWER3 = 70.07, T_STANDING = 70.84, T_STILL2 = 71.21, T_SALE = 72.08;

// ---------------- motion paths ----------------
/** shot 22: Lustig runs the platform to the coach door (x 2) and hops on; then the train pulls out */
export const runX = (t: number) => lerp(-9, 1.6, smooth((t - 51.6) / 1.5));
export const trainX = (t: number) => 9 * Math.max(0, t - 53.3) ** 2 * 0.5;
/** shot 27: the chase along the street (-x); the gendarmes 5 m behind */
export const chaseX = (t: number) => lerp(14, -16, (t - 63.7) / 1.9);

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "paris" | "hotel" | "room" | "station" | "sea" | "alca";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 88, light: "day", set: "paris", sunAz: 140, sunEl: 40 }, // hook: the handshake under the tower, SOLD; crane up the leg
  { id: 2, a: 88, b: 146, light: "day", set: "paris", sunAz: 150, sunEl: 40 }, // "He didn't own it": his wink, the envelope
  { id: 3, a: 146, b: 226, light: "day", set: "paris", sunAz: 120, sunEl: 45 }, // the cafe terrace: the con man and his coin
  { id: 4, a: 226, b: 290, light: "day", set: "paris", sunAz: 120, sunEl: 45 }, // macro: his calling card, the coin flip
  { id: 5, a: 290, b: 388, light: "day", set: "paris", sunAz: 140, sunEl: 45 }, // the newspaper: the tower is rusting
  { id: 6, a: 388, b: 450, light: "day", set: "paris", sunAz: 160, sunEl: 50 }, // low up the leg: painters dangling, rust flakes
  { id: 7, a: 450, b: 558, light: "golden", set: "paris", sunAz: 200, sunEl: 14 }, // 1889: the World's Fair, flags, crowds
  { id: 8, a: 558, b: 612, light: "day", set: "paris", sunAz: 150, sunEl: 40 }, // never meant to last: the fair blows away, the tower ages
  { id: 9, a: 612, b: 690, light: "lamp", set: "room", sunAz: 140, sunEl: 40 }, // macro: the forged letterhead, the stamp
  { id: 10, a: 690, b: 808, light: "lamp", set: "room", sunAz: 140, sunEl: 40 }, // the mirror: the con man becomes the deputy director
  { id: 11, a: 808, b: 930, light: "day", set: "paris", sunAz: 130, sunEl: 45 }, // the grand hotel: the scrap dealers arrive
  { id: 12, a: 930, b: 1010, light: "lamp", set: "hotel", sunAz: 140, sunEl: 40 }, // the salon: he whispers, they lean in
  { id: 13, a: 1010, b: 1062, light: "golden", set: "paris", sunAz: 210, sunEl: 12 }, // the dream: 7,000 tonnes of iron comes down
  { id: 14, a: 1062, b: 1092, light: "lamp", set: "hotel", sunAz: 140, sunEl: 40 }, // "top secret": close on him, finger to lips
  { id: 15, a: 1092, b: 1158, light: "lamp", set: "hotel", sunAz: 140, sunEl: 40 }, // push in on Poisson: he wants it badly
  { id: 16, a: 1158, b: 1234, light: "golden", set: "paris", sunAz: 230, sunEl: 10 }, // his scrapyard at sunset: doubts
  { id: 17, a: 1234, b: 1330, light: "lamp", set: "hotel", sunAz: 140, sunEl: 40 }, // by the fire: the confession, empty pockets
  { id: 18, a: 1330, b: 1396, light: "lamp", set: "hotel", sunAz: 140, sunEl: 40 }, // a little gift: the palm, the envelope
  { id: 19, a: 1396, b: 1440, light: "lamp", set: "hotel", sunAz: 140, sunEl: 40 }, // macro: the wax seal on the contract
  { id: 20, a: 1440, b: 1505, light: "lamp", set: "hotel", sunAz: 140, sunEl: 40 }, // low: the handshake, Poisson relieved
  { id: 21, a: 1505, b: 1552, light: "lamp", set: "hotel", sunAz: 140, sunEl: 40 }, // top-down: the cash into the suitcase
  { id: 22, a: 1552, b: 1655, light: "golden", set: "station", sunAz: 120, sunEl: 18 }, // the station: he runs, the train to Vienna
  { id: 23, a: 1655, b: 1750, light: "golden", set: "paris", sunAz: 240, sunEl: 10 }, // the police door: Poisson can't knock
  { id: 24, a: 1750, b: 1810, light: "day", set: "paris", sunAz: 130, sunEl: 30 }, // autumn: the taxi, he's back
  { id: 25, a: 1810, b: 1858, light: "lamp", set: "hotel", sunAz: 140, sunEl: 40 }, // the salon again, new dealers
  { id: 26, a: 1858, b: 1915, light: "day", set: "paris", sunAz: 140, sunEl: 40 }, // a dealer runs to the police
  { id: 27, a: 1915, b: 1965, light: "day", set: "paris", sunAz: 150, sunEl: 40 }, // the chase down the street
  { id: 28, a: 1965, b: 2016, light: "golden", set: "sea", sunAz: 20, sunEl: 10 }, // the liner to America
  { id: 29, a: 2016, b: 2050, light: "night", set: "alca", sunAz: 140, sunEl: 40 }, // Alcatraz at night, the lighthouse beam
  { id: 30, a: 2050, b: 2092, light: "lamp", set: "room", sunAz: 140, sunEl: 40 }, // macro: the press spits fake money
  { id: 31, a: 2092, b: TOTAL, light: "golden", set: "paris", sunAz: 200, sunEl: 8 }, // today: the tower lights up; still not for sale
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
const F = (t: number) => Math.round(t * FPS);
const pushK = (f: number, f0: number, rate: number) => Math.exp(-rate * Math.max(0, f - f0));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const crane = (f: number, f0: number, n: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0: number, fov1: number, roll = 0): Shot => {
  const u = glide((f - f0) / n);
  return { pos: lerp3(p0, p1, u), look: lerp3(l0, l1, u), fov: lerp(fov0, fov1, u), roll };
};
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// 1 hook: low on the handshake under the leg, the SOLD sign; crane up the leg to the top
const S1 = (f: number) => run([
  { f: 0, s: (g) => dolly(Pa(-10.6, 0.75, 48.9), Pa(-12.1, 1.55, 52.2), pushK(g, 0, 0.004), { fov: 52, roll: -0.04 }) },
  { f: F(T_EIFFEL) - 12, dur: 36, s: () => ({ pos: Pa(-9.5, 0.9, 46.5), look: Pa(-3, 62, 80), fov: 62, roll: -0.06 }) }], f);
// 2 close on Lustig: the wink, the envelope into his coat; a gendarme strolls past behind
const S2 = (f: number) => dolly(Pa(-11.25, 1.72, 50.6), Pa(-12.2, 1.68, 52.1), pushK(f, 88, 0.004), { fov: 42, roll: 0.03 });
// 3 the cafe terrace: tracking along the tables to him
const S3 = (f: number) => crane(f, 146, 80, Pa(-2.6, 1.35, -2.2), Pa(-8.3, 1.05, -7.4), Pa(-6.2, 1.25, -4.2), Pa(-8.2, 1.1, -7.3), 50, 44, 0.02);
// 4 macro: the calling card between his fingers, his grin behind; rack to the coin
const S4 = (f: number) => dolly(Pa(-7.7, 1.22, -5.9), Pa(-8.1, 1.3, -7.2), pushK(f, 226, 0.003), { fov: 38, roll: -0.03 });
// 5 the newspaper up; it lowers on "upkeep" to show his idea
const S5 = (f: number) => dolly(Pa(-8.6, 1.18, -5.6), Pa(-8.2, 1.15, -7.2), pushK(f, 290, 0.002), { fov: 44, roll: 0.02 });
// 6 low at the foot of the north-west leg looking up: painters on ropes, rust falling
const S6 = (f: number) => crane(f, 388, 62, Pa(-10.8, 8.0, 54.8), Pa(-14.0, 11.5, 62.0), Pa(-11.6, 12.0, 56.4), Pa(-14.2, 15.5, 63.2), 54, 50, 0.05);
// 7 1889, golden: through the fair crowd, craning up to the banner under the first floor
const S7 = (f: number) => crane(f, 490, 68, Pa(5.0, 1.6, 34), Pa(0, 6, 60), Pa(3.0, 7.0, 30), Pa(0, 21, 66), 56, 52, 0.02);
// 8 the fair blows away and the tower ages: pull back down the Champ de Mars
const S8 = (f: number) => crane(f, 558, 54, Pa(1.5, 6.0, 30), Pa(0, 24, 70), Pa(1.0, 3.0, 10), Pa(0, 40, 80), 54, 58, -0.02);
// 9 macro: the desk by lamplight, the stamp comes down on the letterhead; rack to his grin
const S9 = (f: number) => run([
  { f: 612, s: (g) => dolly(Rm(0.3, 1.2, 0.95), Rm(0.0, 0.79, 1.75), pushK(g, 612, 0.003), { fov: 40, roll: 0.03 }) },
  { f: F(T_LETTER) + 4, dur: 16, s: () => ({ pos: Rm(0.35, 1.3, 0.9), look: Rm(0.0, 1.2, 2.5), fov: 40, roll: 0.02 }) }], f);
// 10 the cheval mirror: him in profile, his reflection facing us; slow push
const S10 = (f: number) => crane(f, 690, 118, Rm(0.9, 1.55, 1.9), Rm(-1.5, 1.45, -0.6), Rm(0.2, 1.6, 1.1), Rm(-1.6, 1.5, -0.6), 50, 42, -0.03);
// 11 the grand hotel: crane down the facade as the dealers file in
const S11 = (f: number) => crane(f, 808, 66, Pa(-38, 13, 9), Pa(-47, 9, -11), Pa(-41.5, 2.0, 2.5), Pa(-46.5, 2.6, -10), 56, 50, 0.02);
// 12 the salon by lamplight: low across the table as he whispers and they lean in
const S12 = (f: number) => dolly(Ho(1.9, 1.62, -2.5), Ho(-2.3, 1.2, 0.6), pushK(f, 930, 0.004), { fov: 54, roll: -0.03 });
// 13 the dream, golden: the tower comes down in a heap of girders and dust
const S13 = (f: number) => crane(f, 1010, 52, Pa(34, 10, 18), Pa(0, 30, 80), Pa(30, 10, 26), Pa(0, 16, 80), 58, 56, 0.03);
// 14 close: "top secret", finger to his lips
const S14 = (f: number) => dolly(Ho(-2.6, 1.6, -1.05), Ho(-3.5, 1.62, 0.15), pushK(f, 1062, 0.006), { fov: 40, roll: 0.04 });
// 15 push in on Poisson across the table
const S15 = (f: number) => dolly(Ho(1.3, 1.62, -2.3), Ho(0.6, 1.45, 1.35), pushK(f, 1092, 0.012), { fov: 46, roll: -0.02 });
// 16 his scrapyard at sunset: tracking with him as he paces, the tower small behind
const S16 = (f: number) => { const u = glide((f - 1158) / 76); return { pos: Pa(lerp(74.6, 73.4, u), 1.35, lerp(17.2, 18.2, u)), look: Pa(lerp(70.6, 69.8, u), 1.5, 22.5), fov: 46, roll: 0.02 } as Shot; };
// 17 by the fire: over Poisson's shoulder to Lustig, then the two-shot
const S17 = (f: number) => crane(f, 1234, 96, Ho(3.0, 1.5, -4.0), Ho(5.6, 1.4, -1.3), Ho(3.3, 1.4, -3.3), Ho(5.4, 1.35, -1.6), 48, 44, 0.02);
// 18 close on the open palm, his sly face; the envelope slides in
const S18 = (f: number) => dolly(Ho(4.6, 1.5, -2.9), Ho(5.6, 1.35, -1.55), pushK(f, 1330, 0.004), { fov: 40, roll: -0.03 });
// 19 macro top-down: the wax seal comes down on the contract
const S19 = (f: number) => dolly(Ho(0.4, 1.55, -0.55), Ho(0.0, 0.8, 0.05), pushK(f, 1396, 0.004), { fov: 42, roll: 0.05 });
// 20 low two-shot: the handshake, Poisson relieved
const S20 = (f: number) => crane(f, 1440, 65, Ho(4.6, 0.7, -4.3), Ho(5.2, 1.6, -1.6), Ho(4.7, 0.8, -3.7), Ho(5.2, 1.55, -1.6), 50, 46, -0.04);
// 21 top-down: the francs slide into the suitcase
const S21 = (f: number) => crane(f, 1505, 47, Ho(-0.4, 2.2, -0.9), Ho(-0.6, 0.8, 0.05), Ho(-0.45, 1.85, -0.6), Ho(-0.6, 0.8, 0.05), 46, 46, 0.03);
// 22 the platform: tracking low beside him to the coach door, then wide as the train pulls out
const S22 = (f: number) => run([
  { f: 1552, s: (g) => { const x = runX(T(g)); return { pos: St(x + 2.6, 1.1, -2.6), look: St(x - 0.2, 1.4, 1.0), fov: 50, roll: 0.03 }; } },
  { f: F(T_VIENNA) + 6, dur: 24, s: (g) => ({ pos: St(-6, 2.4, -4.5), look: St(4 + 0.5 * trainX(T(g)), 2.2, 3), fov: 56, roll: -0.02 }) }], f);
// 23 the police door at dusk: Poisson walks up, can't knock, walks away
const S23 = (f: number) => dolly(Pa(12.2, 1.45, -2.8), Pa(16.0, 1.55, -9.2), pushK(f, 1655, 0.0025), { fov: 46, roll: 0.02 });
// 24 autumn: leaves blow, the taxi pulls up at the hotel, he steps out
const S24 = (f: number) => crane(f, 1750, 60, Pa(-40.2, 1.6, -7.6), Pa(-45.0, 1.6, -3.4), Pa(-41.8, 1.5, -7.3), Pa(-45.2, 1.5, -3.6), 50, 46, -0.03);
// 25 the salon again, high: new dealers around the table, he points at the drawing
const S25 = (f: number) => crane(f, 1810, 48, Ho(-0.4, 2.7, -3.7), Ho(-1.2, 1.0, 0.6), Ho(-0.8, 2.35, -3.1), Ho(-1.3, 1.05, 0.6), 54, 52, 0.03);
// 26 the street: a dealer runs to the police; the gendarmes burst out
const S26 = (f: number) => crane(f, 1858, 57, Pa(8.6, 1.0, -2.4), Pa(15.5, 1.6, -8.5), Pa(10.6, 1.1, -3.4), Pa(15.8, 1.6, -8.2), 52, 48, 0.04);
// 27 the chase: tracking fast beside them, the tower behind
const S27 = (f: number) => { const x = chaseX(T(f)); return { pos: Pa(x - 0.6, 1.05, -4.0), look: Pa(x + 1.5, 1.5, 6), fov: 52, roll: -0.05 } as Shot; };
// 28 the liner: close on him at the rail, pulling back to the ship and New York ahead
const S28 = (f: number) => run([
  { f: 1965, s: (g) => dolly(Se(6.5, 11.6, -12.5), Se(4.0, 11.5, -4.2), pushK(g, 1965, 0.002), { fov: 44, roll: 0.02 }) },
  { f: F(T_AMERICA) - 6, dur: 30, s: () => ({ pos: Se(-60, 14, -45), look: Se(60, 12, 10), fov: 52, roll: 0.0 }) }], f);
// 29 Alcatraz at night: over the water toward the island, the beam sweeping
const S29 = (f: number) => crane(f, 2016, 34, Al(-80, 6, -120), Al(0, 14, 0), Al(-60, 8, -92), Al(0, 16, 0), 44, 40, 0.02);
// 30 macro: the press rolls out banknotes under the green lamp
const S30 = (f: number) => dolly(Rm(2.15, 1.5, -0.75), Rm(2.2, 0.95, -2.1), pushK(f, 2050, 0.004), { fov: 44, roll: -0.04 });
// 31 today at dusk: low behind the fence and its old SOLD sign, rising up the lit tower
const S31 = (f: number) => crane(f, 2092, 110, Pa(-5.0, 0.9, 40.5), Pa(-2, 12, 70), Pa(-6.0, 2.2, 30.0), Pa(0, 50, 80), 60, 62, 0.03);
const CAMLIST = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23, S24, S25, S26, S27, S28, S29, S30, S31];

const CAMS: Record<number, Key[]> = Object.fromEntries(CAMLIST.map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_SOLD, 0.4], [T_FORGED, 0.6], [T_DOWN + 0.4, 0.9], [T_SEVEN, 0.5], [T_BADLY, 0.3], [T_SEALED, 0.6],
  [T_PAID, 0.3], [T_POLICE2, 0.5], [T_ESCAPED, 0.6], [T_ALCATRAZ, 0.3], [T_PRINTING, 0.4]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
/** whip: the first frames of a new shot come in with a fast sideways swing (and the layer blend in the video) */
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
  { f: 0, cInf: 4 }, { f: 88, cInf: 6 }, { f: 146, cInf: 3 }, { f: 226, cInf: 7, focus: () => Pa(-7.92, 1.0, -6.45) }, { f: 252, dur: 12, cInf: 7, focus: () => Pa(-8.2, 1.45, -7.45) }, { f: 290, cInf: 4 }, { f: 388, cInf: 1 },
  { f: 450, cInf: 1.5 }, { f: 558, cInf: 0.5 }, { f: 612, cInf: 6 }, { f: 690, cInf: 3 }, { f: 808, cInf: 1 }, { f: 930, cInf: 4 },
  { f: 1010, cInf: 0.5 }, { f: 1062, cInf: 6 }, { f: 1092, cInf: 4 }, { f: 1158, cInf: 2 }, { f: 1234, cInf: 3 }, { f: 1330, cInf: 6 },
  { f: 1396, cInf: 5 }, { f: 1440, cInf: 3 }, { f: 1505, cInf: 4 }, { f: 1552, cInf: 3 }, { f: 1655, cInf: 3 }, { f: 1750, cInf: 3 },
  { f: 1810, cInf: 2 }, { f: 1858, cInf: 2 }, { f: 1915, cInf: 3 }, { f: 1965, cInf: 3 }, { f: 2016, cInf: 0.5 }, { f: 2050, cInf: 6 },
  { f: 2092, cInf: 1 },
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
