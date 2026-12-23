// "The Warship That Became an Island": the sets and vehicles (world.ts builds them and poses them per frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad } from "./build";
import { ctex, water, planksHD, grassHD, facadeHD } from "./paint";
import { NOINK } from "./ink";
import { ROOM_X, SL, SB, DK, BD, PH, JETTY, SAND } from "./story";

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
export type Refs = { nightGlows: THREE.Mesh[]; waterTex: THREE.Texture[]; pins: THREE.Mesh[]; zones: Record<string, THREE.Group> };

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
type HullOpts = { L: number; B: number; deck: number; keel: number; top: string; wale: string; wood: string; bottom: string; stern: THREE.Material; cap: string };
const hullTex = (key: string, top: string, wale: string, wood: string, bottom: string) => ctex("hull" + key, 256, 512, (g, r) => {
  for (let y = 0; y < 512; y++) {
    const dt = Math.abs(y / 512 - 0.5) * 2;
    g.fillStyle = dt > 0.9 ? top : dt > 0.84 ? wale : dt > 0.78 ? top : dt > 0.72 ? wale : dt > 0.46 ? wood : bottom;
    g.fillRect(0, y, 256, 1);
  }
  g.globalAlpha = 0.25; g.fillStyle = "#1a1210";
  for (let y = 0; y < 512; y += 11) { const dt = Math.abs(y / 512 - 0.5) * 2; if (dt > 0.46 && dt < 0.72) g.fillRect(0, y, 256, 2); }
  for (let i = 0; i < 70; i++) { const y = r() * 512, dt = Math.abs(y / 512 - 0.5) * 2; if (dt > 0.46 && dt < 0.72) g.fillRect(r() * 256, y, 2, 10); }
  g.globalAlpha = 1;
});
const hull = (b: Batch, o: HullOpts) => {
  const { L, B, deck, keel } = o, NL = 28, NJ = 18, n = 2.6;
  const wOf = (s: number) => (s > 0.62 ? (B / 2) * Math.sqrt(Math.max(0, 1 - ((s - 0.62) / 0.38) ** 2)) : (B / 2) * (1 - 0.3 * ((0.62 - s) / 0.62) ** 2));
  const topOf = (s: number) => deck + 0.55 + 0.7 * (Math.abs(s - 0.5) * 2) ** 2.5;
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
  // the transom (stern face) as a fan
  const tp: number[] = [], tu: number[] = [], cy = (topOf(0) + botOf(0)) / 2;
  for (let j = 0; j < NJ; j++) { const [x0, y0] = sec(0, j), [x1, y1] = sec(0, j + 1); tp.push(0, cy, -L / 2, x0, y0, -L / 2, x1, y1, -L / 2); tu.push(0.5, 0.5, 0.5 + x0 / B, (y0 - botOf(0)) / (topOf(0) - botOf(0)), 0.5 + x1 / B, (y1 - botOf(0)) / (topOf(0) - botOf(0))); }
  { const n0 = NJ - 1, [xa, ya] = sec(0, 0), [xb, yb] = sec(0, n0 + 1); tp.push(0, cy, -L / 2, xb, yb, -L / 2, xa, ya, -L / 2); tu.push(0.5, 0.5, 0.5 + xb / B, 1, 0.5 + xa / B, 1); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute("uv", new THREE.Float32BufferAttribute(tu, 2)); tg.computeVertexNormals();
  b.add(tg, o.stern);
  // the deck
  const dp: number[] = [], du: number[] = [];
  for (let i = 0; i < NL; i++) { const s0 = i / NL, s1 = (i + 1) / NL, z0 = -L / 2 + s0 * L, z1 = -L / 2 + s1 * L, w0 = wOf(s0) * 0.98, w1 = wOf(s1) * 0.98;
    dp.push(-w0, deck, z0, w0, deck, z0, w1, deck, z1, -w0, deck, z0, w1, deck, z1, -w1, deck, z1); du.push(-w0 / 2, z0 / 2, w0 / 2, z0 / 2, w1 / 2, z1 / 2, -w0 / 2, z0 / 2, w1 / 2, z1 / 2, -w1 / 2, z1 / 2); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute("uv", new THREE.Float32BufferAttribute(du, 2)); dg.computeVertexNormals();
  b.add(dg, lam("deckPl", () => { const t = planksHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t, side: THREE.DoubleSide }; }));
  // the rail cap along the top edge
  for (const sd of [-1, 1]) for (let i = 0; i < NL; i++) { const s0 = i / NL, s1 = (i + 1) / NL;
    line(b, col(o.cap), V(sd * wOf(s0), topOf(s0), -L / 2 + s0 * L), V(sd * wOf(s1), topOf(s1), -L / 2 + s1 * L), 0.06); }
  return { wOf, topOf };
};

const plankWall = () => lam("plankW", () => ({ map: rep(ctex("plankWT", 512, 512, (g, r) => { g.fillStyle = "#b09672"; g.fillRect(0, 0, 512, 512); for (let x = 0; x < 512; x += 64) { g.fillStyle = r() > 0.5 ? "rgba(255,240,210,.12)" : "rgba(60,36,20,.10)"; g.fillRect(x, 0, 64, 512); g.fillStyle = "rgba(50,28,16,.55)"; g.fillRect(x, 0, 4, 512); for (let k = 0; k < 3; k++) { g.fillStyle = "rgba(70,40,24,.25)"; g.fillRect(x + 12 + r() * 40, r() * 500, 3, 60); } } })) }));
/** wall above the open ceiling: the lens sees over the wall top there; it casts no shadow, so the room stays lit */
const overWall = (g: THREE.Object3D, o: number, c: string) => { plane(g, 9.2, 3, lam("ow" + c, () => ({ color: c })), o, 4.98, -3.9); };
const roomShell = (b: Batch, o: number) => {
  bx(b, lam("floorM", () => ({ map: rep(planksHD()) })), o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, 3); const w = plankWall();
  bx(b, w, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4, 2); bx(b, w, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4, 2); bx(b, w, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4, 2); bx(b, w, o - 4.8, 0, 4.4, o + 4.8, 3.4, 4.6, 2);
  bx(b, col("#7a5638"), o - 4.6, 0.9, -4, o + 4.6, 1.0, -3.92); bx(b, col("#6a4830"), o - 4.6, 0, -4, o + 4.6, 0.16, -3.93); bx(b, col("#5a3c28"), o - 4.8, 3.4, -4.2, o + 4.8, 3.5, 4.6); for (const x of [-2.4, 0.2, 2.8]) bx(b, col("#5a3c28"), o + x - 0.1, 3.16, -4, o + x + 0.1, 3.4, 4.4);
};
const oilLamp = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number, hang = true) => { if (hang) line(b, col("#2a2420"), V(x, y + 0.35, z), V(x, 3.4, z), 0.012, 4); b.add(new THREE.ConeGeometry(0.26, 0.16, 14, 1, true).translate(x, y + 0.28, z), dbl("#3f6a4a")); b.add(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 12).translate(x, y - 0.08, z), col("#c8a040")); refs.nightGlows.push(glow(g, x, y + 0.1, z, 0.085, [8, 5, 2])); };


// ---------------- green things ----------------
const GREEN = [["#3f8a48", "#2f7040", "#62ac52"], ["#4f9a4a", "#3a7c40", "#7cc058"], ["#357a50", "#28603f", "#58a05e"]], BROWN = [["#b08a48", "#8a6a38", "#cca860"], ["#9a8448", "#766236", "#b8a45c"], ["#a87840", "#80582e", "#c49a58"]];
export const leafPal = (brown: boolean) => (brown ? BROWN : GREEN);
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
/** a real island: a sand skirt, a green mound, rocks, trees and palms on it */
const isle = (b: Batch, x: number, z: number, rx: number, rz: number, h: number, n: number, seed: number) => {
  b.add(new THREE.SphereGeometry(1, 40, 10, 0, 6.2832, 0, 1.5708).scale(rx * 1.22, 1.0, rz * 1.22).translate(x, -0.35, z), col("#f0dca4"));
  b.add(new THREE.SphereGeometry(1, 32, 12, 0, 6.2832, 0, 1.5708).scale(rx, h, rz).translate(x, 0.1, z), leafM(seed));
  const top = (u: number, v: number) => 0.1 + h * Math.sqrt(Math.max(0, 1 - u * u - v * v));
  for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, d = 0.88 * Math.sqrt((i + 0.5) / n), u = d * Math.cos(a), v = d * Math.sin(a), y = top(u, v), s = 1.0 + 0.55 * hash(i, seed); if (i % 3 === 1) palm(b, x + u * rx, y, z + v * rz, 4.6 + 2.4 * hash(i, seed + 2), (u > 0 ? 1 : -1) * (0.8 + 1.4 * hash(i, seed + 4)), i + seed); else tree(b, x + u * rx, y, z + v * rz, s, i + seed); }
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + seed; rock(b, x + Math.cos(a) * rx * 1.1, 0.25, z + Math.sin(a) * rz * 1.1, 0.5 + 0.8 * hash(i, seed + 6), i); }
};
/** far mountains and one volcano: flat hazy shapes on the skyline */
const ridge = (b: Batch, cx: number, cz: number, w: number, seed: number, volcano = true) => { for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9 - 0.5, r = 60 + 46 * hash(i, seed); b.add(new THREE.SphereGeometry(r, 26, 9, 0, 6.2832, 0, 1.5708).scale(1.35, 0.3 + 0.2 * hash(i, seed + 2), 0.5).translate(cx + u * w, -3, cz - 20 * hash(i, seed + 4)), col(["#6a9a8a", "#5a8c84", "#78a690"][i % 3])); }
  if (volcano) { b.add(new THREE.CylinderGeometry(15, 130, 120, 28, 1).translate(cx + 0.1 * w, 56, cz - 90), col("#7c94ac")); } };
const reef = (b: Batch, x: number, z: number, rx: number, rz: number) => b.add(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(rx, 1, rz).translate(x, 0.05, z), lam("reefM", () => ({ color: "#6fd8d0", transparent: true, opacity: 0.4, depthWrite: false })));

// ---------------- vehicles ----------------
export type Kind = "ship" | "leaf" | "destroyer" | "plane" | "canoe" | "sailboat" | "plank" | "charge" | "sub";
const GREYD = "#4c5663";
/** the Abraham Crijnssen: a short, tubby grey minesweeper; bow +z, one gun forward, one funnel */
const ship = (b: Batch, g: THREE.Group, cam = false) => {
  const [GREY, GREY2, LITE] = cam ? ["#6f9060", "#567550", "#88a872"] : ["#8f9cab", "#76838f", "#a9b4c0"];
  const c = (h: string) => col(h), L = SL;
  const { wOf, topOf } = hull(b, { L, B: SB, deck: DK, keel: -1.8, top: GREY, wale: GREY, wood: GREY, bottom: "#7a3a34", cap: GREYD, stern: lam("sternG" + GREY, () => ({ color: GREY, side: THREE.DoubleSide })) });
  // deckhouse, boat deck, bridge house with its row of windows, open flying bridge
  bx(b, c(LITE), -2.5, DK, -6.5, 2.5, BD - 0.18, 6); bx(b, c(GREY2), -3.1, BD - 0.18, -7.1, 3.1, BD, 6.4);
  for (const s of [-1, 1]) for (const z of [-5, -2.6, -0.2, 2.2, 4.4]) { b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 18).rotateZ(Math.PI / 2).translate(s * 2.52, DK + 1.45, z), c(GREYD)); b.add(new THREE.CircleGeometry(0.2, 18).rotateY((s * Math.PI) / 2).translate(s * 2.64, DK + 1.45, z), c("#2c3c58")); }
  bx(b, c("#5a4a40"), -0.5, DK, 5.96, 0.5, DK + 2.0, 6.14);
  bx(b, c(LITE), -2.1, BD, 1.2, 2.1, PH - 0.2, 5.6); bx(b, c(GREY2), -2.6, PH - 0.2, 0.8, 2.6, PH, 6.0);
  bx(b, c("#2c3c58"), -1.8, BD + 0.95, 5.5, 1.8, BD + 1.65, 5.72); for (const x of [-0.6, 0.6]) bx(b, c(LITE), x - 0.07, BD + 0.92, 5.5, x + 0.07, BD + 1.68, 5.78); for (const s of [-1, 1]) { bx(b, c("#2c3c58"), s * 2.1 - 0.11, BD + 0.95, 1.9, s * 2.1 + 0.11, BD + 1.65, 5.1); bx(b, c(LITE), s * 2.1 - 0.17, BD + 0.92, 3.4, s * 2.1 + 0.17, BD + 1.68, 3.56); }
  // the flying bridge: low walls on three sides, open aft
  bx(b, c(LITE), -2.5, PH, 5.78, 2.5, PH + 0.85, 5.92); for (const s of [-1, 1]) bx(b, c(LITE), s * 2.45 - 0.07, PH, 1.0, s * 2.45 + 0.07, PH + 0.85, 5.78);
  for (const s of [-1, 1]) line(b, c(GREYD), V(s * 2.45, PH + 0.88, 1.0), V(s * 2.45, PH + 0.88, 5.85), 0.06, 6); line(b, c(GREYD), V(-2.45, PH + 0.88, 5.85), V(2.45, PH + 0.88, 5.85), 0.06, 6);
  // compass stand, mast with a yard, funnel with a dark cap, two boats on davits
  b.add(new THREE.CylinderGeometry(0.16, 0.24, 0.9, 12).translate(1.2, PH + 0.45, 5.0), c("#8a5a34")); b.add(new THREE.SphereGeometry(0.24, 14, 10).translate(1.2, PH + 1.0, 5.0), c("#d8a840"));
  line(b, c(GREYD), V(0, BD, 0.3), V(0, 15.5, 0.3), 0.13, 8); line(b, c(GREYD), V(-2.0, 12.6, 0.3), V(2.0, 12.6, 0.3), 0.07, 6); for (const s of [-1, 1]) line(b, c(GREYD), V(s * 2.9, BD, -1.6), V(0, 13.2, 0.3), 0.03, 5); line(b, c(GREYD), V(0, 14.8, 0.3), V(0, topOf(0.98) + 0.2, L / 2 - 1), 0.03, 5);
  b.add(new THREE.CylinderGeometry(0.95, 1.05, 4.4, 22).translate(0, BD + 2.2, -3.4), c(GREY)); b.add(new THREE.CylinderGeometry(1.0, 1.0, 0.75, 22).translate(0, BD + 4.6, -3.4), c("#3a404a")); b.add(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 22).translate(0, BD + 5.0, -3.4), c("#16141c"));
  for (const s of [-1, 1]) { b.add(new THREE.SphereGeometry(1, 16, 8, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(0.62, 0.72, 1.7).translate(s * 2.75, BD + 1.05, -5.0), dbl("#e8e2d0")); b.add(new THREE.CylinderGeometry(1, 1, 0.08, 20).scale(0.64, 1, 1.72).translate(s * 2.75, BD + 1.07, -5.0), c("#c8b890")); for (const z of [-6.2, -3.8]) line(b, c(GREYD), V(s * 2.9, BD, z), V(s * 2.9, BD + 0.5, z), 0.07, 6); }
  // the one big gun on its platform: shield, barrel over the bow
  b.add(new THREE.CylinderGeometry(1.25, 1.4, 0.5, 24).translate(0, DK + 0.25, 11.2), c(GREY2)); b.add(new THREE.CylinderGeometry(0.4, 0.55, 0.9, 16).translate(0, DK + 0.95, 11.2), c(GREYD));
  bx(b, c(LITE), -0.91, DK + 0.85, 11.7, 0.91, DK + 2.15, 11.86); for (const s of [-1, 1]) bx(b, c(LITE), s * 0.85 - 0.06, DK + 0.85, 10.9, s * 0.85 + 0.06, DK + 2.15, 11.7);
  b.add(new THREE.CylinderGeometry(0.13, 0.2, 3.6, 18).rotateX(Math.PI / 2 - 0.12).translate(0, DK + 1.75, 13.3), c("#5a6674")); b.add(new THREE.CylinderGeometry(0.19, 0.19, 0.3, 18).rotateX(Math.PI / 2 - 0.12).translate(0, DK + 1.96, 15.05), c("#3a444f")); b.add(new THREE.CylinderGeometry(0.26, 0.26, 1.2, 16).rotateX(Math.PI / 2 - 0.12).translate(0, DK + 1.5, 11.1), c("#5a6674"));
  // anchor winch, hatch, depth-charge racks aft, ensign staff
  b.add(new THREE.CylinderGeometry(0.3, 0.3, 1.5, 14).rotateZ(Math.PI / 2).translate(0, DK + 0.45, 7.2), c(GREYD)); bx(b, c("#6a563e"), -0.9, DK, -9.4, 0.9, DK + 0.4, -7.9);
  for (const s of [-1, 1]) { bx(b, c(GREYD), s * 1.7 - 0.5, DK + 0.5, -17.4, s * 1.7 + 0.5, DK + 0.58, -14.6); for (const z of [-17.3, -14.7]) for (const q of [-0.45, 0.45]) bx(b, c(GREYD), s * 1.7 + q - 0.05, DK, z - 0.05, s * 1.7 + q + 0.05, DK + 0.5, z + 0.05); for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 16).rotateZ(Math.PI / 2).translate(s * 1.7, DK + 0.92, -17.0 + k * 0.7), c("#5a5048")); }
  line(b, c("#c8a060"), V(0, DK, -17.4), V(0, DK + 4.6, -18.4), 0.06, 7);
  // her name along the side that faces the lens and the other
  if (!cam) for (const s of [-1, 1]) plane(g, 5.6, 0.62, lam("nameM", () => ({ map: signTex("nameT", [["A. CRIJNSSEN|100", 0.54, "#f4f0e2"]], GREY, 1100, 122, "", "sans-serif") })), s * (SB / 2 + 0.1), 1.62, 3.3, (s * Math.PI) / 2);
  void wOf;
};
/** the disguise: bushes over the rail, nets, trees and palms, with the gun, funnel and masthead poking out */
const leaf = (b: Batch, brown: boolean) => {
  const w = (z: number) => { const s = (z + SL / 2) / SL; return s > 0.62 ? (SB / 2) * Math.sqrt(Math.max(0.02, 1 - ((s - 0.62) / 0.38) ** 2)) : (SB / 2) * (1 - 0.3 * ((0.62 - s) / 0.62) ** 2); };
  for (const s of [-1, 1]) { // the skirt: bushes of every size hung over the side down to the water; low abreast the open decks so the crew shows
    for (let i = 0; i < 30; i++) { const k = i * 2 + (s > 0 ? 1 : 0), z = -17.2 + i * 1.16 + 0.9 * (hash(k, 9) - 0.5), mid = z > -7.5 && z < 7, r = 0.75 + 0.75 * hash(k, 2), y = mid ? 0.6 + 2.6 * hash(k, 1) : 0.5 + (2.75 - 0.9 * r - 0.5) * hash(k, 1); puff(b, s * (w(z) + 0.05 - 0.12 * r), y, z, r, k, brown, 0.72 + 0.35 * hash(k, 5)); }
    for (let i = 0; i < 11; i++) { const k = i * 3 + (s > 0 ? 2 : 0), z = -6.6 + i * 1.3, r = 0.95 + 0.75 * hash(k, 4); puff(b, s * (3.2 + 0.3 * hash(k, 6)), 2.9 + 1.5 * hash(k, 7), z, r, k + 1, brown); }
    for (let i = 0; i < 8; i++) { const k = i + (s > 0 ? 20 : 0), z = -6.6 + i * 1.7 + 0.5 * hash(k, 3); puff(b, s * (2.5 + 0.4 * hash(k, 8)), 5.0 + 1.0 * hash(k, 7), z, 0.85 + 0.75 * hash(k, 2), k + 4, brown); }
    for (let i = 0; i < 8; i++) { const k = i + (s > 0 ? 30 : 0), z = 7.4 + i * 1.2; puff(b, s * (w(z) - 0.15), 2.3, z, 0.62 + 0.18 * hash(k, 2), k, brown); } for (let i = 0; i < 7; i++) { const k = i + (s > 0 ? 40 : 0), z = -16.6 + i * 1.5; puff(b, s * (w(z) - 0.1), 2.25, z, 0.6 + 0.16 * hash(k, 2), k, brown); }
    puff(b, s * 1.35, 1.95, 15.7, 0.95, 3 + s, brown); puff(b, s * 2.1, 1.2, 14.6, 1.05, 5 + s, brown);
    puff(b, s * 1.7, 4.4, 6.7, 1.0, 7 + s, brown); puff(b, s * 2.5, 5.2, 6.2, 0.85, 9 + s, brown); puff(b, s * 0.75, 1.5, 17.2, 0.85, 4 + s, brown); puff(b, s * 0.4, 0.5, 17.7, 0.8, 6 + s, brown);
  }
  puff(b, 0, 6.9, -1.0, 1.5, 3, brown); puff(b, 0.4, 6.2, -6.2, 1.5, 5, brown); puff(b, -1.5, 7.6, -0.3, 1.25, 1, brown); puff(b, 1.6, 7.5, -0.6, 1.2, 2, brown);
  for (const [x, y, z, s, k] of [[-1.9, 6.0, -5.2, 1.05, 1], [1.8, 6.1, -2.2, 1.2, 5], [2.3, 4.4, 6.6, 0.8, 3], [-2.7, 4.6, 3.6, 0.95, 8], [2.2, 2.4, -8.0, 1.1, 7]] as const) tree(b, x, y, z, s, k, brown);
  for (const [x, y, z, h, l, k] of [[-1.7, 6.6, 0.0, 5.0, -1.3, 2], [1.5, 6.6, -5.8, 5.6, 1.6, 4], [2.6, 2.3, 8.6, 5.4, 1.4, 6], [-2.3, 4.5, -6.6, 4.6, -1.5, 9], [0.9, 6.5, -1.4, 5.4, 0.8, 15], [2.4, 2.2, -13.6, 4.8, 1.2, 12]] as const) palm(b, x, y, z, h, l, k, brown);
};
/** a Japanese destroyer: long, lean, two funnels, twin turrets */
const destroyer = (b: Batch) => {
  const L = 62, A = "#5e6874", B2 = "#78838e", K = "#363e4a", c = col;
  hull(b, { L, B: 8, deck: 3.2, keel: -2, top: A, wale: A, wood: A, bottom: "#5a2c2c", cap: K, stern: lam("sternD", () => ({ color: A, side: THREE.DoubleSide })) });
  bx(b, c(B2), -2.6, 3.2, 6, 2.6, 7, 16); bx(b, c(B2), -2.1, 7, 8, 2.1, 10, 14); bx(b, c(A), -2.7, 10, 7.4, 2.7, 10.3, 14.6); bx(b, c(B2), -1.6, 10.3, 9, 1.6, 12, 13); bx(b, c("#1c2638"), -1.9, 8.4, 13.9, 1.9, 9.2, 14.12); for (const s of [-1, 1]) bx(b, c("#1c2638"), s * 2.1 - 0.1, 8.4, 9, s * 2.1 + 0.1, 9.2, 13.4);
  for (const z of [2, -5]) { b.add(new THREE.CylinderGeometry(1.3, 1.5, 6.4, 20).rotateX(-0.12).translate(0, 7.2, z), c(A)); b.add(new THREE.CylinderGeometry(1.36, 1.36, 0.9, 20).rotateX(-0.12).translate(0, 10.3, z - 0.38), c(K)); } bx(b, c(B2), -2.2, 3.2, -9, 2.2, 4.8, 5);
  for (const [z, y, f] of [[21, 3.2, 1], [-15, 4.4, -1], [-22, 3.2, -1]] as const) { if (y > 4) bx(b, c(B2), -2, 3.2, z - 2.4, 2, 4.4, z + 2.4); bx(b, c(B2), -1.5, y, z - 1.7, 1.5, y + 2.1, z + 1.7); for (const x of [-0.6, 0.6]) line(b, c(K), V(x, y + 1.3, z + f * 1.6), V(x, y + 1.7, z + f * 5.4), 0.17, 9); }
  line(b, c(K), V(0, 10, 7.6), V(0, 20, 6.4), 0.2, 8); line(b, c(K), V(-2.6, 16.6, 6.8), V(2.6, 16.6, 6.8), 0.1, 6); line(b, c(K), V(0, 4.8, -10.6), V(0, 13, -11.4), 0.16, 8);
};
/** a twin-float scout plane, red discs on wings and flanks; nose +z */
const plane3 = (b: Batch) => {
  const m = col("#6a8a72"), m2 = col("#8aa68c"), k = col("#2c343c"), red = dbl("#d8342c");
  b.add(new THREE.CylinderGeometry(0.62, 0.62, 1.9, 18).rotateX(Math.PI / 2).translate(0, 0, 2.2), k); b.add(new THREE.CylinderGeometry(0.66, 0.3, 6.4, 18).rotateX(-Math.PI / 2).translate(0, 0, -1.8), m);
  bx(b, m, -5.6, -0.24, 0.2, 5.6, -0.04, 1.9); bx(b, m, -1.9, 0.06, -4.9, 1.9, 0.18, -3.9); bx(b, m, -0.08, 0.1, -5.1, 0.08, 1.5, -4.0); b.add(new THREE.SphereGeometry(0.5, 16, 10).scale(0.8, 0.8, 2.2).translate(0, 0.6, 0.1), col("#2c4260"));
  for (const s of [-1, 1]) { b.add(new THREE.SphereGeometry(0.42, 14, 10).scale(0.9, 0.8, 5.6).translate(s * 1.5, -1.75, 0.6), m2); for (const z of [-0.2, 1.5]) line(b, k, V(s * 1.5, -1.5, z), V(s * 1.0, -0.15, z), 0.07, 6); for (const y of [-0.38, 0.1]) b.add(new THREE.CircleGeometry(0.66, 24).rotateX(y > 0 ? -Math.PI / 2 : Math.PI / 2).translate(s * 4.1, y, 1.05), red); b.add(new THREE.CircleGeometry(0.42, 22).rotateY((s * Math.PI) / 2).translate(s * 0.62, 0.02, -1.9), red); }
  b.add(new THREE.CircleGeometry(1.45, 28).translate(0, 0, 3.24), lam("prop", () => ({ color: "#c8ccd0", transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })));
};
const canoeHull = (b: Batch, L: number, c1: string, c2: string) => { b.add(new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(0.55, 0.62, L / 2).translate(0, 0.55, 0), dbl(c1)); b.add(new THREE.CylinderGeometry(1, 1, 0.06, 30).scale(0.5, 1, L / 2 - 0.12).translate(0, 0.42, 0), col("#6a4428")); b.add(new THREE.TorusGeometry(1, 0.05, 6, 40).rotateX(Math.PI / 2).scale(0.57, 1.6, L / 2 + 0.02).translate(0, 0.56, 0), col(c2));
  for (const s of [-1, 1]) { b.add(new THREE.CapsuleGeometry(0.09, L * 0.7, 4, 8).rotateX(Math.PI / 2).translate(s * 1.7, 0.2, 0), col("#d8b070")); } for (const z of [-L * 0.2, L * 0.2]) line(b, col("#c89a58"), V(-1.7, 0.28, z), V(1.7, 0.28, z), 0.05, 6); };
export const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), lights: THREE.Mesh[] = [];
  if (kind === "ship") ship(b, g, paint === "cam");
  else if (kind === "leaf") leaf(b, paint === "brown");
  else if (kind === "destroyer") destroyer(b);
  else if (kind === "plane") plane3(b);
  else if (kind === "canoe") canoeHull(b, 5, "#c8503c", "#f0d890");
  else if (kind === "sailboat") { canoeHull(b, 5.6, "#3a7a9a", "#f4d060"); line(b, col("#a87440"), V(0, 0.4, 0.4), V(0, 5.6, 0.1), 0.06, 7); const S = [V(0.05, 1.2, -2.6), V(0.05, 1.3, 1.9), V(0.05, 5.7, 0.2)]; const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(S.flatMap((p) => [p.x, p.y, p.z]), 3)); gg.computeVertexNormals(); b.add(gg, dbl("#f4a848")); line(b, col("#a87440"), S[0], S[1], 0.05, 6); }
  else if (kind === "plank") { bx(b, col("#b8864c"), -0.5, -0.1, -1.7, 0.5, 0, 1.7); for (const z of [-1.5, 1.5]) for (const x of [-0.42, 0.42]) line(b, col("#e0c890"), V(x, 0, z), V(0.5, 2.2, z), 0.025, 5); }
  else if (kind === "charge") b.add(new THREE.CylinderGeometry(0.36, 0.36, 1.0, 18).rotateZ(Math.PI / 2), col("#5a5048"));
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } }); for (const l of lights) l.castShadow = false;
  return { g, lights };
};

// ---------------- the sea and the places on it ----------------
const sea = (g: THREE.Group, refs: Refs, tint: string) => { const b = new Batch(), E = 1500; const m = lam("sea" + tint, () => { const wt = rep(water()); wt.repeat.set(1, 1); if (!refs.waterTex.includes(wt)) refs.waterTex.push(wt); return { map: wt, color: tint }; }); b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 130, 130), m); b.build(g, false); };
const TROPIC = "#a8f2dc", DEEP = "#b4dcec";
const lampPost = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number) => { line(b, col("#2a2630"), V(x, y, z), V(x, y + 3.4, z), 0.08, 8); b.add(new THREE.ConeGeometry(0.36, 0.24, 8).translate(x, y + 3.75, z), col("#2a2630")); refs.nightGlows.push(glow(g, x, y + 3.5, z, 0.17, [8, 4.8, 1.8])); };
const bollard = (b: Batch, x: number, y: number, z: number) => { b.add(new THREE.CylinderGeometry(0.2, 0.26, 0.6, 12).translate(x, y + 0.3, z), col("#3a3a44")); b.add(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 12).translate(x, y + 0.66, z), col("#4a4a56")); };
const gable = (b: Batch, x: number, y: number, z: number, w: number, d: number, h: number, wall: THREE.Material, roof: string, rh = 3) => { bx(b, wall, x, y, z, x + w, y + h, z + d, 3); const r = col(roof), e = 0.5, m = x + w / 2, z0 = z - e, z1 = z + d + e, P = (X: number, Y: number, Z: number) => V(X, y + h + Y, Z);
  b.add(quad(P(x - e, -0.1, z1), P(m, rh, z1), P(m, rh, z0), P(x - e, -0.1, z0)), dbl(roof)); b.add(quad(P(m, rh, z1), P(x + w + e, -0.1, z1), P(x + w + e, -0.1, z0), P(m, rh, z0)), dbl(roof)); const t = new THREE.BufferGeometry(); t.setAttribute("position", new THREE.Float32BufferAttribute([x, y + h, z + d, x + w, y + h, z + d, m, y + h + rh - 0.35, z + d], 3)); t.computeVertexNormals(); b.add(t, wall); void r; };
export function buildIsles(g: THREE.Group, refs: Refs) {
  sea(g, refs, TROPIC); const b = new Batch();
  isle(b, -21, -26, 9, 7, 3.4, 13, 1); isle(b, 23, -30, 11, 8, 4.2, 15, 2); isle(b, 50, -62, 13, 9, 5, 16, 3); isle(b, -50, -66, 15, 10, 5.5, 18, 5); isle(b, -4, -78, 14, 9, 5, 17, 7); isle(b, -92, -40, 14, 10, 5, 12, 8); isle(b, 92, -44, 14, 10, 5, 12, 10);
  for (const [x, z, rx, rz] of [[-21, -26, 13, 10.5], [23, -30, 15.5, 12], [-4, -78, 20, 13]] as const) reef(b, x, z, rx, rz);
  ridge(b, 0, -330, 760, 4); b.build(g);
}
export function buildOpen(g: THREE.Group, refs: Refs) { sea(g, refs, DEEP); }
export function buildPort(g: THREE.Group, refs: Refs) { // Surabaya: a stone quay, red-roofed sheds, a crane, palms
  sea(g, refs, TROPIC); const b = new Batch(), Q = 2.0; bx(b, col("#b8a894"), -160, -1, -60, 160, Q, -14, 0); bx(b, col("#8a7a6e"), -160, Q - 0.5, -14, 160, Q + 0.1, -13.7); for (let x = -56; x < 60; x += 8) bollard(b, x, Q, -14.8);
  const wl = [col("#f0e4c8"), col("#e8d4b0"), col("#dce4d8")]; for (let i = 0; i < 9; i++) { const x = -78 + i * 17.5; gable(b, x, Q, -36, 14, 14, 5.4 + (i % 3) * 0.7, wl[i % 3], ["#c8553c", "#b84a38", "#d06844"][i % 3], 3.4); const h = 5.4 + (i % 3) * 0.7; bx(b, col("#5a7a70"), x + 4.6, Q, -22.1, x + 9.4, Q + 3.8, -21.86); for (const dx of [1.6, 10.8]) bx(b, col("#3c4c66"), x + dx, Q + 2.2, -22.1, x + dx + 1.5, Q + 3.8, -21.86); void h; }
  for (let i = 0; i < 9; i++) palm(b, -72 + i * 17.6, Q, -19.6, 7 + 2 * hash(i, 3), i % 2 ? 1.6 : -1.4, i + 3);
  for (const x of [-14, 27]) { line(b, col("#d8a23c"), V(x, Q, -17), V(x, Q + 9, -17), 0.35, 8); line(b, col("#d8a23c"), V(x, Q + 8.6, -17), V(x + 6.5, Q + 12.5, -13), 0.2, 7); line(b, col("#3a3440"), V(x + 6.5, Q + 12.5, -13), V(x + 6.5, Q + 5, -13), 0.05, 5); bx(b, col("#c8803a"), x - 1.2, Q, -18.2, x + 1.2, Q + 2.4, -15.8); }
  for (const [x, n] of [[-6, 3], [8, 4], [18, 2], [-24, 3]] as const) for (let i = 0; i < n; i++) { bx(b, col(["#b88a54", "#a47646"][i % 2]), x + i * 1.3, Q, -17.6, x + i * 1.3 + 1.1, Q + 1.0, -16.5); }
  ridge(b, 0, -300, 700, 9); for (const x of [-22, -4, 12, 32]) lampPost(b, g, refs, x, Q, -15.6); b.build(g);
}
export function buildJungle(g: THREE.Group, refs: Refs) { // a hidden cove: sand in front, water behind, jungle round it; a clearing at x 60..86
  sea(g, refs, TROPIC); const b = new Batch(), sand = lam("sandM", () => ({ map: rep(groundTex("sand", "#f0d8a0", "#d8b880", "#fbeec8", "#c8a878")) }));
  b.add(quad(V(-90, SAND, 40), V(34, SAND, 40), V(34, SAND, -7), V(-90, SAND, -7), 15, 6), sand); b.add(quad(V(-90, SAND, -7), V(34, SAND, -7), V(34, -1.2, -11.5), V(-90, -1.2, -11.5), 15, 0.6), sand);
  b.add(quad(V(34, SAND, 40), V(130, SAND, 40), V(130, SAND, -40), V(34, SAND, -40), 12, 10), lam("jgM", () => ({ map: rep(groundTex("jg", "#7a9a50", "#5e8042", "#98b866", "#5a7040")) }))); b.add(quad(V(34, -1.2, 40), V(34, SAND, 40), V(34, SAND, -40), V(34, -1.2, -40), 1, 1), dbl("#d8b880"));
  // the jungle wall behind the clearing: three layers, dark to light
  for (let i = 0; i < 26; i++) { const x = 37 + i * 3.4, z = -14 - 5 * hash(i, 2); puff(b, x, SAND + 1.6, z + 2.4, 2.4 + 0.8 * hash(i, 3), i + 2); puff(b, x + 1.4, SAND + 5.2, z - 1.4, 3.6, i); if (i % 3 === 0) palm(b, x, SAND, z + 5.4, 6.4 + 2 * hash(i, 5), i % 2 ? 1.6 : -1.5, i); else if (i % 3 === 1) tree(b, x, SAND, z + 4.6, 1.8, i); }
  for (let i = 0; i < 16; i++) { const x = 40 + i * 5.2 + 2 * hash(i, 8); if (Math.abs(x - 60) < 4 || Math.abs(x - 85.4) < 4.2) continue; puff(b, x, SAND + 0.35, -3.6 + 1.4 * hash(i, 9), 0.75, i, false, 0.8); }
  // the tree they cut: a thick trunk with one bough sawn (the bough itself falls as a card)
  line(b, col("#7a5238"), V(86.6, SAND - 0.2, -0.9), V(86.3, SAND + 7.5, -1.1), 0.5, 12); for (const [dx, dy, r] of [[0, 8.2, 2.6], [-2.0, 9.2, 1.7], [2.2, 8.6, 1.8]] as const) puff(b, 86.3 + dx, SAND + dy, -1.6, r, Math.round(r * 3)); line(b, col("#7a5238"), V(86.4, SAND + 1.75, -0.9), V(85.6, SAND + 1.95, -0.85), 0.2, 10);
  // headlands both sides of the cove and islands beyond it
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = s * (24 + 3.2 * i) + 2, z = -22 - 6 * hash(i, 11 + s); puff(b, x, 1.2 + 0.4 * i, z, 3.4 + 0.24 * i, i + 3); if (i % 2) palm(b, x - s, 4, z + 3.2, 6.2, -s * 1.8, i); else rock(b, x - s * 2, 0.4, z + 3.6, 1.6, i); }
  isle(b, -26, -88, 15, 9, 5, 14, 12); isle(b, 28, -96, 16, 9, 5.4, 15, 14); ridge(b, 0, -330, 700, 6); b.build(g);
}
const jetty = (b: Batch, x0: number, x1: number, z0: number, z1: number) => { bx(b, lam("qPl", () => ({ map: rep(planksHD()) })), x0, JETTY - 0.3, z0, x1, JETTY, z1, 3); bx(b, col("#5a3e2a"), x0, JETTY - 0.6, z1 - 0.3, x1, JETTY - 0.3, z1 - 0.06); for (let x = x0 + 2; x < x1; x += 4.5) { b.add(new THREE.CylinderGeometry(0.22, 0.24, JETTY + 1.6, 10).translate(x, (JETTY - 1.6) / 2 - 0.35, z1 - 0.62), col("#6a4a34")); } };
export function buildAus(g: THREE.Group, refs: Refs) { // Geraldton: a long timber jetty, low red-and-gold coast, the striped lighthouse
  sea(g, refs, TROPIC); const b = new Batch(); jetty(b, -60, 60, -7.6, -2.4); for (let x = -57; x < 60; x += 9) bollard(b, x, JETTY, -2.95);
  b.add(new THREE.SphereGeometry(1, 40, 8, 0, 6.2832, 0, 1.5708).scale(260, 9, 46).translate(0, -0.6, -86), col("#e8c47c")); b.add(new THREE.SphereGeometry(1, 40, 8, 0, 6.2832, 0, 1.5708).scale(300, 17, 50).translate(30, -0.6, -150), col("#c8885c"));
  { const x = 21, z = -64, y = 6; for (let k = 0; k < 7; k++) b.add(new THREE.CylinderGeometry(2.0 - 0.13 * (k + 1), 2.0 - 0.13 * k, 3.1, 24).translate(x, y + 1.5 + k * 3.1, z), col(k % 2 ? "#f6f0e4" : "#d0402f")); b.add(new THREE.CylinderGeometry(1.7, 1.7, 0.3, 24).translate(x, y + 21.8, z), col("#3a3444")); b.add(new THREE.CylinderGeometry(0.95, 0.95, 1.8, 18).translate(x, y + 22.9, z), col("#f4e8a8")); b.add(new THREE.ConeGeometry(1.35, 1.2, 20).translate(x, y + 24.4, z), col("#d0402f")); }
  const wl = ["#f4ecd8", "#e8d8b8", "#dce8e4"]; for (let i = 0; i < 9; i++) { const x = -52 + i * 11.5; if (Math.abs(x + 4 - 21) < 7) continue; gable(b, x, 5.6, -62 + 4 * hash(i, 2), 8, 7, 3.6, col(wl[i % 3]), ["#b85a40", "#8a9aa0", "#a84a38"][i % 3], 2.4); }
  for (let i = 0; i < 16; i++) { const x = -66 + i * 8.6; puff(b, x, 5.6, -53 + 5 * hash(i, 5), 1.4 + 0.6 * hash(i, 6), i); }
  b.build(g);
}
export function buildMuseum(g: THREE.Group, refs: Refs) { // Den Helder today: the quay, the ship alongside, brick houses across the dock
  sea(g, refs, "#b0c8d8"); const b = new Batch(), brickQ = lam("bq", () => ({ map: rep(ctex("bqT", 512, 512, (q, r) => { q.fillStyle = "#b88a74"; q.fillRect(0, 0, 512, 512); for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) { q.fillStyle = `rgba(${r() > 0.5 ? "255,220,190" : "80,36,30"},${0.05 + r() * 0.16})`; q.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } })) }));
  bx(b, brickQ, -60, -1, -4.5, 60, 1.6, 40, 3); bx(b, col("#c8c0b4"), -60, 1.2, -4.9, 60, 1.72, -4.5); for (let x = -40; x < 44; x += 7) if (Math.abs(x) > 1) bollard(b, x, 1.6, -4.0);
  bx(b, brickQ, -120, -1, -90, 120, 1.6, -42, 3); const hs = ["#a85a42", "#c87a54", "#8a4a3c", "#d8b080", "#b86848"]; for (let i = 0; i < 14; i++) { const w = 8, hh = 9 + 2.5 * hash(i, 4), x = -60 + i * 8.6; b.add(boxGeo(V(x, 1.6, -58), V(x + w, 1.6 + hh, -48), 0), col(hs[i % 5])); b.add(quad(V(x, 1.6, -47.7), V(x + w, 1.6, -47.7), V(x + w, 1.6 + hh, -47.7), V(x, 1.6 + hh, -47.7)), lam("mf" + i, () => ({ map: facadeHD("mf" + i, w, hh, { wall: hs[i % 5], shutter: ["#3a5a4a", "#f0e8d8", "#3a4a6a"][i % 3], door: true, brick: true }) }))); const m = x + w / 2, t = new THREE.BufferGeometry(); t.setAttribute("position", new THREE.Float32BufferAttribute([x, 1.6 + hh, -47.7, x + w, 1.6 + hh, -47.7, m, 1.6 + hh + 4.2, -47.7], 3)); t.computeVertexNormals(); b.add(t, dbl(hs[i % 5])); }
  // the sign stands on two posts beside the gangway
  for (const x of [1.55, 3.75]) bx(b, col("#2c3a5a"), x - 0.08, 1.6, -3.3, x + 0.08, 4.7, -3.14); bx(b, col("#2c3a5a"), 1.35, 3.3, -3.12, 3.95, 4.62, -3.0); plane(g, 2.44, 1.14, lam("musM", () => ({ map: signTex("musT", [["MUSEUM|170", 0.54, "#fdf6e4"]], "#2c3a5a", 760, 334, "#f0c860", "sans-serif") })), 2.65, 3.96, -2.88);
  b.build(g);
}

// ---------------- rooms ----------------
/** Java above, Australia below, the open sea between them */
export const chartBase = (q: CanvasRenderingContext2D) => { const P = (c: string, pts: [number, number][]) => { q.fillStyle = c; q.strokeStyle = "#3a2430"; q.lineWidth = 7; q.lineJoin = "round"; q.beginPath(); pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); q.fill(); q.stroke(); };
  q.fillStyle = "#f2e4bc"; q.fillRect(0, 0, 800, 1100); q.fillStyle = "#a8e0ea"; q.fillRect(34, 34, 732, 1032); q.strokeStyle = "rgba(60,80,110,.25)"; q.lineWidth = 2; for (let i = 1; i < 8; i++) { q.beginPath(); q.moveTo(34 + i * 92, 34); q.lineTo(34 + i * 92, 1066); q.moveTo(34, 34 + i * 129); q.lineTo(766, 34 + i * 129); q.stroke(); }
  P("#b8cc8c", [[60, 34], [250, 34], [300, 90], [250, 150], [150, 110]]); P("#b8cc8c", [[330, 34], [560, 34], [600, 100], [470, 150], [360, 110]]); P("#c8d890", [[90, 212], [190, 196], [320, 222], [460, 238], [520, 262], [500, 292], [380, 282], [210, 262], [100, 246]]); for (const [x, y, r] of [[556, 288, 17], [610, 300, 24], [672, 312, 20], [724, 296, 18]]) { q.fillStyle = "#c8d890"; q.beginPath(); q.ellipse(x, y, r, r * 0.6, 0.2, 0, 7); q.fill(); q.stroke(); }
  P("#e0b878", [[766, 520], [700, 540], [640, 610], [560, 650], [470, 700], [400, 740], [372, 820], [400, 930], [430, 1010], [420, 1066], [766, 1066]]);
  q.fillStyle = "#3a2430"; q.textAlign = "center"; q.font = "bold 46px serif"; q.fillText("JAVA", 292, 334); q.font = "bold 46px serif"; q.fillText("AUSTRALIA", 556, 900); };
export function buildRooms(g: THREE.Group, refs: Refs) {
  const b = new Batch(); NO_BOTTOM.add(b);
  { const o = ROOM_X[0]; roomShell(b, o); overWall(g, o, "#5a3c28"); // the radio room: a desk of sets, dials, wires, a clock, a fan of papers
    bx(b, col("#8a5a36"), o - 1.7, 0.74, -1.0, o + 1.7, 0.84, 0.1); for (const x of [-1.6, 1.6]) for (const z of [-0.9, 0.0]) bx(b, col("#6a4226"), o + x - 0.05, 0, z - 0.05, o + x + 0.05, 0.74, z + 0.05);
    const set = (x: number, y: number, w: number, hh: number, k: number) => { bx(b, col("#4a5448"), o + x - w / 2, y, -3.95, o + x + w / 2, y + hh, -3.2); plane(g, w - 0.1, hh - 0.1, lam("rs" + k, () => ({ map: ctex("rsT" + k, 512, Math.round((512 * hh) / w), (q) => { const H = q.canvas.height; q.fillStyle = "#5c6858"; q.fillRect(0, 0, 512, H); const n = 2 + (k % 2); for (let i = 0; i < n; i++) { const x2 = (512 * (i + 0.5)) / n, r = Math.min(74, H * 0.26); q.fillStyle = "#f4e4b0"; q.beginPath(); q.arc(x2, H * 0.34, r, 0, 7); q.fill(); q.strokeStyle = "#241c22"; q.lineWidth = 9; q.stroke(); q.lineWidth = 7; q.beginPath(); q.moveTo(x2, H * 0.34); q.lineTo(x2 + r * 0.7 * Math.cos(-2 + i + k), H * 0.34 + r * 0.7 * Math.sin(-2 + i + k)); q.stroke(); q.fillStyle = "#241c22"; q.beginPath(); q.arc(x2, H * 0.78, r * 0.46, 0, 7); q.fill(); q.fillStyle = "#d8c8a0"; q.fillRect(x2 - 4, H * 0.78 - r * 0.44, 8, r * 0.4); } }) })), o + x, y + hh / 2, -3.13); };
    bx(b, col("#7a5030"), o - 3.0, 0.8, -3.98, o + 3.0, 0.92, -3.0); for (const x of [-2.9, 0, 2.9]) bx(b, col("#5a3a22"), o + x - 0.07, 0, -3.9, o + x + 0.07, 0.8, -3.1); set(-1.9, 0.92, 1.7, 1.1, 1); set(0.0, 0.92, 1.6, 1.3, 2); set(1.8, 0.92, 1.5, 1.0, 3); set(-1.2, 2.24, 1.3, 0.7, 4); for (const [x0, y0, x1, y1] of [[-1.9, 2.02, -1.2, 2.24], [0.4, 2.22, 1.6, 1.92], [0.0, 2.22, 0.2, 3.2]] as const) line(b, col("#241c22"), V(o + x0, y0, -3.35), V(o + x1, y1, -3.35), 0.03, 5);
    oilLamp(b, g, refs, o + 1.15, 2.45, -1.3); bx(b, col("#f4eedc"), o + 0.95, 0.85, -0.7, o + 1.4, 0.9, -0.2); b.add(new THREE.CylinderGeometry(0.09, 0.075, 0.2, 14).translate(o + 1.45, 0.94, -0.75), col("#d8d2c4")); }
  { const o = ROOM_X[1]; roomShell(b, o); overWall(g, o, "#5a3c28"); // the chart room: the big chart on the wall (its route is a card on top)
    plane(g, 1.8, 2.475, lam("chM", () => ({ map: ctex("chT", 800, 1100, chartBase) })), o + 0.12, 1.86, -3.86); bx(b, col("#7a4a2a"), o - 0.86, 3.1, -3.98, o + 1.1, 3.2, -3.8); bx(b, col("#7a4a2a"), o - 0.86, 0.54, -3.98, o + 1.1, 0.64, -3.8);
    oilLamp(b, g, refs, o - 1.3, 2.5, -2.9); bx(b, col("#7a5030"), o + 1.6, 0, -3.9, o + 3.4, 1.0, -3.0); for (let i = 0; i < 5; i++) b.add(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 10).rotateZ(Math.PI / 2).translate(o + 2.5, 1.08 + (i > 2 ? 0.13 : 0), -3.62 + (i % 3) * 0.16), col("#f2e4bc")); }
  b.build(g);
}
