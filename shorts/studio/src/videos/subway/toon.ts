import { bentC } from "../../arms";
import { tailor, type Cut } from "../../tailor";
// Our own flat 2D cartoon cast (riflemen, officer, townsfolk, kid, parent) + 2D effects, drawn on a canvas.
// Construction v2 (characters.md, our own cast): superellipse heads (pointed crown 1.75 / full jaw 2.3, chin taper,
// seeded side bulge + tilt), bean torsos, single-stroke limbs with ink-dot hands, a thick-thin plum outline weighted
// away from the light, soft painted crescents, deadpan lidded eyes, no blush, no catchlights.
// Design space 600 x 1000 units (soles at y = 975); the canvas transform scales it.
export const INK = "#241726";
export const SKIN = "#fff1dd"; // brighter, nearly white faces (Dec 25 2026)
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
type C3 = [number, number, number];
const SH_SKIN: C3 = [0.96, 0.86, 0.84]; // measured shadow/lit ratio on skin heads
const SH_CLOTH: C3 = [0.64, 0.66, 0.74]; // torsos: lit side -> far side ~0.65
const SH_FELT: C3 = [0.62, 0.62, 0.7];

export type Build = "adult" | "stout" | "kid";
export type Outfit = {
  jacket: string; pants: string; boots: string; hat?: string | null; belt?: string | null; buttons?: string; rifle?: boolean;
  sash?: string; sword?: boolean; moustache?: string; skin?: string; head?: number; cap?: string; hair?: string; dress?: string; beard?: string; epaulets?: string; plume?: string;
  build?: Build;
  /** how the clothes are cut (tailor.ts) and the colours of shirt and tie */
  cut?: Cut; shirt?: string; tie?: string;
  /** seen from behind: a parka hood covers the whole head */
  back?: boolean;
  /** a swollen cheek and a cloth tied round the jaw */
  ache?: boolean;
  /** frost on the ruff, brows and moustache 0..1 */
  frost?: number;
  /** the monster shoes: black sneakers bolted to three-toed iron feet */
  iron?: boolean;
};
type P2 = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mul = (c: string, m: C3) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c: string, k: number) => mul(c, [k, k, k]);
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** deterministic per-character random in [0, 1) */
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rotPts = (pts: P2[], a: number, cx: number, cy: number): P2[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotAbout = (q: P2, a: number, c: P2): P2 => rotPts([q], a, c[0], c[1])[0];
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** smooth curve from a through (near) k to b, as a polyline */
const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};

export const RIFLEMAN: Outfit = { jacket: "#357650", pants: "#3d4440", boots: INK, hat: "shako", belt: "#f1efe6", buttons: "#d9dde0", rifle: true };
export const OFFICER: Outfit = { ...RIFLEMAN, hat: "shako_tall", buttons: "#e8c45a", sash: "#c0353a", sword: true, moustache: "#4a3020", rifle: false, belt: null, build: "stout" };
export const KID: Outfit = { jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", build: "kid" };
export const PARENT: Outfit = { jacket: "#7b5ac9", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#5a3b2a" };
export const SKINS = [SKIN, "#f5c9a0", "#ecd0b6", "#c99067"];

export const soldier = (v = 0, extra: Partial<Outfit> = {}): Outfit => {
  const o: Outfit = { ...RIFLEMAN, skin: SKINS[v % 4] };
  if (v % 4 === 1) o.moustache = "#4a3426";
  if (v % 4 === 3) o.moustache = "#2a201a";
  return { ...o, ...extra };
};

export const townsfolk = (v = 0): Outfit => {
  const coats = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9"];
  const o: Outfit = { jacket: coats[v % 6], pants: "#3b3f52", boots: "#4a3426", skin: SKINS[v % 4] };
  return v % 2 ? { ...o, hat: "bonnet", dress: ["#d9a441", "#c25a7a", "#5a8fc2"][v % 3] } : { ...o, hat: "tophat" };
};

export class Pen {
  g: CanvasRenderingContext2D;
  ol = 12;
  /** [angle, cx, cy] rotation about (cx, cy), optional post-translation [.., dx, dy] */
  rot: number[] | null = null;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  P(x: number, y: number): P2 {
    if (!this.rot) return [x, y];
    const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    return [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy];
  }
  path(pts: P2[], close: boolean) {
    const g = this.g;
    g.beginPath();
    pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath();
  }
  /** filled shape with an ink outline; fill=null draws the outline only */
  poly(pts: P2[], fill: string | null, ol?: number) {
    const g = this.g, w = ol ?? this.ol;
    this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number, a0 = 0, a1 = 360, rot = 0) {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
  }
  /** thick round-capped limb with an ink rim (effects, rope) */
  line(pts: P2[], fill: string, w: number, ink = true) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    if (ink) { this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * this.ol * 0.9; g.stroke(); }
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) pts.push([cx + rx * Math.cos(rad(a0 + ((a1 - a0) * i) / 24)), cy + ry * Math.sin(rad(a0 + ((a1 - a0) * i) / 24))]);
    this.stroke(pts, w, fill);
  }
  dot(cx: number, cy: number, r: number, fill = INK) {
    const [x, y] = this.P(cx, cy);
    this.g.beginPath(); this.g.arc(x, y, r, 0, Math.PI * 2); this.g.fillStyle = fill; this.g.fill();
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** flat fill + soft crescent on the side away from the light (light = canvas angle the light comes FROM).
   *  Radial ramp centred `shift` R toward the light: flat out to ~0.6 R on the far side, full shadow by ~0.8 R. */
  shadedFill(pts: P2[], base: string, shadow: string, light: number, R: number, shift = 0.45, r0 = 1.05, r1 = 1.25) {
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
    this.path(pts, true); g.fillStyle = shadow; g.fill(); // flat toon: one lit shape over the shade tone
    this.clip(pts, () => { g.beginPath(); g.arc(gx, gy, ((r0 + r1) / 2) * R, 0, Math.PI * 2); g.fillStyle = base; g.fill(); });
  }
  /** broad gradient across a shape along the light: lit edge = base, far edge = shadow (torsos, coats) */
  gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.22) {
    const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const dc = cx * dx + cy * dy;
    const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
    const k = Math.min(0.92, flat + 0.5), mx = ax + (bx - ax) * k, my = ay + (by - ay) * k, L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L, F = 3 * L; // flat toon: one straight shade edge
    this.path(pts, true); g.fillStyle = base; g.fill();
    this.clip(pts, () => { g.beginPath(); g.moveTo(mx - uy * F, my + ux * F); g.lineTo(mx + uy * F, my - ux * F); g.lineTo(mx + uy * F + ux * F, my - ux * F + uy * F); g.lineTo(mx - uy * F + ux * F, my + ux * F + uy * F); g.closePath(); g.fillStyle = shadow; g.fill(); });
  }
  /** thick-thin ink ring: w(θ) = w0 (1 + k cos(θ − thick)), θ from the contour centroid (canvas angles) */
  inkRing(pts: P2[], w0: number, thick: number, k = 0.45, col = INK) {
    const n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const out: P2[] = [], inn: P2[] = [];
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0]; // outward normal for clockwise-on-screen contours
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
      out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]);
    });
    const g = this.g;
    const trace = (r: P2[]) => { r.forEach(([x0, y0], i) => { const [x, y] = this.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.beginPath(); trace(out); trace(inn.reverse());
    g.fillStyle = col; g.fill("evenodd");
  }
  /** flat strap with a thin ink rim (cross belts, sash, rifle, handles) */
  band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = "butt") {
    const g = this.g; g.lineCap = cap; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * rim; g.stroke();
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
    g.lineCap = "round";
  }
}

const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, rot = 0, n = 48): P2[] => {
  const r = rad(rot), pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** tapered stroke, thick end at a: brows, moustache halves */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2],
    [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------------- contours ----------------
export type Blob = { a: number; b: number; nTop: number; nBot: number; egg: number; asym: number; rot: number; noise: number; seed: number };

/** superellipse "bean": separate crown / jaw exponents, egg taper (neg = narrower chin), one-side bulge, soft noise.
 *  Points run right -> down -> left -> up (clockwise on screen). */
export const blobPts = (cx: number, cy: number, B: Blob, n = 72): P2[] => {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r, y = B.b * Y * r;
    pts.push([cx + x * Math.cos(B.rot) - y * Math.sin(B.rot), cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)]);
  }
  return pts;
};

/** measured head: H/W 0.94, slightly pointed crown (1.75), fuller jaw (2.3), chin taper -0.12, 8 % bulge to the facing side */
export const headBlob = (seed: number, a = 118, facing = 0): Blob => ({
  a, b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
  nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5), nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
  egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
  asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
  rot: rad(8 * (rnd(seed, 7) - 0.5)), noise: 0.008, seed,
});

/** thickest outline direction: away from the light, pulled toward the ground (64 deg measured for upper-left light) */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);

// ---------------- faces ----------------
export type Expr = "neutral" | "stern" | "grin" | "laugh" | "whistle" | "nervous" | "shock" | "relief" | "relief_open" | "dazed"
  | "pained" | "smile" | "smile_closed" | "lick" | "sad" | "cry" | "teary" | "soft" | "softTear" | "tired" | "sleep" | "proud" | "yawn" | "angry";
type EyeK = "dot" | "small" | "lid" | "slit" | "happy" | "dash" | "squeeze" | "shock" | "shockHalf" | "spiral";
type MouthK = "dash" | "frown" | "smirk" | "smile" | "smileWide" | "grin" | "laugh" | "o" | "O" | "wave" | "teeth" | "lick";
/** eyes [back, front], brows [inner, outer] offsets in u (+ = down), mouth kind */
const FACE: Record<Expr, { eye: [EyeK, EyeK]; brow: [number, number]; mouth: MouthK }> = {
  neutral: { eye: ["lid", "lid"], brow: [0, -1], mouth: "dash" },
  stern: { eye: ["lid", "lid"], brow: [3, -2], mouth: "frown" },
  grin: { eye: ["dot", "dot"], brow: [-3, -3], mouth: "grin" },
  laugh: { eye: ["happy", "happy"], brow: [-4, -4], mouth: "laugh" },
  whistle: { eye: ["dot", "dot"], brow: [-2, -4], mouth: "o" },
  nervous: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave" },
  shock: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "O" },
  relief: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smileWide" },
  relief_open: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "grin" },
  dazed: { eye: ["spiral", "spiral"], brow: [-3, 2], mouth: "wave" },
  pained: { eye: ["squeeze", "lid"], brow: [-3, 2], mouth: "teeth" },
  smile: { eye: ["dot", "dot"], brow: [0, -1], mouth: "smirk" },
  smile_closed: { eye: ["happy", "happy"], brow: [0, -1], mouth: "smile" },
  lick: { eye: ["dot", "dot"], brow: [0, -1], mouth: "lick" },
  sad: { eye: ["lid", "lid"], brow: [-5, 3], mouth: "frown" },
  cry: { eye: ["squeeze", "squeeze"], brow: [-6, 3], mouth: "wave" },
  teary: { eye: ["lid", "lid"], brow: [-5, 3], mouth: "frown" },
  soft: { eye: ["happy", "happy"], brow: [-4, 2], mouth: "smile" },
  softTear: { eye: ["happy", "happy"], brow: [-4, 2], mouth: "smile" },
  tired: { eye: ["slit", "slit"], brow: [0, 2], mouth: "dash" },
  sleep: { eye: ["dash", "dash"], brow: [1, 1], mouth: "dash" },
  yawn: { eye: ["squeeze", "squeeze"], brow: [-2, 2], mouth: "O" },
  proud: { eye: ["happy", "happy"], brow: [-3, -3], mouth: "smileWide" },
  angry: { eye: ["small", "small"], brow: [9, -4], mouth: "teeth" },
};
const halfLid = (k: EyeK): EyeK => (k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k);
const eyeKind = (k: EyeK, lid: number): EyeK =>
  lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b: boolean | number | undefined) => (b === true ? 1 : Number(b) || 0);

/** the same eyes as Max (max.ts): a big white ball, a round pupil that looks about, lids that carry the mood.
 *  tilt = brow slope (+ angry, - sad), k = width (profile .75), top = ball height (lower under a cap) */
const eye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, skin: string, tilt = 0, k = 1, top = 13.5) => {
  const lw = 4 * u, shut = (y: number) => p.stroke([[x - 11 * u * k, y], [x + 11 * u * k, y]], lw);
  if (kind === "happy") { p.arc(x, ey + 5 * u, 11 * u * k, 12 * u, 195, 345, lw); return; }
  if (kind === "dash") { shut(ey + 2 * u); return; }
  if (kind === "squeeze") { p.stroke([[x + 8 * u * side * k, ey - 7 * u], [x - 8 * u * side * k, ey], [x + 8 * u * side * k, ey + 7 * u]], lw); return; }
  if (kind === "spiral") { const s: P2[] = []; for (let t = 1; t < 17; t++) s.push([x + Math.cos(t * 0.9) * t * 0.7 * u * k, ey + Math.sin(t * 0.9) * t * 0.7 * u]); p.stroke(s, 2.4 * u); return; }
  const scared = kind === "shock" || kind === "shockHalf", g = scared ? 1.06 : 1, rx = 12 * u * k * g, ry = top * u * g;
  const ball: P2[] = Array.from({ length: 40 }, (_, n) => [x + rx * Math.cos(n * Math.PI / 20), ey + ry * Math.sin(n * Math.PI / 20)]);
  p.poly(ball, WHITE, 0);
  p.clip(ball, () => p.dot(x + Math.max(-1.2, Math.min(1.2, look)) * 5.5 * u * k, ey + (tilt > 3 ? 2.5 : tilt < -5 ? 3.5 : 0) * u, (scared || kind === "small" ? 3 : 4.3) * u));
  // upper lid height above the eye centre; the slope follows the brow
  const lid = kind === "shockHalf" ? 0 : kind === "slit" ? -1.5 : kind === "lid" ? -7.5 : Math.abs(tilt) > 6 ? -6 : null;
  if (lid !== null) { const t = Math.max(-6, Math.min(6, tilt * 0.7)) * u, inn = ey + lid * u + t, out = ey + lid * u - t, a: P2 = [x - rx - 2 * u, side < 0 ? out : inn], b: P2 = [x + rx + 2 * u, side < 0 ? inn : out];
    p.clip(ball, () => { p.poly([[a[0], ey - 30 * u], [b[0], ey - 30 * u], b, a], skin, 0); p.stroke([a, b], 3.1 * u); }); }
  p.poly(ball, null, 2.4 * u);
};

/** open "D" mouth with a white teeth band (+ tongue) */
const dmouth = (p: Pen, mx: number, y: number, rx: number, ry: number, u: number, tongue = false) => {
  p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
  p.clip([[mx - rx, y], [mx + rx, y], [mx + rx, y + 3 * u], [mx - rx, y + 3 * u]], () => p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
  if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
  p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};

const mouth = (p: Pen, kind: MouthK, mx: number, my: number, u: number, k = 1) => {
  const mw = 4 * u;
  switch (kind) {
    case "dash": p.stroke([[mx - 5.5 * u * k, my], [mx + 5.5 * u * k, my - 0.8 * u]], mw); break;
    case "frown": p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw); break;
    case "smirk": p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw); break;
    case "smile": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); break;
    case "smileWide": p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw); break;
    case "grin": dmouth(p, mx, my - u, 12 * u * k, 8 * u, u); break;
    case "laugh": dmouth(p, mx, my, 16 * u * k, 11 * u, u, true); break;
    case "o": p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u); break;
    case "O": p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u); break;
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u * k + i * 1.5 * u * k, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(s, 3 * u); break; }
    case "teeth":
      p.poly([[mx - 12 * u * k, my - 4 * u], [mx + 12 * u * k, my - 4 * u], [mx + 11 * u * k, my + 4 * u], [mx - 11 * u * k, my + 4 * u]], WHITE, 3 * u);
      for (const j of [-1, 0, 1]) p.stroke([[mx + j * 6 * u * k, my - 4 * u], [mx + j * 6 * u * k, my + 4 * u]], 1.5 * u);
      break;
    case "lick": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u); break;
  }
};

const talkMouth = (p: Pen, mx: number, my: number, u: number, open: number, wide: number, lip: boolean) => {
  const a = (8 + 9 * wide) * u, b = (2 + 11 * open) * u;
  if (open < 0.06) { p.stroke([[mx - a, my], [mx + a, my]], 4 * u); return; }
  const m: P2[] = Array.from({ length: 36 }, (_, i) => [mx + a * Math.cos((i * Math.PI) / 18), my + b * 0.35 + b * Math.sin((i * Math.PI) / 18)] as P2); p.poly(m, MOUTH, 0);
  p.clip(m, () => { const y = my - b * 0.65 + (lip ? b : Math.min(6 * u, b * 0.7)); p.poly([[mx - 60 * u, my - 60 * u], [mx + 60 * u, my - 60 * u], [mx + 60 * u, y], [mx - 60 * u, y]], WHITE, 0); if (open > 0.5) p.ell(mx, my + b * 1.25, a * 0.75, b * 0.55, TONGUE, 0); if (open > 1.1) { p.stroke([[mx, my - b * 0.3], [mx, my + b * 0.15]], 4 * u, TONGUE); p.ell(mx, my + b * 0.2, 4 * u, 5 * u, TONGUE, 0); } });
  p.poly(m, null, 3.2 * u);
};

/** face v2 (front / 3-4). u = 1 % of the head path width W. Eyes 26u apart on the centre line, brows 20u up, mouth 20u
 *  down, everything slid toward the facing side. No blush, no catchlights. */
const faceFront = (p: Pen, cx: number, cy: number, W: number, expr: Expr, facing: number, look: number, lid: number, brim: boolean,
  skin: string, moustache?: string, stout = false, brows = true, say?: [number, number, boolean] | null) => {
  const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing;
  const ex = 14.5 * u, ey = cy - (brim ? 1 : 4) * u, tilt = F.brow[0] - F.brow[1];
  for (const side of [-1, 1]) {
    const x = fx + side * ex;
    const kind = eyeKind(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
    eye(p, kind, x, ey, u, side, look, skin, tilt, 1, brim ? 11.5 : 13.5);
    const [dI, dO] = F.brow, by = ey - (brim ? 14 : 20) * u;
    if (!brows) continue; // a cap or a fringe sits where they would be
    if (brim) continue; // they would land on the hat: the lids carry the mood
    if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
    else taper(p, [x - side * 8.5 * u, by + dI * u], [x + side * 8.5 * u, by + dO * u], 5 * u, 2.5 * u);
  }
  const mx = cx + 8 * u * facing, my = cy + 20 * u;
  if (say) talkMouth(p, mx, my, u, ...say); else mouth(p, F.mouth, mx, my, u);
  if (moustache) for (const s of [-1, 1])
    taper(p, [mx + s * 1.5 * u, cy + 12.5 * u], [mx + s * (stout ? 19 : 15) * u, cy + (stout ? 10.5 : 15) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
  if (expr === "cry" || expr === "teary" || expr === "softTear") tears(p, fx, ey, ex, u, expr === "cry" ? 2 : 1);
};
const tears = (p: Pen, fx: number, ey: number, ex: number, u: number, n: number) => {
  for (const side of [-1, 1]) {
    const x = fx + side * (ex + 3 * u);
    p.stroke([[x, ey + 7 * u], [x + side * 0.5 * u, ey + 20 * u]], 2.6 * u, "#8fcaf2");
    for (let k = 0; k < n; k++) p.poly([[x, ey + (16 + 13 * k) * u], [x - 4 * u, ey + (24 + 13 * k) * u], [x, ey + (28 + 13 * k) * u], [x + 4 * u, ey + (24 + 13 * k) * u]], "#a9dafa", 1.6 * u);
  }
};

/** profile face (facing screen-right): one eye, brow, nose tick, mouth near the front edge; no skin bump nose, no ear */
const faceSide = (p: Pen, hx: number, hy: number, W: number, expr: Expr, lid: number, brim: boolean, skin: string, moustache?: string, stout = false) => {
  const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy;
  const kind = eyeKind(F.eye[1], lid);
  eye(p, kind, ex, ey - 2 * u, u, 1, 0.6, skin, F.brow[0] - F.brow[1], 0.75, brim ? 11.5 : 13.5);
  const by = ey - (brim ? 17 : 20) * u, [dI, dO] = F.brow;
  if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
  else taper(p, [ex + 8 * u, by + dI * u], [ex - 7 * u, by - u + dO * u], 5 * u, 2.5 * u);
  p.stroke([[hx + 44 * u, hy + 4 * u], [hx + 47.5 * u, hy + 9 * u], [hx + 43 * u, hy + 10 * u]], 3 * u);
  mouth(p, F.mouth, hx + 33 * u, hy + 21 * u, u, 0.62);
  if (moustache) taper(p, [hx + 41 * u, hy + 13.5 * u], [hx + 25 * u, hy + (stout ? 11.5 : 16) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

// ---------------- hats ----------------
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
const FUR_RUFF = "#d8c3a0";
const ruffPts = (cx: number, cy: number, a: number, b: number, n = 22): P2[] => { const o: P2[] = []; for (let i = 0; i < n * 2; i++) { const t = (i / (n * 2)) * Math.PI * 2, k = i % 2 ? 1 : 0.92; o.push([cx + Math.cos(t) * a * k, cy + Math.sin(t) * b * k]); } return o; };
/** parts of a hat that sit behind the head (bonnet, parka hood) */
const hatBehind = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, side: boolean) => {
  if (o.hat === "long") {
    if (!side) return; // front view: drawn behind the torso by bodyFront (longHairBack)
    const col = o.hair ?? "#3a2a22";
    const lb = blobPts(cx - (side ? 22 : 0) * (H.a / 50), hc + 0.42 * H.b, { ...H, a: H.a * (side ? 1.0 : 1.16), b: H.b * 1.5, asym: 0, egg: -0.12, nTop: 2.2, nBot: 2.6, seed: H.seed + 5 });
    p.shadedFill(lb, col, mul(col, SH_FELT), light, H.a * 1.16);
    p.inkRing(lb, ow * 0.9, thick);
    return;
  }
  if (o.hat === "parka") {
    const sx = side ? -0.26 * H.a : 0, hood = blobPts(cx + sx * 1.4, hc - 0.03 * H.b, { ...H, a: H.a * 1.34, b: H.b * 1.3, asym: 0, egg: 0.02, seed: H.seed + 3 }), c = o.cap ?? o.jacket;
    p.shadedFill(hood, c, mul(c, SH_CLOTH), light, H.a * 1.3); p.inkRing(hood, ow * 0.9, thick);
    p.poly(ruffPts(cx + sx, hc + 0.02 * H.b, H.a * (side ? 1.08 : 1.24), H.b * 1.2), o.frost ? mix(FUR_RUFF, "#ffffff", 0.75 * o.frost) : FUR_RUFF, ow * 0.7);
    return;
  }
  if (o.hat !== "bonnet") return;
  const bb = blobPts(cx - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, { ...H, a: H.a * 1.17, b: H.b * 1.13, asym: 0, egg: 0.04, seed: H.seed + 3 });
  p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
  p.inkRing(bb, ow * 0.85, thick);
};

const hatOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, seed: number, facing: number, side: boolean) => {
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 6.4 * u;
  const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5)); // tilt with the head, +-2 deg extra
  const R = (pts: P2[]) => rotPts(pts, a, cx, hc);
  const sag = (yb: number, wb: number): P2[] => {
    const base: P2[] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; base.push([cx + wb * (2 * t - 1), yb + 3 * u * (1 - (2 * t - 1) ** 2)]); }
    return base;
  };
  if (o.hat === "parka") {
    const c = o.cap ?? o.jacket, fr = o.frost ? mix(FUR_RUFF, "#ffffff", 0.75 * o.frost) : FUR_RUFF;
    if (o.back) { const hood = blobPts(cx, hc, { ...H, a: H.a * 1.3, b: H.b * 1.27, asym: 0, egg: 0.02, seed: H.seed + 3 }); p.shadedFill(hood, c, mul(c, SH_CLOTH), light, H.a * 1.3); p.poly(hood, null, ow); p.stroke([[cx, hc - 1.2 * H.b], [cx + 3 * u, hc + 0.7 * H.b]], 1.6 * u); p.ell(cx, hc + 1.1 * H.b, 0.7 * H.a, 0.16 * H.b, fr, ow * 0.6); return; }
    // the ruff comes over the brow (front), or covers the back half of the head (side)
    const pts: P2[] = [];
    if (side) { const x0 = cx - 0.02 * H.a; for (let i = 0; i <= 14; i++) { const t = -Math.PI / 2 - (i / 14) * Math.PI; pts.push([x0 + Math.cos(t) * H.a * 1.3, hc + Math.sin(t) * H.b * 1.2]); } p.poly(R(pts), c, ow);
      const rf: P2[] = []; for (let i = 0; i <= 18; i++) { const k = i / 18; rf.push([x0 + (i % 2 ? 9 : 4) * u + 9 * u * Math.sin(k * Math.PI), hc - 1.2 * H.b + 2.4 * H.b * k]); } for (let i = 18; i >= 0; i--) { const k = i / 18; rf.push([x0 - (i % 2 ? 11 : 6) * u, hc - 1.2 * H.b + 2.4 * H.b * k]); } p.poly(R(rf), fr, ow * 0.7); return; }
    for (let i = 0; i <= 20; i++) { const t = Math.PI * (1.04 + 0.92 * (i / 20)), k = i % 2 ? 1.26 : 1.18; pts.push([cx + Math.cos(t) * H.a * k, hc + Math.sin(t) * H.b * k * 0.98]); }
    for (let i = 20; i >= 0; i--) { const t = Math.PI * (1.04 + 0.92 * (i / 20)), k = i % 2 ? 0.93 : 0.87; pts.push([cx + Math.cos(t) * H.a * k, hc + Math.sin(t) * H.b * k * 0.8]); }
    p.poly(R(pts), fr, ow * 0.7);
    if (o.frost) for (const sd of [-1, 1]) p.ell(cx + sd * 0.27 * H.a, hc - 0.36 * H.b, 10 * u, 3.2 * u, "#fbfdff", 0, 0, 360, sd * 8);
  } else if (o.hat === "shako" || o.hat === "shako_tall") {
    const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
    if (tall) p.clip(body, () => p.band(R([[cx - wt - 5 * u, yb - ht + 0.07 * HH], [cx + wt + 5 * u, yb - ht + 0.07 * HH]]), "#e8c45a", 0.06 * HH, 1.5 * u));
    p.poly(body, null, ow);
    const deg = (a * 180) / Math.PI;
    if (side) {
      p.poly(R([[cx + 36 * u, yb - 1 * u], [cx + 60 * u, yb + 8 * u], [cx + 34 * u, yb + 6 * u]]), "#16171b", 2.5 * u);
      const [tx, ty] = R([[cx + 24 * u, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
    } else {
      const [px, py] = R([[cx + 3 * u * facing, yb + 3 * u]])[0];
      p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg); // peak
      const [bx, by] = R([[cx, yb - 0.45 * ht]])[0];
      p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg); // badge plate
      p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
      const [tx, ty] = R([[cx, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u); // green tuft
    }
  } else if (o.hat === "cap" || o.hat === "hair" || o.hat === "long" || o.hat === "beret" || o.hat === "ladyhat" || o.hat === "braids") {
    const hairy = o.hat !== "cap";
    const cut = crown + (o.hat === "cap" ? 0.3 : o.hat === "long" ? 0.36 : 0.42) * HH;
    const keep = (x: number, y: number) => y < cut || (side && hairy && x < cx - 6 * u && y < hc + 0.42 * H.b);
    // start the arc at the first kept point after a dropped one, so the kept run is contiguous and the cut closes it
    const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
    const arc = [...hp.slice(startIdx), ...hp.slice(0, startIdx)].filter(([x, y]) => keep(x, y))
      .map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
    if (arc.length < 3) return;
    if (hairy) { // scalloped lower edge
      const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
      for (let i = 1; i < 6; i++) arc.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (i % 2 ? 4 * u : 0)]);
    }
    const col = o.hat === "cap" ? o.cap! : (o.hair ?? "#3a2a22");
    p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
    p.poly(arc, null, ow);
    if (hairy) {
      const s = side ? -1 : facing || 1;
      p.stroke([[cx + s * 10 * u, cut - 30 * u], [cx + s * 2 * u, cut - 12 * u]], 1.2 * u);
    }
    if (o.hat === "braids") for (const s of side ? [-1] : [-1, 1]) { // schoolgirl braids with a bow (colour o.cap)
      const B = R([[cx + s * 0.47 * W, hc], [cx + s * 0.62 * W, hc + 0.3 * HH], [cx + s * 0.6 * W, hc + 0.62 * HH]]); p.stroke(B, 17 * u + 2 * ow, INK); p.stroke(B, 17 * u, col);
      const [bx, by] = B[2]; for (const d of [-1, 1]) p.poly([[bx, by], [bx + d * 15 * u, by - 9 * u], [bx + d * 15 * u, by + 9 * u]], o.cap ?? "#d9352c", ow * 0.8); }
    if (o.hat === "beret") {
      // a floppy painter's beret: flat disc tipped to one side, a little stalk on top (colour o.cap)
      const c = o.cap ?? "#2a2a3a", deg = (a * 180) / Math.PI, s = side ? -1 : 1;
      const [bx, by] = R([[cx + s * 8 * u, crown + 0.06 * HH]])[0];
      p.ell(bx, by, 0.5 * W, 0.15 * HH, c, ow, 0, 360, deg - s * 8);
      p.ell(bx - s * 6 * u, by + 0.03 * HH, 0.42 * W, 0.05 * HH, shade(c, 0.75), 0, 0, 180, deg - s * 8);
      const [tx, ty] = R([[cx + s * 6 * u, crown - 0.1 * HH]])[0];
      p.stroke([[tx, ty + 6 * u], [tx + 3 * u, ty - 4 * u]], 4 * u, c);
    }
    if (o.hat === "ladyhat") {
      // an Edwardian wide-brimmed hat: broad brim, low crown, a ribbon and a flower (colour o.cap, flower o.sash)
      const c = o.cap ?? "#3a3a5a", deg = (a * 180) / Math.PI, yb = crown + 0.16 * HH;
      const cr = R([[cx - 0.3 * W, yb], [cx - 0.27 * W, yb - 0.28 * HH], [cx, yb - 0.32 * HH], [cx + 0.27 * W, yb - 0.28 * HH], [cx + 0.3 * W, yb]]);
      p.shadedFill(cr, c, mul(c, SH_FELT), light, 0.3 * W, 0.4);
      p.clip(cr, () => p.band(R([[cx - 0.4 * W, yb - 0.07 * HH], [cx + 0.4 * W, yb - 0.07 * HH]]), "#f4eee2", 0.08 * HH, 0.8 * u));
      p.poly(cr, null, ow);
      const [bx, by] = R([[cx, yb + u]])[0];
      p.ell(bx, by, 0.78 * W, 0.08 * HH, shade(c, 0.88), ow, 0, 360, deg);
      const [fx, fy] = R([[cx + (side ? -0.2 : 0.2) * W, yb - 0.1 * HH]])[0], fc = o.sash ?? "#e85a7a";
      for (let k = 0; k < 5; k++) { const an = (k * 2 * Math.PI) / 5; p.ell(fx + 7 * u * Math.cos(an), fy + 7 * u * Math.sin(an), 6 * u, 6 * u, fc, 1.5 * u); }
      p.ell(fx, fy, 4 * u, 4 * u, "#f2c531", 1.2 * u);
    }
    if (o.hat === "cap") {
      const deg = (a * 180) / Math.PI;
      if (side) p.poly(R([[cx + 40 * u, cut - 2 * u], [cx + 74 * u, cut + 4 * u], [cx + 40 * u, cut + 6 * u]]), shade(col, 0.8), ow);
      else {
        const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([[cx + s * 4 * u, cut + 1.5 * u]])[0];
        p.ell(px, py, 32 * u, 0.085 * HH, shade(col, 0.8), ow * 0.6, 0, 180, deg);
      }
    }
  } else if (o.hat === "tophat" || o.hat === "beaver") {
    const yb = crown + 0.22 * HH, ht = (o.hat === "beaver" ? 0.62 : 0.8) * HH, wb = 0.31 * W, wt = 0.33 * W, col = o.hat === "beaver" ? "#3a3036" : "#2e2a36";
    if (o.hat === "beaver" && o.plume) { // a long curling plume tucked into the band, sweeping back over the crown
      const s0 = side ? -1 : 1, pl = o.plume, P0 = R([[cx + s0 * 0.22 * W, yb - 0.18 * HH]])[0];
      const pts: P2[] = []; for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push(R([[cx + s0 * (0.22 + 0.32 * k) * W - s0 * 0.12 * W * Math.sin(k * 3.1), yb - 0.18 * HH - (0.95 * k - 0.35 * k * k) * HH]])[0]); }
      p.stroke(pts, 14 * u, INK); p.stroke(pts, 10 * u, pl); p.stroke(pts.slice(4), 4 * u, mix(pl, "#ffffff", 0.35));
      const tip = pts[pts.length - 1]; p.ell(tip[0], tip[1], 7 * u, 6 * u, "#2a4ab0", 2 * u); p.ell(tip[0], tip[1], 3 * u, 3 * u, "#e8c040", 0); void P0;
    }
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt - 4 * u, yb - 0.13 * HH], [cx + wt + 4 * u, yb - 0.13 * HH]]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb + 1 * u]])[0];
    p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "boater" || o.hat === "bust") {
    // a straw boater: flat stiff brim, low flat-topped crown, a wide ribbon (o.cap); "bust" = stove in, the lid hanging
    const bust = o.hat === "bust", c = "#f0d48a", yb = crown + 0.17 * HH, ht = (bust ? 0.2 : 0.29) * HH, wb = 0.36 * W, deg = (a * 180) / Math.PI, rb = o.cap ?? "#2f4f8a";
    if (bust) { const lid = R([[cx - wb, yb - ht], [cx - 0.75 * wb, yb - ht - 0.2 * HH], [cx + 0.35 * wb, yb - ht - 0.36 * HH], [cx + 0.6 * wb, yb - ht - 0.27 * HH], [cx - 0.3 * wb, yb - ht - 0.05 * HH]]); p.poly(lid, "#dcb868", ow); }
    const body = R(bust ? [...sag(yb, wb).reverse(), [cx - wb, yb - ht], [cx - 0.6 * wb, yb - ht * 0.6], [cx - 0.3 * wb, yb - ht * 1.25], [cx, yb - ht * 0.7], [cx + 0.35 * wb, yb - ht * 1.3], [cx + 0.7 * wb, yb - ht * 0.75], [cx + wb, yb - ht * 1.1]] : [...sag(yb, wb).reverse(), [cx - wb * 0.97, yb - ht], [cx + wb * 0.97, yb - ht]]);
    p.shadedFill(body, c, mul(c, SH_FELT), light, wb, 0.4);
    p.clip(body, () => { p.band(R([[cx - wb - 4 * u, yb - 0.09 * HH], [cx + wb + 4 * u, yb - 0.09 * HH]]), rb, 0.13 * HH, 0.8 * u); });
    p.poly(body, null, ow);
    const [ex, ey] = R([[cx, yb + 1 * u]])[0];
    p.ell(ex, ey, 0.62 * W, 0.066 * HH, "#e4c274", ow, 0, 360, deg + (bust ? 5 : 0)); p.ell(ex, ey - 0.012 * HH, 0.5 * W, 0.03 * HH, "#f6e0a4", 0, 0, 360, deg + (bust ? 5 : 0));
  } else if (o.hat === "copcap") {
    // a policeman's cap: wide flat top, dark band, brass badge, shiny peak (colour o.cap)
    const c = o.cap ?? "#2c3a66", yb = crown + 0.24 * HH, deg = (a * 180) / Math.PI, s = side ? 1 : 0;
    const top = R([[cx - 0.4 * W, yb - 0.1 * HH], [cx - 0.56 * W, yb - 0.27 * HH], [cx - 0.3 * W, yb - 0.38 * HH], [cx + 0.3 * W, yb - 0.38 * HH], [cx + 0.56 * W, yb - 0.27 * HH], [cx + 0.4 * W, yb - 0.1 * HH]]);
    p.shadedFill(top, c, mul(c, SH_FELT), light, 0.5 * W, 0.4); p.poly(top, null, ow);
    const band = R([[cx - 0.42 * W, yb + 0.02 * HH], [cx - 0.42 * W, yb - 0.12 * HH], [cx + 0.42 * W, yb - 0.12 * HH], [cx + 0.42 * W, yb + 0.02 * HH]]); p.poly(band, shade(c, 0.7), ow);
    const [vx, vy] = R([[cx + s * 0.4 * W, yb + 0.02 * HH]])[0]; p.ell(vx, vy, (side ? 0.26 : 0.4) * W, 0.075 * HH, "#1c1a26", ow, 0, 180, deg);
    const [gx, gy] = R([[cx + s * 0.2 * W, yb - 0.17 * HH]])[0]; p.ell(gx, gy, 8 * u, 9 * u, "#f0c850", 2 * u, 0, 360, deg);
  } else if (o.hat === "fedora") {
    // a fedora: low pinched crown with a dark band, wide brim (colour o.cap)
    const c = o.cap ?? "#5a4a3a", yb = crown + 0.2 * HH, ht = 0.34 * HH, wb = 0.33 * W, wt = 0.27 * W;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht * 0.85], [cx - 0.08 * W, yb - ht], [cx, yb - ht * 0.82], [cx + 0.08 * W, yb - ht], [cx + wt, yb - ht * 0.85]]);
    p.shadedFill(body, c, mul(c, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt - 4 * u, yb - 0.08 * HH], [cx + wt + 4 * u, yb - 0.08 * HH]]), "#1e1a1a", 0.09 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx2, by2] = R([[cx, yb + 1 * u]])[0];
    p.ell(bx2, by2, 0.58 * W, 0.07 * HH, shade(c, 0.85), ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "tricorne") {
    // an 18th-century tricorne: low crown, black felt brim cocked up into three points, trim in o.cap (gold lace / none)
    const yb = crown + 0.24 * HH, col = "#1f1c24", deg = (a * 180) / Math.PI;
    const dome: P2[] = []; for (let i = 0; i <= 12; i++) { const t2 = (Math.PI * i) / 12; dome.push([cx - 0.3 * W * Math.cos(t2), yb - 0.34 * HH * Math.sin(t2)]); }
    const cr = R(dome); p.shadedFill(cr, col, mul(col, SH_FELT), light, 0.3 * W, 0.4); p.poly(cr, null, ow);
    const s = side ? 1 : 0;
    const brim = R(side
      ? [[cx - 0.6 * W, yb - 0.2 * HH], [cx - 0.3 * W, yb + 0.05 * HH], [cx + 0.3 * W, yb + 0.05 * HH], [cx + 0.62 * W, yb - 0.22 * HH], [cx + 0.34 * W, yb - 0.16 * HH], [cx, yb - 0.24 * HH], [cx - 0.34 * W, yb - 0.16 * HH]]
      : [[cx - 0.64 * W, yb - 0.2 * HH], [cx - 0.3 * W, yb + 0.02 * HH], [cx + 0.04 * W * s, yb + 0.1 * HH], [cx + 0.3 * W, yb + 0.02 * HH], [cx + 0.64 * W, yb - 0.2 * HH], [cx + 0.42 * W, yb - 0.3 * HH], [cx + 0.14 * W, yb - 0.16 * HH], [cx, yb - 0.12 * HH], [cx - 0.14 * W, yb - 0.16 * HH], [cx - 0.42 * W, yb - 0.3 * HH]]);
    p.shadedFill(brim, "#24212b", "#141218", light, 0.64 * W, 0.4);
    if (o.cap) p.clip(brim, () => p.band(R(side ? [[cx - 0.62 * W, yb - 0.17 * HH], [cx, yb - 0.21 * HH], [cx + 0.64 * W, yb - 0.19 * HH]] : [[cx - 0.66 * W, yb - 0.24 * HH], [cx - 0.42 * W, yb - 0.33 * HH], [cx - 0.14 * W, yb - 0.19 * HH], [cx, yb - 0.15 * HH], [cx + 0.14 * W, yb - 0.19 * HH], [cx + 0.42 * W, yb - 0.33 * HH], [cx + 0.66 * W, yb - 0.24 * HH]]), o.cap!, 0.05 * HH, 0.6 * u));
    p.poly(brim, null, ow);
    if (!side && o.sash) { const [kx, ky] = R([[cx - 0.36 * W, yb - 0.2 * HH]])[0]; p.ell(kx, ky, 7 * u, 7 * u, o.sash, 2 * u, 0, 360, deg); } // cockade
  } else if (o.hat === "helm") {
    // medieval kettle helmet: steel dome, wide brim, a plume in the city colour (o.cap)
    const deg = (a * 180) / Math.PI, yb = crown + 0.3 * HH, wb = 0.44 * W;
    const dome: P2[] = []; for (let i = 0; i <= 16; i++) { const t2 = (Math.PI * i) / 16; dome.push([cx - wb * Math.cos(t2), yb - 0.44 * HH * Math.sin(t2)]); }
    if (o.cap) { const [tx, ty] = R([[cx, yb - 0.44 * HH - 10 * u]])[0]; p.ell(tx, ty, 9 * u, 16 * u, o.cap, 2.5 * u, 0, 360, deg); }
    const body = R(dome);
    p.shadedFill(body, "#c4ccd6", "#7a828e", light, wb, 0.4); p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb]])[0];
    p.ell(bx, by, 0.66 * W, 0.075 * HH, "#a2aab6", ow, 0, 360, deg);
  } else if (o.hat === "mitre") {
    const yb = crown + 0.22 * HH, col = "#f6f2e6";
    const body = R([[cx - 0.3 * W, yb], [cx - 0.36 * W, yb - 0.5 * HH], [cx, yb - 0.98 * HH], [cx + 0.36 * W, yb - 0.5 * HH], [cx + 0.3 * W, yb]]);
    p.shadedFill(body, col, mul(col, SH_CLOTH), light, 0.36 * W, 0.4);
    p.clip(body, () => { p.band(R([[cx, yb + 4 * u], [cx, yb - HH]]), "#e0b030", 0.12 * W, 0.8 * u); p.band(R([[cx - 0.5 * W, yb - 0.07 * HH], [cx + 0.5 * W, yb - 0.07 * HH]]), "#e0b030", 0.08 * HH, 0.8 * u); });
    p.poly(body, null, ow);
  } else if (o.hat === "mobcap") { // a white linen cap: a soft crown, a ruffle, a ribbon (o.cap), side curls
    const yb = crown + 0.3 * HH, hr = o.hair ?? "#6a4028", wh = "#fffaf0"; for (const s of side ? [-1] : [-1, 1]) for (const k of [0, 1]) p.ell(...R([[cx + s * (0.47 - 0.03 * k) * W, yb + (0.13 + 0.17 * k) * HH]])[0], 8.5 * u, 9.5 * u, hr, 2.6 * u);
    const d: P2[] = []; for (let i = 0; i <= 18; i++) { const t = Math.PI * (1 + i / 18); d.push([cx + Math.cos(t) * 0.53 * W * (1 + 0.06 * Math.sin(i * 1.7)), yb + Math.sin(t) * 0.6 * HH]); } p.shadedFill(R(d), wh, "#d4cadc", light, 0.55 * W, 0.4); p.poly(R(d), null, ow);
    p.poly(R([...sag(yb - 14 * u, 0.53 * W), ...sag(yb - 3 * u, 0.56 * W).reverse()]), o.cap ?? "#f8c850", ow * 0.7); for (let i = 0; i <= 8; i++) { const k = i / 4 - 1, [x, y] = R([[cx + k * 0.55 * W, yb + 3 * u - 9 * u * k * k + 5 * u]])[0]; p.ell(x, y, 9 * u, 8 * u, wh, 2.4 * u); }
  } else if (o.hat === "jackson") { // a tall brush of white hair swept straight back and up
    const yb = crown + 0.36 * HH, h = o.hair ?? "#f4f2f0", d: P2[] = [];
    for (let i = 0; i <= 40; i++) { const a = Math.PI * (1 + i / 40), up = -Math.sin(a), w = 1 + 0.035 * Math.sin(a * 9 + 0.6) * (0.3 + up); d.push([cx + Math.cos(a) * 0.56 * W * w + 0.05 * W * up, yb - up * 0.86 * HH * w]); }
    for (let i = 0; i <= 20; i++) { const k = 1 - i / 10, y = 0.34 * Math.abs(k) ** 5 - 0.2 * Math.sqrt(Math.max(0, 1 - k * k)) + 0.11 * Math.exp(-((k * 5) ** 2)); d.push([cx + k * 0.52 * W, yb + y * HH]); }
    p.shadedFill(R(d), h, "#ccc8da", light, 0.55 * W, 0.4); p.poly(R(d), null, ow);
    for (const k of [-0.66, -0.36, -0.08, 0.2, 0.48]) { const l: P2[] = []; for (let i = 0; i <= 8; i++) { const v = i / 8; l.push([cx + (k * (0.56 - 0.1 * v) + 0.11 * v * v) * W, yb - (0.2 + 0.46 * v * (1 - 0.35 * k * k)) * HH]); } p.stroke(R(l), 2.8 * u, "#aaa6c0"); }
  } else if (o.hat === "vanb") { // bald on top, with a great cloud of side whiskers
    const yb = crown + 0.36 * HH, h = o.hair ?? "#f0d8b8"; for (const s of side ? [-1] : [-1, 1]) { for (const [dx, dy, r] of [[0.5, 0.52, 9], [0.58, 0.36, 12], [0.61, 0.16, 13.5], [0.57, -0.05, 12.5], [0.49, -0.22, 10]] as const) p.ell(...R([[cx + s * dx * W, yb + dy * HH]])[0], r * u, r * 0.95 * u, h, 3 * u); for (const [dx, dy, r] of [[0.49, 0.47, 9], [0.52, 0.36, 11], [0.53, 0.25, 12], [0.53, 0.14, 12], [0.52, 0.03, 12], [0.5, -0.08, 11], [0.47, -0.17, 9]] as const) p.ell(...R([[cx + s * dx * W, yb + dy * HH]])[0], r * u, r * u, h, 0); }
    p.arc(...R([[cx - 0.16 * W, yb - 0.24 * HH]])[0], 0.13 * W, 0.1 * HH, 190, 280, 3.4 * u, "#fff6ea");
  } else if (o.hat === "peruke") { // a powdered wig: rows of curls and two side rolls
    const yb = crown + 0.32 * HH, wh = "#fbf7ee", C: [number, number, number][] = []; for (const s of [-1, 1]) for (const k of [2, 1, 0]) C.push([s * (0.55 - 0.02 * k) * W, (0.04 + 0.2 * k) * HH, 10.5 * u]); for (const k of [-2, -1, 0, 1, 2]) C.push([k * 0.2 * W, (-0.3 + 0.035 * k * k) * HH, 14 * u]); for (const k of [-1.5, -0.5, 0.5, 1.5]) C.push([k * 0.23 * W, (-0.1 + 0.02 * k * k) * HH, 13 * u]); for (const k of [-0.7, 0.7]) C.push([k * 0.2 * W, -0.5 * HH, 12 * u]); C.push([0, -0.56 * HH, 11 * u]);
    for (const [dx, dy, r] of C) { const [x, y] = R([[cx + dx, yb + dy]])[0]; p.ell(x, y, r, r * 0.88, wh, 2.8 * u); p.arc(x, y + 1 * u, r * 0.5, r * 0.42, 20, 250, 1.8 * u, "#b8b0c8"); }
  } else if (o.hat === "bobby") { // a British police helmet: tall dome, silver star, a small brim
    const yb = crown + 0.27 * HH, ht = 0.68 * HH, wb = 0.47 * W, pts: P2[] = [];
    for (let i = 0; i <= 16; i++) { const t = Math.PI * (1 + i / 16); pts.push([cx + Math.cos(t) * wb * (1 - 0.08 * Math.sin((i / 16) * Math.PI)), yb + Math.sin(t) * ht]); }
    pts.push(...sag(yb, wb).reverse());
    p.shadedFill(R(pts), o.cap ?? "#2c3a62", "#1a2240", light, wb, 0.4); p.poly(R(pts), null, ow);
    p.poly(R([...sag(yb - 4 * u, wb * 1.16), ...sag(yb + 7 * u, wb * 1.1).reverse()]), "#1f2846", ow * 0.8);
    const [bx, by] = R([[cx + (side ? 20 : 0) * u, yb - 0.3 * HH]])[0], st: P2[] = []; for (let i = 0; i < 16; i++) { const t = (i / 16) * 2 * Math.PI - Math.PI / 2, r = (i % 2 ? 7 : 13) * u; st.push([bx + Math.cos(t) * r, by + Math.sin(t) * r]); }
    p.poly(st, o.epaulets ?? "#dfe6ee", 2.2 * u); const [kx, ky] = R([[cx, yb - ht - 2 * u]])[0]; p.ell(kx, ky, 6 * u, 5 * u, "#dfe6ee", 2.4 * u);
  } else if (o.hat === "crown") {
    const yb = crown + 0.24 * HH, ht = 0.36 * HH, wb = 0.36 * W, col = "#f0c030";
    const pts: P2[] = [[cx - wb, yb], [cx + wb, yb]];
    for (let i = 4; i >= 0; i--) { const x = cx - wb + (2 * wb * i) / 4; pts.push([x, yb - ht]); if (i > 0) pts.push([x - wb / 4, yb - 0.55 * ht]); }
    const body = R(pts);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wb, 0.4); p.poly(body, null, ow);
    for (let i = 0; i <= 4; i++) { const [tx, ty] = R([[cx - wb + (2 * wb * i) / 4, yb - ht - 5 * u]])[0]; p.ell(tx, ty, 6 * u, 6 * u, i % 2 ? "#e8404a" : "#4a8ae8", 2 * u); }
  } else if (o.hat === "turban") {
    // an Omani-style wrapped turban: a wide soft dome with diagonal wraps in o.cap, a band in o.sash (jewel for royals)
    const yb = crown + 0.3 * HH, wb = 0.54 * W, col = o.cap ?? "#f4f0e6", deg = (a * 180) / Math.PI;
    const dome: P2[] = []; for (let i = 0; i <= 18; i++) { const t2 = (Math.PI * i) / 18; dome.push([cx - wb * Math.cos(t2), yb + 0.04 * HH - 0.5 * HH * Math.pow(Math.sin(t2), 0.8)]); }
    const body = R(dome);
    p.shadedFill(body, col, mul(col, SH_CLOTH), light, wb, 0.4);
    p.clip(body, () => {
      for (let k = 1; k < 4; k++) p.stroke(R([[cx - wb, yb + 0.06 * HH - k * 0.13 * HH], [cx + wb, yb - 0.14 * HH - k * 0.13 * HH]]), 2.6 * u, "#a89fc0");
      if (o.sash) p.band(R([[cx - wb, yb - 0.02 * HH], [cx + wb, yb - 0.02 * HH]]), o.sash, 0.07 * HH, 0.8 * u);
    });
    p.poly(body, null, ow);
    if (o.sash && !side) { const [jx, jy] = R([[cx, yb - 0.06 * HH]])[0]; p.ell(jx, jy, 7 * u, 8 * u, "#2ab07a", 2 * u, 0, 360, deg); }
  } else if (o.hat === "kofia") {
    // a flat-topped embroidered cap (kofia), white with a stitched band
    const yb = crown + 0.26 * HH, wb = 0.4 * W, ht = 0.26 * HH, col = o.cap ?? "#f6f2e8";
    const body = R([[cx - wb, yb], [cx - wb * 0.98, yb - ht], [cx + wb * 0.98, yb - ht], [cx + wb, yb]]);
    p.shadedFill(body, col, mul(col, SH_CLOTH), light, wb, 0.4);
    p.clip(body, () => { for (let k = 0; k < 2; k++) p.band(R([[cx - wb, yb - (0.07 + 0.1 * k) * HH], [cx + wb, yb - (0.07 + 0.1 * k) * HH]]), "#c8a050", 0.025 * HH, 0.5 * u); });
    p.poly(body, null, ow);
  } else if (o.hat === "beanie" || o.hat === "santa") {
    // a knit winter beanie (o.cap) with a folded cuff and a pompom; "santa" = red cap with white fur trim, drooping tip
    const santa = o.hat === "santa", c = santa ? "#d8262e" : (o.cap ?? "#c8323a"), trim = santa ? "#f8f6f0" : shade(c, 0.78);
    const yb = crown + 0.3 * HH, wb = 0.47 * W, ht = 0.5 * HH;
    const dome: P2[] = []; for (let i = 0; i <= 18; i++) { const t2 = (Math.PI * i) / 18; dome.push([cx - wb * Math.cos(t2), yb - ht * Math.sin(t2)]); }
    if (santa) { const s2 = side ? -1 : 1; dome.splice(9, 1, [cx + s2 * 0.1 * W, yb - ht * 1.08], [cx + s2 * 0.55 * W, yb - ht * 0.55], [cx + s2 * 0.25 * W, yb - ht * 0.92]); }
    const body = R(dome);
    p.shadedFill(body, c, mul(c, SH_FELT), light, wb, 0.4);
    if (!santa) p.clip(body, () => { for (let k = -3; k <= 3; k++) p.stroke(R([[cx + k * 0.12 * W, yb - 0.02 * HH], [cx + k * 0.1 * W, yb - ht * 0.9]]), 1.4 * u, shade(c, 0.82)); });
    p.poly(body, null, ow);
    const cuff = R([[cx - wb - 2 * u, yb + 2 * u], [cx + wb + 2 * u, yb + 2 * u], [cx + wb + 1 * u, yb - 0.13 * HH], [cx - wb - 1 * u, yb - 0.13 * HH]]);
    p.shadedFill(cuff, trim, mul(trim, SH_FELT), light, wb, 0.4); p.poly(cuff, null, ow);
    const [px, py] = santa ? R([[cx + (side ? -1 : 1) * 0.55 * W, yb - ht * 0.55]])[0] : R([[cx, yb - ht - 7 * u]])[0];
    p.ell(px, py, 11 * u, 11 * u, santa ? "#f8f6f0" : "#f4f0e8", ow * 0.8);
  } else if (o.hat === "bonnet") {
    const [bx, by] = R([[cx + (side ? 6 * u : 0), crown + 0.16 * HH]])[0];
    p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
    p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
    const cy = hc + H.b * 0.98;
    p.stroke([[cx - 14 * u, cy - 4 * u], [cx, cy + 2 * u], [cx + 14 * u, cy - 4 * u]], 2 * u, BONNET_BRIM);
  }
};

// ---------------- bodies ----------------
export type Arms = [P2[], P2[]];
/** held prop; for the hammer the number is the strike 0 (raised) .. 1 (struck) */
export type Prop = null | "icecream" | "shako" | "rod" | ["hammer", number] | ["pick", number]
  | "phone" | "phoneUp" | "wrenchUp" | "cup" | "brushUp" | "gavelUp" | "gavelDown" | "bomb" | "point" | "bag" | "basket" | "paper" | "paperUp" | "photo" | "ladle" | "wrench" | "sack" | "plate" | "hug" | "mirrorUp" | "coinUp" | "hold"
  | "cane" | "letter" | "keys" | "chalk" | "salute";
const ONE_HAND = new Set(["phone", "phoneUp", "paper", "paperUp", "ladle", "wrench", "wrenchUp", "sack", "plate", "cup", "brushUp", "gavelUp", "gavelDown", "bomb", "point", "mirrorUp", "coinUp", "cane", "letter", "keys", "chalk", "salute"]);

const BUILD: Record<Build, { a: number; torso: number; legs: number; tw: number }> = {
  adult: { a: 118, torso: 1.1, legs: 1.4, tw: 0.8 },
  stout: { a: 118, torso: 1.15, legs: 1.32, tw: 0.92 },
  kid: { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 },
};

export type FrontOpts = {
  /** the arms are drawn by the scene (a prop card) */
  noArms?: boolean;
  /** the mouth is speaking (talk.ts) or screaming: [open, wide, lip on the teeth]; open above 1 = a scream */
  say?: [number, number, boolean] | null;
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "sit" | "fall" | "dance"; look?: number; blink?: boolean | number; lift?: number;
  prop?: Prop; tilt?: number; headTilt?: number; wave?: number;
  /** canvas angle the key light comes FROM (painted crescent + thick outline side) */
  light?: number; facing?: -1 | 0 | 1; seed?: number;
  /** 0..1: the brim throws the face into shadow, chin still lit */
  shade?: number;
};

const footStroke = (p: Pen, a: P2, b: P2, w: number, col: string) => {
  if (col !== INK) p.stroke([a, b], w + 3, INK);
  p.stroke([a, b], w, col);
};

/** the monster shoes. side view: sneaker on a three-toed iron plate, toes forward (+x); (ax, ay) = the ankle */
const IRON = "#8a92a6", IRONL = "#b8c0d0", IRONL2 = "#6c7488";
export const ironSide = (p: Pen, a: P2, u: number, pitch: number, near: boolean) => {
  const c = Math.cos(pitch), s = Math.sin(pitch), M = (x: number, y: number): P2 => [a[0] + (x * c - y * s) * u, a[1] + (x * s + y * c) * u];
  const f = near ? IRON : IRONL2;
  p.poly([M(6, 11), M(58, 6), M(84, 16), M(60, 21), M(6, 21)], IRONL2, 2.4 * u);
  p.poly([M(-24, 13), M(-16, 7), M(26, 7), M(60, 10), M(90, 21), M(62, 24), M(-20, 24)], f, 2.8 * u);
  p.stroke([M(-12, 12), M(56, 14)], 2.2 * u, near ? IRONL : f);
  p.poly([M(-10, -14), M(9, -14), M(12, -3), M(27, 1), M(31, 9), M(-12, 9)], near ? "#33303c" : "#25222c", 2.6 * u);
  p.poly([M(-13, 6), M(32, 6), M(32, 11), M(-13, 11)], "#f4f0e6", 2 * u); for (const y of [-10, -5]) p.stroke([M(3, y), M(11, y + 1)], 2 * u, "#f4f0e6");
};
/** front view: three toes fanning toward the lens */
export const ironFront = (p: Pen, x: number, y: number, u: number, side: number) => {
  const M = (a: number, b: number): P2 => [x + a * u, y + b * u];
  for (const [dx, dy] of [[-27, 16], [27, 16], [side * 2, 23]] as const) p.poly([M(dx * 0.2 - 8, -2), M(dx * 0.2 + 8, -2), M(dx + 7, dy - 3), M(dx, dy + 3), M(dx - 7, dy - 3)], IRON, 2.6 * u);
  for (const dx of [-15, 15]) p.stroke([M(dx * 0.5, 3), M(dx, 9)], 2.2 * u, IRONL);
  p.poly([M(-10, -22), M(10, -22), M(13, -2), M(11, 5), M(-11, 5), M(-13, -2)], "#33303c", 2.6 * u);
  p.poly([M(-12, -3), M(12, -3), M(11, 6), M(-11, 6)], "#f4f0e6", 2.2 * u); for (const b of [-18, -13, -8]) p.stroke([M(-6, b), M(6, b)], 2.2 * u, "#f4f0e6");
};

type PD = (p: Pen, hx: number, hy: number, u: number, W: number, HH: number, tcx: number) => void;
export const portrait = (p: Pen, x: number, y: number, u: number, s: number) => {
  p.poly([[x - 22 * u * s, y - 27 * u * s], [x + 22 * u * s, y - 27 * u * s], [x + 22 * u * s, y + 27 * u * s], [x - 22 * u * s, y + 27 * u * s]], "#7a4a2a", 2 * u);
  p.poly([[x - 17 * u * s, y - 22 * u * s], [x + 17 * u * s, y - 22 * u * s], [x + 17 * u * s, y + 22 * u * s], [x - 17 * u * s, y + 22 * u * s]], "#bfe0f4", 1.2 * u);
  p.ell(x, y + 17 * u * s, 13 * u * s, 7 * u * s, "#f4f4f0", 1.2 * u, 180, 360);
  p.ell(x, y - 1 * u * s, 9 * u * s, 10 * u * s, "#e9b98e", 1.2 * u);
  p.ell(x, y - 9 * u * s, 10 * u * s, 4.5 * u * s, "#f4f4f0", 1.2 * u, 180, 360);
  p.poly([[x - 9 * u * s, y - 9 * u * s], [x + 9 * u * s, y - 9 * u * s], [x + 12 * u * s, y - 7 * u * s], [x - 12 * u * s, y - 7 * u * s]], "#1f2a44", 0.8 * u);
  p.dot(x - 3.5 * u * s, y - 1 * u * s, 1.3 * u * s); p.dot(x + 3.5 * u * s, y - 1 * u * s, 1.3 * u * s);
  p.arc(x, y + 3 * u * s, 3.5 * u * s, 2 * u * s, 20, 160, 1 * u * s);
};
const PROP_DRAW: Record<string, PD> = {
  phone: (p, hx, hy, u) => { p.poly([[hx - 8 * u, hy - 16 * u], [hx + 8 * u, hy - 16 * u], [hx + 8 * u, hy + 10 * u], [hx - 8 * u, hy + 10 * u]], "#2b2f3a", 2 * u); p.dot(hx - 4 * u, hy - 11 * u, 1.6 * u, "#8fa0b8"); },
  phoneUp: (p, hx, hy, u) => { p.poly([[hx - 10 * u, hy - 30 * u], [hx + 10 * u, hy - 30 * u], [hx + 10 * u, hy + 4 * u], [hx - 10 * u, hy + 4 * u]], "#2b2f3a", 2 * u); p.dot(hx - 5 * u, hy - 24 * u, 2 * u, "#8fa0b8"); },
  paper: (p, hx, hy, u) => { p.poly([[hx - 20 * u, hy - 34 * u], [hx + 14 * u, hy - 34 * u], [hx + 14 * u, hy + 8 * u], [hx - 20 * u, hy + 8 * u]], "#fbf8ef", 2 * u); for (let i = 0; i < 4; i++) p.stroke([[hx - 14 * u, hy - 24 * u + i * 7 * u], [hx + 8 * u, hy - 24 * u + i * 7 * u]], 1.4 * u, "#9aa4b8"); },
  paperUp: (p, hx, hy, u) => {
    p.poly([[hx - 30 * u, hy - 50 * u], [hx + 22 * u, hy - 50 * u], [hx + 22 * u, hy + 6 * u], [hx - 30 * u, hy + 6 * u]], "#fbf8ef", 2.2 * u);
    p.poly([[hx - 25 * u, hy - 45 * u], [hx + 17 * u, hy - 45 * u], [hx + 17 * u, hy + 1 * u], [hx - 25 * u, hy + 1 * u]], null, 1.2 * u);
    p.ell(hx - 4 * u, hy - 26 * u, 10 * u, 10 * u, "#f2c531", 1.6 * u);
    p.poly([[hx - 9 * u, hy - 18 * u], [hx - 12 * u, hy - 6 * u], [hx - 6 * u, hy - 10 * u]], "#d2453c", 1 * u);
    p.poly([[hx + 1 * u, hy - 18 * u], [hx + 4 * u, hy - 6 * u], [hx - 2 * u, hy - 10 * u]], "#d2453c", 1 * u);
  },
  ladle: (p, hx, hy, u) => { p.band([[hx + 2 * u, hy + 6 * u], [hx + 30 * u, hy - 46 * u]], "#9aa1aa", 3.2 * u, 1.2 * u, "round"); p.ell(hx + 33 * u, hy - 50 * u, 9 * u, 6 * u, "#9aa1aa", 1.6 * u); },
  wrench: (p, hx, hy, u) => { p.band([[hx, hy + 8 * u], [hx + 18 * u, hy - 40 * u]], "#9aa1aa", 5 * u, 1.4 * u, "round"); p.ell(hx + 20 * u, hy - 44 * u, 8 * u, 8 * u, "#9aa1aa", 1.6 * u); p.dot(hx + 22 * u, hy - 49 * u, 3.4 * u, "#6a707a"); },
  wrenchUp: (p, hx, hy, u) => { p.band([[hx, hy + 8 * u], [hx + 10 * u, hy - 46 * u]], "#9aa1aa", 6 * u, 1.4 * u, "round"); p.ell(hx + 11 * u, hy - 52 * u, 10 * u, 10 * u, "#9aa1aa", 1.8 * u); p.dot(hx + 14 * u, hy - 58 * u, 4.4 * u, "#6a707a"); },
  cup: (p, hx, hy, u) => { p.poly([[hx - 10 * u, hy - 20 * u], [hx + 10 * u, hy - 20 * u], [hx + 8 * u, hy + 4 * u], [hx - 8 * u, hy + 4 * u]], "#b9c0c8", 1.8 * u); p.ell(hx, hy - 20 * u, 10 * u, 3.5 * u, "#5c2c10", 1.2 * u); },
  brushUp: (p, hx, hy, u) => { p.band([[hx, hy + 8 * u], [hx + 6 * u, hy - 40 * u]], "#a8724a", 5 * u, 1.4 * u, "round"); p.poly([[hx - 6 * u, hy - 40 * u], [hx + 18 * u, hy - 43 * u], [hx + 20 * u, hy - 64 * u], [hx - 4 * u, hy - 62 * u]], "#6e3d1e", 1.8 * u); p.ell(hx + 14 * u, hy - 30 * u, 3 * u, 5 * u, "#6e3d1e", 1 * u); },
  gavelUp: (p, hx, hy, u) => { p.band([[hx, hy + 8 * u], [hx + 4 * u, hy - 40 * u]], "#7a4a2a", 5 * u, 1.4 * u, "round"); p.poly([[hx - 14 * u, hy - 40 * u], [hx + 22 * u, hy - 44 * u], [hx + 23 * u, hy - 58 * u], [hx - 13 * u, hy - 54 * u]], "#5a3420", 1.8 * u); },
  gavelDown: (p, hx, hy, u) => { p.band([[hx, hy], [hx + 34 * u, hy + 6 * u]], "#7a4a2a", 5 * u, 1.4 * u, "round"); p.poly([[hx + 30 * u, hy - 12 * u], [hx + 44 * u, hy - 12 * u], [hx + 44 * u, hy + 24 * u], [hx + 30 * u, hy + 24 * u]], "#5a3420", 1.8 * u); },
  bomb: (p, hx, hy, u) => { p.ell(hx + 4 * u, hy - 10 * u, 16 * u, 16 * u, "#1f2128", 2 * u); p.stroke([[hx + 14 * u, hy - 24 * u], [hx + 20 * u, hy - 36 * u], [hx + 26 * u, hy - 40 * u]], 2.4 * u, "#c9b48a"); p.ell(hx + 27 * u, hy - 42 * u, 5 * u, 5 * u, "#ffd24a", 1 * u); p.ell(hx - 2 * u, hy - 16 * u, 4 * u, 3 * u, "#5a5f6a", 0); },
  point: () => {},
  cane: (p, hx, hy, u, _W, HH) => { p.band([[hx + 2 * u, hy - 4 * u], [hx + 26 * u, hy + 1.72 * HH]], "#2a1e1a", 4.2 * u, 1.3 * u, "round"); p.ell(hx + 1 * u, hy - 7 * u, 7 * u, 6 * u, "#e0b040", 1.4 * u); },
  letter: (p, hx, hy, u) => { p.poly([[hx - 4 * u, hy - 26 * u], [hx + 30 * u, hy - 30 * u], [hx + 32 * u, hy - 4 * u], [hx - 2 * u, hy + 0 * u]], "#fbf6e6", 1.8 * u); p.stroke([[hx + 2 * u, hy - 22 * u], [hx + 15 * u, hy - 13 * u], [hx + 28 * u, hy - 25 * u]], 1.2 * u, "#9a8a70"); p.ell(hx + 15 * u, hy - 11 * u, 4 * u, 4 * u, "#b8282e", 0.8 * u); },
  keys: (p, hx, hy, u) => { p.arc(hx, hy + 12 * u, 9 * u, 9 * u, 0, 360, 2.2 * u, "#c8a040"); for (let i = 0; i < 3; i++) { const a = -0.6 + 0.6 * i, x = hx + Math.sin(a) * 20 * u, y = hy + 12 * u + Math.cos(a) * 22 * u; p.band([[hx + Math.sin(a) * 9 * u, hy + 12 * u + Math.cos(a) * 9 * u], [x, y]], "#b8a070", 3 * u, 1 * u, "round"); p.ell(x, y, 3.5 * u, 3.5 * u, "#b8a070", 1 * u); } },
  chalk: (p, hx, hy, u) => { p.band([[hx, hy + 2 * u], [hx + 8 * u, hy - 16 * u]], "#f4f2ea", 4.5 * u, 1.2 * u, "round"); },
  mirrorUp: (p, hx, hy, u) => { p.band([[hx, hy + 4 * u], [hx + 2 * u, hy - 18 * u]], "#c8a040", 5 * u, 1.4 * u, "round"); p.ell(hx + 3 * u, hy - 38 * u, 17 * u, 21 * u, "#d8b040", 2 * u); p.ell(hx + 3 * u, hy - 38 * u, 13 * u, 17 * u, "#bcd8ec", 0); p.stroke([[hx - 4 * u, hy - 46 * u], [hx + 3 * u, hy - 52 * u]], 2.4 * u, "#ffffff"); },
  coinUp: (p, hx, hy, u) => { p.ell(hx + 2 * u, hy - 12 * u, 11 * u, 11 * u, "#f0c030", 2 * u); p.ell(hx + 2 * u, hy - 12 * u, 7 * u, 7 * u, "#e0a820", 0.8 * u); },
  plate: (p, hx, hy, u) => { p.ell(hx, hy - 4 * u, 24 * u, 8 * u, "#f7f4ee", 1.8 * u); p.ell(hx - 6 * u, hy - 8 * u, 10 * u, 5 * u, "#fbfaf6", 1 * u); p.ell(hx + 8 * u, hy - 7 * u, 8 * u, 4 * u, "#b5653f", 1 * u); },
  sack: (p, hx, hy, u, W, HH) => { const cx = hx + 0.3 * W, cy = hy - 0.02 * HH; p.ell(cx, cy, 0.3 * W, 0.24 * HH, "#eadfc4", 2.4 * u, 0, 360, -20); p.band([[cx - 0.22 * W, cy + 8 * u], [cx + 0.2 * W, cy - 18 * u]], "#3b7fd0", 6 * u, 1 * u); },
  bag: (p, hx, hy, u) => {
    p.arc(hx, hy + 8 * u, 9 * u, 10 * u, 180, 360, 2 * u);
    p.poly([[hx - 18 * u, hy + 10 * u], [hx + 18 * u, hy + 10 * u], [hx + 22 * u, hy + 52 * u], [hx - 22 * u, hy + 52 * u]], "#f4f1ea", 2 * u);
    p.ell(hx - 7 * u, hy + 10 * u, 6 * u, 9 * u, "#5aa84c", 1.4 * u); p.ell(hx + 8 * u, hy + 9 * u, 5 * u, 5 * u, "#e2453c", 1.4 * u);
  },
};
const drawTwoHand = (p: Pen, pn: string, l: P2, r: P2, u: number, W: number, HH: number) => {
  const x = (l[0] + r[0]) / 2, y = (l[1] + r[1]) / 2;
  if (pn === "basket") {
    for (const [k, c] of [[-0.25, "#7ab0e0"], [0.05, "#f2c94c"], [0.3, "#e88a9a"]] as const) p.ell(x + k * W, y - 0.08 * HH, 0.18 * W, 0.08 * HH, c, 1.6 * u);
    const bp: P2[] = [[x - 0.5 * W, y - 0.06 * HH], [x + 0.5 * W, y - 0.06 * HH], [x + 0.42 * W, y + 0.3 * HH], [x - 0.42 * W, y + 0.3 * HH]];
    p.poly(bp, "#c99b5a", 2.4 * u);
    p.clip(bp, () => { for (let i = 0; i < 5; i++) p.stroke([[x - 0.5 * W, y + i * 0.07 * HH], [x + 0.5 * W, y + i * 0.07 * HH]], 1.4 * u, "#9a7040"); });
  } else if (pn === "photo") portrait(p, x, y - 10 * u, u, 1.25);
  p.dot(l[0], l[1], 5.5 * u); p.dot(r[0], r[1], 5.5 * u);
};
const longHairBack = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, ow: number) => {
  const col = o.hair ?? "#3a2a22";
  const lb = blobPts(cx, hc + 0.5 * H.b, { ...H, a: H.a * 1.13, b: H.b * 1.5, asym: 0, egg: -0.1, nTop: 2.2, nBot: 2.4, seed: H.seed + 5 });
  p.shadedFill(lb, col, mul(col, SH_FELT), light, H.a * 1.13);
  p.inkRing(lb, ow * 0.9, thickAngle(light));
};
export const bodyFront = (p: Pen, o: Outfit, opts: FrontOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave,
    light = DEF_LIGHT, facing = 0, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
  // body bob 5 % (march) / 3 % (stroll) of the height, lowest at contact (phase 0 and 0.5)
  const bob = mode === "dance" ? 0.04 * tall * Math.cos(2 * two * phase) : mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
  const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 6.4 * u;
  const legCol = o.pants, footCol = o.boots;
  const legW = 9 * u, footW = 7.5 * u;
  // ---- legs + feet (not rotated) ----
  p.rot = null;
  if (mode === "sit") {
    for (const side of [-1, 1]) {
      const h: P2 = [300 + side * 15 * u, hipY], k: P2 = [300 + side * 36 * u, hipY + 0.2 * HH], f: P2 = [300 + side * 44 * u, sole - 8 * u];
      leg2(p, curve(h, k, f), legW, legCol);
      footStroke(p, [f[0] - side * 2 * u, f[1]], [f[0] + side * 12 * u, f[1] - 5 * u], footW, footCol);
    }
  } else if (mode === "fall") {
    const legs: [P2, P2, P2][] = [
      [[300 - 15 * u, hipY], [300 - 46 * u, hipY + 0.5 * HH], [300 - 70 * u, hipY + 0.72 * HH]],
      [[300 + 15 * u, hipY], [300 + 50 * u, hipY + 0.45 * HH], [300 + 76 * u, hipY + 0.22 * HH]],
    ];
    legs.forEach(([h, k, f], i) => {
      leg2(p, curve(h, k, f), legW, legCol);
      footStroke(p, f, [f[0] + (i ? 14 : -14) * u, f[1] + (i ? -6 : 4) * u], footW, footCol);
    });
  } else if (o.dress) {
    for (const side of [-1, 1]) {
      const kick = mode === "dance" ? Math.max(0, Math.sin(two * (phase + (side > 0 ? 0.5 : 0)))) * lift * 0.9 : 0;
      const fx = 300 + side * (12 * u + kick * 0.25), fy = sole - 4 * u - kick;
      leg2(p, [[fx, sole - 0.4 * HH], [fx + side * u, fy]], legW, legCol);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 12 * u, fy + u], footW, footCol);
    }
  } else {
    const L = mode === "dance" ? lift * 1.7 : mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
      const hx = 300 + side * 15 * u, fx = 300 + side * (o.iron ? 36 : 22) * u, fy = sole - (o.iron ? 26 : 4) * u - up;
      const k: P2 = [(hx + fx) / 2 + side * (1.5 * u + up * 0.16), (hipY + fy) / 2 - up * 0.08];
      leg2(p, curve([hx, hipY], k, [fx, fy - (o.iron ? 12 * u : 0)]), legW, legCol);
      if (o.iron) ironFront(p, fx, fy, u, side); else footStroke(p, [fx - side * 3 * u, fy], [fx + side * 13 * u, fy + 0.5 * u], footW, footCol);
    }
  }
  // ---- upper body: rotates about the hips (tilt + a small weight-shift sway on every step) ----
  const sway = mode === "dance" ? 9 * Math.sin(two * phase) : mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
  const A = tilt + sway;
  p.rot = A ? [rad(A), 300, hipY] : null;
  const dress = !!o.dress && mode !== "sit" && mode !== "fall";
  const T: Blob = { a: ((Bd.tw / 2) * W) / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: o.build === "stout" ? 0.17 : 0.12,
    asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const sh = (side: number): P2 => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const hang = (side: number, fwd: number): [P2, P2, P2] => {
    const S = sh(side), ex = tcx + side * (1.12 * T.a + 4 * u);
    const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
    return [S, [ex, S[1] + 0.48 * HH], [hx, chin + 1.04 * HH - Math.abs(fwd) * 9 * u]];
  };
  const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
  // rifle at the order: butt by the right hip, held by the hanging right hand, muzzle past the crown
  const R0: P2 = [300 + 47 * u, torsoBot + 0.12 * HH], R1: P2 = [300 + 64 * u, crown - 0.32 * HH];
  const rifle = !!o.rifle && (mode === "march" || mode === "stand" || mode === "stroll");
  type Arm = { pts: [P2, P2, P2]; front: boolean };
  const arms: Arm[] = [];
  const pn = typeof prop === "string" ? prop : null;
  const oneHand = (n: string): Arm => {
    const S = sh(1);
    if (n === "phoneUp" || n === "mirrorUp" || n === "coinUp") return { pts: [S, [tcx + 1.25 * T.a + 16 * u, S[1] - 0.02 * HH], [tcx + 1.35 * T.a + 24 * u, S[1] - 0.42 * HH]], front: true };
    if (n === "salute") return { pts: [S, [tcx + 1.55 * T.a + 22 * u, S[1] - 0.12 * HH], [tcx + 0.62 * T.a + 6 * u, S[1] - 0.78 * HH]], front: true };
    if (n === "point") return { pts: [S, [tcx + 1.4 * T.a + 22 * u, S[1] + 0.02 * HH], [tcx + 1.95 * T.a + 46 * u, S[1] - 0.04 * HH]], front: true };
    if (n === "paperUp" || n === "wrenchUp" || n === "brushUp" || n === "gavelUp" || n === "chalk") return { pts: [S, [tcx + 1.15 * T.a + 12 * u, S[1] - 0.2 * HH], [tcx + 1.0 * T.a + 12 * u, S[1] - 0.72 * HH]], front: true };
    if (n === "sack") return { pts: [S, [tcx + 1.15 * T.a + 8 * u, S[1] - 0.02 * HH], [tcx + 0.95 * T.a + 4 * u, S[1] - 0.36 * HH]], front: true };
    return { pts: [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.42 * T.a, S[1] + 0.38 * HH]], front: true };
  };
  if (pn === "basket" || pn === "photo" || pn === "hug" || pn === "hold") {
    for (const s of [-1, 1]) {
      const S = sh(s);
      if (pn === "hug") arms.push({ pts: [S, [tcx + s * (1.25 * T.a + 12 * u), S[1] + 0.1 * HH], [tcx + s * (1.5 * T.a + 24 * u), S[1] + 0.34 * HH]], front: true });
      else arms.push({ pts: [S, [tcx + s * (1.05 * T.a + 4 * u), S[1] + 0.42 * HH], [tcx + s * 0.34 * T.a, S[1] + (pn === "basket" ? 0.6 : 0.36) * HH]], front: true });
    }
  } else if (mode === "sit" && pn && ONE_HAND.has(pn)) {
    arms.push({ pts: [sh(-1), [tcx - (1.1 * T.a + 6 * u), sh(-1)[1] + 0.4 * HH], [tcx - (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]], front: false });
    arms.push(oneHand(pn));
  } else if (mode === "sit") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.1 * T.a + 6 * u), sh(side)[1] + 0.4 * HH], [tcx + side * (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]], front: false });
  else if (mode === "dance") for (const side of [-1, 1]) {
    const S = sh(side), w = Math.sin(two * phase + (side > 0 ? 0 : Math.PI)), up = wave ?? 1;
    arms.push({ pts: [S, [tcx + side * (1.2 * T.a + 12 * u), S[1] - 0.18 * HH * up + 0.08 * HH * w], [tcx + side * (1.3 * T.a + 20 * u + 8 * u * w), S[1] - 0.62 * HH * up + 0.14 * HH * w]], front: false });
  }
  else if (mode === "fall") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.15 * T.a + 12 * u), sh(side)[1] - 0.25 * HH], [tcx + side * (1.3 * T.a + 24 * u), sh(side)[1] - 0.68 * HH]], front: false });
  else {
    arms.push({ pts: prop === "shako" ? hang(-1, 0) : hang(-1, -sw), front: false });
    if (rifle) {
      const G = lerp2(R0, R1, 0.1);
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.45 * HH], G], front: false });
    } else if (wave !== undefined) {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.1 * T.a + 10 * u + 3 * u * wave, S[1] - 0.22 * HH], [tcx + 1.18 * T.a + 16 * u + 12 * u * wave, S[1] - 0.6 * HH]], front: false });
    } else if (pn && ONE_HAND.has(pn)) {
      arms.push(oneHand(pn));
    } else if (pn === "bag") {
      arms.push({ pts: hang(1, sw), front: true });
    } else if (prop === "icecream" || prop === "rod") {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.5 * T.a, S[1] + 0.4 * HH]], front: true });
    } else if (Array.isArray(prop)) {
      const S = sh(1), k = clamp(prop[1], 0, 1);
      const E = lerp2([tcx + 1.1 * T.a + 10 * u, S[1] - 0.15 * HH], [tcx + 1.2 * T.a + 10 * u, S[1] + 0.3 * HH], k);
      const Hd = lerp2([tcx + 1.15 * T.a + 14 * u, S[1] - 0.55 * HH], [tcx + 1.45 * T.a + 22 * u, S[1] + 0.35 * HH], k);
      arms.push({ pts: [S, E, Hd], front: true });
    } else arms.push({ pts: hang(1, sw), front: false });
  }
  const drawArm = (a: Arm) => { const c = bentC(a.pts[0], a.pts[1], a.pts[2]); p.stroke(c, 15 * u); p.stroke(c, 8.6 * u, o.jacket); fist(p, a.pts[2][0], a.pts[2][1], u, skin); };
  if (opts.noArms) arms.length = 0;
  // behind the body: rifle, sword, arms
  if (rifle) {
    p.band([R0, R1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(R0, R1, 0.6), R1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  if (o.sword && mode !== "sit") {
    const s0: P2 = [tcx - 0.75 * T.a, torsoBot - 0.2 * HH];
    p.band([s0, [s0[0] - Math.sin(rad(25)) * 0.8 * HH, s0[1] + Math.cos(rad(25)) * 0.8 * HH]], "#c9ccd2", 3 * u, 1.2 * u, "round");
  }
  if (o.hat === "long") {
    const [cpx0, cpy0] = rotAbout([300, chin], rad(A), [300, hipY]), Ah0 = A + headTilt;
    const keep = p.rot;
    p.rot = Ah0 ? [rad(Ah0), 300, chin, cpx0 - 300, cpy0 - chin] : null;
    longHairBack(p, o, H, 300, hc, light, ow);
    p.rot = keep;
  }
  for (const a of arms) if (!a.front) drawArm(a);
  // torso / dress: shaded fill -> clothing clipped to it -> thick-thin ink ring
  if (dress) {
    const D: Blob = { a: 0.5 * W * 0.98, b: 0.5 * ((sole - 0.35 * HH) - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0.03 * facing, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(300, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, o.dress!, mul(o.dress!, SH_CLOTH), light);
    p.inkRing(dp, ow, thick);
    const Sw: Blob = { a: 0.37 * W, b: 0.3 * HH, nTop: 2.2, nBot: 2.4, egg: 0.1, asym: 0, rot: 0, noise: 0.006, seed: seed + 8 };
    const sp = blobPts(300, chin + 0.12 * HH, Sw);
    p.gradFill(sp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.inkRing(sp, ow * 0.9, thick);
  } else {
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.clip(tp, () => {
      if (o.belt) p.band([[tcx - 0.86 * T.a, torsoBot - 0.15 * HH], [tcx, torsoBot - 0.135 * HH], [tcx + 0.86 * T.a, torsoBot - 0.15 * HH]], o.belt!, 7 * u, 1.8 * u);
      if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
      if (!o.back) tailor(p, { cx: tcx, a: T.a, top: chin, bot: torsoBot, u, facing, col: o.jacket, dark: shade(o.jacket, 0.62), light: mix(o.jacket, "#ffffff", 0.22), ink: INK,
        shirt: o.shirt, tie: o.tie, button: o.buttons, cut: o.cut ?? (seed % 3 === 0 ? "coat" : seed % 3 === 1 ? "vest" : "braces"), pants: o.pants, seed });
    });
    if (o.sash) { const s = facing || 1; p.poly([[tcx + s * 0.55 * T.a, torsoBot - 0.3 * HH], [tcx + s * 0.75 * T.a, torsoBot + 0.05 * HH], [tcx + s * 0.45 * T.a, torsoBot + 0.02 * HH]], o.sash, 1.6 * u); }
    p.inkRing(tp, ow, thick);
    if (o.epaulets) for (const sd of [-1, 1]) { const [ex2, ey2] = sh(sd); const cx2 = ex2 - sd * 4 * u, cy2 = ey2 - 3 * u;
      for (let i = 0; i < 6; i++) { const fx2 = cx2 + sd * (-9 + 3.6 * i) * u; p.stroke([[fx2, cy2 + 3 * u], [fx2 + sd * 1.2 * u, cy2 + 12 * u]], 2.6 * u, mix(o.epaulets, INK, 0.25)); }
      p.ell(cx2, cy2, 14 * u, 6.5 * u, o.epaulets, 2.2 * u); p.ell(cx2 - sd * 2 * u, cy2 - 1.5 * u, 6 * u, 2.4 * u, mix(o.epaulets, "#ffffff", 0.45), 0); }
  }
  // in front of the body: hands holding props
  for (const a of arms) if (a.front) {
    drawArm(a);
    const [hx, hy] = a.pts[2];
    if (prop === "icecream") {
      p.poly([[hx - 8 * u, hy - 12 * u], [hx + 8 * u, hy - 12 * u], [hx, hy + 7 * u]], "#e0a35a", 1.8 * u);
      p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
      fist(p, hx, hy, u, skin);
    } else if (Array.isArray(prop)) {
      const ang = rad(-70 + 105 * clamp(prop[1], 0, 1));
      const Rh = (pts: P2[]) => rotPts(pts, ang, hx, hy);
      if (prop[0] === "pick") {
        p.band(Rh([[hx, hy + 14 * u], [hx, hy - 60 * u]]), "#8a5a34", 5 * u, 1.5 * u, "round");
        p.poly(Rh([[hx - 34 * u, hy - 50 * u], [hx - 8 * u, hy - 66 * u], [hx + 8 * u, hy - 66 * u], [hx + 36 * u, hy - 50 * u], [hx + 8 * u, hy - 58 * u], [hx - 8 * u, hy - 58 * u]]), "#8d949c", 2.2 * u);
      } else {
        p.band(Rh([[hx, hy + 12 * u], [hx, hy - 44 * u]]), "#8a5a34", 5 * u, 1.5 * u, "round");
        p.poly(Rh([[hx - 12 * u, hy - 58 * u], [hx + 20 * u, hy - 58 * u], [hx + 20 * u, hy - 42 * u], [hx - 12 * u, hy - 42 * u]]), "#7d848c", 2.2 * u);
      }
      fist(p, hx, hy, u, skin);
    } else if (pn && PROP_DRAW[pn]) {
      PROP_DRAW[pn](p, hx, hy, u, W, HH, tcx);
      fist(p, hx, hy, u, skin);
    } else if (prop === "rod") {
      const tip: P2 = [hx + 150 * u, hy - 210 * u];
      p.band([[hx - 8 * u, hy + 10 * u], tip], "#7a4a2a", 3.2 * u, 1.2 * u, "round");
      p.stroke([tip, [tip[0] + 18 * u, hy + 60 * u]], 1.0 * u, "#f4f1ea");
      fist(p, hx, hy, u, skin);
    }
  }
  if (pn === "basket" || pn === "photo") drawTwoHand(p, pn, arms[0].pts[2], arms[1].pts[2], u, W, HH);
  if (prop === "shako") { // carried by the left hand
    const [hx, hy] = arms[0].pts[2];
    p.poly([[hx - 14 * u, hy + 3 * u], [hx + 14 * u, hy + 3 * u], [hx + 16 * u, hy + 30 * u], [hx - 16 * u, hy + 30 * u]], "#3a3d47", 2.2 * u);
    p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
    fist(p, hx, hy, u, skin);
  }
  // ---- head: rotates with the body, plus its own tilt about the chin ----
  const Ah = A + headTilt, [cpx, cpy] = rotAbout([300, chin], rad(A), [300, hipY]);
  p.rot = Ah ? [rad(Ah), 300, chin, cpx - 300, cpy - chin] : null;
  hatBehind(p, o, H, 300, hc, light, thick, ow, false);
  const hp = blobPts(300, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  if (opts.shade) { const g = p.g, [, y0] = p.P(300, hc - H.b), [, y1] = p.P(300, hc + H.b), gr = g.createLinearGradient(0, y0, 0, y1); for (const [k, a] of [[0, 1], [0.66, 0.9], [0.84, 0.25], [1, 0]]) gr.addColorStop(k, `rgba(20,10,34,${a * opts.shade})`); g.save(); g.beginPath(); hp.forEach(([x, y], i) => { const [X, Y] = p.P(x, y); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.clip(); g.fillStyle = gr; g.fillRect(-4000, -4000, 9000, 9000); g.restore(); }
  if (o.back) { p.poly(hp.map(([x, y], i) => [x, Math.min(y, hc + 0.24 * HH + (i % 2) * 0.04 * HH)] as P2), o.hair ?? "#6e3426", 0); for (const q of [-1, 1]) p.ell(300 + q * 0.5 * W, hc + 0.1 * HH, 0.07 * W, 0.1 * HH, skin, ow * 0.7); }
  p.inkRing(hp, ow, thick);
  if (o.beard) p.ell(300 + 6 * facing * u, hc + 0.5 * H.b, 0.66 * H.a, 0.5 * H.b, o.beard, ow * 0.7, 0, 180);
  hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "long" && o.hat !== "bonnet" && o.hat !== "cap" && o.hat !== "beanie" && o.hat !== "santa";
  if (!o.back) faceFront(p, 300, hc, W, expr, facing, look, lid, brim, skin, o.moustache, o.build === "stout", !["cap", "hair", "beret", "ladyhat", "braids"].includes(o.hat ?? ""), opts.say);
  if (o.ache) { // toothache: a swollen cheek and a spotted green cloth tied round the jaw, its knot on top
    const c = "#a9d0fa", uu = W / 100, sd = facing || 1; p.ell(300 + sd * 0.44 * W, hc + 0.2 * HH, 15 * uu, 17 * uu, "#f08a70", 0); p.arc(300 + sd * 0.44 * W, hc + 0.2 * HH, 15 * uu, 17 * uu, sd > 0 ? -80 : 100, sd > 0 ? 80 : 260, 3 * uu);
    for (const q of [-1, 1]) { const B: P2[] = Array.from({ length: 13 }, (_, i) => { const a = -1.35 + (i / 12) * 2.55; return [300 + q * 0.47 * W * Math.cos(a), hc + 0.52 * HH * Math.sin(a)] as P2; }); p.stroke(B, 21 * uu, INK); p.stroke(B, 15 * uu, c); for (let i = 1; i < 12; i += 2) p.ell(B[i][0], B[i][1], 2.6 * uu, 2.6 * uu, "#4f62a8", 0); }
    for (const q of [-1, 1]) p.poly([[300, hc - 0.54 * HH], [300 + q * 0.2 * W, hc - 0.84 * HH], [300 + q * 0.32 * W, hc - 0.7 * HH], [300 + q * 0.1 * W, hc - 0.5 * HH]], c, 3 * uu); p.ell(300, hc - 0.54 * HH, 7 * uu, 6 * uu, c, 3 * uu);
  }
  p.rot = null;
};

export type SideOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stand" | "swing" | "push" | "kick"; /** the near arm is drawn by the caller */ noNear?: boolean; blink?: boolean | number; stomp?: number; pose?: number;
  /** step length as a multiple of 0.8 m (370 units): matches 1.6 m/s at 2 steps/s; scale by the view's foreshortening */
  stride?: number; light?: number; seed?: number;
  /** push mode: where the hands land at pose 1, in final canvas units (e.g. the swing kid's back) */
  hand?: [number, number];
};

const leg2 = (p: Pen, pts: P2[], w: number, c: string) => { p.stroke(pts, w * 1.75); p.stroke(pts, w, c); };
/** a closed hand round whatever is held: three fingers and a thumb */
const fist = (p: Pen, x: number, y: number, u: number, skin: string) => { for (const k of [0, 1]) { const c = k ? skin : INK, w = k ? 5.4 * u : 11 * u; for (const d of [-5, 0, 5]) p.stroke([[x - 5 * u, y + d * u], [x + 5 * u, y + (d + 0.6) * u]], w, c); } for (const d of [-2.5, 2.7]) p.stroke([[x - 4 * u, y + d * u], [x + 6 * u, y + d * u]], 1.3 * u); };
/** two-bone leg, knee bending forward (+x) */
const ik = (hip: P2, ank: P2, l1: number, l2: number): P2 => {
  const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
  return [hip[0] + l1 * Math.cos(k), hip[1] + l1 * Math.sin(k)];
};

/** hip height of the seated kid in `swing` mode (design units); swingKid seats the torso bottom on the plank */
const SWING_HIP = 733;

/** side view facing screen-right; march footfalls land at phase 0 (near foot) and 0.5 (far foot), like the front view.
 *  The stance foot is planted: it slides back at exactly the walking speed while the hip rises and falls over it. */
export const bodySide = (p: Pen, o: Outfit, opts: SideOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H: Blob = { ...headBlob(seed, Bd.a, 1), asym: 0.12, rot: rad(3 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - (o.iron ? 25 : 4) * u;
  const thick = thickAngle(light), ow = 6.4 * u;
  const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
  const nearCol = mix(o.pants, INK, 0.55), farCol = mix(o.pants, INK, 0.75), footCol = o.boots;
  type LegS = { ank: P2; pitch: number; near: boolean };
  const legs: LegS[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  if (mode === "march") {
    const S = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      if (c < 0.5) { const s = c / 0.5; return { x: S / 2 - S * s, h: 0, stance: true, s }; }
      const s = (c - 0.5) / 0.5; // swing: cycloid in world space, so the foot leaves and lands at zero ground speed
      return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(2 * Math.PI * s), h: liftH * Math.sin(Math.PI * s), stance: false, s };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const)
      legs.push({ ank: [300 + L.x, ankY - L.h], pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)), near });
    lean = 4 + 3 * Math.cos(2 * two * phase); // 7 deg at contact, 1 deg at passing
    nearFwd = nL.x / (S / 2);
  } else if (mode === "kick") { // one planted leg, the other swinging from the hip; pose = -1 back .. 1 forward
    const a = rad(62 * pose); hipY = ankY - legLen * 0.985;
    legs.push({ ank: [300, ankY], pitch: 0, near: false }, { ank: [300 + Math.sin(a) * legLen * 0.96, hipY + Math.cos(a) * legLen * 0.96], pitch: -a * 0.75, near: true });
    lean = -13 * pose; nearFwd = -1.5 * pose;
  } else if (mode === "push") {
    hipY = ankY - 0.87 * legLen;
    legs.push({ ank: [300 - 0.5 * legLen, ankY], pitch: rad(-8), near: false }, { ank: [300 + 0.32 * legLen, ankY], pitch: 0, near: true });
    lean = 14 * pose;
  } else if (mode === "swing") {
    hipY = SWING_HIP;
    const a = rad(60 * pose);
    for (const [dx, near] of [[-6, false], [0, true]] as const) {
      const knee: P2 = [300 + l1 * 0.98 + dx * u, hipY + 6 * u];
      legs.push({ ank: [knee[0] + l2 * Math.sin(a), knee[1] + l2 * Math.cos(a)], pitch: -a * 0.5, near });
    }
  } else {
    legs.push({ ank: [300 - 4 * u, ankY], pitch: 0, near: false }, { ank: [300 + 4 * u, ankY], pitch: 0, near: true });
  }
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = mode === "swing" ? ([300 + l1 * 0.98 + (L.near ? 0 : -6 * u), hipY + 6 * u] as P2) : ik(hip, L.ank, l1, l2);
    const hp0: P2 = [300 + (L.near ? 0 : -5 * u), hipY];
    leg2(p, [hp0, knee, L.ank], 9 * u, L.near ? o.pants : mul(o.pants, SH_CLOTH));
    const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
    if (o.iron) { ironSide(p, L.ank, u, L.pitch, L.near); continue; }
    footStroke(p, [L.ank[0] - 3 * u * c, L.ank[1] - 3 * u * s], [L.ank[0] + 13 * u * c, L.ank[1] + 13 * u * s + 0.5 * u],
      7.5 * u, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
  }
  // ---- upper body leans about the hip ----
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const T: Blob = { a: (o.build === "stout" ? 0.36 : 0.31) * W, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.5, egg: 0.1, asym: 0.06,
    rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const farArm = mix(o.jacket, INK, 0.68);
  const S: P2 = [tcx + 0.05 * T.a, chin + 0.14 * HH], aLen = 0.95 * HH;
  const swingArm = (ang: number): [P2, P2, P2] => {
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5], a2 = ang + rad(16) * Math.sign(ang || 1);
    return [S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5]];
  };
  const rifle = !!o.rifle && (mode === "march" || mode === "stand");
  const B0: P2 = [tcx + 0.72 * T.a, chin + 0.58 * HH], B1: P2 = [tcx - 0.95 * T.a - 22 * u, crown - 0.4 * HH];
  let near: [P2, P2, P2], far: [P2, P2, P2] | null;
  if (mode === "swing") { near = [S, [S[0] + 12 * u, S[1] - 0.16 * HH], [300 + 6 * u, chin - 0.3 * HH]]; far = [S, [S[0] + 8 * u, S[1] - 0.18 * HH], [300 + 2 * u, chin - 0.36 * HH]]; }
  else if (mode === "push") {
    const reach = 0.55 * HH + 0.45 * HH * pose;
    let hN: P2 = [S[0] + reach, S[1] + 0.06 * HH];
    if (opts.hand) {
      // target is in final canvas units; the arm is drawn inside the lean rotation, so undo it
      const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
      const tg: P2 = [300 + dx * Math.cos(th) - dy * Math.sin(th), hipY + dx * Math.sin(th) + dy * Math.cos(th)];
      hN = [hN[0] + (tg[0] - hN[0]) * pose, hN[1] + (tg[1] - hN[1]) * pose];
    }
    near = [S, [(S[0] + hN[0]) / 2, (S[1] + hN[1]) / 2 + 0.06 * HH], hN];
    far = [S, [(S[0] + hN[0]) / 2 - 4 * u, (S[1] + hN[1]) / 2 - 0.02 * HH], [hN[0] - 6 * u, hN[1] - 0.08 * HH]];
  } else if (rifle) { near = [S, [S[0] - 4 * u, S[1] + 0.42 * HH], B0]; far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(0); }
  else { near = swingArm(rad(-30) * nearFwd * (mode === "kick" ? 1.6 : 1)); far = mode === "march" || mode === "kick" ? swingArm(rad(30) * nearFwd * (mode === "kick" ? -1.6 : 1)) : null; }
  if (far) { p.stroke(far, 15 * u); p.stroke(far, 8.6 * u, farArm); fist(p, far[2][0], far[2][1], u, skin); }
  p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
  p.clip(tp, () => {
    if (o.belt) p.band([[tcx - 0.82 * T.a, torsoBot - 0.15 * HH], [tcx + 0.82 * T.a, torsoBot - 0.15 * HH]], o.belt!, 5.5 * u, 1.8 * u);
    if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
    if (!o.dress) for (let i = 0; i < 3; i++) { const y = chin + 0.16 * HH + i * 0.24 * HH; p.dot(tcx + 0.8 * T.a, y, 3 * u, INK); p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7)); }
  });
  p.inkRing(tp, ow, thick);
  if (o.epaulets) { const cx2 = S[0] - 2 * u, cy2 = S[1] - 4 * u;
    for (let i = 0; i < 5; i++) { const fx2 = cx2 + (-8 + 4 * i) * u; p.stroke([[fx2, cy2 + 3 * u], [fx2 + 0.8 * u, cy2 + 11 * u]], 2.6 * u, mix(o.epaulets, INK, 0.25)); }
    p.ell(cx2, cy2, 12 * u, 6 * u, o.epaulets, 2.2 * u); p.ell(cx2 - 2 * u, cy2 - 1.5 * u, 5 * u, 2.2 * u, mix(o.epaulets, "#ffffff", 0.45), 0); }
  if (rifle) {
    p.band([B0, B1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(B0, B1, 0.6), B1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  if (!opts.noNear) { p.stroke(near, 15 * u); p.stroke(near, 8.6 * u, o.jacket); fist(p, near[2][0], near[2][1], u, skin); }
  // ---- head ----
  const hx = 300 + 4 * u;
  hatBehind(p, o, H, hx, hc, light, thick, ow, true);
  const hp = blobPts(hx, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  if (o.back) { p.poly(hp.map(([x, y], i) => [x, Math.min(y, hc + 0.24 * HH + (i % 2) * 0.04 * HH)] as P2), o.hair ?? "#6e3426", 0); for (const q of [-1, 1]) p.ell(300 + q * 0.5 * W, hc + 0.1 * HH, 0.07 * W, 0.1 * HH, skin, ow * 0.7); }
  p.inkRing(hp, ow, thick);
  if (o.beard) p.ell(hx + 16 * u, hc + 0.5 * H.b, 0.5 * H.a, 0.5 * H.b, o.beard, ow * 0.7, 0, 180);
  hatOn(p, o, hp, H, hx, hc, light, seed, 1, true);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "long" && o.hat !== "bonnet" && o.hat !== "cap" && o.hat !== "beanie" && o.hat !== "santa";
  faceSide(p, hx, hc, W, expr, lid, brim, skin, o.moustache, o.build === "stout");
  p.rot = null;
};

/** rope + seat + seated kid on a 700 x 2300 canvas; the pivot is design (350, 20); kid drawn at 0.92 scale */
export const swingKid = (p: Pen, o: Outfit, kick: number, expr: Expr, light = DEF_LIGHT, blink: number = 0) => {
  const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
  // two ropes from the pivot to the ends of a wide plank, the kid framed between them: a single rope behind the kid
  // ended at the cap and read as a hanging. Far rope behind the kid, near rope drawn over (clear of the face).
  const seat = rope + 18, x0 = 150, x1 = 550;
  p.line([[350, 20], [x0 + 16, seat + 4]], "#a07a4c", 10);
  p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
  const g = p.g;
  g.save();
  g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
  g.scale(k, k);
  bodySide(new Pen(g), o, { expr, mode: "swing", pose: kick, light, seed: 5, blink });
  g.restore();
  p.line([[350, 20], [x1 - 16, seat + 4]], "#a07a4c", 10);
};

// ---------------- effects ----------------
export const fxNote = (p: Pen, kind: number, col = "#1f2a44") => {
  p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
  p.stroke([[110, 190], [110, 40]], 14);
  if (kind === 0) p.poly([[110, 40], [170, 70], [170, 110], [110, 82]], col, 8);
  else {
    p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
    p.stroke([[186, 160], [186, 20]], 14);
    p.poly([[110, 40], [186, 20], [186, 50], [110, 70]], col, 8);
  }
};

/** spark / impact star on a 500 x 500 canvas; t in 0..1 */
export const fxBurst = (p: Pen, t: number, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230) => {
  const c = 250, e = 1 - (1 - t) ** 3;
  for (let i = 0; i < rays; i++) {
    const a = rad((i * 360) / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
    p.poly([[c + r0 * 0.5 * Math.cos(a + 0.18), c + r0 * 0.5 * Math.sin(a + 0.18)], [c + ra * Math.cos(a), c + ra * Math.sin(a)],
      [c + r0 * 0.5 * Math.cos(a - 0.18), c + r0 * 0.5 * Math.sin(a - 0.18)]], col, Math.max(3, 8 * (1 - t)));
  }
  if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};

/** water splash crown on an 800 x 800 canvas; t in 0..1 */
export const fxSplash = (p: Pen, t: number) => {
  const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
  const blue = "#bfe8ff", deep = "#6cc0f0";
  if (rise > 0.02) {
    const pts: P2[] = [];
    for (let i = 0; i < 19; i++) {
      const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
      pts.push([c - 330 + (660 * i) / 18, size - 120 - h]);
    }
    p.poly([...pts, [c + 330, size - 90], [c - 330, size - 90]], blue, 10);
    p.ell(c, size - 100, 360, 46, deep, 10);
  }
  for (let i = 0; i < 8; i++) {
    const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
    if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
  }
};

/** dust puff on a 300 x 300 canvas; t in 0..1 */
export const fxPuff = (p: Pen, t: number) => {
  for (let i = 0; i < 5; i++) {
    const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
    p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
  }
};

/** circling stars on a 420 x 210 canvas */
export const fxStars = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const a = t * Math.PI * 2 + (i * Math.PI) / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts: P2[] = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90); pts.push([x + r * Math.cos(b), y + r * Math.sin(b)]); }
    p.poly(pts, "#ffd84a", 6);
  }
};

/** three jittering strain ticks on a 300 x 300 canvas */
export const fxCreak = (p: Pen, t: number) => {
  const j = 6 * Math.sin(t * 40);
  for (const a of [-30, 0, 30]) {
    const b = rad(a - 90);
    p.stroke([[150 + 70 * Math.cos(b) + j, 230 + 70 * Math.sin(b)], [150 + 100 * Math.cos(b) + 10 + j, 230 + 100 * Math.sin(b)],
      [150 + 130 * Math.cos(b) + j, 230 + 130 * Math.sin(b)]], 10);
  }
};

/** flat water ring (drawn top-down) on a 600 x 600 canvas; t in 0..1 */
export const fxRing = (p: Pen, t: number) => {
  // thin light water rings (white crest, pale blue trailing rings), thinning as they spread
  const g = p.g;
  for (let k = 0; k < 3; k++) {
    const u = t - k * 0.22;
    if (u <= 0 || u >= 1) continue;
    g.beginPath(); g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
    g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa"; g.lineWidth = 9 * (1 - u) + 3; g.stroke();
  }
};

/** text-free sign on a 700 x 520 canvas: "no marching in step on the bridge". A bridge (deck + arch + piers), four
 *  identical pairs of marching legs in the same stride (in step), a bold red X over all of it. */
export const fxSign = (p: Pen) => {
  const g = p.g, RED = "#d42f2f";
  p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
  p.poly(rrect(14, 14, 686, 506, 40), null, 14);
  // bridge: deck, stone arch underneath, two piers
  p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
  g.beginPath(); g.moveTo(112, 470); g.quadraticCurveTo(350, 300, 588, 470);
  g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = "round"; g.stroke();
  for (const x of [88, 612]) p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
  // four identical soldiers' legs mid-stride: same leg forward on every one = in step
  for (const x of [150, 278, 406, 534]) {
    p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);                  // coat hem
    p.stroke([[x - 8, 210], [x + 34, 262], [x + 46, 338]], 15, INK);           // front leg
    p.stroke([[x + 6, 210], [x - 12, 274], [x - 36, 336]], 15, INK);           // back leg
    p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);                          // boots point forward
    p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
  }
  // big red X
  for (const [a, b] of [[[96, 70], [604, 452]], [[604, 70], [96, 452]]] as [[number, number], [number, number]][]) {
    p.stroke([a, b], 58, "#ffffff");
    p.stroke([a, b], 42, RED);
  }
};

/** soft cartoon cloud on a 600 x 300 canvas */
export const fxCloud = (p: Pen, seed: number) => {
  const blobs: [number, number, number][] = [[150, 190, 80], [250, 150, 105], [360, 160, 95], [450, 195, 70], [300, 210, 90]];
  for (const [x, y, r] of blobs) p.ell(x + ((seed * 37) % 20) - 10, y, r, r * 0.8, "#ffffff", 0);
  p.ell(300, 235, 230, 40, "#ffffff", 0);
};

/** cast shadow on a 128 x 256 canvas: dark soft contact pool at the feet (y 205) and a softer tail that runs up the
 *  canvas = away from the sun, fading with distance; multiply colour (sRGB-encoded linear ratio), white = no change */
export const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, WHITE, 0.08)); lg.addColorStop(0.55, mix(col, WHITE, 0.3)); lg.addColorStop(1, mix(col, WHITE, 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(40, 205); g.bezierCurveTo(36, 120, 46, 50, 64, 30); g.bezierCurveTo(82, 50, 92, 120, 88, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};

/** tight contact shadow right under the feet on a 128 x 128 canvas: dark core, short fall-off (multiply colour) */
export const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** floating wooden plank, side-on, on a 320 x 110 canvas */
export const fxPlank = (p: Pen) => {
  p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
  p.line([[40, 46], [150, 44], [270, 50]], "#7d5234", 4);
  p.line([[60, 62], [200, 64], [284, 60]], "#7d5234", 4);
  p.dot(36, 54, 5, INK); p.dot(284, 54, 5, INK);
};

/** floating marching drum (no text) on a 260 x 240 canvas: white shell, red hoops, ink zig-zag cord */
export const fxDrum = (p: Pen) => {
  p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
  p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
  p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
  p.line([[52, 88], [82, 172], [112, 88], [142, 172], [172, 88], [202, 172]], INK, 6);
  p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};

/** soft ground contact blob on a 128 x 128 canvas, multiply colour (sRGB-encoded linear ratio) in the centre */
export const fxBlob = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  // soft contact shadow: flat core, then a long smooth (roughly gaussian) fall-off to white = no change
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.5, 0.04], [0.64, 0.18], [0.76, 0.42], [0.87, 0.72], [0.95, 0.92], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};
