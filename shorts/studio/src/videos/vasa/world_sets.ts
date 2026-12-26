// "The Warship That Sank on Day One": the ship, Stockholm, the rooms and the props (world.ts builds them and poses them per frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad } from "./build";
import { ctex, planksHD, water } from "./paint";
import { NOINK } from "./ink";
import { ROOM_X, QY, SY, DK } from "./story";

export const col = (c: string) => lam("c" + c, () => ({ color: c }));
export const dbl = (c: string) => lam("d" + c, () => ({ color: c, side: THREE.DoubleSide }));
/** interior batches get no bottom faces (a ceiling with a bottom face would shade the whole room) */
export const NO_BOTTOM = new WeakSet<Batch>();
export const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile, y0 > 0.05 && !NO_BOTTOM.has(b)), m);
export const plane = (parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m;
};
export const glow = (parent: THREE.Object3D, x: number, y: number, z: number, r = 0.12, c: [number, number, number] = [7, 4.4, 1.8]) => {
  const l = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), fog: false })); l.position.set(x, y, z); l.layers.set(NOINK); parent.add(l); return l;
};
export const line = (b: Batch, m: THREE.Material, a: THREE.Vector3, c: THREE.Vector3, r = 0.03, seg = 5) => {
  const d = c.clone().sub(a), L = d.length(), geo = new THREE.CylinderGeometry(r, r, L, seg);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); b.add(geo, m);
};
const hash = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const rep = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export type Refs = { nightGlows: THREE.Mesh[]; waterTex: THREE.Texture[]; pins: THREE.Mesh[]; zones: Record<string, THREE.Group>; wins: THREE.MeshLambertMaterial[] };
const INK = "#241726";
type G2 = CanvasRenderingContext2D;
const word = (q: G2, s: string, x: number, y: number, px: number, c: string, w = 0, font = "sans-serif") => { q.fillStyle = c; q.textAlign = "center"; q.textBaseline = "middle"; q.font = `bold ${px}px ${font}`; const tw = q.measureText(s).width; if (w && tw > w) q.font = `bold ${Math.floor((px * w) / tw)}px ${font}`; q.fillText(s, x, y); };
const box2 = (q: G2, x: number, y: number, w: number, h: number, c: string, o = 6) => { q.fillStyle = INK; q.fillRect(x - o, y - o, w + 2 * o, h + 2 * o); q.fillStyle = c; q.fillRect(x, y, w, h); };

const groundTex = (key: string, base: string, lo: string, hi: string, pebble: string) => ctex("gr" + key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = r() > 0.5 ? lo : hi; g.globalAlpha = 0.18 + 0.2 * r(); g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 110, 14 + r() * 50, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 700; i++) { g.fillStyle = r() > 0.5 ? pebble : hi; const s = 2 + r() * 6; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, s, s * 0.7, r() * 3, 0, 7); g.fill(); }
});
const grass = () => lam("fgrass", () => ({ map: rep(groundTex("fg", "#a3ae5c", "#8f9c4e", "#b9bf72", "#7c8a44")) }));
const dirt = () => lam("fdirt", () => ({ map: rep(groundTex("fd", "#9a6e48", "#84593a", "#b0845a", "#6e4a32")) }));
const roadM = () => lam("froad", () => ({ map: rep(groundTex("fr", "#b8a48c", "#a48f78", "#cab8a0", "#8c7964")) }));
const plasterM = (k: string, c: string) => lam("pl" + k, () => ({ map: rep(ctex("plT" + k, 512, 512, (g, r) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,244,220,.09)" : "rgba(50,28,24,.07)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 40 + r() * 90, 20 + r() * 50, r() * 3, 0, 7); g.fill(); } })) }));
const tileM = (k: string, c: string, seam: string, n = 4) => lam("tl" + k, () => ({ map: rep(ctex("tlT" + k, 512, 512, (g) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); g.fillStyle = seam; for (let i = 0; i < n; i++) { g.fillRect((i * 512) / n, 0, 5, 512); g.fillRect(0, (i * 512) / n, 512, 5); } })) }));
const checkM = (k: string, a: string, c: string) => lam("ck" + k, () => ({ map: rep(ctex("ckT" + k, 512, 512, (q) => { q.fillStyle = a; q.fillRect(0, 0, 512, 512); q.fillStyle = c; q.fillRect(0, 0, 256, 256); q.fillRect(256, 256, 256, 256); })) }));
// ---------------- the ship ----------------
type HullOpts = { L: number; B: number; deck: number; keel: number; top: string; wale: string; wood: string; bottom: string; stern: THREE.Material };
const L = 48, B = 11, KEEL = -4.6, HN = 2.6;
const wOf = (s: number) => (s > 0.62 ? (B / 2) * Math.sqrt(Math.max(0, 1 - ((s - 0.62) / 0.38) ** 2)) : (B / 2) * (1 - 0.3 * ((0.62 - s) / 0.62) ** 2));
const topOf = (s: number) => DK + 0.55 + 0.7 * (Math.abs(s - 0.5) * 2) ** 2.5;
/** the half width of the hull at height y, z metres from amidships */
export const hullX = (y: number, z: number) => { const s = (z + L / 2) / L, tp = topOf(s), sn = Math.pow(Math.max(0, Math.min(1, (tp - y) / (tp - KEEL))), HN / 2); return wOf(s) * Math.pow(Math.sqrt(Math.max(0, 1 - sn * sn)), 2 / HN); };
/** gun ports: two decks */
export const PORTZ = [-17.5, -13.4, -9.3, -5.2, -1.1, 3.0, 7.1, 11.2], PORTY = [1.35, 3.35];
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
  const { deck, keel } = o, NL = 36, NJ = 20, n = HN;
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
    line(b, col("#5a3a22"), V(sd * wOf(s0), topOf(s0), -L / 2 + s0 * L), V(sd * wOf(s1), topOf(s1), -L / 2 + s1 * L), 0.06); }
  return { wOf, topOf };
};


const GOLD = "#e8b040", RED = "#b8362c";
const lionFace = (q: G2, x: number, y: number, s: number) => { q.save(); q.translate(x, y); q.scale(s, s); q.fillStyle = INK; q.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, r = i % 2 ? 50 : 40; q.lineTo(r * Math.cos(a), r * Math.sin(a)); } q.fill(); q.fillStyle = "#c8862c"; q.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, r = i % 2 ? 44 : 35; q.lineTo(r * Math.cos(a), r * Math.sin(a)); } q.fill(); q.fillStyle = "#f4c85a"; q.beginPath(); q.arc(0, 0, 28, 0, 7); q.fill(); q.fillStyle = INK; for (const d of [-11, 11]) { q.beginPath(); q.arc(d, -6, 4.5, 0, 7); q.fill(); } q.beginPath(); q.moveTo(-7, 5); q.lineTo(7, 5); q.lineTo(0, 13); q.fill(); q.lineWidth = 4; q.strokeStyle = INK; q.beginPath(); q.arc(-6, 13, 6, 0, 3); q.stroke(); q.beginPath(); q.arc(6, 13, 6, 0, 3); q.stroke(); q.restore(); };
const crownG = (q: G2, x: number, y: number, s: number) => { q.save(); q.translate(x, y); q.scale(s, s); q.fillStyle = "#f8d060"; q.strokeStyle = INK; q.lineWidth = 7; q.beginPath(); q.moveTo(-40, 24); q.lineTo(-48, -20); q.lineTo(-22, 2); q.lineTo(0, -34); q.lineTo(22, 2); q.lineTo(48, -20); q.lineTo(40, 24); q.closePath(); q.fill(); q.stroke(); q.restore(); };
/** the great stern: red boards crowded with gilded figures (1024 x 1536) */
const sternT = (old: boolean) => ctex("sternT" + old, 1024, 1536, (q) => {
  const bg = old ? "#5a4030" : RED, gd = old ? "#8a6844" : "#f0bc48", dk = old ? "#3c2a22" : "#7a201e";
  q.fillStyle = bg; q.fillRect(0, 0, 1024, 1536); q.fillStyle = dk; for (let x = 0; x < 1024; x += 64) q.fillRect(x, 0, 4, 1536);
  const band = (y: number, h: number) => { q.fillStyle = INK; q.fillRect(0, y - 7, 1024, h + 14); q.fillStyle = gd; q.fillRect(0, y, 1024, h); q.fillStyle = dk; for (let x = 14; x < 1024; x += 46) { q.beginPath(); q.arc(x + 9, y + h / 2, h * 0.24, 0, 7); q.fill(); } };
  const man = (x: number, y: number, s: number) => { q.save(); q.translate(x, y); q.scale(s, s); q.strokeStyle = INK; q.lineWidth = 9; q.fillStyle = gd; q.beginPath(); q.moveTo(-26, 90); q.lineTo(-34, -6); q.quadraticCurveTo(0, -34, 34, -6); q.lineTo(26, 90); q.closePath(); q.fill(); q.stroke(); q.beginPath(); q.arc(0, -46, 24, 0, 7); q.fill(); q.stroke(); q.fillStyle = INK; for (const d of [-9, 9]) { q.beginPath(); q.arc(d, -48, 3.5, 0, 7); q.fill(); } q.restore(); };
  for (const [y, h] of [[0, 44], [330, 36], [820, 40], [1130, 36], [1490, 46]] as const) band(y, h);
  // the shield of Sweden between two lions
  q.fillStyle = INK; q.beginPath(); q.moveTo(372, 408); q.lineTo(652, 408); q.lineTo(652, 640); q.quadraticCurveTo(640, 760, 512, 802); q.quadraticCurveTo(384, 760, 372, 640); q.fill(); q.fillStyle = old ? "#74583e" : "#3a66a8"; q.beginPath(); q.moveTo(388, 424); q.lineTo(636, 424); q.lineTo(636, 636); q.quadraticCurveTo(624, 744, 512, 782); q.quadraticCurveTo(400, 744, 388, 636); q.fill();
  for (const [x, y] of [[446, 500], [578, 500], [512, 640]] as const) crownG(q, x, y, 1.05);
  for (const s of [-1, 1]) { const x = 512 + s * 268; q.strokeStyle = INK; q.lineWidth = 10; q.fillStyle = gd; q.beginPath(); q.moveTo(x + s * 60, 790); q.lineTo(x + s * 74, 560); q.lineTo(x - s * 20, 520); q.lineTo(x - s * 96, 560); q.lineTo(x - s * 30, 610); q.lineTo(x - s * 40, 790); q.closePath(); q.fill(); q.stroke(); lionFace(q, x - s * 4, 480, 1.7); }
  for (let i = 0; i < 9; i++) man(80 + i * 108, 230, 1.0);
  for (let i = 0; i < 6; i++) { const x = 60 + i * 156; q.fillStyle = INK; q.fillRect(x, 900, 124, 190); q.fillStyle = old ? "#2c2024" : "#ffd98a"; q.fillRect(x + 12, 912, 100, 166); q.fillStyle = INK; q.fillRect(x + 56, 912, 11, 166); q.fillRect(x + 12, 988, 100, 11); }
  for (let i = 0; i < 8; i++) man(90 + i * 120, 1330, 1.35);
});
const sailT = () => ctex("sailT", 512, 512, (g, r) => { g.fillStyle = "#f6ecd2"; g.fillRect(0, 0, 512, 512); for (let x = 0; x < 512; x += 64) { g.fillStyle = r() > 0.5 ? "rgba(200,170,120,.14)" : "rgba(255,255,255,.2)"; g.fillRect(x, 0, 64, 512); g.fillStyle = "rgba(120,90,60,.4)"; g.fillRect(x, 0, 4, 512); } g.fillStyle = "rgba(90,60,40,.75)"; g.fillRect(0, 0, 512, 12); g.fillRect(0, 500, 512, 12); g.fillRect(0, 0, 12, 512); g.fillRect(500, 0, 12, 512); });
/** masts: z, height over the deck, yards [height, half length] */
export const MASTS: [number, number, [number, number][]][] = [[12.8, 23, [[11.5, 5.4], [18.6, 3.9]]], [-1.6, 27, [[13, 6.2], [21.6, 4.5]]], [-15.4, 18.5, [[13.6, 3.6]]]];
/** the four sails she set: z, yard height over the deck, size */
export const SAILS: [number, number, number][] = [[12.8, 11.5, 1.0], [12.8, 18.6, 0.72], [-1.6, 21.6, 0.84], [-15.4, 13.6, 0.66]];
const portInto = (b: Batch, s: number, y: number, z: number, open: boolean) => {
  const x = hullX(y, z) + 0.05, w = 0.46;
  if (open) { bx(b, col("#1c1018"), s * x - 0.16, y - w, z - w, s * x + 0.1, y + w, z + w); // the red lid stands up over the hole, its lion showing
    bx(b, col(RED), Math.min(s * x, s * (x + 0.95)), y + w + 0.06, z - w - 0.05, Math.max(s * x, s * (x + 0.95)), y + w + 0.2, z + w + 0.05);
    b.add(new THREE.CylinderGeometry(0.19, 0.25, 1.5, 14).rotateZ(-s * Math.PI / 2).translate(s * (x + 0.65), y - 0.06, z), col("#b8863a")); b.add(new THREE.TorusGeometry(0.2, 0.06, 8, 16).rotateY(Math.PI / 2).translate(s * (x + 1.38), y - 0.06, z), col("#d8a444")); b.add(new THREE.CircleGeometry(0.14, 14).rotateY(s * Math.PI / 2).translate(s * (x + 1.42), y - 0.06, z), col("#120a10")); }
  else { bx(b, col(INK), s * x - 0.1, y - w - 0.07, z - w - 0.07, s * x + 0.1, y + w + 0.07, z + w + 0.07); b.add(quad(V(s * (x + 0.14), y - w, z + s * w), V(s * (x + 0.14), y - w, z - s * w), V(s * (x + 0.14), y + w, z - s * w), V(s * (x + 0.14), y + w, z + s * w)), lam("lidM", () => ({ map: ctex("lidT", 128, 128, (q) => { q.fillStyle = RED; q.fillRect(0, 0, 128, 128); lionFace(q, 64, 64, 1.15); }) }))); }
};
/** mode: open | shut | bare (ports added one by one) | wreck | museum */
const vasa = (b: Batch, mode: string) => {
  const old = mode === "wreck" || mode === "museum", wd = old ? "#5a4030" : "#8e5a36", red = old ? "#4c352a" : RED, gd = old ? "#7a5c3e" : GOLD, dark = old ? "#3a2820" : "#6a3a26";
  hull(b, { L, B, deck: DK, keel: KEEL, top: red, wale: gd, wood: wd, bottom: old ? "#46322a" : "#e4d8c0", stern: col(red) });
  // the sterncastle: two storeys, gold strips, a rail of posts; its front looks onto the waist
  const C1 = DK + 2.5, C2 = DK + 4.8, R0 = col(red), G0 = col(gd), W0 = col(wd);
  bx(b, R0, -4.05, DK, -23.9, 4.05, C1, -9); bx(b, R0, -3.5, C1, -23.9, 3.5, C2, -16.4);
  for (const [x, y, z0, z1] of [[4.05, C1, -23.9, -9], [3.5, C2, -23.9, -16.4]] as const) { bx(b, G0, -x - 0.14, y, z0, x + 0.14, y + 0.16, z1 + 0.14); for (const s of [-1, 1]) { for (let z = z0 + 0.5; z < z1; z += 1.05) bx(b, G0, s * x - 0.07, y + 0.16, z, s * x + 0.07, y + 0.8, z + 0.14); bx(b, col(dark), s * x - 0.12, y + 0.8, z0, s * x + 0.12, y + 0.94, z1); } for (let xx = -x + 0.5; xx < x; xx += 1.05) bx(b, G0, xx, y + 0.16, z1 - 0.1, xx + 0.14, y + 0.8, z1 + 0.04); bx(b, col(dark), -x, y + 0.8, z1 - 0.14, x, y + 0.94, z1 + 0.1); }
  for (const s of [-1, 1]) { for (let z = -21.8; z < -10; z += 2.6) { b.add(quad(V(s * 4.17, DK + 0.9, z + s * 0.6), V(s * 4.17, DK + 0.9, z - s * 0.6), V(s * 4.17, DK + 2.1, z - s * 0.6), V(s * 4.17, DK + 2.1, z + s * 0.6)), lam("cw" + old, () => ({ map: ctex("cwT" + old, 128, 128, (q) => { q.fillStyle = INK; q.fillRect(0, 0, 128, 128); q.fillStyle = gd; q.fillRect(6, 6, 116, 116); q.fillStyle = INK; q.fillRect(20, 20, 88, 88); q.fillStyle = old ? "#2a2026" : "#ffd98a"; q.fillRect(27, 27, 74, 74); q.fillStyle = INK; q.fillRect(60, 27, 8, 74); q.fillRect(27, 60, 74, 8); }) }))); }
    // the quarter gallery: a green-roofed turret
    b.add(new THREE.CylinderGeometry(0.95, 0.7, 3.4, 12).translate(s * 4.1, DK + 0.7, -22.6), G0); b.add(new THREE.ConeGeometry(1.15, 1.9, 12).translate(s * 4.1, DK + 3.35, -22.6), col(old ? "#4a3a2c" : "#4a8a72")); }
  // the front of the castle: a door, two windows, two stairs
  bx(b, col(INK), -0.72, DK, -9, 0.72, DK + 2.12, -8.88); bx(b, col(dark), -0.6, DK, -8.9, 0.6, DK + 2.0, -8.8); b.add(new THREE.SphereGeometry(0.07, 8, 6).translate(0.4, DK + 1.0, -8.72), G0);
  for (const s of [-1, 1]) { b.add(quad(V(s * 1.65 - 0.5, DK + 0.95, -8.84), V(s * 1.65 + 0.5, DK + 0.95, -8.84), V(s * 1.65 + 0.5, DK + 1.95, -8.84), V(s * 1.65 - 0.5, DK + 1.95, -8.84)), lam("cw" + old, () => ({}))); for (let k = 0; k < 7; k++) bx(b, W0, s * 3.2 - 0.62, DK, -8.9 + (6 - k) * 0.3 - 0.0, s * 3.2 + 0.62, DK + 0.35 * (k + 1), -8.6 + (6 - k) * 0.3); }
  // the stern: the painted board, narrowing upward, carved finials, three lanterns
  b.add(quad(V(3.9, 1.7, -24.2), V(-3.9, 1.7, -24.2), V(-3.0, DK + 6.3, -24.5), V(3.0, DK + 6.3, -24.5)), lam("sternM" + old, () => ({ map: sternT(old), side: THREE.DoubleSide }))); b.add(quad(V(-3.95, 1.6, -24.05), V(3.95, 1.6, -24.05), V(3.05, DK + 6.35, -24.35), V(-3.05, DK + 6.35, -24.35)), col(red));
  for (const s of [-1, 0, 1]) { b.add(new THREE.SphereGeometry(0.42, 14, 10).translate(s * 2.7, DK + 6.7 + (s ? 0 : 0.5), -24.4), G0); if (!old) { line(b, col(dark), V(s * 1.6, DK + 5.6, -24.5), V(s * 1.6, DK + 6.8, -25.1), 0.06, 6); b.add(new THREE.CylinderGeometry(0.34, 0.24, 0.7, 8).translate(s * 1.6, DK + 7.1, -25.1), col("#ffdc8a")); b.add(new THREE.ConeGeometry(0.4, 0.36, 8).translate(s * 1.6, DK + 7.6, -25.1), G0); } }
  // forecastle, beak and the leaping lion
  bx(b, R0, -3.6, DK, 14.6, 3.6, DK + 1.9, 18.4); bx(b, G0, -3.75, DK + 1.9, 14.45, 3.75, DK + 2.06, 18.55); bx(b, col(dark), -0.6, DK, 14.44, 0.6, DK + 1.6, 14.62);
  for (let k = 0; k < 5; k++) { const z = 22.4 + k * 1.5, w = 1.15 - 0.19 * k; bx(b, k % 2 ? G0 : R0, -w, 3.6 + 0.2 * k, z, w, 4.6 + 0.24 * k, z + 1.5); }
  { const c = gd; b.add(new THREE.CapsuleGeometry(0.5, 1.8, 6, 14).rotateX(1.05).translate(0, 5.9, 29.2), col(c)); b.add(new THREE.SphereGeometry(0.85, 16, 12).scale(1, 1, 0.7).translate(0, 6.9, 30.0), col(old ? "#6a4e36" : "#c8862c")); b.add(new THREE.SphereGeometry(0.55, 16, 12).translate(0, 6.95, 30.45), col(c)); b.add(new THREE.SphereGeometry(0.24, 10, 8).translate(0, 6.8, 30.95), col(c)); for (const s of [-1, 1]) { b.add(new THREE.SphereGeometry(0.085, 8, 6).translate(s * 0.23, 7.12, 30.93), col(INK)); line(b, col(c), V(s * 0.45, 6.1, 29.8), V(s * 0.6, 6.3, 31.1), 0.16, 8); } }
  // masts, yards with their furled sails, shrouds, tops
  const spar = col(old ? "#4a352a" : "#b8864c"), rope = col(old ? "#33261f" : "#3a2a26");
  line(b, spar, V(0, DK + 1.0, 18), V(0, DK + (mode === "wreck" ? 3.4 : 6.6), mode === "wreck" ? 26 : 36), 0.27, 10);
  for (const [z, h0, yards] of MASTS) { const h = mode === "wreck" ? (z > 0 ? 9 : z > -5 ? 12.5 : 0) : h0; if (!h) continue; const base = z < -9 ? DK + 2.4 : DK;
    line(b, spar, V(0, base, z), V(0, DK + h, z), 0.32, 12); if (mode !== "wreck") { b.add(new THREE.CylinderGeometry(1.0, 0.7, 0.55, 14).translate(0, DK + h * 0.6, z), col(dark)); b.add(new THREE.SphereGeometry(0.3, 10, 8).translate(0, DK + h, z), G0); }
    if (mode !== "wreck") for (const [y, w] of yards) { line(b, spar, V(-w, DK + y, z + 0.42), V(w, DK + y, z + 0.42), 0.14, 8); if (!old) { b.add(new THREE.CapsuleGeometry(0.27, 2 * w - 1.6, 5, 12).rotateZ(Math.PI / 2).translate(0, DK + y + 0.24, z + 0.5), col("#f0e6cc")); } }
    if (mode !== "wreck") for (const s of [-1, 1]) for (const dz of [-1.5, -0.5, 0.5]) line(b, rope, V(0, DK + h * 0.6, z), V(s * Math.max(2.6, wOf((z + L / 2) / L) * 0.97), z < -9 ? DK + 2.6 : topOf((z + L / 2) / L), z + dz), 0.045);
  }
  if (mode !== "wreck") { line(b, rope, V(0, DK + 6.4, 35.6), V(0, DK + 22, 12.8), 0.04); line(b, rope, V(0, DK + 22, 12.8), V(0, DK + 26, -1.6), 0.04); line(b, rope, V(0, DK + 25, -1.6), V(0, DK + 18, -15.4), 0.04); }
  // the waist: a grating, coils of rope, small deck guns against the rail
  bx(b, col(dark), -1.4, DK, 6.6, 1.4, DK + 0.22, 9.4); if (!old) for (const [x, z] of [[-3.8, 9.8], [3.9, -5.6]] as const) for (const k of [0, 1]) b.add(new THREE.TorusGeometry(0.34 - 0.04 * k, 0.08, 6, 16).rotateX(Math.PI / 2).translate(x, DK + 0.09 + 0.13 * k, z), col("#d0b078"));
  if (mode === "open" || mode === "shut" || mode === "museum") for (const s of [-1, 1]) for (const y of PORTY) for (const z of PORTZ) { if (mode === "museum") { const x = hullX(y, z) + 0.04; bx(b, col("#1c1216"), s * x - 0.1, y - 0.46, z - 0.46, s * x + 0.08, y + 0.46, z + 0.46); } else portInto(b, s, y, z, mode === "open"); }
  if (mode === "wreck") for (const s of [-1, 1]) for (const y of PORTY) for (const z of PORTZ) { const x = hullX(y, z) + 0.04; bx(b, col("#1a1218"), s * x - 0.1, y - 0.46, z - 0.46, s * x + 0.08, y + 0.46, z + 0.46); }
};

// ---------------- Stockholm: water, the quay, the far town ----------------
const water2 = (refs: Refs, tint: string) => lam("sea" + tint, () => { const wt = rep(water()); wt.repeat.set(1, 1); if (!refs.waterTex.includes(wt)) refs.waterTex.push(wt); return { map: wt, color: tint }; });
const HOUSE = ["#e8b45c", "#d87a50", "#f0d49a", "#c85a44", "#e0a070", "#d8c8a0", "#e89a5c"], ROOFS = ["#8a4038", "#5a5464", "#a04c3c"];
/** a tall gabled town house, its front painted (facing +z) */
const townHouse = (b: Batch, x: number, y: number, z: number, w: number, h: number, i: number) => {
  const c = HOUSE[i % 7], m = x + w / 2, k = `th${i % 7}`; b.add(boxGeo(V(x, y, z - 9), V(x + w, y + h, z), 0), col(c));
  const front = lam(k, () => ({ map: ctex(k + "T", 512, 768, (q) => { q.fillStyle = c; q.fillRect(0, 0, 512, 768); q.fillStyle = "rgba(60,30,30,.16)"; q.fillRect(0, 700, 512, 68); q.fillStyle = "#f8ecd4"; q.fillRect(0, 0, 512, 16); for (let r = 0; r < 4; r++) for (let j = 0; j < 4; j++) { if (r === 3 && (j === 1 || j === 2)) continue; const X = 38 + j * 118, Y = 50 + r * 172; q.fillStyle = INK; q.fillRect(X - 6, Y - 6, 92, 126); q.fillStyle = "#f8ecd4"; q.fillRect(X, Y, 80, 114); q.fillStyle = "#4a5a78"; q.fillRect(X + 9, Y + 9, 62, 96); q.fillStyle = "#f8ecd4"; q.fillRect(X + 36, Y + 9, 8, 96); q.fillRect(X + 9, Y + 52, 62, 8); } q.fillStyle = INK; q.fillRect(188, 548, 136, 220); q.fillStyle = "#4a6a5a"; q.fillRect(198, 558, 116, 210); q.fillStyle = INK; q.fillRect(253, 558, 6, 210); }) }));
  b.add(quad(V(x, y, z + 0.14), V(x + w, y, z + 0.14), V(x + w, y + h, z + 0.14), V(x, y + h, z + 0.14)), front);
  const t = new THREE.BufferGeometry(), rh = 3.4 + (i % 3) * 0.6; t.setAttribute("position", new THREE.Float32BufferAttribute([x, y + h, z + 0.14, x + w, y + h, z + 0.14, m, y + h + rh, z + 0.14], 3)); t.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); t.computeVertexNormals(); b.add(t, col(c)); const r = dbl(ROOFS[i % 3]);
  b.add(quad(V(x - 0.4, y + h - 0.35, z + 0.3), V(m, y + h + rh + 0.1, z + 0.3), V(m, y + h + rh + 0.1, z - 9), V(x - 0.4, y + h - 0.35, z - 9)), r); b.add(quad(V(m, y + h + rh + 0.1, z + 0.3), V(x + w + 0.4, y + h - 0.35, z + 0.3), V(x + w + 0.4, y + h - 0.35, z - 9), V(m, y + h + rh + 0.1, z - 9)), r);
};
const barrelAt = (b: Batch, x: number, y: number, z: number, s = 1) => { b.add(new THREE.CylinderGeometry(0.34 * s, 0.34 * s, 0.95 * s, 16).translate(x, y + 0.475 * s, z), col("#9a6a3c")); b.add(new THREE.CylinderGeometry(0.4 * s, 0.4 * s, 0.4 * s, 16).translate(x, y + 0.475 * s, z), col("#a87444")); for (const k of [0.15, 0.8]) b.add(new THREE.CylinderGeometry(0.375 * s, 0.375 * s, 0.08 * s, 16).translate(x, y + k * s, z), col("#4a4048")); };
const crateAt = (b: Batch, x: number, y: number, z: number, s: number) => { bx(b, col("#b8895a"), x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2); bx(b, col("#7a5434"), x - s / 2 - 0.03, y + s * 0.42, z - s / 2 - 0.03, x + s / 2 + 0.03, y + s * 0.58, z + s / 2 + 0.03); };
const tree = (b: Batch, x: number, y: number, z: number, s: number, i: number) => { line(b, col("#6a4a38"), V(x, y, z), V(x, y + 3 * s, z), 0.18 * s, 7); for (const [dx, dy, r] of [[0, 4.2, 1.7], [-1.1, 3.4, 1.2], [1.1, 3.5, 1.25]] as const) b.add(new THREE.IcosahedronGeometry(r * s, 3).translate(x + dx * s, y + dy * s, z + dx * 0.3), col(["#5a9a50", "#68a858", "#4e8c4a"][i % 3])); };
export function buildSea(root: THREE.Group, refs: Refs) {
  const zone = (k: string) => { const q = new THREE.Group(); root.add(q); refs.zones[k] = q; return q; };
  let b = new Batch(); const E = 1500; b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 130, 130), water2(refs, "#b4dce4")); b.build(root, false); b = new Batch();
  // the far town: a stone bank, two rows of houses, the castle with its three-crown tower, two steeples, wooded rock either side
  let g = zone("town"); const Z = -118, Q2 = 2.2; bx(b, col("#b8a898"), -92, -1, Z - 40, 92, Q2, Z + 6);
  for (let i = 0; i < 17; i++) { const x = -88 + i * 9.6; if (x > -14 && x < 16) continue; townHouse(b, x, Q2, Z - 14, 8.4, 11 + 4 * hash(i, 2), i + 2); } for (let i = 0; i < 17; i++) { const x = -84 + i * 9.6; if (x > -16 && x < 18) continue; townHouse(b, x, Q2, Z, 8.2, 8.5 + 3 * hash(i, 4), i * 3 + 1); }
  { const s = col("#e4d0b0"), s2 = col("#cdb494"); bx(b, s, -15, Q2, Z - 20, 19, Q2 + 15, Z - 2); bx(b, s2, -15.4, Q2 + 14.6, Z - 20, 19.4, Q2 + 15.6, Z - 1.7); for (const x of [-15, 19]) { b.add(new THREE.CylinderGeometry(3.4, 3.6, 19, 20).translate(x, Q2 + 9.5, Z - 3), s); b.add(new THREE.ConeGeometry(4.0, 6, 20).translate(x, Q2 + 22, Z - 3), col("#5a8a7a")); }
    b.add(new THREE.CylinderGeometry(4.2, 4.4, 32, 24).translate(3, Q2 + 16, Z - 12), s); b.add(new THREE.CylinderGeometry(4.9, 4.9, 1.6, 24).translate(3, Q2 + 32, Z - 12), s2); b.add(new THREE.ConeGeometry(4.5, 9, 24).translate(3, Q2 + 37, Z - 12), col("#5a8a7a")); for (const [dx, dy] of [[-0.9, 42.2], [0.9, 42.2], [0, 43.4]] as const) b.add(new THREE.SphereGeometry(0.75, 10, 8).translate(3 + dx, Q2 + dy, Z - 12), col("#f0c040"));
    for (let i = 0; i < 7; i++) for (const y of [4, 9.4]) bx(b, col("#4a4a5e"), -10.6 + i * 4.2, Q2 + y, Z - 2.1, -9.0 + i * 4.2, Q2 + y + 2.8, Z - 1.75); bx(b, col("#5a3a2e"), 0, Q2, Z - 2.1, 4, Q2 + 3.6, Z - 1.7); }
  for (const [x, h] of [[-47, 25], [52, 21]] as const) { bx(b, col("#c87860"), x - 3, Q2, Z - 32, x + 3, Q2 + h, Z - 26); b.add(new THREE.ConeGeometry(3.7, 17, 8).translate(x, Q2 + h + 8.5, Z - 29), col("#5a8a7a")); b.add(new THREE.SphereGeometry(0.6, 10, 8).translate(x, Q2 + h + 17.4, Z - 29), col("#f0c040")); }
  for (const s of [-1, 1]) { for (const [x, r, h] of [[126, 46, 12], [190, 56, 17], [262, 60, 14]] as const) b.add(new THREE.SphereGeometry(1, 30, 10, 0, 6.2832, 0, 1.5708).scale(r, h, 30).translate(s * x, -1, Z - 22 + 0.1 * x), col(s > 0 ? "#7a9a68" : "#88a672")); for (let i = 0; i < 12; i++) tree(b, s * (98 + i * 9), 2 + 7 * Math.sin(((i % 6) / 6) * 3.14), Z - 2 + 6 * hash(i, s + 5), 2.0, i); }
  b.build(g); b = new Batch();
  // the quay the ship lies at: along her starboard side (x < -7)
  g = zone("quay"); { const st = lam("quayS", () => ({ map: rep(stoneT()) })), pl = lam("quayP", () => ({ map: rep(planksHD()) })); bx(b, st, -90, -1.2, -64, -8, QY - 0.22, 60, 4); bx(b, pl, -90, QY - 0.22, -64, -7.8, QY, 60, 3); bx(b, col("#6a4a34"), -7.8, QY - 0.5, -64, -7.5, QY + 0.1, 60);
    for (let z = -54; z < 58; z += 9) { b.add(new THREE.CylinderGeometry(0.24, 0.3, 0.8, 12).translate(-8.6, QY + 0.4, z), col("#4a4250")); b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.18, 12).translate(-8.6, QY + 0.88, z), col("#5a5262")); }
    for (let i = 0; i < 9; i++) { const z0 = -58 + i * 12, hh = 8 + 3 * hash(i, 6), c = HOUSE[(i * 3) % 7]; bx(b, col(c), -34, QY, z0, -24, QY + hh, z0 + 10.6); for (const y of [1.6, 5]) for (const dz of [1.6, 4.6, 7.6]) { bx(b, col("#f8ecd4"), -24.1, QY + y, z0 + dz - 0.1, -23.88, QY + y + 2.1, z0 + dz + 1.6); bx(b, col("#4a5a78"), -24, QY + y + 0.14, z0 + dz + 0.06, -23.8, QY + y + 1.96, z0 + dz + 1.44); }
      const mm = z0 + 5.3, rh = 3.6; const t = new THREE.BufferGeometry(); t.setAttribute("position", new THREE.Float32BufferAttribute([-24, QY + hh, z0 + 10.6, -24, QY + hh, z0, -24, QY + hh + rh, mm], 3)); t.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); t.computeVertexNormals(); b.add(t, dbl(c)); const r = dbl(ROOFS[i % 3]); b.add(quad(V(-23.7, QY + hh - 0.3, z0 + 11), V(-23.7, QY + hh + rh, mm), V(-34, QY + hh + rh, mm), V(-34, QY + hh - 0.3, z0 + 11)), r); b.add(quad(V(-23.7, QY + hh + rh, mm), V(-23.7, QY + hh - 0.3, z0 - 0.4), V(-34, QY + hh - 0.3, z0 - 0.4), V(-34, QY + hh + rh, mm)), r); }
    // stores, a timber crane, a lamp
    for (const [x, z] of [[-13.6, 3], [-14.7, 2.4], [-13.9, 1.4], [-17, 27], [-18.1, 27.4]] as const) barrelAt(b, x, QY, z); for (const [x, y, z, s] of [[-18, 0, 7, 1.3], [-16.6, 0, 6.6, 1.0], [-17.8, 1.3, 7, 0.9], [-19, 0, 21, 1.2]] as const) crateAt(b, x, QY + y, z, s);
    line(b, col("#8a5a34"), V(-15, QY, -8), V(-15, QY + 10, -8), 0.3, 8); line(b, col("#8a5a34"), V(-15, QY + 9.4, -8), V(-9.4, QY + 12.8, -8), 0.2, 8); line(b, col("#8a5a34"), V(-15, QY + 6, -8), V(-12, QY + 11, -8), 0.14, 7); line(b, col("#3a2a26"), V(-9.4, QY + 12.8, -8), V(-9.4, QY + 7, -8), 0.05, 5); crateAt(b, -9.4, QY + 5.8, -8, 1.2); }
  b.build(g); b = new Batch();
  // the shore where the crowd stands (z < -34)
  g = zone("shore"); { bx(b, lam("quayS", () => ({})), -130, -1.2, -100, 130, SY - 0.06, -34, 4); b.add(quad(V(-130, SY + 0.04, -34.7), V(130, SY + 0.04, -34.7), V(130, SY + 0.04, -100), V(-130, SY + 0.04, -100), 32, 8), lam("shG", () => ({ map: rep(groundTex("shg", "#a8b068", "#94a058", "#bcc27e", "#80904c")) })));
    for (let i = 0; i < 24; i++) townHouse(b, -118 + i * 9.8, SY, -50, 8.6, 7.6 + 3 * hash(i, 7), i * 2 + 1); for (let i = 0; i < 9; i++) tree(b, -78 + i * 19.6 + 3 * hash(i, 3), SY, -46.5, 1.15, i);
    for (const x of [-15, -5.4, 4.2, 13.8]) line(b, col("#e8dcc0"), V(x, SY, -40.4), V(x, SY + 6.2, -40.4), 0.08, 8); }
  b.build(g); b = new Batch();
  // 1961: two lifting pontoons, a jetty for the divers
  g = zone("lift"); for (const s of [-1, 1]) { const x = s * 10.5; bx(b, col("#c8a83c"), x - 2.4, -1, -26, x + 2.4, 1.8, 18); bx(b, col("#3a3a48"), x - 2.5, 1.7, -26.1, x + 2.5, 1.98, 18.1); bx(b, col("#d8dce4"), x - 1.5, 1.98, -16, x + 1.5, 4.8, -9); bx(b, col("#3a4a66"), x - 1.54, 3.2, -15.4, x + 1.54, 4.3, -9.6); for (const z of [-20, -2, 12]) { line(b, col("#e8683a"), V(x, 1.98, z), V(x, 7.4, z), 0.22, 8); line(b, col("#e8683a"), V(x, 7.2, z), V(x - s * 4.6, 8.6, z), 0.17, 8); line(b, col("#2a2630"), V(x - s * 4.6, 8.6, z), V(x - s * 4.6, 0, z), 0.06, 5); } } b.build(g); b = new Batch();
  g = zone("raft"); bx(b, lam("quayP", () => ({})), -16, 1.1, 17.6, -6.6, 1.42, 21.4, 3); bx(b, col("#6a4a34"), -16, 0.8, 21.2, -6.6, 1.1, 21.4); for (const x of [-15.6, -11.3, -7]) for (const z of [17.9, 21.1]) b.add(new THREE.CylinderGeometry(0.18, 0.18, 2.4, 10).translate(x, z > 20 ? -0.42 : 0.6, z), col("#5a4030")); b.build(g);
}
const stoneT = () => ctex("quayST", 512, 512, (g, r) => { g.fillStyle = "#8a7c72"; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { g.fillStyle = ["#b8a898", "#aa9a8c", "#c4b4a2"][Math.floor(r() * 3)]; g.fillRect(x * 128 + (y % 2) * 64 + 3, y * 64 + 3, 122, 58); } });

// ---------------- the deep ----------------
export function buildDeep(g: THREE.Group) {
  const b = new Batch(), m = lam("mud", () => ({ map: rep(groundTex("mud", "#5a7a72", "#4a6862", "#6c8c80", "#3e5a56")) })); b.add(quad(V(-200, 0, 120), V(200, 0, 120), V(200, 0, -200), V(-200, 0, -200), 50, 40), m);
  for (const [x, z, r, h] of [[0, 0, 13, 1.3], [-22, -18, 16, 3.4], [24, -26, 20, 4.4], [15, 13, 4, 0.8], [-9, 22, 5, 0.9], [-40, -50, 30, 8], [48, -60, 34, 9]] as const) b.add(new THREE.SphereGeometry(1, 30, 10, 0, 6.2832, 0, 1.5708).scale(r, h, r * (r === 13 ? 2.0 : 0.8)).translate(x, -0.1, z), m);
  for (const [x, z, s] of [[8, 19, 0.8], [-6, 17, 0.6], [13, 8, 1.0], [-13, 5, 0.9], [4.6, 23, 0.4]] as const) b.add(new THREE.IcosahedronGeometry(s, 1).scale(1, 0.7, 1).translate(x, 0.2, z), col("#4c6460"));
  // a cannon and a carved head fallen in the mud
  b.add(new THREE.CylinderGeometry(0.24, 0.34, 2.8, 14).rotateZ(1.35).rotateY(0.5).translate(7.2, 0.75, 14.5), col("#7a7450")); b.build(g);
}

// ---------------- the museum ----------------
export function buildHall(g: THREE.Group, refs: Refs) {
  const b = new Batch(); NO_BOTTOM.add(b); bx(b, lam("hfl", () => ({ map: rep(ctex("hflT", 512, 512, (q) => { q.fillStyle = "#b8a8a0"; q.fillRect(0, 0, 512, 512); q.fillStyle = "#94847e"; q.fillRect(0, 0, 512, 5); q.fillRect(0, 0, 5, 512); })) })), -34, -0.3, -46, 34, 0, 34, 2.4);
  const wl = col("#8c7a7c"), rb = col("#5e4e56"); bx(b, wl, -34, 0, -47, 34, 40, -46); bx(b, wl, -35, 0, -46, -34, 40, 34); bx(b, wl, 34, 0, -46, 35, 40, 34); for (let x = -30; x <= 30; x += 10) bx(b, rb, x - 0.5, 0, -46, x + 0.5, 40, -45.2); for (const s of [-1, 1]) for (let z = -40; z <= 30; z += 10) bx(b, rb, s * 33.6 - 0.4, 0, z - 0.5, s * 33.6 + 0.4, 40, z + 0.5);
  // two visitor galleries along the back, tall slit windows
  for (const y of [7, 14]) { bx(b, col("#8a6a4c"), -34, y, -46, 34, y + 0.5, -41); bx(b, col("#c8b090"), -34, y + 1.5, -41.2, 34, y + 1.65, -41); for (let x = -33; x < 34; x += 2.2) bx(b, col("#c8b090"), x, y + 0.5, -41.16, x + 0.12, y + 1.5, -41.04); }
  for (const x of [-25, -15, 15, 25]) plane(g, 2.6, 13, lam("hwin", () => ({ color: "#000", emissive: "#bcdcf0", emissiveIntensity: 0.75 })), x, 25, -45.1); plane(g, 70, 84, lam("hceil", () => ({ color: "#4a3c46" })), 0, 38, -6, 0, Math.PI / 2);
  // the cradle, the rail in front of the ship, the sign, spotlights
  for (let z = -34; z <= 4; z += 5) { bx(b, col("#4a4a5a"), -4.4, 0, z - 0.3, 4.4, 1.0, z + 0.3); for (const s of [-1, 1]) line(b, col("#4a4a5a"), V(s * 5.6, 0, z), V(s * 4.5, 3.4, z), 0.16, 8); }
  for (const x of [-17, -13, -9, -5.6, 5.6, 9, 13, 17]) line(b, col("#d8a840"), V(x, 0, 12), V(x, 1.02, 12), 0.06, 8); for (const s of [-1, 1]) for (const y of [0.55, 1.02]) line(b, col("#c83c3c"), V(s * 5.6, y, 12), V(s * 17, y, 12), 0.045, 6);
  for (const s of [-1, 1]) for (const z of [-8, 6, 20]) { line(b, col("#2a2430"), V(s * 13, 37, z), V(s * 13, 30, z), 0.06, 6); b.add(new THREE.CylinderGeometry(0.4, 0.75, 1.2, 14).translate(s * 13, 29.6, z), col("#2a2430")); refs.nightGlows.push(glow(g, s * 13, 28.9, z, 0.5, [7, 5.4, 3])); }
  b.build(g); const sg = new Batch(); for (const x of [-4.55, -2.25]) bx(sg, col("#2c3a5a"), x - 0.06, 0, 12.9, x + 0.06, 2.3, 13.0); bx(sg, col("#2c3a5a"), -4.7, 1.1, 13.0, -2.1, 2.36, 13.08); sg.build(g); plane(g, 2.4, 1.08, lam("vsg", () => ({ map: ctex("vsgT", 768, 346, (q) => { q.fillStyle = "#2c3a5a"; q.fillRect(0, 0, 768, 346); word(q, "VASA", 384, 130, 170, "#f8d060", 640, "serif"); word(q, "1628", 384, 268, 96, "#fdf6e4", 640, "serif"); }) })), -3.4, 1.73, 13.2);
}

// ---------------- the churchyard ----------------
export function buildYard(g: THREE.Group) {
  const b = new Batch(); b.add(quad(V(-90, 0, 40), V(90, 0, 40), V(90, 0, -90), V(-90, 0, -90), 22, 16), lam("shG", () => ({ map: rep(groundTex("shg", "#a8b068", "#94a058", "#bcc27e", "#80904c")) })));
  const w = lam("chW", () => ({ map: rep(stoneT()) })); bx(b, w, -16, 0, -22, 6, 8, -13, 4); for (const x of [-13, -8.6, -4.2, 0.2]) { b.add(new THREE.CylinderGeometry(0.75, 0.75, 0.2, 18, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(-Math.PI / 2).translate(x, 5, -12.95), col("#3e4a66")); bx(b, col("#3e4a66"), x - 0.75, 2.2, -13, x + 0.75, 5, -12.85); } bx(b, w, 6, 0, -22, 13, 15, -13.4, 4); b.add(new THREE.ConeGeometry(5.4, 11, 4).rotateY(Math.PI / 4).translate(9.5, 20.4, -17.6), col("#5a8a7a"));
  b.add(quad(V(-16.6, 7.8, -12.4), V(6, 7.8, -12.4), V(6, 13, -17.5), V(-16.6, 13, -17.5)), dbl("#8a4038"));
  for (const [x, z, s] of [[-7, -9, 1.5], [11, -9, 1.7], [17, -12, 2], [-19, -11, 2]] as const) tree(b, x, 0, z, s, Math.round(x + 20));
  for (const [x, z, h] of [[-2.6, -3.6, 0.9], [2.8, -4.4, 1.0], [-4.6, -6, 1.1], [4.7, -2.6, 0.8]] as const) { bx(b, col("#a8a2a6"), x - 0.36, 0, z - 0.1, x + 0.36, h, z + 0.1); b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 18).rotateX(Math.PI / 2).translate(x, h, z), col("#a8a2a6")); }
  // his stone
  { const s = col("#cfc6c0"), x = 0.62, z = -0.9; bx(b, col("#a89e9a"), x - 0.86, 0, z - 0.3, x + 0.86, 0.2, z + 0.3); bx(b, s, x - 0.7, 0.2, z - 0.14, x + 0.7, 1.25, z + 0.14); b.add(new THREE.CylinderGeometry(0.7, 0.7, 0.28, 28).rotateX(Math.PI / 2).translate(x, 1.25, z), s); b.add(new THREE.SphereGeometry(1, 20, 8, 0, 6.2832, 0, 1.5708).scale(0.9, 0.24, 1.0).translate(x, -0.02, z + 1.2), col("#8a9a54")); b.build(g);
    plane(g, 1.24, 1.5, lam("hhS", () => ({ transparent: false, map: ctex("hhT", 620, 750, (q) => { q.fillStyle = "#cfc6c0"; q.fillRect(0, 0, 620, 750); q.strokeStyle = "#4a4048"; q.lineWidth = 10; q.beginPath(); q.moveTo(310, 40); q.lineTo(310, 180); q.moveTo(254, 86); q.lineTo(366, 86); q.stroke(); word(q, "HENRIK", 310, 270, 104, "#4a4048", 540, "serif"); word(q, "HYBERTSSON", 310, 370, 96, "#4a4048", 540, "serif"); word(q, "1627", 310, 510, 160, "#4a4048", 540, "serif"); word(q, "SHIPBUILDER", 310, 640, 64, "#4a4048", 540, "serif"); }) })), x, 0.98, z + 0.17); }
}

// ---------------- rooms ----------------
const winT = (cols: number, rows: number, night = false) => ctex(`win${cols}${rows}${night}`, 300, 300, (q) => { const gr = q.createLinearGradient(0, 0, 0, 300); gr.addColorStop(0, night ? "#1c2850" : "#a8d8f4"); gr.addColorStop(1, night ? "#3a4c80" : "#e8f6fa"); q.fillStyle = gr; q.fillRect(0, 0, 300, 300); q.fillStyle = night ? "#22345a" : "#8fb46a"; q.fillRect(0, 240, 300, 60); q.fillStyle = night ? "#1c2c4c" : "#4f8a5e"; for (const [x, h] of [[40, 90], [110, 60], [230, 100]]) { q.beginPath(); q.moveTo(x - 34, 250); q.lineTo(x, 250 - h); q.lineTo(x + 34, 250); q.fill(); } q.fillStyle = INK; for (let i = 1; i < cols; i++) q.fillRect((i * 300) / cols - 7, 0, 14, 300); for (let i = 1; i < rows; i++) q.fillRect(0, (i * 300) / rows - 7, 300, 14); q.fillStyle = "#fffaf0"; for (let i = 1; i < cols; i++) q.fillRect((i * 300) / cols - 4, 0, 8, 300); for (let i = 1; i < rows; i++) q.fillRect(0, (i * 300) / rows - 4, 300, 8); });
const winM = (refs: Refs, k: string, cols: number, rows: number, night = false) => { const m = lam("winM" + k, () => ({ color: "#000000", emissive: "#ffffff", emissiveMap: winT(cols, rows, night), emissiveIntensity: 1.0 })) as THREE.MeshLambertMaterial; if (!night && !refs.wins.includes(m)) refs.wins.push(m); return m; };
const over = (g: THREE.Object3D, k: string, c: string, x: number, w: number, z: number, y = 3.4) => plane(g, w, 4, lam("ov" + k, () => ({ color: c })), x, y + 2, z);
const win = (b: Batch, g: THREE.Group, refs: Refs, k: string, x: number, y: number, w: number, h: number, cols: number, rows: number, night = false) => { bx(b, col("#fbf4e6"), x - w / 2 - 0.1, y - h / 2 - 0.1, -4, x + w / 2 + 0.1, y + h / 2 + 0.1, -3.9); plane(g, w, h, winM(refs, k, cols, rows, night), x, y, -3.78); };
const shell = (b: Batch, o: number, wall: THREE.Material, floor: THREE.Material, trim: string, ft = 1.6) => { bx(b, floor, o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, ft); bx(b, wall, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4, 2); bx(b, wall, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4, 2); bx(b, wall, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4, 2); bx(b, col("#4a3440"), o - 4.6, 3.28, -4, o + 4.6, 3.44, -3.86); if (trim) { bx(b, col(trim), o - 4.6, 0, -4, o + 4.6, 1.0, -3.92); bx(b, col(INK), o - 4.6, 1.0, -4, o + 4.6, 1.05, -3.9); } };
const lampAt = (g: THREE.Group, b: Batch, refs: Refs, x: number, y: number, z: number, c = "#3f7a5a") => { line(b, col("#3a3448"), V(x, y + 0.2, z), V(x, 4.6, z), 0.02, 5); b.add(new THREE.ConeGeometry(0.34, 0.26, 18, 1, true).translate(x, y + 0.13, z), dbl(c)); refs.nightGlows.push(glow(g, x, y, z, 0.075, [6, 4.4, 2.2])); };
const poster = (g: THREE.Object3D, k: string, x: number, y: number, z: number, w: number, h: number, d: (q: G2, W: number, H: number) => void, ry = 0) => { const W = 400, H = Math.round((400 * h) / w); return plane(g, w, h, lam("po" + k, () => ({ map: ctex("poT" + k, W, H, (q) => { q.fillStyle = INK; q.fillRect(0, 0, W, H); d(q, W, H); }) })), x, y, z, ry); };
const book = (b: Batch, x: number, y: number, z: number, n: number) => { for (let i = 0; i < n; i++) { const h = 0.3 + 0.12 * hash(i, Math.round(x * 7)); bx(b, col(["#8a3a34", "#3a5a4a", "#c8963c", "#3a4a6a", "#6a4458"][(i + Math.round(y * 3)) % 5]), x + i * 0.105, y, z - 0.12, x + i * 0.105 + 0.092, y + h, z + 0.12); } };
const candle = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number) => { b.add(new THREE.CylinderGeometry(0.05, 0.14, 0.12, 12).translate(x, y + 0.06, z), col("#d8a840")); b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 10).translate(x, y + 0.27, z), col("#fffaf0")); refs.nightGlows.push(glow(g, x, y + 0.48, z, 0.045, [8, 5, 2])); };
export function buildRooms(g: THREE.Group, refs: Refs) {
  const b = new Batch(); NO_BOTTOM.add(b); const wood = lam("rfl", () => ({ map: rep(planksHD()) })), plankW = lam("pkW", () => ({ map: rep(ctex("pkWT", 512, 512, (q, r) => { q.fillStyle = "#96683f"; q.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 64) { q.fillStyle = r() > 0.5 ? "rgba(255,230,180,.12)" : "rgba(50,24,16,.12)"; q.fillRect(0, y, 512, 64); q.fillStyle = "rgba(48,24,20,.7)"; q.fillRect(0, y, 512, 5); for (let k = 0; k < 3; k++) { q.fillStyle = "rgba(60,30,20,.4)"; q.fillRect(r() * 500, y + 16 + r() * 34, 60, 3); } } })) }));
  { // 0 the king's hall
    const o = ROOM_X[0]; shell(b, o, lam("damask", () => ({ map: rep(ctex("damaskT", 256, 256, (q) => { q.fillStyle = "#9a3434"; q.fillRect(0, 0, 256, 256); q.fillStyle = "#b04a3e"; for (const [x, y] of [[64, 64], [192, 192]]) { q.beginPath(); q.ellipse(x, y, 26, 46, 0, 0, 7); q.fill(); q.beginPath(); q.ellipse(x, y, 46, 18, 0, 0, 7); q.fill(); } })) })), checkM("king", "#e0ccb0", "#8a5e4c"), "#6a4030"); over(g, "k", "#7a2c30", o, 9.6, -4.02); win(b, g, refs, "k0", o - 1.75, 1.95, 1.2, 2.2, 3, 5); for (const s of [-1, 1]) bx(b, col("#d8a840"), o - 1.75 + s * 0.88 - 0.2, 0.7, -3.86, o - 1.75 + s * 0.88 + 0.2, 3.2, -3.7);
    poster(g, "crest", o + 0.0, 2.72, -3.84, 0.8, 0.95, (q) => { q.fillStyle = "#d8a840"; q.fillRect(0, 0, 400, 475); q.fillStyle = "#3a66a8"; q.fillRect(26, 26, 348, 423); for (const [x, y] of [[130, 150], [270, 150], [200, 310]] as const) crownG(q, x, y, 1.25); }); poster(g, "bmap", o + 1.75, 2.05, -3.84, 1.5, 1.2, (q) => { q.fillStyle = "#e8d4a0"; q.fillRect(8, 8, 384, 304); q.fillStyle = "#7ab0b8"; q.beginPath(); q.ellipse(210, 170, 70, 120, 0.3, 0, 7); q.fill(); q.fillStyle = "#c86a4a"; for (const [x, y] of [[110, 120], [300, 210], [170, 260]]) { q.beginPath(); q.arc(x, y, 10, 0, 7); q.fill(); } });
    // his table
    bx(b, col("#7a4a30"), o - 1.35, 0.8, -2.25, o + 1.35, 0.9, -1.35); bx(b, col("#b8862c"), o - 1.36, 0.72, -1.38, o + 1.36, 0.8, -1.33); for (const x of [-1.2, 1.2]) for (const z of [-2.1, -1.5]) line(b, col("#5a3424"), V(o + x, 0, z), V(o + x, 0.8, z), 0.07, 10); candle(b, g, refs, o + 1.15, 0.9, -1.85); }
  { // 1 the lower gun deck: low beams, three open ports, their guns
    const o = ROOM_X[1]; bx(b, wood, o - 5, -0.2, -4, o + 5, 0, 4.4, 2.4); for (const [x0, x1, y0, y1] of [[-5, 5, 0, 0.72], [-5, 5, 1.62, 3.4], [-5, -2.75, 0.72, 1.62], [-1.85, -0.45, 0.72, 1.62], [0.45, 1.85, 0.72, 1.62], [2.75, 5, 0.72, 1.62]] as const) bx(b, plankW, o + x0, y0, -4.2, o + x1, y1, -4, 2.2); bx(b, plankW, o - 5.2, 0, -4.2, o - 5, 3.4, 4.4, 2.2); bx(b, plankW, o + 5, 0, -4.2, o + 5.2, 3.4, 4.4, 2.2); over(g, "gd", "#3a2620", o, 10, -4.02);
    for (const x of [-2.3, 0, 2.3]) { bx(b, col(INK), o + x - 0.55, 0.62, -4, o + x + 0.55, 0.72, -3.94); bx(b, col(RED), o + x - 0.48, 1.62, -4, o + x + 0.48, 1.74, -3.5); } plane(g, 10, 3.2, lam("prtS", () => ({ color: "#000", emissive: "#fff", emissiveIntensity: 0.9, emissiveMap: ctex("prtST", 64, 128, (q) => { q.fillStyle = "#bfe4f4"; q.fillRect(0, 0, 64, 128); q.fillStyle = "#4a98a8"; q.fillRect(0, 74, 64, 54); }) })), o, 1.4, -5.2);
    for (let x = -4; x <= 4; x += 2) bx(b, col("#6a4630"), o + x + 0.9, 2.5, -4, o + x + 1.2, 2.78, 2.6); for (const x of [-1.15, 1.15, 3.4, -3.4]) bx(b, col("#7a5236"), o + x - 0.11, 0, -2.0, o + x + 0.11, 2.5, -1.78); { const x = o + 0.62, y = 2.02, z = -2.6, m = col("#4a3a34"); line(b, m, V(x, y + 0.24, z), V(x, 3.4, z), 0.02, 5); b.add(new THREE.ConeGeometry(0.17, 0.16, 6).translate(x, y + 0.2, z), m); bx(b, m, x - 0.13, y - 0.16, z - 0.13, x + 0.13, y - 0.12, z + 0.13); for (const [dx, dz] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]] as const) line(b, m, V(x + dx, y - 0.14, z + dz), V(x + dx, y + 0.13, z + dz), 0.014, 4); refs.nightGlows.push(glow(g, x, y - 0.02, z, 0.08, [8, 4.8, 1.8])); };
    for (const x of [-3.9, 3.9]) barrelAt(b, o + x, 0, -3.3); }
  { // 2 the carvers' shop
    const o = ROOM_X[2]; shell(b, o, plankW, wood, "", 2.4); over(g, "cs", "#6e4a30", o, 9.6, -4.02); win(b, g, refs, "c0", o + 0.45, 2.1, 1.1, 1.3, 3, 3); for (const y of [1.5, 2.2]) { bx(b, col("#6a4630"), o - 3.6, y, -4, o - 0.6, y + 0.07, -3.55); for (let i = 0; i < 9; i++) { b.add(new THREE.CylinderGeometry(0.11, 0.1, 0.24, 14).translate(o - 3.35 + i * 0.32, y + 0.19, -3.75), col(["#c8323a", "#e8b040", "#3a7a9a", "#5a9a58", "#f0e6d0"][(i + (y > 2 ? 2 : 0)) % 5])); } }
    bx(b, col("#8a5e3c"), o + 1.2, 1.5, -4, o + 3.6, 1.57, -3.55); for (let i = 0; i < 4; i++) { b.add(new THREE.SphereGeometry(0.2, 14, 10).translate(o + 1.5 + i * 0.52, 1.79, -3.75), col("#d8a050")); b.add(new THREE.SphereGeometry(0.03, 6, 5).translate(o + 1.43 + i * 0.52, 1.83, -3.56), col(INK)); b.add(new THREE.SphereGeometry(0.03, 6, 5).translate(o + 1.57 + i * 0.52, 1.83, -3.56), col(INK)); }
    for (let i = 0; i < 6; i++) line(b, col("#c89a64"), V(o + 2.9 + i * 0.16, 0, -3.3), V(o + 3.0 + i * 0.16, 2.9, -3.85), 0.06, 6);
    // the bench and the shavings
    bx(b, col("#8a5e3c"), o - 1.9, 0.62, -2.2, o - 0.1, 0.74, -1.5); for (const x of [-1.75, -0.25]) bx(b, col("#6a4630"), o + x - 0.07, 0, -2.0, o + x + 0.07, 0.62, -1.7); for (let i = 0; i < 26; i++) b.add(new THREE.TorusGeometry(0.06, 0.018, 5, 9).rotateX(1.2).rotateY(i).translate(o - 1.9 + 4.4 * hash(i, 2), 0.05, -1.3 + 1.6 * hash(i, 3)), col("#f0cc90"));
    // the tub on two trestles
    { const x = o + 1.75, z = -1.9; for (const d of [-0.5, 0.5]) bx(b, col("#6a4630"), x + d - 0.08, 0, z - 0.3, x + d + 0.08, 0.5, z + 0.3); b.add(new THREE.CylinderGeometry(0.86, 0.74, 0.42, 26, 1, true).translate(x, 0.71, z), dbl("#a8703c")); b.add(new THREE.CylinderGeometry(0.76, 0.74, 0.03, 26).translate(x, 0.52, z), col("#7a4a2c")); for (const y of [0.6, 0.84]) b.add(new THREE.CylinderGeometry(0.865 - (0.9 - y) * 0.3, 0.855 - (0.9 - y) * 0.3, 0.05, 26, 1, true).translate(x, y, z), dbl("#4a4250")); b.add(new THREE.CircleGeometry(0.82, 26).rotateX(-Math.PI / 2).translate(x, 0.8, z), col("#6ab4c4")); } }
  { // 3 the inquiry
    const o = ROOM_X[3]; shell(b, o, plasterM("inq", "#6a8472"), checkM("inq", "#d8c4a4", "#7a5a4a"), "#5a3a2c"); over(g, "iq", "#54695c", o, 9.6, -4.02); for (const x of [-2.5, 2.5]) win(b, g, refs, "i" + x, o + x, 2.05, 1.1, 1.9, 3, 4); poster(g, "crest3", o, 2.6, -3.84, 1.0, 1.15, (q) => { q.fillStyle = "#d8a840"; q.fillRect(0, 0, 400, 460); q.fillStyle = "#3a66a8"; q.fillRect(26, 26, 348, 408); for (const [x, y] of [[130, 150], [270, 150], [200, 310]] as const) crownG(q, x, y, 1.25); });
    for (const s of [-1, 1]) { bx(b, col("#5a3a2c"), o + s * 1.35 - 0.42, 1.12, -4, o + s * 1.35 + 0.42, 2.6, -3.86); for (const y of [1.2, 1.7, 2.18]) { bx(b, col("#8a5e42"), o + s * 1.35 - 0.38, y - 0.05, -3.88, o + s * 1.35 + 0.38, y, -3.62); book(b, o + s * 1.35 - 0.36, y, -3.74, 7); } }
    bx(b, col("#a83434"), o - 1.95, 0.0, -1.95, o + 1.95, 0.86, -1.25); bx(b, col("#c04440"), o - 2.02, 0.86, -2.0, o + 2.02, 0.93, -1.2); bx(b, col("#e8b040"), o - 1.96, 0.05, -1.25, o + 1.96, 0.13, -1.22); for (const x of [-1.6, 1.6]) candle(b, g, refs, o + x, 0.93, -1.6); }
  b.build(g);
  const f = new THREE.Group(); f.position.set(ROOM_X[1], 0, 0); g.add(f); refs.zones.flood = f; { const w = new Batch(); w.add(quad(V(-5, 0, 4.4), V(5, 0, 4.4), V(5, 0, -4), V(-5, 0, -4), 1.2, 1.0), water2(refs, "#a4d4dc")); w.build(f, false); }
}
const SEAZ: Record<string, number[]> = { quay: [3, 5, 8, 9, 10, 11, 12, 13, 14, 15], shore: [17, 18, 22, 25, 27, 28, 29], lift: [36], raft: [37] };
export const poseZones = (Z: Record<string, THREE.Group>, id: number, t: number) => { for (const k of Object.keys(SEAZ)) Z[k].visible = SEAZ[k].includes(id); Z.flood.position.y = 0.05 + 1.0 * Math.max(0, Math.min(1, (t - 48.1) / 1.3)); };

// ---------------- vehicles ----------------
export type Kind = "vasa" | "sail" | "portO" | "portC" | "cannon" | "model" | "toygun" | "boat" | "chair" | "wood" | "ball" | "barrel" | "lionhead";
const tube = (b: Batch, y: number, s: number, c: string) => { const m = col(c), A = (g: THREE.BufferGeometry) => b.add(g.translate(0, y, 0), m); A(new THREE.CylinderGeometry(0.17 * s, 0.3 * s, 2.7 * s, 20).rotateX(Math.PI / 2).translate(0, 0, 0.3 * s)); A(new THREE.CylinderGeometry(0.33 * s, 0.33 * s, 0.5 * s, 20).rotateX(Math.PI / 2).translate(0, 0, -0.9 * s)); A(new THREE.TorusGeometry(0.2 * s, 0.055 * s, 8, 20).translate(0, 0, 1.62 * s)); A(new THREE.SphereGeometry(0.13 * s, 12, 10).translate(0, 0, -1.28 * s)); b.add(new THREE.CircleGeometry(0.115 * s, 18).translate(0, y, 1.66 * s), col("#0c0a10")); };
export const vehicle = (kind: Kind, p: string) => {
  const g = new THREE.Group(), b = new Batch();
  if (kind === "vasa") vasa(b, p);
  else if (kind === "sail") { const geo = new THREE.PlaneGeometry(10, 7.2, 14, 10), a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i) - 3.6, u = x / 5, v = -y / 7.2; a.setXYZ(i, x * (1 + 0.08 * v), y + 0.5 * u * u * v, 1.9 * Math.sin(Math.min(1, v * 0.62 + 0.0) * Math.PI) * (1 - 0.72 * u * u)); } geo.computeVertexNormals(); b.add(geo, lam("sailM", () => ({ map: sailT(), side: THREE.DoubleSide }))); }
  else if (kind === "portO" || kind === "portC") { const [y, z] = p.split(",").map(Number); portInto(b, 1, y, z, kind === "portO"); }
  else if (kind === "cannon") { tube(b, 0.98, 0.95, "#b8863a"); for (const s of [-1, 1]) { bx(b, col("#8a4a2c"), s * 0.4 - 0.09, 0.2, -1.3, s * 0.4 + 0.09, 0.62, 0.7); bx(b, col("#8a4a2c"), s * 0.4 - 0.09, 0.62, -0.5, s * 0.4 + 0.09, 0.9, 0.4); for (const z of [-1.0, 0.5]) b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 16).rotateZ(Math.PI / 2).translate(s * 0.56, 0.22, z), col("#4a2c1c")); } bx(b, col("#6a3822"), -0.36, 0.26, -1.2, 0.36, 0.42, 0.6); }
  else if (kind === "model") { // a model of her, bow +x, waterline at 0; seen from her side
    const h = new THREE.SphereGeometry(1, 26, 12, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(0.66, 0.2, 0.17).translate(0, 0.1, 0); b.add(h, dbl("#8e5a36")); b.add(new THREE.CircleGeometry(1, 26).rotateX(-Math.PI / 2).scale(0.66, 1, 0.17).translate(0, 0.1, 0), col("#d8b080")); bx(b, col(RED), -0.62, 0.1, -0.12, -0.24, 0.24, 0.12); bx(b, col(GOLD), -0.64, 0.24, -0.13, -0.24, 0.265, 0.13); bx(b, col(RED), -0.64, 0.265, -0.1, -0.44, 0.37, 0.1); bx(b, col(GOLD), -0.65, 0.37, -0.11, -0.44, 0.395, 0.11); bx(b, col(RED), 0.3, 0.1, -0.1, 0.46, 0.19, 0.1); bx(b, col(GOLD), 0.29, 0.19, -0.11, 0.47, 0.21, 0.11);
    line(b, col("#b8864c"), V(0.5, 0.16, 0), V(0.92, 0.34, 0), 0.014, 7); for (const [x, hh, w] of [[0.36, 0.8, 0.2], [-0.03, 0.95, 0.24], [-0.4, 0.66, 0.15]] as const) { line(b, col("#b8864c"), V(x, 0.1, 0), V(x, 0.1 + hh, 0), 0.016, 8); for (const [k, q] of [[0.42, 1], [0.72, 0.74]] as const) { const s = new THREE.PlaneGeometry(w * 2 * q * 0.8, hh * 0.27, 6, 4), a = s.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, 0.05 * Math.cos((a.getX(i) / (w * q)) * 1.4)); s.computeVertexNormals(); b.add(s.rotateY(0.5).translate(x + 0.02, 0.1 + hh * k + 0.06, 0.02), dbl("#f6ecd2")); } } }
  else if (kind === "toygun") tube(b, 0.05, 0.13, "#e8b040");
  else if (kind === "boat") { const h = new THREE.SphereGeometry(1, 24, 10, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(0.85, 0.75, 2.1).translate(0, 0.5, 0); b.add(h, dbl("#a8683c")); b.add(new THREE.TorusGeometry(1, 0.05, 6, 30).rotateX(Math.PI / 2).scale(0.85, 1, 2.1).translate(0, 0.5, 0), col("#6a3c24")); b.add(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(0.72, 1, 1.85).translate(0, 0.16, 0), col("#c89058")); for (const z of [-0.8, 0.7]) bx(b, col("#8a5432"), -0.75, 0.38, z - 0.14, 0.75, 0.44, z + 0.14); }
  else if (kind === "chair") { const w = col("#6a4030"), r = col("#a83434"); bx(b, w, -0.34, 0.42, -0.3, 0.34, 0.5, 0.3); bx(b, r, -0.29, 0.5, -0.24, 0.29, 0.57, 0.28); for (const x of [-0.3, 0.3]) { bx(b, w, x - 0.04, 0, 0.22, x + 0.04, 0.42, 0.3); bx(b, w, x - 0.04, 0, -0.32, x + 0.04, 1.35, -0.24); b.add(new THREE.SphereGeometry(0.06, 10, 8).translate(x, 1.4, -0.28), col(GOLD)); } bx(b, r, -0.27, 0.72, -0.31, 0.27, 1.26, -0.25); }
  else if (kind === "wood") bx(b, col("#a8703c"), -0.9, -0.06, -0.12, 0.9, 0.08, 0.12);
  else if (kind === "ball") b.add(new THREE.SphereGeometry(0.17, 16, 12).translate(0, 0.17, 0), col("#3a3440"));
  else if (kind === "barrel") { b.add(new THREE.CylinderGeometry(0.34, 0.34, 0.95, 16).rotateX(Math.PI / 2).translate(0, 0.4, 0), col("#9a6a3c")); b.add(new THREE.CylinderGeometry(0.4, 0.4, 0.4, 16).rotateX(Math.PI / 2).translate(0, 0.4, 0), col("#a87444")); for (const k of [-0.32, 0.32]) b.add(new THREE.CylinderGeometry(0.375, 0.375, 0.08, 16).rotateX(Math.PI / 2).translate(0, 0.4, k), col("#4a4048")); for (const k of [-0.48, 0.48]) b.add(new THREE.CircleGeometry(0.3, 16).rotateY(k < 0 ? Math.PI : 0).translate(0, 0.4, k), col("#c08a54")); }
  b.build(g); g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, lights: [] as THREE.Mesh[] };
};
