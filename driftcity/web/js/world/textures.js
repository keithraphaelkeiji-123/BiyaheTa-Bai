// DRIFT CITY: surface textures painted in code (no image downloads): asphalt, sidewalk tiles, grass, building
// fronts (with matching "roughness" pictures so windows shine like glass and walls stay matt), shop fronts, roofs.
import * as THREE from '../../vendor/three.module.js';
import { rng } from '../core/rng.js';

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

export function makeTextures(quality) {
  const rand = rng(11), aniso = quality >= 2 ? 8 : quality >= 1 ? 4 : 1;
  const T = {};

  // ---- asphalt: dark grey with stones, a few cracks and tar patches (repeats every 8 m) ----
  {
    const [c, g] = canvas(512);
    g.fillStyle = '#5a5b5e'; g.fillRect(0, 0, 512, 512);
    speckle(g, 512, 512, rand, 26000, ['#4a4b4e', '#66676a', '#717275', '#535457', '#7c7c7e'], 1.6);
    g.globalAlpha = 0.18;
    for (let i = 0; i < 7; i++) { g.fillStyle = rand() < 0.5 ? '#3c3d40' : '#6a6b6e'; g.beginPath(); g.ellipse(rand() * 512, rand() * 512, 20 + rand() * 60, 12 + rand() * 40, rand() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 0.5; g.strokeStyle = '#1f2022'; g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) { g.beginPath(); let x = rand() * 512, y = rand() * 512; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (rand() - 0.5) * 40; y += (rand() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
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
    T.paving = tex(c, { aniso });
  }
  // ---- concrete (kerb sides, barriers, lot blocks) ----
  {
    const [c, g] = canvas(256);
    g.fillStyle = '#9d9a94'; g.fillRect(0, 0, 256, 256);
    speckle(g, 256, 256, rand, 7000, ['#8a8781', '#aeaba5', '#7c7a75', '#b8b5ae'], 1.3);
    T.concrete = tex(c, { aniso });
  }
  // ---- grass ----
  {
    const [c, g] = canvas(256);
    g.fillStyle = '#4f7a32'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const x = rand() * 256, y = rand() * 256, l = 2 + rand() * 4;
      g.strokeStyle = ['#3f6a26', '#5f8b3b', '#6c9a42', '#46722c', '#7aa54b'][(rand() * 5) | 0];
      g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 2, y - l); g.stroke();
    }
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
    const [c, g] = canvas(S), [r, rg] = canvas(S), [lc, lg] = canvas(S);
    g.fillStyle = f.wall; g.fillRect(0, 0, S, S);
    lg.fillStyle = '#000'; lg.fillRect(0, 0, S, S);   // night: which windows have their lights on
    const [bc, bg] = canvas(S); bg.fillStyle = '#ffffff'; bg.fillRect(0, 0, S, S);   // depth: windows sit back in the wall
    rg.fillStyle = `rgb(${f.wallRough},${f.wallRough},0)`; rg.fillRect(0, 0, S, S);   // r unused, g = roughness, b = metalness
    if (f.bricks) {
      const bh = S / 64, bw = S / 22;
      for (let y = 0; y < S; y += bh) for (let x = -((y / bh) % 2) * bw / 2; x < S; x += bw) {
        const d = (rand() * 30 - 15) | 0; g.fillStyle = `rgb(${150 + d},${72 + d / 2},${52 + d / 3})`; g.fillRect(x + 0.6, y + 0.6, bw - 1.2, bh - 1.2);
      }
    } else speckle(g, S, S, rand, S * 12, ['rgba(0,0,0,0.05)', 'rgba(255,255,255,0.06)'], 1.4);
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
        lg.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
        lg.fillStyle = 'rgba(0,0,0,0.35)'; lg.fillRect(wx + 1, wy + 1, ww - 2, wh * 0.25);   // a darker top: ceiling
      }
    }
    T.facade[name] = tex(c, { aniso });
    T.facadeRough[name] = tex(r, { srgb: false, aniso });
    T.facadeLit[name] = tex(lc, { aniso });
    T.facadeBump[name] = tex(bc, { srgb: false, aniso });
  }

  // ---- shop fronts (ground floor): big windows, a coloured awning band, doors ----
  {
    const W = 512, H = 128, [c, g] = canvas(W, H), [r, rg] = canvas(W, H), [lc, lg] = canvas(W, H);
    lg.fillStyle = '#000'; lg.fillRect(0, 0, W, H);
    const awn = ['#b23a2e', '#2d6a8a', '#2f7a4b', '#c98a1c', '#6b3f8a', '#333a40', '#a5442a', '#20646a'];
    rg.fillStyle = 'rgb(0,200,10)'; rg.fillRect(0, 0, W, H);
    for (let k = 0; k < 4; k++) {
      const x0 = k * W / 4, w = W / 4;
      g.fillStyle = '#3b3d40'; g.fillRect(x0, 0, w, H);
      g.fillStyle = awn[(rand() * awn.length) | 0]; g.fillRect(x0, 0, w, H * 0.2);
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = `bold ${H * 0.11}px sans-serif`; g.textAlign = 'center';
      g.fillText(['CAFE', 'SHOP', 'DELI', 'BOOKS', 'PIZZA', 'BANK', 'TECH', 'FLOWERS', 'BAR', 'GYM'][(rand() * 10) | 0], x0 + w / 2, H * 0.15);
      const grd = g.createLinearGradient(0, H * 0.25, 0, H); grd.addColorStop(0, '#5a6b76'); grd.addColorStop(1, '#2a3238');
      g.fillStyle = grd; g.fillRect(x0 + 6, H * 0.27, w - 12, H * 0.7);
      // goods / lights inside
      for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${200 + rand() * 55 | 0},${170 + rand() * 60 | 0},${120 + rand() * 80 | 0},0.35)`; g.fillRect(x0 + 10 + rand() * (w - 30), H * (0.55 + rand() * 0.3), 6 + rand() * 14, 4 + rand() * 12); }
      g.fillStyle = '#25282b'; g.fillRect(x0 + w * 0.68, H * 0.35, w * 0.2, H * 0.65);   // door
      g.fillStyle = '#1b1d1f'; for (const xx of [x0 + 6, x0 + w - 8]) g.fillRect(xx, H * 0.27, 2, H * 0.7);
      rg.fillStyle = 'rgb(0,30,60)'; rg.fillRect(x0 + 6, H * 0.27, w - 12, H * 0.7);
      // night: lit shop window and a glowing sign
      const lgr = lg.createLinearGradient(0, H * 0.27, 0, H); lgr.addColorStop(0, '#fff0c8'); lgr.addColorStop(1, '#c89a5a');
      lg.fillStyle = lgr; lg.fillRect(x0 + 6, H * 0.27, w - 12, H * 0.7);
      lg.fillStyle = '#111'; lg.fillRect(x0 + w * 0.68, H * 0.35, w * 0.2, H * 0.65);
      lg.fillStyle = 'rgba(255,255,255,0.9)'; lg.font = `bold ${H * 0.11}px sans-serif`; lg.textAlign = 'center';
    }
    // the shop signs glow too (copy the sign band at a lower strength)
    lg.globalAlpha = 0.55; lg.drawImage(c, 0, 0, W, H * 0.2, 0, 0, W, H * 0.2); lg.globalAlpha = 1;
    T.shop = tex(c, { aniso }); T.shopRough = tex(r, { srgb: false, aniso }); T.shopLit = tex(lc, { aniso });
  }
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
  return T;
}

function shade(hex, d) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + d)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + d)), b = Math.max(0, Math.min(255, (n & 255) + d));
  return `rgb(${r},${g},${b})`;
}
