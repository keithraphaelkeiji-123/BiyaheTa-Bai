// "The Dancing Plague" (Strasbourg, 1518): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/dance/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2040; // 68 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The street runs along x with half-timbered fronts at z = +-STREET_W; the cathedral closes its west end.
export const STREET_W = 5.5;
export const CATHEDRAL_X = -58;
export const DOOR: V3 = [6, 0, STREET_W];
export const SPOT: V3 = [5, 0, 1.4]; // where Frau Troffea dances
export const HALL: V3 = [300, 0, 300]; // guildhall: stage along the back wall (local z 2.2 .. 4.4, top 0.9)
export const STAGE_Y = 0.9;
export const COUNCIL: V3 = [340, 0, 300];
export const HILLS: V3 = [-300, 0, 300];
export const CHAPEL: V3 = [24, 0, 15]; // local to HILLS
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
/** the cart rolls along the hill road (local x) during shot 10 */
export const cartX = (t: number) => lerp(-16, 12, smooth((t - 42.6) / 4.2));

// ---------------- key times (s, from the captions) ----------------
export const T_STEP = 2.07, T_DANCE = 4.33, T_JOIN = 11.69, T_HOT = 19.46, T_MORE = 21.16, T_DROP = 36.9;
export const T_BAN1 = 39.67, T_BAN2 = 40.84, T_SHOES = 47.21, T_STOP = 49.61, T_NAME = 52.82, T_STRESS = 57.47, T_YAWN = 59.62;
export const T_ONE = 60.38, T_ALL = 61.93, T_PARTY = 65.53;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "street" | "hall" | "council" | "hills";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 186, light: "day", set: "street" }, // July 1518: she steps out and starts dancing
  { id: 2, a: 186, b: 334, light: "night", set: "street" }, // she dances for days
  { id: 3, a: 334, b: 482, light: "day", set: "street" }, // neighbours join: thirty people
  { id: 4, a: 482, b: 610, light: "lamp", set: "council" }, // the doctors: hot blood
  { id: 5, a: 610, b: 664, light: "lamp", set: "council" }, // the cure? more dancing!
  { id: 6, a: 664, b: 818, light: "lamp", set: "hall" }, // guildhall, stage, musicians
  { id: 7, a: 818, b: 991, light: "day", set: "street" }, // it backfires: four hundred
  { id: 8, a: 991, b: 1131, light: "golden", set: "street", sunAz: 150, sunEl: 12 }, // bloody feet, dropped
  { id: 9, a: 1131, b: 1278, light: "day", set: "street" }, // music banned, dancing banned
  { id: 10, a: 1278, b: 1437, light: "day", set: "hills" }, // carted to the shrine, red shoes
  { id: 11, a: 1437, b: 1505, light: "golden", set: "street", sunAz: 140, sunEl: 10 }, // by September it just stops
  { id: 12, a: 1505, b: 1632, light: "night", set: "street" }, // mass psychogenic illness
  { id: 13, a: 1632, b: 1806, light: "night", set: "street" }, // stress jumps person to person, like a yawn
  { id: 14, a: 1806, b: 1907, light: "night", set: "street" }, // one starts, everyone follows
  { id: 15, a: 1907, b: TOTAL, light: "lamp", set: "hall" }, // the cure: throw them a party
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 6, 3: 6, 4: 6, 6: 6, 7: 6, 8: 6, 9: 6, 10: 6, 11: 6, 12: 8, 15: 8 };
export const WHIP: number[] = [186, 334, 482, 664, 818, 991, 1131, 1278, 1437, 1505, 1632, 1806, 1907];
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
const orbit = (c: V3, r: number, y: number, a: number, look: V3, rest: Partial<Cam> = {}): Shot => ({ pos: [c[0] + r * Math.cos(a), y, c[2] + r * Math.sin(a)], look, ...rest });
const Hl = (x: number, y: number, z: number) => h(HALL, x, y, z);
const Co = (x: number, y: number, z: number) => h(COUNCIL, x, y, z);
const Hi = (x: number, y: number, z: number) => h(HILLS, x, y, z);
const [SX, , SZ] = SPOT;

// 1 high over the roofs, looking down the street to the cathedral; crane down to her door as she steps out
const S1a = (f: number) => crane(f, 0, 125, [30, 15, -1.5], [-40, 13, 0], [11.5, 2.0, -1.6], [SX + 0.4, 1.3, 2.8], 48, 42);
const S1b = (f: number) => dolly([SX + 3.6, 1.55, SZ - 3.6], [SX, 1.15, SZ], pushK(f, 125, 0.0028), { fov: 40, roll: 0.02 });
// 2 night: slow orbit round her, alone in the moonlit street
const S2 = (f: number) => orbit([SX, 0, SZ], 3.9 - 0.004 * (f - 186), 1.5, -1.95 + 0.0032 * (f - 186), [SX, 1.15, SZ], { fov: 40 });
// 3 day: neighbours join; crane up to see the thirty
const S3a = (f: number) => dolly([SX + 4.2, 1.7, SZ - 4.0], [SX - 0.4, 1.2, SZ - 0.2], pushK(f, 334, 0.0015), { fov: 42, roll: -0.02 });
const S3b = (f: number) => crane(f, 392, 80, [SX + 4.0, 1.7, SZ - 3.9], [SX - 0.4, 1.2, SZ - 0.2], [28, 10, -2.6], [2, 0.6, 0.4], 42, 52);
// 4 the council chamber: push in on the doctor
const S4 = (f: number) => dolly(Co(-0.9, 1.6, -4.3), Co(0.5, 1.35, 0.7), pushK(f, 482, 0.0028), { fov: 44 });
// 5 "more dancing!": snap zoom onto the doctor
const S5a = (f: number) => dolly(Co(0.0, 1.6, -2.6), Co(0.7, 1.55, 0.6), 1, { fov: 42 });
const S5b = (f: number) => dolly(Co(0.55, 1.65, -1.6), Co(0.75, 1.45, 0.6), pushK(f, 636, 0.003), { fov: 40, roll: 0.04 });
// 6 the guildhall: wide from the floor toward the stage, then over to the musicians
const S6a = (f: number) => dolly(Hl(-0.6, 1.8, -6.2), Hl(0, 1.5, 2.6), pushK(f, 664, 0.0022), { fov: 48 });
const S6b = (f: number) => dolly(Hl(2.6, 1.9, -0.4), Hl(1.7, 1.75, 3.3), pushK(f, 752, 0.0025), { fov: 42, roll: -0.02 });
// 7 day: the crowd grows; rise to an aerial on "four hundred"
const S7a = (f: number) => dolly([12, 1.8, -3.4], [5, 1.3, 0], pushK(f, 818, 0.0015), { fov: 44 });
const S7b = (f: number) => crane(f, 895, 45, [12, 1.8, -3.4], [5, 1.3, 0], [34, 17, -2.4], [-2, 0.3, 0.4], 44, 54, 0.02);
// 8 golden: low macro on tired feet; then the group, one drops
const S8a = (f: number) => dolly([SX + 1.3, 0.38, SZ - 1.9], [SX, 0.3, SZ - 0.2], pushK(f, 991, 0.0025), { fov: 40, roll: 0.03 });
const S8b = (f: number) => dolly([SX + 4.4, 1.5, SZ - 3.6], [SX + 0.6, 0.8, SZ + 0.2], pushK(f, 1040, 0.0018), { fov: 44 });
// 9 day: the town crier on his crate; pull back to the stopped street
const CRIER: V3 = [1.5, 0.55, -3.6];
const S9a = (f: number) => dolly([CRIER[0] + 3.9, 1.4, CRIER[2] + 3.7], [CRIER[0], 2.35, CRIER[2]], pushK(f, 1131, 0.003), { fov: 46 });
const S9b = (f: number) => crane(f, 1222, 50, [CRIER[0] + 3.3, 1.3, CRIER[2] + 3.1], [CRIER[0], 2.1, CRIER[2]], [16, 4.5, -2.5], [2, 1.0, 0], 46, 48);
// 10 the hills: track the cart up the road; then the red shoes at the shrine door
const S10a = (f: number) => { const x = cartX(T(f)); return { pos: Hi(x + 3.2, 2.3, -7.8), look: Hi(x + 0.6, 1.3, 1.5), fov: 46 } as Shot; };
const S10b = (f: number) => dolly(Hi(CHAPEL[0] - 0.6, 0.36, CHAPEL[2] - 5.0), Hi(CHAPEL[0] - 0.25, 0.18, CHAPEL[2] - 3.3), pushK(f, 1392, 0.002), { fov: 38, roll: -0.02 });
// 11 golden: the stopped street, slow push
const S11 = (f: number) => dolly([14, 1.7, -2.2], [3, 1.3, 0.5], pushK(f, 1437, 0.002), { fov: 44 });
// 12 night fog: push down the street toward the one figure under the amber lamp
const S12 = (f: number) => crane(f, 1505, 120, [16, 1.9, -0.6], [0, 1.8, 0], [4.8, 1.75, -0.5], [0, 1.9, 0], 44, 42);
// 13 night: track along the row of tired townsfolk as the stress jumps
const S13 = (f: number) => { const x = lerp(-5.5, 4.0, smooth((f - 1632) / 170)); return { pos: [x, 1.55, -4.6], look: [x + 0.4, 1.2, 0], fov: 44, roll: 0.02 } as Shot; };
// 14 night: the whole row, one starts and all follow
const S14 = (f: number) => dolly([0.5, 1.9, -8.2], [0, 1.2, 0], pushK(f, 1806, 0.0015), { fov: 46 });
// 15 the party: orbit the stage, crane up and out
const S15a = (f: number) => orbit(Hl(0, 0, 1.6), 5.8, 1.9, -1.9 + 0.0022 * (f - 1907), Hl(0, 1.4, 2.0), { fov: 46 });
const S15b = (f: number) => crane(f, 1975, 60, Hl(-1.8, 1.9, -3.9), Hl(0, 1.4, 2.0), Hl(-0.8, 5.6, -6.4), Hl(0, 1.0, 1.8), 46, 52);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 125, dur: 20, s: S1b }],
  2: [{ f: 186, s: S2 }],
  3: [{ f: 334, s: S3a }, { f: 392, dur: 4, s: S3b }],
  4: [{ f: 482, s: S4 }],
  5: [{ f: 610, s: S5a }, { f: 634, dur: 5, s: S5b }],
  6: [{ f: 664, s: S6a }, { f: 752, dur: 10, s: S6b }],
  7: [{ f: 818, s: S7a }, { f: 895, dur: 4, s: S7b }],
  8: [{ f: 991, s: S8a }, { f: 1040, dur: 9, s: S8b }],
  9: [{ f: 1131, s: S9a }, { f: 1222, dur: 4, s: S9b }],
  10: [{ f: 1278, s: S10a }, { f: 1392, dur: 9, s: S10b }],
  11: [{ f: 1437, s: S11 }],
  12: [{ f: 1505, s: S12 }],
  13: [{ f: 1632, s: S13 }],
  14: [{ f: 1806, s: S14 }],
  15: [{ f: 1907, s: S15a }, { f: 1975, dur: 6, s: S15b }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_MORE, 1.3], [T_DROP + 0.05, 1.0], [40.22, 0.8], [41.89, 0.8], [T_PARTY + 0.4, 0.8]];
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
  { f: 0, cInf: 0 }, { f: 110, dur: 30, cInf: 10 }, { f: 186, cInf: 12 }, { f: 334, cInf: 10 }, { f: 392, dur: 50, cInf: 0 },
  { f: 482, cInf: 12 }, { f: 610, cInf: 14 }, { f: 664, cInf: 6 }, { f: 752, cInf: 12 }, { f: 818, cInf: 8 }, { f: 895, dur: 40, cInf: 0 },
  { f: 991, cInf: 16 }, { f: 1040, cInf: 10 }, { f: 1131, cInf: 12 }, { f: 1222, dur: 40, cInf: 4 }, { f: 1278, cInf: 4 }, { f: 1392, cInf: 16 },
  { f: 1437, cInf: 10 }, { f: 1505, cInf: 8 }, { f: 1632, cInf: 10 }, { f: 1806, cInf: 6 }, { f: 1907, cInf: 10 }, { f: 1975, dur: 50, cInf: 2 },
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
export { CRIER };
