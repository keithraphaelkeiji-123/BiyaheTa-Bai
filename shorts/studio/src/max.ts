// Max, our nervous driver (all original): one drawing used everywhere, so he always looks the same.
// Built from SEPARATE PIECES: body, head (+ hair), brows, eyes, mouth, fx (sweat, tears, anger mark). Every piece has its own
// function and its own setting, all on the same spot, so any brows go with any eyes and any mouth, and each can be animated alone.
// Flat toon rules: thick outer line, thin inner lines, one light from the right, two tones per colour.
// Design space: head centre (300, 300), soles y = 900. "threeQuarter" looks to screen left; mirror the canvas for the other way.
import { bentC } from "./arms";
import { Pen } from "./videos/crush/toon";

type P2 = [number, number];
export type MaxView = "front" | "threeQuarter";
export type MaxExpr = "neutral" | "happy" | "angry" | "scared" | "sad" | "suspicious";
export const EXPRS: MaxExpr[] = ["neutral", "happy", "angry", "scared", "sad", "suspicious"];
/** which piece comes from which expression, e.g. { brows: "sad", eyes: "scared", mouth: "happy" } */
export type MaxFace = { brows: MaxExpr; eyes: MaxExpr; mouth: MaxExpr; fx?: MaxExpr; hair?: MaxExpr };
export const faceOf = (e: MaxExpr): MaxFace => ({ brows: e, eyes: e, mouth: e, fx: e, hair: e });
export const MC = { ink: "#1e1226", navy: "#2b3a78", navy2: "#1b2754", skin: "#fffaf4", skin2: "#dccbe0", hair: "#c4501f", hair2: "#8a3222", cream: "#fff3de", cream2: "#d9c8d2", red: "#d9352c", red2: "#a01f36", pants: "#5a5480", pants2: "#3d3760", water: "#9fd0ff", mouth: "#6a1a30", tongue: "#f0776e" };
const OUT = 15, IN = 5, HX = 300, HY = 300, EY = HY + 14, MY = HY + 64;
const oval = (cx: number, cy: number, a: number, b: number, n = 72): P2[] => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return [cx + a * Math.cos(t), cy + b * Math.sin(t)] as P2; });
const bow = (a: P2, c: P2, b: P2, n = 14): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]] as P2; });
/** a shape from curves: start point, then [control, end] pairs */
const curve = (s: P2, segs: [number, number, number, number][]): P2[] => { const o: P2[] = [s]; let a = s; for (const [cx, cy, x, y] of segs) { o.push(...bow(a, [cx, cy], [x, y]).slice(1)); a = [x, y]; } return o; };
const drop = (p: Pen, x: number, y: number, s: number) => p.poly(curve([x, y - 2 * s], [[x + 1.05 * s, y - 0.2 * s, x + 0.8 * s, y + 0.55 * s], [x + 0.4 * s, y + 1.15 * s, x, y + 1.1 * s], [x - 0.4 * s, y + 1.15 * s, x - 0.8 * s, y + 0.55 * s], [x - 1.05 * s, y - 0.2 * s, x, y - 2 * s]]), MC.water, IN);
const is34 = (v: MaxView) => v === "threeQuarter";
/** the two eye places: the far one is narrower from 3/4. out = which way the outer corner points */
const sockets = (v: MaxView) => is34(v) ? [{ x: HX - 58, k: 0.74, out: -1 }, { x: HX + 2, k: 1, out: 1 }] : [{ x: HX - 36, k: 1, out: -1 }, { x: HX + 36, k: 1, out: 1 }];

// ---------------- piece: head + hair ----------------
export const maxSkull = (p: Pen, v: MaxView, hairOf: MaxExpr | number = "neutral", light = 1) => {
  const head = oval(HX, HY, 112, 106), up = typeof hairOf === "number" ? hairOf : hairOf === "scared" ? -26 : hairOf === "sad" ? 13 : 0;
  p.poly(head, MC.skin2, 0); p.clip(head, () => p.ell(HX + 19 * light, HY - 8, 112, 106, MC.skin, 0)); p.poly(head, null, OUT);
  const hair = is34(v)
    ? curve([190, 284], [[174, 226, 206, 194], [240, 164, 290, 166], [334, 166, 372, 146 + up], [368, 166, 380, 182], [402, 174, 424, 178 + up], [412, 194, 418, 210], [436, 216, 448, 234 + up / 2], [430, 240, 430, 258], [440, 322, 404, 376], [394, 350, 378, 338], [366, 300, 368, 262], [346, 250, 332, 228], [314, 242, 290, 240], [268, 236, 256, 222], [238, 246, 212, 250], [196, 262, 190, 284]])
    : curve([192, 306], [[174, 240, 206, 204], [236, 168, 284, 169], [322, 168, 352, 146 + up], [350, 168, 362, 182], [380, 174, 402, 174 + up], [394, 192, 398, 208], [422, 250, 408, 306], [402, 268, 382, 250], [354, 242, 340, 222], [324, 238, 304, 238], [284, 236, 272, 220], [254, 242, 226, 248], [204, 268, 192, 306]]);
  p.poly(hair, MC.hair, 0); p.clip(hair, () => p.poly(light > 0 ? [[150, 330], [150, 140], [236, 140], [224, 200], [212, 250], [206, 330]] : [[470, 400], [470, 100], [402, 100], [392, 210], [404, 300], [392, 400]], MC.hair2, 0)); p.poly(hair, null, 13);
  p.stroke(bow([256, 199], [298, 184], [340, 196]), IN);
  if (is34(v)) p.stroke(bow([396, 250], [408, 286], [402, 330]), IN); else p.stroke(bow([360, 208], [380, 214], [390, 236]), IN);
};

// ---------------- piece: eyebrows ----------------
/** heights above the eye centre at the inner end, the middle and the outer end, and the thickness */
export const maxBrows = (p: Pen, v: MaxView, e: MaxExpr) => sockets(v).forEach((s, i) => {
  const B: Record<MaxExpr, [number, number, number, number]> = { neutral: [-45, -50, -44, 9], happy: [-46, -68, -47, 9], angry: [-20, -34, -50, 13], scared: [-63, -60, -44, 9], sad: [-58, -48, -38, 9], suspicious: i ? [-50, -76, -52, 10] : [-22, -30, -36, 12] };
  const [a, m, o, w] = B[e], xi = s.x - s.out * 21 * s.k, xo = s.x + s.out * 27 * s.k;
  p.stroke(bow([xi, EY + a], [(xi + xo) / 2, EY + m], [xo, EY + o]), w);
});

// ---------------- piece: eyes ----------------
/** look = extra pupil shift in px, blink 0..1 closes the lids: animate these without touching the rest of the face */
export const maxEyes = (p: Pen, v: MaxView, e: MaxExpr, look: P2 = [0, 0], blink = 0, o: { abs?: boolean; size?: number; pupil?: number; cross?: number } = {}) => sockets(v).forEach((s, i) => {
  if (e === "happy") { p.stroke(bow([s.x - 25 * s.k, EY + 9], [s.x, EY - 34], [s.x + 25 * s.k, EY + 9]), 9); return; }
  const big = (e === "scared" ? 1.14 : 1) * (o.size ?? 1), rx = 28 * s.k * big, ry = 31 * big, ball = oval(s.x, EY, rx, ry), q = is34(v) ? -1 : 0;
  const L: Record<MaxExpr, P2> = { neutral: [q * 3, 0], happy: [0, 0], angry: [q * 4, 6], scared: [q * 2, 0], sad: [q * 4, 9], suspicious: [is34(v) ? -10 : 13, 1] };
  p.poly(ball, "#ffffff", 0); p.clip(ball, () => p.dot(s.x + ((o.abs ? 0 : L[e][0]) + look[0] - s.out * (o.cross ?? 0)) * s.k, EY + (o.abs ? 0 : L[e][1]) + look[1], (e === "scared" ? 5.5 : 9.5) * (o.pupil ?? 1)));
  // lids: [height at the inner corner, height at the outer corner] of the upper lid; the lower one only when he squints
  const U: Record<MaxExpr, P2 | null> = { neutral: null, happy: null, angry: [0, -20], scared: null, sad: [-21, 0], suspicious: i ? [-10, -10] : [-6, -10] };
  const lid = (inn: number, out: number, top: boolean) => { const yl = EY + (s.out < 0 ? out : inn), yr = EY + (s.out < 0 ? inn : out), a: P2 = [s.x - rx - 4, yl], b: P2 = [s.x + rx + 4, yr], y = top ? EY - 60 : EY + 60;
    p.clip(ball, () => { p.poly([[a[0], y], [b[0], y], b, a], MC.skin, 0); p.stroke([a, b], 7); }); };
  if (blink > 0) lid(-ry + blink * (ry + 8), -ry + blink * (ry + 8), true); else if (U[e]) lid(U[e]![0], U[e]![1], true);
  if (e === "suspicious" || blink > 0.9) lid(13, 13, false);
  p.poly(ball, null, IN);
});

// ---------------- piece: mouth ----------------
export const maxMouth = (p: Pen, v: MaxView, e: MaxExpr) => {
  const mx = is34(v) ? HX - 22 : HX, k = is34(v) ? 0.82 : 1, y0 = MY - (is34(v) ? 5 : 0) + (e === "scared" ? 2 : 0), M = (x: number, y: number): P2 => [mx + x * k, y0 + y], C = (s: P2, g: [number, number, number, number][]) => curve(s, g).map(([x, y]) => M(x, y));
  if (e === "neutral") p.stroke(C([-20, 2], [[0, 5, 20, 1]]), 7);
  else if (e === "happy") {
    const m = C([-42, -16], [[0, -8, 42, -16], [36, 27, 0, 27], [-36, 27, -42, -16]]);
    p.poly(m, MC.mouth, 0); p.clip(m, () => { p.poly([M(-50, -30), M(50, -30), M(50, -2), M(-50, -2)], "#ffffff", 0); p.ell(...M(3, 28), 23 * k, 13, MC.tongue, 0); }); p.poly(m, null, IN + 2);
  } else if (e === "angry") {
    const m = C([-35, 17], [[-37, -6, -24, -9], [0, -18, 24, -9], [37, -6, 35, 17], [0, 2, -35, 17]]);
    p.poly(m, "#ffffff", 0); p.clip(m, () => { p.stroke(C([-40, 6], [[0, -10, 40, 6]]), 4); for (const x of [-17, 0, 17]) p.stroke([M(x, -20), M(x, 20)], 3.5); }); p.poly(m, null, IN + 2);
  } else if (e === "scared") { // wobbly open mouth, teeth on edge
    const m = C([-36, -8], [[-18, -20, 0, -11], [18, -20, 36, -8], [42, 7, 32, 18], [16, 10, 0, 18], [-16, 10, -32, 18], [-42, 7, -36, -8]]);
    p.poly(m, "#ffffff", 0); p.clip(m, () => { p.stroke(C([-44, 6], [[-20, -2, 0, 5], [20, 12, 44, 4]]), 4); for (const x of [-20, 0, 20]) p.stroke([M(x, -22), M(x, 26)], 3.5); }); p.poly(m, null, IN + 2);
  } else if (e === "sad") { p.stroke(C([-26, 13], [[0, -18, 26, 13]]), 7); p.stroke(C([-8, 20], [[0, 16, 8, 20]]), IN); }
  else { const f = is34(v) ? -1 : 1; p.stroke(C([-20 * f, -5], [[2 * f, -8, 25 * f, 5]]), 7); p.stroke(C([24 * f, 13], [[31 * f, 6, 28 * f, -3]]), IN); } // one corner pulled DOWN: up reads as a smug smile
};

/** the mouth while he speaks: open 0..1 (jaw), wide 0..1 (0 = round "oo", 1 = wide "ee"), teeth = the lip on the teeth of f and v */
export const maxTalk = (p: Pen, v: MaxView, open: number, wide: number, teeth = false) => {
  const q = is34(v), mx = q ? HX - 22 : HX, k = q ? 0.82 : 1, y = MY - (q ? 5 : 0), a = (15 + 21 * wide) * k, b = 3 + 27 * open;
  if (open < 0.06) { p.stroke(bow([mx - a, y], [mx, y + 5], [mx + a, y]), 7); return; }
  const m = oval(mx, y + b * 0.3, a, b, 40); p.poly(m, MC.mouth, 0);
  p.clip(m, () => { p.poly([[mx - 60, y - 60], [mx + 60, y - 60], [mx + 60, y + (teeth ? b * 0.5 : -b * 0.7 + 9)], [mx - 60, y + (teeth ? b * 0.5 : -b * 0.7 + 9)]], "#ffffff", 0); if (!teeth && open > 0.4) p.ell(mx, y + b * 1.25, a * 0.7, b * 0.55, MC.tongue, 0); }); p.poly(m, null, IN + 2);
};

// ---------------- piece: extras (sweat, tears, anger mark) ----------------
export const maxFx = (p: Pen, v: MaxView, e: MaxExpr) => {
  const q = is34(v), s = sockets(v);
  if (e === "scared") { drop(p, q ? HX + 53 : HX + 84, HY + 8, q ? 9 : 10); drop(p, q ? HX + 50 : HX - 75, HY + 54, 7); }
  if (e === "sad") drop(p, s[1].x + (q ? 21 : 18), EY + 52, q ? 9 : 10);
  if (e === "angry") { const x = q ? HX + 48 : HX + 62, y = HY + (q ? 48 : 57); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.stroke(bow([x + a * 4, y + b * 15], [x + a * 4, y + b * 4], [x + a * 15, y + b * 4]), 5, MC.red); }
};
export const maxHead = (p: Pen, v: MaxView, face: MaxExpr | MaxFace) => {
  const f = typeof face === "string" ? faceOf(face) : face;
  maxSkull(p, v, f.hair); maxBrows(p, v, f.brows); maxEyes(p, v, f.eyes); maxMouth(p, v, f.mouth); if (f.fx) maxFx(p, v, f.fx);
};

// ---------------- piece: body ----------------
const limb = (p: Pen, pts: P2[], w: number, lit: string) => { p.stroke(pts, w + OUT * 2 - 4, MC.ink); p.stroke(pts, w, lit); };
/** relaxed hand: three curled fingers and a thumb; t = which side the thumb is on (-1 left, 1 right) */
const hand = (p: Pen, x: number, y: number, t: number) => {
  const f: [P2, P2][] = [[[-11, 0], [-11, 20]], [[1, 0], [1, 25]], [[13, 0], [12, 20]]], th = bow([13, -4], [24, 2], [20, 15]);
  const at = (q: P2): P2 => [x + t * q[0], y + q[1]];
  for (const pass of [0, 1]) { const w = pass ? 15 : 37, c = pass ? MC.skin : MC.ink; for (const [a, b] of f) p.stroke([at(a), at(b)], w, c); p.stroke(th.map(at), pass ? 13 : 33, c); }
  p.stroke([at([-5, 12]), at([-5, 26])], 3.6); p.stroke([at([7, 14]), at([7, 27])], 3.6); p.stroke(bow(at([10, 2]), at([15, 6]), at([12, 16])), 3.6);
};
export const maxBody = (p: Pen, v: MaxView, arms = true) => {
  const q = is34(v), cx = q ? 296 : 300;
  // legs + shoes; from 3/4 the far foot stands a little higher
  const legs = q ? [{ x: cx - 34, c: MC.pants2, y: -12, s: -1, toe: 58 }, { x: cx + 28, c: MC.pants, y: 0, s: -1, toe: 62 }] : [{ x: cx - 34, c: MC.pants2, y: 0, s: -1, toe: 40 }, { x: cx + 34, c: MC.pants, y: 0, s: 1, toe: 40 }];
  for (const l of legs) {
    limb(p, [[l.x, 640], [l.x, 844 + l.y]], 42, l.c);
    const X = (u: number) => l.x + l.s * u, Y = (y: number) => y + l.y, sh = curve([X(-27), Y(892)], [[X(-31), Y(862), X(-25), Y(844)], [X(0), Y(850), X(24), Y(843)], [X(l.toe), Y(850), X(l.toe + 3), Y(892)]]);
    p.poly(sh, MC.red, 0); p.clip(sh, () => { p.poly([[l.x - 90, Y(879)], [l.x + 90, Y(879)], [l.x + 90, 910], [l.x - 90, 910]], MC.cream, 0); p.stroke([[l.x - 90, Y(878)], [l.x + 90, Y(878)]], IN); }); p.poly(sh, null, 13);
  }
  // arms that go behind the jacket
  const arm = (a: P2, b: P2, c: P2, lit: string, t: number) => { limb(p, bentC(a, b, c), 38, lit); hand(p, c[0], c[1] + 34, t); p.stroke([[c[0] - 19, c[1] + 15], [c[0] + 19, c[1] + 15]], 23, MC.ink); p.stroke([[c[0] - 19, c[1] + 15], [c[0] + 19, c[1] + 15]], 11, MC.cream); };
  if (!arms) { /* the acting rig draws them itself */ } else if (q) arm([cx - 52, 452], [cx - 120, 520], [cx - 116, 604], MC.navy2, 1);
  else { arm([cx - 56, 450], [cx - 128, 510], [cx - 126, 604], MC.navy2, 1); arm([cx + 56, 450], [cx + 128, 510], [cx + 126, 604], MC.navy, -1); }
  const L = q ? cx - 66 : cx - 74, R = q ? cx + 70 : cx + 74, c = q ? cx - 24 : cx; // c = middle line of the jacket: it turns with him
  const T = curve([L + 24, 408], [[L - 2, 420, L - 1, 480], [L - 2, 580, L - 7, 652], [L - 6, 668, L + 12, 668], [cx, 674, R - 12, 668], [R + 6, 668, R + 7, 652], [R + 2, 580, R + 1, 480], [R + 2, 420, R - 24, 408]]);
  p.poly(T, MC.navy, 0);
  p.clip(T, () => {
    p.poly([[L - 40, 380], [L + 30, 380], [L + 18, 520], [L + 22, 700], [L - 40, 700]], MC.navy2, 0);
    p.poly([[c - 34, 390], [c + 36, 390], [c + 2, 552]], MC.cream, 0); p.poly([[c - 34, 390], [c - 14, 390], [c + 2, 552]], MC.cream2, 0);
    p.poly([[c - 12, 400], [c + 14, 400], [c + 8, 440], [c + 17, 512], [c + 2, 538], [c - 13, 512], [c - 5, 440]], MC.red, IN); p.stroke([[c - 7, 440], [c + 9, 440]], IN);
    p.stroke([[c - 36, 396], [c - 46, 452], [c - 31, 458], [c + 2, 556], [c + 2, 690]], IN); p.stroke([[c + 39, 396], [c + 48, 452], [c + 33, 458], [c + 2, 556]], IN);
    p.stroke([[c + (q ? 30 : 32), 600], [c + (q ? 62 : 62), 597]], IN); if (!q) p.stroke([[c - 30, 600], [c - 60, 597]], IN);
  });
  p.dot(c + 15, 584, 6.5); p.dot(c + 15, 622, 6.5); p.poly(T, null, OUT);
  if (q && arms) arm([cx + 50, 462], [cx + 96, 524], [cx + 82, 604], MC.navy, 1);
};
export const drawMaxFull = (p: Pen, v: MaxView, face: MaxExpr | MaxFace) => { maxBody(p, v); maxHead(p, v, face); };
