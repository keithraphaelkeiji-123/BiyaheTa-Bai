// "Wojtek": the world's sets and vehicles (world.ts builds them and poses them per frame).
// CAMP = a desert railway halt in Iran, 1942, and the army tents; PORT = the troopship's quay, 1944; ROOMS = two army
// tents (sleeping tent, company office); CASS = the supply point below Monte Cassino; ZOO = Edinburgh Zoo's bear enclosure.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri } from "./build";
import { ctex, water, planksHD, grassHD, stoneHD } from "./paint";
import { NOINK } from "./ink";
import { PL, QY, SHIP_Z, DECK, WALL_Z, CAMPC, GW0, GW1, TRUCK, TRUCK2, MOUNT, RIDGE, SUNSET_L, GUN, CASS } from "./story";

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
export type Refs = { nightGlows: THREE.Mesh[]; water: THREE.MeshLambertMaterial[]; waterTex: THREE.Texture[]; snow: THREE.Object3D[]; noSnow: THREE.Object3D[] };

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
const SAND = () => groundTex("sand", "#dcbf8a", "#c9a670", "#ead2a0", "#b08c5c");
const MUD = () => groundTex("mud", "#8a7a5c", "#6e5e44", "#a0906c", "#5a4a36");
/** canvas: khaki duck with seams and a few patches */
const canvasTex = (key: string, base: string) => ctex("cv" + key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,240,.05)" : "rgba(60,40,20,.07)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 70, 8 + r() * 26, r() * 3, 0, 7); g.fill(); }
  g.fillStyle = "rgba(60,40,20,.22)"; for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 4, 512);
  g.strokeStyle = "rgba(60,40,20,.3)"; g.lineWidth = 3; g.strokeRect(300, 120, 70, 60);
});
/** mud brick plaster with a few exposed bricks */
const mudTex = () => ctex("mudBrick", 512, 512, (g, r) => {
  g.fillStyle = "#c8a274"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,240,210,.12)" : "rgba(110,70,40,.12)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 60, 10 + r() * 30, 0, 0, 7); g.fill(); }
  for (let k = 0; k < 6; k++) { const x0 = r() * 440, y0 = r() * 440; for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - j; i++) { g.fillStyle = "#a87a52"; g.fillRect(x0 + i * 26 + j * 13, y0 + j * 13, 23, 10); } }
});
/** an ammunition crate side: planks, rope handles, a stencilled number */
const crateTex = () => ctex("crate", 256, 256, (g, r) => {
  g.fillStyle = "#6e6a3c"; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) { g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, y, 256, 4); }
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,220,.06)"; g.fillRect(r() * 256, r() * 256, 40, 3); }
  g.fillStyle = "#e8e0b0"; g.font = "bold 44px sans-serif"; g.textAlign = "center"; g.fillText("25 PR", 128, 140);
  g.strokeStyle = "#3a3020"; g.lineWidth = 8; g.strokeRect(4, 4, 248, 248);
});
/** the troopship's superstructure: three decks of portholes and windows */
const superTex = () => ctex("superT", 1024, 256, (g) => {
  g.fillStyle = "#a4a8aa"; g.fillRect(0, 0, 1024, 256);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 26; i++) { g.fillStyle = "#2a3040"; const x = 20 + i * 38, y = 30 + row * 80; if (row === 2) g.fillRect(x, y, 26, 34); else { g.beginPath(); g.arc(x + 13, y + 16, 11, 0, 7); g.fill(); } }
  g.fillStyle = "#9a9890"; for (let row = 1; row < 3; row++) g.fillRect(0, row * 80 + 5, 1024, 6);
});
const hullSideTex = () => ctex("hullSide", 1024, 256, (g, r) => {
  g.fillStyle = "#6a7078"; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#7a8088"; for (let i = 0; i < 40; i++) g.fillRect(r() * 1024, r() * 160, 60 + r() * 80, 30);
  g.fillStyle = "rgba(30,30,40,.35)"; for (let x = 0; x < 1024; x += 64) g.fillRect(x, 0, 2, 190); for (let y = 30; y < 190; y += 40) g.fillRect(0, y, 1024, 2);
  g.fillStyle = "#8a2a24"; g.fillRect(0, 196, 1024, 60); g.fillStyle = "#e8e4d8"; g.fillRect(0, 190, 1024, 6);
  g.fillStyle = "rgba(120,60,30,.5)"; for (let i = 0; i < 30; i++) g.fillRect(r() * 1024, 60 + r() * 120, 3, 30 + r() * 50);
});

// ---------------- vehicles ----------------
export type Kind = "loco" | "carriage" | "wagon" | "truck";
/** WW2 army truck in a local frame facing +z (cab at +z, open tail at -z), 6.6 m long */
const truckInto = (b: Batch, M: THREE.Matrix4, paint: string, load = true) => {
  const body = col(paint), dark = col("#2a2a26"), tilt = col("#7a7a52"), glass = col("#3a4450"), tyre = col("#1e1e1e"), wood = col("#7a5a3a");
  tbx(b, dark, M, -0.9, 0.55, -3.3, 0.9, 0.75, 3.2); // chassis
  tbx(b, body, M, -1.1, 0.75, 1.1, 1.1, 2.55, 3.0); tbx(b, body, M, -1.0, 0.75, 3.0, 1.0, 1.75, 3.4); // cab, bonnet
  tbx(b, glass, M, -0.95, 1.75, 2.98, 0.95, 2.4, 3.04); tbx(b, dark, M, -0.8, 0.9, 3.38, 0.8, 1.55, 3.45); // windscreen, grille
  for (const x of [-1.13, 1.13]) tbx(b, glass, M, x - 0.03, 1.75, 1.6, x + 0.03, 2.3, 2.6); // side windows
  tbx(b, wood, M, -1.15, 0.75, -3.3, 1.15, 1.35, 1.0); // the bed's sides
  tbx(b, col("#5a4a30"), M, -1.05, 0.95, -3.25, 1.05, 1.0, 0.95); // the bed floor
  // canvas tilt: hoops and the cover, open at the tail
  const hoopY = 2.7;
  tbx(b, tilt, M, -1.18, 1.35, -3.0, -1.12, hoopY, 1.0); tbx(b, tilt, M, 1.12, 1.35, -3.0, 1.18, hoopY, 1.0);
  tbx(b, tilt, M, -1.18, hoopY, -3.0, 1.18, hoopY + 0.12, 1.0);
  for (const z of [-2.2, 2.1]) for (const x of [-0.95, 0.95]) { b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 18).rotateZ(Math.PI / 2).translate(x, 0.5, z), tyre, M); b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.38, 10).rotateZ(Math.PI / 2).translate(x, 0.5, z), col("#5a5a50"), M); }
  for (const x of [-0.95, 0.95]) tbx(b, body, M, x - 0.25, 1.0, 1.55, x + 0.25, 1.1, 2.75); // mudguards
  for (const x of [-0.7, 0.7]) b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12).rotateX(Math.PI / 2).translate(x, 1.3, 3.42), col("#e8e0b0"), M);
  if (load) { const cm = lam("crateM", () => ({ map: crateTex() })); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) tbx(b, cm, M, -0.95 + j * 0.95, 1.0 + k * 0.42, -3.0 + i * 1.2, -0.05 + j * 0.95, 1.4 + k * 0.42, -2.0 + i * 1.2); }
};
export const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), lights: THREE.Mesh[] = [];
  const I = new THREE.Matrix4();
  if (kind === "loco") {
    // a steam locomotive along +x (front at x +6), black with a red buffer beam
    const blk = col(paint || "#26282a"), red = col("#a8322a"), brass = col("#c8a040"), wheel = col("#3a2a26");
    b.add(new THREE.CylinderGeometry(0.95, 0.95, 7.2, 20).rotateZ(Math.PI / 2).translate(2.2, 2.25, 0), blk);
    b.add(new THREE.CylinderGeometry(0.98, 0.98, 0.25, 20).rotateZ(Math.PI / 2).translate(5.85, 2.25, 0), col("#3a3c40"));
    tbx(b, blk, I, -3.4, 1.1, -1.4, -0.9, 3.9, 1.4); tbx(b, blk, I, -3.6, 3.9, -1.55, -0.7, 4.05, 1.55); // cab and roof
    tbx(b, col("#2a3040"), I, -3.42, 2.6, -1.0, -3.36, 3.5, 1.0);
    for (const z of [-1.42, 1.42]) tbx(b, col("#2a3040"), I, -2.6, 2.6, z - 0.03, -1.5, 3.4, z + 0.03);
    tbx(b, blk, I, -3.6, 0.7, -1.4, 6.4, 1.15, 1.4); // running board
    tbx(b, red, I, 6.2, 0.6, -1.4, 6.45, 1.2, 1.4);
    b.add(new THREE.CylinderGeometry(0.32, 0.4, 1.3, 14).translate(4.9, 3.6, 0), blk); b.add(new THREE.CylinderGeometry(0.45, 0.32, 0.2, 14).translate(4.9, 4.3, 0), blk);
    b.add(new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(2.4, 3.15, 0), brass);
    for (const x of [-1.8, 0.2, 2.2, 4.2]) for (const z of [-1.0, 1.0]) b.add(new THREE.CylinderGeometry(x > 3 ? 0.5 : 0.78, x > 3 ? 0.5 : 0.78, 0.18, 18).rotateX(Math.PI / 2).translate(x, x > 3 ? 0.62 : 0.85, z), wheel);
    for (const z of [-1.1, 1.1]) line(b, col("#9a9a9a"), V(-1.8, 0.85, z), V(2.2, 0.85, z), 0.06);
    lights.push(glow(g, 6.5, 2.3, 0, 0.18, [8, 7, 4]));
    b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 12).rotateZ(Math.PI / 2).translate(6.45, 2.3, 0), brass);
  } else if (kind === "carriage" || kind === "wagon") {
    // a passenger carriage (or a covered goods wagon) along x, 13 m long
    const c = col(paint || "#5a3a2a"), roofC = col("#3a3a3a"), wheel = col("#2a2a2a");
    tbx(b, col("#2a2a2a"), I, -6.6, 0.75, -1.2, 6.6, 1.0, 1.2);
    tbx(b, c, I, -6.5, 1.0, -1.4, 6.5, 3.4, 1.4);
    b.add(new THREE.CylinderGeometry(2.2, 2.2, 13.2, 20, 1, false, -0.7, 1.4).rotateZ(Math.PI / 2).rotateX(0).translate(0, 1.55, 0), roofC);
    if (kind === "carriage") for (let i = 0; i < 9; i++) for (const z of [-1.42, 1.42]) tbx(b, col("#2a3040"), I, -5.6 + i * 1.3, 2.2, z - 0.03, -4.9 + i * 1.3, 3.0, z + 0.03);
    else for (const z of [-1.42, 1.42]) { tbx(b, col("#4a3020"), I, -1.2, 1.1, z - 0.03, 1.2, 3.2, z + 0.03); }
    for (const x of [-5.2, -3.8, 3.8, 5.2]) for (const z of [-1.0, 1.0]) b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 16).rotateX(Math.PI / 2).translate(x, 0.5, z), wheel);
    for (const x of [-6.75, 6.75]) for (const z of [-0.8, 0.8]) b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 10).rotateZ(Math.PI / 2).translate(x, 0.95, z), col("#5a5a5a"));
  } else {
    truckInto(b, I, paint || "#5a6438", true);
  }
  b.build(g);
  return { g, lights };
};

// ---------------- shared bits ----------------
/** a ridge tent: centre (x, z), length along the local x axis, yaw; open door flap at +x */
const tent = (b: Batch, x: number, z: number, yaw: number, L = 4.4, W = 3.0, H = 2.3, c = "#a89a6a") => {
  const M = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z), m = lam("tentC" + c, () => ({ map: rep(canvasTex(c, c)), side: THREE.DoubleSide })), wall = 0.5;
  const P = (px: number, py: number, pz: number) => V(px, py, pz);
  const a = -L / 2, e = L / 2;
  b.add(quad(P(a, wall, W / 2), P(e, wall, W / 2), P(e, H, 0), P(a, H, 0), 2, 1), m, M);
  b.add(quad(P(e, wall, -W / 2), P(a, wall, -W / 2), P(a, H, 0), P(e, H, 0), 2, 1), m, M);
  b.add(quad(P(a, 0, W / 2), P(e, 0, W / 2), P(e, wall, W / 2), P(a, wall, W / 2), 2, 0.3), m, M);
  b.add(quad(P(e, 0, -W / 2), P(a, 0, -W / 2), P(a, wall, -W / 2), P(e, wall, -W / 2), 2, 0.3), m, M);
  b.add(quad(P(a, 0, -W / 2), P(a, 0, W / 2), P(a, wall, W / 2), P(a, wall, -W / 2)), m, M); b.add(tri(P(a, wall, -W / 2), P(a, wall, W / 2), P(a, H, 0)), m, M);
  // the front: two flaps tied back, a dark doorway
  b.add(quad(P(e, 0, 0.35), P(e, 0, W / 2), P(e, wall, W / 2), P(e, wall, 0.35)), m, M); b.add(quad(P(e, 0, -W / 2), P(e, 0, -0.35), P(e, wall, -0.35), P(e, wall, -W / 2)), m, M);
  b.add(tri(P(e, wall, 0.35), P(e, wall, W / 2), P(e, H * 0.92, 0.12)), m, M); b.add(tri(P(e, wall, -W / 2), P(e, wall, -0.35), P(e, H * 0.92, -0.12)), m, M);
  b.add(quad(P(e - 0.05, 0, -0.36), P(e - 0.05, 0, 0.36), P(e - 0.05, H * 0.9, 0.1), P(e - 0.05, H * 0.9, -0.1)), col("#2a2218"), M);
  for (const px of [a - 0.05, e + 0.05]) line(b, col("#6a5034"), V(px, 0, 0).applyMatrix4(M), V(px, H + 0.25, 0).applyMatrix4(M), 0.04);
  for (const [px, pz] of [[a - 0.9, 0], [e + 0.9, 0]] as const) line(b, col("#d8cfb0"), V(px * 1, 0.02, pz).applyMatrix4(M), V(px > 0 ? e + 0.05 : a - 0.05, H + 0.2, 0).applyMatrix4(M), 0.012, 4);
};
const mountain = (b: Batch, x: number, z: number, r: number, hgt: number, c: string, snow = 0) => {
  b.add(new THREE.ConeGeometry(r, hgt, 9, 1).translate(x, hgt / 2 - 2, z), col(c));
  if (snow) b.add(new THREE.ConeGeometry(r * snow, hgt * snow, 9, 1).translate(x, hgt - (hgt * snow) / 2 - 1.5, z), col("#f4f2ee"));
};
const tree = (b: Batch, x: number, y: number, z: number, s: number, leaf = "#4a7a3a", leaf2 = "#3f6a34") => {
  line(b, col("#6a4a30"), V(x, y - 0.2, z), V(x, y + 2.6 * s, z), 0.18 * s, 7);
  b.add(new THREE.IcosahedronGeometry(1.8 * s, 1).translate(x, y + 3.4 * s, z), col(leaf)); b.add(new THREE.IcosahedronGeometry(1.2 * s, 1).translate(x + 0.9 * s, y + 2.8 * s, z + 0.4 * s), col(leaf2));
};
const sandbags = (b: Batch, cx: number, cz: number, r: number, a0: number, a1: number, rows = 3) => {
  const n = Math.max(3, Math.round((r * (a1 - a0)) / 0.62));
  for (let l = 0; l < rows; l++) for (let i = 0; i < n; i++) { const a = a0 + ((i + (l % 2) * 0.5) / n) * (a1 - a0);
    b.add(new THREE.CapsuleGeometry(0.17, 0.36, 3, 8).rotateZ(Math.PI / 2).scale(1, 0.72, 1).rotateY(-a).translate(cx + Math.cos(a) * r, 0.13 + l * 0.24, cz + Math.sin(a) * r), col((i + l) % 2 ? "#a8946a" : "#9a865e")); }
};

// ---------------- CAMP: the desert halt in Iran ----------------
export function buildCamp(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  b.add(quad(V(-1200, 0, 1200), V(1200, 0, 1200), V(1200, 0, -1200), V(-1200, 0, -1200), 300, 300), lam("sandM", () => ({ map: rep(SAND()) })));
  // the line: ballast, sleepers, rails
  bx(b, col("#9a8c78"), -500, -0.2, -1.5, 500, 0.12, 1.5);
  for (let x = -120; x < 120; x += 0.75) bx(b, col("#5a4434"), x, 0.12, -1.2, x + 0.24, 0.2, 1.2);
  for (const z of [-0.72, 0.72]) bx(b, col("#6a6a70"), -500, 0.2, z - 0.04, 500, 0.32, z + 0.04);
  // the platform (planks on a stone edge) and its canopy
  bx(b, lam("platM", () => ({ map: rep(planksHD()) })), -28, 0, -8, 24, PL, -2.0, 3);
  bx(b, col("#b8a888"), -28, 0, -2.05, 24, PL + 0.03, -1.95);
  const post = col("#5a4030");
  for (let x = -6; x <= 6; x += 3) line(b, post, V(x, PL, -7.2), V(x, PL + 3.3, -7.2), 0.08);
  bx(b, col("#7a5236"), -7, PL + 3.3, -7.8, 7, PL + 3.45, -3.6); bx(b, col("#a8422a"), -7.1, PL + 3.45, -7.9, 7.1, PL + 3.6, -3.5);
  // the station: mud brick, flat roof with a parapet, a dark door and windows, a bench, a bell, a lamp
  const mud = lam("mudM", () => ({ map: rep(mudTex()) }));
  bx(b, mud, -8, 0, -19, 8, 4.4, -10, 3); bx(b, mud, -8.2, 4.4, -19.2, 8.2, 4.9, -9.8, 3);
  bx(b, col("#3a2a20"), -1.0, PL, -10.05, 1.0, 3.0, -9.95);
  for (const x of [-5.5, -3, 3, 5.5]) { bx(b, col("#2a2a30"), x - 0.55, 1.6, -10.05, x + 0.55, 2.8, -9.95); bx(b, col("#7a5236"), x - 0.7, 1.45, -10.12, x + 0.7, 1.6, -9.9); }
  bx(b, col("#6a4a30"), -4.2, PL + 0.42, -9.4, -2.2, PL + 0.5, -8.9); for (const x of [-4.1, -2.3]) bx(b, col("#5a3a26"), x - 0.05, PL, -9.35, x + 0.05, PL + 0.42, -8.95);
  bx(b, col("#c8a040"), 2.0, 2.6, -9.9, 2.3, 2.9, -9.6);
  // the water tower and a signal
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) line(b, col("#4a3a2a"), V(16 + dx * 1.3, 0, -14 + dz * 1.3), V(16 + dx, 6, -14 + dz), 0.12);
  b.add(new THREE.CylinderGeometry(2, 2, 3, 18).translate(16, 7.5, -14), col("#6a5a48")); b.add(new THREE.ConeGeometry(2.2, 1, 18).translate(16, 9.5, -14), col("#4a3a2a"));
  line(b, col("#3a3a3a"), V(30, 0, -3), V(30, 7, -3), 0.1); bx(b, col("#c8322a"), 30.1, 6.0, -3.3, 30.25, 6.3, -2.2);
  // telegraph poles along the line
  for (let x = -200; x < 200; x += 28) { line(b, col("#5a4030"), V(x, 0, -24), V(x, 7, -24), 0.12); bx(b, col("#5a4030"), x - 0.06, 6.4, -24.7, x + 0.06, 6.55, -23.3); }
  // crates and sacks on the platform
  for (const [x, z, s] of [[8, -6.5, 0.8], [8.9, -6.6, 0.6], [8.4, -6.5, 0.5], [-14, -6.8, 0.9], [-13.0, -7.0, 0.7]] as const) bx(b, col("#9a7a4a"), x - s / 2, PL + (s === 0.5 ? 0.8 : 0), z - s / 2, x + s / 2, PL + s + (s === 0.5 ? 0.8 : 0), z + s / 2);
  for (let i = 0; i < 5; i++) b.add(new THREE.CapsuleGeometry(0.22, 0.45, 4, 8).rotateZ(Math.PI / 2).scale(1, 0.75, 1).translate(-18 + i * 0.7, PL + 0.18, -7.2), col(i % 2 ? "#d8c49a" : "#c8b088"));
  // mountains around the plain (the Zagros), some with snow
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + 0.2 * hash(i, 1), d = 520 + 300 * hash(i, 2), hgt = 140 + 160 * hash(i, 3);
    mountain(b, Math.cos(a) * d, Math.sin(a) * d, 170 + 90 * hash(i, 4), hgt, ["#a8846a", "#9a7a6a", "#b0907a", "#8e7266"][i % 4], hgt > 230 ? 0.28 : 0); }
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, d = 260 + 60 * hash(i, 7); b.add(new THREE.SphereGeometry(60 + 30 * hash(i, 8), 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.25, 0.6).translate(Math.cos(a) * d, -1, Math.sin(a) * d), col("#c8a878")); }
  // poplars and a few mud houses toward the village
  for (let i = 0; i < 16; i++) { const x = -90 + i * 11 + 4 * hash(i, 9), z = -60 - 20 * hash(i, 10); line(b, col("#6a4a30"), V(x, 0, z), V(x, 3, z), 0.15); b.add(new THREE.SphereGeometry(1.4, 10, 8).scale(1, 3.2, 1).translate(x, 6.5, z), col(i % 2 ? "#6a8a3a" : "#5a7a34")); }
  for (let i = 0; i < 10; i++) { const x = -80 + i * 16, z = -80 - 14 * hash(i, 11), hh = 3 + 2 * hash(i, 12); bx(b, mud, x, 0, z, x + 7, hh, z + 6, 3); }
  // the army camp around CAMPC: rows of tents, a truck, a flag, a fire ring; clear ground for the action
  const [cx, , cz] = CAMPC;
  const tents: [number, number, number][] = [[-12, -10, 0.1], [-5, -11, 0], [2, -10.5, -0.05], [9, -11, 0.05], [16, -10, 0], [-13, -2, 1.57], [-13, 6, 1.6], [-14, 14, 1.5], [18, 3, -1.57], [19, 11, -1.6], [-6, 20, 3.14], [2, 21, 3.1]];
  for (const [x, z, y] of tents) tent(b, cx + x, cz + z, y);
  tent(b, cx + 24, cz - 8, 0.4, 6, 4, 3.0, "#9a8c5c");
  { const M = new THREE.Matrix4().makeRotationY(2.4).setPosition(cx + 14, 0, cz + 20); truckInto(b, M, "#7a7044", false); }
  line(b, col("#d8d8d8"), V(cx - 8, 0, cz - 4), V(cx - 8, 8, cz - 4), 0.06);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.add(new THREE.IcosahedronGeometry(0.22, 0).translate(cx - 1.5 + Math.cos(a) * 0.7, 0.1, cz + 2.5 + Math.sin(a) * 0.7), col("#7a7068")); }
  for (const [x, z] of [[-1.1, 2.4], [-1.8, 2.1], [-1.4, 2.9]] as const) line(b, col("#4a3020"), V(cx + x - 0.3, 0.08, cz + z), V(cx + x + 0.3, 0.14, cz + z + 0.1), 0.06);
  for (const [x, z] of [[-3.4, 4.6], [0.6, 4.8]] as const) bx(b, col("#7a5a3a"), cx + x - 0.7, 0, cz + z - 0.18, cx + x + 0.7, 0.42, cz + z + 0.18); // log benches
  for (const [x, z] of [[-9, -6], [-8.4, -6.2], [11, 15], [11.6, 15.3]] as const) bx(b, lam("crateM", () => ({ map: crateTex() })), cx + x - 0.3, 0, cz + z - 0.3, cx + x + 0.3, 0.45, cz + z + 0.3);
  b.build(g);
  const fl = plane(g, 1.4, 0.9, lam("plFlag", () => ({ map: ctex("plFlag", 64, 40, (q) => { q.fillStyle = "#f4f2ea"; q.fillRect(0, 0, 64, 20); q.fillStyle = "#d02030"; q.fillRect(0, 20, 64, 20); }), side: THREE.DoubleSide })), cx - 7.3, 7.5, cz - 4, 0.3);
  fl.castShadow = true;
  refs.nightGlows.push(glow(g, 5.0, PL + 2.9, -6.2, 0.1, [8, 6, 2.6]));
}

// ---------------- PORT: the troopship's quay ----------------
export function buildPort(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  { const t = rep(water()); t.repeat.set(300, 300); refs.waterTex.push(t); const wm = lam("portW", () => ({ map: t, color: "#c8d8e0" })); refs.water.push(wm as THREE.MeshLambertMaterial);
    b.add(quad(V(-2000, -0.6, 2000), V(2000, -0.6, 2000), V(2000, -0.6, 2.8), V(-2000, -0.6, 2.8), 1, 1), wm); }
  // the quay: stone edge, a paved deck, bollards, crane rails
  bx(b, lam("quayWall", () => ({ map: rep(stoneHD("quayS", ["#a8a092", "#9a9284", "#b2aa9c", "#928a7e"], "#6a645a")) })), -300, -4, -60, 300, QY, 2.8, 3);
  bx(b, col("#8a8478"), -300, QY, 2.4, 300, QY + 0.12, 2.8);
  for (const x of [-30, -18, 12, 26, 40]) { b.add(new THREE.CylinderGeometry(0.2, 0.25, 0.6, 10).translate(x, QY + 0.3, 2.1), col("#2a2a30")); line(b, col("#d8cfb0"), V(x, QY + 0.5, 2.1), V(x + 3, DECK - 1, SHIP_Z + 0.2), 0.03, 4); }
  for (const z of [-4, -2.6]) bx(b, col("#5a5a60"), -300, QY, z - 0.05, 300, QY + 0.06, z + 0.05);
  // warehouses and a dockside crane
  for (let i = 0; i < 10; i++) { const x = -120 + i * 26, hh = 9 + 4 * hash(i, 3); bx(b, col(["#c8b48a", "#a8784a", "#b8a888", "#d0c0a0"][i % 4]), x, QY, -50, x + 22, QY + hh, -26);
    bx(b, col("#2a2a30"), x + 7, QY, -26.1, x + 13, QY + 5, -25.95); bx(b, col("#7a4a3a"), x - 0.3, QY + hh, -51, x + 22.3, QY + hh + 0.4, -25); }
  { const cxr = 18, czr = -3.3; for (const [dx, dz] of [[-2, -1.2], [2, -1.2], [-2, 1.2], [2, 1.2]] as const) line(b, col("#3a4a5a"), V(cxr + dx, QY, czr + dz), V(cxr + dx * 0.4, QY + 9, czr + dz * 0.4), 0.16);
    bx(b, col("#3a4a5a"), cxr - 1.5, QY + 9, czr - 1.2, cxr + 1.5, QY + 11.5, czr + 1.2); bx(b, col("#c8b040"), cxr - 1.4, QY + 9.2, czr + 1.21, cxr + 1.4, QY + 9.5, czr + 1.3);
    line(b, col("#3a4a5a"), V(cxr, QY + 10, czr), V(cxr - 6, QY + 22, czr + 10), 0.22); line(b, col("#2a2420"), V(cxr - 6, QY + 22, czr + 10), V(cxr - 6, QY + 12, czr + 10), 0.025);
    bx(b, lam("crateM", () => ({ map: crateTex() })), cxr - 6.6, QY + 10.6, czr + 9.4, cxr - 5.4, QY + 11.6, czr + 10.6); }
  // cargo on the quay: crates, kit bags, a jeep-sized truck
  for (const [x, z, s] of [[-24, -6, 1.0], [-22.8, -6.2, 0.8], [-23.6, -6.0, 0.7], [6, -7, 1.0], [7.2, -7.1, 0.9], [-4, -12, 1.1]] as const) bx(b, lam("crateM", () => ({ map: crateTex() })), x - s / 2, QY + (s === 0.7 ? 1.0 : 0), z - s / 2, x + s / 2, QY + s + (s === 0.7 ? 1.0 : 0), z + s / 2);
  for (let i = 0; i < 8; i++) b.add(new THREE.CapsuleGeometry(0.24, 0.6, 4, 8).rotateZ(Math.PI / 2).translate(-17 + (i % 4) * 0.9, QY + 0.25 + Math.floor(i / 4) * 0.4, -5.5), col(i % 2 ? "#8a8260" : "#7a7454"));
  { const M = new THREE.Matrix4().makeRotationY(1.57).setPosition(-34, QY, -9); truckInto(b, M, "#5a6438", true); }
  // the troopship: grey hull along x (side at SHIP_Z), white superstructure, a funnel, masts, lifeboats
  { const x0 = -60, x1 = 50, z0 = SHIP_Z, z1 = SHIP_Z + 17, hullM = lam("hullSideM", () => ({ map: hullSideTex() }));
    b.add(quad(V(x1, -3, z0), V(x0, -3, z0), V(x0, DECK, z0), V(x1, DECK, z0), 6, 1), hullM);
    bx(b, col("#6a7078"), x0, -3, z0 + 0.02, x1, DECK, z1);
    b.add(quad(V(x1, -3, z0), V(x1 + 14, -1, (z0 + z1) / 2), V(x1 + 14, DECK + 1.2, (z0 + z1) / 2), V(x1, DECK, z0)), col("#6a7078"));
    b.add(quad(V(x1 + 14, -1, (z0 + z1) / 2), V(x1, -3, z1), V(x1, DECK, z1), V(x1 + 14, DECK + 1.2, (z0 + z1) / 2)), col("#6a7078"));
    b.add(tri(V(x1, DECK, z0), V(x1 + 14, DECK + 1.2, (z0 + z1) / 2), V(x1, DECK, z1)), col("#8a7a62"));
    bx(b, col("#a4a8aa"), x0, DECK, z0, x1, DECK + 0.9, z0 + 0.12); // bulwark
    for (let x = x0; x < x1; x += 1.2) line(b, col("#a4a8aa"), V(x, DECK + 0.9, z0 + 0.06), V(x, DECK + 1.6, z0 + 0.06), 0.02, 4);
    bx(b, col("#a4a8aa"), x0, DECK + 1.56, z0, x1, DECK + 1.64, z0 + 0.1);
    const sup = lam("superM", () => ({ map: superTex() }));
    bx(b, col("#a4a8aa"), -16, DECK, z0 + 3, 16, DECK + 7.2, z1 - 3);
    b.add(quad(V(16, DECK, z0 + 2.95), V(-16, DECK, z0 + 2.95), V(-16, DECK + 7.2, z0 + 2.95), V(16, DECK + 7.2, z0 + 2.95)), sup);
    bx(b, col("#a4a8aa"), -8, DECK + 7.2, z0 + 4, 8, DECK + 9.6, z1 - 4); bx(b, col("#2a3040"), -7.5, DECK + 8.2, z0 + 3.9, 7.5, DECK + 9.0, z0 + 3.98);
    b.add(new THREE.CylinderGeometry(2.0, 2.2, 8, 20).scale(1.3, 1, 1).translate(2, DECK + 13, (z0 + z1) / 2), col("#8a9096"));
    b.add(new THREE.CylinderGeometry(2.05, 2.05, 1.4, 20).scale(1.3, 1, 1).translate(2, DECK + 16.4, (z0 + z1) / 2), col("#1e1e22"));
    for (const x of [-40, 36]) { line(b, col("#8a7a62"), V(x, DECK, (z0 + z1) / 2), V(x, DECK + 18, (z0 + z1) / 2), 0.25); line(b, col("#8a7a62"), V(x - 4, DECK + 10, (z0 + z1) / 2), V(x + 4, DECK + 10, (z0 + z1) / 2), 0.14); }
    line(b, col("#3a3a3a"), V(-40, DECK + 18, (z0 + z1) / 2), V(2, DECK + 17, (z0 + z1) / 2), 0.03); line(b, col("#3a3a3a"), V(36, DECK + 18, (z0 + z1) / 2), V(2, DECK + 17, (z0 + z1) / 2), 0.03);
    for (let i = 0; i < 6; i++) { const x = -14 + i * 5.6; b.add(new THREE.CapsuleGeometry(0.75, 3.2, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.7, 1).translate(x, DECK + 7.0, z0 + 2.2), col("#8a9298")); for (const dx of [-1.6, 1.6]) line(b, col("#3a3a3a"), V(x + dx, DECK + 7.2, z0 + 3.0), V(x + dx, DECK + 8.0, z0 + 2.2), 0.05); }
    // a Red Ensign at the stern
    line(b, col("#d8d8d8"), V(x0 + 1, DECK, (z0 + z1) / 2), V(x0 - 1, DECK + 6, (z0 + z1) / 2), 0.06);
  }
  // the gangway along the hull, with handrails, its foot on the quay
  { const A = V(...GW0), C = V(...GW1), d = C.clone().sub(A), L = d.length(), geo = new THREE.BoxGeometry(L, 0.1, 1.1);
    geo.rotateZ(Math.atan2(d.y, d.x)); geo.translate((A.x + C.x) / 2, (A.y + C.y) / 2 + 0.05, A.z); b.add(geo, col("#8a6a4a"));
    for (const dz of [-0.55, 0.55]) { line(b, col("#a4a8aa"), V(A.x, A.y + 1.0, A.z + dz), V(C.x, C.y + 1.0, C.z + dz), 0.03); for (let u = 0; u <= 1.001; u += 0.125) { const p = A.clone().lerp(C, u); line(b, col("#a4a8aa"), V(p.x, p.y, p.z + dz), V(p.x, p.y + 1.0, p.z + dz), 0.025, 4); } }
    // the sign on two posts at the foot, above head height: NO ANIMALS ON BOARD (faces the quay, -z)
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.5), lam("noAnim", () => ({ map: signTex("noAnimT", [["NO ANIMALS|120", 0.4, "#f4f0e4"], ["ON BOARD|86", 0.78, "#f4f0e4"]], "#a8282a", 1024, 410, "#f4f0e4", "sans-serif") })));
    sm.position.set(A.x + 1.6, A.y + 2.15, A.z - 0.66); sm.rotation.y = Math.PI; g.add(sm);
    for (const dx of [-0.5, 0.5]) line(b, col("#3a3a3a"), V(A.x + 1.6 + dx, A.y, A.z - 0.6), V(A.x + 1.6 + dx, A.y + 2.4, A.z - 0.6), 0.04); }
  // the far shore and hills
  for (let i = 0; i < 10; i++) { const x = -900 + i * 200, d = 900 + 200 * hash(i, 4); b.add(new THREE.SphereGeometry(220 + 60 * hash(i, 5), 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.25, 0.5).translate(x, -3, d), col(["#a8a080", "#9a9a7a", "#b0a888"][i % 3])); }
  b.build(g);
}

// ---------------- ROOMS: two army tents ----------------
const tentRoom = (b: Batch, ox: number) => {
  const m = lam("tentIn", () => ({ map: rep(canvasTex("in", "#b8a878")), side: THREE.DoubleSide })), W = 4, Hw = 1.7, Hr = 3.6;
  bx(b, lam("tentFloor", () => ({ map: rep(planksHD()), color: "#d8c8a8" })), ox - 4, -0.2, -4, ox + 4, 0, 4, 2);
  b.add(quad(V(ox - 4, 0, W), V(ox + 4, 0, W), V(ox + 4, Hw, W), V(ox - 4, Hw, W), 2, 1), m); b.add(quad(V(ox + 4, 0, -W), V(ox - 4, 0, -W), V(ox - 4, Hw, -W), V(ox + 4, Hw, -W), 2, 1), m);
  b.add(quad(V(ox - 4, Hw, W), V(ox + 4, Hw, W), V(ox + 4, Hr, 0), V(ox - 4, Hr, 0), 2, 1), m); b.add(quad(V(ox + 4, Hw, -W), V(ox - 4, Hw, -W), V(ox - 4, Hr, 0), V(ox + 4, Hr, 0), 2, 1), m);
  for (const sx of [-4, 4]) { b.add(quad(V(ox + sx, 0, -W), V(ox + sx, 0, W), V(ox + sx, Hw, W), V(ox + sx, Hw, -W), 2, 1), m); b.add(tri(V(ox + sx, Hw, -W), V(ox + sx, Hw, W), V(ox + sx, Hr, 0)), m); }
  for (const x of [-3.9, 3.9]) line(b, col("#6a4a30"), V(ox + x, 0, 0), V(ox + x, Hr, 0), 0.06);
  line(b, col("#6a4a30"), V(ox - 4, Hr - 0.05, 0), V(ox + 4, Hr - 0.05, 0), 0.06);
};
const lantern = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number) => {
  line(b, col("#3a3a3a"), V(x, y + 0.3, z), V(x, 3.55, z), 0.01, 4);
  b.add(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 12).translate(x, y - 0.14, z), col("#8a2a2a")); b.add(new THREE.CylinderGeometry(0.11, 0.1, 0.06, 12).translate(x, y + 0.16, z), col("#8a2a2a"));
  b.add(new THREE.CylinderGeometry(0.07, 0.08, 0.24, 12, 1, true).translate(x, y, z), lam("lanGl", () => ({ color: "#fff2c8", side: THREE.DoubleSide })));
  refs.nightGlows.push(glow(g, x, y, z, 0.05, [9, 6.4, 2.6]));
};
export function buildRooms(g: THREE.Group, refs: Refs, ROOM_X: number[]) {
  const b = new Batch(); NO_BOTTOM.add(b);
  // 0: the sleeping tent: two camp beds with blankets, kit bags, a crate table with tins and the bottle's spot
  { const o = ROOM_X[0];
    tentRoom(b, o);
    for (const [x, z] of [[-1.6, -2.7], [1.5, -2.7]] as const) { bx(b, col("#5a4a30"), o + x - 1.0, 0.38, z - 0.4, o + x + 1.0, 0.44, z + 0.4); for (const dx of [-0.9, 0.9]) for (const dz of [-0.36, 0.36]) line(b, col("#4a3a2a"), V(o + x + dx, 0, z + dz), V(o + x + dx, 0.4, z + dz), 0.025, 4);
      bx(b, col(x < 0 ? "#6a5a40" : "#7a4a3a"), o + x - 0.6, 0.44, z - 0.42, o + x + 1.02, 0.52, z + 0.42); b.add(new THREE.CapsuleGeometry(0.12, 0.4, 4, 8).translate(o + x - 0.82, 0.58, z), col("#e8e0cc")); }
    bx(b, lam("crateM", () => ({ map: crateTex() })), o + 2.4, 0, 0.6, o + 3.2, 0.55, 1.4);
    for (const [x, z] of [[2.6, 0.9], [2.85, 1.1]] as const) { b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.11, 12).translate(o + x, 0.61, z), col("#e8e0cc")); b.add(new THREE.CylinderGeometry(0.051, 0.051, 0.05, 12).translate(o + x, 0.6, z), col("#3a6aa8")); }
    for (let i = 0; i < 3; i++) b.add(new THREE.CapsuleGeometry(0.24, 0.5, 4, 8).translate(o - 3.4 + i * 0.6, 0.45, 1.8 + 0.2 * (i % 2)), col(i % 2 ? "#8a8260" : "#7a7454"));
    line(b, col("#3a2a20"), V(o + 3.6, 0, -1.0), V(o + 3.7, 1.2, -0.9), 0.03); // a rifle against the pole
    bx(b, col("#5a6a4a"), o - 3.8, 0.01, -0.4, o - 2.6, 0.04, 0.8); // a folded groundsheet
    lantern(b, g, refs, o + 0.3, 2.3, 0.2); }
  // 1: the company office: a trestle desk, a typewriter, papers, a stamp, a map on the canvas, a flag
  { const o = ROOM_X[1];
    tentRoom(b, o);
    bx(b, col("#7a5a3a"), o - 1.0, 0.74, -0.9, o + 1.0, 0.8, 0.3); for (const dx of [-0.9, 0.9]) for (const dz of [-0.8, 0.2]) line(b, col("#5a3a22"), V(o + dx, 0, dz), V(o + dx, 0.74, dz), 0.03, 4);
    bx(b, col("#2a2a2a"), o + 0.45, 0.8, -0.7, o + 0.85, 0.95, -0.35); bx(b, col("#1e1e1e"), o + 0.48, 0.95, -0.66, o + 0.82, 1.0, -0.52);
    bx(b, col("#f0ead8"), o + 0.5, 0.95, -0.72, o + 0.8, 1.12, -0.69);
    bx(b, col("#f0ead8"), o - 0.7, 0.8, -0.6, o - 0.35, 0.81, -0.15);
    b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 10).translate(o - 0.85, 0.83, -0.75), col("#1e1e3a"));
    // (no stool: the bear sits on the floor in front of the desk)
    bx(b, col("#5a3a22"), o - 0.3, 0, -1.9, o + 0.3, 0.46, -1.4); bx(b, col("#5a3a22"), o - 0.3, 0.46, -1.9, o + 0.3, 0.5, -1.4);
    bx(b, col("#4a5a3a"), o + 2.4, 0, -2.6, o + 3.4, 1.2, -1.6); // filing chest
    const map = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), lam("mapT", () => ({ map: ctex("mapItaly", 512, 352, (q, r) => { q.fillStyle = "#e8dcbc"; q.fillRect(0, 0, 512, 352); q.fillStyle = "#9ab0c8"; q.fillRect(0, 0, 512, 352); q.fillStyle = "#e0d0a0"; q.beginPath(); q.moveTo(120, 0); q.lineTo(300, 0); q.lineTo(320, 90); q.lineTo(380, 190); q.lineTo(430, 260); q.lineTo(400, 300); q.lineTo(330, 240); q.lineTo(260, 170); q.lineTo(200, 110); q.closePath(); q.fill(); q.strokeStyle = "#5a4a3a"; q.lineWidth = 4; q.stroke(); q.fillStyle = "#c8282a"; q.beginPath(); q.arc(280, 170, 9, 0, 7); q.fill(); for (let i = 0; i < 30; i++) { q.fillStyle = "rgba(90,70,50,.3)"; q.fillRect(r() * 512, r() * 352, 2, 2); } q.strokeStyle = "#3a3020"; q.lineWidth = 10; q.strokeRect(0, 0, 512, 352); }) })));
    map.position.set(o - 1.6, 1.25, -3.82); g.add(map);
    const fl = plane(g, 1.0, 0.62, lam("plFlag2", () => ({ map: ctex("plFlag", 64, 40, (q) => { q.fillStyle = "#f4f2ea"; q.fillRect(0, 0, 64, 20); q.fillStyle = "#d02030"; q.fillRect(0, 20, 64, 20); }), side: THREE.DoubleSide })), o + 1.5, 1.35, -3.82); void fl;
    lantern(b, g, refs, o - 0.2, 2.2, -0.2); }
  b.build(g);
}

// ---------------- CASS: the supply point below Monte Cassino ----------------
export function buildCass(g: THREE.Group, refs: Refs) {
  void refs;
  const b = new Batch(), crateM = lam("crateM", () => ({ map: crateTex() }));
  // the mud sits 2 cm down so the road (top 0.06) clears it by 8 cm: at 6 cm the near road flickered to mud (shot 17)
  b.add(quad(V(-1500, -0.02, 1500), V(1500, -0.02, 1500), V(1500, -0.02, -1500), V(-1500, -0.02, -1500), 300, 300), lam("mudGM", () => ({ map: rep(MUD()) })));
  bx(b, lam("roadM", () => ({ map: rep(SAND()), color: "#b8a888" })), -3.2, -0.2, -200, 3.2, 0.06, 120, 4);
  // the trucks: the ammunition truck at the supply point (tail +z), a second by the stacks (its cab door gets the badge)
  { const M = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(TRUCK[0], 0, TRUCK[2]); truckInto(b, M, "#5a6438", true); }
  { const M = new THREE.Matrix4().setPosition(TRUCK2[0], 0, TRUCK2[2]); truckInto(b, M, "#5a6438", false); }
  { const M = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(1.6, 0, -12); truckInto(b, M, "#4e5a34", true); }
  // crate stacks: by the truck tail (east), at the guns (where he sets his crate down)
  const stack = (x: number, z: number, nx: number, nz: number, ny: number) => { for (let k = 0; k < ny; k++) for (let i = 0; i < nx - k; i++) for (let j = 0; j < nz; j++) bx(b, crateM, x + i * 0.62 + k * 0.31, k * 0.42, z + j * 0.92, x + i * 0.62 + k * 0.31 + 0.58, k * 0.42 + 0.4, z + j * 0.92 + 0.88); };
  stack(4.0, 5.6, 4, 2, 3); stack(4.2, 9.0, 3, 1, 2); stack(-4.6, 26.4, 3, 1, 2); stack(-3.0, 10.5, 2, 1, 1);
  // the guns: 25-pounders in sandbag pits up the road
  const gun = (x: number, z: number, yaw: number) => {
    const M = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z), olive = col("#4e5a34"), dk = col("#2a2a26");
    for (const dx of [-0.85, 0.85]) b.add(new THREE.CylinderGeometry(0.55, 0.55, 0.2, 18).rotateZ(Math.PI / 2).translate(dx, 0.55, 0), dk, M);
    tbx(b, olive, M, -0.9, 0.4, -0.15, 0.9, 0.75, 0.25); tbx(b, olive, M, -0.95, 0.5, 0.15, 0.95, 1.45, 0.24); // axle, shield
    b.add(new THREE.CylinderGeometry(0.09, 0.11, 2.8, 12).rotateX(Math.PI / 2 - 0.12).translate(0, 1.05, 1.3), olive, M);
    tbx(b, olive, M, -0.25, 0.55, -0.4, 0.25, 1.1, 0.4); tbx(b, olive, M, -0.15, 0.1, -3.0, 0.15, 0.35, -0.3); // breech, trail
    b.add(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 20).translate(0, 0.06, 0), dk, M); // firing platform
    sandbags(b, x, z, 3.2, -Math.PI * 0.1 + yaw * 0, Math.PI * 1.1, 3);
  };
  gun(GUN[0] - CASS[0], GUN[2] - CASS[2], 0); gun(-14, 31, 0.1); gun(-21, 29, 0.15);
  // the knoll by the guns (the final image), shell craters, ruined walls, stumps, telegraph line, wire
  b.add(new THREE.SphereGeometry(7, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.18, 1).translate(SUNSET_L[0], -0.05, SUNSET_L[2]), lam("mudGM", () => ({ map: rep(MUD()) })));
  for (let i = 0; i < 18; i++) { const x = (hash(i, 31) - 0.5) * 120, z = 20 + hash(i, 32) * 160; if (Math.abs(x) < 6) continue; b.add(new THREE.CylinderGeometry(1.2 + hash(i, 33), 1.6 + hash(i, 33), 0.08, 14).translate(x, 0.04, z), col("#5a4a38")); }
  for (let i = 0; i < 26; i++) { const x = (hash(i, 41) - 0.5) * 160, z = -20 + hash(i, 42) * 220; if (Math.abs(x) < 8) continue; const hh = 1 + 4 * hash(i, 43);
    line(b, col("#4a3a2a"), V(x, 0, z), V(x + 0.3 * (hash(i, 44) - 0.5), hh, z), 0.16 + 0.1 * hash(i, 45), 6); if (hh > 3) line(b, col("#4a3a2a"), V(x, hh * 0.7, z), V(x + 1.2, hh * 0.9, z + 0.3), 0.07, 5); }
  const st = lam("ruinS", () => ({ map: rep(stoneHD("ruinS", ["#c8bca6", "#bcb098", "#d2c6b0", "#b0a48c"], "#8a7e6a")) }));
  bx(b, st, 14, 0, 26, 22, 3.6, 26.6, 2); bx(b, st, 14, 0, 26, 14.6, 2.2, 32, 2); bx(b, st, 18, 3.6, 26, 22, 4.6, 26.6, 2); bx(b, st, 21.4, 0, 26, 22, 1.4, 31, 2);
  for (let i = 0; i < 12; i++) b.add(new THREE.IcosahedronGeometry(0.3 + 0.3 * hash(i, 51), 0).translate(13 + 9 * hash(i, 52), 0.2, 27 + 5 * hash(i, 53)), col("#b8ac96"));
  bx(b, st, -24, 0, -6, -14, 4, 2, 2); b.add(new THREE.CylinderGeometry(0.01, 7.6, 2.4, 4).rotateY(Math.PI / 4).scale(0.85, 1, 1.0).translate(-19, 5.2, -2), col("#a8603a"));
  for (let z = -60; z < 100; z += 24) { line(b, col("#5a4030"), V(-17, 0, z), V(-17, 6, z), 0.1); }
  sandbags(b, 6.5, 20, 2.2, 0, Math.PI * 2, 2);
  // Monte Cassino ahead: the mountain and the monastery ruin on its top; the ridge west; far hills
  // a steep truncated peak with shoulders either side; the monastery's long white walls on the flat top
  const top = MOUNT.r * MOUNT.k - 4, mx = MOUNT.x, mz = MOUNT.z;
  b.add(new THREE.CylinderGeometry(80, 430, top + 4, 14, 3).translate(mx, top / 2 - 2, mz), col("#86886a"));
  b.add(new THREE.CylinderGeometry(40, 380, 300, 12).translate(mx - 360, 148, mz + 80), col("#7e8264"));
  b.add(new THREE.CylinderGeometry(30, 420, 340, 12).translate(mx + 420, 168, mz + 120), col("#8a8c6e"));
  for (let i = 0; i < 40; i++) { const a = hash(i, 91) * Math.PI * 2, rr = 120 + 280 * hash(i, 92), yy = top * (1 - (rr - 80) / 350) - 4; if (yy < 10) continue; b.add(new THREE.IcosahedronGeometry(10 + 8 * hash(i, 93), 0).translate(mx + Math.cos(a) * rr * 0.98, yy, mz + Math.sin(a) * rr * 0.98), col(i % 2 ? "#6a7454" : "#9a9a86")); }
  { const wall = col("#e8dfcc");
    bx(b, wall, mx - 70, top - 10, mz - 34, mx + 70, top + 18, mz + 34); bx(b, wall, mx - 45, top + 18, mz - 24, mx - 12, top + 32, mz + 20); bx(b, wall, mx + 15, top + 18, mz - 28, mx + 48, top + 26, mz + 10);
    for (let i = 0; i < 9; i++) bx(b, col("#2a2a2a"), mx - 60 + i * 14, top + 4, mz - 34.6, mx - 54 + i * 14, top + 12, mz - 34.1);
    bx(b, col("#d8cfba"), mx - 8, top + 18, mz - 30, mx + 4, top + 38, mz - 18); }
  b.add(new THREE.SphereGeometry(RIDGE.r, 30, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, RIDGE.k, 1.4).translate(RIDGE.x, -2, RIDGE.z), col("#7a7a5a"));
  for (let i = 0; i < 14; i++) { const a = -0.6 + i * 0.25, d = 1500 + 200 * hash(i, 61); mountain(b, Math.sin(a) * d, Math.cos(a) * d, 300 + 120 * hash(i, 62), 380 + 200 * hash(i, 63), ["#8a8aa0", "#9a96a8", "#7e8296"][i % 3], 0.22); }
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2, d = 340 + 120 * hash(i, 71); if (Math.cos(a) > 0.6) continue; b.add(new THREE.SphereGeometry(80 + 40 * hash(i, 72), 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 0.6).translate(Math.sin(a) * d, -2, Math.cos(a) * d), col(["#7a8060", "#6e7458", "#868a6a"][i % 3])); }
  for (let i = 0; i < 20; i++) { const x = -60 + i * 6 + 3 * hash(i, 81), z = 70 + 30 * hash(i, 82); if (Math.abs(x) < 6) continue; line(b, col("#4a3a2a"), V(x, 0, z), V(x, 2, z), 0.12); b.add(new THREE.SphereGeometry(0.9, 8, 8).scale(1, 3.4, 1).translate(x, 4.6, z), col("#3a5a34")); }
  b.build(g);
}

// ---------------- ZOO: Edinburgh Zoo's bear enclosure ----------------
export function buildZoo(g: THREE.Group, refs: Refs) {
  const b = new Batch(), grassM = lam("grassZ", () => ({ map: rep(grassHD()) }));
  b.add(quad(V(-1200, 0, 1200), V(1200, 0, 1200), V(1200, 0, -1200), V(-1200, 0, -1200), 300, 300), grassM);
  const st = lam("zooS", () => ({ map: rep(stoneHD("zooS", ["#a8a296", "#9c968a", "#b2aca0", "#928c80"], "#6e685e")) }));
  // the enclosure: a rock back wall, a stone den, a pool, a log; the low front wall and iron railing at WALL_Z
  for (let i = 0; i < 30; i++) { const a = Math.PI * (0.05 + 0.9 * (i / 29)), r = 10 + 1.2 * hash(i, 1), s = 1.4 + 1.6 * hash(i, 2);
    b.add(new THREE.IcosahedronGeometry(s, 0).rotateY(i * 0.7).rotateX(i * 0.31).scale(1, 1.3, 1).translate(Math.cos(a) * r * 1.05, s * 0.8 + 1.4 * hash(i, 3), -Math.sin(a) * r * 0.85 - 1), col(["#8a8478", "#7a7468", "#969084"][i % 3])); }
  bx(b, st, 3.5, 0, -8, 8.5, 3.2, -4, 2); bx(b, col("#1e1a1a"), 5.2, 0, -4.06, 6.8, 2.0, -3.94); bx(b, st, 3.3, 3.2, -8.2, 8.7, 3.5, -3.8, 2);
  { const t = rep(water()); t.repeat.set(2, 2); refs.waterTex.push(t); const wm = lam("zooW", () => ({ map: t, color: "#a8b8c0" })); refs.water.push(wm as THREE.MeshLambertMaterial);
    b.add(quad(V(-6.6, 0.06, -1.6), V(-2.4, 0.06, -1.6), V(-2.4, 0.06, -5.2), V(-6.6, 0.06, -5.2)), wm);
    for (const [x0, z0, x1, z1] of [[-6.9, -1.6, -2.1, -1.3], [-6.9, -5.5, -2.1, -5.2], [-6.9, -5.2, -6.6, -1.6], [-2.4, -5.2, -2.1, -1.6]] as const) bx(b, st, x0, 0, z0, x1, 0.22, z1); }
  line(b, col("#6a4a30"), V(1.5, 0.25, 0.5), V(5.5, 0.6, -1.5), 0.3, 8);
  bx(b, st, -12, 0, WALL_Z - 0.2, 12, 0.55, WALL_Z + 0.2, 2);
  for (let x = -11.5; x <= 11.5; x += 0.5) line(b, col("#1e2226"), V(x, 0.55, WALL_Z), V(x, 1.25, WALL_Z), 0.018, 4);
  for (const y of [0.85, 1.25]) line(b, col("#1e2226"), V(-12, y, WALL_Z), V(12, y, WALL_Z), 0.03, 5);
  bx(b, st, -1.82, 0, WALL_Z - 0.22, -1.38, 1.3, WALL_Z + 0.22); bx(b, st, -1.88, 1.3, WALL_Z - 0.28, -1.32, 1.38, WALL_Z + 0.28); // the stone post
  // the visitors' path, benches, lamp posts, trees; the gate with its sign; Edinburgh's hills behind
  bx(b, lam("pathZ", () => ({ map: rep(SAND()), color: "#c8c0b0" })), -14, -0.2, WALL_Z + 0.25, 14, 0.05, WALL_Z + 4.0, 3);
  bx(b, lam("pathZ", () => ({ map: rep(SAND()), color: "#c8c0b0" })), -2, -0.2, WALL_Z + 4.0, 2, 0.05, 40, 3);
  for (const x of [-7, 6]) { bx(b, col("#5a3a22"), x - 0.8, 0.42, WALL_Z + 3.3, x + 0.8, 0.48, WALL_Z + 3.7); bx(b, col("#5a3a22"), x - 0.8, 0.48, WALL_Z + 3.66, x + 0.8, 0.9, WALL_Z + 3.72); for (const dx of [-0.7, 0.7]) bx(b, col("#2a2a2a"), x + dx - 0.04, 0, WALL_Z + 3.35, x + dx + 0.04, 0.42, WALL_Z + 3.65); }
  for (const [x, z] of [[-10, WALL_Z + 3.6], [10, WALL_Z + 3.6], [-2.6, 20], [2.6, 20]] as const) { line(b, col("#1e2226"), V(x, 0, z), V(x, 3.2, z), 0.06, 6); b.add(new THREE.CylinderGeometry(0.16, 0.08, 0.36, 6).translate(x, 3.4, z), col("#1e2226")); refs.nightGlows.push(glow(g, x, 3.38, z, 0.09, [8, 6.2, 3])); }
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, d = 18 + 16 * hash(i, 5), x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9; if (Math.abs(x) < 4 && z > 10) continue; tree(b, x, 0, z, 1.1 + 0.6 * hash(i, 6), i % 3 ? "#4a6a3a" : "#5a7a3a", "#3a5a30"); }
  for (const x of [-3.4, 2.6]) { bx(b, st, x, 0, 20.6, x + 0.8, 4.2, 21.4, 2); bx(b, st, x - 0.1, 4.2, 20.5, x + 0.9, 4.45, 21.5); }
  bx(b, col("#1e2226"), -2.6, 3.2, 20.9, 2.6, 3.3, 21.1);
  for (let x = -2.4; x < 2.5; x += 0.3) line(b, col("#1e2226"), V(x, 0, 21), V(x, 2.4, 21), 0.02, 4);
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.9), lam("zooSign", () => ({ map: signTex("zooSignT", [["EDINBURGH ZOO|150", 0.53, "#f4ead0"]], "#2a4a3a", 1280, 240, "#d8b060") })));
  sm.position.set(-0.4, 3.85, 21.15); g.add(sm); bx(b, col("#2a4a3a"), -2.8, 3.38, 21.0, 2.0, 4.32, 21.1, 0); // a solid back, so it no longer looks like an empty frame from inside
  for (let i = 0; i < 8; i++) { const a = 0.5 + i * 0.3, d = 900 + 120 * (i % 3); b.add(new THREE.SphereGeometry(240 + 60 * (i % 3), 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 0.6).translate(Math.cos(a) * d, -3, -Math.sin(a) * d), col(["#6a7a5a", "#5e6e52", "#748462"][i % 3])); }
  b.build(g);
  // snow (shot 26 only): a white layer over the ground, caps on the wall and den
  const sb = new Batch(), snowM = col("#eef0f6"), sg = new THREE.Group();
  bx(sb, snowM, -40, -0.1, -40, 40, 0.12, 40); bx(sb, snowM, -12, 0.55, WALL_Z - 0.21, 12, 0.6, WALL_Z + 0.21); bx(sb, snowM, -1.9, 1.38, WALL_Z - 0.29, -1.3, 1.43, WALL_Z + 0.29); bx(sb, snowM, 3.3, 3.5, -8.2, 8.7, 3.6, -3.8);
  sb.build(sg); g.add(sg); refs.snow.push(sg);
}
