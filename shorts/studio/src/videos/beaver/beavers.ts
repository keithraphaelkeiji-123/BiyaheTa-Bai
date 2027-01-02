// The beavers and the mules, drawn as flat toon cards in the 600 x 1000 design space (soles on y 975), same ink as the people.
import { Pen, mix } from "./toon";
export type BPal = { fur: string; dark: string; light: string; nose: string; grey?: boolean; lash?: boolean };
export type BOpts = { pose: "sit" | "back" | "walk" | "fall" | "gnaw"; ph?: number; blink?: number; eyes?: "open" | "wide" | "half" | "happy" | "angry"; mouth?: "flat" | "smile" | "pant" | "o" | "frown" | "chew"; arms?: "chest" | "up" | "hip" | "cross" | "salute" | "twig"; look?: number; lookY?: number; tilt?: number; sweat?: boolean; pack?: boolean; wet?: boolean };
type P2 = [number, number];
const INK = "#241726", TAIL = "#5a4650";
export const GERO: BPal = { fur: "#8a5c3a", dark: "#5e3c28", light: "#d8c4a8", nose: "#2a1c24", grey: true };
export const BVR: BPal[] = [
  { fur: "#9a5e34", dark: "#6c3e24", light: "#dcae7c", nose: "#2a1c24" }, { fur: "#7e4c30", dark: "#58331f", light: "#c89a70", nose: "#2a1c24" }, { fur: "#a87040", dark: "#7a4c2a", light: "#e8c08c", nose: "#2a1c24" }];
export const FEM: BPal[] = [{ fur: "#b87a4a", dark: "#865230", light: "#f0cc9c", nose: "#4a2830", lash: true }, { fur: "#9a5a3c", dark: "#6e3c28", light: "#e0ac84", nose: "#4a2830", lash: true }, { fur: "#c48a50", dark: "#8e5e34", light: "#f4d8a8", nose: "#4a2830", lash: true }];
const sm = (pts: P2[], n = 6): P2[] => { const o: P2[] = [], L = pts.length;
  for (let i = 0; i < L; i++) { const a = pts[(i + L - 1) % L], b = pts[i], c = pts[(i + 1) % L], d = pts[(i + 2) % L];
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); o.push([f(0), f(1)]); } }
  return o; };
const withRot = (p: Pen, x: number, y: number, a: number, f: () => void) => { const g = p.g; g.save(); g.translate(x, y); g.rotate(a); g.translate(-x, -y); f(); g.restore(); };
/** the flat scaly paddle, root at (x, y), pointing along angle a */
const tail = (p: Pen, x: number, y: number, a: number, L = 250, w = 74) => withRot(p, x, y, a, () => { const T = sm([[x, y - 26], [x + L * 0.4, y - w], [x + L * 0.85, y - w * 0.8], [x + L, y], [x + L * 0.85, y + w * 0.8], [x + L * 0.4, y + w], [x, y + 26]]);
  p.poly(T, TAIL, 11); p.clip(T, () => { for (let k = 1; k < 7; k++) { p.stroke([[x + k * L * 0.14, y - w], [x + k * L * 0.14 - 60, y + w]], 4, "#3c2c38"); p.stroke([[x + k * L * 0.14, y + w], [x + k * L * 0.14 - 60, y - w]], 4, "#3c2c38"); } }); });
const paw = (p: Pen, x: number, y: number, c: BPal, r = 28) => { p.ell(x, y, r, r * 0.86, c.dark, 9); for (const d of [-0.4, 0.1, 0.6]) p.stroke([[x + d * r, y + r * 0.2], [x + d * r, y + r * 0.72]], 4); };
const foot = (p: Pen, x: number, y: number, s: number) => p.poly([[x - s * 26, y - 22], [x + s * 40, y - 26], [x + s * 96, y - 4], [x + s * 88, y + 14], [x - s * 26, y + 14]], "#5a3e3a", 9);

const headF = (p: Pen, o: BOpts, c: BPal, cx: number, cy: number, r: number, back = false) => withRot(p, cx, cy + r, o.tilt ?? 0, () => {
  for (const s of [-1, 1]) { p.ell(cx + s * r * 0.82, cy - r * 0.62, r * 0.27, r * 0.27, c.dark, 10); if (!back) p.ell(cx + s * r * 0.81, cy - r * 0.6, r * 0.12, r * 0.13, mix(c.light, "#c87a70", 0.5), 0); }
  const H = sm([[cx, cy - r * 0.96], [cx + r * 0.7, cy - r * 0.76], [cx + r * 0.98, cy - r * 0.1], [cx + r * 1.08, cy + r * 0.42], [cx + r * 0.7, cy + r * 0.88], [cx, cy + r * 0.98], [cx - r * 0.7, cy + r * 0.88], [cx - r * 1.08, cy + r * 0.42], [cx - r * 0.98, cy - r * 0.1], [cx - r * 0.7, cy - r * 0.76]]);
  p.poly(H, c.fur, 12); if (back) { p.clip(H, () => p.ell(cx, cy - r * 0.5, r * 0.5, r * 0.6, c.dark, 0)); return; }
  p.clip(H, () => { p.ell(cx, cy - r * 1.02, r * 0.62, r * 0.4, c.dark, 0); if (c.grey) for (const s of [-1, 1]) p.ell(cx + s * r * 1.02, cy + r * 0.5, r * 0.36, r * 0.46, "#c8b8a4", 0); });
  const lk = (o.look ?? 0) * r * 0.14, ly = (o.lookY ?? 0) * r * 0.12, e = o.eyes ?? "open", bl = o.blink ?? 0;
  for (const s of [-1, 1]) { const x = cx + s * r * 0.42 + lk * 0.5, y = cy - r * 0.26 + ly * 0.4, rr = r * (e === "wide" ? 0.3 : 0.24);
    if (e === "happy" || bl > 0.8) { if (e === "happy") p.arc(x, y + r * 0.08, r * 0.19, r * 0.19, 200, 340, 11); else p.arc(x, y - r * 0.04, r * 0.2, r * 0.13, 20, 160, 10); }
    else { const E: P2[] = []; for (let k = 0; k < 24; k++) E.push([x + rr * Math.cos((k / 24) * 6.2832), y + rr * 1.12 * Math.sin((k / 24) * 6.2832)]);
      p.poly(E, "#fffdf6", 8); p.clip(E, () => { p.ell(x + lk, y + ly, rr * (e === "wide" ? 0.38 : 0.6), rr * (e === "wide" ? 0.42 : 0.66), "#1c1220", 0); p.ell(x + lk + rr * 0.2, y + ly - rr * 0.26, rr * 0.18, rr * 0.18, "#ffffff", 0);
        const lid = Math.max(e === "half" ? 0.48 : 0, bl * 0.9); if (lid) { p.poly([[x - rr * 1.4, y - rr * 1.5], [x + rr * 1.4, y - rr * 1.5], [x + rr * 1.4, y - rr * 1.12 + 2.24 * rr * lid], [x - rr * 1.4, y - rr * 1.12 + 2.24 * rr * lid]], c.dark, 7); }
        if (e === "angry") p.poly([[x - rr * 1.5, y - rr * 1.6], [x + rr * 1.5, y - rr * 1.6], [x + rr * 1.4, y - rr * (s > 0 ? 1.0 : 0.05)], [x - rr * 1.4, y - rr * (s > 0 ? 0.05 : 1.0)]], c.dark, 7); }); }
    const by = y - rr * 1.5 - (e === "wide" ? r * 0.12 : 0), inn = e === "angry" ? r * 0.12 : e === "wide" ? -r * 0.07 : 0;
    p.stroke([[x - s * r * 0.17, by + inn], [x + s * r * 0.17, by - inn * 0.4 + r * 0.03]], c.grey ? 19 : 11, c.grey ? "#cfc2b2" : INK);
    if (c.lash) for (const d of [0, 1]) p.stroke([[x + s * rr * (0.75 + 0.2 * d), y - rr * (0.75 - 0.4 * d)], [x + s * rr * (1.3 + 0.2 * d), y - rr * (1.2 - 0.5 * d)]], 7); }
  // muzzle, nose, teeth
  const mx = cx + lk, my = cy + r * 0.36, m = o.mouth ?? "flat", ch = m === "chew" ? r * 0.05 * Math.sin((o.ph ?? 0) * 12.566) : 0, open = m === "pant" || m === "o";
  if (open) { p.ell(mx, my + r * 0.4, r * 0.24, r * (m === "o" ? 0.3 : 0.24), "#5a2030", 9); if (m === "pant") p.ell(mx, my + r * 0.62, r * 0.15, r * 0.2, "#ee7f92", 7); }
  for (const s of [-1, 1]) p.poly([[mx, my + r * 0.2], [mx + s * r * 0.17, my + r * 0.2], [mx + s * r * 0.16, my + r * (0.56 + ch / r)], [mx + s * r * 0.01, my + r * (0.58 + ch / r)]], "#fff3cc", 7);
  p.poly(sm([[mx, my - r * 0.2], [mx + r * 0.42, my - r * 0.06], [mx + r * 0.46, my + r * 0.2], [mx + r * 0.2, my + r * 0.34 + ch], [mx, my + r * 0.26 + ch], [mx - r * 0.2, my + r * 0.34 + ch], [mx - r * 0.46, my + r * 0.2], [mx - r * 0.42, my - r * 0.06]]), c.grey ? "#e6dccc" : c.light, 9);
  p.poly(sm([[mx - r * 0.2, my - r * 0.2], [mx, my - r * 0.26], [mx + r * 0.2, my - r * 0.2], [mx + r * 0.1, my + r * 0.02], [mx, my + r * 0.06], [mx - r * 0.1, my + r * 0.02]]), c.nose, 6); p.ell(mx - r * 0.06, my - r * 0.16, r * 0.05, r * 0.03, "#8a7a86", 0);
  if (m === "smile" || m === "frown") for (const s of [-1, 1]) p.stroke(m === "smile" ? [[mx + s * r * 0.4, my + r * 0.22], [mx + s * r * 0.54, my + r * 0.1]] : [[mx + s * r * 0.36, my + r * 0.28], [mx + s * r * 0.5, my + r * 0.4]], 9);
  for (const s of [-1, 1]) for (const d of [0, 1]) p.stroke([[mx + s * r * 0.36, my + r * (0.06 + 0.1 * d)], [mx + s * r * 0.86, my + r * (-0.02 + 0.2 * d)]], 3.5, "#3a2830");
  if (o.sweat) for (const [x, y] of [[-0.95, -0.55], [1.02, -0.3], [0.62, -1.02]] as const) p.poly(sm([[cx + x * r, cy + y * r - 24], [cx + x * r + 13, cy + y * r + 4], [cx + x * r, cy + y * r + 16], [cx + x * r - 13, cy + y * r + 4]]), "#9ad4f4", 6);
});

const arms = (p: Pen, o: BOpts, c: BPal, y0: number) => { const a = o.arms ?? "chest";
  for (const s of [-1, 1]) { const sh: P2 = [300 + s * 122, y0]; let el: P2, h: P2;
    if (a === "up") { el = [300 + s * 196, y0 - 50]; h = [300 + s * 206, y0 - 150]; } else if (a === "hip") { el = [300 + s * 204, y0 + 70]; h = [300 + s * 134, y0 + 120]; }
    else if (a === "cross") { el = [300 + s * 146, y0 + 92]; h = [300 - s * 44, y0 + 72 + s * 14]; } else if (a === "salute" && s > 0) { el = [300 + 216, y0 - 34]; h = [300 + 104, y0 - 206]; }
    else { el = [300 + s * 142, y0 + 86]; h = [300 + s * 44, y0 + 66]; }
    p.line([sh, el, h], c.dark, 40); paw(p, h[0], h[1], c); }
  if (a === "twig") { p.line([[190, y0 + 74], [420, y0 + 48]], "#a87440", 18); p.ell(430, y0 + 30, 34, 16, "#7ab04a", 7); p.ell(404, y0 + 20, 26, 14, "#8ac05a", 7); } };

const front = (p: Pen, o: BOpts, c: BPal, back: boolean) => {
  const fall = o.pose === "fall";
  if (!back) tail(p, 400, fall ? 860 : 930, fall ? 0.9 : -0.1, 190, 62);
  if (fall) for (const s of [-1, 1]) { p.line([[300 + s * 70, 850], [300 + s * 136, 930]], c.dark, 50); foot(p, 300 + s * 140, 950, s); }
  const B = sm([[300, 560], [400, 610], [448, 740], [460, 880], [400, 966], [300, 974], [200, 966], [140, 880], [152, 740], [200, 610]]);
  p.poly(B, c.fur, 12);
  if (back) { p.clip(B, () => p.ell(300, 700, 80, 220, c.dark, 0)); p.poly(sm([[272, 850], [240, 930], [236, 1000], [364, 1000], [360, 930], [328, 850]]), TAIL, 11); headF(p, o, c, 300, 500, 128, true); return; }
  p.clip(B, () => { p.ell(300, 850, 112, 170, c.light, 0); if (o.wet) for (const x of [190, 250, 350, 410]) p.stroke([[x, 700], [x - 6, 780]], 8, c.dark); });
  for (const x of [270, 300, 330]) p.stroke([[x, 880], [x - 4, 906]], 5, c.fur);
  if (o.pack) for (const s of [-1, 1]) { p.stroke([[300 + s * 118, 612], [300 + s * 84, 760], [300 + s * 118, 900]], 34, INK); p.stroke([[300 + s * 118, 612], [300 + s * 84, 760], [300 + s * 118, 900]], 22, "#a8a070"); }
  if (o.pack) { p.stroke([[204, 742], [396, 742]], 34, INK); p.stroke([[204, 742], [396, 742]], 22, "#a8a070"); p.poly([[276, 720], [324, 720], [324, 764], [276, 764]], "#d8b050", 7); }
  if (!fall) for (const s of [-1, 1]) foot(p, 300 + s * 70, 958, s);
  if (o.arms !== "salute" && o.arms !== "cross") arms(p, o, c, 680);
  headF(p, o, c, 300, 490, 132);
  if (o.arms === "salute" || o.arms === "cross") arms(p, o, c, 680);
};

const headS = (p: Pen, o: BOpts, c: BPal, cx: number, cy: number, r: number) => { const e = o.eyes ?? "open", m = o.mouth ?? "flat", ch = m === "chew" ? 7 * Math.sin((o.ph ?? 0) * 12.566) : 0;
  p.poly([[cx + r * 0.94, cy + r * 0.3], [cx + r * 1.14, cy + r * 0.3], [cx + r * 1.12, cy + r * 0.72 + ch], [cx + r * 0.94, cy + r * 0.72 + ch]], "#fff3cc", 7);
  const H = sm([[cx - r * 0.8, cy - r * 0.5], [cx - r * 0.1, cy - r * 0.92], [cx + r * 0.62, cy - r * 0.62], [cx + r * 1.18, cy - r * 0.12], [cx + r * 1.26, cy + r * 0.26], [cx + r * 0.7, cy + r * 0.62 + ch * 0.5], [cx - r * 0.2, cy + r * 0.86], [cx - r * 0.9, cy + r * 0.4]]);
  p.poly(H, c.fur, 12); p.clip(H, () => { p.ell(cx + r * 1.0, cy + r * 0.24, r * 0.46, r * 0.36, c.grey ? "#e6dccc" : c.light, 0); p.ell(cx - r * 0.2, cy - r * 0.9, r * 0.6, r * 0.26, c.dark, 0); });
  p.ell(cx - r * 0.42, cy - r * 0.62, r * 0.25, r * 0.26, c.dark, 10); p.ell(cx + r * 1.2, cy - r * 0.06, r * 0.17, r * 0.14, c.nose, 6);
  const x = cx + r * 0.36, y = cy - r * 0.18; if (e === "happy" || (o.blink ?? 0) > 0.8) p.arc(x, y, r * 0.17, r * 0.15, 200, 340, 10); else { p.ell(x, y, r * 0.2, r * 0.24, "#fffdf6", 8); p.ell(x + r * 0.06, y + r * 0.02, r * 0.1, r * 0.13, "#1c1220", 0); }
  p.stroke([[x - r * 0.18, y - r * 0.38], [x + r * 0.2, y - r * (e === "wide" ? 0.46 : 0.34)]], c.grey ? 17 : 10, c.grey ? "#cfc2b2" : INK);
  for (const d of [0, 1]) p.stroke([[cx + r * 0.86, cy + r * (0.24 + 0.1 * d)], [cx + r * 0.46, cy + r * (0.3 + 0.18 * d)]], 3.5, "#3a2830"); };
const walk = (p: Pen, o: BOpts, c: BPal) => { const a = (o.ph ?? 0) * 6.2832, b = 9 * Math.sin(a * 2);
  tail(p, 150, 900 + b * 0.5, 3.02 + 0.1 * Math.sin(a), 140, 46);
  const leg = (x: number, off: number, near: boolean) => { const s = Math.sin(a + off), up = Math.max(0, Math.cos(a + off)); p.line([[x, 880 + b], [x + 34 * s, 958 - 26 * up]], near ? c.dark : mix(c.dark, INK, 0.3), 42); p.ell(x + 34 * s + 14, 962 - 26 * up, 32, 14, "#5a3e3a", 8); };
  leg(214, 3.1, false); leg(396, 0.2, false);
  const B = sm([[120, 880 + b], [140, 760 + b], [250, 690 + b], [370, 720 + b], [450, 780 + b], [440, 890 + b], [330, 936 + b], [190, 936 + b]]); p.poly(B, c.fur, 12); p.clip(B, () => { p.ell(320, 950 + b, 170, 52, c.light, 0); p.ell(250, 690 + b, 120, 32, c.dark, 0); });
  leg(190, 0, true); leg(376, 3.3, true); headS(p, o, c, 452, 760 + b * 1.4, 100); };
const gnaw = (p: Pen, o: BOpts, c: BPal) => { // sitting up in profile, working on something to the right
  const k = 8 * Math.sin((o.ph ?? 0) * 12.566); tail(p, 160, 936, 3.0, 150, 46);
  const B = sm([[290, 590], [390, 660], [420, 800], [400, 940], [290, 972], [170, 960], [130, 850], [180, 680]]); p.poly(B, c.fur, 12); p.clip(B, () => p.ell(408, 820, 70, 150, c.light, 0));
  foot(p, 330, 958, 1); headS(p, o, c, 330 + k, 540, 112); p.line([[330, 700], [420, 730], [480 + k, 690]], c.dark, 40); paw(p, 484 + k, 688, c); };
export const drawBeaver = (o: BOpts, c: BPal) => (p: Pen) => { if (o.pose === "walk") walk(p, o, c); else if (o.pose === "gnaw") gnaw(p, o, c); else front(p, o, c, o.pose === "back"); };

/** a pack mule in profile, facing right; canvas space 1000 x 900 (hooves y 870), panic = rearing up with wild eyes */
export const drawMule = (ph: number, panic: number, coat: string) => (p: Pen) => {
  const a = ph * 6.2832, dk = mix(coat, INK, 0.4), lt = "#e6d8c0", g = p.g; g.save(); if (panic) { g.translate(250, 860); g.rotate(-0.5 * panic + 0.05 * Math.sin(a * 2)); g.translate(-250, -860); }
  const leg = (x: number, off: number, near: boolean, fore: boolean) => { const s = Math.sin(a + off), up = Math.max(0, Math.cos(a + off)), c = near ? coat : dk;
    const k: P2 = panic && fore ? [x + 100, 600 + 40 * s] : [x + 20 * s + 10, 690], f: P2 = panic && fore ? [x + 90 + 60 * s, 720] : [x + 58 * s, 852 - 40 * up]; p.line([[x, 540], k], c, 60); p.line([k, f], c, 38); p.line([[f[0], f[1] - 24], f], near ? lt : dk, 38); p.poly([[f[0] - 26, f[1]], [f[0] + 26, f[1]], [f[0] + 34, f[1] + 22], [f[0] - 26, f[1] + 22]], "#2e2430", 8); };
  leg(250, 2.4, false, false); leg(610, -0.6, false, true); p.line([[150, 460], [104, 560 + 20 * Math.sin(a)], [110, 640 + 26 * Math.sin(a)]], coat, 16); p.ell(110, 664 + 26 * Math.sin(a), 24, 44, dk, 9);
  const B = sm([[140, 480], [190, 370], [400, 380], [600, 350], [700, 400], [690, 560], [560, 640], [360, 660], [190, 610]]); p.poly(B, coat, 13); p.clip(B, () => p.ell(420, 680, 260, 70, lt, 0));
  leg(220, 0, true, false); leg(640, 3.0, true, true);
  const hy = 14 * Math.sin(a), N = sm([[590, 440], [700, 240 + hy], [800, 190 + hy], [830, 270 + hy], [740, 520]]); p.poly(N, coat, 13);
  p.poly([[600, 372], [690, 210 + hy], [742, 150 + hy], [768, 196 + hy], [650, 372]], "#2e2430", 9);
  for (const d of [0, 1]) p.poly(sm([[742 + d * 34, 190 + hy], [panic ? 660 + d * 20 : 730 + d * 50, 60 + hy], [panic ? 690 + d * 22 : 768 + d * 50, 40 + hy], [790 + d * 30, 190 + hy]]), d ? coat : dk, 11);
  const H = sm([[744, 180 + hy], [840, 170 + hy], [940, 270 + hy], [970, 340 + hy], [920, 384 + hy], [830, 330 + hy], [760, 300 + hy]]); p.poly(H, coat, 13); p.clip(H, () => p.ell(960, 350 + hy, 74, 56, lt, 0)); p.ell(950, 312 + hy, 8, 11, INK, 0);
  if (panic) { p.poly(sm([[880, 376 + hy], [940, 396 + hy], [900, 430 + hy], [850, 390 + hy]]), "#8a3040", 9); for (const x of [900, 922]) p.poly([[x, 376 + hy], [x + 18, 380 + hy], [x + 16, 402 + hy], [x, 398 + hy]], "#fff6e0", 5); }
  p.ell(836, 236 + hy, panic ? 30 : 22, panic ? 32 : 22, "#fffdf6", 9); p.ell(842, 238 + hy, panic ? 9 : 12, panic ? 9 : 13, INK, 0); if (!panic) p.poly([[808, 206 + hy], [866, 206 + hy], [866, 232 + hy], [808, 228 + hy]], coat, 7);
  p.stroke([[770, 290 + hy], [880, 236 + hy], [890, 360 + hy]], 11, "#7a3a2a"); g.restore(); };
