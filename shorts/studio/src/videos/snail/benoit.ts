// Max as Jacques Benoit, the man with the snail telegraph (Paris, 1850). Same face pieces and acting engine as always: eyes first, head
// 7 frames later, body last, a blink every 3 to 4 s, never a frozen pose, straight arms (arms.ts). A live snail rides on his hat.
import { bent } from "../../arms";
import { Pen } from "./toon";
import { MC, MaxExpr } from "../../max";
import { act, clamp, ease, back, mix, paintHead } from "../../max_act";
import { bow, elbow, hand, wrap, P2, Pose, INKH } from "./hands";
import { snail, SMood } from "./snails";
const PenAny = (p: Pen) => p as unknown as Parameters<typeof paintHead>[0];
export const N = 1990;
const COAT = "#3f8f8a", COAT2 = "#2c6a72", SILK = "#ffc81a", CREAM = "#fff3de", LEG = "#e6d3b4", LEG2 = "#c9b394", HATC = "#372c52", BOOT = "#1e1226";
const BLINKS = Array.from({ length: 20 }, (_, i) => 32 + i * 103 + (i % 3) * 8);
const EX: [number, MaxExpr][] = [[0, "suspicious"], [20, "happy"], [49, "happy"], [97, "happy"], [146, "neutral"], [170, "happy"], [344, "neutral"], [372, "happy"], [505, "suspicious"], [522, "happy"], [594, "neutral"], [621, "happy"], [650, "sad"], [673, "suspicious"], [686, "happy"], [754, "happy"], [786, "scared"], [806, "suspicious"], [832, "scared"], [884, "happy"], [985, "suspicious"], [1010, "happy"], [1025, "suspicious"], [1056, "happy"], [1093, "happy"], [1129, "neutral"], [1159, "scared"], [1184, "happy"], [1196, "scared"], [1224, "happy"], [1294, "suspicious"], [1369, "suspicious"], [1396, "happy"], [1416, "suspicious"], [1452, "happy"], [1470, "suspicious"], [1657, "scared"], [1680, "suspicious"], [1700, "scared"], [1735, "scared"], [1751, "happy"], [1853, "scared"]];
const LOOKS: [number, P2][] = [[0, [0.0, 0.9]], [18, [0.0, 0.0]], [30, [0.3, 0.9]], [49, [-0.8, 0.0]], [70, [0.0, 0.0]], [97, [0.0, 0.0]], [120, [-0.7, -0.3]], [134, [0.0, 0.0]], [146, [-0.9, 0.0]], [176, [0.0, 0.0]], [192, [-0.8, -0.2]], [344, [-0.7, -0.3]], [372, [0.0, 0.0]], [392, [-0.8, -0.2]], [505, [0.7, 0.8]], [526, [0.0, 0.0]], [594, [-0.7, 0.0]], [608, [0.7, 0.0]], [621, [0.0, 0.0]], [650, [0.0, 0.9]], [666, [0.0, 0.0]], [674, [0.8, 0.0]], [688, [0.0, 0.0]], [754, [-0.9, 0.0]], [770, [-0.6, 0.7]], [786, [0.8, 0.7]], [806, [0.9, 0.0]], [820, [0.0, 0.0]], [832, [0.9, 0.0]], [884, [0.0, 0.0]], [910, [-0.9, 0.0]], [930, [0.9, 0.0]], [960, [0.0, 0.0]], [985, [-0.9, 0.2]], [1010, [0.0, 0.0]], [1025, [-0.8, 0.0]], [1060, [0.5, -0.4]], [1076, [-0.8, 0.0]], [1129, [0.8, 0.0]], [1160, [0.8, 0.3]], [1178, [0.0, 0.0]], [1196, [-0.7, 0.0]], [1224, [0.8, 0.0]], [1294, [0.8, 0.0]], [1369, [-0.8, 0.0]], [1384, [0.9, 0.0]], [1400, [0.0, 0.0]], [1416, [0.9, 0.0]], [1452, [0.0, 0.0]], [1470, [-0.9, 0.0]], [1500, [0.9, 0.0]], [1657, [-0.8, 0.0]], [1688, [0.0, 0.0]], [1702, [-0.8, 0.0]], [1735, [-0.8, 0.0]], [1752, [0.0, 0.0]], [1766, [-0.8, 0.0]], [1853, [0.9, 0.0]], [1876, [-0.9, 0.0]], [1890, [0.9, 0.0]]];
const step = <T,>(K: [number, T][], f: number) => { let v = K[0][1]; for (const [a, x] of K) if (f >= a) v = x; return v; };
const A = act(N, (f) => step(LOOKS, f), BLINKS);
export const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
export const actedAt = (f: number) => A[clamp(f, 0, N - 1)];

export type HoldItem = "brush" | "case" | "hat" | "pointer";
export type MaxO = {
  mode?: "stand" | "walk" | "sit" | "rock"; L: P2; R: P2; lp?: Pose; rp?: Pose; ld?: number; rd?: number;
  hl?: HoldItem; hr?: HoldItem; phase?: number; /** how far the feet swing apart when walking */ stride?: number; hat?: boolean; lean?: number; hop?: number; cold?: number; pet?: SMood; noLegs?: boolean; noArms?: boolean; k?: number;
};
/** his tall crooked hat with a yellow band, and the snail that lives on it. turn = the head's turn, up = how far it has jumped */
export const hatD = (p: Pen, turn: number, up = 0, tilt = 0, f = 0, pet: SMood = "happy", sn = true) => { const g = p.g, dx = turn * 14; g.save(); g.translate(300 + dx, 236 - up); g.rotate(tilt); g.translate(-300, -236);
  if (sn) snail(p, 296, 62 - up * 0.35, 0.42, { mood: pet, shell: "#d9352c", ph: (f % 50) / 50, blink: f % 97 < 5, look: [Math.sin(f / 13), 0.4], flip: turn < -0.25 });
  p.poly([[214, 226], [222, 150], [198, 62], ...bow([198, 62], [300, 42], [404, 70]), [380, 150], [386, 226]], HATC, 15); p.poly([[222, 218], [230, 150], [212, 78], [250, 72], [256, 216]], "#241a3a", 0); p.stroke([[226, 132], [262, 146], [300, 138]], 6, "#241a3a"); p.poly([[213, 186], [387, 186], [386, 224], [213, 224]], SILK, 9);
  p.poly([...bow([140, 216], [300, 258], [460, 216]), ...bow([462, 238], [300, 292], [138, 238])], HATC, 14); g.restore(); };
/** how far the cap has jumped off the head at frame f: a hop when he gets scared, a little lag at every change of face */
export const capUp = (f: number) => { const { e, age, first } = exprAt(f); if (first) return 0; const u = clamp(age / 12), h = e === "scared" ? 46 : 12; return h * Math.sin(u * Math.PI) * (1 - 0.3 * u); };
const sleeve = (p: Pen, sh: P2, ha: P2, lit: string, sd: number) => { const out = Math.sign(sh[0] - 300) || -sd, ea = elbow(sh, ha, 215, 1), eb = elbow(sh, ha, 215, -1), sc = (e: P2) => e[1] + out * e[0] * 0.8, el = sc(ea) > sc(eb) ? ea : eb, pts = bent(sh, el, ha); p.stroke(pts, 66, INKH); p.stroke(pts, 40, lit); const q = pts[pts.length - 3]; return Math.atan2(ha[1] - q[1], ha[0] - q[0]); };

/** things in one hand: drawn before the fingers close over them */
const item = (p: Pen, it: HoldItem, [x, y]: P2, sd: number, f: number) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(sd, 1);
  if (it === "brush") { p.stroke([[0, 60], [0, -70]], 30, INKH); p.stroke([[0, 60], [0, -70]], 14, "#c98a5c"); p.poly([[-26, -66], [26, -66], [34, -110], [-34, -110]], "#a4532c", 11); p.poly([[-36, -104], [36, -104], [40, -140], [14, -168], [-14, -156], [-40, -140]], CREAM, 12); const dy = (f % 24) * 5; p.stroke([[24, -104], [24, -70]], 22, INKH); p.stroke([[24, -106], [24, -72]], 11, CREAM); if (dy < 90) p.ell(24, -60 + dy, 9, 13, CREAM, 6); }
  if (it === "case") { p.stroke([[-34, 20], [-30, -6], [30, -6], [34, 20]], 17, INKH); p.poly([[-104, 22], [104, 22], [104, 160], [-104, 160]], "#a4532c", 15); for (const x of [-60, 60]) p.poly([[x - 12, 22], [x + 12, 22], [x + 12, 160], [x - 12, 160]], SILK, 7); p.poly([[104, 60], [150, 74], [104, 92]], CREAM, 9); }
  if (it === "pointer") { p.stroke([[0, 40], [-34, -190]], 20, INKH); p.stroke([[0, 40], [-34, -190]], 8, "#c98a5c"); }
  if (it === "hat") { g.translate(-300, -230); hatD(p, 0); }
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
    else for (const sd of [-1, 1]) { const ph = walk + (sd > 0 ? Math.PI : 0), lift = mode === "walk" ? Math.max(0, Math.sin(ph)) * (o.stride ? 90 : 40) : (o.hop ?? 0) * 0.8, fx = 300 + sd * 34 + (mode === "walk" ? Math.cos(ph) * (o.stride ?? 10) : 0), hip: P2 = [300 + sd * 32 + lean * 0.5, 636 + up], ft: P2 = [fx, 856 - lift], kn: P2 = [(hip[0] + ft[0]) / 2 + sd * (4 + lift * 0.4) - (sd > 0 ? sway * 3 : 0), (hip[1] + ft[1]) / 2]; const c = sd < 0 ? LEG2 : LEG; p.stroke([hip, kn, ft], 70, INKH); p.stroke([hip, kn, ft], 44, c); p.stroke([kn, ft], 62, BOOT);
      const y = ft[1], S: P2[] = [[fx - 26, y - 14], [fx + 26, y - 14], [fx + sd * 46, y + 18], [fx + sd * 48, y + 44], [fx - sd * 30, y + 44]]; p.poly(S, BOOT, 13); p.stroke([[fx - sd * 26, y + 34], [fx + sd * 42, y + 34]], 7, MC.cream); }
  }
  // body: a long buttoned cassock with a white collar; the silk vest goes over it
  g.save(); g.translate(300, 676 + up); g.transform(1 + sq * 0.3 + breath * 0.008, 0, -lean / 250, 1 - sq * 0.25 + breath * 0.012, 0, 0); g.translate(-300, -676);
  const T: P2[] = [...bow([250, 410], [222, 420], [222, 480]), ...bow([220, 590], [214, 672], [300, 678]), ...bow([386, 672], [380, 590], [378, 480]), ...bow([378, 420], [350, 410], [350, 408])];
  if (!seated) { const sw = 6 * Math.sin(f / 16) + (mode === "walk" ? 14 * Math.sin(walk) : 0); for (const sd of [-1, 1]) { const K: P2[] = [[300 + sd * 82, 580], [300 + sd * 8, 600], [300 + sd * 34 + sw * 0.6, 748], [300 + sd * 124 + sw, 736]]; p.poly(K, sd < 0 ? COAT2 : COAT, 14); } }
  p.poly(T, COAT, 0); p.clip(T, () => { p.poly([[180, 380], [256, 380], [246, 520], [250, 700], [180, 700]], COAT2, 0); p.poly([[262, 400], [338, 400], [318, 640], [282, 640]], CREAM, 7); for (const s of [-1, 1]) p.poly([[300 + s * 40, 400], [300 + s * 70, 470], [300 + s * 16, 600]], s < 0 ? COAT2 : COAT, 8); for (const y of [540, 580]) p.ell(300, y, 6, 6, INKH, 0); });
  p.poly(T, null, 15); p.poly([[262, 404], [338, 404], [334, 440], [266, 440]], CREAM, 9); { const s1 = 3 * Math.sin(f / 7); for (const s of [-1, 1]) p.poly([[300, 446], [300 + s * 46, 426 + s1], [300 + s * 48, 474 - s1]], "#d9352c", 10); p.ell(300, 448, 12, 14, "#a8242c", 8); }
  g.restore();
  // head
  const t = clamp(a.head[0], -1.15, 1.15), hx = lean + t * 4 + shake, hy = up + duck + breath * 3.4 + a.head[1] * 9 + 14 * soon + 30 * sq;
  p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 66, INKH); p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 40, MC.skin2);
  const head = () => { g.save(); g.translate(300 + hx, 402 + hy); g.rotate(t * 0.13 + (e === "sad" ? 0.09 : 0) + shake * 0.006 + sway * 0.012); g.scale(1 + sq, 1 - sq); g.translate(-300, -402);
    const hair = o.hat !== false ? 13 : (e === "scared" ? -46 : e === "sad" ? 20 : e === "angry" ? -10 : 0) * ease(age / 5) + 5 * Math.sin(f / 7); paintHead(PenAny(p), a, { e, age, first, hair, cross: 0, say: null }); if (o.hat !== false) hatD(p, t, capUp(f), -0.05 * t + 0.03 * Math.sin(f / 9), f, o.pet ?? (e === "scared" ? "wow" : "happy"));
    g.restore(); };
  head();
  if ((o.cold ?? 0) > 0.5) for (let i = 0; i < 3; i++) { const u = ((f / 26 + i / 3) % 1 + 1) % 1; g.globalAlpha = 0.75 * Math.sin(u * Math.PI); p.ell(300 + hx + 40 + 70 * u, 372 + hy - 30 * u, 14 + 24 * u, 11 + 18 * u, "#ffffff", 0); g.globalAlpha = 1; }
  // arms: the hands drift a little, so nothing is ever frozen
  const dr = (h: P2, s: number): P2 => [h[0] + 3 * Math.sin(f / 11 + s) + shiver, h[1] + up * 0.6 + 4 * Math.sin(f / 14 + s * 2) + breath * 2], L = dr(o.L, 0), R = dr(o.R, 2);
  for (const [h, sd, pose, dir, it, lit] of [[L, -1, o.lp ?? "fist", o.ld, o.hl, COAT2], [R, 1, o.rp ?? "fist", o.rd, o.hr, COAT]] as const) {
    if (o.noArms) continue; if (it) { // the palm comes from his side, the fingers close over the thing
      const pa: P2 = [h[0] - sd * -16, h[1] + 4];
      sleeve(p, sh(sd), pa, lit, -sd); p.stroke([[pa[0] + sd * 8, pa[1] - 18], [pa[0] + sd * 8, pa[1] + 20]], 30, INKH); p.stroke([[pa[0] + sd * 8, pa[1] - 16], [pa[0] + sd * 8, pa[1] + 18]], 13, CREAM);
      item(p, it, h, sd, f); wrap(p, h[0], h[1], sd, 1, MC.skin);
    } else { const d = sleeve(p, sh(sd), h, lit, -sd); hand(p, h, dir ?? (pose === "open" ? (h[1] < 470 ? -1.57 + sd * 0.25 : d) : d), 1, pose, MC.skin, pose === "fist" ? sd : -sd, CREAM); }
  }
};
/** a hand-to-hand key list for a shot: [frame, left, right], each reached with a small overshoot in 8 frames */
export const hk = (f: number, K: [number, P2, P2, number?][]): [P2, P2] => { let k = 0; while (k < K.length - 1 && f >= K[k + 1][0]) k++; const a = K[k], b = K[Math.max(0, k - 1)], t = back((f - a[0]) / (a[3] ?? 9)), m = (u: P2, v: P2): P2 => [mix(u[0], v[0], t), mix(u[1], v[1], t)]; return [m(b[1], a[1]), m(b[2], a[2])]; };
