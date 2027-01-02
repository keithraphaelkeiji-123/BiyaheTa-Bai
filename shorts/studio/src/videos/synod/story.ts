// "The Cadaver Synod" (897): timeline, places, cameras and lens, timed to the plain Adam voice
// (shorts/synod/voice/segments.json). Camera grammar from the ricks-clips-style skill: one camera that keeps moving
// (push, track, orbit, crane), place changes by fast whips, snap zooms + shake on the gags.
export const FPS = 30;
export const TOTAL = 1785; // 59.5 s
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// Rome (origin): the basilica facade faces -z at z = 9 (the great door at x = 0), the piazza in front, the graveyard
// to the right (+x) around TOMB. The basilica nave is HALL (throne on the dais at z ~ 5). The Tiber at night is NORTH
// (river along z, the stone bridge across it at z = 14), the prison cell is CELL inside that group. Cameras mostly look
// along +z (+x is screen LEFT).
export const TOMB: V3 = [12, 0, 4];
export const GRAVE: V3 = [12, 0, 2.2];
export const HALL: V3 = [300, 0, 300];
export const NORTH: V3 = [-300, 0, 300];
export const CELL: V3 = [-200, 0, 300];
export const WIN: V3 = [0, 21, 9];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];

// ---------------- key times (s, from the captions) ----------------
export const T_LOST = 3.51, T_FORM = 4.85, T_DEAD = 5.71, T_NEW = 7.68, T_HATED = 9.82, T_DUG = 12.0, T_ROBES = 13.73, T_THRONE = 15.17;
export const T_TRIAL = 16.32, T_SHOUT = 17.75, T_PERJ = 18.69, T_BREAK = 19.67, T_TALK = 22.68, T_DEACON = 23.77, T_ANSW = 25.14;
export const T_HELP = 26.84, T_GUILTY = 28.43, T_CANCEL = 30.17, T_WIPED = 32.17, T_FINGERS = 33.5, T_CUT = 35.03;
export const T_THROWN = 37.11, T_TIBER = 37.83, T_HORR = 39.64, T_ROSE = 41.76, T_PRISON = 43.15, T_STRANG = 44.13;
export const T_WHY = 45.27, T_DAMN = 47.6, T_BEAT = 49.58, T_ERASE = 50.55, T_WORK = 51.98, T_CLEARED = 53.33, T_BANNED = 54.41, T_SAYING = 57.7;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "border" | "hall" | "north";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number; scope?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 128, light: "lamp", set: "hall" }, // hook: the dead pope on the throne, the trial around him
  { id: 2, a: 128, b: 232, light: "night", set: "border" }, // the graveyard: Formosus's tomb, nine months dead
  { id: 3, a: 232, b: 335, light: "lamp", set: "hall" }, // Stephen VI and his allies, furious
  { id: 4, a: 335, b: 400, light: "night", set: "border" }, // the body dug up
  { id: 5, a: 400, b: 470, light: "lamp", set: "hall" }, // robed and propped on the throne
  { id: 6, a: 470, b: 555, light: "lamp", set: "hall" }, // wide: the synod begins
  { id: 7, a: 555, b: 650, light: "lamp", set: "hall" }, // Stephen shouts the charges
  { id: 8, a: 650, b: 785, light: "lamp", set: "hall" }, // the corpse can't talk; the deacon answers
  { id: 9, a: 785, b: 905, light: "lamp", set: "hall" }, // GUILTY
  { id: 10, a: 905, b: 995, light: "lamp", set: "hall" }, // his acts burned
  { id: 11, a: 995, b: 1075, light: "lamp", set: "hall" }, // the blessing fingers
  { id: 12, a: 1075, b: 1170, light: "night", set: "north" }, // thrown into the Tiber
  { id: 13, a: 1170, b: 1262, light: "day", set: "border", sunAz: 180, sunEl: 24 }, // Rome rises up
  { id: 14, a: 1262, b: 1345, light: "night", set: "north" }, // the prison cell
  { id: 15, a: 1345, b: 1545, light: "night", set: "hall" }, // damnatio memoriae: the portrait painted over
  { id: 16, a: 1545, b: TOTAL, light: "day", set: "border", sunAz: 180, sunEl: 34 }, // reburial; the notice on the door
];
export const XFADE: Record<number, number> = { 2: 8, 3: 6, 4: 6, 5: 6, 6: 6, 7: 6, 8: 6, 9: 6, 10: 6, 11: 6, 12: 8, 13: 8, 14: 8, 15: 8, 16: 8 };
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
/** the body's height thrown off the bridge deck (y ~ 5.6) into the river (y ~ 0), gravity-ish over d seconds */
export const fallY = (t: number, t0: number, d = 0.9) => { const u = clamp01((t - t0) / d); return 5.9 - 6.1 * u * u; };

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
const Hl = (x: number, y: number, z: number) => h(HALL, x, y, z);
const No = (x: number, y: number, z: number) => h(NORTH, x, y, z);
const Ce = (x: number, y: number, z: number) => h(CELL, x, y, z);

// 1 hook: start on the dead pope's face, crane back and down to a low wide of the court
const S1 = (f: number) => crane(f, 0, 115, Hl(0.3, 2.05, 3.0), Hl(0, 1.64, 4.75), Hl(0.5, 1.0, -1.7), Hl(-0.25, 1.5, 4.2), 44, 56);
// 2 the graveyard at night: track along the graves to the tomb
const S2 = (f: number) => crane(f, 128, 104, [6.5, 1.6, -4.0], [12, 1.3, 5], [10.6, 1.3, 1.0], [12, 1.4, 5.2], 50, 46);
// 3 Stephen: low hero angle, push in
const S3 = (f: number) => dolly(Hl(0.3, 0.95, -0.2), Hl(0, 1.52, 3.2), pushK(f, 232, 0.0016), { fov: 46, roll: -0.03 });
// 4 the dig: high angle down into the grave
const S4 = (f: number) => dolly([8.6, 4.6, -1.6], [11.7, 0.7, 3.0], pushK(f, 335, 0.001), { fov: 56, roll: 0.03 });
// 5 propped on the throne: side angle, slow orbit
const S5 = (f: number) => { const a = lerp(0.55, 0.35, glide((f - 400) / 70)); return { pos: Hl(4.3 * Math.sin(a), 1.5, 4.8 - 4.3 * Math.cos(a)), look: Hl(0.05, 1.45, 4.8), fov: 54 } as Shot; };
// 6 wide from the back of the nave: crane in over the clergy
const S6 = (f: number) => crane(f, 470, 85, Hl(0.9, 3.6, -7.6), Hl(0, 1.3, 4.6), Hl(0.5, 2.2, -3.4), Hl(0, 1.4, 4.6), 52, 46);
// 7 Stephen shouting: low and close, Dutch tilt
const S7 = (f: number) => dolly(Hl(-0.6, 0.8, 1.1), Hl(-1.4, 1.5, 3.2), pushK(f, 555, 0.002), { fov: 44, roll: -0.07 });
// 8 over Stephen's shoulder to the throne; the deacon steps up
const S8 = (f: number) => dolly(Hl(-0.8, 1.9, -1.4), Hl(-0.12, 1.4, 4.8), pushK(f, 650, 0.0006), { fov: 48 });
// 9 the verdict: high angle down on the court
const S9 = (f: number) => crane(f, 785, 120, Hl(1.0, 2.5, -1.6), Hl(-0.12, 1.5, 4.0), Hl(0.35, 1.6, -0.8), Hl(-0.08, 1.75, 3.4), 56, 56);
// 10 the brazier: his acts go into the fire
const S10 = (f: number) => dolly(Hl(-0.5, 1.45, -1.4), Hl(1.7, 1.2, 1.0), pushK(f, 905, 0.0012), { fov: 50, roll: 0.03 });
// 11 macro on the blessing hand
const S11 = (f: number) => dolly(Hl(0.72, 1.42, 3.85), Hl(0.48, 1.28, 4.62), pushK(f, 995, 0.004), { fov: 40 });
// 12 the Tiber: from the water up at the bridge, then down to the splash
const S12 = (f: number) => run([{ f: 1075, s: () => ({ pos: No(2.6, 3.6, 8.6), look: No(0, 5.9, 13.8), fov: 50, roll: 0.04 }) },
  { f: 1112, dur: 24, s: () => ({ pos: No(2.6, 1.1, 6.6), look: No(0, 1.3, 12.5), fov: 52, roll: 0.02 }) }], f);
// 13 the mob: tracking alongside the marchers across the piazza
const S13 = (f: number) => { const u = (f - 1170) / 92; return { pos: [-6 + 3.2 * u, 1.3, -1.0], look: [-4.15 + 3.2 * u, 1.45, 3.4], fov: 57, roll: 0.02 } as Shot; };
// 14 the cell: slow push through the bars
const S14 = (f: number) => dolly(Ce(0.35, 1.35, -2.5), Ce(0, 1.45, 1.5), pushK(f, 1262, 0.003), { fov: 46 });
// 15 the explanation: orbit the easel in the dark, foggy nave
const S15 = (f: number) => { const a = lerp(-0.3, 0.02, glide((f - 1345) / 200)); return { pos: Hl(0.3 + 4.5 * Math.sin(a), 1.65, 3.4 - 4.5 * Math.cos(a)), look: Hl(0.42, 1.35, 3.4), fov: 52 } as Shot; };
// 16 the procession into the basilica; push to the notice on the great door
const S16 = (f: number) => run([{ f: 1545, s: (g) => crane(g, 1545, 90, [5.5, 1.7, -4.5], [0.5, 1.8, 8], [3.2, 1.6, -1.5], [0.2, 1.9, 8.5], 52, 48) },
  { f: 1640, dur: 40, s: () => ({ pos: [0.35, 2.0, 5.2], look: [0, 2.05, 8.9], fov: 44 }) }], f);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1 }], 2: [{ f: 128, s: S2 }], 3: [{ f: 232, s: S3 }], 4: [{ f: 335, s: S4 }], 5: [{ f: 400, s: S5 }],
  6: [{ f: 470, s: S6 }], 7: [{ f: 555, s: S7 }], 8: [{ f: 650, s: S8 }], 9: [{ f: 785, s: S9 }], 10: [{ f: 905, s: S10 }],
  11: [{ f: 995, s: S11 }], 12: [{ f: 1075, s: S12 }], 13: [{ f: 1170, s: S13 }], 14: [{ f: 1262, s: S14 }], 15: [{ f: 1345, s: S15 }], 16: [{ f: 1545, s: S16 }],
};
const KICKS: [number, number][] = [[T_LOST, 1.2], [T_HATED, 0.6], [T_SHOUT, 0.7], [T_PERJ, 0.7], [T_BREAK, 0.6], [T_GUILTY, 1.2], [T_CUT, 0.9], [38.0, 1.4], [T_ROSE, 0.9], [T_STRANG, 0.7], [T_BANNED, 0.6]];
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
  { f: 0, cInf: 8 }, { f: 128, cInf: 4 }, { f: 232, cInf: 8 }, { f: 335, cInf: 3 }, { f: 400, cInf: 8 }, { f: 470, cInf: 3 },
  { f: 555, cInf: 8 }, { f: 650, cInf: 6 }, { f: 785, cInf: 3 }, { f: 905, cInf: 8 }, { f: 995, cInf: 10 }, { f: 1075, cInf: 2 },
  { f: 1170, cInf: 4 }, { f: 1262, cInf: 6 }, { f: 1345, cInf: 6 }, { f: 1545, cInf: 3 },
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
