// DRIFT CITY: surface textures: photos of real surfaces with windows, frames and signs painted over them in code: asphalt, sidewalk tiles, grass, building
// fronts (with matching "roughness" pictures so windows shine like glass and walls stay matt), shop fronts, roofs.
import * as THREE from '../../vendor/three.module.js';
import { rng } from '../core/rng.js';
import { makeShopTextures } from './shops.js';

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}
/** speckle noise over the whole canvas */
function speckle(g, w, h, rand, n, colors, size = 1.5) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[(rand() * colors.length) | 0]; const s = rand() * size + 0.5; g.fillRect(rand() * w, rand() * h, s, s); }
}

// ---- photos of real surfaces (Poly Haven, CC0; made ready by tools/make-textures.py) ----
export const PHOTOS = ['asphalt', 'asphalt-normal', 'brick', 'plaster', 'concrete', 'pavement', 'paving', 'rough', 'grass'];
/** loads the photos; one that cannot be loaded is left out, and its surface is painted instead */
export async function loadPhotos() {
  const inside = globalThis.__DC_PHOTOS || {}, out = {};   // (the one-file copy of the game carries them inside itself)
  await Promise.all(PHOTOS.map(n => new Promise(done => {
    const im = new Image(), t = setTimeout(done, 12000); im.onload = () => { out[n] = im; clearTimeout(t); done(); }; im.onerror = () => { clearTimeout(t); done(); };
    im.src = inside[n] || `assets/textures/${n}.webp`;
  })));
  return out;
}
/** fills w x h with n x m copies of a photo (mode: how it mixes with what is there); false if there is no photo */
function lay(g, im, w, h, n, m = n, mode = 'source-over', alpha = 1) {
  if (!im) return false;
  g.save(); g.globalCompositeOperation = mode; g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) g.drawImage(im, i * w / n, j * h / m, w / n + 0.5, h / m + 0.5);
  g.restore(); return true;
}

/** a lit room seen through a window: a lamp's glow, curtains, and someone or something in it */
function paintRoom(g, rand, x, y, w, h, warm, mull) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const [hi, mid, lo] = warm ? ['#ffd78a', '#c9833c', '#4a2614'] : ['#cfe6ff', '#6f93c4', '#22324e'], lx = x + w * (0.25 + rand() * 0.5), r = g.createRadialGradient(lx, y + h * 0.2, 0, lx, y + h * 0.2, Math.max(w, h) * 0.95);
  r.addColorStop(0, hi); r.addColorStop(0.45, mid); r.addColorStop(1, lo); g.fillStyle = r; g.fillRect(x, y, w, h);
  g.fillStyle = '#fff6df'; g.fillRect(lx - w * 0.05, y, w * 0.1, h * 0.09);                       // the lamp
  const k = rand(), dark = warm ? '#2a140c' : '#101a2c'; g.fillStyle = dark;
  if (k < 0.3) { const p = x + w * (0.25 + rand() * 0.5), s = h * 0.13; g.beginPath(); g.arc(p, y + h * 0.5, s, 0, 7); g.fill(); g.beginPath(); g.ellipse(p, y + h * 1.02, s * 2, h * 0.42, 0, 0, 7); g.fill(); }   // someone
  else if (k < 0.55) { g.fillRect(x + w * 0.1, y + h * 0.42, w * 0.34, h); for (let q = 0; q < 3; q++) { g.fillStyle = ['#8a4a3a', '#3a6a7a', '#7a6a3a'][q]; g.fillRect(x + w * (0.13 + q * 0.1), y + h * 0.5, w * 0.07, h * 0.18); } }   // a shelf
  else if (k < 0.75) { g.fillRect(x + w * 0.6, y + h * 0.72, w * 0.16, h); g.fillStyle = '#2c5a34'; g.beginPath(); g.ellipse(x + w * 0.68, y + h * 0.58, w * 0.17, h * 0.2, 0, 0, 7); g.fill(); }   // a plant
  if (rand() < 0.6) { g.fillStyle = warm ? 'rgba(150,60,50,0.75)' : 'rgba(70,90,140,0.75)'; const c = w * (0.1 + rand() * 0.14); g.fillRect(x, y, c, h); g.fillRect(x + w - c, y, c, h); }   // curtains
  else if (rand() < 0.5) { g.fillStyle = 'rgba(30,20,20,0.45)'; for (let q = 0; q < 7; q++) g.fillRect(x, y + h * q * 0.07, w, h * 0.03); }   // a blind, half down
  g.fillStyle = 'rgba(10,8,12,0.9)'; for (let m = 1; m <= mull; m++) g.fillRect(x + w * m / (mull + 1) - 0.75, y, 1.5, h);
  g.restore();
}

export function makeTextures(quality, P = {}) {
  const rand = rng(11), aniso = quality >= 2 ? 8 : quality >= 1 ? 4 : 1;
  const T = {};

  // ---- asphalt: dark grey with stones, a few cracks and tar patches (repeats every 8 m) ----
  {
    const A = quality >= 1 ? 1024 : 512, [c, g] = canvas(A); g.scale(A / 512, A / 512);
    g.fillStyle = '#4b4c50'; g.fillRect(0, 0, 512, 512);
    speckle(g, 512, 512, rand, quality >= 1 ? 60000 : 26000, ['#3e3f43', '#56575b', '#5d5e62', '#46474b', '#66676a', '#404145'], 0.9);
    lay(g, P.asphalt, 512, 512, 2);
    if (P['asphalt-normal']) { const [nc, ng] = canvas(1024); lay(ng, P['asphalt-normal'], 1024, 1024, 2); T.asphaltNormal = tex(nc, { srgb: false, aniso }); }
    g.globalAlpha = 0.18;
    for (let i = 0; i < 7; i++) { g.fillStyle = rand() < 0.5 ? '#3c3d40' : '#6a6b6e'; g.beginPath(); g.ellipse(rand() * 512, rand() * 512, 20 + rand() * 60, 12 + rand() * 40, rand() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 0.5; g.strokeStyle = '#1f2022'; g.lineWidth = 1.2;
    for (let i = 0; i < (P.asphalt ? 0 : 4); i++) { g.beginPath(); let x = rand() * 512, y = rand() * 512; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (rand() - 0.5) * 40; y += (rand() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1;
    T.asphalt = tex(c, { aniso });
    // roughness: mostly rough, tar patches slightly smoother
    const [r, rg] = canvas(256); rg.fillStyle = '#d8d8d8'; rg.fillRect(0, 0, 256, 256); speckle(rg, 256, 256, rand, 5000, ['#bdbdbd', '#ececec', '#a8a8a8']);
    T.asphaltRough = tex(r, { srgb: false, aniso });
  }

  // ---- sidewalk: square concrete slabs (1.5 m), slightly different shades ----
  {
    const [c, g] = canvas(512);
    const n = 4, s = 512 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 168 + (rand() * 22 | 0); g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; g.fillRect(i * s, j * s, s, s);
    }
    speckle(g, 512, 512, rand, 9000, ['rgba(120,118,112,0.5)', 'rgba(210,208,200,0.5)', 'rgba(90,88,84,0.35)'], 1.4);
    g.strokeStyle = '#8b8780'; g.lineWidth = 3;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(512, i * s); g.stroke(); }
    lay(g, P.pavement, 512, 512, 3);
    T.sidewalk = tex(c, { aniso });
  }
  // ---- plaza paving: smaller warm stone tiles in a pattern ----
  {
    const [c, g] = canvas(512);
    const n = 8, s = 512 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = (i + j) % 2 ? 196 : 176; const d = rand() * 14 | 0;
      g.fillStyle = `rgb(${v - d},${v - 10 - d},${v - 24 - d})`; g.fillRect(i * s, j * s, s, s);
    }
    speckle(g, 512, 512, rand, 6000, ['rgba(110,100,90,0.4)', 'rgba(230,220,200,0.4)'], 1.3);
    g.strokeStyle = '#7d7468'; g.lineWidth = 2;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(512, i * s); g.stroke(); }
    lay(g, P.paving, 512, 512, 4);
    T.paving = tex(c, { aniso });
  }
  // ---- concrete (kerb sides, barriers, lot blocks) ----
  {
    const [c, g] = canvas(384); g.scale(1.5, 1.5);
    g.fillStyle = '#9d9a94'; g.fillRect(0, 0, 256, 256);
    speckle(g, 256, 256, rand, 7000, ['#8a8781', '#aeaba5', '#7c7a75', '#b8b5ae'], 1.3);
    lay(g, P.rough, 256, 256, 1);
    T.concrete = tex(c, { aniso });
  }
  // ---- grass ----
  {
    const [c, g] = canvas(512); g.scale(2, 2);
    g.fillStyle = '#4f7a32'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const x = rand() * 256, y = rand() * 256, l = 2 + rand() * 4;
      g.strokeStyle = ['#3f6a26', '#5f8b3b', '#6c9a42', '#46722c', '#7aa54b'][(rand() * 5) | 0];
      g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 2, y - l); g.stroke();
    }
    lay(g, P.grass, 256, 256, 1);
    T.grass = tex(c, { aniso });
  }

  // ---- building fronts: 4 x 4 window bays per texture, with a roughness/metal picture to match ----
  // style: wall colour, window colour, frame, window size within a bay, mullions, band (horizontal floor slab)
  const FACADES = {
    glass: { wall: '#5b6e7c', win: ['#3c5a73', '#46677f', '#2f4a60', '#557891'], frame: '#2a3640', w: 0.96, h: 0.9, mull: 2, band: '#56636c', wallRough: 70, winRough: 22, metal: 140 },
    office: { wall: '#cfc6b6', win: ['#33424e', '#3b4c59', '#2b3944', '#465967'], frame: '#6f7378', w: 0.62, h: 0.58, mull: 1, band: '#bdb3a2', wallRough: 225, winRough: 30, metal: 60 },
    brick: { wall: '#9a4b36', win: ['#2c3238', '#343c44', '#262b31'], frame: '#e8e2d6', w: 0.42, h: 0.55, mull: 1, band: '#8a4231', wallRough: 245, winRough: 35, metal: 20, bricks: true },
    modern: { wall: '#e9e7e2', win: ['#24313b', '#2c3a45', '#1f2a33'], frame: '#2b2f33', w: 0.8, h: 0.5, mull: 0, band: '#3a3f44', wallRough: 200, winRough: 25, metal: 90, strip: true },
    concrete: { wall: '#a7a49d', win: ['#30383f', '#38424a', '#2a3138'], frame: '#5d5f61', w: 0.55, h: 0.62, mull: 1, band: '#97948d', wallRough: 235, winRough: 32, metal: 40 }
  };
  T.facade = {}; T.facadeRough = {}; T.facadeLit = {}; T.facadeBump = {};
  for (const [name, f] of Object.entries(FACADES)) {
    const S = quality >= 2 ? 512 : 256, bay = S / 4;
    const K = quality >= 1 ? 2 : 1, [c, g] = canvas(S * K), [r, rg] = canvas(S), [lc, lg] = canvas(quality ? S : S * 2); if (!quality) lg.scale(2, 2);
    g.scale(K, K);   // (the colour picture is twice as sharp as the others: bricks are small)
    g.fillStyle = f.wall; g.fillRect(0, 0, S, S);
    lg.fillStyle = '#000'; lg.fillRect(0, 0, S, S);   // night: which windows have their lights on
    const [bc, bg] = canvas(S); bg.fillStyle = '#ffffff'; bg.fillRect(0, 0, S, S);   // depth: windows sit back in the wall
    rg.fillStyle = `rgb(${f.wallRough},${f.wallRough},0)`; rg.fillRect(0, 0, S, S);   // r unused, g = roughness, b = metalness
    if (f.bricks && lay(g, P.brick, S, S, 4)) { /* real bricks */ }
    else if (f.bricks) {
      const bh = S / 64, bw = S / 22;
      for (let y = 0; y < S; y += bh) for (let x = -((y / bh) % 2) * bw / 2; x < S; x += bw) {
        const d = (rand() * 30 - 15) | 0; g.fillStyle = `rgb(${150 + d},${72 + d / 2},${52 + d / 3})`; g.fillRect(x + 0.6, y + 0.6, bw - 1.2, bh - 1.2);
      }
    } else speckle(g, S, S, rand, S * 12, ['rgba(0,0,0,0.05)', 'rgba(255,255,255,0.06)'], 1.4);
    if (!f.bricks && name !== 'glass') lay(g, name === 'concrete' ? P.concrete : P.plaster, S, S, name === 'concrete' ? 5 : 4, undefined, 'hard-light', 0.85);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x0 = i * bay, y0 = j * bay;
      // floor band (concrete slab) at the bottom of each bay
      g.fillStyle = f.band; g.fillRect(x0, y0 + bay * 0.92, bay, bay * 0.08);
      const ww = f.strip ? bay : bay * f.w, wh = bay * f.h;
      const wx = f.strip ? x0 : x0 + (bay - ww) / 2, wy = y0 + bay * (f.strip ? 0.3 : 0.18);
      g.fillStyle = f.frame; g.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      const col = f.win[(rand() * f.win.length) | 0];
      // the glass: a sky reflection gradient (lighter at the top) and sometimes a blind or a lit room
      const grd = g.createLinearGradient(0, wy, 0, wy + wh); grd.addColorStop(0, shade(col, 26)); grd.addColorStop(1, shade(col, -8));
      g.fillStyle = grd; g.fillRect(wx, wy, ww, wh);
      if (rand() < 0.3) { g.fillStyle = 'rgba(225,220,205,0.55)'; g.fillRect(wx, wy, ww, wh * (0.2 + rand() * 0.5)); }
      g.fillStyle = f.frame;
      for (let m = 1; m <= f.mull; m++) g.fillRect(wx + ww * m / (f.mull + 1) - 1, wy, 2, wh);
      if (name === 'glass') g.fillRect(wx, wy + wh * 0.5 - 1, ww, 2);
      // window sill
      if (!f.strip && name !== 'glass') { g.fillStyle = shade(f.wall, 22); g.fillRect(wx - 4, wy + wh + 2, ww + 8, 3); }
      rg.fillStyle = `rgb(0,${f.winRough},${f.metal})`; rg.fillRect(wx, wy, ww, wh);
      bg.fillStyle = '#8a8a8a'; bg.fillRect(wx - 2, wy - 2, ww + 4, wh + 4); bg.fillStyle = '#2a2a2a'; bg.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      if (!f.strip && name !== 'glass') { bg.fillStyle = '#ffffff'; bg.fillRect(wx - 4, wy + wh + 2, ww + 8, 4); }
      if (rand() < (name === 'glass' ? 0.45 : 0.36)) {
        const warm = rand() < 0.75;
        lg.fillStyle = warm ? `rgb(255,${200 + (rand() * 30 | 0)},${120 + (rand() * 40 | 0)})` : 'rgb(190,215,255)';
        if (!quality) paintRoom(lg, rand, wx + 1, wy + 1, ww - 2, wh - 2, warm, f.mull);   // Low has no 3D rooms: a small painted one instead
        else { lg.fillRect(wx + 1, wy + 1, ww - 2, wh - 2); lg.fillStyle = 'rgba(0,0,0,0.35)'; lg.fillRect(wx + 1, wy + 1, ww - 2, wh * 0.25); }   // a darker top: ceiling
      }
    }
    T.facade[name] = tex(c, { aniso });
    T.facadeRough[name] = tex(r, { srgb: false, aniso });
    T.facadeLit[name] = tex(lc, { aniso });
    T.facadeBump[name] = tex(bc, { srgb: false, aniso });
  }

  Object.assign(T, makeShopTextures(quality));   // shop fronts and what is inside them (world/shops.js)
  // ---- roof: gravel with tar seams ----
  {
    const [c, g] = canvas(256);
    g.fillStyle = '#6d6b67'; g.fillRect(0, 0, 256, 256);
    speckle(g, 256, 256, rand, 9000, ['#5f5d59', '#7b7975', '#55534f', '#868480'], 1.4);
    g.strokeStyle = 'rgba(40,40,40,0.5)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 64 + 10); g.lineTo(256, i * 64 + 10); g.stroke(); }
    T.roof = tex(c, { aniso });
  }
  // ---- a soft round glow (street light pools on the ground, lamp halos) ----
  {
    const [c, g] = canvas(128);
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    T.glow = tex(c, { repeat: false, aniso: 1 });
  }
  // ---- corrugated metal (containers, warehouses): ridges, a little rust and grime, painted per object ----
  {
    const [c, g] = canvas(256);
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 8) { g.fillStyle = '#b4b4b4'; g.fillRect(x, 0, 3, 256); g.fillStyle = '#ececec'; g.fillRect(x + 4, 0, 2, 256); }
    g.globalAlpha = 0.18; speckle(g, 256, 256, rand, 900, ['#6a4a30', '#8a5a36', '#555'], 4); g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 256, 6); g.fillRect(0, 250, 256, 6);
    T.metal = tex(c, { aniso });
  }
  // ---- a spray of leaves with gaps between them (four different ones in a square), for the tree crowns ----
  {
    const S = quality >= 1 ? 512 : 256, [c, g] = canvas(S), h = S / 2;
    for (let q = 0; q < 4; q++) for (let k = 0; k < 90; k++) {
      const a = rand() * 6.283, d = Math.sqrt(rand()) * h * 0.4, x = (q % 2 + 0.5) * h + Math.cos(a) * d, y = ((q >> 1) + 0.5) * h + Math.sin(a) * d, l = h * (0.05 + rand() * 0.045), v = 150 + rand() * 105 | 0;
      g.save(); g.translate(x, y); g.rotate(rand() * 6.283); g.fillStyle = `rgb(${v},${v},${v - 12})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill();
      g.strokeStyle = 'rgba(60,60,50,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
    }
    T.leaves = tex(c, { repeat: false, aniso });
  }
  return T;
}

function shade(hex, d) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + d)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + d)), b = Math.max(0, Math.min(255, (n & 255) + d));
  return `rgb(${r},${g},${b})`;
}
