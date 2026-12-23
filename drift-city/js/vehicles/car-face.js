// DRIFT CITY: paints the front and the back of the player's car: lamps, grille, air intakes, badge, number plate,
// panel gaps, bumper, diffuser. Two pictures each: the colours, and what glows (lamps). The body in car-shape.js
// wears them, so every lamp follows the curve of the bodywork. All designs are original.
import * as THREE from '../../vendor/three.module.js';
import { FACE_H } from './car-shape.js';

const W = 1024, H = 540;
function sheet(paint) {
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
  const [c, g] = mk(), [e, eg] = mk(); g.fillStyle = paint; g.fillRect(0, 0, W, H); eg.fillStyle = '#000'; eg.fillRect(0, 0, W, H);
  return { c, g, e, eg };
}
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/** look: from lookOf() (paint); P: the body's profiles */
export function paintFaces(spec, P, paint, look = {}) {
  const f = sheet(paint), r = sheet(paint), hw = P.halfW, face = (spec.body && spec.body.face) || 'slim', tails = look.tails || (spec.look || {}).tails || 'bar';
  const X = x => (0.5 + x / hw / 2) * W, Y = y => H - (y - 0.1) / FACE_H * H, S = W / (2 * hw), V = H / FACE_H;   // metres to pixels
  const nose = P.deck(P.zF - 0.1), low = P.s.sill, tail = P.deck(P.zR + 0.08);
  /** a shape given in metres, drawn on both sides */
  const poly = (g, pts, fill, both = true) => { for (const s of both ? [-1, 1] : [1]) { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(s * x), Y(y)) : g.moveTo(X(s * x), Y(y))); g.closePath(); g.fill(); } };
  const line = (g, pts, col, w, both = true) => { for (const s of both ? [-1, 1] : [1]) { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(s * x), Y(y)) : g.moveTo(X(s * x), Y(y))); g.stroke(); } };
  const disc = (g, x, y, rad, fill) => { for (const s of [-1, 1]) { g.fillStyle = fill; g.beginPath(); g.ellipse(X(s * x), Y(y), rad * S, rad * V, 0, 0, 7); g.fill(); } };
  const mesh = (g, x0, y0, x1, y1) => { g.save(); g.beginPath(); g.rect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1)); g.clip(); for (let y = Y(y1), q = 0; y < Y(y0) + 6; y += 7, q++) for (let x = X(x0) - 8 + (q % 2) * 6; x < X(x1); x += 12) { g.fillStyle = '#2e3136'; g.beginPath(); g.ellipse(x, y, 5, 3, 0, 0, 7); g.fill(); g.fillStyle = '#050506'; g.beginPath(); g.ellipse(x, y + 0.8, 3.6, 2, 0, 0, 7); g.fill(); } g.restore(); };
  const plate = (g, y) => { const w = 0.5 * S, h = 0.115 * V, x = W / 2 - w / 2, t = Y(y) - h / 2; g.fillStyle = '#0c0d0f'; g.fillRect(x - 5, t - 5, w + 10, h + 10); g.fillStyle = '#f0f0ea'; g.fillRect(x, t, w, h); g.fillStyle = '#1d2a6b'; g.fillRect(x, t, 24, h); g.fillStyle = '#111'; g.font = `900 ${h * 0.74}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DRFT 01', W / 2 + 12, t + h / 2 + 2); };

  // ---------------- the face ----------------
  { const { g, eg } = f, y0 = low + 0.05, yi = low + (nose - low) * 0.44, yl = nose - 0.045;
    // bumper: a soft shadow line under the bonnet edge and the bumper gap
    line(g, [[0, nose - 0.005], [hw * 0.92, nose - 0.03]], 'rgba(0,0,0,0.75)', 4); line(g, [[hw * 0.55, yl - 0.13], [hw, yl - 0.1]], 'rgba(0,0,0,0.55)', 3);
    // lower intake, with a mesh, a chin and side ducts
    const iw = face === 'muscle' ? 0.6 : 0.5; poly(g, [[0, yi], [iw + 0.04, yi], [iw - 0.03, y0], [0, y0]], '#08090a'); mesh(g, -iw + 0.02, y0 + 0.012, iw - 0.02, yi - 0.012);
    poly(g, [[iw + 0.1, yi - 0.01], [hw * 0.93, yi + 0.02], [hw * 0.9, y0 + 0.03], [iw + 0.06, y0]], '#08090a'); line(g, [[iw + 0.13, yi - 0.03], [hw * 0.86, y0 + 0.05]], '#24272b', 5);
    g.fillStyle = '#0a0a0b'; g.fillRect(0, Y(low + 0.03), W, H);
    // the lamps: a dark housing, a chrome or projector inside, and what glows
    const lamp = (x0, x1, yb, yt, slant, inner) => { poly(g, [[x0, yb + slant * 0.3], [x1, yb + slant], [x1 - 0.02, yt + slant], [x0 + 0.02, yt]], '#0b0d10'); inner(); poly(g, [[x0 + 0.01, yt - 0.012], [x1 - 0.03, yt + slant - 0.012], [x1 - 0.03, yt + slant - 0.02], [x0 + 0.01, yt - 0.02]], 'rgba(255,255,255,0.35)'); };
    const eye = (x, y, rad) => { disc(g, x, y, rad, '#aeb6c0'); disc(g, x, y, rad * 0.82, '#3c444e'); disc(g, x, y, rad * 0.6, '#eef4fa'); disc(eg, x, y, rad * 0.66, '#fff6e4'); };
    if (face === 'round') { for (const x of [hw * 0.73]) { disc(g, x, yl - 0.055, 0.105, '#0b0d10'); eye(x, yl - 0.055, 0.088); } poly(g, [[0, yl - 0.02], [hw * 0.52, yl - 0.03], [hw * 0.5, yl - 0.1], [0, yl - 0.1]], '#0b0c0e'); mesh(g, -hw * 0.48, yl - 0.09, hw * 0.48, yl - 0.03); }
    else if (face === 'box') { lamp(hw * 0.44, hw * 0.98, yl - 0.125, yl, 0.0, () => { eye(hw * 0.8, yl - 0.062, 0.05); eye(hw * 0.58, yl - 0.062, 0.05); }); poly(g, [[0, yl], [hw * 0.41, yl], [hw * 0.41, yl - 0.11], [0, yl - 0.11]], '#0a0b0d'); mesh(g, -hw * 0.39, yl - 0.1, hw * 0.39, yl - 0.01); poly(eg, [[hw * 0.45, yl - 0.112], [hw * 0.95, yl - 0.112], [hw * 0.95, yl - 0.121], [hw * 0.45, yl - 0.121]], '#dfe9ff'); }
    else if (face === 'muscle') { poly(g, [[0, yl + 0.005], [hw * 0.94, yl - 0.01], [hw * 0.9, yl - 0.13], [0, yl - 0.13]], '#090a0b'); mesh(g, -hw * 0.5, yl - 0.12, hw * 0.5, yl - 0.005); for (const x of [0.6, 0.8]) eye(hw * x, yl - 0.066, 0.052); }
    else if (face === 'blade') { lamp(hw * 0.36, hw * 0.99, yl - 0.075, yl - 0.035, 0.035, () => { for (let k = 0; k < 4; k++) { disc(g, hw * (0.52 + k * 0.12), yl - 0.045 + k * 0.006, 0.02, '#e6eef8'); disc(eg, hw * (0.52 + k * 0.12), yl - 0.045 + k * 0.006, 0.021, '#f4f8ff'); } }); line(eg, [[hw * 0.38, yl - 0.082], [hw * 0.97, yl - 0.052], [hw * 0.97, yl - 0.16]], '#cfe2ff', 5); line(g, [[hw * 0.38, yl - 0.082], [hw * 0.97, yl - 0.052], [hw * 0.97, yl - 0.16]], '#e8f0ff', 5); }
    else { lamp(hw * 0.4, hw * 0.98, yl - 0.085, yl - 0.02, 0.018, () => { eye(hw * 0.82, yl - 0.042, 0.032); eye(hw * 0.64, yl - 0.047, 0.032); }); line(eg, [[hw * 0.42, yl - 0.088], [hw * 0.95, yl - 0.068]], '#dfe9ff', 5); line(g, [[hw * 0.42, yl - 0.088], [hw * 0.95, yl - 0.068]], '#eef4ff', 5); poly(g, [[0, yl - 0.055], [hw * 0.34, yl - 0.055], [hw * 0.32, yl - 0.08], [0, yl - 0.08]], '#0a0b0d'); }
    // badge
    g.fillStyle = '#d8dce2'; g.beginPath(); g.ellipse(W / 2, Y(face === 'box' || face === 'muscle' ? yl - 0.055 : nose + 0.0), 17, 15, 0, 0, 7); g.fill(); g.fillStyle = '#15171b'; g.font = 'italic 900 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('D', W / 2 - 1, Y(face === 'box' || face === 'muscle' ? yl - 0.055 : nose) + 1);
    plate(g, y0 + (yi - y0) * 0.42);
  }
  // ---------------- the tail ----------------
  { const { g, eg } = r, yT = tail - 0.12, yB = P.bottom(P.zR + 0.1);
    line(g, [[0, tail - 0.045], [hw * 0.98, tail - 0.045]], 'rgba(0,0,0,0.65)', 3);
    line(g, [[hw * 0.5, tail - 0.04], [hw * 0.46, yT - 0.12], [0, yT - 0.14]], 'rgba(0,0,0,0.7)', 3);      // boot lid
    line(g, [[0, yT - 0.2], [hw * 0.98, yT - 0.18]], 'rgba(0,0,0,0.7)', 4);                                  // bumper gap
    // lower bumper: black diffuser with fins, vents at the corners
    poly(g, [[0, yB + 0.17], [hw * 0.62, yB + 0.17], [hw * 0.78, yB + 0.1], [hw, yB + 0.1], [hw, 0.1], [0, 0.1]], '#0b0c0e'); for (const x of [0.09, 0.2, 0.31, 0.42]) line(g, [[x, yB + 0.14], [x + 0.02, yB]], '#25282d', 6);
    poly(g, [[hw * 0.84, yT - 0.2], [hw * 0.94, yT - 0.18], [hw * 0.92, yT - 0.32], [hw * 0.84, yT - 0.3]], '#0b0c0e');
    const red = '#c4100c', glow = '#ff2414';
    if (tails === 'round') {
      poly(g, [[0, yT + 0.075], [hw * 0.96, yT + 0.075], [hw * 0.96, yT - 0.085], [0, yT - 0.085]], '#101114');
      for (const x of [0.8, 0.55]) { disc(g, hw * x, yT - 0.005, 0.076, '#3a3d42'); disc(g, hw * x, yT - 0.005, 0.069, '#4a0604'); disc(g, hw * x, yT - 0.005, 0.056, red); disc(g, hw * x, yT - 0.005, 0.03, '#ff6a50'); disc(eg, hw * x, yT - 0.005, 0.066, '#9a0f08'); disc(eg, hw * x, yT - 0.005, 0.058, '#000'); disc(eg, hw * x, yT - 0.005, 0.046, glow); disc(eg, hw * x, yT - 0.005, 0.022, '#ff8a60'); }
    } else if (tails === 'blocks') {
      poly(g, [[0, yT + 0.06], [hw * 0.97, yT + 0.06], [hw * 0.97, yT - 0.08], [0, yT - 0.08]], '#101114');
      for (let k = 0; k < 3; k++) { const x = hw * (0.42 + k * 0.18); poly(g, [[x, yT + 0.045], [x + hw * 0.15, yT + 0.045], [x + hw * 0.15, yT - 0.065], [x, yT - 0.065]], red); poly(eg, [[x + 0.008, yT + 0.037], [x + hw * 0.15 - 0.008, yT + 0.037], [x + hw * 0.15 - 0.008, yT - 0.057], [x + 0.008, yT - 0.057]], glow); }
    } else {
      poly(g, [[0, yT + 0.04], [hw * 0.98, yT + 0.055], [hw * 0.98, yT - 0.07], [hw * 0.5, yT - 0.05], [0, yT - 0.03]], '#101114');
      poly(g, [[0, yT + 0.014], [hw * 0.96, yT + 0.03], [hw * 0.96, yT + 0.006], [0, yT - 0.008]], red); poly(eg, [[0, yT + 0.014], [hw * 0.96, yT + 0.03], [hw * 0.96, yT + 0.006], [0, yT - 0.008]], glow);
      poly(g, [[hw * 0.6, yT - 0.01], [hw * 0.95, yT - 0.006], [hw * 0.95, yT - 0.05], [hw * 0.64, yT - 0.04]], '#7a0a06'); poly(eg, [[hw * 0.6, yT - 0.01], [hw * 0.95, yT - 0.006], [hw * 0.95, yT - 0.05], [hw * 0.64, yT - 0.04]], '#a01408');
    }
    plate(g, yT - 0.262 > yB + 0.18 ? yT - 0.262 : yB + 0.2);
    g.fillStyle = '#e4e7ec'; g.font = 'italic 900 21px sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(spec.name.toUpperCase(), X(hw * 0.8), Y(yT - 0.145));
  }
  return { front: tex(f.c), frontGlow: tex(f.e), rear: tex(r.c), rearGlow: tex(r.e) };
}
