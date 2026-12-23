// "The Giant Penguin of Florida": the sets and vehicles (world.ts builds them and poses them per frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad } from "./build";
import { ctex, planksHD, water } from "./paint";
import { NOINK } from "./ink";
import { ROOM_X, SEA } from "./story";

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
export type Refs = { nightGlows: THREE.Mesh[]; waterTex: THREE.Texture[]; pins: THREE.Mesh[]; zones: Record<string, THREE.Group>; wins: THREE.MeshLambertMaterial[] };

// ---------------- painted textures ----------------
export const signTex = (key: string, lines: [string, number, string][], bg: string, w = 1024, h = 256, border = "", font = "serif") => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = Math.max(8, h * 0.05); g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
  g.textAlign = "center"; g.textBaseline = "middle";
  for (const [text, y, c] of lines) { const [txt, px] = text.split("|"); let s = +px; g.font = `bold ${s}px ${font}`; const tw = g.measureText(txt).width; if (tw > w * 0.86) { s = Math.floor((s * w * 0.86) / tw); g.font = `bold ${s}px ${font}`; } g.fillStyle = c; g.fillText(txt, w / 2, y * h); }
});
/** ground: a base colour with soft blotches, pebbles and wheel ruts (tiled every 8 m) */
const groundTex = (key: string, base: string, lo: string, hi: string, pebble: string) => ctex("gr" + key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = r() > 0.5 ? lo : hi; g.globalAlpha = 0.18 + 0.2 * r(); g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 110, 14 + r() * 50, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? pebble : hi; const s = 2 + r() * 6; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, s, s * 0.7, r() * 3, 0, 7); g.fill(); }
  g.strokeStyle = lo; g.globalAlpha = 0.25; g.lineWidth = 3;
  for (let i = 0; i < 40; i++) { const x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y + 10 * r(), x + 60 + r() * 50, y + 6); g.stroke(); }
  g.globalAlpha = 1;
});
const plankWall = () => lam("plankW", () => ({ map: rep(ctex("plankWT", 512, 512, (g, r) => { g.fillStyle = "#b09672"; g.fillRect(0, 0, 512, 512); for (let x = 0; x < 512; x += 64) { g.fillStyle = r() > 0.5 ? "rgba(255,240,210,.12)" : "rgba(60,36,20,.10)"; g.fillRect(x, 0, 64, 512); g.fillStyle = "rgba(50,28,16,.55)"; g.fillRect(x, 0, 4, 512); for (let k = 0; k < 3; k++) { g.fillStyle = "rgba(70,40,24,.25)"; g.fillRect(x + 12 + r() * 40, r() * 500, 3, 60); } } })) }));
/** wall above the open ceiling: the lens sees over the wall top there; it casts no shadow, so the room stays lit */
const overWall = (g: THREE.Object3D, o: number, c: string) => { plane(g, 9.2, 3, lam("ow" + c, () => ({ color: c })), o, 4.98, -3.9); };
const roomShell = (b: Batch, o: number) => {
  bx(b, lam("floorM", () => ({ map: rep(planksHD()) })), o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, 3); const w = plankWall();
  bx(b, w, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4, 2); bx(b, w, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4, 2); bx(b, w, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4, 2); bx(b, w, o - 4.8, 0, 4.4, o + 4.8, 3.4, 4.6, 2);
  bx(b, col("#7a5638"), o - 4.6, 0.9, -4, o + 4.6, 1.0, -3.92); bx(b, col("#6a4830"), o - 4.6, 0, -4, o + 4.6, 0.16, -3.93); bx(b, col("#5a3c28"), o - 4.8, 3.4, -4.2, o + 4.8, 3.5, 4.6); 
};
/** a painted ceiling: a plane casts no shadow, so the room stays lit, and has no hollow beams to flicker */
const ceiling = (g: THREE.Object3D, x: number, z0: number, z1: number, w: number) => { const t = rep(ctex("ceilT", 256, 256, (q) => { q.fillStyle = "#a8805c"; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { q.fillStyle = "rgba(60,34,24,.45)"; q.fillRect(i * 64, 0, 3, 256); } q.fillStyle = "#241726"; q.fillRect(0, 88, 256, 80); q.fillStyle = "#6e4630"; q.fillRect(0, 94, 256, 68); })).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 2, (z1 - z0) / 2.4); t.needsUpdate = true; plane(g, w, z1 - z0, lam(`ceil${w}${z0}`, () => ({ map: t, emissive: "#2a1810" })), x, 3.36, (z0 + z1) / 2, 0, Math.PI / 2); };
const plasterM = (k: string, c: string) => lam("pl" + k, () => ({ map: rep(ctex("plT" + k, 512, 512, (g, r) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,244,220,.09)" : "rgba(50,28,24,.07)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 40 + r() * 90, 20 + r() * 50, r() * 3, 0, 7); g.fill(); } })) }));
const INK = "#241726";
/** a painted flat background hill or far building card */
const flat = (g: THREE.Group, key: string, cw: number, ch: number, draw: (q: CanvasRenderingContext2D, r: () => number) => void, x: number, y: number, z: number, w: number, h: number, ry = 0) => { const m = plane(g, w, h, new THREE.MeshLambertMaterial({ map: ctex(key, cw, ch, draw), alphaTest: 0.5, side: THREE.DoubleSide }), x, y, z, ry); m.receiveShadow = false; return m; };
const GREEN = [["#3f8a48", "#2f7040", "#62ac52"], ["#4f9a4a", "#3a7c40", "#7cc058"], ["#357a50", "#28603f", "#58a05e"]], BROWN = [["#b08a48", "#8a6a38", "#cca860"], ["#9a8448", "#766236", "#b8a45c"], ["#a87840", "#80582e", "#c49a58"]];
const leafPal = (brown: boolean) => (brown ? BROWN : GREEN);
/** foliage: a painted mat of leaves on a flat base */
const leafM = (k: number, brown = false) => lam(`leaf${k % 3}${brown}`, () => ({ map: rep(ctex(`leafT${k % 3}${brown}`, 512, 512, (g, r) => {
  const [m, lo, hi] = leafPal(brown)[k % 3]; g.fillStyle = m; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 150; i++) { const x = r() * 512, y = r() * 512, a = r() * 6.3, L = 26 + r() * 26; g.fillStyle = r() > 0.5 ? lo : hi; g.globalAlpha = 0.75; for (const [dx, dy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { g.save(); g.translate(x + dx, y + dy); g.rotate(a); g.beginPath(); g.ellipse(0, 0, L, L * 0.42, 0, 0, 7); g.fill(); g.restore(); } } g.globalAlpha = 1; })) }));
const puff = (b: Batch, x: number, y: number, z: number, r: number, k: number, brown = false, sy = 0.82) => { const g = new THREE.IcosahedronGeometry(r, 2), p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = 1 + 0.1 * Math.sin((X * 3.1) / r + k) * Math.sin((Y * 3.7) / r + k * 2) * Math.sin((Z * 3.3) / r + 1); p.setXYZ(i, X * n, Y * n * sy, Z * n); }
  g.computeVertexNormals(); const nz = g.getAttribute("normal") as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)); nz.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); }
  b.add(g.rotateY(k * 1.3).translate(x, y, z), leafM(k, brown)); };
const tree = (b: Batch, x: number, y: number, z: number, s: number, k: number, brown = false) => { const lx = 0.5 * s * (hash(k, 3) - 0.5); line(b, col("#6e4a34"), V(x, y - 0.3, z), V(x + lx, y + 2.2 * s, z), 0.16 * s, 7); for (const [dx, dy, dz, r] of [[0, 2.9, 0, 1.25], [-0.9, 2.3, 0.35, 0.85], [0.95, 2.4, -0.3, 0.9]] as const) puff(b, x + lx + dx * s, y + dy * s, z + dz * s, r * s, k + Math.round(dx), brown); };
/** a coconut palm: a curved trunk and eight folded, drooping fronds */
const palm = (b: Batch, x: number, y: number, z: number, h: number, lean: number, k: number, brown = false) => {
  const P: THREE.Vector3[] = []; for (let i = 0; i <= 6; i++) { const u = i / 6; P.push(V(x + lean * u * u, y - 0.2 + (h + 0.2) * u, z + 0.25 * lean * Math.sin(k) * u * u)); }
  for (let i = 0; i < 6; i++) line(b, col("#9a7450"), P[i], P[i + 1], 0.17 - 0.014 * i, 7);
  const c = P[6], L = 0.4 * h + 0.9, m = dbl(brown ? "#b89a50" : ["#4c9a48", "#5aa850", "#3f8a4a"][k % 3]), m2 = dbl(brown ? "#94783c" : ["#3a7e40", "#448a44", "#327244"][k % 3]);
  for (let j = 0; j < 8; j++) { const a = (j * Math.PI) / 4 + k, dx = Math.cos(a), dz = Math.sin(a), up = 0.42 + 0.2 * hash(j, k), N = 6, C: THREE.Vector3[] = [], w: number[] = [];
    for (let i = 0; i <= N; i++) { const u = i / N; C.push(V(c.x + dx * L * u, c.y + L * (up * u - (brown ? 1.25 : 0.95) * u * u), c.z + dz * L * u)); w.push(L * 0.17 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88))); }
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const e = (q: number) => V(C[q].x - dz * w[q] * s, C[q].y - 0.45 * w[q], C[q].z + dx * w[q] * s); b.add(quad(C[i], e(i), e(i + 1), C[i + 1]), s > 0 ? m : m2); } }
  for (let j = 0; j < 3; j++) b.add(new THREE.SphereGeometry(0.17, 9, 7).translate(c.x + 0.24 * Math.cos(j * 2.1), c.y - 0.2, c.z + 0.24 * Math.sin(j * 2.1)), col("#7a5230"));
};
const rock = (b: Batch, x: number, y: number, z: number, s: number, i: number) => b.add(new THREE.DodecahedronGeometry(s, 0).scale(1.2, 0.8, 1).rotateY(6 * hash(i, 3)).translate(x, y, z), col(["#8c8088", "#786e7a", "#9a8e90"][i % 3]));
const sea = (g: THREE.Group, refs: Refs, tint: string) => { const b = new Batch(), E = 1500; const m = lam("sea" + tint, () => { const wt = rep(water()); wt.repeat.set(1, 1); if (!refs.waterTex.includes(wt)) refs.waterTex.push(wt); return { map: wt, color: tint }; }); b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 130, 130), m); b.build(g, false); };
const TROPIC = "#a8f2dc";
const sandM = () => lam("sandM", () => ({ map: rep(groundTex("sand", "#f0d8a0", "#d8b880", "#fbeec8", "#c8a878")) }));
const wetM = () => lam("wetM", () => ({ map: rep(groundTex("wet", "#d0b482", "#b89c70", "#dcc490", "#a88c64")) }));
const stripeT = (k: string, a: string, b2: string, n = 8) => ctex("st" + k, 256, 64, (q) => { for (let i = 0; i < n; i++) { q.fillStyle = i % 2 ? b2 : a; q.fillRect((i * 256) / n, 0, 256 / n + 1, 64); } });
const stripeM = (k: string, a: string, c: string, n = 8) => lam("stm" + k, () => ({ map: stripeT(k, a, c, n), side: THREE.DoubleSide }));
const parasol = (b: Batch, x: number, z: number, h: number, k: number) => { const C = [["#e8503c", "#fbf4e4"], ["#2f8ac0", "#fbf4e4"], ["#f0b030", "#fbf4e4"], ["#3fa078", "#fbf4e4"]][k % 4]; line(b, col("#f4ecd8"), V(x, 0, z), V(x + 0.12, h, z), 0.035, 7); b.add(new THREE.ConeGeometry(1.35, 0.62, 16, 1, true).rotateZ(-0.06).translate(x + 0.12, h, z), stripeM("ps" + k % 4, C[0], C[1], 16)); b.add(new THREE.SphereGeometry(0.06, 8, 6).translate(x + 0.14, h + 0.34, z), col(C[0])); };
const towel = (b: Batch, x: number, z: number, k: number) => bx(b, stripeM("tw" + (k % 3), ["#e8503c", "#2f8ac0", "#f0b030"][k % 3], "#fbf4e4", 6), x - 0.5, 0, z - 0.9, x + 0.5, 0.05, z + 0.9);
const hut = (b: Batch, x: number, z: number, w: number, h: number, d: number, wall: string, roof: string) => { bx(b, col(wall), x - w / 2, 0, z - d, x + w / 2, h, z); const e = 0.45, P = (X: number, Y: number, Z: number) => V(X, h + Y, Z), m = x, z0 = z - d - e, z1 = z + e, a = x - w / 2 - e, c = x + w / 2 + e, rh = w * 0.3; b.add(quad(P(a, -0.1, z1), P(m, rh, z1), P(m, rh, z0), P(a, -0.1, z0)), dbl(roof)); b.add(quad(P(m, rh, z1), P(c, -0.1, z1), P(c, -0.1, z0), P(m, rh, z0)), dbl(roof)); const t = new THREE.BufferGeometry(); t.setAttribute("position", new THREE.Float32BufferAttribute([x - w / 2, h, z, x + w / 2, h, z, m, h + rh - 0.3, z], 3)); t.computeVertexNormals(); b.add(t, col(wall)); };

// ---------------- Clearwater Beach ----------------
export function buildBeach(g: THREE.Group, refs: Refs) {
  const w = new THREE.Group(); w.position.y = SEA; g.add(w); sea(w, refs, TROPIC);
  const b = new Batch(), X0 = -120, X1 = 120;
  b.add(quad(V(X0, 0, 40), V(X1, 0, 40), V(X1, 0, -7), V(X0, 0, -7), 30, 6), sandM());
  b.add(quad(V(X0, 0, -7), V(X1, 0, -7), V(X1, -1.4, -13), V(X0, -1.4, -13), 30, 0.75), wetM());
  // the long timber pier with its pavilion, out to the left
  const pl = lam("pierP", () => ({ map: rep(planksHD()) })), post = col("#7a5a40"); bx(b, pl, -14.4, 1.5, -60, -10.6, 1.75, -3.5, 3); for (let z = -4.5; z > -60; z -= 4.2) for (const x of [-14, -11]) b.add(new THREE.CylinderGeometry(0.17, 0.19, 3.6, 9).translate(x, -0.3, z), post);
  for (const x of [-14.3, -10.7]) { bx(b, col("#f4ecd8"), x - 0.05, 2.62, -60, x + 0.05, 2.74, -3.5); for (let z = -3.6; z > -60; z -= 2.8) bx(b, col("#f4ecd8"), x - 0.05, 1.75, z - 0.05, x + 0.05, 2.62, z + 0.05); }
  bx(b, col("#f6e0b8"), -16.2, 1.75, -66, -8.8, 5.2, -60); { const P = (x: number, y: number, z: number) => V(x, y, z), r = dbl("#e07048"); b.add(quad(P(-17, 5.1, -59.4), P(-8, 5.1, -59.4), P(-11, 7.4, -63), P(-14, 7.4, -63)), r); b.add(quad(P(-17, 5.1, -66.6), P(-17, 5.1, -59.4), P(-14, 7.4, -63), P(-14, 7.4, -63)), r); b.add(quad(P(-8, 5.1, -59.4), P(-8, 5.1, -66.6), P(-11, 7.4, -63), P(-11, 7.4, -63)), r); } bx(b, col("#3c5a78"), -14.4, 2.2, -59.98, -10.6, 4.4, -59.8);
  // palms framing the sand, a green headland and keys on the horizon
  for (const [x, z, h, l] of [[-7.6, -5.2, 6.4, 1.5], [8.6, -5.4, 6.8, -1.6], [11, -3.4, 5.6, -1.2], [-18, -4, 6.6, 1.4], [20, -4.6, 7, -1.4], [26.2, -5.4, 6.2, 1.2], [35, -5.2, 6.8, -1.5], [44, -4, 6.4, 1.3]] as const) palm(b, x, -0.05, z, h, l, Math.round(x + 40));
  for (const [x, z, r] of [[40, -130, 24], [70, -140, 30], [-70, -150, 34], [-110, -140, 30]] as const) { b.add(new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, 0, 1.5708).scale(r, r * 0.17, 10).translate(x, SEA, z), col("#5f9a68")); b.add(new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, 0, 1.5708).scale(r * 1.12, 1.0, 12).translate(x, SEA, z), col("#f0dcae")); for (let i = 0; i < 6; i++) palm(b, x + (i - 2.5) * r * 0.24, r * 0.1, z + 4, 6 + 2 * hash(i, 2), i % 2 ? 1.4 : -1.4, i); }
  // the hotel cottage of shot 7
  hut(b, 30, -4.6, 4.6, 2.9, 3, "#f4a898", "#4f9a9a"); bx(b, col("#fbf4e4"), 29.35, 0, -4.6, 30.65, 2.42, -4.44); bx(b, col("#3c8a94"), 29.5, 0, -4.44, 30.5, 2.28, -4.34); b.add(new THREE.SphereGeometry(0.06, 8, 6).translate(30.36, 1.1, -4.3), col("#f0c84a")); for (const s of [-1, 1]) { bx(b, col("#fbf4e4"), 30 + s * 1.5 - 0.52, 1.0, -4.6, 30 + s * 1.5 + 0.52, 2.2, -4.48); bx(b, col("#7cc4dc"), 30 + s * 1.5 - 0.42, 1.1, -4.48, 30 + s * 1.5 + 0.42, 2.1, -4.4); bx(b, col("#fbf4e4"), 30 + s * 1.5 - 0.03, 1.1, -4.4, 30 + s * 1.5 + 0.03, 2.1, -4.36); bx(b, col("#c86a4a"), 30 + s * 1.5 - 0.5, 0.0, -4.4, 30 + s * 1.5 + 0.5, 0.34, -4.0); for (let k = 0; k < 4; k++) puff(b, 30 + s * 1.5 - 0.36 + 0.24 * k, 0.44, -4.2, 0.19, k + 1); }
  b.build(g);
  // the day crowd's things
  const c = new THREE.Group(); g.add(c); refs.zones.crowd = c; const d = new Batch(); for (const [x, z, k] of [[-3.9, -5.4, 1], [4.3, -5.2, 0], [-5.8, -2.6, 2], [6.6, -3.0, 3], [-16.7, -4.6, 0], [-13.2, -4.9, 1], [-21, -5, 3], [15.5, -4.8, 2]] as const) { parasol(d, x, z, 2.35, k); towel(d, x + 0.7, z + 0.5, k); } for (const [x, z, r] of [[2.7, -5.7, 0.2], [-2.6, -5.9, 0.18]] as const) d.add(new THREE.SphereGeometry(r, 14, 10).translate(x, r, z), col("#e8503c")); d.build(c);
  const sg = new THREE.Group(); g.add(sg); refs.zones.sign = sg; const e = new Batch(); for (const x of [1.35, 4.05]) line(e, col("#f4ecd8"), V(x, -4, -6.3), V(x, 2.5, -6.3), 0.07, 8); bx(e, col("#fbf4e4"), 1.1, 1.5, -6.3, 4.3, 2.6, -6.2); e.build(sg); plane(sg, 3.04, 0.94, lam("cwS", () => ({ map: signTex("cwT", [["CLEARWATER|230", 0.36, "#fbf4e4"], ["BEACH|190", 0.74, "#f8d060"]], "#2f7a9a", 1024, 316, "#f8d060", "sans-serif") })), 2.7, 2.05, -6.1);
}
// ---------------- the bay with the causeway bridge ----------------
export function buildBay(g: THREE.Group, refs: Refs) {
  sea(g, refs, TROPIC); const b = new Batch(), con = col("#e4d8c4"), sh = col("#b8aa9c"), Z = -26;
  bx(b, con, -140, 4.0, Z - 3, 140, 4.7, Z + 3); bx(b, sh, -140, 3.6, Z - 2.4, 140, 4.0, Z + 2.4); for (let x = -136; x < 140; x += 8) { bx(b, con, x - 0.9, -1, Z - 2.2, x + 0.9, 3.6, Z + 2.2); bx(b, sh, x - 1.2, -1, Z - 2.5, x + 1.2, 0.7, Z + 2.5); }
  for (const z of [Z + 2.9]) { bx(b, con, -140, 5.35, z - 0.1, 140, 5.55, z + 0.1); for (let x = -139; x < 140; x += 2) bx(b, con, x - 0.12, 4.7, z - 0.08, x + 0.12, 5.35, z + 0.08); }
  for (const [x, z, r] of [[-46, -95, 26], [40, -105, 30], [100, -90, 24], [-110, -100, 28], [4, -150, 34]] as const) { b.add(new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, 0, 1.5708).scale(r * 1.1, 1.0, 12).translate(x, 0, z), col("#f0dcae")); b.add(new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, 0, 1.5708).scale(r, r * 0.15, 10).translate(x, 0, z), col("#5f9a68")); for (let i = 0; i < 8; i++) (i % 2 ? palm(b, x + (i - 3.5) * r * 0.2, r * 0.1, z + 5, 6 + 3 * hash(i, 2), i % 4 ? 1.4 : -1.4, i) : puff(b, x + (i - 3.5) * r * 0.2, r * 0.12 + 1.2, z + 4, 3, i)); }
  for (const [x, z, k] of [[-12, -60, 0], [26, -70, 1], [-60, -58, 2], [70, -56, 0]] as const) { b.add(new THREE.SphereGeometry(1, 16, 8, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(2.6, 0.8, 0.9).translate(x, 0.6, z), dbl("#fbf4e4")); line(b, col("#a87440"), V(x, 0.4, z), V(x, 6.4, z), 0.07, 6); const T = new THREE.BufferGeometry(); T.setAttribute("position", new THREE.Float32BufferAttribute([x + 0.15, 1.1, z, x + 2.6, 1.1, z, x + 0.15, 6.2, z, x - 0.15, 1.1, z, x - 0.15, 5.2, z, x - 1.9, 1.1, z], 3)); T.computeVertexNormals(); b.add(T, dbl(["#fbf4e4", "#f0a040", "#e8503c"][k])); }
  b.build(g);
}
// ---------------- the river: green jungle from the air ----------------
export function buildRiver(g: THREE.Group, refs: Refs) {
  sea(g, refs, "#8adcc0"); const b = new Batch(), bank = lam("bankM", () => ({ map: rep(groundTex("bank", "#7aa850", "#5e8c42", "#98bc66", "#5a7a40")) })), mud = col("#d8bc84");
  const cx = (z: number) => 5 * Math.sin(z * 0.07 + 0.9); for (let z = 30; z > -170; z -= 5) for (const s of [-1, 1]) { const a = cx(z) + s * 7.5, c = cx(z - 5) + s * 7.5, far = s * 220; const Q = (x0: number, y0: number, x1: number, y1: number, m: THREE.Material) => { const A = V(a + x0, y0, z), B2 = V(c + x0, y0, z - 5), C = V(x1 === 999 ? far : c + x1, y1, z - 5), D2 = V(x1 === 999 ? far : a + x1, y1, z); b.add(s > 0 ? quad(A, D2, C, B2, x1 === 999 ? 24 : 1, 1) : quad(D2, A, B2, C, x1 === 999 ? 24 : 1, 1), m); }; Q(0, -0.6, s * 1.4, 0.55, mud); Q(s * 1.4, 0.55, 999, 0.6, bank); }
  for (let i = 0; i < 260; i++) { const z = 22 - 170 * hash(i, 1), s = i % 2 ? 1 : -1, d = 10.6 + 44 * hash(i, 2) ** 1.6, x = cx(z) + s * d; if (z > 4 && Math.abs(x) < 12) continue; if (i % 4 === 1) palm(b, x, 0.5, z, 5.5 + 3 * hash(i, 3), -s * 1.5, i); else if (i % 4 === 2) tree(b, x, 0.6, z, 1.6 + 0.6 * hash(i, 4), i); else puff(b, x, 1.4, z, 2.0 + 1.3 * hash(i, 5), i); }
  b.build(g);
}
// ---------------- rooms: the radio studio, Auto Electric, the police station, the press room ----------------
const lampD = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number, c = "#3f6a4a") => { line(b, col("#2a2420"), V(x, y + 0.3, z), V(x, 3.4, z), 0.014, 4); b.add(new THREE.ConeGeometry(0.34, 0.24, 16, 1, true).translate(x, y + 0.24, z), dbl(c)); refs.nightGlows.push(glow(g, x, y + 0.08, z, 0.1, [8, 5, 2])); };
const shell = (b: Batch, o: number, wall: THREE.Material, trim: string) => { bx(b, lam("floorM", () => ({ map: rep(planksHD()) })), o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, 3); bx(b, wall, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4, 2); bx(b, wall, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4, 2); bx(b, wall, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4, 2); bx(b, wall, o - 4.8, 0, 4.4, o + 4.8, 3.4, 4.6, 2); bx(b, col(trim), o - 4.6, 0, -4, o + 4.6, 0.9, -3.94); bx(b, col("#5a3c28"), o - 4.6, 0.9, -4, o + 4.6, 0.99, -3.9); };
export function buildRooms(g: THREE.Group, refs: Refs) {
  const b = new Batch(); NO_BOTTOM.add(b);
  { const o = ROOM_X[0]; // radio: padded wall, ON AIR lamp, a clock, a desk
    shell(b, o, plasterM("ra", "#5a4a74"), "#42365a"); const pad = [col("#7a5a8c"), col("#8c6a9c")]; for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) bx(b, pad[(i + k) % 2], o - 3.4 + i * 0.86, 1.05 + 0.76 * k, -4, o - 2.6 + i * 0.86, 1.75 + 0.76 * k, -3.88);
    bx(b, col("#2a2430"), o - 0.98, 2.42, -3.88, o - 0.02, 2.86, -3.74); { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.36), new THREE.MeshBasicMaterial({ map: signTex("onairT", [["ON AIR|180", 0.55, "#fff4d8"]], "#e0362c", 640, 262, "", "sans-serif"), fog: false })); m.position.set(o - 0.5, 2.64, -3.72); m.layers.set(NOINK); g.add(m); }
    bx(b, col("#8a5a34"), o - 2.2, 0.86, -1.5, o + 2.2, 0.96, -0.72); bx(b, col("#6e4428"), o - 2.1, 0, -1.4, o + 2.1, 0.86, -1.3); bx(b, col("#3a3444"), o + 1.5, 0.96, -3.7, o + 2.9, 2.4, -3.2); for (let i = 0; i < 6; i++) b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 16).rotateX(Math.PI / 2).translate(o + 1.78 + (i % 3) * 0.42, 2.1 - 0.42 * Math.floor(i / 3), -3.17), col("#f0e0b0")); lampD(b, g, refs, o + 1.0, 2.42, -2.6, "#a8443a"); }
  { const o = ROOM_X[1]; // Auto Electric
    shell(b, o, plasterM("sh", "#c89a5c"), "#5a7a74"); bx(b, col("#8a5a34"), o - 2.4, 0.84, -2.0, o + 2.4, 0.96, -1.15); bx(b, col("#6e4428"), o - 2.3, 0, -1.9, o - 2.14, 0.84, -1.74); bx(b, col("#6e4428"), o + 2.14, 0, -1.9, o + 2.3, 0.84, -1.74); bx(b, col("#7a4e2e"), o - 2.3, 0.62, -1.28, o + 2.3, 0.84, -1.2);
    // shelves of coils, batteries and tins
    for (const y of [1.62, 2.28]) bx(b, col("#7a4e2e"), o - 4.3, y, -4, o - 1.5, y + 0.07, -3.5); for (let i = 0; i < 6; i++) { const x = o - 4.1 + i * 0.45; b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.32, 14).translate(x, 1.85, -3.72), col(["#c8503c", "#3c7a8c", "#d8a038"][i % 3])); if (i % 2 === 0) { bx(b, col("#33303c"), x - 0.02, 2.35, -3.9, x + 0.5, 2.68, -3.55); bx(b, col("#c8503c"), x + 0.06, 2.68, -3.76, x + 0.14, 2.75, -3.68); bx(b, col("#3c7a8c"), x + 0.32, 2.68, -3.76, x + 0.4, 2.75, -3.68); } }
    { const ae = new THREE.Group(); g.add(ae); refs.zones.shop = ae; plane(ae, 1.66, 0.45, lam("aeS", () => ({ map: signTex("aeT", [["AUTO ELECTRIC|150", 0.55, "#fbf4e4"]], "#a83a2e", 1024, 276, "#f8d060", "sans-serif") })), o + 0.05, 2.7, -3.88); }
    plane(g, 2.3, 1.7, lam("peg", () => ({ map: ctex("pegT", 768, 568, (q, r) => { q.fillStyle = "#a87c4c"; q.fillRect(0, 0, 768, 568); q.fillStyle = "rgba(50,28,16,.35)"; for (let y = 20; y < 568; y += 40) for (let x = 20; x < 768; x += 40) { q.beginPath(); q.arc(x, y, 4, 0, 7); q.fill(); } q.lineCap = "round"; const W = (x: number, y: number, h: number, c: string, w: number) => { for (const [cc, ww] of [[INK, w + 9], [c, w]] as const) { q.strokeStyle = cc; q.lineWidth = ww; q.beginPath(); q.moveTo(x, y); q.lineTo(x, y + h); q.stroke(); } }; for (let i = 0; i < 6; i++) { const x = 80 + i * 120, h = 150 + 60 * r(); W(x, 80, h, "#b8c0cc", 18); q.fillStyle = "#b8c0cc"; q.strokeStyle = INK; q.lineWidth = 5; q.beginPath(); q.arc(x, 80, 30, 0.7, 5.6); q.lineTo(x, 80); q.closePath(); q.fill(); q.stroke(); } for (let i = 0; i < 5; i++) { const x = 110 + i * 140; W(x, 360, 80, "#c8503c", 26); W(x, 450, 70, "#b8c0cc", 9); } q.strokeStyle = INK; q.lineWidth = 12; q.strokeRect(6, 6, 756, 556); }) })), o + 2.75, 1.95, -3.88);
    b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 22).rotateX(Math.PI / 2).translate(o - 3.7, 0.42, -3.3), col("#2a2832")); b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 18).rotateX(Math.PI / 2).translate(o - 3.7, 0.42, -3.29), col("#c8ccd6")); lampD(b, g, refs, o - 0.95, 2.4, -2.5); }
  { const o = ROOM_X[2]; // police station
    shell(b, o, plasterM("po", "#8aa8a0"), "#4a6a74"); bx(b, col("#7a4e2e"), o - 1.75, 0.98, -4, o + 1.25, 3.2, -3.9); bx(b, col("#c89a5c"), o - 1.65, 1.08, -3.94, o + 1.15, 3.1, -3.86); bx(b, col("#5a6a7a"), o + 1.8, 0, -4, o + 2.8, 1.9, -3.3); for (let k = 0; k < 3; k++) { bx(b, col("#6c7e90"), o + 1.86, 0.1 + 0.6 * k, -3.3, o + 2.74, 0.62 + 0.6 * k, -3.26); bx(b, col("#e8c860"), o + 2.18, 0.34 + 0.6 * k, -3.26, o + 2.42, 0.4 + 0.6 * k, -3.22); } lampD(b, g, refs, o + 1.6, 2.5, -2.7); }
  { const o = ROOM_X[3]; // press room: a red curtain, a long paper chart
    shell(b, o, plasterM("pr", "#a8564c"), "#6a3a34"); for (let i = 0; i < 26; i++) b.add(new THREE.CylinderGeometry(0.19, 0.19, 3.4, 10).translate(o - 4.4 + 0.35 * i, 1.7, -3.86), col(i % 2 ? "#b8443c" : "#a03a34")); lampD(b, g, refs, o + 1.35, 2.6, -2.4, "#c8a040"); }
  b.build(g);
  for (const [k, o] of ROOM_X.entries()) { const m = plane(g, 40, 3, lam("ov" + k, () => ({ color: ["#3a3050", "#8a683c", "#5c7670", "#6e342e"][k] })), o, 4.9, -4.02); m.scale.x = 0.23; }
}
// ---------------- things that move ----------------
export type Kind = "cub" | "boat" | "car" | "deck";
export const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), lights: THREE.Mesh[] = [];
  if (kind === "cub") { // a little high-wing trainer, nose along +z; the cabin side is open so the two heads show
    const y = col("#f4c030"), dk = col("#33303c"), rd = col("#d8402c"), gl = col("#c8ccd6"); bx(b, y, -0.5, 0.0, -0.95, 0.5, 0.72, 1.5); bx(b, y, -0.42, 0.05, 1.5, 0.42, 0.66, 2.2); bx(b, dk, -0.3, 0.12, 2.2, 0.3, 0.56, 2.3);
    { const T = (z0: number, w0: number, y0: number, t0: number, z1: number, w1: number, y1: number, t1: number) => { const P = [V(-w0, y0, z0), V(w0, y0, z0), V(w0, t0, z0), V(-w0, t0, z0), V(-w1, y1, z1), V(w1, y1, z1), V(w1, t1, z1), V(-w1, t1, z1)]; for (const [a, c, d, e] of [[1, 5, 6, 2], [4, 0, 3, 7], [3, 2, 6, 7], [0, 4, 5, 1], [5, 4, 7, 6]]) b.add(quad(P[a], P[c], P[d], P[e]), y); }; T(-0.95, 0.5, 0.0, 0.72, -4.1, 0.1, 0.34, 0.66); }
    bx(b, y, -2.7, 1.72, -0.35, 5.0, 1.88, 1.15); bx(b, rd, -2.72, 1.7, 1.15, 5.02, 1.9, 1.24); for (const x of [-0.5, 0.42]) for (const z of [-0.93, 1.38]) bx(b, y, x, 0.72, z, x + 0.08, 1.72, z + 0.08); line(b, dk, V(0.5, 0.1, 0.4), V(2.9, 1.74, 0.4), 0.045, 6);
    bx(b, y, -1.5, 0.6, -4.3, 1.5, 0.68, -3.6); bx(b, rd, -0.05, 0.62, -4.4, 0.05, 1.6, -3.7); bx(b, dk, -0.51, 0.34, -0.9, -0.5, 0.44, 1.5); bx(b, dk, 0.5, 0.34, -0.9, 0.53, 0.44, 2.1);
    for (const s of [-1, 1]) { line(b, dk, V(s * 0.4, 0.05, 1.1), V(s * 0.75, -0.5, 1.1), 0.05, 6); b.add(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 18).rotateZ(Math.PI / 2).translate(s * 0.8, -0.55, 1.1), dk); b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.21, 14).rotateZ(Math.PI / 2).translate(s * 0.8, -0.55, 1.1), gl); }
    b.add(new THREE.ConeGeometry(0.14, 0.3, 12).rotateX(Math.PI / 2).translate(0, 0.35, 2.45), rd); const pd = new THREE.Mesh(new THREE.CircleGeometry(1.05, 28), new THREE.MeshBasicMaterial({ color: "#f4ecd8", transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })); pd.position.set(0, 0.35, 2.42); pd.layers.set(NOINK); g.add(pd); }
  else if (kind === "boat") { // a wooden rowing boat along +z
    b.add(new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(0.78, 0.62, 2.1).translate(0, 0.52, 0), dbl("#e8dcc4")); b.add(new THREE.CylinderGeometry(1, 1, 0.05, 30).scale(0.68, 1, 1.9).translate(0, 0.12, 0), col("#8a5a34")); b.add(new THREE.TorusGeometry(1, 0.06, 6, 44).rotateX(Math.PI / 2).scale(0.8, 1.2, 2.12).translate(0, 0.53, 0), col("#c8503c")); for (const z of [-0.95, 0.75]) bx(b, col("#a87038"), -0.68, 0.36, z - 0.16, 0.68, 0.43, z + 0.16); }
  else if (kind === "deck") { const w = col("#c88a4a"); for (const x of [-0.52, 0.46]) { line(b, w, V(x + 0.03, 0.02, 0.62), V(x + 0.03, 1.62, -0.62), 0.035, 7); line(b, w, V(x + 0.03, 0.02, -0.5), V(x + 0.03, 0.72, 0.5), 0.035, 7); } b.add(quad(V(-0.46, 0.45, 0.36), V(0.46, 0.45, 0.36), V(0.46, 1.6, -0.58), V(-0.46, 1.6, -0.58)), stripeM("dk" + paint, paint, "#fbf4e4", 8)); }
  else if (kind === "car") { // a small upright 1940s saloon, built along +z, open windows; paint "x#rrggbb" = police car with a sign
    const body = col(paint.slice(-7)), chrome = col("#d8dce4"), dark = col("#2a2a32"), tyre = col("#1f1f24");
    const wheel = (x: number, z: number, r: number) => { b.add(new THREE.CylinderGeometry(r, r, 0.2, 16).rotateZ(Math.PI / 2).translate(x, r, z), tyre); b.add(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.23, 12).rotateZ(Math.PI / 2).translate(x, r, z), chrome); };
    bx(b, body, -0.82, 0.34, -1.95, 0.82, 1.0, 0.78); bx(b, body, -0.56, 0.34, 0.78, 0.56, 1.06, 1.95); bx(b, body, -0.82, 0.34, 0.78, -0.56, 0.72, 1.9); bx(b, body, 0.56, 0.34, 0.78, 0.82, 0.72, 1.9);
    bx(b, dark, -0.7, 0.04, -1.9, 0.7, 0.36, 1.2); bx(b, col("#4a3430"), -0.74, 1.0, -1.0, 0.74, 1.03, 0.74); bx(b, col("#8a5a44"), -0.7, 1.0, -1.15, 0.7, 1.4, -1.02); bx(b, body, -0.78, 1.68, -1.35, 0.78, 1.8, 0.62); bx(b, body, -0.78, 1.0, -1.95, 0.78, 1.12, -1.2);
    for (const x of [-0.78, 0.71]) for (const z of [-1.35, -0.28, 0.55]) bx(b, body, x, 1.0, z, x + 0.07, 1.7, z + 0.07);
    for (const s of [-1, 1]) { bx(b, body, s * 0.8 - 0.12, 0.5, 1.0, s * 0.8 + 0.12, 0.78, 1.86); bx(b, body, s * 0.84 - 0.09, 0.5, -1.75, s * 0.84 + 0.09, 0.8, -0.95); bx(b, dark, s * 0.86 - 0.08, 0.3, -0.9, s * 0.86 + 0.08, 0.36, 0.98); }
    bx(b, chrome, -0.3, 0.46, 1.95, 0.3, 0.98, 1.99); for (let k = 0; k < 4; k++) bx(b, dark, -0.23 + 0.13 * k, 0.5, 1.99, -0.17 + 0.13 * k, 0.94, 2.02); bx(b, chrome, -0.92, 0.32, 2.0, 0.92, 0.44, 2.1); bx(b, chrome, -0.92, 0.32, -2.1, 0.92, 0.44, -1.97);
    b.add(new THREE.TorusGeometry(0.17, 0.025, 6, 16).rotateX(-0.9).translate(-0.36, 1.12, 0.42), dark);
    wheel(-0.76, 1.35, 0.35); wheel(0.76, 1.35, 0.35); wheel(-0.76, -1.35, 0.35); wheel(0.76, -1.35, 0.35);
    for (const x of [-0.68, 0.68]) { b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 14).rotateX(Math.PI / 2).translate(x, 0.84, 1.88), chrome); const l = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), glowM(1.6, 1.4, 0.9)); l.position.set(x, 0.84, 1.97); l.layers.set(NOINK); g.add(l); lights.push(l); }
    for (const x of [-0.6, 0.6]) bx(b, col("#c8323a"), x - 0.08, 0.6, -2.0, x + 0.08, 0.72, -1.95);
    if (paint[0] === "x") { bx(b, col("#f4f0e4"), -0.5, 1.8, -0.4, 0.5, 2.06, -0.2); plane(g, 0.98, 0.24, lam("polS", () => ({ map: signTex("polT", [["POLICE|150", 0.55, "#24304e"]], "#f4f0e4", 768, 190, "", "sans-serif") })), 0, 1.93, -0.17); } }
  b.build(g); return { g, lights };
};
