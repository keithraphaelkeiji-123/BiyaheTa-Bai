// The subway under Broadway: the rooms, the street, the tunnel and its car, built from the same batches and painted textures
// as the other shorts. Every set sits at its ORIGIN (story.ts); cameras and cast work in set coordinates (metres, +z to the lens).
import * as THREE from "three";
import { V, Batch, boxGeo, quad, lam } from "./build";
import { ctex } from "./paint";

export type Kind = "car";
export const SY = 0.5;
export const col = (c: string) => lam("c" + c, () => ({ color: c }));
export const dbl = (c: string) => lam("d" + c, () => ({ color: c, side: THREE.DoubleSide }));
export const NO_BOTTOM = new WeakSet<Batch>();
export const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile, y0 > 0.05 && !NO_BOTTOM.has(b)), m);
export const plane = (parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m;
};
export type Refs = { nightGlows: THREE.Object3D[]; waterTex: THREE.Texture[]; pins: THREE.Object3D[]; zones: Record<string, THREE.Object3D>; wins: any[]; fac: any[] };

// ---------- painted textures: flat colours with dark seams (the toon look reads them as shapes) ----------
const hex = (c: string) => parseInt(c.slice(1), 16);
const shade = (c: string, k: number) => { const n = hex(c); const v = [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.max(0, Math.min(255, Math.round(x * k)))); return `rgb(${v[0]},${v[1]},${v[2]})`; };
const T = (key: string, draw: (g: CanvasRenderingContext2D, r: () => number) => void, w = 512, h = 512) => lam("sub" + key, () => ({ map: ctex("sub_" + key, w, h, draw) }));
const brickP = (base: string, mortar: string) => (g: CanvasRenderingContext2D, r: () => number) => {
  g.fillStyle = mortar; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 14; j++) for (let i = -1; i < 9; i++) { g.fillStyle = shade(base, 0.86 + 0.26 * r()); g.fillRect(i * 64 + (j % 2 ? 32 : 0) + 3, j * 37 + 3, 58, 31); }
};
const dirtP = (base: string) => (g: CanvasRenderingContext2D, r: () => number) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = shade(base, 0.7 + 0.6 * r()); g.fillRect(r() * 512, r() * 512, 4 + r() * 6, 3 + r() * 5); }
};
const cobbleP = (base: string) => (g: CanvasRenderingContext2D, r: () => number) => {
  g.fillStyle = "#3d3442"; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 36; j++) { g.fillStyle = shade(base, 0.9 + 0.2 * r()); g.beginPath(); g.ellipse(r() * 512, r() * 512, 34 + 40 * r(), 26 + 30 * r(), 0, 0, 6.3); g.fill(); }
};
const plankP = (base: string) => (g: CanvasRenderingContext2D, r: () => number) => {
  for (let j = 0; j < 8; j++) { g.fillStyle = shade(base, 0.9 + 0.2 * r()); g.fillRect(0, j * 64, 512, 62); g.fillStyle = shade(base, 0.6); g.fillRect(0, j * 64 + 62, 512, 2); }
};
const tileP = (a: string, b: string, n = 8) => (g: CanvasRenderingContext2D) => { const s = 512 / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s); } };
const stripeP = (a: string, b: string) => (g: CanvasRenderingContext2D) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 32, 0, 32, 512); } };
const skyP = (g: CanvasRenderingContext2D) => {
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#6fa8e6"); gr.addColorStop(1, "#d6e8fb"); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(255,255,255,0.92)";
  for (const [x, y, r] of [[120, 130, 52], [300, 90, 40], [410, 210, 62], [210, 300, 34]]) { g.beginPath(); g.ellipse(x, y, r * 1.7, r, 0, 0, 6.3); g.fill(); }
};
const boardP = (g: CanvasRenderingContext2D, r: () => number) => {
  g.fillStyle = "#2f4a3c"; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) if (r() < 0.55) { g.fillStyle = r() < 0.5 ? "#e0573f" : "#f1d27a"; g.fillRect(i * 42 + 4, j * 64 + 4, 34, 56); }
};
const cityP = (g: CanvasRenderingContext2D) => { // a 45 m face: sky above the towers (matches the frame's sky), towers up to about 12 m
  const sk = g.createLinearGradient(0, 0, 0, 512); sk.addColorStop(0, "#ab7780"); sk.addColorStop(0.33, "#ab7780"); sk.addColorStop(0.47, "#bb818a"); sk.addColorStop(0.6, "#d89286"); sk.addColorStop(0.73, "#d5a3a3"); sk.addColorStop(1, "#d5a3a3");
  g.fillStyle = sk; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 16; i++) { g.fillStyle = i % 3 ? "#8f7ba6" : "#a897bd"; g.fillRect(i * 32, 350 + ((i * 37) % 5) * 10, 32, 162); } };
const room = (b: Batch, floor: THREE.Material, wall: THREE.Material, x0: number, x1: number, z0: number, z1: number, h: number) => {
  b.add(quad(V(x0, 0, z1), V(x1, 0, z1), V(x1, 0, z0), V(x0, 0, z0), 6, 6), floor);
  b.add(quad(V(x0, 0, z0), V(x1, 0, z0), V(x1, h, z0), V(x0, h, z0), 6, 2), wall);
  b.add(quad(V(x0, 0, z1), V(x0, 0, z0), V(x0, h, z0), V(x0, h, z1), 6, 2), wall);
  b.add(quad(V(x1, 0, z0), V(x1, 0, z1), V(x1, h, z1), V(x1, h, z0), 6, 2), wall);
};
// a table: top from h-0.12 to h, four legs
const table = (b: Batch, m: THREE.Material, x0: number, z0: number, x1: number, z1: number, h: number) => {
  bx(b, m, x0, h - 0.12, z0, x1, h, z1);
  for (const x of [x0 + 0.08, x1 - 0.18]) for (const z of [z0 + 0.08, z1 - 0.18]) bx(b, m, x, 0, z, x + 0.1, h - 0.12, z + 0.1);
};
// a shelf unit against the wall at x, with coloured book spines
const shelves = (b: Batch, wood: THREE.Material, x: number, z0: number, z1: number, h: number) => {
  bx(b, wood, x, 0, z0, x + 0.3, h, z1);
  for (let y = 0.6; y < h - 0.2; y += 0.6) for (let k = 0; k < 6; k++) { const z = z0 + 0.15 + k * ((z1 - z0 - 0.3) / 6), c = ["#a4532c", "#3f8f6a", "#4f62a8", "#c98a1c", "#7a7098", "#d9352c"][(k + Math.round(y * 3)) % 6]; bx(b, col(c), x + 0.3, y + 0.05, z, x + 0.45, y + 0.5, z + 0.1); }
};
// rails and sleepers along z
const rails = (b: Batch, x: number, z0: number, z1: number, gauge = 0.75) => {
  const steel = col("#6f7682"), wood = col("#6b4a33");
  for (const s of [-1, 1]) bx(b, steel, x + s * gauge - 0.04, 0.02, z0, x + s * gauge + 0.04, 0.16, z1);
  for (let z = z0; z < z1; z += 0.9) bx(b, wood, x - gauge - 0.2, 0.02, z, x + gauge + 0.2, 0.1, z + 0.22);
};

// ---------- cellar: the dig under the shop (shots 1-4) ----------
export function buildCellar(g: THREE.Group, _refs: Refs) {
  const b = new Batch();
  const dirt = T("cdirt", dirtP("#7a5636")), brick = T("cbrick", brickP("#9a4f36", "#5a3426")), wood = T("cwood", plankP("#8a5a34")), dark = dbl("#0d0709");
  room(b, dirt, brick, -6, 6, -7, 5, 4);
  b.add(quad(V(-6, 4, 5), V(6, 4, 5), V(6, 4, -7), V(-6, 4, -7), 6, 6), dbl("#2b1f28"));
  b.add(quad(V(-1.3, 0, -6.96), V(1.3, 0, -6.96), V(1.3, 2.6, -6.96), V(-1.3, 2.6, -6.96)), dark);
  rails(b, 0, -6.9, -1.0);
  for (let k = 0; k < 6; k++) bx(b, wood, -5.6, 0, 3.6 - k * 0.7, -3.4, 0.4 * (k + 1), 4.2 - k * 0.7, 0);
  b.build(g);
}

// ---------- office: the 1868 pitch, Boss Tweed, the green lamp of the lawmakers (shots 5-8, 10) ----------
export function buildOffice(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  const floor = T("ofloor", plankP("#8a5a34")), wall = T("owall", stripeP("#d9c48f", "#c9a86a")), wood = col("#6b3f24"), cur = dbl("#8b2a2a");
  room(b, floor, wall, -6, 6, -6, 5, 4);
  table(b, wood, -2.8, -3.2, 0.2, -2.2, 0.9);
  table(b, wood, 1.4, -3.6, 4.6, -2.6, 0.9);
  shelves(b, wood, -5.9, -4.8, -1.0, 2.6);
  for (const s of [-1, 1]) bx(b, cur, s * 2.6 - 0.4, 0.1, -5.7, s * 2.6 + 0.4, 3.6, -5.6);
  const win = lam("oWin", () => ({ map: ctex("sub_osky", 512, 512, skyP), emissive: "#ffffff", emissiveIntensity: 0.5 })) as THREE.MeshLambertMaterial; refs.wins.push(win);
  plane(g, 4.6, 2.6, win, 0, 2.3, -5.94);
  b.build(g);
}

// ---------- post office: the pneumatic tubes and the counter (shots 9, 11) ----------
export function buildPost(g: THREE.Group, _refs: Refs) {
  const b = new Batch();
  const floor = T("pfloor", tileP("#e8dcc0", "#b8a888", 8)), wall = T("pwall", stripeP("#f1e6cc", "#e3d4b0")), brass = col("#c98a1c"), wood = T("pwood", plankP("#7a4a2c")), dark = dbl("#1b1418");
  room(b, floor, wall, -6, 6, -6, 5, 4);
  bx(b, wood, -4.5, 0, -3.2, 4.5, 1.1, -2.4);
  bx(b, wood, -4.7, 1.1, -3.4, 4.7, 1.2, -2.2);
  // bars stand 0.2 m off the wall: 8 cm left dotted outlines on the wall at 9 m (shimmer)
  for (const y of [2.4, 3.0]) bx(b, brass, -5.8, y, -5.78, 5.8, y + 0.22, -5.56);
  // the dark slots sit 1 cm proud of the bar face (on it they z-fought: the audit's coplanar warnings)
  for (const x of [-1.8, 0, 1.8]) { bx(b, brass, x - 0.16, 1.2, -5.78, x + 0.16, 3.2, -5.46); b.add(quad(V(x - 0.2, 1.3, -5.45), V(x + 0.2, 1.3, -5.45), V(x + 0.2, 1.42, -5.45), V(x - 0.2, 1.42, -5.45)), dark); }
  for (const x of [-4.8, -2.6, 2.6, 4.8]) bx(b, brass, x - 0.12, 1.2, -3.0, x + 0.12, 1.5, -2.85);
  b.build(g);
}

// ---------- cutaway: the street above, the cut under it (shot 15) ----------
export function buildCut(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  const cob = T("ccob", cobbleP("#6e6366")), side = col("#b9ada0"), bld = T("cbld", brickP("#8a4a33", "#4a2c22")), win = T("cwin", stripeP("#2b3a78", "#7a70c0")), dark = dbl("#120b0c");
  b.add(quad(V(-24, 0, 14), V(24, 0, 14), V(24, 0, -34), V(-24, 0, -34), 14, 14), cob);
  bx(b, side, -24, 0, -34, -10, 0.2, 14); bx(b, side, 10, 0, -34, 24, 0.2, 14);
  b.add(quad(V(-2.2, 0.01, 2), V(2.2, 0.01, 2), V(2.2, 0.01, -14), V(-2.2, 0.01, -14)), dark);
  bx(b, bld, -20, 0, -12, -8, 9, -10, 0);
  bx(b, bld, 8, 0, -40, 24, 16, -32, 0);
  b.build(g);
  for (let k = 0; k < 3; k++) plane(g, 2.6, 3.0, win, -17 + k * 4, 4.5, -9.88);
  void refs;
}

// ---------- station: the waiting room, the fountain and the piano (shots 16-19, 26) ----------
export function buildStation(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  const tiles = T("stiles", tileP("#eee3cc", "#3f7a8c", 8)), wallM = T("swall", brickP("#c9bca6", "#8e8270")), wood = col("#5a3420"), brass = col("#c98a1c"), darkM = dbl("#140c10");
  const water = lam("swater", () => ({ color: "#8fd0f0", emissive: "#2d6a90", emissiveIntensity: 0.6 })) as THREE.MeshLambertMaterial;
  room(b, tiles, wallM, -8, 8, -8, 5, 6);
  for (const z of [-6, -1, 4]) { b.add(quad(V(-7.96, 0.1, z + 0.9), V(-7.96, 0.1, z - 0.9), V(-7.96, 3.2, z - 0.9), V(-7.96, 3.2, z + 0.9)), darkM); b.add(quad(V(7.96, 0.1, z - 0.9), V(7.96, 0.1, z + 0.9), V(7.96, 3.2, z + 0.9), V(7.96, 3.2, z - 0.9)), darkM); }
  b.add(quad(V(-1.6, 0, -7.96), V(1.6, 0, -7.96), V(1.6, 3.2, -7.96), V(-1.6, 3.2, -7.96)), darkM);
  for (let k = 0; k < 8; k++) bx(b, wood, -1.6, 0.4 * k, -7.9, 1.6, 0.4 * (k + 1) - 0.02, -7.4); // separate boards: nested boxes z-fought
  // the fountain's brass basin (its water and jet are a separate group, so the dry 1912 basin can show)
  b.add(new THREE.CylinderGeometry(1.1, 1.25, 0.6, 24, 1, true), brass, new THREE.Matrix4().makeTranslation(-5.2, 0.3, -6.2));
  b.add(new THREE.CylinderGeometry(1.25, 1.25, 0.12, 24, 1, false), brass, new THREE.Matrix4().makeTranslation(-5.2, 0.6, -6.2));
  // the piano in the back right corner: a black case, legs, a cream keyboard lid
  const pw = lam("spiano", () => ({ color: "#1b1418" })) as THREE.MeshLambertMaterial;
  bx(b, pw, 3.6, 0.7, -6.4, 6.2, 1.5, -5.5); bx(b, pw, 3.6, 0, -6.4, 3.8, 0.7, -6.2); bx(b, pw, 6.0, 0, -5.7, 6.2, 0.7, -5.5);
  bx(b, col("#f1e6cc"), 3.7, 1.0, -5.5, 6.1, 1.05, -5.35);
  for (const z of [-1.5, 1.5]) { bx(b, wood, -6.4, 0, z - 0.4, -4.4, 0.5, z + 0.4); bx(b, wood, -6.4, 0.5, z - 0.4, -6.2, 1.0, z + 0.4); }
  b.build(g);
  const wb = new Batch(); const wd = new THREE.CircleGeometry(1.1, 24); wd.rotateX(-Math.PI / 2); wb.add(wd, water, new THREE.Matrix4().makeTranslation(-5.2, 0.5, -6.2));
  wb.add(new THREE.CylinderGeometry(0.08, 0.14, 1.2, 8, 1, true), water, new THREE.Matrix4().makeTranslation(-5.2, 1.1, -6.2));
  const wg = new THREE.Group(); wb.build(wg); g.add(wg); refs.zones.water = wg;
  const sb = new Batch(); bx(sb, col("#e8e0cc"), 3.4, 0, -6.6, 6.4, 1.66, -5.2); const sg = new THREE.Group(); sb.build(sg); g.add(sg); refs.zones.sheet = sg;
}

// ---------- tunnel: the round brick tube, the rails, the car, the fan at the far end, the seal wall (shots 12-14, 21, 23-25) ----------
export function buildTunnel(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  const brickM = T("tbrick", brickP("#8d4b35", "#4f3026")), dirt = T("tdirt", dirtP("#5d4530")), steelD = dbl("#4b5260");
  brickM.side = THREE.DoubleSide; // the tube is seen from inside: its walls must not be back-face culled
  const tube = new THREE.CylinderGeometry(2.4, 2.4, 24, 22, 1, true); tube.rotateX(Math.PI / 2);
  b.add(tube, brickM, new THREE.Matrix4().makeTranslation(0, 2.4, -6));
  b.add(quad(V(-2.2, 0.01, 6), V(2.2, 0.01, 6), V(2.2, 0.01, -18), V(-2.2, 0.01, -18), 4, 12), dirt);
  rails(b, 0, -18, 6);
  const fan = new THREE.CylinderGeometry(1.8, 1.8, 0.6, 24, 1, false); fan.rotateX(Math.PI / 2);
  b.add(fan, steelD, new THREE.Matrix4().makeTranslation(0, 2.2, -17.4));
  b.build(g);
  // the car: a wooden passenger car on the rails (wheels on the rail tops), two rows of seats, brass trim
  const cb = new Batch(), wood = col("#8a5a34"), dwood = col("#5a3420"), gold = col("#c98a1c"), seat = col("#a4532c"), glass = col("#2b3a78");
  bx(cb, wood, -0.8, 0.6, -1.5, 0.8, 1.7, 1.5); bx(cb, dwood, -0.86, 1.7, -1.56, 0.86, 1.8, 1.56);
  for (const s of [-1, 1]) for (const z of [-1.0, 0.1]) bx(cb, seat, s * 0.42 - 0.22, 0.6, z, s * 0.42 + 0.22, 1.1, z + 0.7);
  for (const s of [-1, 1]) bx(cb, glass, s * 0.82 - 0.01, 1.1, -1.0, s * 0.82 + 0.01, 1.5, 0.9);
  bx(cb, gold, -0.82, 1.2, -1.52, 0.82, 1.26, -1.46);
  const car = new THREE.Group(); cb.build(car);
  const wheel = new THREE.CylinderGeometry(0.3, 0.3, 0.16, 12); wheel.rotateZ(Math.PI / 2);
  const wm = col("#2c2420"); for (const s of [-1, 1]) for (const z of [-1.0, 1.0]) { const m = new THREE.Mesh(wheel, wm); m.position.set(s * 0.75, 0.46, z); car.add(m); }
  car.position.set(0, 0, -6); g.add(car); refs.zones.car = car;
  // the seal wall across the tube at z = 1.2..1.6 (shot 21), and the same wall with a hole broken through it (shots 23-25)
  const wall = T("twall", brickP("#a65a40", "#5a3426"));
  const full = new Batch(), hole = new Batch();
  for (const [bb, broken] of [[full, false], [hole, true]] as const) {
    for (let j = 0; j < 10; j++) for (let i = 0; i < 6; i++) {
      const x0 = -2.2 + i * 0.73, y0 = 0.05 + j * 0.48;
      if ([[x0, y0], [x0 + 0.7, y0], [x0, y0 + 0.44], [x0 + 0.7, y0 + 0.44]].some(([x, y]) => Math.hypot(x, y - 2.4) > 2.32)) continue;
      if (broken && x0 > -0.9 && x0 < 0.6 && y0 > 0.6 && y0 < 3.4) continue;
      bx(bb, wall, x0, y0, 1.2, x0 + 0.7, y0 + 0.44, 1.6);
    }
  }
  const wf = new THREE.Group(), wh = new THREE.Group(); full.build(wf); hole.build(wh); g.add(wf, wh);
  refs.zones.wallFull = wf; refs.zones.wallHole = wh; wh.visible = false;
}

// ---------- stock office: the 1873 board and the broker's table (shot 20) ----------
export function buildStock(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  const floor = T("kfloor", plankP("#7a4a2c")), wall = T("kwall", stripeP("#5b6e7a", "#4a5c68")), wood = col("#4a2c1a");
  room(b, floor, wall, -6, 6, -6, 5, 4);
  table(b, wood, -2.6, -2.8, 2.6, -1.8, 0.9);
  b.build(g);
  const bm = T("kboard", boardP);
  plane(g, 5.6, 2.6, bm, 0, 2.2, -5.92);
  refs.wins.push(bm);
}

// ---------- street: Broadway in 1912, the stone and facades, the tram rails (shot 22) ----------
export function buildStreet(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  const cob = T("scob", cobbleP("#7a6e6a")), side = col("#b9ada0"), bldA = T("sbldA", brickP("#8a4a33", "#4a2c22")), bldB = T("sbldB", brickP("#a9a08a", "#6a6052")), win = T("swin", stripeP("#2b3a78", "#7a70c0")), city = T("scity", cityP), rail = col("#6f7682"), awning = col("#c98a1c");
  b.add(quad(V(-20, 0, 12), V(20, 0, 12), V(20, 0, -40), V(-20, 0, -40), 12, 12), cob);
  bx(b, side, -20, 0, -40, -15, 0.2, 12); bx(b, side, 15, 0, -40, 20, 0.2, 12);
  bx(b, bldA, -18, 0, -14, -6, 10, -10, 0); bx(b, bldB, 6, 0, -14, 18, 10, -10, 0);
  for (const x of [-16, -12, -8]) for (let k = 0; k < 3; k++) plane(g, 1.5, 2.4, win, x, 3 + k * 2.6, -9.9);
  for (const x of [8, 12, 16]) for (let k = 0; k < 2; k++) plane(g, 1.5, 2.4, win, x, 3.2 + k * 3.2, -9.9);
  for (const x of [-18, 6]) bx(b, awning, x + 1.5, 3.2, -10.1, x + 10.5, 3.6, -9.6);
  bx(b, city, -60, 0, -60, 60, 45, -48, 0);
  for (const s of [-1, 1]) bx(b, rail, s * 1.6 - 0.04, 0.02, -40, s * 1.6 + 0.04, 0.16, 12);
  b.build(g);
  void refs;
}

// a motorcar of 1912 (kind "car"): built around the origin, facing +z; placeCars turns it with yaw
export const vehicle = (_kind: Kind, color: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(color), dark = col("#1e1a1c"), brass = col("#c98a1c"), glass = col("#2b3a78");
  bx(b, body, -0.85, 0.35, -2.0, 0.85, 1.0, 1.8); bx(b, body, -0.7, 1.0, -0.6, 0.7, 1.6, 0.9);
  bx(b, glass, -0.72, 1.05, -0.5, 0.72, 1.45, 0.82); bx(b, dark, -0.9, 0.3, -2.1, 0.9, 0.36, 1.9);
  bx(b, brass, -0.9, 0.7, 1.8, 0.9, 0.78, 1.9);
  b.build(g);
  const wheel = new THREE.CylinderGeometry(0.38, 0.38, 0.2, 12); wheel.rotateZ(Math.PI / 2); const wm = new THREE.MeshLambertMaterial({ color: "#2c2420" });
  for (const s of [-1, 1]) for (const z of [-1.3, 1.3]) { const m = new THREE.Mesh(wheel, wm); m.position.set(s * 0.9, 0.38, z); g.add(m); }
  return { g, lights: [] as THREE.Mesh[] };
};

// the zones that change with the story: the seal wall, the car on its rails, the dust sheet, the fountain water
export const poseZones = (Z: Record<string, THREE.Object3D>, id: number, t: number) => {
  const f = t * 30;
  if (Z.wallFull) Z.wallFull.visible = false; // shot 21 now fills the gap with bricks
  if (Z.wallHole) Z.wallHole.visible = id === 21 || (id >= 23 && id <= 25);
  if (Z.car) {
    const sm = (u: number) => u * u * (3 - 2 * u), ramp = (a: number, b: number, z0: number, z1: number) => z0 + (z1 - z0) * sm((f - a) / (b - a));
    Z.car.position.z = f < 720 ? -6 : f < 800 ? ramp(720, 800, -6, -3.5) : f < 887 ? -3.5 : f < 974 ? ramp(887, 974, -3.5, -5) : -5;
  }
  if (Z.sheet) { const u = (f - 1881) / 30; Z.sheet.visible = id === 26 && u < 1; Z.sheet.position.x = id === 26 ? 4 * Math.max(0, Math.min(1, u)) : 0; }
  if (Z.water) Z.water.visible = id >= 16 && id <= 19;
};
