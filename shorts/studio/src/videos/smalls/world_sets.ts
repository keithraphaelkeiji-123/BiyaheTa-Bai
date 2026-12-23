// "Robert Smalls": the world's sets and vehicles (world.ts builds them and poses them per frame). HARB = the water, the
// Charleston quay, the upstream jetty, Fort Sumter; ROOMS = captain's cabin, bedroom, stokehold, Congress; HOUSE = Beaufort.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri } from "./build";
import { ctex, water, planksHD, grassHD, stoneHD, facadeHD } from "./paint";
import { NOINK } from "./ink";
import { JET, FORT, QY, WALL, PAR, DK, UD, PH, ROOM_X } from "./story";

export const col = (c: string) => lam("c" + c, () => ({ color: c }));
export const dbl = (c: string) => lam("d" + c, () => ({ color: c, side: THREE.DoubleSide }));
/** interior batches get no bottom faces (a ceiling with a bottom face would shade the whole room) */
export const NO_BOTTOM = new WeakSet<Batch>();
export const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile, y0 > 0.05 && !NO_BOTTOM.has(b)), m);
/** a box in a local frame (vehicles): always closed underneath */
const tbx = (b: Batch, m: THREE.Material, M: THREE.Matrix4, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0, true), m, M);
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
type HullOpts = { L: number; B: number; deck: number; keel: number; top: string; wale: string; wood: string; bottom: string; stern: THREE.Material };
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

const plankWall = () => lam("plankW", () => ({ map: rep(ctex("plankWT", 512, 512, (g, r) => { g.fillStyle = "#b09672"; g.fillRect(0, 0, 512, 512); for (let x = 0; x < 512; x += 64) { g.fillStyle = r() > 0.5 ? "rgba(255,240,210,.12)" : "rgba(60,36,20,.10)"; g.fillRect(x, 0, 64, 512); g.fillStyle = "rgba(50,28,16,.55)"; g.fillRect(x, 0, 4, 512); for (let k = 0; k < 3; k++) { g.fillStyle = "rgba(70,40,24,.25)"; g.fillRect(x + 12 + r() * 40, r() * 500, 3, 60); } } })) }));
/** wall above the open ceiling: the lens sees over the wall top there; it casts no shadow, so the room stays lit */
const overWall = (g: THREE.Object3D, o: number, c: string) => { plane(g, 9.2, 3, lam("ow" + c, () => ({ color: c })), o, 4.98, -3.9); };
const roomShell = (b: Batch, o: number) => {
  bx(b, lam("floorM", () => ({ map: rep(planksHD()) })), o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, 3); const w = plankWall();
  bx(b, w, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4, 2); bx(b, w, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4, 2); bx(b, w, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4, 2); bx(b, w, o - 4.8, 0, 4.4, o + 4.8, 3.4, 4.6, 2);
  bx(b, col("#7a5638"), o - 4.6, 0.9, -4, o + 4.6, 1.0, -3.92); bx(b, col("#6a4830"), o - 4.6, 0, -4, o + 4.6, 0.16, -3.93); bx(b, col("#5a3c28"), o - 4.8, 3.4, -4.2, o + 4.8, 3.5, 4.6); for (const x of [-2.4, 0.2, 2.8]) bx(b, col("#5a3c28"), o + x - 0.1, 3.16, -4, o + x + 0.1, 3.4, 4.4);
};
/** a night window, frosted at the corners, snow on the sill */
const nightWin = (g: THREE.Group, b: Batch, x: number, y: number) => { plane(g, 1.3, 1.3, lam("frostW", () => ({ emissive: "#ffffff", emissiveIntensity: 0.5, emissiveMap: ctex("frostT", 256, 256, (q, r) => { const gr = q.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#1c2c5c"); gr.addColorStop(1, "#5a7cb4"); q.fillStyle = gr; q.fillRect(0, 0, 256, 256); q.fillStyle = "#e8f0fa"; for (let i = 0; i < 26; i++) { q.beginPath(); q.arc(r() * 256, r() * 256, 2 + 3 * r(), 0, 7); q.fill(); } q.beginPath(); q.moveTo(0, 256); q.lineTo(0, 190); q.quadraticCurveTo(80, 230, 128, 214); q.quadraticCurveTo(190, 200, 256, 226); q.lineTo(256, 256); q.fill(); }), map: ctex("frostT", 256, 256, () => {}) })), x, y, -3.88);
  const f = col("#e8dcc0"); for (const [a, c, d, e] of [[-0.75, -0.75, 0.75, -0.65], [-0.75, 0.65, 0.75, 0.75], [-0.75, -0.65, -0.65, 0.65], [0.65, -0.65, 0.75, 0.65], [-0.035, -0.65, 0.035, 0.65], [-0.65, -0.035, 0.65, 0.035]] as const) bx(b, f, x + a, y + c, -3.92, x + d, y + e, -3.78); for (const s of [-1, 1]) bx(b, col("#b8483a"), x + s * 0.98 - 0.22, y - 0.8, -3.9, x + s * 0.98 + 0.22, y + 0.85, -3.8); bx(b, col("#b8483a"), x - 1.25, y + 0.85, -3.92, x + 1.25, y + 1.02, -3.76); };
const oilLamp = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number, hang = true) => { if (hang) line(b, col("#2a2420"), V(x, y + 0.35, z), V(x, 3.4, z), 0.012, 4); b.add(new THREE.ConeGeometry(0.26, 0.16, 14, 1, true).translate(x, y + 0.28, z), dbl("#3f6a4a")); b.add(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 12).translate(x, y - 0.08, z), col("#c8a040")); refs.nightGlows.push(glow(g, x, y + 0.1, z, 0.085, [8, 5, 2])); };

// ---------------- vehicles ----------------
export type Kind = "planter" | "union" | "muzzle" | "cannon" | "gunbarrel" | "wheel" | "crate" | "lantern" | "furnace";
const DARK = "#2a1622"; // painted ink strips where a shallow trim would only give a broken line
const paddleTex = () => ctex("paddleT", 1024, 1024, (g) => {
  g.fillStyle = "#f2ecdc"; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512);
  g.fillStyle = "#b8452e"; g.beginPath(); g.arc(0, 0, 500, 0, 7); g.fill(); g.fillStyle = "#f2ecdc"; g.beginPath(); g.arc(0, 0, 462, 0, 7); g.fill();
  for (let i = 0; i < 15; i++) { const a = Math.PI + ((i + 0.5) / 15) * Math.PI; g.save(); g.rotate(a); g.fillStyle = "#4a3040"; g.beginPath(); g.moveTo(210, -14); g.lineTo(300, -20); g.lineTo(300, 20); g.lineTo(210, 14); g.fill(); g.restore(); }
  g.fillStyle = "#e0b050"; g.beginPath(); g.arc(0, 0, 180, Math.PI, 0); g.fill(); g.fillStyle = "#b8452e"; g.beginPath(); g.arc(0, 0, 130, Math.PI, 0); g.fill();
  g.fillStyle = "#2a2236"; g.font = "bold 118px serif"; g.textAlign = "center"; g.textBaseline = "middle"; const w = "PLANTER";
  for (let i = 0; i < 7; i++) { g.save(); g.rotate((i - 3) * 0.34); g.fillText(w[i], 0, -382); g.restore(); }
  g.fillStyle = "#d8ccb0"; g.fillRect(-512, 10, 1024, 512); g.fillStyle = "#4a3040"; for (let y = 40; y < 500; y += 70) g.fillRect(-512, y, 1024, 8);
});
/** the Planter: a wooden side-wheel steamer, bow +z, deck at DK, wheelhouse at z 2.8..6.6 */
const planter = (b: Batch) => {
  const L = 44, B = 9, wht = col("#ece4d0"), trim = col("#b8452e"), tim = col("#8a5a34"), drk = col(DARK), glass = col("#3a4a66");
  hull(b, { L, B, deck: DK, keel: -1.6, top: "#26222c", wale: "#d8c8a0", wood: "#3a3038", bottom: "#7a2e26", stern: lam("sternP", () => ({ color: "#26222c", side: THREE.DoubleSide })) });
  // the main deckhouse, its windows and doors, the upper deck and its rail
  bx(b, wht, -3.2, DK, -16, 3.2, UD - 0.2, 8); bx(b, col("#d8c8a8"), -4.2, UD - 0.2, -17, 4.2, UD, 9); bx(b, drk, -3.93, UD - 0.3, -16.7, 3.93, UD - 0.2, 8.7);
  for (let z = -14.5; z < 7; z += 2.4) for (const s of [-1, 1]) { bx(b, glass, s * 3.2 - 0.12, DK + 0.9, z, s * 3.2 + 0.12, DK + 1.9, z + 1.0); }
  for (const x of [-2.1, 2.1]) bx(b, glass, x - 0.5, DK + 0.9, 7.9, x + 0.5, DK + 1.9, 8.12); bx(b, tim, -0.6, DK, 7.9, 0.6, DK + 2.1, 8.12);
  for (const x of [-4.05, 4.05]) for (let z = -16.8; z <= 8.9; z += 2.57) line(b, tim, V(x, DK, z), V(x, UD - 0.2, z), 0.07, 6);
  const post = (x: number, z: number) => line(b, wht, V(x, UD, z), V(x, UD + 0.95, z), 0.045, 6);
  for (const s of [-1, 1]) { for (let z = -16.8; z <= 8.9; z += 1.285) post(s * 4.05, z); line(b, wht, V(s * 4.05, UD + 0.95, -16.8), V(s * 4.05, UD + 0.95, 8.85), 0.05, 6); line(b, wht, V(s * 4.05, UD + 0.5, -16.8), V(s * 4.05, UD + 0.5, 8.85), 0.03, 5); }
  // the front rail is open in the middle: nothing crosses the lens in front of the wheelhouse
  for (const s of [-1, 1]) for (const x of [2.4, 3.2]) post(s * x, 8.85); for (const s of [-1, 1]) line(b, wht, V(s * 2.4, UD + 0.95, 8.85), V(s * 4.05, UD + 0.95, 8.85), 0.05, 6);
  // the wheelhouse: low walls, corner posts, a roof, open all round
  bx(b, tim, -1.75, UD, 2.6, 1.75, PH, 6.6);
  bx(b, wht, -1.75, PH, 6.36, 1.75, PH + 0.82, 6.5); for (const s of [-1, 1]) bx(b, wht, s * 1.68 - 0.07, PH, 2.7, s * 1.68 + 0.07, PH + 0.82, 6.5);
  bx(b, trim, -1.82, PH + 0.82, 6.3, 1.82, PH + 0.92, 6.58); for (const s of [-1, 1]) bx(b, trim, s * 1.68 - 0.14, PH + 0.82, 2.7, s * 1.68 + 0.14, PH + 0.92, 6.4);
  for (const [x, z] of [[-1.68, 6.43], [1.68, 6.43], [-1.68, 2.75], [1.68, 2.75]] as const) bx(b, wht, x - 0.07, PH + 0.9, z - 0.07, x + 0.07, PH + 3.1, z + 0.07);
  bx(b, col("#c8b896"), -2.1, PH + 3.1, 2.3, 2.1, PH + 3.3, 6.75); bx(b, trim, -2.2, PH + 3.3, 2.2, 2.2, PH + 3.4, 6.85); for (const z of [3.2, 4.2, 5.2, 6.1]) bx(b, tim, -1.95, PH + 2.92, z - 0.07, 1.95, PH + 3.1, z + 0.07);
  // the whistle on its pipe, the tall stack with its crown, the paddle boxes, masts and the flagstaffs
  b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8).translate(0.9, PH + 3.8, 3.2), col("#c8a040")); b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10).translate(0.9, PH + 4.35, 3.2), col("#e0b850"));
  b.add(new THREE.CylinderGeometry(0.72, 0.8, 9.4, 20).translate(0, UD + 4.7, -3.2), col("#2c2830")); b.add(new THREE.CylinderGeometry(1.05, 0.72, 0.8, 20).translate(0, UD + 9.6, -3.2), col("#3a343c")); b.add(new THREE.CylinderGeometry(0.84, 0.84, 0.34, 20).translate(0, UD + 6.6, -3.2), trim);
  for (const s of [-1, 1]) for (const dz of [-3.6, 2.2]) line(b, col("#2a2420"), V(0, UD + 8.2, -3.2), V(s * 3.9, UD + 0.4, -3.2 + dz), 0.025);
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(3.5, 3.5, 2.0, 40, 1, true).rotateZ(Math.PI / 2).translate(s * 5.35, 1.7, -4.2), dbl("#e4d8be"));
    b.add(new THREE.CircleGeometry(3.5, 40).rotateY((s * Math.PI) / 2).translate(s * 6.36, 1.7, -4.2), lam("paddleM", () => ({ map: paddleTex() })));
    b.add(new THREE.CircleGeometry(3.5, 40).rotateY((-s * Math.PI) / 2).translate(s * 4.36, 1.7, -4.2), col("#e4d8be"));
    b.add(new THREE.TorusGeometry(3.5, 0.09, 8, 48).rotateY(Math.PI / 2).translate(s * 6.36, 1.7, -4.2), trim);
    bx(b, tim, s * 5.35 - 1.05, DK - 0.35, -9.2, s * 5.35 + 1.05, DK + 0.06, -7.4); bx(b, tim, s * 5.35 - 1.05, DK - 0.35, -1.0, s * 5.35 + 1.05, DK + 0.06, 0.8);
  }
  line(b, col("#c8a060"), V(0, DK, 20.4), V(0, DK + 6.6, 20.4), 0.09, 8); b.add(new THREE.SphereGeometry(0.14, 10, 8).translate(0, DK + 6.7, 20.4), col("#e0b850"));
  line(b, col("#c8a060"), V(0, DK, -21), V(0, DK + 6, -22.2), 0.07, 8);
  // the bow pivot gun is a vehicle; coils, a hatch, bitts
  bx(b, tim, -1.1, DK, 8.9, 1.1, DK + 0.28, 10.2); for (const [x, z] of [[2.9, 9.4], [-2.8, 15.6]] as const) for (const k of [0, 1]) b.add(new THREE.TorusGeometry(0.34 - 0.04 * k, 0.08, 6, 16).rotateX(Math.PI / 2).translate(x, DK + 0.09 + 0.13 * k, z), col("#d0b078"));
};
/** the Union warship: a black sailing clipper, white gun strip, three masts with furled sails; bow +z, gun ports both sides */
const PORTS = [-12, -7, -2, 3, 8, 13];
const union = (b: Batch) => {
  const L = 48, B = 9.5, deck = 3.0;
  const { wOf } = hull(b, { L, B, deck, keel: -2.4, top: "#1e1c26", wale: "#ece4d0", wood: "#1e1c26", bottom: "#5a3a2a", stern: lam("sternU", () => ({ color: "#1e1c26", side: THREE.DoubleSide })) });
  for (const z of PORTS) for (const s of [-1, 1]) { const w = wOf((z + L / 2) / L) + 0.06; bx(b, col("#ece4d0"), s * w - 0.1, 1.5, z - 0.85, s * w + 0.1, 2.75, z + 0.85); bx(b, col("#16121c"), s * w - 0.2, 1.65, z - 0.65, s * w + 0.2, 2.6, z + 0.65); bx(b, col("#8a2e26"), s * w - 0.05, 2.75, z - 0.68, s * (w + 0.75), 2.85, z + 0.68); }
  for (const [z, hh] of [[13, 24], [0, 27], [-13, 22]] as const) {
    line(b, col("#b88a50"), V(0, deck, z), V(0, deck + hh, z), 0.24, 10);
    for (const [k, w] of [[0.36, 7.2], [0.6, 5.6], [0.82, 3.8]] as const) { const y = deck + hh * k; b.add(new THREE.CylinderGeometry(0.1, 0.1, 2 * w, 8).rotateZ(Math.PI / 2).translate(0, y, z + 0.32), col("#6a4a30")); b.add(new THREE.CapsuleGeometry(0.3, 2 * w - 1.4, 5, 12).rotateZ(Math.PI / 2).translate(0, y + 0.32, z + 0.4), col("#f0e8d4")); for (let q = -3; q <= 3; q++) bx(b, col("#b8a888"), (q * w) / 3.6 - 0.05, y + 0.0, z + 0.08, (q * w) / 3.6 + 0.05, y + 0.66, z + 0.74); }
    const s0 = (z + L / 2) / L; for (const s of [-1, 1]) for (const dz of [-1.7, -0.6, 0.5]) line(b, col("#2a2226"), V(0, deck + hh * 0.72, z), V(s * wOf(s0) * 0.97, deck + 0.7, z + dz - 0.4), 0.035);
  }
  line(b, col("#b88a50"), V(0, deck + 0.9, L / 2 - 1), V(0, deck + 4.4, L / 2 + 9), 0.2, 8); line(b, col("#2a2226"), V(0, deck + 4.2, L / 2 + 8.6), V(0, deck + 17, 13), 0.03); line(b, col("#2a2226"), V(0, deck + 17, 13), V(0, deck + 19, 0), 0.03);
  bx(b, col("#e8dcc0"), -2.6, deck, -21, 2.6, deck + 1.9, -15.5); line(b, col("#b88a50"), V(0, deck, -22.6), V(0, deck + 6.4, -23.8), 0.08, 8);
  for (const s of [-1, 1]) for (let z = -20; z < 18; z += 2.4) bx(b, col("#5a3a26"), s * 3.6 - 0.06, deck, z, s * 3.6 + 0.06, deck + 0.5, z + 0.12);
};
/** a cannon tube along +z, its breech at z -1.1 */
const tube = (b: Batch, y: number, s: number, c: string) => { const m = col(c), A = (g: THREE.BufferGeometry) => b.add(g.translate(0, y, 0), m); A(new THREE.CylinderGeometry(0.17 * s, 0.3 * s, 2.7 * s, 20).rotateX(Math.PI / 2).translate(0, 0, 0.3 * s)); A(new THREE.CylinderGeometry(0.33 * s, 0.33 * s, 0.5 * s, 20).rotateX(Math.PI / 2).translate(0, 0, -0.9 * s)); A(new THREE.TorusGeometry(0.2 * s, 0.055 * s, 8, 20).translate(0, 0, 1.62 * s)); A(new THREE.SphereGeometry(0.13 * s, 12, 10).translate(0, 0, -1.28 * s)); b.add(new THREE.CircleGeometry(0.115 * s, 18).translate(0, y, 1.66 * s), col("#0c0a10")); A(new THREE.CylinderGeometry(0.09 * s, 0.09 * s, 0.84 * s, 12).rotateZ(Math.PI / 2)); };
export const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), lights: THREE.Mesh[] = [];
  const box = (c: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0, true), col(c));
  if (kind === "planter") planter(b);
  else if (kind === "union") union(b);
  else if (kind === "muzzle") tube(b, 0, 1.15, paint || "#2e2c36");
  else if (kind === "gunbarrel") tube(b, 0, 1.0, paint || "#3a3842");
  else if (kind === "cannon") { // on a wooden naval carriage with four trucks
    tube(b, 0.92, 1.0, paint || "#3a3842"); for (const s of [-1, 1]) { box("#8a4a2c", s * 0.4 - 0.09, 0.2, -1.3, s * 0.4 + 0.09, 0.62, 0.9); box("#8a4a2c", s * 0.4 - 0.09, 0.62, -0.5, s * 0.4 + 0.09, 0.88, 0.5); for (const z of [-1.0, 0.6]) b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 16).rotateZ(Math.PI / 2).translate(s * 0.56, 0.22, z), col("#4a2c1c")); } box("#6a3822", -0.36, 0.26, -1.2, 0.36, 0.42, 0.8);
  } else if (kind === "wheel") { // the ship's wheel, centred, facing z: world.ts rolls it
    b.add(new THREE.TorusGeometry(0.5, 0.05, 10, 36), col("#8a4e28")); b.add(new THREE.TorusGeometry(0.34, 0.03, 8, 30), col("#b87a40")); b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 16).rotateX(Math.PI / 2), col("#d8a840"));
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; line(b, col("#a06434"), V(0.08 * Math.cos(a), 0.08 * Math.sin(a), 0), V(0.72 * Math.cos(a), 0.72 * Math.sin(a), 0), 0.028, 8); b.add(new THREE.SphereGeometry(0.045, 8, 6).translate(0.72 * Math.cos(a), 0.72 * Math.sin(a), 0), col("#8a4e28")); }
  } else if (kind === "crate") { box("#a87a4a", -0.45, 0, -0.45, 0.45, 0.8, 0.45); for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) box("#7a5430", x - 0.06, 0, z - 0.06, x + 0.06, 0.84, z + 0.06); box("#7a5430", -0.5, 0.34, -0.5, 0.5, 0.46, 0.5); }
  else if (kind === "lantern") { line(b, col("#6a5020"), V(0, 0, 0), V(0, -0.24, 0), 0.012); b.add(new THREE.ConeGeometry(0.13, 0.12, 10).translate(0, -0.28, 0), col("#b8862a")); b.add(new THREE.CylinderGeometry(0.1, 0.11, 0.05, 10).translate(0, -0.6, 0), col("#b8862a")); for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.78; line(b, col("#b8862a"), V(0.09 * Math.cos(a), -0.33, 0.09 * Math.sin(a)), V(0.09 * Math.cos(a), -0.58, 0.09 * Math.sin(a)), 0.01, 4); }
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10).translate(0, -0.46, 0), glowM(8, 4.8, 1.7)); gl.layers.set(NOINK); g.add(gl); lights.push(gl); }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } }); for (const l of lights) l.castShadow = false;
  return { g, lights };
};

// ---------------- HARBOUR ----------------
const qPlank = () => lam("qPl", () => ({ map: rep(planksHD()) }));
const brickM = (k: string, a: string, m: string) => lam("bk" + k, () => ({ map: rep(ctex("bkT" + k, 512, 512, (g, r) => { g.fillStyle = m; g.fillRect(0, 0, 512, 512); for (let row = 0; row < 16; row++) for (let i = -1; i < 9; i++) { g.fillStyle = a; g.fillRect(i * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 28); g.fillStyle = `rgba(${r() > 0.5 ? "255,220,180" : "60,20,20"},${r() * 0.16})`; g.fillRect(i * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 28); } })) }));
/** one bay of Fort Sumter's wall: brick, two tiers of arched gun rooms, a stone band (12 m x 12 m) */
const fortTex = () => ctex("fortT", 1024, 1024, (g, r) => {
  g.fillStyle = "#9c6a56"; g.fillRect(0, 0, 1024, 1024);
  for (let row = 0; row < 48; row++) for (let i = -1; i < 17; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "240,190,150" : "60,24,30"},${r() * 0.2})`; g.fillRect(i * 64 + (row % 2) * 32, row * 21.3, 62, 19); }
  g.strokeStyle = "rgba(60,30,36,.4)"; g.lineWidth = 2; for (let row = 0; row < 48; row++) { g.beginPath(); g.moveTo(0, row * 21.3); g.lineTo(1024, row * 21.3); g.stroke(); }
  g.fillStyle = "#c8ac94"; g.fillRect(0, 480, 1024, 40); g.fillRect(0, 0, 1024, 46); g.fillStyle = "#3a2430"; g.fillRect(0, 520, 1024, 9); g.fillRect(0, 46, 1024, 9);
  for (const y of [330, 850]) for (const x of [256, 768]) { g.fillStyle = "#c8ac94"; g.beginPath(); g.arc(x, y - 60, 128, Math.PI, 0); g.lineTo(x + 128, y + 90); g.lineTo(x - 128, y + 90); g.fill(); g.strokeStyle = "#3a2430"; g.lineWidth = 9; g.stroke(); g.fillStyle = "#241822"; g.beginPath(); g.arc(x, y - 60, 92, Math.PI, 0); g.lineTo(x + 92, y + 90); g.lineTo(x - 92, y + 90); g.fill(); g.fillStyle = "#4a4854"; g.beginPath(); g.arc(x, y + 24, 36, 0, 7); g.fill(); g.fillStyle = "#0c0a10"; g.beginPath(); g.arc(x, y + 24, 20, 0, 7); g.fill(); }
});
const litWin = (g: THREE.Group, x: number, y: number, z: number, w: number, h: number, ry: number) => { const m = plane(g, w, h, lam("litW", () => ({ color: "#ffd27a", emissive: "#ffb04a", emissiveIntensity: 1.1 })), x, y, z, ry); return m; };
export function buildHarbour(g: THREE.Group, refs: Refs) {
  // one group per place: only the place in shot is drawn (world.ts), so nothing far away can shimmer on the horizon
  const root = g, zoneOf = (k: string) => { const q = new THREE.Group(); root.add(q); refs.zones[k] = q; return q; };
  let b = new Batch(); const E = 1500, Z1 = 2600;
  const wt = rep(water()); wt.repeat.set(1, 1); refs.waterTex.push(wt);
  b.add(quad(V(-E, 0, Z1), V(E, 0, Z1), V(E, 0, -E), V(-E, 0, -E), 130, 178), lam("seaS", () => ({ map: wt })));
  const pile = (x: number, z: number, y = QY + 0.7) => { b.add(new THREE.CylinderGeometry(0.2, 0.22, y + 1.5, 10).translate(x, (y - 1.5) / 2, z), col("#5a4030")); b.add(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 10).translate(x, y, z), col("#d8ccb0")); };
  b.build(g); b = new Batch(); g = zoneOf("city");
  // ---- the city quay along z, warehouses and town houses behind, a white steeple
  bx(b, qPlank(), 7, -1.2, -70, 24, QY, 80, 3); bx(b, col("#4a3226"), 6.75, QY - 0.4, -70, 7, QY + 0.06, 80); bx(b, brickM("st", "#b0a090", "#8a7c70"), 24, -1, -160, 400, QY, 170, 4);
  for (let z = -66; z < 80; z += 8) pile(6.35, z);
  const hs: [number, number, number, string, string][] = [[-58, 15, 11, "#e8b8a0", "#4a6a5a"], [-41, 13, 9.5, "#f0dca8", "#3a5a4a"], [-26, 16, 8, "", ""], [-8, 13, 11.5, "#f0c8b0", "#3a4a6a"], [7, 14, 10, "#dce4d0", "#6a4a3a"], [23, 17, 8, "", ""], [42, 13, 11, "#f0d890", "#4a5a7a"], [57, 15, 10, "#e8c0b0", "#3a5a4a"]];
  hs.forEach(([z, w, hh, wall, shut], i) => { const x = 26 + (i % 2) * 1.2; bx(b, wall ? col(wall) : brickM("wh", "#a85a42", "#d8b898"), x, QY, z, x + 12, QY + hh, z + w, 3);
    b.add(quad(V(x - 0.12, QY, z), V(x - 0.12, QY, z + w), V(x - 0.12, QY + hh, z + w), V(x - 0.12, QY + hh, z)), lam("cf" + i, () => ({ map: facadeHD("cf" + i, w, hh, { wall: wall || "#a85a42", shutter: shut || "#3a4a3a", door: true, brick: !wall }) })));
    bx(b, col("#f0e8d8"), x - 0.45, QY + hh, z - 0.2, x + 12, QY + hh + 0.55, z + w + 0.2); bx(b, col(DARK), x - 0.35, QY + hh - 0.14, z - 0.1, x, QY + hh, z + w + 0.1);
    const rf = new THREE.CylinderGeometry(0.01, 7.6, 2.6, 4, 1).rotateY(Math.PI / 4).scale(1, 1, w / 10.4).translate(x + 6, QY + hh + 1.85, z + w / 2); b.add(rf, col(["#6a5a6a", "#8a4a3a", "#5a6470"][i % 3])); bx(b, col("#a85a42"), x + 3, QY + hh + 0.5, z + 1.6, x + 4, QY + hh + 3.4, z + 2.6); });
  { const x = 62, z = -14, w = col("#f6f0e2"); bx(b, w, x - 4, QY, z - 4, x + 4, QY + 19, z + 4); bx(b, w, x - 3.2, QY + 19, z - 3.2, x + 3.2, QY + 26, z + 3.2); b.add(new THREE.CylinderGeometry(2.4, 2.8, 6, 8).translate(x, QY + 29, z), w); b.add(new THREE.ConeGeometry(2.5, 13, 8).translate(x, QY + 38.5, z), col("#e8e0d0")); b.add(new THREE.SphereGeometry(0.4, 10, 8).translate(x, QY + 45.2, z), col("#e0b850")); for (const y of [QY + 18.6, QY + 25.6]) bx(b, col("#d8ccb4"), x - 4.4, y, z - 4.4, x + 4.4, y + 0.6, z + 4.4); b.add(new THREE.CircleGeometry(1.5, 28).rotateY(-Math.PI / 2).translate(x - 3.35, QY + 22.6, z), col("#3a3444")); }
  for (let i = 0; i < 22; i++) { const z = -140 + i * 14, hh = 8 + 6 * hash(i, 4), x = 78 + 20 * hash(i, 5); bx(b, col(["#d8a890", "#e0cc9c", "#c08a70", "#c8ccb8"][i % 4]), x, QY, z, x + 14, QY + hh, z + 12); bx(b, col("#6a5460"), x - 0.4, QY + hh, z - 0.4, x + 14, QY + hh + 1.2, z + 12.4); }
  // cotton bales, barrels, crates and lamps on the quay
  const bale = (x: number, y: number, z: number, r = 0) => { b.add(boxGeo(V(-0.75, 0, -0.5), V(0.75, 0.9, 0.5), 0, true).rotateY(r).translate(x, y, z), col("#f0e6cc")); for (const k of [-0.42, 0, 0.42]) b.add(boxGeo(V(k - 0.04, -0.01, -0.53), V(k + 0.04, 0.93, 0.53), 0, true).rotateY(r).translate(x, y, z), col("#8a6a44")); };
  const barrel = (x: number, y: number, z: number) => { b.add(new THREE.CylinderGeometry(0.34, 0.34, 0.95, 16).translate(x, y + 0.475, z), col("#9a6a3c")); b.add(new THREE.CylinderGeometry(0.4, 0.4, 0.4, 16).translate(x, y + 0.475, z), col("#a87444")); for (const k of [0.15, 0.8]) b.add(new THREE.CylinderGeometry(0.37, 0.37, 0.08, 16).translate(x, y + k, z), col("#4a4048")); };
  for (const [z, x] of [[-20, 17], [2, 18.5], [24, 18], [46, 17]] as const) { for (let i = 0; i < 3; i++) bale(x, QY, z + i * 1.12); for (let i = 0; i < 2; i++) bale(x, QY + 0.92, z + 0.56 + i * 1.12); barrel(x - 2.0, QY, z + 0.3); barrel(x - 2.2, QY, z + 1.3); }
  for (const z of [-30, -6, 18.5, 42]) { line(b, col("#2a2630"), V(20.6, QY, z), V(20.6, QY + 3.4, z), 0.08, 8); b.add(new THREE.CylinderGeometry(0.24, 0.16, 0.45, 6).translate(20.6, QY + 3.65, z), dbl("#2a2630")); b.add(new THREE.ConeGeometry(0.32, 0.22, 6).translate(20.6, QY + 3.98, z), col("#2a2630")); refs.nightGlows.push(glow(g, 20.6, QY + 3.65, z, 0.17, [8, 4.8, 1.8])); }
  for (const [z, y] of [[-37, 5.8], [-2, 5.6], [10, 5.6], [45, 5.6]] as const) refs.nightGlows.push(litWin(g, 25.6, QY + y - 1.0, z, 0.9, 1.3, -Math.PI / 2));
  // the gangplank (city) and the derrick's foot stay clear of the deck; a second one at the jetty
  const plank = (x: number) => { const p = new THREE.BoxGeometry(4.3, 0.12, 1.5).rotateZ(-0.1).translate(x + 5.6, 1.92, 12); b.add(p, col("#a87a4a")); for (let k = 0; k < 6; k++) b.add(new THREE.BoxGeometry(0.1, 0.06, 1.5).rotateZ(-0.1).translate(x + 3.9 + k * 0.7, 2.18 - 0.07 * k, 12), col("#6a4a30")); }; plank(0);
  b.build(g); b = new Batch(); g = zoneOf("jetty"); plank(JET);
  // ---- the upstream jetty: planks on piles, reeds and a wooded shore
  bx(b, qPlank(), JET + 7, QY - 0.3, 9, JET + 60, QY, 15, 3); bx(b, col("#4a3226"), JET + 7, QY - 0.55, 8.9, JET + 60, QY - 0.3, 15.1); for (let x = 7.5; x < 60; x += 5) for (const z of [8.8, 15.2]) pile(JET + x, z, QY + 0.8);
  for (const z of [8.8, 15.2]) line(b, col("#c8a870"), V(JET + 7.5, QY + 0.62, z), V(JET + 57.5, QY + 0.62, z), 0.04, 5);
  b.add(new THREE.SphereGeometry(60, 24, 12, 0, 6.3, 0, 1.57).scale(1, 0.09, 2.2).translate(JET + 98, -0.6, 12), col("#5a7048")); for (let i = 0; i < 24; i++) { const x = JET + 52 + 26 * hash(i, 1), z = -60 + i * 6.2; if (Math.abs(z - 12) < 4) continue; line(b, col("#5a4438"), V(x, 0, z), V(x, 6, z), 0.4, 7); for (const [dx, dy, dz, r] of [[0, 8, 0, 3.4], [-1.6, 6.6, 1.6, 2.4], [1.4, 6.8, -1.8, 2.5]] as const) b.add(new THREE.IcosahedronGeometry(r, 2).scale(1, 0.8, 1).translate(x + dx, dy, z + dz), col(["#4a7048", "#58804e", "#406444"][i % 3])); }
  line(b, col("#2a2630"), V(JET + 14, QY, 14.7), V(JET + 14, QY + 2.7, 14.7), 0.06, 6); refs.nightGlows.push(glow(g, JET + 14, QY + 2.85, 14.7, 0.15, [8, 4.8, 1.8]));
  b.build(g); b = new Batch(); g = zoneOf("fort");
  // ---- Fort Sumter: a brick wall out of the sea, a parapet walk, cannon on top, a flag
  const F = FORT + WALL, fm = lam("fortM", () => ({ map: rep(fortTex()) })), stone = col("#8a7468"), Y0 = 0.7;
  const face = (x0: number, z0: number, x1: number, z1: number) => { const L = Math.hypot(x1 - x0, z1 - z0); b.add(quad(V(x0, Y0, z0), V(x1, Y0, z1), V(x1, PAR, z1), V(x0, PAR, z0), L / 12, 1), fm); };
  face(F, -36, F, 36); face(F + 34, -58, F, -36); face(F, 36, F + 34, 58);
  bx(b, col("#8c6656"), F + 0.0, PAR - 0.3, -36, F + 7, PAR, 36); // the walk
  bx(b, col("#a87a64"), F - 0.05, PAR, -36, F + 0.55, PAR + 0.8, 36); bx(b, col("#c8ac94"), F - 0.3, PAR + 0.8, -36.2, F + 0.75, PAR + 1.0, 36.2); bx(b, col(DARK), F - 0.12, PAR + 0.66, -36, F - 0.04, PAR + 0.8, 36);
  bx(b, col("#9a7060"), F + 7, PAR - 3, -36, F + 24, PAR + 3.6, 36); for (let i = 0; i < 7; i++) { bx(b, col("#241822"), F + 6.86, PAR, -31 + i * 10, F + 7.1, PAR + 2.3, -29.2 + i * 10); } bx(b, col("#c8ac94"), F + 6.6, PAR + 3.6, -36.2, F + 24.4, PAR + 4.0, 36.2); bx(b, col(DARK), F + 6.8, PAR + 3.46, -36, F + 7.02, PAR + 3.6, 36);
  for (let i = 0; i < 60; i++) { const z = -40 + i * 1.36, s = 0.8 + 1.0 * hash(i, 7); b.add(new THREE.DodecahedronGeometry(s, 0).scale(1.2, 0.6, 1).rotateY(i).translate(F - 0.8 - 1.4 * hash(i, 8), 0.2, z), i % 3 ? stone : col("#746058")); }
  line(b, col("#d8c8a0"), V(F + 12, PAR + 4, 6), V(F + 12, PAR + 17, 6), 0.14, 8);
  for (const z of [-20, 3.4, 24]) { bx(b, col("#2a2630"), F + 6.6, PAR + 2.55, z - 0.05, F + 6.95, PAR + 2.62, z + 0.05); refs.nightGlows.push(glow(g, F + 6.6, PAR + 2.4, z, 0.14, [8, 4.8, 1.8])); }
  // two more low forts and the far shore, as dark shapes on the skyline
  for (const [x, z] of [[-60, 210], [90, 260], [-120, 40]] as const) { bx(b, col("#7a5c56"), FORT + x - 16, 0, z - 10, FORT + x + 16, 6, z + 10); bx(b, col("#a88a78"), FORT + x - 16.5, 6, z - 10.5, FORT + x + 16.5, 7, z + 10.5); refs.nightGlows.push(glow(g, FORT + x + 8, 8, z - 10.8, 0.3, [8, 4.8, 1.8])); }
  for (const [x, z, s] of [[-300, -240, 90], [300, 420, 120], [-260, 330, 110]] as const) b.add(new THREE.SphereGeometry(s, 20, 10, 0, 6.3, 0, 1.57).scale(1.4, 0.1, 1.2).translate(FORT + x, -0.8, z), col("#4a5a4e"));
  b.build(g);
}

// ---------------- ROOMS ----------------
export const FORTS: [number, number, string][] = [[300, 180, "JOHNSON"], [560, 250, "SUMTER"], [700, 140, "MOULTRIE"], [640, 420, "WAGNER"], [820, 330, "BEAUREGARD"]];
const flagUS = () => ctex("flUS", 512, 320, (g) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4eedf" : "#c23a34"; g.fillRect(0, (i * 320) / 13, 512, 320 / 13 + 1); } g.fillStyle = "#2c3f74"; g.fillRect(0, 0, 210, 172); g.fillStyle = "#fff"; for (let y = 0; y < 5; y++) for (let x = 0; x < 7 - (y % 2); x++) { g.beginPath(); g.arc(20 + x * 28 + (y % 2) * 14, 20 + y * 33, 7, 0, 7); g.fill(); } });
export function buildRooms(g: THREE.Group, refs: Refs) {
  const b = new Batch(); NO_BOTTOM.add(b);
  { const o = ROOM_X[0]; roomShell(b, o); overWall(g, o, "#5a3c28"); // the captain's cabin: a chart table, a wall clock, pegs, a bunk, a porthole, a sea chest
    bx(b, col("#8a5a36"), o - 1.1, 0.72, -0.62, o + 1.1, 0.8, 0.6); for (const x of [-1.0, 1.0]) for (const z of [-0.54, 0.5]) bx(b, col("#6a4226"), o + x - 0.05, 0, z - 0.05, o + x + 0.05, 0.72, z + 0.05);
    b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 32).rotateX(Math.PI / 2).translate(o + 0.85, 2.35, -3.9), col("#a86a34")); plane(g, 0.6, 0.6, lam("clk", () => ({ map: ctex("clkT", 512, 512, (q) => { q.fillStyle = "#a86a34"; q.fillRect(0, 0, 512, 512); q.fillStyle = "#fbf4e0"; q.beginPath(); q.arc(256, 256, 236, 0, 7); q.fill(); q.strokeStyle = "#2a2230"; q.lineWidth = 10; q.stroke(); q.fillStyle = "#2a2230"; q.font = "bold 54px serif"; q.textAlign = "center"; q.textBaseline = "middle"; ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((s, i) => q.fillText(s, 256 + 182 * Math.sin((i * Math.PI) / 6), 256 - 182 * Math.cos((i * Math.PI) / 6))); q.lineCap = "round"; q.lineWidth = 20; q.beginPath(); q.moveTo(256, 256); q.lineTo(366, 256); q.stroke(); q.lineWidth = 13; q.beginPath(); q.moveTo(256, 256); q.lineTo(256, 104); q.stroke(); q.beginPath(); q.arc(256, 256, 18, 0, 7); q.fill(); }) })), o + 0.85, 2.35, -3.72);
    bx(b, col("#6a4226"), o - 1.5, 2.12, -4, o - 0.1, 2.24, -3.86); for (const x of [-1.25, -0.8, -0.35]) line(b, col("#c8a040"), V(o + x, 2.18, -3.9), V(o + x, 2.24, -3.68), 0.025, 6);
    nightWin(g, b, o + 2.9, 1.9); bx(b, col("#7a5030"), o - 4.5, 0.5, -3.9, o - 2.2, 0.62, -2.5); bx(b, col("#5a7a9a"), o - 4.45, 0.62, -3.85, o - 2.25, 0.84, -2.55); bx(b, col("#f2ead8"), o - 4.4, 0.84, -3.8, o - 3.8, 1.0, -2.6);
    bx(b, col("#7a4a2a"), o + 1.6, 0, -3.7, o + 2.9, 0.6, -3.0); bx(b, col("#c8a040"), o + 2.15, 0.36, -3.02, o + 2.35, 0.56, -2.94);
    b.add(new THREE.CylinderGeometry(0.07, 0.09, 0.08, 12).translate(o + 0.8, 0.84, -0.4), col("#c8a040")); oilLamp(b, g, refs, o - 0.75, 2.45, -2.1); }
  { const o = ROOM_X[1]; roomShell(b, o); overWall(g, o, "#5a3c28"); // a bedroom ashore: a four-poster, a night stand, a window, boots
    const w = col("#7a4a2a"); for (const [x, z, y] of [[-1.05, -3.7, 2.3], [1.05, -3.7, 2.3], [-1.05, -1.3, 1.5], [1.05, -1.3, 1.5]] as const) { b.add(new THREE.CylinderGeometry(0.06, 0.07, y, 10).translate(o + x, y / 2, z), w); b.add(new THREE.SphereGeometry(0.1, 12, 10).translate(o + x, y + 0.06, z), w); }
    bx(b, w, o - 1.05, 0.5, -3.75, o + 1.05, 1.6, -3.66); bx(b, w, o - 1.05, 0.35, -1.35, o + 1.05, 0.9, -1.27); bx(b, col("#f4eee0"), o - 1.0, 0.4, -3.65, o + 1.0, 0.68, -1.36);
    b.add(new THREE.CapsuleGeometry(0.2, 0.9, 6, 14).rotateZ(Math.PI / 2).translate(o, 0.92, -3.3), col("#ffffff")); b.add(new THREE.CapsuleGeometry(0.34, 1.0, 8, 24).rotateX(Math.PI / 2).scale(2.5, 0.75, 1).translate(o, 0.72, -2.15), col("#4a6aa0")); bx(b, col("#f4eee0"), o - 0.9, 0.93, -2.78, o + 0.9, 1.0, -2.45);
    bx(b, col("#8a5a34"), o + 1.4, 0, -3.8, o + 2.1, 0.85, -3.2); nightWin(g, b, o - 2.6, 1.95); oilLamp(b, g, refs, o + 1.75, 1.2, -3.45, false); bx(b, col("#b0503c"), o - 2, 0.0, -1.0, o + 2, 0.05, 1.2);
    for (const x of [-0.25, 0.05]) { bx(b, col("#2a2228"), o + x, 0.05, -0.6, o + x + 0.2, 0.55, -0.4); bx(b, col("#2a2228"), o + x, 0.05, -0.4, o + x + 0.2, 0.2, -0.15); } }
  { const o = ROOM_X[2]; overWall(g, o, "#3a3238"); bx(b, col("#5a4a44"), o - 4.6, -0.2, -4, o + 4.6, 0, 4.4); const ir = col("#4c4450"); bx(b, ir, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4); bx(b, ir, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4); bx(b, ir, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4); bx(b, col("#3a3238"), o - 4.8, 3.4, -4.2, o + 4.8, 3.5, 4.6); // the stokehold: a great boiler front, two fire doors, coal
    b.add(new THREE.CylinderGeometry(1.75, 1.75, 1.2, 40).rotateX(Math.PI / 2).translate(o, 1.7, -3.4), col("#38343e")); b.add(new THREE.TorusGeometry(1.75, 0.08, 8, 48).translate(o, 1.7, -2.8), col("#6a5a50")); for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8; b.add(new THREE.SphereGeometry(0.055, 8, 6).translate(o + 1.6 * Math.cos(a), 1.7 + 1.6 * Math.sin(a), -2.78), col("#8a7a6a")); }
    for (const x of [-0.72, 0.72]) { bx(b, col("#241c22"), o + x - 0.5, 0.75, -2.85, o + x + 0.5, 1.6, -2.7); const f = plane(g, 0.82, 0.68, glowM(3.4, 1.15, 0.24), o + x, 1.17, -2.62); f.layers.set(NOINK); refs.pins.push(f); bx(b, col("#57505a"), o + x + (x < 0 ? -0.62 : 0.54), 0.7, -2.72, o + x + (x < 0 ? -0.54 : 0.62), 1.65, -1.95); }
    for (const [x, r] of [[-0.5, 0.2], [0.5, 0.2]] as const) { b.add(new THREE.CylinderGeometry(r, r, 0.08, 20).rotateX(Math.PI / 2).translate(o + x, 2.45, -2.74), col("#d8a840")); b.add(new THREE.CircleGeometry(r - 0.04, 20).translate(o + x, 2.45, -2.66), col("#fbf4e0")); line(b, col("#2a2230"), V(o + x, 2.45, -2.62), V(o + x + 0.09, 2.55, -2.62), 0.012, 4); }
    for (const x of [-2.9, 2.9]) { b.add(new THREE.CylinderGeometry(0.16, 0.16, 3.4, 12).translate(o + x, 1.7, -3.5), col("#b86a3a")); b.add(new THREE.TorusGeometry(0.2, 0.05, 6, 16).translate(o + x, 1.5, -3.26), col("#a83a2c")); }
    for (let i = 0; i < 46; i++) { const a = hash(i, 1) * 6.3, r = 1.25 * Math.sqrt(hash(i, 2)); b.add(new THREE.DodecahedronGeometry(0.17 + 0.12 * hash(i, 3), 0).rotateY(i).translate(o + 2.9 + r * Math.cos(a), 0.1 + 0.75 * (1 - r / 1.3), -0.8 + r * Math.sin(a) * 0.8), col(i % 3 ? "#26222a" : "#38343e")); }
    refs.nightGlows.push(glow(g, o - 2.2, 2.5, -3.2, 0.09, [8, 5, 2])); }
  { const o = ROOM_X[3]; const wl = col("#d8c496"), cr = col("#b03a34"), wd = col("#7a4428"); // Congress: a tall chamber, the Speaker's rostrum, flags, rows of desks
    bx(b, cr, o - 9, -0.2, -8, o + 9, 0, 9); bx(b, wl, o - 9, 0, -8.2, o + 9, 7, -8); bx(b, wl, o - 9.2, 0, -8.2, o - 9, 7, 9); bx(b, wl, o + 9, 0, -8.2, o + 9.2, 7, 9); bx(b, col("#f0e6cc"), o - 9.2, 7, -8.2, o + 9.2, 7.2, 9.2); { const m = lam("owC", () => ({ color: "#c8b48a" })); plane(g, 18, 5, m, o, 9.5, -7.95); plane(g, 17, 5, m, o - 8.95, 9.5, 0.5, Math.PI / 2); plane(g, 17, 5, m, o + 8.95, 9.5, 0.5, -Math.PI / 2); }
    bx(b, wd, o - 9, 0, -7.98, o + 9, 1.1, -7.85); for (const x of [-7.4, -4.6, 4.6, 7.4]) { bx(b, col("#f4ecd8"), o + x - 0.35, 0, -7.95, o + x + 0.35, 6.2, -7.55); bx(b, col("#e0b850"), o + x - 0.48, 6.2, -7.98, o + x + 0.48, 6.6, -7.45); }
    bx(b, wd, o - 3.2, 0, -7.6, o + 3.2, 0.9, -5.6); bx(b, col("#8a5030"), o - 1.7, 0.9, -7.0, o + 1.7, 1.95, -5.9); bx(b, col("#e0b850"), o - 1.75, 1.95, -7.05, o + 1.75, 2.03, -5.85);
    for (const s of [-1, 1]) plane(g, 1.9, 2.6, lam("fUS", () => ({ map: flagUS() })), o + s * 2.5, 4.3, -7.75); bx(b, col("#e0b850"), o - 0.75, 3.2, -7.95, o + 0.75, 5.2, -7.8); plane(g, 1.3, 1.8, lam("ptr", () => ({ map: ctex("ptrT", 260, 360, (q) => { q.fillStyle = "#4a3a34"; q.fillRect(0, 0, 260, 360); q.fillStyle = "#2a2430"; q.beginPath(); q.ellipse(130, 350, 110, 130, 0, 0, 7); q.fill(); q.fillStyle = "#e8b890"; q.beginPath(); q.ellipse(130, 150, 52, 66, 0, 0, 7); q.fill(); q.fillStyle = "#e8e4dc"; q.beginPath(); q.ellipse(130, 100, 62, 38, 0, 3.1, 6.3); q.fill(); }) })), o, 4.2, -7.68);
    for (const [z, xs] of [[-3.6, [-4.6, -2.7, 2.7, 4.6]], [-1.0, [-5.4, -3.4, 0, 3.4, 5.4]], [1.6, [-4.6, 4.6]]] as [number, number[]][]) for (const x of xs) { bx(b, wd, o + x - 0.62, 0, z - 0.28, o + x + 0.62, 0.78, z + 0.3); bx(b, col("#a86a3c"), o + x - 0.7, 0.78, z - 0.34, o + x + 0.7, 0.86, z + 0.36); bx(b, col("#fbf6e6"), o + x - 0.25, 0.86, z - 0.12, o + x + 0.05, 0.89, z + 0.2); b.add(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8).translate(o + x + 0.42, 0.91, z), col("#2a2a44")); }
    for (const [x, z] of [[-3, -3], [3, -3]] as const) { line(b, col("#c8a040"), V(o + x, 5.3, z), V(o + x, 7, z), 0.03, 5); b.add(new THREE.TorusGeometry(0.6, 0.04, 6, 24).rotateX(Math.PI / 2).translate(o + x, 5.3, z), col("#d8a840")); for (let k = 0; k < 6; k++) refs.nightGlows.push(glow(g, o + x + 0.6 * Math.cos(k * 1.047), 5.5, z + 0.6 * Math.sin(k * 1.047), 0.09, [8, 5.4, 2.4])); } }
  b.build(g);
}

// ---------------- HOUSE ----------------
export function buildHouse(g: THREE.Group, refs: Refs) {
  const b = new Batch(), W = col("#f8f3e6"), trim = col("#e6dcc6"), drk = col(DARK);
  b.add(quad(V(-300, 0, 300), V(300, 0, 300), V(300, 0, -300), V(-300, 0, -300), 80, 80), lam("lawn", () => ({ map: rep(grassHD()) })));
  b.add(quad(V(-1.1, 0.05, 26), V(1.1, 0.05, 26), V(1.1, 0.05, 5), V(-1.1, 0.05, 5), 1, 9), lam("pathH", () => ({ color: "#e0c898" })));
  // two storeys on a raised base, a double porch with columns, a hipped roof, chimneys
  bx(b, brickM("bs", "#b06a50", "#e0c4a4"), -7.5, 0, -9, 7.5, 1.1, 0, 3); bx(b, W, -7.5, 1.1, -9, 7.5, 8.6, 0);
  b.add(quad(V(-7.5, 1.1, 0.12), V(7.5, 1.1, 0.12), V(7.5, 8.6, 0.12), V(-7.5, 8.6, 0.12)), lam("hsF", () => ({ map: facadeHD("hsF", 15, 7.5, { wall: "#f8f3e6", shutter: "#2e5a48", door: true }) })));
  bx(b, col("#c89a68"), -6.6, 0.9, 0.1, 6.6, 1.1, 3.4); bx(b, col("#b06a50"), -6.6, 0, 3.1, 6.6, 0.9, 3.3); bx(b, trim, -6.7, 4.75, 0.1, 6.7, 5.0, 3.5); bx(b, drk, -6.6, 4.65, 0.2, 6.6, 4.75, 3.4); bx(b, trim, -7.0, 8.4, -0.2, 7.0, 8.75, 3.8); bx(b, drk, -6.9, 8.28, 0.2, 6.9, 8.4, 3.65);
  for (const x of [-6.3, -3.8, -1.35, 1.35, 3.8, 6.3]) { b.add(new THREE.CylinderGeometry(0.17, 0.2, 3.55, 14).translate(x, 2.87, 3.15), W); b.add(new THREE.CylinderGeometry(0.15, 0.18, 3.4, 14).translate(x, 6.7, 3.15), W); for (const y of [1.16, 4.56, 5.06, 8.3]) bx(b, trim, x - 0.26, y - 0.07, 2.89, x + 0.26, y + 0.09, 3.41); }
  for (const [y, xs] of [[1.1, [[-6.3, -1.35], [1.35, 6.3]]], [5.0, [[-6.3, 6.3]]]] as [number, number[][]][]) for (const [x0, x1] of xs) { bx(b, W, x0, y + 0.86, 3.09, x1, y + 0.96, 3.21); bx(b, W, x0, y + 0.14, 3.11, x1, y + 0.2, 3.19); for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.32) bx(b, W, x - 0.03, y + 0.2, 3.12, x + 0.03, y + 0.86, 3.18); }
  for (let i = 0; i < 4; i++) bx(b, i % 2 ? col("#d8c8a8") : col("#ccba98"), -1.3, 0, 3.3, 1.3, 0.9 - i * 0.22, 3.75 + i * 0.4);
  { const r = new THREE.CylinderGeometry(3.4, 11.6, 3.0, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.82).translate(0, 10.25, -3.2); b.add(r, col("#6a5a68")); } for (const x of [-5, 5]) { bx(b, brickM("bs", "#b06a50", "#e0c4a4"), x - 0.6, 9.4, -6, x + 0.6, 13.2, -5, 3); bx(b, trim, x - 0.72, 13.2, -6.12, x + 0.72, 13.45, -4.88); }
  // live oaks hung with moss, a picket fence with its gate, flower beds
  const oak = (x: number, z: number, s: number) => { line(b, col("#6a5244"), V(x, 0, z), V(x + 0.3 * s, 3.6 * s, z), 0.5 * s, 9); for (let k = 0; k < 6; k++) { const a = k * 1.05 + x, e = V(x + 4.2 * s * Math.cos(a), (4.9 + 0.5 * (k % 2)) * s, z + 3.4 * s * Math.sin(a)); line(b, col("#6a5244"), V(x + 0.2 * s, 3.2 * s, z), e, 0.2 * s, 7); b.add(new THREE.IcosahedronGeometry(2.3 * s, 3).scale(1.25, 0.72, 1.1).translate(e.x, e.y + 0.9 * s, e.z), col(k % 2 ? "#4f7a48" : "#5f8c50")); for (let q = 0; q < 3; q++) b.add(new THREE.ConeGeometry(0.16 * s, 1.9 * s, 7).rotateX(Math.PI).translate(e.x + (q - 1) * 0.8 * s, e.y - 1.0 * s, e.z + 0.5 * (q - 1) * s), col("#a8b094")); } b.add(new THREE.IcosahedronGeometry(3 * s, 3).scale(1.3, 0.7, 1.2).translate(x, 6.8 * s, z), col("#5a8450")); };
  oak(-14.5, 4, 1.15); oak(15, 1, 1.25); oak(-23, -12, 1.4); oak(25, -14, 1.4); oak(-34, 6, 1.3); oak(36, 8, 1.3); for (let i = 0; i < 14; i++) oak(-78 + i * 12, -40 - 12 * hash(i, 3), 1.7);
  for (let x = -16; x <= 16; x += 0.42) { if (Math.abs(x) < 1.35) continue; bx(b, W, x - 0.09, 0.1, 11.0, x + 0.09, 1.0, 11.1); b.add(new THREE.ConeGeometry(0.12, 0.16, 4).rotateY(Math.PI / 4).translate(x, 1.08, 11.05), W); } for (const s of [-1, 1]) for (const y of [0.35, 0.75]) bx(b, W, s > 0 ? 1.4 : -16, y, 10.84, s > 0 ? 16 : -1.4, y + 0.1, 10.96); for (const x of [-1.4, 1.4]) { bx(b, W, x - 0.16, 0, 10.88, x + 0.16, 1.4, 11.2); b.add(new THREE.SphereGeometry(0.17, 12, 10).translate(x, 1.5, 11.04), W); }
  for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, x = s * (1.9 + (i / 46) * 5), z = 4.3 + 0.7 * hash(i, 5); b.add(new THREE.IcosahedronGeometry(0.26, 1).translate(x, 0.22, z), col("#4f7a48")); b.add(new THREE.SphereGeometry(0.1, 8, 6).translate(x + 0.08, 0.5, z + 0.12), col(["#e8607a", "#f4c84a", "#f6f0e4"][i % 3])); }
  for (const x of [-3.0, 3.0]) { bx(b, col("#2e5a48"), x - 0.35, 1.55, 1.2, x + 0.35, 1.65, 1.9); bx(b, col("#2e5a48"), x - 0.35, 1.65, 1.15, x + 0.35, 2.4, 1.24); for (const dx of [-0.3, 0.3]) bx(b, col("#2e5a48"), x + dx - 0.04, 1.1, 1.2, x + dx + 0.04, 1.6, 1.9); }
  void refs; b.build(g);
}
