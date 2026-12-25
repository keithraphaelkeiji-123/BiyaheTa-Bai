// Sleeves and hands for everybody in this film: a thick-lined sleeve with a cuff and a real hand that closes round what it holds.
import { Pen } from "./toon";
export type P2 = [number, number];
export type Pose = "fist" | "open" | "point" | "wood";
export const INKH = "#1e1226";
export const bow = (a: P2, c: P2, b: P2, n = 16): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]] as P2; });
/** elbow of an arm of length L between two points; bend 1 or -1 picks the side */
export const elbow = (a: P2, b: P2, L: number, bend: number): P2 => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(1e-3, Math.hypot(dx, dy)), h = Math.sqrt(Math.max(0, (L / 2) ** 2 - (d / 2) ** 2)); return [(a[0] + b[0]) / 2 - (dy / d) * h * bend, (a[1] + b[1]) / 2 + (dx / d) * h * bend]; };
/** the hand alone at (x, y), pointing along dir; k = 1 is Max's hand (sleeve 38 wide); t = side of the thumb */
export const hand = (p: Pen, ha: P2, dir: number, k: number, pose: Pose, skin: string, t = 1, cuff = "#fff3de") => {
  const at = (r: number, w: number): P2 => [ha[0] + (Math.cos(dir) * r - Math.sin(dir) * w * t) * k, ha[1] + (Math.sin(dir) * r + Math.cos(dir) * w * t) * k];
  const f: [P2, P2][] = pose === "open" ? [[at(16, -13), at(44, -27)], [at(18, -5), at(53, -9)], [at(18, 5), at(52, 10)], [at(16, 13), at(40, 27)], [at(8, 16), at(16, 41)]]
    : pose === "point" ? [[at(14, -12), at(62, -12)], [at(14, 0), at(32, 0)], [at(14, 12), at(29, 12)], [at(8, 14), at(20, 25)]]
    : pose === "wood" ? [[at(18, -12), at(58, -14)], [at(18, 0), at(64, 0)], [at(18, 12), at(58, 14)], [at(8, 14), at(30, 32)]]
    : [[at(14, -12), at(32, -12)], [at(14, 0), at(36, 0)], [at(14, 12), at(32, 12)], [at(8, 14), at(20, 25)]];
  for (const pass of [0, 1]) { p.ell(...at(14, 0), (pass ? 22 : 33) * k, (pass ? 22 : 33) * k, pass ? skin : INKH, 0); for (const [u, v] of f) p.stroke([u, v], (pass ? 15 : 37) * k, pass ? skin : INKH); }
  if (pose !== "open") for (const w of [-6, 6]) p.stroke([at(24, w), at(40, w)], 4 * k, INKH);
  p.stroke([at(-7, -21), at(-7, 21)], 20 * k, INKH); p.stroke([at(-7, -19), at(-7, 19)], 9 * k, cuff);
};
/** fingers wrapped over an upright thing (candle, lever, chessman) at (x, y): draw the thing first, then this. side = where the palm is */
export const wrap = (p: Pen, x: number, y: number, side: number, k: number, skin: string) => {
  const F: [P2, P2][] = [-15, 0, 15].map((w) => [[x + side * 20 * k, y + w * k], [x - side * 13 * k, y + (w + 2) * k]] as [P2, P2]), th: P2[] = bow([x + side * 18 * k, y - 20 * k], [x + side * 2 * k, y - 38 * k], [x - side * 9 * k, y - 29 * k]);
  for (const pass of [0, 1]) { p.stroke(th, (pass ? 13 : 27) * k, pass ? skin : INKH); for (const s of F) p.stroke(s, (pass ? 14 : 28) * k, pass ? skin : INKH); }
  for (const w of [-7.5, 7.5]) p.stroke([[x + side * 14 * k, y + w * k], [x - side * 11 * k, y + (w + 2) * k]], 3.6 * k, INKH);
};
export type ArmO = { w: number; lit: string; skin: string; cuff?: string; pose?: Pose; dir?: number; t?: number };
export const drawArm = (p: Pen, sh: P2, el: P2, ha: P2, o: ArmO) => {
  const pts = bow(sh, [2 * el[0] - (sh[0] + ha[0]) / 2, 2 * el[1] - (sh[1] + ha[1]) / 2], ha), k = o.w / 38;
  p.stroke(pts, o.w + 26 * k, INKH); p.stroke(pts, o.w, o.lit);
  const q = pts[pts.length - 3]; hand(p, ha, o.dir ?? Math.atan2(ha[1] - q[1], ha[0] - q[0]), k, o.pose ?? "fist", o.skin, o.t ?? 1, o.cuff);
};
