// "The Warship That Became an Island" (Java Sea, 1942): timeline, places, cameras and lens, timed to the Adam voice
// (shorts/island/voice/captions.json, voice 70.3 s).
export const FPS = 30;
export const TOTAL = 2205; // 73.5 s (voice 70.3 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places (cameras look along -z, so screen right = +x); each has its own sea at y 0 ----------------
export type Set = "isles" | "open" | "port" | "jungle" | "aus" | "museum" | "rooms";
export const ORIGIN: Record<Set, V3> = { isles: [0, 0, 0], open: [4000, 0, 0], port: [0, 0, 4000], jungle: [4000, 0, 4000], aus: [-4000, 0, 0], museum: [-4000, 0, 4000], rooms: [0, 0, -4000] };
export const at3 = (s: Set, x: number, y: number, z: number): V3 => [ORIGIN[s][0] + x, ORIGIN[s][1] + y, ORIGIN[s][2] + z];
export const ROOM_X = [-20, 20];
export const Rm = (k: number, x: number, y: number, z: number) => at3("rooms", ROOM_X[k] + x, y, z);
// the ship, in her own frame (bow +z): length, beam, deck, boat deck, flying bridge
export const SL = 36, SB = 8, DK = 2.2, BD = 4.6, PH = 6.8;
export const JETTY = 2.6, SAND = 0.5;

// ---------------- word times (voice/captions.json) ----------------
export const T_ESC = 1.0, T_NAVY = 2.64, T_PRET = 3.65, T_CRUSH = 6.27, T_ORDER = 10.47, T_RUN = 11.16, T_AUS = 11.56, T_SLOW = 15.94, T_GUN = 16.95, T_SEA = 18.87, T_SKY = 19.43, T_FOUR = 20.16, T_ALONE = 23.13;
export const T_GRAB = 24.8, T_SAW = 25.27, T_CUT = 25.81, T_BR = 26.17, T_NET = 27.26, T_PAINT = 28.62, T_STEP = 30.04, T_ISLE = 31.82, T_PROB = 33.47, T_MOVE = 34.99, T_STILL = 36.56, T_REAL = 37.29, T_DARK = 40.22, T_ENG = 42.05, T_SLIP = 42.87;
export const T_ONE = 45.28, T_EXTRA = 45.68, T_WILT = 48.03, T_FRESH = 49.3, T_KEPT = 50.06, T_CREPT = 51.77, T_OPEN = 54.68, T_REACH = 57.23, T_LAST = 58.71, T_JOIN = 60.76, T_SUBS = 62.73, T_MUS = 64.56, T_WAS = 68.02, T_RUN2 = 68.55, T_LIFE = 69.58;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm?: number; fog?: [number, number]; what: string };
const L0: [number, Light, Set, string, Partial<ShotDef>?][] = [
  [0, "day", "isles", "hook: sailors peek out of the leaves, a destroyer slides past", { sunAz: 135, sunEl: 42 }],
  [79, "day", "isles", "from the air: which island is the ship?", { sunAz: 130, sunEl: 40 }],
  [165, "golden", "open", "the Allied fleet burns off Java", { sunAz: 30, sunEl: 9 }],
  [252, "lamp", "rooms", "the radio room: an order comes in"],
  [333, "lamp", "rooms", "the chart: run for Australia"],
  [373, "day", "port", "the little minesweeper", { sunAz: 140, sunEl: 36 }],
  [464, "day", "open", "slow: a fishing boat passes her", { sunAz: 130, sunEl: 44 }],
  [494, "day", "open", "one big gun", { sunAz: 140, sunEl: 34 }],
  [532, "day", "open", "Japan owned the sea and the sky", { sunAz: 60, sunEl: 40, storm: 0.35 }],
  [603, "golden", "port", "four ships", { sunAz: 140, sunEl: 15 }],
  [665, "night", "open", "alone"],
  [718, "day", "jungle", "the crew grabs saws", { sunAz: 130, sunEl: 44 }],
  [768, "day", "jungle", "a branch comes down", { sunAz: 140, sunEl: 44 }],
  [803, "day", "jungle", "nets over the deck", { sunAz: 135, sunEl: 48 }],
  [851, "day", "jungle", "painting the hull", { sunAz: 130, sunEl: 40 }],
  [889, "day", "jungle", "they step back: a small, leafy island", { sunAz: 140, sunEl: 38 }],
  [979, "day", "isles", "one problem", { sunAz: 130, sunEl: 40 }],
  [1022, "day", "isles", "islands do not move", { sunAz: 135, sunEl: 40 }],
  [1071, "day", "isles", "perfectly still", { sunAz: 130, sunEl: 54 }],
  [1104, "day", "isles", "right beside the real ones", { sunAz: 140, sunEl: 34 }],
  [1138, "night", "isles", "the lamp goes out"],
  [1226, "night", "isles", "the island slips away"],
  [1327, "golden", "isles", "one extra island", { sunAz: 140, sunEl: 13 }],
  [1405, "day", "isles", "the leaves wilt", { sunAz: 130, sunEl: 46 }],
  [1456, "day", "isles", "fresh ones", { sunAz: 140, sunEl: 40 }],
  [1526, "night", "isles", "past the Japanese navy"],
  [1619, "golden", "open", "the open ocean", { sunAz: 35, sunEl: 9 }],
  [1673, "day", "aus", "Australia", { sunAz: 140, sunEl: 38 }],
  [1744, "golden", "aus", "the last ship to escape", { sunAz: 140, sunEl: 15 }],
  [1822, "day", "aus", "she joins the Australian navy", { sunAz: 130, sunEl: 42 }],
  [1866, "day", "open", "hunting submarines", { sunAz: 135, sunEl: 40 }],
  [1912, "day", "museum", "today, a museum", { sunAz: 140, sunEl: 38 }],
  [1964, "golden", "isles", "for nine days, an island", { sunAz: 25, sunEl: 9 }],
  [2054, "night", "open", "the final image: running for its life"],
];
export const SHOTS: ShotDef[] = L0.map(([a, light, set, what, o], i) => ({ id: i + 1, a, b: L0[i + 1]?.[0] ?? TOTAL, light, set, what, ...o }));
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, s.id === 34 ? 12 : 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => ![3, 5, 8, 16, 17, 21, 22, 27, 33, 34].includes(s.id)).map((s) => s.a);
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- the ship: where she is, her heading and her dress in every shot (shared with cast.ts) ----------------
const T = (f: number) => f / FPS;
const at = (i: number) => SHOTS[i - 1].a, len = (i: number) => SHOTS[i - 1].b - SHOTS[i - 1].a;
const U = (i: number, f: number) => clamp01((f - at(i)) / len(i));
export type Dress = "" | "green" | "brown";
type ShipDef = { p: (t: number) => [number, number]; yaw: number; dress: Dress; v?: number };
const HP = Math.PI / 2, still = (x = 0, z = 0) => () => [x, z] as [number, number];
const sailing = (x: number, z: number, yaw: number, v: number, t0: number) => (t: number) => [x + Math.sin(yaw) * v * (t - t0), z + Math.cos(yaw) * v * (t - t0)] as [number, number];
const mv = (x: number, z: number, yaw: number, v: number, id: number, dress: Dress): ShipDef => ({ p: sailing(x, z, yaw, v, T(L0[id - 1][0])), yaw, dress, v });
export const SHIP: Record<number, ShipDef> = {
  1: { p: still(), yaw: HP, dress: "green" }, 2: { p: still(), yaw: 1.15, dress: "green" }, 6: { p: still(0, 2), yaw: 0.62, dress: "" },
  7: mv(0, 0, 0.75, 1.6, 7, ""), 8: mv(0, 0, HP, 2.5, 8, ""), 11: mv(0, 0, 2.75, 5, 11, ""),
  14: { p: still(0, -17), yaw: HP, dress: "" }, 15: { p: still(0, -17), yaw: HP, dress: "" }, 16: { p: still(1, -30), yaw: 1.0, dress: "green" },
  17: { p: still(), yaw: HP, dress: "green" }, 18: mv(-15, -8, HP, 8, 18, "green"), 19: { p: still(), yaw: HP, dress: "green" }, 20: { p: still(5, 0), yaw: 0.5, dress: "green" },
  21: { p: still(), yaw: HP, dress: "green" }, 22: mv(-3, -6, 0.8, 4.5, 22, "green"), 23: { p: still(5, -46), yaw: 1.0, dress: "green" }, 24: { p: still(), yaw: HP, dress: "brown" }, 25: { p: still(), yaw: HP, dress: "green" },
  26: mv(0, 0, HP, 1.2, 26, "green"), 27: mv(0, 0, 2.7, 7, 27, "green"), 28: mv(-6, 2.3, HP, 3, 28, "brown"), 29: { p: still(0, 2.3), yaw: HP, dress: "brown" }, 30: { p: still(0, 2.3), yaw: HP, dress: "" },
  31: mv(0, 0, 2.45, 7, 31, ""), 32: { p: still(4, -16), yaw: 0.95, dress: "" }, 33: { p: still(), yaw: 0.85, dress: "green" }, 34: mv(0, 0, 0.42, 7, 34, "green"),
};
/** a point in the ship's own frame: a = along (bow +), y = height, w = toward the side that faces the lens at yaw 90 deg */
export const D = (id: number, f: number, a: number, y: number, w: number): V3 => {
  const s = SHIP[id], o = ORIGIN[SHOTS[id - 1].set], t = T(f), [x, z] = s.p(t), sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
  return [o[0] + x + a * sn - w * cs, o[1] + y + 0.05 * Math.sin(t * 1.1), o[2] + z + a * cs + w * sn];
};
export const dest1 = (t: number) => 26 - 11 * t; // shot 1: the destroyer's x behind them
export const dest26 = (t: number) => -30 + 9 * (t - 50.87);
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

const pushK = (f: number, f0: number, rate: number) => Math.exp(-rate * Math.max(0, f - f0));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const crane = (f: number, f0: number, n: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0: number, fov1: number, roll = 0): Shot => {
  const u = glide((f - f0) / n);
  return { pos: lerp3(p0, p1, u), look: lerp3(l0, l1, u), fov: lerp(fov0, fov1, u), roll };
};
export const add = (a: V3, x: number, y: number, z: number): V3 => [a[0] + x, a[1] + y, a[2] + z];
const shake = (f: number, k: number) => k * (Math.sin(f * 1.7) * 0.6 + Math.sin(f * 2.9 + 1) * 0.4);

const sway = (f: number, k = 1) => k * 0.012 * Math.sin(f * 0.045);
const push = (i: number, p: V3, l: V3, rate: number, fov: number, roll = 0) => (f: number) => dolly(p, l, pushK(f, at(i), rate), { fov, roll: roll + sway(f) });
const go = (i: number, p0: V3, l0: V3, p1: V3, l1: V3, f0: number, f1: number, roll = 0) => (f: number) => { const c = crane(f, at(i), len(i), p0, l0, p1, l1, f0, f1, roll); return { ...c, roll: roll + sway(f) }; };
const I = (x: number, y: number, z: number) => at3("isles", x, y, z), O = (x: number, y: number, z: number) => at3("open", x, y, z), Pt = (x: number, y: number, z: number) => at3("port", x, y, z);
const J = (x: number, y: number, z: number) => at3("jungle", x, y, z), Au = (x: number, y: number, z: number) => at3("aus", x, y, z), Mu = (x: number, y: number, z: number) => at3("museum", x, y, z);
/** a camera riding with the ship: positions in her frame */
const ride = (i: number, p0: V3, l0: V3, p1: V3, l1: V3, f0: number, f1: number, roll = 0) => (f: number): Shot => { const u = glide(U(i, f)); return { pos: D(i, f, ...lerp3(p0, p1, u)), look: D(i, f, ...lerp3(l0, l1, u)), fov: lerp(f0, f1, u), roll: roll + sway(f) }; };
const CAMF: ((f: number) => Shot)[] = [
  ride(1, [12.35, 4.1, 8.0], [12.02, 3.95, 2], [12.1, 4.3, 8.6], [12.15, 4.0, 2], 44, 48, 0.02),
  go(2, I(-10, 26, 52), I(0, 1, -10), I(6, 22, 46), I(0, 2, -8), 46, 42, -0.02),
  go(3, O(-4, 1.5, 24), O(1, 6, -20), O(-1, 2.6, 17), O(1, 6, -20), 52, 48, 0.03),
  go(4, Rm(0, 1.3, 2.3, 3.1), Rm(0, -0.4, 1.3, -1.6), Rm(0, 0.2, 2.05, 2.3), Rm(0, -0.46, 1.3, -1.5), 46, 44),
  go(5, Rm(1, -0.7, 1.6, 1.3), Rm(1, 0.12, 1.95, -3.9), Rm(1, -0.1, 1.7, 0.7), Rm(1, 0.12, 1.78, -3.9), 40, 36),
  go(6, Pt(9, 2.2, 32), Pt(0, 4.4, 0), Pt(5.5, 2.6, 26), Pt(0.3, 4.0, 4), 50, 44),
  ride(7, [25, 1.6, 12], [10, 3.8, 0], [23, 1.6, 11], [9, 3.8, 0], 48, 46),
  ride(8, [12.4, 4.9, 8.4], [12.1, 3.95, 1], [15.4, 4.7, 7.6], [12.5, 4.0, 1], 46, 45, -0.03),
  go(9, O(-7, 1.4, 18), O(0, 6.5, -30), O(-4, 1.6, 12), O(0, 9.5, -30), 54, 56, 0.03),
  go(10, Pt(-6, 9, 46), Pt(-1, 3, -2), Pt(3, 7.5, 40), Pt(0, 3, -2), 46, 44),
  (f) => { const u = glide(U(11, f)), s = D(11, f, 0, 0, 0); return { pos: [s[0] - 6 + 2 * u, 13 + 12 * u, s[2] + 34 + 14 * u], look: [s[0] + 1, 8 + 3.5 * u, s[2] - 4], fov: 48, roll: sway(f) }; },
  push(12, J(60.35, 1.85, 5.3), J(60.2, 1.85, 0), 0.003, 42, -0.02),
  go(13, J(86.2, 1.0, 6.2), J(85.1, 2.2, 0), J(85.8, 1.1, 5.6), J(85.1, 1.9, 0), 48, 48, 0.03),
  ride(14, [-12.6, 4.4, 6.4], [-11.6, 3.3, 0], [-11.4, 4.3, 6.4], [-11.5, 3.3, 0], 47, 47),
  ride(15, [4.6, 1.4, 11.0], [3.2, 2.2, 4], [3.4, 1.7, 10.0], [2.9, 2.2, 4], 42, 40, 0.02),
  (f) => run([{ f: at(16), s: go(16, J(0.7, 1.9, 7.6), J(0.1, 2.1, 0), J(0.5, 2.0, 7.0), J(0.1, 2.3, 0), 44, 44) }, { f: 912, dur: 34, s: (g) => ({ pos: lerp3(J(0.4, 4.6, 12.4), J(-1.2, 5.6, 9.6), clamp01((g - 912) / 67)), look: J(0.9, 3.4, -28), fov: 46, roll: sway(g) }) }], f),
  push(17, D(17, 0, 12.35, 4.0, 5.1), D(17, 0, 12.0, 3.68, 2.4), 0.007, 38),
  go(18, I(1.6, 1.7, 17.5), I(-0.4, 2.4, 0), I(1.2, 1.5, 15.5), I(0.6, 2.3, 0), 48, 46, 0.02),
  ride(19, [-12.8, 3.9, 6.6], [-11.9, 3.7, 0], [-12.4, 3.85, 6.7], [-11.9, 3.7, 0], 47, 47, -0.02),
  go(20, I(-13, 4.5, 46), I(-7, 4, -14), I(-6, 5.4, 45), I(-1, 4, -8), 48, 48),
  (f) => run([{ f: at(21), s: (g) => ({ pos: D(21, g, 4.7 - 0.002 * (g - 1138), PH + 1.55, 3.0 - 0.005 * (g - 1138)), look: D(21, g, 4.42, PH + 1.3, 0), fov: 42, roll: sway(g) }) }, { f: Math.round(T_DARK * 30) - 24, dur: 20, s: (g) => ({ pos: D(21, g, 4.6, PH + 1.6, 3.6), look: D(21, g, 4.2, PH + 1.75, 0), fov: 42, roll: sway(g) }) }], f),
  (f) => { const u = glide(U(22, f)); return { pos: lerp3(I(6, 2.2, 36), I(12, 3.2, 40), u), look: lerp3(I(-1, 5, -8), I(6, 5, 0), u), fov: lerp(44, 46, u), roll: sway(f) }; },
  go(23, I(-1.9, 1.7, 17.4), I(0.6, 2.6, 0), I(-1.0, 1.6, 15.8), I(0.9, 2.4, 0), 46, 44, -0.01),
  push(24, D(24, 0, -11.5, 4.0, 2.9), D(24, 0, -11.75, 3.72, 0), 0.006, 40),
  ride(25, [-10.4, 4.6, 7.2], [-11.4, 3.4, 0], [-12.4, 4.0, 6.2], [-11.8, 3.4, 0], 48, 46),
  ride(26, [-13.4, 3.6, 5.2], [-11.9, 3.9, -2], [-12.7, 3.75, 4.7], [-12.0, 3.8, -2], 48, 45, 0.02),
  (f) => { const u = glide(U(27, f)), s = D(27, f, 0, 0, 0); return { pos: [s[0] - 10 + 3 * u, 9 + 13 * u, s[2] + 36 + 14 * u], look: [s[0] + 1, 4 + 1.5 * u, s[2] - 6], fov: 46, roll: sway(f) }; },
  ride(28, [8.0, 4.8, 8.8], [9.3, 4.0, -4], [9.2, 4.6, 7.8], [9.7, 4.0, -4], 50, 47),
  (f) => { const u = glide(U(29, f)); return { pos: D(29, f, 4.9 - 0.3 * u, PH + 1.35, 3.6 - 1.2 * u), look: D(29, f, 4.35, PH + 1.3, 0), fov: 42, roll: sway(f) }; },
  ride(30, [-10.8, 3.9, 6.0], [-11.55, 3.5, 0], [-11.3, 3.8, 5.4], [-11.58, 3.5, 0], 42, 40),
  (f) => { const u = U(31, f), s = D(31, 1866, 0, 0, 0); return { pos: [s[0] - 13, 4.4 + 1.5 * u, s[2] + 27], look: [s[0] - 3 - 0.4 * u, 7 + 2.5 * u, s[2] - 6], fov: 52, roll: 0.02 + sway(f) }; },
  go(32, Mu(-1.6, 3.1, 10.8), Mu(0.9, 3.7, -4), Mu(-0.6, 3.0, 10.2), Mu(0.75, 3.7, -4), 48, 46),
  go(33, I(16, 2.0, 40), I(1.5, 6, 0), I(9, 3.0, 34), I(1.0, 5.6, 0), 44, 42),
  (f) => { const u = glide((f - 2054) / 140), s = D(34, f, 0, 0, 0); return { pos: [s[0] + lerp(11, 19, u), lerp(1.6, 5.4, u), s[2] + lerp(27, 46, u)], look: [s[0] + lerp(1, 0, u), lerp(5, 7.5, u), s[2]], fov: lerp(46, 44, u), roll: sway(f) }; },
];
const CAMS: Record<number, Key[]> = Object.fromEntries(CAMF.map((s, i) => [i + 1, [{ f: SHOTS[i].a, s }]]));
const KICKS: [number, number][] = [[T_CRUSH + 0.1, 1], [T_GUN + 0.35, 0.7], [27.05, 0.8], [T_SUBS + 0.12, 1.2]];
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
const CINF = [4, 0.6, 0.8, 3, 3, 1.2, 1.5, 4, 0.6, 0.6, 0.6, 5, 3, 3, 3, 2, 6, 2, 3, 0.6, 5, 0.6, 2, 6, 3, 2.5, 0.6, 2, 5, 4, 0.8, 1.5, 0.6, 0.6];
export const DOF: Dof[] = [...SHOTS.map((s, i) => ({ f: s.a, cInf: CINF[i] }))];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const OUT_FRAMES = TOTAL;
export const remapF = (f: number) => f;
export const D0 = G;
