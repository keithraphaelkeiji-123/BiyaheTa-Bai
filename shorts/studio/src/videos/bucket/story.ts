// "The War of the Bucket" (1325): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/bucket/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 1950; // 65.0 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The town street (origin): brick fronts along x at z = +-STREET_W (Modena: the foggy amber-lamp street of the
// explanation by night, the piazza with the town hall, the tower and the bucket in its case by day). The open field with
// the two hill towns and the battle (FIELD), Bologna's walls, gate and well (WALLS) and the lamp-lit study (ROOM: the
// historians' library on the left half, the poet's desk on the right) are far away. Cameras mostly look along +z
// (+x is screen LEFT).
export const STREET_W = 6.0;
export const FIELD: V3 = [0, 0, -600];
export const WALLS: V3 = [300, 0, -300];
export const ROOM: V3 = [300, 0, 300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const RED_ARMY: V3 = h(FIELD, -40, 0, 0); // the big Bologna column (shot 5)
export const BLUE_ARMY: V3 = h(FIELD, 40, 0, 0); // the small Modena band (shot 6)
export const WELL: V3 = h(WALLS, -5.0, 0, 5.0);
export const POET: V3 = h(ROOM, -3.6, 0, 3.4);
export const HALL_X = -2.0; // the bucket case in front of the town hall (day street)

// ---------------- key times (s, from the captions) ----------------
export const T_1325 = 0.04, T_CITIES = 1.93, T_WAR = 2.7, T_PRIZE = 4.14, T_BUCKET = 4.76;
export const T_MODENA = 6.0, T_BOLOGNA = 6.59, T_NEIGHBORS = 7.17, T_HATED = 7.79, T_POPE = 9.94, T_EMPEROR = 11.34;
export const T_MARCHED = 12.91, T_30K = 14.17, T_MODENA2 = 15.2, T_7K = 16.67;
export const T_ZAPPOLINO = 18.99, T_SMALL = 19.8, T_WON = 20.32, T_RAN = 22.07, T_HOME = 23.02;
export const T_CHASED = 24.42, T_WALLS = 25.88, T_GRABBED = 27.6, T_WOODEN = 28.3, T_WELL = 29.59;
export const T_WANTED = 30.71, T_BACK = 31.15, T_NO = 32.16;
export const T_TWIST = 33.82, T_EVERYONE = 34.52, T_WAR2 = 36.09, T_STOLEN = 37.22, T_BUCKET2 = 37.76;
export const T_HISTORIANS = 38.85, T_AFTER = 40.61, T_BATTLE = 41.15, T_NOT = 41.69;
export const T_1622 = 42.74, T_POET = 43.6, T_POEM = 44.95, T_TITLE = 45.51, T_STUCK = 47.67;
export const T_WHY = 48.65, T_KEEP = 49.41, T_700 = 50.37, T_CALLED = 52.31, T_SYMBOLIC = 52.73, T_VALUE = 53.32;
export const T_NOTHING = 55.11, T_STANDS = 56.2, T_EVERYTHING = 56.91;
export const T_TODAY = 58.25, T_HALL = 60.15, T_VISIT = 61.96, T_TAKE = 63.45, T_HOMEEND = 63.82;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "field" | "walls" | "room" | "town";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; moon?: V3; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 95, light: "day", set: "field" }, // in 1325 two Italian cities went to war
  { id: 2, a: 95, b: 165, light: "day", set: "field" }, // the winner's prize was a bucket
  { id: 3, a: 165, b: 268, light: "day", set: "field" }, // neighbors who hated each other
  { id: 4, a: 268, b: 365, light: "day", set: "field" }, // the Pope and the Emperor
  { id: 5, a: 365, b: 455, light: "day", set: "field" }, // thirty thousand
  { id: 6, a: 455, b: 535, light: "day", set: "field" }, // seven thousand
  { id: 7, a: 535, b: 625, light: "day", set: "field" }, // Zappolino: the small army won
  { id: 8, a: 625, b: 712, light: "golden", set: "field", sunAz: 140, sunEl: 18 }, // they ran all the way home
  { id: 9, a: 712, b: 800, light: "golden", set: "walls", sunAz: 140, sunEl: 18 }, // chased them to Bologna's walls
  { id: 10, a: 800, b: 905, light: "golden", set: "walls", sunAz: 140, sunEl: 18 }, // grabbed a wooden bucket from a well
  { id: 11, a: 905, b: 990, light: "golden", set: "walls", sunAz: 140, sunEl: 18 }, // Bologna wanted it back. Modena said no
  { id: 12, a: 990, b: 1140, light: "lamp", set: "room" }, // the twist: the legend
  { id: 13, a: 1140, b: 1275, light: "lamp", set: "room" }, // historians: after the battle, not before
  { id: 14, a: 1275, b: 1450, light: "lamp", set: "room" }, // 1622, the poet, The Stolen Bucket
  { id: 15, a: 1450, b: 1550, light: "night", set: "town" }, // why keep a bucket for 700 years?
  { id: 16, a: 1550, b: 1738, light: "night", set: "town" }, // symbolic value
  { id: 17, a: 1738, b: TOTAL, light: "day", set: "town" }, // still in Modena's town hall
];
/** place changes: a fast whip (motion streak + short blend) instead of a plain cut */
export const XFADE: Record<number, number> = { 2: 6, 3: 6, 4: 4, 5: 6, 6: 6, 7: 6, 8: 6, 9: 8, 10: 6, 11: 4, 12: 8, 13: 6, 14: 6, 15: 8, 16: 6, 17: 8 };
export const WHIP: number[] = [95, 165, 268, 365, 455, 535, 625, 712, 800, 905, 990, 1140, 1275, 1450, 1550, 1738];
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
const Fi = (x: number, y: number, z: number) => h(FIELD, x, y, z);
const Wa = (x: number, y: number, z: number) => h(WALLS, x, y, z);
const Ro = (x: number, y: number, z: number) => h(ROOM, x, y, z);
/** the running Bolognese in shot 8: x of the pack at time t (they run toward -x = screen right) */
export const runX = (t: number) => 2.0 - 3.2 * (t - 20.83);
/** the Modenese chasing toward the gate in shot 9 */
export const chaseX = (t: number) => 4.6 - 2.2 * (t - 23.73);

// 1 high over the field: the two armies face off, crane down toward the gap
const S1 = (f: number) => crane(f, 0, 95, Fi(4.5, 5.5, -5.5), Fi(0, 0.8, 7), Fi(2.6, 2.4, -2.6), Fi(0, 1.2, 7), 50, 48);
// 2 macro on the trophy bucket on its pedestal: push in
const S2 = (f: number) => dolly(Fi(-5.2, 1.15, -1.3), Fi(-6, 0.98, 1.2), pushK(f, 95, 0.006), { fov: 40 });
// 3 the two mayors with their hill towns behind: slow push
const S3 = (f: number) => dolly(Fi(0, 1.6, -3.2), Fi(0, 1.9, 8), pushK(f, 165, 0.003), { fov: 52 });
// 4 side track: the Pope behind Bologna (screen right), the Emperor behind Modena (left)
const S4 = (f: number) => { const x = lerp(-0.7, 0.7, glide((f - 268) / 97)); return { pos: Fi(x, 1.8, -2.4), look: Fi(x * 0.5, 1.7, 5), fov: 50 } as Shot; };
// 5 the big red column marching at us: low, then crane up to show how many
const S5 = (f: number) => crane(f, 365, 90, h(RED_ARMY, 1.4, 0.9, -2.6), h(RED_ARMY, 0, 1.4, 6), h(RED_ARMY, 3.0, 5.0, -5.0), h(RED_ARMY, 0, 0.6, 9), 52, 54);
// 6 the small blue band: push in on their nervous faces
const S6 = (f: number) => dolly(h(BLUE_ARMY, 0.8, 1.5, -2.6), h(BLUE_ARMY, 0, 1.3, 3.2), pushK(f, 455, 0.006), { fov: 48 });
// 7 the clash at Zappolino: orbit around the melee
const S7 = (f: number) => { const a = lerp(0.4, -0.3, glide((f - 535) / 90)); return { pos: Fi(6.4 * Math.sin(a), 2.0, 7 - 6.4 * Math.cos(a)), look: Fi(0, 1.1, 7), fov: 52 } as Shot; };
// 8 track alongside the fleeing Bolognese (golden light)
const S8 = (f: number) => { const x = runX(f / FPS) + 1.6; return { pos: Fi(x + 0.6, 1.3, 2.6), look: Fi(x, 1.1, 9.0), fov: 52 } as Shot; };
// 9 Bologna's walls: the Modenese charge up to the gate
const S9 = (f: number) => crane(f, 712, 88, Wa(4.2, 1.4, -2.5), Wa(2.0, 2.0, 10), Wa(2.2, 2.4, -5.0), Wa(0.4, 3.4, 12), 52, 54);
// 10 the well: macro push as the bucket is grabbed
const S10 = (f: number) => dolly(h(WELL, 0.5, 1.6, -3.0), h(WELL, -0.6, 1.2, 0.0), pushK(f, 800, 0.003), { fov: 48 });
// 11 between the gate and the thief: slow side track
const S11 = (f: number) => { const x = lerp(-0.3, 0.3, glide((f - 905) / 85)); return { pos: Wa(x, 1.7, 2.6), look: Wa(x * 0.4, 1.8, 9), fov: 50 } as Shot; };
// 12 the study: push toward the legend board
const S12 = (f: number) => dolly(Ro(1.2, 1.7, -1.4), Ro(0.6, 1.6, 4.4), pushK(f, 990, 0.003), { fov: 48 });
// 13 orbit around the historians' table
const S13 = (f: number) => { const a = lerp(-0.35, 0.35, glide((f - 1140) / 135)); return { pos: Ro(0.6 + 3.6 * Math.sin(a), 1.9, 3.0 - 3.6 * Math.cos(a)), look: Ro(0.6, 1.5, 3.4), fov: 50 } as Shot; };
// 14 the poet's desk: side track then push
const S14 = (f: number) => crane(f, 1275, 175, h(POET, 1.6, 1.6, -2.6), h(POET, 0.3, 1.6, 0.8), h(POET, 0.4, 1.6, -2.3), h(POET, -0.05, 1.6, 0.8), 50, 48);
// 15 night fog: push to the figure with the bucket under the amber lamp
const S15 = (f: number) => crane(f, 1450, 100, [12, 1.9, -0.6], [0, 1.6, 0], [5.4, 1.7, -0.5], [0, 1.7, 0], 44, 42);
// 16 night fog: track along the street with the floating labels
const S16 = (f: number) => { const z = lerp(-1.4, 1.6, glide((f - 1550) / 188)); return { pos: [5.0, 1.7, z], look: [0, 1.6, z], fov: 48 } as Shot; };
// 17 day piazza: crane up from the bucket case to the town hall and the tower
const S17 = (f: number) => crane(f, 1738, 212, [HALL_X + 0.9, 1.4, -3.0], [HALL_X, 1.3, 0.8], [HALL_X + 0.4, 2.8, -6.8], [HALL_X - 0.6, 3.6, 6], 48, 54);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 95, s: S2 }], 3: [{ f: 165, s: S3 }], 4: [{ f: 268, s: S4 }], 5: [{ f: 365, s: S5 }],
  6: [{ f: 455, s: S6 }], 7: [{ f: 535, s: S7 }], 8: [{ f: 625, s: S8 }], 9: [{ f: 712, s: S9 }], 10: [{ f: 800, s: S10 }],
  11: [{ f: 905, s: S11 }], 12: [{ f: 990, s: S12 }], 13: [{ f: 1140, s: S13 }], 14: [{ f: 1275, s: S14 }], 15: [{ f: 1450, s: S15 }],
  16: [{ f: 1550, s: S16 }], 17: [{ f: 1738, s: S17 }],
};
// impact kicks: sign flips every frame, gone in 7 f
const KICKS: [number, number][] = [[T_WAR, 0.9], [T_BUCKET, 1.0], [T_HATED, 0.8], [T_30K, 1.0], [T_WON, 1.1], [T_WALLS, 0.8], [T_GRABBED, 0.9], [T_NO, 1.0], [T_TWIST, 0.9], [T_NOT, 0.9], [T_1622, 0.7], [T_STUCK, 0.8], [T_VALUE, 0.9], [T_EVERYTHING, 0.9], [T_HOMEEND, 0.9]];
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
  { f: 0, cInf: 6 }, { f: 95, cInf: 16 }, { f: 165, cInf: 6 }, { f: 268, cInf: 8 }, { f: 365, cInf: 6 }, { f: 455, cInf: 10 },
  { f: 535, cInf: 8 }, { f: 625, cInf: 8 }, { f: 712, cInf: 6 }, { f: 800, cInf: 12 }, { f: 905, cInf: 8 }, { f: 990, cInf: 10 },
  { f: 1140, cInf: 10 }, { f: 1275, cInf: 12 }, { f: 1450, cInf: 8 }, { f: 1550, cInf: 8 }, { f: 1738, cInf: 5 },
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
