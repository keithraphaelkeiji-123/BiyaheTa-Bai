// Max in the car, 11.5 s at 30 fps: he drives, spots the speed camera, brakes, creeps past it with his eyes glued to it, relaxes, and gets flashed anyway.
// Acting rules: blink every 3-4 s, eyes first, head 7 frames later, body last, everything exaggerated; both fists stay shut round the wheel;
// his head and hair never go above the car window.
import { Pen } from "../crush/toon";
import { act, bow, clamp, ease, paintHead } from "../../max_act";
import { MaxExpr, MC } from "../../max";
type P2 = [number, number];
export const N = 345, SEE = 70, BRAKE = 78, FLASH = 258, AGAIN = 333, BLINKS = [24, 126, 228, 324];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const EX: [number, MaxExpr][] = [[0, "neutral"], [BRAKE - 2, "scared"], [122, "suspicious"], [234, "happy"], [FLASH, "scared"], [294, "sad"]];

// ---------------- the drive ----------------
const speed = (f: number) => (f < BRAKE ? 0.2 : f < 98 ? mix(0.2, 0.027, ease((f - BRAKE) / 20)) : f < FLASH ? 0.027 * (1 + 0.4 * Math.sin((f - 98) * 0.42)) : 0.027 * (1 - ease((f - FLASH) / 12)));
const DIST: number[] = []; for (let f = 0, d = 0; f < N; f++) { DIST.push(d); d += speed(f); }
export const travel = (f: number) => DIST[f];
/** how far ahead of the car's middle the speed camera stands (metres); at the flash it is 2.75 m behind */
export const zAt = (f: number) => { const g = clamp(f, 0, N - 1), i = Math.floor(g), t = g - i; return DIST[FLASH] - 2.75 - mix(DIST[i], DIST[Math.min(N - 1, i + 1)], t); };
const hopAt = (f: number) => { const u = (f - FLASH) / 11; return u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0; };
const BODY: { pitch: number; y: number; sy: number; hop: number }[] = []; { let a = 0, v = 0, y = 0, w = 0; for (let f = 0; f < N; f++) {
  const acc = speed(f + 1) - speed(f); v = v * 0.8 + (-acc * 8 - a) * 0.16; a += v; const bump = f < BRAKE ? 0.012 * Math.sin(f * 0.9) + 0.006 * Math.sin(f * 2.1) : 0.003 * Math.sin(f * 0.84);
  const hit = f >= FLASH ? Math.exp(-(f - FLASH - 11) / 5) * (f >= FLASH + 11 ? 1 : 0) : 0; w = w * 0.7 + (bump - y) * 0.4; y += w;
  BODY.push({ pitch: a, y: y + 0.13 * hopAt(f), hop: 0.09 * hopAt(f), sy: 1 + 0.05 * hopAt(f) - 0.09 * hit * Math.cos((f - FLASH - 11) * 0.7) + (f > 98 && f < FLASH ? 0.012 * Math.sin((f - 98) * 0.42) : 0) }); } }
export const bodyAt = (f: number) => BODY[f];
export const flashAt = (f: number) => (f >= AGAIN ? 0.85 * Math.sin(clamp((f - AGAIN + 1) / 9) * Math.PI) : f < FLASH || f > FLASH + 17 ? 0 : f < FLASH + 9 ? Math.min(1, 0.5 + (f - FLASH) * 0.25) * (1 - ease((f - FLASH - 4) / 5)) : 0.8 * Math.sin(((f - FLASH - 9) / 8) * Math.PI));
export const whiteAt = (f: number) => (f >= AGAIN && f < AGAIN + 4 ? 0.4 * (1 - (f - AGAIN) / 4) : f >= FLASH && f < FLASH + 6 ? 0.75 * (1 - (f - FLASH) / 6) : f >= FLASH + 11 && f < FLASH + 15 ? 0.3 * (1 - (f - FLASH - 11) / 4) : 0);

// ---------------- the film camera: sideways, height, distance, roll ----------------
const CAMS: [number, number, number, number, number][] = [[0, -0.13, 1.6, 7.9, 0], [66, -0.1, 1.6, 7.4, 0], [90, 0.4, 1.5, 4.0, 0.05], [116, 0.42, 1.5, 3.8, 0.05], [140, 0.05, 1.78, 7.6, 0], [226, 0.1, 1.78, 7.2, 0], [242, 0.3, 1.76, 6.3, -0.01], [257, 0.3, 1.76, 6.1, -0.01], [264, 0.17, 1.84, 7.3, 0.04], [294, 0.17, 1.84, 7.1, 0.02], [318, 0.34, 1.8, 5.7, 0], [344, 0.34, 1.8, 5.5, 0]];
export const camAt = (f: number) => { let i = 0; while (i < CAMS.length - 2 && f >= CAMS[i + 1][0]) i++; const a = CAMS[i], b = CAMS[i + 1], t = ease((f - a[0]) / (b[0] - a[0])), g = (k: number) => mix(a[k], b[k], t);
  const q = (s: number, n: number) => (f >= s && f < s + n ? 1 - (f - s) / n : 0), sh = 0.035 * q(FLASH, 10) + 0.02 * q(BRAKE, 16); return { x: g(1) + sh * Math.sin(f * 2.7), y: g(2) + sh * Math.cos(f * 3.1), d: g(3), roll: g(4) + sh * 0.3 * Math.sin(f * 2.2) }; };

// ---------------- Max ----------------
const look = (f: number): P2 => {
  if (f < SEE) return [-0.8, 0.1]; if (f < 112) return [-1, -0.8];
  if (f < 236) return [clamp((-1.5 - 0.743 * zAt(f)) / 0.62, -1, 1), -0.7]; // glued to the speed camera as it goes by
  if (f < FLASH + 2) return [-0.15, 0.2]; if (f < 292) return [1, -0.7]; return [0, 0.3];
};
const A = act(N, look, BLINKS);
export const report = () => ({ blinks: BLINKS.slice(1).map((b, i) => (b - BLINKS[i]) / 30) });
const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
const DUCK: Record<MaxExpr, number> = { neutral: 8, suspicious: 36, happy: 4, scared: 26, sad: 44, angry: 10 }, HAIR: Record<MaxExpr, number> = { neutral: 0, suspicious: 6, happy: -4, scared: -50, sad: 22, angry: 0 };
const D: { duck: number; hair: number; fwd: number }[] = []; { let d = 8, v = 0, h = 0, w = 0, x = 0, u = 0; for (let f = 0; f < N; f++) { const e = exprAt(f).e;
  v = v * 0.7 + (DUCK[e] - d) * 0.14; d += v; w = w * 0.72 + (HAIR[e] - h) * 0.28; h += w; u = u * 0.76 + (BODY[f].pitch * -520 - x) * 0.14; x += u; D.push({ duck: d, hair: h, fwd: x }); } }
const RIM = { x: 142, y: 470, a: 50, b: 88, r: 0.32 };
const rimAt = (t: number): [number, number, number] => { const c = Math.cos(RIM.r), s = Math.sin(RIM.r), X = RIM.a * Math.cos(t), Y = RIM.b * Math.sin(t), dx = -RIM.a * Math.sin(t), dy = RIM.b * Math.cos(t); return [RIM.x + X * c - Y * s, RIM.y + X * s + Y * c, Math.atan2(dx * s + dy * c, dx * c - dy * s)]; };
/** a fist closed round the rim at (x, y), a = the rim's direction there: four fingers across it, the thumb locking from the other side. k squeezes it */
const fist = (p: Pen, x: number, y: number, a: number, k: number) => {
  const g = p.g; g.save(); g.translate(x, y); g.rotate(a); g.scale(1 + 0.12 * k, 1 - 0.1 * k); g.lineCap = g.lineJoin = "round";
  const fingers = [-24, -8, 8, 24], cap = (cx: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(cx, -15); g.lineTo(cx, 17); g.stroke(); };
  const thumb = (w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-26, 16); g.quadraticCurveTo(-46, 8, -42, -12); g.stroke(); };
  thumb(35, MC.ink); for (const f of fingers) cap(f, 35, MC.ink); thumb(17, MC.skin); for (const f of fingers) cap(f, 17, MC.skin);
  g.fillStyle = MC.skin; g.fillRect(-26, 6, 52, 14); g.fillStyle = MC.skin2; g.beginPath(); g.ellipse(0, 24, 30, 7, 0, 0, 7); g.fill();
  g.strokeStyle = MC.ink; g.lineWidth = 4; for (const f of [-16, 0, 16]) { g.beginPath(); g.moveTo(f, -18); g.lineTo(f, 7); g.stroke(); }
  g.restore();
};
const sleeve = (p: Pen, pts: P2[], c: string) => { p.stroke(pts, 66, MC.ink); p.stroke(pts, 40, c); };
export const drawMaxCar = (p: Pen, f: number) => {
  p.rot = null; const g = p.g, a = A[f], s = exprAt(f), { e, age } = s, q = D[f], PL = "#7a7098";
  const pop = s.first ? 0 : Math.exp(-age / 4.5) * Math.cos(age * 0.85), soon = EX.some(([t]) => t > 0 && f >= t - 3 && f < t) ? 1 : 0, shake = e === "scared" ? 3 * Math.sin(f * 2.4) : 0, bob = f < SEE ? 5 * Math.sin(f * 0.42) : 2 * Math.sin(f / 12);
  const steer = f < BRAKE ? 0.1 * Math.sin(f * 0.21) : f < 122 ? 0.16 * Math.sin(f * 1.3) * Math.exp(-(f - BRAKE) / 20) : e === "suspicious" ? 0.05 * Math.sin(f * 1.1) : 0, h1 = rimAt(-2.45 + steer), h2 = rimAt(0.12 + steer), grip = e === "scared" || e === "suspicious" ? 1 + 0.3 * Math.sin(f * 1.7) : 0.2;
  const X = clamp(q.fwd, -34, 26) + a.lean * 10, Y = q.duck * 0.55 + bob * 0.4;
  // the wheel
  const ring: P2[] = Array.from({ length: 60 }, (_, i) => { const r = rimAt((i / 60) * Math.PI * 2); return [r[0], r[1]] as P2; });
  p.stroke([[RIM.x, RIM.y], [40, 560]], 34, MC.ink); p.stroke([[RIM.x, RIM.y], [40, 560]], 20, PL);
  for (const t of [0.12, 3.3]) { const r = rimAt(t + steer), l: P2[] = [[RIM.x, RIM.y], [r[0], r[1]]]; p.stroke(l, 22, MC.ink); p.stroke(l, 11, PL); }
  p.path(ring, true); g.strokeStyle = MC.ink; g.lineWidth = 32; g.stroke(); p.path(ring, true); g.strokeStyle = PL; g.lineWidth = 17; g.stroke(); p.ell(RIM.x, RIM.y, 18, 24, PL, 7);
  // body, leaning on its own; the arms stretch between his shoulders and the wheel
  const W = (x: number, y: number): P2 => [x + X * clamp((700 - y) / 300, 0, 1), y + Y], T = [W(222, 760), W(220, 520), W(232, 440), W(262, 408), W(338, 408), W(370, 440), W(384, 520), W(384, 760)];
  sleeve(p, bow(W(250, 452), [206, 500 + Y], [h1[0] + 24, h1[1] + 24]), MC.navy2);
  p.poly(T, MC.navy, 15); p.clip(T, () => { p.poly([W(190, 380), W(262, 380), W(250, 480), W(262, 760), W(190, 760)], MC.navy2, 0); p.poly([W(268, 390), W(338, 390), W(300, 520)], MC.cream, 0); p.poly([W(289, 400), W(313, 400), W(308, 440), W(318, 500), W(301, 522), W(286, 500), W(294, 440)], MC.red, 5);
    p.stroke([W(262, 396), W(300, 520)], 5); p.stroke([W(342, 396), W(302, 520)], 5); p.stroke([W(372, 408), W(230, 600)], 27, MC.ink); p.stroke([W(372, 408), W(230, 600)], 15, PL); });
  // head: squash and stretch, but never higher than the window
  const sq = 0.09 * soon + 0.07 * a.blink - 0.13 * pop * (e === "scared" || e === "happy" ? 1.2 : 0.7) + (e === "suspicious" ? 0.07 : 0) + (e === "sad" ? 0.05 : 0), t = clamp(a.head[0], -1.15, 1.15), tilt = t * 0.1 + (e === "sad" ? 0.1 : 0) - X * 0.003 + shake * 0.006 + (e === "neutral" ? bob * 0.008 : 0);
  let hx = 300 + X * 1.15 + a.lean * 16 + shake, hy = 402 + q.duck + bob + a.head[1] * 6; const top = 156, sy = 1 - sq; hy = Math.max(hy, top + 402 * sy - 172 * sy + 12); // skull top
  const hair = Math.max(q.hair, (top - hy) / sy + 402 - 146 + 4); // tuft tip stops at the window's edge
  const nk: P2[] = [W(300, 428), [hx, hy - 24]]; p.stroke(nk, 66, MC.ink); p.stroke(nk, 40, MC.skin2);
  g.save(); g.translate(hx, hy); g.rotate(tilt); g.scale(1 + sq, sy); g.translate(-300, -402); paintHead(p, a, { ...s, hair }); g.restore();
  // sweat: running down while he creeps past, flying off when he is scared
  const drop = (x: number, y: number, k: number) => { if (k < 0.25) return; p.poly([...bow([x, y - 22 * k], [x + 12 * k, y - 2 * k], [x + 9 * k, y + 6 * k]), ...bow([x + 9 * k, y + 6 * k], [x, y + 18 * k], [x - 9 * k, y + 6 * k]), ...bow([x - 9 * k, y + 6 * k], [x - 12 * k, y - 2 * k], [x, y - 22 * k])], MC.water, 5); };
  if (e === "scared") for (let i = 0; i < 4; i++) { const u = ((age + i * 5) % 20) / 20, d = i % 2 ? 1 : -1; drop(hx + d * (124 + u * 34), hy - 190 + (i >> 1) * 44 + 90 * u * u - 34 * u, 1 - u * 0.6); }
  if (e === "suspicious" && age > 14) { const u = ((age - 14) % 34) / 34, d = t < 0 ? 1 : -1; drop(hx + d * 70, hy - 150 + u * 96, 1.05 * Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 : 1)); }
  // near arm, then both fists shut round the rim
  sleeve(p, bow(W(364, 466), [346, 566 + Y * 0.6], [h2[0] + 42, h2[1] + 18]), MC.navy);
  fist(p, h1[0], h1[1], h1[2], grip); fist(p, h2[0], h2[1], h2[2], grip);
};
