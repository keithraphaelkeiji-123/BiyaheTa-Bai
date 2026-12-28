// "Project Pigeon": timeline, places, cameras and lens, timed to the plain Adam voice (shorts/pigeon/voice/segments.json).
// One camera that keeps moving (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 2085; // 69.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// LAB = Skinner's lab on the top floor of the flour mill (room x -7..7, z -9..6, windows on the back wall z = 6; the
// training table at z 2, the bench along the back wall, cages on the left wall x = -6.6). MILL = the mill outside
// (building x -10..10, z 0..14, river at z < -12). SEA = open ocean, the enemy ship at the origin sailing +x.
// CONE = inside the bomb's nose (three pigeons in a row along x at z 2, each pecking a screen on its screen-right).
// ROOM = the committee room in Washington (table along x at z 3..4.2). OFFICE = Skinner's office at night.
export const LAB: V3 = [600, 0, 0];
export const MILL: V3 = [300, 0, -300];
export const SEA: V3 = [300, 0, 300];
export const CONE: V3 = [-300, 0, 300];
export const ROOM: V3 = [-600, 0, 0];
export const OFFICE: V3 = [-300, 0, -300];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Lb = (x: number, y: number, z: number) => h(LAB, x, y, z);
export const Mi = (x: number, y: number, z: number) => h(MILL, x, y, z);
export const Se = (x: number, y: number, z: number) => h(SEA, x, y, z);
export const Co = (x: number, y: number, z: number) => h(CONE, x, y, z);
export const Rm = (x: number, y: number, z: number) => h(ROOM, x, y, z);
export const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);

// ---------------- word times (voice/captions.json) ----------------
export const T_PIG = 3.84, T_1943 = 5.06, T_STEER = 7.33, T_TARGET = 8.5, T_SKIN = 10.75, T_IDEA = 11.68, T_BIRD = 12.82;
export const T_TRAINED = 14.01, T_SHIP = 16.44, T_PECK = 17.69, T_GRAIN = 18.62, T_FUND = 19.9, T_GM = 20.67, T_CEREAL = 21.89;
export const T_LAB = 23.57, T_FLOUR = 24.98, T_MPLS = 25.8, T_PACKED = 27.29, T_NOSE = 28.59, T_PECKED = 30.16, T_TURNED = 30.95;
export const T_DIS = 32.62, T_OUT = 33.77, T_WORKED = 35.15, T_NOISE = 37.18, T_SHAKE = 37.42, T_DROPS = 38.54;
export const T_1944 = 39.55, T_SHOWED = 40.54, T_SCI = 43.19, T_PERF = 45.04, T_SERIOUS = 46.85, T_CANCEL = 48.26;
export const T_HOW = 49.53, T_GIGGLE = 51.6, T_FUNNY = 53.48, T_WORKS = 55.5, T_NAVY = 56.41, T_1948 = 58.24, T_CANCEL2 = 58.72;
export const T_1953 = 60.76, T_ELEC = 61.25, T_CAUGHT = 62.98, T_NEVER = 64.53, T_MISSION = 65.2, T_MISSED = 66.51, T_EITHER = 66.94;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "lab" | "mill" | "sea" | "cone" | "room" | "office";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 108, light: "day", set: "sea", sunAz: 150, sunEl: 40 }, // hook: tracking beside a glide bomb diving on a warship
  { id: 2, a: 108, b: 150, light: "lamp", set: "cone" }, // inside the nose: the pigeon pilot pecks
  { id: 3, a: 150, b: 290, light: "day", set: "sea", sunAz: 120, sunEl: 40 }, // bombs rain down and miss; splashes everywhere
  { id: 4, a: 290, b: 420, light: "day", set: "lab" }, // the mill-top lab, wide: Skinner and his idea
  { id: 5, a: 420, b: 570, light: "day", set: "lab" }, // close: a pigeon pecks a picture of a ship; grain drops
  { id: 6, a: 570, b: 800, light: "golden", set: "mill", sunAz: 210, sunEl: 25 }, // outside: the flour mill by the river; crane to the top floor
  { id: 7, a: 800, b: 930, light: "day", set: "lab" }, // the nose cone on the bench; three pigeons go in
  { id: 8, a: 930, b: 1040, light: "lamp", set: "cone" }, // the vote: two peck, one disagrees, outvoted
  { id: 9, a: 1040, b: 1175, light: "day", set: "lab" }, // the shake test: noise, shaking, a drop; the pigeon keeps pecking
  { id: 10, a: 1175, b: 1320, light: "day", set: "room" }, // Washington: the committee, Skinner carries the box in
  { id: 11, a: 1320, b: 1410, light: "day", set: "room" }, // close: the pigeon pecks perfectly; the scientists smirk
  { id: 12, a: 1410, b: 1480, light: "day", set: "room" }, // macro: the stamp comes down on the folder
  { id: 13, a: 1480, b: 1690, light: "lamp", set: "office" }, // night: Skinner alone with the bird; the giggle test
  { id: 14, a: 1690, b: 1775, light: "day", set: "lab" }, // 1948: the Navy brings the pigeons back
  { id: 15, a: 1775, b: 1915, light: "day", set: "lab" }, // 1953: a blinking electronic box rolls in
  { id: 16, a: 1915, b: TOTAL, light: "golden", set: "lab" }, // last light: the pilot pigeon on the nose cone winks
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

// ---------------- moving things (shared with cast.ts) ----------------
/** the glide bomb in the hook: from far up-left, diving onto the ship at t = 3.6 */
export const bombAt = (t: number): V3 => { const u = clamp01(t / 3.6); return Se(-60 + 58 * u, 22 - 20 * u * u, -2 + 2 * u); };
/** the ship sails slowly along +x */
export const shipX = (t: number) => -2 + 0.4 * t;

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

// 1 hook: tracking beside the diving bomb, the ship growing ahead
const S1 = (f: number) => { const t = f / FPS, b = bombAt(Math.min(t, 3.4)), sh = Se(shipX(t), 2, 0); return { pos: [b[0] - 9, b[1] + 2.5, b[2] - 6] as V3, look: lerp3(b, sh, 0.05), fov: 50, roll: -0.06 } as Shot; };
// 2 inside the nose: close on the middle pigeon pecking its screen
const S2 = (f: number) => dolly(Co(0.4, 1.15, -0.45), Co(0.12, 1.02, 2.0), pushK(f, 108, 0.002), { fov: 68, roll: 0.03 });
// 3 high over the sea: bombs fall past and splash all around the ship
const S3 = (f: number) => crane(f, 150, 140, Se(-30, 30, -70), Se(0, 1, 0), Se(-42, 12, -52), Se(2, 2, 0), 46, 46);
// 4 the lab: wide from the corner, crane down to Skinner at the table
const S4 = (f: number) => crane(f, 290, 130, Lb(5.2, 4.4, -5.6), Lb(-0.5, 1.2, 1.5), Lb(1.6, 1.9, -1.6), Lb(-0.4, 1.6, 1.2), 54, 50);
// 5 close and low on the training box: the pigeon pecks the ship picture
const S5 = (f: number) => dolly(Lb(0.15, 1.4, -0.3), Lb(0.0, 1.3, 2.0), pushK(f, 420, 0.004), { fov: 50, roll: 0.03 });
// 6 outside: from the riverbank, crane up the mill wall to the lit top-floor window
const S6 = (f: number) => crane(f, 570, 220, Mi(-3, 3.0, -34), Mi(10.5, 14, 0), Mi(1.0, 17.8, -7), Mi(2, 18.6, 0), 62, 46);
// 7 the bench: the nose cone open; Skinner slots the birds in (over the shoulder of the cone)
const S7 = (f: number) => dolly(Lb(4.4, 1.75, -0.6), Lb(2.5, 1.45, 2.4), pushK(f, 800, 0.003), { fov: 46, roll: -0.03 });
// 8 the vote: track across the three pigeons
const S8 = (f: number) => { const u = glide((f - 930) / 100), n = Math.sin(Math.PI * u); return { pos: Co(0.32 - 0.25 * u, 1.15, -0.3 + 0.2 * n), look: Co(0.12, 1.0, 2.1), fov: 68 - 5 * n, roll: 0.02 } as Shot; };
// 9 the shake test: low angle on the rig
const S9 = (f: number) => dolly(Lb(-2.05, 1.05, -0.7), Lb(-2.42, 0.84, 1.9), pushK(f, 1040, 0.0012), { fov: 54, roll: -0.05 });
// 10 the committee room: high wide from the door, push toward the table
const S10 = (f: number) => crane(f, 1175, 145, Rm(4.5, 3.6, -4.5), Rm(0, 1.2, 3.4), Rm(2.4, 2.2, -2.0), Rm(0, 1.3, 3.2), 54, 50);
// 11 close: over the box at the scientists
const S11 = (f: number) => run([{ f: 1320, s: () => ({ pos: Rm(0.5, 1.25, 0.4), look: Rm(0.0, 1.15, 1.7), fov: 50 }) },
  { f: 1368, dur: 16, s: () => ({ pos: Rm(0.4, 1.6, -0.6), look: Rm(-0.2, 1.2, 4.4), fov: 56 }) }], f);
// 12 macro top-down: the folder and the stamp
const S12 = (f: number) => dolly(Rm(0.08, 2.95, 2.75), Rm(0, 0.8, 3.42), pushK(f, 1410, 0.0012), { fov: 46 });
// 13 night office: low across the desk at Skinner and the bird
const S13 = (f: number) => dolly(Of(0.6, 1.5, 0.7), Of(-0.02, 1.5, 3.8), pushK(f, 1480, 0.0008), { fov: 48, roll: 0.03 });
// 14 1948: the Navy officer walks in with the box (dolly with him)
const S14 = (f: number) => { const t = f / FPS, x = 3.6 - 1.8 * clamp01((t - 56.3) / 1.6); return { pos: Lb(x + 0.8, 1.5, -1.6), look: Lb(x - 0.35, 1.4, 2.4), fov: 50, roll: 0 } as Shot; };
// 15 1953: low on the floor as the electronic box rolls in and nudges the pigeons aside
const S15 = (f: number) => dolly(Lb(0.25, 1.6, -3.2), Lb(0.42, 1.15, 1.2), pushK(f, 1775, 0.0012), { fov: 60, roll: 0.02 });
// 16 golden: push in on the pilot pigeon on the nose cone
const S16 = (f: number) => run([{ f: 1915, s: (g) => dolly(Lb(4.4, 2.2, -0.6), Lb(2.6, 1.9, 2.3), pushK(g, 1915, 0.002), { fov: 50 }) },
  { f: 1985, dur: 40, s: (g) => dolly(Lb(3.3, 2.05, 0.9), Lb(2.6, 2.05, 2.35), pushK(g, 1985, 0.0024), { fov: 44 }) }], f); // creeps in to the very last frame

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[3.6, 1.0], [T_TARGET, 0.6], [T_IDEA, 0.4], [T_OUT, 0.5], [T_SHAKE, 0.8], [T_DROPS, 0.9], [T_CANCEL, 1.0], [T_GIGGLE, 0.4], [T_CANCEL2, 0.5], [T_MISSED + 0.3, 0.4]];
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
  { f: 0, cInf: 2 }, { f: 108, cInf: 7 }, { f: 150, cInf: 1 }, { f: 290, cInf: 3 }, { f: 420, cInf: 7 }, { f: 570, cInf: 1 },
  { f: 800, cInf: 5 }, { f: 930, cInf: 7 }, { f: 1040, cInf: 5 }, { f: 1175, cInf: 3 }, { f: 1320, cInf: 6 }, { f: 1410, cInf: 8 },
  { f: 1480, cInf: 6 }, { f: 1690, cInf: 4 }, { f: 1775, cInf: 5 }, { f: 1915, cInf: 4 }, { f: 1985, dur: 40, cInf: 8 },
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
