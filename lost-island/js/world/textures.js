// LOST ISLAND: every texture is painted here with code on a canvas (original art, no downloads, no licences).
// Ground textures tile seamlessly: the noise wraps around at the edges.
import * as THREE from '../../vendor/three.module.js';
import { rng } from '../core/noise.js';

/** Value noise that repeats every `period` cells, so textures tile without seams. */
function tileNoise(seed, period) {
  const r = rng(seed), g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (i, j) => g[((j % period + period) % period) * period + ((i % period + period) % period)];
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
  };
}
/** Tileable fractal noise over a square of side `size` pixels. Returns 0..1. */
function tileFbm(seed, size, baseCells, octaves) {
  const layers = [];
  for (let o = 0; o < octaves; o++) layers.push({ n: tileNoise(seed + o * 31, baseCells << o), cells: baseCells << o, amp: Math.pow(0.5, o) });
  const norm = layers.reduce((s, l) => s + l.amp, 0);
  return (px, py) => { let s = 0; for (const l of layers) s += l.amp * l.n(px / size * l.cells, py / size * l.cells); return s / norm; };
}

function canvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }
function toTexture(c, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
/** Fills a canvas pixel by pixel with `fn(x, y) -> [r, g, b]` (0..255). */
function paint(size, fn) {
  const c = canvas(size), ctx = c.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = fn(x, y), i = (y * size + x) * 4;
    d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = p[3] ?? 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function makeTextures(size = 512) {
  const S = size, T = {};

  // ---- sand: warm, fine grains, soft wind ripples ----
  { const big = tileFbm(1, S, 4, 4), grain = tileNoise(2, S / 2), rip = tileFbm(3, S, 8, 2);
    T.sand = toTexture(paint(S, (x, y) => {
      const g = grain(x / 2, y / 2), b = big(x, y);
      const ripple = Math.sin((y + rip(x, y) * 60) * 0.19) * 0.5 + 0.5;
      let c = mix([214, 190, 148], [238, 220, 182], b);
      c = mix(c, [196, 170, 128], ripple * 0.18);
      const k = 0.88 + g * 0.24;
      return [c[0] * k, c[1] * k, c[2] * k];
    })); }

  // ---- grass: lush tropical green with lighter and darker patches and blade streaks ----
  { const big = tileFbm(4, S, 4, 4), fine = tileNoise(5, S / 2), blade = tileFbm(6, S, 32, 2);
    T.grass = toTexture(paint(S, (x, y) => {
      const b = big(x, y), f = fine(x / 2, y / 2), s = blade(x, y * 0.25);
      let c = mix([58, 98, 34], [104, 142, 52], b);
      c = mix(c, [132, 160, 68], Math.max(0, s - 0.55) * 1.6);
      const k = 0.82 + f * 0.32;
      return [c[0] * k, c[1] * k, c[2] * k];
    })); }

  // ---- rock: grey-brown with cracks and lichen ----
  { const big = tileFbm(7, S, 4, 5), cr = tileFbm(8, S, 6, 3), fine = tileNoise(9, S / 2), moss = tileFbm(10, S, 3, 3);
    T.rock = toTexture(paint(S, (x, y) => {
      const b = big(x, y), f = fine(x / 2, y / 2);
      const crack = 1 - Math.min(1, Math.abs(cr(x, y) - 0.5) * 18);
      let c = mix([96, 90, 82], [146, 140, 128], b);
      c = mix(c, [44, 40, 36], crack * 0.7);
      c = mix(c, [92, 108, 62], Math.max(0, moss(x, y) - 0.6) * 1.8);
      const k = 0.85 + f * 0.3;
      return [c[0] * k, c[1] * k, c[2] * k];
    })); }

  // ---- dirt: dark earth with small stones and twigs ----
  { const big = tileFbm(11, S, 5, 4), fine = tileNoise(12, S / 2), spot = tileFbm(13, S, 24, 2);
    T.dirt = toTexture(paint(S, (x, y) => {
      const b = big(x, y), f = fine(x / 2, y / 2), s = spot(x, y);
      let c = mix([92, 68, 44], [132, 102, 68], b);
      if (s > 0.68) c = mix(c, [150, 140, 122], (s - 0.68) * 3);
      const k = 0.8 + f * 0.36;
      return [c[0] * k, c[1] * k, c[2] * k];
    })); }

  // ---- palm bark: horizontal growth rings (the texture wraps around the trunk) ----
  { const n = tileFbm(14, 256, 8, 3), f = tileNoise(15, 128);
    T.palmBark = toTexture(paint(256, (x, y) => {
      const ring = Math.pow(Math.abs(Math.sin((y / 256) * Math.PI * 6 + n(x, y) * 1.5)), 3);
      let c = mix([118, 96, 70], [158, 136, 104], n(x, y));
      c = mix(c, [70, 56, 42], ring * 0.65);
      const k = 0.85 + f(x / 2, y / 2) * 0.3;
      return [c[0] * k, c[1] * k, c[2] * k];
    })); }

  // ---- jungle tree bark: vertical fibres, darker ----
  { const n = tileFbm(16, 256, 4, 3), fib = tileNoise(17, 64);
    T.treeBark = toTexture(paint(256, (x, y) => {
      const v = fib(x / 4, y / 32), b = n(x, y);
      let c = mix([62, 50, 38], [104, 88, 66], b);
      c = mix(c, [40, 32, 24], Math.max(0, 0.5 - v) * 1.2);
      return c;
    })); }

  // ---- driftwood and ship planks ----
  { const n = tileFbm(18, 256, 4, 3), grain = tileNoise(19, 64);
    T.driftwood = toTexture(paint(256, (x, y) => {
      const g = grain(x / 32, y / 3), b = n(x, y);
      let c = mix([150, 140, 124], [196, 188, 170], b);
      c = mix(c, [110, 100, 88], Math.max(0, g - 0.6) * 1.5);
      return c;
    }));
    T.planks = toTexture(paint(256, (x, y) => {
      const plank = Math.floor(y / 32), g = grain(x / 24 + plank * 7, y / 2.5), b = n(x, y);
      const seam = (y % 32) < 2 ? 0.45 : 1;
      let c = mix([84, 62, 42], [128, 98, 66], b * 0.7 + (plank % 3) * 0.12);
      c = mix(c, [60, 44, 30], Math.max(0, g - 0.55) * 1.4);
      c = mix(c, [70, 96, 70], Math.max(0, n(y, x) - 0.62) * 1.5);   // a little algae
      return [c[0] * seam, c[1] * seam, c[2] * seam];
    })); }

  // ---- palm frond (leaf with transparent gaps): v runs along the leaf, u across ----
  { const W = 128, H = 512, c = canvas(1); c.width = W; c.height = H; const ctx = c.getContext('2d');
    const r = rng(20);
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) {
      const t = i / 46, y = H * (0.04 + t * 0.94), len = (W / 2) * Math.sin(Math.PI * (0.1 + t * 0.85)) * (0.85 + r() * 0.15);
      for (const side of [-1, 1]) {
        const g = ctx.createLinearGradient(W / 2, y, W / 2 + side * len, y);
        g.addColorStop(0, '#4e7a2a'); g.addColorStop(0.6, '#6f9a36'); g.addColorStop(1, '#8aad48');
        ctx.fillStyle = g; ctx.beginPath();
        ctx.moveTo(W / 2, y - 3);
        ctx.quadraticCurveTo(W / 2 + side * len * 0.55, y - 9, W / 2 + side * len, y + 14 + r() * 6);
        ctx.quadraticCurveTo(W / 2 + side * len * 0.5, y + 4, W / 2, y + 5);
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#6b5a30'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
    T.frond = toTexture(c, { repeat: false }); }

  // ---- leaf cluster for jungle trees and bushes (many leaves on one card) ----
  { const N = 256, c = canvas(N), ctx = c.getContext('2d'), r = rng(21);
    const greens = ['#2f5a1f', '#3b6d24', '#4a7f2c', '#5b8f34', '#2a4f1c'];
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * N * 0.38, x = N / 2 + Math.cos(a) * d, y = N / 2 + Math.sin(a) * d;
      const len = 26 + r() * 30, w = len * 0.42, ang = r() * Math.PI * 2;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.fillStyle = greens[Math.floor(r() * greens.length)];
      ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.quadraticCurveTo(0, -w, len / 2, 0); ctx.quadraticCurveTo(0, w, -len / 2, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(160,190,90,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(len / 2, 0); ctx.stroke();
      ctx.restore();
    }
    T.leaves = toTexture(c, { repeat: false }); }

  // ---- grass tuft (blades on a transparent card) ----
  { const W = 128, c = canvas(W), ctx = c.getContext('2d'), r = rng(22);
    for (let i = 0; i < 34; i++) {
      const x = 10 + r() * (W - 20), h = W * (0.45 + r() * 0.52), lean = (r() - 0.5) * 30, w = 2.5 + r() * 3;
      const g = ctx.createLinearGradient(0, W, 0, W - h);
      g.addColorStop(0, '#557a2a'); g.addColorStop(0.5, '#79a33a'); g.addColorStop(1, '#bcd66c');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w, W); ctx.quadraticCurveTo(x + lean * 0.3, W - h * 0.6, x + lean, W - h); ctx.quadraticCurveTo(x + lean * 0.3 + 1, W - h * 0.6, x + w, W); ctx.fill();
    }
    T.grassTuft = toTexture(c, { repeat: false }); }

  // ---- sail cloth with torn edges ----
  { const N = 256, n = tileFbm(23, N, 6, 3), tear = tileFbm(24, N, 5, 2);
    T.sail = toTexture(paint(N, (x, y) => {
      const edge = Math.min(x, y, N - x, N - y) / N, torn = edge < 0.12 + tear(x, y) * 0.16 ? 0 : 255;
      const holes = tear(x * 2, y * 2) > 0.78 ? 0 : 255;
      const c = mix([186, 172, 140], [226, 214, 186], n(x, y));
      const stain = Math.max(0, n(y, x) - 0.6) * 1.5;
      return [c[0] * (1 - stain * 0.3), c[1] * (1 - stain * 0.3), c[2] * (1 - stain * 0.4), Math.min(torn, holes)];
    }), { repeat: false }); }

  // ---- coconut husk ----
  { const n = tileFbm(25, 128, 6, 3), f = tileNoise(26, 32);
    T.coconut = toTexture(paint(128, (x, y) => {
      const fib = f(x / 4, y / 16);
      return mix(mix([96, 66, 38], [140, 100, 58], n(x, y)), [70, 46, 26], Math.max(0, fib - 0.5) * 1.2);
    })); }

  // ---- journal paper ----
  { const W = 256, c = canvas(W), ctx = c.getContext('2d'), n = tileFbm(27, W, 4, 3);
    ctx.putImageData((() => { const img = ctx.createImageData(W, W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, v = n(x, y); img.data[i] = 222 - v * 40; img.data[i + 1] = 206 - v * 44; img.data[i + 2] = 160 - v * 50; img.data[i + 3] = 255; } return img; })(), 0, 0);
    ctx.strokeStyle = 'rgba(60,40,30,0.55)'; ctx.lineWidth = 2;
    const r = rng(28);
    for (let l = 0; l < 11; l++) { ctx.beginPath(); let x = 26; const y = 36 + l * 19; ctx.moveTo(x, y); while (x < W - 30 - r() * 40) { x += 6 + r() * 10; ctx.lineTo(x, y + (r() - 0.5) * 3); } ctx.stroke(); }
    T.paper = toTexture(c, { repeat: false }); }

  return T;
}

/** Soft round glow (sun, sparkles). */
export function glowTexture() {
  const N = 64, c = canvas(N), ctx = c.getContext('2d'), g = ctx.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);
  return toTexture(c, { repeat: false });
}
