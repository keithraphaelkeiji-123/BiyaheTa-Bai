// Max as the bus driver (a stand-in for William Cimillo, who looked nothing like him). All original. Same face pieces and acting engine as
// always (max.ts, max_act.ts): eyes first, head 7 frames later, body last, a blink every 3 to 4 s, never a frozen pose, straight arms (arms.ts).
// New here: a driver's cap that lags behind the head and jumps when he is scared, and drawHead(): ONLY a head and a short neck, for vehicle windows.
import { bent } from "../../arms";
import { Pen } from "./toon";
import { MC, MaxExpr } from "../../max";
import { act, clamp, ease, back, mix, paintHead } from "../../max_act";
import { bow, elbow, hand, wrap, P2, Pose, INKH } from "./hands";
const PenAny = (p: Pen) => p as unknown as Parameters<typeof paintHead>[0];
export const N = 2776;
const BROWN = "#4f62a8", BROWN2 = "#2b3a78", FLEECE = "#fff3de", LEG = "#4e4372", LEG2 = "#372c52";
const BLINKS = [40, 139, 240, 335, 450, 554, 661, 757, 851, 945, 1037, 1141, 1250, 1351, 1467, 1560, 1659, 1767, 1876, 1979, 2079, 2195, 2292, 2387, 2487, 2585, 2677];
const EX: [number, MaxExpr][] = [[0, "happy"], [195, "happy"], [218, "neutral"], [249, "neutral"], [300, "sad"], [364, "sad"], [398, "neutral"], [418, "sad"], [430, "sad"], [470, "suspicious"], [507, "suspicious"], [528, "happy"], [602, "happy"], [721, "happy"], [790, "scared"], [818, "scared"], [842, "suspicious"], [889, "neutral"], [905, "happy"], [948, "suspicious"], [976, "suspicious"], [1000, "happy"], [1085, "happy"], [1164, "neutral"], [1194, "happy"], [1261, "sad"], [1284, "scared"], [1295, "neutral"], [1322, "suspicious"], [1340, "happy"], [1418, "scared"], [1484, "suspicious"], [1543, "scared"], [1590, "suspicious"], [1612, "scared"], [1634, "happy"], [1744, "scared"], [1774, "sad"], [1808, "scared"], [1826, "happy"], [1870, "sad"], [1910, "happy"], [1955, "neutral"], [1972, "happy"], [2012, "scared"], [2040, "happy"], [2065, "happy"], [2171, "scared"], [2196, "happy"], [2236, "happy"], [2331, "neutral"], [2346, "suspicious"], [2362, "happy"], [2378, "happy"], [2446, "suspicious"], [2466, "happy"], [2482, "neutral"], [2540, "suspicious"], [2590, "neutral"], [2624, "happy"], [2652, "neutral"], [2676, "suspicious"], [2704, "happy"]];
const LOOKS: [number, P2][] = [[0, [0, 0]], [30, [0.6, 0]], [70, [-0.5, 0]], [100, [0.2, 0]], [195, [0, 0]], [214, [0.8, 0]], [236, [0, 0]], [249, [-0.7, 0]], [280, [0.4, 0]], [326, [-0.8, 0]],
  [364, [-0.8, 0.5]], [384, [0, 0.2]], [400, [-0.8, 0.5]], [416, [0, -0.6]], [430, [0.7, 0]], [462, [-0.7, 0]], [486, [0.8, 0]], [507, [-0.8, 0]], [526, [0.8, 0]], [548, [0, 0]], [561, [0.4, -0.3]],
  [602, [0, 0.6]], [622, [0.8, -0.1]], [642, [0, 0.4]], [657, [0, 0]], [721, [0.5, 0]], [760, [-0.4, 0]], [790, [0.8, 0.2]], [818, [0.8, 0.4]], [846, [-0.7, -0.2]], [868, [0.8, 0.3]], [889, [0.7, 0.3]], [912, [-0.8, -0.2]], [932, [0.8, 0]], [952, [0, 0]], [976, [-0.8, 0]], [996, [0.8, 0.2]],
  [1034, [-0.6, 0]], [1085, [-0.8, 0]], [1104, [0.1, 0]], [1164, [0.7, -0.6]], [1200, [0, 0]], [1224, [0.8, -0.3]], [1246, [0, 0]], [1261, [0.5, 0.8]], [1280, [0, 0]], [1295, [0, 0.6]], [1322, [0.8, 0]], [1344, [0, 0]],
  [1418, [-0.8, 0]], [1440, [0.8, 0]], [1473, [0.8, 0]], [1500, [0, 0]], [1520, [0.8, 0.1]], [1543, [0.8, 0]], [1572, [-0.6, 0.3]], [1600, [0.9, 0]], [1634, [0.2, 0]], [1690, [0, 0]], [1706, [-0.8, -0.2]], [1726, [0.3, 0]],
  [1744, [0.7, -0.3]], [1772, [0, 0.5]], [1792, [0.8, -0.3]], [1808, [-0.8, 0]], [1828, [0.8, 0]], [1850, [0, -0.2]], [1870, [-0.8, 0.3]], [1900, [0.8, 0.3]], [1928, [0, 0.6]], [1946, [0, 0]], [1955, [0.8, 0]], [1980, [0.6, 0.5]], [1998, [0, 0]], [2012, [0.8, -0.2]], [2044, [0, 0]],
  [2065, [-0.6, 0]], [2100, [0.6, 0]], [2140, [-0.7, 0.2]], [2171, [-0.8, 0.5]], [2192, [0.8, 0.5]], [2216, [0, 0.6]], [2236, [0.8, 0]], [2276, [0.4, 0.5]], [2306, [0, 0]], [2331, [0, 0.8]], [2348, [0, 0]], [2378, [0.4, 0]], [2410, [-0.5, 0]], [2443, [-0.8, -0.2]], [2464, [0, 0]],
  [2482, [0.7, 0]], [2516, [-0.6, -0.4]], [2546, [0.8, 0]], [2590, [0.7, 0]], [2620, [0, 0]], [2652, [-0.7, 0]], [2680, [0.5, -1]], [2706, [0, 0]], [2736, [0.6, 0]]];
const step = <T,>(K: [number, T][], f: number) => { let v = K[0][1]; for (const [a, x] of K) if (f >= a) v = x; return v; };
const A = act(N, (f) => step(LOOKS, f), BLINKS);
export const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
export const actedAt = (f: number) => A[clamp(f, 0, N - 1)];

export type HoldItem = "wrench" | "rag" | "cash" | "hat" | "mug" | "fork" | "pen" | "coco" | "wheel" | "wire" | "award" | "purse" | "bag";
export type MaxO = {
  mode?: "stand" | "walk" | "sit" | "rock"; L: P2; R: P2; lp?: Pose; rp?: Pose; ld?: number; rd?: number;
  hl?: HoldItem; hr?: HoldItem; both?: HoldItem; phase?: number; cap?: boolean; steer?: number; old?: boolean; lean?: number; hop?: number; cold?: number; noLegs?: boolean; k?: number; stab?: boolean;
};
/** the driver's cap: wide crown, yellow badge, shiny peak. turn = the head's turn, up = how far it has jumped */
export const capD = (p: Pen, turn: number, up = 0, tilt = 0) => { const g = p.g, dx = turn * 20; g.save(); g.translate(300 + dx, 246 - up); g.rotate(tilt); g.translate(-300, -246);
  p.poly([...bow([184, 240], [150, 176], [196, 150]), ...bow([196, 150], [300, 112], [404, 150]), ...bow([404, 150], [450, 176], [416, 240])], BROWN, 15);
  p.poly([...bow([190, 236], [178, 190], [214, 166]), ...bow([214, 166], [250, 150], [270, 150]), ...bow([262, 196], [240, 214], [238, 236])], BROWN2, 0);
  p.poly([...bow([184, 212], [300, 188], [416, 212]), ...bow([418, 246], [300, 222], [182, 246])], BROWN2, 9); p.stroke(bow([190, 238], [300, 214], [410, 238]), 6, "#ffc81a");
  p.poly([...bow([196, 238], [300, 216], [404, 238]), ...bow([398, 262], [300, 272], [202, 262])], INKH, 9); p.stroke(bow([232, 252], [290, 242], [346, 246]), 6, "#7a86b8");
  p.poly([[300 + dx * 0.5 - 19, 170], [300 + dx * 0.5 + 19, 170], [300 + dx * 0.5 + 15, 200], [300 + dx * 0.5, 211], [300 + dx * 0.5 - 15, 200]], "#ffc81a", 9); g.restore(); };
/** how far the cap has jumped off the head at frame f: a hop when he gets scared, a little lag at every change of face */
export const capUp = (f: number) => { const { e, age, first } = exprAt(f); if (first) return 0; const u = clamp(age / 12), h = e === "scared" ? 46 : 12; return h * Math.sin(u * Math.PI) * (1 - 0.3 * u); };
const sleeve = (p: Pen, sh: P2, ha: P2, lit: string, sd: number) => { const out = Math.sign(sh[0] - 300) || -sd, ea = elbow(sh, ha, 215, 1), eb = elbow(sh, ha, 215, -1), sc = (e: P2) => e[1] + out * e[0] * 0.8, el = sc(ea) > sc(eb) ? ea : eb, pts = bent(sh, el, ha); p.stroke(pts, 66, INKH); p.stroke(pts, 40, lit); const q = pts[pts.length - 3]; return Math.atan2(ha[1] - q[1], ha[0] - q[0]); };

/** things in one hand: drawn before the fingers close over them */
const item = (p: Pen, it: HoldItem, [x, y]: P2, sd: number, f: number, down = false) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(sd, down ? -1 : 1);
  if (it === "wrench") { g.rotate(0.35); p.stroke([[0, 34], [0, -96]], 36, INKH); p.stroke([[0, 34], [0, -96]], 20, "#a89fc0"); p.poly([[-34, -100], [-30, -150], [-12, -156], [-12, -124], [12, -124], [12, -156], [30, -150], [34, -100], [14, -82], [-14, -82]], "#c8c0da", 10); }
  if (it === "rag") { const s = 8 * Math.sin(f * 0.4); p.poly([[-30, -26], [36, -22], [52 + s, 40], [22 + s, 78], [-6 + s, 56], [-40 + s, 82], [-48, 20]], "#d9352c", 11); p.stroke([[-8, 0], [-14 + s, 56]], 5); }
  if (it === "cash") { for (let i = 0; i < 3; i++) { g.save(); g.rotate(-0.3 + i * 0.24); p.poly([[-24, 20], [24, 20], [24, -92], [-24, -92]], "#5f9e52", 9); p.ell(0, -48, 12, 16, "#fff3de", 5); g.restore(); } }
  if (it === "fork") { p.stroke([[0, 40], [0, -60]], 25, INKH); p.stroke([[0, 40], [0, -60]], 10, "#c8c0da"); for (const x of [-15, 0, 15]) { p.stroke([[x, -58], [x, -104]], 17, INKH); } p.stroke([[-15, -62], [15, -62]], 20, INKH); for (const x of [-15, 0, 15]) p.stroke([[x, -62], [x, -102]], 7, "#c8c0da"); p.stroke([[-15, -62], [15, -62]], 8, "#c8c0da"); p.ell(4, -106, 34, 24, "#d9a441", 11); p.ell(0, -112, 14, 6, "#ffc81a", 0); }
  if (it === "pen") { g.rotate(0.5); p.poly([[-9, 40], [9, 40], [9, -60], [0, -84], [-9, -60]], "#d9352c", 10); }
  if (it === "coco") { p.ell(0, -44, 60, 56, "#a4532c", 14); p.ell(0, -62, 44, 26, "#fff3de", 9); p.stroke([[10, -58], [44, -138]], 20, INKH); p.stroke([[10, -58], [44, -138]], 9, "#d9352c"); }
  if (it === "purse") { p.poly([[-46, -10], [46, -10], [40, 58], [-40, 58]], "#a4532c", 12); p.poly([[-46, -10], [-34, -52], [34, -52], [46, -10]], "#6e3426", 11); }
  if (it === "bag") { p.stroke([[-30, -8], [-30, 20], [30, 20], [30, -8]], 13); p.poly([[-62, 22], [62, 22], [66, 118], [-66, 118]], "#a4532c", 13); p.stroke([[-62, 56], [62, 56]], 7); }
  if (it === "hat") { g.translate(-300, -176); capD(p, 0, 0, 0); }
  if (it === "mug") { p.poly([[-32, -62], [32, -62], [28, 22], [-28, 22]], "#d9352c", 12); p.ell(0, -62, 32, 9, "#6e3426", 7); for (let i = 0; i < 2; i++) { const u = ((f / 34 + i * 0.5) % 1 + 1) % 1; g.globalAlpha = 0.7 * Math.sin(u * Math.PI); p.stroke([[-10 + i * 18 + 6 * Math.sin(u * 7), -82 - 50 * u], [-10 + i * 18 + 6 * Math.sin(u * 7 + 1.4), -102 - 50 * u]], 9, "#fff3de"); g.globalAlpha = 1; } }
  if (it === "wire") { const w = 5 * Math.sin(f * 0.5); p.stroke([[-4, 60], [w, -10], [-14 + w, -66]], 15, INKH); p.stroke([[-4, 60], [w, -10], [-14 + w, -66]], 6, "#d9352c"); p.stroke([[12, 56], [10 + w, -10], [22 + w, -58]], 15, INKH); p.stroke([[12, 56], [10 + w, -10], [22 + w, -58]], 6, "#2f86ea"); if (f % 9 < 3) p.poly([[-4 + w, -78], [10 + w, -112], [12 + w, -88], [30 + w, -96], [16 + w, -66]], "#ffc81a", 6); }
  g.restore();
};
/** the framed award, held in both hands over the body */
const sheet = (p: Pen, it: HoldItem, L: P2, R: P2, f: number) => { if (it !== "award") return; void f;
  const g = p.g, x0 = L[0] - 6, x1 = R[0] + 6, ym = (L[1] + R[1]) / 2, h = (x1 - x0) * 0.4; g.save(); g.translate((x0 + x1) / 2, ym); g.rotate(Math.atan2(R[1] - L[1], x1 - x0)); const w = (x1 - x0) / 2;
  p.poly([[-w, -h], [w, -h], [w, h], [-w, h]], "#ffc81a", 14); p.poly([[-w + 20, -h + 20], [w - 20, -h + 20], [w - 20, h - 20], [-w + 20, h - 20]], "#fff3de", 7); g.fillStyle = "#d9352c"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${Math.round(w * 0.36)}px sans-serif`; g.fillText("SAFE", 0, -h * 0.34, 2 * w - 60); g.fillStyle = INKH; g.fillText("DRIVER", 0, h * 0.18, 2 * w - 60); p.stroke([[-w * 0.5, h * 0.55], [w * 0.5, h * 0.55]], 6, "#a89fc0"); g.restore(); };
/** the big flat bus wheel: rim, spokes, column. Hands sit ON the rim: wheelHands(steer) */
export const WHL = { x: 300, y: 566, rx: 178, ry: 74 };
export const wheelHands = (s: number): [P2, P2] => { const a = 0.12 + s, P = (u: number): P2 => [WHL.x + WHL.rx * Math.cos(u), WHL.y + WHL.ry * Math.sin(u)]; return [P(Math.PI + a), P(-0.12 + s)]; };
export const wheelD = (p: Pen, s: number) => { const { x, y, rx, ry } = WHL, R: P2[] = Array.from({ length: 61 }, (_, i) => [x + rx * Math.cos(i * 0.10472), y + ry * Math.sin(i * 0.10472)] as P2);
  p.stroke([[x, y + 10], [x, y + 220]], 62, INKH); p.stroke([[x, y + 10], [x, y + 220]], 36, "#7a7098"); for (let i = 0; i < 3; i++) { const u = s + 0.5 + (i * Math.PI * 2) / 3, q: P2 = [x + rx * Math.cos(u), y + ry * Math.sin(u)]; p.stroke([[x, y], q], 30, INKH); p.stroke([[x, y], q], 12, "#c8c0da"); }
  p.stroke(R, 46, INKH); p.stroke(R, 22, "#fff3de"); p.ell(x, y, 42, 24, "#d9352c", 12); };

export const SOLE = 900, SITY = 728;
export const drawMax = (p: Pen, f: number, o: MaxO) => {
  const g = p.g, a = actedAt(f), { e, age, first } = exprAt(f), pop = first ? 0 : Math.exp(-age / 4.5) * Math.cos(age * 0.85), mode = o.mode ?? "stand", seated = mode === "sit" || mode === "rock";
  const keep = [MC.hair, MC.hair2]; if (o.old) { MC.hair = "#f4eefa"; MC.hair2 = "#c8c0da"; }
  const shiver = (o.cold ?? 0) * 3 * Math.sin(f * 2.6), shake = (e === "scared" ? 3 * Math.sin(f * 2.4) : e === "angry" ? 1.6 * Math.sin(f * 2.1) : 0) + shiver;
  const soon = EX.some(([s]) => s > 0 && f >= s - 3 && f < s) ? 1 : 0, breath = Math.sin(f / 12), sway = Math.sin(f / 23) + 0.4 * Math.sin(f / 9.5);
  const walk = mode === "walk" ? (o.phase ?? 0) * Math.PI * 2 : 0, bob = mode === "walk" ? -10 * Math.abs(Math.sin(walk)) : 0;
  const sq = 0.09 * soon + 0.07 * a.blink - 0.13 * pop + (e === "sad" ? 0.05 : 0), duck = (e === "suspicious" ? 9 : e === "angry" ? 10 : e === "sad" ? 22 : 0) * ease(age / 8);
  const lean = a.lean * 20 + sway * (seated ? 4 : 7) + (o.lean ?? 0), up = bob - (o.hop ?? 0), sh = (sd: number): P2 => [300 + sd * 56 + lean * 0.8, 458 + up + breath * 3 + shiver];
  // legs
  if (!o.noLegs) {
    if (seated) { const kn = 5 * Math.sin(f / 17), tap = Math.max(0, Math.sin(f * 0.42)) * 10; for (const sd of [-1, 1]) { const c = sd < 0 ? LEG2 : LEG, k: P2 = [300 + sd * 112, 622 + sd * kn], leg: P2[] = [[300 + sd * 42, 640], k, [300 + sd * 96, 700]]; p.stroke(leg, 74, INKH); p.stroke(leg, 48, c); }
      for (const sd of [-1, 1]) { const x = 300 + sd * 96, t2 = sd > 0 ? tap : 0, S: P2[] = [[x - 26, 688], [x + 26, 688], [x + sd * 52, 706 - t2], [x + sd * 54, 728 - t2], [x - sd * 30, 728]]; p.poly(S, MC.red, 13); p.stroke([[x - sd * 26, 719], [x + sd * 48, 719 - t2]], 7, MC.cream); } }
    else for (const sd of [-1, 1]) { const ph = walk + (sd > 0 ? Math.PI : 0), lift = mode === "walk" ? Math.max(0, Math.sin(ph)) * 40 : (o.hop ?? 0) * 0.8, fx = 300 + sd * 34 + (mode === "walk" ? Math.cos(ph) * 10 : 0), hip: P2 = [300 + sd * 32 + lean * 0.5, 636 + up], ft: P2 = [fx, 856 - lift], kn: P2 = [(hip[0] + ft[0]) / 2 + sd * (4 + lift * 0.4) - (sd > 0 ? sway * 3 : 0), (hip[1] + ft[1]) / 2]; const c = sd < 0 ? LEG2 : LEG; p.stroke([hip, kn, ft], 70, INKH); p.stroke([hip, kn, ft], 44, c);
      const y = ft[1], S: P2[] = [[fx - 26, y - 14], [fx + 26, y - 14], [fx + sd * 46, y + 18], [fx + sd * 48, y + 44], [fx - sd * 30, y + 44]]; p.poly(S, MC.red, 13); p.stroke([[fx - sd * 26, y + 34], [fx + sd * 42, y + 34]], 7, MC.cream); }
  }
  // body: the bus company jacket, cream shirt, red tie, yellow buttons, a badge
  g.save(); g.translate(300, 676 + up); g.transform(1 + sq * 0.3 + breath * 0.008, 0, -lean / 250, 1 - sq * 0.25 + breath * 0.012, 0, 0); g.translate(-300, -676);
  const T: P2[] = [...bow([250, 410], [222, 420], [222, 480]), ...bow([220, 590], [214, 672], [300, 678]), ...bow([386, 672], [380, 590], [378, 480]), ...bow([378, 420], [350, 410], [350, 408])];
  p.poly(T, BROWN, 0); p.clip(T, () => { p.poly([[180, 380], [250, 380], [240, 520], [246, 700], [180, 700]], BROWN2, 0); p.poly([[272, 396], [328, 396], [302, 520]], MC.cream, 5); p.poly([[292, 420], [308, 420], [312, 480], [301, 506], [290, 480]], MC.red, 5); p.stroke([[302, 514], [303, 690]], 5); for (const y of [540, 586, 632]) p.ell(316, y, 8, 8, "#ffc81a", 5); p.stroke([[334, 556], [366, 552]], 5); p.ell(350, 512, 13, 15, "#ffc81a", 6);  });
  p.poly(T, null, 15); for (const s of [-1, 1]) p.poly([[300 + s * 26, 404], [300 + s * 62, 416], [300 + s * 50, 470], [300 + s * 6, 520]], s > 0 ? BROWN : BROWN2, 9);
  g.restore();
  // head
  const t = clamp(a.head[0], -1.15, 1.15), hx = lean + t * 4 + shake, hy = up + duck + breath * 3.4 + a.head[1] * 9 + 14 * soon + 30 * sq;
  p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 66, INKH); p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 40, MC.skin2);
  const head = () => { g.save(); g.translate(300 + hx, 402 + hy); g.rotate(t * 0.13 + (e === "sad" ? 0.09 : 0) + shake * 0.006 + sway * 0.012); g.scale(1 + sq, 1 - sq); g.translate(-300, -402);
    const hair = o.cap !== false ? 13 : (e === "scared" ? -46 : e === "sad" ? 20 : e === "angry" ? -10 : 0) * ease(age / 5) + 5 * Math.sin(f / 7); paintHead(PenAny(p), a, { e, age, first, hair, cross: 0 }); if (o.cap !== false) capD(p, t, capUp(f), -0.05 * t + 0.03 * Math.sin(f / 9));
    if (o.old) { p.stroke([[262, 262], [280, 256]], 4); p.stroke([[322, 256], [340, 262]], 4); }
    g.restore(); };
  head();
  if ((o.cold ?? 0) > 0.5) for (let i = 0; i < 3; i++) { const u = ((f / 26 + i / 3) % 1 + 1) % 1; g.globalAlpha = 0.75 * Math.sin(u * Math.PI); p.ell(300 + hx + 40 + 70 * u, 372 + hy - 30 * u, 14 + 24 * u, 11 + 18 * u, "#ffffff", 0); g.globalAlpha = 1; }
  // arms: the hands drift a little, so nothing is ever frozen
  const dr = (h: P2, s: number): P2 => [h[0] + 3 * Math.sin(f / 11 + s) + shiver, h[1] + up * 0.6 + 4 * Math.sin(f / 14 + s * 2) + breath * 2], L = dr(o.L, 0), R = dr(o.R, 2);
  if (o.both === "wheel") wheelD(p, o.steer ?? 0); else if (o.both) { for (const [h, sd] of [[L, -1], [R, 1]] as const) sleeve(p, sh(sd), [h[0] + sd * 16, h[1] + 4], sd < 0 ? BROWN2 : BROWN, -sd); sheet(p, o.both, L, R, f); }
  for (const [h, sd, pose, dir, it, lit] of [[L, -1, o.lp ?? "fist", o.ld, o.hl, BROWN2], [R, 1, o.rp ?? "fist", o.rd, o.hr, BROWN]] as const) {
    if (it || o.both) { // the palm comes from his side, the fingers close over the thing
      const pa: P2 = [h[0] - sd * -16, h[1] + 4];
      if (o.both !== "award") sleeve(p, sh(sd), pa, lit, -sd); p.stroke([[pa[0] + sd * 8, pa[1] - 18], [pa[0] + sd * 8, pa[1] + 20]], 30, INKH); p.stroke([[pa[0] + sd * 8, pa[1] - 16], [pa[0] + sd * 8, pa[1] + 18]], 13, FLEECE);
      if (it) item(p, it, h, sd, f, o.stab); wrap(p, h[0], h[1], sd, 1, MC.skin);
    } else { const d = sleeve(p, sh(sd), h, lit, -sd); hand(p, h, dir ?? (pose === "open" ? (h[1] < 470 ? -1.57 + sd * 0.25 : d) : d), 1, pose, MC.skin, pose === "fist" ? sd : -sd, FLEECE); }
  }
  [MC.hair, MC.hair2] = keep;
};
/** for vehicle windows: the head and a SHORT NECK and nothing else (no jacket, no chest, no arms), 600 x 560. The bus's own window cuts it off */
export const drawHead = (p: Pen, f: number, o: { cap?: boolean; old?: boolean; tilt?: number } = {}) => { const g = p.g, a = actedAt(f), { e, age, first } = exprAt(f), t = clamp(a.head[0], -1, 1), keep = [MC.hair, MC.hair2]; if (o.old) { MC.hair = "#f4eefa"; MC.hair2 = "#c8c0da"; }
  g.save(); g.translate(0, -60 + 4 * Math.sin(f / 6)); g.translate(300, 480); g.rotate((o.tilt ?? 0) + t * 0.08 + 0.02 * Math.sin(f / 15)); g.translate(-300, -480); p.stroke([[300, 390], [300, 640]], 96, INKH); p.stroke([[300, 390], [300, 640]], 68, MC.skin2);
  paintHead(PenAny(p), a, { e, age, first, hair: o.cap === false ? 10 * Math.sin(f * 0.8) : 13 }); if (o.cap !== false) capD(p, t, capUp(f), -0.05 * t + 0.03 * Math.sin(f / 7)); g.restore(); [MC.hair, MC.hair2] = keep; };
/** a hand-to-hand key list for a shot: [frame, left, right], each reached with a small overshoot in 8 frames */
export const hk = (f: number, K: [number, P2, P2, number?][]): [P2, P2] => { let k = 0; while (k < K.length - 1 && f >= K[k + 1][0]) k++; const a = K[k], b = K[Math.max(0, k - 1)], t = back((f - a[0]) / (a[3] ?? 9)), m = (u: P2, v: P2): P2 => [mix(u[0], v[0], t), mix(u[1], v[1], t)]; return [m(b[1], a[1]), m(b[2], a[2])]; };
