// Clothes with cut, seams and folds for the flat card characters (written Dec 25 2026): torsos used to be plain ovals with
// four dots. Call inside the torso clip, after the gradient fill and before the ink ring. Works for any Pen from toon.ts.
type P2 = [number, number];
type PenLike = {
  stroke: (pts: P2[], w: number, col?: string) => void; dot: (x: number, y: number, r: number, col?: string) => void;
  poly: (pts: P2[], fill: string | null, w?: number, col?: string) => void;
};
/** coat: jacket with lapels over a shirt, vest: waistcoat over shirt sleeves, shirt: collar and placket, braces: shirt with
 *  suspenders, uniform: high collar and a row of buttons */
export type Cut = "coat" | "vest" | "shirt" | "braces" | "uniform";
export type Tailor = {
  cx: number; /** half width of the torso */ a: number; /** neck line and hem */ top: number; bot: number; u: number; facing?: number;
  col: string; dark: string; light: string; ink: string; shirt?: string; tie?: string; button?: string; cut?: Cut; pants?: string; seed?: number;
};
const quad = (a: P2, k: P2, b: P2, n = 8): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = 1 - t; return [s * s * a[0] + 2 * s * t * k[0] + t * t * b[0], s * s * a[1] + 2 * s * t * k[1] + t * t * b[1]] as P2; });

export const tailor = (p: PenLike, o: Tailor) => {
  const { a, u, top, bot, col, dark, light, ink } = o, H = bot - top, cx = o.cx + 2 * u * (o.facing ?? 0);
  const cut = o.cut ?? "shirt", shirt = o.shirt ?? "#f6efe0", button = o.button ?? dark;
  const X = (k: number) => cx + k * a, Y = (k: number) => top + k * H;
  const line = 1.5 * u;
  // waistband at the hem: the body ends in trousers, not in a coloured egg
  if (o.pants && cut !== "coat" && cut !== "uniform") {
    p.poly([[X(-1.3), Y(0.86)], ...quad([X(-1.0), Y(0.86)], [X(0), Y(0.895)], [X(1.0), Y(0.86)]), [X(1.3), Y(0.86)], [X(1.3), Y(1.2)], [X(-1.3), Y(1.2)]], o.pants, line, ink);
  }
  // folds: short tapered strokes that start at a seam, darker than the cloth, never symmetrical
  const flip = (o.seed ?? 0) % 2 ? -1 : 1;
  for (const [x0, y0, x1, y1, w] of [[-0.92, 0.34, -0.6, 0.41, 1.5], [0.94, 0.42, 0.66, 0.5, 1.3], [-0.9, 0.6, -0.56, 0.64, 1.6], [0.9, 0.7, 0.6, 0.73, 1.4], [-0.7, 0.76, -0.45, 0.78, 1.1]] as const)
    p.stroke(quad([X(flip * x0), Y(y0)], [X((flip * (x0 + x1)) / 2), Y((y0 + y1) / 2 + 0.03)], [X(flip * x1), Y(y1)]), w * u, dark);
  // a thin light edge along the sun side of the shoulder
  p.stroke(quad([X(-0.86), Y(0.16)], [X(-0.93), Y(0.32)], [X(-0.92), Y(0.52)]), 1.3 * u, light);
  const buttons = (ys: number[], x = 0) => { for (const y of ys) { p.dot(X(x), Y(y), 2.9 * u, ink); p.dot(X(x), Y(y), 2.0 * u, button); } };
  const bow = (y: number) => {
    const c = o.tie ?? "#a02c34";
    for (const s of [-1, 1]) p.poly([[X(0), Y(y)], [X(0) + s * 9 * u, Y(y) - 5 * u], [X(0) + s * 9 * u, Y(y) + 5 * u]], c, line, ink);
    p.dot(X(0), Y(y), 2.8 * u, ink); p.dot(X(0), Y(y), 1.8 * u, c);
  };
  if (cut === "coat" || cut === "vest") {
    const v = cut === "coat" ? 0.56 : 0.42;
    p.poly([[X(-0.36), Y(-0.1)], [X(0.36), Y(-0.1)], [X(0.32), Y(0.12)], [X(0), Y(v)], [X(-0.32), Y(0.12)]], shirt, line, ink);
    p.stroke([[X(0), Y(v)], [X(0), Y(1.1)]], line, ink);
    if (cut === "coat") for (const s of [-1, 1]) // lapels with a notch
      p.poly([[X(s * 0.34), Y(-0.08)], [X(s * 0.62), Y(0.16)], [X(s * 0.46), Y(0.2)], [X(s * 0.56), Y(0.27)], [X(0), Y(v)], [X(s * 0.3), Y(0.12)]], light, line, ink);
    bow(0.09);
    buttons(cut === "coat" ? [0.66, 0.8] : [0.5, 0.62, 0.74], 0.12);
    for (const s of [-1, 1]) p.stroke([[X(s * 0.36), Y(0.7)], [X(s * 0.74), Y(0.68)]], 2 * u, dark); // pocket welts
    if (cut === "coat") p.poly([[X(0.42), Y(0.4)], [X(0.5), Y(0.32)], [X(0.57), Y(0.39)], [X(0.65), Y(0.33)], [X(0.68), Y(0.41)]], shirt, 1.2 * u, ink); // pocket square
  } else if (cut === "uniform") {
    p.poly([[X(-0.4), Y(-0.1)], [X(0.4), Y(-0.1)], [X(0.4), Y(0.1)], [X(-0.4), Y(0.1)]], light, line, ink);
    p.stroke([[X(0), Y(0.1)], [X(0), Y(1.1)]], line, dark);
    buttons([0.22, 0.38, 0.54, 0.7, 0.86]);
    for (const s of [-1, 1]) p.poly([[X(s * 0.3), Y(0.3)], [X(s * 0.72), Y(0.29)], [X(s * 0.7), Y(0.39)], [X(s * 0.51), Y(0.42)], [X(s * 0.31), Y(0.4)]], col, line, dark);
  } else {
    p.stroke([[X(0), Y(0.1)], [X(0), Y(0.86)]], 1.3 * u, dark);
    buttons([0.26, 0.44, 0.62]);
    for (const s of [-1, 1]) p.poly([[X(0), Y(0.12)], [X(s * 0.12), Y(-0.06)], [X(s * 0.46), Y(-0.02)], [X(s * 0.34), Y(0.19)]], light, line, ink); // collar
    if (cut === "braces") for (const s of [-1, 1]) p.stroke(quad([X(s * 0.52), Y(-0.05)], [X(s * 0.5), Y(0.4)], [X(s * 0.42), Y(0.88)]), 4.4 * u, o.tie ?? "#6b4226");
  }
};
