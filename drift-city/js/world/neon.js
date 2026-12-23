// DRIFT CITY: the neon city. Glowing signs on the buildings (above the shops, tall "blade" signs on corners,
// big billboards on the tallest towers), all cut from one picture sheet and drawn in one go. At night they
// shine (the camera glow makes them bloom) and throw coloured streaks of light onto the wet road below
// (painted light, like the lamp pools: cheap enough for phones). By day they are just coloured signs.
import * as THREE from '../../vendor/three.module.js';
import { WALK, CURB } from '../core/city.js';
import { rng } from '../core/rng.js';

// horizontal signs: text, tube colour, glow colour
export const SIGNS = [
  ['DRIFT CITY', '#ff3fa4', '#ff7ac8'], ['HOTEL', '#ff3b3b', '#ff8a7a'], ['NOODLES', '#ff9a1f', '#ffc46a'], ['CLUB 88', '#a64dff', '#cf9bff'],
  ['24H', '#20d8ff', '#9ff0ff'], ['SUSHI', '#2bff9a', '#a6ffd6'], ['KARAOKE', '#ff2fd2', '#ff9cf0'], ['GARAGE', '#ffe14a', '#fff0a6'],
  ['TURBO', '#20d8ff', '#a6f2ff'], ['RAMEN', '#ff5a3b', '#ffb09a'], ['ARCADE', '#7a5bff', '#c4b4ff'], ['BAR', '#ff3fa4', '#ffb0dc'],
  ['CAFE', '#ffb02e', '#ffd994'], ['PARTS', '#2bff9a', '#b4ffe0'], ['NEON', '#ff2fd2', '#ffa6ef'], ['DRIVE IN', '#20d8ff', '#b0f4ff']
];
// vertical blade signs (letters stacked)
const BLADES = [['HOTEL', '#ff3b3b'], ['BAR', '#a64dff'], ['OPEN', '#2bff9a'], ['DRIFT', '#ff3fa4'], ['CLUB', '#20d8ff'], ['TOKYO', '#ffe14a'], ['NIGHT', '#ff2fd2'], ['CITY', '#ff9a1f']];

function atlas() {
  const W = 1024, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const uv = { signs: [], blades: [] };
  // 16 horizontal signs, 512 x 96, in 2 columns x 8 rows (top 768 px)
  SIGNS.forEach(([text, tube, glow], i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 96;
    g.fillStyle = '#0d0a16'; g.fillRect(x + 4, y + 4, 504, 88);
    g.lineWidth = 4; g.strokeStyle = tube; g.shadowColor = tube; g.shadowBlur = 14; g.strokeRect(x + 12, y + 12, 488, 72);
    g.font = `italic 900 ${text.length > 8 ? 48 : 58}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowBlur = 22; g.fillStyle = tube; g.fillText(text, x + 256, y + 50);
    g.shadowBlur = 6; g.fillStyle = glow; g.fillText(text, x + 256, y + 50);
    g.shadowBlur = 0;
    uv.signs.push([x / W, 1 - (y + 96) / H, (x + 512) / W, 1 - y / H, tube]);
  });
  // 8 blades, 128 x 256 (bottom strip)
  BLADES.forEach(([text, tube], i) => {
    const x = i * 128, y = 768;
    g.fillStyle = '#0d0a16'; g.fillRect(x + 6, y + 4, 116, 248);
    g.lineWidth = 3; g.strokeStyle = tube; g.shadowColor = tube; g.shadowBlur = 10; g.strokeRect(x + 12, y + 10, 104, 236);
    const n = text.length, step = 224 / n;
    g.font = `900 ${Math.min(46, step * 0.9)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k < n; k++) { g.shadowBlur = 18; g.fillStyle = tube; g.fillText(text[k], x + 64, y + 22 + step * (k + 0.5)); g.shadowBlur = 4; g.fillStyle = '#fff'; g.globalAlpha = 0.55; g.fillText(text[k], x + 64, y + 22 + step * (k + 0.5)); g.globalAlpha = 1; }
    g.shadowBlur = 0;
    uv.blades.push([x / W, 1 - (y + 256) / H, (x + 128) / W, 1 - y / H, tube]);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { tex: t, uv };
}

/**
 * The signs for a city: which building sides face a street, and the sign on each. Returns plain data
 * (also used for the road streaks): { quads: [{ corners [4][x,y,z], uv, colour }], streaks: [...] }.
 */
export function planSigns(city, uvs) {
  const rand = rng(41), quads = [], streaks = [];
  const blockOf = (x, z) => city.blocks.find(b => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1);
  for (const bd of city.buildings) {
    const cx = (bd.x0 + bd.x1) / 2, cz = (bd.z0 + bd.z1) / 2, b = blockOf(cx, cz);
    if (!b) continue;
    // sides: [facade line, outward normal, along-axis], kept if the facade is close to the street
    const sides = [
      { n: [0, -1], z: bd.z0, a0: bd.x0, a1: bd.x1, edge: b.z0, axis: 'x' }, { n: [0, 1], z: bd.z1, a0: bd.x0, a1: bd.x1, edge: b.z1, axis: 'x' },
      { n: [-1, 0], x: bd.x0, a0: bd.z0, a1: bd.z1, edge: b.x0, axis: 'z' }, { n: [1, 0], x: bd.x1, a0: bd.z0, a1: bd.z1, edge: b.x1, axis: 'z' }
    ].filter(s => Math.abs((s.axis === 'x' ? s.z : s.x) - s.edge) < WALK + 2.2);
    for (const s of sides) {
      const len = s.a1 - s.a0;
      // one horizontal sign above the shops on most street faces
      if (rand() < 0.9 && len > 10) {
        const k = Math.floor(rand() * uvs.signs.length), w = Math.min(len - 3, 7 + rand() * 4), h = w * 96 / 512;
        const mid = s.a0 + len * (0.3 + rand() * 0.4), y0 = CURB + 5 + rand() * 1.5;
        const off = 0.22;
        quads.push(face(s, mid - w / 2, mid + w / 2, y0, y0 + h, off, uvs.signs[k]));
        streaks.push(streak(s, mid, w, uvs.signs[k][4]));
      }
      // a tall blade sign sticking out at one end of some faces
      // a second, bigger sign higher up on taller buildings
      if (rand() < 0.5 && bd.h > 26 && len > 14) {
        const k = Math.floor(rand() * uvs.signs.length), w = Math.min(len - 4, 9 + rand() * 6), h = w * 96 / 512;
        const mid = s.a0 + len * (0.3 + rand() * 0.4), y0 = CURB + 12 + rand() * Math.min(10, bd.h - 20);
        quads.push(face(s, mid - w / 2, mid + w / 2, y0, y0 + h, 0.22, uvs.signs[k]));
      }
      if (rand() < 0.45 && bd.h > 20) {
        const k = Math.floor(rand() * uvs.blades.length), at = rand() < 0.5 ? s.a0 + 1.5 : s.a1 - 1.5;
        const y0 = CURB + 8 + rand() * 4, h = 7.5, w = h * 128 / 256;
        // two one-sided faces, back to back, so the words read the right way round from both directions
        const bl = blade(s, at, y0, y0 + h, w, uvs.blades[k]);
        quads.push(bl, back(bl));
        streaks.push(streak(s, at, 2.2, uvs.blades[k][4]));
      }
    }
    // a big billboard on the roof of the tallest towers
    if (bd.h > 60 && rand() < 0.8) {
      const s = sides[0] || { n: [0, -1], z: bd.z0, a0: bd.x0, a1: bd.x1, axis: 'x' };
      const w = Math.min(s.a1 - s.a0 - 2, 22), h = w * 96 / 512, mid = (s.a0 + s.a1) / 2;
      const board = face(s, mid - w / 2, mid + w / 2, CURB + bd.h + 1.5, CURB + bd.h + 1.5 + h, 0.3, uvs.signs[rand() < 0.5 ? 0 : Math.floor(rand() * uvs.signs.length)]);
      quads.push(board, back(board));
    }
  }
  return { quads, streaks };

  /** the same sign seen from behind: left and right corners swapped */
  function back(q) { const [a, b, c, d] = q.corners; return { ...q, corners: [b, a, d, c], back: true }; }
  function face(s, a0, a1, y0, y1, off, u) {
    // corners in the order bottom-left, bottom-right, top-right, top-left as seen from the street
    const [nx, nz] = s.n;
    let p0, p1;
    if (s.axis === 'x') { const z = s.z + nz * off; p0 = [nz < 0 ? a1 : a0, z]; p1 = [nz < 0 ? a0 : a1, z]; }
    else { const x = s.x + nx * off; p0 = [x, nx > 0 ? a1 : a0]; p1 = [x, nx > 0 ? a0 : a1]; }
    return { corners: [[p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]]], uv: u, colour: u[4] };
  }
  function blade(s, at, y0, y1, w, u) {
    // perpendicular to the facade, sticking out over the sidewalk
    const [nx, nz] = s.n;
    const bx = s.axis === 'x' ? at : s.x, bz = s.axis === 'x' ? s.z : at;
    const p0 = [bx + nx * 0.4, bz + nz * 0.4], p1 = [bx + nx * (0.4 + w), bz + nz * (0.4 + w)];
    return { corners: [[p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]]], uv: u, colour: u[4], blade: true };
  }
  function streak(s, mid, w, colour) {
    // a soft stripe of reflected colour on the road, from the kerb outwards
    const [nx, nz] = s.n, L = 11, W = Math.max(1.6, w * 0.55);
    const cx = s.axis === 'x' ? mid : s.edge + nx * (L / 2), cz = s.axis === 'x' ? s.edge + nz * (L / 2) : mid;
    return { x: cx, z: cz, along: s.axis === 'x' ? 'z' : 'x', len: L, w: W, colour };
  }
}

export function buildNeon(scene, city, quality) {
  const { tex, uv } = atlas();
  const plan = planSigns(city, uv);
  const pos = [], uvs = [];
  for (const q of plan.quads) {
    const [a, b, c, d] = q.corners, [u0, v0, u1, v1] = q.uv;
    for (const [p, t] of [[a, [u0, v0]], [b, [u1, v0]], [c, [u1, v1]], [a, [u0, v0]], [c, [u1, v1]], [d, [u0, v1]]]) { pos.push(...p); uvs.push(...t); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeBoundingSphere();
  const signMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide, toneMapped: false });
  const signs = new THREE.Mesh(g, signMat); signs.name = 'neon'; scene.add(signs);
  // road streaks
  const sp = [], su = [], sc = [], col = new THREE.Color();
  for (const s of plan.streaks) {
    const hx = s.along === 'x' ? s.len / 2 : s.w / 2, hz = s.along === 'z' ? s.len / 2 : s.w / 2, y = 0.028;
    const P = [[s.x - hx, y, s.z + hz], [s.x + hx, y, s.z + hz], [s.x + hx, y, s.z - hz], [s.x - hx, y, s.z - hz]];
    const T = [[0, 1], [1, 1], [1, 0], [0, 0]];
    col.set(s.colour);
    for (const k of [0, 1, 2, 0, 2, 3]) { sp.push(...P[k]); su.push(...T[k]); sc.push(col.r, col.g, col.b); }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  sg.computeBoundingSphere();
  const glow = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const q = c.getContext('2d'); const r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const streakMat = new THREE.MeshBasicMaterial({ map: glow, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const streaks = new THREE.Mesh(sg, streakMat); streaks.renderOrder = 2; streaks.name = 'neon-streaks'; scene.add(streaks);
  // neon outlines: glowing strips along the roof edges (and some corners) of the taller towers
  const op = [], oc = [], ncol = new THREE.Color(), oRand = rng(77);
  const strip = (x0, y0, z0, x1, y1, z1, t, c) => {
    const g2 = new THREE.BoxGeometry(Math.abs(x1 - x0) + t, Math.abs(y1 - y0) + t, Math.abs(z1 - z0) + t).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed();
    const p2 = g2.attributes.position.array; for (let i = 0; i < p2.length; i++) op.push(p2[i]);
    for (let i = 0; i < p2.length / 3; i++) oc.push(c.r, c.g, c.b);
  };
  const OUT = ['#ff3fa4', '#20d8ff', '#a64dff', '#ff2fd2', '#2bff9a'];
  for (const bd of city.buildings) {
    if (bd.h < 34 || oRand() > 0.7) continue;
    ncol.set(OUT[Math.floor(oRand() * OUT.length)]);
    const y = CURB + bd.h + 0.05, o = 0.15, c = ncol.clone();
    strip(bd.x0 - o, y, bd.z0 - o, bd.x1 + o, y, bd.z0 - o, 0.14, c); strip(bd.x0 - o, y, bd.z1 + o, bd.x1 + o, y, bd.z1 + o, 0.14, c);
    strip(bd.x0 - o, y, bd.z0 - o, bd.x0 - o, y, bd.z1 + o, 0.14, c); strip(bd.x1 + o, y, bd.z0 - o, bd.x1 + o, y, bd.z1 + o, 0.14, c);
    if (oRand() < 0.5) for (const [cx, cz] of [[bd.x0 - o, bd.z0 - o], [bd.x1 + o, bd.z1 + o]]) strip(cx, CURB + bd.h * 0.35, cz, cx, y, cz, 0.12, c);
  }
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(op, 3)); og.setAttribute('color', new THREE.Float32BufferAttribute(oc, 3));
  og.computeBoundingSphere();
  const outlineMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const outlines = new THREE.Mesh(og, outlineMat); outlines.name = 'neon-outlines'; scene.add(outlines);
  // Low graphics has no camera glow: a soft coloured light is painted round every sign instead
  let halo = null;
  if (quality < 1) {
    const hp = [], hu = [], hc = [];
    for (const q of plan.quads) {
      const [a, b, , d] = q.corners, m = [0, 1, 2].map(k => (b[k] + d[k]) / 2), u = [0, 1, 2].map(k => (b[k] - a[k]) / 2), v = [0, 1, 2].map(k => (d[k] - a[k]) / 2), l = Math.hypot(...u), h = Math.hypot(...v), su2 = 1 + 1.5 * Math.min(l, h) / l + 0.35, sv2 = 1 + 1.5 * Math.min(l, h) / h + 0.35;
      const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], nl = Math.hypot(...nn) || 1; col.set(q.colour);
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { for (let k = 0; k < 3; k++) hp.push(m[k] + u[k] * x * su2 + v[k] * y * sv2 + nn[k] / nl * 0.12); hu.push((x + 1) / 2, (y + 1) / 2); hc.push(col.r, col.g, col.b); }
    }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(hu, 2)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3)); hg.computeBoundingSphere();
    halo = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ map: glow, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); halo.renderOrder = 3; halo.name = 'neon-halo'; scene.add(halo);
  }
  return {
    count: plan.quads.length,
    /** night 0..1 */
    setNight(n) {
      signMat.color.setScalar(0.75 + n * 2.6);   // above 1 at night: the camera glow makes them bloom
      outlineMat.color.setScalar(0.35 + n * 2.8);
      streakMat.opacity = n * (quality ? 0.55 : 0.8); if (halo) { halo.material.opacity = n * 0.6; halo.visible = n > 0.01; } streaks.visible = n > 0.01;
    }
  };
}
