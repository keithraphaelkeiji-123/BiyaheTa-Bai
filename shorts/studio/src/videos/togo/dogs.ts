// The sled dogs, drawn as flat toon cards in the 600 x 1000 design space (paws on y 975), the same ink and fill style as
// the people (toon.ts Pen). Poses: run (side, facing right), runF (coming at the lens), runB (from behind), stand (side),
// sit (front), lie (asleep, curled). One palette per dog; the bronze statues use the same drawing in bronze.
import { Pen, mix } from "./toon";

export type DogPal = { fur: string; dark: string; light: string; eye: string; harness: string | null; metal?: boolean };
export type DogPose = "run" | "runF" | "runB" | "stand" | "sit" | "sitB" | "lie";
export type DogOpts = { pose: DogPose; ph?: number; blink?: number; tongue?: boolean; frost?: number; grey?: number; headK?: number; tilt?: number; look?: number; mood?: "calm" | "happy" | "brave" | "sad" | "tired"; panting?: number; lift?: number };
type P2 = [number, number];
const INK = "#241726", PINK = "#ee7f92";

export const TOGO: DogPal = { fur: "#8a7c6c", dark: "#544a44", light: "#f1e6d2", eye: "#7cc8f0", harness: "#d2343a" };
export const BALTO: DogPal = { fur: "#35323e", dark: "#211f29", light: "#f4f2ee", eye: "#d99a3a", harness: "#3a8a5a" };
export const TEAM: DogPal[] = [
  { fur: "#6c7480", dark: "#484f5a", light: "#eef0f2", eye: "#7a5a34", harness: "#2f62b0" },
  { fur: "#a8794e", dark: "#7a5334", light: "#f3e6cf", eye: "#5a3a20", harness: "#2f62b0" },
  { fur: "#e4e0da", dark: "#bcb6b0", light: "#ffffff", eye: "#5a7a9a", harness: "#2f62b0" },
  { fur: "#4c4a54", dark: "#33313a", light: "#e6e4e4", eye: "#a87434", harness: "#2f62b0" },
];
export const BRONZE: DogPal = { fur: "#8a5e34", dark: "#5e3d20", light: "#b98a4e", eye: "#3a2614", harness: "#6e4826", metal: true };
export const GHOST: DogPal = { fur: "#dfeaf6", dark: "#bccfe4", light: "#ffffff", eye: "#7ca6d0", harness: "#ffffff" };

/** a smooth closed outline through the points (Catmull-Rom) */
const sm = (pts: P2[], n = 6): P2[] => {
  const o: P2[] = [], L = pts.length;
  for (let i = 0; i < L; i++) {
    const a = pts[(i + L - 1) % L], b = pts[i], c = pts[(i + 1) % L], d = pts[(i + 2) % L];
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      o.push([f(0), f(1)]); }
  }
  return o;
};
/** two-bone limb; bend = +1 the joint points forward (+x), -1 backward */
const joint = (h: P2, f: P2, l1: number, l2: number, bend: number): P2 => {
  const dx = f[0] - h[0], dy = f[1] - h[1], d = Math.max(1, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy)));
  const A = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))), k = Math.atan2(dy, dx) - bend * A;
  return [h[0] + l1 * Math.cos(k), h[1] + l1 * Math.sin(k)];
};
const withRot = (p: Pen, x: number, y: number, a: number, f: () => void) => { const g = p.g; g.save(); g.translate(x, y); g.rotate(a); g.translate(-x, -y); f(); g.restore(); };

/** the face seen from the front: centre (cx, cy), radius r */
const headF = (p: Pen, o: DogOpts, c: DogPal, cx: number, cy: number, r: number, back = false) => withRot(p, cx, cy, o.tilt ?? 0, () => {
  const lk = (o.look ?? 0) * r * 0.14, m = o.mood ?? "calm", ear = m === "sad" || m === "tired" ? 0.24 : 0;
  // ears
  for (const s of [-1, 1]) {
    const e: P2[] = [[cx + s * r * 0.34, cy - r * 0.62], [cx + s * r * (0.72 + ear), cy - r * (1.5 - ear * 1.6)], [cx + s * r * 1.0, cy - r * 0.3]];
    p.poly(e, back ? c.dark : c.fur, 10);
    if (!back) p.poly([[cx + s * r * 0.5, cy - r * 0.7], [cx + s * r * (0.72 + ear), cy - r * (1.25 - ear * 1.5)], [cx + s * r * 0.86, cy - r * 0.45]], c.metal ? c.dark : mix(c.light, PINK, 0.35), 0);
  }
  // cheeks with fur tufts
  const w = r * 1.08, hd: P2[] = [[cx, cy - r * 0.9], [cx + w * 0.66, cy - r * 0.68], [cx + w, cy - r * 0.05], [cx + w * 1.12, cy + r * 0.34], [cx + w * 0.84, cy + r * 0.52], [cx + w * 0.72, cy + r * 0.8], [cx + w * 0.36, cy + r * 0.92], [cx, cy + r * 0.98],
    [cx - w * 0.36, cy + r * 0.92], [cx - w * 0.72, cy + r * 0.8], [cx - w * 0.84, cy + r * 0.52], [cx - w * 1.12, cy + r * 0.34], [cx - w, cy - r * 0.05], [cx - w * 0.66, cy - r * 0.68]];
  p.poly(sm(hd), back ? c.dark : c.fur, 11);
  if (back) { p.ell(cx, cy + r * 0.05, r * 0.6, r * 0.5, c.fur, 0); return; }
  // the pale mask: brows, cheeks, muzzle; a dark stripe up the forehead
  const grey = o.grey ?? 0, lt = c.light;
  for (const s of [-1, 1]) {
    p.poly(sm([[cx + lk + s * r * 0.1, cy + r * 0.1], [cx + lk + s * r * 0.2, cy - r * 0.46], [cx + lk + s * r * 0.5, cy - r * 0.52], [cx + lk + s * r * 0.72, cy - r * 0.16], [cx + s * r * 0.92, cy + r * 0.34], [cx + s * r * 0.62, cy + r * 0.76], [cx + s * r * 0.1, cy + r * 0.86]]), lt, 0);
  }
  if (grey) p.poly(sm([[cx + lk - r * 0.14, cy - r * 0.62], [cx + lk + r * 0.14, cy - r * 0.62], [cx + lk + r * 0.1, cy], [cx + lk - r * 0.1, cy]]), mix(c.fur, lt, 0.55 * grey), 0);
  const mx = cx + lk * 1.5, my = cy + r * 0.4;
  p.ell(mx, my, r * 0.42, r * 0.33, c.metal ? c.light : "#fffaf0", 7);
  // eyes
  const ey = cy - r * 0.12, ex = r * 0.4, shut = (o.blink ?? 0) > 0.6;
  for (const s of [-1, 1]) {
    const x = cx + lk * 1.3 + s * ex;
    if (shut && !c.metal) p.arc(x, ey + 2, r * 0.13, r * 0.08, 10, 170, 7);
    else if (m === "happy") p.arc(x, ey + 6, r * 0.13, r * 0.13, 200, 340, 9);
    else if (m === "tired") { p.ell(x, ey + r * 0.02, r * 0.13, r * 0.08, c.eye, 6, 0, 180); p.stroke([[x - r * 0.16, ey + r * 0.02], [x + r * 0.16, ey + r * 0.02]], 8); }
    else { p.ell(x, ey, r * 0.145, r * 0.165, INK, 0); p.ell(x, ey + r * 0.01, r * 0.1, r * 0.115, c.eye, 0); p.ell(x, ey + r * 0.01, r * 0.05, r * 0.06, INK, 0); if (!c.metal) p.ell(x + r * 0.045, ey - r * 0.06, r * 0.04, r * 0.04, "#ffffff", 0); }
    if (m === "brave") p.stroke([[x - s * r * 0.16, ey - r * 0.18], [x + s * r * 0.18, ey - r * 0.27]], 9);
    if (m === "sad") p.stroke([[x - s * r * 0.14, ey - r * 0.3], [x + s * r * 0.14, ey - r * 0.2]], 8);
  }
  // nose, mouth, tongue
  p.poly(sm([[mx - r * 0.16, my - r * 0.24], [mx + r * 0.16, my - r * 0.24], [mx + r * 0.1, my - r * 0.08], [mx, my - r * 0.02], [mx - r * 0.1, my - r * 0.08]]), c.metal ? c.dark : INK, 0);
  if (!c.metal) p.ell(mx - r * 0.05, my - r * 0.19, r * 0.05, r * 0.025, "#8a8090", 0);
  if (o.tongue) {
    p.poly(sm([[mx - r * 0.25, my + r * 0.06], [mx, my + r * 0.12], [mx + r * 0.25, my + r * 0.06], [mx + r * 0.17, my + r * 0.32], [mx, my + r * 0.4], [mx - r * 0.17, my + r * 0.32]]), "#5a1e26", 7);
    const tl = 0.12 * (o.panting ?? 0);
    p.poly(sm([[mx - r * 0.11, my + r * 0.2], [mx + r * 0.11, my + r * 0.2], [mx + r * 0.13, my + r * (0.52 + tl)], [mx, my + r * (0.62 + tl)], [mx - r * 0.13, my + r * (0.52 + tl)]]), PINK, 6);
  } else { p.stroke([[mx, my - r * 0.02], [mx, my + r * 0.1]], 6); p.arc(mx - r * 0.1, my + r * 0.08, r * 0.1, r * 0.08, 10, 170, 6); p.arc(mx + r * 0.1, my + r * 0.08, r * 0.1, r * 0.08, 10, 170, 6); }
  // frost on the brows, muzzle and cheeks
  if (o.frost) { const W2 = "#fbfdff"; for (const s of [-1, 1]) { p.ell(cx + lk + s * r * 0.44, cy - r * 0.42, r * 0.17, r * 0.06, W2, 0, 0, 360, s * 14); p.ell(cx + s * r * 0.86, cy + r * 0.42, r * 0.15, r * 0.09, W2, 0, 0, 360, -s * 40); p.ell(mx + s * r * 0.33, my + r * 0.1, r * 0.09, r * 0.05, W2, 0, 0, 360, s * 30); } p.ell(cx, cy - r * 0.8, r * 0.3, r * 0.08, W2, 0); }
});

/** the head in profile, facing right: skull centre (x, y), size k */
const headS = (p: Pen, o: DogOpts, c: DogPal, x: number, y: number, k: number) => withRot(p, x, y, o.tilt ?? 0, () => {
  const m = o.mood ?? "calm", flat = m === "sad" ? 10 : 0;
  p.poly([[x - 34 * k, y - 34 * k], [x - (30 - flat) * k, y - (98 - flat * 2) * k], [x + 4 * k, y - 46 * k]], c.dark, 9); // far ear
  // open jaw and tongue go behind the muzzle
  if (o.tongue) { p.poly(sm([[x + 30 * k, y + 22 * k], [x + 78 * k, y + 26 * k], [x + 70 * k, y + 46 * k], [x + 34 * k, y + 44 * k]]), c.light, 8); const tl = 10 * (o.panting ?? 0);
    p.poly(sm([[x + 48 * k, y + 24 * k], [x + 74 * k, y + 24 * k], [x + 76 * k, y + (58 + tl) * k], [x + 62 * k, y + (68 + tl) * k], [x + 50 * k, y + (54 + tl) * k]]), PINK, 6); }
  p.poly(sm([[x - 52 * k, y + 14 * k], [x - 44 * k, y - 34 * k], [x - 4 * k, y - 52 * k], [x + 34 * k, y - 36 * k], [x + 52 * k, y - 12 * k], [x + 96 * k, y - 2 * k], [x + 100 * k, y + 18 * k], [x + 60 * k, y + 30 * k], [x + 18 * k, y + 44 * k], [x - 30 * k, y + 50 * k]]), c.fur, 10);
  p.poly(sm([[x + 98 * k, y + 16 * k], [x + 56 * k, y + 2 * k], [x + 34 * k, y - 6 * k], [x + 10 * k, y - 26 * k], [x - 2 * k, y + 6 * k], [x - 24 * k, y + 26 * k], [x - 14 * k, y + 42 * k], [x + 20 * k, y + 38 * k], [x + 60 * k, y + 25 * k]]), c.light, 0);
  p.ell(x + 98 * k, y + 2 * k, 11 * k, 9 * k, c.metal ? c.dark : INK, 0); // nose
  if (!o.tongue) p.stroke([[x + 92 * k, y + 18 * k], [x + 62 * k, y + 22 * k], [x + 40 * k, y + 16 * k]], 6);
  p.poly([[x - 22 * k, y - 36 * k], [x - (8 - flat * 1.6) * k, y - (106 - flat * 3) * k], [x + 20 * k, y - 38 * k]], c.fur, 9); // near ear
  p.poly([[x - 10 * k, y - 46 * k], [x - (6 - flat * 1.4) * k, y - (86 - flat * 3) * k], [x + 10 * k, y - 44 * k]], c.metal ? c.dark : mix(c.light, PINK, 0.35), 0);
  const ex = x + 24 * k, ey = y - 14 * k;
  if ((o.blink ?? 0) > 0.6 && !c.metal) p.stroke([[ex - 10 * k, ey], [ex + 10 * k, ey + 2 * k]], 7);
  else { p.ell(ex, ey, 10 * k, 11 * k, INK, 0); p.ell(ex + 1 * k, ey, 6.5 * k, 7.5 * k, c.eye, 0); p.ell(ex + 2 * k, ey, 3.4 * k, 4 * k, INK, 0); if (!c.metal) p.ell(ex + 4 * k, ey - 4 * k, 2.6 * k, 2.6 * k, "#fff", 0); }
  if (m === "brave") p.stroke([[ex - 12 * k, ey - 20 * k], [ex + 15 * k, ey - 13 * k]], 8);
  if (o.frost) { p.ell(x + 62 * k, y + 2 * k, 22 * k, 6 * k, "#fbfdff", 0, 0, 360, 12); p.ell(x - 26 * k, y + 34 * k, 18 * k, 9 * k, "#fbfdff", 0, 0, 360, 30); p.ell(ex - 2 * k, ey - 18 * k, 15 * k, 5 * k, "#fbfdff", 0); }
});

const sideDog = (p: Pen, o: DogOpts, c: DogPal) => {
  const run = o.pose === "run", a = (o.ph ?? 0) * Math.PI * 2, hk = o.headK ?? 1;
  const bob = run ? -16 * Math.sin(a + 0.6) : 0, pitch = run ? 0.055 * Math.sin(a - 0.5) : 0, cy = 700 + bob;
  const R = (x: number, y: number): P2 => { const s = Math.sin(pitch), k = Math.cos(pitch); return [290 + (x - 290) * k - (y - 700) * s, cy + (x - 290) * s + (y - 700) * k]; };
  const leg = (hx: number, hy: number, off: number, hind: boolean, near: boolean) => {
    const h = R(hx, hy), S = hind ? 118 : 128, q2 = a + off;
    const f: P2 = run ? [h[0] + (hind ? -6 : 14) + S * Math.sin(q2), 966 - 74 * Math.max(0, Math.cos(q2)) - 14 * Math.max(0, -Math.cos(q2)) * (Math.abs(Math.sin(q2)) > 0.75 ? 1 : 0)] : [hx + (hind ? -10 : 6) + (near ? 0 : hind ? 22 : -20), 966];
    if (!run && o.lift && !hind && near) { f[0] += 46; f[1] -= 80 * o.lift; }
    const j = joint(h, f, hind ? 128 : 118, hind ? 128 : 116, hind ? (run ? 1 : 1) : -1);
    const up = near ? c.fur : c.dark, lo = near ? c.light : mix(c.light, c.dark, 0.4);
    p.line([h, j], up, hind ? 58 : 46); p.line([j, f], lo, 28); p.ell(f[0] + 9, f[1] - 2, 25, 13, lo, 8);
  };
  leg(178, 740, 2.5, true, false); leg(392, 740, -0.7, false, false);
  // the tail curls over the back
  const wag = run ? 14 * Math.sin(a) : 0, tl = [R(140, 678), R(92, 640 + wag), R(74, 580 + wag), R(112, 536 + wag), R(160, 552 + wag)];
  p.line(tl as P2[], c.fur, 52); p.stroke([R(94, 566 + wag), R(116, 548 + wag), R(152, 556 + wag)], 22, c.light);
  // near hind thigh goes under the body outline so the belly line stays clean
  leg(162, 738, 2.9, true, true);
  const B = sm([R(116, 720), R(134, 652), R(210, 628), R(300, 634), R(384, 606), R(446, 600), R(478, 668), R(456, 748), R(400, 786), R(300, 772), R(222, 752), R(160, 776)] as P2[]);
  p.poly(B, c.fur, 11);
  p.clip(B, () => { p.poly(sm([R(470, 640), R(500, 760), R(400, 810), R(280, 800), R(200, 780), R(300, 752), R(396, 740), R(430, 690)] as P2[]), c.light, 0); p.poly(sm([R(130, 640), R(210, 600), R(390, 590), R(380, 640), R(290, 664), R(200, 664)] as P2[]), c.dark, 0); });
  if (c.harness && !c.metal) { // a chest strap, a back strap and the belly band
    p.stroke([R(404, 604), R(436, 690), R(440, 768)] as P2[], 25, INK); p.stroke([R(404, 604), R(436, 690), R(440, 768)] as P2[], 15, c.harness);
    p.stroke([R(300, 630), R(296, 772)] as P2[], 25, INK); p.stroke([R(300, 630), R(296, 772)] as P2[], 15, c.harness);
    p.stroke([R(126, 690), R(300, 664), R(424, 660)] as P2[], 21, INK); p.stroke([R(126, 690), R(300, 664), R(424, 660)] as P2[], 11, c.harness);
  }
  leg(402, 736, 0, false, true);
  // neck ruff, then the head
  const N = sm([R(372, 610), R(420, 540), R(480, 560), R(496, 630), R(470, 700), R(410, 690)] as P2[]); p.poly(N, c.fur, 0);
  p.stroke([R(372, 612), R(396, 572), R(424, 540)] as P2[], 9); p.poly(sm([R(486, 590), R(500, 650), R(472, 720), R(438, 680), R(458, 620)] as P2[]), c.light, 0); p.stroke([R(496, 620), R(496, 660), R(476, 706)] as P2[], 9);
  const hd = R(run ? 462 : 456, run ? 556 : 516); headS(p, o, c, hd[0], hd[1], 0.98 * hk);
  if (c.metal) { p.stroke([R(214, 646), R(300, 650), R(372, 628)] as P2[], 7, "#e8bc7a"); p.stroke([R(420, 556), R(432, 520)] as P2[], 6, "#e8bc7a"); }
};

const frontDog = (p: Pen, o: DogOpts, c: DogPal, back: boolean) => {
  const a = (o.ph ?? 0) * Math.PI * 2, bob = -20 * Math.abs(Math.sin(a)), sw = 8 * Math.sin(a);
  // hind legs, seen past the body
  for (const s of [-1, 1]) { const up = Math.max(0, Math.sin(a + (s > 0 ? 0 : Math.PI) + 0.9)); p.line([[300 + s * 62, 770 + bob], [300 + s * 82, 868 - 20 * up], [300 + s * 74, 962 - 76 * up]], back ? c.fur : c.dark, back ? 44 : 34); p.ell(300 + s * 76, 964 - 76 * up, 26, 14, back ? c.light : mix(c.light, c.dark, 0.35), 8); }
  if (back) {
    p.ell(300 + sw, 730 + bob, 116, 112, c.fur, 11); p.ell(300 + sw, 790 + bob, 62, 50, c.light, 0);
    if (c.harness) { p.stroke([[200 + sw, 700 + bob], [300 + sw, 660 + bob], [400 + sw, 700 + bob]], 25, INK); p.stroke([[200 + sw, 700 + bob], [300 + sw, 660 + bob], [400 + sw, 700 + bob]], 15, c.harness); }
    headF(p, o, c, 300 - sw, 580 + bob, 78, true);
    p.line([[300, 690 + bob], [322 + 1.5 * sw, 630 + bob], [364 + 2 * sw, 590 + bob], [398 + 2 * sw, 630 + bob]], c.fur, 50); p.stroke([[348 + 2 * sw, 598 + bob], [374 + 2 * sw, 594 + bob], [394 + 2 * sw, 622 + bob]], 22, c.light);
    return;
  }
  // the tail over the back, the back, then the chest
  p.line([[330, 640 + bob], [398 - 2 * sw, 590 + bob], [420 - 2 * sw, 640 + bob]], c.fur, 42);
  p.ell(300 + sw, 712 + bob, 118, 112, c.dark, 11);
  const ch = sm([[300 + sw, 612 + bob], [396 + sw, 668 + bob], [404 + sw, 760 + bob], [350 + sw, 836 + bob], [300 + sw, 850 + bob], [250 + sw, 836 + bob], [196 + sw, 760 + bob], [204 + sw, 668 + bob]] as P2[]);
  p.poly(ch, c.fur, 11); p.clip(ch, () => p.ell(300 + sw, 766 + bob, 80, 112, c.light, 0));
  if (c.harness && !c.metal) for (const s of [-1, 1]) { const st: P2[] = [[300 + sw + s * 92, 664 + bob], [300 + sw + s * 46, 776 + bob], [300 + sw, 822 + bob]]; p.stroke(st, 27, INK); p.stroke(st, 17, c.harness); }
  // front legs reaching: one forward and up (a big paw), one pushing
  for (const s of [-1, 1]) { const k = Math.sin(a + (s > 0 ? 0 : Math.PI)), up = Math.max(0, k);
    const f: P2 = [300 + s * (56 + 16 * up), 958 - 128 * up], kn: P2 = [300 + s * (72 + 18 * up), 866 - 66 * up];
    p.line([[300 + s * 62 + sw, 776 + bob], kn], c.fur, 46); p.line([kn, f], c.light, 32); p.ell(f[0], f[1] + 4, 30 + 9 * up, 20 + 12 * up, c.light, 9);
    if (up > 0.45) { p.ell(f[0], f[1] + 11, 12, 9, "#4a3a3e", 0); for (const d of [-15, 0, 15]) p.ell(f[0] + d, f[1] - 6, 5, 5, "#4a3a3e", 0); }
    else for (const d of [-9, 9]) p.stroke([[f[0] + d, f[1] + 6], [f[0] + d, f[1] + 18]], 4); }
  headF(p, o, c, 300 - sw * 0.6, 606 + bob * 1.25, 92 * (o.headK ?? 1));
};

const sitDog = (p: Pen, o: DogOpts, c: DogPal, back: boolean) => {
  const hk = o.headK ?? 1;
  p.line(back ? [[300, 930], [420, 950], [470, 910]] : [[380, 930], [470, 930], [490, 868]], c.fur, 46);
  const B = sm([[300, 610], [380, 660], [424, 780], [432, 900], [390, 962], [300, 968], [210, 962], [168, 900], [176, 780], [220, 660]] as P2[]);
  p.poly(B, c.fur, 11);
  if (back) { p.clip(B, () => p.ell(300, 700, 70, 190, c.dark, 0)); if (c.harness) { p.stroke([[206, 730], [300, 690], [394, 730]], 25, INK); p.stroke([[206, 730], [300, 690], [394, 730]], 15, c.harness); } headF(p, o, c, 300, 560, 92 * hk, true); return; }
  p.clip(B, () => p.poly(sm([[300, 600], [372, 690], [366, 800], [300, 880], [234, 800], [228, 690]] as P2[]), c.light, 0));
  for (const s of [-1, 1]) { p.ell(300 + s * 112, 946, 50, 24, c.light, 9); for (const d of [-14, 6]) p.stroke([[300 + s * 112 + d, 948], [300 + s * 112 + d, 966]], 4); }
  if (c.harness && !c.metal) for (const s of [-1, 1]) { const st: P2[] = [[300 + s * 92, 676], [300 + s * 44, 778], [300, 824]]; p.stroke(st, 27, INK); p.stroke(st, 17, c.harness); }
  for (const s of [-1, 1]) { const up = s > 0 ? (o.lift ?? 0) : 0, f: P2 = [300 + s * (44 + 60 * up), 952 - 190 * up]; p.line([[300 + s * 50, 800], [300 + s * (52 + 40 * up), 876 - 60 * up], f], c.light, 40); p.ell(f[0], f[1] + 4, 33, 20, c.light, 9); for (const d of [-9, 9]) p.stroke([[f[0] + d, f[1] + 6], [f[0] + d, f[1] + 19]], 4); }
  headF(p, o, c, 300, 556, 100 * hk);
};

const lieDog = (p: Pen, o: DogOpts, c: DogPal) => {
  p.line([[470, 900], [540, 930], [480, 958], [380, 956]], c.fur, 44);
  const B = sm([[90, 930], [130, 850], [250, 806], [390, 812], [490, 870], [500, 940], [380, 968], [180, 968]] as P2[]);
  p.poly(B, c.fur, 11); p.clip(B, () => { p.ell(300, 800, 170, 50, c.dark, 0); p.ell(300, 985, 190, 50, c.light, 0); });
  if (c.harness) { p.stroke([[300, 806], [318, 900], [300, 966]], 23, INK); p.stroke([[300, 806], [318, 900], [300, 966]], 13, c.harness); }
  p.line([[210, 940], [110, 954]], c.light, 32); p.ell(96, 956, 30, 16, c.light, 8);
  headF(p, { ...o, blink: 1, tilt: -0.16 }, c, 170, 868, 74);
};

export const drawDog = (o: DogOpts, c: DogPal) => (p: Pen) => {
  if (o.pose === "run" || o.pose === "stand") sideDog(p, o, c);
  else if (o.pose === "runF") frontDog(p, o, c, false);
  else if (o.pose === "runB") frontDog(p, o, c, true);
  else if (o.pose === "lie") lieDog(p, o, c);
  else sitDog(p, o, c, o.pose === "sitB");
};
