// "The Eggnog Riot": the sets and vehicles (world.ts builds them and poses them per frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad } from "./build";
import { ctex, planksHD } from "./paint";
import { NOINK } from "./ink";
import { ROOM_X, BZ, WX, WY } from "./story";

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


const nightWin = (g: THREE.Group, b: Batch, x: number, y: number) => { plane(g, 1.3, 1.3, lam("frostW", () => ({ emissive: "#ffffff", emissiveIntensity: 0.5, emissiveMap: ctex("frostT", 256, 256, (q, r) => { const gr = q.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#1c2c5c"); gr.addColorStop(1, "#5a7cb4"); q.fillStyle = gr; q.fillRect(0, 0, 256, 256); q.fillStyle = "#e8f0fa"; for (let i = 0; i < 26; i++) { q.beginPath(); q.arc(r() * 256, r() * 256, 2 + 3 * r(), 0, 7); q.fill(); } q.beginPath(); q.moveTo(0, 256); q.lineTo(0, 190); q.quadraticCurveTo(80, 230, 128, 214); q.quadraticCurveTo(190, 200, 256, 226); q.lineTo(256, 256); q.fill(); }), map: ctex("frostT", 256, 256, () => {}) })), x, y, -3.88);
  const f = col("#e8dcc0"); for (const [a, c, d, e] of [[-0.75, -0.75, 0.75, -0.65], [-0.75, 0.65, 0.75, 0.75], [-0.75, -0.65, -0.65, 0.65], [0.65, -0.65, 0.75, 0.65], [-0.035, -0.65, 0.035, 0.65], [-0.65, -0.035, 0.65, 0.035]] as const) bx(b, f, x + a, y + c, -3.92, x + d, y + e, -3.78); for (const s of [-1, 1]) bx(b, col("#b8483a"), x + s * 0.98 - 0.22, y - 0.8, -3.9, x + s * 0.98 + 0.22, y + 0.85, -3.8); bx(b, col("#b8483a"), x - 1.25, y + 0.85, -3.92, x + 1.25, y + 1.02, -3.76); };

// ---------------- the barracks yard ----------------
const stoneT = () => ctex("stoneB", 1024, 1024, (g, r) => { g.fillStyle = "#a39b98"; g.fillRect(0, 0, 1024, 1024); for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) { const w = 128, o = y % 2 ? 64 : 0, k = r(); g.fillStyle = k > 0.66 ? "#b2aaa4" : k > 0.33 ? "#9a9290" : "#a8a09c"; g.fillRect(x * w + o + 3, y * 64 + 3, w - 6, 58); } });
/** the whole front as one painted plane: windows, sills with snow and the string courses (far trims blink when modelled) */
const frontT = () => ctex("frontB", 2048, 1024, (g) => {
  g.drawImage(stoneT().image as HTMLCanvasElement, 0, 0, 1024, 512); g.drawImage(stoneT().image as HTMLCanvasElement, 1024, 0, 1024, 512); g.drawImage(stoneT().image as HTMLCanvasElement, 0, 512, 1024, 512); g.drawImage(stoneT().image as HTMLCanvasElement, 1024, 512, 1024, 512);
  const X = (x: number) => ((x + 21) / 42) * 2048, YY = (y: number) => 1024 - (y / 14.6) * 1024, kx = 2048 / 42, ky = 1024 / 14.6;
  for (const y of [3.7, 7.1, 10.5]) { g.fillStyle = "#c8c0ba"; g.fillRect(0, YY(y + 0.14), 2048, 0.24 * ky); g.fillStyle = "#4a3c44"; g.fillRect(0, YY(y - 0.1), 2048, 3); }
  for (const wy of WY) for (const wx of WX) { const x = X(wx), y = YY(wy); g.fillStyle = "#241726"; g.fillRect(x - 0.82 * kx, y - 1.12 * ky, 1.64 * kx, 2.24 * ky); g.fillStyle = "#e8e2d6"; g.fillRect(x - 0.74 * kx, y - 1.04 * ky, 1.48 * kx, 2.08 * ky); g.fillStyle = "#46587c"; g.fillRect(x - 0.6 * kx, y - 0.9 * ky, 1.2 * kx, 1.8 * ky); g.fillStyle = "#7088ac"; g.beginPath(); g.moveTo(x - 0.6 * kx, y + 0.3 * ky); g.lineTo(x + 0.3 * kx, y - 0.9 * ky); g.lineTo(x - 0.6 * kx, y - 0.9 * ky); g.fill();
    g.fillStyle = "#e8e2d6"; g.fillRect(x - 0.05 * kx, y - 0.9 * ky, 0.1 * kx, 1.8 * ky); for (const d of [-0.3, 0.3]) g.fillRect(x - 0.6 * kx, y + (d - 0.05) * ky, 1.2 * kx, 0.1 * ky); g.fillStyle = "#241726"; g.fillRect(x - 0.95 * kx, y + 1.02 * ky, 1.9 * kx, 0.26 * ky); g.fillStyle = "#f2f6fc"; g.fillRect(x - 0.9 * kx, y + 0.96 * ky, 1.8 * kx, 0.2 * ky); }
});
const litM = () => { const m = lam("litW", () => ({ emissive: "#ffffff", emissiveIntensity: 1.15, emissiveMap: ctex("litWT", 128, 192, (g) => { const gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, "#ffd888"); gr.addColorStop(1, "#f0903c"); g.fillStyle = gr; g.fillRect(0, 0, 128, 192); g.fillStyle = "#5a3420"; g.fillRect(59, 0, 10, 192); g.fillRect(0, 59, 128, 10); g.fillRect(0, 123, 128, 10); }), color: "#000000" })); return m; };
export function buildYard(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  bx(b, snowM(), -90, -0.4, -60, 90, 0, 60, 9);
  plane(g, 42, 14.6, lam("frontM", () => ({ map: frontT() })), 0, 7.3, BZ);
  bx(b, lam("stoneM", () => ({ map: rep(stoneT()) })), -21, 0, BZ - 12, 21, 14.6, BZ - 0.12, 4);
  bx(b, col("#c8c0ba"), -21.4, 14.6, BZ - 12.3, 21.4, 15.0, BZ + 0.45); bx(b, snowPure(), -21.3, 15.0, BZ - 12.2, 21.3, 15.4, BZ + 0.35); for (const x of [-14, -4.5, 4.5, 14]) { bx(b, col("#8a5a4c"), x - 0.8, 15.2, BZ - 6, x + 0.8, 18, BZ - 4.6); bx(b, snowPure(), x - 0.9, 18, BZ - 6.1, x + 0.9, 18.25, BZ - 4.5); }
  // the doorway: a stone surround, steps, a lamp; the door leaves stand open
  bx(b, col("#d8d0c4"), -1.45, 0, BZ, -1.0, 3.3, BZ + 0.34); bx(b, col("#d8d0c4"), 1.0, 0, BZ, 1.45, 3.3, BZ + 0.34); bx(b, col("#d8d0c4"), -1.7, 3.0, BZ, 1.7, 3.55, BZ + 0.5); bx(b, snowPure(), -1.66, 3.55, BZ, 1.66, 3.72, BZ + 0.48);
  plane(g, 2.0, 3.0, lam("dkDoor", () => ({ map: ctex("dkD", 128, 192, (q) => { const gr = q.createRadialGradient(64, 130, 10, 64, 110, 120); gr.addColorStop(0, "#a8622e"); gr.addColorStop(1, "#3a2024"); q.fillStyle = gr; q.fillRect(0, 0, 128, 192); }) })), 0, 1.5, BZ + 0.12);
  for (let k = 0; k < 2; k++) bx(b, col(k ? "#b8b0a8" : "#aaa29c"), -1.9 - 0.3 * (1 - k), 0, BZ, 1.9 + 0.3 * (1 - k), 0.16 * (k + 1), BZ + 1.5 - 0.45 * k);
  for (const s of [-1, 1]) { bx(b, col("#2a2630"), s * 2.0 - 0.05, 2.9, BZ, s * 2.0 + 0.05, 3.0, BZ + 0.6); bx(b, col("#d8c89a"), s * 2.0 - 0.12, 2.5, BZ + 0.48, s * 2.0 + 0.12, 2.84, BZ + 0.72); refs.nightGlows.push(glow(g, s * 2.0, 2.66, BZ + 0.68, 0.17, [8, 4.8, 1.8])); }
  // lit windows at night
  WX.forEach((x, i) => WY.forEach((y, j) => { if ((i * 7 + j * 5) % 3 !== 0 || (j === 1 && i > 1 && i < 8)) { const m = plane(g, 1.2, 1.8, litM(), x, y, BZ + 0.12); m.layers.set(NOINK); refs.nightGlows.push(m); } }));
  // the yard: drifts, a path, lamp posts, a stone wall and gate at the right, trees and the highlands
  bx(b, lam("pathS", () => ({ map: rep(ctex("pathST", 512, 512, (q, r) => { q.fillStyle = "#c2ccde"; q.fillRect(0, 0, 512, 512); for (let i = 0; i < 60; i++) { q.fillStyle = r() > 0.5 ? "rgba(140,156,190,.55)" : "rgba(240,246,255,.6)"; q.beginPath(); q.ellipse(r() * 512, r() * 512, 15, 8, r() * 3, 0, 7); q.fill(); } })) })), -1.6, -0.1, BZ + 1.5, 1.6, 0.04, 30, 4);
  for (const [x, z, w, h, d] of [[-9, -12.6, 6, 0.7, 1.2], [8.5, -12.8, 5, 0.6, 1.0], [-15, -4, 6, 0.8, 3], [6, 3, 4, 0.35, 2], [-6.5, 5, 4, 0.4, 2], [22, -8, 6, 1, 4]] as const) drift(b, x, z, w, h, d);
  for (const x of [-4.4, 4.9]) { line(b, col("#2a2630"), V(x, 0, -8.5), V(x, 3.0, -8.5), 0.06, 7); b.add(new THREE.CylinderGeometry(0.2, 0.14, 0.4, 6).translate(x, 3.2, -8.5), col("#2a2630")); b.add(new THREE.ConeGeometry(0.28, 0.22, 6).translate(x, 3.5, -8.5), snowPure()); refs.nightGlows.push(glow(g, x, 3.2, -8.2, 0.14, [8, 4.8, 1.8])); }
  const WZ = 0, wm = lam("stoneM", () => ({ map: rep(stoneT()) }));
  bx(b, wm, 7.2, 0, WZ - 0.3, 11.6, 1.9, WZ + 0.3, 3); bx(b, wm, 15.0, 0, WZ - 0.3, 40, 1.9, WZ + 0.3, 3); bx(b, snowPure(), 7.1, 1.9, WZ - 0.36, 11.6, 2.08, WZ + 0.36); bx(b, snowPure(), 15.0, 1.9, WZ - 0.36, 40, 2.08, WZ + 0.36);
  for (const x of [11.6, 15.0]) { bx(b, wm, x - 0.45, 0, WZ - 0.5, x + 0.45, 3.0, WZ + 0.5, 3); bx(b, col("#c8c0ba"), x - 0.58, 3.0, WZ - 0.62, x + 0.58, 3.2, WZ + 0.62); b.add(new THREE.SphereGeometry(0.36, 14, 10).translate(x, 3.52, WZ), snowPure()); }
  for (const [x, z, s] of [[-26, -9, 2.2], [-29, -16, 2.8], [-24.5, -20, 2.5], [26, -12, 2.6], [30, -6, 2.2], [24.5, -19, 3], [-27, 2, 2], [33, -15, 3], [-33, -5, 2.6], [19, -4.5, 1.6]] as const) spruce(b, x, z, s);
  for (const [x, z, r, h, s] of [[-90, -150, 80, 52, 0.34], [30, -190, 110, 66, 0.4], [130, -150, 80, 46, 0.3], [-170, -110, 80, 50, 0.3]] as const) mountain(b, x, z, r, h, "#8a96b4", s);
  b.build(g);
}
// ---------------- the imagined battlefield ----------------
export function buildField(g: THREE.Group) {
  const b = new Batch(); bx(b, snowM(), -120, -0.4, -120, 120, 0, 60, 9);
  for (const [x, z, w, h, d] of [[-9, -6, 7, 1.0, 3], [10, -9, 8, 1.3, 4], [0, -26, 26, 1.6, 6], [7, 5, 3, 0.3, 2]] as const) drift(b, x, z, w, h, d);
  for (let i = 0; i < 16; i++) spruce(b, -42 + i * 5.6 + 2 * hash(i, 1), -34 - 8 * hash(i, 2), 2 + 1.4 * hash(i, 3));
  for (const [x, z, r, h, s] of [[-90, -150, 80, 52, 0.34], [30, -190, 110, 66, 0.4], [130, -150, 80, 46, 0.3]] as const) mountain(b, x, z, r, h, "#a08aa0", s);
  b.build(g);
}
// ---------------- the capitol steps, thirty-four years later (the crowd stands at +z, the portico at -z) ----------------
export function buildCapitol(g: THREE.Group) {
  const b = new Batch(), st = col("#efe4d2"), st2 = col("#dccdb8");
  bx(b, lam("gravel", () => ({ map: rep(groundTex("gv", "#cbb48e", "#b39c78", "#dcc8a4", "#a48c6a")) })), -120, -0.4, -40, 120, 0, 120, 8);
  for (let k = 0; k < 6; k++) bx(b, k % 2 ? st : st2, -9 - 0.0 * k, 0, -30, 9, 0.2 * (k + 1), -0.4 - 0.55 * k);
  bx(b, st, -9, 0, -30, 9, 1.2, -3.7); bx(b, col("#e6d8c2"), -12, 0, -26, 12, 11, -11.6);
  for (const x of [-7.5, -4.6, -1.7, 1.7, 4.6, 7.5]) { b.add(new THREE.CylinderGeometry(0.46, 0.54, 7.2, 18).translate(x, 4.9, -8.6), st); bx(b, st2, x - 0.72, 1.2, -9.3, x + 0.72, 1.5, -7.9); bx(b, st2, x - 0.72, 8.3, -9.3, x + 0.72, 8.7, -7.9); }
  bx(b, st, -9, 8.7, -11.6, 9, 10.0, -7.6); bx(b, st2, -9.3, 10.0, -11.8, 9.3, 10.4, -7.3); bx(b, col("#5a3a34"), -1.0, 1.2, -11.6, 1.0, 5.0, -11.48); for (const x of [-4.6, 4.6]) { bx(b, col("#7a90b0"), x - 0.8, 2.6, -11.6, x + 0.8, 5.4, -11.48); }
  for (const [x, z, w, h, c] of [[-22, 34, 9, 9, "#c88a6a"], [-9, 38, 8, 7, "#d8b078"], [4, 36, 9, 8.5, "#b8786a"], [18, 35, 10, 7.5, "#d0a088"], [33, 33, 9, 9, "#c89a6a"], [-36, 32, 10, 8, "#b88a70"]] as const) { plane(g, w, h, lam("hs" + x, () => ({ map: ctex("hsT" + x, 512, 512, (q) => { q.fillStyle = c; q.fillRect(0, 0, 512, 512); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { q.fillStyle = "#f0e4cc"; q.fillRect(52 + i * 160, 60 + j * 160, 92, 112); q.fillStyle = "#4a4a68"; q.fillRect(64 + i * 160, 72 + j * 160, 68, 88); } q.strokeStyle = "#241726"; q.lineWidth = 8; q.strokeRect(4, 4, 504, 504); }) })), x, h / 2, z, Math.PI); bx(b, col(c), x - w / 2, 0, z + 0.1, x + w / 2, h, z + 6); b.add(new THREE.ConeGeometry(w * 0.74, 3, 4).rotateY(Math.PI / 4).translate(x, h + 1.45, z + 3), col("#6a4a50")); }
  b.build(g);
}
// ---------------- the rooms ----------------
const fireplace = (b: Batch, g: THREE.Group, refs: Refs, x: number) => { bx(b, col("#9a5a48"), x - 0.95, 0, -4, x - 0.55, 1.35, -3.5); bx(b, col("#9a5a48"), x + 0.55, 0, -4, x + 0.95, 1.35, -3.5); bx(b, col("#9a5a48"), x - 0.95, 1.05, -4, x + 0.95, 1.4, -3.5); bx(b, col("#6a3e28"), x - 1.1, 1.4, -4, x + 1.1, 1.52, -3.36); bx(b, col("#2a1c20"), x - 0.55, 0.0, -3.98, x + 0.55, 1.05, -3.9); for (const [d, r] of [[-0.2, 0.09], [0.18, 0.1], [0, 0.08]] as const) b.add(new THREE.CylinderGeometry(r, r, 0.75, 8).rotateZ(Math.PI / 2).translate(x + d * 0.4, 0.12 + (d === 0 ? 0.15 : 0), -3.72 + d * 0.3), col("#5a3826")); refs.nightGlows.push(glow(g, x, 0.3, -3.8, 0.1, [6, 2.6, 0.8])); };
const shelfOf = (b: Batch, x: number, y: number, w: number) => { bx(b, col("#6a4226"), x - w / 2, y, -4, x + w / 2, y + 0.06, -3.66); for (let i = 0; i < Math.floor(w / 0.12); i++) { const hgt = 0.24 + 0.1 * hash(i, 5); if (hash(i, 9) > 0.2) bx(b, col(["#8a3a3a", "#3a5a7a", "#c8a05a", "#4a6a4a", "#6a4a6a"][i % 5]), x - w / 2 + 0.05 + i * 0.12, y + 0.06, -3.96, x - w / 2 + 0.14 + i * 0.12, y + 0.06 + hgt, -3.74); } };
const wreath = (b: Batch, x: number, y: number, z: number, r = 0.26) => { b.add(new THREE.TorusGeometry(r, r * 0.3, 8, 20).translate(x, y, z), col("#3f7a48")); for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(r * 0.13, 8, 6).translate(x + r * Math.cos(i * 1.05), y + r * Math.sin(i * 1.05), z + r * 0.28), col("#d8383c")); bx(b, col("#d8383c"), x - r * 0.35, y - r * 1.35, z + r * 0.2, x + r * 0.35, y - r * 0.85, z + r * 0.32); };
const plasterM = (k: string, c: string) => lam("pl" + k, () => ({ map: rep(ctex("plT" + k, 512, 512, (g, r) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,244,220,.09)" : "rgba(50,28,24,.07)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 40 + r() * 90, 20 + r() * 50, r() * 3, 0, 7); g.fill(); } })) }));
export function buildRooms(g: THREE.Group, refs: Refs) {
  const b = new Batch(); NO_BOTTOM.add(b);
  for (const k of [0, 1, 3, 4]) ceiling(g, ROOM_X[k], -4, 4.4, 9.2);
  { const o = ROOM_X[0]; roomShell(b, o); overWall(g, o, "#5a3c28"); // a cadet room: two beds at the left, a window, the fire, the door
    nightWin(g, b, o - 1.35, 1.95); fireplace(b, g, refs, o + 0.55); shelfOf(b, o + 0.55, 2.35, 1.5); wreath(b, o + 0.55, 1.95, -3.86, 0.24); for (let i = 0; i < 3; i++) b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.14 + 0.05 * i, 10).translate(o + 0.0 + 0.5 * i, 1.6, -3.6), col("#f0e8d0"));
    bx(b, col("#5a3420"), o + 2.2, 0, -4, o + 2.34, 2.42, -3.88); bx(b, col("#5a3420"), o + 3.46, 0, -4, o + 3.6, 2.42, -3.88); bx(b, col("#5a3420"), o + 2.2, 2.42, -4, o + 3.6, 2.56, -3.88); plane(g, 1.12, 2.42, lam("drDark", () => ({ color: "#3a2428" })), o + 2.9, 1.21, -3.96);
    bx(b, col("#8a3a34"), o - 1.7, 0, -2.3, o + 1.5, 0.03, 0.9); oilLamp(b, g, refs, o - 0.1, 2.75, -2.2); for (const [x, z] of [[4.1, -1.6], [4.1, 0.6]] as const) { bx(b, col("#7a5030"), o + x - 0.3, 0, z - 0.6, o + x + 0.3, 0.5, z + 0.6); }
    for (let i = 0; i < 3; i++) { line(b, col("#6a4028"), V(o + 1.85 + i * 0.13, 0.05, -3.72), V(o + 1.85 + i * 0.13, 1.75, -3.92), 0.03, 6); line(b, col("#8d949c"), V(o + 1.85 + i * 0.13, 0.9, -3.8), V(o + 1.85 + i * 0.13, 1.98, -3.9), 0.018, 6); } }
  { const o = ROOM_X[1]; roomShell(b, o); overWall(g, o, "#5a3c28"); // the captain's room: his bed (a card), a night stand, a coat on its hook, a clock
    nightWin(g, b, o - 1.75, 1.95); bx(b, col("#7a4e30"), o + 0.95, 0, -3.95, o + 1.65, 0.8, -3.3); oilLamp(b, g, refs, o + 1.3, 1.02, -3.6, false); bx(b, col("#3a5a7a"), o - 1.6, 0, -2.4, o + 1.6, 0.03, 0.2); shelfOf(b, o + 1.9, 2.0, 1.4); plane(g, 0.62, 0.78, lam("ptr", () => ({ map: ctex("ptrT", 256, 320, (q) => { q.fillStyle = "#8a5a2c"; q.fillRect(0, 0, 256, 320); q.fillStyle = "#a8c4d8"; q.fillRect(26, 26, 204, 268); q.fillStyle = "#4a6a4a"; q.beginPath(); q.moveTo(26, 294); q.lineTo(26, 220); q.quadraticCurveTo(110, 150, 230, 230); q.lineTo(230, 294); q.fill(); }) })), o - 0.35, 2.4, -3.9); }
  { const o = ROOM_X[2], w = plasterM("cor", "#c89a72"); // the corridor: doors on both sides, lamps, a night window at the far end
    bx(b, lam("floorM", () => ({ map: rep(planksHD()) })), o - 2, -0.2, -14, o + 2, 0, 5, 3); bx(b, w, o - 2.2, 0, -14, o - 2, 3.4, 5, 3); bx(b, w, o + 2, 0, -14, o + 2.2, 3.4, 5, 3); bx(b, w, o - 2.2, 0, -14.2, o + 2.2, 3.4, -14, 3); bx(b, w, o - 2.2, 0, 5, o + 2.2, 3.4, 5.2, 3);
    for (const s of [-1, 1]) { bx(b, col("#7a4a30"), o + s * 1.94 - 0.06, 0, -14, o + s * 1.94 + 0.06, 0.95, 5); bx(b, col("#5a3420"), o + s * 1.9 - 0.08, 0.95, -14, o + s * 1.9 + 0.08, 1.05, 5); for (const z of [-11, -7, -2.6, 1.6]) { bx(b, col("#5a3420"), o + s * 1.86 - 0.08, 0, z - 0.72, o + s * 1.86 + 0.08, 2.5, z + 0.72); if (!(s < 0 && z === -2.6)) bx(b, col("#8a5232"), o + s * 1.8 - 0.06, 0, z - 0.58, o + s * 1.8 + 0.06, 2.36, z + 0.58); } for (const z of [-9, -4.8, -0.4]) refs.nightGlows.push(glow(g, o + s * 1.72, 2.35, z, 0.09, [8, 5, 2])); }
    bx(b, col("#5a3c28"), o - 2.2, 3.4, -14.2, o + 2.2, 3.5, 5.2); ceiling(g, o, -14, 5, 4); plane(g, 1.4, 1.6, lam("nwEnd", () => ({ emissive: "#ffffff", emissiveIntensity: 0.6, color: "#000000", emissiveMap: ctex("nwEndT", 128, 128, (q) => { q.fillStyle = "#3a5490"; q.fillRect(0, 0, 128, 128); q.fillStyle = "#e8e2d6"; q.fillRect(60, 0, 8, 128); q.fillRect(0, 60, 128, 8); q.strokeStyle = "#5a3420"; q.lineWidth = 12; q.strokeRect(4, 4, 120, 120); }) })), o, 1.9, -13.9); bx(b, col("#8a3a34"), o - 0.9, 0, -13.5, o + 0.9, 0.03, 4.6); }
  { const o = ROOM_X[3], w = plasterM("st", "#b89a80"); roomShell(b, o); overWall(g, o, "#5a3c28"); // the stair hall: steps rising to the right along the back wall (the rail is a prop)
    bx(b, w, o - 4.6, 0, -4, o + 4.6, 3.4, -3.95, 3);
    for (let k = 0; k < 13; k++) { const x = -2.2 + 0.36 * k; bx(b, col(k % 2 ? "#9a6238" : "#a86c40"), o + x, 0, -3.9, o + x + 0.38, 0.2 * (k + 1), -2.5); bx(b, col("#8a3a34"), o + x, 0.2 * (k + 1), -3.65, o + x + 0.38, 0.2 * (k + 1) + 0.03, -2.8); }
    bx(b, col("#6a3e24"), o + 2.48, 0, -3.95, o + 4.6, 2.62, -2.5); refs.nightGlows.push(glow(g, o - 3.0, 2.35, -3.7, 0.1, [8, 5, 2])); refs.nightGlows.push(glow(g, o + 1.5, 3.15, -3.75, 0.08, [8, 5, 2])); wreath(b, o - 1.6, 2.1, -3.86, 0.34);
    bx(b, col("#3a5a7a"), o - 3.4, 0, -1.9, o + 2.6, 0.03, 1.6); }
  { const o = ROOM_X[4]; roomShell(b, o); overWall(g, o, "#5a3c28"); // the court: a long green table, tall windows, a flag
    for (const x of [-2.6, 2.6]) { bx(b, col("#e8dcc0"), o + x - 0.8, 0.9, -4, o + x + 0.8, 3.1, -3.9); plane(g, 1.36, 1.96, lam("dayW", () => ({ emissive: "#ffffff", emissiveIntensity: 0.9, color: "#000000", emissiveMap: ctex("dayWT", 128, 192, (q) => { const gr = q.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, "#a8c8ec"); gr.addColorStop(1, "#eef4fa"); q.fillStyle = gr; q.fillRect(0, 0, 128, 192); q.fillStyle = "#e8dcc0"; q.fillRect(59, 0, 10, 192); q.fillRect(0, 60, 128, 8); q.fillRect(0, 124, 128, 8); }) })), o + x, 2.0, -3.86); }
    bx(b, col("#3f6a4a"), o - 2.0, 0.78, -2.3, o + 2.0, 0.86, -1.4); bx(b, col("#355a40"), o - 1.98, 0.05, -1.46, o + 1.98, 0.78, -1.42); bx(b, col("#7a4a2c"), o - 2.0, 0, -2.3, o - 1.9, 0.78, -1.42); bx(b, col("#7a4a2c"), o + 1.9, 0, -2.3, o + 2.0, 0.78, -1.42); for (const [x, k] of [[-1.2, 0], [0.9, 1]] as const) { bx(b, col("#f4eedc"), o + x, 0.86, -2.0, o + x + 0.4, 0.9, -1.6); void k; }
    for (const x of [-3.7, 3.7]) shelfOf(b, o + x, 1.4, 1.1); }
  { const o = ROOM_X[5], cv = dbl("#d8c8a4"), cv2 = dbl("#c4b28c"); // the general's tent: sloping canvas, a pole, a map table, a lantern
    bx(b, lam("dirtF", () => ({ map: rep(groundTex("tf", "#9a7a54", "#7c603f", "#b09068", "#6a5038")) })), o - 5, -0.2, -5, o + 5, 0, 5, 5);
    const P0 = (x: number, y: number, z: number) => V(o + x, y, z); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const z0 = -4 + 1.5 * k, z1 = z0 + 1.5; b.add(quad(P0(s * 3.4, 1.5, z0), P0(s * 3.4, 1.5, z1), P0(0, 4.4, z1), P0(0, 4.4, z0)), k % 2 ? cv : cv2); b.add(quad(P0(s * 3.4, 0, z0), P0(s * 3.4, 0, z1), P0(s * 3.4, 1.5, z1), P0(s * 3.4, 1.5, z0)), k % 2 ? cv2 : cv); }
    bx(b, cv2, o - 3.5, 0, -4.1, o + 3.5, 4.5, -4); line(b, col("#7a5030"), V(o - 0.95, 0, -3.4), V(o - 0.95, 4.0, -3.4), 0.06, 8); for (const s of [-1, 1]) { bx(b, col("#efe4c8"), o + s * 0.12 - (s < 0 ? 0.75 : 0), 0, -3.98, o + s * 0.12 + (s > 0 ? 0.75 : 0), 2.5, -3.9); }
    bx(b, col("#7a4a2c"), o - 1.3, 0.76, -1.2, o + 1.3, 0.86, -0.2); for (const x of [-1.2, 1.2]) line(b, col("#5a3420"), V(o + x, 0, -0.3), V(o + x, 0.76, -1.1), 0.045, 6); plane(g, 1.7, 0.8, lam("mapT", () => ({ map: ctex("mapTT", 512, 256, (q) => { q.fillStyle = "#f0e2b8"; q.fillRect(0, 0, 512, 256); q.strokeStyle = "#5a8ab0"; q.lineWidth = 9; q.beginPath(); q.moveTo(0, 120); q.bezierCurveTo(140, 40, 260, 200, 512, 90); q.stroke(); for (const [x, y, c] of [[110, 60, "#3a5a9a"], [220, 60, "#3a5a9a"], [160, 190, "#a8a49c"], [330, 190, "#a8a49c"]] as const) { q.fillStyle = c; q.fillRect(x, y, 56, 26); q.strokeStyle = "#241726"; q.lineWidth = 4; q.strokeRect(x, y, 56, 26); } }) })), o, 0.875, -0.7, 0, -Math.PI / 2);
    plane(g, 1.15, 0.75, lam("flg61", () => ({ map: ctex("flg61T", 460, 300, (q) => { for (let i = 0; i < 13; i++) { q.fillStyle = i % 2 ? "#f4eee0" : "#c0343a"; q.fillRect(0, (i * 300) / 13, 460, 24); } q.fillStyle = "#2c3e74"; q.fillRect(0, 0, 200, 162); q.fillStyle = "#f4eee0"; for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) { q.beginPath(); q.arc(20 + x * 27, 20 + y * 30, 6, 0, 7); q.fill(); } q.strokeStyle = "#241726"; q.lineWidth = 8; q.strokeRect(3, 3, 454, 294); }) })), o - 0.32, 2.95, -3.8); wreath(b, o + 0.95, 1.75, -3.8, 0.24); refs.nightGlows.push(glow(g, o + 0.95, 2.3, -1.9, 0.1, [8, 5, 2])); line(b, col("#2a2420"), V(o + 0.95, 2.45, -1.9), V(o + 0.95, 3.6, -1.9), 0.012, 4); b.add(new THREE.ConeGeometry(0.2, 0.16, 10, 1, true).translate(o + 0.95, 2.5, -1.9), dbl("#3a3440")); bx(b, col("#6a4a30"), o + 1.7, 0, -3.6, o + 3.0, 0.42, -2.0); bx(b, col("#4a6a9a"), o + 1.72, 0.42, -3.55, o + 2.98, 0.56, -2.05); bx(b, col("#7a4a2c"), o - 3.0, 0, -3.4, o - 1.9, 0.7, -2.5); }
  b.build(g);
}
// ---------------- props that move ----------------
export type Kind = "door" | "chair" | "cannon" | "rail" | "bowltable" | "chest" | "lid" | "barricade" | "gate";
export const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), lights: THREE.Mesh[] = [], wood = col("#8a5232"), dk = col("#5a3420");
  if (kind === "door") { bx(b, wood, 0, 0, -0.04, 1.12, 2.38, 0.04); for (const y of [0.25, 1.35]) bx(b, col("#a0623c"), 0.18, y, 0.04, 0.94, y + 0.8, 0.075); b.add(new THREE.SphereGeometry(0.05, 10, 8).translate(1.0, 1.15, 0.11), col("#d8a840")); if (paint === "hole") b.add(new THREE.CircleGeometry(0.07, 12).translate(0.55, 1.62, 0.12), col("#1c1216")); }
  else if (kind === "chair") { bx(b, wood, -0.24, 0.42, -0.24, 0.24, 0.48, 0.24); for (const x of [-0.21, 0.21]) for (const z of [-0.21, 0.21]) bx(b, dk, x - 0.03, z < 0 ? 0 : 0, z - 0.03, x + 0.03, z < 0 ? 1.05 : 0.42, z + 0.03); for (const y of [0.68, 0.9]) bx(b, wood, -0.2, y, -0.23, 0.2, y + 0.09, -0.19); }
  else if (kind === "cannon") { b.add(new THREE.CylinderGeometry(0.17, 0.26, 2.0, 14).rotateX(Math.PI / 2).translate(0, 1.0, 0.5), col("#c89a48")); b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 14).rotateX(Math.PI / 2).translate(0, 1.0, 1.5), col("#d8aa58")); b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 14).rotateX(Math.PI / 2).translate(0, 1.0, 1.58), col("#241726")); for (const s of [-1, 1]) { b.add(new THREE.TorusGeometry(0.62, 0.06, 8, 24).rotateY(Math.PI / 2).translate(s * 0.55, 0.68, 0.2), dk); for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4; line(b, wood, V(s * 0.55, 0.68 - 0.6 * Math.cos(a), 0.2 - 0.6 * Math.sin(a)), V(s * 0.55, 0.68 + 0.6 * Math.cos(a), 0.2 + 0.6 * Math.sin(a)), 0.03, 6); } bx(b, wood, s * 0.28 - 0.07, 0.5, -1.4, s * 0.28 + 0.07, 0.86, 0.5); } line(b, dk, V(-0.55, 0.68, 0.2), V(0.55, 0.68, 0.2), 0.06, 8); }
  else if (kind === "rail") { const x0 = -2.2, n = 12; for (let k = 0; k <= n; k++) { const x = x0 + 0.36 * k; line(b, col("#e8dcc0"), V(x, 0.1 + 0.2 * k, 0), V(x, 1.0 + 0.2 * k, 0), 0.035, 7); } line(b, dk, V(x0 - 0.1, 0.98, 0), V(x0 + 0.36 * n + 0.1, 1.06 + 0.2 * n, 0), 0.06, 8); bx(b, dk, x0 - 0.2, 0, -0.08, x0 - 0.04, 1.2, 0.08); b.add(new THREE.SphereGeometry(0.12, 12, 10).translate(x0 - 0.12, 1.3, 0), dk); }
  else if (kind === "bowltable") { bx(b, wood, -0.75, 0.74, -0.45, 0.75, 0.82, 0.45); for (const x of [-0.68, 0.68]) for (const z of [-0.38, 0.38]) bx(b, dk, x - 0.04, 0, z - 0.04, x + 0.04, 0.74, z + 0.04); }
  else if (kind === "chest") { bx(b, wood, -0.6, 0, 0.3, 0.6, 0.58, 0.36); bx(b, wood, -0.6, 0, -0.36, 0.6, 0.58, -0.3); bx(b, wood, -0.6, 0, -0.3, -0.54, 0.58, 0.3); bx(b, wood, 0.54, 0, -0.3, 0.6, 0.58, 0.3); for (const x of [-0.42, 0.42]) bx(b, col("#3a3440"), x - 0.05, 0, 0.36, x + 0.05, 0.58, 0.385); }
  else if (kind === "lid") { bx(b, wood, -0.63, 0, 0, 0.63, 0.1, 0.76); for (const x of [-0.42, 0.42]) bx(b, col("#3a3440"), x - 0.05, 0.1, 0, x + 0.05, 0.125, 0.76); }
  else if (kind === "barricade") { bx(b, wood, -1.6, 0.46, -0.3, 1.0, 0.54, 0.3); for (const x of [-1.5, 0.9]) bx(b, dk, x - 0.05, 0, -0.28, x + 0.05, 0.46, 0.28); bx(b, col("#e4dcc8"), -1.35, 0.54, -0.28, 0.35, 0.78, 0.26); bx(b, col("#5a7a9a"), -1.36, 0.6, -0.29, -0.2, 0.7, 0.275); bx(b, col("#9a6a40"), 0.45, 0, -0.25, 1.6, 0.42, 0.3); b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 16).translate(1.32, 0.82, 0), col("#a8703c")); for (const y of [0.6, 1.04]) b.add(new THREE.CylinderGeometry(0.315, 0.315, 0.07, 16).translate(1.32, y, 0), col("#3a3440")); }
  else if (kind === "gate") { for (const y of [0.35, 1.5]) bx(b, col("#2f3a3a"), 0, y, -0.04, 1.6, y + 0.12, 0.04); for (let k = 0; k < 7; k++) line(b, col("#2f3a3a"), V(0.08 + 0.24 * k, 0.1, 0), V(0.08 + 0.24 * k, 2.1, 0), 0.03, 6); }
  b.build(g); return { g, lights };
};
