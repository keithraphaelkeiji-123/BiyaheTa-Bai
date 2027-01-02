// The pen of this film. Every filled shape gets volume by itself: a soft light side, a shaded side, a warm rim towards the lamp and a cool one
// away from it, and the weave of its cloth. Same calls as the older pens, so the whole acting rig draws with it unchanged.
export type P2 = [number, number];
export const INK = "#1e1226";
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  return "#" + [16, 8, 0].map((s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0")).join("");
};
const rad = (d: number) => (d * Math.PI) / 180, lum = (c: string) => { const v = parseInt(c.slice(1), 16); return (0.3 * ((v >> 16) & 255) + 0.59 * ((v >> 8) & 255) + 0.11 * (v & 255)) / 255; };
const rgba = (c: string, a: number) => { const v = parseInt(c.slice(1), 16); return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`; };

// ---------------- cloth ----------------
export type Cloth = "tweed" | "pin" | "canvas" | "wool" | "denim" | "leather" | "plaid";
const CLOTH = new Map<string, Cloth>(), PAT = new Map<Cloth, CanvasPattern | null>();
/** from now on this colour (and every tone made from it with dk / lt) is this cloth */
export const cloth = (c: string, k: Cloth) => { CLOTH.set(c, k); return c; };
export const sameCloth = (from: string, to: string) => { const k = CLOTH.get(from); if (k && !CLOTH.has(to)) CLOTH.set(to, k); return to; };
const weave = (k: Cloth) => {
  if (PAT.has(k)) return PAT.get(k)!;
  const n = 96, c = document.createElement("canvas"); c.width = c.height = n * 2; const g = c.getContext("2d")!; g.scale(2, 2); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const L = (x0: number, y0: number, x1: number, y1: number, w: number, a: number, light = false) => { g.strokeStyle = light ? `rgba(255,246,226,${a})` : `rgba(20,10,34,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  if (k === "pin") for (let x = 8; x < n; x += 16) L(x, 0, x, n, 1.5, 0.42, true);
  if (k === "tweed") { for (let x = 0; x < n; x += 12) for (let y = -12; y < n; y += 6) { const d = (x / 12) % 2; L(x, y + (d ? 0 : 8), x + 12, y + (d ? 8 : 0), 1.7, 0.2, (y / 6) % 2 === 0); } for (let i = 0; i < 70; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,236,200,.4)" : "rgba(20,10,34,.34)"; g.fillRect(r() * n, r() * n, 2.2, 2.2); } }
  if (k === "canvas") { for (let i = 0; i < n; i += 4) { L(i, 0, i, n, 1.2, 0.15); L(0, i, n, i, 1.2, 0.12); L(i + 2, 0, i + 2, n, 1, 0.2, true); } for (let i = 0; i < 26; i++) { const x = r() * n, y = r() * n; L(x, y, x + 5 + r() * 9, y, 1.4, 0.17); } }
  if (k === "wool" || k === "leather") for (let i = 0; i < (k === "wool" ? 420 : 110); i++) { const x = r() * n, y = r() * n, a = r() * 6.28; L(x, y, x + 3.4 * Math.cos(a), y + 3.4 * Math.sin(a), k === "wool" ? 1.1 : 0.9, 0.16, r() > 0.45); }
  if (k === "denim") { for (let i = -n; i < n; i += 4) L(i, 0, i + n, n, 1.3, 0.17, true); for (let i = 0; i < 40; i++) L(r() * n, r() * n, r() * n, r() * n, 0.5, 0.05); }
  if (k === "plaid") { for (const [x, w, a] of [[10, 9, 0.16], [30, 2, 0.3], [58, 9, 0.16], [78, 2, 0.3]]) { L(x, 0, x, n, w, a, w === 2); L(0, x, n, x, w, a, w === 2); } }
  const P = g.createPattern(c, "repeat"); P?.setTransform(new DOMMatrix().scale(0.5)); PAT.set(k, P); return P;
};

/** what the pen does by itself: the colour of the eyes it draws (null = plain black dots) and how strong the volume is */
export const ART = { iris: null as string | null, vol: 1 };
const LX = 0.66, LY = -0.75; // the light comes from the upper right

export class Pen {
  g: CanvasRenderingContext2D; ol = 12;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  path(pts: P2[], close: boolean) { const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); }
  /** filled shape with an ink outline; fill = null draws the outline only */
  poly(pts: P2[], fill: string | null, ol = this.ol) {
    const g = this.g; this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); if (ART.vol && fill[0] === "#" && fill !== INK && (ol > 0 || pts.length > 6)) this.volume(pts, fill, ol); }
    if (ol) { this.path(pts, true); g.lineWidth = ol; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  private volume(pts: P2[], c: string, ol: number) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0, h = y1 - y0, s = Math.min(w, h); if (s < 20 || s > 900) return;
    const g = this.g, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.abs(LX) * w * 0.5 + Math.abs(LY) * h * 0.5, k = ART.vol * Math.min(1, s / 70), d = mix(c, "#22104a", 0.72), l = mix(c, "#fff2d0", 0.78), L = lum(c);
    g.save(); g.clip(); const cl = CLOTH.get(c); if (cl && s > 26) { const P = weave(cl); if (P) { g.fillStyle = P; g.fillRect(x0, y0, w, h); } }
    const a = g.createLinearGradient(cx + LX * r, cy + LY * r, cx - LX * r, cy - LY * r); a.addColorStop(0, rgba(l, 0.34 * k)); a.addColorStop(0.3, rgba(l, 0.04 * k)); a.addColorStop(0.5, rgba(d, 0.02)); a.addColorStop(1, rgba(d, 0.5 * k)); g.fillStyle = a; g.fillRect(x0, y0, w, h);
    if (s > 44) { const q = g.createRadialGradient(cx + 0.2 * w, cy - 0.24 * h, 0, cx + 0.2 * w, cy - 0.24 * h, 0.5 * Math.max(s, 0.5 * Math.max(w, h))); q.addColorStop(0, rgba(l, (L > 0.75 ? 0.5 : 0.3) * k)); q.addColorStop(1, rgba(l, 0)); g.fillStyle = q; g.fillRect(x0, y0, w, h); }
    const e = g.createLinearGradient(cx + LX * r, cy + LY * r, cx - LX * r, cy - LY * r); e.addColorStop(0, `rgba(255,232,186,${0.85 * k})`); e.addColorStop(0.3, "rgba(255,232,186,0)"); e.addColorStop(0.72, "rgba(122,168,255,0)"); e.addColorStop(1, `rgba(122,168,255,${0.62 * k})`);
    this.path(pts, true); g.lineWidth = ol + Math.min(13, 2 + s * 0.07); g.strokeStyle = e; g.lineJoin = "round"; g.stroke(); g.restore();
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number) { this.poly(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as P2; }), fill, ol); }
  /** a round line; from about 20 units on a coloured one is a tube with a light and a dark side */
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g, S = (o: number, k: number, c: string | CanvasPattern) => { this.path(o ? pts.map(([x, y]) => [x + LX * o * w, y + LY * o * w]) : pts, false); g.strokeStyle = c; g.lineWidth = w * k; g.stroke(); };
    g.lineCap = "round"; g.lineJoin = "round"; S(0, 1, fill); if (!ART.vol || w < 18 || fill[0] !== "#" || fill === INK) return;
    const cl = CLOTH.get(fill), P = cl && weave(cl); if (P) S(0, 1, P);
    const d = mix(fill, "#22104a", 0.72), l = mix(fill, "#fff2d0", 0.78); for (let i = 0; i < 7; i++) { S(-0.06 - 0.045 * i, 0.86 - 0.09 * i, rgba(d, 0.085)); S(0.07 + 0.036 * i, 0.74 - 0.095 * i, rgba(l, 0.055)); }
    S(-0.45, 0.07, "rgba(122,168,255,.32)");
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) { this.stroke(Array.from({ length: 25 }, (_, i) => { const a = rad(a0 + ((a1 - a0) * i) / 24); return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as P2; }), w, fill); }
  dot(x: number, y: number, r: number, fill = INK) {
    const g = this.g, D = (X: number, Y: number, R: number, c: string | CanvasGradient) => { g.beginPath(); g.arc(X, Y, R, 0, 7); g.fillStyle = c; g.fill(); };
    if (!ART.iris || fill !== INK || r < 3.5) { D(x, y, r, fill); return; } // a real eye: ring, iris, pupil, two lights
    const R = r * 1.72, q = g.createRadialGradient(x, y + R * 0.45, R * 0.1, x, y, R); q.addColorStop(0, mix(ART.iris, "#ffd9a0", 0.55)); q.addColorStop(1, ART.iris); D(x, y, R + 2.4, INK); D(x, y, R, q); D(x, y, r * 0.98, "#140a18"); D(x + R * 0.42, y - R * 0.44, r * 0.46, "#ffffff"); D(x - R * 0.4, y + R * 0.42, r * 0.22, "rgba(255,255,255,.7)");
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** the dark side of a round body: colour c left of x, fading out over w */
  fade(c: string, x: number, w: number, a = 0.8) { const g = this.g, q = g.createLinearGradient(x - w, 0, x + w, 0); q.addColorStop(0, rgba(c, a)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(-600, -600, 2200, 2400); }
}

/** the dark pool under somebody's feet, multiplied onto the ground */
export const fxContact = (p: Pen, col: string) => { const g = p.g; g.fillStyle = "#ffffff"; g.fillRect(0, 0, 128, 128); const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) q.addColorStop(r, mix(col, "#ffffff", k)); g.fillStyle = q; g.fillRect(0, 0, 128, 128); };
