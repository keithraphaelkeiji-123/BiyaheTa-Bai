// "The Arrow Stork" (1822): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/bunyan/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 1850; // 61.7 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// The DMZ set sits at DMZ: the border line along x at z = 10, the poplar at TREE (local), the UN checkpoint on the
// +x side (screen LEFT when looking +z), the far post and the bridge beyond. The coast (origin) is used for the
// carrier at sea; the office is the command room; the lab is unused.
export const DMZ: V3 = [600, 0, 0];
export const TREE: V3 = [-2, 0, 6];
export const CEM: V3 = [-35, 0, -8];
export const LAB: V3 = [300, 0, 300];
export const OFFICE: V3 = [-300, 0, 300];
/** the stork nest on the chimney (village-local) */
export const NEST: V3 = [-6.5, 7.55, 9];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Dz = (x: number, y: number, z: number): V3 => [DMZ[0] + x, DMZ[1] + y, DMZ[2] + z];

// The village of Klutz is the DMZ group (road along z, houses either side, the nest on the chimney at NEST, the stream at
// z ~ 20, the church at the end of the road). The coast (park) is the Mediterranean and, looking inland, the African
// savanna. LAB is the Rostock museum, OFFICE the lamp-lit study.
// ---------------- key times (s, from the captions) ----------------
export const T_STORK = 1.01, T_GERMANY = 2.47, T_SPEAR = 3.35, T_NECK = 3.94, T_MYSTERY = 5.91, T_AUTUMN = 9.15, T_VANISH = 10.35;
export const T_NOBODY = 11.49, T_GUESSED = 14.08, T_ARIST = 14.88, T_HID = 16.10, T_TURNED = 18.59, T_OTHER = 19.79;
export const T_SWALLOWS = 21.01, T_UNDER = 21.71, T_PONDS = 23.75, T_SCHOLAR = 24.48, T_MOON = 26.49;
export const T_THEN = 27.45, T_KLUTZ = 28.65, T_SHOT = 29.22, T_STUCK = 30.59, T_LONG = 32.05, T_GERMAN = 33.88, T_AFRICA = 35.53;
export const T_FLOWN = 37.08, T_SURVIVED = 40.07, T_WHY = 41.36, T_PHYS = 44.2, T_REAL = 45.98, T_BEAT = 46.77, T_GUESSES = 48.08;
export const T_TODAY = 48.93, T_ROSTOCK = 51.17, T_SPEAR2 = 51.59, T_PFEIL = 54.26, T_ARROW = 55.53, T_WARNING = 59.64;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "park" | "lab" | "office" | "dmz";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 150, light: "day", set: "dmz" }, // hook: a stork flies in over the village with a spear through its neck
  { id: 2, a: 150, b: 248, light: "day", set: "dmz" }, // it lands on the chimney nest; villagers stare
  { id: 3, a: 248, b: 340, light: "golden", set: "dmz", sunEl: 12 }, // autumn: the flock leaves and vanishes
  { id: 4, a: 340, b: 425, light: "day", set: "dmz", sunAz: 180, sunEl: 30 }, // the farmer at the empty nest
  { id: 5, a: 425, b: 600, light: "lamp", set: "office" }, // Aristotle: hiding, turning into other birds
  { id: 6, a: 600, b: 712, light: "night", set: "dmz" }, // swallows netted from the pond, asleep
  { id: 7, a: 712, b: 815, light: "night", set: "dmz" }, // the scholar: birds fly to the Moon
  { id: 8, a: 815, b: 905, light: "day", set: "dmz" }, // Klutz: the hunter's shot
  { id: 9, a: 905, b: 1010, light: "day", set: "dmz" }, // the spear through the neck
  { id: 10, a: 1010, b: 1100, light: "golden", set: "park", sunEl: 8 }, // Central Africa: the spear flies up
  { id: 11, a: 1100, b: 1230, light: "day", set: "park" }, // thousands of kilometres over the sea, and survived
  { id: 12, a: 1230, b: 1390, light: "night", set: "office" }, // physical evidence
  { id: 13, a: 1390, b: 1470, light: "night", set: "office" }, // one spear beats a pile of guesses
  { id: 14, a: 1470, b: 1640, light: "day", set: "lab" }, // the museum in Rostock
  { id: 15, a: 1640, b: TOTAL, light: "day", set: "lab" }, // the plaque; a live stork at the window
];
export const XFADE: Record<number, number> = { 2: 6, 3: 8, 4: 6, 5: 8, 6: 8, 7: 6, 8: 8, 9: 6, 10: 8, 11: 8, 12: 8, 13: 6, 14: 8, 15: 6 };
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

// ---------------- motion ----------------
/** the hook stork's flight path into the village: from far over the fields to the chimney nest */
export const storkPath = (t: number): V3 => { const u = clamp01(t / 5.0); return Dz(lerp(14, NEST[0], u), lerp(16, NEST[1] + 1.2, u) + 0.6 * Math.sin(t * 2.2), lerp(-30, NEST[2], u)); };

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
const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
const La = (x: number, y: number, z: number) => h(LAB, x, y, z);
const Nz = (x: number, y: number, z: number) => Dz(NEST[0] + x, NEST[1] + y, NEST[2] + z);

// 1 hook: flying alongside the stork as it comes in over the roofs, close on the spear on 'neck'
const S1 = (f: number) => { const p = storkPath(f / FPS), k = smooth((f - 100) / 30); return { pos: [p[0] + lerp(4.5, 2.2, k), p[1] + lerp(0.6, 0.3, k), p[2] - lerp(5.5, 2.6, k)], look: [p[0], p[1] + 0.2, p[2]], fov: lerp(50, 42, k), roll: 0.05 } as Shot; };
// 2 the landing: low angle from the street up at the chimney nest, villagers in the foreground
const S2 = (f: number) => dolly(Dz(-1.4, 1.4, -2.2), Dz(-5.1, 3.0, 6.8), pushK(f, 150, 0.0008), { fov: 56, roll: -0.03 });
// 3 autumn: high wide over the village as the flock leaves into the sunset
const S3 = (f: number) => crane(f, 248, 92, Dz(10, 6, -22), Dz(0, 5, 10), Dz(6, 14, -26), Dz(0, 14, 20), 54, 56);
// 4 the farmer at the empty nest: over-the-shoulder from behind him on the roof ladder
const S4 = (f: number) => dolly(Dz(-1.9, 1.5, -1.6), Dz(-4.9, 1.15, 7.0), pushK(f, 340, 0.001), { fov: 56 });
// 5 Aristotle's study: push in to the scroll, then over to the bird pictures
const S5 = (f: number) => run([{ f: 425, s: (g) => dolly(Of(0.9, 1.7, 1.0), Of(0.3, 0.96, 3.3), pushK(g, 425, 0.0012), { fov: 46 }) },
  { f: Math.round(T_HID * 30) - 12, dur: 18, s: () => ({ pos: Of(-0.1, 1.9, 0.6), look: Of(-0.25, 1.34, 3.6), fov: 44 }) }], f);
// 6 night at the stream: low at the water, the fisherman hauls up the net
const S6 = (f: number) => dolly(Dz(2.4, 0.8, 14.0), Dz(4.45, 1.2, 18.0), pushK(f, 600, 0.001), { fov: 52, roll: 0.03 });
// 7 the Moon: from behind the scholar's shoulder, tilt up to the moon with the birds flying at it
const S7 = (f: number) => crane(f, 748, 66, Dz(1.2, 1.4, -3.4), Dz(0.75, 1.75, 0.4), Dz(1.6, 1.2, -5.0), Dz(0.48, 2.6, 4.9), 48, 54);
// 8 Klutz: the hunter takes aim from a low angle; a snap on the shot
const S8 = (f: number) => dolly(Dz(2.4, 0.8, -9.6), Dz(-0.4, 1.9, -3.0), pushK(f, 815, 0.0007), { fov: 56, roll: 0.04 });
// 9 the fallen stork: down in the grass, macro on the spear, then up at the faces
const S9 = (f: number) => run([{ f: 905, s: (g) => dolly(Dz(0.9, 1.3, -7.0), Dz(0.05, 0.95, -3.0), pushK(g, 905, 0.0012), { fov: 57 }) },
  { f: 960, dur: 16, s: () => ({ pos: Dz(0.4, 1.0, -6.5), look: Dz(0.02, 0.95, -2.6), fov: 55 }) }], f);
// 10 Central Africa: inland at sunset, acacias; tilt up as the spear flies at the stork
const S10 = (f: number) => crane(f, 1010, 90, [-12, 1.2, -2], [-18, 3.0, -14], [-12.5, 1.6, -3], [-16.8, 7.2, -14], 50, 54);
// 11 over the sea: tracking with the stork high above the water, then down onto a rock as it lands
const S11 = (f: number) => run([{ f: 1100, s: (g) => { const x = -10 + 0.08 * (g - 1100); return { pos: [x + 3.2, 14.6, 16], look: [x, 14, 20], fov: 46, roll: 0.04 } as Shot; } },
  { f: 1190, dur: 20, s: () => ({ pos: [2, 1.4, 1.0], look: [-1.5, 1.2, 4.4], fov: 44 }) }], f);
// 12 the study at night: the professor and the evidence; slow orbit
const S12 = (f: number) => { const a = lerp(-0.25, 0.1, glide((f - 1230) / 160)); return { pos: Of(3.5 * Math.sin(a), 1.65, 3.2 - 3.5 * Math.cos(a)), look: Of(0.08, 1.35, 3.3), fov: 48 } as Shot; };
// 13 the book pile: close and low as the spear lands on it and it topples
const S13 = (f: number) => dolly(Of(-1.1, 1.6, -0.5), Of(-0.6, 1.4, 3.2), pushK(f, 1390, 0.0008), { fov: 44, roll: -0.04 });
// 14 the museum: wide across the gallery to the case, crane in
const S14 = (f: number) => crane(f, 1470, 170, La(-2.4, 2.4, -3.8), La(0, 1.5, 2.6), La(-0.4, 1.75, -2.2), La(0, 1.4, 2.6), 52, 48);
// 15 push to the plaque, then over to the window where a live stork lands
const S15 = (f: number) => run([{ f: 1640, s: (g) => dolly(La(-0.3, 1.25, -1.0), La(0, 1.12, 2.4), pushK(g, 1640, 0.0012), { fov: 50 }) },
  { f: 1700, dur: 24, s: () => ({ pos: La(2.3, 2.1, 4.0), look: La(2.95, 1.98, 5.9), fov: 46 }) }], f);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 150, s: S2 }], 3: [{ f: 248, s: S3 }], 4: [{ f: 340, s: S4 }], 5: [{ f: 425, s: S5 }],
  6: [{ f: 600, s: S6 }], 7: [{ f: 712, s: S7 }], 8: [{ f: 815, s: S8 }], 9: [{ f: 905, s: S9 }], 10: [{ f: 1010, s: S10 }],
  11: [{ f: 1100, s: S11 }], 12: [{ f: 1230, s: S12 }], 13: [{ f: 1390, s: S13 }], 14: [{ f: 1470, s: S14 }], 15: [{ f: 1640, s: S15 }],
};
const KICKS: [number, number][] = [[T_NECK, 0.9], [T_VANISH, 0.5], [T_TURNED, 0.6], [T_MOON, 0.6], [T_SHOT, 1.3], [T_AFRICA, 0.8], [T_SURVIVED, 0.7], [T_BEAT, 1.0], [T_WARNING, 0.6]];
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
  { f: 0, cInf: 3 }, { f: 150, cInf: 3 }, { f: 248, cInf: 1 }, { f: 340, cInf: 3, focus: () => Dz(-3.6, 1.6, 2.6) }, { f: 425, cInf: 8 }, { f: 600, cInf: 6 },
  { f: 712, cInf: 2, focus: () => Dz(1.0, 1.6, 0.4) }, { f: 815, cInf: 4, focus: () => Dz(0.4, 1.6, -5.6) }, { f: 905, cInf: 10 }, { f: 1010, cInf: 2 }, { f: 1100, cInf: 1 }, { f: 1230, cInf: 8 },
  { f: 1390, cInf: 10 }, { f: 1470, cInf: 4 }, { f: 1640, cInf: 8 },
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
