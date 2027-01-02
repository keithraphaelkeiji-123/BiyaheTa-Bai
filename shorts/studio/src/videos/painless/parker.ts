// Max as Painless Parker, the showman dentist (1890s to 1915). Same face pieces and acting engine as always: eyes first, head
// 7 frames later, body last, a blink every 3 to 4 s, never a frozen pose, straight arms (arms.ts), and a mouth that forms the words he says (talk.ts).
import { bent } from "../../arms";
import { Pen } from "./toon";
import { MC, MaxExpr } from "../../max";
import { act, clamp, ease, back, mix, paintHead } from "../../max_act";
import { bow, elbow, hand, wrap, P2, Pose, INKH } from "./hands";
import { sayAt } from "./talk";
const PenAny = (p: Pen) => p as unknown as Parameters<typeof paintHead>[0];
export const N = 1941;
const CREAM = "#fff3de", LEG = "#7a7098", LEG2 = "#5c5488", HATC = "#372c52", BOOT = "#1e1226", GOLD = "#ffc81a";
const BLINKS = Array.from({ length: 20 }, (_, i) => 32 + i * 103 + (i % 3) * 8);
const EX: [number, MaxExpr][] = [[0, "angry"], [38, "happy"], [58, "angry"], [84, "happy"], [101, "neutral"], [122, "happy"], [304, "neutral"], [322, "happy"], [379, "happy"], [392, "neutral"], [405, "sad"], [419, "sad"], [446, "suspicious"], [459, "happy"], [518, "suspicious"], [536, "happy"], [552, "happy"], [610, "happy"], [642, "suspicious"], [661, "angry"], [681, "happy"], [738, "suspicious"], [762, "happy"], [778, "suspicious"], [794, "happy"], [828, "suspicious"], [1001, "angry"], [1026, "happy"], [1042, "angry"], [1082, "happy"], [1140, "happy"], [1166, "scared"], [1176, "happy"], [1187, "neutral"], [1240, "happy"], [1379, "scared"], [1438, "neutral"], [1470, "scared"], [1494, "sad"], [1516, "scared"], [1578, "sad"], [1598, "suspicious"], [1614, "happy"], [1640, "happy"], [1745, "happy"], [1785, "suspicious"], [1802, "happy"], [1838, "happy"], [1892, "angry"], [1912, "happy"]];
const LOOKS: [number, P2][] = [[0, [0.9, 0.1]], [22, [0, 0]], [34, [0.8, 0.2]], [58, [0.9, 0.2]], [84, [0.2, -0.8]], [101, [0.9, 0]], [122, [0, -0.8]], [146, [0, 0]], [304, [0.8, 0.3]], [322, [0.3, 0.6]], [344, [0, 0]], [362, [-0.8, 0]], [379, [0, 0]], [392, [0.8, 0]], [405, [0, 0.8]], [419, [-0.7, 0.6]], [432, [0.7, -0.3]], [446, [0.3, -0.8]], [459, [0.9, 0]], [480, [0, 0]], [494, [0.9, 0.2]], [518, [0, -0.9]], [536, [0, 0]], [552, [-0.7, 0.2]], [574, [0.7, 0.2]], [592, [0, 0]], [610, [0.8, 0]], [642, [0, 0]], [652, [0.8, 0.3]], [661, [0.9, 0.2]], [681, [0.2, -0.9]], [738, [0.8, 0.2]], [756, [-0.6, 0]], [764, [0.8, 0.3]], [778, [0, 0]], [794, [0.9, 0]], [816, [0, 0]], [828, [0.9, 0.2]], [1001, [0.9, 0.2]], [1026, [0, 0]], [1042, [0.9, 0.2]], [1082, [0, 0.9]], [1112, [0, 0]], [1140, [-0.8, 0.3]], [1158, [0.8, 0.3]], [1176, [0, 0]], [1187, [0, 0]], [1210, [0.8, 0.2]], [1224, [0, 0]], [1379, [-0.9, 0]], [1390, [0.9, 0]], [1399, [-0.9, -0.2]], [1420, [0, 0]], [1438, [0.7, -0.8]], [1458, [-0.6, 0]], [1470, [0.7, -0.8]], [1494, [0, 0.8]], [1516, [0.7, -0.7]], [1578, [0, 0.8]], [1598, [0.7, -0.5]], [1614, [0, 0]], [1640, [0.8, 0.2]], [1660, [0.2, 0.9]], [1674, [0.8, 0]], [1692, [0, 0]], [1745, [0.8, 0]], [1762, [0, 0]], [1785, [0, -0.9]], [1812, [0, 0]], [1838, [-0.7, 0]], [1856, [0.7, 0]], [1872, [0, 0]], [1892, [0.9, 0.2]], [1912, [0, 0]], [1926, [0.8, 0]]];
const step = <T,>(K: [number, T][], f: number) => { let v = K[0][1]; for (const [a, x] of K) if (f >= a) v = x; return v; };
const A = act(N, (f) => step(LOOKS, f), BLINKS);
export const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
export const actedAt = (f: number) => A[clamp(f, 0, N - 1)];

export type HoldItem = "pliers" | "hat" | "rag" | "pen";
export type MaxO = {
  mode?: "stand" | "walk" | "sit" | "rock"; L: P2; R: P2; lp?: Pose; rp?: Pose; ld?: number; rd?: number;
  hl?: HoldItem; hr?: HoldItem; phase?: number; /** how far the feet swing apart when walking */ stride?: number; hat?: boolean; lean?: number; hop?: number; cold?: number; /** the plain white dentist's coat he wore before the show */ white?: boolean; /** 357 teeth on a string */ neck?: boolean; noLegs?: boolean; noArms?: boolean; k?: number;
};
/** his tall black top hat with a gold band. turn = the head's turn, up = how far it has jumped */
export const hatD = (p: Pen, turn: number, up = 0, tilt = 0) => { const g = p.g, dx = turn * 14; g.save(); g.translate(300 + dx, 236 - up); g.rotate(tilt); g.translate(-300, -236);
  p.poly([[216, 226], [208, 60], ...bow([200, 44], [300, 26], [400, 44]), [392, 60], [384, 226]], HATC, 15); p.poly([[224, 218], [217, 66], [254, 58], [256, 216]], "#241a3a", 0); p.poly([[214, 176], [386, 176], [385, 224], [215, 224]], GOLD, 9);
  p.poly([...bow([140, 214], [300, 258], [460, 214]), ...bow([464, 238], [300, 292], [136, 238])], HATC, 14); g.restore(); };
/** how far the cap has jumped off the head at frame f: a hop when he gets scared, a little lag at every change of face */
export const capUp = (f: number) => { const { e, age, first } = exprAt(f); if (first) return 0; const u = clamp(age / 12), h = e === "scared" ? 46 : 12; return h * Math.sin(u * Math.PI) * (1 - 0.3 * u); };
const sleeve = (p: Pen, sh: P2, ha: P2, lit: string, sd: number) => { const out = Math.sign(sh[0] - 300) || -sd, ea = elbow(sh, ha, 215, 1), eb = elbow(sh, ha, 215, -1), sc = (e: P2) => e[1] + out * e[0] * 0.8, el = sc(ea) > sc(eb) ? ea : eb, pts = bent(sh, el, ha); p.stroke(pts, 66, INKH); p.stroke(pts, 40, lit); const q = pts[pts.length - 3]; return Math.atan2(ha[1] - q[1], ha[0] - q[0]); };

/** the big dentist's pliers, handles at (0, 0), jaws up; o = how far they are open */
export const pliersD = (p: Pen, o: number) => { for (const d of [-1, 1]) { const H: P2[] = [[d * 10, 70], [d * 26, 0], [0, -70], [-d * (14 + 30 * o), -120], [-d * 4, -156]]; p.stroke(H, 30, INKH); p.stroke(H, 14, "#c8c0da"); } p.ell(0, -70, 13, 13, "#7a7098", 8); };
/** one pulled tooth, root down, about 60 units high round (x, y) */
export const toothD = (p: Pen, x: number, y: number, k: number, rot = 0, lw = 8) => { const M = ([a, b]: P2): P2 => { const c = Math.cos(rot), s = Math.sin(rot); return [x + (a * c - b * s) * k, y + (a * s + b * c) * k]; }; p.poly([[-24, -22], [-14, -32], [0, -26], [14, -32], [24, -22], [22, 0], [15, 32], [7, 34], [0, 8], [-7, 34], [-15, 32], [-22, 0]].map((v) => M(v as P2)), "#ffffff", lw); };
/** the necklace of teeth: two rows hanging from his shoulders, w = swing */
const neckD = (p: Pen, w: number) => { for (const [r, n] of [[186, 12], [108, 8]] as const) { const P: P2[] = Array.from({ length: n }, (_, i) => { const u = i / (n - 1), a = Math.PI * u; return [300 - 78 * Math.cos(a) + w * Math.sin(a), 424 + r * Math.sin(a)] as P2; }); p.stroke(P, 17, INKH); p.stroke(P, 8, GOLD); P.forEach(([x, y], i) => toothD(p, x, y + 12, 0.62, (300 - x) / 210 + 0.1 * Math.sin(w + i), 6)); } };

/** things in one hand: drawn before the fingers close over them */
const item = (p: Pen, it: HoldItem, [x, y]: P2, sd: number, f: number) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(sd, 1);
  if (it === "pliers") pliersD(p, 0.2 + 0.2 * Math.abs(Math.sin(f * 0.35)));
  if (it === "rag") { const w = 10 * Math.sin(f * 0.5); p.poly([[-50, -20], [40, -34], [70 + w, 60], [20, 92 - w], [-30, 70], [-74 - w, 84]], GOLD, 12); p.stroke([[-10, -10], [0, 60]], 6, "#e09a1c"); }
  if (it === "pen") { p.poly([[-6, 100], [4, 40], [16, 44]], INKH, 8); p.poly([[6, 34], [58, -4], [112, -80], [138, -170], [130, -262], [84, -232], [92, -204], [52, -188], [62, -150], [24, -120], [34, -84], [-2, -40]], GOLD, 12); p.stroke([[8, 34], [52, -60], [118, -236]], 7, INKH); for (const [a, b] of [[34, -20], [54, -70], [74, -120], [92, -168]]) p.stroke([[a, b], [a + 34, b - 8]], 5, INKH); }
  if (it === "hat") { g.translate(-300, -238); hatD(p, 0); }
  g.restore();
};
export const SOLE = 900, SITY = 728;
export const drawMax = (p: Pen, f: number, o: MaxO) => {
  const g = p.g, COAT = o.white ? CREAM : "#d9352c", COAT2 = o.white ? "#e0d2c4" : "#a8242c", a = actedAt(f), { e, age, first } = exprAt(f), pop = first ? 0 : Math.exp(-age / 4.5) * Math.cos(age * 0.85), mode = o.mode ?? "stand", seated = mode === "sit" || mode === "rock";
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
  // body: a red tail coat over a gold waistcoat; the plain white coat before the show
  g.save(); g.translate(300, 676 + up); g.transform(1 + sq * 0.3 + breath * 0.008, 0, -lean / 250, 1 - sq * 0.25 + breath * 0.012, 0, 0); g.translate(-300, -676);
  const T: P2[] = [...bow([250, 410], [222, 420], [222, 480]), ...bow([220, 590], [214, 672], [300, 678]), ...bow([386, 672], [380, 590], [378, 480]), ...bow([378, 420], [350, 410], [350, 408])];
  if (!seated) { const sw = 6 * Math.sin(f / 16) + (mode === "walk" ? 14 * Math.sin(walk) : 0); for (const sd of [-1, 1]) { const K: P2[] = [[300 + sd * 82, 580], [300 + sd * 8, 600], [300 + sd * 34 + sw * 0.6, 748], [300 + sd * 124 + sw, 736]]; p.poly(K, sd < 0 ? COAT2 : COAT, 14); } }
  p.poly(T, COAT, 0); p.clip(T, () => { p.poly([[180, 380], [256, 380], [246, 520], [250, 700], [180, 700]], COAT2, 0); p.poly([[252, 400], [348, 400], [336, 660], [264, 660]], o.white ? "#7a7098" : GOLD, 7); for (const s of [-1, 1]) p.poly([[300 + s * 40, 400], [300 + s * 70, 470], [300 + s * 16, 600]], s < 0 ? COAT2 : COAT, 8); for (const y of [540, 580, 620]) p.ell(300, y, 7, 7, INKH, 0); });
  p.poly(T, null, 15); p.poly([[262, 404], [338, 404], [334, 440], [266, 440]], CREAM, 9); { const s1 = 3 * Math.sin(f / 7); for (const s of [-1, 1]) p.poly([[300, 446], [300 + s * 46, 426 + s1], [300 + s * 48, 474 - s1]], o.white ? "#4f62a8" : HATC, 10); p.ell(300, 448, 12, 14, o.white ? "#2b3a78" : "#241a3a", 8); } if (o.neck) neckD(p, 7 * Math.sin(f / 6) + a.lean * 10);
  g.restore();
  // head
  const t = clamp(a.head[0], -1.15, 1.15), hx = lean + t * 4 + shake, hy = up + duck + breath * 3.4 + a.head[1] * 9 + 14 * soon + 30 * sq;
  p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 66, INKH); p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 40, MC.skin2);
  const head = () => { g.save(); g.translate(300 + hx, 402 + hy); g.rotate(t * 0.13 + (e === "sad" ? 0.09 : 0) + shake * 0.006 + sway * 0.012); g.scale(1 + sq, 1 - sq); g.translate(-300, -402);
    const hair = o.hat !== false ? 13 : (e === "scared" ? -46 : e === "sad" ? 20 : e === "angry" ? -10 : 0) * ease(age / 5) + 5 * Math.sin(f / 7); paintHead(PenAny(p), a, { e, age, first, hair, cross: 0, say: sayAt(f, 1187, 1250) }); if (o.hat !== false) hatD(p, t, capUp(f), -0.05 * t + 0.03 * Math.sin(f / 9));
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
