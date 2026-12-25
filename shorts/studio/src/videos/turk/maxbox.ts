// Max as the hidden chess master (a stand-in: the real operators were several hired masters). All original.
// Same face pieces and acting engine as always (max.ts, max_act.ts): eyes first, head 7 frames later, body last, a blink every 3 to 4 s.
// Drawn folded up on the sliding seat, pegboard on his knees; candle, match, lever and bellows are drawn in his hands so the grip is real.
import { Pen } from "./toon";
import { MC, MaxExpr } from "../../max";
import { act, clamp, ease, back, mix, paintHead } from "../../max_act";
import { bow, elbow, hand, wrap, P2, Pose, INKH } from "./hands";
const PenAny = (p: Pen) => p as unknown as Parameters<typeof paintHead>[0];
export const N = 2640;
export const SEATY = 728; // soles
/** blinks 3 to 4 s apart, moved onto a change of face where one is near */
const BLINKS = [60, 160, 255, 352, 455, 560, 660, 765, 870, 975, 1080, 1185, 1290, 1326, 1432, 1532, 1640, 1745, 1842, 1950, 2060, 2168, 2280, 2380, 2500];
const EX: [number, MaxExpr][] = [[0, "neutral"], [1412, "scared"], [1436, "happy"], [1464, "suspicious"], [1486, "happy"], [1506, "scared"], [1520, "sad"], [1555, "scared"], [1622, "suspicious"], [1653, "neutral"], [1701, "happy"], [1731, "neutral"], [1746, "suspicious"], [1772, "scared"], [1795, "angry"], [1836, "happy"], [2073, "suspicious"], [2106, "angry"], [2150, "happy"]];
const LOOKS: [number, P2][] = [[0, [0, 0]], [1412, [0, 0]], [1430, [-0.55, -0.1]], [1444, [0.1, 0]], [1464, [-0.9, 0]], [1478, [0.3, 0.1]], [1486, [0.75, -0.15]], [1502, [0, -1]], [1520, [-0.1, 0.5]], [1536, [-0.85, -0.2]], [1555, [-0.95, 0]], [1580, [0.7, 0]], [1604, [0, 0.1]], [1614, [0.95, 0]], [1624, [-0.8, 0]], [1640, [0.2, 0]], [1653, [0.5, 0.2]], [1682, [0.75, 0.1]], [1708, [0.7, -0.05]], [1720, [0, 0]], [1731, [0, -0.95]], [1744, [-0.45, -1]], [1760, [0.35, -1]], [1774, [-0.9, -0.9]], [1788, [0.1, -0.2]], [1795, [0.75, 0.2]], [1822, [0.2, -0.9]], [1840, [0.5, 0]], [2073, [-0.3, 0.3]], [2110, [0.5, 0.4]], [2150, [0, -0.8]]];
const step = <T,>(K: [number, T][], f: number) => { let v = K[0][1]; for (const [a, x] of K) if (f >= a) v = x; return v; };
const A = act(N, (f) => step(LOOKS, f), BLINKS);
const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
export const actedAt = (f: number) => A[clamp(f, 0, N - 1)];
/** both hands: left on screen, right on screen; frame, place, pose, frames it takes */
type H = { f: number; L: P2; lp: Pose; R: P2; rp: Pose; t: number };
const HANDS: H[] = [
  { f: 0, L: [206, 632], lp: "fist", R: [394, 632], rp: "fist", t: 1 },
  { f: 1413, L: [168, 372], lp: "open", R: [432, 372], rp: "open", t: 5 }, { f: 1438, L: [104, 330], lp: "open", R: [408, 610], rp: "fist", t: 8 }, // hands up, then a shy wave
  { f: 1464, L: [206, 632], lp: "fist", R: [474, 520], rp: "fist", t: 1 }, { f: 1484, L: [122, 398], lp: "fist", R: [474, 520], rp: "fist", t: 9 }, // shows the king
  { f: 1503, L: [96, 300], lp: "open", R: [500, 470], rp: "fist", t: 7 }, { f: 1520, L: [196, 616], lp: "fist", R: [474, 528], rp: "fist", t: 12 },
  { f: 1553, L: [190, 640], lp: "fist", R: [474, 520], rp: "fist", t: 6 }, { f: 1650, L: [206, 632], lp: "fist", R: [462, 540], rp: "fist", t: 1 },
  { f: 1676, L: [388, 442], lp: "fist", R: [462, 540], rp: "fist", t: 12 }, { f: 1706, L: [178, 600], lp: "open", R: [474, 500], rp: "fist", t: 10 },
  { f: 1731, L: [206, 622], lp: "fist", R: [478, 500], rp: "fist", t: 1 }, { f: 1750, L: [150, 386], lp: "point", R: [478, 500], rp: "fist", t: 8 }, { f: 1775, L: [196, 390], lp: "open", R: [488, 480], rp: "fist", t: 6 },
];
const hands = (f: number) => { let k = 0; while (k < HANDS.length - 1 && f >= HANDS[k + 1].f) k++; const a = HANDS[k], b = HANDS[Math.max(0, k - 1)], t = back((f - a.f) / a.t), m = (u: P2, v: P2): P2 => [mix(u[0], v[0], t), mix(u[1], v[1], t)]; return { L: m(b.L, a.L), R: m(b.R, a.R), lp: t > 0.4 ? a.lp : b.lp, rp: t > 0.4 ? a.rp : b.rp }; };
export type Mode = "sit" | "lever" | "bellows" | "bare";
/** 0 to 1: the lever pulled over */
export const leverAt = (f: number) => { const t = (f - 1795) / 30; return clamp(t < 0.35 ? 0 : t < 0.75 ? back((t - 0.35) / 0.4) : t < 1.15 ? 1 : 1 - ease((t - 1.15) / 0.35) * 0.9, -0.1, 1.15); };
export const squeezeAt = (f: number) => 0.5 + 0.5 * Math.sin(f * 0.27);
export const candleTop = (f: number): P2 => { const h = hands(f).R; return [h[0], h[1] - 78]; };
const flame = (p: Pen, x: number, y: number, f: number, k = 1) => { const s = 5 * Math.sin(f * 0.9); p.poly([[x + s, y - 44 * k], [x + 15 * k, y - 14 * k], [x + 10 * k, y + 6 * k], [x - 10 * k, y + 6 * k], [x - 15 * k, y - 14 * k]], "#ffc81a", 7); p.ell(x, y - 6 * k, 5.5 * k, 9 * k, "#ffffff", 0); };
const sleeve = (p: Pen, sh: P2, ha: P2, lit: string, sd: number) => { /* the elbow hangs down and outwards, never across his face */ const out = Math.sign(sh[0] - 300) || -sd, ea = elbow(sh, ha, 215, 1), eb = elbow(sh, ha, 215, -1), sc = (e: P2) => e[1] + out * e[0] * 0.8, el = sc(ea) > sc(eb) ? ea : eb, pts = bow(sh, [2 * el[0] - (sh[0] + ha[0]) / 2, 2 * el[1] - (sh[1] + ha[1]) / 2], ha); p.stroke(pts, 64, INKH); p.stroke(pts, 38, lit); const q = pts[pts.length - 3]; return Math.atan2(ha[1] - q[1], ha[0] - q[0]); };

export const drawBoxMax = (p: Pen, f: number, mode: Mode, lit = true) => {
  const g = p.g, a = actedAt(f), { e, age, first } = exprAt(f), pop = first ? 0 : Math.exp(-age / 4.5) * Math.cos(age * 0.85), shake = e === "scared" ? 3 * Math.sin(f * 2.4) : e === "angry" ? 2 * Math.sin(f * 2.1) : 0;
  const soon = EX.some(([s]) => s > 0 && f >= s - 3 && f < s) ? 1 : 0, breath = Math.sin(f / 13);
  // he tries to sit up straight, bumps his head on the board above and folds up again
  const up = f >= 1500 && f < 1530 ? (f < 1506 ? -46 * ease((f - 1500) / 6) : -46 * Math.exp(-(f - 1506) / 4)) : 0, bonk = f >= 1506 && f < 1530 ? Math.exp(-(f - 1506) / 3.5) * Math.cos((f - 1506) * 0.9) : 0;
  const sq = 0.09 * soon + 0.2 * bonk + 0.07 * a.blink - 0.13 * pop + (e === "sad" ? 0.05 : 0), duck = (e === "suspicious" ? 9 : e === "angry" ? 12 : e === "sad" ? 24 : 0) * ease(age / 8);
  const slide = f >= 1586 && f < 1604 ? 1 : f >= 1624 && f < 1641 ? -1 : 0, lean = a.lean * 22 - slide * 26, h = hands(f), sh = (sd: number): P2 => [300 + sd * 54 + lean * 0.8, 456 + up * 0.7 + breath * 2];
  // ---- body: navy tailcoat, cream waistcoat, red neckcloth ----
  g.save(); g.translate(300, 670); g.transform(1 + sq * 0.3, 0, -lean / 250, 1 - sq * 0.25 - up / 250, 0, 0); g.translate(-300, -670);
  const T: P2[] = [...bow([250, 410], [224, 420], [225, 480]), ...bow([223, 590], [214, 676], [300, 680]), ...bow([386, 676], [377, 590], [375, 480]), ...bow([376, 420], [350, 410], [350, 408])];
  p.poly(T, MC.navy, 0); p.clip(T, () => { p.poly([[180, 380], [252, 380], [240, 520], [244, 700], [180, 700]], MC.navy2, 0); p.poly([[262, 390], [338, 390], [332, 560], [346, 690], [254, 690], [268, 560]], MC.cream, 5); p.poly([[262, 390], [282, 390], [282, 690], [254, 690], [268, 560]], MC.cream2, 0); for (const y of [522, 566, 610]) p.dot(304, y, 6); p.stroke([[262, 396], [246, 452], [268, 470], [266, 560]], 5); p.stroke([[338, 396], [354, 452], [332, 470], [334, 560]], 5); for (const y of [520, 566]) for (const x of [244, 356]) p.ell(x, y, 8, 8, "#ffc81a", 4); });
  p.poly(T, null, 15); p.poly([[256, 412], [344, 412], [336, 446], [318, 440], [330, 496], [300, 482], [272, 498], [282, 440], [264, 446]], MC.red, 9); p.stroke([[286, 442], [316, 442]], 5);
  g.restore();
  // ---- knees up, shoes in ----
  const knee = 5 * Math.sin(f / 21);
  for (const sd of [-1, 1]) { const c = sd < 0 ? MC.pants2 : MC.pants, k: P2 = [300 + sd * 150, 604 + sd * knee], leg: P2[] = [[300 + sd * 44, 662], k, [300 + sd * 92, 694]]; p.stroke(leg, 70, INKH); p.stroke(leg, 44, c); }
  for (const sd of [-1, 1]) { const x = 300 + sd * 92, S: P2[] = [[x - 26, 684], [x + 26, 684], [x + sd * 52, 706], [x + sd * 54, 728], [x - sd * 30, 728]]; p.poly(S, MC.red, 13); p.stroke([[x - sd * 26, 719], [x + sd * 48, 719]], 7, MC.cream); }
  // ---- head ----
  const t = clamp(a.head[0], -1.15, 1.15), hx = lean + t * 4 + shake, hy = up + duck + breath * 2.5 + a.head[1] * 9 + 14 * soon + 30 * sq;
  p.stroke([[300 + lean * 0.8, 430 + up * 0.7], [300 + hx, 384 + hy]], 66, INKH); p.stroke([[300 + lean * 0.8, 430 + up * 0.7], [300 + hx, 384 + hy]], 40, MC.skin2);
  g.save(); g.translate(300 + hx, 402 + hy); g.rotate(t * 0.13 + (e === "sad" ? 0.09 : 0) + shake * 0.006 - slide * 0.12); g.scale(1 + sq, 1 - sq); g.translate(-300, -402);
  const hair = (e === "scared" ? -46 : e === "sad" ? 20 : e === "angry" ? -10 : 0) * ease(age / 5) - slide * 10; paintHead(PenAny(p), a, { e, age, first, hair, cross: bonk > 0.25 ? 12 : 0 }); g.restore();
  if (f >= 1506 && f < 1516) { const r = 60 + (f - 1506) * 9; for (let i = 0; i < 7; i++) { const q = -Math.PI * (0.05 + 0.9 * (i / 6)); p.stroke([[300 + Math.cos(q) * r, 160 + Math.sin(q) * r * 0.5], [300 + Math.cos(q) * (r + 34), 160 + Math.sin(q) * (r + 34) * 0.5]], 11, "#ffc81a"); } }
  // ---- the little board he plays on, on his knees ----
  if (mode === "sit") { const bx = lean * 0.3, B = (u: number, v: number): P2 => [300 + bx + (u - 4) * (30 + v * 4.6), 640 + v * 17]; p.poly([[162 + bx, 630], [438 + bx, 630], [478 + bx, 716], [122 + bx, 716]], "#a4532c", 13); for (let v = 0; v < 4; v++) for (let u = 0; u < 8; u++) if ((u + v) % 2) p.poly([B(u, v), B(u + 1, v), B(u + 1, v + 1), B(u, v + 1)], "#fff3de", 0); else p.poly([B(u, v), B(u + 1, v), B(u + 1, v + 1), B(u, v + 1)], "#6e3426", 0);
    for (const [u, v, c] of [[1.5, 0.6, "#d9352c"], [2.5, 1.6, "#fff3de"], [4.5, 0.7, "#d9352c"], [5.5, 1.7, "#fff3de"], [6.5, 0.8, "#d9352c"]] as const) { const [x, y] = B(u, v); p.poly([[x - 9, y + 8], [x + 9, y + 8], [x + 5, y - 16], [x - 5, y - 16]], c, 6); p.ell(x, y - 21, 8, 8, c, 6); } }
  // ---- arms, each with what it holds ----
  if (mode === "lever") { // both hands on one lever, hauled across
    const k = leverAt(f), ang = -0.42 + 0.95 * k, P0: P2 = [318, 720], at = (r: number): P2 => [P0[0] + Math.sin(ang) * r, P0[1] - Math.cos(ang) * r], top = at(262), h1 = at(150), h2 = at(212);
    for (const [q, sd] of [[h2, 1], [h1, -1]] as const) { const pa: P2 = [q[0] + sd * 22, q[1]]; sleeve(p, sh(sd), pa, sd < 0 ? MC.navy2 : MC.navy, sd < 0 ? 1 : -1); p.stroke([[pa[0] + sd * 4, pa[1] - 18], [pa[0] + sd * 4, pa[1] + 18]], 30, INKH); p.stroke([[pa[0] + sd * 4, pa[1] - 16], [pa[0] + sd * 4, pa[1] + 16]], 13, MC.cream); }
    p.stroke([P0, top], 34, INKH); p.stroke([P0, top], 17, MC.cream2); p.ell(...top, 24, 24, MC.red, 11); p.poly([[272, 706], [364, 706], [364, 734], [272, 734]], "#c98a1c", 9);
    wrap(p, ...h2, 1, 1, MC.skin); wrap(p, ...h1, -1, 1, MC.skin); return; }
  if (mode === "bellows") { // squeezes the bellows that give the Turk his voice
    const s = squeezeAt(f), L: P2 = [214 + 34 * s, 560], R: P2 = [386 - 34 * s, 560], x0 = L[0] + 12, x1 = R[0] - 12, n = 5;
    for (const [q, sd] of [[L, -1], [R, 1]] as const) sleeve(p, sh(sd), [q[0] + sd * 16, q[1]], sd < 0 ? MC.navy2 : MC.navy, sd < 0 ? 1 : -1);
    const Z: P2[] = []; for (let i = 0; i <= 2 * n; i++) Z.push([mix(x0, x1, i / (2 * n)), 498 + (i % 2 ? 16 : 0)]); for (let i = 2 * n; i >= 0; i--) Z.push([mix(x0, x1, i / (2 * n)), 626 - (i % 2 ? 16 : 0)]);
    p.poly([[288, 500], [312, 500], [306, 440], [294, 440]], "#ffc81a", 9); p.poly(Z, "#a4532c", 11); for (let i = 1; i < 2 * n; i += 2) p.stroke([[mix(x0, x1, i / (2 * n)), 520], [mix(x0, x1, i / (2 * n)), 604]], 5);
    for (const [q, sd] of [[L, -1], [R, 1]] as const) { p.poly([[q[0] - 9, 484], [q[0] + 9, 484], [q[0] + 9, 640], [q[0] - 9, 640]], "#d9803c", 10); p.stroke([[q[0] + sd * 20, 542], [q[0] + sd * 20, 578]], 30, INKH); p.stroke([[q[0] + sd * 20, 544], [q[0] + sd * 20, 576]], 13, MC.cream); wrap(p, q[0], q[1], sd, 1, MC.skin); } return; }
  const bare = mode === "bare", wob = 26 * Math.sin((f - 1438) * 0.62) * (f >= 1444 && f < 1464 ? 1 : 0);
  { const ha: P2 = [h.L[0] + wob, h.L[1] + Math.abs(wob) * 0.2]; const rest = h.lp === "fist" && ha[1] > 560, d = sleeve(p, sh(-1), ha, MC.navy2, 1);
    const match = f >= 1668 && f < 1712, king = f >= 1482 && f < 1503;
    if (match && f >= 1684 && f < 1706) flame(p, ha[0] + 26, ha[1] - 40, f, 0.6);
    if (match) p.stroke([[ha[0] + 8, ha[1]], [ha[0] + 25, ha[1] - 34]], 9, "#d9803c");
    hand(p, ha, rest ? 1.2 : h.lp === "fist" && !match ? -1.5 : h.lp === "fist" ? d : -1.75, 1, h.lp, MC.skin, h.lp === "fist" ? -1 : 1, MC.cream);
    if (king) { const [x, y] = [ha[0] + 2, ha[1] - 40]; p.poly([[x - 26, y + 34], [x + 26, y + 34], [x + 12, y - 44], [x - 12, y - 44]], "#ffc81a", 9); p.poly([[x - 22, y - 44], [x + 22, y - 44], [x + 16, y - 74], [x - 16, y - 74]], "#ffc81a", 9); p.stroke([[x, y - 78], [x, y - 108]], 17); p.stroke([[x - 13, y - 94], [x + 13, y - 94]], 17); p.stroke([[x, y - 78], [x, y - 108]], 6, "#ffc81a"); p.stroke([[x - 13, y - 94], [x + 13, y - 94]], 6, "#ffc81a"); wrap(p, x, y + 8, -1, 0.85, MC.skin); } }
  { const ha = h.R; if (bare) { const d = sleeve(p, sh(1), ha, MC.navy, -1); hand(p, ha, h.rp === "fist" ? 1.9 : -1.4, 1, h.rp, MC.skin, h.rp === "fist" ? 1 : -1, MC.cream); void d; return; }
    sleeve(p, sh(1), [ha[0] + 14, ha[1] + 4], MC.navy, -1); p.stroke([[ha[0] + 22, ha[1] - 10], [ha[0] + 22, ha[1] + 26]], 30, INKH); p.stroke([[ha[0] + 22, ha[1] - 8], [ha[0] + 22, ha[1] + 24]], 13, MC.cream);
    p.poly([[ha[0] - 30, ha[1] - 26], [ha[0] + 30, ha[1] - 26], [ha[0] + 20, ha[1] - 12], [ha[0] - 20, ha[1] - 12]], "#ffc81a", 8); p.poly([[ha[0] - 13, ha[1] - 74], [ha[0] + 13, ha[1] - 74], [ha[0] + 13, ha[1] - 26], [ha[0] - 13, ha[1] - 26]], MC.cream, 9); p.stroke([[ha[0], ha[1] - 74], [ha[0], ha[1] - 84]], 6); if (lit) flame(p, ha[0], ha[1] - 88, f); p.poly([[ha[0] - 9, ha[1] - 12], [ha[0] + 9, ha[1] - 12], [ha[0] + 9, ha[1] + 34], [ha[0] - 9, ha[1] + 34]], "#c98a1c", 8); wrap(p, ha[0], ha[1] + 10, 1, 0.95, MC.skin); }
};
/** two eyes at a peephole in the cabinet: open 0..1, look -1..1, lid 0..1 */
export const drawPeep = (open: number, lx: number, ly: number, lid: number, hot = false) => (p: Pen) => {
  const h = 74 * open, R: P2[] = [[20, 100 - h], [380, 100 - h], [380, 100 + h], [20, 100 + h]]; p.poly(R, hot ? "#6a1a30" : "#1e1226", 14); if (open < 0.15) return;
  p.clip(R, () => { for (const x of [128, 272]) { p.ell(x, 104, 58, 62, "#ffffff", 0); p.dot(x + lx * 26, 104 + ly * 22, 19); if (lid > 0) p.poly([[x - 70, 20], [x + 70, 20], [x + 70, 42 + 128 * lid], [x - 70, 42 + 128 * lid]], MC.skin2, 7); p.stroke([[x - 44, 50 - (hot ? -6 : 8)], [x + 44, 50 - (hot ? 8 : -2)]], 12); } });
  p.poly(R, null, 14);
};
