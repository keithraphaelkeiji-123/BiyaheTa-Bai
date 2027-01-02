// "The Peace Talks That Fell Into a Toilet": the cutaway house, the town, the field and the props (world.ts builds them and poses them per frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad } from "./build";
import { ctex, planksHD } from "./paint";
import { NOINK } from "./ink";
import { scenery } from "../../restyle/scenery";
import { SEAT, MUCK, floorsAt } from "./story";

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
export type Refs = { nightGlows: THREE.Mesh[]; waterTex: THREE.Texture[]; pins: THREE.Mesh[]; zones: Record<string, THREE.Object3D>; wins: THREE.MeshLambertMaterial[]; fac: THREE.MeshLambertMaterial[] };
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
const ni = (k: string, d: () => THREE.MeshLambertMaterialParameters) => { const m = lam(k, d); m.userData.noink = true; return m; }; // no ink on the far edge: it broke into dashes
const grass = () => ni("fgrass", () => ({ map: rep(groundTex("fg", "#a3ae5c", "#8f9c4e", "#b9bf72", "#7c8a44")) }));
const dirt = () => lam("fdirt", () => ({ map: rep(groundTex("fd", "#9a6e48", "#84593a", "#b0845a", "#6e4a32")) }));
const roadM = () => lam("froad", () => ({ map: rep(groundTex("fr", "#b8a48c", "#a48f78", "#cab8a0", "#8c7964")) }));
const plasterM = (k: string, c: string) => lam("pl" + k, () => ({ map: rep(ctex("plT" + k, 512, 512, (g, r) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,244,220,.09)" : "rgba(50,28,24,.07)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 40 + r() * 90, 20 + r() * 50, r() * 3, 0, 7); g.fill(); } })) }));
const tileM = (k: string, c: string, seam: string, n = 4) => lam("tl" + k, () => ({ map: rep(ctex("tlT" + k, 512, 512, (g) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); g.fillStyle = seam; for (let i = 0; i < n; i++) { g.fillRect((i * 512) / n, 0, 5, 512); g.fillRect(0, (i * 512) / n, 512, 5); } })) }));
const checkM = (k: string, a: string, c: string) => lam("ck" + k, () => ({ map: rep(ctex("ckT" + k, 512, 512, (q) => { q.fillStyle = a; q.fillRect(0, 0, 512, 512); q.fillStyle = c; q.fillRect(0, 0, 256, 256); q.fillRect(256, 256, 256, 256); })) }));

const E = new THREE.Euler(), Q4 = new THREE.Quaternion(), ONE = V(1, 1, 1);
const place = (x: number, y: number, z: number, rx: number, ry: number, rz: number, s = 1) => new THREE.Matrix4().compose(V(x, y, z), Q4.setFromEuler(E.set(rx, ry, rz)), s === 1 ? ONE : V(s, s, s));
const sand = () => lam("fsand", () => ({ map: rep(groundTex("sd", "#dcb27c", "#cc9e68", "#e8c490", "#b8905e")) }));
const tar = () => lam("ftar", () => ({ map: rep(groundTex("ta", "#a89a94", "#988a86", "#b8aaa2", "#82767a")) }));
const Gq = (bb: Batch, m: THREE.Material, x0: number, z0: number, x1: number, z1: number, y: number, k = 8) => bb.add(quad(V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0), x1 / k, -z0 / k, x0 / k, -z1 / k), m);
const tri = (a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { const ge = new THREE.BufferGeometry(); const n = c.clone().sub(a).cross(d.clone().sub(a)).normalize(); ge.setAttribute("position", new THREE.Float32BufferAttribute([a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z], 3)); ge.setAttribute("normal", new THREE.Float32BufferAttribute([n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z], 3)); ge.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); ge.setIndex([0, 1, 2]); return ge; };


// ---------------- stone, timber, muck ----------------
const ashT = (k: string, base: string, tints: string[], seam: string, rows = 8) => ctex("ash" + k, 1024, 1024, (g, r) => { g.fillStyle = seam; g.fillRect(0, 0, 1024, 1024); const h = 1024 / rows;
  for (let y = 0; y < rows; y++) { let x = y % 2 ? -h * 0.8 : 0; const x0 = x; while (x < 1024) { let w = h * (1.35 + 0.7 * r()); if (1024 - x - w < h * 0.8) w = 1024 - x + (y % 2 ? x0 + h * 0.8 : 0); g.fillStyle = r() > 0.45 ? base : tints[Math.floor(r() * tints.length)]; g.beginPath(); g.roundRect(x + 5, y * h + 5, w - 10, h - 10, 12); g.fill(); g.fillStyle = "rgba(255,248,226,.16)"; g.fillRect(x + 14, y * h + 11, w - 34, 7); g.fillStyle = "rgba(46,26,40,.13)"; g.fillRect(x + 12, y * h + h - 20, w - 26, 9); x += w; } } });
const stone = (k: string) => lam("ston" + k, () => ({ map: rep(k === "pit" ? ashT("pit", "#6f6a50", ["#625e48", "#7c7656", "#5a5a44"], "#3c382e") : k === "low" ? ashT("low", "#a08c78", ["#92806e", "#ae9a84", "#8c7a6c"], "#5e4e4a") : k === "cut" ? ashT("cut", "#d8c4a0", ["#c8b28e", "#e4d2b0", "#ccb894"], "#8a7058", 6) : ashT("hall", "#cbb592", ["#bfa682", "#d8c4a2", "#c4ae90"], "#85695a")) }));
const timber = () => lam("timber", () => ({ map: rep(planksHD()) }));
const oldPl = () => lam("oldpl", () => ({ map: rep(ctex("oldplT", 1024, 1024, (g, r) => { const F = ["#a8784e", "#9a6c46", "#b48458", "#8e6240"]; for (let i = 0; i < 8; i++) { g.fillStyle = F[(i * 3) % 4]; g.fillRect(i * 128, 0, 128, 1024); g.fillStyle = "rgba(60,32,28,.32)"; for (let j = 0; j < 7; j++) { const x = i * 128 + 14 + r() * 96, y = r() * 1024; g.fillRect(x, y, 4, 60 + r() * 240); } if (i % 3 === 1) { g.fillStyle = "#4a2e26"; g.beginPath(); g.ellipse(i * 128 + 64, 160 + 640 * r(), 15, 34, 0, 0, 7); g.fill(); } g.fillStyle = "#3c241f"; g.fillRect(i * 128, 0, 7, 1024); } })) }));
const muckM = (refs: Refs) => lam("muck", () => { const m = rep(ctex("muckT", 1024, 1024, (g, r) => { g.fillStyle = "#6b4d24"; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 90; i++) { g.fillStyle = ["rgba(92,66,28,.8)", "rgba(126,96,44,.7)", "rgba(80,54,24,.8)", "rgba(112,104,46,.55)"][i % 4]; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 40 + r() * 130, 14 + r() * 38, 0, 0, 7); g.fill(); } g.strokeStyle = "rgba(176,142,78,.6)"; g.lineWidth = 7; for (let i = 0; i < 26; i++) { const x = r() * 1024, y = r() * 1024; g.beginPath(); g.ellipse(x, y, 50 + r() * 70, 14 + r() * 18, 0, 0.4, 2.6); g.stroke(); } })); refs.waterTex.push(m); return { map: m }; });
const soilM = () => lam("soil", () => ({ map: rep(groundTex("so", "#7a543a", "#68462f", "#8a6246", "#a8866a")) }));
const banner = (g: THREE.Object3D, k: string, x: number, y: number, z: number, w: number, h: number, c: string, c2: string, em: number) => { const W = 300, H = Math.round((300 * h) / w); plane(g, w, h, lam("bn" + k, () => ({ map: ctex("bnT" + k, W, H, (q) => { q.clearRect(0, 0, W, H); q.fillStyle = INK; q.beginPath(); q.moveTo(0, 0); q.lineTo(W, 0); q.lineTo(W, H - 60); q.lineTo(W / 2, H); q.lineTo(0, H - 60); q.fill(); q.fillStyle = c; q.beginPath(); q.moveTo(10, 10); q.lineTo(W - 10, 10); q.lineTo(W - 10, H - 68); q.lineTo(W / 2, H - 13); q.lineTo(10, H - 68); q.fill(); q.fillStyle = c2; q.fillRect(30, 10, 14, H - 90); q.fillRect(W - 44, 10, 14, H - 90);
  q.strokeStyle = c2; q.fillStyle = c2; q.lineWidth = 24; const cy = H * 0.42; if (em === 0) { q.fillRect(W / 2 - 14, cy - 84, 28, 168); q.fillRect(W / 2 - 62, cy - 40, 124, 28); } else if (em === 1) { for (let i = 0; i < 8; i++) { const a = i * 0.785; q.beginPath(); q.moveTo(W / 2, cy); q.lineTo(W / 2 + 74 * Math.cos(a), cy + 74 * Math.sin(a)); q.stroke(); } q.beginPath(); q.arc(W / 2, cy, 30, 0, 7); q.fill(); } else { q.beginPath(); q.moveTo(W / 2 - 66, cy + 50); q.lineTo(W / 2 - 76, cy - 46); q.lineTo(W / 2 - 34, cy); q.lineTo(W / 2, cy - 70); q.lineTo(W / 2 + 34, cy); q.lineTo(W / 2 + 76, cy - 46); q.lineTo(W / 2 + 66, cy + 50); q.fill(); } }), alphaTest: 0.5, side: THREE.DoubleSide })), x, y, z); };
const torch = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number) => { line(b, col("#4a3a40"), V(x, y - 0.5, z - 0.1), V(x, y, z + 0.12), 0.05, 6); b.add(new THREE.CylinderGeometry(0.13, 0.08, 0.2, 10).translate(x, y + 0.05, z + 0.14), col("#3a3038")); refs.nightGlows.push(glow(g, x, y + 0.24, z + 0.14, 0.11, [7, 3.9, 1.3])); };
const barrel = (b: Batch, x: number, y: number, z: number, r = 0.38, h = 0.95) => { b.add(new THREE.CylinderGeometry(r * 0.88, r * 0.88, h, 16).translate(x, y + h / 2, z), col("#a8703c")); b.add(new THREE.CylinderGeometry(r, r, h * 0.5, 16).translate(x, y + h / 2, z), col("#b87c44")); for (const k of [0.2, 0.74]) b.add(new THREE.CylinderGeometry(r * 1.01, r * 1.01, 0.07, 16).translate(x, y + h * k, z), col("#4a4450")); };
/** the jagged stub of a broken floor along a side wall: teeth from the wall toward the hole */
const stub = (b: Batch, y: number, sd: number, sdn: number) => { for (let k = 0; k < 12; k++) { const L = 0.85 + 0.42 * hash(k, sdn), z0 = -5 + 0.5 * k; const x0 = sd * 6, x1 = sd * (6 - L), xa = Math.min(x0, x1), xb = Math.max(x0, x1); b.add(boxGeo(V(xa, y - 0.16, z0), V(xb, y, z0 + 0.5), 0, true), col(k % 3 === 1 ? "#a87a50" : k % 3 ? "#9a6c46" : "#b48458")); } };
/** the cutaway house: a hall on a ground floor on a cesspit; x -6..6, z -5..1, open toward the lens */
export function buildHall(g: THREE.Group, refs: Refs) {
  const b = new Batch(), hw = stone("hall"), lw = stone("low"), pw = stone("pit"), cut = stone("cut"); NO_BOTTOM.add(b);
  const wx = SEAT[0], ww = 1.45, y0 = SEAT[1], y1 = 8.0;
  // the hall's back wall round the window recess
  bx(b, hw, -6, 4.2, -5.6, wx - ww - 0.08, 9.2, -5.06, 3); bx(b, hw, wx + ww + 0.08, 4.2, -5.6, 6, 9.2, -5.06, 3); bx(b, hw, wx - ww - 0.1, y1 + 0.08, -5.6, wx + ww + 0.1, 9.2, -5.06, 3); bx(b, hw, wx - ww, 4.2, -6.3, wx + ww, y0 - 0.2, -5.06, 3);
  // what you see is one skin of single faces that share their edges (stacked boxes sprinkle blinking dots along every joint)
  const wall = (m: THREE.Material, x0: number, ya: number, x1: number, yb: number) => b.add(quad(V(x0, ya, -5), V(x1, ya, -5), V(x1, yb, -5), V(x0, yb, -5), (x1 - x0) / 3, (yb - ya) / 3), m);
  const sideW = (m: THREE.Material, sd: number, ya: number, yb: number) => b.add(sd < 0 ? quad(V(-6, ya, 0.98), V(-6, ya, -5), V(-6, yb, -5), V(-6, yb, 0.98), 2, (yb - ya) / 3) : quad(V(6, ya, -5), V(6, ya, 0.98), V(6, yb, 0.98), V(6, yb, -5), 2, (yb - ya) / 3), m);
  wall(hw, -6, 4.2, 6, y0 - 0.06); wall(hw, -6, y0 - 0.06, wx - ww - 0.1, y1 + 0.1); wall(hw, wx + ww + 0.1, y0 - 0.06, 6, y1 + 0.1); wall(hw, -6, y1 + 0.1, 6, 9.2);
  for (const [ya, w] of [[y0 - 0.12, 0.3], [y1, 0]] as const) b.add(quad(V(wx - ww - w, ya, -5.0), V(wx + ww + w, ya, -5.0), V(wx + ww + w, ya, -4.78), V(wx - ww - w, ya, -4.78), 1, 0.1), cut); wall(lw, -6, 0, 6, 4.2); wall(pw, -6, -5, 6, 0);
  for (const sd of [-1, 1]) { sideW(hw, sd, 4.2, 9.2); sideW(lw, sd, 0, 4.2); sideW(pw, sd, -5, 0); }
  bx(b, cut, wx - ww - 0.3, y0 - 0.12, -6.3, wx + ww + 0.3, y0, -4.78, 3); bx(b, cut, wx - ww - 0.3, y0, -6.3, wx - ww, y1, -4.78, 3); bx(b, cut, wx + ww, y0, -6.3, wx + ww + 0.3, y1, -4.78, 3); bx(b, cut, wx - ww - 0.3, y1, -6.3, wx + ww + 0.3, y1 + 0.35, -4.78, 3);
  { const m = lam("winbig", () => ({ color: "#000000", emissive: "#ffffff", emissiveMap: ctex("winbigT", 580, 620, (q) => { const gr = q.createLinearGradient(0, 0, 0, 620); gr.addColorStop(0, "#8ecaf0"); gr.addColorStop(1, "#e4f4f4"); q.fillStyle = gr; q.fillRect(0, 0, 580, 620); q.fillStyle = "#fdfdf8"; for (const [x, y, w] of [[130, 150, 80], [190, 130, 70], [430, 230, 80], [480, 216, 56]]) { q.beginPath(); q.ellipse(x, y, w, w * 0.42, 0, 0, 7); q.fill(); } q.fillStyle = "#8fb46a"; q.beginPath(); q.moveTo(0, 520); q.quadraticCurveTo(200, 440, 580, 510); q.lineTo(580, 620); q.lineTo(0, 620); q.fill(); q.fillStyle = "#c0683f"; for (const x of [60, 150, 400, 480]) { q.beginPath(); q.moveTo(x - 40, 540); q.lineTo(x, 486); q.lineTo(x + 40, 540); q.fill(); } q.fillStyle = "#e6d0a8"; for (const x of [60, 150, 400, 480]) q.fillRect(x - 32, 540, 64, 80);
      q.fillStyle = "#4a3a44"; q.fillRect(282, 0, 16, 620); q.fillRect(0, 290, 580, 14); q.fillStyle = "#c8b08a"; q.fillRect(0, 0, 580, 30); }), emissiveIntensity: 1 })) as THREE.MeshLambertMaterial; refs.wins.push(m); plane(g, 2 * ww, y1 - y0, m, wx, (y0 + y1) / 2, -6.2); }
  // side walls with their cut faces, the lower room, the pit
  for (const s of [-1, 1]) { const xa = s > 0 ? 6 : -6.7, xb = s > 0 ? 6.7 : -6; { const xi = s > 0 ? xa + 0.06 : xa, xo = s > 0 ? xb : xb - 0.06; bx(b, hw, xi, 4.2, -5.6, xo, 9.2, 0.98, 3); bx(b, lw, xi, 0, -5.6, xo, 4.2, 0.98, 3); bx(b, pw, xi, -5, -5.6, xo, 0, 0.98, 3); } bx(b, cut, xa + 0.001, -5, 0.98, xb - 0.001, 9.2, 1.1, 2.4); }
  bx(b, lw, -6, 0, -5.6, 6, 4.2, -5.06, 3); bx(b, pw, -6, -5, -5.6, 6, 0, -5.06, 3);
  b.add(quad(V(-6, MUCK, 1), V(6, MUCK, 1), V(6, MUCK, -5), V(-6, MUCK, -5), 3, 1.5), muckM(refs)); b.add(quad(V(-6, -5, 0.99), V(6, -5, 0.99), V(6, MUCK, 0.99), V(-6, MUCK, 0.99), 3, 0.5), col("#5a3f1e"));
  // roof: beams, eaves, the gable's rim
  for (let k = 0; k < 6; k++) bx(b, col("#7a5238"), -6, 8.95, -4.8 + 1.06 * k, 6, 9.2, -4.5 + 1.06 * k); const rt = lam("rooft", () => ({ map: rep(ctex("rooftT", 512, 512, (q) => { q.fillStyle = "#b85c3c"; q.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { q.fillStyle = hash(x + y * 9, 2) > 0.5 ? "#a84f34" : "#c66a46"; q.beginPath(); q.roundRect(x * 64 - (y % 2 ? 32 : 0) + 4, y * 64 - 10, 56, 68, 22); q.fill(); } })), side: THREE.DoubleSide }));
  for (const s of [-1, 1]) b.add(s > 0 ? quad(V(7.5, 8.9, 1.6), V(7.5, 8.9, -6.2), V(0, 14.6, -6.2), V(0, 14.6, 1.6), 4, 4) : quad(V(-7.5, 8.9, -6.2), V(-7.5, 8.9, 1.6), V(0, 14.6, 1.6), V(0, 14.6, -6.2), 4, 4), rt); b.add(tri(V(-7, 9.2, -5.4), V(7, 9.2, -5.4), V(0, 14.4, -5.4)), col("#8a6248")); for (const s of [-1, 1]) line(b, col("#7a5238"), V(s * 7.5, 8.9, 1.5), V(0, 14.6, 1.5), 0.16, 6); bx(b, col("#7a5238"), -7, 9.2, 0.9, 7, 9.5, 1.2);
  // the hall's dressing
  banner(g, "a", 0.0, 7.55, -4.86, 1.0, 2.0, "#b83038", "#f4c84a", 1); banner(g, "b", 1.7, 7.55, -4.86, 1.0, 2.0, "#2f5a8c", "#f6efdc", 0); banner(g, "c", 5.05, 7.55, -4.86, 1.0, 2.0, "#3f7a52", "#f4c84a", 2); bx(b, col("#5e3e30"), 2.55, 4.4, -5, 4.25, 7.1, -4.9); bx(b, col("#8a5a3c"), 2.7, 4.4, -4.9, 4.1, 6.95, -4.84); for (const x of [3.05, 3.4, 3.75]) bx(b, col("#5e3e30"), x - 0.02, 4.4, -4.84, x + 0.02, 6.95, -4.8); b.add(new THREE.SphereGeometry(0.07, 10, 8).translate(2.95, 5.6, -4.76), col("#e8b440"));
  torch(b, g, refs, -5.2, 6.7, -4.85); torch(b, g, refs, 2.42, 6.7, -4.85); torch(b, g, refs, -3.4, 2.6, -4.85); torch(b, g, refs, 3.4, 2.6, -4.85); torch(b, g, refs, 0.9, -1.0, -4.85); torch(b, g, refs, -4.0, -1.0, -4.85);
  for (const [x, y, c, c2] of [[-0.95, 6.1, '#3f8f6a', '#ffc81a'], [2.62, 7.9, '#d9352c', '#fff3de'], [4.2, 7.9, '#4f62a8', '#ffc81a']] as const) Sc.shield(g, x, y, -4.7, 0.72, c, c2); Sc.chandelier(g, 3.4, 8.15, -2.6, 1.7);
  // the lower room: shelves of pots, sacks and barrels on the stubs
  for (const y of [1.5, 2.4]) { bx(b, col("#7a5238"), -1.9, y, -5, 1.9, y + 0.09, -4.55); for (let k = 0; k < 9; k++) { const x = -1.7 + 0.42 * k, h = 0.24 + 0.2 * hash(k, y * 3); b.add(new THREE.CylinderGeometry(0.11, 0.14, h, 10).translate(x, y + 0.09 + h / 2, -4.76), col(["#c2603e", "#d8a858", "#5a7a8c", "#a8483a"][(k * 3 + Math.floor(y)) % 4])); } }
  barrel(b, -5.5, 0, 0.2); barrel(b, -5.5, 0, -1.0);
  stub(b, 4.4, -1, 1); stub(b, 4.4, 1, 2); stub(b, 0, -1, 3); stub(b, 0, 1, 4);
  // the town and the ground on both sides
  for (const s of [-1, 1]) { const xa = s > 0 ? 6.7 : -90, xb = s > 0 ? 90 : -6.7; bx(b, soilM(), xa, -30, -60, xb, -0.3, 1.0, 5); bx(b, grass(), xa, -0.3, -60, xb, 0, 1.12, 6); } bx(b, soilM(), -6.7, -30, -60, 6.7, -5, 1.0, 5);
  for (const [x, z, k] of [[-13, -9, 0], [-20, -13, 1], [-27, -10, 2], [13.4, -10, 3], [20.5, -13, 1], [28, -9, 0]] as const) house(g, x, z, 0, k);
  b.build(g);
  // the two whole floors (each one box of old boards) and the beams that hold them
  for (const [k, y] of [["fu", 4.4], ["fl", 0]] as const) { const z = new THREE.Group(), c = new Batch(); c.add(boxGeo(V(-5.15, y - 0.17, -5), V(5.15, y + 0.03, 1.0), 4, true), oldPl()); for (let i = 0; i < 4; i++) c.add(boxGeo(V(-5.9, y - 0.5, -4.4 + 1.6 * i), V(5.9, y - 0.2, -4.1 + 1.6 * i), 0, true), col(k === "fu" ? "#7a5238" : "#6a4632")); c.build(z); g.add(z); refs.zones[k] = z; }
}
// ---------------- the town: timber houses, the minster on its hill, the provost's house ----------------
const HC: [string, string, string][] = [["#ecdcb8", "#6a4430", "#c0603c"], ["#e4c89c", "#5e3c30", "#a8553a"], ["#f0e4cc", "#744a34", "#b4683c"], ["#dcc8a8", "#644032", "#c27044"]];
const houseT = (k: number) => ctex("hsT" + k, 640, 560, (q) => { const [w, tm] = HC[k % 4]; q.fillStyle = w; q.fillRect(0, 0, 640, 560); q.fillStyle = INK; const bar = (x: number, y: number, ww: number, h: number) => { q.fillStyle = INK; q.fillRect(x - 4, y - 4, ww + 8, h + 8); q.fillStyle = tm; q.fillRect(x, y, ww, h); }; const dia = (x0: number, y0: number, x1: number, y1: number) => { q.strokeStyle = INK; q.lineWidth = 34; q.beginPath(); q.moveTo(x0, y0); q.lineTo(x1, y1); q.stroke(); q.strokeStyle = tm; q.lineWidth = 24; q.stroke(); }; dia(20, 260, 190, 30); dia(620, 260, 450, 30); for (const x of [0, 200, 414, 614]) bar(x, 0, 26, 560); for (const y of [0, 256, 534]) bar(0, y, 640, 26);
  for (const [x, y] of [[270, 90], [60, 340], [270, 340]].slice(0, k % 2 ? 3 : 2)) { q.fillStyle = INK; q.fillRect(x - 8, y - 8, 106, 126); q.fillStyle = "#4a5a78"; q.fillRect(x, y, 90, 110); q.fillStyle = tm; q.fillRect(x + 41, y, 8, 110); q.fillRect(x - 36, y - 4, 30, 118); q.fillRect(x + 96, y - 4, 30, 118); } q.fillStyle = INK; q.fillRect(454, 330, 128, 210); q.fillStyle = "#8a4a34"; q.fillRect(464, 340, 108, 200); q.fillStyle = "#6a3628"; q.fillRect(515, 340, 6, 200); });
function house(g: THREE.Object3D, x: number, z: number, yaw: number, k: number) {
  const b = new Batch(), h = new THREE.Group(), X = 2.9, H = 5.1, P = 8.6, D = 5; b.add(boxGeo(V(-X, 0, -D), V(X, H, 0), 0, false), col(HC[k % 4][0])); plane(h, 2 * X, H, lam("hs" + (k % 4), () => ({ map: houseT(k % 4) })), 0, H / 2, 0.06); const rf = dbl(HC[k % 4][2]);
  b.add(quad(V(-X * 1.15, H - 0.35, 0.5), V(X * 1.15, H - 0.35, 0.5), V(X * 1.15, P, -D / 2), V(-X * 1.15, P, -D / 2)), rf); b.add(quad(V(X * 1.15, H - 0.35, -D - 0.5), V(-X * 1.15, H - 0.35, -D - 0.5), V(-X * 1.15, P, -D / 2), V(X * 1.15, P, -D / 2)), rf); for (const s of [-1, 1]) b.add(tri(V(s * X, H, 0), V(s * X, H, -D), V(s * X, P - 0.15, -D / 2)), dbl(HC[k % 4][0])); bx(b, col("#8a7468"), 1.1, P - 1.7, -D / 2 - 0.3, 1.7, P + 0.5, -D / 2 + 0.3);
  b.build(h); h.position.set(x, 0, z); h.rotation.y = yaw; g.add(h);
}
const Sc = scenery(lam, ctex as never);
const spire = (b: Batch, x: number, y: number, z: number, w: number, h: number, sh: number) => { bx(b, stone("cut"), x - w, y, z - w, x + w, y + h, z + w, 3); bx(b, col("#e4d2b0"), x - w - 0.15, y + h - 0.3, z - w - 0.15, x + w + 0.15, y + h, z + w + 0.15); b.add(new THREE.ConeGeometry(w * 1.55, sh, 4).rotateY(Math.PI / 4).translate(x, y + h + sh / 2, z), col("#4f6e86")); for (const k of [0.45, 0.72]) for (const s of [-0.4, 0.4]) bx(b, col("#4a4258"), x + s * w - 0.16 * w, y + h * k, z + w, x + s * w + 0.16 * w, y + h * (k + 0.13), z + w + 0.1); };
export function buildTown(g: THREE.Group, _refs: Refs) {
  const b = new Batch(); Gq(b, grass(), -300, -200, 300, 120, 0, 7); Gq(b, roadM(), -120, -3.4, 120, 8.4, 0.05, 6); Gq(b, roadM(), -3.2, -16, 3.2, -3.4, 0.04, 6);
  // the hill and the minster
  b.add(new THREE.SphereGeometry(1, 30, 12, 0, 6.2832, 0, Math.PI / 2).scale(34, 9, 20).translate(9, -0.5, -52), col("#8fae5a")); { const x = 9, z = -50, y = 7.6; spire(b, x - 4.6, y, z, 2.0, 13, 9); spire(b, x + 4.6, y, z, 2.0, 13, 9); bx(b, stone("cut"), x - 3, y, z - 14, x + 3, y + 8.6, z + 0.6, 3); b.add(tri(V(x - 3, y + 8.6, z + 0.6), V(x + 3, y + 8.6, z + 0.6), V(x, y + 11.6, z + 0.6)), stone("cut")); b.add(new THREE.CylinderGeometry(1.0, 1.0, 0.2, 20).rotateX(Math.PI / 2).translate(x, y + 6.2, z + 0.7), col("#3f5a8c")); bx(b, col("#6a4030"), x - 1.0, y, z + 0.6, x + 1.0, y + 3.2, z + 0.8); }
  // the provost's house at the end of the lane: the hall upstairs behind three windows
  { const z = -16; bx(b, stone("hall"), -6.6, 0, z - 8, 6.6, 9.4, z, 3); b.add(quad(V(-6.6, 4.2, z + 0.02), V(6.6, 4.2, z + 0.02), V(6.6, 4.34, z + 0.02), V(-6.6, 4.34, z + 0.02)), col("#8a7458")); b.add(quad(V(-7.4, 9.1, z + 0.8), V(7.4, 9.1, z + 0.8), V(7.4, 13.6, z - 4), V(-7.4, 13.6, z - 4)), dbl("#b85c3c")); bx(b, col("#5e3e30"), -1.3, 0, z, 1.3, 3.1, z + 0.14); bx(b, col("#2c2230"), -1.05, 0, z + 0.14, 1.05, 2.85, z + 0.2); for (const x of [-4, 0, 4]) { plane(g, 2.0, 3.0, lam("twin", () => ({ map: ctex("twinT", 256, 384, (q) => { q.fillStyle = INK; q.fillRect(0, 0, 256, 384); q.fillStyle = "#efdcb4"; q.fillRect(6, 6, 244, 372); q.fillStyle = "#d8c298"; q.fillRect(6, 340, 244, 38); q.fillStyle = INK; q.fillRect(28, 28, 200, 316); q.fillStyle = "#3f4a68"; q.fillRect(34, 34, 88, 304); q.fillRect(134, 34, 88, 304); q.fillStyle = "#56648a"; q.fillRect(34, 34, 88, 60); q.fillRect(134, 34, 88, 60); q.fillStyle = "#e4d2b0"; q.fillRect(122, 28, 12, 316); }) })), x, 6.7, z + 0.1); } banner(g, "d", -2.0, 6.6, z + 0.3, 1.1, 2.6, "#b83038", "#f4c84a", 1); banner(g, "e", 2.0, 6.6, z + 0.3, 1.1, 2.6, "#b83038", "#f4c84a", 1); }
  for (const [x, z, k] of [[-11.4, -9, 0], [-18.4, -8, 1], [-25.6, -9.5, 2], [-33, -8, 3], [11.4, -9, 2], [18.6, -8.2, 3], [25.8, -9.6, 0], [33, -8, 1], [-15, -22, 3], [-22, -24, 0], [18, -23, 1], [26, -25, 2]] as const) house(g, x, z, 0, k);
  for (const [x, z, s] of [[-7.6, -6.6, 1.1], [7.8, -6.4, 1.2], [-40, -14, 1.8], [40, -14, 1.8], [-15, 11, 1.4], [17, 12, 1.5]] as const) Sc.tree(g, x, 0, z, s); barrel(b, -6.4, 0, -4.6); barrel(b, -5.6, 0, -4.9); barrel(b, 6.2, 0, -4.7); for (const [x, z, r, h] of [[-90, -160, 90, 22], [70, -190, 120, 30]] as const) b.add(new THREE.SphereGeometry(1, 26, 10, 0, 6.2832, 0, Math.PI / 2).scale(r, h, 50).translate(x, -2, z), col("#9ebd74"));
  Sc.stall(g, -5.6, 0, -2.6, 0.95, "#d9352c", 0); Sc.stall(g, 6.0, 0, -2.4, 0.95, "#4f62a8", 1); Sc.bunting(g, 0, 7.2, -9.4, 17); for (const [x, z, k] of [[-8.6, -5.6, 0], [8.9, -5.4, 1], [-12, 9.6, 2], [12, 10, 0]] as const) Sc.bush(g, x, 0, z, 1.6, k);
  b.build(g);
}
// ---------------- the land they fight over ----------------
const wheatT = () => ctex("wheatT", 1024, 1024, (g, r) => { g.fillStyle = "#e2b750"; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "rgba(196,146,48,.5)" : "rgba(246,212,116,.5)"; g.fillRect(0, i * 64, 1024, 40); } g.strokeStyle = "rgba(168,118,36,.55)"; g.lineWidth = 6; for (let i = 0; i < 260; i++) { const x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 - 12 * r(), y - 34); g.stroke(); } });
const castle = (b: Batch, x: number, z: number, s: number, y: number, roof: string) => { const m = stone("cut"); bx(b, m, x - 7 * s, y, z - 4 * s, x + 7 * s, y + 5 * s, z + 3 * s, 3); for (let i = 0; i < 7; i++) bx(b, m, x + (-6.8 + 2 * i) * s, y + 5 * s, z + 2.4 * s, x + (-5.6 + 2 * i) * s, y + 5.9 * s, z + 3 * s, 3); for (const [dx, h, r] of [[-7, 8.5, 1.7], [7, 7.5, 1.7], [1.5, 12, 2.1]] as const) { b.add(new THREE.CylinderGeometry(r * s, r * s, h * s, 16).translate(x + dx * s, y + (h / 2) * s, z + (dx === 1.5 ? -1 : 2.4) * s), col("#dcc8a2")); b.add(new THREE.ConeGeometry(r * 1.35 * s, 3.4 * s, 16).translate(x + dx * s, y + (h + 1.7) * s, z + (dx === 1.5 ? -1 : 2.4) * s), col(roof)); } bx(b, col("#5a3c34"), x - 1.4 * s, y, z + 3 * s, x + 1.4 * s, y + 3 * s, z + 3.15 * s); };
export function buildField(g: THREE.Group, _refs: Refs) {
  const b = new Batch(), wh = lam("wheat", () => ({ map: rep(wheatT()) })); Gq(b, grass(), -400, -300, 400, 100, 0, 7); Gq(b, wh, -60, -30, -1.4, -2.6, 0.05, 8); Gq(b, wh, 1.4, -30, 60, -2.6, 0.05, 8);
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) for (let j = 0; j < 2; j++) { const x = s * (1.9 + 0.62 * i + 0.3 * hash(i, j)), z = -2.7 - 1.0 * j; b.add(new THREE.ConeGeometry(0.3, 0.9 + 0.25 * hash(i, j + 4), 5).translate(x, 0.45, z), col((i + j) % 2 ? "#e8bc54" : "#d2a040")); }
  for (let i = 0; i < 9; i++) { bx(b, col("#8a5a3c"), -0.08, 0, -26 + 2.7 * i, 0.08, 1.0, -25.84 + 2.7 * i); } for (const y of [0.4, 0.75]) bx(b, col("#a8703c"), -0.05, y, -26, 0.05, y + 0.1, -4.2);
  for (const [x, z, r, h, c] of [[-36, -78, 34, 15, "#8fae5a"], [38, -80, 36, 13, "#9ab862"], [0, -150, 120, 17, "#a8c480"]] as const) b.add(new THREE.SphereGeometry(1, 48, 16, 0, 6.2832, 0, Math.PI / 2).scale(r, h, 22).translate(x, -1, z), z < -100 ? ni("farhill", () => ({ color: c })) : col(c));
  castle(b, -24, -72, 1.0, 11, "#a8443a"); castle(b, 26, -74, 1.0, 9.6, "#4f6e98"); for (const [x, z, s] of [[-11, -22, 1.7], [-15, -26, 2.0], [13, -24, 1.9], [17, -21, 1.5], [-30, -34, 2.2], [30, -36, 2.2]] as const) Sc.tree(g, x, 0, z, s); for (const [x, z, c] of [[-7.6, -9.5, "#d9352c"], [-10.6, -13, "#c98a1c"], [7.8, -9.8, "#3f8f6a"], [10.8, -13, "#4f62a8"]] as const) Sc.tent(g, x, 0, z, 0.9, c); for (const [x, z, k] of [[-3.1, -3.9, 0], [3.3, -3.8, 1], [-4.2, 1.6, 2], [4.0, 1.8, 0]] as const) Sc.bush(g, x, 0, z, 1.2, k); for (const [x, z, k] of [[-1.9, 1.5, 0], [2.1, 1.7, 1], [-0.9, 3.4, 2], [1.2, 3.9, 0], [-2.9, 3.0, 1], [2.9, 0.7, 2]] as const) Sc.flowers(g, x, 0, z, 0.55, k); b.build(g);
}
// ---------------- the monk's desk ----------------
export function buildRooms(g: THREE.Group, refs: Refs) {
  const b = new Batch(), o = 0; NO_BOTTOM.add(b); bx(b, timber(), o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, 2); bx(b, stone("low"), o - 4.6, 0, -4.4, o + 4.6, 5, -4, 3); for (const s of [-1, 1]) bx(b, stone("low"), s > 0 ? 4.6 : -4.8, 0, -4.4, s > 0 ? 4.8 : -4.6, 5, 4.4, 3);
  for (const y of [2.5, 3.2]) { bx(b, col("#6a4030"), -2.6, y, -4, 2.6, y + 0.08, -3.5); for (let k = 0; k < 20; k++) { const h = 0.36 + 0.16 * hash(k, y); bx(b, col(["#a8443a", "#4a6a7c", "#c89a44", "#5a7a52", "#7a4a6a"][Math.floor(hash(k, y + 3) * 5)]), -2.5 + 0.25 * k, y + 0.08, -3.9, -2.29 + 0.25 * k, y + 0.08 + h, -3.55); } }
  bx(b, col("#8a5a3c"), -1.7, 0.78, -3.3, 1.7, 0.9, -1.0); for (const x of [-1.6, 1.45]) for (const z of [-3.2, -1.25]) bx(b, col("#6a4430"), x, 0, z, x + 0.15, 0.78, z + 0.15); bx(b, col("#8a5a3c"), -1.66, 0, -1.12, 1.66, 0.8, -1.04); bx(b, col("#7a4c34"), -0.95, 0.9, -2.75, 0.95, 1.0, -2.45);
  for (const x of [-1.35, 1.35]) { b.add(new THREE.CylinderGeometry(0.06, 0.07, 0.42, 10).translate(x, 1.11, -2.2), col("#f4ead0")); b.add(new THREE.CylinderGeometry(0.14, 0.16, 0.06, 12).translate(x, 0.93, -2.2), col("#c89a44")); refs.nightGlows.push(glow(g, x, 1.41, -2.2, 0.055, [7, 4.4, 1.6])); } b.build(g);
}
// ---------------- things that move ----------------
export type Kind = "board" | "beam" | "ladder" | "stool";
export const vehicle = (kind: Kind, color: string) => {
  const g = new THREE.Group(), b = new Batch(), lights: THREE.Mesh[] = [], wd = col("#a8703c");
  if (kind === "board") { const k = Number(color || 0); for (let i = 0; i < 2; i++) { const L = 1.36 + 0.14 * hash(k, i); b.add(boxGeo(V(-0.49 + 0.5 * i, -0.09, -L), V(-0.03 + 0.5 * i, 0.09, L - 0.2 * hash(k, i + 4)), 0, true), col(["#a8784e", "#9a6c46", "#b48458", "#8e6240"][(k + i) % 4])); } }
  else if (kind === "beam") { b.add(boxGeo(V(-1.7, -0.15, -0.15), V(1.6, 0.15, 0.15), 0, true), col("#7a5238")); b.add(boxGeo(V(1.6, -0.15, -0.15), V(1.95, 0.02, 0.1), 0, true), col("#d8a870")); b.add(boxGeo(V(-2.0, -0.02, -0.1), V(-1.7, 0.15, 0.15), 0, true), col("#d8a870")); }
  else if (kind === "ladder") { for (const s of [-1, 1]) line(b, wd, V(s * 0.26, 0, 0), V(s * 0.26, 6.2, 0), 0.055, 6); for (let k = 1; k < 15; k++) line(b, wd, V(-0.26, 0.4 * k, 0), V(0.26, 0.4 * k, 0), 0.04, 5); }
  else { b.add(boxGeo(V(-0.45, 0.78, -0.35), V(0.45, 0.9, 0.35), 0, true), wd); for (const x of [-0.36, 0.28]) for (const z of [-0.28, 0.2]) b.add(boxGeo(V(x, 0, z), V(x + 0.09, 0.78, z + 0.09), 0, true), col("#7a5238")); }
  b.build(g);
  return { g, lights };
};
/** which floors stand, shot by shot */
export const poseZones = (Z: Record<string, THREE.Object3D>, id: number, t: number) => { const [u, l] = floorsAt(id, t); if (Z.fu) Z.fu.visible = u; if (Z.fl) Z.fl.visible = l; };
