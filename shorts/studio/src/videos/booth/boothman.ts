// Max as Hubert Cecil Booth, the engineer (London, 1901 and 1902). Same face pieces and acting engine as always: eyes first, head
// 7 frames later, body last, a blink every 3 to 4 s, never a frozen pose, straight arms (arms.ts), and a mouth that forms the words he says (talk.ts).
import { bent } from "../../arms";
import { Pen } from "./toon";
import { MC, MaxExpr } from "../../max";
import { act, clamp, ease, back, mix, paintHead } from "../../max_act";
import { bow, elbow, hand, wrap, P2, Pose, INKH } from "./hands";
import { sayAt } from "./talk";
const PenAny = (p: Pen) => p as unknown as Parameters<typeof paintHead>[0];
export const N = 1972;
const CREAM = "#fff3de", LEG = "#a4532c", LEG2 = "#7e3d20", HATC = "#6e3426", BOOT = "#1e1226", GOLD = "#ffc81a";
const BLINKS = Array.from({ length: 20 }, (_, i) => 32 + i * 103 + (i % 3) * 8);
const EX: [number, MaxExpr][] = [[0, "neutral"], [60, "scared"], [100, "scared"], [380, "neutral"], [398, "sad"], [418, "suspicious"], [446, "happy"], [488, "neutral"], [552, "scared"], [588, "scared"], [624, "suspicious"], [650, "happy"], [670, "happy"], [700, "suspicious"], [716, "happy"], [730, "suspicious"], [762, "neutral"], [780, "neutral"], [830, "scared"], [856, "suspicious"], [886, "happy"], [924, "angry"], [948, "happy"], [966, "happy"], [1005, "happy"], [1046, "suspicious"], [1062, "happy"], [1086, "happy"], [1174, "scared"], [1216, "scared"], [1266, "suspicious"], [1284, "scared"], [1296, "sad"], [1312, "happy"], [1372, "happy"], [1428, "happy"], [1488, "neutral"], [1510, "happy"], [1550, "happy"], [1622, "suspicious"], [1650, "happy"], [1704, "happy"], [1772, "happy"], [1804, "happy"], [1840, "happy"], [1888, "suspicious"], [1912, "happy"]];
const LOOKS: [number, P2][] = [[0, [0.9, 0.1]], [60, [0.9, 0.1]], [100, [0, 0]], [130, [0.4, 0.6]], [380, [0, 0.6]], [398, [-0.8, 0.4]], [418, [0, -0.7]], [432, [0, 0]], [446, [0.9, -0.1]], [488, [0.7, 0]], [512, [0.5, 0.5]], [530, [0.7, 0]], [552, [0.8, 0]], [588, [0.9, 0]], [624, [0.9, 0]], [646, [0, -0.8]], [658, [0, 0]], [670, [0.8, 0]], [690, [-0.8, 0]], [704, [0, 0]], [730, [0.8, 0.4]], [746, [0.7, 0.2]], [756, [0.7, 0]], [764, [0.9, 0.1]], [780, [0.9, 0.1]], [830, [0, 0]], [846, [-0.6, 0.6]], [864, [0.6, 0.6]], [886, [0.6, 0.5]], [900, [0, 0]], [924, [0.7, 0.6]], [948, [0, 0]], [966, [0.5, -0.9]], [986, [0, 0]], [1005, [0.9, 0]], [1024, [0, 0]], [1046, [0.8, 0.3]], [1062, [0, 0]], [1086, [0.4, -0.9]], [1110, [0, -0.6]], [1174, [0.8, 0]], [1192, [-0.8, 0]], [1216, [-0.9, 0]], [1236, [0.9, 0]], [1266, [0.8, 0]], [1284, [0.5, 0.7]], [1300, [0, 0]], [1312, [0.8, 0.5]], [1336, [0, 0]], [1352, [-0.8, 0]], [1372, [0.7, 0.6]], [1400, [-0.7, 0.6]], [1428, [0.3, 0.9]], [1488, [0, -0.8]], [1510, [0.8, 0]], [1530, [0, 0]], [1550, [0.8, 0]], [1590, [-0.7, 0]], [1622, [0.7, 0.7]], [1650, [0.6, -0.7]], [1676, [0.4, 0.8]], [1704, [0.8, 0]], [1730, [0, 0]], [1772, [0.8, -0.2]], [1804, [0, 0]], [1822, [0.7, 0]], [1840, [0, 0]], [1888, [-0.8, 0]], [1900, [0.9, 0.1]], [1936, [0, 0]]];
const step = <T,>(K: [number, T][], f: number) => { let v = K[0][1]; for (const [a, x] of K) if (f >= a) v = x; return v; };
const A = act(N, (f) => step(LOOKS, f), BLINKS);
export const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
export const actedAt = (f: number) => A[clamp(f, 0, N - 1)];

export type HoldItem = "hat" | "tip" | "hanky" | "hammer" | "ticket";
export type MaxO = {
  mode?: "stand" | "walk" | "sit" | "rock"; L: P2; R: P2; lp?: Pose; rp?: Pose; ld?: number; rd?: number;
  hl?: HoldItem; hr?: HoldItem; phase?: number; /** how far the feet swing apart when walking */ stride?: number; hat?: boolean; lean?: number; hop?: number; cold?: number; /** how full of dust he is, 0 to 1 */ dust?: number; /** lips pushed out onto the chair, 0 to 1 */ suck?: number; /** cheeks blown out, 0 to 1 */ puff?: number; noLegs?: boolean; noArms?: boolean; k?: number;
};
/** his brown bowler with a gold band. turn = the head's turn, up = how far it has jumped */
export const hatD = (p: Pen, turn: number, up = 0, tilt = 0) => { const g = p.g, dx = turn * 14; g.save(); g.translate(300 + dx, 245 - up); g.rotate(tilt); g.translate(-300, -236);
  p.poly([[206, 226], ...bow([200, 150], [236, 82], [300, 80]), ...bow([364, 82], [400, 150], [394, 226])], HATC, 15); p.poly([[216, 220], ...bow([212, 160], [236, 104], [272, 94]), [256, 216]], "#562618", 0); p.poly([[205, 184], [395, 184], [394, 224], [206, 224]], GOLD, 9);
  p.poly([...bow([146, 206], [300, 254], [454, 206]), ...bow([462, 226], [300, 292], [138, 226])], HATC, 14); g.restore(); };
/** how far the cap has jumped off the head at frame f: a hop when he gets scared, a little lag at every change of face */
export const capUp = (f: number) => { const { e, age, first } = exprAt(f); if (first) return 0; const u = clamp(age / 12), h = e === "scared" ? 46 : 12; return h * Math.sin(u * Math.PI) * (1 - 0.3 * u); };
const sleeve = (p: Pen, sh: P2, ha: P2, lit: string, sd: number) => { const out = Math.sign(sh[0] - 300) || -sd, ea = elbow(sh, ha, 215, 1), eb = elbow(sh, ha, 215, -1), sc = (e: P2) => e[1] + out * e[0] * 0.8, el = sc(ea) > sc(eb) ? ea : eb, pts = bent(sh, el, ha); p.stroke(pts, 66, INKH); p.stroke(pts, 40, lit); const q = pts[pts.length - 3]; return Math.atan2(ha[1] - q[1], ha[0] - q[0]); };

/** things in one hand: drawn before the fingers close over them */
const item = (p: Pen, it: HoldItem, [x, y]: P2, sd: number, f: number) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(sd, 1);
  if (it === "hanky") { const w = 9 * Math.sin(f * 0.4); p.poly([[-30, -26], [60, -14], [160, -34], [172, 130 + w], [122, 112 - w], [72, 146 + w], [24, 116 - w], [-34, 140 + w]], "#ffffff", 13); p.ell(72, 52, 50, 42, "#a89fa8", 0); p.ell(70, 50, 34, 28, "#5c5488", 0); p.ell(68, 48, 17, 14, "#372c52", 0); }
  if (it === "tip") { g.rotate(0.4 * clamp((226 - y) / 110)); g.translate(-436, -218); hatD(p, 0); }
  if (it === "hammer") { g.rotate(1.25 * clamp((y - 300) / 130)); p.stroke([[0, 70], [0, -120]], 34, INKH); p.stroke([[0, 68], [0, -118]], 15, "#c98a5c"); p.poly([[-56, -170], [66, -170], [66, -104], [-56, -104]], "#c8c0da", 13); }
  if (it === "ticket") { p.poly([[-60, -150], [90, -170], [104, 40], [-46, 60]], CREAM, 13); p.stroke([[-30, -110], [66, -122]], 15, "#d9352c"); for (const y of [-70, -36, -2]) p.stroke([[-28, y], [70, y - 13]], 9, "#a89fc0"); }
  if (it === "hat") { g.translate(-300, -238); hatD(p, 0); }
  g.restore();
};
export const SOLE = 900, SITY = 728;
export const drawMax = (p: Pen, f: number, o: MaxO) => {
  const g = p.g, COAT = "#3f8f6a", COAT2 = "#2f6b52", a = actedAt(f), { e, age, first } = exprAt(f), pop = first ? 0 : Math.exp(-age / 4.5) * Math.cos(age * 0.85), mode = o.mode ?? "stand", seated = mode === "sit" || mode === "rock";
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
  // body: a green tail coat over a gold waistcoat
  g.save(); g.translate(300, 676 + up); g.transform(1 + sq * 0.3 + breath * 0.008, 0, -lean / 250, 1 - sq * 0.25 + breath * 0.012, 0, 0); g.translate(-300, -676);
  const T: P2[] = [...bow([250, 410], [222, 420], [222, 480]), ...bow([220, 590], [214, 672], [300, 678]), ...bow([386, 672], [380, 590], [378, 480]), ...bow([378, 420], [350, 410], [350, 408])];
  if (!seated) { const sw = 6 * Math.sin(f / 16) + (mode === "walk" ? 14 * Math.sin(walk) : 0); for (const sd of [-1, 1]) { const K: P2[] = [[300 + sd * 82, 580], [300 + sd * 8, 600], [300 + sd * 34 + sw * 0.6, 748], [300 + sd * 124 + sw, 736]]; p.poly(K, sd < 0 ? COAT2 : COAT, 14); } }
  p.poly(T, COAT, 0); p.clip(T, () => { p.poly([[180, 380], [256, 380], [246, 520], [250, 700], [180, 700]], COAT2, 0); p.poly([[252, 400], [348, 400], [336, 660], [264, 660]], GOLD, 7); for (const s of [-1, 1]) p.poly([[300 + s * 40, 400], [300 + s * 70, 470], [300 + s * 16, 600]], s < 0 ? COAT2 : COAT, 8); for (const y of [540, 580, 620]) p.ell(300, y, 7, 7, INKH, 0); });
  p.poly(T, null, 15); p.poly([[262, 404], [338, 404], [334, 440], [266, 440]], CREAM, 9); { const s1 = 3 * Math.sin(f / 7); for (const s of [-1, 1]) p.poly([[300, 446], [300 + s * 46, 426 + s1], [300 + s * 48, 474 - s1]], "#d9352c", 10); p.ell(300, 448, 12, 14, "#a8242c", 8); }
  g.restore();
  // head
  const t = clamp(a.head[0], -1.15, 1.15), hx = lean + t * 4 + shake, hy = up + duck + breath * 3.4 + a.head[1] * 9 + 14 * soon + 30 * sq;
  p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 66, INKH); p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 40, MC.skin2);
  const head = () => { g.save(); g.translate(300 + hx, 402 + hy); g.rotate(t * 0.13 + (e === "sad" ? 0.09 : 0) + shake * 0.006 + sway * 0.012); g.scale(1 + sq, 1 - sq); g.translate(-300, -402);
    const hair = o.hat !== false ? 13 : (e === "scared" ? -46 : e === "sad" ? 20 : e === "angry" ? -10 : 0) * ease(age / 5) + 5 * Math.sin(f / 7); paintHead(PenAny(p), a, { e, age, first, hair, cross: 0, say: o.suck || o.puff ? [0, 0, false] : sayAt(f, 490, 546) }); if (o.suck) { const k = o.suck, cx = 300 + t * 26, L = 24 + 74 * k; p.ell(cx - 14, 372, 76, 20, MC.skin, 0); if (e === "happy") p.ell(cx - 8, 356, 60, 24, MC.skin, 0); const up1 = bow([cx + 60, 336], [cx + 0.75 * L, 340], [cx + L, 334]), lo1 = bow([cx + L, 374], [cx + 0.6 * L, 378], [cx + 54, 392]); p.poly([...up1, ...lo1], MC.skin, 0); p.stroke(up1, 10); p.stroke(lo1, 10); for (const [y, w] of [[347, 0.3], [361, 0.36]]) p.stroke([[cx + L * w + 8, y], [cx + L - 16, y + (y < 350 ? 2 : -1)]], 4, MC.skin2); const lw = 3 * Math.sin(f); for (const [g1, c1] of [[11, INKH], [0, "#ee6f86"]] as const) for (const s2 of [1, -1]) p.ell(cx + L + 2, 354 - s2 * (17 + lw * 0.5), 24 + g1, 27 + lw + g1, c1, 0); p.stroke([[cx + L - 9, 320], [cx + L, 317]], 6, "#ffd0d8"); p.ell(cx + L + 17, 354, 9, 17 + lw, INKH, 0); }
    if (o.puff) { const k = o.puff, cx = 300 + t * 26; for (const sd of [-1, 1]) p.ell(cx + sd * (40 + 26 * k), 372, 30 + 28 * k, 26 + 20 * k, MC.skin, 10); p.ell(cx, 366, 44 + 24 * k, 24 + 14 * k, MC.skin, 0); p.ell(cx, 370, 17, 13, "#ee6f86", 9); p.stroke([[cx - 10, 370], [cx + 10, 370]], 6); }
    if (o.dust) { g.save(); g.beginPath(); g.ellipse(300 + t * 4, 312, 98, 100, 0, 0, 7); g.clip(); g.globalAlpha = Math.min(1, o.dust); for (const [x, y, a, b] of [[216, 318, 30, 17], [372, 298, 26, 15], [300, 262, 40, 11], [262, 372, 24, 12], [350, 366, 28, 13]]) p.ell(x + t * 14, y, a, b, "#a89fa8", 0); g.restore(); }
    if (o.hat !== false) hatD(p, t, capUp(f), -0.05 * t + 0.03 * Math.sin(f / 9));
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
