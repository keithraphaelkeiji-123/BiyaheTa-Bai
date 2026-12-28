// "The Mona Lisa Heist" (1911): timeline, places, cameras and lens, timed to the Adam voice (shorts/monalisa/voice/captions.json).
export const FPS = 30;
export const TOTAL = 2010; // 67 s (voice 66.1 s + a held final image)
export const G = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------- places ----------------
// GALLERY = the Salon Carre in the Louvre: x -11..11, z -7..7, the Mona Lisa on the north wall (z 7) at x 0, the door in the
// west wall (x -11) at z 0..2. PARIS = the Louvre courtyard: the facade along x at z 30 (facing -z), the railings and gate at
// z 18, cobbles, a Morris column and a news kiosk. ROOM = Peruggia's attic room. POLICE = the prefecture office. FLORENCE = the
// dealer's shop (the window on z 4 looks at the Duomo).
export const GALLERY: V3 = [0, 0, 0];
export const PARIS: V3 = [0, 0, 400];
export const ROOM: V3 = [400, 0, 0];
export const POLICE: V3 = [-400, 0, 0];
export const FLORENCE: V3 = [0, 0, -400];
export const h = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];
export const Ga = (x: number, y: number, z: number) => h(GALLERY, x, y, z);
export const Pr = (x: number, y: number, z: number) => h(PARIS, x, y, z);
export const Rm = (x: number, y: number, z: number) => h(ROOM, x, y, z);
export const Po = (x: number, y: number, z: number) => h(POLICE, x, y, z);
export const Fl = (x: number, y: number, z: number) => h(FLORENCE, x, y, z);
/** the Mona Lisa's centre on the wall; her picture is 0.62 x 0.9 m in a 0.9 x 1.2 m frame */
export const MONA: V3 = Ga(0, 1.75, 6.86);
export const PW = 0.62, PH = 0.9, FW = 0.9, FH = 1.2;

// ---------------- word times (voice/captions.json) ----------------
export const T_STOLE = 0.83, T_MONA = 1.63, T_LOUVRE = 3.25, T_NOTICE = 3.67, T_DAY = 4.83, T_FAMOUS = 7.96, T_THOUSANDS = 10.54;
export const T_MONDAY = 12.41, T_CLOSED = 13.72, T_MAN = 14.51, T_WORKER = 15.87, T_LIFTED = 16.18, T_HID = 17.22, T_SMOCK = 18.49;
export const T_WALKED = 18.85, T_OUT = 19.17, T_NEXT = 20.09, T_PAINTER = 20.41, T_COPY = 21.14, T_FOUND = 22.6, T_HOOKS = 23.66;
export const T_POLICE = 24.36, T_ARRESTED = 25.05, T_POET = 26.02, T_QUEST = 26.42, T_PICASSO = 29.17, T_REOPENED = 30.89;
export const T_THOUS2 = 31.55, T_LINED = 32.34, T_STARE = 33.32, T_EMPTY = 34.03, T_TWIST = 35.84, T_THIEF = 36.78;
export const T_PERUGGIA = 37.75, T_HANDY = 38.29, T_BUILD = 40.12, T_GLASS = 40.92, T_TRUNK = 42.51, T_ROOM = 43.49, T_YEARS = 44.0;
export const T_OFFERED = 45.01, T_FLORENCE = 46.59, T_ARREST2 = 47.44, T_HOW = 48.6, T_DISAPP = 50.17, T_STORY = 52.85;
export const T_FACE = 54.56, T_FRONT = 55.21, T_WORLD = 56.4, T_BEFORE = 57.16, T_PAINTING = 58.39, T_CELEB = 59.95;
export const T_HOME = 62.15, T_1914 = 62.98, T_LINING = 64.57, T_SINCE = 65.87;

// ---------------- motion paths ----------------
/** Peruggia in shot 6: walks along the wall from the west to the painting, arriving as he lifts it */
export const peruX = (t: number) => lerp(-6.2, -0.62, smooth((t - 14.3) / 1.85));
/** shot 7: after the smock, he walks to the door in the west wall */
export const outP = (t: number): V3 => { const u = clamp01((t - T_WALKED + 0.1) / 1.4); return Ga(lerp(-0.75, -5.6, u), 0, lerp(6.1, 3.0, u)); };

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night" | "lamp";
export type Set = "gallery" | "paris" | "room" | "police" | "florence";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: Set; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 72, light: "lamp", set: "gallery", sunAz: 140, sunEl: 40 }, // hook: hands lift the Mona Lisa off the wall
  { id: 2, a: 72, b: 164, light: "day", set: "gallery", sunAz: 150, sunEl: 55 }, // the empty wall; a guard yawns past
  { id: 3, a: 164, b: 272, light: "day", set: "gallery", sunAz: 120, sunEl: 55 }, // high wide: crowds ignore her
  { id: 4, a: 272, b: 358, light: "day", set: "gallery", sunAz: 140, sunEl: 55 }, // tracking along the packed wall
  { id: 5, a: 358, b: 430, light: "golden", set: "paris", sunAz: 120, sunEl: 12 }, // Monday: the gates shut
  { id: 6, a: 430, b: 512, light: "golden", set: "gallery", sunAz: 160, sunEl: 25 }, // the man in a smock walks in, lifts it
  { id: 7, a: 512, b: 594, light: "golden", set: "gallery", sunAz: 160, sunEl: 25 }, // under the smock, out of the door
  { id: 8, a: 594, b: 664, light: "day", set: "gallery", sunAz: 130, sunEl: 55 }, // the painter walks in with his easel
  { id: 9, a: 664, b: 726, light: "day", set: "gallery", sunAz: 150, sunEl: 55 }, // his face; four iron hooks
  { id: 10, a: 726, b: 784, light: "lamp", set: "police", sunAz: 140, sunEl: 40 }, // the poet is arrested
  { id: 11, a: 784, b: 900, light: "lamp", set: "police", sunAz: 140, sunEl: 40 }, // Picasso under the lamp
  { id: 12, a: 900, b: 968, light: "day", set: "paris", sunAz: 130, sunEl: 40 }, // the doors open, the crowd rushes in
  { id: 13, a: 968, b: 1046, light: "day", set: "gallery", sunAz: 140, sunEl: 55 }, // POV from the wall: the crowd stares
  { id: 14, a: 1046, b: 1098, light: "lamp", set: "room", sunAz: 140, sunEl: 40 }, // twist: the lamp, the thief smirks
  { id: 15, a: 1098, b: 1180, light: "golden", set: "gallery", sunAz: 170, sunEl: 25 }, // flashback: he fits the glass case
  { id: 16, a: 1180, b: 1250, light: "golden", set: "gallery", sunAz: 170, sunEl: 25 }, // macro: he taps the glass
  { id: 17, a: 1250, b: 1325, light: "lamp", set: "room", sunAz: 140, sunEl: 40 }, // top-down: the trunk opens
  { id: 18, a: 1325, b: 1408, light: "golden", set: "florence", sunAz: 200, sunEl: 20 }, // Florence: he unwraps it for the dealer
  { id: 19, a: 1408, b: 1450, light: "lamp", set: "room", sunAz: 140, sunEl: 40 }, // his hotel room: the carabinieri burst in
  { id: 20, a: 1450, b: 1535, light: "day", set: "paris", sunAz: 150, sunEl: 40 }, // the posters, the newsboy
  { id: 21, a: 1535, b: 1606, light: "day", set: "paris", sunAz: 120, sunEl: 40 }, // readers on the bench
  { id: 22, a: 1606, b: 1712, light: "golden", set: "paris", sunAz: 210, sunEl: 12 }, // aerial: papers fly over Paris
  { id: 23, a: 1712, b: 1824, light: "lamp", set: "gallery", sunAz: 140, sunEl: 40 }, // a painting... a celebrity: flashbulbs
  { id: 24, a: 1824, b: 1910, light: "golden", set: "paris", sunAz: 200, sunEl: 14 }, // 1914: she comes home
  { id: 25, a: 1910, b: TOTAL, light: "day", set: "gallery", sunAz: 140, sunEl: 55 }, // today: the crowd with phones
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
const F = (t: number) => Math.round(t * FPS);
const pushK = (f: number, f0: number, rate: number) => Math.exp(-rate * Math.max(0, f - f0));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const crane = (f: number, f0: number, n: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0: number, fov1: number, roll = 0): Shot => {
  const u = glide((f - f0) / n);
  return { pos: lerp3(p0, p1, u), look: lerp3(l0, l1, u), fov: lerp(fov0, fov1, u), roll };
};
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// 1 hook: low and close on the painting as two hands lift it off its hooks in the dark gallery
const S1 = (f: number) => dolly(Ga(1.25, 1.05, 3.85), Ga(-0.42, 1.6, 6.6), pushK(f, 0, 0.0015), { fov: 54, roll: -0.04 });
// 2 the empty wall in daylight; a guard strolls past, yawning; slow crane in
const S2 = (f: number) => crane(f, 72, 92, Ga(-3.6, 1.9, 0.6), Ga(0.2, 1.7, 6.8), Ga(-2.4, 1.6, 2.4), Ga(0.1, 1.65, 6.8), 50, 46);
// 3 high and wide over the Salon Carre: the crowd at the big painting, nobody at hers
const S3 = (f: number) => crane(f, 164, 108, Ga(7.5, 6.2, -5.5), Ga(-2.0, 1.4, 5.0), Ga(4.6, 3.6, -2.2), Ga(-1.4, 1.5, 5.6), 54, 50);
// 4 tracking along the packed north wall, landing on her: one of thousands
const S4 = (f: number) => { const u = glide((f - 272) / 80), x = lerp(-8.5, -0.9, u);
  return { pos: Ga(x, 2.3, 0.4), look: Ga(x + lerp(1.6, 0.9, u), 2.5, 6.9), fov: 54, roll: 0.02 } as Shot; };
// 5 Paris on a Monday morning: low over the cobbles to the shut gates
const S5 = (f: number) => crane(f, 358, 72, Pr(-6.5, 0.7, -4.0), Pr(0, 5.5, 18), Pr(-2.2, 1.5, 8.6), Pr(0, 2.6, 18), 54, 46, 0.03);
// 6 tracking low beside the man in the white smock as he walks the gallery to her
const S6 = (f: number) => { const x = peruX(T(f)); return { pos: Ga(x + 1.9, 0.7, 3.9), look: Ga(x - 0.1, 1.45, 6.4), fov: 50, roll: -0.03 } as Shot; };
// 7 over his shoulder: the painting goes under the smock; the camera follows him to the door
const S7 = (f: number) => run([
  { f: 512, s: (g) => { const k = glide((g - 512) / 40); return { pos: Ga(0.6 - 0.35 * k, 1.6 - 0.08 * k, 4.2 + 0.7 * k), look: Ga(-0.75, 1.35 - 0.05 * k, 6.2), fov: 44 - 3 * k, roll: 0.02 - 0.03 * k }; } },
  { f: F(T_WALKED) - 4, dur: 14, s: (g) => { const p = outP(T(g)); return { pos: Ga(1.6, 1.7, 2.4), look: [p[0], 1.3, p[2]], fov: 46, roll: 0.0 }; } }], f);
// 8 the copyist with his easel walks in whistling; we glide with him
const S8 = (f: number) => crane(f, 594, 70, Ga(-4.6, 1.5, 0.6), Ga(-3.0, 1.5, 4.0), Ga(-2.6, 1.6, 2.2), Ga(-0.8, 1.55, 5.0), 48, 44);
// 9 his face from the wall, then whip to the four iron hooks
const S9 = (f: number) => run([
  { f: 664, s: (g) => dolly(Ga(-0.1, 1.75, 6.55), Ga(-0.55, 1.48, 4.9), pushK(g, 664, 0.004), { fov: 42, roll: 0.03 }) },
  { f: F(T_FOUND) + 2, dur: 8, s: (g) => dolly(Ga(0.3, 1.65, 4.3), add(MONA, [0, -0.1, 0]), pushK(g, F(T_FOUND), 0.004), { fov: 44, roll: -0.02 }) }], f);
// 10 the prefecture by lamplight: gendarmes march the poet in; a flashbulb
const S10 = (f: number) => crane(f, 726, 58, Po(-2.8, 1.3, -3.0), Po(0.4, 1.35, 0.9), Po(-1.9, 1.5, -2.2), Po(0.2, 1.5, 0.8), 50, 46, -0.03);
// 11 low on the young painter under the lamp, the detective jabbing a finger; push to a close-up on "Picasso"
const S11 = (f: number) => run([
  { f: 784, s: (g) => dolly(Po(0.9, 1.0, -2.9), Po(0.05, 1.25, -0.1), pushK(g, 784, 0.001), { fov: 60, roll: 0.03 }) },
  { f: F(T_PICASSO) - 20, dur: 18, s: () => ({ pos: Po(0.35, 1.4, -2.0), look: Po(0.08, 1.36, -0.4), fov: 46, roll: -0.02 }) }], f);
// 12 high behind the crowd: the gates open and Paris pours in
const S12 = (f: number) => crane(f, 900, 68, Pr(5.5, 6.5, -9), Pr(0, 2.0, 18), Pr(3.2, 4.4, -2), Pr(0, 2.4, 19), 54, 50);
// 13 from the wall: the crowd stares at us; then high behind them to the empty wall
const S13 = (f: number) => run([
  { f: 968, s: (g) => dolly(Ga(0, 1.75, 6.35), Ga(0, 1.55, 2.2), pushK(g, 968, -0.0008), { fov: 56, roll: 0.0 }) },
  { f: F(T_STARE) + 3, dur: 14, s: () => ({ pos: Ga(5.0, 2.3, 2.0), look: Ga(-0.6, 1.6, 6.2), fov: 50, roll: 0.03 }) }], f);
// 14 twist: the lamp in the attic; low and close on the thief
const S14 = (f: number) => dolly(Rm(1.0, 1.05, -1.35), Rm(-0.35, 1.35, 0.55), pushK(f, 1046, 0.005), { fov: 46, roll: -0.05 });
// 15 flashback, golden: he fits the glass case over her
const S15 = (f: number) => crane(f, 1098, 82, Ga(2.2, 1.4, 4.0), Ga(0.0, 1.7, 6.6), Ga(1.6, 1.6, 4.2), Ga(0.2, 1.6, 6.6), 48, 48, 0.02);
// 16 macro: the glass, his knuckle taps it, his smug face beside her
const S16 = (f: number) => dolly(Ga(-0.6, 1.7, 3.7), Ga(0.4, 1.6, 6.5), pushK(f, 1180, 0.0012), { fov: 46, roll: -0.03 });
// 17 top-down in the attic: the trunk opens, the false bottom lifts: there she is
const S17 = (f: number) => crane(f, 1250, 70, Rm(0.3, 2.4, -0.2), Rm(0.8, 0.9, 1.8), Rm(0.6, 2.15, 0.3), Rm(0.8, 0.85, 1.9), 56, 54, 0.04);
// 18 Florence: the dealer's shop; Peruggia unwraps her on the counter
const S18 = (f: number) => dolly(Fl(-1.3, 1.55, -2.7), Fl(-0.2, 1.4, 1.3), pushK(f, 1325, 0.0012), { fov: 50, roll: 0.02 });
// 19 the police burst in: a fast push and shake
const S19 = (f: number) => crane(f, 1408, 20, Rm(1.8, 1.6, -2.4), Rm(-0.3, 1.2, 0.6), Rm(1.3, 1.5, -1.7), Rm(-0.3, 1.25, 0.6), 60, 56, -0.05);
// 20 the Morris column with her face on every poster; the newsboy shouts; low orbit
const S20 = (f: number) => { const u = glide((f - 1450) / 85), a = lerp(-0.9, -0.2, u), c = Pr(-8, 0, 6), r = lerp(5.2, 4.2, u);
  return { pos: [c[0] + r * Math.sin(a), 0.9, c[2] - r * Math.cos(a)], look: Pr(-8, 1.45, 6), fov: 50, roll: 0.03 } as Shot; };
// 21 the bench: Parisians reading about her
const S21 = (f: number) => dolly(Pr(3.6, 1.35, -1.2), Pr(6.4, 1.15, 2.6), pushK(f, 1535, 0.003), { fov: 48, roll: -0.02 });
// 22 aerial at sunset: newspapers fly off over the roofs of Paris
const S22 = (f: number) => crane(f, 1606, 106, Pr(-34, 28, -24), Pr(0, 14, 30), Pr(-8, 24, -6), Pr(10, 12, 40), 52, 56);
// 23 the painting on the wall, then the flashbulbs: she is a celebrity
const S23 = (f: number) => run([
  { f: 1712, s: (g) => dolly(Ga(0, 1.72, 4.2), MONA, pushK(g, 1712, 0.003), { fov: 40, roll: 0 }) },
  { f: F(T_CELEB) - 25, dur: 22, s: () => ({ pos: Ga(-1.9, 1.5, 2.2), look: Ga(0.2, 1.6, 6.6), fov: 50, roll: 0.04 }) }], f);
// 24 1914: she comes home through the gate, the crowd cheering; low track
const S24 = (f: number) => crane(f, 1824, 86, Pr(0.7, 1.3, 2.4), Pr(0, 1.6, 12), Pr(0.1, 1.7, 5.2), Pr(0, 2.0, 17), 50, 46, 0.02);
// 25 today: behind the crowd and its phones, rising up and back to the tiny painting
const S25 = (f: number) => crane(f, 1910, 100, Ga(0.2, 3.3, -0.4), MONA, Ga(0, 4.6, -3.0), Ga(0, 1.6, 6.6), 46, 52);

const CAMS: Record<number, Key[]> = Object.fromEntries([S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23, S24, S25].map((S, i) => [i + 1, [{ f: SHOTS[i].a, s: S }]]));
const KICKS: [number, number][] = [[T_STOLE, 0.4], [T_CLOSED, 0.3], [T_FOUND + 0.1, 0.5], [T_ARRESTED, 0.6], [T_PICASSO, 0.4], [T_REOPENED, 0.4],
  [T_TWIST, 0.5], [T_TRUNK + 0.3, 0.3], [T_ARREST2, 0.9], [T_CELEB, 0.5], [T_1914, 0.3]];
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
  { f: 0, cInf: 5 }, { f: 72, cInf: 2 }, { f: 164, cInf: 1 }, { f: 272, cInf: 3 }, { f: 358, cInf: 2 }, { f: 430, cInf: 3 },
  { f: 512, cInf: 3 }, { f: 594, cInf: 3 }, { f: 664, cInf: 5 }, { f: 726, cInf: 3 }, { f: 784, cInf: 4 }, { f: 900, cInf: 1 },
  { f: 968, cInf: 3 }, { f: 1046, cInf: 5 }, { f: 1098, cInf: 3 }, { f: 1180, cInf: 5 }, { f: 1250, cInf: 3 }, { f: 1325, cInf: 3 },
  { f: 1408, cInf: 3 }, { f: 1450, cInf: 3 }, { f: 1535, cInf: 3 }, { f: 1606, cInf: 0.5 }, { f: 1712, cInf: 4 }, { f: 1824, cInf: 3 },
  { f: 1910, cInf: 2 },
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
