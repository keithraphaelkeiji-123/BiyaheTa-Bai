// Clothes with cut, seams and folds for the flat card characters (written Dec 25 2026): torsos used to be plain ovals with
// four dots. Call inside the torso clip, after the gradient fill and before the ink ring. Works for any Pen from toon.ts.
type P2 = [number, number];
type PenLike = {
  stroke: (pts: P2[], w: number, col?: string) => void; dot: (x: number, y: number, r: number, col?: string) => void;
  poly: (pts: P2[], fill: string | null, w?: number, col?: string) => void;
};
/** coat: jacket, wing shirt and bow tie (1800s to 1910s), suit: jacket and long tie (1920 on), frock: open 1700s coat over a
 *  waistcoat and cravat, vest: waistcoat, shirt: collar and placket, braces: shirt with suspenders, uniform: high collar and
 *  buttons, tunic: laced neck slit (medieval, peasants), sweater: ribbed neck and hem, tee: round neck, singlet: running vest,
 *  overall: work suit with a zip and chest pockets, plain: folds only */
export type Cut = "coat" | "suit" | "frock" | "vest" | "shirt" | "braces" | "uniform" | "tunic" | "sweater" | "tee" | "singlet" | "overall" | "plain";
const TROUSERS = new Set<Cut>(["shirt", "braces", "vest", "tee", "sweater", "singlet"]);
export type Tailor = {
  cx: number; /** half width of the torso */ a: number; /** neck line and hem */ top: number; bot: number; u: number; facing?: number;
  col: string; dark: string; light: string; ink: string; shirt?: string; tie?: string; button?: string; cut?: Cut; pants?: string; seed?: number; skin?: string;
};
const quad = (a: P2, k: P2, b: P2, n = 8): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = 1 - t; return [s * s * a[0] + 2 * s * t * k[0] + t * t * b[0], s * s * a[1] + 2 * s * t * k[1] + t * t * b[1]] as P2; });

export const tailor = (p: PenLike, o: Tailor) => {
  const { a, u, top, bot, col, dark, light, ink } = o, H = bot - top, cx = o.cx + 2 * u * (o.facing ?? 0);
  const cut = o.cut ?? "shirt", shirt = o.shirt ?? "#f6efe0", button = o.button ?? dark;
  const X = (k: number) => cx + k * a, Y = (k: number) => top + k * H;
  const line = 1.5 * u;
  // waistband at the hem: the body ends in trousers, not in a coloured egg
  if (o.pants && TROUSERS.has(cut)) {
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
  const long = () => { // long tie: knot and blade
    const c = o.tie ?? "#8a2c34";
    p.poly([[X(-0.09), Y(0.03)], [X(0.09), Y(0.03)], [X(0.05), Y(0.11)], [X(-0.05), Y(0.11)]], c, line, ink);
    p.poly([[X(-0.05), Y(0.11)], [X(0.05), Y(0.11)], [X(0.1), Y(0.46)], [X(0), Y(0.55)], [X(-0.1), Y(0.46)]], c, line, ink);
  };
  if (cut === "coat" || cut === "vest" || cut === "suit") {
    const v = cut === "vest" ? 0.42 : 0.56;
    p.poly([[X(-0.36), Y(-0.1)], [X(0.36), Y(-0.1)], [X(0.32), Y(0.12)], [X(0), Y(v)], [X(-0.32), Y(0.12)]], shirt, line, ink);
    if (cut === "suit") long();
    p.stroke([[X(0), Y(v)], [X(0), Y(1.1)]], line, ink);
    if (cut !== "vest") for (const s of [-1, 1]) // lapels with a notch
      p.poly([[X(s * 0.34), Y(-0.08)], [X(s * 0.62), Y(0.16)], [X(s * 0.46), Y(0.2)], [X(s * 0.56), Y(0.27)], [X(0), Y(v)], [X(s * 0.3), Y(0.12)]], light, line, ink);
    if (cut !== "suit") bow(0.09);
    buttons(cut === "vest" ? [0.5, 0.62, 0.74] : [0.66, 0.8], 0.12);
    for (const s of [-1, 1]) p.stroke([[X(s * 0.36), Y(0.7)], [X(s * 0.74), Y(0.68)]], 2 * u, dark); // pocket welts
    if (cut === "coat") p.poly([[X(0.42), Y(0.4)], [X(0.5), Y(0.32)], [X(0.57), Y(0.39)], [X(0.65), Y(0.33)], [X(0.68), Y(0.41)]], shirt, 1.2 * u, ink); // pocket square
  } else if (cut === "frock") {
    p.poly([[X(-0.4), Y(-0.1)], [X(0.4), Y(-0.1)], [X(0.34), Y(0.5)], [X(0.46), Y(1.2)], [X(-0.46), Y(1.2)], [X(-0.34), Y(0.5)]], shirt, line, ink); // waistcoat
    p.stroke([[X(0), Y(0.2)], [X(0), Y(0.98)]], 1.2 * u, dark); buttons([0.34, 0.48, 0.62, 0.76]);
    for (const s of [-1, 1]) for (const y of [0.24, 0.42, 0.6]) { p.stroke([[X(s * 0.44), Y(y)], [X(s * 0.66), Y(y)]], 1.7 * u, light); p.dot(X(s * 0.68), Y(y), 2 * u, button); } // buttonholes on the facings
    p.poly([[X(-0.24), Y(-0.06)], [X(0.24), Y(-0.06)], [X(0.17), Y(0.13)], [X(0.2), Y(0.27)], [X(0.06), Y(0.23)], [X(0), Y(0.3)], [X(-0.07), Y(0.23)], [X(-0.2), Y(0.27)], [X(-0.17), Y(0.13)]], "#fbf7ec", line, ink); // cravat
  } else if (cut === "tunic") {
    p.poly([[X(-0.3), Y(-0.1)], [X(0.3), Y(-0.1)], [X(0.1), Y(0.14)], [X(0), Y(0.36)], [X(-0.1), Y(0.14)]], dark, line, ink);
    for (const y of [0.12, 0.2, 0.28]) p.stroke([[X(-0.11), Y(y)], [X(0.11), Y(y + 0.05)]], 1.4 * u, light);
    p.stroke(quad([X(-1), Y(0.93)], [X(0), Y(0.97)], [X(1), Y(0.93)]), 2 * u, dark);
  } else if (cut === "sweater") {
    p.poly([[X(-0.42), Y(-0.1)], [X(0.42), Y(-0.1)], [X(0.4), Y(0.1)], [X(0), Y(0.15)], [X(-0.4), Y(0.1)]], light, line, ink);
    for (const k of [-0.24, -0.08, 0.08, 0.24]) p.stroke([[X(k), Y(-0.04)], [X(k), Y(0.12)]], 1.2 * u, dark);
    for (let k = -0.85; k < 0.9; k += 0.17) p.stroke([[X(k), Y(0.78)], [X(k), Y(0.85)]], 1.2 * u, dark);
  } else if (cut === "tee" || cut === "singlet") {
    const w = cut === "singlet" ? 0.5 : 0.36, d = cut === "singlet" ? 0.3 : 0.17;
    if (o.skin) p.poly([[X(-w), Y(-0.1)], ...quad([X(-w), Y(-0.02)], [X(0), Y(2 * d)], [X(w), Y(-0.02)], 12), [X(w), Y(-0.1)]], o.skin, line, ink);
    p.stroke(quad([X(-w), Y(0.02)], [X(0), Y(2 * d + 0.06)], [X(w), Y(0.02)], 12), 1.6 * u, dark);
  } else if (cut === "overall") {
    p.stroke([[X(0), Y(0.14)], [X(0), Y(1.1)]], 2.2 * u, dark); p.stroke([[X(0), Y(0.14)], [X(0), Y(0.5)]], 0.9 * u, light);
    for (const s of [-1, 1]) {
      p.poly([[X(0), Y(0.14)], [X(s * 0.14), Y(-0.06)], [X(s * 0.48), Y(-0.02)], [X(s * 0.34), Y(0.2)]], light, line, ink);
      p.poly([[X(s * 0.24), Y(0.34)], [X(s * 0.66), Y(0.33)], [X(s * 0.64), Y(0.52)], [X(s * 0.25), Y(0.53)]], col, line, dark);
    }
    p.stroke(quad([X(-1), Y(0.72)], [X(0), Y(0.75)], [X(1), Y(0.72)]), 2 * u, dark);
  } else if (cut !== "plain") {
    if (cut === "uniform") {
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
  }
};

/** the same clothes seen from the side, front edge at +x */
export const tailorSide = (p: PenLike, o: Tailor) => {
  const { a, u, top, bot, dark, light, ink } = o, H = bot - top, cut = o.cut ?? "shirt", line = 1.5 * u, shirt = o.shirt ?? "#f6efe0", button = o.button ?? dark;
  const X = (k: number) => o.cx + k * a, Y = (k: number) => top + k * H;
  if (o.pants && TROUSERS.has(cut)) p.poly([[X(-1.3), Y(0.86)], [X(0), Y(0.885)], [X(1.3), Y(0.86)], [X(1.3), Y(1.2)], [X(-1.3), Y(1.2)]], o.pants, line, ink);
  for (const [x0, y0, x1, y1] of [[-0.9, 0.4, -0.5, 0.46], [-0.88, 0.66, -0.45, 0.7], [0.1, 0.78, 0.5, 0.74]] as const) p.stroke(quad([X(x0), Y(y0)], [X((x0 + x1) / 2), Y((y0 + y1) / 2 + 0.03)], [X(x1), Y(y1)]), 1.5 * u, dark);
  if (cut === "coat" || cut === "suit" || cut === "vest" || cut === "frock") {
    p.poly([[X(0.35), Y(-0.1)], [X(1.3), Y(-0.1)], [X(1.3), Y(0.5)], [X(0.82), Y(0.5)]], shirt, line, ink);
    p.poly([[X(0.86), Y(0.06)], [X(1.2), Y(0.04)], [X(1.2), Y(cut === "suit" ? 0.48 : 0.16)], [X(0.9), Y(cut === "suit" ? 0.44 : 0.15)]], cut === "frock" ? "#fbf7ec" : o.tie ?? "#a02c34", line, ink);
    if (cut !== "vest") p.poly([[X(0.3), Y(-0.08)], [X(0.18), Y(0.18)], [X(0.4), Y(0.2)], [X(0.32), Y(0.28)], [X(0.84), Y(0.54)], [X(0.62), Y(0.14)]], light, line, ink);
    p.dot(X(0.8), Y(0.66), 2.6 * u, ink); p.dot(X(0.8), Y(0.66), 1.8 * u, button); p.dot(X(0.78), Y(0.8), 2.6 * u, ink); p.dot(X(0.78), Y(0.8), 1.8 * u, button);
    p.stroke([[X(-0.1), Y(0.7)], [X(0.4), Y(0.68)]], 2 * u, dark);
  } else if (cut === "singlet" || cut === "tee") {
    if (o.skin) p.poly([[X(0), Y(-0.1)], [X(1.3), Y(-0.1)], [X(1.3), Y(cut === "singlet" ? 0.2 : 0.09)], [X(0.4), Y(0.06)]], o.skin, line, ink);
  } else if (cut !== "plain") {
    p.poly([[X(-0.3), Y(-0.1)], [X(1.2), Y(-0.1)], [X(1.1), Y(0.11)], [X(0.2), Y(0.12)]], light, line, ink); // collar
    if (cut !== "sweater" && cut !== "tunic") for (const y of [0.26, 0.46, 0.66]) { p.dot(X(0.8), Y(y), 2.8 * u, ink); p.dot(X(0.8), Y(y), 2 * u, button); }
    if (cut === "braces") p.stroke(quad([X(-0.1), Y(-0.05)], [X(0.25), Y(0.4)], [X(0.2), Y(0.88)]), 4.4 * u, o.tie ?? "#6b4226");
    if (cut === "uniform" || cut === "overall") p.poly([[X(0.02), Y(0.32)], [X(0.5), Y(0.31)], [X(0.48), Y(0.45)], [X(0.04), Y(0.46)]], o.col, line, dark);
  }
};

/** long dress or robe: gathers that open toward the hem, and a hem band */
export const skirtFolds = (p: PenLike, o: { cx: number; a: number; top: number; bot: number; u: number; dark: string; light: string }) => {
  const X = (k: number) => o.cx + k * o.a, Y = (k: number) => o.top + k * (o.bot - o.top);
  for (const [x0, x1, y0, w] of [[-0.42, -0.78, 0.42, 1.7], [-0.16, -0.3, 0.5, 1.4], [0.2, 0.3, 0.46, 1.7], [0.46, 0.76, 0.4, 1.4]] as const) p.stroke(quad([X(x0), Y(y0)], [X(x0), Y((y0 + 0.9) / 2)], [X(x1), Y(0.91)]), w * o.u, o.dark);
  p.stroke(quad([X(-0.55), Y(0.45)], [X(-0.66), Y(0.66)], [X(-0.86), Y(0.84)]), 1.3 * o.u, o.light);
  p.stroke(quad([X(-1.05), Y(0.92)], [X(0), Y(0.955)], [X(1.05), Y(0.92)], 12), 1.8 * o.u, o.dark);
};
/** bodice over a dress: round collar and small buttons */
export const bodice = (p: PenLike, o: { cx: number; a: number; top: number; bot: number; u: number; dark: string; ink: string; collar?: string }) => {
  const X = (k: number) => o.cx + k * o.a, Y = (k: number) => o.top + k * (o.bot - o.top);
  for (const s of [-1, 1]) p.poly([[X(0), Y(0.2)], [X(s * 0.1), Y(-0.05)], [X(s * 0.56), Y(0.0)], [X(s * 0.52), Y(0.22)], [X(s * 0.24), Y(0.32)]], o.collar ?? "#f6efe0", 1.4 * o.u, o.ink);
  for (const y of [0.46, 0.64, 0.82]) p.dot(X(0), Y(y), 1.9 * o.u, o.dark);
};
