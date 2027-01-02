// Max acting. Rules (user, Dec 25 2026): he blinks every 3-4 seconds, the EYES move first and the HEAD follows, and everything is exaggerated.
// Reusable part: act() turns "where he looks" into eyes -> head -> body. Below it: the test story "Max and the fly" (15 s, 30 fps).
import { bentC } from "./arms";
import { Pen } from "./videos/crush/toon";
import { maxBody, maxBrows, maxEyes, maxFx, maxMouth, maxSkull, maxTalk, MaxExpr, MC } from "./max";
type P2 = [number, number];
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); }, back = (t: number) => { t = clamp(t) - 1; return 1 + 2.9 * t * t * t + 1.9 * t * t; };
const BLINK = [0.55, 1, 1, 0.7, 0.3], LEAD = 7; // the head starts 7 frames (about a quarter second) after the eyes

export type Acted = { eye: P2; head: P2; lean: number; blink: number };
/** look(f) = where he looks, -1..1 each way. Eyes jump there at once; the head first dips the other way, then swings after them and past the goal; the body comes last */
export const act = (n: number, look: (f: number) => P2, blinks: number[]): Acted[] => {
  const out: Acted[] = [], ex: P2 = [...look(0)], h: P2 = [...look(0)], hv: P2 = [0, 0]; let b = 0, bv = 0;
  for (let f = 0; f < n; f++) {
    const now = look(f), late = look(Math.max(0, f - LEAD));
    for (const i of [0, 1]) { ex[i] += (now[i] - ex[i]) * 0.62; const goal = late[i] - 0.28 * (now[i] - late[i]); hv[i] = hv[i] * 0.66 + (goal - h[i]) * 0.2; h[i] += hv[i]; }
    bv = bv * 0.74 + (h[0] - b) * 0.1; b += bv;
    const k = blinks.map((s) => BLINK[f - s] ?? 0).reduce((x, y) => Math.max(x, y), 0);
    out.push({ eye: [...ex], head: [...h], lean: b, blink: k });
  }
  return out;
};

// ---------------- the test story ----------------
export const N = 456, BLINKS = [28, 130, 232, 334, 432];
const EX: [number, MaxExpr][] = [[0, "neutral"], [66, "suspicious"], [212, "angry"], [262, "happy"], [318, "neutral"], [345, "scared"], [408, "sad"]];
const FLY: [number, number, number][] = [[38, 30, 200], [54, 108, 262], [70, 92, 226], [84, 116, 268], [98, 104, 232], [111, 176, 96], [122, 300, 40], [134, 430, 96], [146, 496, 236], [158, 480, 276], [170, 502, 238], [184, 432, 180], [195, 344, 292], [203, 300, 340]];
const flyAt = (f: number): P2 => { let i = 0; while (i < FLY.length - 2 && f > FLY[i + 1][0]) i++; const g = (k: number) => FLY[clamp(k, 0, FLY.length - 1)], t = clamp((f - g(i)[0]) / (g(i + 1)[0] - g(i)[0]));
  const c = (k: 1 | 2) => { const [a, b, d, e] = [g(i - 1)[k], g(i)[k], g(i + 1)[k], g(i + 2)[k]]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); };
  return [c(1), c(2) + (f < 200 ? 5 * Math.sin(f * 1.3) : 0)]; };
const look = (f: number): P2 => {
  if (f >= 52 && f < 190) { const [x, y] = flyAt(f); return [clamp((x - 300) / 150, -1, 1), clamp((y - 300) / 150, -1, 0.8)]; }
  if (f >= 190 && f < 262) return [0, 0.25]; if (f >= 262 && f < 316) return [0, f < 284 ? 0.6 : -0.25];
  if (f >= 316 && f < 392) return [-1, -0.75]; if (f >= 392 && f < 412) return [0, -1]; if (f >= 412) return [0, 0.35]; return [0, 0];
};
const A = act(N, look, BLINKS);
const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
/** arms: elbow + hand of the left one (the right one mirrors it), hand direction, open hand or not, in front of the head or not */
type Arm = { f: number; el: P2; ha: P2; dir: number; open: boolean; front: boolean; t: number };
const ARMS: Arm[] = [
  { f: 0, el: [188, 520], ha: [184, 624], dir: 1.57, open: false, front: false, t: 1 }, { f: 66, el: [140, 520], ha: [186, 556], dir: 0.3, open: false, front: true, t: 9 }, { f: 118, el: [180, 520], ha: [172, 610], dir: 1.57, open: false, front: false, t: 12 },
  { f: 214, el: [150, 540], ha: [170, 580], dir: 1.2, open: false, front: true, t: 7 }, { f: 234, el: [120, 520], ha: [116, 350], dir: -1.75, open: true, front: true, t: 11 }, { f: 247, el: [150, 470], ha: [274, 352], dir: -1.2, open: true, front: true, t: 3 },
  { f: 260, el: [170, 560], ha: [276, 478], dir: -0.5, open: true, front: true, t: 9 }, { f: 286, el: [120, 450], ha: [108, 262], dir: -1.75, open: false, front: true, t: 7 }, { f: 322, el: [150, 540], ha: [150, 560], dir: 1.2, open: false, front: true, t: 14 },
  { f: 345, el: [120, 500], ha: [166, 398], dir: -1.2, open: true, front: true, t: 5 }, { f: 408, el: [196, 540], ha: [196, 648], dir: 1.57, open: false, front: false, t: 16 }];
const armAt = (f: number) => { let k = 0; while (k < ARMS.length - 1 && f >= ARMS[k + 1].f) k++; const a = ARMS[k], b = ARMS[Math.max(0, k - 1)], t = a.f === 247 ? ease((f - a.f) / a.t) : back((f - a.f) / a.t), m = (u: P2, v: P2): P2 => [mix(u[0], v[0], t), mix(u[1], v[1], t)];
  return { el: m(b.el, a.el), ha: m(b.ha, a.ha), dir: mix(b.dir, a.dir, clamp(t)), open: t > 0.4 ? a.open : b.open, front: a.front || (t < 0.6 && b.front) }; };
export const bow = (a: P2, c: P2, b: P2, n = 16): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]] as P2; });
const arm = (p: Pen, sd: number, a: ReturnType<typeof armAt>, dy: number) => { // sd -1 = screen left
  const X = (q: P2): P2 => [sd < 0 ? q[0] : 600 - q[0], q[1] + dy], sh = X([246, 452 - dy]), el = X(a.el), ha = X(a.ha), pts = bentC(sh, el, ha), d = sd < 0 ? a.dir : Math.PI - a.dir, lit = sd < 0 ? MC.navy2 : MC.navy;
  const at = (r: number, w: number): P2 => [ha[0] + Math.cos(d) * r - Math.sin(d) * w * -sd, ha[1] + Math.sin(d) * r + Math.cos(d) * w * -sd];
  p.stroke(pts, 64, MC.ink); p.stroke(pts, 38, lit);
  const f: [P2, P2][] = a.open ? [[at(16, -13), at(44, -27)], [at(18, -5), at(53, -9)], [at(18, 5), at(52, 10)], [at(16, 13), at(40, 27)], [at(8, 16), at(16, 41)]] : [[at(14, -12), at(32, -12)], [at(14, 0), at(36, 0)], [at(14, 12), at(32, 12)], [at(8, 14), at(20, 25)]];
  for (const pass of [0, 1]) { p.ell(...at(14, 0), pass ? 22 : 33, pass ? 22 : 33, pass ? MC.skin : MC.ink, 0); for (const [u, v] of f) p.stroke([u, v], pass ? 15 : 37, pass ? MC.skin : MC.ink); }
  if (!a.open) for (const w of [-6, 6]) p.stroke([at(24, w), at(40, w)], 4);
  p.stroke([at(-7, -21), at(-7, 21)], 20, MC.ink); p.stroke([at(-7, -19), at(-7, 19)], 9, MC.cream);
};
const fly = (p: Pen, x: number, y: number, s: number, f: number, mad = false) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(s, s); const w = f % 2 ? 1 : 0.55, ln = 3.4;
  for (const d of [-1, 1]) { g.save(); g.rotate(d * (0.75 * w + 0.25)); p.ell(d * 4, -15, 7.5, 15, "#d6ebff", ln); g.restore(); }
  p.ell(0, 3, 11, 13, MC.pants2, ln + 1); p.stroke([[-9, 6], [9, 6]], ln); for (const d of [-1, 1]) { p.ell(d * 6, -6, 6.5, 7, "#ffffff", ln); p.dot(d * 5, -5, 2.4); if (mad) p.stroke([[d * 13, -15], [d * 2, -9]], 4); }
  g.restore();
};

const FACE: Record<MaxExpr, { by: number; bs: number; mx: number; my: number; mo: number; eye: number; hair: number }> = { // how far each piece is pushed
  neutral: { by: 0, bs: 1, mx: 1, my: 1, mo: 0, eye: 1, hair: 0 }, suspicious: { by: -5, bs: 1.25, mx: 1.35, my: 1.3, mo: 4, eye: 1.08, hair: 0 }, angry: { by: 5, bs: 1.4, mx: 1.45, my: 1.08, mo: -2, eye: 1.05, hair: -10 },
  happy: { by: -6, bs: 1.15, mx: 1.55, my: 1.25, mo: -6, eye: 1.15, hair: -8 }, scared: { by: -24, bs: 1.15, mx: 1.3, my: 1.05, mo: 3, eye: 1.2, hair: -62 }, sad: { by: 3, bs: 1.2, mx: 1.3, my: 1, mo: 3, eye: 1.04, hair: 22 } };
let hairUp: number[] | null = null;
const hairs = () => { if (hairUp) return hairUp; hairUp = []; let y = 0, v = 0; for (let f = 0; f < N; f++) { const g = FACE[exprAt(f).e].hair + (f >= 404 ? 10 : 0); v = v * 0.72 + (g - y) * 0.28; y += v; hairUp.push(y - Math.abs(A[f].head[0] - (A[f - 1]?.head[0] ?? 0)) * 60); } return hairUp; };

export type HeadState = { e: MaxExpr; /** the eyes of another face, e.g. open ones that look, over a laughing mouth */ eyes?: MaxExpr; age: number; first: boolean; hair: number; cross?: number; /** speaking: [open, wide, lip on teeth] replaces the mouth */ say?: [number, number, boolean] | null; /** size of the mouth, 1 = Max's */ /** no sweat, tears or anger mark */ bare?: boolean; mw?: number; /** another person's skull and hair instead of Max's; slide, fy = where the face sits now */ skull?: (p: Pen, v: "front" | "threeQuarter", hair: number, m: number, slide: number, fy: number) => void; /** drawn over the face: moustache, glasses, freckles */ over?: (p: Pen, v: "front" | "threeQuarter", slide: number, fy: number) => void };
const popOf = (s: HeadState) => (s.first ? 0 : Math.exp(-s.age / 4.5) * Math.cos(s.age * 0.85));
/** the acted head around (300, 300): turned by a.head, eyes by a.eye, every face piece pushed past normal. From half a turn on it is the 3/4 drawing, mirrored to the right */
export const paintHead = (p: Pen, a: Acted, s: HeadState) => {
  const { e, age } = s, F = FACE[e], g = p.g, pop = popOf(s), t = clamp(a.head[0], -1.15, 1.15), side = Math.abs(t) > 0.5, flip = side && t > 0, v = side ? "threeQuarter" : "front";
  g.save(); if (flip) { g.translate(600, 0); g.scale(-1, 1); }
  const m = flip ? -1 : 1, slide = side ? 58 - 44 * Math.abs(t) : t * 44, fy = a.head[1] * 13 - 2;
  const part = (cx: number, cy: number, sx: number, sy: number, x: number, y: number, fn: () => void) => { g.save(); g.translate(cx + x, cy + y); g.scale(sx, sy); g.translate(-cx, -cy); fn(); g.restore(); };
  if (s.skull) s.skull(p, v, s.hair, m, slide, fy); else maxSkull(p, v, s.hair, m);
  const c = side ? 278 : 300, cm = side ? 282 : 300, grow = 1 + 0.35 * pop, in34 = side ? 0.82 : 1, low = side && s.eyes && s.eyes !== e ? 1 : 0;
  const ee = s.eyes ?? e; part(c, 314, F.eye * (1 + 0.16 * pop) * (side ? 0.95 : 1), F.eye * (1 + 0.22 * pop), slide - (side ? 9 : 0), fy, () => maxEyes(p, v, ee, [clamp(a.eye[0] * m * 1.15 - a.head[0] * m * 0.35, -1, 1) * 15, clamp(a.eye[1] * 1.1, -1, 1) * (e === "suspicious" ? 4 : 16)], a.blink, { abs: true, cross: s.cross ?? 0, pupil: e === "scared" ? 0.8 : e === "sad" ? 1.15 : 1 }));
  part(cm, side ? 359 : 364, (s.mw ?? 1) * mix(1, F.mx, in34) * grow * (side ? 0.86 - 0.05 * low : 1), (s.mw ?? 1) * mix(1, F.my, in34) * grow * (1 - 0.17 * low), slide - (side ? 9 : 0), fy + F.mo + 8 * low, () => (s.say ? maxTalk(p, v, ...s.say) : maxMouth(p, v, e)));
  part(c, 264, F.bs * (side ? 0.9 : 1), F.bs, slide - (side ? 8 : 0), fy * 1.2 + F.by * (1 + 0.5 * pop) + a.blink * 9, () => maxBrows(p, v, e));
  s.over?.(p, v, slide, fy);
  if (!s.bare && e !== "scared" && age > 5) part(300, 300, 1, 1, e === "angry" ? 4 : e === "sad" && side ? -16 : 0, e === "sad" ? clamp((age - 5) / 30) * 14 : 0, () => maxFx(p, v, e));
  g.restore();
};

export const drawMaxAct = (p: Pen, f: number) => {
  const a = A[f], { e, age, first } = exprAt(f), g = p.g, pop = first ? 0 : Math.exp(-age / 4.5) * Math.cos(age * 0.85), shake = e === "scared" ? 3.4 * Math.sin(f * 2.4) : e === "angry" && f < 247 ? 2.2 * Math.sin(f * 2.1) : 0;
  const hit = f >= 250 ? Math.exp(-(f - 250) / 3.5) * Math.cos((f - 250) * 0.9) : 0, land = f >= 404 ? Math.exp(-(f - 404) / 4) * Math.cos((f - 404) * 0.8) : 0, soon = EX.some(([s]) => s > 0 && f >= s - 3 && f < s) ? 1 : 0;
  const breath = Math.sin(f / 13), jump = f >= 345 && f < 361 ? -64 * Math.sin(((f - 345) / 16) * Math.PI) : 0, sq = 0.1 * soon + 0.16 * hit + 0.24 * land + 0.07 * a.blink - 0.15 * pop * (e === "scared" || e === "happy" ? 1.3 : 0.7) + (e === "sad" ? 0.05 : 0) + (e === "scared" ? -0.05 : 0);
  const arms = armAt(f), duck = (e === "suspicious" ? 10 : e === "angry" ? 14 : e === "sad" ? 26 : 0) * ease(age / 8), dy = jump + 14 * soon;
  // body: feet stay put, everything above bends with him
  g.save(); g.translate(300, 900 + jump); g.transform(1 + sq * 0.35, 0, -a.lean * 0.075, 1 - sq * 0.4 + breath * 0.007, 0, 0); g.translate(-300, -900);
  if (!arms.front) { arm(p, -1, arms, 0); arm(p, 1, arms, 0); } maxBody(p, "front", false); g.restore();
  // head: turns after the eyes, tips over, squashes; from half a turn on it is the 3/4 drawing (mirrored to the right)
  const t = clamp(a.head[0], -1.15, 1.15), tilt = t * 0.13 + (e === "sad" ? 0.09 : 0) + (e === "suspicious" ? t * 0.07 : 0) + shake * 0.006, hx = a.lean * 36 + t * 4 + shake, hy = dy + duck + breath * 2.5 + a.head[1] * 7 + 492 * (sq * 0.4 - breath * 0.007);
  { const nk: P2[] = [[300 + a.lean * 36, 424 + dy + 492 * sq * 0.4], [300 + hx, 380 + hy]]; p.stroke(nk, 66, MC.ink); p.stroke(nk, 40, MC.skin2); } // neck: never a gap
  g.save(); g.translate(300 + hx, 402 + hy); g.rotate(tilt); g.scale(1 + sq, 1 - sq); g.translate(-300, -402);
  paintHead(p, a, { e, age, first, hair: hairs()[f], cross: (f >= 196 && f < 250) || f >= 416 ? 12 : 0 }); const fy = a.head[1] * 13 - 2;
  if (f >= 203 && f < 251) fly(p, 300, 334 + fy, 1.05, f % 6 < 2 ? 0 : 1); // on his nose
  if (f >= 404) { fly(p, 306, 146 - hairs()[f] * 0.2, 3.1, f % 24 < 3 ? f : 0); if (f >= 412) fly(p, 300, 334 + fy, 1.05, f % 20 < 4 ? f : 0); }
  g.restore();
  if (arms.front) { g.save(); g.translate(e === "scared" ? hx : a.lean * 36, dy + 492 * sq * 0.4); arm(p, -1, arms, 0); arm(p, 1, arms, 0); g.restore(); }
  // effects: steam when angry, a star on the clap, sweat flying off when scared
  if (e === "angry" && f < 233) for (const d of [-1, 1]) for (let i = 0; i < 2; i++) { const u = ((f - 212 + i * 8) % 16) / 16; p.ell(300 + d * (134 + u * 70), 296 - u * 34, 20 * (1 - u * 0.75), 17 * (1 - u * 0.75), MC.cream, 6); }
  if (f >= 250 && f < 257) { const r = 95 + (f - 250) * 22; for (let i = 0; i < 12; i++) { const q = (i / 12) * 6.283 + 0.2; p.stroke([[300 + Math.cos(q) * r, 330 + Math.sin(q) * r], [300 + Math.cos(q) * (r + 46 - (f - 250) * 5), 330 + Math.sin(q) * (r + 46 - (f - 250) * 5)]], 13, "#ffc81a"); } }
  if (e === "scared") for (let i = 0; i < 6; i++) { const u = ((age + i * 3) % 18) / 18, d = i % 2 ? 1 : -1, x = 300 + hx + d * (142 + u * 80), y = 220 + (i >> 1) * 34 - 80 * u + 120 * u * u; p.ell(x, y, 8 * (1 - u * 0.6), 12 * (1 - u * 0.6), MC.water, 5); }
};
export const drawFlies = (p: Pen, f: number) => {
  if (f >= 38 && f < 203) { for (let i = 3; i <= 24; i += 3) if (f - i >= 38) { const [x, y] = flyAt(f - i); p.dot(x, y, 4.2 - i * 0.13, MC.cream); } const [x, y] = flyAt(f); fly(p, x, y, 1.25, f); }
  if (f >= 304 && f < 412) { const u = back((f - 304) / 16), big = clamp((f - 392) / 12), go = ease(big), hov = Math.sin(f * 0.5) * 6;
    if (f < 404) fly(p, mix(mix(-60, 146, u), 306, go), mix(mix(-120, 78, u), 134, go) + hov * (1 - go) - 60 * Math.sin(go * Math.PI), 3.1, f, true);
    const go2 = ease((f - 398) / 14); fly(p, mix(mix(-40, 96, back((f - 312) / 14)), 300, go2), mix(mix(60, 236, back((f - 312) / 14)), 342, go2) - hov, 1.25, f, true); }
};
export const report = () => ({ blinkGapsSeconds: BLINKS.slice(1).map((b, i) => (b - BLINKS[i]) / 30), turns: [52, 106, 316, 392].map((s) => { const go = (k: "eye" | "head", i: number) => { const s0 = A[s - 1][k][i], d = Math.sign(look(s + 12)[i] - look(s - 1)[i]); let f = s; while (f < s + 40 && (A[f][k][i] - s0) * d < 0.25) f++; return f; }; const i = s === 392 ? 0 : 0; return { at: s, eyes: go("eye", i), head: go("head", i) }; }) });
