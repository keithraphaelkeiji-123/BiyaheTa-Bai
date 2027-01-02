// Max as the pilot (a stand-in for Douglas Corrigan, who looked nothing like him). All original.
// Same face pieces and acting engine as always (max.ts, max_act.ts): eyes first, head 7 frames later, body last, a blink every 3 to 4 s.
// New here: he never stands still. Breathing, weight going from foot to foot, small hand drift, coat and hair lagging behind; every arm is two
// straight pieces with one elbow (arms.ts), and whatever he holds is drawn in his hand.
import { bent } from "../../arms";
import { Pen } from "./toon";
import { MC, MaxExpr } from "../../max";
import { act, clamp, ease, back, mix, paintHead } from "../../max_act";
import { bow, elbow, hand, wrap, P2, Pose, INKH } from "./hands";
const PenAny = (p: Pen) => p as unknown as Parameters<typeof paintHead>[0];
export const N = 2670;
const BROWN = "#a4532c", BROWN2 = "#74361f", FLEECE = "#fff3de";
const BLINKS = [40, 142, 240, 330, 428, 520, 618, 715, 800, 905, 1000, 1098, 1200, 1296, 1385, 1486, 1580, 1690, 1790, 1885, 1975, 2070, 2170, 2262, 2350, 2448, 2545, 2640];
const EX: [number, MaxExpr][] = [[0, "happy"], [84, "happy"], [186, "scared"], [212, "happy"], [226, "neutral"], [247, "neutral"], [296, "happy"], [330, "neutral"], [343, "happy"], [408, "neutral"], [450, "happy"], [493, "happy"], [548, "scared"], [566, "neutral"], [580, "angry"], [612, "happy"], [628, "neutral"], [682, "happy"], [786, "scared"], [817, "angry"], [861, "happy"], [890, "sad"], [928, "angry"], [944, "suspicious"], [972, "happy"], [1014, "happy"], [1227, "happy"], [1262, "neutral"], [1290, "happy"], [1310, "neutral"], [1330, "sad"], [1348, "scared"], [1391, "neutral"], [1424, "scared"], [1514, "angry"], [1558, "angry"], [1695, "suspicious"], [1712, "scared"], [1732, "happy"], [1832, "scared"], [1862, "happy"], [1912, "neutral"], [1934, "suspicious"], [1952, "happy"], [1982, "suspicious"], [2016, "happy"], [2036, "neutral"], [2078, "scared"], [2108, "sad"], [2167, "happy"], [2247, "happy"], [2421, "neutral"], [2466, "suspicious"], [2496, "happy"], [2526, "neutral"], [2556, "scared"], [2578, "happy"]];
const LOOKS: [number, P2][] = [[0, [0, 0]], [30, [0.6, 0.2]], [186, [-0.2, 0]], [200, [0.8, -0.2]], [216, [0, 0]], [232, [-0.8, 0]],
  [247, [-0.7, 0.4]], [280, [0.1, 0]], [300, [0.2, -0.1]], [318, [-0.8, 0.3]], [343, [0.8, -0.3]], [372, [0, 0]], [390, [0.7, -0.1]],
  [408, [-0.7, -0.2]], [440, [0.6, -0.4]], [462, [0, 0]], [478, [0.7, -0.3]], [493, [0.8, 0]], [520, [0, 0]], [540, [-0.9, 0.2]], [564, [0, 0]], [580, [0.9, 0.1]], [610, [0, 0]],
  [628, [0.8, 0]], [664, [0.6, 0.3]], [690, [0.9, -0.1]], [720, [0, 0]], [786, [0.9, 0.3]], [817, [-0.7, 0.5]], [842, [0.4, 0]], [861, [0.9, 0]], [892, [0.5, 0.7]], [912, [0, 0.4]],
  [928, [0, 0]], [946, [0.9, 0]], [960, [-0.9, 0]], [974, [0, 0]], [992, [0.5, 0.4]], [1014, [0, 0]], [1227, [0.3, 0.2]], [1244, [-0.6, 0.3]], [1262, [0.7, 0.3]], [1282, [-0.9, 0]], [1296, [0, 0.1]],
  [1310, [0.6, 0.6]], [1330, [0, 0]], [1348, [0, 0.6]], [1391, [0.5, -0.1]], [1406, [-0.4, 0]], [1420, [0, 1]], [1446, [0, 1]], [1514, [-0.7, -0.1]], [1534, [0.6, -0.4]], [1558, [-0.3, 0.9]], [1695, [0.9, 0]], [1714, [1, -0.1]], [1734, [0, 0]],
  [1832, [0, 0.9]], [1862, [0, 0]], [1884, [-0.8, 0]], [1902, [0.8, 0]], [1916, [0, 0]], [1928, [0.9, 0]], [1942, [-0.9, 0]], [1952, [-0.8, -0.9]], [1968, [0, 0]], [2016, [0, 0]], [2078, [-0.9, 0.2]], [2104, [-0.5, 0.4]], [2130, [0, 0.3]],
  [2167, [-0.8, 0]], [2198, [0, 0]], [2220, [0.8, -0.1]], [2247, [-0.7, 0.2]], [2266, [0.8, 0]], [2286, [0, -0.2]], [2304, [-0.8, 0]], [2421, [0.9, 0]], [2450, [0, 0.1]], [2470, [0.9, 0]], [2492, [0, 0]], [2526, [0, 0.9]], [2546, [0.8, -0.1]], [2560, [-0.8, 0]], [2578, [0, 0]]];
const step = <T,>(K: [number, T][], f: number) => { let v = K[0][1]; for (const [a, x] of K) if (f >= a) v = x; return v; };
const A = act(N, (f) => step(LOOKS, f), BLINKS);
export const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
export const actedAt = (f: number) => A[clamp(f, 0, N - 1)];

export type HoldItem = "wrench" | "rag" | "stick" | "choc" | "driver" | "compass" | "licence" | "map" | "cash" | "hat" | "mug" | "plan" | "wire" | "crumbs" | "fig";
export type MaxO = {
  mode?: "stand" | "walk" | "sit" | "rock"; L: P2; R: P2; lp?: Pose; rp?: Pose; ld?: number; rd?: number;
  hl?: HoldItem; hr?: HoldItem; both?: HoldItem; phase?: number; goggles?: boolean | "on"; old?: boolean; lean?: number; hop?: number; cold?: number; noLegs?: boolean; k?: number; stab?: boolean;
};
const goggles = (p: Pen, on: boolean, turn: number) => { const y = on ? 312 : 214, dx = turn * 16; p.stroke([[190, y + 10], [300 + dx, y - 6], [410, y + 10]], 24, INKH); p.stroke([[190, y + 10], [300 + dx, y - 6], [410, y + 10]], 11, BROWN2); for (const s of [-1, 1]) { const x = 300 + dx + s * 39; p.ell(x, y, 37, on ? 39 : 31, "#c98a1c", 10); p.ell(x, y, 25, on ? 27 : 20, on ? "rgba(169,208,250,.45)" : "#a9d0fa", 5); p.stroke([[x - 13, y + 5], [x + 3, y - 12]], 7, "#ffffff"); } };
const sleeve = (p: Pen, sh: P2, ha: P2, lit: string, sd: number) => { const out = Math.sign(sh[0] - 300) || -sd, ea = elbow(sh, ha, 215, 1), eb = elbow(sh, ha, 215, -1), sc = (e: P2) => e[1] + out * e[0] * 0.8, el = sc(ea) > sc(eb) ? ea : eb, pts = bent(sh, el, ha); p.stroke(pts, 66, INKH); p.stroke(pts, 40, lit); const q = pts[pts.length - 3]; return Math.atan2(ha[1] - q[1], ha[0] - q[0]); };

/** things in one hand: drawn before the fingers close over them */
const item = (p: Pen, it: HoldItem, [x, y]: P2, sd: number, f: number, down = false) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(sd, down ? -1 : 1);
  if (it === "wrench") { g.rotate(0.35); p.stroke([[0, 34], [0, -96]], 36, INKH); p.stroke([[0, 34], [0, -96]], 20, "#a89fc0"); p.poly([[-34, -100], [-30, -150], [-12, -156], [-12, -124], [12, -124], [12, -156], [30, -150], [34, -100], [14, -82], [-14, -82]], "#c8c0da", 10); }
  if (it === "driver") { g.rotate(-0.12); p.poly([[-9, -30], [9, -30], [7, -152], [-7, -152]], "#c8c0da", 9); p.poly([[-14, -150], [14, -150], [9, -172], [-9, -172]], "#c8c0da", 9); p.poly([[-20, 44], [20, 44], [22, -30], [-22, -30]], "#d9352c", 11); p.stroke([[-7, 34], [-7, -20]], 5); p.stroke([[7, 34], [7, -20]], 5); }
  if (it === "choc") { p.poly([[-34, -96], [-18, -84], [-4, -98], [14, -84], [34, -92], [34, 44], [-34, 44]], "#6e3426", 11); p.stroke([[-30, -54], [30, -54]], 5); p.stroke([[0, -84], [0, -14]], 5); p.poly([[-40, -12], [40, -12], [40, 50], [-40, 50]], "#d9352c", 11); p.stroke([[-40, -2], [40, -2]], 6, "#ffc81a"); }
  if (it === "fig") { p.poly([[-70, -112], [70, -126], [78, 26], [-62, 40]], "#ffc81a", 12); g.rotate(-0.1); g.fillStyle = INKH; g.font = "bold 40px sans-serif"; g.textAlign = "center"; g.save(); g.scale(sd, 1); g.fillText("FIG", 0, -80); g.fillText("BARS", 0, -44); g.restore(); }
  if (it === "rag") { const s = 8 * Math.sin(f * 0.4); p.poly([[-30, -26], [36, -22], [52 + s, 40], [22 + s, 78], [-6 + s, 56], [-40 + s, 82], [-48, 20]], "#d9352c", 11); p.stroke([[-8, 0], [-14 + s, 56]], 5); }
  if (it === "cash") { for (let i = 0; i < 3; i++) { g.save(); g.rotate(-0.3 + i * 0.24); p.poly([[-24, 20], [24, 20], [24, -92], [-24, -92]], "#5f9e52", 9); p.ell(0, -48, 12, 16, "#fff3de", 5); g.restore(); } }
  if (it === "licence") { g.rotate(-0.08); p.poly([[-58, -96], [58, -96], [58, 14], [-58, 14]], "#fff3de", 11); p.ell(-26, -58, 18, 20, "#f2b27a", 6); for (const v of [-70, -52, -34]) p.stroke([[8, v], [44, v]], 6, "#2b3a78"); p.stroke([[-44, -14], [44, -14]], 7, "#d9352c"); }
  if (it === "compass") { p.ell(0, -44, 62, 62, "#c98a1c", 13); p.ell(0, -44, 46, 46, "#fff3de", 7); const a = f * 0.55 + Math.sin(f * 0.21) * 2; const c = Math.cos(a) * 36, s = Math.sin(a) * 36; p.poly([[c, -44 + s], [-s * 0.22, -44 + c * 0.22], [s * 0.22, -44 - c * 0.22]], "#d9352c", 5); p.poly([[-c, -44 - s], [-s * 0.22, -44 + c * 0.22], [s * 0.22, -44 - c * 0.22]], "#2b3a78", 5); }
  if (it === "hat") { p.ell(0, 14, 96, 22, BROWN2, 12); p.poly([[-58, 10], [-50, -52], [-10, -40], [46, -56], [58, 10]], BROWN, 12); p.stroke([[-56, 0], [56, 0]], 13, "#2b3a78"); }
  if (it === "mug") { p.poly([[-32, -62], [32, -62], [28, 22], [-28, 22]], "#d9352c", 12); p.ell(0, -62, 32, 9, "#6e3426", 7); for (let i = 0; i < 2; i++) { const u = ((f / 34 + i * 0.5) % 1 + 1) % 1; g.globalAlpha = 0.7 * Math.sin(u * Math.PI); p.stroke([[-10 + i * 18 + 6 * Math.sin(u * 7), -82 - 50 * u], [-10 + i * 18 + 6 * Math.sin(u * 7 + 1.4), -102 - 50 * u]], 9, "#fff3de"); g.globalAlpha = 1; } }
  if (it === "wire") { const w = 5 * Math.sin(f * 0.5); p.stroke([[-4, 60], [w, -10], [-14 + w, -66]], 15, INKH); p.stroke([[-4, 60], [w, -10], [-14 + w, -66]], 6, "#d9352c"); p.stroke([[12, 56], [10 + w, -10], [22 + w, -58]], 15, INKH); p.stroke([[12, 56], [10 + w, -10], [22 + w, -58]], 6, "#2f86ea"); if (f % 9 < 3) p.poly([[-4 + w, -78], [10 + w, -112], [12 + w, -88], [30 + w, -96], [16 + w, -66]], "#ffc81a", 6); }
  g.restore();
};
/** sheets held between both hands, drawn over the body */
const sheet = (p: Pen, it: HoldItem, L: P2, R: P2, f: number) => {
  const g = p.g, fl = 4 * Math.sin(f * 0.32), x0 = L[0] - 8, x1 = R[0] + 8, y0 = L[1] - 96, y1 = L[1] + 86, y2 = R[1] - 96, y3 = R[1] + 86, m = (x0 + x1) / 2;
  const P: P2[] = [[x0, y0], [m, (y0 + y2) / 2 + 10], [x1, y2], [x1 + fl, y3], [m + fl, (y1 + y3) / 2 + 12], [x0 - fl, y1]]; p.poly(P, "#fff3de", 13);
  if (it === "map") p.clip(P, () => { p.poly([[x0 + 20, y0 + 40], [m - 6, y0 + 26], [m + 16, y0 + 96], [m - 36, y0 + 156], [x0 + 26, y0 + 130]], "#5f9e52", 6); p.poly([[x1 - 54, y2 + 44], [x1 - 22, y2 + 34], [x1 - 20, y2 + 78], [x1 - 50, y2 + 84]], "#5f9e52", 6); p.stroke([[m - 4, y0 + 74], [m + 34, y0 + 48], [x1 - 40, y2 + 60]], 8, "#d9352c"); });
  if (it === "plan") { g.fillStyle = INKH; g.textAlign = "center"; g.font = "bold 30px sans-serif"; g.fillText("CALIFORNIA", m, y0 + 62, x1 - x0 - 40); p.stroke([[m + 50, y0 + 100], [m - 54, y0 + 100]], 12, "#d9352c"); p.poly([[m - 50, y0 + 76], [m - 84, y0 + 100], [m - 50, y0 + 124]], "#d9352c", 0); }
};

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
    if (seated) { const kn = 5 * Math.sin(f / 17), tap = Math.max(0, Math.sin(f * 0.42)) * 10; for (const sd of [-1, 1]) { const c = sd < 0 ? "#1b2754" : "#2b3a78", k: P2 = [300 + sd * 112, 622 + sd * kn], leg: P2[] = [[300 + sd * 42, 640], k, [300 + sd * 96, 700]]; p.stroke(leg, 74, INKH); p.stroke(leg, 48, c); }
      for (const sd of [-1, 1]) { const x = 300 + sd * 96, t2 = sd > 0 ? tap : 0, S: P2[] = [[x - 26, 688], [x + 26, 688], [x + sd * 52, 706 - t2], [x + sd * 54, 728 - t2], [x - sd * 30, 728]]; p.poly(S, MC.red, 13); p.stroke([[x - sd * 26, 719], [x + sd * 48, 719 - t2]], 7, MC.cream); } }
    else for (const sd of [-1, 1]) { const ph = walk + (sd > 0 ? Math.PI : 0), lift = mode === "walk" ? Math.max(0, Math.sin(ph)) * 40 : (o.hop ?? 0) * 0.8, fx = 300 + sd * 34 + (mode === "walk" ? Math.cos(ph) * 10 : 0), hip: P2 = [300 + sd * 32 + lean * 0.5, 636 + up], ft: P2 = [fx, 856 - lift], kn: P2 = [(hip[0] + ft[0]) / 2 + sd * (4 + lift * 0.4) - (sd > 0 ? sway * 3 : 0), (hip[1] + ft[1]) / 2]; const c = sd < 0 ? "#1b2754" : "#2b3a78"; p.stroke([hip, kn, ft], 70, INKH); p.stroke([hip, kn, ft], 44, c);
      const y = ft[1], S: P2[] = [[fx - 26, y - 14], [fx + 26, y - 14], [fx + sd * 46, y + 18], [fx + sd * 48, y + 44], [fx - sd * 30, y + 44]]; p.poly(S, MC.red, 13); p.stroke([[fx - sd * 26, y + 34], [fx + sd * 42, y + 34]], 7, MC.cream); }
  }
  // body: brown leather flying jacket, fleece collar, cream shirt, red tie, a zip
  g.save(); g.translate(300, 676 + up); g.transform(1 + sq * 0.3 + breath * 0.008, 0, -lean / 250, 1 - sq * 0.25 + breath * 0.012, 0, 0); g.translate(-300, -676);
  const T: P2[] = [...bow([250, 410], [222, 420], [222, 480]), ...bow([220, 590], [214, 672], [300, 678]), ...bow([386, 672], [380, 590], [378, 480]), ...bow([378, 420], [350, 410], [350, 408])];
  p.poly(T, BROWN, 0); p.clip(T, () => { p.poly([[180, 380], [250, 380], [240, 520], [246, 700], [180, 700]], BROWN2, 0); p.poly([[272, 396], [328, 396], [302, 520]], MC.cream, 5); p.poly([[292, 420], [308, 420], [312, 480], [301, 506], [290, 480]], MC.red, 5); p.stroke([[302, 514], [303, 690]], 5); for (const s of [-1, 1]) p.stroke([[300 + s * 36, 600], [300 + s * 62, 590]], 5); p.poly([[200, 640], [400, 640], [400, 700], [200, 700]], BROWN2, 6); });
  p.poly(T, null, 15); for (const s of [-1, 1]) { p.stroke([[300 + s * 48, 412], [300 + s * 40, 448], [300 + s * 14, 480]], 42, INKH); p.stroke([[300 + s * 48, 412], [300 + s * 40, 448], [300 + s * 14, 480]], 20, FLEECE); }
  g.restore();
  // head
  const t = clamp(a.head[0], -1.15, 1.15), hx = lean + t * 4 + shake, hy = up + duck + breath * 3.4 + a.head[1] * 9 + 14 * soon + 30 * sq;
  p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 66, INKH); p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 40, MC.skin2);
  const head = () => { g.save(); g.translate(300 + hx, 402 + hy); g.rotate(t * 0.13 + (e === "sad" ? 0.09 : 0) + shake * 0.006 + sway * 0.012); g.scale(1 + sq, 1 - sq); g.translate(-300, -402);
    const hair = (e === "scared" ? -46 : e === "sad" ? 20 : e === "angry" ? -10 : 0) * ease(age / 5) + 5 * Math.sin(f / 7); paintHead(PenAny(p), a, { e, age, first, hair, cross: 0 }); if (o.goggles) goggles(p, o.goggles === "on", t);
    if (o.old) { p.stroke([[262, 262], [280, 256]], 4); p.stroke([[322, 256], [340, 262]], 4); }
    g.restore(); };
  head();
  if ((o.cold ?? 0) > 0.5) for (let i = 0; i < 3; i++) { const u = ((f / 26 + i / 3) % 1 + 1) % 1; g.globalAlpha = 0.75 * Math.sin(u * Math.PI); p.ell(300 + hx + 40 + 70 * u, 372 + hy - 30 * u, 14 + 24 * u, 11 + 18 * u, "#ffffff", 0); g.globalAlpha = 1; }
  // arms: the hands drift a little, so nothing is ever frozen
  const dr = (h: P2, s: number): P2 => [h[0] + 3 * Math.sin(f / 11 + s) + shiver, h[1] + up * 0.6 + 4 * Math.sin(f / 14 + s * 2) + breath * 2], L = dr(o.L, 0), R = dr(o.R, 2);
  if (o.both) sheet(p, o.both, L, R, f);
  for (const [h, sd, pose, dir, it, lit] of [[L, -1, o.lp ?? "fist", o.ld, o.hl, BROWN2], [R, 1, o.rp ?? "fist", o.rd, o.hr, BROWN]] as const) {
    if (it || o.both) { // the palm comes from his side, the fingers close over the thing
      const pa: P2 = [h[0] - sd * -16, h[1] + 4]; if (it === "stick") { const b: P2 = [300, 742]; p.stroke([b, h, [h[0] + (h[0] - b[0]) * 0.12, h[1] - 26]], 36, INKH); p.stroke([b, h], 18, "#a89fc0"); p.ell(h[0] + (h[0] - b[0]) * 0.12, h[1] - 30, 23, 23, MC.red, 11); }
      const d = sleeve(p, sh(sd), pa, lit, -sd); void d; p.stroke([[pa[0] + sd * 8, pa[1] - 18], [pa[0] + sd * 8, pa[1] + 20]], 30, INKH); p.stroke([[pa[0] + sd * 8, pa[1] - 16], [pa[0] + sd * 8, pa[1] + 18]], 13, FLEECE);
      if (it && it !== "stick") item(p, it, h, sd, f, o.stab); wrap(p, h[0], h[1], sd, 1, MC.skin);
    } else { const d = sleeve(p, sh(sd), h, lit, -sd); hand(p, h, dir ?? (pose === "open" ? (h[1] < 470 ? -1.57 + sd * 0.25 : d) : d), 1, pose, MC.skin, pose === "fist" ? sd : -sd, FLEECE); }
  }
  if (o.both === "crumbs") void 0;
  [MC.hair, MC.hair2] = keep;
};
/** only the head (and a waving hand), for the window of a plane in the distance: 600 x 520 */
export const drawHead = (p: Pen, f: number, gog: boolean | "on", waving: boolean, front = false) => { const g = p.g, a = actedAt(f), { e, age, first } = exprAt(f); g.save(); g.translate(0, -90 + 5 * Math.sin(f / 5));
  if (waving) { const w = 24 * Math.sin(f * 0.45), h: P2 = [500 + w, 220]; const pts = bent([380, 500], [500, 440], h); p.stroke(pts, 66, INKH); p.stroke(pts, 40, BROWN); hand(p, h, -1.4 + w * 0.012, 1, "open", MC.skin, -1, FLEECE); }
  const yb = front ? 452 : 600; p.stroke([[300, 390], [300, yb]], 210, INKH); p.stroke([[300, 420], [300, yb]], 180, BROWN); p.stroke([[236, 446], [300, 480], [364, 446]], 44, INKH); p.stroke([[236, 446], [300, 480], [364, 446]], 22, FLEECE);
  paintHead(PenAny(p), a, { e, age, first, hair: 14 * Math.sin(f * 0.8) }); if (gog) goggles(p, gog === "on", clamp(a.head[0], -1, 1));
  g.restore(); };
/** a hand-to-hand key list for a shot: [frame, left, right], each reached with a small overshoot in 8 frames */
export const hk = (f: number, K: [number, P2, P2, number?][]): [P2, P2] => { let k = 0; while (k < K.length - 1 && f >= K[k + 1][0]) k++; const a = K[k], b = K[Math.max(0, k - 1)], t = back((f - a[0]) / (a[3] ?? 9)), m = (u: P2, v: P2): P2 => [mix(u[0], v[0], t), mix(u[1], v[1], t)]; return [m(b[1], a[1]), m(b[2], a[2])]; };
