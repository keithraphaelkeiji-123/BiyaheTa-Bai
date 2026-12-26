// "Balloonfest": the world's sets, props and the balloon swarm (world.ts builds them and poses them per frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad } from "./build";
import { ctex, stoneHD, water, planksHD, grassHD } from "./paint";
import { NOINK } from "./ink";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TOWER, NET, MONUMENT, HWY_Z, RUNWAY_Z, SHORE_Z, PIER_X, WY } from "./story";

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

// ---------------- painted textures ----------------
const rep = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
/** a 7.2 m square facade tile: 2 bays x 2 floors of windows (boxGeo tile = 7.2) */
const officeTex = (key: string, wall: string, glass: string, frame: string, tall = false) => ctex("of" + key, 512, 512, (g, r) => {
  g.fillStyle = wall; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(40,30,30,.06)"; g.fillRect(r() * 512, r() * 512, 20 + r() * 50, 6 + r() * 20); }
  for (let fy = 0; fy < 2; fy++) for (let bxx = 0; bxx < 2; bxx++) {
    const x = bxx * 256 + 46, y = fy * 256 + (tall ? 30 : 60), w = 164, hh = tall ? 196 : 140;
    g.fillStyle = frame; g.fillRect(x - 8, y - 8, w + 16, hh + 16);
    const gr = g.createLinearGradient(x, y, x + w, y + hh); gr.addColorStop(0, glass); gr.addColorStop(1, "#1c2838");
    g.fillStyle = gr; g.fillRect(x, y, w, hh);
    g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.moveTo(x + 10, y + hh - 10); g.lineTo(x + 60, y + 10); g.lineTo(x + 90, y + 10); g.lineTo(x + 40, y + hh - 10); g.fill();
    g.fillStyle = frame; g.fillRect(x + w / 2 - 4, y, 8, hh);
  }
});
/** the Terminal Tower's limestone with tall paired windows between pilasters; tile 7.2 m */
const towerTex = () => ctex("ttower", 512, 512, (g, r) => {
  g.fillStyle = "#dccfb4"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,250,235,.08)" : "rgba(120,100,70,.07)"; g.fillRect(r() * 512, r() * 512, 30 + r() * 60, 4 + r() * 12); }
  for (let b = 0; b < 4; b++) { const x = b * 128 + 34; g.fillStyle = "#c8b896"; g.fillRect(b * 128, 0, 14, 512);
    for (let fy = 0; fy < 2; fy++) { g.fillStyle = "#34404e"; g.fillRect(x, fy * 256 + 40, 60, 176); g.fillStyle = "#4a5868"; g.fillRect(x + 4, fy * 256 + 44, 24, 80); g.fillStyle = "#c8b896"; g.fillRect(x, fy * 256 + 124, 60, 8); } }
});
const asphaltTex = () => ctex("asph", 512, 512, (g, r) => {
  g.fillStyle = "#5a5c62"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.07)"; g.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 3); }
  for (let i = 0; i < 12; i++) { g.strokeStyle = "rgba(30,30,34,.25)"; g.lineWidth = 3; g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 80; y += (r() - 0.5) * 80; g.lineTo(x, y); } g.stroke(); }
});
/** the highway: 4 lanes along x (texture v across the road), white edge lines, yellow centre, dashes */
const highwayTex = () => ctex("hwy", 512, 512, (g, r) => {
  g.fillStyle = "#4e5056"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.08)"; g.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 3); }
  g.fillStyle = "#f2f0e6"; g.fillRect(0, 16, 512, 10); g.fillRect(0, 486, 512, 10);
  g.fillStyle = "#f2c230"; g.fillRect(0, 246, 512, 8); g.fillRect(0, 260, 512, 8);
  g.fillStyle = "#f2f0e6"; for (let x = 0; x < 512; x += 128) { g.fillRect(x, 134, 64, 8); g.fillRect(x, 372, 64, 8); }
});
const runwayTex = () => ctex("rwy", 1024, 512, (g, r) => {
  g.fillStyle = "#6a6c70"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.08)"; g.fillRect(r() * 1024, r() * 512, 3, 3); }
  g.fillStyle = "#f4f2ea"; g.fillRect(0, 20, 1024, 8); g.fillRect(0, 484, 1024, 8);
  for (let x = 40; x < 1024; x += 220) g.fillRect(x, 248, 120, 16);
});
/** the balloon net: dark diamond mesh with see-through holes */
const netTex = () => ctex("net", 256, 256, (g) => {
  g.clearRect(0, 0, 256, 256); g.strokeStyle = "#2a2a30"; g.lineWidth = 5;
  for (let k = -256; k < 512; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 256, 256); g.stroke(); g.beginPath(); g.moveTo(k + 256, 0); g.lineTo(k, 256); g.stroke(); }
});
const signTex = (key: string, lines: [string, number, string][], bg: string, w = 1024, h = 512, border = "") => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = 18; g.strokeRect(14, 14, w - 28, h - 28); }
  g.textAlign = "center"; g.textBaseline = "middle";
  for (const [text, y, c] of lines) { const [txt, px] = text.split("|"); let s = +px; g.font = `bold ${s}px sans-serif`; const tw = g.measureText(txt).width; if (tw > w * 0.88) { s = Math.floor((s * w * 0.88) / tw); g.font = `bold ${s}px sans-serif`; } g.fillStyle = c; g.fillText(txt, w / 2, y * h); }
});
const stripeTex = (key: string, a: string, b: string, n = 8) => ctex(key, 256, 256, (g) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect((i * 256) / n, 0, 256 / n + 1, 256); } });
const certTex = () => ctex("cert", 1024, 768, (g, r) => {
  g.fillStyle = "#f6efd6"; g.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(160,120,60,${0.03 + r() * 0.04})`; g.beginPath(); g.arc(r() * 1024, r() * 768, 20 + r() * 50, 0, 7); g.fill(); }
  g.strokeStyle = "#b08a3a"; g.lineWidth = 14; g.strokeRect(28, 28, 968, 712); g.lineWidth = 4; g.strokeRect(54, 54, 916, 660);
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#2a1e1a";
  g.font = "bold 92px serif"; g.fillText("WORLD RECORD", 512, 170);
  g.font = "italic 50px serif"; g.fillText("Largest release of balloons", 512, 270);
  g.font = "bold 104px serif"; g.fillStyle = "#b8282e"; g.fillText("1,429,643", 512, 400);
  g.font = "bold 46px serif"; g.fillStyle = "#2a1e1a"; g.fillText("Cleveland, Ohio  ·  27 September 1986", 512, 510);
  g.fillStyle = "#c8a040"; g.beginPath(); g.arc(820, 620, 62, 0, 7); g.fill(); g.fillStyle = "#e8c860"; g.beginPath(); g.arc(820, 620, 40, 0, 7); g.fill();
  g.strokeStyle = "#1a1a3a"; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 30; i++) { const u = i / 30; g.lineTo(180 + u * 300, 630 - 18 * Math.sin(u * 15)); } g.stroke();
});
const plasterTex = (key: string, base: string) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.06)" : "rgba(110,80,50,.06)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 60, 10 + r() * 30, 0, 0, 7); g.fill(); }
});
const barnTex = () => ctex("barn", 512, 512, (g, r) => {
  g.fillStyle = "#b8322a"; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 32) { g.fillStyle = "rgba(60,10,10,.35)"; g.fillRect(x, 0, 3, 512); }
  for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(40,10,10,${r() * 0.12})`; g.fillRect(r() * 512, r() * 512, 2, 20 + r() * 40); }
});

// ---------------- vehicles and props (origin on the ground, facing +z) ----------------
export type Kind = "car" | "cgboat" | "tank" | "barrier" | "hero";
const hullTex = (key: string, top: string, wale: string, wood: string, bottom: string) => ctex("hull" + key, 256, 512, (g) => {
  for (let y = 0; y < 512; y++) { const dt = Math.abs(y / 512 - 0.5) * 2; g.fillStyle = dt > 0.9 ? top : dt > 0.8 ? wale : dt > 0.5 ? wood : bottom; g.fillRect(0, y, 256, 1); }
});
/** a rounded hull along z (bow +z), deck at `deck`, keel below 0 */
const hull = (b: Batch, L: number, B: number, deck: number, keel: number, top: string, wale: string, wood: string, bottom: string) => {
  const NL = 24, NJ = 16, n = 2.6;
  const wOf = (s: number) => (s > 0.62 ? (B / 2) * Math.sqrt(Math.max(0, 1 - ((s - 0.62) / 0.38) ** 2)) : (B / 2) * (1 - 0.2 * ((0.62 - s) / 0.62) ** 2));
  const topOf = (s: number) => deck + 0.45 + 0.5 * Math.max(0, s - 0.6) ** 1.5;
  const botOf = (s: number) => keel * (s > 0.85 ? 1 - 0.75 * ((s - 0.85) / 0.15) ** 2 : 1);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const sec = (s: number, j: number): [number, number] => {
    const ph = (Math.PI * j) / NJ, c = Math.cos(ph), sn = Math.sin(ph), w = wOf(s), tp = topOf(s), bt = botOf(s);
    return [w * Math.sign(c) * Math.abs(c) ** (2 / n), tp - (tp - bt) * Math.abs(sn) ** (2 / n)];
  };
  for (let i = 0; i <= NL; i++) { const s = i / NL, z = -L / 2 + s * L; for (let j = 0; j <= NJ; j++) { const [x, y] = sec(s, j); pos.push(x, y, z); uv.push(z / 3, j / NJ); } }
  for (let i = 0; i < NL; i++) for (let j = 0; j < NJ; j++) { const a = i * (NJ + 1) + j, c = a + NJ + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  b.add(geo, lam(`hullM${top}${wale}`, () => ({ map: hullTex(top + wale, top, wale, wood, bottom), side: THREE.DoubleSide })));
  const tp: number[] = [], cy = (topOf(0) + botOf(0)) / 2;
  for (let j = 0; j < NJ; j++) { const [x0, y0] = sec(0, j), [x1, y1] = sec(0, j + 1); tp.push(0, cy, -L / 2, x0, y0, -L / 2, x1, y1, -L / 2); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); tg.computeVertexNormals(); b.add(tg, dbl(top));
  const dp: number[] = [];
  for (let i = 0; i < NL; i++) { const s0 = i / NL, s1 = (i + 1) / NL, z0 = -L / 2 + s0 * L, z1 = -L / 2 + s1 * L, w0 = wOf(s0) * 0.97, w1 = wOf(s1) * 0.97;
    dp.push(-w0, deck, z0, w0, deck, z0, w1, deck, z1, -w0, deck, z0, w1, deck, z1, -w1, deck, z1); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(dp, 3)); dg.computeVertexNormals(); b.add(dg, dbl("#9aa0a6"));
  return { wOf, topOf };
};
export const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), lights: THREE.Mesh[] = [];
  const addGlow = (x: number, y: number, z: number, sx: number, sy: number, c: [number, number, number]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, 0.05), glowM(...c)); m.position.set(x, y, z); m.layers.set(NOINK); g.add(m); lights.push(m); };
  if (kind === "car") {
    // a boxy mid-80s sedan, 4.7 m long
    const body = col(paint), glass = col("#26313e"), chrome = col("#c8ccd2"), tyre = col("#1c1c20");
    for (const x of [-0.82, 0.82]) for (const z of [-1.45, 1.45]) { b.add(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 16).rotateZ(Math.PI / 2).translate(x, 0.33, z), tyre); b.add(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 12).rotateZ(Math.PI / 2).translate(x, 0.33, z), chrome); }
    bx(b, body, -0.9, 0.32, -2.3, 0.9, 0.95, 2.3);
    bx(b, glass, -0.78, 0.95, -1.05, 0.78, 1.4, 0.85);
    bx(b, body, -0.8, 1.4, -1.12, 0.8, 1.48, 0.9);
    for (const x of [-0.81, 0.76]) for (const z of [-1.08, -0.15, 0.8]) bx(b, body, x, 0.95, z, x + 0.05, 1.4, z + 0.1);
    for (const z of [-2.36, 2.3]) bx(b, chrome, -0.92, 0.36, z, 0.92, 0.5, z + 0.06);
    bx(b, col("#2a2a2e"), -0.91, 0.55, -2.32, 0.91, 0.62, 2.32);
    addGlow(-0.62, 0.78, 2.32, 0.34, 0.16, [5, 4.6, 3.6]); addGlow(0.62, 0.78, 2.32, 0.34, 0.16, [5, 4.6, 3.6]);
    addGlow(-0.66, 0.78, -2.32, 0.3, 0.14, [5, 0.4, 0.3]); addGlow(0.66, 0.78, -2.32, 0.3, 0.14, [5, 0.4, 0.3]);
  } else if (kind === "cgboat") {
    // a white Coast Guard patrol boat with an orange band, wheelhouse, mast with a light bar and a searchlight
    hull(b, 14, 4.4, 1.2, -1.1, "#f4f4f0", "#e0562a", "#f4f4f0", "#30343a");
    bx(b, col("#f4f4f0"), -1.6, 1.2, -3.2, 1.6, 3.3, 1.6);
    bx(b, col("#26313e"), -1.62, 2.4, -2.9, 1.62, 3.0, 1.3);
    bx(b, col("#26313e"), -1.4, 2.4, 1.58, 1.4, 3.0, 1.64);
    bx(b, col("#e8e8e4"), -1.75, 3.3, -3.4, 1.75, 3.45, 1.8);
    line(b, col("#d8d8d8"), V(0, 3.45, -1.5), V(0, 6.6, -1.5), 0.07);
    bx(b, col("#2a2a30"), -0.7, 5.6, -1.6, 0.7, 5.75, -1.4);
    b.add(new THREE.CylinderGeometry(0.25, 0.3, 0.35, 12).rotateX(Math.PI / 2).translate(0.9, 3.75, 1.2), col("#3a3e44"));
    for (const x of [-2.05, 2.05]) line(b, col("#d8d8d8"), V(x, 1.75, 2.4), V(x * 0.7, 1.75, 5.8), 0.04);
    bx(b, col("#e0562a"), -1.62, 1.9, -3.22, 1.62, 2.15, 1.62);
    addGlow(-0.45, 5.82, -1.5, 0.3, 0.14, [0.6, 1.4, 6]); addGlow(0.45, 5.82, -1.5, 0.3, 0.14, [6, 0.6, 0.4]);
    { const m = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), glowM(8, 7.4, 5.4)); m.position.set(0.9, 3.75, 1.39); m.layers.set(NOINK); g.add(m); lights.push(m); }
  } else if (kind === "tank") {
    // a helium cylinder on its stand with a fill nozzle
    b.add(new THREE.CylinderGeometry(0.14, 0.14, 1.35, 16).translate(0, 0.72, 0), col("#3a8a5a"));
    b.add(new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.395, 0), col("#3a8a5a"));
    b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 10).translate(0, 1.6, 0), col("#c8ccd2"));
    b.add(new THREE.CylinderGeometry(0.03, 0.02, 0.26, 8).rotateZ(Math.PI / 2).translate(0.13, 1.66, 0), col("#c8ccd2"));
    bx(b, col("#2a2a30"), -0.22, 0.0, -0.22, 0.22, 0.06, 0.22);
  } else if (kind === "barrier") {
    // a sawhorse barrier with orange-white stripes and a CLOSED board
    for (const x of [-1.2, 1.2]) for (const s2 of [-1, 1]) line(b, col("#e8e4da"), V(x, 0, s2 * 0.35), V(x, 1.05, 0), 0.04);
    bx(b, lam("barStripe", () => ({ map: rep(stripeTex("barStr", "#f07a20", "#f4f2ea", 10)) })), -1.4, 0.82, -0.04, 1.4, 1.08, 0.04);
    bx(b, lam("barSign", () => ({ map: signTex("barSignT", [["RUNWAY|190", 0.5, "#f4f2ea"]], "#c8282a", 1024, 384) })), -0.9, 1.1, -0.03, 0.9, 1.7, 0.03);
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const l of lights) l.castShadow = false;
  return { g, lights };
};

// ---------------- the balloon swarm ----------------
export const BALLOON_COLS = ["#e8323a", "#f6c42a", "#2a7ae0", "#34b04a", "#f2742a", "#8a4ad0", "#f26aa8", "#f4f2ea", "#2ac0c8"];
const balloonGeo = () => {
  const s = new THREE.SphereGeometry(0.2, 12, 10); s.scale(1, 1.18, 1); s.translate(0, 0.24, 0);
  const k = new THREE.ConeGeometry(0.035, 0.06, 8).rotateX(Math.PI).translate(0, 0.02, 0);
  return mergeGeometries([s.toNonIndexed(), k.toNonIndexed()], false);
};
export type BalloonSpot = { x: number; y: number; z: number; s: number; c: number; tilt?: number };
/** two instanced meshes: near balloons on the ink layer (outlined), far ones off it (no outline noise) */
export class Balloons {
  near: THREE.InstancedMesh; far: THREE.InstancedMesh; private m = new THREE.Matrix4(); private q = new THREE.Quaternion();
  private cols = BALLOON_COLS.map((c) => new THREE.Color(c)); private e = new THREE.Euler();
  constructor(parent: THREE.Object3D, max = 9000) {
    const geo = balloonGeo(), mat = lam("balloonM", () => ({ color: "#ffffff" }));
    this.near = new THREE.InstancedMesh(geo, mat, max); this.far = new THREE.InstancedMesh(geo, mat, max);
    for (const im of [this.near, this.far]) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.count = 0; parent.add(im); im.setColorAt(0, this.cols[0]); }
    this.far.layers.set(NOINK);
  }
  /** px = smallest on-screen size in 960-px-tall frame units; balloons nearer than 0.8 m to the lens are skipped */
  set(list: BalloonSpot[], cam: THREE.PerspectiveCamera) {
    const k = Math.tan((cam.fov * Math.PI) / 360) * 2 / 960 * 3.5 / 0.4; // min scale per metre of distance (3.5 px)
    let n = 0, f = 0; const cp = cam.position;
    for (const b of list) {
      const d = Math.hypot(b.x - cp.x, b.y - cp.y, b.z - cp.z);
      if (d < 2.2) continue;
      const s = Math.max(b.s, d * k);
      this.e.set(b.tilt ?? 0, 0, (b.tilt ?? 0) * 0.6); this.q.setFromEuler(this.e);
      this.m.compose(V(b.x, b.y, b.z), this.q, V(s, s, s));
      const im = d < 22 ? this.near : this.far, i = d < 22 ? n++ : f++;
      if (i >= im.instanceMatrix.count) continue;
      im.setMatrixAt(i, this.m); im.setColorAt(i, this.cols[b.c % this.cols.length]);
    }
    this.near.count = n; this.far.count = f;
    for (const im of [this.near, this.far]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.visible = true; }
  }
  hide() { this.near.visible = this.far.visible = false; }
}
/** balloon positions: hash-placed, analytic in time */
export const fields = {
  /** packed inside the net up to fill (0..1) of its height */
  net(out: BalloonSpot[], n: number, fill: number) {
    for (let i = 0; i < n; i++) out.push({ x: NET.x0 + 0.5 + hash(i, 1) * (NET.x1 - NET.x0 - 1), y: 0.1 + hash(i, 2) * (NET.h - 0.6) * fill, z: NET.z0 + 0.5 + hash(i, 3) * (NET.z1 - NET.z0 - 1), s: 1, c: i, tilt: (hash(i, 4) - 0.5) * 0.6 });
  },
  /** rising from a source box after release; tau = seconds since release (may be sped up by the caller) */
  geyser(out: BalloonSpot[], n: number, tau: number, box: { x0: number; x1: number; z0: number; z1: number; h: number; y0?: number }, wind: [number, number], spread = 1, t = 0) {
    for (let i = 0; i < n; i++) {
      const px = box.x0 + hash(i, 1) * (box.x1 - box.x0), py = (box.y0 ?? 0) + 0.1 + hash(i, 2) * (box.h - 0.6), pz = box.z0 + hash(i, 3) * (box.z1 - box.z0);
      const delay = (1 - py / box.h) * 0.9 + hash(i, 5) * 0.6, u = Math.max(0, tau - delay);
      const vy = 2.4 + 2.6 * hash(i, 6), a = hash(i, 7) * Math.PI * 2, r = (0.25 + 0.5 * hash(i, 8)) * spread;
      const wob = 0.25 * Math.sin(t * 2.2 + i);
      out.push({ x: px + wind[0] * u + Math.cos(a) * r * u + wob, y: py + vy * u * (1 + 0.5 * Math.exp(-u)), z: pz + wind[1] * u + Math.sin(a) * r * u, s: 1, c: i, tilt: 0.3 * Math.sin(t * 1.7 + i) });
    }
  },
  /** sinking out of the sky over a region (centre cx, cz; size W x D; from top down to the ground at y0) */
  fall(out: BalloonSpot[], n: number, t: number, cx: number, cz: number, W: number, D: number, top: number, y0 = 0, speed = 2.2) {
    for (let i = 0; i < n; i++) {
      const H = top - y0, v = speed * (0.6 + 0.8 * hash(i, 9)), y = top - ((t * v + hash(i, 10) * H) % H);
      out.push({ x: cx + (hash(i, 11) - 0.5) * W + 0.6 * Math.sin(t * 1.3 + i), y, z: cz + (hash(i, 12) - 0.5) * D + 0.5 * Math.cos(t * 1.1 + i), s: 1, c: i + 3, tilt: 0.5 * Math.sin(t * 2 + i) });
    }
  },
  /** lying on a surface at y (water bobs) */
  carpet(out: BalloonSpot[], n: number, t: number, cx: number, cz: number, W: number, D: number, y: number, wet = false, seed = 0) {
    for (let i = 0; i < n; i++) {
      const j = i + seed * 10007, bob = wet ? 0.06 * Math.sin(t * 1.6 + j) : 0;
      out.push({ x: cx + (hash(j, 13) - 0.5) * W, y: y - 0.06 + bob, z: cz + (hash(j, 14) - 0.5) * D, s: 1, c: j, tilt: 1.2 + 0.5 * hash(j, 15) + (wet ? 0.1 * Math.sin(t + j) : 0) });
    }
  },
};

// ---------------- the city ----------------
type Refs = { netTop: THREE.Object3D[]; nightGlows: THREE.Mesh[]; water: THREE.MeshLambertMaterial[]; waterTex: THREE.Texture[] };
const tree = (b: Batch, x: number, z: number, s: number, y = 0, leaf = "#4a9142") => {
  line(b, col("#6a4a30"), V(x, y, z), V(x, y + 2.4 * s, z), 0.16 * s, 7);
  b.add(new THREE.IcosahedronGeometry(1.6 * s, 1).translate(x, y + 3.2 * s, z), col(leaf));
  b.add(new THREE.IcosahedronGeometry(1.1 * s, 1).translate(x + 0.8 * s, y + 2.6 * s, z + 0.4 * s), col(leaf));
};
const lampPost = (b: Batch, parent: THREE.Object3D, refs: Refs, x: number, z: number, y = 0, hgt = 4.2) => {
  line(b, col("#2a2e34"), V(x, y, z), V(x, y + hgt, z), 0.07, 8);
  b.add(new THREE.SphereGeometry(0.26, 12, 10).translate(x, y + hgt + 0.2, z), col("#f4ecd0"));
  refs.nightGlows.push(glow(parent, x, y + hgt + 0.2, z, 0.24, [7, 5.6, 3]));
};
const officeMat = (k: number) => {
  const p = [["#b65a3a", "#5a7a9a", "#e8dcc4"], ["#c8c4bc", "#4a6a8a", "#8a8a8a"], ["#d8cdb4", "#3a5a7a", "#a89a7a"], ["#8a8e96", "#6a8aaa", "#5a5e66"], ["#e2d6c0", "#4a6680", "#7a6a5a"]][k % 5];
  return lam("ofm" + k, () => ({ map: rep(officeTex("k" + k, p[0], p[1], p[2], k % 2 === 1)) }));
};
export const building = (b: Batch, x0: number, z0: number, x1: number, z1: number, H: number, k: number) => {
  bx(b, officeMat(k), x0, 0, z0, x1, H, z1, 7.2);
  bx(b, col(["#8a6a5a", "#7a7a80", "#8a8068", "#6a6e76", "#9a8a78"][k % 5]), x0 - 0.25, H, z0 - 0.25, x1 + 0.25, H + 0.5, z1 + 0.25);
  if (H > 30) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; bx(b, col("#6a6a70"), cx - 2, H + 0.5, cz - 2, cx + 2, H + 3, cz + 2); }
};

export function buildCity(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  const asph = lam("asphM", () => ({ map: rep(asphaltTex()) })), grassM = lam("grassM", () => ({ map: rep(grassHD()) }));
  const paving = lam("paveM", () => ({ map: rep(stoneHD("pave", ["#cfc8bc", "#c4bdb0", "#d8d2c6", "#bdb6a8"], "#9a9488")) }));
  // ground: asphalt city south of z 145, grass parkland north of it to the shore
  b.add(quad(V(-1600, 0, 145), V(1600, 0, 145), V(1600, 0, -1600), V(-1600, 0, -1600), 640, 640), asph);
  // grass strips between the highway and the runway (cut around them: no coplanar ground under the paving)
  for (const [za, zb] of [[145, HWY_Z - 8], [HWY_Z + 8, RUNWAY_Z - 10], [RUNWAY_Z + 10, SHORE_Z]] as const) b.add(quad(V(-1600, 0, zb), V(1600, 0, zb), V(1600, 0, za), V(-1600, 0, za), 320, (zb - za) / 10), grassM);
  // Public Square: four raised paved quadrants (curbs 0.12) split by Ontario St (x) and Superior Ave (z)
  for (const [x0, x1] of [[-45, -6], [6, 45]] as const) for (const [z0, z1] of [[-45, -6], [6, 45]] as const) {
    bx(b, paving, x0, -0.3, z0, x1, 0.12, z1, 3);
    bx(b, col("#b8b2a6"), x0 - 0.35, -0.3, z0 - 0.35, x0, 0.16, z1 + 0.35); bx(b, col("#b8b2a6"), x1, -0.3, z0 - 0.35, x1 + 0.35, 0.16, z1 + 0.35);
    bx(b, col("#b8b2a6"), x0, -0.3, z0 - 0.35, x1, 0.16, z0); bx(b, col("#b8b2a6"), x0, -0.3, z1, x1, 0.16, z1 + 0.35);
  }
  // trees, lamps and benches in the three free quadrants
  for (const [x, z] of [[14, 38], [30, 30], [38, 14], [-14, 38], [-30, 30], [-38, 14], [40, -10], [10, -40]] as const) tree(b, x, z, 1.1, 0.12, ["#4a9142", "#5aa04a", "#3f8a3a"][Math.abs(x + z) % 3]);
  for (const [x, z] of [[8, 8], [-8, 8], [19, -3], [-8, -8], [44, 8], [44, -8], [-44, 8], [8, 44], [-8, 44], [8, -44]] as const) lampPost(b, g, refs, x, z, 0.12);
  for (const [x, z, r] of [[20, 20, 0], [-20, 20, 0], [20, 8, 0], [-26, 8, 0]] as const) { bx(b, col("#6a4a2a"), x - 1, 0.5, z - 0.25, x + 1, 0.58, z + 0.25); void r; for (const dx of [-0.8, 0.8]) bx(b, col("#2a2e34"), x + dx - 0.05, 0.12, z - 0.2, x + dx + 0.05, 0.5, z + 0.2); }
  // the Soldiers' and Sailors' Monument: a granite base and a tall column with a figure on top
  { const [mx, , mz] = MONUMENT; bx(b, col("#8a8680"), mx - 6, 0.12, mz - 6, mx + 6, 1.0, mz + 6); bx(b, col("#7a766e"), mx - 4, 1.0, mz - 4, mx + 4, 5.5, mz + 4);
    b.add(new THREE.CylinderGeometry(0.9, 1.1, 22, 16).translate(mx, 16.5, mz), col("#8a8680")); b.add(new THREE.CylinderGeometry(1.3, 1.3, 1.0, 16).translate(mx, 28, mz), col("#7a766e"));
    b.add(new THREE.CylinderGeometry(0.4, 0.55, 2.6, 10).translate(mx, 29.8, mz), col("#5a7a6a")); b.add(new THREE.SphereGeometry(0.35, 10, 8).translate(mx, 31.4, mz), col("#5a7a6a")); }
  // the stage (SE quadrant), deck 1.3 m, with a banner frame; its record sign is a plane (sign texture)
  { const sx0 = 3.5, sx1 = 16.5, sz0 = -11, sz1 = -6.2;
    bx(b, col("#3a3e48"), sx0, 0.12, sz0, sx1, 1.3, sz1); bx(b, col("#c8282a"), sx0, 0.3, sz1, sx1, 1.25, sz1 + 0.06);
    for (const x of [sx0 + 0.2, sx1 - 0.2]) line(b, col("#c8ccd2"), V(x, 1.3, sz0 + 0.3), V(x, 6.0, sz0 + 0.3), 0.1, 8);
    bx(b, col("#c8ccd2"), sx0, 5.9, sz0 + 0.15, sx1, 6.1, sz0 + 0.45);
    bx(b, col("#5a5e66"), 11.09, 1.3, -9.2, 11.21, 3.4, -9.0); // the record sign's easel post
    for (let s2 = 0; s2 < 4; s2++) bx(b, col("#2a2e34"), sx0 + 0.5 + s2 * 0.5, 0.12, sz1 + 0.06 + s2 * 0.35, sx0 + 2.2, 0.12 + 0.3 * (4 - s2), sz1 + 0.41 + s2 * 0.35);
    const ban = plane(g, 4.6, 1.755, lam("banner", () => ({ map: signTex("bannerT", [["BALLOONFEST|260", 0.36, "#f4f2ea"], ["'86|230", 0.74, "#f6c42a"]], "#1e4a9a", 1600, 610, "#f6c42a") })), 10, 4.95, sz0 + 0.56); ban.castShadow = true;
    plane(g, 2.2, 1.52, lam("recSign", () => ({ map: signTex("recSignT", [["GOAL|150", 0.22, "#c8282a"], ["WORLD|180", 0.52, "#1e2a4a"], ["RECORD|180", 0.8, "#1e2a4a"]], "#f8f4e8", 1024, 710, "#c8282a") })), 11.15, 2.85, -8.94); }
  // the balloon net: posts every 8 m, top rails, mesh panels (NOINK, alpha cut); the top panel opens at release
  { const { x0, x1, z0, z1, h } = NET, post = col("#c8ccd2");
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 4) for (const z of [z0, z1]) line(b, post, V(x, 0.12, z), V(x, h + 0.4, z), 0.13, 8);
    for (let z = z0 + (z1 - z0) / 4; z < z1 - 0.01; z += (z1 - z0) / 4) for (const x of [x0, x1]) line(b, post, V(x, 0.12, z), V(x, h + 0.4, z), 0.13, 8);
    for (const [a, c] of [[V(x0, h, z0), V(x1, h, z0)], [V(x0, h, z1), V(x1, h, z1)], [V(x0, h, z0), V(x0, h, z1)], [V(x1, h, z0), V(x1, h, z1)]]) line(b, post, a, c, 0.09, 6);
    const nm = lam("netM", () => { const t = rep(netTex()); t.repeat.set(1, 1); return { map: t, transparent: false, alphaTest: 0.5, side: THREE.DoubleSide }; });
    const panel = (w: number, hh: number, x: number, y: number, z: number, ry: number, rx = 0) => { const m = plane(g, w, hh, nm, x, y, z, ry, rx); (m.geometry as THREE.PlaneGeometry).attributes.uv.array.forEach((_, i, a) => { (a as Float32Array)[i] *= i % 2 ? hh / 1.2 : w / 1.2; }); m.layers.set(NOINK); return m; };
    panel(x1 - x0, h, (x0 + x1) / 2, h / 2 + 0.12, z1 + 0.15, 0); panel(x1 - x0, h, (x0 + x1) / 2, h / 2 + 0.12, z0 - 0.15, Math.PI);
    panel(z1 - z0, h, x0 - 0.15, h / 2 + 0.12, (z0 + z1) / 2, -Math.PI / 2); panel(z1 - z0, h, x1 + 0.15, h / 2 + 0.12, (z0 + z1) / 2, Math.PI / 2);
    refs.netTop.push(panel(x1 - x0, z1 - z0, (x0 + x1) / 2, h + 0.15, (z0 + z1) / 2, 0, -Math.PI / 2));
    // work lights on tall poles at the net's corners (night shots)
    for (const [x, z] of [[x0 - 2, z1 + 2], [x1 + 2, z1 + 2], [x1 + 2, z0 - 2], [(x0 + x1) / 2, z1 + 3]] as const) { line(b, col("#3a3e44"), V(x, 0.12, z), V(x, 8, z), 0.09, 8); bx(b, col("#2a2e34"), x - 0.5, 8, z - 0.2, x + 0.5, 8.5, z + 0.2); refs.nightGlows.push(glow(g, x, 7.9, z, 0.3, [8, 7.2, 5.4])); } }
  // the Terminal Tower: a wide base block, a square shaft with setbacks, a colonnaded cupola, a pyramid and a spire
  { const { x, z, half: w, H } = TOWER, ts = lam("towerM", () => ({ map: rep(towerTex()) })), stoneC = col("#d4c6aa");
    bx(b, ts, x - 24, 0, z - 16, x + 24, 24, z + 14, 7.2); bx(b, stoneC, x - 24.4, 24, z - 16.4, x + 24.4, 25, z + 14.4);
    bx(b, col("#3a3e48"), x - 6, 0, z + 14, x + 6, 7, z + 14.1); // the main entrance arch recess
    b.add(new THREE.CylinderGeometry(6, 6, 0.3, 24, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(x, 7, z + 14.4), col("#c8b896"));
    bx(b, ts, x - w, 25, z - w, x + w, 92, z + w, 7.2); bx(b, stoneC, x - w - 0.3, 92, z - w - 0.3, x + w + 0.3, 93, z + w + 0.3);
    bx(b, ts, x - w + 2, 93, z - w + 2, x + w - 2, 104, z + w - 2, 7.2); bx(b, stoneC, x - w + 1.7, 104, z - w + 1.7, x + w - 1.7, 105, z + w - 1.7);
    bx(b, ts, x - w + 4, 105, z - w + 4, x + w - 4, 112, z + w - 4, 7.2);
    b.add(new THREE.CylinderGeometry(5.2, 5.6, 6, 16).translate(x, 115, z), stoneC);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; b.add(new THREE.CylinderGeometry(0.35, 0.35, 5.6, 8).translate(x + 5.7 * Math.cos(a), 115, z + 5.7 * Math.sin(a)), col("#e0d4bc")); }
    b.add(new THREE.ConeGeometry(5.0, 10, 4).rotateY(Math.PI / 4).translate(x, 123, z), col("#c8b896"));
    b.add(new THREE.CylinderGeometry(0.12, 0.3, 6, 8).translate(x, 131, z), col("#a8a090")); void H; }
  // the Old Stone Church on the square's NW corner: stone nave and a tower with a short spire
  { const cx = -62, cz = 60, st = lam("churchM", () => ({ map: rep(stoneHD("church", ["#7a7268", "#6e665c", "#857c70", "#665f56"], "#4a443e")) }));
    bx(b, st, cx - 7, 0, cz - 4, cx + 7, 14, cz + 22, 2); b.add(new THREE.CylinderGeometry(0.01, 10.6, 7, 4, 1).rotateY(Math.PI / 4).scale(0.7, 1, 1.75).translate(cx, 17.5, cz + 9), col("#4a4a52"));
    bx(b, st, cx - 4, 0, cz - 9, cx + 4, 30, cz - 1, 2); b.add(new THREE.ConeGeometry(4.2, 12, 4).rotateY(Math.PI / 4).translate(cx, 36, cz - 5), col("#4a4a52")); }
  // downtown blocks all round (streets every 60 m), keeping the square, the tower block and the church clear
  let k = 0;
  for (let gx = -360; gx < 360; gx += 60) for (let gz = -360; gz < 140; gz += 60) {
    for (let q = 0; q < 2; q++) {
      const x0 = gx + 8 + q * 24, x1 = x0 + 20 + (k % 3) * 1.5, z0 = gz + 8 + (k % 2) * 2, z1 = gz + 52 - (k % 3) * 2;
      k++;
      if (x1 > -76 && x0 < 76 && z1 > -100 && z0 < 72) continue;
      if (gz >= 120) continue;
      const near = Math.hypot((x0 + x1) / 2, (z0 + z1) / 2), H = Math.round(16 + 64 * hash(k, 21) * Math.max(0.3, 1 - near / 400) + (near < 160 ? 20 * hash(k, 22) : 0));
      building(b, x0, z0, x1, z1, Math.min(H, 92), k);
    }
  }
  // the square's frontage buildings (face the square) on the north, east and west
  for (const [x0, z0, x1, z1, H, kk] of [[-44, 58, -20, 76, 34, 1], [-14, 58, 14, 80, 52, 3], [20, 58, 46, 78, 26, 0], [60, 20, 82, 46, 40, 4], [60, -30, 84, 12, 62, 2], [-84, 10, -60, 44, 22, 0], [-84, -40, -66, 2, 30, 3], [26, -82, 52, -56, 44, 1]] as const) building(b, x0, z0, x1, z1, H, kk);
  // the lakeshore highway (z HWY_Z +-8) with a guard rail on the lake side, lamp posts; the airport beyond
  bx(b, lam("hwyM", () => ({ map: rep(highwayTex()) })), -1600, -0.3, HWY_Z - 8, 1600, 0.1, HWY_Z + 8, 16);
  for (let x = -200; x < 200; x += 3) bx(b, col("#9aa0a8"), x, 0.1, HWY_Z + 8.4, x + 0.12, 0.75, HWY_Z + 8.52);
  bx(b, col("#b8bcc4"), -200, 0.6, HWY_Z + 8.5, 200, 0.82, HWY_Z + 8.6);
  for (let x = -200; x < 200; x += 36) { line(b, col("#3a3e44"), V(x, 0, HWY_Z - 9), V(x, 8, HWY_Z - 9), 0.09, 8); bx(b, col("#3a3e44"), x - 0.1, 7.9, HWY_Z - 9, x + 0.1, 8.05, HWY_Z - 6.5); }
  bx(b, lam("rwyM", () => ({ map: rep(runwayTex()) })), -1600, -0.3, RUNWAY_Z - 10, 1600, 0.1, RUNWAY_Z + 10, 20);
  // the airport's control tower, hangars and a wind sock
  { const tx = 70, tz = RUNWAY_Z - 26; bx(b, col("#d8d4cc"), tx - 2, 0, tz - 2, tx + 2, 14, tz + 2); bx(b, col("#26313e"), tx - 3, 14, tz - 3, tx + 3, 17, tz + 3); bx(b, col("#e8e4dc"), tx - 3.3, 17, tz - 3.3, tx + 3.3, 17.5, tz + 3.3);
    for (let i = 0; i < 3; i++) { const hx = 96 + i * 30; bx(b, col(["#c8ccd2", "#b8c0c8", "#d0d0cc"][i]), hx, 0, tz - 14, hx + 24, 9, tz + 4); bx(b, col("#3a4250"), hx + 3, 0, tz + 4, hx + 21, 7, tz + 4.15); }
    line(b, col("#d8d8d8"), V(-40, 0, RUNWAY_Z - 16), V(-40, 6, RUNWAY_Z - 16), 0.06, 6); }
  // the sea wall, Lake Erie and the fishing pier
  bx(b, lam("wallM", () => ({ map: rep(stoneHD("seawall", ["#9a968c", "#8e8a80", "#a6a298", "#86827a"], "#6a665e")) })), -1600, WY - 2.5, SHORE_Z - 1, 1600, 0.35, SHORE_Z, 3);
  { const t = rep(water()); t.repeat.set(240, 160); refs.waterTex.push(t); const wm = lam("lakeM", () => ({ map: t, color: "#ffffff" })); refs.water.push(wm);
    b.add(quad(V(-1800, WY, 2600), V(1800, WY, 2600), V(1800, WY, SHORE_Z), V(-1800, WY, SHORE_Z), 1, 1), wm); }
  { const pl = lam("pierPl", () => ({ map: rep(planksHD()) }));
    bx(b, pl, PIER_X - 1.6, 0.45, SHORE_Z - 0.5, PIER_X + 1.6, 0.7, SHORE_Z + 28, 3);
    for (let z = SHORE_Z + 1; z < SHORE_Z + 28; z += 3.2) for (const x of [PIER_X - 1.45, PIER_X + 1.45]) { b.add(new THREE.CylinderGeometry(0.16, 0.16, 2.6, 8).translate(x, WY - 0.6, z), col("#5a4430")); line(b, col("#6a5038"), V(x, 0.7, z), V(x, 1.6, z), 0.06, 6); }
    for (const x of [PIER_X - 1.45, PIER_X + 1.45]) bx(b, col("#6a5038"), x - 0.06, 1.5, SHORE_Z + 1, x + 0.06, 1.62, SHORE_Z + 27.8);
    bx(b, col("#3a6a4a"), PIER_X + 0.4, 0.7, SHORE_Z + 12.4, PIER_X + 0.9, 0.98, SHORE_Z + 12.8); // tackle box
    line(b, col("#2a2a2a"), V(PIER_X + 1.2, 0.7, SHORE_Z + 11.6), V(PIER_X + 1.9, 3.1, SHORE_Z + 13.6), 0.02, 5); // two rods leaning on the rail
    line(b, col("#2a2a2a"), V(PIER_X + 1.25, 0.7, SHORE_Z + 12.2), V(PIER_X + 2.0, 2.9, SHORE_Z + 14.6), 0.02, 5);
    line(b, col("#5a4430"), V(PIER_X - 1.1, 0.7, SHORE_Z + 14), V(PIER_X - 1.1, 1.3, SHORE_Z + 14), 0.03, 6);
    refs.nightGlows.push(glow(g, PIER_X - 1.1, 1.42, SHORE_Z + 14, 0.1, [7, 4.6, 1.8])); }
  b.build(g);
}

// ---------------- the fair (flashback) ----------------
export function buildFair(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  b.add(quad(V(-700, 0, 700), V(700, 0, 700), V(700, 0, -700), V(-700, 0, -700), 280, 280), lam("grassM", () => ({ map: rep(grassHD()) })));
  bx(b, col("#d8b88a"), -6, -0.3, -40, 6, 0.06, 40, 4);
  const tent = (x: number, z: number, r: number, a: string, c: string) => {
    const sm = lam("tent" + a + c, () => ({ map: rep(stripeTex("tentT" + a + c, a, c, 12)) }));
    b.add(new THREE.CylinderGeometry(r, r, 2.6, 12, 1, true).translate(x, 1.3, z), dbl(c)); b.add(new THREE.ConeGeometry(r * 1.1, 2.6, 12, 1, true).translate(x, 3.9, z), sm);
    line(b, col("#c8a050"), V(x, 5.2, z), V(x, 6.2, z), 0.04, 5);
  };
  tent(-14, -6, 3.2, "#e8323a", "#f4f2ea"); tent(15, -2, 3.6, "#2a7ae0", "#f4f2ea"); tent(-20, 10, 2.8, "#f6c42a", "#e8323a"); tent(22, 12, 3.0, "#34b04a", "#f4f2ea");
  for (const [x, z] of [[-30, -20], [30, -24], [-34, 20], [36, 26], [-8, -36], [12, -40]] as const) tree(b, x, z, 1.3, 0, "#5a9a3a");
  // palms (California)
  for (const [x, z, s] of [[-26, -2, 1], [28, 4, 1.1], [-40, -30, 1.2], [44, -30, 1]] as const) { for (let i = 0; i < 6; i++) { const u0 = i / 6, u1 = (i + 1) / 6; line(b, col("#8a6a48"), V(x + 0.6 * u0 * u0, 9 * s * u0, z), V(x + 0.6 * u1 * u1, 9 * s * u1, z), 0.22 * s * (1 - 0.3 * u0), 7); }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, L = 3.4 * s, geo = new THREE.PlaneGeometry(L, 0.8 * s, 4, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const xx = p.getX(i) + L / 2, yy = p.getY(i); p.setXYZ(i, xx, -1.4 * s * (xx / L) ** 2 + yy * 0.25, yy); } geo.computeVertexNormals(); geo.rotateY(-a).translate(x + 0.6, 9 * s, z); b.add(geo, dbl(k % 2 ? "#3f8a3a" : "#2f7a34")); } }
  // hills
  for (let i = 0; i < 9; i++) { const a = -0.6 + i * 0.28; b.add(new THREE.SphereGeometry(80 + 30 * (i % 3), 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).translate(Math.sin(a) * 420, -2, -Math.cos(a) * 420), col(["#8ab05a", "#7aa04a", "#9ab86a"][i % 3])); }
  // the Ferris wheel's A-frame legs (the wheel itself turns: built as its own group)
  for (const z of [-15.4, -12.6]) for (const sx of [-1, 1]) line(b, col("#e8e4dc"), V(4 + sx * 6, 0, z), V(4, 13, z), 0.25, 8);
  b.build(g);
  const wheel = new THREE.Group(), wb = new Batch();
  for (const z of [-1.2, 1.2]) { wb.add(new THREE.TorusGeometry(11, 0.18, 6, 48).translate(0, 0, z), col("#e8e4dc")); for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; line(wb, col("#e8e4dc"), V(0, 0, z), V(11 * Math.cos(a), 11 * Math.sin(a), z), 0.07, 5); } }
  wb.add(new THREE.CylinderGeometry(0.6, 0.6, 3, 12).rotateX(Math.PI / 2), col("#c8282a"));
  wb.build(wheel);
  const gond: THREE.Mesh[] = [];
  for (let k = 0; k < 16; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.6), col(["#e8323a", "#f6c42a", "#2a7ae0", "#34b04a"][k % 4])); m.castShadow = true; m.receiveShadow = true; wheel.add(m); gond.push(m); }
  wheel.position.set(4, 13, -14); g.add(wheel);
  void refs;
  return (t: number) => { wheel.rotation.z = -0.08 * t; gond.forEach((m, k) => { const a = (k / 16) * Math.PI * 2 + wheel.rotation.z; m.position.set(11 * Math.cos(a - wheel.rotation.z), 11 * Math.sin(a - wheel.rotation.z) - 0.9, 0); m.rotation.z = -wheel.rotation.z; }); };
}

// ---------------- the horse farm ----------------
export function buildFarm(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  b.add(quad(V(-700, 0, 700), V(700, 0, 700), V(700, 0, -700), V(-700, 0, -700), 280, 280), lam("grassM", () => ({ map: rep(grassHD()) })));
  // the paddock fence (white rails), x -12..12, z -10..10
  const rail = col("#f4f2ea");
  const fence = (ax: number, az: number, cx: number, cz: number) => { const L = Math.hypot(cx - ax, cz - az), n = Math.ceil(L / 2.5); for (let i = 0; i <= n; i++) { const x = ax + ((cx - ax) * i) / n, z = az + ((cz - az) * i) / n; bx(b, rail, x - 0.08, 0, z - 0.08, x + 0.08, 1.45, z + 0.08); }
    for (const y of [0.55, 1.05, 1.38]) line(b, rail, V(ax, y, az), V(cx, y, cz), 0.05, 6); };
  fence(-12, 10, 12, 10); fence(-12, -10, 12, -10); fence(-12, -10, -12, 10); fence(12, -10, 12, 10);
  // the red barn with a gable roof and white X doors
  { const x = -6, z = -26, w = 7, d = 9, H = 6, bm = lam("barnM", () => ({ map: rep(barnTex()) }));
    bx(b, bm, x - w, 0, z - d, x + w, H, z + d, 6);
    const roof = new THREE.CylinderGeometry(0.01, w * 1.2, 4.2, 4, 1).rotateY(Math.PI / 4).scale(1.18, 1, (d * 1.12) / (w * 0.85)).translate(x, H + 2.1, z);
    b.add(roof, col("#4a4a52"));
    bx(b, col("#f4f2ea"), x - 2.5, 0, z + d, x + 2.5, 4.4, z + d + 0.08);
    for (const s2 of [-1, 1]) line(b, col("#b8322a"), V(x - 2.4, 0.1, z + d + 0.12), V(x + 2.4, 4.3, z + d + 0.12).setX(s2 < 0 ? x + 2.4 : x - 2.4).setY(4.3), 0.12, 6);
    line(b, col("#b8322a"), V(x - 2.4, 0.1, z + d + 0.12), V(x + 2.4, 4.3, z + d + 0.12), 0.12, 6); }
  // a farmhouse, trees, hay bales, distant hills
  { const x = 26, z = -30; bx(b, lam("fhM", () => ({ map: rep(plasterTex("fhT", "#f2ecdc")) })), x - 6, 0, z - 5, x + 6, 6, z + 5, 3); b.add(new THREE.CylinderGeometry(0.01, 7.6, 3.6, 4, 1).rotateY(Math.PI / 4).scale(1.1, 1, 0.8).translate(x, 7.8, z), col("#5a3a2a")); }
  for (const [x, z, s] of [[-24, -6, 1.4], [-28, 14, 1.2], [20, 18, 1.5], [30, 2, 1.3], [-40, -40, 1.6], [44, -46, 1.5], [8, -40, 1.3]] as const) tree(b, x, z, s, 0, "#4a8a3a");
  for (const [x, z] of [[16, -14], [18.5, -13], [17, -16.5]] as const) b.add(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 16).rotateZ(Math.PI / 2).translate(x, 0.75, z), col("#d8b860"));
  for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.25; b.add(new THREE.SphereGeometry(70 + 30 * (i % 3), 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).translate(Math.sin(a) * 380, -2, -Math.cos(a) * 380), col(["#6a9a4a", "#5a8a3a", "#7aa85a"][i % 3])); }
  b.build(g); void refs;
}

// ---------------- the lawyer's office ----------------
export function buildOffice(g: THREE.Group, refs: Refs, dayWin: THREE.MeshBasicMaterial[]) {
  const b = new Batch(); NO_BOTTOM.add(b);
  const H = 3.2, wall = lam("ofWallM", () => { const t = rep(plasterTex("ofWallT", "#e8dcc4")); t.repeat.set(3, 1); return { map: t }; });
  bx(b, lam("ofFloorM", () => ({ map: rep(planksHD()) })), -4, -0.2, -4, 4, 0, 4, 2);
  bx(b, wall, -4.2, 0, -4, -4, H, 4); bx(b, wall, 4, 0, -4, 4.2, H, 4); bx(b, wall, -4, 0, 4, 4, H, 4.2); bx(b, wall, -4, 0, -4.2, 4, H, -4);
  for (const [x0, z0, x1, z1] of [[-4, 3.9, 4, 4], [-4, -4, -3.9, 4], [3.9, -4, 4, 4], [-4, -4, 4, -3.9]] as const) bx(b, col("#5a3a22"), x0, 0, z0, x1, 0.9, z1);
  // the desk (top at 0.78), chair, a green banker's lamp, a phone; bookshelves on the east wall
  bx(b, col("#5a3420"), -1.1, 0.72, -0.55, 1.1, 0.8, 0.55); bx(b, col("#2e5a3a"), -1.0, 0.8, -0.45, 1.0, 0.81, 0.45);
  for (const sd of [-1, 1]) bx(b, col("#4a2a18"), sd * 1.05 - 0.4 * (sd > 0 ? 1 : 0), 0, -0.5, sd * 1.05 + 0.4 * (sd < 0 ? 1 : 0), 0.72, 0.5);
  bx(b, col("#2a1e1a"), -0.35, 0.45, 0.8, 0.35, 0.52, 1.3); bx(b, col("#2a1e1a"), -0.35, 0.52, 1.24, 0.35, 1.3, 1.32);
  b.add(new THREE.CylinderGeometry(0.03, 0.1, 0.36, 10).translate(0.75, 0.99, -0.25), col("#c8a040"));
  b.add(new THREE.CylinderGeometry(0.08, 0.2, 0.12, 12, 1, true).rotateZ(0.2).translate(0.72, 1.2, -0.25), dbl("#2e6a3a"));
  bx(b, col("#1e1e22"), -0.85, 0.81, -0.35, -0.55, 0.9, -0.15);
  bx(b, col("#5a3420"), 3.4, 0, -3, 3.95, 2.6, 2); for (let s2 = 0; s2 < 4; s2++) for (let j = 0; j < 14; j++) bx(b, col(["#8a2a2a", "#2a4a6a", "#3a5a3a", "#6a5a3a"][(s2 + j) % 4]), 3.45, 0.15 + s2 * 0.62, -2.9 + j * 0.33, 3.9, 0.66 + s2 * 0.62, -2.62 + j * 0.33);
  // the window wall (z 4) and the certificate's frame on the west wall (x -4)
  bx(b, col("#f4f0e4"), -1.6, 0.9, 3.86, 1.6, 2.7, 3.98);
  bx(b, col("#7a5a2a"), -4, 1.35, -1.55, -3.92, 2.65, 0.35);
  b.build(g);
  const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.1, 2.5) }); dayWin.push(wm);
  const w = plane(g, 3.0, 1.6, wm, 0, 1.8, 3.84, Math.PI); w.layers.set(NOINK);
  for (const dx of [-0.5, 0.5]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 0.04), col("#e8e0cc")); m.position.set(dx, 1.8, 3.82); g.add(m); }
  { const c = plane(g, 8, 8, col("#efe6d2"), 0, H, 0, 0, Math.PI / 2); c.castShadow = false; c.receiveShadow = false; } // ceiling: faces down, casts no shadow
  plane(g, 1.7, 1.2, lam("certM", () => ({ map: certTex() })), -3.9, 2.0, -0.6, Math.PI / 2);
  refs.nightGlows.push(glow(g, 0.7, 1.12, -0.25, 0.07, [7, 5.2, 2.4]));
}
export type { Refs };
