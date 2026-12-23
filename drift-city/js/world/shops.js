// DRIFT CITY: shops and windows with depth. Behind every pane of glass there is a room that is not built from
// polygons: the shader works out where your line of sight would hit the back wall, the floor, the ceiling or
// the things standing in the shop ("interior mapping"), so looking in from the side shows the side wall, and
// everything slides past properly as you drive by. Costs no extra geometry at all.
// The pictures (shop fronts, shelves, goods) are painted here in code.
import * as THREE from '../../vendor/three.module.js';
import { rng } from '../core/rng.js';

export const SHOP_W = 6, SHOP_H = 4.4, SHOP_COUNT = 8;
// name on the sign, sign colour, letters, frame, wall inside, light inside, font
const SHOPS = [
  { name: 'MOON CAFÉ', board: '#23140f', ink: '#ffd9a0', frame: '#3a2418', wall: '#8a5a3a', light: [1, 0.78, 0.52], font: 'italic 700 58px Georgia, serif', kind: 'cafe' },
  { name: 'RAMEN 88', board: '#a3140f', ink: '#fff2d8', frame: '#1c1210', wall: '#b8763a', light: [1, 0.7, 0.42], font: '900 62px sans-serif', kind: 'ramen' },
  { name: 'WAX RECORDS', board: '#14121e', ink: '#ff5fb4', frame: '#17151f', wall: '#3a2a5a', light: [0.9, 0.55, 1], font: '900 50px sans-serif', kind: 'records' },
  { name: 'SOLE', board: '#f1f1ee', ink: '#15161a', frame: '#c9cbd0', wall: '#e4e4e0', light: [0.95, 0.98, 1], font: '900 72px sans-serif', kind: 'shoes' },
  { name: 'PIXEL ARCADE', board: '#0b1030', ink: '#4df0ff', frame: '#10142a', wall: '#1a1c44', light: [0.5, 0.7, 1], font: '900 48px monospace', kind: 'arcade' },
  { name: 'PAPER & INK', board: '#1d3b33', ink: '#f0e6c8', frame: '#14261f', wall: '#6a4a30', light: [1, 0.84, 0.62], font: '700 54px Georgia, serif', kind: 'books' },
  { name: '24/7 MART', board: '#f4f6f4', ink: '#0f8a54', frame: '#dfe4e2', wall: '#eef2f0', light: [0.92, 1, 0.98], font: '900 62px sans-serif', kind: 'mart' },
  { name: 'BLOOM', board: '#f0c9d6', ink: '#7a2450', frame: '#4a5a48', wall: '#cfd8c4', light: [1, 0.9, 0.85], font: 'italic 700 68px Georgia, serif', kind: 'flowers' }
];
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb, aniso, mips = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t; };
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

/** paints the shop fronts, and the insides (back walls, and the goods standing in front of them) */
export function makeShopTextures(quality) {
  const rand = rng(61), aniso = quality >= 1 ? 8 : 2, K = quality >= 1 ? 1 : 0.5;
  const pick = a => a[(rand() * a.length) | 0];
  // ---- the inside: 512 x 256 a shop (6 x 3 m). Row 1: back walls. Row 2: goods, cut out ----
  const [ic, ig] = canvas(4096 * K, 512 * K); ig.scale(K, K);
  const GOODS = ['#e8443a', '#f2b53a', '#3a8ae0', '#3ac08a', '#f0ece0', '#d85ab0', '#7a5bff', '#ff8a3a', '#26303c'];
  const shelf = (x, y, w, rows, gap, item) => { for (let r = 0; r < rows; r++) { const yy = y + r * gap; ig.fillStyle = 'rgba(0,0,0,0.35)'; ig.fillRect(x, yy - gap + 6, w, gap - 6); item(x + 4, yy, w - 8, gap - 12); ig.fillStyle = '#d8c8a8'; ig.fillRect(x, yy, w, 5); ig.fillStyle = 'rgba(0,0,0,0.4)'; ig.fillRect(x, yy + 5, w, 4); } };
  const boxes = (lo, hi, cols = GOODS) => (x, y, w, h) => { for (let a = x; a < x + w - lo;) { const bw = lo + rand() * (hi - lo), bh = h * (0.45 + rand() * 0.5); ig.fillStyle = pick(cols); ig.fillRect(a, y - bh, Math.min(bw, x + w - a), bh); ig.fillStyle = 'rgba(255,255,255,0.35)'; ig.fillRect(a + 1, y - bh * 0.7, bw - 3, bh * 0.16); a += bw + 1; } };
  SHOPS.forEach((s, i) => {
    const X = i * 512; ig.save(); ig.beginPath(); ig.rect(X, 0, 512, 256); ig.clip();
    const g = ig.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, shade(s.wall, 1.12)); g.addColorStop(1, shade(s.wall, 0.72)); ig.fillStyle = g; ig.fillRect(X, 0, 512, 256);
    if (s.kind === 'cafe') {
      ig.fillStyle = '#2a1a12'; ig.fillRect(X + 40, 26, 250, 92); ig.fillStyle = '#f4e8d0'; ig.font = '700 17px Georgia'; ['Espresso   3.0', 'Flat white   4.2', 'Matcha   4.8', 'Pour over   5.0'].forEach((t, k) => ig.fillText(t, X + 56 + (k % 2) * 120, 58 + (k >> 1) * 32));
      shelf(X + 320, 70, 160, 2, 46, boxes(10, 18, ['#f4efe6', '#c98a5a', '#3a2a20', '#e8d8c0'])); ig.fillStyle = '#5a3622'; ig.fillRect(X, 168, 512, 88); ig.fillStyle = '#e8dcc8'; ig.fillRect(X, 160, 512, 10);
      ig.fillStyle = '#c9ccd0'; ig.fillRect(X + 90, 122, 74, 40); ig.fillStyle = '#7d8288'; ig.fillRect(X + 98, 130, 58, 14);
    } else if (s.kind === 'ramen') {
      for (let k = 0; k < 7; k++) { ig.fillStyle = '#c8261a'; ig.fillRect(X + 10 + k * 72, 20, 62, 58); ig.fillStyle = '#fff2d8'; ig.font = '900 30px sans-serif'; ig.fillText('ら麺味一二三★'[k], X + 26 + k * 72, 60); }
      shelf(X + 20, 140, 470, 1, 50, boxes(16, 26, ['#f0e8d8', '#20242c', '#b8302a', '#d8b060'])); ig.fillStyle = '#4a2a18'; ig.fillRect(X, 176, 512, 80); ig.fillStyle = '#d8a060'; ig.fillRect(X, 168, 512, 12);
    } else if (s.kind === 'records') {
      for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) { const x = X + 14 + k * 55, y = 18 + r * 56; ig.fillStyle = pick(GOODS); ig.fillRect(x, y, 48, 48); ig.fillStyle = 'rgba(0,0,0,0.75)'; ig.beginPath(); ig.arc(x + 24, y + 24, 17, 0, 7); ig.fill(); ig.fillStyle = pick(GOODS); ig.beginPath(); ig.arc(x + 24, y + 24, 6, 0, 7); ig.fill(); }
    } else if (s.kind === 'shoes') {
      for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { const x = X + 24 + k * 80, y = 50 + r * 50, c = pick(GOODS); ig.fillStyle = '#c4c6ca'; ig.fillRect(x - 6, y, 70, 4); ig.fillStyle = c; ig.beginPath(); ig.moveTo(x, y); ig.lineTo(x + 2, y - 22); ig.lineTo(x + 18, y - 24); ig.quadraticCurveTo(x + 30, y - 12, x + 54, y - 10); ig.lineTo(x + 56, y); ig.fill(); ig.fillStyle = '#ffffff'; ig.fillRect(x, y - 5, 56, 5); }
    } else if (s.kind === 'arcade') {
      for (let k = 0; k < 40; k++) { ig.fillStyle = pick(['#ff3fa4', '#20d8ff', '#ffe14a', '#7a5bff']); ig.globalAlpha = 0.8; ig.fillRect(X + ((rand() * 32) | 0) * 16, ((rand() * 9) | 0) * 16, 14, 14); } ig.globalAlpha = 1;
    } else if (s.kind === 'books') shelf(X + 8, 58, 496, 4, 52, boxes(5, 12, ['#7a2a22', '#24425a', '#3a5a3a', '#c8a860', '#e8e0cc', '#4a2a4a', '#1c1c22']));
    else if (s.kind === 'mart') { shelf(X + 6, 62, 330, 4, 50, boxes(9, 18)); for (let k = 0; k < 2; k++) { ig.fillStyle = '#cfe8f4'; ig.fillRect(X + 348 + k * 80, 14, 74, 230); ig.fillStyle = '#eafcff'; ig.fillRect(X + 354 + k * 80, 22, 62, 214); for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) { ig.fillStyle = pick(GOODS); ig.fillRect(X + 356 + k * 80 + q * 10, 34 + r * 40, 8, 27); } } }
    else for (let k = 0; k < 90; k++) { const x = X + rand() * 512, y = 40 + rand() * 180; ig.fillStyle = pick(['#3f7a3a', '#5a9a4a', '#2f5a30']); ig.beginPath(); ig.ellipse(x, y, 16, 9, rand() * 3, 0, 7); ig.fill(); ig.fillStyle = pick(['#ff7ab0', '#fff0f4', '#ffb03a', '#e8405a', '#c08aff']); ig.beginPath(); ig.arc(x + 5, y - 6, 6 + rand() * 5, 0, 7); ig.fill(); }
    ig.restore();
    // goods and people standing nearer the window (transparent where there is nothing)
    ig.save(); ig.beginPath(); ig.rect(X, 256, 512, 256); ig.clip(); ig.translate(X, 256);
    const person = (x, h, c) => { ig.fillStyle = '#2a201c'; ig.beginPath(); ig.arc(x, 256 - h, h * 0.075, 0, 7); ig.fill(); ig.fillStyle = '#c89a78'; ig.beginPath(); ig.arc(x, 259 - h, h * 0.062, 0, 7); ig.fill(); ig.fillStyle = c; ig.beginPath(); ig.roundRect(x - h * 0.13, 256 - h * 0.9, h * 0.26, h * 0.42, 8); ig.fill(); ig.fillStyle = '#23283a'; ig.fillRect(x - h * 0.1, 256 - h * 0.5, h * 0.2, h * 0.5); };
    const table = x => { ig.fillStyle = '#3a2418'; ig.fillRect(x - 32, 194, 64, 6); ig.fillRect(x - 3, 200, 6, 56); ig.fillStyle = '#f4efe6'; ig.fillRect(x - 12, 184, 10, 10); };
    if (s.kind === 'cafe') { table(90); table(250); person(48, 118, '#c8524a'); person(296, 112, '#3a6a8a'); for (const x of [90, 250, 410]) { ig.fillStyle = '#1a1210'; ig.fillRect(x - 1, 0, 2, 46); ig.fillStyle = '#ffe9b8'; ig.beginPath(); ig.arc(x, 54, 12, 0, 7); ig.fill(); } }
    if (s.kind === 'ramen') { for (const x of [60, 150, 240, 330]) { ig.fillStyle = '#7a1a14'; ig.fillRect(x - 16, 202, 32, 8); ig.fillRect(x - 2, 210, 4, 46); } person(150, 124, '#e8e4da'); person(330, 120, '#2a3a5a'); for (const x of [40, 200, 360]) { ig.fillStyle = '#ff5a34'; ig.beginPath(); ig.ellipse(x, 34, 22, 27, 0, 0, 7); ig.fill(); ig.fillStyle = '#3a0c08'; ig.fillRect(x - 10, 5, 20, 5); ig.fillRect(x - 10, 59, 20, 5); } }
    if (s.kind === 'records') { for (const x of [20, 190]) { ig.fillStyle = '#5a3a24'; ig.fillRect(x, 186, 150, 70); for (let k = 0; k < 18; k++) { ig.fillStyle = pick(GOODS); ig.fillRect(x + 6 + k * 7.6, 168 + rand() * 6, 6, 22); } } person(350, 138, '#26262c'); }
    if (s.kind === 'shoes') { for (const x of [70, 220]) { ig.fillStyle = '#f8f8f6'; ig.fillRect(x - 40, 190, 80, 66); ig.fillStyle = pick(GOODS); ig.beginPath(); ig.moveTo(x - 28, 190); ig.lineTo(x - 26, 166); ig.lineTo(x - 8, 164); ig.quadraticCurveTo(x + 6, 178, x + 30, 180); ig.lineTo(x + 32, 190); ig.fill(); } }
    if (s.kind === 'arcade') { for (let k = 0; k < 4; k++) { const x = 12 + k * 88; ig.fillStyle = ['#c8286a', '#2858c8', '#d8901a', '#4a2aa8'][k]; ig.beginPath(); ig.moveTo(x, 256); ig.lineTo(x, 96); ig.lineTo(x + 12, 78); ig.lineTo(x + 70, 78); ig.lineTo(x + 70, 256); ig.fill(); ig.fillStyle = '#0a0c18'; ig.fillRect(x + 8, 108, 54, 46); ig.fillStyle = ['#20d8ff', '#ffe14a', '#2bff9a', '#ff3fa4'][k]; for (let q = 0; q < 12; q++) ig.fillRect(x + 12 + rand() * 42, 112 + rand() * 34, 6, 5); ig.fillStyle = '#fff4c0'; ig.fillRect(x + 8, 84, 54, 14); } }
    if (s.kind === 'books') { table(110); table(280); for (const x of [110, 280]) for (let k = 0; k < 4; k++) { ig.fillStyle = pick(['#7a2a22', '#24425a', '#c8a860', '#e8e0cc']); ig.fillRect(x - 28 + k * 13, 180 - k * 2, 12, 14 + k * 2); } person(196, 128, '#6a5a3a'); }
    if (s.kind === 'mart') { for (const x of [16, 180]) { ig.fillStyle = '#e8ecec'; ig.fillRect(x, 150, 140, 106); for (let r = 0; r < 3; r++) for (let q = 0; q < 12; q++) { ig.fillStyle = pick(GOODS); ig.fillRect(x + 4 + q * 11.2, 156 + r * 32, 9.5, 24); } } person(338, 130, '#0f8a54'); }
    if (s.kind === 'flowers') for (let k = 0; k < 8; k++) { const x = 28 + k * 42, h = 40 + rand() * 50; ig.fillStyle = '#6a7a80'; ig.fillRect(x - 13, 214, 26, 42); ig.fillStyle = '#3f7a3a'; ig.fillRect(x - 9, 214 - h * 0.6, 18, h * 0.6); for (let q = 0; q < 9; q++) { ig.fillStyle = pick(['#ff7ab0', '#fff0f4', '#ffb03a', '#e8405a', '#c08aff']); ig.beginPath(); ig.arc(x - 14 + rand() * 28, 212 - h * (0.5 + rand() * 0.6), 7, 0, 7); ig.fill(); } }
    ig.restore();
  });
  // ---- the front: 512 x 376 a shop (6 x 4.4 m): sign board, frame, glass, door, step ----
  const PX = 512 / SHOP_W, W = 512 * SHOP_COUNT, H = 376;
  const [c, g] = canvas(W * K, H * K), [r, rg] = canvas(W * K / 2, H * K / 2), [l, lg] = canvas(W * K, H * K);
  g.scale(K, K); rg.scale(K / 2, K / 2); lg.scale(K, K); lg.fillStyle = '#000'; lg.fillRect(0, 0, W, H); rg.fillStyle = 'rgb(0,190,20)'; rg.fillRect(0, 0, W, H);
  SHOPS.forEach((s, i) => {
    const X = i * 512, y = m => H - m * PX, pane = (x0, m0, x1, m1) => {
      // Low graphics has no interior shader: it gets the inside as a flat picture
      g.drawImage(ic, i * 512 * K, 0, 512 * K, 256 * K, x0, y(m1), x1 - x0, (m1 - m0) * PX); g.fillStyle = 'rgba(10,14,22,0.55)'; g.fillRect(x0, y(m1), x1 - x0, (m1 - m0) * PX);
      lg.drawImage(ic, i * 512 * K + (x0 - X) * K, 0, (x1 - x0) * K, 256 * K, x0, y(m1), x1 - x0, (m1 - m0) * PX); lg.drawImage(ic, i * 512 * K + (x0 - X) * K, 256 * K, (x1 - x0) * K, 256 * K, x0, y(m1), x1 - x0, (m1 - m0) * PX);
      rg.fillStyle = 'rgb(0,18,70)'; rg.fillRect(x0, y(m1), x1 - x0, (m1 - m0) * PX);
    };
    g.fillStyle = s.frame; g.fillRect(X, 0, 512, H);
    // pillars between shops with a lighter edge, and a tiled stall riser under the glass
    g.fillStyle = shade(s.frame, 1.5); g.fillRect(X + 14, 0, 3, H); g.fillRect(X + 495, 0, 3, H);
    for (let x = X + 24; x < X + 356; x += 22) for (let q = 0; q < 2; q++) { g.fillStyle = shade(s.board, 0.75 + rand() * 0.4); g.fillRect(x, y(0.42) + q * 17, 20, 15); }
    pane(X + 24, 0.46, X + 186, 3.05); pane(X + 192, 0.46, X + 354, 3.05);           // two window panes
    pane(X + 378, 0.06, X + 482, 2.35); pane(X + 378, 2.45, X + 482, 3.05);          // the glass door and the light over it
    g.fillStyle = '#d8dade'; g.fillRect(X + 388, y(1.35), 5, 46);                     // door handle
    // poster and opening hours on the glass
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = '700 13px sans-serif'; g.textAlign = 'left'; g.fillText('OPEN', X + 408, y(1.62)); g.font = '10px sans-serif'; g.fillText('10 – 24', X + 408, y(1.48));
    // the sign board: a box with a lit face
    const sb = y(4.2), sh = 0.95 * PX; g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(X + 10, sb + 6, 492, sh); g.fillStyle = s.board; g.fillRect(X + 12, sb, 488, sh - 4);
    for (const [q, on] of [[g, 1], [lg, 0]]) {
      if (!on) { q.globalAlpha = 0.55; q.fillStyle = s.board; q.fillRect(X + 12, sb, 488, sh - 4); q.globalAlpha = 1; }
      q.font = s.font; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = s.ink; if (!on) { q.shadowColor = s.ink; q.shadowBlur = 12 * K; } q.fillText(s.name, X + 256, sb + sh / 2, 450); q.shadowBlur = 0; q.textBaseline = 'alphabetic';
    }
    lg.fillStyle = 'rgba(255,240,210,0.25)'; lg.fillRect(X + 12, sb + sh, 488, 5);   // light spilling from under the board
  });
  return { shop: tex(c, true, aniso), shopRough: tex(r, false, aniso), shopLit: tex(l, true, aniso), shopIn: tex(ic, true, 2), shopLights: SHOPS.map(s => new THREE.Vector3(...s.light)) };
}

const VERT = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vInPos, vInN;')
  .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvInPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vInN = normal;');
const HEAD = `#include <common>
varying vec3 vInPos, vInN; uniform float uGlow;
float inHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
// where a line of sight entering a box of this size at p (metres, z = 0 is the glass) leaves it again
vec3 roomHit(vec3 p, vec3 d, vec3 size, out float t, out vec3 side) {
  vec3 a = (step(0.0, d) * size - p) / d; t = min(a.x, min(a.y, a.z));
  side = step(a, vec3(t)); return p + d * t;
}`;

/** gives the shop material its interiors; uGlow (0..1 = night) is shared */
export function shopInteriors(mat, T, uGlow) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uGlow, tShopIn: { value: T.shopIn }, uShopLight: { value: T.shopLights } });
    sh.vertexShader = VERT(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', HEAD + `\nuniform sampler2D tShopIn; uniform vec3 uShopLight[8];`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float shopGlass = 1.0 - step(0.35, texelRoughness.g);
  if (shopGlass > 0.5) {
    vec3 n = normalize(vInN), tg = normalize(cross(vec3(0.0, 1.0, 0.0), n)), v = normalize(vInPos - cameraPosition);
    float s = vEmissiveMapUv.x * 8.0, id = mod(floor(s), 8.0);
    vec3 p = vec3(fract(s) * 6.0, vEmissiveMapUv.y * 4.4, 0.0), d = vec3(dot(v, tg), v.y, -dot(v, n)); d.z = max(d.z, 0.02);
    d += vec3(equal(d, vec3(0.0))) * 1e-4;
    vec3 size = vec3(6.0, 3.2, 4.6), side; float t; vec3 q = roomHit(p, d, size, t, side);
    vec3 L = uShopLight[int(id)], c;
    vec2 du = vec2(1.0 / 8.0, 0.5);
    vec4 lod = vec4(dFdx(p.xy), dFdy(p.xy)) / vec4(48.0, 6.4, 48.0, 6.4);
    if (side.z > 0.5) c = textureGrad(tShopIn, vec2((id + clamp(q.x / 6.0, 0.005, 0.995)) * du.x, 0.5 + clamp(q.y / 3.2, 0.01, 0.99) * 0.5), lod.xy, lod.zw).rgb * 1.15;
    else if (side.y > 0.5) c = d.y > 0.0
      ? mix(vec3(0.5), vec3(3.2), step(0.35, fract(q.z / 1.5)) * step(fract(q.z / 1.5), 0.55) * step(0.6, q.x) * step(q.x, 5.4))   // ceiling with strip lights
      : mix(vec3(0.34, 0.3, 0.27), vec3(0.46, 0.42, 0.38), mod(floor(q.x * 1.6) + floor(q.z * 1.6), 2.0)) * 0.8;                       // tiled floor
    else c = textureGrad(tShopIn, vec2((id + clamp(0.03 + q.z / 6.0, 0.01, 0.99)) * du.x, 0.5 + clamp(q.y / 3.2, 0.01, 0.99) * 0.5), lod.xy, lod.zw).rgb * 0.72;       // the shelves carry on along the side walls
    c *= 1.0 - 0.09 * q.z;
    // the goods and people in front: a cut-out standing 1.4 m behind the glass
    float tm = 1.4 / d.z; vec3 m = p + d * tm;
    if (tm < t && m.y > 0.0 && m.y < 3.18 && m.x > 0.03 && m.x < 5.97) { vec4 k = textureGrad(tShopIn, vec2((id + m.x / 6.0) * du.x, m.y / 3.2 * 0.5), lod.xy, lod.zw); c = mix(c, k.rgb * 1.1, smoothstep(0.35, 0.65, k.a)); }
    totalEmissiveRadiance = c * L * (0.16 + uGlow * 1.0);
    diffuseColor.rgb *= 0.12;
  }`);
  };
}

/** gives a building front its rooms. bay and floor: the size of one window cell in metres; office: whole floors lit */
export function roomInteriors(mat, uGlow, bay, floor, office) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uGlow });
    sh.vertexShader = VERT(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', HEAD)
      .replace('#include <emissivemap_fragment>', `
  totalEmissiveRadiance = vec3(0.0);
  float paneGlass = 1.0 - smoothstep(0.25, 0.5, texelRoughness.g);
  if (paneGlass > 0.02) {
    vec3 n = normalize(vInN), tg = normalize(cross(vec3(0.0, 1.0, 0.0), n)), v = normalize(vInPos - cameraPosition);
    vec2 uvc = vEmissiveMapUv * 4.0, cell = floor(uvc), f = uvc - cell;
    vec3 key = vec3(cell, floor(dot(vInPos, n) * 2.0 + 0.5));
    float h1 = inHash(key + 0.5), h2 = inHash(key * 1.7 + 9.1), h3 = inHash(key * 2.3 + 21.7), hf = inHash(vec3(7.0, key.yz) + 3.3);
    float on = step(${office ? '0.74 - 0.44 * step(0.72, hf)' : '0.6'}, h1);
    vec3 size = vec3(${bay.toFixed(2)}, ${floor.toFixed(2)}, ${office ? '5.5' : '3.6'}), side, p = vec3(f * size.xy, 0.0), d = vec3(dot(v, tg), v.y, -dot(v, n)); d.z = max(d.z, 0.02);
    d += vec3(equal(d, vec3(0.0))) * 1e-4;
    float t; vec3 q = roomHit(p, d, size, t, side);
    // the colour of the room: warm homes, cooler offices, now and then a television or a party
    vec3 L = h2 < 0.62 ? vec3(1.0, 0.74, 0.44) : h2 < 0.86 ? vec3(0.8, 0.9, 1.0) : h2 < 0.94 ? vec3(0.45, 0.62, 1.0) : vec3(1.0, 0.4, 0.8);
    vec3 wall = mix(vec3(0.62, 0.55, 0.47), vec3(0.42, 0.5, 0.56), h3), c;
    if (side.z > 0.5) {
      c = wall; vec2 w = q.xy / size.xy;
      c *= 1.0 - 0.65 * step(abs(w.x - 0.25 - h3 * 0.4), 0.13) * step(abs(w.y - 0.5), 0.14);       // a picture or a screen
      c *= 1.0 - 0.7 * step(w.y, 0.1 + 0.28 * h2) * step(abs(w.x - 0.7 + h2 * 0.4), 0.2);            // furniture
    } else if (side.y > 0.5) c = d.y > 0.0 ? vec3(0.8) + vec3(2.2) * smoothstep(0.55, 0.25, length((q.xz - size.xz * 0.5) * vec2(0.8, ${office ? '0.35' : '1.0'}))) : wall * 0.45;
    else c = wall * 0.72;
    c *= 1.0 - 0.1 * q.z;
    // curtains or a blind part of the way down
    float blind = step(0.55, h3) * step(1.0 - (0.2 + 0.7 * fract(h3 * 7.0)), f.y), cur = ${office ? '0.0' : 'step(h3, 0.3) * step(0.32, abs(f.x - 0.5))'};
    c = mix(c, vec3(0.4, 0.36, 0.3) * (0.8 + 0.2 * sin(f.x * 90.0)), max(blind, cur) * 0.9);
    // far away the details are smaller than a pixel: use the plain average, so windows do not flicker
    float far = clamp(max(fwidth(uvc.x), fwidth(uvc.y)) * 5.0 - 0.6, 0.0, 1.0);
    c = mix(c, vec3(0.55, 0.52, 0.48), far);
    totalEmissiveRadiance = c * mix(vec3(1.0), L, 0.35 + 0.65 * uGlow) * (0.05 + on * uGlow * (0.55 + 0.7 * h2) * ${office ? '0.6' : '1.0'} + 0.015 * uGlow) * paneGlass;
    diffuseColor.rgb *= 1.0 - 0.6 * paneGlass;
  }`);
  };
  mat.customProgramCacheKey = () => `rooms ${bay} ${floor} ${office}`;   // each style of building has its own room size
}
