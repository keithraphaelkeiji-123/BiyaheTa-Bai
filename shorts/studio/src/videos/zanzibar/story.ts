// "The 38-Minute War" (Zanzibar, 27 August 1896): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/zanzibar/voice/captions.json).
export const FPS = 30;
export const TOTAL = 2160; // 72 s (voice 70.6 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// HARBOUR = Zanzibar's waterfront: the sea wall along x at z 0 (land z < 0, the sea z > 0, water at WY). The palace
// (front face at z -14, x -15..15, three verandas, flat roof) stands behind a sandy courtyard (z -2..-14) with the
// tall flagpole at (8, 0, -6); the House of Wonders (x 20..42, clock tower at x 31) to its east; the harem annex to the
// west; Stone Town behind; the German consulate on the waterfront at x 74. The royal yacht Glasgow lies moored at
// (-8, 26); the British ships lie off shore, bows -x (Thrush, the deck camera ship, at z 62).
// THRONE = the palace's carved hall (throne at the back, z 5). OFFICE = the British consulate's office (desk at the
// origin, window wall at z 5) with the admiral's cabin next door (CABIN, x 9..15).
export const HARBOUR: V3 = [0, 0, 0];
export const THRONE: V3 = [600, 0, 0];
export const OFFICE: V3 = [-600, 0, 0];
export const WY = -0.4;
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Hb = (x: number, y: number, z: number) => h(HARBOUR, x, y, z);
export const Th = (x: number, y: number, z: number) => h(THRONE, x, y, z);
export const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
export const Cb = (x: number, y: number, z: number) => h(OFFICE, 12 + x, y, z);
export const FLAGPOLE: V3 = [8, 0, -6];
export const POLE_H = 19;
export const CLOCK: V3 = [31, 21.5, -11.85]; // the clock face centre on the tower front
export const CONSUL_X = 74;

// ---------------- word times (voice/captions.json) ----------------
export const T_SHORT = 0.23, T_WAR = 0.59, T_OVER = 2.03, T_BREAK = 2.74, T_COLD = 3.3, T_ZAN = 4.07, T_1896 = 5.14;
export const T_SULTAN = 5.65, T_DIES = 6.09, T_SUDDEN = 6.86, T_HOURS = 8.58, T_KHALID = 10.16, T_SEIZE = 10.6;
export const T_PALACE = 11.3, T_CROWNS = 11.99, T_PROBLEM = 13.49, T_TREATY = 14.38, T_NEEDED = 15.66, T_BLESS = 16.34;
export const T_PICKED = 17.9, T_ELSE = 18.59, T_FIVE = 19.27, T_STEAM = 20.32, T_HARB = 21.04, T_AIM = 21.83, T_GUNS = 22.21;
export const T_PAL2 = 22.79, T_ADMIRAL = 23.57, T_SENDS = 24.78, T_MSG = 25.19, T_OUT = 26.28, T_NINE = 26.69;
export const T_MORNING = 27.39, T_KHALID2 = 28.29, T_BUDGE = 28.92, T_PACKS = 29.16, T_THREE = 31.37, T_MEN = 32.01;
export const T_CANNON = 33.11, T_YACHT = 34.22, T_GLASGOW = 34.68, T_BET = 35.82, T_BLUFF = 36.88, T_NINE2 = 37.75;
export const T_TWO = 38.67, T_PAST = 39.6, T_GUNS2 = 40.02, T_FIRE = 40.59, T_GLAS2 = 41.48, T_BACK = 42.15, T_SUNK = 42.94;
export const T_MOOR = 43.52, T_SAILORS = 44.77, T_ROW = 45.1, T_PULL = 45.68, T_WATER = 46.63, T_MINUTES = 47.5;
export const T_BURN = 48.92, T_500 = 49.93, T_WOUND = 51.8, T_FLAG = 52.75, T_SHOT = 53.15, T_DOWN = 53.34;
export const T_ONE = 54.74, T_HURT = 55.28, T_TOTAL = 56.04, T_38 = 57.05, T_MIN38 = 57.52, T_KHALID3 = 58.48, T_SLIPS = 58.83;
export const T_GERMAN = 59.77, T_CONSUL = 60.12, T_SNEAK = 61.53, T_ISLAND = 62.33, T_PICK = 63.23, T_AFTER = 64.83;
export const T_FINAL = 66.63, T_INSULT = 66.95, T_SUPP = 68.02, T_BILL = 68.98, T_SHELLS = 69.96;
/** gun fire times (s): the hook shot, the opening broadside volleys, the Glasgow's reply, the hit on the Glasgow,
 *  the shell that brings the flagpole down */
export const HOOK_FIRE = 0.5, OPEN_FIRE = 40.05, GLAS_FIRE = 41.8, GLAS_HIT = 42.85, POLE_HIT = 53.1;

// ---------------- ships ----------------
// every ship lies with its bow toward -x (yaw -pi/2): local frame bow +z, deck height `deck`, local +x = port, which
// faces the sea (+z world); the starboard side (local -x) faces the palace. local (lx, ly, lz) -> world (X - lz, WY + ly, Z + lx).
export type ShipK = "cruiser" | "gunboat" | "yacht";
export type ShipDef = { name: string; kind: ShipK; x: number; z: number; L: number; deck: number };
export const SHIPS: ShipDef[] = [
  { name: "Thrush", kind: "gunboat", x: 4, z: 62, L: 38, deck: 2.4 },
  { name: "Sparrow", kind: "gunboat", x: 52, z: 74, L: 38, deck: 2.4 },
  { name: "Racoon", kind: "gunboat", x: -52, z: 80, L: 42, deck: 2.4 },
  { name: "St George", kind: "cruiser", x: -14, z: 132, L: 64, deck: 3.2 },
  { name: "Philomel", kind: "cruiser", x: 66, z: 130, L: 54, deck: 3.0 },
];
export const GLASGOW: ShipDef = { name: "Glasgow", kind: "yacht", x: -8, z: 26, L: 30, deck: 2.0 };
/** steaming in (shot 9): each ship comes in from +x and stops at its berth around 21.6 s */
export const shipX = (s: ShipDef, t: number) => s.kind === "yacht" ? s.x : t > 17 && t < 21.6 ? s.x + 3.2 * (21.6 - t) ** 1.25 : s.x;
export const SP = (s: ShipDef, t: number, lx: number, ly: number, lz: number): V3 => [shipX(s, t) - lz, WY + ly, s.z + lx];
export const THRUSH = SHIPS[0];
/** the Thrush's bow gun on the starboard side (palace side), the breakfast crate beside it */
export const GUN_L: V3 = [-2.07, THRUSH.deck, 9.88];
export const gunAt = (t: number) => SP(THRUSH, t, ...GUN_L);
/** the Glasgow sinking: 0 afloat .. 1 settled on the bottom with her masts and funnel above water */
export const sinkK = (t: number) => (t < GLAS_HIT ? 0 : Math.min(1, ((t - GLAS_HIT) / 1.6) ** 0.8));
/** the palace burning: 0 .. 1 */
export const burnK = (t: number) => clamp01((t - 40.4) / 6.5);
/** the flagpole falling: 0 standing .. 1 down */
export const poleK = (t: number) => (t < POLE_HIT ? 0 : Math.min(1, ((t - POLE_HIT) / 0.9) ** 2));

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "harbour" | "throne" | "office";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 56, light: "day", set: "harbour", sunAz: 120, sunEl: 34 }, // hook: the Thrush's gun fires, the teacup jumps
  { id: 2, a: 56, b: 118, light: "day", set: "harbour", sunAz: 140, sunEl: 34 }, // close: a sailor with his breakfast, smoke behind
  { id: 3, a: 118, b: 182, light: "day", set: "harbour", sunAz: 110, sunEl: 40 }, // aerial: Zanzibar's waterfront, dhows
  { id: 4, a: 182, b: 262, light: "lamp", set: "throne", sunAz: 120, sunEl: 40 }, // low key: the empty throne, mourners
  { id: 5, a: 262, b: 335, light: "day", set: "harbour", sunAz: 130, sunEl: 40 }, // tracking: Khalid storms the palace gate
  { id: 6, a: 335, b: 395, light: "day", set: "throne", sunAz: 120, sunEl: 40 }, // low hero: Khalid on the throne, jewelled turban
  { id: 7, a: 395, b: 480, light: "day", set: "office", sunAz: 120, sunEl: 40 }, // the consul taps the treaty
  { id: 8, a: 480, b: 570, light: "day", set: "office", sunAz: 130, sunEl: 40 }, // the consul presents Hamud
  { id: 9, a: 570, b: 640, light: "day", set: "harbour", sunAz: 150, sunEl: 34 }, // low over the water: five warships steam in
  { id: 10, a: 640, b: 702, light: "day", set: "harbour", sunAz: 120, sunEl: 36 }, // over the gun: it swings onto the palace
  { id: 11, a: 702, b: 770, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // the admiral's cabin: Rawson writes
  { id: 12, a: 770, b: 845, light: "lamp", set: "office", sunAz: 120, sunEl: 40 }, // macro: the ultimatum and the clock at nine
  { id: 13, a: 845, b: 905, light: "day", set: "harbour", sunAz: 160, sunEl: 36 }, // low: Khalid on the balcony, arms crossed
  { id: 14, a: 905, b: 1000, light: "day", set: "harbour", sunAz: 130, sunEl: 40 }, // high: the courtyard fills with men and guns
  { id: 15, a: 1000, b: 1068, light: "day", set: "harbour", sunAz: 120, sunEl: 34 }, // the royal yacht Glasgow at her mooring
  { id: 16, a: 1068, b: 1130, light: "lamp", set: "throne", sunAz: 120, sunEl: 40 }, // lamp: Khalid laughs it off
  { id: 17, a: 1130, b: 1196, light: "day", set: "harbour", sunAz: 160, sunEl: 30 }, // the clock tower: nine, then two past
  { id: 18, a: 1196, b: 1240, light: "day", set: "harbour", sunAz: 120, sunEl: 34 }, // spectacle: the broadside
  { id: 19, a: 1240, b: 1315, light: "day", set: "harbour", sunAz: 120, sunEl: 34 }, // the Glasgow fires back and sinks
  { id: 20, a: 1315, b: 1420, light: "day", set: "harbour", sunAz: 140, sunEl: 34 }, // low on the water: the rescue boat
  { id: 21, a: 1420, b: 1500, light: "day", set: "harbour", sunAz: 160, sunEl: 30 }, // wide: the palace burns
  { id: 22, a: 1500, b: 1568, light: "day", set: "harbour", sunAz: 170, sunEl: 26 }, // low through smoke: the empty courtyard
  { id: 23, a: 1568, b: 1622, light: "day", set: "harbour", sunAz: 120, sunEl: 34 }, // up the pole: the flag is shot down
  { id: 24, a: 1622, b: 1680, light: "day", set: "harbour", sunAz: 130, sunEl: 36 }, // deck: one sailor with a bandaged arm
  { id: 25, a: 1680, b: 1752, light: "day", set: "harbour", sunAz: 140, sunEl: 36 }, // macro: the officer's watch, 38 minutes
  { id: 26, a: 1752, b: 1820, light: "day", set: "harbour", sunAz: 120, sunEl: 34 }, // tracking: Khalid slips along the waterfront
  { id: 27, a: 1820, b: 1890, light: "golden", set: "harbour", sunAz: 200, sunEl: 12 }, // the German consulate gate opens
  { id: 28, a: 1890, b: 1962, light: "golden", set: "throne", sunAz: 120, sunEl: 40 }, // Hamud on the throne, officers salute
  { id: 29, a: 1962, b: TOTAL, light: "day", set: "office", sunAz: 120, sunEl: 40 }, // finale: the bill for the shells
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
const PAL_C: V3 = [0, 7, -14];

// 1 hook: low on the Thrush's deck behind the breakfast crate, the bow gun above, the palace across the water; it fires
const S1 = (f: number) => { const g = gunAt(T(f)); return run([
  { f: 0, s: (k) => dolly(add(g, [3.1, 1.75, 1.3]), add(g, [-1.2, 1.2, -6]), pushK(k, 0, 0.004), { fov: 48, roll: 0.04 }) },
  { f: 16, dur: 10, s: () => ({ pos: add(g, [3.2, 1.9, 1.5]), look: add(g, [-1.2, 1.45, -6]), fov: 46, roll: -0.03 }) }], f); };
// 2 close: the sailor and his breakfast plate by the rail; the palace smoking far behind (soft)
const S2 = (f: number) => { const s = SP(THRUSH, 3, -2.3, THRUSH.deck, 6.5); return dolly(add(s, [1.3, 1.45, 2.5]), add(s, [-0.2, 1.42, -0.2]), pushK(f, 56, 0.004), { fov: 40, roll: -0.02 }); };
// 3 aerial: high over the harbour, gliding in toward the palace and its red flag
const S3 = (f: number) => crane(f, 118, 64, Hb(-60, 46, 110), Hb(4, 4, -10), Hb(-26, 24, 58), Hb(4, 7, -12), 50, 50);
// 4 low key: across the dark hall to the empty throne, mourners bow; a slow push
const S4 = (f: number) => dolly(Th(-0.8, 1.2, -5.2), Th(0, 1.4, 4.6), pushK(f, 182, 0.004), { fov: 48, roll: 0.03 });
// 5 tracking with Khalid as he storms through the courtyard gate (gate at x -12, z -1; he walks toward the palace door at x -4, z -14)
export const khalidWalk = (t: number): V3 => { const u = clamp01((t - 8.8) / 2.6); return Hb(lerp(-12.5, -6.5, u), 0, lerp(-0.4, -9.5, u)); };
const S5 = (f: number) => { const k = khalidWalk(T(f)); return { pos: add(k, [-1.6, 1.3, 3.0]), look: add(k, [1.25, 1.5, -3.0]), fov: 48, roll: -0.03 } as Shot; };
// 6 low hero: Khalid on the throne, the jewelled turban lifted onto his head
const S6 = (f: number) => dolly(Th(-0.7, 0.75, 1.9), Th(0, 1.75, 4.6), pushK(f, 335, 0.003), { fov: 46, roll: -0.04 });
// 7 the consul at his desk: over the treaty, he taps it
const S7 = (f: number) => run([
  { f: 395, s: (g) => crane(g, 395, 50, Of(-1.9, 2.0, -2.4), Of(0, 1.25, 0.4), Of(-0.9, 1.8, -1.5), Of(-0.22, 1.05, 0.4), 48, 46) },
  { f: 448, dur: 14, s: () => ({ pos: Of(-0.55, 1.6, -0.85), look: Of(0.12, 0.88, 0.1), fov: 40, roll: 0.02 }) }], f);
// 8 the consul turns to Hamud by the window: a two-shot, then push on Hamud's polite smile
const S8 = (f: number) => crane(f, 480, 90, Of(2.8, 1.75, -2.2), Of(-0.2, 1.6, 3.0), Of(1.6, 1.68, -0.2), Of(-0.6, 1.62, 3.4), 50, 44, 0.02);
// 9 low over the water: the warships steam in from the east (+x), smoke trailing; the camera glides with them
const S9 = (f: number) => crane(f, 570, 70, Hb(70, 1.4, 44), Hb(74, 5, 82), Hb(58, 1.6, 40), Hb(30, 5, 72), 54, 50, 0.03);
// 10 over the gun's breech on the Thrush: it swings round onto the palace across the water
const S10 = (f: number) => { const g = gunAt(23); return crane(f, 640, 60, add(g, [0.5, 1.95, 2.6]), add(g, [-2.4, 1.1, -7]), add(g, [0.3, 1.8, 2.2]), add(g, [-0.2, 1.5, -9]), 46, 40, -0.02); };
// 11 the admiral's cabin by lamplight: Rawson writes at his desk (low, from beside the lamp)
const S11 = (f: number) => dolly(Cb(-0.8, 1.35, -1.6), Cb(0.05, 1.25, 0.7), pushK(f, 702, 0.004), { fov: 46, roll: 0.03 });
// 12 macro: the ultimatum on the desk, push down to the line "by nine", the clock above (top-down tilt)
const S12 = (f: number) => run([
  { f: 770, s: (g) => crane(g, 770, 40, Cb(-0.2, 2.15, -0.75), Cb(0.05, 0.86, 0.12), Cb(-0.1, 1.95, -0.6), Cb(0.05, 0.86, 0.12), 42, 40) },
  { f: 812, dur: 22, s: () => ({ pos: Cb(-0.25, 1.35, -0.2), look: Cb(0.35, 2.05, 1.45), fov: 40, roll: 0.02 }) }], f);
// 13 low under the balcony: Khalid on the veranda, arms crossed, the letter thrown down
const S13 = (f: number) => dolly(Hb(-2.0, 5.9, -9.0), Hb(-3.2, 5.9, -12.6), pushK(f, 845, 0.003), { fov: 46, roll: 0.04 });
// 14 high: the courtyard fills with men, rifles and the old cannons rolled to the wall
const S14 = (f: number) => crane(f, 905, 95, Hb(-6, 15, 10), Hb(0, 0.5, -7), Hb(-3, 9, 5), Hb(1, 1.0, -7), 54, 48);
// 15 the Glasgow at her mooring: low on the water past her bow, crane up to her funnel and the red flag
const S15 = (f: number) => crane(f, 1000, 68, Hb(-30, 0.5, 33), Hb(-8, 3.5, 26), Hb(-24, 2.2, 36), Hb(-6, 6.5, 25), 48, 46, 0.02);
// 16 lamp: close on Khalid on the cushions; he laughs and waves the threat away
const S16 = (f: number) => dolly(Th(0.9, 1.25, 2.2), Th(-0.15, 1.3, 4.4), pushK(f, 1068, 0.004), { fov: 44, roll: -0.03 });
// 17 the clock tower: wide up its face from the courtyard, push in to the dial (nine ... two past)
const S17 = (f: number) => run([
  { f: 1130, s: (g) => crane(g, 1130, 34, Hb(26, 4, 8), add(CLOCK, [0, -2, 0]), Hb(29.5, 14, 0), CLOCK, 44, 36) },
  { f: 1166, dur: 20, s: () => ({ pos: Hb(30.6, 19.0, -6.0), look: CLOCK, fov: 34, roll: 0.03 }) }], f);
// 18 spectacle: low on the water between the ships, the broadside erupts; shake
const S18 = (f: number) => { const z = clamp01((T(f) - 40.55) / 0.5), zz = z * z * (3 - 2 * z);
  return { pos: Hb(16 - 0.6 * T(f - 1196), 12, 80), look: Hb(-1, lerp(3, 8, zz), lerp(34, -14, zz)), fov: lerp(52, 24, zz), roll: -0.04 } as Shot; };
// 19 the Glasgow fires her little gun, then is hit and settles: from the beach side, low
const S19 = (f: number) => run([
  { f: 1240, s: (g) => dolly(Hb(-31, 2.6, 17), Hb(-6, 2.6, 26), pushK(g, 1240, 0.002), { fov: 46, roll: 0.02 }) },
  { f: Math.round(GLAS_HIT * FPS) + 4, dur: 16, s: () => ({ pos: Hb(-29, 2.8, 18.5), look: Hb(-7, 1.8, 26), fov: 50, roll: -0.03 }) }], f);
// 20 low on the water: the British cutter rows up and pulls a sailor out (the rowing moves +x toward the wreck)
export const boatX = (t: number) => lerp(-26, -14.5, smooth((t - 43.8) / 2.0));
const S20 = (f: number) => { const x = boatX(T(f)); return { pos: Hb(x - 4.2, 0.9, 34.5), look: Hb(x + 0.45, 0.7, 30.6), fov: 57, roll: 0.03 } as Shot; };
// 21 wide from the water: the palace burning, smoke columns, the flag still up
const S21 = (f: number) => crane(f, 1420, 80, Hb(16, 3.5, 42), Hb(-2, 8, -12), Hb(11, 5, 33), Hb(-3, 9, -12), 52, 48);
// 22 low through the smoke in the empty courtyard: dropped rifles, a toppled cannon
const S22 = (f: number) => dolly(Hb(-6.0, 1.3, -2.2), Hb(-1, 1.0, -8.5), pushK(f, 1500, 0.003), { fov: 48, roll: -0.03 });
// 23 looking up the flagpole: the shell hits, the pole and the red flag come down
const S23 = (f: number) => run([
  { f: 1568, s: (g) => dolly(Hb(3.5, 1.4, 1.5), Hb(8, 15, -6), pushK(g, 1568, 0.002), { fov: 54, roll: 0.05 }) },
  { f: Math.round(POLE_HIT * FPS) + 6, dur: 18, s: () => ({ pos: Hb(2.5, 2.4, 3.0), look: Hb(10, 3.0, -7), fov: 54, roll: -0.03 }) }], f);
// 24 on the Thrush's deck: the one hurt sailor, his arm in a sling, a mate patching him up
const S24 = (f: number) => { const s = SP(THRUSH, 54, -1.8, THRUSH.deck, 2.0); return dolly(add(s, [1.9, 1.35, 2.6]), add(s, [-0.3, 1.25, -0.3]), pushK(f, 1622, 0.004), { fov: 44, roll: 0.03 }); };
// 25 macro: an officer's pocket watch held up, 9:02 -> 9:40; the burnt palace behind
const S25 = (f: number) => { const s = SP(THRUSH, 57, -2.4, THRUSH.deck, 4.0); return dolly(add(s, [1.1, 1.55, 1.6]), add(s, [-0.2, 1.38, -0.1]), pushK(f, 1680, 0.002), { fov: 44, roll: -0.02 }); };
// 26 tracking low along the waterfront: Khalid hurries east, looking back (he moves +x)
export const fleeX = (t: number) => 34 + 3.2 * (t - 58.2);
const S26 = (f: number) => { const x = fleeX(T(f)); return { pos: Hb(x + 4.5, 1.0, 2.6), look: Hb(x - 0.6, 1.6, -2.4), fov: 50, roll: 0.03 } as Shot; };
// 27 golden: the German consulate's gate; the guard lets Khalid in; crane up to the flag
const S27 = (f: number) => crane(f, 1820, 70, Hb(CONSUL_X - 5.0, 1.7, 4.6), Hb(CONSUL_X - 0.5, 1.5, -4), Hb(CONSUL_X - 3.0, 2.6, 3.2), Hb(CONSUL_X + 0.5, 4.2, -5), 50, 48, 0.02);
// 28 golden in the throne hall: Hamud seated; two British officers salute; a sun shaft through the arch
const S28 = (f: number) => crane(f, 1890, 72, Th(0.4, 1.5, -3.2), Th(0, 1.3, 4.5), Th(0.25, 1.5, -1.9), Th(0, 1.5, 4.3), 50, 50, -0.02);
// 29 finale: the clerk unrolls the bill on the desk to Khalid's men; push down onto the bill and the pile of shells
const S29 = (f: number) => run([
  { f: 1962, s: (g) => crane(g, 1962, 70, Of(0.35, 2.2, -3.2), Of(0.3, 1.05, 0.3), Of(0.2, 2.05, -2.7), Of(0.15, 1.1, 0.3), 56, 54, 0.02) },
  { f: 2072, dur: 36, s: () => ({ pos: Of(0.14, 2.35, -0.62), look: Of(0.14, 0.82, -0.08), fov: 46, roll: 0.0 }) }], f);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23, S24, S25, S26, S27, S28, S29].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[HOOK_FIRE, 1.0], [T_CROWNS, 0.3], [T_TREATY, 0.3], [T_AIM, 0.3], [T_BUDGE, 0.4], [OPEN_FIRE, 1.0], [OPEN_FIRE + 0.25, 0.8],
  [OPEN_FIRE + 0.55, 0.7], [GLAS_FIRE, 0.5], [GLAS_HIT, 1.0], [T_BURN, 0.3], [POLE_HIT, 0.9], [T_38, 0.3], [T_BILL, 0.4]];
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
void PAL_C;

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 4 }, { f: 56, cInf: 7 }, { f: 118, cInf: 0.5 }, { f: 182, cInf: 4 }, { f: 262, cInf: 3 }, { f: 335, cInf: 4 },
  { f: 395, cInf: 4 }, { f: 480, cInf: 4 }, { f: 570, cInf: 1 }, { f: 640, cInf: 3 }, { f: 702, cInf: 5 }, { f: 770, cInf: 6 },
  { f: 845, cInf: 3 }, { f: 905, cInf: 1 }, { f: 1000, cInf: 2 }, { f: 1068, cInf: 6 }, { f: 1130, cInf: 2 }, { f: 1196, cInf: 1 },
  { f: 1240, cInf: 2 }, { f: 1315, cInf: 3 }, { f: 1420, cInf: 1 }, { f: 1500, cInf: 4 }, { f: 1568, cInf: 2 }, { f: 1622, cInf: 6 },
  { f: 1680, cInf: 7 }, { f: 1752, cInf: 3 }, { f: 1820, cInf: 3 }, { f: 1890, cInf: 4 }, { f: 1962, cInf: 4 }, { f: 2072, dur: 30, cInf: 6 },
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
