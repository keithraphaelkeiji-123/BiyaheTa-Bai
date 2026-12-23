// "Half of London at One Front Door": the sets and vehicles (world.ts builds them and poses them per frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad } from "./build";
import { ctex, planksHD, water } from "./paint";
import { NOINK } from "./ink";
import { ROOM_X, FRONT, STEP, PAVE, KERB, OPP, HOUSE, FLOOR2 } from "./story";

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
const plasterM = (k: string, c: string) => lam("pl" + k, () => ({ map: rep(ctex("plT" + k, 512, 512, (g, r) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,244,220,.09)" : "rgba(50,28,24,.07)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 40 + r() * 90, 20 + r() * 50, r() * 3, 0, 7); g.fill(); } })) }));
const shell = (b: Batch, o: number, wall: THREE.Material, trim: string) => { bx(b, lam("floorM", () => ({ map: rep(planksHD()) })), o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, 3); bx(b, wall, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4, 2); bx(b, wall, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4, 2); bx(b, wall, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4, 2); bx(b, wall, o - 4.8, 0, 4.4, o + 4.8, 3.4, 4.6, 2); bx(b, col(trim), o - 4.6, 0, -4, o + 4.6, 0.9, -3.94); bx(b, col("#5a3c28"), o - 4.6, 0.9, -4, o + 4.6, 0.99, -3.9); };

// ---------------- the street ----------------
const M = 150; // facade texture: pixels per metre
const INK = "#241726";
/** a sash window: x, y = left and top in metres from the top left corner of the house front */
const sash = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, sill = "#e8dcc4", cur = "") => {
  const X = x * M, Y = y * M, WW = w * M, HH = h * M; g.fillStyle = INK; g.fillRect(X - 16, Y - 16, WW + 32, HH + 32); g.fillStyle = "#f2ead8"; g.fillRect(X - 9, Y - 9, WW + 18, HH + 18);
  const gr = g.createLinearGradient(X, Y, X + WW, Y + HH); gr.addColorStop(0, "#7c98b4"); gr.addColorStop(0.5, "#4c6484"); gr.addColorStop(1, "#33445e"); g.fillStyle = gr; g.fillRect(X, Y, WW, HH);
  if (cur) { g.fillStyle = cur; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + WW * 0.42, Y); g.quadraticCurveTo(X + WW * 0.3, Y + HH * 0.5, X + WW * 0.08, Y + HH * 0.7); g.lineTo(X, Y + HH * 0.7); g.moveTo(X + WW, Y); g.lineTo(X + WW * 0.58, Y); g.quadraticCurveTo(X + WW * 0.7, Y + HH * 0.5, X + WW * 0.92, Y + HH * 0.7); g.lineTo(X + WW, Y + HH * 0.7); g.fill(); }
  g.fillStyle = "rgba(230,244,255,.26)"; g.beginPath(); g.moveTo(X + WW * 0.1, Y + HH); g.lineTo(X + WW * 0.55, Y); g.lineTo(X + WW * 0.8, Y); g.lineTo(X + WW * 0.35, Y + HH); g.fill();
  g.fillStyle = "#f2ead8"; for (const k of [1 / 3, 2 / 3]) g.fillRect(X + WW * k - 5, Y, 10, HH); for (const k of [0.25, 0.75]) g.fillRect(X, Y + HH * k - 5, WW, 10); g.fillRect(X, Y + HH * 0.5 - 9, WW, 18);
  g.fillStyle = INK; g.fillRect(X - 34, Y + HH + 14, WW + 68, 34); g.fillStyle = sill; g.fillRect(X - 27, Y + HH + 18, WW + 54, 24);
};
const doorPaint = (g: CanvasRenderingContext2D, X: number, Y: number, W: number, H: number, c: string, num = "") => {
  g.fillStyle = INK; g.fillRect(X, Y, W, H); g.fillStyle = c; g.fillRect(X + W * 0.02, Y + H * 0.012, W * 0.96, H * 0.976);
  for (const [px, py, pw, ph] of [[0.12, 0.05, 0.33, 0.3], [0.55, 0.05, 0.33, 0.3], [0.12, 0.4, 0.33, 0.24], [0.55, 0.4, 0.33, 0.24], [0.12, 0.69, 0.33, 0.25], [0.55, 0.69, 0.33, 0.25]]) { g.fillStyle = "rgba(20,8,20,.45)"; g.fillRect(X + W * px, Y + H * py, W * pw, H * ph); g.fillStyle = "rgba(255,255,255,.13)"; g.fillRect(X + W * px + W * 0.02, Y + H * py + W * 0.02, W * (pw - 0.02), H * ph - W * 0.02); }
  g.fillStyle = INK; g.beginPath(); g.arc(X + W * 0.5, Y + H * 0.37, W * 0.075, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = W * 0.075; g.beginPath(); g.arc(X + W * 0.5, Y + H * 0.41, W * 0.09, 0, 7); g.stroke(); g.fillStyle = "#e8b840"; g.beginPath(); g.arc(X + W * 0.5, Y + H * 0.37, W * 0.055, 0, 7); g.fill(); g.strokeStyle = "#e8b840"; g.lineWidth = W * 0.04; g.beginPath(); g.arc(X + W * 0.5, Y + H * 0.41, W * 0.09, 0, 7); g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(X + W * 0.9, Y + H * 0.53, W * 0.05, 0, 7); g.fill(); g.fillStyle = "#e8b840"; g.beginPath(); g.arc(X + W * 0.9, Y + H * 0.53, W * 0.035, 0, 7); g.fill();
  if (num) { g.font = `bold ${W * 0.27}px serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INK; g.lineWidth = W * 0.05; g.strokeText(num, X + W * 0.5, Y + H * 0.235); g.fillStyle = "#f4c850"; g.fillText(num, X + W * 0.5, Y + H * 0.235); }
};
/** one house front, 6.4 m x 10.5 m; the door stands 4.6 m from its left edge */
const frontTex = (v: number) => ctex("front" + v, HOUSE * M, 10.5 * M, (g, r) => {
  const W = HOUSE * M, H = 10.5 * M, brick = ["#b98a5c", "#a4614a", "#c79c68", "#98705a"][v % 4], y = (m: number) => H - m * M;
  g.fillStyle = brick; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 520; k++) { const bw = 42, bh = 17, rx = Math.floor(r() * 26), ry = Math.floor(r() * 74); g.fillStyle = r() > 0.5 ? "rgba(255,230,190,.16)" : "rgba(70,30,26,.17)"; g.fillRect(rx * bw + (ry % 2) * 21, ry * 21, bw - 4, bh); }
  // the plastered ground floor, cut into blocks
  const st = ["#e2d3b4", "#d8c8ae", "#e8dcc4", "#cfc0a6"][v % 4]; g.fillStyle = INK; g.fillRect(0, y(3.98), W, 8); g.fillStyle = st; g.fillRect(0, y(3.92), W, 3.92 * M); g.fillStyle = "rgba(90,60,50,.4)"; for (let k = 1; k < 7; k++) g.fillRect(0, y(0.56 * k), W, 5);
  g.fillStyle = INK; g.fillRect(0, y(4.2), W, 0.26 * M); g.fillStyle = "#efe4cc"; g.fillRect(0, y(4.16), W, 0.2 * M);
  const cur = ["#c86a58", "#e8d8b0", "", "#6a86a4"][v % 4];
  for (const x of [0.8, 2.4]) sash(g, x, 10.5 - 3.25, 1.05, 1.95, "#efe4cc", cur);
  for (const x of [0.75, 2.65, 4.55]) { sash(g, x, 10.5 - 6.9, 1.1, 2.2, "#efe4cc", cur); g.fillStyle = "rgba(60,24,24,.35)"; g.fillRect(x * M - 20, y(7.22), 1.1 * M + 40, 26); sash(g, x + 0.05, 10.5 - 9.2, 1.0, 1.35, "#efe4cc"); }
  // cornice and parapet
  g.fillStyle = INK; g.fillRect(0, y(9.95), W, 0.36 * M); g.fillStyle = "#e8dcc4"; g.fillRect(0, y(9.91), W, 0.28 * M); g.fillStyle = INK; g.fillRect(0, 0, W, 14);
  // the doorcase: pilasters, a fanlight, the door
  const dx = 4.6 * M; for (const s of [-1, 1]) { g.fillStyle = INK; g.fillRect(dx + s * 0.86 * M - 32, y(3.0), 64, 3.0 * M); g.fillStyle = "#f6eeda"; g.fillRect(dx + s * 0.86 * M - 25, y(2.96), 50, 2.96 * M); }
  g.fillStyle = INK; g.beginPath(); g.arc(dx, y(2.94), 1.03 * M, Math.PI, 0); g.fill(); g.fillStyle = "#f6eeda"; g.beginPath(); g.arc(dx, y(2.94), 0.98 * M, Math.PI, 0); g.fill(); g.fillStyle = "#4c6484"; g.beginPath(); g.arc(dx, y(3.02), 0.66 * M, Math.PI, 0); g.fill(); g.strokeStyle = "#f6eeda"; g.lineWidth = 9; for (let k = 1; k < 6; k++) { const a = Math.PI + (k * Math.PI) / 6; g.beginPath(); g.moveTo(dx, y(3.02)); g.lineTo(dx + 0.66 * M * Math.cos(a), y(3.02) + 0.66 * M * Math.sin(a)); g.stroke(); } g.beginPath(); g.arc(dx, y(3.02), 0.3 * M, Math.PI, 0); g.stroke();
  doorPaint(g, dx - 0.65 * M, y(2.9), 1.3 * M, 2.5 * M, ["#2f6a5a", "#7a3a4a", "#33568a", "#4a4450"][v % 4]);
  // railings painted on the wall base
  g.fillStyle = INK; for (let x = 0.12; x < 3.62; x += 0.2) g.fillRect(x * M, y(1.22), 9, 1.22 * M); g.fillRect(0.05 * M, y(1.12), 3.55 * M, 11);
  g.fillStyle = "rgba(60,30,40,.4)"; g.fillRect(0, 0, 7, H); g.fillRect(W - 7, 0, 7, H);
});
const frontM = (v: number) => lam("frontM" + v, () => ({ map: frontTex(v) }));
const cobbleTex = () => ctex("cobbles", 1024, 1024, (g, r) => { g.fillStyle = "#7d6e68"; g.fillRect(0, 0, 1024, 1024); for (let y = 0; y < 16; y++) for (let x = 0; x < 12; x++) { const X = x * 85.33 + (y % 2) * 42.6, Y = y * 64, c = ["#a8988a", "#9c8c80", "#b3a394", "#a59283"][Math.floor(r() * 4)]; for (const o of [0, -1024]) { g.fillStyle = c; g.beginPath(); g.roundRect(X + 5 + o, Y + 5, 75, 54, 18); g.fill(); g.fillStyle = "rgba(255,240,214,.2)"; g.beginPath(); g.roundRect(X + 13 + o, Y + 10, 44, 13, 7); g.fill(); } } });
const slabTex = () => ctex("slabs", 1024, 1024, (g, r) => { g.fillStyle = "#c9baa2"; g.fillRect(0, 0, 1024, 1024); for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) { g.fillStyle = r() > 0.5 ? "rgba(255,244,220,.2)" : "rgba(96,66,66,.13)"; g.fillRect(x * 341.3 + (y % 2) * 170, y * 256, 338, 253); } g.fillStyle = "rgba(78,50,56,.55)"; for (let y = 0; y < 4; y++) { g.fillRect(0, y * 256, 1024, 7); for (let x = 0; x < 3; x++) g.fillRect(x * 341.3 + (y % 2) * 170, y * 256, 7, 256); } });
const lampPost = (b: Batch, x: number, z: number) => { const m = col("#2c2834"); b.add(new THREE.CylinderGeometry(0.055, 0.08, 3.0, 10).translate(x, 1.5 + PAVE, z), m); b.add(new THREE.CylinderGeometry(0.15, 0.19, 0.3, 12).translate(x, 0.15 + PAVE, z), m); b.add(new THREE.SphereGeometry(0.23, 16, 12).translate(x, 3.3 + PAVE, z), col("#f4e6b8")); b.add(new THREE.ConeGeometry(0.27, 0.2, 14).translate(x, 3.62 + PAVE, z), m); bx(b, m, x - 0.34, 2.9, z - 0.03, x + 0.34, 2.97, z + 0.03); };
/** the row with No. 54, the pavement and the road; opp = the houses across the road too */
const streetBase = (g: THREE.Group, refs: Refs, opp: boolean, tag: string) => {
  const b = new Batch(), F = FRONT, X0 = -52, X1 = 52, cob = lam("cobM", () => ({ map: rep(cobbleTex()) })), slab = lam("slabM", () => ({ map: rep(slabTex()) })), kerb = col("#e4d8c0");
  b.add(quad(V(X0, 0, 6), V(X1, 0, 6), V(X1, 0, KERB), V(X0, 0, KERB), 26, 2.65), cob); b.add(quad(V(X0, 0, OPP + 4), V(X1, 0, OPP + 4), V(X1, 0, 6), V(X0, 0, 6), 26, 1.65), cob);
  b.add(quad(V(X0, PAVE, KERB - 0.24), V(X1, PAVE, KERB - 0.24), V(X1, PAVE, F), V(X0, PAVE, F), 34.6, 0.72), slab); b.add(quad(V(X0, PAVE, KERB), V(X1, PAVE, KERB), V(X1, PAVE, KERB - 0.24), V(X0, PAVE, KERB - 0.24), 1, 1), kerb); b.add(quad(V(X0, 0, KERB), V(X1, 0, KERB), V(X1, PAVE, KERB), V(X0, PAVE, KERB), 1, 1), kerb);
  for (let i = -7; i <= 7; i++) { const l = -4.6 + HOUSE * i, rr = l + HOUSE, m = frontM(((i % 4) + 6) % 4); if (i) { b.add(quad(V(l, 0, F), V(rr, 0, F), V(rr, 10.5, F), V(l, 10.5, F)), m); bx(b, kerb, l + 3.8, PAVE, F, l + 5.4, STEP, F + 0.45); }
    else { const U = (x: number) => (x - l) / HOUSE, Q = (x0: number, y0: number, x1: number, y1: number) => b.add(quad(V(x0, y0, F), V(x1, y0, F), V(x1, y1, F), V(x0, y1, F), U(x1), y1 / 10.5, U(x0), y0 / 10.5), m); Q(l, 0, -0.65, 10.5); Q(0.65, 0, rr, 10.5); Q(-0.65, 2.9, 0.65, 10.5); b.add(quad(V(-0.9, 2.92, F - 0.03), V(0.9, 2.92, F - 0.03), V(0.9, 10.4, F - 0.03), V(-0.9, 10.4, F - 0.03)), kerb); /* backs the hairline joints of the three pieces */ }
    const ch = col("#8a5a48"); bx(b, ch, l + 0.5, 10.5, F - 3, l + 1.7, 12.4, F - 2.2); for (const k of [0.75, 1.1, 1.45]) b.add(new THREE.CylinderGeometry(0.11, 0.14, 0.5, 8).translate(l + k, 12.65, F - 2.6), col("#c8785a")); }
  // No. 54: two steps, the hall
  bx(b, kerb, -1.05, PAVE, F, 1.05, STEP, F + 0.5); bx(b, kerb, -1.05, PAVE, F + 0.5, 1.05, 0.26, F + 0.95);
  { const w = lam("hallW", () => ({ color: "#e0a85c", emissive: "#6a4020" })), fl = lam("hallF", () => ({ color: "#a86a40", emissive: "#3a2010" })), z1 = F - 3.6, X = 0.95; b.add(quad(V(-X, STEP, F), V(X, STEP, F), V(X, STEP, z1), V(-X, STEP, z1)), fl); b.add(quad(V(-X, STEP, z1), V(X, STEP, z1), V(X, 3.1, z1), V(-X, 3.1, z1)), w); b.add(quad(V(-X, STEP, F), V(-X, STEP, z1), V(-X, 3.1, z1), V(-X, 3.1, F)), w); b.add(quad(V(X, STEP, z1), V(X, STEP, F), V(X, 3.1, F), V(X, 3.1, z1)), w); b.add(quad(V(-X, 3.1, z1), V(X, 3.1, z1), V(X, 3.1, F), V(-X, 3.1, F)), w);
    b.add(quad(V(-0.45, 1.5, z1 + 0.12), V(0.45, 1.5, z1 + 0.12), V(0.45, 2.6, z1 + 0.12), V(-0.45, 2.6, z1 + 0.12)), lam("hallP", () => ({ emissive: "#302018", map: ctex("hallPT", 256, 312, (q) => { q.fillStyle = INK; q.fillRect(0, 0, 256, 312); q.fillStyle = "#e0b040"; q.fillRect(8, 8, 240, 296); q.fillStyle = "#6a86a4"; q.fillRect(34, 34, 188, 244); q.fillStyle = "#8a3a4a"; q.beginPath(); q.ellipse(128, 270, 76, 70, 0, Math.PI, 0); q.fill(); q.fillStyle = "#f0cda6"; q.beginPath(); q.ellipse(128, 142, 48, 52, 0, 0, 7); q.fill(); q.fillStyle = "#e8e4dc"; q.beginPath(); q.ellipse(128, 104, 54, 34, 0, 0, 7); q.fill(); q.fillStyle = INK; q.fillRect(106, 140, 9, 12); q.fillRect(141, 140, 9, 12); q.fillRect(112, 166, 32, 6); }) }))); }
  const iron = col("#2c2834"); for (const [a, c] of [[-4.3, -1.2], [1.2, 1.7]]) { for (let x = a; x <= c + 0.01; x += 0.31) bx(b, iron, x - 0.024, PAVE, F + 0.86, x + 0.024, 1.24, F + 0.908); bx(b, iron, a - 0.03, 1.08, F + 0.85, c + 0.03, 1.14, F + 0.918); }
  for (const x of [-21, -9.4, 9.2, 21, 33]) lampPost(b, x, KERB - 0.6);
  // the ends of the street
  for (const s of [-1, 1]) { const x = s * 51; for (let k = 0; k < 3; k++) { const z0 = -8 + 6.4 * k, z1 = z0 + 6.4; b.add(s < 0 ? quad(V(x, 0, z1), V(x, 0, z0), V(x, 10.5, z0), V(x, 10.5, z1)) : quad(V(x, 0, z0), V(x, 0, z1), V(x, 10.5, z1), V(x, 10.5, z0)), frontM(k + 1)); } bx(b, col("#b8a890"), s * 56 - 2, 0, -3, s * 56 + 2, 17, 1); b.add(new THREE.ConeGeometry(2.7, 11, 4).rotateY(Math.PI / 4).translate(s * 56, 22.5, -1), col("#7a8494")); }
  b.build(g);
  // the door itself, hinged on its left side
  { const d = new THREE.Group(); d.position.set(-0.65, STEP, F - 0.02); g.add(d); refs.zones["door" + tag] = d; const m = lam("doorM", () => ({ map: ctex("doorT", 520, 1000, (q) => doorPaint(q, 0, 0, 520, 1000, "#c23a34", "54")) })); const f = plane(d, 1.34, 2.58, m, 0.67, 1.25, 0); f.castShadow = false; plane(d, 1.34, 2.58, col("#7a2a28"), 0.67, 1.25, -0.05, Math.PI); /* a little larger than the opening, so its rim hides behind the wall */ }
  if (opp) { const o = new THREE.Group(), b2 = new Batch(); for (let i = -7; i <= 7; i++) { const l = -3.2 + HOUSE * i, rr = l + HOUSE; b2.add(quad(V(rr, 0, OPP), V(l, 0, OPP), V(l, 10.5, OPP), V(rr, 10.5, OPP)), frontM((i + 9) % 4)); } bx(b2, slab, X0, 0, 6.2, X1, PAVE, OPP, 3); b2.build(o); o.traverse((q) => { q.castShadow = false; }); g.add(o); }
};
export function buildStreet(g: THREE.Group, refs: Refs) { streetBase(g, refs, true, ""); }
/** the same street seen from the first floor across the road: a room with an open sash window */
export function buildView(g: THREE.Group, refs: Refs) {
  streetBase(g, refs, false, "V"); const b = new Batch(), y0 = FLOOR2, zi = OPP + 0.3, w = plasterM("vw", "#4f7a78"), wx = 0.98, wy0 = 4.66, wy1 = 7.05, wh = col("#f6eeda");
  bx(b, w, -4, y0, OPP, -wx, 8.4, zi); bx(b, w, wx, y0, OPP, 4, 8.4, zi); bx(b, w, -wx, y0, OPP, wx, wy0, zi); bx(b, w, -wx, wy1, OPP, wx, 8.4, zi);
  b.add(quad(V(-4, y0, 15), V(4, y0, 15), V(4, y0, zi), V(-4, y0, zi), 3, 3), lam("floorM", () => ({ map: rep(planksHD()) }))); b.add(quad(V(-4, y0, 15), V(-4, y0, zi), V(-4, 8.4, zi), V(-4, 8.4, 15)), w); b.add(quad(V(4, y0, zi), V(4, y0, 15), V(4, 8.4, 15), V(4, 8.4, zi)), w);
  for (const s of [-1, 1]) bx(b, wh, s > 0 ? wx - 0.07 : -wx - 0.11, wy0, zi, s > 0 ? wx + 0.11 : -wx + 0.07, wy1 + 0.08, zi + 0.09); bx(b, wh, -wx - 0.2, wy0 - 0.1, zi, wx + 0.2, wy0, zi + 0.24); bx(b, wh, -wx - 0.11, wy1, zi, wx + 0.11, wy1 + 0.14, zi + 0.09);
  bx(b, wh, -wx, 6.05, OPP + 0.1, wx, 6.13, OPP + 0.18); for (const x of [-0.33, 0.33]) bx(b, wh, x - 0.022, 6.13, OPP + 0.12, x + 0.022, wy1, OPP + 0.16); bx(b, wh, -wx, 6.56, OPP + 0.12, wx, 6.6, OPP + 0.16);
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) b.add(new THREE.CylinderGeometry(0.075, 0.09, 3.3, 10).translate(s * (1.02 + 0.13 * k), 5.75, zi + 0.2), col(k % 2 ? "#b8443c" : "#a03a34")); bx(b, col("#c8a040"), -1.9, 7.36, zi + 0.16, 1.9, 7.42, zi + 0.24);
  b.build(g);
}

// ---------------- rooms: the letter writer's garret, young Hook's rooms, old Hook's study ----------------
const booksTex = (k: number) => ctex("books" + k, 900, 1200, (g, r) => { g.fillStyle = "#5a3826"; g.fillRect(0, 0, 900, 1200); for (let y = 0; y < 5; y++) { g.fillStyle = "#2c1a18"; g.fillRect(24, 24 + y * 234, 852, 208); let x = 30; while (x < 846) { const w = 26 + 30 * r(), h = 130 + 64 * r(); if (r() > 0.93) { x += 34; continue; } g.fillStyle = INK; g.fillRect(x, 232 + y * 234 - h, w, h); g.fillStyle = ["#a8443a", "#3f6a5a", "#c89a48", "#4a6488", "#7a4a6a", "#8a6a4a"][Math.floor(r() * 6)]; g.fillRect(x + 3, 235 + y * 234 - h, w - 6, h - 4); g.fillStyle = "#e8c868"; g.fillRect(x + 4, 262 + y * 234 - h, w - 8, 7); g.fillRect(x + 4, 200 + y * 234, w - 8, 6); x += w + 1; } g.fillStyle = "#8a5a38"; g.fillRect(12, 232 + y * 234, 876, 18); } });
const bookcase = (b: Batch, g: THREE.Object3D, x: number, w: number, k: number) => { bx(b, col("#6e4428"), x - w / 2 - 0.06, 0, -4, x + w / 2 + 0.06, 2.86, -3.62); plane(g, w, 2.7, lam("bk" + k, () => ({ map: booksTex(k) })), x, 1.42, -3.6); bx(b, col("#8a5a38"), x - w / 2 - 0.12, 2.86, -4, x + w / 2 + 0.12, 2.98, -3.54); };
const picture = (g: THREE.Object3D, key: string, x: number, y: number, w: number, h: number, lines: [string, number, string][], bg: string) => plane(g, w, h, lam("pic" + key, () => ({ map: signTex("picT" + key, lines, bg, 512, Math.round((512 * h) / w), "#3a2420") })), x, y, -3.86);
const desk = (b: Batch, o: number, c1: string, c2: string, w = 1.7) => { bx(b, col(c1), o - w, 0.86, -1.5, o + w, 0.96, -0.72); bx(b, col(c2), o - w + 0.1, 0, -1.4, o + w - 0.1, 0.86, -1.3); };
export function buildRooms(g: THREE.Group, refs: Refs) {
  const b = new Batch(); NO_BOTTOM.add(b); const wall = (k: number, c: string, trim: string) => shell(b, ROOM_X[k], plasterM("r" + k, c), trim);
  { const o = ROOM_X[0]; wall(0, "#5a5a80", "#40406a"); desk(b, o, "#8a5a34", "#6e4428"); // a night window, a shelf
    bx(b, col("#e8dcc4"), o - 0.8, 1.55, -4, o + 0.8, 3.1, -3.9); plane(g, 1.4, 1.36, new THREE.MeshBasicMaterial({ map: ctex("nightW", 512, 496, (q, r) => { const gr = q.createLinearGradient(0, 0, 0, 496); gr.addColorStop(0, "#141e46"); gr.addColorStop(1, "#33457a"); q.fillStyle = gr; q.fillRect(0, 0, 512, 496); q.fillStyle = "#f4f0d8"; q.beginPath(); q.arc(370, 120, 46, 0, 7); q.fill(); for (let i = 0; i < 26; i++) q.fillRect(r() * 512, r() * 280, 4, 4); q.fillStyle = "#1a1a38"; for (let i = 0; i < 6; i++) { q.fillRect(i * 90 - 10, 330 + 50 * r(), 92, 200); q.fillRect(i * 90 + 14, 300 + 40 * r(), 20, 90); } q.fillStyle = "#e8dcc4"; q.fillRect(248, 0, 16, 496); q.fillRect(0, 240, 512, 16); }), fog: false }), o, 2.32, -3.87); }
  { const o = ROOM_X[1]; wall(1, "#a84a44", "#6a2e34"); bookcase(b, g, o - 2.5, 1.9, 1); picture(g, "a", o + 0.15, 2.35, 0.9, 1.1, [["TONIGHT|84", 0.2, "#7a2420"], ["A NEW|60", 0.42, "#2a1a20"], ["COMIC|100", 0.6, "#2a1a20"], ["OPERA|100", 0.8, "#2a1a20"]], "#f4e6c4"); picture(g, "b", o + 1.35, 2.25, 0.86, 1.05, [["ENCORE!|96", 0.3, "#2a1a20"], ["A FARCE|76", 0.56, "#7a2420"], ["IN TWO ACTS|56", 0.78, "#2a1a20"]], "#e8d8a8"); bx(b, col("#c89a5c"), o + 2.5, 0, -3.7, o + 3.2, 1.2, -3.0); desk(b, o, "#9a6438", "#7a4a2a"); }
  { const o = ROOM_X[2]; wall(2, "#46707a", "#2c4c58"); bookcase(b, g, o - 1.55, 2.3, 2); // fireplace
    bx(b, col("#e4d8c4"), o + 0.7, 0, -4, o + 3.1, 1.5, -3.6); bx(b, col("#f6eeda"), o + 0.55, 1.5, -4, o + 3.25, 1.64, -3.5); plane(g, 1.4, 1.1, new THREE.MeshBasicMaterial({ map: ctex("hearth", 420, 330, (q) => { const gr = q.createRadialGradient(210, 300, 20, 210, 260, 260); gr.addColorStop(0, "#ffb050"); gr.addColorStop(0.5, "#a8401e"); gr.addColorStop(1, "#2a1216"); q.fillStyle = gr; q.fillRect(0, 0, 420, 330); q.fillStyle = "#3a1c18"; for (const [x, a] of [[110, 0.1], [170, -0.12]]) { q.save(); q.translate(x, 290); q.rotate(a); q.fillRect(0, 0, 200, 26); q.restore(); } q.strokeStyle = INK; q.lineWidth = 12; q.strokeRect(6, 6, 408, 318); }), fog: false }), o + 1.9, 0.62, -3.58); picture(g, "c", o + 1.9, 2.45, 1.3, 1.0, [["1810|150", 0.52, "#7a2420"]], "#e8d8a8"); desk(b, o, "#7a4a2a", "#5a3420"); }
  b.build(g);
  for (const [k, o] of ROOM_X.entries()) { const m = plane(g, 40, 3, lam("ov" + k, () => ({ color: ["#40406a", "#7a3434", "#34545c"][k] })), o, 4.9, -4.02); m.scale.x = 0.23; }
}
// ---------------- things that move (all of them are cards here) ----------------
export type Kind = "none";
export const vehicle = (_k: Kind, _c: string) => ({ g: new THREE.Group(), lights: [] as THREE.Mesh[] });
