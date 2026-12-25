// "Emperor Norton": the world's sets and vehicles (world.ts builds them and poses them per frame).
// CITY = an 1860s-70s San Francisco street crossing California Street, Old St. Mary's on the SE corner;
// BAY = the waterfront (wharf, warehouse, the rice ship, a hill over the bay, Goat Island, the 1936 Bay Bridge);
// ROOMS = four interiors; CAP = the U.S. Capitol in 1859 with its new dome in scaffolding.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri } from "./build";
import { ctex, water, planksHD, grassHD, cobbleHD, stoneHD, brick } from "./paint";
import { NOINK } from "./ink";
import { WY, SW, WHARF, HILL, GOAT, BR_A, POST } from "./story";

export const col = (c: string) => lam("c" + c, () => ({ color: c }));
export const dbl = (c: string) => lam("d" + c, () => ({ color: c, side: THREE.DoubleSide }));
/** interior batches get no bottom faces (a ceiling with a bottom face would shade the whole room) */
export const NO_BOTTOM = new WeakSet<Batch>();
export const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile, y0 > 0.05 && !NO_BOTTOM.has(b)), m);
export const glowM = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
export const plane = (parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m;
};
export const glow = (parent: THREE.Object3D, x: number, y: number, z: number, r = 0.12, c: [number, number, number] = [7, 4.4, 1.8]) => {
  const l = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), glowM(...c)); l.position.set(x, y, z); l.layers.set(NOINK); parent.add(l); return l;
};
export const line = (b: Batch, m: THREE.Material, a: THREE.Vector3, c: THREE.Vector3, r = 0.03, seg = 5) => {
  const d = c.clone().sub(a), L = d.length(), geo = new THREE.CylinderGeometry(r, r, L, seg);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); b.add(geo, m);
};
const hash = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const rep = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export type Refs = { nightGlows: THREE.Mesh[]; water: THREE.MeshLambertMaterial[]; waterTex: THREE.Texture[]; dayWin: THREE.MeshBasicMaterial[]; bridge: THREE.Object3D[]; cellDoor: THREE.Object3D[] };

// ---------------- painted textures ----------------
export const signTex = (key: string, lines: [string, number, string][], bg: string, w = 1024, h = 256, border = "", font = "serif") => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = Math.max(8, h * 0.05); g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
  g.textAlign = "center"; g.textBaseline = "middle";
  for (const [text, y, c] of lines) { const [txt, px] = text.split("|"); let s = +px; g.font = `bold ${s}px ${font}`; const tw = g.measureText(txt).width; if (tw > w * 0.86) { s = Math.floor((s * w * 0.86) / tw); g.font = `bold ${s}px ${font}`; } g.fillStyle = c; g.fillText(txt, w / 2, y * h); }
});
const plasterTex = (key: string, base: string) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.06)" : "rgba(110,80,50,.06)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 60, 10 + r() * 30, 0, 0, 7); g.fill(); }
});
/** Victorian wallpaper: a damask repeat over a base colour (0.8 m tile) */
const paperTex = (key: string, base: string, ink: string) => ctex("wp" + key, 256, 256, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.fillStyle = ink;
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    const cx = x * 128 + (y % 2) * 64 + 32, cy = y * 128 + 64;
    g.beginPath(); g.ellipse(cx, cy, 12, 26, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx, cy, 24, 9, 0, 0, 7); g.fill();
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(cx + d * 18, cy - 16, 5, 11, d * 0.6, 0, 7); g.fill(); }
  }
  for (let x = 0; x < 256; x += 128) { g.fillStyle = "rgba(0,0,0,.06)"; g.fillRect(x, 0, 3, 256); }
  for (let i = 0; i < 200; i++) { g.fillStyle = r() > 0.5 ? "rgba(0,0,0,0.04)" : "rgba(255,255,255,0.04)"; g.fillRect(r() * 256, r() * 256, 5, 5); }
});
/** an 1860s commercial front, w x h metres: ground-floor shop windows and a door, tall arched upper windows, a cornice */
const frontTex = (key: string, wm: number, hm: number, wall: string, trim: string, brick: boolean, awningY = 0) => {
  const PX = Math.min(64, 1536 / Math.max(wm, hm)), W = Math.round(wm * PX), H = Math.round(hm * PX), m = (v: number) => v * PX;
  return ctex("front" + key, W, H, (g, r) => {
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    if (brick) {
      const bw = m(0.25), bh = m(0.085);
      for (let y = 0, row = 0; y < H; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < W; x += bw) {
        const k = r(); g.fillStyle = k < 0.3 ? "rgba(90,30,20,.22)" : k < 0.6 ? "rgba(255,200,160,.12)" : "rgba(0,0,0,0.05)";
        g.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      }
      g.fillStyle = "rgba(240,220,200,.25)"; for (let y = 0; y < H; y += bh) g.fillRect(0, y, W, 1);
    } else {
      for (let y = 0; y < H; y += m(0.2)) { g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(0, y, W, 2); g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(0, y + 2, W, 2); } // clapboard
    }
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(60,40,30,${0.03 + 0.04 * r()})`; g.beginPath(); g.ellipse(r() * W, r() * H, m(0.5 + r()), m(0.3 + r() * 0.6), 0, 0, 7); g.fill(); }
    // cornice and the band over the shop front
    g.fillStyle = trim; g.fillRect(0, 0, W, m(0.55)); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, m(0.55), W, m(0.08));
    for (let x = m(0.3); x < W; x += m(0.6)) { g.fillStyle = trim; g.fillRect(x, m(0.6), m(0.18), m(0.22)); }
    const shopTop = H - m(3.6);
    g.fillStyle = trim; g.fillRect(0, shopTop - m(0.35), W, m(0.35)); g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(0, shopTop, W, m(0.05));
    // upper floors: tall windows with segmental arched heads
    const floors = Math.max(1, Math.floor((shopTop - m(1.2)) / m(3.2))), nWin = Math.max(2, Math.floor(wm / 1.9));
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < nWin; i++) {
      const cx = ((i + 0.5) * W) / nWin, y1 = shopTop - m(1.0 + fl * 3.2), wh = m(2.0), ww = m(0.8), y0 = y1 - wh;
      g.fillStyle = trim; g.fillRect(cx - ww / 2 - m(0.1), y0 - m(0.05), ww + m(0.2), wh + m(0.18));
      g.beginPath(); g.ellipse(cx, y0, ww / 2 + m(0.14), m(0.3), 0, Math.PI, 0); g.fill();
      const gl = g.createLinearGradient(0, y0, 0, y1); gl.addColorStop(0, "#5a6a8e"); gl.addColorStop(1, "#2c3450");
      g.fillStyle = gl; g.fillRect(cx - ww / 2, y0, ww, wh); g.beginPath(); g.ellipse(cx, y0, ww / 2, m(0.2), 0, Math.PI, 0); g.fill();
      if (r() < 0.4) { g.fillStyle = "#e8dcc0"; g.fillRect(cx - ww / 2, y0, ww, m(0.6 + r() * 0.6)); }
      g.fillStyle = trim; g.fillRect(cx - m(0.025), y0, m(0.05), wh); g.fillRect(cx - ww / 2, y0 + wh * 0.5, ww, m(0.05));
      g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(cx - ww / 2 + m(0.08), y0 + m(0.1), m(0.06), wh * 0.4);
      g.fillStyle = trim; g.fillRect(cx - ww / 2 - m(0.14), y1 + m(0.05), ww + m(0.28), m(0.1));
    }
    // ground floor: two big display windows either side of a recessed door
    const dw = m(1.2), dcx = W / 2;
    g.fillStyle = "#3a2a22"; g.fillRect(0, shopTop, W, H - shopTop);
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? m(0.25) : dcx + dw / 2 + m(0.2), x1 = side < 0 ? dcx - dw / 2 - m(0.2) : W - m(0.25), y0 = shopTop + m(0.3), y1 = H - m(0.7);
      if (x1 - x0 < m(0.6)) continue;
      const gl = g.createLinearGradient(0, y0, 0, y1); gl.addColorStop(0, "#6a7a9a"); gl.addColorStop(1, "#262a3a");
      g.fillStyle = gl; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let k = 0; k < 3; k++) { g.fillStyle = ["#c8a050", "#8a3a2a", "#e8e0d0", "#3a5a8a"][(k + side + 4) % 4]; g.fillRect(x0 + (x1 - x0) * (0.12 + 0.3 * k), y1 - m(0.5), (x1 - x0) * 0.2, m(0.45)); }
      g.fillStyle = "rgba(255,255,255,.28)"; g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.translate(x0 + (x1 - x0) * 0.3, y0); g.rotate(0.5); g.fillRect(0, -10, m(0.12), H); g.restore();
      g.strokeStyle = trim; g.lineWidth = m(0.08); g.strokeRect(x0, y0, x1 - x0, y1 - y0);
      g.fillStyle = trim; g.fillRect(x0, y1, x1 - x0, m(0.7));
    }
    g.fillStyle = "#5a3424"; g.fillRect(dcx - dw / 2, shopTop + m(0.5), dw, H - shopTop - m(0.5));
    g.fillStyle = "#3a5068"; g.fillRect(dcx - dw / 2 + m(0.15), shopTop + m(0.65), dw - m(0.3), m(1.0));
    g.fillStyle = "#d8b04a"; g.beginPath(); g.arc(dcx + dw / 2 - m(0.15), H - m(1.1), m(0.04), 0, 7); g.fill();
    void awningY;
  });
};

// ---------------- the ships (hull + square rig; bow +z, waterline y 0) ----------------
const hullTex = (key: string, top: string, wale: string, wood: string, bottom: string) => ctex("hull" + key, 256, 512, (g, r) => {
  for (let y = 0; y < 512; y++) { const dt = Math.abs(y / 512 - 0.5) * 2; g.fillStyle = dt > 0.9 ? top : dt > 0.84 ? wale : dt > 0.78 ? top : dt > 0.72 ? wale : dt > 0.46 ? wood : bottom; g.fillRect(0, y, 256, 1); }
  g.globalAlpha = 0.25; g.fillStyle = "#1a1210";
  for (let y = 0; y < 512; y += 11) { const dt = Math.abs(y / 512 - 0.5) * 2; if (dt > 0.46 && dt < 0.72) g.fillRect(0, y, 256, 2); }
  for (let i = 0; i < 70; i++) { const y = r() * 512, dt = Math.abs(y / 512 - 0.5) * 2; if (dt > 0.46 && dt < 0.72) g.fillRect(r() * 256, y, 2, 10); }
  g.globalAlpha = 1;
});
const sternTex = (key: string, base: string, gold: string) => ctex("stern" + key, 512, 512, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512); g.fillStyle = gold; g.fillRect(0, 60, 512, 22); g.fillRect(0, 300, 512, 18);
  for (let k = 0; k < 4; k++) { const x = 70 + k * 100; g.fillStyle = gold; g.fillRect(x - 8, 110, 76, 150); g.fillStyle = "#bfe0f0"; g.fillRect(x, 120, 60, 130); g.fillStyle = gold; g.fillRect(x + 27, 120, 6, 130); }
});
type HullOpts = { L: number; B: number; deck: number; keel: number; top: string; wale: string; wood: string; bottom: string };
const hull = (b: Batch, o: HullOpts) => {
  const { L, B, deck, keel } = o, NL = 28, NJ = 18, n = 2.6;
  const wOf = (s: number) => (s > 0.62 ? (B / 2) * Math.sqrt(Math.max(0, 1 - ((s - 0.62) / 0.38) ** 2)) : (B / 2) * (1 - 0.3 * ((0.62 - s) / 0.62) ** 2));
  const topOf = (s: number) => deck + 0.7 + 0.8 * (Math.abs(s - 0.5) * 2) ** 2.5;
  const botOf = (s: number) => keel * (s > 0.85 ? 1 - 0.75 * ((s - 0.85) / 0.15) ** 2 : s < 0.08 ? 1 - 0.35 * ((0.08 - s) / 0.08) ** 2 : 1);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const sec = (s: number, j: number): [number, number] => {
    const ph = (Math.PI * j) / NJ, c = Math.cos(ph), sn = Math.sin(ph), w = wOf(s), tp = topOf(s), bt = botOf(s);
    return [w * Math.sign(c) * Math.abs(c) ** (2 / n), tp - (tp - bt) * Math.abs(sn) ** (2 / n)];
  };
  for (let i = 0; i <= NL; i++) { const s = i / NL, z = -L / 2 + s * L; for (let j = 0; j <= NJ; j++) { const [x, y] = sec(s, j); pos.push(x, y, z); uv.push(z / 3, j / NJ); } }
  for (let i = 0; i < NL; i++) for (let j = 0; j < NJ; j++) { const a = i * (NJ + 1) + j, c = a + NJ + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  b.add(geo, lam(`hullM${o.top}${o.wood}`, () => ({ map: hullTex(o.top + o.wood, o.top, o.wale, o.wood, o.bottom), side: THREE.DoubleSide })));
  const tp: number[] = [], tu: number[] = [], cy = (topOf(0) + botOf(0)) / 2;
  for (let j = 0; j < NJ; j++) { const [x0, y0] = sec(0, j), [x1, y1] = sec(0, j + 1); tp.push(0, cy, -L / 2, x0, y0, -L / 2, x1, y1, -L / 2); tu.push(0.5, 0.5, 0.5 + x0 / B, (y0 - botOf(0)) / (topOf(0) - botOf(0)), 0.5 + x1 / B, (y1 - botOf(0)) / (topOf(0) - botOf(0))); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute("uv", new THREE.Float32BufferAttribute(tu, 2)); tg.computeVertexNormals();
  b.add(tg, lam("stern" + o.top, () => ({ map: sternTex(o.top, o.top, "#d8a040"), side: THREE.DoubleSide })));
  const dp: number[] = [], du: number[] = [];
  for (let i = 0; i < NL; i++) { const s0 = i / NL, s1 = (i + 1) / NL, z0 = -L / 2 + s0 * L, z1 = -L / 2 + s1 * L, w0 = wOf(s0) * 0.98, w1 = wOf(s1) * 0.98;
    dp.push(-w0, deck, z0, w0, deck, z0, w1, deck, z1, -w0, deck, z0, w1, deck, z1, -w1, deck, z1); du.push(-w0 / 2, z0 / 2, w0 / 2, z0 / 2, w1 / 2, z1 / 2, -w0 / 2, z0 / 2, w1 / 2, z1 / 2, -w1 / 2, z1 / 2); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute("uv", new THREE.Float32BufferAttribute(du, 2)); dg.computeVertexNormals();
  b.add(dg, lam("deckPl", () => ({ map: rep(planksHD()), side: THREE.DoubleSide })));
  for (const sd of [-1, 1]) for (let i = 0; i < NL; i++) { const s0 = i / NL, s1 = (i + 1) / NL;
    line(b, col("#5a3a22"), V(sd * wOf(s0), topOf(s0), -L / 2 + s0 * L), V(sd * wOf(s1), topOf(s1), -L / 2 + s1 * L), 0.09); }
  return { wOf, topOf };
};
const sailGeo = (w0: number, w1: number, hgt: number, bulge: number) => {
  const g = new THREE.PlaneGeometry(1, hgt, 8, 5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), v = y / hgt + 0.5, w = w1 + (w0 - w1) * v;
    p.setX(i, x * w); p.setZ(i, bulge * Math.sin(Math.PI * (x + 0.5)) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1))); }
  g.computeVertexNormals(); return g;
};
/** a square-rigged mast at local z with three yards; furl 1 = sails furled on the yards (in port) */
const mast = (b: Batch, z: number, deck: number, hgt: number, span: number, wOf: (s: number) => number, L: number, sail: THREE.Material, furl: number) => {
  const dark = col("#2a2420");
  b.add(new THREE.CylinderGeometry(0.2, 0.32, hgt, 8).translate(0, deck + hgt / 2, z), col("#6a4428"));
  const ys = [deck + hgt * 0.36, deck + hgt * 0.62, deck + hgt * 0.84], ws = [span, span * 0.8, span * 0.58];
  ys.forEach((y, k) => {
    b.add(new THREE.CylinderGeometry(0.11, 0.11, ws[k] + 0.8, 6).rotateZ(Math.PI / 2).translate(0, y, z + 0.28), col("#5a3a22"));
    const top = y, bot = (k === 0 ? deck + 3.0 : ys[k - 1]) + 0.15, sh = (top - bot) * (1 - 0.85 * furl);
    if (sh > 0.6) b.add(sailGeo(ws[k], k === 0 ? ws[k] * 1.04 : ws[k - 1] * 0.96, sh, 0.9 * (1 - furl)).translate(0, top - sh / 2, z + 0.5), sail);
    else b.add(new THREE.CylinderGeometry(0.26, 0.26, ws[k], 6).rotateZ(Math.PI / 2).translate(0, y - 0.28, z + 0.42), sail);
  });
  b.add(new THREE.SphereGeometry(0.22, 8, 6).translate(0, deck + hgt + 0.15, z), col("#c8a040"));
  const s = (z + L / 2) / L, w = wOf(Math.min(0.98, Math.max(0.02, s))) * 0.95;
  for (const sd of [-1, 1]) for (const dz of [-1.4, -0.2, 1.0]) line(b, dark, V(0, deck + hgt * 0.8, z), V(sd * w, deck + 0.8, z + dz), 0.035);
  for (const sd of [-1, 1]) line(b, dark, V(sd * ws[0] / 2, ys[0], z + 0.28), V(sd * ws[1] / 2, ys[1], z + 0.28), 0.025);
};
/** a three-masted merchant ship, L m long; furl 1 = moored */
const sailingShip = (b: Batch, L: number, paint: string, furl: number, flagCol: string, parent: THREE.Object3D) => {
  const deck = 0.06 * L, B = 0.2 * L, sail = dbl("#f4ecd8");
  const { wOf } = hull(b, { L, B, deck, keel: -0.05 * L, top: paint, wale: "#e8e0d0", wood: "#2a2224", bottom: "#8a5a3a" });
  const H = 0.72 * L, sp = 0.34 * L;
  mast(b, 0.26 * L, deck, H * 0.92, sp * 0.92, wOf, L, sail, furl); mast(b, 0.0, deck, H, sp, wOf, L, sail, furl); mast(b, -0.25 * L, deck, H * 0.8, sp * 0.78, wOf, L, sail, furl);
  const dark = col("#2a2420"), bs = V(0, deck + 0.12 * L, L / 2 + 0.2 * L);
  line(b, col("#6a4428"), V(0, deck + 1.0, L / 2 - 0.5), bs, 0.2);
  line(b, dark, bs, V(0, deck + H * 0.86, 0.26 * L), 0.04); line(b, dark, V(0, deck + H * 0.9, 0.26 * L), V(0, deck + H * 0.97, 0), 0.04); line(b, dark, V(0, deck + H * 0.95, 0), V(0, deck + H * 0.78, -0.25 * L), 0.04);
  if (furl < 0.5) for (const k of [0, 1]) b.add(new THREE.BufferGeometry().setFromPoints([V(0, deck + 0.1 * L + k * 0.04 * L, L / 2 + (0.18 - 0.05 * k) * L), V(0, deck + H * (0.6 + 0.12 * k), 0.27 * L), V(0, deck + 1.6, L / 2 - 1.2)]).setIndex([0, 1, 2]), sail);
  // deckhouse, hatches, a ship's boat, the wheel
  bx(b, col("#e8e0d0"), -0.08 * L, deck, -0.12 * L, 0.08 * L, deck + 2.2, -0.04 * L); bx(b, col("#5a3a22"), -0.09 * L, deck + 2.2, -0.13 * L, 0.09 * L, deck + 2.35, -0.03 * L);
  for (const z of [0.12 * L, -0.33 * L]) { bx(b, col("#5a3a22"), -0.05 * L, deck, z - 1.2, 0.05 * L, deck + 0.5, z + 1.2); }
  b.add(new THREE.CylinderGeometry(0.6, 0.6, 3.4, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0.06 * L, deck + 1.1, 0.16 * L), col("#e8e0d0"));
  // a long pennant at the mainmast head
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.7).translate(2.25, 0, 0), new THREE.MeshLambertMaterial({ color: flagCol, side: THREE.DoubleSide }));
  fm.position.set(0, deck + H + 0.3, 0); fm.rotation.y = Math.PI / 2; parent.add(fm);
};

// ---------------- vehicles (origin on the ground, facing +z) ----------------
export type Kind = "horsecar" | "hearse" | "ship" | "shipSail" | "boat";
export const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), lights: THREE.Mesh[] = [];
  if (kind === "horsecar") {
    // an 1860s horse-drawn streetcar on rails: a yellow box, a clerestory roof, end platforms; the horse is a card
    const body = col(paint || "#d8a840"), trim = col("#3a5a3a"), glass = col("#2a3040"), wheel = col("#2a2a30");
    bx(b, body, -0.95, 0.75, -2.1, 0.95, 2.55, 2.1); bx(b, trim, -1.05, 2.55, -2.6, 1.05, 2.72, 2.6); bx(b, trim, -0.55, 2.72, -2.0, 0.55, 3.0, 2.0); bx(b, col("#c8b890"), -0.6, 3.0, -2.05, 0.6, 3.06, 2.05);
    for (let i = 0; i < 6; i++) for (const x of [-0.97, 0.97]) bx(b, glass, x - 0.02, 1.55, -1.75 + i * 0.6, x + 0.02, 2.3, -1.35 + i * 0.6);
    for (const x of [-0.97, 0.97]) bx(b, col("#8a2a2a"), x - 0.025, 0.85, -2.05, x + 0.025, 1.4, 2.05);
    for (const z of [-2.6, 2.6]) { bx(b, trim, -0.95, 0.6, z - 0.45 * Math.sign(z) - 0.0, 0.95, 0.75, z); for (const x of [-0.8, 0.8]) line(b, trim, V(x, 0.75, z * 0.98), V(x, 2.55, z * 0.98), 0.04); }
    for (const z of [-1.3, 1.3]) for (const x of [-0.72, 0.72]) b.add(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 16).rotateZ(Math.PI / 2).translate(x, 0.38, z), wheel);
    line(b, col("#5a3a22"), V(0, 0.8, 2.6), V(0, 0.9, 4.2), 0.05);
  } else if (kind === "hearse") {
    // a black glass-sided hearse carriage with silver lamps and black plumes; the horses are cards
    const blk = col("#16141a"), sil = col("#c8c8d0"), glass = col("#3a4458");
    bx(b, blk, -0.85, 0.9, -1.8, 0.85, 2.6, 1.6); bx(b, blk, -0.95, 2.6, -1.95, 0.95, 2.78, 1.75);
    for (const x of [-0.86, 0.86]) for (let i = 0; i < 2; i++) bx(b, glass, x - 0.02, 1.15, -1.55 + i * 1.6, x + 0.02, 2.4, -0.15 + i * 1.6);
    bx(b, col("#5a3a2a"), -0.55, 1.0, -1.6, 0.55, 1.45, 1.4); // the coffin inside
    for (const x of [-0.7, 0.7]) for (const z of [-1.7, 1.55]) { b.add(new THREE.CylinderGeometry(0.05, 0.16, 0.6, 8).translate(x, 3.05, z), blk); b.add(new THREE.SphereGeometry(0.2, 8, 6).scale(1, 1.4, 1).translate(x, 3.45, z), blk); }
    bx(b, blk, -0.8, 1.5, 1.6, 0.8, 1.9, 2.4); // the driver's box
    for (const z of [-1.1, 1.2]) for (const x of [-0.78, 0.78]) { b.add(new THREE.CylinderGeometry(z < 0 ? 0.6 : 0.48, z < 0 ? 0.6 : 0.48, 0.07, 18).rotateZ(Math.PI / 2).translate(x, z < 0 ? 0.6 : 0.48, z), blk); b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 10).rotateZ(Math.PI / 2).translate(x * 1.02, z < 0 ? 0.6 : 0.48, z), sil); }
    for (const x of [-0.9, 0.9]) bx(b, sil, x - 0.08, 2.0, 2.2, x + 0.08, 2.3, 2.35);
    line(b, col("#2a2420"), V(0, 0.95, 2.4), V(0, 1.0, 4.4), 0.05);
  } else if (kind === "ship" || kind === "shipSail") {
    sailingShip(b, 40, paint || "#1e1e24", kind === "ship" ? 1 : 0, "#c8282a", g);
  } else {
    // a rowing boat
    const { wOf } = hull(b, { L: 5, B: 1.6, deck: 0.35, keel: -0.3, top: paint || "#e8e0d0", wale: "#3a5a8a", wood: "#e8e0d0", bottom: "#5a3a2a" }); void wOf;
  }
  b.build(g);
  return { g, lights };
};

// ---------------- the street ----------------
const STORE = [
  ["DRY GOODS", "#f4e8c8", "#2a3a5a"], ["HARDWARE", "#f4e8c8", "#5a2a22"], ["SALOON", "#1e2a1e", "#e8c860"], ["BOOTS & SHOES", "#f0e6d0", "#3a2a22"],
  ["BANK", "#2a2a3a", "#e8d8a0"], ["HOTEL", "#5a1e1e", "#f4e8c8"], ["OYSTERS", "#e8f0f0", "#1e3a5a"], ["PHOTOGRAPHS", "#2a1e2a", "#f4e8c8"],
  ["TOBACCO", "#3a2a1e", "#e8c860"], ["GROCERIES", "#f4e8c8", "#2a4a2a"], ["HATS", "#e8dcc4", "#5a2a3a"], ["STATIONERY", "#1e2a3a", "#f4e8c8"],
] as const;
const WALLS = [["#b85a3a", "#e8dcc4", 1], ["#d8c8a8", "#6a4a3a", 0], ["#a8b8a0", "#f0e8d8", 0], ["#c8664a", "#ece0c8", 1], ["#e0d0b0", "#5a6a7a", 0], ["#9a4a32", "#e0d4bc", 1], ["#b8c4cc", "#f4ece0", 0]] as const;
const lampPost = (b: Batch, parent: THREE.Object3D, refs: Refs, x: number, z: number, y = SW) => {
  line(b, col("#2a2e34"), V(x, y, z), V(x, y + 3.3, z), 0.06, 8);
  b.add(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 8).translate(x, y + 0.25, z), col("#2a2e34"));
  bx(b, col("#2a2e34"), x - 0.22, y + 3.3, z - 0.22, x + 0.22, y + 3.36, z + 0.22);
  b.add(new THREE.ConeGeometry(0.3, 0.22, 4).rotateY(Math.PI / 4).translate(x, y + 3.95, z), col("#2a2e34"));
  for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]] as const) line(b, col("#2a2e34"), V(x + dx, y + 3.36, z + dz), V(x + dx * 1.25, y + 3.84, z + dz * 1.25), 0.015, 4);
  const gm = lam("lampGlass", () => ({ color: "#f8ecc8" }));
  b.add(new THREE.CylinderGeometry(0.2, 0.16, 0.46, 4, 1, true).rotateY(Math.PI / 4).translate(x, y + 3.6, z), gm);
  refs.nightGlows.push(glow(parent, x, y + 3.6, z, 0.13, [9, 6.2, 2.6]));
};
/** one building on a street: frontage along local x 0..w (front at local z 0 facing +z), depth d into -z */
const building = (b: Batch, parent: THREE.Object3D, k: number, w: number, H: number, d: number, m4: THREE.Matrix4, sign: boolean, awning: boolean) => {
  const [wall, trim, brick] = WALLS[k % WALLS.length];
  const fm = lam(`fr${k}`, () => ({ map: frontTex(`k${k}`, w, H, wall, trim, !!brick) }));
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => b.add(geo, m, m4);
  add(quad(V(0, 0, 0), V(w, 0, 0), V(w, H, 0), V(0, H, 0)), fm);
  const side = col(brick ? "#8a4a34" : "#a89a84");
  add(boxGeo(V(0.02, 0, -d), V(w - 0.02, H - 0.4, -0.15)), side);
  add(boxGeo(V(0.015, H - 0.05, -0.5), V(w - 0.015, H + 0.6, 0.18 + 0.07 * (k % 3)), 0, true), col(trim)); // the cornice / false front cap
  add(boxGeo(V(0.1, H - 0.6, -d + 0.2), V(w - 0.1, H - 0.22, -0.4)), col("#5a5a62")); // the flat roof
  if (k % 3 === 0) add(boxGeo(V(w * 0.7, H - 0.4, -d * 0.6), V(w * 0.7 + 0.9, H + 1.6, -d * 0.6 + 0.6)), side); // a chimney
  if (awning) {
    // a wooden awning over the sidewalk on posts at the curb
    add(boxGeo(V(0, 3.3, 0), V(w, 3.45, 2.3), 0, true), col("#6a4a32"));
    add(boxGeo(V(0, 3.45, 0), V(w, 3.55, 0.25), 0, true), col(trim));
    for (const x of [0.15, w - 0.15]) add(boxGeo(V(x - 0.07, SW, 2.15), V(x + 0.07, 3.3, 2.29)), col("#5a3a22"));
  }
  if (sign && STORE[k % STORE.length][0] !== "PHOTOGRAPHS") { // that front stands right behind the hook: its sign was always cropped
    const [txt, bg, fg] = STORE[k % STORE.length], sw2 = Math.min(w - 0.8, 4.6);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(sw2, 0.85), lam("sign" + txt, () => ({ map: signTex("st" + txt, [[`${txt}|150`, 0.54, fg]], bg, 1024, 190, fg) })));
    sm.position.set(w / 2, 4.05, 0.12); sm.applyMatrix4(m4); sm.receiveShadow = true; parent.add(sm);
  }
};
/** a row of buildings along a frontage line; m4 maps local (along, up, out) to world */
const row = (b: Batch, parent: THREE.Object3D, k0: number, len: number, m4: THREE.Matrix4, awn: (u: number) => boolean, skip?: (u0: number, u1: number) => boolean) => {
  let u = 0, k = k0;
  while (u < len - 3) {
    const w = Math.min(len - u, 6 + (hash(k, 1) * 3.5)), H = 8.4 + Math.floor(hash(k, 2) * 3) * 3.0 + (hash(k, 3) > 0.7 ? 1.2 : 0), d = 14;
    if (!skip || !skip(u, u + w)) {
      const m = m4.clone().multiply(new THREE.Matrix4().makeTranslation(u, 0, 0));
      building(b, parent, k, w - 0.05, H, d, m, hash(k, 4) > 0.25, awn(u + w / 2));
    }
    u += w; k++;
  }
  return k;
};
/** frontage matrix: along the street from (x, z) in direction (dx, dz); the front faces out toward the street */
const front = (x: number, z: number, dx: number, dz: number) => {
  const m = new THREE.Matrix4();
  // local x -> (dx, dz), local z -> outward normal = (dz, -dx) rotated so that +z faces the street
  m.makeBasis(V(dx, 0, dz), V(0, 1, 0), V(-dz, 0, dx)).setPosition(x, 0, z);
  return m;
};

export function buildCity(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  const cob = cobbleHD(); cob.wrapS = cob.wrapT = THREE.RepeatWrapping;
  b.add(quad(V(-260, 0, 260), V(260, 0, 260), V(260, 0, -260), V(-260, 0, -260), 160, 160), lam("cobM", () => ({ map: cob })));
  const plank = lam("walkM", () => ({ map: rep(planksHD()) })), curb = col("#8a8278");
  // plank sidewalks (top at SW) with stone curbs, an L in each block corner (Montgomery along z, California along x)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const zA = sz * 6, zB = sz * 170, xA = sx * 6, xB = sx * 120;
    bx(b, plank, Math.min(sx * 6.2, sx * 8.5), -0.3, Math.min(zA, zB), Math.max(sx * 6.2, sx * 8.5), SW, Math.max(zA, zB), 2);
    bx(b, curb, Math.min(sx * 6.0, sx * 6.2), -0.3, Math.min(zA, zB), Math.max(sx * 6.0, sx * 6.2), SW + 0.06, Math.max(zA, zB));
    bx(b, plank, Math.min(sx * 8.5, xB), -0.3, Math.min(sz * 6.2, sz * 8.5), Math.max(sx * 8.5, xB), SW, Math.max(sz * 6.2, sz * 8.5), 2);
    bx(b, curb, Math.min(sx * 8.5, xB), -0.3, Math.min(sz * 6.0, sz * 6.2), Math.max(sx * 8.5, xB), SW + 0.06, Math.max(sz * 6.0, sz * 6.2));
  }
  // horsecar rails down the middle (iron, 4 cm proud of the cobbles)
  for (const cx of [-1.6, 1.6]) for (const dx of [-0.72, 0.72]) bx(b, col("#4a4a50"), cx + dx - 0.04, -0.1, -90, cx + dx + 0.04, 0.075, 140);
  // the street fronts. Montgomery: west side faces +x, east side faces -x; California: north side faces -z, south faces +z
  let k = 0;
  k = row(b, g, k, 160, front(-8.5, 170, 0, -1), () => false);                         // west, north block (front faces +x)
  k = row(b, g, k, 160, front(-8.5, -8.5, 0, -1), () => false);                        // west, south block
  k = row(b, g, k, 160, front(8.5, 8.5, 0, 1), (u) => u > 30 && u < 140);              // east, north block: awnings
  k = row(b, g, k, 136, front(8.5, -170, 0, 1), (u) => u < 100);                       // east, south block (the church at the corner)
  k = row(b, g, k, 100, front(-22.5, 8.5, -1, 0), () => false);                         // California north side (faces -z), west
  k = row(b, g, k, 100, front(122.5, 8.5, -1, 0), () => false);                         // California north side, east
  k = row(b, g, k, 100, front(-122.5, -8.5, 1, 0), () => false);                        // California south side (faces +z), west
  k = row(b, g, k, 100, front(22.5, -8.5, 1, 0), () => false);                          // California south side, east of the church
  // back lots: rooftops behind the fronts so no gap shows from above
  for (const [x0, x1] of [[-120, -22.5], [22.5, 120]] as const) for (const [z0, z1] of [[22.5, 170], [-170, -22.5]] as const) {
    for (let x = x0; x < x1 - 4; x += 16) for (let z = z0; z < z1 - 4; z += 16) { const hgt = 7 + 5 * hash(x * 3 + z, 7); bx(b, col(["#9a6a52", "#a89a84", "#8a5a44", "#b8a88a"][Math.abs(Math.round(x + z)) % 4]), x + 1, 0, z + 1, x + 14, hgt, z + 14); bx(b, col("#5a5a62"), x + 0.8, hgt - 0.15, z + 0.8, x + 14.2, hgt + 0.3, z + 14.2); }
  }
  // Old St. Mary's on the SE corner: a brick nave along z with a gable roof, a square tower with a clock at the corner
  {
    const brickM = lam("stmBrick", () => ({ map: rep(brick()), color: "#c8a090" }));
    const x0 = 9.5, x1 = 22, z0 = -32, z1 = -9.5, H = 13;
    bx(b, brickM, x0 + 1.5, 0, z0, x1, H, z1 - 6, 3);
    b.add(new THREE.CylinderGeometry(0.01, 9.2, 5.5, 4, 1).rotateY(Math.PI / 4).scale(0.73, 1, 1.75).translate((x0 + 1.5 + x1) / 2, H + 2.75, (z0 + z1 - 6) / 2), col("#4a4248"));
    const tx0 = x0, tx1 = x0 + 7, tz0 = z1 - 7, tz1 = z1;
    bx(b, brickM, tx0, 0, tz0, tx1, 30, tz1, 3); bx(b, col("#d8c8a8"), tx0 - 0.3, 30, tz0 - 0.3, tx1 + 0.3, 31, tz1 + 0.3);
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) b.add(new THREE.ConeGeometry(0.5, 2.4, 4).rotateY(Math.PI / 4).translate(tx0 + 0.6 + dx * 5.8, 32.2, tz0 + 0.6 + dz * 5.8), col("#d8c8a8"));
    bx(b, col("#d8c8a8"), tx0 + 1.6, 0, tz1, tx1 - 1.6, 5.8, tz1 + 0.15); bx(b, col("#3a2a22"), tx0 + 2.4, 0, tz1 + 0.15, tx1 - 2.4, 4.6, tz1 + 0.25);
    // the clock faces (west and north) and lancet windows
    for (const [px, pz, ry] of [[tx0 - 0.12, (tz0 + tz1) / 2, -Math.PI / 2], [(tx0 + tx1) / 2, tz1 + 0.12, 0]] as const) {
      const cm = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), lam("clockF", () => ({ map: ctex("clockT", 256, 256, (gg) => { gg.fillStyle = "#f4ecd8"; gg.beginPath(); gg.arc(128, 128, 124, 0, 7); gg.fill(); gg.strokeStyle = "#2a2420"; gg.lineWidth = 10; gg.stroke(); gg.fillStyle = "#2a2420"; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; gg.fillRect(128 + 100 * Math.cos(a) - 5, 128 + 100 * Math.sin(a) - 5, 10, 10); } gg.lineWidth = 9; gg.lineCap = "round"; gg.beginPath(); gg.moveTo(128, 128); gg.lineTo(128, 54); gg.moveTo(128, 128); gg.lineTo(180, 150); gg.stroke(); }) })));
      cm.position.set(px, 23, pz); cm.rotation.y = ry; g.add(cm);
    }
    for (let i = 0; i < 3; i++) { const z = z0 + 3 + i * 4.5; bx(b, col("#2a3040"), x0 + 1.38, 3, z, x0 + 1.52, 9, z + 1.4); }
  }
  // gas lamps along both curbs (gaps where a camera works close to the west walk)
  for (const z of [-60, -34, 22, 47, 60.8, 75, 96, 120]) lampPost(b, g, refs, -6.3, z);
  for (const z of [-48, -22, 14, 30, 44, 58, 72, 90, 110]) lampPost(b, g, refs, 6.3, z);
  for (const x of [-40, -20, 30, 50]) { lampPost(b, g, refs, x, -6.3); lampPost(b, g, refs, x + 8, 6.3); }
  // hitching posts, crates, barrels, a water trough and a few street details along the east walk
  for (const [x, z] of [[7.4, 26], [7.6, 52], [7.5, 66], [-7.8, 70]] as const) { b.add(new THREE.CylinderGeometry(0.3, 0.26, 0.8, 12).translate(x, SW + 0.4, z), col("#7a5232")); b.add(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 12).translate(x, SW + 0.62, z), col("#3a3a40")); }
  for (const [x, z] of [[7.8, 34], [7.9, 35.2], [7.7, 80]] as const) bx(b, col("#a8864a"), x - 0.4, SW, z - 0.4, x + 0.4, SW + 0.7, z + 0.4);
  bx(b, col("#6a4a32"), 6.4, 0, 19, 6.9, 0.6, 21.5);
  for (const z of [16, 36, 64]) { line(b, col("#3a3a40"), V(6.45, SW, z), V(6.45, SW + 1.1, z), 0.05); b.add(new THREE.SphereGeometry(0.08, 8, 6).translate(6.45, SW + 1.12, z), col("#3a3a40")); }
  // telegraph poles with wires along the west side (above the awnings, life against the sky)
  for (let z = -100; z < 170; z += 36) { line(b, col("#6a5038"), V(-6.0, 0, z), V(-6.0, 11, z), 0.13); bx(b, col("#6a5038"), -7.2, 10.3, z - 0.07, -4.8, 10.45, z + 0.07); }
  for (const x of [-7.0, -5.0]) for (let z = -100; z < 134; z += 36) line(b, col("#2a2420"), V(x, 10.5, z), V(x, 10.5, z + 36), 0.012, 3);
  // the city's hills in the distance (Telegraph and Russian Hill to the north, Nob Hill to the west), with houses
  for (const [x, z, r, k2] of [[-120, 340, 120, 0.4], [160, 380, 100, 0.45], [-320, 60, 130, 0.35], [300, -260, 140, 0.3], [-260, -320, 120, 0.32]] as const) {
    b.add(new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, k2, 1).translate(x, -2, z), col("#8aa060"));
    for (let i = 0; i < 26; i++) { const a = hash(i, x) * Math.PI * 2, rr = r * (0.15 + 0.7 * hash(i, z)), hx = x + Math.cos(a) * rr, hz = z + Math.sin(a) * rr, hy = -2 + r * k2 * Math.sqrt(Math.max(0, 1 - (rr / r) ** 2));
      if (Math.abs(hx) < 130 && Math.abs(hz) < 180) continue;
      bx(b, col(["#e8dcc4", "#d8c8a8", "#c8664a", "#f0e8d8"][i % 4]), hx - 3, hy - 3, hz - 3, hx + 3, hy + 4, hz + 3); }
  }
  b.build(g);
}

// ---------------- the bay ----------------
export function buildBay(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  const grassM = lam("grassM", () => ({ map: rep(grassHD()) })), dirt = lam("dirtM", () => ({ map: rep(cobbleHD()), color: "#d8c8a8" }));
  // land south of the shore (z < 0), the waterfront street along the shore, the sea wall
  b.add(quad(V(-900, 0, -2), V(900, 0, -2), V(900, 0, -900), V(-900, 0, -900), 300, 300), grassM);
  bx(b, dirt, -900, -0.3, -24, 900, 0.06, -2, 6);
  bx(b, lam("wallM", () => ({ map: rep(stoneHD("seawall", ["#9a968c", "#8e8a80", "#a6a298", "#86827a"], "#6a665e")) })), -900, WY - 3, -2, 900, 0.06, 0, 3);
  // the water
  { const t = rep(water()); t.repeat.set(300, 300); refs.waterTex.push(t); const wm = lam("bayM", () => ({ map: t, color: "#ffffff" })); refs.water.push(wm as THREE.MeshLambertMaterial);
    b.add(quad(V(-2200, WY, 2600), V(2200, WY, 2600), V(2200, WY, 0), V(-2200, WY, 0), 1, 1), wm); }
  // the wharf: planks on piles, x -4..4 out to z 70, with bollards, sacks, barrels, crates
  const { x0, x1, z1, y } = WHARF, plank = lam("wharfPl", () => ({ map: rep(planksHD()) }));
  bx(b, plank, x0, y - 0.3, -2, x1, y, z1, 3);
  for (let z = 1; z < z1; z += 3.2) for (const x of [x0 + 0.2, 0, x1 - 0.2]) b.add(new THREE.CylinderGeometry(0.18, 0.2, y - WY + 2.5, 8).translate(x, (y + WY - 2.5) / 2 - 0.15, z), col("#5a4430"));
  for (const z of [12, 26, 40, 54, 66]) for (const x of [x0 + 0.3, x1 - 0.3]) { b.add(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 10).translate(x, y + 0.27, z), col("#2a2a30")); b.add(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10).translate(x, y + 0.56, z), col("#2a2a30")); }
  const sack = col("#d8c49a"), sack2 = col("#c8b088");
  const sacks = (cx: number, cz: number, nx: number, nz: number, layers: number) => { for (let l = 0; l < layers; l++) for (let i = 0; i < nx - l; i++) for (let j = 0; j < nz; j++) b.add(new THREE.CapsuleGeometry(0.24, 0.5, 4, 8).rotateZ(Math.PI / 2).scale(1, 0.75, 1).translate(cx + (i + l * 0.5) * 0.78, y + 0.2 + l * 0.34, cz + j * 0.55), (i + j + l) % 2 ? sack : sack2); };
  sacks(-3.4, 16, 4, 3, 3); sacks(-3.6, 36, 3, 2, 2); sacks(1.5, 4.5, 3, 2, 2);
  for (const [x, z] of [[2.9, 12.5], [3.1, 13.4], [-3.2, 44], [-3.0, 45], [2.8, 58]] as const) b.add(new THREE.CylinderGeometry(0.34, 0.3, 0.9, 12).translate(x, y + 0.45, z), col("#8a5a32"));
  for (const [x, z, s] of [[2.6, 20, 0.9], [2.9, 21.2, 0.7], [-3.0, 26.4, 1.0]] as const) bx(b, col("#a8864a"), x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2);
  // a hand cart and a cargo derrick (boom + tackle) at the rice ship's berth
  bx(b, col("#7a5232"), -1.8, y + 0.5, 22.4, -0.4, y + 0.62, 23.4); for (const z of [22.3, 23.5]) b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 14).rotateX(Math.PI / 2).translate(-1.1, y + 0.42, z), col("#5a3a22")); line(b, col("#5a3a22"), V(-0.4, y + 0.6, 22.9), V(0.9, y + 0.95, 22.9), 0.04);
  line(b, col("#6a4a32"), V(3.4, y, 34), V(3.4, y + 7.5, 34), 0.16); line(b, col("#6a4a32"), V(3.4, y + 1, 34), V(7.6, y + 6.8, 34), 0.11); line(b, col("#2a2420"), V(3.4, y + 7.5, 34), V(7.6, y + 6.8, 34), 0.03); line(b, col("#2a2420"), V(7.6, y + 6.8, 34), V(7.6, y + 3.2, 34), 0.02);
  // the warehouse on the shore: J. NORTON & CO. (front at z -2.2, facing the wharf)
  {
    const wx0 = -8, wx1 = 6, wz0 = -18, wz1 = -2.4, H = 7.2, wood = lam("whWood", () => ({ map: frontTex("wh", 14, H, "#a8784a", "#5a3a22", false) }));
    b.add(quad(V(wx0, 0, wz1), V(wx1, 0, wz1), V(wx1, H, wz1), V(wx0, H, wz1)), wood);
    bx(b, col("#8a6440"), wx0 + 0.02, 0, wz0, wx1 - 0.02, H - 0.05, wz1 - 0.02);
    b.add(new THREE.CylinderGeometry(0.01, 10.3, 3.6, 4, 1).rotateY(Math.PI / 4).scale(0.98, 1, 1.12).translate((wx0 + wx1) / 2, H + 1.8, (wz0 + wz1) / 2), col("#5a4a44"));
    b.add(tri(V(wx0, H, wz1), V(wx1, H, wz1), V((wx0 + wx1) / 2, H + 3.4, wz1)), col("#a8784a"));
    bx(b, col("#3a2418"), -2.4, 0, wz1, 1.0, 3.6, wz1 + 0.12); // the big cargo door
    bx(b, col("#5a3a22"), -2.6, 3.6, wz1, 1.2, 3.8, wz1 + 0.16);
    line(b, col("#5a3a22"), V(-0.7, H + 2.6, wz1 + 0.3), V(-0.7, H + 2.6, wz1 + 2.2), 0.1); // hoist beam
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.15), lam("nortonSign", () => ({ map: signTex("nortonT", [["J. NORTON & CO.|132", 0.38, "#2a1e14"], ["MERCHANTS|78", 0.78, "#7a2a1a"]], "#f0e2bc", 1024, 268, "#2a1e14") })));
    sm.position.set(-0.7, 5.2, wz1 + 0.12); g.add(sm);
  }
  // neighbouring warehouses and stores along the waterfront, a second wharf with a ship
  for (let i = 0; i < 12; i++) { const xx = (i < 6 ? -14 - i * 13 : 12 + (i - 6) * 13), hgt = 6 + 3 * hash(i, 5); if (Math.abs(xx) < 10) continue;
    bx(b, col(["#a8784a", "#c8b48a", "#9a5a3a", "#b8a888"][i % 4]), xx - 5.5, 0, -22, xx + 5.5, hgt, -4); b.add(new THREE.CylinderGeometry(0.01, 8.0, 2.6, 4, 1).rotateY(Math.PI / 4).scale(0.97, 1, 1.6).translate(xx, hgt + 1.3, -13), col("#5a4a44")); }
  bx(b, plank, -46, y - 0.3, -2, -40, y, 60, 3);
  for (let z = 1; z < 60; z += 3.2) for (const x of [-45.8, -40.2]) b.add(new THREE.CylinderGeometry(0.18, 0.2, y - WY + 2.5, 8).translate(x, (y + WY - 2.5) / 2 - 0.15, z), col("#5a4430"));
  // the hill to the west, over the bay (the bridge decree, the final image)
  b.add(new THREE.SphereGeometry(HILL.r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, HILL.k, 1).translate(HILL.x, -2, HILL.z), grassM);
  for (const [dx, dz, s] of [[-14, -8, 1.4], [-6, -18, 1.1], [8, -22, 1.2], [-20, 6, 1.3], [18, -12, 1.0]] as const) { const hx = HILL.x + dx, hz = HILL.z + dz, hy = -2 + HILL.r * HILL.k * Math.sqrt(Math.max(0, 1 - (Math.hypot(dx, dz) / HILL.r) ** 2));
    line(b, col("#6a4a30"), V(hx, hy - 0.2, hz), V(hx, hy + 2.6 * s, hz), 0.18 * s, 7); b.add(new THREE.IcosahedronGeometry(1.8 * s, 1).translate(hx, hy + 3.4 * s, hz), col("#4a7a3a")); b.add(new THREE.IcosahedronGeometry(1.2 * s, 1).translate(hx + 0.9 * s, hy + 2.8 * s, hz + 0.4 * s), col("#3f6a34")); }
  // a split-rail fence across the hilltop; its post at POST carries the hat in the final shot
  { const hy = (x: number, z: number) => -2 + HILL.r * HILL.k * Math.sqrt(Math.max(0, 1 - (Math.hypot(x - HILL.x, z - HILL.z) / HILL.r) ** 2));
    const pts = [-1, 0, 1, 2, 3].map((j) => V(POST[0] + 1.6 * j, 0, POST[2] - 1.1 * j)).map((v) => v.setY(hy(v.x, v.z)));
    for (const v of pts) { line(b, col("#6a4a30"), V(v.x, v.y - 0.3, v.z), V(v.x, v.y + 1.12, v.z), 0.075, 7); b.add(new THREE.CylinderGeometry(0.09, 0.075, 0.06, 8).translate(v.x, v.y + 1.13, v.z), col("#5a3a22")); }
    for (let j = 0; j < pts.length - 1; j++) for (const yy of [0.45, 0.88]) line(b, col("#7a5a3a"), V(pts[j].x, pts[j].y + yy, pts[j].z), V(pts[j + 1].x, pts[j + 1].y + yy, pts[j + 1].z), 0.045, 6); }
  // houses of the 1870s city on the slopes below the hill
  for (let i = 0; i < 70; i++) { const a = hash(i, 11) * 2.2 - 0.3, rr = 56 + 140 * hash(i, 12), hx = HILL.x + Math.cos(a) * rr * 1.2, hz = HILL.z + Math.sin(a) * rr * 0.5 - 20;
    if (hz > -26 || (Math.abs(hx) < 30 && hz > -40)) continue; const hh2 = 5 + 4 * hash(i, 13);
    bx(b, col(["#e8dcc4", "#d8c8a8", "#c8664a", "#f0e8d8", "#b8c4cc"][i % 5]), hx - 3, 0, hz - 4, hx + 3, hh2, hz + 4); b.add(new THREE.CylinderGeometry(0.01, 4.4, 2.0, 4, 1).rotateY(Math.PI / 4).scale(0.72, 1, 0.95).translate(hx, hh2 + 1.0, hz), col(["#5a4a44", "#7a3a2a", "#4a4a52"][i % 3])); }
  // Goat Island and the far shores of the bay (East Bay hills, Marin to the north)
  const isl = col("#6a8a4a");
  b.add(new THREE.SphereGeometry(80, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.34, 0.8).translate(GOAT[0], WY - 1, GOAT[2]), isl);
  for (let i = 0; i < 26; i++) { const a = hash(i, 21) * Math.PI * 2, rr = 50 * Math.sqrt(hash(i, 22)), tx = GOAT[0] + Math.cos(a) * rr, tz = GOAT[2] + Math.sin(a) * rr * 0.8, ty = WY - 1 + 27 * Math.sqrt(Math.max(0, 1 - (rr / 80) ** 2));
    b.add(new THREE.IcosahedronGeometry(3.6 + 2 * hash(i, 23), 1).translate(tx, ty + 2.2, tz), col(i % 2 ? "#3f6a34" : "#4a7a3a")); }
  for (let i = 0; i < 9; i++) { const a = 0.25 + i * 0.17, d = 1350 + 120 * (i % 3);
    b.add(new THREE.SphereGeometry(260 + 60 * (i % 3), 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.2 + 0.05 * (i % 2), 0.7).translate(HILL.x + Math.sin(a) * d, WY - 4, HILL.z + Math.cos(a) * d), col(["#8a9a6a", "#7a8a62", "#94a274"][i % 3])); }
  b.build(g);
  // ---- the 1936 Bay Bridge (shown only in the final shot): suspension spans from the city to Goat Island ----
  {
    const br = new THREE.Group(), bb = new Batch(), steel = col("#a8acb4"), dark = col("#7a7e88");
    const A = V(BR_A[0], 0, BR_A[2]), Bp = V(GOAT[0] - 30, 0, GOAT[2] - 40), dir = Bp.clone().sub(A), L = dir.length(); dir.normalize();
    const side = V(-dir.z, 0, dir.x), deckY = 44, P = (u: number, h2: number, s = 0) => A.clone().addScaledVector(dir, u * L).setY(h2).addScaledVector(side, s);
    const rise = (u: number) => (u < 0.12 ? deckY * (u / 0.12) : deckY);
    for (let i = 0; i < 40; i++) { const u0 = i / 40, u1 = (i + 1) / 40, a = P(u0, rise(u0)), c = P(u1, rise(u1));
      const geo = new THREE.BoxGeometry(14, 2.6, a.distanceTo(c) + 0.2); geo.lookAt(c.clone().sub(a)); geo.translate((a.x + c.x) / 2, (a.y + c.y) / 2 - 1.3, (a.z + c.z) / 2); bb.add(geo, dark); }
    const towers = [0.22, 0.44, 0.66, 0.88], anch = 0.55, tH = 118;
    for (const u of towers) for (const s of [-6, 6]) { const p0 = P(u, 0, s); bb.add(new THREE.BoxGeometry(3, tH, 3).translate(p0.x, tH / 2 + WY, p0.z), steel); }
    for (const u of towers) for (const hh3 of [deckY + 16, deckY + 46, tH - 6]) { const a = P(u, hh3, -6), c = P(u, hh3, 6); line(bb, steel, a, c, 1.0, 6); }
    { const p0 = P(anch, 0); bb.add(new THREE.BoxGeometry(26, deckY + 18, 26).translate(p0.x, (deckY + 18) / 2 + WY, p0.z), col("#c8c4bc")); }
    for (const s of [-6, 6]) for (const [ua, ub] of [[0.12, 0.22], [0.22, 0.44], [0.44, anch], [anch, 0.66], [0.66, 0.88], [0.88, 1.0]] as const) {
      const n = 14, pts: THREE.Vector3[] = [];
      for (let j = 0; j <= n; j++) { const v = j / n, u = ua + (ub - ua) * v, ya = ua === 0.12 || ua === anch ? deckY + 2 : tH, yb = ub === anch || ub === 1.0 ? deckY + 2 : tH;
        const sag = (ua === 0.22 || ua === 0.66) ? 62 * 4 * v * (1 - v) : 14 * 4 * v * (1 - v); pts.push(P(u, ya + (yb - ya) * v - sag, s)); }
      for (let j = 0; j < n; j++) line(bb, steel, pts[j], pts[j + 1], 0.7, 5);
    }
    bb.build(br);
    for (let i = 0; i < 24; i++) { const u = 0.13 + (0.86 * i) / 24; for (const s of [-7.5, 7.5]) { const p0 = P(u, deckY + 1.6, s); const l = glow(br, p0.x, p0.y, p0.z, 0.8, [9, 7, 3.2]); l.layers.set(NOINK); } }
    g.add(br); refs.bridge.push(br);
  }
}

// ---------------- the rooms ----------------
const room = (b: Batch, g: THREE.Group, refs: Refs, ox: number, wallTex: THREE.Material, wains: string, ceil: string, win: [number, number, number][]) => {
  const H = 3.4;
  bx(b, lam("roomFloor", () => ({ map: rep(planksHD()) })), ox - 4, -0.2, -4, ox + 4, 0, 4, 2);
  bx(b, wallTex, ox - 4.2, 0, -4, ox - 4, H, 4, 0.8); bx(b, wallTex, ox + 4, 0, -4, ox + 4.2, H, 4, 0.8); bx(b, wallTex, ox - 4, 0, 4, ox + 4, H, 4.2, 0.8); bx(b, wallTex, ox - 4, 0, -4.2, ox + 4, H, -4, 0.8);
  for (const [x0, z0, x1, z1] of [[-4, 3.88, 4, 4], [-4, -4, -3.88, 4], [3.88, -4, 4, 4], [-4, -4, 4, -3.88]] as const) { bx(b, col(wains), ox + x0, 0, z0, ox + x1, 1.0, z1); bx(b, col("#3a2418"), ox + x0 - 0.01, 1.0, z0 - 0.01, ox + x1 + 0.01, 1.07, z1 + 0.01); bx(b, col("#3a2418"), ox + x0, H - 0.18, z0, ox + x1, H, z1); }
  { const c = plane(g, 8, 8, col(ceil), ox, H, 0, 0, Math.PI / 2); c.castShadow = false; c.receiveShadow = false; }
  for (const [x, z, ry] of win) {
    const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.1, 2.5) }); refs.dayWin.push(wm);
    const w = plane(g, 1.3, 1.9, wm, ox + x, 1.9, z, ry); w.layers.set(NOINK);
    const fr = new THREE.Group(); fr.position.set(ox + x, 1.9, z); fr.rotation.y = ry; g.add(fr);
    for (const dx of [-0.68, 0, 0.68]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 0.06), col("#e8e0cc")); m.position.set(dx, 0, 0.02); fr.add(m); }
    for (const dy of [-1.0, 0, 1.0]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.06), col("#e8e0cc")); m.position.set(0, dy, 0.02); fr.add(m); }
  }
};
const lampAt = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number) => {
  b.add(new THREE.CylinderGeometry(0.1, 0.13, 0.08, 12).translate(x, y + 0.04, z), col("#c8a040"));
  b.add(new THREE.CylinderGeometry(0.03, 0.05, 0.22, 8).translate(x, y + 0.19, z), col("#c8a040"));
  b.add(new THREE.SphereGeometry(0.1, 12, 10).scale(1, 0.8, 1).translate(x, y + 0.36, z), lam("lampGl", () => ({ color: "#fff2c8" })));
  b.add(new THREE.CylinderGeometry(0.035, 0.045, 0.24, 10, 1, true).translate(x, y + 0.56, z), lam("chimGl", () => ({ color: "#f8f4e8", side: THREE.DoubleSide })));
  refs.nightGlows.push(glow(g, x, y + 0.38, z, 0.07, [9, 6.4, 2.6]));
};
export function buildRooms(g: THREE.Group, refs: Refs, ROOM_X: number[]) {
  const b = new Batch(); NO_BOTTOM.add(b);
  const shelf = (x0: number, z0: number, x1: number, z1: number, hgt: number, n: number) => { bx(b, col("#5a3420"), x0, 0, z0, x1, hgt, z1); for (let s2 = 0; s2 < n; s2++) for (let j = 0; j < 10; j++) { const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), u0 = j / 10, u1 = (j + 0.8) / 10;
    const c = col(["#8a2a2a", "#2a4a6a", "#3a5a3a", "#6a5a3a", "#d8c49a"][(s2 + j) % 5]), y0 = 0.2 + s2 * (hgt - 0.3) / n, y1 = y0 + (hgt - 0.3) / n * 0.75;
    if (along) bx(b, c, x0 + (x1 - x0) * u0, y0, z1 - 0.02, x0 + (x1 - x0) * u1, y1, z1 + 0.06); else bx(b, c, x0 - 0.06, y0, z0 + (z1 - z0) * u0, x0 + 0.02, y1, z0 + (z1 - z0) * u1); } };
  // 0: the merchant's office (and his room, years later): green paper, the rice price board, sacks, a desk
  { const o = ROOM_X[0];
    room(b, g, refs, o, lam("wp0", () => ({ map: rep(paperTex("0", "#4a6a4a", "#3a583a")) })), "#4a3020", "#d8ccb0", [[3.95, 1.2, -Math.PI / 2]]);
    bx(b, col("#2a2a2a"), o - 2.0, 1.15, -3.98, o + 1.2, 2.95, -3.9); bx(b, col("#6a4428"), o - 2.1, 1.05, -3.99, o + 1.3, 3.05, -3.88); // the price board's slate and frame (text card in front)
    bx(b, col("#5a3420"), o + 1.4, 0.72, 1.0, o + 3.1, 0.8, 1.8); for (const [x, z] of [[1.5, 1.1], [3.0, 1.1], [1.5, 1.7], [3.0, 1.7]] as const) bx(b, col("#4a2a18"), o + x - 0.04, 0, z - 0.04, o + x + 0.04, 0.72, z + 0.04);
    bx(b, col("#2e5a3a"), o + 1.5, 0.8, 1.1, o + 3.0, 0.81, 1.7);
    lampAt(b, g, refs, o + 2.85, 0.81, 1.25);
    b.add(new THREE.CylinderGeometry(0.04, 0.05, 0.1, 8).translate(o + 1.7, 0.86, 1.65), col("#1e1e22")); // inkwell
    for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) for (let j = 0; j < 2; j++) b.add(new THREE.CapsuleGeometry(0.22, 0.45, 4, 8).rotateZ(Math.PI / 2).scale(1, 0.75, 1).translate(o - 3.4 + (i + l * 0.5) * 0.72, 0.18 + l * 0.32, -2.8 + j * 0.52), (i + j + l) % 2 ? col("#d8c49a") : col("#c8b088"));
    shelf(o + 3.3, -3.6, o + 3.9, -0.6, 2.4, 4);
    bx(b, col("#2a2a30"), o - 3.8, 0, 1.6, o - 3.0, 1.1, 2.6); bx(b, col("#c8a040"), o - 3.02, 0.5, 2.0, o - 2.98, 0.65, 2.2); // the safe
    b.build(g);
    const map = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), lam("mapW", () => ({ map: signTex("mapT", [["SAN FRANCISCO|90", 0.2, "#3a2a1e"], ["BAY|60", 0.6, "#3a5a7a"]], "#e8d8b0", 512, 366, "#6a4a2a") })));
    map.position.set(o - 3.97, 2.1, 0.6); map.rotation.y = Math.PI / 2; g.add(map);
  }
  // 1: the newspaper office: a counter, a hand press, type cases, the paper's name on the wall
  { const o = ROOM_X[1];
    room(b, g, refs, o, lam("wp1", () => ({ map: rep(plasterTex("wp1T", "#d8c8a4")) })), "#5a3a22", "#e8dcc4", [[-3.95, 0.8, Math.PI / 2]]);
    bx(b, col("#6a4428"), o - 0.35, 0, -1.6, o + 0.35, 1.02, 1.6); bx(b, col("#8a5a32"), o - 0.45, 1.02, -1.7, o + 0.45, 1.1, 1.7);
    // a Washington hand press against the back wall: iron frame, platen, bed rolled out on its rails toward the room
    const iron = col("#2a2a30"), px0 = o - 1.85;
    for (const sx of [-0.55, 0.55]) bx(b, iron, px0 + sx - 0.1, 0, -3.6, px0 + sx + 0.1, 2.0, -3.3);
    bx(b, iron, px0 - 0.7, 1.85, -3.62, px0 + 0.7, 2.15, -3.28); bx(b, iron, px0 - 0.45, 1.25, -3.6, px0 + 0.45, 1.4, -3.3);
    line(b, iron, V(px0 + 0.55, 1.6, -3.3), V(px0 + 1.2, 1.5, -2.9), 0.04);
    for (const sx of [-0.4, 0.4]) bx(b, iron, px0 + sx - 0.05, 0, -3.6, px0 + sx + 0.05, 0.82, -1.7);
    bx(b, col("#3a3a40"), px0 - 0.45, 0.82, -2.95, px0 + 0.45, 0.9, -1.75);
    bx(b, col("#6a4428"), px0 - 0.42, 0.9, -2.9, px0 + 0.42, 0.93, -1.8);
    // type cases and stacks of paper
    for (let k = 0; k < 2; k++) { const zz = -1.2 + k * 1.4; bx(b, col("#6a4428"), o + 3.0, 0, zz, o + 3.9, 1.0, zz + 1.1); bx(b, col("#8a5a32"), o + 2.85, 1.0, zz - 0.05, o + 3.9, 1.06, zz + 1.15); }
    for (let i = 0; i < 4; i++) bx(b, col("#f0ecdc"), o + 1.6 + i * 0.05, 0, -3.6 + i * 0.6, o + 2.2, 0.3 + 0.1 * i, -3.2 + i * 0.6);
    shelf(o + 0.6, -3.95, o + 2.6, -3.85, 2.6, 4);
    lampAt(b, g, refs, o + 0.0, 1.1, -1.3);
    b.build(g);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), lam("bullSign", () => ({ map: signTex("bullT", [["DAILY EVENING BULLETIN|120", 0.54, "#f0e6c8"]], "#2a1e14", 1400, 260, "#c8a040") })));
    sm.position.set(o - 1.0, 2.85, -3.97); g.add(sm);
  }
  // 2: the restaurant: red damask, a white-clothed table, other diners' tables, a gilt mirror, a chandelier
  { const o = ROOM_X[2];
    room(b, g, refs, o, lam("wp2", () => ({ map: rep(paperTex("2", "#8a2a2a", "#6a1e22")) })), "#3a2418", "#e8d8b8", [[-3.95, 1.2, Math.PI / 2], [-3.95, -1.6, Math.PI / 2]]);
    const table = (x: number, z: number, r2: number) => { b.add(new THREE.CylinderGeometry(r2, r2, 0.62, 18, 1, true).translate(o + x, 0.45, z), dbl("#f4f0e8")); b.add(new THREE.CylinderGeometry(r2, r2, 0.02, 18).translate(o + x, 0.77, z), col("#f8f4ee")); };
    table(0, -0.2, 0.72); table(-2.6, -2.6, 0.6); table(2.4, -2.8, 0.6); table(-2.8, 1.8, 0.6);
    for (const [x, z] of [[-0.28, -0.25], [0.3, -0.1]] as const) { b.add(new THREE.CylinderGeometry(0.13, 0.11, 0.02, 16).translate(o + x, 0.79, z), col("#f8f8f4")); }
    b.add(new THREE.CylinderGeometry(0.025, 0.035, 0.18, 8).translate(o + 0.1, 0.87, -0.5), col("#c8a040")); b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8).translate(o + 0.1, 1.02, -0.5), col("#f4f0e0"));
    refs.nightGlows.push(glow(g, o + 0.1, 1.11, -0.5, 0.025, [9, 6, 2.4]));
    for (const [x, z] of [[0.35, 0.25], [-0.35, -0.55]] as const) { b.add(new THREE.CylinderGeometry(0.035, 0.025, 0.14, 10, 1, true).translate(o + x, 0.85, z), lam("glassM", () => ({ color: "#d8e8f0", side: THREE.DoubleSide }))); }
    bx(b, col("#c8a040"), o - 1.0, 1.3, -3.98, o + 1.0, 2.9, -3.92); bx(b, col("#8a9aa8"), o - 0.85, 1.42, -3.92, o + 0.85, 2.78, -3.88);
    bx(b, col("#4a2a18"), o + 2.2, 0, 2.3, o + 3.9, 1.1, 3.9); for (let i = 0; i < 6; i++) b.add(new THREE.CylinderGeometry(0.04, 0.05, 0.3, 8).translate(o + 3.2 + 0.1 * (i % 3), 1.25, 2.6 + 0.4 * i * 0.5), col(["#2a5a2a", "#6a2a1e", "#c8a040"][i % 3]));
    b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6).translate(o, 3.0, -0.3), col("#c8a040")); b.add(new THREE.TorusGeometry(0.42, 0.03, 6, 20).rotateX(Math.PI / 2).translate(o, 2.6, -0.3), col("#c8a040"));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; refs.nightGlows.push(glow(g, o + 0.42 * Math.cos(a), 2.68, -0.3 + 0.42 * Math.sin(a), 0.05, [9, 6.6, 3])); }
    b.build(g);
  }
  // 3: the police station: a cell with iron bars along x 1.2 (door hinged at z -0.3), a desk, a lamp, a notice board
  { const o = ROOM_X[3];
    room(b, g, refs, o, lam("wp3", () => ({ map: rep(plasterTex("wp3T", "#b8b0a0")) })), "#3a3a40", "#c8c0b0", [[3.95, -2.0, -Math.PI / 2]]);
    const iron = col("#24242a");
    for (let z = -3.9; z < 3.95; z += 0.22) if (z < -0.35 || z > 1.05) line(b, iron, V(o + 1.2, 0, z), V(o + 1.2, 3.4, z), 0.025, 6);
    for (const yy of [0.15, 1.9, 3.2]) bx(b, iron, o + 1.17, yy, -4, o + 1.23, yy + 0.06, -0.33), bx(b, iron, o + 1.17, yy, 1.07, o + 1.23, yy + 0.06, 4);
    bx(b, iron, o + 1.15, 0, -0.38, o + 1.25, 3.4, -0.3); bx(b, iron, o + 1.15, 0, 1.05, o + 1.25, 3.4, 1.13);
    bx(b, col("#6a4428"), o + 2.3, 0.42, 1.5, o + 3.9, 0.5, 3.9); for (const z of [1.7, 3.7]) bx(b, col("#4a2a18"), o + 2.4, 0, z - 0.05, o + 2.5, 0.42, z + 0.05); // the cell bench
    bx(b, col("#5a3420"), o - 3.2, 0.72, 1.0, o - 1.6, 0.8, 2.2); bx(b, col("#4a2a18"), o - 3.1, 0, 1.1, o - 1.7, 0.72, 2.1);
    lampAt(b, g, refs, o - 1.9, 0.8, 1.3);
    bx(b, col("#7a5a3a"), o - 3.98, 1.3, -2.6, o - 3.92, 2.5, -0.8); for (let i = 0; i < 4; i++) bx(b, col("#f0e8d4"), o - 3.92, 1.45 + 0.28 * (i % 2), -2.45 + 0.4 * i, o - 3.9, 1.75 + 0.28 * (i % 2), -2.15 + 0.4 * i);
    for (let i = 0; i < 4; i++) line(b, col("#3a2a1e"), V(o - 1.2 + 0.25 * i, 1.6, -3.98), V(o - 1.2 + 0.25 * i, 2.3, -3.9), 0.03); // truncheons on a rack
    bx(b, col("#5a3a22"), o - 1.35, 1.55, -3.99, o - 0.3, 1.62, -3.9);
    b.build(g);
    // the cell door: bars in a frame, hinged on its z -0.3 edge (world.ts swings it)
    const door = new THREE.Group(), db = new Batch();
    for (let z = 0.08; z < 1.34; z += 0.22) line(db, iron, V(0, 0.05, z), V(0, 3.15, z), 0.025, 6);
    for (const yy of [0.1, 1.9, 3.1]) bx(db, iron, -0.03, yy, 0, 0.03, yy + 0.07, 1.35);
    bx(db, col("#3a3a40"), -0.06, 1.3, 1.1, 0.06, 1.5, 1.3);
    db.build(door); door.position.set(o + 1.2, 0, -0.3); g.add(door); refs.cellDoor.push(door);
  }
}

// ---------------- the Capitol, 1859 ----------------
export function buildCapitol(g: THREE.Group, refs: Refs) {
  const b = new Batch(), white = col("#ece6da"), shade2 = col("#d8d0c0");
  b.add(quad(V(-600, 0, 600), V(600, 0, 600), V(600, 0, -600), V(-600, 0, -600), 240, 240), lam("grassM", () => ({ map: rep(grassHD()) })));
  bx(b, col("#d8ccb0"), -3, -0.3, 6, 3, 0.05, 140, 4); // the path up the lawn
  // the old central building, the new wings, porticos with columns
  bx(b, white, -26, 0, -16, 26, 20, 8); bx(b, shade2, -27, 20, -17, 27, 21.2, 9);
  for (const sx of [-1, 1]) { bx(b, white, sx * 26, 0, -22, sx * 70, 18, 10); bx(b, shade2, Math.min(sx * 26, sx * 71), 18, -23, Math.max(sx * 26, sx * 71), 19.2, 11);
    for (let i = 0; i < 8; i++) b.add(new THREE.CylinderGeometry(0.6, 0.7, 13, 12).translate(sx * (36 + i * 3.6), 4.8, 12.4), white);
    bx(b, white, Math.min(sx * 33, sx * 64), 0, 10, Math.max(sx * 33, sx * 64), 1.6, 14); bx(b, shade2, Math.min(sx * 33, sx * 64), 11.3, 10, Math.max(sx * 33, sx * 64), 13.5, 14);
    for (let i = 0; i < 9; i++) for (let fl = 0; fl < 2; fl++) bx(b, col("#4a5468"), sx * (28 + i * 4.6) - 0.8, 3 + fl * 7, 10.02, sx * (28 + i * 4.6) + 0.8, 6.6 + fl * 7, 10.12); }
  for (let i = 0; i < 8; i++) b.add(new THREE.CylinderGeometry(0.75, 0.85, 15, 12).translate(-12.6 + i * 3.6, 7.5 + 2, 12), white);
  bx(b, white, -15, 0, 8, 15, 2, 15); for (let s2 = 0; s2 < 5; s2++) bx(b, white, -12, 0, 15 + s2 * 0.6, 12, 2 - s2 * 0.4, 15.6 + s2 * 0.6);
  { const z0 = 8, z1 = 14.6, y0 = 17.4, ya = 21.6; b.add(tri(V(-15.5, y0, z1), V(15.5, y0, z1), V(0, ya, z1)), white); b.add(tri(V(15.5, y0, z0), V(-15.5, y0, z0), V(0, ya, z0)), white);
    b.add(quad(V(-15.5, y0, z0), V(-15.5, y0, z1), V(0, ya, z1), V(0, ya, z0)), shade2); b.add(quad(V(15.5, y0, z1), V(15.5, y0, z0), V(0, ya, z0), V(0, ya, z1)), shade2); }
  bx(b, shade2, -15.5, 16.8, 8, 15.5, 17.4, 14.6);
  for (let i = 0; i < 6; i++) for (let fl = 0; fl < 2; fl++) bx(b, col("#4a5468"), -22 + i * 8.8 - 0.8, 3 + fl * 8, 8.02, -22 + i * 8.8 + 0.8, 6.8 + fl * 8, 8.12);
  // the new cast-iron dome under construction: the drum and its colonnade, the half-built dome shell, scaffolding, a crane
  bx(b, white, -12, 21.2, -16, 12, 24, 4);
  b.add(new THREE.CylinderGeometry(13, 13, 12, 32).translate(0, 30, -6), white);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; b.add(new THREE.CylinderGeometry(0.45, 0.5, 9, 8).translate(14.2 * Math.cos(a), 28.5, -6 + 14.2 * Math.sin(a)), white); }
  b.add(new THREE.CylinderGeometry(15, 15, 1.2, 32).translate(0, 33.6, -6), shade2);
  b.add(new THREE.CylinderGeometry(11, 11.5, 6, 32, 1, true).translate(0, 37.2, -6), dbl("#d8d4cc"));
  const sc = col("#8a6a44");
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; line(b, sc, V(12.4 * Math.cos(a), 34, -6 + 12.4 * Math.sin(a)), V(10.6 * Math.cos(a), 54, -6 + 10.6 * Math.sin(a)), 0.18, 5); }
  for (const yy of [38, 42, 46, 50]) { const r2 = 12.4 - (yy - 34) * 0.09; for (let i = 0; i < 20; i++) { const a0 = (i / 20) * Math.PI * 2, a1 = ((i + 1) / 20) * Math.PI * 2; line(b, sc, V(r2 * Math.cos(a0), yy, -6 + r2 * Math.sin(a0)), V(r2 * Math.cos(a1), yy, -6 + r2 * Math.sin(a1)), 0.14, 4); } }
  line(b, sc, V(0, 34, -6), V(0, 66, -6), 0.5, 6); line(b, sc, V(0, 64, -6), V(16, 58, 4), 0.3, 5); line(b, col("#2a2420"), V(16, 58, 4), V(16, 44, 4), 0.06, 4); line(b, col("#2a2420"), V(0, 66, -6), V(16, 58, 4), 0.05, 4);
  // trees on the grounds
  for (const [x, z, s] of [[-40, 40, 1.6], [42, 46, 1.5], [-56, 70, 1.8], [58, 78, 1.7], [-24, 96, 1.4], [30, 104, 1.5], [-70, 30, 1.6], [76, 30, 1.6]] as const) {
    line(b, col("#6a4a30"), V(x, 0, z), V(x, 4 * s, z), 0.25 * s, 7); b.add(new THREE.IcosahedronGeometry(2.8 * s, 1).translate(x, 5.6 * s, z), col("#4a8a3a")); b.add(new THREE.IcosahedronGeometry(2.0 * s, 1).translate(x + 1.4 * s, 4.6 * s, z + 0.6 * s), col("#3f7a34")); }
  b.build(g); void refs;
}
