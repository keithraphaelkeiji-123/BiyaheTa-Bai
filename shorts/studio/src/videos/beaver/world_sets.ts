// The beaver drop: the sets and vehicles (world.ts builds them and poses them per frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri } from "./build";
import { ctex, water, planksHD, grassHD, roofHD } from "./paint";
import { NOINK } from "./ink";
import { DAM, YARD, PATH, FLOOD, ROOM_X } from "./story";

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
});const plankWall = () => lam("plankW", () => ({ map: rep(ctex("plankWT", 512, 512, (g, r) => { g.fillStyle = "#b09672"; g.fillRect(0, 0, 512, 512); for (let x = 0; x < 512; x += 64) { g.fillStyle = r() > 0.5 ? "rgba(255,240,210,.12)" : "rgba(60,36,20,.10)"; g.fillRect(x, 0, 64, 512); g.fillStyle = "rgba(50,28,16,.55)"; g.fillRect(x, 0, 4, 512); for (let k = 0; k < 3; k++) { g.fillStyle = "rgba(70,40,24,.25)"; g.fillRect(x + 12 + r() * 40, r() * 500, 3, 60); } } })) }));
/** wall above the open ceiling: the lens sees over the wall top there; it casts no shadow, so the room stays lit */
const overWall = (g: THREE.Object3D, o: number, c: string) => { plane(g, 9.2, 3, lam("ow" + c, () => ({ color: c })), o, 4.98, -3.9); };
const roomShell = (b: Batch, o: number) => {
  bx(b, lam("floorM", () => ({ map: rep(planksHD()) })), o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, 3); const w = plankWall();
  bx(b, w, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4, 2); bx(b, w, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4, 2); bx(b, w, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4, 2); bx(b, w, o - 4.8, 0, 4.4, o + 4.8, 3.4, 4.6, 2);
  bx(b, col("#7a5638"), o - 4.6, 0.9, -4, o + 4.6, 1.0, -3.92); bx(b, col("#6a4830"), o - 4.6, 0, -4, o + 4.6, 0.16, -3.93); bx(b, col("#5a3c28"), o - 4.8, 3.4, -4.2, o + 4.8, 3.5, 4.6); for (const x of [-2.4, 0.2, 2.8]) bx(b, col("#5a3c28"), o + x - 0.1, 3.16, -4, o + x + 0.1, 3.4, 4.4);
};
// ---------------- nature ----------------
const PINES = new WeakMap<Batch, number[][]>();
const pine = (b: Batch, x: number, z: number, s: number, y0 = 0, k0 = 0) => {
  const near = PINES.get(b) ?? []; PINES.set(b, near); if (near.some(([a, c, r]) => Math.hypot(a - x, c - z) < 1.4 * (r + s))) return; near.push([x, z, s]); // no two trees inside each other
  const g1 = col(["#2f6a48", "#3a7650", "#2a5f4a"][k0 % 3]), g2 = col(["#3a7a52", "#46865a", "#356e54"][k0 % 3]);
  b.add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.5 * s, 6).translate(x, y0 + 0.65 * s, z), col("#6a4630"));
  for (let k = 0; k < 4; k++) b.add(new THREE.ConeGeometry((1.35 - 0.28 * k) * s, (1.9 - 0.2 * k) * s, 8).translate(x, y0 + (1.75 + 1.05 * k) * s, z), k % 2 ? g2 : g1);
};
const peak = (b: Batch, x: number, z: number, r: number, hgt: number, c: string, seed: number, snow = true) => {
  // a faceted peak: a cone with its rings pushed in and out; the top third is snow on the same facets
  const N = 9, ring = (k: number) => Array.from({ length: N }, (_v, i) => { const a = (i / N) * Math.PI * 2, u = k / 3, rr = r * (1 - u) * (1 + 0.3 * (hash(i + k * 17, seed) - 0.5)); return V(x + Math.cos(a) * rr, -2 + hgt * u * (k && k < 3 ? 1 + 0.18 * (hash(i + k * 31, seed) - 0.5) : 1), z + Math.sin(a) * rr); });
  const R = [ring(0), ring(1), ring(2)], top = V(x, hgt - 2, z), m = col(c), sn = col("#f6f4f2");
  for (let i = 0; i < N; i++) { const j = (i + 1) % N;
    for (let k = 0; k < 2; k++) { b.add(tri(R[k][j], R[k][i], R[k + 1][i]), m); b.add(tri(R[k][j], R[k + 1][i], R[k + 1][j]), m); }
    b.add(tri(R[2][j], R[2][i], top), snow ? sn : m); }
};
const ranges = (b: Batch, cx: number, cz: number, n: number, d0: number, d1: number, seed: number, skip?: (a: number) => boolean) => {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.16 * hash(i, seed), d = d0 + (d1 - d0) * hash(i, seed + 1); if (skip?.(a)) continue; const r = 90 + 60 * hash(i, seed + 2); peak(b, cx + Math.cos(a) * d, cz + Math.sin(a) * d, r, 95 + 80 * hash(i, seed + 3), ["#8a8cb0", "#9a94b4", "#7c86a8"][i % 3], i + seed * 7); }
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2, d = d0 * 0.78; if (skip?.(a)) continue; const r = 60 + 40 * hash(i, seed + 5); b.add(new THREE.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.5, 0.3 + 0.2 * hash(i, seed + 6), 0.9).translate(cx + Math.cos(a) * d, -4, cz + Math.sin(a) * d), col(["#5a8a62", "#4e7e5e", "#669468"][i % 3])); }
};
const rock = (b: Batch, x: number, y: number, z: number, s: number, i: number, c = "#a49a96") => b.add(new THREE.DodecahedronGeometry(s, 0).scale(1.2, 0.75, 1).rotateY(6 * hash(i, 3)).translate(x, y + s * 0.3, z), col(c));
const tuft = (b: Batch, x: number, z: number, s: number, i: number) => { for (let k = 0; k < 4; k++) { const a = i + k * 1.7; b.add(new THREE.ConeGeometry(0.05 * s, 0.5 * s, 4).rotateZ(0.35 * Math.cos(a)).rotateX(0.35 * Math.sin(a)).translate(x + 0.1 * s * Math.cos(a + 2), 0.22 * s, z + 0.1 * s * Math.sin(a + 2)), col(["#5a9a4a", "#72ae54"][k % 2])); } };
const flower = (b: Batch, x: number, z: number, i: number) => { line(b, col("#4a8a44"), V(x, 0, z), V(x + 0.03, 0.3, z), 0.014, 4); b.add(new THREE.SphereGeometry(0.075, 7, 5).scale(1, 0.6, 1).translate(x + 0.03, 0.32, z), col(["#f4c84a", "#f0788a", "#fdf6ea", "#a884d8"][i % 4])); };
const grassM = () => lam("grM", () => ({ map: rep(grassHD()) }));
const waterM = (refs: Refs) => lam("watM", () => { const t = rep(water()); refs.waterTex.push(t); return { map: t }; });
/** a flat ribbon through the points, half-width w, lifted clear of the ground */
const ribbon = (b: Batch, m: THREE.Material, pts: [number, number][], w: number, y: number, tile = 6) => {
  const P = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, y, z))).getPoints(pts.length * 8); let L = 0;
  for (let i = 0; i + 1 < P.length; i++) { const nrm = (k: number) => { const d = P[Math.min(P.length - 1, k + 1)].clone().sub(P[Math.max(0, k - 1)]).normalize(); return V(-d.z, 0, d.x).multiplyScalar(w); };
    const n0 = nrm(i), n1 = nrm(i + 1), l = P[i + 1].distanceTo(P[i]), q = quad(P[i].clone().sub(n0), P[i].clone().add(n0), P[i + 1].clone().add(n1), P[i + 1].clone().sub(n1), 1, 1);
    const uv = q.getAttribute("uv") as THREE.BufferAttribute, ps = q.getAttribute("position") as THREE.BufferAttribute; for (let k = 0; k < uv.count; k++) uv.setXY(k, ps.getX(k) / tile, ps.getZ(k) / tile);
    q.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: ps.count }, () => [0, 1, 0]).flat(), 3)); b.add(q, m); L += l; }
};
const lodgeSticks = (b: Batch, x: number, y: number, z: number, w: number, hh: number, n: number, seed: number) => { // a mound of sticks and mud
  b.add(new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(w * 0.92, hh * 0.9, w * 0.55).translate(x, y - 0.05, z), col("#6a4a34"));
  for (let i = 0; i < n; i++) { const a = hash(i, seed) * Math.PI, u = (hash(i, seed + 1) - 0.5) * 1.7, r = Math.sqrt(Math.max(0.05, 1 - u * u)), px = x + u * w * 0.95, py = y + hh * 0.9 * r * Math.sin(a) + 0.03, pz = z + w * 0.55 * r * Math.cos(a), t = 1.6 * (hash(i, seed + 2) - 0.5), L = 0.35 + 0.5 * hash(i, seed + 3);
    line(b, col(["#a87a4c", "#8a5c38", "#c09460", "#74492c"][i % 4]), V(px - L * Math.cos(t), py - L * 0.4 * Math.sin(t), pz + 0.02), V(px + L * Math.cos(t), py + L * 0.4 * Math.sin(t), pz + 0.05), 0.045 + 0.03 * hash(i, seed + 4), 6); }
};

// ---------------- vehicles ----------------
export type Kind = "beech" | "prop" | "half" | "chute" | "silk" | "truck" | "cage" | "aspen" | "basket" | "basketh" | "pickup";
const slat = () => lam("slatM", () => ({ map: rep(ctex("slatT", 512, 256, (g, r) => { g.fillStyle = "#c89a62"; g.fillRect(0, 0, 512, 256); for (let y = 0; y < 256; y += 64) { g.fillStyle = r() > 0.5 ? "#d4a86e" : "#bd8e58"; g.fillRect(0, y, 512, 64); g.fillStyle = "#6a4428"; g.fillRect(0, y, 512, 7); for (let i = 0; i < 5; i++) { g.fillStyle = "rgba(110,70,36,.35)"; g.fillRect(r() * 512, y + 14 + r() * 40, 60 + r() * 120, 3); } } })), side: THREE.DoubleSide }));
const boxFace = (key: string, text: string) => lam("bf" + key, () => ({ map: ctex("bfT" + key, 768, 384, (g, r) => { g.fillStyle = "#c89a62"; g.fillRect(0, 0, 768, 384); for (let y = 0; y < 384; y += 96) { g.fillStyle = r() > 0.5 ? "#d4a86e" : "#bd8e58"; g.fillRect(0, y, 768, 96); g.fillStyle = "#6a4428"; g.fillRect(0, y, 768, 8); }
  g.fillStyle = "#8a5a34"; g.fillRect(0, 0, 52, 384); g.fillRect(716, 0, 52, 384); g.fillStyle = "#3a2430"; for (const x of [26, 742]) for (const y of [40, 150, 250, 344]) { g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(194 + i * 76, 74, 17, 0, 7); g.fill(); }
  g.fillStyle = "#5a2a24"; g.textAlign = "center"; g.textBaseline = "middle"; let s = 128; g.font = `bold ${s}px sans-serif`; const w = g.measureText(text).width; if (w > 600) { s = Math.floor((s * 600) / w); g.font = `bold ${s}px sans-serif`; } g.fillText(text, 384, 236); }) }));
const planeSide = () => ctex("beechT", 1024, 512, (g) => { g.fillStyle = "#e6e2da"; g.fillRect(0, 0, 1024, 512); });
export const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), lights: THREE.Mesh[] = [], box = (c: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0, true), col(c));
  if (kind === "half") { // one half of the hinged wooden box: hinge along x at the origin, the half reaches to +z; pitch it open
    const m = slat(), X = 0.62, Y = 0.62, Z = 0.42, t = 0.05; const add = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 1.2, true), m);
    // a shell of single quads: the outer skin shares its edges with the front board, the inner skin stops short of it, so nothing touches the painted face from behind
    const Zi = Z - 0.06, H = Math.PI / 2, q4 = (w: number, h: number, f: (g: THREE.BufferGeometry) => THREE.BufferGeometry) => { const a = new THREE.PlaneGeometry(w, h), uv = a.getAttribute("uv") as THREE.BufferAttribute; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 1.2, uv.getY(k) * h / 1.2); b.add(f(a), m); };
    q4(2 * X, Z, (a) => a.rotateX(-H).translate(0, Y, Z / 2)); q4(2 * X, Z, (a) => a.rotateX(H).translate(0, 0, Z / 2)); q4(Z, Y, (a) => a.rotateY(H).translate(X, Y / 2, Z / 2)); q4(Z, Y, (a) => a.rotateY(-H).translate(-X, Y / 2, Z / 2));
    q4(2 * (X - t), Zi, (a) => a.rotateX(H).translate(0, Y - t, Zi / 2)); q4(2 * (X - t), Zi, (a) => a.rotateX(-H).translate(0, t, Zi / 2)); q4(Zi, Y - 2 * t, (a) => a.rotateY(-H).translate(X - t, Y / 2, Zi / 2)); q4(Zi, Y - 2 * t, (a) => a.rotateY(H).translate(-X + t, Y / 2, Zi / 2)); q4(2 * (X - t), Y - 2 * t, (a) => a.rotateY(Math.PI).translate(0, Y / 2, Zi));
    q4(2 * X, t, (a) => a.rotateY(Math.PI).translate(0, Y - t / 2, 0)); q4(2 * X, t, (a) => a.rotateY(Math.PI).translate(0, t / 2, 0)); q4(t, Y - 2 * t, (a) => a.rotateY(Math.PI).translate(X - t / 2, Y / 2, 0)); q4(t, Y - 2 * t, (a) => a.rotateY(Math.PI).translate(-X + t / 2, Y / 2, 0));
    plane(g, 2 * X, Y, boxFace(paint || "b", paint || "LIVE BEAVER"), 0, Y / 2, Z);
  } else if (kind === "chute") { // origin at the box top; the canopy hangs 5.6 m above
    const R = 2.5, cols = paint === "o" ? ["#f0803c", "#fdf4e4"] : ["#fdf6ea", "#e6dcc8"], N = 12, y0 = 5.2, ps = (Math.PI * 2) / N;
    for (let i = 0; i < N; i++) b.add(new THREE.SphereGeometry(R, 3, 8, i * ps, ps, 0, Math.PI * 0.46).scale(1, 0.78, 1).translate(0, y0, 0), dbl(cols[i % 2]));
    b.add(new THREE.TorusGeometry(0.2, 0.05, 6, 14).rotateX(Math.PI / 2).translate(0, y0 + R * 0.78, 0), col("#8a7a6a"));
    for (let i = 0; i < N; i += 2) { const a = i * ps, e = R * Math.sin(Math.PI * 0.46); line(b, col("#6a5a54"), V(-e * Math.cos(a), y0 + 0.78 * R * Math.cos(Math.PI * 0.46), e * Math.sin(a)), V(-0.3 * Math.sign(Math.cos(a) + 0.01), 0, 0.12 * Math.sin(a)), 0.016, 4); }
  } else if (kind === "silk") { const cols = ["#fdf6ea", "#e9dfcc"]; for (let i = 0; i < 12; i++) { const ps = Math.PI / 6; b.add(new THREE.SphereGeometry(1, 3, 6, i * ps, ps, 0, Math.PI / 2).scale(2.1 + 0.4 * hash(i, 2), 0.26 + 0.05 * (i % 2), 1.3 + 0.2 * hash(i, 3)), dbl(cols[i % 2])); } }
  else if (kind === "beech") { // the twin-engine Beechcraft: nose +z, 10.4 m long, 14.5 m span, origin at the fuselage's middle
    const al = lam("beechM", () => ({ map: planeSide() })), red = col("#c8402e"), dk = col("#3a3444"), gl = col("#8fd0ea"), cream = col("#efe6d2");
    const prof: [number, number][] = [[0.02, 4.9], [0.3, 4.75], [0.55, 4.3], [0.74, 3.5], [0.9, 2.4], [0.95, 1.2], [0.95, 0], [0.88, -1.4], [0.7, -2.8], [0.46, -4.2], [0.24, -5.3], [0.04, -5.6]];
    b.add(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 26).rotateX(Math.PI / 2).scale(1, 1.06, 1), al);
    // red cheat line, windows and cockpit glass follow the hull's own curve
    const rAt = (z: number) => { for (let i = 0; i + 1 < prof.length; i++) if (z <= prof[i][1] && z >= prof[i + 1][1]) return prof[i][0] + ((prof[i + 1][0] - prof[i][0]) * (prof[i][1] - z)) / (prof[i][1] - prof[i + 1][1]); return 0; };
    const skin = (m: THREE.Material, z0: number, z1: number, a0: number, a1: number, lift: number, s: number) => { const N = 14, K = 5, p = (i: number, k: number) => { const z = z0 + ((z1 - z0) * i) / N, a = a0 + ((a1 - a0) * k) / K, r = rAt(z) + lift; return V(s * r * Math.cos(a), 1.06 * r * Math.sin(a), z); }; for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) s > 0 ? b.add(quad(p(i + 1, k), p(i, k), p(i, k + 1), p(i + 1, k + 1)), m) : b.add(quad(p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1)), m); };
    for (const s of [-1, 1]) { skin(red, 4.6, -5.0, -0.2, 0.04, 0.02, s); for (const z of [1.7, 0.75, -0.2]) { skin(dk, z + 0.36, z - 0.36, 0.26, 0.86, 0.02, s); skin(gl, z + 0.29, z - 0.29, 0.33, 0.79, 0.075, s); } skin(dk, 3.75, 2.55, 0.5, 1.32, 0.02, s); skin(gl, 3.62, 2.68, 0.58, 1.24, 0.075, s); }
    skin(dk, -0.95, -2.15, -0.75, 0.92, 0.025, -1); // the open cargo door
    // low wings with rounded tips, engines, twin tail
    for (const s of [-1, 1]) { const W2 = (x: number, y: number, z0: number, z1: number) => [V(s * x, y, z0), V(s * x, y, z1)] as const; const secs = [W2(0.6, -0.5, 1.9, -0.9), W2(4.0, -0.32, 1.6, -0.6), W2(6.6, -0.12, 1.2, -0.3), W2(7.25, -0.06, 0.75, 0.05)];
      for (let i = 0; i < 3; i++) { const [a, c] = secs[i], [d, e] = secs[i + 1], up = V(0, 0.13, 0), T = (v: THREE.Vector3) => v.clone().add(up), B2 = (v: THREE.Vector3) => v.clone().sub(up), m = i === 2 ? dbl("#c8402e") : dbl("#e2ded6"); b.add(quad(T(a), T(d), T(e), T(c)), m); b.add(quad(B2(c), B2(e), B2(d), B2(a)), m); b.add(quad(B2(a), B2(d), T(d), T(a)), m); b.add(quad(T(c), T(e), B2(e), B2(c)), m); if (i === 2) b.add(quad(B2(d), B2(e), T(e), T(d)), m); }
      b.add(new THREE.CapsuleGeometry(0.5, 1.9, 6, 18).rotateX(Math.PI / 2).translate(s * 2.45, -0.12, 1.5), cream); b.add(new THREE.CylinderGeometry(0.52, 0.52, 0.3, 20).rotateX(Math.PI / 2).translate(s * 2.45, -0.12, 2.5), red); b.add(new THREE.CylinderGeometry(0.4, 0.4, 0.34, 18).rotateX(Math.PI / 2).translate(s * 2.45, -0.12, 2.6), dk);
      b.add(boxGeo(V(s > 0 ? 0 : -2.3, 0.1, -5.5), V(s > 0 ? 2.3 : 0, 0.24, -4.6), 0, true), dbl("#e2ded6")); b.add(new THREE.CylinderGeometry(0.85, 0.85, 0.14, 22).rotateZ(Math.PI / 2).scale(1, 1, 0.72).translate(s * 2.3, 0.35, -5.1), cream); b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.27, 20).rotateZ(Math.PI / 2).scale(1, 1, 0.72).translate(s * 2.3, 0.35, -5.1), red); }
  } else if (kind === "prop") { b.add(new THREE.ConeGeometry(0.17, 0.55, 12).rotateX(Math.PI / 2).translate(0, 0, 0.13), col("#c8402e")); for (const s of [-1, 1]) b.add(boxGeo(V(s > 0 ? 0.08 : -1.15, -0.09, -0.02), V(s > 0 ? 1.15 : -0.08, 0.09, 0.03), 0, true), col("#4a4452"));
    const d = new THREE.Mesh(new THREE.CircleGeometry(1.16, 30), new THREE.MeshBasicMaterial({ color: "#d8d4e0", transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })); d.layers.set(NOINK); d.position.z = 0.04; g.add(d); lights.push(d);
  } else if (kind === "cage") { // an open-slatted crate (origin bottom centre): the beaver shows between the bars
    const X = 0.46, Y = 0.62, Z = 0.34, c = "#b88a54", d = "#7a5230"; box(d, -X, 0, -Z, X, 0.06, Z); box(d, -X, Y - 0.06, -Z, X, Y, Z); for (const x of [-X, X - 0.07]) for (const z of [-Z, Z - 0.07]) box(d, x, 0, z, x + 0.07, Y, z + 0.07); box(c, -X + 0.07, 0.06, -Z + 0.02, X - 0.07, Y - 0.06, -Z + 0.05); for (const x of [-0.23, 0, 0.23]) box(c, x - 0.025, 0.06, Z - 0.05, x + 0.025, Y - 0.06, Z - 0.01);
  } else if (kind === "aspen") { // the tree that falls: pivot at the gnawed waist
    line(b, col("#e4dccc"), V(0, 0.12, 0), V(0, 6.5, 0), 0.17, 12); b.add(new THREE.ConeGeometry(0.17, 0.26, 12).rotateX(Math.PI).translate(0, 0.05, 0), col("#f0cf94")); for (let k = 0; k < 7; k++) b.add(new THREE.CylinderGeometry(0.176, 0.176, 0.05, 12, 1, false, k, 2.1).translate(0, 0.6 + k * 0.5, 0), col("#4a3c44"));
    for (const [x, y, z, r] of [[0, 6.6, 0, 1.25], [0.8, 5.6, 0.3, 0.95], [-0.85, 5.8, -0.2, 1.0], [0.1, 5.1, 0.6, 0.85], [-0.2, 7.5, 0.1, 0.8]]) b.add(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), col(r > 0.97 ? "#8ab24e" : "#a4c45a"));
  } else if (kind === "basket" || kind === "basketh") { // the woven willow box, with or without the hole chewed in its front
    const wv = lam("wvM", () => ({ map: rep(ctex("wvT", 256, 256, (g2) => { g2.fillStyle = "#6a7a3a"; g2.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g2.fillStyle = (x + y) % 2 ? "#c0a860" : "#a48c4a"; g2.beginPath(); g2.ellipse(x * 64 + 32, y * 32 + 16, 36, 13, 0, 0, 7); g2.fill(); } })), side: THREE.DoubleSide }));
    const X = 0.5, Y = 0.56, Z = 0.34, f = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0.5, true), wv); f(-X, 0, -Z, X, 0.05, Z); f(-X, 0, -Z, -X + 0.05, Y, Z); f(X - 0.05, 0, -Z, X, Y, Z); f(-X, 0, -Z, X, Y, -Z + 0.05); f(-X, Y - 0.05, -Z, X, Y, Z);
    if (kind === "basket") f(-X, 0, Z - 0.05, X, Y, Z); else { f(-X, 0, Z - 0.05, X, 0.09, Z); f(-X, 0, Z - 0.05, -0.28, Y, Z); f(0.28, 0, Z - 0.05, X, Y, Z); }
    for (const y of [0.02, Y]) for (const [x0, z0, x1, z1] of [[-X, Z, X, Z], [-X, -Z, X, -Z], [-X, -Z, -X, Z], [X, -Z, X, Z]]) line(b, col("#8a6a34"), V(x0, y, z0), V(x1, y, z1), 0.035, 7);
  } else if (kind === "pickup") { // a 1940s Fish and Game pickup, nose +z
    const G2 = "#4a7a5a", D = "#355a44", K2 = "#2a2632", cr = "#e8e0cc"; box(G2, -0.82, 0.55, 0.55, 0.82, 1.15, 2.35); b.add(new THREE.CylinderGeometry(0.62, 0.62, 1.8, 20, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1.2, 0.5, 1).translate(0, 1.14, 1.45), col(G2));
    box(G2, -0.85, 0.55, -0.75, 0.85, 1.25, 0.6); box(G2, -0.78, 1.25, -0.7, 0.78, 1.98, 0.42); box(D, -0.82, 1.98, -0.76, 0.82, 2.06, 0.5); for (const s of [-1, 1]) { b.add(boxGeo(V(s * 0.79 - 0.015, 1.36, -0.5), V(s * 0.79 + 0.015, 1.86, 0.22), 0, true), col("#a8d8ec")); }
    box("#a8d8ec", -0.64, 1.36, 0.41, 0.64, 1.88, 0.445); box(G2, -0.85, 0.55, -2.5, 0.85, 0.7, -0.75); for (const s of [-1, 1]) box(G2, s > 0 ? 0.77 : -0.85, 0.7, -2.5, s > 0 ? 0.85 : -0.77, 1.15, -0.75); box(G2, -0.85, 0.7, -2.5, 0.85, 1.15, -2.42);
    for (const s of [-1, 1]) for (const z of [1.6, -1.65]) { b.add(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 22).rotateZ(Math.PI / 2).translate(s * 0.88, 0.4, z), col(K2)); b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.27, 16).rotateZ(Math.PI / 2).translate(s * 0.88, 0.4, z), col(cr)); b.add(new THREE.CylinderGeometry(0.54, 0.54, 0.34, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(s * 0.9, 0.44, z), dbl(D)); }
    for (const s of [-1, 1]) b.add(new THREE.SphereGeometry(0.17, 14, 10).translate(s * 0.66, 1.12, 2.3), col("#fff2c0")); for (let k = 0; k < 5; k++) box(cr, -0.4 + k * 0.17, 0.66, 2.34, -0.31 + k * 0.17, 1.12, 2.4); box(cr, -0.95, 0.42, 2.42, 0.95, 0.56, 2.54);
    plane(g, 0.62, 0.34, lam("fgM", () => ({ map: signTex("fgT", [["IDAHO|120", 0.32, "#fdf4e0"], ["FISH & GAME|120", 0.72, "#fdf4e0"]], "#355a44", 512, 280, "#fdf4e0") })), 0.868, 0.92, -0.1, Math.PI / 2);
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } }); for (const l of lights) { l.castShadow = false; l.receiveShadow = false; }
  return { g, lights };
};

// ---------------- WILD ----------------
export function buildWild(g: THREE.Group, refs: Refs) {
  const b = new Batch(), E = 900; b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 260, 260), grassM());
  const crk: [number, number][] = [[-260, -70], [-150, -30], [-90, -44], [-40, -22], [-12, -13.5], [14, -15], [44, -26], [90, -20], [150, -48], [260, -40]];
  ribbon(b, col("#cdb488"), crk, 5.4, 0.09); ribbon(b, waterM(refs), crk, 3.9, 0.2, 7);
  const cz = (x: number) => { for (let i = 0; i + 1 < crk.length; i++) if (x >= crk[i][0] && x <= crk[i + 1][0]) return crk[i][1] + ((crk[i + 1][1] - crk[i][1]) * (x - crk[i][0])) / (crk[i + 1][0] - crk[i][0]); return -40; };
  for (let i = 0; i < 1050; i++) { const a = hash(i, 1) * 6.2832, d = 27 + 270 * Math.sqrt(hash(i, 2)), x = Math.cos(a) * d, z = Math.sin(a) * d, open = Math.abs(z - cz(x)) < 9 + 6 * hash(i, 5) || (Math.abs(x) < 24 && z > -10 && z < 60) || Math.hypot(x - 80, z + 90) < 34 || Math.hypot(x + 110, z - 20) < 30; if (!open) pine(b, x, z, 1.35 + 1.1 * hash(i, 3), 0, i); }
  for (let i = 0; i < 16; i++) { const x = -26 + i * 3.6 + hash(i, 8); pine(b, x, -23.5 - 5 * hash(i, 9) - (Math.abs(x) > 14 ? 6 : 0), 1.2 + 0.8 * hash(i, 10), 0, i); }
  for (let i = 0; i < 26; i++) { const x = -30 + 60 * hash(i, 21), s = hash(i, 22) > 0.5 ? 1 : -1; rock(b, x, 0, cz(x) + s * (4.6 + 0.8 * hash(i, 23)), 0.3 + 0.5 * hash(i, 24), i); }
  { const n = new THREE.Group(), nb = new Batch(); g.add(n); refs.zones.near = n;  for (let i = 0; i < 170; i++) { const a = hash(i, 31) * 6.2832, d = 2.2 + 13 * hash(i, 32), x = Math.cos(a) * d, z = Math.sin(a) * d; if (z < -9 || (Math.abs(x) < 1.6 && z > 0)) continue; if (i % 3) tuft(nb, x, z, 0.7 + 0.5 * hash(i, 33), i); else flower(nb, x, z, i); } nb.build(n); }
  rock(b, -3.4, 0, -2.6, 0.75, 3); rock(b, -4.3, 0, -1.9, 0.45, 5); rock(b, 4.2, 0, -4, 0.6, 8);
  line(b, col("#8a6444"), V(2.8, 0.26, -3.2), V(6.2, 0.3, -2.0), 0.26, 10); // a fallen log
  ranges(b, 0, 0, 15, 430, 560, 11);
  b.build(g);
}

// ---------------- TOWN ----------------
const cottage = (b: Batch, g: THREE.Group, x: number, z: number, w: number, d: number, hh: number, wall: string, roof: string, i: number) => {
  bx(b, col("#b8aca0"), x - w / 2 - 0.1, 0, z - d - 0.1, x + w / 2 + 0.1, 0.3, z + 0.1); bx(b, clap(wall), x - w / 2, 0.3, z - d, x + w / 2, hh, z, 1.6);
  const R = lam("rf" + roof, () => ({ map: rep(roofHD(roof)), side: THREE.DoubleSide })), rise = 1.7, o = 0.45;
  b.add(quad(V(x - w / 2 - o, hh - 0.16, z + o), V(x + w / 2 + o, hh - 0.16, z + o), V(x + w / 2 + o, hh + rise, z - d / 2), V(x - w / 2 - o, hh + rise, z - d / 2), w / 4, 1), R); b.add(quad(V(x + w / 2 + o, hh - 0.16, z - d - o), V(x - w / 2 - o, hh - 0.16, z - d - o), V(x - w / 2 - o, hh + rise, z - d / 2), V(x + w / 2 + o, hh + rise, z - d / 2), w / 4, 1), R);
  for (const s of [-1, 1]) b.add(s > 0 ? tri(V(x + w / 2, hh, z), V(x + w / 2, hh, z - d), V(x + w / 2, hh + rise, z - d / 2)) : tri(V(x - w / 2, hh, z - d), V(x - w / 2, hh, z), V(x - w / 2, hh + rise, z - d / 2)), clap(wall));
  bx(b, col("#a8604a"), x + w * 0.28, hh + 0.4, z - d * 0.75, x + w * 0.28 + 0.6, hh + rise + 0.8, z - d * 0.75 + 0.6);
  const fr = col("#fdf8ec"); for (const [cx, dr] of [[-w * 0.3, 0], [w * 0.3, 0], [0, 1]] as const) { const hw = dr ? 0.5 : 0.62, y0 = dr ? 0.3 : 1.15, y1 = dr ? 2.35 : 2.35; bx(b, fr, x + cx - hw - 0.12, y0 - (dr ? 0 : 0.12), z, x + cx + hw + 0.12, y1 + 0.12, z + 0.14); bx(b, col(dr ? ["#c8503c", "#3a6a8a", "#d8a040"][i % 3] : "#8fc4dc"), x + cx - hw, y0, z + 0.14, x + cx + hw, y1, z + 0.17); if (!dr) { bx(b, fr, x + cx - 0.04, y0, z + 0.17, x + cx + 0.04, y1, z + 0.24); bx(b, fr, x + cx - hw, 1.72, z + 0.17, x + cx + hw, 1.79, z + 0.24); bx(b, col("#9a6a44"), x + cx - hw - 0.1, 0.72, z, x + cx + hw + 0.1, 1.0, z + 0.4); } }
  bx(b, col("#c8b89c"), x - 0.8, 0, z + 0.1, x + 0.8, 0.24, z + 1.0); void g;
};
const clap = (c: string) => lam("clap" + c, () => ({ map: rep(ctex("clapT" + c, 256, 256, (g) => { g.fillStyle = c; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 32) { g.fillStyle = "rgba(40,20,50,.32)"; g.fillRect(0, y, 256, 4); g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(0, y + 4, 256, 6); } })), side: THREE.DoubleSide }));
const picket = (b: Batch, x0: number, x1: number, z: number, y = 0) => { const w = col("#fdf8ee"); for (let x = x0; x <= x1 + 0.01; x += 0.32) { bx(b, w, x - 0.07, y, z - 0.03, x + 0.07, y + 0.95, z + 0.03); b.add(new THREE.ConeGeometry(0.1, 0.16, 4).rotateY(Math.PI / 4).translate(x, y + 1.03, z), w); } for (const yy of [0.3, 0.72]) bx(b, w, x0, y + yy, z - 0.1, x1, y + yy + 0.09, z - 0.03); };
export function buildTown(g: THREE.Group, refs: Refs) {
  const b = new Batch(), E = 700;
  b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -14), V(-E, 0, -14), 200, 100), grassM()); b.add(quad(V(-E, 0.06, -12.4), V(E, 0.06, -12.4), V(E, -0.3, -17), V(-E, -0.3, -17), 100, 1), col("#dcc598"));
  b.add(quad(V(-E, -0.16, -14), V(E, -0.16, -14), V(E, -0.16, -E), V(-E, -0.16, -E), 160, 100), waterM(refs));
  // the village shore
  cottage(b, g, -7.4, -5.5, 6.4, 5, 3.1, "#f0d8a0", "#b8503c", 0); cottage(b, g, 13.6, -6.2, 6.2, 5, 3.1, "#a8d0d8", "#6a5a78", 1); cottage(b, g, 27, -5, 6.4, 5, 3.1, "#f4c8b0", "#4a7a6a", 2); cottage(b, g, -21, -6, 6.4, 5, 3.1, "#d8e4c0", "#8a5a4a", 1);
  { const x0 = 0.3, x1 = 6.7, z0 = -9.6, z1 = -4.6, wd = "#e8c484"; bx(b, col("#b8aca0"), x0 - 0.1, 0, z0 - 0.1, x1 + 0.1, 0.3, z1 + 0.1); // a house going up: studs, plates, rafters
    for (const z of [z0, z1]) { for (let x = x0; x <= x1 + 0.01; x += 0.8) bx(b, col(wd), x - 0.07, 0.3, z - 0.07, x + 0.07, 2.9, z + 0.07); bx(b, col(wd), x0 - 0.1, 2.9, z - 0.09, x1 + 0.1, 3.06, z + 0.09); } for (const x of [x0, x1]) { for (let z = z0; z <= z1 + 0.01; z += 1.0) bx(b, col(wd), x - 0.07, 0.3, z - 0.07, x + 0.07, 2.9, z + 0.07); }
    for (let x = x0; x <= x1 + 0.01; x += 1.28) { const m = (z0 + z1) / 2; line(b, col(wd), V(x, 3.0, z1 + 0.4), V(x, 4.7, m), 0.075, 4); line(b, col(wd), V(x, 3.0, z0 - 0.4), V(x, 4.7, m), 0.075, 4); } line(b, col(wd), V(x0 - 0.2, 4.72, (z0 + z1) / 2), V(x1 + 0.2, 4.72, (z0 + z1) / 2), 0.09, 4);
    for (let k = 0; k < 5; k++) bx(b, col(k % 2 ? "#d8b070" : wd), 7.4, k * 0.13, -3.4 + 0.05 * k, 10.4, k * 0.13 + 0.12, -2.5 + 0.05 * k);
    for (const x of [1.0, 2.6]) { line(b, col("#a87a4a"), V(x, 0, -1.9), V(x, 0.8, -2.2), 0.05, 5); line(b, col("#a87a4a"), V(x, 0, -2.6), V(x, 0.8, -2.3), 0.05, 5); } bx(b, col(wd), 0.4, 0.78, -2.42, 3.4, 0.86, -2.08); }
  for (let i = 0; i < 34; i++) { const x = -60 + 130 * hash(i, 41); pine(b, x, 24 + 30 * hash(i, 42), 1.6 + hash(i, 43), 0, i); } for (const [x, z, s] of [[-14.4, -8.6, 1.7], [-13.6, -4, 1.2], [9.2, -10.4, 1.4], [19.4, -9.4, 1.8], [34, -8, 1.7], [-28, -8, 1.9]]) pine(b, x, z, s, 0, 2);
  { const w = col("#a87a50"); bx(b, w, -1.9, 0.12, -24, -0.7, 0.24, -12.6); for (let z = -23.5; z < -13; z += 2.6) for (const x of [-1.9, -0.7]) b.add(new THREE.CylinderGeometry(0.09, 0.09, 1.3, 8).translate(x, 0.1, z), col("#6a4a34")); } // a dock
  // ---- the beavers' dam (x -120): a pond held by sticks, stumps, the lodge
  { const o = DAM; b.add(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(9.5, 1, 4.4).translate(o - 1, 0.1, -5.6), col("#cdb488")); b.add(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(8.7, 1, 3.8).translate(o - 1, 0.18, -5.6), waterM(refs)); lodgeSticks(b, o - 2.8, 0.1, -6, 2.1, 1.6, 90, 3); lodgeSticks(b, o + 4.6, 0, -2.6, 2.6, 0.8, 80, 5);
    for (const [x, z, k] of [[-2.7, 0.6, 1], [-3.6, -0.8, 0.8], [2.3, 1.2, 0.9], [3.6, 0.2, 0.8]] as const) { b.add(new THREE.CylinderGeometry(0.17 * k, 0.21, 0.42 * k, 12).translate(o + x, 0.2 * k, z), col("#8a6448")); b.add(new THREE.ConeGeometry(0.17 * k, 0.24, 12).translate(o + x, 0.42 * k + 0.1, z), col("#f0cf94")); }
    b.add(new THREE.CylinderGeometry(0.17, 0.21, 0.62, 12).translate(o + 0.55, 0.31, -0.4), col("#e4dccc")); b.add(new THREE.ConeGeometry(0.17, 0.26, 12).translate(o + 0.55, 0.74, -0.4), col("#f0cf94"));
    for (let i = 0; i < 22; i++) pine(b, o - 20 + 40 * hash(i, 51), -13.4 - 0.8 * hash(i, 52) + (i % 3 === 0 ? 24 : 0) * 1.6, 1.1 + 0.6 * hash(i, 53), 0, i); for (const [x, z] of [[-5.4, -10.6], [-3, -11.4], [3.2, -10.8], [6.4, -9.8], [-8.2, -9.6]]) pine(b, o + x, z, 1.3, 0, 1);
    for (let i = 0; i < 60; i++) { const x = o - 7 + 14 * hash(i, 61), z = -0.6 + 5 * hash(i, 62); if (Math.abs(x - o) < 1.5 && z > 0) continue; if (i % 4) tuft(b, x, z, 0.8, i); else flower(b, x, z, i); } }
  // ---- the flooded yard (x 120): house, fence, mailbox, laundry, water over the lawn
  { const o = YARD; cottage(b, g, o - 0.6, -4.6, 7.4, 5, 3.3, "#f4d88a", "#b8503c", 0); cottage(b, g, o + 11, -7, 6.2, 5, 3.1, "#c0dcc8", "#6a5a78", 1); cottage(b, g, o - 12.5, -7, 6.2, 5, 3.1, "#f0c4b4", "#4a7a6a", 2); picket(b, o - 7.2, o - 2.4, -1.9); picket(b, o + 2.2, o + 7, -1.9);
    b.add(quad(V(o - 40, FLOOD, 30), V(o + 40, FLOOD, 30), V(o + 40, FLOOD, -11.8), V(o - 40, FLOOD, -11.8), 14, 8), waterM(refs));
    line(b, col("#8a5a3a"), V(o + 1.75, 0, 0.35), V(o + 1.75, 1.15, 0.35), 0.06, 6); b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(o + 1.75, 1.26, 0.35), dbl("#c8d0d8")); bx(b, col("#c8d0d8"), o + 1.5, 1.12, 0.18, o + 2.0, 1.27, 0.52); bx(b, col("#d8403a"), o + 1.92, 1.3, 0.54, o + 1.96, 1.62, 0.58);
    for (const [x, z, s] of [[-7.6, -9.6, 1.5], [6.4, -10.4, 1.6], [-17, -9, 1.7], [16.5, -10, 1.8]]) pine(b, o + x, z, s, 0, 0); lodgeSticks(b, o - 3.9, 0.25, -0.7, 1.05, 0.8, 50, 9); }
  ranges(b, 0, -120, 13, 420, 540, 23, (a) => Math.sin(a) > 0.55); b.build(g);
}

// ---------------- FIELD ----------------
export function buildField(g: THREE.Group, refs: Refs) {
  void refs; const b = new Batch(), E = 900; b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 260, 260), grassM()); bx(b, lam("rwM", () => ({ map: rep(groundTex("rw", "#c8a878", "#b08e60", "#dcc094", "#9a7a50")) })), -240, -0.2, -20, 240, 0.12, -11, 8);
  { const x0 = -20, x1 = -8, z0 = -42, z1 = -30; bx(b, clap("#c86a4a"), x0, 0, z0, x1, 4.4, z1, 2); b.add(new THREE.CylinderGeometry(6.4, 6.4, 12.6, 26, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.42, 1).translate(-14, 4.4, -36), dbl("#8a94a4")); b.add(new THREE.CircleGeometry(6.2, 26, 0, Math.PI).scale(1, 0.42, 1).translate(-14, 4.41, -30), dbl("#b85a3c")); bx(b, col("#3a2c3a"), -18, 0, z1, -10, 3.7, z1 + 0.12); plane(g, 6, 0.62, lam("afM", () => ({ map: signTex("afT", [["McCALL AIRFIELD|110", 0.54, "#fdf4e0"]], "#3a4a6a", 1024, 110) })), -14, 4.16, z1 + 0.16); }
  { const o = V(9.5, 0, -28); line(b, col("#f4eee0"), o, V(o.x, 6.4, o.z), 0.08, 8); for (let k = 0; k < 5; k++) b.add(new THREE.CylinderGeometry(0.46 - 0.05 * k, 0.51 - 0.05 * k, 0.62, 14).rotateZ(Math.PI / 2 + 0.14).translate(o.x + 0.5 + 0.61 * k, 6.1 - 0.085 * k, o.z), dbl(k % 2 ? "#fdf4e4" : "#f0803c")); }
  for (const [x, z] of [[-6, -31], [-5.2, -32.2], [-6.4, -32.8]]) { b.add(new THREE.CylinderGeometry(0.42, 0.42, 1.2, 16).translate(x, 0.6, z), col("#c8503c")); }
  for (let i = 0; i < 150; i++) { const x = -190 + 380 * hash(i, 71), z = -56 - 40 * hash(i, 72); pine(b, x, z, 1.5 + 1.2 * hash(i, 73), 0, i); }
  for (let i = 0; i < 150; i++) { const a = hash(i, 81) * 6.2832, d = 1.7 + 12 * hash(i, 82), x = Math.cos(a) * d * 1.6, z = Math.sin(a) * d; if (z < -9 || z > 2.6) continue; if (i % 4) tuft(b, x, z, 0.55 + 0.4 * hash(i, 83), i); else flower(b, x, z, i); }
  ranges(b, 0, 0, 15, 420, 540, 37); b.build(g);
}

// ---------------- TRAIL ----------------
const cliffM = () => lam("cliffM", () => ({ map: rep(ctex("cliffT", 512, 512, (g, r) => { g.fillStyle = "#b08a74"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 60; i++) { g.fillStyle = ["#c49c82", "#9c7664", "#bc9078"][i % 3]; g.globalAlpha = 0.7; const x = r() * 512, y = r() * 512, w = 40 + r() * 120, hh = 20 + r() * 50; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + 10); g.lineTo(x + w * 0.9, y + hh); g.lineTo(x + 8, y + hh * 0.8); g.fill(); } g.globalAlpha = 1; g.strokeStyle = "rgba(80,48,56,.6)"; g.lineWidth = 4; for (let i = 0; i < 16; i++) { let x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.4) * 80; y += r() * 60; g.lineTo(x, y); } g.stroke(); } })) }));
export function buildTrail(g: THREE.Group, refs: Refs) {
  void refs; const b = new Batch(), E = 900, dirt = lam("dirtM", () => ({ map: rep(groundTex("dirt", "#c49a6c", "#a87e54", "#d8b488", "#8a6644")) }));
  b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 260, 260), grassM());
  // the road, straight in from the lens, stops at boulders and forest
  bx(b, dirt, -2.6, -0.2, -3.4, 2.6, 0.1, 60, 6); for (let i = 0; i < 9; i++) rock(b, -3.2 + i * 0.85, 0, -4.4 - 0.5 * (i % 2), 0.9 + 0.5 * hash(i, 91), i, "#a8988e"); for (let i = 0; i < 120; i++) { const x = -60 + 118 * hash(i, 92), z = -7.5 - 42 * hash(i, 93); pine(b, x, z, 1.4 + 1.3 * hash(i, 94), 0, i); } for (const [x, z, s] of [[-5.6, -1.8, 1.4], [-6.8, 1.6, 1.7], [6.6, -2.4, 1.6], [7.6, 1.4, 1.3]]) pine(b, x, z, s, 0, 1);
  { const x = 2.05, z = -1.6; for (const s of [-0.55, 0.55]) line(b, col("#8a5a3a"), V(x + s, 0, z - 0.06), V(x + s, 3.0, z - 0.06), 0.07, 7); plane(g, 1.7, 0.95, lam("reM", () => ({ map: signTex("reT", [["ROAD|190", 0.29, "#2a1c2c"], ["ENDS|190", 0.72, "#2a1c2c"]], "#f4c84a", 640, 360, "#2a1c2c", "sans-serif") })), x, 2.75, z + 0.05); bx(b, col("#8a5a3a"), x - 0.86, 2.26, z - 0.02, x + 0.86, 3.24, z + 0.03); }
  // the mountain trail along x at x 120: a rock wall behind, the drop in front
  { const o = PATH; bx(b, dirt, o - 60, -0.2, -2.2, o + 90, 0.1, 2.4, 6); for (let i = 0; i < 62; i++) { const x = o - 60 + i * 2.45, hh = 3.4 + 3.6 * hash(i, 101), z = -3.4 - 0.7 * hash(i, 102); bx(b, cliffM(), x, -0.3, z - 5, x + 2.55, hh, z, 3.4); if (i % 3 === 0) bx(b, cliffM(), x + 0.3, -0.3, z, x + 1.7, 0.7 + 0.9 * hash(i, 103), z + 0.55, 3.4); if (i % 4 === 1) pine(b, x + 1, z - 2, 0.9 + 0.5 * hash(i, 104), hh, i); }
    for (let i = 0; i < 70; i++) { const x = o - 58 + 145 * hash(i, 105); if (i % 3) tuft(b, x, 2.8 + 1.4 * hash(i, 106), 0.8, i); else rock(b, x, 0, 2.9 + 1.5 * hash(i, 107), 0.14 + 0.16 * hash(i, 108), i); } }
  ranges(b, 60, 0, 15, 430, 560, 53); b.build(g);
}

// ---------------- ROOMS ----------------
const dayWin = (g: THREE.Group, b: Batch, x: number, y: number, z = -3.93) => { plane(g, 1.5, 1.4, lam("dwM", () => ({ emissive: "#ffffff", emissiveIntensity: 0.95, color: "#000000", emissiveMap: ctex("dwT", 512, 480, (q) => { const gr = q.createLinearGradient(0, 0, 0, 480); gr.addColorStop(0, "#7cc0ea"); gr.addColorStop(1, "#f4e0b8"); q.fillStyle = gr; q.fillRect(0, 0, 512, 480); q.fillStyle = "#8a8cb4"; q.beginPath(); q.moveTo(0, 330); q.lineTo(130, 130); q.lineTo(240, 290); q.lineTo(370, 90); q.lineTo(512, 300); q.lineTo(512, 480); q.lineTo(0, 480); q.fill(); q.fillStyle = "#fbf6f0"; for (const [a, t] of [[130, 130], [370, 90]]) { q.beginPath(); q.moveTo(a, t); q.lineTo(a + 40, t + 62); q.lineTo(a + 10, t + 46); q.lineTo(a - 12, t + 66); q.lineTo(a - 38, t + 58); q.fill(); } for (let i = 0; i < 11; i++) { const px = i * 52, ph = 110 + 60 * ((i * 7) % 3) / 2; q.fillStyle = i % 2 ? "#3a7a54" : "#2f6a4a"; q.beginPath(); q.moveTo(px - 44, 480); q.lineTo(px, 480 - ph); q.lineTo(px + 44, 480); q.fill(); } }) })), x, y, z);
  const f = col("#e8dcc0"); for (const [a, c, d, e] of [[-0.85, -0.8, 0.85, -0.7], [-0.85, 0.7, 0.85, 0.8], [-0.85, -0.7, -0.75, 0.7], [0.75, -0.7, 0.85, 0.7], [-0.035, -0.7, 0.035, 0.7], [-0.75, -0.035, 0.75, 0.035]] as const) bx(b, f, x + a, y + c, -4, x + d, y + e, -3.78); bx(b, col("#c8b490"), x - 1.0, y - 0.92, -4, x + 1.0, y - 0.8, -3.6); };
const lampH = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number) => { line(b, col("#2a2420"), V(x, y + 0.3, z), V(x, 3.4, z), 0.014, 4); b.add(new THREE.ConeGeometry(0.34, 0.22, 18, 1, true).translate(x, y + 0.2, z), dbl("#3f7a5a")); refs.nightGlows.push(glow(g, x, y + 0.07, z, 0.1)); };
const crateB = (b: Batch, x: number, y: number, z: number, w: number, hh: number, d: number, c = "#7a8a5a") => { bx(b, col(c), x - w / 2, y, z - d / 2, x + w / 2, y + hh, z + d / 2); for (const s of [0.02, hh - 0.12]) bx(b, col("#5a6a44"), x - w / 2 - 0.02, y + s, z + d / 2, x + w / 2 + 0.02, y + s + 0.1, z + d / 2 + 0.05); };
const shelfB = (b: Batch, o: number, x0: number, x1: number, y: number, seed: number) => { bx(b, col("#8a5a36"), o + x0, y, -4, o + x1, y + 0.06, -3.6); for (let x = x0 + 0.12, i = 0; x < x1 - 0.12; i++) { const w = 0.08 + 0.07 * hash(i, seed), hh = 0.26 + 0.14 * hash(i, seed + 1); bx(b, col(["#c8503c", "#3a6a8a", "#d8a040", "#5a8a5a", "#e8dcc0"][(i + seed) % 5]), o + x, y + 0.06, -3.94, o + x + w, y + 0.06 + hh, -3.68); x += w + 0.015; } };
export function buildRooms(g: THREE.Group, refs: Refs) {
  const b = new Batch(); NO_BOTTOM.add(b);
  { const o = ROOM_X[0]; roomShell(b, o); overWall(g, o, "#5a3c28"); // Heter's office
    bx(b, col("#9a6238"), o - 1.2, 0.74, -1.2, o + 1.2, 0.84, -0.3); bx(b, col("#7a4a2a"), o - 1.12, 0, -1.1, o + 1.12, 0.74, -0.42); for (const x of [-1.0, 0.44]) for (const y of [0.12, 0.42]) { bx(b, col("#9a6238"), o + x, y, -0.42, o + x + 0.56, y + 0.26, -0.36); bx(b, col("#d8b050"), o + x + 0.22, y + 0.1, -0.36, o + x + 0.34, y + 0.15, -0.31); }
    plane(g, 1.5, 1.7, lam("mapI", () => ({ map: ctex("mapIT", 600, 680, (q) => { q.fillStyle = "#f2e4bc"; q.fillRect(0, 0, 600, 680); q.fillStyle = "#b8cc8c"; q.strokeStyle = "#3a2430"; q.lineWidth = 9; q.beginPath(); q.moveTo(190, 50); q.lineTo(262, 50); q.lineTo(262, 170); q.lineTo(330, 270); q.lineTo(372, 330); q.lineTo(420, 380); q.lineTo(520, 372); q.lineTo(520, 610); q.lineTo(170, 610); q.lineTo(170, 420); q.lineTo(196, 330); q.lineTo(180, 230); q.closePath(); q.fill(); q.stroke(); q.fillStyle = "#8a9a6a"; for (const [x, y] of [[250, 300], [290, 350], [250, 390], [310, 420], [350, 400], [280, 450]]) { q.beginPath(); q.moveTo(x - 26, y + 20); q.lineTo(x, y - 26); q.lineTo(x + 26, y + 20); q.fill(); } q.fillStyle = "#3a2430"; q.font = "bold 58px serif"; q.textAlign = "center"; q.fillText("IDAHO", 344, 560); q.fillStyle = "#4a8ac0"; q.beginPath(); q.ellipse(214, 372, 16, 24, 0, 0, 7); q.fill(); q.fillStyle = "#d8322e"; q.beginPath(); q.arc(300, 360, 17, 0, 7); q.fill(); }) })), o + 0.95, 2.05, -3.88); bx(b, col("#7a4a2a"), o + 0.14, 1.14, -4, o + 1.76, 2.96, -3.92);
    dayWin(g, b, o - 1.35, 2.0); for (const [x, c] of [[2.5, "#7a8a7a"], [3.25, "#6e7e70"]] as const) { bx(b, col(c), o + x - 0.34, 0, -4, o + x + 0.34, 1.6, -3.4); for (const y of [0.1, 0.6, 1.1]) { bx(b, col("#93a392"), o + x - 0.28, y, -3.4, o + x + 0.28, y + 0.42, -3.34); bx(b, col("#e8dcc0"), o + x - 0.1, y + 0.2, -3.34, o + x + 0.1, y + 0.28, -3.28); } } b.add(new THREE.CylinderGeometry(0.16, 0.11, 0.24, 12).translate(o + 2.6, 1.72, -3.7), col("#c86a4a")); b.add(new THREE.IcosahedronGeometry(0.3, 1).translate(o + 2.6, 2.05, -3.7), col("#5a9a4a"));
    shelfB(b, o, -4.2, -2.5, 1.7, 3); shelfB(b, o, -4.2, -2.5, 2.3, 7); bx(b, col("#6a4a34"), o - 4.0, 0, -3.95, o - 2.7, 1.0, -3.4); b.add(new THREE.CylinderGeometry(0.05, 0.07, 0.03, 12).translate(o - 0.85, 0.86, -0.75), col("#3f7a5a")); lampH(b, g, refs, o + 0.3, 2.62, -0.6);
    for (let i = 0; i < 5; i++) bx(b, col(i % 2 ? "#f4eedf" : "#e4d8bc"), o + 0.84 + 0.02 * (i % 3), 0.84 + i * 0.035, -1.1, o + 1.12 + 0.02 * (i % 3), 0.87 + i * 0.035, -0.52); }
  { const o = ROOM_X[1]; roomShell(b, o); overWall(g, o, "#5a3c28"); // a warehouse of army surplus
    for (const [x, y, z, w] of [[-3.7, 0, -3.2, 1.3], [-3.7, 0.86, -3.2, 1.2], [-3.6, 1.7, -3.2, 1.1], [-2.3, 0, -3.3, 1.2], [-2.35, 0.86, -3.3, 1.1], [3.6, 0, -3.2, 1.3], [3.6, 0.86, -3.2, 1.2], [3.7, 1.7, -3.2, 1.0], [2.2, 0, -3.3, 1.2], [-3.9, 0, -1.5, 1.1], [3.95, 0, -1.4, 1.1]] as const) crateB(b, o + x, y, z, w, 0.8, 1.0);
    const pk = (x: number, y: number, z: number) => { b.add(new THREE.CapsuleGeometry(0.17, 0.3, 5, 12).rotateZ(Math.PI / 2).scale(1, 1, 0.8).translate(o + x, y + 0.16, z), col("#b8ac78")); for (const s of [-0.12, 0.12]) bx(b, col("#7a6a44"), o + x + s - 0.02, y, z - 0.16, o + x + s + 0.02, y + 0.345, z + 0.16); };
    for (const y of [1.0, 1.65, 2.3]) { bx(b, col("#8a5a36"), o - 1.5, y, -3.95, o + 1.4, y + 0.06, -3.4); for (let k = 0; k < 5; k++) pk(-1.2 + k * 0.56, y + 0.06, -3.62); } for (const x of [-1.52, 1.38]) bx(b, col("#6a4226"), o + x, 0, -3.95, o + x + 0.08, 2.9, -3.38);
    plane(g, 2.7, 0.5, lam("wsM", () => ({ map: signTex("wsT", [["U.S. ARMY SURPLUS|150", 0.54, "#fdf4e0"]], "#5a6a44", 1200, 220, "#fdf4e0", "sans-serif") })), o - 0.05, 3.08, -3.86); crateB(b, o, 0, -0.85, 1.4, 0.72, 1.0); for (const [x, y] of [[2.6, 0], [2.9, 0.34], [3.1, 0]]) pk(x, y, 0.4); lampH(b, g, refs, o + 1.7, 2.55, -1.0); }
  { const o = ROOM_X[2]; roomShell(b, o); overWall(g, o, "#5a3c28"); // the workshop
    bx(b, col("#b07a48"), o - 1.5, 0.78, -1.0, o + 1.5, 0.9, -0.15); for (const x of [-1.4, 1.28]) for (const z of [-0.94, -0.32]) bx(b, col("#7a5030"), o + x, 0, z, o + x + 0.12, 0.78, z + 0.12); bx(b, col("#7a5030"), o - 1.4, 0.2, -0.9, o + 1.4, 0.28, -0.25);
    bx(b, col("#d8b88a"), o - 0.2, 1.35, -4, o + 2.2, 2.95, -3.92); const st = col("#8a94a4"), hd = col("#c86a4a"); for (const [x, y] of [[0.1, 2.5], [0.5, 2.45], [0.9, 2.5]]) { line(b, hd, V(o + x, y - 0.5, -3.82), V(o + x, y, -3.82), 0.03, 6); bx(b, st, o + x - 0.12, y, -3.88, o + x + 0.12, y + 0.13, -3.76); } b.add(tri(V(o + 1.2, 1.7, -3.84), V(o + 2.0, 1.7, -3.84), V(o + 1.95, 2.0, -3.84)), dbl("#aab4c4")); bx(b, hd, o + 1.86, 1.68, -3.88, o + 2.12, 2.06, -3.8); line(b, st, V(o + 1.3, 2.3, -3.82), V(o + 1.9, 2.75, -3.82), 0.035, 6);
    dayWin(g, b, o - 1.7, 2.05); for (let k = 0; k < 7; k++) line(b, col(k % 2 ? "#d8b070" : "#c09a5c"), V(o - 3.4 + k * 0.17, 0, -3.3 - 0.05 * k), V(o - 3.6 + k * 0.17, 2.4 + 0.2 * (k % 3), -3.92), 0.05, 5); crateB(b, o + 3.4, 0, -3.3, 1.3, 0.8, 1.0, "#b88a54"); crateB(b, o + 3.4, 0.86, -3.3, 1.1, 0.7, 0.9, "#a87a48"); shelfB(b, o, 2.7, 4.2, 2.3, 5); lampH(b, g, refs, o + 0.6, 2.55, -0.5); for (let k = 0; k < 14; k++) line(b, col(["#8a9a4a", "#a8a858"][k % 2]), V(o + 0.95 + 0.03 * (k % 4), 0.93 + 0.012 * k, -0.85 + 0.04 * k), V(o + 1.48, 0.94 + 0.01 * k, -0.8 + 0.035 * k), 0.018, 5); }
  { const o = ROOM_X[3], al = lam("alM", () => ({ map: rep(ctex("alT", 512, 512, (q) => { q.fillStyle = "#b8bcae"; q.fillRect(0, 0, 512, 512); q.fillStyle = "#a4a89a"; q.fillRect(0, 0, 10, 512); q.fillRect(256, 0, 10, 512); q.fillStyle = "#83877c"; for (let y = 16; y < 512; y += 32) for (const x of [22, 244, 278, 500]) { q.beginPath(); q.arc(x, y, 5, 0, 7); q.fill(); } })) })), rib = col("#8c9184"); // inside the plane: the back wall has the open door, sky behind it
    bx(b, al, o - 4, -0.2, -2.6, o + 4, 0, 4, 1.6); for (const [x0, x1] of [[-4, -0.62], [0.86, 4]]) bx(b, al, o + x0, 0, -2.6, o + x1, 2.8, -2.44, 1.6); bx(b, al, o - 0.62, 2.2, -2.6, o + 0.86, 2.8, -2.44, 1.6); bx(b, al, o - 4.2, 0, -2.6, o - 4, 2.8, 4, 1.6); bx(b, al, o + 4, 0, -2.6, o + 4.2, 2.8, 4, 1.6);
    for (const x of [-3.2, -2.2, -1.2, 1.4, 2.4, 3.4]) { bx(b, rib, o + x - 0.07, 0, -2.44, o + x + 0.07, 2.8, -2.24); } for (const y of [0.55, 2.5]) { bx(b, rib, o - 4, y, -2.44, o - 0.7, y + 0.1, -2.32); bx(b, rib, o + 0.94, y, -2.44, o + 4, y + 0.1, -2.32); }
    const fr = col("#c8402e"); bx(b, fr, o - 0.74, 0, -2.44, o - 0.62, 2.32, -2.3); bx(b, fr, o + 0.86, 0, -2.44, o + 0.98, 2.32, -2.3); bx(b, fr, o - 0.74, 2.2, -2.44, o + 0.98, 2.32, -2.3); plane(g, 9, 3.2, lam("owal", () => ({ color: "#83877c" })), o, 4.38, -2.5);
    for (const [x, s] of [[-2.7, 1], [2.9, 1]] as const) { b.add(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 24).rotateX(Math.PI / 2).translate(o + x + 0.0 * s, 1.62, -2.42), rib); plane(g, 0.52, 0.52, lam("pw", () => ({ color: "#000", emissive: "#ffffff", emissiveMap: ctex("pwT", 128, 128, (q) => { q.fillStyle = "#83877c"; q.fillRect(0, 0, 128, 128); q.fillStyle = "#8fd0f0"; q.beginPath(); q.arc(64, 64, 60, 0, 7); q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.ellipse(70, 84, 40, 14, 0, 0, 7); q.fill(); }) })), o + x, 1.62, -2.35); }
    plane(g, 12, 9, lam("skyP", () => ({ color: "#000000", emissive: "#ffffff", emissiveIntensity: 1, emissiveMap: ctex("skyPT", 512, 384, (q) => { const gr = q.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, "#4aa0e0"); gr.addColorStop(0.6, "#a8dcf4"); gr.addColorStop(0.72, "#e8f0e4"); q.fillStyle = gr; q.fillRect(0, 0, 512, 384); q.fillStyle = "#8a90b8"; for (let i = 0; i < 9; i++) { q.beginPath(); q.moveTo(i * 64 - 60, 290); q.lineTo(i * 64, 236 + 18 * (i % 3)); q.lineTo(i * 64 + 60, 290); q.fill(); } q.fillStyle = "#4e8a5e"; q.fillRect(0, 284, 512, 100); }) })), o, 1.2, -9);
    refs.nightGlows.push(glow(g, o + 1.2, 2.62, -1.6, 0.07)); bx(b, col("#6a6e64"), o + 1.1, 2.7, -1.7, o + 1.3, 2.8, -1.5); }
  b.build(g);
}
