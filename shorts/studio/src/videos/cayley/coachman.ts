// Max as Sir George Cayley's coachman (nobody wrote down who he really was). Same face pieces and acting engine as always: eyes first, head
// 7 frames later, body last, a blink every 3 to 4 s, never a frozen pose, straight arms (arms.ts), and a mouth that forms the words he says (sayAt).
import { bent } from "../../arms";
import { Pen } from "./toon";
import { MC, MaxExpr } from "../../max";
import { act, clamp, ease, back, mix, paintHead } from "../../max_act";
import { bow, elbow, hand, wrap, P2, Pose, INKH } from "./hands";
import CAPS from "./captions.json";
const PenAny = (p: Pen) => p as unknown as Parameters<typeof paintHead>[0];
export const N = 1968;
const COAT = "#d9352c", COAT2 = "#a8242c", VEST = "#ffc81a", CREAM = "#fff3de", CREAM2 = "#e6d3b4", LEG = "#fff3de", LEG2 = "#e6d3b4", HATC = "#372c52", BOOT = "#1e1226";
const BLINKS = Array.from({ length: 19 }, (_, i) => 32 + i * 103 + (i % 3) * 8);
const EX: [number, MaxExpr][] = [[0, "scared"], [44, "suspicious"], [74, "scared"], [259, "happy"], [1213, "happy"], [1246, "suspicious"], [1262, "scared"], [1289, "sad"], [1318, "scared"], [1332, "scared"], [1480, "neutral"], [1496, "happy"], [1535, "scared"], [1588, "sad"], [1653, "sad"], [1684, "neutral"], [1719, "happy"], [1742, "neutral"], [1764, "angry"], [1787, "neutral"], [1826, "suspicious"], [1869, "angry"], [1902, "suspicious"], [1916, "angry"], [1945, "neutral"], [1953, "happy"]];
const LOOKS: [number, P2][] = [[0, [-0.8, -0.2]], [14, [0.9, 0]], [28, [0, 0.2]], [38, [-0.8, 0]], [50, [0, -0.9]], [62, [0.7, 0]], [74, [0.9, 0.3]], [100, [0.4, 1]], [116, [0, 0]], [259, [0.6, 0]], [300, [-0.6, 0]], [1213, [0.5, 0.6]], [1232, [-0.2, 0.7]], [1244, [-0.8, 0.5]], [1258, [0, 0]], [1272, [-0.8, 0.5]], [1289, [-0.7, 0.2]], [1304, [0.8, 0.3]], [1320, [0, 0]], [1427, [0.9, 0]], [1440, [0.3, 1]], [1456, [-0.4, 1]], [1469, [0.5, 1]], [1484, [-0.7, 0]], [1498, [0, 0]], [1512, [0.8, 0]], [1535, [0.7, 0.9]], [1562, [0, 0]], [1653, [0, -0.6]], [1676, [-0.8, 0]], [1696, [0.8, 0]], [1716, [0, -0.7]], [1742, [0.6, 0]], [1756, [-0.9, 0]], [1787, [-0.8, 0]], [1800, [0, 0]], [1826, [0.9, 0]], [1846, [0.2, 0.4]], [1856, [0.9, 0]], [1869, [0.7, 0]], [1886, [0, 0]], [1900, [0.8, -0.2]], [1916, [0, 0]], [1942, [0.1, -0.6]], [1956, [0, 0]]];
/** loudness of his line, frames 1780 to 1949 (voice48.wav) */
const LOUD = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.06, 0.57, 0.85, 0.89, 0.6, 0.53, 0.36, 0.28, 0.22, 0.14, 0.19, 0.22, 0.26, 0.29, 0.62, 0.47, 0.34, 0.16, 0.09, 0.28, 0.59, 0.66, 0.5, 0.5, 0.51, 0.42, 0.41, 0.15, 0.13, 0.23, 0.1, 0.01, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.25, 0.72, 0.62, 0.5, 0.31, 0.65, 0.64, 0.37, 0.36, 0.04, 0.24, 0.43, 0.19, 0.32, 0.77, 0.47, 0.15, 0.39, 0.64, 0.73, 0.73, 0.59, 0.29, 0.04, 0.14, 0.13, 0.07, 0.06, 0.16, 0.19, 0.18, 0.17, 0.08, 0.01, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.21, 0.68, 0.7, 0.54, 0.54, 0.71, 0.29, 0.21, 0.19, 0.2, 0.5, 0.95, 0.75, 0.66, 0.61, 0.58, 0.6, 0.29, 0.09, 0.09, 0.32, 0.44, 0.15, 0.14, 0.19, 0.47, 0.95, 0.88, 0.68, 0.48, 0.4, 0.25, 0.14, 0.1, 0.07, 0.06, 0.06, 0.03, 0.02, 0.03, 0.01, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.34, 0.74, 1.0, 0.73, 0.31, 0.05, 0.0, 0.01, 0.24, 0.35, 0.16, 0.06, 0.07, 0.11, 0.55, 0.82, 0.59, 0.4, 0.26, 0.14, 0.08, 0.07, 0.04, 0.04, 0.03, 0.03, 0.01, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0];
const WIDE: Record<string, [number, number, boolean]> = { a: [1, 0.75, false], e: [0.6, 1, false], i: [0.5, 1, false], o: [0.85, 0.1, false], u: [0.6, 0, false], f: [0.3, 0.6, true], v: [0.3, 0.6, true], m: [0, 0.5, false], b: [0, 0.5, false], p: [0, 0.5, false], l: [0.45, 0.55, false], s: [0.18, 0.8, true], n: [0.28, 0.6, false], g: [0.3, 0.35, true], t: [0.25, 0.7, true] };
/** the shape of his mouth at frame f: letters of the spoken word spread over its time, a new shape every 2 frames at the most; null = not speaking */
export const sayAt = (f: number): [number, number, boolean] | null => { if (f < 1787 || f > 1944) return null; const t = (Math.floor(f / 2) * 2 + 1) / 30, c = (CAPS as { t: string; a: number; b: number }[]).find((x) => t >= x.a && t < x.b); if (!c) return [0, 0.5, false]; const w = c.t.toLowerCase().replace(/[^a-z]/g, ""), s = WIDE[w[Math.min(w.length - 1, Math.floor(((t - c.a) / (c.b - c.a)) * w.length))]] ?? [0.3, 0.5, false]; return [s[0] * (0.55 + 0.45 * (LOUD[f - 1780] ?? 0)), s[1], s[2]]; };
const step = <T,>(K: [number, T][], f: number) => { let v = K[0][1]; for (const [a, x] of K) if (f >= a) v = x; return v; };
const A = act(N, (f) => step(LOOKS, f), BLINKS);
export const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
export const actedAt = (f: number) => A[clamp(f, 0, N - 1)];

export type HoldItem = "sandwich" | "whip" | "hat";
export type MaxO = {
  mode?: "stand" | "walk" | "sit" | "rock"; L: P2; R: P2; lp?: Pose; rp?: Pose; ld?: number; rd?: number;
  hl?: HoldItem; hr?: HoldItem; phase?: number; hat?: boolean; /** shirt sleeves and waistcoat, no coat */ work?: boolean; lean?: number; hop?: number; cold?: number; noLegs?: boolean; noArms?: boolean; k?: number; stab?: boolean;
};
/** his tall hat with a yellow band. turn = the head's turn, up = how far it has jumped */
export const hatD = (p: Pen, turn: number, up = 0, tilt = 0) => { const g = p.g, dx = turn * 14; g.save(); g.translate(300 + dx, 236 - up); g.rotate(tilt); g.translate(-300, -236);
  p.poly([[206, 226], [196, 40], ...bow([196, 40], [300, 14], [404, 40]), [394, 226]], HATC, 15); p.poly([[214, 220], [206, 50], [244, 40], [246, 220]], "#241a3a", 0); p.poly([[203, 178], [397, 178], [394, 222], [206, 222]], VEST, 8);
  p.poly([...bow([150, 222], [300, 262], [450, 222]), ...bow([452, 240], [300, 292], [148, 240])], HATC, 14); g.restore(); };
/** how far the cap has jumped off the head at frame f: a hop when he gets scared, a little lag at every change of face */
export const capUp = (f: number) => { if (f >= 1560 && f < 1578) return 70 * Math.sin((f - 1560) / 18 * Math.PI); /* the crash */ const { e, age, first } = exprAt(f); if (first) return 0; const u = clamp(age / 12), h = e === "scared" ? 46 : 12; return h * Math.sin(u * Math.PI) * (1 - 0.3 * u); };
const sleeve = (p: Pen, sh: P2, ha: P2, lit: string, sd: number) => { const out = Math.sign(sh[0] - 300) || -sd, ea = elbow(sh, ha, 215, 1), eb = elbow(sh, ha, 215, -1), sc = (e: P2) => e[1] + out * e[0] * 0.8, el = sc(ea) > sc(eb) ? ea : eb, pts = bent(sh, el, ha); p.stroke(pts, 66, INKH); p.stroke(pts, 40, lit); const q = pts[pts.length - 3]; return Math.atan2(ha[1] - q[1], ha[0] - q[0]); };

/** things in one hand: drawn before the fingers close over them */
const item = (p: Pen, it: HoldItem, [x, y]: P2, sd: number, f: number, down = false) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(sd, down ? -1 : 1);
  if (it === "sandwich") { p.poly([[-54, -44], [58, -58], [66, -26], [-48, -10]], "#c98a5c", 11); p.poly([[-50, -14], [64, -30], [66, -18], [-48, -2]], "#5f9e52", 5); p.poly([[-48, -4], [66, -20], [62, 12], [-40, 24]], "#e0b070", 11); }
  if (it === "whip") { g.rotate(0.3); p.stroke([[0, 40], [0, -210]], 24, INKH); p.stroke([[0, 40], [0, -206]], 10, "#c98a5c"); const w = 14 * Math.sin(f * 0.3); p.stroke([[0, -206], [36, -250 + w], [86, -214 + w]], 9); }
  if (it === "hat") { g.translate(-300, -250); hatD(p, 0); }
  g.restore();
};
export const SOLE = 900, SITY = 728;
export const drawMax = (p: Pen, f: number, o: MaxO) => {
  const g = p.g, a = actedAt(f), { e, age, first } = exprAt(f), pop = first ? 0 : Math.exp(-age / 4.5) * Math.cos(age * 0.85), mode = o.mode ?? "stand", seated = mode === "sit" || mode === "rock";
   const shiver = (o.cold ?? 0) * 3 * Math.sin(f * 2.6), shake = (e === "scared" ? 3 * Math.sin(f * 2.4) : e === "angry" ? 1.6 * Math.sin(f * 2.1) : 0) + shiver;
  const soon = EX.some(([s]) => s > 0 && f >= s - 3 && f < s) ? 1 : 0, breath = Math.sin(f / 12), sway = Math.sin(f / 23) + 0.4 * Math.sin(f / 9.5);
  const walk = mode === "walk" ? (o.phase ?? 0) * Math.PI * 2 : 0, bob = mode === "walk" ? -10 * Math.abs(Math.sin(walk)) : 0;
  const sq = 0.09 * soon + 0.07 * a.blink - 0.13 * pop + (e === "sad" ? 0.05 : 0), duck = (e === "suspicious" ? 9 : e === "angry" ? 10 : e === "sad" ? 22 : 0) * ease(age / 8);
  const lean = a.lean * 20 + sway * (seated ? 4 : 7) + (o.lean ?? 0), up = bob - (o.hop ?? 0), sh = (sd: number): P2 => [300 + sd * 56 + lean * 0.8, 458 + up + breath * 3 + shiver];
  // legs
  if (!o.noLegs) {
    if (seated) { const kn = 5 * Math.sin(f / 17), tap = Math.max(0, Math.sin(f * 0.42)) * 10; for (const sd of [-1, 1]) { const c = sd < 0 ? LEG2 : LEG, k: P2 = [300 + sd * 112, 622 + sd * kn], leg: P2[] = [[300 + sd * 42, 640], k, [300 + sd * 96, 700]]; p.stroke(leg, 74, INKH); p.stroke(leg, 48, c); }
      for (const sd of [-1, 1]) { const x = 300 + sd * 96, t2 = sd > 0 ? tap : 0, S: P2[] = [[x - 26, 688], [x + 26, 688], [x + sd * 52, 706 - t2], [x + sd * 54, 728 - t2], [x - sd * 30, 728]]; p.poly(S, BOOT, 13); p.stroke([[x - sd * 26, 719], [x + sd * 48, 719 - t2]], 7, MC.cream); } }
    else for (const sd of [-1, 1]) { const ph = walk + (sd > 0 ? Math.PI : 0), lift = mode === "walk" ? Math.max(0, Math.sin(ph)) * 40 : (o.hop ?? 0) * 0.8, fx = 300 + sd * 34 + (mode === "walk" ? Math.cos(ph) * 10 : 0), hip: P2 = [300 + sd * 32 + lean * 0.5, 636 + up], ft: P2 = [fx, 856 - lift], kn: P2 = [(hip[0] + ft[0]) / 2 + sd * (4 + lift * 0.4) - (sd > 0 ? sway * 3 : 0), (hip[1] + ft[1]) / 2]; const c = sd < 0 ? LEG2 : LEG; p.stroke([hip, kn, ft], 70, INKH); p.stroke([hip, kn, ft], 44, c); p.stroke([kn, ft], 62, BOOT);
      const y = ft[1], S: P2[] = [[fx - 26, y - 14], [fx + 26, y - 14], [fx + sd * 46, y + 18], [fx + sd * 48, y + 44], [fx - sd * 30, y + 44]]; p.poly(S, BOOT, 13); p.stroke([[fx - sd * 26, y + 34], [fx + sd * 42, y + 34]], 7, MC.cream); }
  }
  // body: a red coachman's coat with a short cape and brass buttons over a yellow waistcoat, cream shirt, dark cravat
  g.save(); g.translate(300, 676 + up); g.transform(1 + sq * 0.3 + breath * 0.008, 0, -lean / 250, 1 - sq * 0.25 + breath * 0.012, 0, 0); g.translate(-300, -676);
  const T: P2[] = [...bow([250, 410], [222, 420], [222, 480]), ...bow([220, 590], [214, 672], [300, 678]), ...bow([386, 672], [380, 590], [378, 480]), ...bow([378, 420], [350, 410], [350, 408])], coat = !o.work;
  if (coat) { const sw = 5 * Math.sin(f / 16); for (const s of [-1, 1]) p.poly([[300 + s * 80, 600], [300 + s * 8, 600], [300 + s * 34, 700], [300 + s * 62 + sw, 806], [300 + s * 124 + sw, 792]], s > 0 ? COAT : COAT2, 14); }
  p.poly(T, coat ? COAT : CREAM, 0); p.clip(T, () => { p.poly([[180, 380], [250, 380], [240, 520], [246, 700], [180, 700]], coat ? COAT2 : CREAM2, 0); p.poly(coat ? [[262, 396], [338, 396], [336, 690], [264, 690]] : [[238, 396], [362, 396], [372, 690], [228, 690]], VEST, coat ? 0 : 7); p.poly([[272, 396], [328, 396], [302, 500]], CREAM, 5); for (const y of [540, 582, 624]) p.ell(300, y, 7, 7, "#ffc81a", 5); if (coat) for (const s of [-1, 1]) { p.stroke([[300 + s * 34, 520], [300 + s * 36, 690]], 6); for (const y of [548, 596, 644]) p.ell(300 + s * 54, y, 7, 7, "#ffc81a", 4); } });
  p.poly(T, null, 15); if (coat) for (const s of [-1, 1]) { p.poly([[300 + s * 24, 402], [300 + s * 74, 412], [300 + s * 96, 512], [300 + s * 40, 526]], s > 0 ? COAT : COAT2, 12); p.poly([[300 + s * 24, 402], [300 + s * 60, 408], [300 + s * 72, 452], [300 + s * 34, 470]], "#fff3de", 8); }
  for (const s of [-1, 1]) p.poly([[300, 424], [300 + s * 34, 406], [300 + s * 36, 446]], HATC, 8); p.ell(300, 426, 10, 12, HATC, 7);
  g.restore();
  // head
  const t = clamp(a.head[0], -1.15, 1.15), hx = lean + t * 4 + shake, hy = up + duck + breath * 3.4 + a.head[1] * 9 + 14 * soon + 30 * sq;
  p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 66, INKH); p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 40, MC.skin2);
  const head = () => { g.save(); g.translate(300 + hx, 402 + hy); g.rotate(t * 0.13 + (e === "sad" ? 0.09 : 0) + shake * 0.006 + sway * 0.012); g.scale(1 + sq, 1 - sq); g.translate(-300, -402);
    const hair = o.hat !== false && !o.work ? 13 : (e === "scared" ? -46 : e === "sad" ? 20 : e === "angry" ? -10 : 0) * ease(age / 5) + 5 * Math.sin(f / 7); paintHead(PenAny(p), a, { e, age, first, hair, cross: 0, say: sayAt(f) }); if (o.hat !== false && !o.work) hatD(p, t, capUp(f), -0.05 * t + 0.03 * Math.sin(f / 9));
    g.restore(); };
  head();
  if ((o.cold ?? 0) > 0.5) for (let i = 0; i < 3; i++) { const u = ((f / 26 + i / 3) % 1 + 1) % 1; g.globalAlpha = 0.75 * Math.sin(u * Math.PI); p.ell(300 + hx + 40 + 70 * u, 372 + hy - 30 * u, 14 + 24 * u, 11 + 18 * u, "#ffffff", 0); g.globalAlpha = 1; }
  // arms: the hands drift a little, so nothing is ever frozen
  const dr = (h: P2, s: number): P2 => [h[0] + 3 * Math.sin(f / 11 + s) + shiver, h[1] + up * 0.6 + 4 * Math.sin(f / 14 + s * 2) + breath * 2], L = dr(o.L, 0), R = dr(o.R, 2);
  for (const [h, sd, pose, dir, it, lit] of [[L, -1, o.lp ?? "fist", o.ld, o.hl, o.work ? CREAM2 : COAT2], [R, 1, o.rp ?? "fist", o.rd, o.hr, o.work ? CREAM : COAT]] as const) {
    if (o.noArms) continue; if (it) { // the palm comes from his side, the fingers close over the thing
      const pa: P2 = [h[0] - sd * -16, h[1] + 4];
      sleeve(p, sh(sd), pa, lit, -sd); p.stroke([[pa[0] + sd * 8, pa[1] - 18], [pa[0] + sd * 8, pa[1] + 20]], 30, INKH); p.stroke([[pa[0] + sd * 8, pa[1] - 16], [pa[0] + sd * 8, pa[1] + 18]], 13, CREAM);
      item(p, it, h, sd, f, o.stab); wrap(p, h[0], h[1], sd, 1, MC.skin);
    } else { const d = sleeve(p, sh(sd), h, lit, -sd); hand(p, h, dir ?? (pose === "open" ? (h[1] < 470 ? -1.57 + sd * 0.25 : d) : d), 1, pose, MC.skin, pose === "fist" ? sd : -sd, CREAM); }
  }
};
/** a hand-to-hand key list for a shot: [frame, left, right], each reached with a small overshoot in 8 frames */
export const hk = (f: number, K: [number, P2, P2, number?][]): [P2, P2] => { let k = 0; while (k < K.length - 1 && f >= K[k + 1][0]) k++; const a = K[k], b = K[Math.max(0, k - 1)], t = back((f - a[0]) / (a[3] ?? 9)), m = (u: P2, v: P2): P2 => [mix(u[0], v[0], t), mix(u[1], v[1], t)]; return [m(b[1], a[1]), m(b[2], a[2])]; };
