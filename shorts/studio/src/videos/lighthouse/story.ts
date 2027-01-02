// "The Lighthouse Keeper's Last Night" (original fiction): timeline, places, cameras and lens, timed to the three-voice
// cast (shorts/lighthouse/voice: narrator am_adam, Ada bf_emma, the captain bm_george; voice 68.3 s).
export const FPS = 30;
export const TOTAL = 2130; // 71 s: voice 68.3 s + the title over the final image
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// ROCK = Grey Rock (origin): sea level y 0; the rock's plateau at y ROCK_Y around the tower; the tower (TOWER) rises to
// the gallery deck at GAL_Y with the lantern room (glass r 2.1) above it; the keeper's cottage hugs the tower's south
// side (-z). North (+z) lies the cove: a stone jetty runs from the rock out to JETTY_END, and the reef closes the cove
// at z ~52-60 except for the Needle, a gap |x| < NEEDLE_W/2 at z NEEDLE_Z. The open sea (and the storm) is beyond.
// ROOM = the keeper's room inside the cottage, built far away (-3000 z) so its lighting is its own.
export const ROCK_Y = 5;
export const TOWER: V3 = [0, ROCK_Y, 0];
export const GAL_Y = 29;
export const LAMP: V3 = [0, GAL_Y + 1.7, 0];
export const JETTY = { x: 0, z0: 12, z1: 40, y: 1.7, w: 3.2 };
export const JETTY_END: V3 = [0, JETTY.y, JETTY.z1 - 0.8];
export const NEEDLE_Z = 55, NEEDLE_W = 10;
export const ROOM: V3 = [0, 0, -3000];
export const Rm = (x: number, y: number, z: number): V3 => [ROOM[0] + x, ROOM[1] + y, ROOM[2] + z];
export const add = (a: V3, x: number, y: number, z: number): V3 => [a[0] + x, a[1] + y, a[2] + z];

// ---------------- word times (voice/captions.json) ----------------
export const T_FORTY = 0.46, T_GREY = 3.02, T_TONIGHT = 3.83, T_BRING = 4.82, T_LAST = 6.62, T_MACHINE = 7.95, T_LIGHT1 = 9.16, T_HOME1 = 10.44;
export const T_ONE = 11.0, T_GIRL = 12.06, T_REST = 13.72, T_MIDNIGHT = 14.57, T_STORM = 15.44, T_HITS = 15.68;
export const T_DARK = 17.15, T_FLARE = 17.76, T_SHIP = 18.36, T_ROCKS = 19.75, T_TURNAWAY = 20.43, T_TURN2 = 21.11;
export const T_WIND = 22.43, T_TURN3 = 23.19, T_ONLY = 24.12, T_NEEDLE = 24.89, T_GAP = 25.77, T_REEF = 26.5, T_WIDER = 27.19;
export const T_GUST = 28.83, T_SMASH = 29.05, T_GLASS = 30.03, T_LAMP = 31.28, T_DIES = 31.62, T_NOT1 = 32.46, T_NOT2 = 33.39;
export const T_GRABS = 34.71, T_LANTERN = 35.51, T_RUNS = 36.06, T_NEEDLE2 = 37.9, T_HERE = 38.64, T_FOLLOW = 38.87, T_LIGHT2 = 40.12;
export const T_SWINGS = 41.46, T_LEFT = 42.83, T_RIGHT = 43.84, T_HULL = 44.67, T_SCRAPES = 44.87, T_GROANS = 45.47, T_SLIPS = 46.49, T_COVE = 48.01;
export const T_DAWN = 49.05, T_ROWS = 50.1, T_GREYB = 51.04, T_SHAKING = 51.67, T_HANDS = 52.22;
export const T_FORTY2 = 53.1, T_PULLED = 54.76, T_BOY = 55.81, T_WATER = 56.92, T_TOMMY = 57.92;
export const T_THEY = 59.49, T_OUT = 61.16, T_CAME = 62.22, T_HOME2 = 63.19;
export const T_FOR3 = 64.16, T_GUIDED = 65.4, T_THIS = 66.66, T_HER = 67.74;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "rock" | "room" | "lantern";
/** storm 0..1: wave height, rain, wind, low cloud; beam: the lighthouse lamp is lit */
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; storm: number; beam: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 110, light: "night", set: "rock", storm: 0.25, beam: true }, // hook: the beam sweeps the sea, a ship turns away; crane up the tower
  { id: 2, a: 110, b: 180, light: "lamp", set: "lantern", storm: 0.25, beam: true }, // Ada at the lantern glass, the beam swinging past
  { id: 3, a: 180, b: 325, light: "lamp", set: "room", storm: 0.25, beam: true }, // the notice on the table, the suitcase, the boy's drawing
  { id: 4, a: 325, b: 432, light: "lamp", set: "lantern", storm: 0.25, beam: true }, // "one more night, old girl": polishing the lens
  { id: 5, a: 432, b: 490, light: "night", set: "rock", storm: 1, beam: true }, // the storm hits: a wave explodes over the rock
  { id: 6, a: 490, b: 548, light: "night", set: "rock", storm: 1, beam: true }, // over her shoulder on the gallery: the red flare
  { id: 7, a: 548, b: 606, light: "night", set: "rock", storm: 1, beam: true }, // the ship, driven at the rocks
  { id: 8, a: 606, b: 656, light: "night", set: "rock", storm: 1, beam: true }, // "Turn away! Turn!" close on Ada
  { id: 9, a: 656, b: 735, light: "night", set: "rock", storm: 1, beam: true }, // the wind won't let it turn: tracking the heeling ship
  { id: 10, a: 735, b: 840, light: "night", set: "rock", storm: 1, beam: true }, // the Needle from above, descending to the gap
  { id: 11, a: 840, b: 960, light: "lamp", set: "lantern", storm: 1, beam: true }, // the glass smashes, the lamp dies
  { id: 12, a: 960, b: 1030, light: "night", set: "lantern", storm: 1, beam: false }, // "Not tonight": her face in the lightning
  { id: 13, a: 1030, b: 1080, light: "lamp", set: "room", storm: 1, beam: false }, // macro: she grabs the hand lantern, it flares
  { id: 14, a: 1080, b: 1150, light: "night", set: "rock", storm: 1, beam: false }, // running down the jetty
  { id: 15, a: 1150, b: 1225, light: "night", set: "rock", storm: 1, beam: false }, // low hero: "Follow the light!"
  { id: 16, a: 1225, b: 1335, light: "night", set: "rock", storm: 1, beam: false }, // through the Needle: rock left, rock right
  { id: 17, a: 1335, b: 1450, light: "night", set: "rock", storm: 0.9, beam: false }, // the scrape, then the ship slides into the cove
  { id: 18, a: 1450, b: 1595, light: "golden", set: "rock", sunAz: 160, sunEl: 6, storm: 0, beam: false }, // dawn: the captain rows ashore
  { id: 19, a: 1595, b: 1730, light: "golden", set: "rock", sunAz: 120, sunEl: 7, storm: 0, beam: false }, // the captain on the jetty, over Ada's shoulder
  { id: 20, a: 1730, b: 1785, light: "golden", set: "rock", sunAz: 60, sunEl: 7, storm: 0, beam: false }, // "Tommy?"
  { id: 21, a: 1785, b: 1915, light: "golden", set: "rock", sunAz: 110, sunEl: 7, storm: 0, beam: false }, // he holds out his hand; she takes it
  { id: 22, a: 1915, b: 2040, light: "golden", set: "rock", sunAz: 20, sunEl: 6, storm: 0, beam: false }, // rowing out together, her lantern at the bow
  { id: 23, a: 2040, b: TOTAL, light: "golden", set: "rock", sunAz: 5, sunEl: 5, storm: 0, beam: false }, // the ship sails into the sunrise past the dark tower
];
export const XFADE: Record<number, number> = Object.fromEntries(SHOTS.slice(1).map((s) => [s.id, 6]));
export const WHIP: number[] = SHOTS.slice(1).filter((s) => [5, 7, 9, 14, 16].includes(s.id)).map((s) => s.a);
export const FLASH_AT = 1450; // the time jump to dawn
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
/** lightning: strike times (s); each flash is a 2-pulse 9-frame flicker */
export const STRIKES = [15.5, 19.0, 23.6, 27.2, 32.4, 33.3, 36.6, 41.9, 45.4];
export const lightningAt = (t: number) => {
  let a = 0;
  for (const s of STRIKES) { const k = (t - s) * FPS; if (k >= 0 && k < 9) a = Math.max(a, k < 2 ? 1 : k < 3 ? 0.35 : k < 5 ? 0.8 : 0.8 * (1 - (k - 5) / 4)); }
  return a;
};

// ---------------- motion paths ----------------
type Kf = [number, number, number, number]; // t, x, z, yaw (rad; 0 = bow +z, PI = bow -z)
const SHIP_K: Kf[] = [
  [0, 70, 330, 1.95], [3.6, 58, 318, 2.35], // the hook: a far ship turning away from the rock
  [14, 34, 250, 3.55], [20.2, 22, 190, 3.6], [24.5, 12, 150, 3.45], [28, 6, 118, 3.3], [38, 1, 92, 3.17], [41, 0, 80, 3.14],
  [44.9, 0, 56, 3.14], [46.5, -2, 44, 3.3], [48.3, -6, 32, 3.55],
  [48.4, -22, 30, 2.6], [71, -22, 30, 2.6], // dawn: at anchor in the cove
];
export const shipAt = (t: number): { x: number; z: number; yaw: number } => {
  let i = 0; while (i + 1 < SHIP_K.length - 1 && t >= SHIP_K[i + 1][0]) i++;
  const a = SHIP_K[i], b = SHIP_K[i + 1];
  if (t <= a[0]) return { x: a[1], z: a[2], yaw: a[3] };
  if (i === 1 && t < 14) return { x: b[1], z: b[2], yaw: b[3] }; // between the hook and the storm: hold
  if (b[0] - a[0] < 0.2) return { x: b[1], z: b[2], yaw: b[3] };
  const k = clamp01((t - a[0]) / (b[0] - a[0])), u = i === 0 ? smooth(k) : k;
  return { x: lerp(a[1], b[1], u), z: lerp(a[2], b[2], u), yaw: lerp(a[3], b[3], u) };
};
/** the rowing boat: from the ship's side to the jetty steps (shot 18), back out with both of them (shot 22) */
export const BOAT_IN = (t: number): { x: number; z: number; yaw: number } => {
  const k = smooth((t - 48.4) / 4.4);
  return { x: lerp(-17, -4.4, k), z: lerp(30, 37.8, k), yaw: lerp(2.1, 1.75, k) };
};
export const BOAT_OUT = (t: number): { x: number; z: number; yaw: number } => {
  const k = clamp01((t - 63.6) / 6);
  return { x: lerp(-3.2, -14, k), z: lerp(39, 33.5, k), yaw: lerp(-1.25, -1.4, k) };
};
/** shot 14: Ada running down the jetty (+z) with the lantern */
export const runAt = (t: number): V3 => [0.4, JETTY.y, lerp(16, 33, clamp01((t - 36.0) / 2.4))];
/** shot 23: the ship steaming out to sea past the rock, into the sunrise */
export const shipOut = (t: number): { x: number; z: number; yaw: number } => ({ x: lerp(-8, 2, clamp01((t - 68) / 3)), z: lerp(80, 104, clamp01((t - 68) / 3)), yaw: 0.25 });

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
/** point on the ship in ship-local coordinates (x starboard... bow +z), on the calm-water pose (no heave) */
export const shipPt = (t: number, lx: number, ly: number, lz: number): V3 => {
  const s = shipAt(t), c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
  return [s.x + lx * c + lz * sn, ly, s.z - lx * sn + lz * c];
};

/** where Ada stands in each place */
export const ADA_GAL: V3 = [-1.2, GAL_Y + 0.04, 3.3]; // the gallery, north side, facing the sea
export const ADA_GAL6: V3 = [2.82, GAL_Y + 0.04, 0.8]; // the gallery's east side, looking north along it (shot 6)
export const FLARE_AT: [number, number] = [25, 175]; // where the flare hangs (x, z)
export const ADA_LR: V3 = [-0.9, GAL_Y + 0.14, 1.15]; // inside the lantern room by the north glass
export const ADA_ROOM: V3 = Rm(-0.6, 0, -0.9);

// 1 hook: low over the swell, the beam sweeps over the lens; crane up toward the lantern as the far ship turns away
const S1 = (f: number) => crane(f, 0, 110, [26, 2.2, 46], [0, 14, 0], [15, 9, 30], [0, 26, 0], 52, 46, 0.03);
// 2 Ada at the north glass, the sea behind her; slow push from inside the lantern room
const S2 = (f: number) => dolly([1.25, GAL_Y + 1.65, 1.55], [ADA_LR[0] - 0.12, GAL_Y + 1.6, ADA_LR[2] - 0.1], pushK(f, 110, 0.0025), { fov: 50, roll: -0.03 });
// 3 the keeper's room: top-down on the notice, tilt up and across to Ada packing her suitcase (the drawing on the wall)
const S3 = (f: number) => run([
  { f: 180, s: (g) => dolly(Rm(0.88, 2.0, 0.52), Rm(0.85, 0.81, 0.12), pushK(g, 180, 0.0025), { fov: 42, roll: 0.0 }) },
  { f: 250, dur: 34, s: () => ({ pos: Rm(1.6, 1.5, 1.9), look: Rm(-0.6, 1.25, -1.2), fov: 46, roll: 0.02 }) }], f);
// 4 polishing the lens: close two-shot of Ada and the great lens, warm glow; push to her face on "old girl"
export const ADA_4: V3 = [0.6, GAL_Y + 0.14, 1.7];
const S4 = (f: number) => run([
  { f: 325, s: (g) => dolly([-0.8, GAL_Y + 1.5, 0.6], [ADA_4[0], GAL_Y + 1.25, ADA_4[2]], pushK(g, 325, 0.0015), { fov: 52, roll: 0.02 }) },
  { f: 372, dur: 40, s: () => ({ pos: [-0.35, GAL_Y + 1.6, 0.85], look: [ADA_4[0], GAL_Y + 1.45, ADA_4[2]], fov: 44, roll: 0.03 }) }], f);
// 5 the storm hits: wide and low on the north side, the rock and tower in the lightning, a wave explodes
const S5 = (f: number) => dolly([30, 4.5, 62], [0, 12, 4], pushK(f, 432, 0.004), { fov: 50, roll: 0.05 });
// 6 over Ada's shoulder on the gallery: the flare bursts out over the sea
const S6 = (f: number) => crane(f, 490, 58, [3.0, GAL_Y + 1.4, -1.5], [4.5, GAL_Y + 9, 175], [3.0, GAL_Y + 1.38, -1.62], [4.5, GAL_Y + 11, 175], 50, 48, -0.04);
// 7 the ship, driven at the rocks: low on the water ahead of it, its bow plunging at the lens
const S7 = (f: number) => { const p = shipPt(T(f), 0, 0, 0); return { pos: [p[0] - 18, 3.2, p[2] - 44], look: [p[0], 5, p[2]], fov: 46, roll: 0.06 } as Shot; };
// 8 close on Ada at the rail: "Turn away! Turn!"
const S8 = (f: number) => dolly([ADA_GAL[0] + 1.3, GAL_Y + 1.6, ADA_GAL[2] + 2.0], [ADA_GAL[0], GAL_Y + 1.3, ADA_GAL[2]], pushK(f, 606, 0.003), { fov: 44, roll: 0.05 });
// 9 tracking alongside the heeling ship, smoke torn sideways
const S9 = (f: number) => { const p = shipPt(T(f), 0, 0, 0); return { pos: [p[0] + 34, 6.5, p[2] + 6], look: [p[0], 6, p[2] - 4], fov: 48, roll: -0.06 } as Shot; };
// 10 the Needle from above: high over the reef, descending toward the gap
const S10 = (f: number) => { const u = glide((f - 735) / 105), b = shipPt(T(f), 0, 0, 0); return { pos: [b[0] + lerp(10, 4, u), lerp(38, 26, u), b[2] + lerp(30, 26, u)], look: [lerp(b[0], 0, 0.6), 0, lerp(b[2] - 30, NEEDLE_Z, u)], fov: 52, roll: 0.02 } as Shot; };
// 11 the lantern room: the north pane bursts, the flame dies
export const ADA_11: V3 = [-1.05, GAL_Y + 0.14, 1.5];
const S11 = (f: number) => dolly([1.2, GAL_Y + 1.7, 1.45], [ADA_11[0], GAL_Y + 1.75, ADA_11[2] + 0.05], pushK(f, 840, 0.0015), { fov: 56, roll: -0.03 });
// 12 "Not tonight": close on her face in the dark, lightning flickers
const S12 = (f: number) => dolly([ADA_LR[0] + 1.42, GAL_Y + 1.62, ADA_LR[2] + 0.9], [ADA_LR[0] + 0.02, GAL_Y + 1.35, ADA_LR[2] - 0.02], pushK(f, 960, 0.001), { fov: 58, roll: 0.04 });
// 13 macro: the hand lantern on its hook by the door, she takes it
const S13 = (f: number) => dolly(Rm(0.8, 1.5, 1.9), Rm(2.4, 1.15, 0.05), pushK(f, 1030, 0.002), { fov: 52, roll: -0.03 });
// 14 running down the jetty: tracking from the side and ahead, waves bursting behind
const S14 = (f: number) => { const p = runAt(T(f)); return { pos: [p[0] + 5.5, 2.9, p[2] + 4.2], look: [p[0], 2.5, p[2] - 0.5], fov: 48, roll: 0.05 } as Shot; };
// 15 low hero at the jetty end: Ada and the lantern raised, the ship's bow looming in the Needle behind her
const S15 = (f: number) => dolly([JETTY_END[0] - 0.6, JETTY.y + 0.45, JETTY_END[2] - 2.7], [JETTY_END[0] - 0.1, JETTY.y + 2.2, JETTY_END[2] + 3.1], pushK(f, 1150, 0.003), { fov: 54, roll: -0.05 });
// 16 through the Needle: on the bow, low, the rocks sliding past on both sides, Ada's lantern dead ahead
const S16 = (f: number) => { const p = shipPt(T(f), 0, 6.6, 15.5); return { pos: p, look: [p[0], 3.5, p[2] - 40], fov: 56, roll: 0.03 } as Shot; };
// 17 the scrape (close on the hull against the rock), then high and wide as the ship slides into the calm cove
const S17 = (f: number) => run([
  { f: 1335, s: (g) => { const p = shipPt(T(g), -3.4, 1.5, -2); return { pos: [p[0] + 5.5, 4.6, p[2] - 7.5], look: p, fov: 48, roll: 0.05 }; } },
  { f: 1388, dur: 36, s: () => ({ pos: [36, 30, 58], look: [-4, 0, 32], fov: 48, roll: 0.0 }) }], f);
// 18 dawn: low on the cove, the boat rowing in toward the jetty steps, the ship at anchor behind; close on the hands
const S18 = (f: number) => run([
  { f: 1450, s: (g) => { const b = BOAT_IN(T(g)); return { pos: [b.x + 4.2, 1.6, b.z + 5.8], look: [b.x - 1.2, 1.1, b.z - 1.2], fov: 46, roll: 0.02 }; } },
  { f: 1540, dur: 24, s: (g) => { const b = BOAT_IN(T(g)); const cx = b.x - Math.sin(b.yaw) * 0.2, cz = b.z - Math.cos(b.yaw) * 0.2; return { pos: [cx + 0.6, 1.6, cz + 2.4], look: [cx, 1.05, cz], fov: 44, roll: 0.03 }; } }], f);
// 19 the captain on the jetty, over Ada's shoulder
export const ADA_J: V3 = [0.55, JETTY.y, 36.3];
export const CAP_J: V3 = [-0.2, JETTY.y, 37.15];
const S19 = (f: number) => dolly([CAP_J[0] + 1.35, JETTY.y + 1.6, CAP_J[2] - 1.55], [CAP_J[0], JETTY.y + 1.45, CAP_J[2]], pushK(f, 1595, 0.0012), { fov: 46, roll: 0.02 });
// 20 "Tommy?": close on Ada over the captain's shoulder
const S20 = (f: number) => dolly([ADA_J[0] - 1.15, JETTY.y + 1.6, ADA_J[2] + 1.4], [ADA_J[0] - 0.02, JETTY.y + 1.5, ADA_J[2]], pushK(f, 1730, 0.002), { fov: 48, roll: -0.02 });
// 21 the two-shot in profile, the rising sun behind; he offers his hand, she takes it
const S21 = (f: number) => dolly([4.1, JETTY.y + 1.25, 40.2], [0.18, JETTY.y + 1.2, 36.7], pushK(f, 1785, 0.0003), { fov: 46, roll: 0.0 });
// 22 rowing out together: low beside the boat, the lantern at the bow, the dark tower behind
const S22 = (f: number) => { const b = BOAT_OUT(T(f)); return { pos: [b.x + 2.0, 1.8, b.z + 6.4], look: [b.x - 0.3, 0.95, b.z], fov: 46, roll: 0.02 } as Shot; };
// 23 the final image: the ship steams out past the reef into the sunrise, the dark tower in the foreground; crane up
const S23 = (f: number) => crane(f, 2040, 90, [-12, 10, -24], [2, 21, 30], [-13, 24, -28], [2, 8, 110], 50, 48, 0.0);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_HITS, 0.8], [T_SMASH, 0.9], [T_SCRAPES, 0.8], [T_GROANS, 0.5]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
/** storm shake: a slow handheld wobble in the storm shots (deterministic) */
const wob = (t: number, s: number) => s * (Math.sin(t * 2.1) * 0.6 + Math.sin(t * 3.7 + 1) * 0.4);
const whipAt = (f: number) => { for (const w of WHIP) { const k = (f - w) / 7; if (k >= 0 && k < 1) return (1 - glide(k)); } return 0; };
export const camAt = (id: number, f: number): Cam => {
  let c = run(CAMS[id], f);
  const s = SHOTS[id - 1], t = T(f);
  if (s.storm > 0.5 && s.set !== "room") { const d = 0.012 * s.storm; c = { ...c, look: [c.look[0] + wob(t, d * 20), c.look[1] + wob(t + 3, d * 14), c.look[2]], roll: c.roll + wob(t + 7, d) }; }
  const w = whipAt(f);
  if (w) {
    const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
    const L = Math.hypot(...d), hh = Math.hypot(d[0], d[2]) || 1, m = 0.55 * L * w;
    c = { ...c, look: [c.look[0] - (d[2] / hh) * m, c.look[1], c.look[2] + (d[0] / hh) * m], roll: c.roll + 0.08 * w };
  }
  const a = kickAt(t);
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
  { f: 0, cInf: 1 }, { f: 110, cInf: 6 }, { f: 180, cInf: 5 }, { f: 325, cInf: 6 }, { f: 432, cInf: 1 }, { f: 490, cInf: 2.5, focus: () => [ADA_GAL6[0], ADA_GAL6[1] + 1.6, ADA_GAL6[2]] },
  { f: 548, cInf: 1.5 }, { f: 606, cInf: 6 }, { f: 656, cInf: 1.5 }, { f: 735, cInf: 0.5 }, { f: 840, cInf: 4 }, { f: 960, cInf: 6 },
  { f: 1030, cInf: 6 }, { f: 1080, cInf: 3 }, { f: 1150, cInf: 4 }, { f: 1225, cInf: 2 }, { f: 1335, cInf: 3 }, { f: 1388, dur: 30, cInf: 0.5 },
  { f: 1450, cInf: 3 }, { f: 1545, dur: 20, cInf: 5 }, { f: 1595, cInf: 5 }, { f: 1730, cInf: 6 }, { f: 1785, cInf: 4 }, { f: 1915, cInf: 3 }, { f: 2040, cInf: 1 },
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
