// DRIFT CITY: the minimap (top corner, turns with the car so "up" is always where you are heading) and the
// full map (M key or the map button: the whole world, north up, with place names and where you are).
// The world is drawn once into a picture (1 pixel = 1 metre); each frame only a turned piece of it is copied.
// Note: seen from behind the car, +x is on the LEFT of the screen, so the map is drawn with x mirrored
// (east on the left) to match what you see through the windscreen when heading north.
import { BLOCK, ROAD, HALF, roadAt } from '../core/city.js';
import { mountain, SUMMIT, PASS } from '../core/mountain.js';
import { RING, RING_LENGTH, HARBOUR, ringPoint } from '../core/outskirts.js';

const X_MAX = 1010, X_MIN = -345, Z_MAX = 345, Z_MIN = -500;     // the map covers x -345..1010 (the mountain is in the east), z -500..345
const W = X_MAX - X_MIN, H = Z_MAX - Z_MIN;
export const toMap = (x, z) => [X_MAX - x, Z_MAX - z];   // mirrored x, north up

/** pic: its picture; to: where fast travel puts you (x, z, heading) */
export const PLACES = [
  { name: 'DOWNTOWN', x: 0, z: 40, pic: 'downtown', to: [0, 40, 0], desc: 'The heart of Drift City: neon signs, lantern streets and tight corners.' },
  { name: 'DRIFT LOT', x: roadAt(3) + BLOCK / 2 + ROAD / 2, z: roadAt(1) + BLOCK / 2 + ROAD / 2, pic: 'lot', lot: true, desc: 'An open yard with nothing to hit in the middle. The place to practise.' },
  { name: 'PARK', x: roadAt(1) + BLOCK / 2 + ROAD / 2, z: roadAt(4) + BLOCK / 2 + ROAD / 2, pic: 'park', to: [roadAt(1), roadAt(4) + 38, 0], desc: 'Trees, quiet streets and long straights around the green.' },
  { name: 'MOUNTAIN', x: SUMMIT.x, z: SUMMIT.z, pic: 'mountain', summit: true, desc: 'The pass: hairpins through red maples, up to the car meet at the summit.' },
  { name: 'RING ROAD', x: 0, z: RING.R + 0.5, pic: 'ring', to: [0, RING.R, -Math.PI / 2], desc: 'Six lanes round the whole city. Long fast curves, top speed.' },
  { name: 'HARBOUR', x: 0, z: -400, pic: 'harbour', to: [0, -345, Math.PI], desc: 'Container alleys, cranes and the Ferris wheel by the sea.' }
];

/** draws the whole world into a canvas (once) */
export function drawWorldMap(world) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rect = (x0, z0, x1, z1, col) => { const [a, b] = toMap(x1, z1); g.fillStyle = col; g.fillRect(a, b, x1 - x0, z1 - z0); };
  g.fillStyle = '#2e4029'; g.fillRect(0, 0, W, H);                                    // grass
  rect(X_MIN, Z_MIN, X_MAX, HARBOUR.z0, '#1c3b4f');                                  // sea
  rect(HARBOUR.x0, HARBOUR.z0, HARBOUR.x1, HARBOUR.z1, '#6c6962');                    // harbour yard
  rect(-HARBOUR.gate, HARBOUR.z1 - 1, HARBOUR.gate, HARBOUR.z1 + 4, '#6c6962');
  rect(-HALF, -HALF, HALF, HALF, '#55585d');                                          // city streets
  // the ring
  g.strokeStyle = '#55585d'; g.lineWidth = RING.W; g.lineJoin = 'round'; g.beginPath();
  for (let s = 0; s <= RING_LENGTH; s += 6) { const p = ringPoint(s); const [a, b] = toMap(p.x, p.z); if (s === 0) g.moveTo(a, b); else g.lineTo(a, b); }
  g.closePath(); g.stroke();
  for (const l of world.out.links) rect(l.x0, l.z0, l.x1, l.z1, '#55585d');
  // blocks: sidewalks, park, lot, plaza
  for (const b of world.blocks) rect(b.x0, b.z0, b.x1, b.z1, b.kind === 'park' ? '#3f6a35' : b.kind === 'lot' ? '#45484c' : b.kind === 'plaza' ? '#8f8778' : '#86837c');
  for (const bd of world.buildings) rect(bd.x0, bd.z0, bd.x1, bd.z1, '#2b2f36');
  for (const s of world.out.sheds) rect(s.x0, s.z0, s.x1, s.z1, '#3b4650');
  for (const k of world.colliders) if (k.kind === 'container') rect(k.x0, k.z0, k.x1, k.z1, '#9a4a36');
  // the mountain: lighter the higher it is, with the pass winding up
  { const M = mountain(), { data, nx, nz, G } = M.field;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const h = data[j * nx + i] / PASS.H; if (h < 0.03) continue; const x = PASS.x0 + i * G, z = -PASS.z + j * G, k = Math.min(1, h); rect(x - G / 2, z - G / 2, x + G / 2 + 1, z + G / 2 + 1, `rgb(${70 + 90 * k | 0},${78 + 34 * k | 0},${42 + 16 * k | 0})`); }
    g.strokeStyle = '#d8d2c6'; g.lineWidth = PASS.W + 3; g.beginPath(); M.pts.forEach((p, i) => { const [a, b] = toMap(p.x, p.z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); g.strokeStyle = '#5b5560'; g.lineWidth = PASS.W; g.stroke();
    const [a, b] = toMap(SUMMIT.x, SUMMIT.z); g.fillStyle = '#5b5560'; g.beginPath(); g.arc(a, b, SUMMIT.r, 0, 7); g.fill(); }
  // the ring's centre line
  g.strokeStyle = '#d9b24a'; g.lineWidth = 0.8; g.setLineDash([]); g.beginPath();
  for (let s = 0; s <= RING_LENGTH; s += 6) { const p = ringPoint(s); const [a, b] = toMap(p.x, p.z); if (s === 0) g.moveTo(a, b); else g.lineTo(a, b); }
  g.closePath(); g.stroke();
  return c;
}

function arrow(g, x, y, ang, size, fill) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.beginPath(); g.moveTo(0, -size); g.lineTo(size * 0.7, size * 0.75); g.lineTo(0, size * 0.35); g.lineTo(-size * 0.7, size * 0.75); g.closePath();
  g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = '#111'; g.stroke(); g.restore();
}

export function createMinimap(canvas, world) {
  const map = drawWorldMap(world);
  const g = canvas.getContext('2d');
  let frame = 0;
  return {
    map,
    /** draws the turned piece around the car (every other frame is enough) */
    draw(c, force, marks = []) {
      if (!force && (frame++ & 1)) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), size = canvas.clientWidth || 150;
      if (canvas.width !== Math.round(size * dpr)) { canvas.width = canvas.height = Math.round(size * dpr); }
      const S = canvas.width, zoom = S / 300;     // about 300 m across
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, S, S);
      g.save();
      g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#2e4029'; g.fillRect(0, 0, S, S);
      const [px, py] = toMap(c.x, c.z);
      g.translate(S / 2, S / 2 + S * 0.12); g.rotate(c.yaw); g.scale(zoom, zoom);
      g.drawImage(map, -px, -py);
      g.restore();
      // marks: event starts, the next checkpoint (kept on the rim when it is further away) and other cars
      const cx = S / 2, cy = S / 2 + S * 0.12, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
      for (const m of marks) {
        const [mx, my] = toMap(m.x, m.z), dx = (mx - px) * zoom, dy = (my - py) * zoom;
        let X = cx + dx * cs - dy * sn, Y = cy + dx * sn + dy * cs; const rx = X - S / 2, ry = Y - S / 2, r = Math.hypot(rx, ry), lim = S / 2 - S * 0.05;
        if (r > lim) { if (!m.edge) continue; X = S / 2 + rx / r * lim; Y = S / 2 + ry / r * lim; }
        g.beginPath(); g.arc(X, Y, m.big ? S * 0.032 : m.near ? S * 0.022 : S * 0.013, 0, 7); g.fillStyle = m.colour; g.fill();
        if (m.big) { g.lineWidth = S * 0.008; g.strokeStyle = '#0d0a1a'; g.stroke(); }
      }
      arrow(g, S / 2, S / 2 + S * 0.12, 0, S * 0.06, '#ff7a2a');
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.65)'; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1.5, 0, Math.PI * 2); g.stroke();
      // N marker on the rim (where north is)
      // north is "up" on the unturned map; turning the map clockwise by yaw moves it to (sin yaw, -cos yaw)
      const r = S / 2 - S * 0.09, nx = S / 2 + Math.sin(c.yaw) * r, ny = S / 2 - Math.cos(c.yaw) * r;
      g.fillStyle = '#ffffff'; g.font = `bold ${Math.round(S * 0.1)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny);
    },
    /** the place nearest to a tap at (px, py) CSS pixels on the full map */
    placeAt(big, px, py) {
      const w = big.clientWidth, h = big.clientHeight, k = Math.min(w / W, h / H), ox = (w - W * k) / 2, oy = (h - H * k) / 2;
      let best = null, bd = 60;
      for (const p of PLACES) { const [a, b] = toMap(p.x, p.z), d = Math.hypot(ox + a * k - px, oy + b * k + 8 - py); if (d < bd) { bd = d; best = p; } }
      return best;
    },
    /** the full map into a bigger canvas: whole world, north up, place names, the car */
    drawFull(big, c, marks = [], chosen = null) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = big.clientWidth, ch = big.clientHeight;
      big.width = Math.round(cw * dpr); big.height = Math.round(ch * dpr);
      const G = big.getContext('2d');
      const k = Math.min(big.width / W, big.height / H);
      const ox = (big.width - W * k) / 2, oy = (big.height - H * k) / 2;
      G.fillStyle = '#121418'; G.fillRect(0, 0, big.width, big.height);
      G.drawImage(map, ox, oy, W * k, H * k);
      G.textAlign = 'center'; G.textBaseline = 'middle';
      for (const m of marks) if (m.big) { const [x, y] = toMap(m.x, m.z); G.beginPath(); G.arc(ox + x * k, oy + y * k, 6 * dpr, 0, 7); G.fillStyle = m.colour; G.fill(); G.lineWidth = 2 * dpr; G.strokeStyle = '#0d0a1a'; G.stroke(); }
      for (const p of PLACES) {
        const [a, b] = toMap(p.x, p.z);
        G.font = `bold ${Math.round(12 * dpr)}px sans-serif`;
        G.lineWidth = 4 * dpr; G.strokeStyle = 'rgba(0,0,0,0.75)'; G.strokeText(p.name, ox + a * k, oy + b * k);
        G.fillStyle = p === chosen ? '#ffe14a' : '#ffffff'; G.fillText(p.name, ox + a * k, oy + b * k);
        const r = (p === chosen ? 8 : 5.5) * dpr; G.beginPath(); G.arc(ox + a * k, oy + b * k + 15 * dpr, r, 0, 7); G.fillStyle = '#4a8cff'; G.fill(); G.lineWidth = 2 * dpr; G.strokeStyle = '#fff'; G.stroke();
      }
      const [a, b] = toMap(c.x, c.z);
      // heading on the north-up map (x mirrored): forward (sin yaw, cos yaw) -> map (-sin yaw, -cos yaw)
      arrow(G, ox + a * k, oy + b * k, Math.atan2(-Math.sin(c.yaw), Math.cos(c.yaw)), 9 * dpr, '#ff7a2a');
    }
  };
}
