// "Operation Cornflakes" (1945): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/bunyan/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2035; // 67.8 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// DMZ = the snowy Austrian valley with the railway (track along x at local z = 0, the wreck at local x = WRECK_X).
// TOWN = a German town street (intact and ruined variants), KITCHEN = a German breakfast kitchen, OFFICE = the OSS
// office, LAB = the forgery workshop in Rome.
export const DMZ: V3 = [600, 0, 0];
export const TOWN: V3 = [-600, 0, 0];
export const KITCHEN: V3 = [300, 0, -300];
export const LAB: V3 = [300, 0, 300];
export const OFFICE: V3 = [-300, 0, 300];
export const TREE: V3 = [-2, 0, 6];
export const CEM: V3 = [-35, 0, -8];
export const YARD: V3 = [0, 0, 0];
export const NEST: V3 = [0, 0, 0];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Dz = (x: number, y: number, z: number): V3 => [DMZ[0] + x, DMZ[1] + y, DMZ[2] + z];

// ---------------- key times (s, from the captions) ----------------
export const T_BOMBED = 1.85, T_DELIVER = 4.44, T_OSS = 6.57, T_SPY = 8.65, T_READ = 11.2, T_CANT = 13.35, T_GERMANY = 14.81;
export const T_ROME = 18.84, T_COPIED = 19.25, T_ENV = 19.97, T_BAGS = 21.2, T_ADDR = 21.97, T_PHONE = 23.6;
export const T_STAMPS = 25.55, T_NORMAL = 27.2, T_SKULL = 28.47, T_SKULL2 = 30.02, T_DEUTSCH = 31.42, T_FUTSCH = 33.43, T_RUINED = 34.74;
export const T_FIGHTER = 36.26, T_HIT = 38.25, T_LINZ = 39.05, T_DROP = 39.84, T_WRECK = 41.85;
export const T_POSTAL = 42.68, T_PICKED = 43.7, T_DELIVERED = 45.17, T_THEMSELVES = 46.62;
export const T_CORN = 48.91, T_BREAKFAST = 51.1, T_WHY = 52.16, T_TROJAN = 54.38, T_MESSAGE = 55.72, T_WHO = 57.16;
export const T_TWIST = 59.71, T_HOMES = 62.52, T_BOMBED2 = 63.24, T_LETTERS = 64.55, T_NOWHERE = 65.08, T_GO = 65.81;
/** the hit times of the two attacks (hook and the full replay) */
export const HITS = [T_BOMBED, T_HIT];
export const WRECK_X = 2.4;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "park" | "lab" | "office" | "dmz" | "town" | "ruin";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 100, light: "day", set: "dmz", sunAz: 160, sunEl: 30 }, // hook: a fighter dives on a mail train, boom
  { id: 2, a: 100, b: 176, light: "day", set: "dmz", sunAz: 160, sunEl: 30 }, // mail bags tumble into the snow
  { id: 3, a: 176, b: 290, light: "lamp", set: "office" }, // the OSS office, wide; the agent walks in
  { id: 4, a: 290, b: 386, light: "lamp", set: "office" }, // close: a leaflet; Germans reading in a thought
  { id: 5, a: 386, b: 480, light: "lamp", set: "office" }, // the mailbox spits the letter back
  { id: 6, a: 480, b: 570, light: "lamp", set: "lab" }, // the forgery workshop in Rome, wide
  { id: 7, a: 570, b: 735, light: "lamp", set: "lab" }, // track along the bench: envelopes, bags, phone books
  { id: 8, a: 735, b: 830, light: "lamp", set: "lab" }, // the press prints sheets of stamps
  { id: 9, a: 830, b: 915, light: "lamp", set: "lab" }, // macro: the stamp; half the face turns to a skull
  { id: 10, a: 915, b: 1080, light: "lamp", set: "lab" }, // Deutsches -> Futsches Reich; the forgers laugh
  { id: 11, a: 1080, b: 1195, light: "day", set: "dmz", sunAz: 160, sunEl: 30 }, // aerial: fighter-bombers dive on the Linz train
  { id: 12, a: 1195, b: 1280, light: "day", set: "dmz", sunAz: 160, sunEl: 30 }, // the bags fall into the wreckage
  { id: 13, a: 1280, b: 1350, light: "day", set: "dmz", sunAz: 160, sunEl: 30 }, // German postmen pick up the bags
  { id: 14, a: 1350, b: 1430, light: "day", set: "town", sunAz: 200, sunEl: 30 }, // the postman delivers door to door
  { id: 15, a: 1430, b: 1555, light: "golden", set: "park" }, // breakfast: the letter drops through the slot
  { id: 16, a: 1555, b: 1640, light: "golden", set: "park" }, // close: the father reads
  { id: 17, a: 1640, b: 1765, light: "lamp", set: "office" }, // night office: the Trojan horse
  { id: 18, a: 1765, b: 1880, light: "golden", set: "ruin", sunAz: 210, sunEl: 22 }, // the twist: the town in ruins
  { id: 19, a: 1880, b: TOTAL, light: "golden", set: "ruin", sunAz: 210, sunEl: 22 }, // a postman, a letter, nowhere to go
];
export const XFADE: Record<number, number> = { 2: 6, 3: 8, 4: 6, 5: 6, 6: 8, 7: 6, 8: 6, 9: 6, 10: 6, 11: 8, 12: 6, 13: 6, 14: 8, 15: 8, 16: 6, 17: 8, 18: 8, 19: 6 };
export const WHIP: number[] = [100, 176, 290, 386, 480, 570, 735, 830, 915, 1080, 1195, 1280, 1350, 1430, 1555, 1640, 1765, 1880];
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
const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
const La = (x: number, y: number, z: number) => h(LAB, x, y, z);
const Kt = (x: number, y: number, z: number) => h(KITCHEN, x, y, z);
const Tw = (x: number, y: number, z: number) => h(TOWN, x, y, z);
const W = (x: number, y: number, z: number) => Dz(WRECK_X + x, y, z);

// 1 hook: low in the snow by the track; the fighter screams overhead and the mail car blows; push toward the wreck
const S1 = (f: number) => run([{ f: 0, s: () => ({ pos: W(16, 1.0, -14), look: W(-30, 9, 0), fov: 52, roll: -0.05 }) },
  { f: 4, dur: 44, s: () => ({ pos: W(16, 1.0, -14), look: W(0, 2.8, -0.5), fov: 50, roll: -0.03 }) },
  { f: 66, dur: 30, s: () => ({ pos: W(9, 1.5, -11), look: W(0, 2.0, 0), fov: 48, roll: 0 }) }], f);
// 2 macro by the wreck: mail bags thump into the snow
const S2 = (f: number) => dolly(W(-5.2, 1.0, -10.8), W(-3.8, 1.3, -3.6), pushK(f, 100, 0.001), { fov: 50, roll: -0.03 });
// 3 the OSS office: high wide, crane down as the agent walks to the desk
const S3 = (f: number) => crane(f, 176, 114, Of(5.2, 4.2, -5.5), Of(0, 1.2, 2.6), Of(2.2, 1.8, 0.4), Of(0.2, 1.45, 3.8), 54, 46);
// 4 close, low hero angle: the agent holds up a leaflet
const S4 = (f: number) => dolly(Of(0.9, 1.05, 1.6), Of(-0.1, 1.62, 4.0), pushK(f, 290, 0.003), { fov: 46, roll: 0.03 });
// 5 the mailbox: side angle, the letter shoots back out
const S5 = (f: number) => dolly(Of(-1.8, 1.4, -1.2), Of(-4.1, 1.25, 1.8), pushK(f, 386, 0.0012), { fov: 50 });
// 6 Rome workshop: high corner wide, crane down
const S6 = (f: number) => crane(f, 480, 90, La(5.5, 4.6, -6.5), La(-0.5, 1.2, 3.0), La(4.0, 2.6, -3.8), La(-0.5, 1.3, 3.0), 56, 50);
// 7 track along the bench: envelopes, mail bags, phone books
const S7 = (f: number) => { const u = glide((f - 570) / 165); return { pos: [LAB[0] - 0.7, 1.75, LAB[2] + 0.6 + 3.0 * u] as V3, look: [LAB[0] - 4.6, 1.15, LAB[2] + 1.6 + 3.0 * u] as V3, fov: 50, roll: 0 } as Shot; };
// 8 the press: low angle; sheets of stamps slide out
const S8 = (f: number) => dolly(La(0.3, 1.0, -1.8), La(2.5, 1.5, 3.0), pushK(f, 735, 0.003), { fov: 52, roll: -0.04 });
// 9 macro: the stamp under the magnifier
const S9 = (f: number) => dolly(La(-0.3, 1.24, 1.7), La(-0.3, 1.18, 2.6), pushK(f, 830, 0.001), { fov: 40 });
// 10 slide down the stamp to its lettering, then pull back to the laughing forgers
const S10 = (f: number) => run([{ f: 915, s: () => ({ pos: La(-0.3, 1.2, 1.76), look: La(-0.3, 1.15, 2.6), fov: 40 }) },
  { f: 1032, dur: 26, s: () => ({ pos: La(0.9, 1.9, -1.7), look: La(-0.45, 1.25, 2.6), fov: 50 }) }], f);
// 11 aerial tracking beside the diving fighter, the Linz train ahead
const S11 = (f: number) => { const t = f / FPS, x = WRECK_X - 8 * (T_HIT - t); return { pos: Dz(x - 22, 9 - 0.8 * (t - 36), -16), look: Dz(x + 4, 1.5, 0), fov: 50, roll: 0.06 } as Shot; };
// 12 low hero angle at the wreck: bags fall out of the sky
const S12 = (f: number) => dolly(W(-9, 0.5, -13), W(-2, 4.5, -1), pushK(f, 1195, 0.002), { fov: 58, roll: 0.04 });
// 13 over the overturned car: the postmen gather the bags
const S13 = (f: number) => dolly(W(-2.0, 1.5, -8.6), W(0.85, 1.1, -2.4), pushK(f, 1280, 0.0015), { fov: 50 });
// 14 the town in the morning: track beside the postman
const S14 = (f: number) => { const t = f / FPS, z = -6 + 0.6 * (t - 45); return { pos: Tw(-1.8, 1.5, z - 2.2), look: Tw(3.2, 1.3, z + 0.6), fov: 50, roll: 0 } as Shot; };
// 15 the kitchen, wide from the corner: the letter drops through the slot
const S15 = (f: number) => run([{ f: 1430, s: (g) => dolly(Kt(4.6, 2.6, -3.2), Kt(-2.6, 1.0, 2.2), pushK(g, 1430, 0.002), { fov: 52 }) },
  { f: 1500, dur: 22, s: () => ({ pos: Kt(2.6, 1.7, -1.4), look: Kt(-0.6, 1.1, 3.0), fov: 50 }) }], f);
// 16 close on the father reading
const S16 = (f: number) => dolly(Kt(0.3, 1.2, 1.8), Kt(-0.28, 1.14, 4.0), pushK(f, 1555, 0.001), { fov: 46, roll: -0.03 });
// 17 the night office: low on the desk, the wooden horse, the agent behind it
const S17 = (f: number) => dolly(Of(0.4, 1.5, 0.9), Of(-0.1, 1.45, 3.3), pushK(f, 1640, 0.0012), { fov: 52, roll: 0.03 });
// 18 the ruined town: crane up and over the broken street
const S18 = (f: number) => crane(f, 1765, 115, Tw(1.5, 1.4, -10), Tw(0, 2.0, 6), Tw(3.5, 9.5, -16), Tw(0, 1.0, 10), 52, 56);
// 19 the postman at a doorway with nothing behind it; pull back and up for the last image
const S19 = (f: number) => crane(f, 1880, 155, Tw(-1.4, 1.5, 3.2), Tw(-3.4, 1.5, 7.4), Tw(0.2, 2.4, -0.6), Tw(-3.3, 1.3, 7.2), 46, 48);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_BOMBED, 1.4], [T_CANT, 0.6], [T_SKULL, 0.8], [T_FUTSCH, 0.6], [T_HIT, 1.4], [T_WRECK, 0.6], [T_TWIST, 0.8], [T_GO, 0.4]];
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
  { f: 0, cInf: 2 }, { f: 100, cInf: 8, focus: () => W(-3.6, 0.4, -6.8) }, { f: 176, cInf: 3 }, { f: 290, cInf: 6 }, { f: 386, cInf: 5 }, { f: 480, cInf: 3 },
  { f: 570, cInf: 5 }, { f: 735, cInf: 6 }, { f: 830, cInf: 10 }, { f: 915, cInf: 8 }, { f: 1080, cInf: 1 }, { f: 1195, cInf: 3 },
  { f: 1280, cInf: 4 }, { f: 1350, cInf: 4 }, { f: 1430, cInf: 4 }, { f: 1555, cInf: 7 }, { f: 1640, cInf: 6 }, { f: 1765, cInf: 2 },
  { f: 1880, cInf: 4 },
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
