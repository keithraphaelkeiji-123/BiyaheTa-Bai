// "The Cheese That Took Over the White House": the sets, the cheeses and the wagon (world.ts builds them and poses them per frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad } from "./build";
import { ctex, planksHD } from "./paint";
import { NOINK } from "./ink";
import { ROOM_X, HF, PF, PORCH, HB, HW } from "./story";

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
export type Refs = { nightGlows: THREE.Mesh[]; waterTex: THREE.Texture[]; pins: THREE.Mesh[]; zones: Record<string, THREE.Group>; wins: THREE.MeshLambertMaterial[]; hall: THREE.MeshLambertMaterial | null };
const INK = "#241726";

// ---------------- painted textures ----------------
export const signTex = (key: string, lines: [string, number, string][], bg: string, w = 1024, h = 256, border = "", font = "serif") => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = Math.max(8, h * 0.05); g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
  g.textAlign = "center"; g.textBaseline = "middle";
  for (const [text, y, c] of lines) { const [txt, px] = text.split("|"); let s = +px; g.font = `bold ${s}px ${font}`; const tw = g.measureText(txt).width; if (tw > w * 0.86) { s = Math.floor((s * w * 0.86) / tw); g.font = `bold ${s}px ${font}`; } g.fillStyle = c; g.fillText(txt, w / 2, y * h); }
});
const groundTex = (key: string, base: string, lo: string, hi: string, pebble: string) => ctex("gr" + key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = r() > 0.5 ? lo : hi; g.globalAlpha = 0.18 + 0.2 * r(); g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 110, 14 + r() * 50, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 700; i++) { g.fillStyle = r() > 0.5 ? pebble : hi; const s = 2 + r() * 6; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, s, s * 0.7, r() * 3, 0, 7); g.fill(); }
});
const grassM = (k: string, a: string, lo: string, hi: string, p: string) => lam("gs" + k, () => ({ map: rep(groundTex("gs" + k, a, lo, hi, p)) }));
const roadM = () => lam("dirtM", () => ({ map: rep(groundTex("dirt", "#c9a06a", "#b08a58", "#dcb884", "#96744a")) }));
const plasterM = (k: string, c: string) => lam("pl" + k, () => ({ map: rep(ctex("plT" + k, 512, 512, (g, r) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,244,220,.09)" : "rgba(50,28,24,.07)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 40 + r() * 90, 20 + r() * 50, r() * 3, 0, 7); g.fill(); } })) }));
const plankM = (k: string, c: string, seam = "rgba(50,28,16,.55)") => lam("plk" + k, () => ({ map: rep(ctex("plkT" + k, 512, 512, (g, r) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); for (let x = 0; x < 512; x += 64) { g.fillStyle = r() > 0.5 ? "rgba(255,240,210,.12)" : "rgba(60,36,20,.10)"; g.fillRect(x, 0, 64, 512); g.fillStyle = seam; g.fillRect(x, 0, 4, 512); for (let i = 0; i < 3; i++) { g.fillStyle = "rgba(70,40,24,.25)"; g.fillRect(x + 12 + r() * 40, r() * 500, 3, 60); } } })) }));
const oak = (b: Batch, x: number, z: number, s: number, c = ["#4f8a3e", "#5f9c48"]) => { b.add(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 1.8 * s, 7).translate(x, 0.9 * s, z), col("#6a4a30")); for (const [dx, dy, dz, r] of [[0, 2.9, 0, 1.25], [-0.9, 2.3, 0.2, 0.9], [0.95, 2.35, 0.1, 0.95], [0.3, 3.6, -0.2, 0.85]] as const) b.add(new THREE.SphereGeometry(r * s, 12, 9).translate(x + dx * s, dy * s, z + dz * s), col(c[(dx > 0 ? 1 : 0)])); };
const hillsAt = (b: Batch, list: readonly (readonly [number, number, number, number, string])[]) => { for (const [x, z, r, h, c] of list) b.add(new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, h, r * 0.6).translate(x, -1, z), col(c)); };

// ---------------- the farm at Sandy Creek: a road along x (z -4.4..-0.4), a rail fence, the pasture, a red barn ----------------
export function buildFarm(g: THREE.Group) {
  const b = new Batch();
  bx(b, grassM("f", "#86b44e", "#749f40", "#98c45e", "#638c36"), -140, -0.4, -140, 140, 0, 60, 8);
  b.add(quad(V(-120, 0.04, -0.4), V(120, 0.04, -0.4), V(120, 0.04, -4.4), V(-120, 0.04, -4.4), 40, 0.7), roadM());
  hillsAt(b, [[-46, -74, 44, 13, "#8cb468"], [34, -84, 60, 17, "#9cc078"], [96, -70, 46, 14, "#86ae68"], [-110, -80, 50, 16, "#94b880"]]);
  const w = col("#e8d8b4"), w2 = col("#d4c29c"); for (let k = -13; k <= 13; k++) bx(b, w, k * 2.4 - 0.08, 0, -5.68, k * 2.4 + 0.08, 1.12, -5.52); for (const y of [0.35, 0.78]) bx(b, w2, -31.2, y, -5.5, 31.2, y + 0.13, -5.42);
  // the barn: red boards, white trim painted on, a loft door
  const x0 = -13.6, x1 = -5.6, zf = -15, rh = 4.6, pk = 7.6, red = plankM("barn", "#c0463a", "rgba(80,20,24,.6)"), face = lam("barnF", () => ({ map: ctex("barnFT", 1024, 1024, (q) => { q.fillStyle = "#c0463a"; q.fillRect(0, 0, 1024, 1024); for (let x = 0; x < 1024; x += 48) { q.fillStyle = "rgba(80,20,24,.5)"; q.fillRect(x, 0, 5, 1024); } const Y = (m: number) => 1024 - (m / 7.6) * 1024, X = (m: number) => (m / 8) * 1024; const box = (x: number, y: number, w3: number, h: number, c: string) => { q.fillStyle = INK; q.fillRect(X(x) - 12, Y(y + h) - 12, (w3 / 8) * 1024 + 24, (h / 7.6) * 1024 + 24); q.fillStyle = "#f6ecd8"; q.fillRect(X(x) - 6, Y(y + h) - 6, (w3 / 8) * 1024 + 12, (h / 7.6) * 1024 + 12); q.fillStyle = c; q.fillRect(X(x) + 14, Y(y + h) + 14, (w3 / 8) * 1024 - 28, (h / 7.6) * 1024 - 28); q.strokeStyle = "#f6ecd8"; q.lineWidth = 16; q.beginPath(); q.moveTo(X(x), Y(y)); q.lineTo(X(x + w3), Y(y + h)); q.moveTo(X(x + w3), Y(y)); q.lineTo(X(x), Y(y + h)); q.stroke(); }; box(2.4, 0, 1.6, 2.8, "#9a342c"); box(4.0, 0, 1.6, 2.8, "#9a342c"); box(3.4, 4.1, 1.2, 1.3, "#5a2024"); }) }));
  { const uv = (x: number, y: number) => [(x - x0) / 8, y / 7.6], P: [number, number][] = [[x0, 0], [x1, 0], [x1, rh], [(x0 + x1) / 2, pk], [x0, rh]], geo = new THREE.BufferGeometry(), pos: number[] = [], u: number[] = []; for (let i = 1; i < 4; i++) for (const p of [P[0], P[i], P[i + 1]]) { pos.push(p[0], p[1], zf); u.push(...uv(p[0], p[1])); } geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); geo.computeVertexNormals(); b.add(geo, face); }
  bx(b, red, x0 + 0.02, 0, zf - 11, x1 - 0.02, rh, zf - 0.05, 3); { const rm = dbl("#6c5a6a"), xm = (x0 + x1) / 2, e = 0.5; b.add(quad(V(xm, pk + 0.12, zf + e), V(x1 + 0.6, rh - 0.32, zf + e), V(x1 + 0.6, rh - 0.32, zf - 11.5), V(xm, pk + 0.12, zf - 11.5)), rm); b.add(quad(V(x0 - 0.6, rh - 0.32, zf + e), V(xm, pk + 0.12, zf + e), V(xm, pk + 0.12, zf - 11.5), V(x0 - 0.6, rh - 0.32, zf - 11.5)), rm); }
  b.add(new THREE.CylinderGeometry(1.3, 1.3, 6.2, 18).translate(-16.4, 3.1, -19), plankM("silo", "#c8b08a")); b.add(new THREE.ConeGeometry(1.55, 1.5, 18).translate(-16.4, 6.95, -19), col("#6c5a6a"));
  for (const [x, z, s] of [[6.5, -28, 1.8], [-24, -22, 2], [16, -34, 2.2], [27, -24, 1.7], [-34, -16, 1.8], [40, -30, 2.2], [-2, -44, 2.2]] as const) oak(b, x, z, s);
  for (const [x, z] of [[-6.6, -9.4], [-4.9, -10.2], [-5.7, -8.2]] as const) b.add(new THREE.CylinderGeometry(0.62, 0.62, 1.1, 16).rotateZ(Math.PI / 2).translate(x, 0.62, z), col("#e8c458"));
  b.build(g);
}
// ---------------- the White House, north front ----------------
const FW = 48, FH = 13; // the painted front, metres
const frontT = () => ctex("whf", 2048, 1024, (g) => {
  const kx = 2048 / FW, ky = 1024 / FH, X = (x: number) => (x + FW / 2) * kx, Y = (y: number) => 1024 - y * ky;
  g.fillStyle = "#f4efe6"; g.fillRect(0, 0, 2048, 1024); g.fillStyle = "rgba(120,110,150,.16)"; for (let y = 1; y < 8; y++) g.fillRect(0, Y(y * 0.62), 2048, 2);
  g.fillStyle = "#cfc8c4"; g.fillRect(0, Y(0.9), 2048, 0.9 * ky); for (const [y, h] of [[0.9, 0.14], [5.4, 0.16], [10.3, 0.5]] as const) { g.fillStyle = "#a8a0b0"; g.fillRect(0, Y(y) , 2048, 5); g.fillStyle = "#fffcf4"; g.fillRect(0, Y(y + h), 2048, h * ky); }
  g.fillStyle = "#e6dfd8"; g.fillRect(0, 0, 2048, (FH - 11.2) * ky); g.fillStyle = "#b0a8b8"; g.fillRect(0, (FH - 11.2) * ky, 2048, 6); for (let x = 6; x < 2048; x += 17) { g.fillStyle = "#c2bac4"; g.fillRect(x, 26, 7, (FH - 11.2) * ky - 46); }
  for (const x of [-21, -17, -13, -9, -5, 5, 9, 13, 17, 21]) for (const [y, h] of [[1.7, 2.9], [6.5, 2.4]] as const) { const w = 1.5; g.fillStyle = "#4c4460"; g.fillRect(X(x - w / 2) - 5, Y(y + h) - 5, w * kx + 10, h * ky + 10); g.fillStyle = "#fffcf4"; g.fillRect(X(x - w / 2), Y(y + h), w * kx, h * ky); g.fillStyle = "#5a7298"; g.fillRect(X(x - w / 2 + 0.13), Y(y + h - 0.13), (w - 0.26) * kx, (h - 0.26) * ky); g.fillStyle = "#86a0c0"; g.beginPath(); g.moveTo(X(x - w / 2 + 0.13), Y(y + 0.6)); g.lineTo(X(x + 0.3), Y(y + h - 0.13)); g.lineTo(X(x - w / 2 + 0.13), Y(y + h - 0.13)); g.fill(); g.fillStyle = "#fffcf4"; g.fillRect(X(x) - 3, Y(y + h), 6, h * ky); for (const k of [0.33, 0.66]) g.fillRect(X(x - w / 2), Y(y + h * k) - 3, w * kx, 6);
    g.fillStyle = "#4c4460"; if (y < 3) { g.beginPath(); g.moveTo(X(x - 1.0), Y(y + h + 0.24)); g.lineTo(X(x), Y(y + h + 0.72)); g.lineTo(X(x + 1.0), Y(y + h + 0.24)); g.fill(); g.fillStyle = "#fffcf4"; g.beginPath(); g.moveTo(X(x - 0.78), Y(y + h + 0.29)); g.lineTo(X(x), Y(y + h + 0.62)); g.lineTo(X(x + 0.78), Y(y + h + 0.29)); g.fill(); } }
});
const leafT = () => ctex("whleaf", 300, 800, (g) => { g.fillStyle = INK; g.fillRect(0, 0, 300, 800); g.fillStyle = "#8a4a2c"; g.fillRect(10, 8, 280, 784); for (const [y, h] of [[40, 210], [285, 190], [510, 240]]) { g.fillStyle = "rgba(40,16,16,.5)"; g.fillRect(50, y, 200, h); g.fillStyle = "#a45c36"; g.fillRect(62, y + 12, 176, h - 24); } g.fillStyle = "#f0c040"; g.beginPath(); g.arc(256, 430, 17, 0, 7); g.fill(); });
/** a pair of door leaves hinged at x +-hw; zones a (left) and c (right) */
const doors = (g: THREE.Group, refs: Refs, a: string, c: string, hw: number, y: number, h: number, z: number) => { for (const [k, s] of [[a, -1], [c, 1]] as const) { const d = new THREE.Group(); d.position.set(s * hw, y, z); g.add(d); refs.zones[k] = d; const m = lam("whdoor", () => ({ map: leafT(), side: THREE.DoubleSide })), f = plane(d, hw * 1.01, h, m, -s * hw * 0.5, h / 2, 0); f.scale.x = s > 0 ? -1 : 1; f.castShadow = false; } };
export function buildHouse(g: THREE.Group, refs: Refs) {
  const b = new Batch(), wh = col("#f8f4ec"), wh2 = col("#e4ddd8"), fm = lam("whfM", () => ({ map: frontT() }));
  bx(b, grassM("w", "#7fb24c", "#6d9c3e", "#92c25c", "#5e8a34"), -140, -0.4, -120, 140, 0, 80, 8);
  b.add(quad(V(-60, 0.04, 1.6), V(60, 0.04, 1.6), V(60, 0.04, -5.4), V(-60, 0.04, -5.4), 20, 1.2), roadM()); b.add(quad(V(-2.6, 0.045, 60), V(2.6, 0.045, 60), V(2.6, 0.045, 1.2), V(-2.6, 0.045, 1.2), 0.9, 10), roadM());
  const Q = (x0: number, y0: number, x1: number, y1: number) => b.add(quad(V(x0, y0, HF), V(x1, y0, HF), V(x1, y1, HF), V(x0, y1, HF), (x1 + FW / 2) / FW, y1 / FH, (x0 + FW / 2) / FW, y0 / FH), fm);
  Q(-FW / 2, 0, -1.2, FH); Q(1.2, 0, FW / 2, FH); Q(-1.2, 4.3, 1.2, FH); b.add(quad(V(-1.5, 4.34, HF - 0.04), V(1.5, 4.34, HF - 0.04), V(1.5, 12.8, HF - 0.04), V(-1.5, 12.8, HF - 0.04)), wh);
  bx(b, wh, -FW / 2, 0, HF - 14, FW / 2, FH, HF - 3.8); for (const s of [-1, 1]) bx(b, wh, s * FW / 2 - 0.1, 0, HF - 14, s * FW / 2 + 0.1, FH, HF - 0.02);
  // doorcase, a fanlight, the lit hall inside
  for (const s of [-1, 1]) bx(b, wh, s * 1.36 - 0.16, PORCH, HF, s * 1.36 + 0.16, 4.5, HF + 0.2); bx(b, wh, -1.7, 4.3, HF, 1.7, 4.62, HF + 0.3);
  { const w = lam("whin", () => ({ color: "#f0c878", emissive: "#7a5424" })), fl = lam("whfl", () => ({ color: "#b03a3a", emissive: "#4a1416" })), z1 = HF - 3.6, X = 1.7, y0 = PORCH, y1 = 4.6; b.add(quad(V(-X, y0, HF), V(X, y0, HF), V(X, y0, z1), V(-X, y0, z1)), fl); b.add(quad(V(-X, y0, z1), V(X, y0, z1), V(X, y1, z1), V(-X, y1, z1)), w); b.add(quad(V(-X, y0, HF), V(-X, y0, z1), V(-X, y1, z1), V(-X, y1, HF)), w); b.add(quad(V(X, y0, z1), V(X, y0, HF), V(X, y1, HF), V(X, y1, z1)), w); b.add(quad(V(-X, y1, z1), V(X, y1, z1), V(X, y1, HF), V(-X, y1, HF)), w); }
  for (const s of [-1, 1]) bx(b, col(INK), s * 1.2 - 0.025, PORCH, HF - 0.02, s * 1.2 + 0.025, 4.3, HF + 0.212);
  doors(g, refs, "odL", "odR", 1.2, PORCH, 3.4, HF - 0.06);
  // the porch: floor, steps, columns, entablature, pediment
  bx(b, lam("whstone", () => ({ map: rep(groundTex("wst", "#e2dad2", "#d4ccc8", "#eee8e0", "#c8c0c0")) })), -8, 0, HF, 8, PORCH, PF, 4); for (let k = 0; k < 3; k++) { const y1 = 0.225 * (3 - k), z1 = PF + 0.42 * (k + 1); bx(b, k % 2 ? wh2 : wh, -5 - 0.04 * k, 0, PF, 5 + 0.04 * k, y1, z1); bx(b, col(INK), -5 - 0.04 * k, y1 - 0.035, z1 - 0.02, 5 + 0.04 * k, y1 + 0.004, z1 + 0.012); }
  for (const x of [-6.9, -2.9, 2.9, 6.9]) for (const z of [PF - 0.75, HF + 1.0]) { b.add(new THREE.CylinderGeometry(0.42, 0.5, 8.0, 20).translate(x, PORCH + 4.35, z), wh); bx(b, wh2, x - 0.62, PORCH, z - 0.62, x + 0.62, PORCH + 0.3, z + 0.62); bx(b, wh2, x - 0.64, PORCH + 8.3, z - 0.6, x + 0.64, PORCH + 8.72, z + 0.6); }
  bx(b, wh, -7.8, 9.62, HF, 7.8, 10.9, PF); bx(b, wh2, -8.15, 10.9, HF, 8.15, 11.2, PF + 0.35);
  { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([-8.1, 11.2, PF + 0.1, 8.1, 11.2, PF + 0.1, 0, 13.8, PF + 0.1], 3)); geo.computeVertexNormals(); b.add(geo, wh); const r = dbl("#d4ccd0"); b.add(quad(V(0, 14.0, PF + 0.4), V(8.6, 11.2, PF + 0.4), V(8.6, 11.2, HF - 1), V(0, 14.0, HF - 1)), r); b.add(quad(V(-8.6, 11.2, PF + 0.4), V(0, 14.0, PF + 0.4), V(0, 14.0, HF - 1), V(-8.6, 11.2, HF - 1)), r); }
  for (const s of [-1, 1]) { const x = s * 1.95; bx(b, col("#2c2834"), x - 0.05, 3.1, HF, x + 0.05, 3.2, HF + 0.5); bx(b, col("#f4e0a0"), x - 0.13, 2.75, HF + 0.36, x + 0.13, 3.1, HF + 0.62); }
  for (const [x, z, s] of [[-19, -8, 1.9], [20, -7, 2.1], [-30, -12, 2.4], [31, -10, 2.3], [-15, 9, 1.7], [17, 12, 1.9], [-34, 8, 2.2], [36, 14, 2.2], [-24, 26, 2.2], [25, 30, 2.4]] as const) oak(b, x, z, s);
  for (const x of [-11.5, 11.5]) for (let k = 0; k < 4; k++) b.add(new THREE.SphereGeometry(0.75, 12, 8).scale(1, 0.85, 0.85).translate(x + (k - 1.5) * 1.25, 0.5, -12.6), col(k % 2 ? "#4a8a3e" : "#5a9a48"));
  // the city side of the lawn: an iron fence and the houses across the way (seen when the crowd comes in)
  for (let x = -26; x <= 26; x += 1.3) if (Math.abs(x) > 3) bx(b, col("#3a3448"), x - 0.045, 0, 33, x + 0.045, 1.9, 33.09); for (const s of [-1, 1]) { bx(b, col("#3a3448"), s > 0 ? 3 : -26, 1.55, 32.98, s > 0 ? 26 : -3, 1.66, 33.1); bx(b, wh2, s * 3 - 0.45, 0, 32.6, s * 3 + 0.45, 2.8, 33.5); b.add(new THREE.SphereGeometry(0.4, 14, 10).translate(s * 3, 3.1, 33.05), wh); }
  for (const [x, w, h, c] of [[-28, 11, 9, "#c8785c"], [-16, 10, 8, "#e0b880"], [-5, 9.4, 9.5, "#b8685a"], [6, 10, 8.4, "#d8a888"], [17, 10, 9, "#c8966a"], [28.6, 11, 8, "#b87868"]] as const) { const m = plane(g, w, h, lam("hs" + x, () => ({ map: ctex("hsT" + x, 512, 512, (q) => { q.fillStyle = c; q.fillRect(0, 0, 512, 512); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { q.fillStyle = "#f6ead2"; q.fillRect(34 + i * 122, 50 + j * 160, 78, 106); q.fillStyle = "#4e5a80"; q.fillRect(43 + i * 122, 59 + j * 160, 60, 88); } }) })), x, h / 2, 44, Math.PI); m.castShadow = false; b.add(quad(V(x + w / 2 + 0.3, h, 43.9), V(x - w / 2 - 0.3, h, 43.9), V(x - w / 2 + 1.4, h + 2.6, 47), V(x + w / 2 - 1.4, h + 2.6, 47)), dbl("#6a5264")); }
  b.build(g);
  { const c = new THREE.Group(); g.add(c); refs.zones.outcarpet = c; }
}
// ---------------- rooms ----------------
/** the summer view through a hall window: sky, lawn, glazing bars, all on one plane */
const winT = (cols: number, rows: number, night = false) => ctex(`win${cols}${rows}${night}`, 300, 600, (q) => { const gr = q.createLinearGradient(0, 0, 0, 600); gr.addColorStop(0, night ? "#1c2850" : "#a8d8f4"); gr.addColorStop(0.62, night ? "#3a4c80" : "#e8f6fa"); q.fillStyle = gr; q.fillRect(0, 0, 300, 600); q.fillStyle = night ? "#22345a" : "#7ab45a"; q.fillRect(0, 430, 300, 170); q.fillStyle = night ? "#1c2c4c" : "#5a9a48"; for (const [x, r] of [[40, 70], [130, 50], [240, 84]]) { q.beginPath(); q.arc(x, 410, r, 0, 7); q.fill(); } q.fillStyle = "#fffaf0"; for (let i = 1; i < cols; i++) q.fillRect((300 * i) / cols - 5, 0, 10, 600); for (let i = 1; i < rows; i++) q.fillRect(0, (600 * i) / rows - 5, 300, 10); });
const winM = (refs: Refs, k: string, cols: number, rows: number, night = false) => { const m = lam("winM" + k, () => ({ color: "#000000", emissive: "#ffffff", emissiveMap: winT(cols, rows, night), emissiveIntensity: 1.0 })) as THREE.MeshLambertMaterial; if (!night && !refs.wins.includes(m)) refs.wins.push(m); return m; };
const over = (g: THREE.Object3D, k: number, c: string, x: number, w: number, z: number, y = 3.4) => plane(g, w, 4, lam("ov" + k, () => ({ color: c })), x, y + 2, z);
const curtain = (refs: Refs, g: THREE.Group, key: string, x: number, c1: string, c2: string) => { const d = new THREE.Group(), b = new Batch(); g.add(d); refs.zones[key] = d; NO_BOTTOM.add(b); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.1, 0.13, 3.5, 9).translate(x + s * (0.78 + 0.17 * k), 2.15, HB + 0.42), col(k % 2 ? c1 : c2)); bx(b, col(c2), x - 1.5, 3.72, HB + 0.3, x + 1.5, 4.05, HB + 0.62); bx(b, col("#e8b83c"), x - 1.5, 3.64, HB + 0.32, x + 1.5, 3.73, HB + 0.64); b.build(d); };
const buildHall = (g: THREE.Group, refs: Refs) => {
  const o = ROOM_X[0], h = new THREE.Group(); h.position.x = o; g.add(h); const b = new Batch(); NO_BOTTOM.add(b);
  const wall = lam("hallwall", () => ({ color: "#e8c470", map: rep(ctex("hallwT", 512, 512, (q, r) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, 512, 512); for (let i = 0; i < 20; i++) { q.fillStyle = r() > 0.5 ? "rgba(255,255,255,.4)" : "rgba(120,80,60,.06)"; q.beginPath(); q.ellipse(r() * 512, r() * 512, 40 + r() * 90, 20 + r() * 50, r() * 3, 0, 7); q.fill(); } })) })) as THREE.MeshLambertMaterial; refs.hall = wall; const wh = col("#fbf4e6"), H = 4.9;
  bx(b, lam("marble", () => ({ map: rep(ctex("marbT", 512, 512, (q) => { q.fillStyle = "#f0e6d6"; q.fillRect(0, 0, 512, 512); q.fillStyle = "#b8a49c"; q.fillRect(0, 0, 256, 256); q.fillRect(256, 256, 256, 256); })) })), -HW, -0.3, HB, HW, 0, 9, 1.6);
  // the back wall with the front door (x +-1.2, h 3.4) and a window either side
  bx(b, wall, -HW, 0, HB - 0.3, -1.2, H, HB - 0.03, 2.4); bx(b, wall, 1.2, 0, HB - 0.3, HW, H, HB - 0.03, 2.4); bx(b, wall, -1.2, 3.4, HB - 0.3, 1.2, H, HB - 0.03, 2.4); for (const [x0, y0, x1] of [[-HW, 0, -1.2], [1.2, 0, HW], [-1.2, 3.4, 1.2]] as const) b.add(quad(V(x0, y0, HB), V(x1, y0, HB), V(x1, H, HB), V(x0, H, HB), x1 / 2.4, H / 2.4, x0 / 2.4, y0 / 2.4), wall); for (const s of [-1, 1]) { bx(b, wall, s > 0 ? HW : -HW - 0.2, 0, HB, s > 0 ? HW + 0.2 : -HW, H, 9, 2.4); bx(b, wh, s * 1.36 - 0.17, 0, HB, s * 1.36 + 0.17, 3.56, HB + 0.16); }
  bx(b, wh, -1.75, 3.4, HB, 1.75, 3.72, HB + 0.24); bx(b, wh, -HW, H, HB - 0.3, HW, H + 0.22, HB + 0.2); for (const s of [-1, 1]) { const a = s > 0 ? 1.53 : -HW, c = s > 0 ? HW : -1.53; bx(b, wh, a, 0, HB, c, 0.86, HB + 0.08); bx(b, col("#d8c8ae"), a, 0.86, HB, c, 0.96, HB + 0.14); }
  for (const s of [-1, 1]) { bx(b, wh, s * 3.5 - 0.78, 0.98, HB, s * 3.5 + 0.78, 3.74, HB + 0.12); plane(h, 1.34, 2.5, winM(refs, "h", 3, 5), s * 3.5, 2.32, HB + 0.24); }
  // the open air beyond the door
  plane(h, 4.4, 4.2, winM(refs, "o", 1, 1), 0, 1.9, HB - 1.6);
  for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.27, 0.3, 4.3, 20).translate(s * 4.6, 2.35, -2.6), wh); bx(b, wh, s * 4.6 - 0.4, 0, -3.0, s * 4.6 + 0.4, 0.22, -2.2); bx(b, col("#e0b040"), s * 4.6 - 0.36, 4.42, -2.96, s * 4.6 + 0.36, 4.66, -2.24); bx(b, wh, s * 4.6 - 0.42, 4.66, -3.02, s * 4.6 + 0.42, H + 0.2, -2.18); }
  // a gilt mirror-topped table by each side wall, portraits
  for (const [k, s] of [[0, -1], [1, 1]] as const) plane(h, 1.0, 1.3, lam("por" + k, () => ({ map: ctex("porT" + k, 256, 332, (q) => { q.fillStyle = INK; q.fillRect(0, 0, 256, 332); q.fillStyle = "#e0b040"; q.fillRect(8, 8, 240, 316); q.fillStyle = k ? "#5a7a6a" : "#6a5a80"; q.fillRect(34, 34, 188, 264); q.fillStyle = k ? "#33405e" : "#7a2e34"; q.beginPath(); q.ellipse(128, 290, 78, 74, 0, Math.PI, 0); q.fill(); q.fillStyle = "#f0cda6"; q.beginPath(); q.ellipse(128, 158, 46, 54, 0, 0, 7); q.fill(); q.fillStyle = "#efeae2"; q.beginPath(); q.ellipse(128, 116, 54, 34, 0, 0, 7); q.fill(); q.fillStyle = INK; q.fillRect(108, 154, 8, 9); q.fillRect(140, 154, 8, 9); q.fillRect(114, 184, 28, 5); q.fillStyle = "#fff"; q.fillRect(112, 214, 32, 22); }) })), s * 5.75, 2.35, HB + 0.16);
  { const c = "#c8963a"; b.add(new THREE.TorusGeometry(0.62, 0.045, 8, 28).rotateX(Math.PI / 2).translate(0, 4.0, -3.9), col(c)); line(b, col(c), V(0, 4.0, -3.9), V(0, 5.6, -3.9), 0.03, 6); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.2, x = 0.62 * Math.cos(a), z = -3.9 + 0.62 * Math.sin(a); b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 7).translate(x, 4.14, z), wh); refs.nightGlows.push(glow(h, x, 4.3, z, 0.055, [7, 4.6, 2])); line(b, col(c), V(x, 4.0, z), V(0, 4.7, -3.9), 0.014, 4); } }
  b.build(h);
  const b2 = new Batch();
  over(h, 0, "#c8a878", 0, HW * 2, HB - 0.02, H + 0.2);
  for (const s of [-1, 1]) bx(b2, col(INK), s * 1.2 - 0.022, 0.02, HB + 0.02, s * 1.2 + 0.022, 3.4, HB + 0.17); b2.build(h);
  doors(h, refs, "hdL", "hdR", 1.2, 0.02, 3.38, HB + 0.02); refs.zones.hdL.scale.z = refs.zones.hdR.scale.z = 1;
  curtain(refs, h, "curL", -3.5, "#c23c3c", "#a42e34"); curtain(refs, h, "curR", 3.5, "#c23c3c", "#a42e34");
  { const c = new THREE.Group(); h.add(c); refs.zones.carpet = c; plane(c, 6.4, 12, lam("rugM", () => ({ map: ctex("rugT", 640, 1200, (q) => { q.fillStyle = "#e0b040"; q.fillRect(0, 0, 640, 1200); q.fillStyle = "#8a2430"; q.fillRect(16, 16, 608, 1168); q.fillStyle = "#e0b040"; q.fillRect(60, 60, 520, 1080); q.fillStyle = "#b83440"; q.fillRect(68, 68, 504, 1064); for (let y = 0; y < 9; y++) for (let x = 0; x < 4; x++) { const X = 131 + x * 126, Y = 138 + y * 116; q.fillStyle = "#e8b850"; q.beginPath(); q.moveTo(X, Y - 26); q.lineTo(X + 20, Y); q.lineTo(X, Y + 26); q.lineTo(X - 20, Y); q.fill(); q.fillStyle = "#8a2430"; q.beginPath(); q.arc(X, Y, 8, 0, 7); q.fill(); } }) })), 0, 0.04, 1.6, 0, -Math.PI / 2); }
};
const shell = (b: Batch, o: number, wall: THREE.Material, trim: string, gap = 0) => { bx(b, lam("floorM", () => ({ map: rep(planksHD()) })), o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, 3); if (gap) { bx(b, wall, o - 4.6, 0, -4.2, o - gap, 3.4, -4, 2); bx(b, wall, o + gap, 0, -4.2, o + 4.6, 3.4, -4, 2); bx(b, wall, o - gap, 2.4, -4.2, o + gap, 3.4, -4, 2); } else bx(b, wall, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4, 2); bx(b, wall, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4, 2); bx(b, wall, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4, 2); if (trim) { bx(b, col(trim), o - 4.6, 0, -4, o + 4.6, 0.9, -3.94); bx(b, col("#5a3c28"), o - 4.6, 0.9, -4, o + 4.6, 0.99, -3.9); } };
const wheel0 = (b: Batch, x: number, y: number, z: number, r: number, h: number, c = "#eab848") => b.add(new THREE.CylinderGeometry(r, r, h, 20).translate(x, y + h / 2, z), col(c));
const churn = (b: Batch, x: number, z: number, s = 1) => { const m = col("#b8c0cc"); b.add(new THREE.CylinderGeometry(0.2 * s, 0.24 * s, 0.62 * s, 16).translate(x, 0.31 * s, z), m); b.add(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 0.14 * s, 16).translate(x, 0.69 * s, z), m); b.add(new THREE.CylinderGeometry(0.15 * s, 0.12 * s, 0.12 * s, 16).translate(x, 0.82 * s, z), col("#98a2b0")); };
const barrelAt = (b: Batch, x: number, z: number, s = 1, c = "#a8683a") => { b.add(new THREE.CylinderGeometry(0.34 * s, 0.34 * s, 0.9 * s, 16).translate(x, 0.45 * s, z), col(c)); for (const y of [0.18, 0.68]) b.add(new THREE.CylinderGeometry(0.365 * s, 0.365 * s, 0.09 * s, 16).translate(x, y * s, z), col("#5a5868")); };
export function buildRooms(g: THREE.Group, refs: Refs) {
  buildHall(g, refs);
  const b = new Batch(); NO_BOTTOM.add(b);
  { const o = ROOM_X[1], w = plankM("dairy", "#c49a68"); shell(b, o, w, ""); over(g, 1, "#a87e50", o, 9.2, -4.02); // the dairy: shelves of ordinary cheeses, churns, a window
    for (const s of [-1, 1]) { for (const y of [1.0, 1.85, 2.7]) { bx(b, col("#8a5a34"), o + s * 2.9 - 1.15, y, -4, o + s * 2.9 + 1.15, y + 0.07, -3.4); for (let k = 0; k < 4; k++) if (hash(k + y * 9, s + 3) > 0.14) wheel0(b, o + s * 2.9 - 0.81 + k * 0.54, y + 0.07, -3.7, 0.2 + 0.03 * hash(k, y), 0.2 + 0.16 * hash(k, y + 1), ["#eab848", "#e0a03c", "#f0cc68"][k % 3]); } } bx(b, col("#f0e4c8"), o - 0.72, 1.4, -4, o + 0.72, 3.1, -3.9); plane(g, 1.26, 1.52, winM(refs, "d", 2, 3), o, 2.25, -3.86); churn(b, o - 3.4, -2.6, 1.1); churn(b, o - 2.85, -2.9); churn(b, o + 3.3, -2.5, 1.15); churn(b, o + 3.8, -1.9); for (const s of [-1, 1]) bx(b, col("#8a5a34"), o + s * 4.3 - 0.14, 0, -3.98, o + s * 4.3 + 0.14, 3.4, -3.7); }
  { const o = ROOM_X[2], w = plasterM("st", "#6c6a90"); shell(b, o, w, "", 0.62); over(g, 2, "#4a4870", o, 9.2, -4.02); // the storeroom
    for (const s of [-1, 1]) { bx(b, col("#8a5a3c"), o + s * 0.72 - 0.1, 0, -4, o + s * 0.72 + 0.1, 2.5, -3.9); for (const y of [1.15, 2.05]) { bx(b, col("#6e4a34"), o + s * 2.6 - 1.3, y, -4, o + s * 2.6 + 1.3, y + 0.07, -3.45); for (let k = 0; k < 6; k++) { const x = o + s * 2.6 - 1.05 + k * 0.42; if (hash(k, y + s) > 0.45) b.add(new THREE.CylinderGeometry(0.1, 0.13, 0.32, 12).translate(x, y + 0.23, -3.7), col(["#8a5a5a", "#5a7a8a", "#a88a5a"][k % 3])); else bx(b, col(["#7a5a7a", "#a87a4a"][k % 2]), x - 0.14, y + 0.07, -3.9, x + 0.14, y + 0.34, -3.55); } } } bx(b, col("#8a5a3c"), o - 0.82, 2.4, -4, o + 0.82, 2.56, -3.88); barrelAt(b, o - 2.4, -2.8, 1.05); barrelAt(b, o - 3.2, -2.5, 1.05, "#8a5a40"); barrelAt(b, o + 2.5, -2.9, 1.1); bx(b, col("#a87a4a"), o + 3.0, 0, -2.7, o + 3.9, 0.7, -1.9);
    plane(g, 3.4, 3.4, lam("stbeyond", () => ({ color: "#000000", emissive: "#ffd48a", emissiveIntensity: 1.0 })), o, 1.5, -5.6); const d = new THREE.Group(); d.position.set(o + 0.62, 0, -3.98); g.add(d); refs.zones.store = d; const f = plane(d, 1.26, 2.42, lam("stdoor", () => ({ side: THREE.DoubleSide, map: ctex("stdT", 256, 500, (q) => { q.fillStyle = INK; q.fillRect(0, 0, 256, 500); q.fillStyle = "#9a6a48"; q.fillRect(8, 6, 240, 488); q.fillStyle = "rgba(50,24,24,.5)"; for (let k = 1; k < 5; k++) q.fillRect(k * 51, 6, 5, 488); for (const y of [70, 400]) { q.fillStyle = "#6e4632"; q.fillRect(8, y, 240, 42); } }) })), -0.63, 1.21, 0); f.castShadow = false; }
  { const o = ROOM_X[3]; shell(b, o, plasterM("of", "#5a8a86"), "#38605e"); over(g, 3, "#41706c", o, 9.2, -4.02); // the office, half packed
    for (const s of [-1, 1]) { bx(b, col("#fbf4e6"), o + s * 2.3 - 0.75, 1.1, -4, o + s * 2.3 + 0.75, 3.2, -3.9); plane(g, 1.3, 1.9, winM(refs, "h", 3, 5), o + s * 2.3, 2.15, -3.86); } plane(g, 1.0, 1.25, lam("tally", () => ({ map: ctex("tallyT", 400, 500, (q) => { q.fillStyle = INK; q.fillRect(0, 0, 400, 500); q.fillStyle = "#fff6dc"; q.fillRect(12, 12, 376, 476); q.fillStyle = "#b83440"; q.fillRect(12, 12, 376, 104); q.fillStyle = "#fff6dc"; q.textAlign = "center"; q.textBaseline = "middle"; q.font = "bold 74px serif"; q.fillText("1837", 200, 66); q.fillStyle = INK; q.font = "bold 190px serif"; q.fillText("10", 200, 250); q.font = "bold 54px serif"; q.fillText("DAYS LEFT", 200, 408, 330); }) })), o, 2.3, -3.86); bx(b, col("#8a4a2c"), o - 1.3, 0.84, -1.85, o + 1.3, 0.94, -1.05); bx(b, col("#6e3824"), o - 1.2, 0, -1.75, o + 1.2, 0.84, -1.65); }
  b.build(g);
}
// ---------------- things that move ----------------
export type Kind = "cheese" | "cheese2" | "cheese3" | "stand" | "wagon" | "wheel" | "press" | "ram" | "plank" | "fulcrum" | "drape";
export const CR = 0.86, CH = 0.8;
const rind = () => lam("rindM", () => ({ map: rep(ctex("rindT", 1024, 512, (g, r) => { g.fillStyle = "#ecb440"; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < 46; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,226,140,.34)" : "rgba(180,110,30,.18)"; g.beginPath(); g.ellipse(r() * 1024, r() * 512, 20 + 60 * r(), 8 + 22 * r(), r() * 3, 0, 7); g.fill(); } for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(150,86,24,.4)"; g.beginPath(); g.ellipse(r() * 1024, r() * 512, 3 + 5 * r(), 2 + 4 * r(), 0, 0, 7); g.fill(); } })) }));
const topM = () => lam("ctopM", () => ({ map: ctex("ctopT", 1024, 1024, (g, r) => { g.fillStyle = "#f6cc5c"; g.fillRect(0, 0, 1024, 1024); g.strokeStyle = "rgba(190,120,36,.4)"; g.lineWidth = 9; g.beginPath(); g.arc(512, 512, 440, 0, 7); g.stroke(); for (let i = 0; i < 40; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,240,170,.4)" : "rgba(200,130,40,.18)"; g.beginPath(); g.ellipse(120 + r() * 784, 120 + r() * 784, 20 + 60 * r(), 10 + 26 * r(), r() * 3, 0, 7); g.fill(); } }) }));
const cutM = () => lam("cutM", () => ({ side: THREE.DoubleSide, map: ctex("cutT", 512, 512, (g, r) => { g.fillStyle = "#ffe08a"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.4 ? "rgba(226,160,56,.5)" : "rgba(255,246,200,.7)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 5 + 16 * r(), 3 + 9 * r(), r() * 3, 0, 7); g.fill(); } g.fillStyle = "#e0a034"; g.fillRect(488, 0, 24, 512); }) }));
/** the patriotic belt that went round it */
const beltM = () => lam("beltM", () => ({ map: ctex("beltT", 4096, 256, (g) => { g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 4096, 256); g.fillStyle = "#c8323a"; g.fillRect(0, 0, 4096, 40); g.fillRect(0, 216, 4096, 40); g.textAlign = "center"; g.textBaseline = "middle"; for (let k = 0; k < 4; k++) { const x = 512 + 1024 * k; g.fillStyle = "#2c4a88"; g.font = "bold 92px serif"; g.fillText("THE UNION, IT MUST", x, 88, 900); g.fillText("BE PRESERVED", x, 170, 800); g.fillStyle = "#c8323a"; g.font = "bold 120px serif"; g.fillText("\u2605", x - 512, 132); } g.fillStyle = "#c8323a"; g.fillText("\u2605", 4096, 132); }) }));
const wheelOf = (g: THREE.Group, th: number) => {
  const b = new Batch(), full = th > 6.2, a0 = (Math.PI * 2 - th) / 2; // the gap faces the camera side (+z)
  b.add(new THREE.CylinderGeometry(CR, CR, CH - 0.12, 48, 1, true, a0, th).translate(0, CH / 2, 0), rind());
  for (const [y0, y1, r0, r1] of [[CH - 0.06, CH, CR, CR - 0.06], [0, 0.06, CR - 0.06, CR]] as const) b.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 48, 1, true, a0, th).translate(0, (y0 + y1) / 2, 0), rind());
  b.add(new THREE.CircleGeometry(CR - 0.055, 48, a0 - Math.PI / 2, th).rotateX(-Math.PI / 2).translate(0, CH, 0), topM());
  if (!full) for (const a of [a0, a0 + th]) { const x = CR * Math.sin(a), z = CR * Math.cos(a); b.add(quad(V(0, 0, 0), V(x, 0, z), V(x, CH, z), V(0, CH, 0)), cutM()); }
  b.add(new THREE.CylinderGeometry(CR + 0.035, CR + 0.035, 0.34, 48, 1, true, full ? 0 : a0 + 0.02, full ? Math.PI * 2 : th - 0.04).translate(0, CH / 2, 0), beltM());
  b.build(g);
};
export const vehicle = (kind: Kind, color: string) => {
  const g = new THREE.Group(), b = new Batch(), wd = col("#a8703c"), wd2 = col("#7e4e2a");
  if (kind === "cheese") { // color "plain" = no belt, a tag instead (Van Buren's)
    if (color === "plain") { b.add(new THREE.CylinderGeometry(CR, CR, CH - 0.12, 48, 1, true).translate(0, CH / 2, 0), rind()); for (const [y0, y1, r0, r1] of [[CH - 0.06, CH, CR, CR - 0.06], [0, 0.06, CR - 0.06, CR]] as const) b.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 48, 1, true).translate(0, (y0 + y1) / 2, 0), rind()); b.add(new THREE.CircleGeometry(CR - 0.055, 48).rotateX(-Math.PI / 2).translate(0, CH, 0), topM()); } else wheelOf(g, Math.PI * 2);
  } else if (kind === "cheese2") wheelOf(g, 4.5);
  else if (kind === "cheese3") wheelOf(g, 2.3);
  else if (kind === "stand") { b.add(new THREE.CylinderGeometry(1.0, 1.0, 0.09, 40).translate(0, 0.375, 0), wd); b.add(new THREE.CylinderGeometry(0.88, 0.94, 0.33, 40, 1, true).translate(0, 0.165, 0), wd2); }
  else if (kind === "wagon") { bx(b, wd, -1.7, 0.86, -0.92, 1.7, 1.02, 0.92); bx(b, col("#2f5a9a"), -1.76, 0.8, 0.92, 1.76, 1.16, 1.0); bx(b, col("#2f5a9a"), -1.76, 0.8, -1.0, 1.76, 1.16, -0.92); for (const s of [-1, 1]) bx(b, col("#c8323a"), s * 1.73 - 0.05, 0.8, -0.92, s * 1.73 + 0.05, 1.16, 0.92); for (const x of [-1.1, 1.1]) line(b, wd2, V(x, 0.56, -1.1), V(x, 0.56, 1.1), 0.06, 7); bx(b, wd2, -1.5, 0.6, -0.3, 1.5, 0.8, 0.3); line(b, wd2, V(-1.7, 0.75, 0), V(-3.6, 0.85, 0), 0.055, 7); }
  else if (kind === "wheel") { b.add(new THREE.TorusGeometry(0.5, 0.055, 8, 26), col("#c8323a")); for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4; line(b, col("#f0c040"), V(0.5 * Math.cos(a), 0.5 * Math.sin(a), 0), V(-0.5 * Math.cos(a), -0.5 * Math.sin(a), 0), 0.03, 6); } b.add(new THREE.SphereGeometry(0.1, 12, 8), col("#c8323a")); }
  else if (kind === "press") { for (const s of [-1, 1]) bx(b, wd, s * 1.35 - 0.14, 0, -0.18, s * 1.35 + 0.14, 3.0, 0.18); bx(b, wd2, -1.7, 2.75, -0.24, 1.7, 3.1, 0.24); bx(b, wd, -1.3, 0, -1.05, 1.3, 0.42, 1.05); }
  else if (kind === "ram") { b.add(new THREE.CylinderGeometry(0.94, 0.94, 0.16, 40).translate(0, 0.08, 0), wd); b.add(new THREE.CylinderGeometry(0.11, 0.11, 1.9, 14).translate(0, 1.1, 0), col("#8a90a4")); }
  else if (kind === "plank") { bx(b, wd, -4.4, -0.07, -0.72, 4.4, 0.07, 0.72); for (const x of [-4.2, 4.2]) bx(b, wd2, x - 0.1, -0.13, -0.74, x + 0.1, -0.07, 0.74); }
  else if (kind === "fulcrum") b.add(new THREE.CylinderGeometry(0.46, 0.46, 1.5, 22).rotateX(Math.PI / 2).translate(0, 0.46, 0), wd2);
  else if (kind === "drape") { const m = lam("drapeM", () => ({ color: "#d8d4e4" })); b.add(new THREE.CylinderGeometry(CR + 0.05, CR + 0.2, CH + 0.06, 30, 1, true).translate(0, CH / 2 + 0.03, 0), m); b.add(new THREE.CircleGeometry(CR + 0.05, 30).rotateX(-Math.PI / 2).translate(0, CH + 0.06, 0), m); }
  b.build(g);
  return { g, lights: [] as THREE.Mesh[] };
};
