// "The Christmas Stone Heist": the sets and vehicles (world.ts builds them and poses them per frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad } from "./build";
import { ctex, planksHD } from "./paint";
import { NOINK } from "./ink";
import { ROOM_X, AZ, DX, DZ, TH } from "./story";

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
const mountain = (b: Batch, x: number, z: number, r: number, hgt: number, c: string, snow = 0) => {
  b.add(new THREE.ConeGeometry(r, hgt, 9, 1).translate(x, hgt / 2 - 2, z), col(c));
  if (snow) b.add(new THREE.ConeGeometry(r * snow, hgt * snow, 9, 1).translate(x, hgt - (hgt * snow) / 2 - 1.5, z), col("#f4f2ee"));
};
// ---------------- snow ----------------
const snowTex = () => ctex("snowT", 1024, 1024, (g, r) => { g.fillStyle = "#dbe4f0"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.5 ? "rgba(180,196,224,0.28)" : "rgba(250,252,255,0.45)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 60 + r() * 220, 20 + r() * 60, r() * 0.4, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(160,180,212,0.35)"; g.lineWidth = 5; for (let i = 0; i < 26; i++) { const x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 60, y - 16, x + 130 + 60 * r(), y + 4); g.stroke(); }
  for (let i = 0; i < 700; i++) { g.fillStyle = r() > 0.6 ? "rgba(255,255,255,0.9)" : "rgba(170,186,214,0.5)"; g.fillRect(r() * 1024, r() * 1024, 2, 2); } });
const snowM = () => lam("snowL", () => ({ map: rep(snowTex()) }));
const snowPure = () => col("#e6edf6");
const spruce = (b: Batch, x: number, z: number, s: number, y0 = 0) => {
  const g1 = col("#1e4636"), g2 = col("#28553f"), w = col("#eef3fa"), tr = col("#4a3424");
  b.add(new THREE.CylinderGeometry(0.1 * s, 0.16 * s, 1.3 * s, 5).translate(x, y0 + 0.55 * s, z), tr);
  for (let k = 0; k < 4; k++) { const r = (1.25 - 0.26 * k) * s, hh = (1.8 - 0.24 * k) * s, y = y0 + (0.7 + 1.0 * k) * s;
    b.add(new THREE.ConeGeometry(r, hh, 8).translate(x, y + hh / 2, z), k % 2 ? g2 : g1); b.add(new THREE.ConeGeometry(r * 0.8, hh * 0.56, 8).translate(x, y + hh * 0.72 + 0.09 * s, z), w); }
};
/** a wind-shaped drift */
const drift = (b: Batch, x: number, z: number, w: number, hgt: number, d: number, m: THREE.Material = snowPure()) => b.add(new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(w, hgt, d).translate(x, -0.03, z), m);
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
const oilLamp = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number, hang = true) => { if (hang) line(b, col("#2a2420"), V(x, y + 0.35, z), V(x, 3.4, z), 0.012, 4); b.add(new THREE.ConeGeometry(0.26, 0.16, 14, 1, true).translate(x, y + 0.28, z), dbl("#3f6a4a")); b.add(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 12).translate(x, y - 0.08, z), col("#c8a040")); refs.nightGlows.push(glow(g, x, y + 0.1, z, 0.085, [8, 5, 2])); };



const plasterM = (k: string, c: string) => lam("pl" + k, () => ({ map: rep(ctex("plT" + k, 512, 512, (g, r) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,244,220,.09)" : "rgba(50,28,24,.07)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 40 + r() * 90, 20 + r() * 50, r() * 3, 0, 7); g.fill(); } })) }));
const stoneT = (k: string, a: string, c1: string, c2: string, m: string) => ctex("stn" + k, 1024, 1024, (g, r) => { g.fillStyle = m; g.fillRect(0, 0, 1024, 1024); for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) { const o = y % 2 ? 64 : 0, v = r(); g.fillStyle = v > 0.66 ? a : v > 0.33 ? c1 : c2; g.fillRect(x * 128 + o + 2, y * 64 + 2, 124, 60); } });
const stoneM = (k: string, a: string, c1: string, c2: string, m: string) => lam("stm" + k, () => ({ map: rep(stoneT(k, a, c1, c2, m)) }));
const abbeyM = () => stoneM("ab", "#c4b8a6", "#b0a494", "#baae9c", "#8e8478");
const INK = "#241726";
/** a pointed gothic opening */
const lancet = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => { g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h + w * 0.8); g.quadraticCurveTo(x - w / 2, y - h + w * 0.2, x, y - h); g.quadraticCurveTo(x + w / 2, y - h + w * 0.2, x + w / 2, y - h + w * 0.8); g.lineTo(x + w / 2, y); g.closePath(); };
const winG = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, glass: string, bars = 2) => { lancet(g, x, y + 10, w + 26, h + 24); g.fillStyle = "#d8ccb8"; g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); lancet(g, x, y, w, h); g.fillStyle = glass; g.fill(); g.lineWidth = 5; g.stroke(); g.save(); lancet(g, x, y, w, h); g.clip(); g.strokeStyle = "#d8ccb8"; g.lineWidth = 8; for (let i = 1; i <= bars; i++) { const u = x - w / 2 + (w * i) / (bars + 1); g.beginPath(); g.moveTo(u, y); g.lineTo(u, y - h); g.stroke(); } g.beginPath(); g.moveTo(x - w / 2, y - h * 0.5); g.lineTo(x + w / 2, y - h * 0.5); g.stroke(); g.restore(); };
const flagTex2 = (key: string) => ctex(key, 384, 256, (g) => { g.fillStyle = "#2f62b0"; g.fillRect(0, 0, 384, 256); g.strokeStyle = "#f6f4ee"; g.lineWidth = 46; g.beginPath(); g.moveTo(0, 0); g.lineTo(384, 256); g.moveTo(384, 0); g.lineTo(0, 256); g.stroke(); g.strokeStyle = INK; g.lineWidth = 7; g.strokeRect(3, 3, 378, 250); });
export const saltireM = () => lam("saltM", () => ({ map: flagTex2("saltT"), side: THREE.DoubleSide }));
/** a painted flat background hill or far building card */
const flat = (g: THREE.Group, key: string, cw: number, ch: number, draw: (q: CanvasRenderingContext2D, r: () => number) => void, x: number, y: number, z: number, w: number, h: number, ry = 0) => { const m = plane(g, w, h, new THREE.MeshLambertMaterial({ map: ctex(key, cw, ch, draw), alphaTest: 0.5, side: THREE.DoubleSide }), x, y, z, ry); m.receiveShadow = false; return m; };
const fence = (b: Batch, x0: number, x1: number, z: number, h = 1.2, c = "#23202c") => { const m = col(c); bx(b, m, x0, h - 0.12, z - 0.025, x1, h - 0.05, z + 0.025); bx(b, m, x0, 0.14, z - 0.025, x1, 0.21, z + 0.025); for (let x = x0; x <= x1; x += 0.28) line(b, m, V(x, 0, z), V(x, h + 0.1, z), 0.022, 5); };
const lampPost = (b: Batch, g: THREE.Group, refs: Refs, x: number, z: number, h = 3.1) => { const m = col("#22303a"); b.add(new THREE.CylinderGeometry(0.13, 0.17, 0.5, 8).translate(x, 0.25, z), m); line(b, m, V(x, 0.4, z), V(x, h, z), 0.055, 8); bx(b, m, x - 0.32, h - 0.42, z - 0.03, x + 0.32, h - 0.36, z + 0.03); b.add(new THREE.CylinderGeometry(0.2, 0.13, 0.42, 6).translate(x, h + 0.2, z), m); b.add(new THREE.ConeGeometry(0.27, 0.22, 6).translate(x, h + 0.52, z), m); refs.nightGlows.push(glow(g, x, h + 0.2, z + 0.17, 0.15, [8, 5, 2])); };
const oak = (b: Batch, x: number, z: number, s: number, c = ["#4f8a3e", "#5f9c48"]) => { b.add(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 1.8 * s, 7).translate(x, 0.9 * s, z), col("#6a4a30")); for (const [dx, dy, dz, r] of [[0, 2.9, 0, 1.25], [-0.9, 2.3, 0.2, 0.9], [0.95, 2.35, 0.1, 0.95], [0.3, 3.6, -0.2, 0.85]] as const) b.add(new THREE.SphereGeometry(r * s, 12, 9).translate(x + dx * s, dy * s, z + dz * s), col(c[(dx > 0 ? 1 : 0)])); };
const bare = (b: Batch, x: number, z: number, s: number) => { const m = col("#3a3040"); line(b, m, V(x, 0, z), V(x, 2.6 * s, z), 0.12 * s, 7); for (let k = 0; k < 7; k++) { const a = k * 2.4, y = (1.5 + 0.22 * k) * s; const e = V(x + Math.cos(a) * 1.1 * s, y + 1.2 * s, z + Math.sin(a) * 0.5 * s); line(b, m, V(x, y, z), e, 0.05 * s, 5); line(b, m, e, e.clone().add(V(Math.cos(a + 0.7) * 0.6 * s, 0.6 * s, 0)), 0.03 * s, 4); } };
const hedge = (b: Batch, x0: number, x1: number, z: number, h = 1.0) => { for (let x = x0, i = 0; x < x1; x += 0.95, i++) b.add(new THREE.SphereGeometry(1, 10, 7).scale(0.75, h * (0.85 + 0.25 * hash(i, 3)), 0.6).translate(x, h * 0.4, z + 0.15 * hash(i, 4)), col(i % 2 ? "#4a7a3a" : "#56883f")); };
const grassM = (k: string, a: string, lo: string, hi: string, p: string) => lam("gs" + k, () => ({ map: rep(groundTex("gs" + k, a, lo, hi, p)) }));
const hillsAt = (b: Batch, list: readonly (readonly [number, number, number, number, string])[]) => { for (const [x, z, r, h, c] of list) b.add(new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, h, r * 0.6).translate(x, -1, z), col(c)); };

// ---------------- Westminster Abbey and its street, by night ----------------
export function buildAbbey(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  bx(b, lam("roadM", () => ({ map: rep(groundTex("rd", "#5c5a68", "#4c4a58", "#6c6a78", "#7a7886")) })), -80, -0.4, -7.0, 80, 0, 40, 8); bx(b, lam("pave", () => ({ map: rep(stoneT("pv", "#9a94a0", "#8c8694", "#928c98", "#6c6674")) })), -80, -0.4, -60, 80, 0.12, -7.0, 5); bx(b, col("#b4aeb8"), -80, 0, -7.0, 80, 0.13, -6.8);
  for (let x = -20; x < 30; x += 3.4) bx(b, col("#c8c4cc"), x, 0, -1.3, x + 1.7, 0.04, -1.12);
  // the front: two towers and the great window between them, painted on planes in front of plain blocks
  const wall = abbeyM(), draw = (g2: CanvasRenderingContext2D, key: string) => { const t = stoneT("ab", "#c4b8a6", "#b0a494", "#baae9c", "#8e8478").image as HTMLCanvasElement; for (let y = 0; y < 2048; y += 340) for (let x = 0; x < 1024; x += 340) g2.drawImage(t, x, y, 340, 340); void key; };
  const tower = lam("towM", () => ({ map: ctex("towT", 512, 2048, (q) => { draw(q, "t"); for (const x of [18, 494]) { q.fillStyle = "#d8ccb8"; q.fillRect(x - 18, 0, 36, 2048); q.fillStyle = INK; q.fillRect(x + (x < 200 ? 18 : -22), 0, 5, 2048); } for (const y of [120, 640, 1120, 1560]) { q.fillStyle = "#d8ccb8"; q.fillRect(0, y, 512, 40); q.fillStyle = INK; q.fillRect(0, y + 40, 512, 6); } winG(q, 256, 590, 190, 380, "#2a3050", 1); winG(q, 256, 1080, 170, 330, "#2a3050", 1); winG(q, 256, 1520, 150, 280, "#e8a850", 1); winG(q, 256, 2040, 220, 380, "#4a3440", 1); q.fillStyle = "#f4ecd8"; q.beginPath(); q.arc(256, 60, 46, 0, 7); q.fill(); q.strokeStyle = INK; q.lineWidth = 7; q.stroke(); q.beginPath(); q.moveTo(256, 60); q.lineTo(256, 26); q.moveTo(256, 60); q.lineTo(280, 74); q.stroke(); }) }));
  const mid = lam("midM", () => ({ map: ctex("midT", 1024, 2048, (q) => { draw(q, "m"); q.fillStyle = "#d8ccb8"; q.fillRect(0, 1380, 1024, 44); q.fillStyle = INK; q.fillRect(0, 1424, 1024, 6); winG(q, 512, 1330, 620, 1010, "#f0b45c", 5); for (const x of [120, 904]) winG(q, x, 1330, 110, 520, "#2a3050", 1); winG(q, 512, 2040, 360, 540, "#5a3428", 1); for (const x of [170, 854]) winG(q, x, 2040, 190, 380, "#3a2c3c", 1); q.fillStyle = "#d8ccb8"; q.beginPath(); q.arc(512, 180, 70, 0, 7); q.fill(); q.strokeStyle = INK; q.lineWidth = 8; q.stroke(); }) }));
  for (const s of [-1, 1]) { const x = s * 6.8; plane(g, 5, 21, tower, x, 10.5, AZ + 0.12); bx(b, wall, x - 2.5, 0, AZ - 5, x + 2.5, 21, AZ, 4); for (const dx of [-2.2, 2.2]) for (const dz of [-0.2, -4.6]) { b.add(new THREE.CylinderGeometry(0.32, 0.38, 1.6, 8).translate(x + dx, 21.6, AZ + dz), col("#c4b8a6")); b.add(new THREE.ConeGeometry(0.42, 1.7, 8).translate(x + dx, 23.2, AZ + dz), col("#a89c8c")); } bx(b, col("#d0c4b2"), x - 2.6, 20.7, AZ - 5.1, x + 2.6, 21.1, AZ + 0.2); }
  plane(g, 8.6, 15.5, mid, 0, 7.75, AZ - 0.18); bx(b, wall, -4.3, 0, AZ - 20, 4.3, 15.5, AZ - 0.3, 4); { const r = col("#7a7488"), y = 15.5, h = 4.2; b.add(quad(V(-4.5, y, AZ - 0.2), V(4.5, y, AZ - 0.2), V(0, y + h, AZ - 0.2), V(0, y + h, AZ - 0.2)), col("#b8ac9a")); b.add(quad(V(4.6, y, AZ - 0.1), V(4.6, y, AZ - 20), V(0, y + h, AZ - 20), V(0, y + h, AZ - 0.1)), r); b.add(quad(V(-4.6, y, AZ - 20), V(-4.6, y, AZ - 0.1), V(0, y + h, AZ - 0.1), V(0, y + h, AZ - 20)), r); }
  // the towers' inner cheeks: close the slit between the painted planes and the blocks (it showed as a dotted line)
  for (const s of [-1, 1]) for (const e of [-1, 1]) { const X = s * 6.8 + e * 2.49, c = col("#b0a494"); b.add(e > 0 ? quad(V(X, 0, AZ + 0.11), V(X, 0, AZ - 0.4), V(X, 21, AZ - 0.4), V(X, 21, AZ + 0.11)) : quad(V(X, 0, AZ - 0.4), V(X, 0, AZ + 0.11), V(X, 21, AZ + 0.11), V(X, 21, AZ - 0.4)), c); }
  for (const s of [-1, 1]) bx(b, col(INK), s * 4.335 - 0.055, 0.12, AZ - 0.17, s * 4.335 + 0.055, 20.6, AZ + 0.16); // one solid ink line on that edge
  // the wing with the side door
  const wing = lam("wingM", () => ({ map: ctex("wingT", 1024, 512, (q) => { draw(q, "w"); for (const x of [130, 894]) winG(q, x, 400, 120, 270, x < 500 ? "#2a3050" : "#e8a850", 1); q.fillStyle = "#d8ccb8"; q.fillRect(0, 60, 1024, 26); q.fillStyle = INK; q.fillRect(0, 86, 1024, 5); }) }));
  plane(g, 10, 5, wing, DX, 2.5, DZ + 0.02); bx(b, wall, DX - 5, 0, DZ - 6, DX + 5, 5, DZ - 0.1, 4); bx(b, col("#d0c4b2"), DX - 5.2, 5, DZ - 6.2, DX + 5.2, 5.3, DZ + 0.25); for (let k = 0; k < 6; k++) bx(b, col("#c4b8a6"), DX - 4.9 + 1.8 * k, 5.3, DZ - 0.3, DX - 4.0 + 1.8 * k, 5.8, DZ + 0.2);
  plane(g, 1.16, 2.4, lam("holeD", () => ({ map: ctex("holeDT", 64, 128, (q) => { const gr = q.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, "#1a1428"); gr.addColorStop(1, "#4a3438"); q.fillStyle = gr; q.fillRect(0, 0, 64, 128); }) })), DX, 1.36, DZ + 0.12); for (const s of [-1, 1]) bx(b, col("#d8ccb8"), DX + s * 0.75 - 0.17, 0.12, DZ, DX + s * 0.75 + 0.17, 2.6, DZ + 0.3); bx(b, col("#d8ccb8"), DX - 1.05, 2.6, DZ, DX + 1.05, 2.92, DZ + 0.36); bx(b, col("#a8a0a8"), DX - 1.2, 0.1, DZ, DX + 1.2, 0.2, DZ + 0.9);
  bx(b, col("#22303a"), DX + 1.3, 2.7, DZ, DX + 1.36, 2.78, DZ + 0.5); refs.nightGlows.push(glow(g, DX + 1.33, 2.55, DZ + 0.5, 0.13, [8, 5, 2]));
  for (const [x, z] of [[4.6, -7.4], [-5.2, -7.4], [-14, -7.4], [16.8, -7.4]] as const) lampPost(b, g, refs, x, z);
  fence(b, -4.2, 3.6, -11.5); fence(b, -13, -6.2, -11.5); for (const [x, z, s] of [[-11, -13, 2.2], [20.5, -12, 2.0], [-17, -12, 2.6]] as const) bare(b, x, z, s);
  // the low wall where they hide, and far roofs with the clock tower
  bx(b, stoneM("wl", "#8a7a78", "#7c6e6e", "#847472", "#5a4e54"), -4.2, 0, 3.6, 3.6, 0.98, 3.95, 2.2); bx(b, col("#a89c98"), -4.3, 0.98, 3.5, 3.7, 1.1, 4.05);
  flat(g, "farL", 1024, 1024, (q) => { q.clearRect(0, 0, 1024, 1024); q.fillStyle = "#2c3458"; for (const [x, w, h] of [[0, 180, 260], [170, 150, 320], [420, 170, 240], [580, 200, 330], [770, 254, 270]] as const) { q.fillRect(x, 1024 - h, w, h); for (let i = 0; i < 8; i++) { q.fillStyle = hash(i, x) > 0.5 ? "#e8a850" : "#3c4670"; q.fillRect(x + 20 + (i % 3) * 48, 1024 - h + 30 + Math.floor(i / 3) * 70, 22, 34); } q.fillStyle = "#2c3458"; } q.fillRect(330, 260, 100, 764); q.beginPath(); q.moveTo(318, 262); q.lineTo(380, 60); q.lineTo(442, 262); q.fill(); q.fillStyle = "#f4e4a8"; q.beginPath(); q.arc(380, 330, 40, 0, 7); q.fill(); q.strokeStyle = "#2c3458"; q.lineWidth = 7; q.beginPath(); q.moveTo(380, 330); q.lineTo(380, 302); q.moveTo(380, 330); q.lineTo(398, 344); q.stroke(); }, -26, 13, -46, 30, 30);
  flat(g, "farR", 1024, 512, (q) => { q.clearRect(0, 0, 1024, 512); for (let i = 0; i < 7; i++) { const x = i * 146, h = 260 + 110 * hash(i, 7); q.fillStyle = "#2c3458"; q.fillRect(x, 512 - h, 148, h); for (let k = 0; k < 9; k++) { q.fillStyle = hash(i * 9 + k, 8) > 0.6 ? "#e8a850" : "#3c4670"; q.fillRect(x + 20 + (k % 3) * 42, 512 - h + 26 + Math.floor(k / 3) * 60, 20, 32); } } }, 38, 9, -36, 44, 18);
  b.build(g);
}
// ---------------- Scone: the crowning hill ----------------
export function buildHill(g: THREE.Group) {
  const b = new Batch(); bx(b, grassM("h", "#7aa04a", "#688c3e", "#8cb458", "#5c7e36"), -120, -0.4, -120, 120, 0, 60, 8);
  hillsAt(b, [[-40, -70, 40, 18, "#7c9c72"], [30, -84, 52, 24, "#8aa088"], [80, -64, 40, 15, "#7c9c72"], [-90, -90, 50, 26, "#90a496"]]); for (const [x, z, r, h, c] of [[-20, -150, 60, 48, "#98a4b8"], [60, -170, 80, 58, "#a4aec4"], [-100, -160, 70, 50, "#a4aec4"]] as const) mountain(b, x, z, r, h, c, 0.24);
  for (let k = 0; k < 2; k++) bx(b, stoneM("ds", "#b8b0a4", "#a8a094", "#b0a89c", "#847c74"), -1.5 + 0.3 * k, 0.13 * k, -6.0 + 0.2 * k, 1.5 - 0.3 * k, 0.13 * (k + 1), -4.0 - 0.3 * k, 2.4);
  for (const x of [-3.4, 3.4]) for (const z of [-6.5, -9.5]) line(b, col("#7a5230"), V(x, 0, z), V(x, 4.6, z), 0.05, 7);
  for (const [x, z, s] of [[-5.6, -11, 1.5], [5.8, -12, 1.7], [-8, -7, 1.2], [8.6, -8, 1.3]] as const) b.add(new THREE.BoxGeometry(0.7 * s, 2.2 * s, 0.45 * s).rotateY(x).translate(x, 1.0 * s, z), col("#9a94a0"));
  for (const [x, z, s] of [[-12, -18, 1.5], [13, -20, 1.8], [-19, -24, 2]] as const) oak(b, x, z, s); b.build(g);
}
// ---------------- the roadblock ----------------
export function buildRoad(g: THREE.Group, refs: Refs) {
  const b = new Batch(); bx(b, grassM("n", "#5c7a52", "#4e6a46", "#6a8a5c", "#46603e"), -90, -0.4, -100, 90, 0, 40, 8); bx(b, lam("roadM", () => ({ map: rep(groundTex("rd", "#5c5a68", "#4c4a58", "#6c6a78", "#7a7886")) })), -3.4, -0.3, -100, 3.4, 0.05, 40, 8);
  for (let z = -60; z < 6; z += 3.6) bx(b, col("#d8d4dc"), -0.08, 0, z, 0.08, 0.09, z + 1.8); hedge(b, -14, -4.6, -4, 1.0); hedge(b, 4.8, 14, -5, 1.0); for (const [x, z, s] of [[-8, -10, 2.2], [9, -12, 2.5], [-13, -20, 2.6], [14, -26, 2.8]] as const) bare(b, x, z, s);
  hillsAt(b, [[-40, -70, 44, 13, "#3e5450"], [40, -80, 56, 16, "#445c5a"]]); lampPost(b, g, refs, 4.2, -2.4, 3.4); b.build(g);
}
// ---------------- the field in Kent ----------------
export function buildKent(g: THREE.Group) {
  const b = new Batch(); bx(b, grassM("k", "#86a850", "#749440", "#98bc60", "#668638"), -120, -0.4, -120, 120, 0, 60, 7);
  hillsAt(b, [[-46, -60, 44, 11, "#8cae5c"], [36, -70, 56, 13, "#9cb868"]]); hedge(b, -26, 26, -13, 1.2); for (const [x, z, s] of [[-3.6, -17, 1.25], [6.4, -21, 1.5], [-12, -20, 1.8], [15, -22, 1.9]] as const) oak(b, x, z, s, ["#b08a3e", "#a8743a"]);
  for (let k = 0; k < 4; k++) { line(b, col("#8a6a48"), V(-9 + 2 * k, 0, -9), V(-9 + 2 * k, 1.1, -9), 0.06, 6); } for (const y of [0.45, 0.85]) bx(b, col("#9a7a54"), -9.1, y, -9.04, -2.9, y + 0.09, -8.96);
  b.add(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.15, 0.2, 0.75).translate(0, -0.02, -1.75), col("#7a5a3c")); // turned earth
  b.build(g);
}
// ---------------- the road into Scotland ----------------
export function buildBorder(g: THREE.Group) {
  const b = new Batch(); bx(b, grassM("b", "#a89a4a", "#94863e", "#bcae5c", "#8a7a38"), -140, -0.4, -140, 140, 0, 60, 8); bx(b, lam("roadM", () => ({ map: rep(groundTex("rd", "#5c5a68", "#4c4a58", "#6c6a78", "#7a7886")) })), -2.6, -0.3, -140, 2.6, 0.05, 60, 8);
  hillsAt(b, [[-34, -60, 34, 16, "#9a7a5c"], [36, -66, 40, 19, "#8e7260"], [0, -96, 50, 20, "#a88878"]]); for (const [x, z, r, h, c] of [[-50, -150, 70, 56, "#8c7a96"], [50, -170, 90, 66, "#987fa0"]] as const) mountain(b, x, z, r, h, c, 0.26);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) bx(b, col(i % 2 ? "#8a8088" : "#988e96"), s * 3.6 - 0.22, 0, -30 + 3.4 * i, s * 3.6 + 0.22, 0.75, -26.6 + 3.4 * i);
  for (const x of [2.55, 4.25]) line(b, col("#5a4638"), V(x, 0, -3.2), V(x, 2.3, -3.2), 0.06, 7); plane(g, 2.1, 0.86, lam("scotS", () => ({ map: signTex("scotT", [["SCOTLAND|150", 0.62, "#f6f4ee"]], "#2f62b0", 1024, 420, "#f6f4ee", "sans-serif") })), 3.4, 2.0, -3.1); bx(b, col("#3a3440"), 2.34, 1.55, -3.2, 4.46, 2.45, -3.14);
  b.build(g);
}
// ---------------- the ruined abbey at Arbroath ----------------
export function buildRuin(g: THREE.Group) {
  const b = new Batch(), red = stoneM("rd", "#c87a5a", "#b86c50", "#c07456", "#94543e"), cap2 = col("#d89272"); bx(b, grassM("r", "#6e9a4c", "#5e8840", "#80ac5a", "#547a38"), -120, -0.4, -120, 120, 0, 60, 7);
  bx(b, stoneM("al", "#d8c4b0", "#c8b4a2", "#d0bcaa", "#a08c7e"), -1.0, 0, -6.9, 1.0, 0.05, 5, 3.6);
  // the gable with its great round window, painted with a cut-out edge
  flat(g, "gabT", 1024, 1024, (q) => { q.clearRect(0, 0, 1024, 1024); q.beginPath(); q.moveTo(40, 1024); q.lineTo(40, 520); q.lineTo(110, 470); q.lineTo(120, 330); q.lineTo(210, 300); q.lineTo(300, 170); q.lineTo(420, 120); q.lineTo(512, 34); q.lineTo(640, 110); q.lineTo(720, 210); q.lineTo(790, 230); q.lineTo(850, 380); q.lineTo(930, 420); q.lineTo(984, 600); q.lineTo(984, 1024); q.closePath(); q.save(); q.clip(); const t = stoneT("rd", "#c87a5a", "#b86c50", "#c07456", "#94543e").image as HTMLCanvasElement; for (let y = 0; y < 1024; y += 400) for (let x = 0; x < 1024; x += 400) q.drawImage(t, x, y, 400, 400); q.restore(); q.strokeStyle = INK; q.lineWidth = 9; q.stroke(); q.strokeStyle = "#e0a080"; q.lineWidth = 34; q.beginPath(); q.arc(512, 330, 142, 0, 7); q.stroke(); q.strokeStyle = INK; q.lineWidth = 7; for (const r of [160, 124]) { q.beginPath(); q.arc(512, 330, r, 0, 7); q.stroke(); }
    q.globalCompositeOperation = "destination-out"; q.beginPath(); q.arc(512, 330, 121, 0, 7); q.fill(); for (const x of [250, 512, 774]) { lancet(q, x, 930, 118, 330); q.fill(); } q.globalCompositeOperation = "source-over"; for (const x of [250, 512, 774]) { lancet(q, x, 930, 118, 330); q.strokeStyle = "#e0a080"; q.lineWidth = 20; q.stroke(); lancet(q, x, 930, 142, 348); q.strokeStyle = INK; q.lineWidth = 6; q.stroke(); } }, 0, 5.4, -11, 11, 11);
  for (const [x, z, h] of [[-4.6, -8, 3.2], [4.6, -8, 4.6], [-4.6, -4, 1.3], [4.6, -4, 2.2], [-4.6, 0, 2.4], [4.6, 0, 0.9]] as const) { bx(b, red, x - 0.5, 0, z - 0.5, x + 0.5, h, z + 0.5, 2); bx(b, cap2, x - 0.58, h, z - 0.58, x + 0.58, h + 0.14, z + 0.58); }
  bx(b, red, -9, 0, -11.4, -5.6, 2.6, -10.8, 2); bx(b, red, 5.6, 0, -11.4, 10, 1.8, -10.8, 2);
  bx(b, stoneM("al", "#d8c4b0", "#c8b4a2", "#d0bcaa", "#a08c7e"), -0.95, 0, -6.75, 0.95, 0.78, -6.05, 2.2); bx(b, col("#e4d4c2"), -1.08, 0.78, -6.86, 1.08, 0.88, -5.94);
  hillsAt(b, [[-50, -80, 50, 10, "#8cae6c"], [44, -86, 60, 12, "#98b478"]]); for (const [x, z, s] of [[-13, -16, 1.8], [14, -15, 2], [20, -22, 2.4]] as const) oak(b, x, z, s, ["#6ea04c", "#80b45a"]); b.build(g);
}
// ---------------- Edinburgh, 1996 ----------------
export function buildCastle(g: THREE.Group) {
  const b = new Batch(); bx(b, lam("cobM", () => ({ map: rep(stoneT("cb", "#a09aa2", "#928c96", "#9a949e", "#76707c")) })), -80, -0.4, -80, 80, 0, 30, 3.4); for (const s of [-1, 1]) bx(b, col("#bcb4b4"), s < 0 ? -30 : 3.0, 0, -40, s < 0 ? -3.0 : 30, 0.14, 30);
  // tall stone houses each side, their fronts facing the street
  const hs = (k: number, c: string) => lam("ehM" + k, () => ({ map: ctex("ehT" + k, 512, 1024, (q) => { q.fillStyle = c; q.fillRect(0, 0, 512, 1024); for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) { const X = 96 + x * 160, Y = 90 + y * 176; q.fillStyle = INK; q.fillRect(X - 45, Y - 5, 90, 124); q.fillStyle = "#f0e8d8"; q.fillRect(X - 40, Y, 80, 114); q.fillStyle = "#5a7090"; q.fillRect(X - 31, Y + 9, 62, 96); q.fillStyle = "#f0e8d8"; q.fillRect(X - 3, Y + 9, 6, 96); q.fillRect(X - 31, Y + 54, 62, 6); } q.fillStyle = ["#2f6a5a", "#a83a3a", "#2f4f8a"][k % 3]; q.fillRect(20, 960, 472, 64); q.strokeStyle = INK; q.lineWidth = 8; q.strokeRect(4, 4, 504, 1016); }) }));
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const z = -2 - 6.2 * i, h = 11 + 2.4 * hash(i, s + 4), k = (i * 2 + (s > 0 ? 1 : 0)) % 4, c = ["#c8b8a0", "#b8a890", "#d0bca4", "#bcae9c"][k]; plane(g, 6.0, h, hs(k, c), s * 5.4, h / 2, z, -s * Math.PI / 2); bx(b, col(c), s > 0 ? 5.5 : -11, 0, z - 3, s > 0 ? 11 : -5.5, h, z + 3); b.add(new THREE.ConeGeometry(4.2, 3, 4).rotateY(Math.PI / 4).translate(s * 8.2, h + 1.5, z), col("#6a6478")); }
  // the castle on its rock at the end of the street
  b.add(new THREE.CylinderGeometry(13, 19, 11, 9).translate(0, 4.5, -62), col("#7a746e")); flat(g, "casT", 1024, 512, (q) => { q.clearRect(0, 0, 1024, 512); q.fillStyle = "#b0a08c"; q.strokeStyle = INK; q.lineWidth = 7; const box = (x: number, y: number, w: number) => { q.beginPath(); q.moveTo(x, 512); q.lineTo(x, y); for (let k = 0; k < Math.floor(w / 28); k++) { q.lineTo(x + k * 28 + 14, y); q.lineTo(x + k * 28 + 14, y + 16); q.lineTo(x + k * 28 + 28, y + 16); q.lineTo(x + k * 28 + 28, y); } q.lineTo(x + w, y); q.lineTo(x + w, 512); q.closePath(); q.fill(); q.stroke(); }; box(60, 300, 900); q.fillStyle = "#bcac98"; box(140, 200, 196); q.fillStyle = "#a89884"; box(400, 130, 224); q.fillStyle = "#bcac98"; box(690, 220, 168); q.fillStyle = "#4a4660"; for (const [x, y] of [[190, 270], [270, 270], [450, 210], [510, 210], [570, 210], [450, 300], [570, 300], [740, 290], [800, 290]] as const) q.fillRect(x - 10, y, 20, 38); }, 0, 15.5, -50.5, 26, 13);
  line(b, col("#4a4048"), V(0, 19, -50.6), V(0, 26, -50.6), 0.12, 6); const f = plane(g, 5.2, 3.4, saltireM(), 2.7, 24.2, -50.6); f.receiveShadow = false;
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { line(b, col("#3a3440"), V(s * 5.3, 4.6, -1.0 - 6.2 * i), V(s * 3.7, 5.2, -1.0 - 6.2 * i), 0.04, 6); const m = plane(g, 1.25, 0.85, saltireM(), s * 4.4, 4.45, -1.0 - 6.2 * i + 0.03); m.receiveShadow = false; }
  b.build(g);
}
// ---------------- the rooms ----------------
const tileM = () => lam("tileM", () => ({ map: rep(ctex("tileT", 512, 512, (q, r) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { q.fillStyle = (x + y) % 2 ? "#6a6070" : "#d8c8b0"; q.fillRect(x * 128, y * 128, 128, 128); q.fillStyle = `rgba(40,24,40,${0.06 * r()})`; q.fillRect(x * 128, y * 128, 128, 128); } q.strokeStyle = "rgba(36,23,38,.6)"; q.lineWidth = 4; for (let k = 0; k <= 4; k++) { q.beginPath(); q.moveTo(k * 128, 0); q.lineTo(k * 128, 512); q.moveTo(0, k * 128); q.lineTo(512, k * 128); q.stroke(); } })) }));
/** stained glass: emissive, its brightness set per shot (refs.wins) */
const stained = (g: THREE.Group, refs: Refs, k: number, x: number, y: number, z: number, w: number, h: number) => { const t = ctex("sg" + k, 256, 640, (q) => { q.clearRect(0, 0, 256, 640); lancet(q, 128, 632, 236, 620); q.save(); q.clip(); const c = ["#c8323c", "#2f62b0", "#e8b040", "#3f8a5a", "#7a4aa0", "#e87a3c"]; for (let j = 0; j < 14; j++) for (let i = 0; i < 5; i++) { q.fillStyle = c[Math.floor(hash(i + j * 5, k + 2) * 6)]; q.beginPath(); q.moveTo(i * 52 - 4, j * 48); q.lineTo(i * 52 + 26, j * 48 - 24); q.lineTo(i * 52 + 56, j * 48); q.lineTo(i * 52 + 26, j * 48 + 24); q.fill(); q.fillStyle = c[Math.floor(hash(i + j * 5, k + 9) * 6)]; q.beginPath(); q.moveTo(i * 52 + 22, j * 48 + 24); q.lineTo(i * 52 + 52, j * 48); q.lineTo(i * 52 + 82, j * 48 + 24); q.lineTo(i * 52 + 52, j * 48 + 48); q.fill(); } q.fillStyle = "#f8e0a0"; q.beginPath(); q.arc(128, 230, 62, 0, 7); q.fill(); q.fillStyle = ["#c8323c", "#2f62b0", "#3f8a5a"][k % 3]; q.beginPath(); q.arc(128, 230, 42, 0, 7); q.fill(); q.strokeStyle = "#2a1c30"; q.lineWidth = 9; q.beginPath(); q.moveTo(128, 0); q.lineTo(128, 640); q.moveTo(0, 230); q.lineTo(256, 230); q.moveTo(0, 440); q.lineTo(256, 440); q.stroke(); q.restore(); });
  const m = new THREE.MeshLambertMaterial({ color: "#000000", emissive: "#ffffff", emissiveMap: t, map: t, alphaTest: 0.5 }); refs.wins.push(m); plane(g, w, h, m, x, y, z); };
const column = (b: Batch, x: number, z: number, h: number) => { const c = col("#cbbda8"), d = col("#b4a692"); b.add(new THREE.CylinderGeometry(0.3, 0.3, h, 14).translate(x, h / 2, z), c); for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2; b.add(new THREE.CylinderGeometry(0.11, 0.11, h, 8).translate(x + 0.33 * Math.cos(a), h / 2, z + 0.33 * Math.sin(a)), d); } b.add(new THREE.CylinderGeometry(0.54, 0.6, 0.36, 12).translate(x, 0.18, z), d); };
const candles = (b: Batch, g: THREE.Group, refs: Refs, x: number, z: number, h = 1.35) => { line(b, col("#d8a840"), V(x, 0, z), V(x, h, z), 0.035, 7); b.add(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 10).translate(x, 0.04, z), col("#c8983c")); b.add(new THREE.CylinderGeometry(0.11, 0.06, 0.07, 10).translate(x, h, z), col("#d8a840")); b.add(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 8).translate(x, h + 0.17, z), col("#f4ecd8")); refs.nightGlows.push(glow(g, x, h + 0.4, z, 0.055, [8, 5, 2])); };
const boxShell = (b: Batch, o: number, w: THREE.Material, floor: THREE.Material, trim: string) => { bx(b, floor, o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, 3); bx(b, w, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4, 2.4); bx(b, w, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4, 2.4); bx(b, w, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4, 2.4); bx(b, w, o - 4.8, 0, 4.4, o + 4.8, 3.4, 4.6, 2.4); bx(b, col(trim), o - 4.6, 0, -4, o + 4.6, 0.18, -3.92); };
const shelfB = (b: Batch, x: number, y: number, w: number) => { bx(b, col("#6a4226"), x - w / 2, y, -4, x + w / 2, y + 0.06, -3.66); for (let i = 0; i < Math.floor(w / 0.12); i++) { const hgt = 0.24 + 0.1 * hash(i, 5); if (hash(i, 9) > 0.2) bx(b, col(["#8a3a3a", "#3a5a7a", "#c8a05a", "#4a6a4a", "#6a4a6a"][i % 5]), x - w / 2 + 0.05 + i * 0.12, y + 0.06, -3.96, x - w / 2 + 0.14 + i * 0.12, y + 0.06 + hgt, -3.74); } };
const rainWin = (g: THREE.Group, b: Batch, refs: Refs, x: number, y: number, k: string, top: string, bot: string) => { const t = ctex("rw" + k, 256, 256, (q, r) => { const gr = q.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, top); gr.addColorStop(1, bot); q.fillStyle = gr; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 5; i++) { q.fillStyle = k === "n" ? "#26304e" : "#8a94a8"; const h = 60 + 60 * r(); q.fillRect(i * 54, 256 - h, 50, h); q.fillStyle = k === "n" ? "#f0b860" : "#dce6ee"; q.fillRect(i * 54 + 12, 256 - h + 16, 10, 14); q.fillRect(i * 54 + 30, 256 - h + 34, 10, 14); } }); void refs; plane(g, 1.3, 1.3, lam("rwM" + k, () => ({ color: "#000000", emissive: "#ffffff", emissiveIntensity: 0.75, emissiveMap: t })), x, y, -3.86); const f = col("#e8dcc0"); for (const [a, c, d, e] of [[-0.75, -0.75, 0.75, -0.65], [-0.75, 0.65, 0.75, 0.75], [-0.75, -0.65, -0.65, 0.65], [0.65, -0.65, 0.75, 0.65], [-0.035, -0.65, 0.035, 0.65], [-0.65, -0.035, 0.65, 0.035]] as const) bx(b, f, x + a, y + c, -3.92, x + d, y + e, -3.78); };
export function buildRooms(g: THREE.Group, refs: Refs) {
  const b = new Batch(); NO_BOTTOM.add(b); const st = abbeyM(), planksF = lam("floorM", () => ({ map: rep(planksHD()) }));
  { const o = ROOM_X[0]; // the chapel: a tall apse with three stained windows, columns, candles, a step under the throne
    bx(b, tileM(), o - 6, -0.2, -7, o + 6, 0, 6, 2.6); bx(b, st, o - 6, 0, -7.2, o + 6, 8, -7, 3); bx(b, st, o - 6.2, 0, -7.2, o - 6, 8, 6, 3); bx(b, st, o + 6, 0, -7.2, o + 6.2, 8, 6, 3); bx(b, st, o - 6.2, 0, 6, o + 6.2, 8, 6.2, 3);
    [-3.0, 0, 3.0].forEach((x, k) => { stained(g, refs, k, o + x, 3.75, -6.86, 1.7, 4.3); }); for (const x of [-4.6, -1.5, 1.5, 4.6]) column(b, o + x, -6.5, 8); for (const [x, z] of [[-3.5, -3.4], [3.5, -3.4], [-3.7, 0.6], [3.7, 0.6]] as const) column(b, o + x, z, 8);
    bx(b, col("#b8aa96"), o - 6, 1.3, -7, o + 6, 1.45, -6.86); for (const k of [0, 1]) bx(b, col(k ? "#c8baa6" : "#b8aa96"), o - 2.1 + 0.3 * k, 0.0, TH[2] - 1.5 + 0.2 * k, o + 2.1 - 0.3 * k, 0.09 * (k + 1), TH[2] + 1.0 - 0.3 * k);
    candles(b, g, refs, o - 1.55, -3.8); candles(b, g, refs, o + 1.55, -3.8); candles(b, g, refs, o - 2.5, -5.2, 1.6); candles(b, g, refs, o + 2.5, -5.2, 1.6); plane(g, 12, 13, lam("dkc", () => ({ color: "#3a3040" })), o, 7.9, -0.5, 0, Math.PI / 2); }
  { const o = ROOM_X[1], w = plasterM("std", "#a87858"); boxShell(b, o, w, planksF, "#5a3420"); ceiling(g, o, -4, 4.4, 9.2); overWall(g, o, "#5a3c28"); // Ian's study
    rainWin(g, b, refs, o - 1.85, 1.95, "n", "#1c2648", "#4a5c8c"); shelfB(b, o + 2.4, 2.35, 1.5); shelfB(b, o + 2.4, 1.75, 1.5); shelfB(b, o + 2.4, 1.15, 1.5); bx(b, col("#7a4a2c"), o - 1.25, 0.72, -1.65, o + 1.25, 0.8, -0.95); for (const x of [-1.15, 1.07]) bx(b, col("#5a3420"), o + x, 0, -1.6, o + x + 0.1, 0.72, -1.0); bx(b, col("#8a3a34"), o - 1.8, 0, -2.6, o + 1.8, 0.03, 0.4);
    line(b, col("#c8983c"), V(o + 0.95, 0.8, -1.35), V(o + 0.95, 1.22, -1.35), 0.02, 6); b.add(new THREE.ConeGeometry(0.17, 0.18, 12, 1, true).translate(o + 0.95, 1.28, -1.35), dbl("#3f8a5a")); refs.nightGlows.push(glow(g, o + 0.95, 1.21, -1.35, 0.07, [8, 5, 2])); for (let i = 0; i < 4; i++) bx(b, col(["#8a3a3a", "#3a5a7a", "#c8a05a", "#4a6a4a"][i]), o - 1.1 + 0.02 * i, 0.8 + 0.07 * i, -1.5, o - 0.66 + 0.02 * i, 0.865 + 0.07 * i, -1.15);
    bx(b, col("#6a4226"), o - 0.98, 0.82, -3.98, o + 1.18, 2.92, -3.9); }
  { const o = ROOM_X[2], w = stoneM("br", "#a8604a", "#98543f", "#a05a44", "#6e4038"); boxShell(b, o, w, plasterM("cn", "#8a8480"), "#5a4a48"); ceiling(g, o, -4, 4.4, 9.2); overWall(g, o, "#5a3c28"); // the garage
    for (const y of [1.45, 2.1]) { bx(b, col("#7a5030"), o - 3.2, y, -4, o + 3.2, y + 0.07, -3.55); for (let i = 0; i < 15; i++) if (hash(i, y * 7) > 0.25) { const x = o - 3.0 + 0.42 * i, h = 0.2 + 0.16 * hash(i, 2); b.add(new THREE.CylinderGeometry(0.1, 0.1, h, 10).translate(x, y + 0.07 + h / 2, -3.78), col(["#c8483c", "#3a6a8a", "#d8a840", "#5a8a5a", "#c8c0b4"][i % 5])); } }
    oilLamp(b, g, refs, o + 0.1, 2.72, -1.9); for (const [x, r] of [[2.35, 0.36], [2.45, 0.36]] as const) for (let k = 0; k < 2; k++) b.add(new THREE.TorusGeometry(r, 0.13, 8, 20).rotateX(Math.PI / 2).translate(o + x, 0.14 + 0.25 * (k + (x > 2.4 ? 2 : 0)), -2.9), col("#2a2630")); bx(b, col("#7a4a2c"), o - 2.9, 0, -3.4, o - 1.9, 0.85, -2.7); }
  { const o = ROOM_X[3], w = plasterM("ms", "#b89470"); boxShell(b, o, w, plasterM("mf", "#a89078"), "#6a4a34"); ceiling(g, o, -4, 4.4, 9.2); overWall(g, o, "#5a3c28"); // the stonemason
    bx(b, col("#7a4a2c"), o - 1.2, 0.66, -1.95, o + 1.2, 0.76, -1.15); for (const x of [-1.1, 1.0]) bx(b, col("#5a3420"), o + x, 0, -1.9, o + x + 0.12, 0.66, -1.2); oilLamp(b, g, refs, o + 0.2, 2.7, -1.9); rainWin(g, b, refs, o - 2.3, 1.95, "n", "#1c2648", "#4a5c8c");
    for (const [x, h] of [[1.7, 1.25], [2.35, 1.6], [3.0, 1.15]] as const) { bx(b, col("#c4bab0"), o + x - 0.24, 0, -3.8, o + x + 0.24, h - 0.24, -3.62); b.add(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 18).rotateX(Math.PI / 2).translate(o + x, h - 0.24, -3.71), col("#c4bab0")); }
    bx(b, col("#7a5030"), o + 1.2, 2.2, -4, o + 3.4, 2.27, -3.7); for (let i = 0; i < 6; i++) { line(b, col("#8d949c"), V(o + 1.4 + 0.32 * i, 1.75, -3.86), V(o + 1.4 + 0.32 * i, 2.14, -3.86), 0.022, 6); } }
  { const o = ROOM_X[4], w = plasterM("ct", "#a88060"); boxShell(b, o, w, planksF, "#5a3420"); ceiling(g, o, -4, 4.4, 9.2); overWall(g, o, "#5a3c28"); // the court
    bx(b, col("#7a4a2c"), o - 1.7, 0, -2.9, o + 1.7, 1.0, -2.2); bx(b, col("#8a5a36"), o - 1.8, 1.0, -3.0, o + 1.8, 1.08, -2.1); for (const x of [-1.1, 0, 1.1]) bx(b, col("#8a5a36"), o + x - 0.42, 0.18, -2.2, o + x + 0.42, 0.84, -2.14); rainWin(g, b, refs, o - 2.6, 2.1, "d", "#a8c8ec", "#e4eef6"); rainWin(g, b, refs, o + 2.6, 2.1, "d", "#a8c8ec", "#e4eef6"); bx(b, col("#8a3a3a"), o - 1.2, 1.08, -3.99, o + 1.2, 3.2, -3.9);
    // the empty dock in front
    for (const s of [-1, 1]) { line(b, col("#6a4028"), V(o + 1.05 + s * 0.52, 0, 0.1), V(o + 1.05 + s * 0.52, 1.0, 0.1), 0.05, 8); line(b, col("#6a4028"), V(o + 1.05 + s * 0.52, 0, -0.7), V(o + 1.05 + s * 0.52, 1.0, -0.7), 0.05, 8); } bx(b, col("#8a5a36"), o + 0.47, 0.98, 0.05, o + 1.63, 1.06, 0.15); bx(b, col("#8a5a36"), o + 0.47, 0.98, -0.75, o + 1.63, 1.06, -0.65); for (let k = 0; k < 5; k++) line(b, col("#7a4a2c"), V(o + 0.7 + 0.175 * k, 0.1, 0.1), V(o + 0.7 + 0.175 * k, 0.98, 0.1), 0.025, 6); bx(b, col("#7a4a2c"), o + 0.45, 0, -0.8, o + 1.65, 0.1, 0.2); }
  { const o = ROOM_X[5], w = plasterM("lv", "#c0986c"); boxShell(b, o, w, planksF, "#6a4a34"); ceiling(g, o, -4, 4.4, 9.2); overWall(g, o, "#5a3c28"); // Ian's living room, 1996
    bx(b, col("#8a3a34"), o - 2.2, 0, -3.0, o + 2.2, 0.03, 0.6); rainWin(g, b, refs, o - 1.9, 2.0, "d", "#a8c8ec", "#e4eef6"); shelfB(b, o + 0.2, 2.45, 1.6);
    bx(b, col("#7a4a2c"), o + 0.55, 0, -2.3, o + 1.55, 0.52, -1.75); bx(b, col("#2f2a34"), o + 0.6, 0.52, -2.35, o + 1.5, 1.3, -1.8); for (const s of [-1, 1]) line(b, col("#a8a4b0"), V(o + 1.05, 1.3, -2.1), V(o + 1.05 + 0.28 * s, 1.72, -2.1), 0.014, 5);
    bx(b, col("#b8643a"), o - 1.35, 0.0, -2.75, o - 0.15, 1.25, -2.5); bx(b, col("#cc7644"), o - 1.35, 0.0, -2.5, o - 0.15, 0.46, -1.75); for (const s of [0, 1]) bx(b, col("#b8643a"), o - 1.52 + 1.36 * s, 0, -2.6, o - 1.34 + 1.36 * s, 0.74, -1.7);
    line(b, col("#8a6a40"), V(o - 2.0, 0, -2.9), V(o - 2.0, 1.55, -2.9), 0.03, 7); b.add(new THREE.CylinderGeometry(0.16, 0.28, 0.3, 14, 1, true).translate(o - 2.0, 1.68, -2.9), dbl("#e8c888")); refs.nightGlows.push(glow(g, o - 2.0, 1.62, -2.9, 0.08, [7, 4.6, 2])); }
  { const o = ROOM_X[6]; // the aisle of tombs: pointed arches along the wall, tomb chests under them
    bx(b, tileM(), o - 12, -0.2, -5, o + 12, 0, 6, 2.6); bx(b, st, o - 12, 0, -4.2, o + 12, 7, -4, 3); bx(b, st, o - 12, 0, 6, o + 12, 7, 6.2, 3); bx(b, st, o - 12.2, 0, -4.2, o - 12, 7, 6, 3); bx(b, st, o + 12, 0, -4.2, o + 12.2, 7, 6, 3); plane(g, 24, 10, lam("dkc", () => ({ color: "#3a3040" })), o, 6.9, 1, 0, Math.PI / 2);
    for (let k = 0; k < 6; k++) { const x = o - 7.5 + 3 * k; stained(g, refs, 3 + k, x, 3.9, -3.86, 1.1, 2.6); bx(b, col("#c8baa6"), x - 1.12, 0, -3.1, x + 1.12, 0.74, -2.2); bx(b, col("#dccfbc"), x - 1.2, 0.74, -3.2, x + 1.2, 0.84, -2.1); for (const d of [-0.72, 0, 0.72]) bx(b, col("#a89a88"), x + d - 0.24, 0.14, -2.2, x + d + 0.24, 0.6, -2.14); column(b, x - 1.5, -3.5, 7); }
    for (const x of [-6, 0, 6]) candles(b, g, refs, o + x + 0.0, -1.95, 1.2); }
  b.build(g);
}
// ---------------- props that move ----------------
export type Kind = "stone" | "stoneA" | "stoneB" | "thS" | "thL" | "thR" | "thB" | "car" | "rover" | "door" | "barrier";
const rockM = () => lam("rockM", () => ({ map: rep(ctex("rockT", 512, 512, (g, r) => { g.fillStyle = "#c8a898"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 46; i++) { const q2 = 14 + r() * 34; g.fillStyle = r() > 0.5 ? "rgba(236,214,204,.4)" : "rgba(150,116,112,.3)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, q2, q2 * (0.7 + 0.5 * r()), r() * 3, 0, 7); g.fill(); } for (let i = 0; i < 90; i++) { g.fillStyle = r() > 0.4 ? "rgba(112,80,80,.55)" : "rgba(250,236,228,.6)"; g.beginPath(); g.arc(r() * 512, r() * 512, 2 + r() * 4, 0, 7); g.fill(); } g.strokeStyle = "rgba(110,68,56,.7)"; g.lineWidth = 5; for (let i = 0; i < 9; i++) { const x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 * r() - 20, y + 16 + 26 * r()); g.lineTo(x + 40 * r() - 10, y + 40 + 26 * r()); g.stroke(); } })) }));
/** a block in side view (metres), extruded: shared by the whole stone and its two halves */
const block = (pts: [number, number][], d = 0.52, z0 = -d / 2) => {
  const pos: number[] = [], uv: number[] = [], z1 = z0 + d, n = pts.length;
  const tri = (a: number[], b: number[], c: number[], f: (p: number[]) => [number, number]) => { for (const p of [a, b, c]) { pos.push(...p); uv.push(...f(p)); } };
  const xy = (p: number[]): [number, number] => [p[0] * 1.6, p[1] * 1.6];
  // ear clipping (three's own triangulation returns no caps in this build)
  const crs = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let idx = pts.map((_, i) => i), guard = 0;
  while (idx.length > 2 && guard++ < 200) { const m = idx.length; for (let i = 0; i < m; i++) { const A = pts[idx[(i + m - 1) % m]], B = pts[idx[i]], C = pts[idx[(i + 1) % m]]; if (crs(A, B, C) <= 1e-9) continue; if (idx.some((j) => { const P = pts[j]; return P !== A && P !== B && P !== C && crs(A, B, P) >= 0 && crs(B, C, P) >= 0 && crs(C, A, P) >= 0; })) continue; tri([...A, z1], [...B, z1], [...C, z1], xy); tri([...C, z0], [...B, z0], [...A, z0], xy); idx = idx.filter((_, k) => k !== i); break; } }
  for (let i = 0; i < n; i++) { const A = pts[i], B = pts[(i + 1) % n], f = (p: number[]): [number, number] => (Math.abs(B[0] - A[0]) > Math.abs(B[1] - A[1]) ? [p[0] * 1.6, p[2] * 1.6] : [p[2] * 1.6, p[1] * 1.6]); tri([...A, z0], [...B, z0], [...B, z1], f); tri([...A, z0], [...B, z1], [...A, z1], f); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
};
const ring = (b: Batch, x: number, y: number) => { b.add(new THREE.TorusGeometry(0.075, 0.018, 7, 16).rotateY(Math.PI / 2).translate(x + Math.sign(x) * 0.02, y - 0.07, 0), col("#4a4450")); };
export const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), lights: THREE.Mesh[] = [], wood = col("#8a5a30"), wood2 = col("#a87038"), gold = col("#e0ac44"), dk = col("#5a3420");
  if (kind === "stone") { b.add(block([[-0.5, 0.02], [-0.47, 0], [0.48, 0], [0.5, 0.03], [0.49, 0.35], [0.45, 0.38], [-0.46, 0.38], [-0.5, 0.34]]), rockM()); ring(b, -0.5, 0.26); ring(b, 0.5, 0.26); }
  else if (kind === "stoneA") { b.add(block([[-0.5, 0.02], [-0.47, 0], [0.12, 0], [0.21, 0.1], [0.13, 0.19], [0.24, 0.29], [0.17, 0.38], [-0.46, 0.38], [-0.5, 0.34]]), rockM()); ring(b, -0.5, 0.26); }
  else if (kind === "stoneB") { b.add(block([[0.12, 0], [0.48, 0], [0.5, 0.03], [0.49, 0.35], [0.45, 0.38], [0.17, 0.38], [0.24, 0.29], [0.13, 0.19], [0.21, 0.1]]).translate(-0.3, 0, 0), rockM()); }
  // the throne: seat, two carved sides and a gabled back; the stone's shelf is open under the seat
  else if (kind === "thS") { bx(b, wood, -0.62, 0.12, -0.36, 0.62, 0.2, 0.36); bx(b, wood2, -0.62, 0.66, -0.36, 0.62, 0.76, 0.38); bx(b, col("#a8323c"), -0.54, 0.76, -0.28, 0.54, 0.84, 0.34); }
  else if (kind === "thL" || kind === "thR") { const s = kind === "thL" ? -1 : 1, x0 = s < 0 ? -0.72 : 0.62; bx(b, wood, x0, 0.1, 0.24, x0 + 0.1, 1.12, 0.38); bx(b, wood, x0, 0.1, -0.38, x0 + 0.1, 1.12, -0.24); bx(b, wood2, x0 - 0.02, 1.1, -0.4, x0 + 0.12, 1.2, 0.42); bx(b, wood, x0, 0.71, -0.24, x0 + 0.1, 1.04, 0.24); b.add(new THREE.SphereGeometry(0.09, 12, 9).translate(x0 + 0.05, 1.24, 0.34), gold); for (const z of [-0.3, 0.3]) b.add(new THREE.SphereGeometry(0.105, 12, 9).translate(x0 + 0.05, 0.08, z), gold); }
  else if (kind === "thB") { b.add(block([[-0.72, 0.1], [0.72, 0.1], [0.72, 1.9], [0, 2.55], [-0.72, 1.9]], 0.1, -0.48), wood); plane(g, 1.16, 1.0, lam("thBp", () => ({ map: ctex("thBpT", 256, 220, (q) => { q.fillStyle = "#c8903c"; q.fillRect(0, 0, 256, 220); for (let i = 0; i < 4; i++) winG(q, 36 + 61 * i, 206, 34, 176, "#8a4a2c", 0); }) })), 0, 1.36, -0.36); for (const x of [-0.66, 0.66]) b.add(new THREE.SphereGeometry(0.1, 12, 9).translate(x, 1.98, -0.43), gold); b.add(new THREE.SphereGeometry(0.12, 12, 9).translate(0, 2.62, -0.43), gold); }
  else if (kind === "car") { // a small upright 1950 saloon, built along +z, open windows; paint "x#rrggbb" = police car with a sign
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
  else if (kind === "rover") { // the 1996 Land Rover with an open back; the stone rides behind the cab
    const body = col("#3f6a4a"), dark = col("#2a2a32"), pale = col("#e8e2d0"); for (const s of [-1, 1]) for (const z of [-1.5, 1.45]) { b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 18).rotateZ(Math.PI / 2).translate(s * 0.86, 0.42, z), dark); b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.29, 12).rotateZ(Math.PI / 2).translate(s * 0.86, 0.42, z), pale); }
    bx(b, body, -0.9, 0.5, -2.3, 0.9, 0.62, 2.1); bx(b, body, -0.88, 0.62, 0.95, 0.88, 1.2, 2.1); bx(b, body, -0.9, 0.62, -2.3, -0.82, 1.02, -0.3); bx(b, body, 0.82, 0.62, -2.3, 0.9, 1.02, -0.3); bx(b, body, -0.9, 0.62, -2.36, 0.9, 1.02, -2.28); bx(b, body, -0.9, 0.62, -0.3, 0.9, 1.2, 0.95);
    bx(b, pale, -0.88, 1.92, -0.34, 0.88, 2.02, 1.05); for (const x of [-0.88, 0.8]) for (const z of [-0.32, 0.9]) bx(b, body, x, 1.2, z, x + 0.08, 1.94, z + 0.08); bx(b, dark, -0.5, 0.72, 2.1, 0.5, 1.08, 2.14); for (const x of [-0.68, 0.68]) { b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 14).rotateX(Math.PI / 2).translate(x, 0.92, 2.12), pale); } bx(b, dark, -0.95, 0.46, 2.12, 0.95, 0.62, 2.24); bx(b, col("#8a3a3a"), -0.74, 0.62, -2.2, 0.74, 0.7, -0.4); }
  else if (kind === "door") { bx(b, wood, 0, 0, -0.04, 1.14, 2.38, 0.04); for (const y of [0.4, 1.7]) bx(b, col("#3a3440"), 0.04, y, 0.04, 0.95, y + 0.1, 0.07); b.add(new THREE.TorusGeometry(0.08, 0.018, 7, 16).translate(1.0, 1.1, 0.08), col("#3a3440")); }
  else if (kind === "barrier") { b.add(new THREE.CylinderGeometry(0.055, 0.055, 4.4, 10).rotateZ(Math.PI / 2).translate(2.1, 0, 0), col("#f4f0e4")); for (let k = 0; k < 5; k++) b.add(new THREE.CylinderGeometry(0.072, 0.072, 0.44, 10).rotateZ(Math.PI / 2).translate(0.35 + 0.88 * k, 0, 0), col("#d8383c")); bx(b, dk, -0.62, -0.2, -0.13, -0.22, 0.2, 0.13); }
  b.build(g); return { g, lights };
};
