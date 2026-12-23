// "Togo": the world's sets and vehicles (world.ts builds them and poses them per frame).
// ICE = frozen Norton Sound; SHORE = the beach and the ice sheet that breaks up; TRAIL = railhead, neighbour's house,
// Seppala's kennel, relay trail, roadhouse, blizzard trail, the long ridge; NOME = Front Street, the frozen harbour, the
// plane; ROOMS = the ward and the doctor's office; PARK = Central Park (Balto) and Seward Park (Togo).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri } from "./build";
import { ctex, water, planksHD, grassHD, stoneHD } from "./paint";
import { NOINK } from "./ink";
import { SHIPN, PLANE, ROCK, PED, SEW, RAILX, NEIGH, HOME, ROADH, BLIZ, RIDGE_Y, RIDGE_Z } from "./story";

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
export type Refs = { nightGlows: THREE.Mesh[]; water: THREE.MeshLambertMaterial[]; waterTex: THREE.Texture[]; floes: Floe[]; sheet?: THREE.Group; glass: THREE.Object3D[]; broken: THREE.Object3D[]; veil: THREE.Object3D[]; zones: { x: number; g: THREE.Group }[] };
/** one plate of the sea ice at the beach: its centre, its distance from the first crack, a random seed */
export type Floe = { m: THREE.Mesh; x: number; z: number; d: number; s: number };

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
export type Kind = "loco" | "carriage" | "wagon" | "sled" | "gang" | "gang1";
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
    b.add(new THREE.CylinderGeometry(2.2, 2.2, 13.2, 20, 1, false, Math.PI / 2 - 0.7, 1.4).rotateZ(Math.PI / 2).rotateX(0).translate(0, 1.55, 0), roofC);
    if (kind === "carriage") for (let i = 0; i < 9; i++) for (const z of [-1.42, 1.42]) tbx(b, lam("carLit", () => ({ color: "#ffd27a", emissive: "#e09a3a", emissiveIntensity: 0.9 })), I, -5.6 + i * 1.3, 2.2, z - 0.03, -4.9 + i * 1.3, 3.0, z + 0.03);
    else for (const z of [-1.42, 1.42]) { tbx(b, col("#4a3020"), I, -1.2, 1.1, z - 0.03, 1.2, 3.2, z + 0.03); }
    for (const x of [-5.2, -3.8, 3.8, 5.2]) for (const z of [-1.0, 1.0]) b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 16).rotateX(Math.PI / 2).translate(x, 0.5, z), wheel);
    for (const x of [-6.75, 6.75]) for (const z of [-0.8, 0.8]) b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 10).rotateZ(Math.PI / 2).translate(x, 0.95, z), col("#5a5a5a"));
  } else if (kind === "sled") {
    // a basket dog sled, front +z: birch runners curling up, stanchions, a slatted bed, a lashed canvas load, the handlebar
    const wd = col(paint || "#b07a48"), dk = col("#5a3a22"), rope = col("#e8d8b0"), cv = lam("sledCv", () => ({ map: rep(canvasTex("sledc", "#c9b488")) }));
    for (const x of [-0.34, 0.34]) { tbx(b, dk, I, x - 0.045, 0.0, -1.7, x + 0.045, 0.06, 1.25);
      b.add(new THREE.TorusGeometry(0.3, 0.045, 6, 12, Math.PI / 2).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2).translate(x, 0.33, 1.25), dk);
      for (const z of [-1.15, -0.45, 0.25, 0.95]) line(b, wd, V(x, 0.05, z), V(x * 0.94, 0.62, z - 0.05), 0.03, 6);
      line(b, wd, V(x * 0.94, 0.62, -1.2), V(x, 0.42, 1.52), 0.032, 6); line(b, wd, V(x * 0.94, 0.3, -1.2), V(x, 0.3, 1.3), 0.03, 6);
      line(b, wd, V(x, 0.06, -1.15), V(x * 0.9, 1.12, -1.38), 0.036, 6); }
    line(b, wd, V(-0.36, 1.12, -1.38), V(0.36, 1.12, -1.38), 0.045, 8); line(b, wd, V(-0.36, 0.4, 1.52), V(0.36, 0.4, 1.52), 0.045, 8);
    for (let z = -1.1; z < 1.2; z += 0.2) tbx(b, wd, I, -0.33, 0.27, z, 0.33, 0.31, z + 0.12);
    b.add(new THREE.CapsuleGeometry(0.3, 1.35, 5, 12).rotateX(Math.PI / 2).scale(1, 0.78, 1).translate(0, 0.53, -0.05), cv);
    for (const z of [-0.7, -0.2, 0.3, 0.7]) b.add(new THREE.TorusGeometry(0.305, 0.022, 5, 16).scale(1, 0.8, 1).translate(0, 0.53, z), rope);
  } else if (kind === "gang" || kind === "gang1") {
    // the gangline from the sled's bow (+z) to the lead dog, a tug line to each dog's back
    const rp = col("#7a5a38"), z1 = kind === "gang" ? 6.3 : 3.6;
    line(b, rp, V(0, 0.4, 1.5), V(0, 0.5, z1), 0.018, 5);
    for (const z of kind === "gang" ? [2.2, 3.6, 5.0] : [2.2]) for (const x of [-0.42, 0.42]) line(b, rp, V(0, 0.43, z - 0.45), V(x, 0.62, z), 0.013, 4);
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

// ---------------- snow-world pieces ----------------
const snowTex = () => ctex("snowT", 1024, 1024, (g, r) => { g.fillStyle = "#dbe4f0"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.5 ? "rgba(180,196,224,0.28)" : "rgba(250,252,255,0.45)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 60 + r() * 220, 20 + r() * 60, r() * 0.4, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(160,180,212,0.35)"; g.lineWidth = 5; for (let i = 0; i < 26; i++) { const x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 60, y - 16, x + 130 + 60 * r(), y + 4); g.stroke(); }
  for (let i = 0; i < 700; i++) { g.fillStyle = r() > 0.6 ? "rgba(255,255,255,0.9)" : "rgba(170,186,214,0.5)"; g.fillRect(r() * 1024, r() * 1024, 2, 2); } });
const snowM = () => lam("snowL", () => ({ map: rep(snowTex()) }));
const snowPure = () => col("#e6edf6");
/** the packed trail: runner grooves and paw prints */
const trackM = () => lam("trackL", () => ({ map: rep(ctex("trackT", 512, 512, (g, r) => { g.fillStyle = "#c6d1e2"; g.fillRect(0, 0, 512, 512);
  for (const y of [150, 350]) { g.fillStyle = "rgba(140,160,196,0.75)"; g.fillRect(0, y, 512, 16); g.fillStyle = "rgba(244,248,255,0.8)"; g.fillRect(0, y - 7, 512, 7); }
  for (let i = 0; i < 40; i++) { const x = r() * 512, y = 170 + r() * 170; g.fillStyle = "rgba(140,158,192,0.7)"; g.beginPath(); g.ellipse(x, y, 9, 7, 0, 0, 7); g.fill(); for (const d of [-7, 0, 7]) { g.beginPath(); g.arc(x + 10, y + d, 3, 0, 7); g.fill(); } } })) }));
const iceTex = () => ctex("iceT", 1024, 1024, (g, r) => { g.fillStyle = "#bcd3e6"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 46; i++) { g.fillStyle = r() > 0.45 ? "rgba(236,244,252,0.62)" : "rgba(120,168,206,0.34)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 80 + r() * 200, 24 + r() * 70, r() * 0.7, 0, 7); g.fill(); }
  const crack = (w: number, c: string, n: number, st: number) => { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < n; i++) { let x = r() * 1024, y = r() * 1024, a = r() * 6.28; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * st; y += Math.sin(a) * st; g.lineTo(x, y); } g.stroke(); } };
  crack(5, "rgba(70,116,158,0.6)", 14, 60); crack(2, "rgba(255,255,255,0.8)", 26, 50); });
const spruce = (b: Batch, x: number, z: number, s: number, y0 = 0) => {
  const g1 = col("#1e4636"), g2 = col("#28553f"), w = col("#eef3fa"), tr = col("#4a3424");
  b.add(new THREE.CylinderGeometry(0.1 * s, 0.16 * s, 1.3 * s, 5).translate(x, y0 + 0.55 * s, z), tr);
  for (let k = 0; k < 4; k++) { const r = (1.25 - 0.26 * k) * s, hh = (1.8 - 0.24 * k) * s, y = y0 + (0.7 + 1.0 * k) * s;
    b.add(new THREE.ConeGeometry(r, hh, 8).translate(x, y + hh / 2, z), k % 2 ? g2 : g1); b.add(new THREE.ConeGeometry(r * 0.8, hh * 0.56, 8).translate(x, y + hh * 0.72 + 0.09 * s, z), w); }
};
/** a wind-shaped drift */
const drift = (b: Batch, x: number, z: number, w: number, hgt: number, d: number, m: THREE.Material = snowPure()) => b.add(new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(w, hgt, d).translate(x, -0.03, z), m);
/** a block of pressure-ridge ice, tilted */
const iceBlock = (b: Batch, x: number, y: number, z: number, s: number, i: number) => {
  const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.0 * (hash(i, 1) - 0.5), 6 * hash(i, 2), 1.2 * (hash(i, 3) - 0.5))).setPosition(x, y, z);
  b.add(boxGeo(V(-s, -s * 0.35, -s * 0.7), V(s, s * 0.35, s * 0.7), 0, true), col(["#cfe4f4", "#a8cce6", "#e6f1fa"][i % 3]), M);
};
const ridgeLine = (b: Batch, x0: number, z0: number, x1: number, z1: number, n: number, s: number, seed: number) => { for (let i = 0; i < n; i++) { const u = (i + 0.7 * hash(i, seed)) / n, k = s * (0.55 + 0.75 * hash(i, seed + 1)); iceBlock(b, x0 + (x1 - x0) * u, k * 0.25, z0 + (z1 - z0) * u + (hash(i, seed + 2) - 0.5) * s * 1.6, k, i + seed * 31); } };
const logTex = () => ctex("logs", 512, 512, (g, r) => { g.fillStyle = "#8a5c38"; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 64) { g.fillStyle = "#a06e44"; g.fillRect(0, y + 8, 512, 26); g.fillStyle = "#6a4428"; g.fillRect(0, y + 46, 512, 12); g.fillStyle = "#3e2616"; g.fillRect(0, y + 58, 512, 6); for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(60,36,20,.35)"; g.fillRect(r() * 512, y + 10 + r() * 34, 40 + r() * 60, 3); } } });
const logM = () => lam("logM", () => ({ map: rep(logTex()) }));
/** a paned window on a wall facing +z (or -z with s = -1): lit or dark */
const win = (b: Batch, x: number, y: number, z: number, w: number, hh: number, s: number, lit: boolean, frame = "#e8e0cc") => {
  const f = col(frame), t = 0.07, zz = (a: number, c: number): [number, number] => (s > 0 ? [z + a, z + c] : [z - c, z - a]);
  const [p0, p1] = zz(0, 0.08), [f0, f1] = zz(0.02, 0.32);
  bx(b, lit ? lam("winLit", () => ({ color: "#ffd27a", emissive: "#d88a2a", emissiveIntensity: 0.75 })) : col("#3c4c66"), x - w / 2, y, p0, x + w / 2, y + hh, p1);
  bx(b, f, x - w / 2 - t, y - t, f0, x + w / 2 + t, y, f1); bx(b, f, x - w / 2 - t, y + hh, f0, x + w / 2 + t, y + hh + t, f1); for (const q of [-w / 2 - t / 2, 0, w / 2 + t / 2]) bx(b, f, x + q - t / 2, y, f0, x + q + t / 2, y + hh, f1); bx(b, f, x - w / 2, y + hh / 2 - t / 2, f0, x + w / 2, y + hh / 2 + t / 2, f1);
  bx(b, snowPure(), x - w / 2 - 0.06, y, f1 - (s > 0 ? 0 : 0.17), x + w / 2 + 0.06, y + 0.07, f1 + (s > 0 ? 0.1 : 0) );
};
/** a gabled roof along x with a thick snow blanket */
const snowRoof = (b: Batch, x0: number, x1: number, z0: number, z1: number, y: number, rise: number) => {
  const zc = (z0 + z1) / 2, wd = col("#5a3a26"), e = 0.45, rf = (dy: number, m: THREE.Material, o: number) => { const A = y + dy, R2 = y + rise + dy;
    b.add(quad(V(x0 - o, A, z1 + o), V(x1 + o, A, z1 + o), V(x1 + o, R2, zc), V(x0 - o, R2, zc)), m); b.add(quad(V(x1 + o, A, z0 - o), V(x0 - o, A, z0 - o), V(x0 - o, R2, zc), V(x1 + o, R2, zc)), m);
    b.add(tri(V(x1 + o, A, z1 + o), V(x1 + o, A, z0 - o), V(x1 + o, R2, zc)), m); b.add(tri(V(x0 - o, A, z0 - o), V(x0 - o, A, z1 + o), V(x0 - o, R2, zc)), m);
    b.add(quad(V(x0 - o, A, z0 - o), V(x1 + o, A, z0 - o), V(x1 + o, A, z1 + o), V(x0 - o, A, z1 + o)), m); };
  rf(0.06, wd, e); rf(0.22, snowPure(), e + 0.08);
};
/** a wall piece whose front face takes its texture from its place, so pieces round an opening line up */
const wallBox = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number) => { const g = boxGeo(V(x0, y0, z0), V(x1, y1, z1), t, true), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) if (Math.abs(n.getZ(i)) > 0.5) uv.setXY(i, p.getX(i) / t, p.getY(i) / t); b.add(g, m); };
/** a log house, front wall at z1 facing +z */
const logHouse = (b: Batch, x0: number, x1: number, z0: number, z1: number, hh: number, hole?: [number, number, number, number]) => {
  if (!hole) bx(b, logM(), x0, 0, z0, x1, hh, z1, 2.2);
  else { const [hx0, hy0, hx1, hy1] = hole, m = logM(), t = 0.3; // a real opening in the front wall (the puppy's window)
    bx(b, m, x0, 0, z0, x1, hh, z0 + t, 2.2); bx(b, m, x0, 0, z0, x0 + t, hh, z1, 2.2); bx(b, m, x1 - t, 0, z0, x1, hh, z1, 2.2);
    wallBox(b, m, x0, 0, z1 - t, hx0, hh, z1, 2.2); wallBox(b, m, hx1, 0, z1 - t, x1, hh, z1, 2.2); wallBox(b, m, hx0, 0, z1 - t, hx1, hy0, z1, 2.2); wallBox(b, m, hx0, hy1, z1 - t, hx1, hh, z1, 2.2);
    bx(b, lam("inWarm", () => ({ color: "#8a4a26", emissive: "#a8541e", emissiveIntensity: 0.5 })), hx0 - 0.4, 0.2, z1 - 1.6, hx1 + 0.4, hh - 0.1, z1 - 1.5); }
  snowRoof(b, x0, x1, z0, z1, hh, 1.7);
  bx(b, col("#7a5a48"), x1 - 1.4, hh + 0.3, (z0 + z1) / 2 - 0.35, x1 - 0.7, hh + 2.7, (z0 + z1) / 2 + 0.35); bx(b, snowPure(), x1 - 1.45, hh + 2.7, (z0 + z1) / 2 - 0.4, x1 - 0.65, hh + 2.85, (z0 + z1) / 2 + 0.4);
};
// a deep frame round a set-back door: jumps of 0.25 m, so the ink on it is one steady line, not dashes
const door = (b: Batch, x: number, z: number, c: string) => { const f = col("#e8e0cc"); for (const s of [-1, 1]) bx(b, f, x + s * 0.57 - 0.07, 0, z, x + s * 0.57 + 0.07, 2.18, z + 0.32); bx(b, f, x - 0.64, 2.18, z, x + 0.64, 2.32, z + 0.32); bx(b, col(c), x - 0.5, 0, z, x + 0.5, 2.18, z + 0.07); bx(b, col("#d8b050"), x + 0.3, 1.0, z + 0.07, x + 0.4, 1.12, z + 0.3); };
const hills = (b: Batch, cx: number, cz: number, n: number, d0: number, d1: number, seed: number, skip?: (a: number) => boolean) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.2 * hash(i, seed), d = d0 + (d1 - d0) * hash(i, seed + 1); if (skip?.(a)) continue; const r = 90 + 80 * hash(i, seed + 2);
  b.add(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.4, 0.32 + 0.3 * hash(i, seed + 3), 0.8).translate(cx + Math.cos(a) * d, -3, cz + Math.sin(a) * d), col(["#cfdaea", "#c2d0e4", "#dbe4f0"][i % 3])); } };
const lampPost = (b: Batch, g: THREE.Group, refs: Refs, x: number, z: number, hh = 3.4, always = false) => { line(b, col("#22262c"), V(x, 0, z), V(x, hh, z), 0.06, 8); b.add(new THREE.CylinderGeometry(0.14, 0.09, 0.3, 8).translate(x, hh + 0.12, z), col("#22262c")); b.add(new THREE.ConeGeometry(0.24, 0.2, 8).translate(x, hh + 0.62, z), col("#22262c")); const gl = glow(g, x, hh + 0.38, z, 0.14); if (!always) refs.nightGlows.push(gl); };

// ---------------- ICE: the frozen sea ----------------
export function buildIce(g: THREE.Group) {
  const b = new Batch(), iceM = lam("iceL", () => ({ map: rep(iceTex()) }));
  b.add(quad(V(-1200, 0, 1200), V(1200, 0, 1200), V(1200, 0, -1200), V(-1200, 0, -1200), 170, 170), iceM);
  // open leads: dark cracks in the ice either side of the run
  const lead = lam("leadM", () => ({ color: "#1d4a6e", polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  for (let i = 0; i < 26; i++) { const x = -70 + i * 6.4, s = i % 2 ? 1 : -1, z0 = s * (2.6 + 5 * hash(i, 1)); let px = x, pz = z0; const n = 6; for (let k = 0; k < n; k++) { const nx = px + 1.4 + 2.2 * hash(i * 9 + k, 2), nz = pz + s * (0.4 + 2.0 * hash(i * 9 + k, 3)), w0 = 0.09 + 0.16 * Math.sin((k / n) * Math.PI), w1 = 0.09 + 0.16 * Math.sin(((k + 1) / n) * Math.PI);
    b.add(quad(V(px, 0.035, pz + w0), V(nx, 0.035, nz + w1), V(nx, 0.035, nz - w1), V(px, 0.035, pz - w0)), lead); px = nx; pz = nz; } }
  // pressure ridges far enough off the trail, some close behind it for depth
  for (let i = 0; i < 12; i++) { const x = -90 + i * 18; ridgeLine(b, x, -8 - 6 * hash(i, 4), x + 15, -9 - 8 * hash(i, 5), 13, 0.75, i + 3); }
  for (let i = 0; i < 8; i++) { const x = -90 + i * 26; ridgeLine(b, x, 24 + 8 * hash(i, 6), x + 18, 28 + 8 * hash(i, 7), 9, 1.2, i + 40); }
  for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1; drift(b, -90 + i * 5.2, s * (15 + 9 * hash(i, 8)), 3 + 4 * hash(i, 9), 0.4 + 0.5 * hash(i, 10), 1.2); }
  // the far shore
  hills(b, 0, 0, 26, 420, 640, 5, (a) => Math.abs(Math.cos(a)) > 0.93);
  b.build(g);
}

// ---------------- SHORE: the beach and the ice that breaks ----------------
export function buildShore(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  { const t = rep(water()); t.repeat.set(260, 260); refs.waterTex.push(t); const wm = lam("shoreW", () => ({ map: t, color: "#5a8aa8" })); refs.water.push(wm as THREE.MeshLambertMaterial); b.add(quad(V(-900, -0.75, 1400), V(900, -0.75, 1400), V(900, -0.75, -1), V(-900, -0.75, -1), 1, 1), wm); }
  // the beach: a snow shelf with a ragged ice foot, a bluff behind, driftwood, a shelter tent and stakes
  bx(b, snowM(), -300, -2, -60, 300, 0.02, -0.6, 7);
  for (let i = 0; i < 46; i++) { const x = -60 + i * 2.7; if (Math.abs(x) < 2.6) continue; iceBlock(b, x, 0.12, -0.5 + 0.5 * hash(i, 1), 0.45 + 0.5 * hash(i, 2), i); }
  for (let i = 0; i < 22; i++) drift(b, -130 + i * 12, -24 - 5 * hash(i, 3), 11, 3.4 + 2.2 * hash(i, 4), 6);
  for (const [x, z, r] of [[-5, -5, 0.3], [6.4, -8, -0.4], [4.6, -4.4, 0.1]] as const) { line(b, col("#7a6450"), V(x - 1.2, 0.12, z - r), V(x + 1.2, 0.2, z + r), 0.12, 7); line(b, col("#7a6450"), V(x + 0.3, 0.16, z), V(x + 0.8, 0.7, z + 0.2), 0.05, 5); }
  tent(b, -9, -13, 0.3, 4, 3, 2.2, "#c8b890");
  for (let i = 0; i < 9; i++) spruce(b, -46 + i * 12 + 3 * hash(i, 5), -33 - 5 * hash(i, 6), 1.2 + 0.7 * hash(i, 7), 0.6);
  hills(b, 0, -40, 16, 330, 460, 9, (a) => Math.sin(a) > -0.1);
  b.build(g);
  // the ice sheet: jittered plates that share corners (one unbroken sheet until T_BROKE), each posed by world.ts
  const NX = 20, NZ = 15, C = 4.6, X0 = -(NX * C) / 2, Z0 = -0.7, top = lam("floeT", () => ({ map: rep(iceTex()) })), side = col("#5aa0c4");
  const P = (i: number, j: number): [number, number] => [X0 + i * C + (i > 0 && i < NX ? (hash(i * 31 + j, 1) - 0.5) * 2.6 : 0), Z0 + j * C + (j > 0 && j < NZ ? (hash(i * 17 + j * 7, 2) - 0.5) * 2.6 : 0)];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const c = [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)], cx = c.reduce((a, q) => a + q[0], 0) / 4, cz = c.reduce((a, q) => a + q[1], 0) / 4;
    const L = c.map(([x, z]) => V(x - cx, 0, z - cz)), D = L.map((v) => V(v.x * 0.94, -0.95, v.z * 0.94)), G = new THREE.Group(), bb = new Batch();
    const tq = quad(L[0], L[1], L[2], L[3]); { const pos = tq.attributes.position, uv = tq.attributes.uv; for (let k = 0; k < pos.count; k++) uv.setXY(k, (pos.getX(k) + cx) / 7, (pos.getZ(k) + cz) / 7); }
    bb.add(tq, top); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; bb.add(quad(D[k], D[n], L[n], L[k]), side); }
    bb.build(G); const meshes = [...G.children] as THREE.Mesh[]; const holder = new THREE.Mesh(); for (const m of meshes) { m.matrixAutoUpdate = true; m.userData.side = m.material === side; holder.add(m); } holder.position.set(cx, 0, cz); g.add(holder);
    refs.floes.push({ m: holder, x: cx, z: cz, d: Math.hypot(cx - 2.5, (cz - 9) * 0.8), s: i * 40 + j });
  }
  // until it breaks the ice is one flat sheet: plate seams showed as blinking specks from close up
  { const x1 = X0 + NX * C, z1 = Z0 + NZ * C, sq = quad(V(X0, 0, z1), V(x1, 0, z1), V(x1, 0, Z0), V(X0, 0, Z0)), pos = sq.attributes.position, uv = sq.attributes.uv; for (let k = 0; k < pos.count; k++) uv.setXY(k, pos.getX(k) / 7, pos.getZ(k) / 7); const sb = new Batch(), sg = new THREE.Group(); sb.add(sq, top); sb.build(sg); g.add(sg); refs.sheet = sg; }
  // beyond the plates: a static ice field out to the horizon, with dark water between it and the plates' far edge
  const far = new Batch(); for (const [x0, z0, x1, z1] of [[-900, 69, 900, 1300], [-900, -0.7, X0 - 0.6, 69], [X0 + NX * C + 0.6, -0.7, 900, 69]] as const) far.add(quad(V(x0, -0.06, z1), V(x1, -0.06, z1), V(x1, -0.06, z0), V(x0, -0.06, z0), (x1 - x0) / 7, (z1 - z0) / 7), top);
  for (let i = 0; i < 10; i++) ridgeLine(far, -100 + i * 21, 76 + 8 * hash(i, 1), -84 + i * 21, 78 + 9 * hash(i, 2), 9, 1.4, i + 60);
  far.build(g);
}

// ---------------- TRAIL ----------------
export const WINP: [number, number, number, number] = [NEIGH - 3.95, 0.95, NEIGH - 2.75, 2.05]; // the puppy's window opening
export function buildTrail(g: THREE.Group, refs: Refs) {
  const base = new Batch(), Z: Record<string, { b: Batch; g: THREE.Group }> = {}; let b = base;
  /** everything at one place lives in its own group, shown only while the camera is near it: no far, shimmering detail */
  const zone = (x: number) => { const k = String(x); if (!Z[k]) { const zg = new THREE.Group(); Z[k] = { b: new Batch(), g: zg }; g.add(zg); refs.zones.push({ x, g: zg }); } return Z[k]; };
  const bucket = (x: number) => zone(Math.round(x / 60) * 60 + 0.5).b;
  b.add(quad(V(-900, 0, 190), V(900, 0, 190), V(900, 0, -900), V(-900, 0, -900), 230, 140), snowM());
  b.add(quad(V(-900, 0, 900), V(900, 0, 900), V(900, 0, 190), V(-900, 0, 190), 230, 90), snowM());
  for (let x = -150; x < 330; x += 60) bucket(x + 30).add(quad(V(x, 0.05, 1.0), V(x + 60, 0.05, 1.0), V(x + 60, 0.05, -1.0), V(x, 0.05, -1.0), 30, 1), trackM());
  // spruce woods both sides, clear of the trail, the yards, the railhead and the blizzard flats
  for (let i = 0; i < 330; i++) { const x = -230 + 420 * hash(i, 1), s = hash(i, 2) > 0.42 ? -1 : 1, z = s * (s < 0 ? 15 + 44 * hash(i, 3) : 13 + 40 * hash(i, 3)), k = 0.9 + 1.1 * hash(i, 4);
    if (s < 0 && [NEIGH, HOME, ROADH, RAILX].some((q) => Math.abs(x - q) < 12) && z > -22) continue; spruce(bucket(x), x, z, k); }
  for (const [x, z, k] of [[-12, -5.4, 1.1], [-7.5, -6.5, 1.5], [-2, -5.2, 0.9], [3.2, -7.2, 1.6], [9.5, -5.4, 1.0], [14, -6.6, 1.5], [19, -5.5, 1.1], [-16, 5.8, 1.2], [-9, 6.4, 1.0], [24, 6, 1.4]] as const) spruce(bucket(x), x, z, k);
  for (let i = 0; i < 60; i++) { const s = i % 2 ? 1 : -1; drift(bucket(-130 + i * 8), -130 + i * 8, s * (4.6 + 4 * hash(i, 5)), 2.4 + 2 * hash(i, 6), 0.3 + 0.35 * hash(i, 7), 0.9); }
  hills(b, 60, 0, 30, 430, 640, 13);
  b = zone(RAILX).b;
  // the railhead: ballast, rails, a depot with a lit window, freight, lamps
  bx(b, col("#8a8c94"), RAILX - 90, 0, -5.9, RAILX + 60, 0.12, -3.1); for (let x = RAILX - 60; x < RAILX + 50; x += 0.75) bx(b, col("#5a4434"), x, 0.12, -5.6, x + 0.24, 0.18, -3.4); for (const z of [-5.22, -3.78]) bx(b, col("#6a6a70"), RAILX - 90, 0.18, z - 0.04, RAILX + 60, 0.3, z + 0.04);
  bx(b, lam("depot", () => ({ color: "#a8482e" })), RAILX - 12, 0, -15, RAILX + 5, 3.4, -9); snowRoof(b, RAILX - 12, RAILX + 5, -15, -9, 3.4, 1.6);
  for (const x of [-9, -5, -1]) win(b, RAILX + x, 1.3, -9, 1.0, 1.1, 1, true); door(b, RAILX + 2.4, -9, "#3a5a48");
  plane(zone(RAILX).g, 3.4, 0.6, lam("nenana", () => ({ map: signTex("nenanaS", [["NENANA|150", 0.54, "#22303a"]], "#f0ead8", 1024, 180, "#22303a") })), RAILX - 4, 2.95, -8.8);
  for (const [x, z, s] of [[-3.0, -1.7, 0.7], [-3.7, -1.9, 0.55], [3.4, -1.8, 0.8]] as const) { bx(b, col("#9a7446"), RAILX + x - s / 2, 0, z - s / 2, RAILX + x + s / 2, s, z + s / 2); bx(b, snowPure(), RAILX + x - s / 2 - 0.02, s, z - s / 2 - 0.02, RAILX + x + s / 2 + 0.02, s + 0.07, z + s / 2 + 0.02); }
  lampPost(b, zone(RAILX).g, refs, RAILX - 2.3, -2.3, 3.0); lampPost(b, zone(RAILX).g, refs, RAILX + 4.6, -2.3, 3.0);
  b = zone(NEIGH).b;
  // the neighbour's house: a real window opening (the pane and the broken edge are separate groups, swapped by world.ts)
  logHouse(b, NEIGH - 5.4, NEIGH + 4.2, -17, -10, 3.0, WINP); door(b, NEIGH + 0.1, -10, "#2f6a9a"); win(b, NEIGH + 2.6, 1.0, -10, 1.2, 1.1, 1, true);
  { const [x0, y0, x1, y1] = WINP, f = col("#e8e0cc"); for (const [a, c, d, e] of [[x0 - 0.1, y0 - 0.1, x1 + 0.1, y0], [x0 - 0.1, y1, x1 + 0.1, y1 + 0.1], [x0 - 0.1, y0, x0, y1], [x1, y0, x1 + 0.1, y1]] as const) bx(b, f, a, c, -10.05, d, e, -9.86); bx(b, snowPure(), x0 - 0.15, y0 - 0.02, -9.95, x1 + 0.15, y0 + 0.05, -9.72);
    const gl = new THREE.Group(), gb = new Batch(); bx(gb, lam("paneM", () => ({ color: "#ffd890", emissive: "#d88a2a", emissiveIntensity: 0.6 })), x0, y0, -10.1, x1, y1, -10.02); bx(gb, f, (x0 + x1) / 2 - 0.035, y0, -10.02, (x0 + x1) / 2 + 0.035, y1, -9.94); bx(gb, f, x0, (y0 + y1) / 2 - 0.035, -10.02, x1, (y0 + y1) / 2 + 0.035, -9.94); gb.build(gl); zone(NEIGH).g.add(gl); refs.glass.push(gl);
    const br = new THREE.Group(), bb = new Batch(), m = lam("shardM", () => ({ color: "#dff0fa", side: THREE.DoubleSide })); const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, E: [number, number][] = [[x0, y0], [cx, y0], [x1, y0], [x1, cy], [x1, y1], [cx, y1], [x0, y1], [x0, cy], [x0, y0]];
    for (let i = 0; i < 8; i++) { const [ax, ay] = E[i], [ex, ey] = E[i + 1], mx = (ax + ex) / 2 + (cx - (ax + ex) / 2) * (0.35 + 0.25 * hash(i, 3)), my = (ay + ey) / 2 + (cy - (ay + ey) / 2) * (0.3 + 0.3 * hash(i, 4)); bb.add(tri(V(ax, ay, -10), V(ex, ey, -10), V(mx, my, -9.98)), m); } bb.build(br); zone(NEIGH).g.add(br); refs.broken.push(br); }
  b = zone(HOME).b;
  // Seppala's place: cabin, kennels, harness rack, firewood, a fence
  logHouse(b, HOME - 5, HOME + 4.6, -17, -10, 3.0); door(b, HOME - 1.7, -10, "#a83a2c"); /* dark lining on the reveals: seen head-on they are 1 px wide and the ink line on them broke into blinking dashes (shot 16) */ for (const s of [-1, 1]) bx(b, col("#2a1622"), HOME - 1.7 + s * 0.4875 - 0.0125, 0, -9.95, HOME - 1.7 + s * 0.4875 + 0.0125, 2.18, -9.683); win(b, HOME + 1.6, 1.0, -10, 1.3, 1.1, 1, true); win(b, HOME - 3.9, 1.0, -10, 0.9, 1.0, 1, true);
  for (let i = 0; i < 4; i++) { const x = HOME + 5.4 + i * 2.3, z = -8.6 + 0.3 * (i % 2); bx(b, col(["#b8804c", "#a87040"][i % 2]), x - 0.6, 0, z - 0.6, x + 0.6, 0.85, z + 0.6); bx(b, col("#2a1c16"), x - 0.26, 0, z + 0.55, x + 0.26, 0.55, z + 0.63); snowRoof(b, x - 0.6, x + 0.6, z - 0.6, z + 0.6, 0.85, 0.4); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 9 - j; i++) b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 8).rotateX(Math.PI / 2).translate(HOME + 3.0 + i * 0.25 + j * 0.125 - 0.4, 0.13 + j * 0.22, -9.45), col(i % 2 ? "#a87848" : "#8e6238"));
  for (const x of [-4.4, -2.6]) line(b, col("#6a4a30"), V(HOME + x, 0, -8.2), V(HOME + x, 1.7, -8.2), 0.05, 6); line(b, col("#6a4a30"), V(HOME - 4.6, 1.6, -8.2), V(HOME - 2.4, 1.6, -8.2), 0.045, 6);
  for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(0.2, 0.028, 6, 14).scale(0.8, 1.4, 1).translate(HOME - 4.2 + i * 0.5, 1.28, -8.14), col(i % 2 ? "#2f62b0" : "#d2343a"));
  for (let i = 0; i < 9; i++) { const x = HOME - 12 + i * 0.8; if (x > HOME - 5.6) break; line(b, col("#7a5636"), V(x, 0, -9.6), V(x, 1.0, -9.6), 0.05, 5); } line(b, col("#7a5636"), V(HOME - 12, 0.75, -9.6), V(HOME - 5.6, 0.75, -9.6), 0.045, 5);
  b = zone(ROADH).b;
  // the roadhouse
  logHouse(b, ROADH - 5.5, ROADH + 5.5, -18, -10, 3.2); door(b, ROADH - 1.6, -10, "#3f6a4a"); win(b, ROADH + 1.3, 1.0, -10, 1.4, 1.2, 1, true); win(b, ROADH + 3.7, 1.0, -10, 1.0, 1.2, 1, true); win(b, ROADH - 4.0, 1.0, -10, 1.2, 1.2, 1, true);
  plane(zone(ROADH).g, 3.6, 0.62, lam("roadh", () => ({ map: signTex("roadhS", [["ROADHOUSE|150", 0.54, "#f4e6c4"]], "#6a3c22", 1024, 180, "#f4e6c4") })), ROADH - 0.2, 2.78, -9.72);
  bx(b, col("#8a6240"), ROADH - 1.1, 0.36, -7.9, ROADH + 1.1, 0.46, -7.35); for (const x of [-0.95, 0.95]) bx(b, col("#6a4830"), ROADH + x - 0.07, 0, -7.85, ROADH + x + 0.07, 0.36, -7.4);
  b.add(new THREE.CylinderGeometry(0.34, 0.3, 0.85, 14).translate(ROADH + 2.3, 0.42, -8.8), col("#8a5a34")); for (const y of [0.2, 0.65]) b.add(new THREE.TorusGeometry(0.34, 0.025, 5, 18).rotateX(Math.PI / 2).translate(ROADH + 2.3, y, -8.8), col("#3a3a40"));
  b = zone(BLIZ).b;
  // the blizzard flats: willow stakes marking the trail, long drifts
  for (let i = 0; i < 16; i++) { const x = BLIZ - 24 + i * 5; line(b, col("#4a3a30"), V(x, 0, -2.6), V(x + 0.1, 1.5, -2.7), 0.03, 5); line(b, col("#4a3a30"), V(x + 0.08, 1.1, -2.7), V(x + 0.4, 1.6, -2.8), 0.018, 4); }
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; if (s > 0 && i > 11 && i < 22) continue; drift(b, BLIZ - 30 + i * 3.4, s * (5.5 + 5 * hash(i, 11)), 3.4, 0.5 + 0.5 * hash(i, 12), 1.3); }
  b = base;
  // the ridge: a long smooth fell to run along, with a few wind-bent spruces
  b.add(new THREE.CylinderGeometry(40, 40, 400, 48, 1, false).rotateZ(Math.PI / 2).scale(1, RIDGE_Y / 40, 1).translate(0, 0, RIDGE_Z), snowPure());
  for (let i = 0; i < 14; i++) { const x = -46 + i * 8 + 4 * hash(i, 14), dz = -7 - 10 * hash(i, 15), y = RIDGE_Y * Math.sqrt(1 - (dz / 40) ** 2) - 0.15; spruce(b, x, RIDGE_Z + dz, 0.7 + 0.6 * hash(i, 16), y); }
  for (let i = 0; i < 9; i++) { const x = -34 + i * 9 + 3 * hash(i, 17), dz = 5 + 3 * hash(i, 18), y = RIDGE_Y * Math.sqrt(1 - (dz / 40) ** 2); iceBlock(b, x, y - 0.05, RIDGE_Z + dz, 0.5, i + 90); }
  base.build(g); for (const z of Object.values(Z)) z.b.build(z.g);
}

// ---------------- NOME ----------------
const frontShop = (b: Batch, g: THREE.Group, x: number, z: number, s: number, w: number, hh: number, c: string, sign: string, lit: boolean, i: number) => {
  // a clapboard building on one side of the street: its false front is the plane x = +-6.2 facing the street (s = -1 east side)
  const m = lam("clap" + c, () => ({ map: rep(ctex("clapT" + c, 256, 256, (q, r) => { q.fillStyle = c; q.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 32) { q.fillStyle = "rgba(20,16,30,.28)"; q.fillRect(0, y + 27, 256, 5); q.fillStyle = "rgba(255,255,255,.12)"; q.fillRect(0, y, 256, 5); } for (let k = 0; k < 14; k++) { q.fillStyle = "rgba(40,24,16,.12)"; q.fillRect(r() * 256, r() * 256, 30, 4); } })) }));
  const X0 = s > 0 ? x : x - 7, X1 = s > 0 ? x + 7 : x; bx(b, m, X0, 0, z, X1, hh * 0.8, z + w, 2.4);
  const fx0 = s > 0 ? x - 0.15 : x, fx1 = s > 0 ? x : x + 0.15; bx(b, m, fx0, 0, z - 0.1, fx1, hh, z + w + 0.1, 2.4); bx(b, col("#e8e0cc"), fx0 - 0.1, hh, z - 0.2, fx1 + 0.1, hh + 0.18, z + w + 0.2); bx(b, snowPure(), fx0 - 0.12, hh + 0.18, z - 0.22, fx1 + 0.12, hh + 0.42, z + w + 0.22);
  bx(b, snowPure(), X0 - 0.1, hh * 0.8, z - 0.1, X1 + 0.1, hh * 0.8 + 0.3, z + w + 0.1);
  const fr = s > 0 ? x - 0.15 : x + 0.15, wm = lit ? lam("winLit", () => ({ color: "#ffd27a", emissive: "#d88a2a", emissiveIntensity: 0.75 })) : col("#46587a"), O = (a: number, c2: number): [number, number] => (s > 0 ? [fr - c2, fr - a] : [fr + a, fr + c2]);
  const box = (mm: THREE.Material, d0: number, d1: number, y0: number, y1: number, z0: number, z1: number) => { const [a, c2] = O(d0, d1); bx(b, mm, a, y0, z0, c2, y1, z1); };
  const f = col("#f0e8d4"); for (const u of [0.24, 0.76]) { const zc = z + w * u; box(f, 0, 0.12, 0.75, 2.35, zc - 0.85, zc + 0.85); box(wm, 0.03, 0.22, 0.9, 2.2, zc - 0.7, zc + 0.7); box(f, 0.2, 0.28, 0.9, 2.2, zc - 0.04, zc + 0.04); box(snowPure(), 0, 0.34, 0.68, 0.78, zc - 0.9, zc + 0.9); }
  box(col(["#7a2c24", "#2c5a4a", "#34507a"][i % 3]), 0, 0.18, 0, 2.1, z + w / 2 - 0.5, z + w / 2 + 0.5);
  if (hh > 5) for (const u of [0.25, 0.5, 0.75]) { const zc = z + w * u; box(f, 0, 0.12, 3.9, 5.1, zc - 0.5, zc + 0.5); box(wm, 0.03, 0.2, 4.0, 5.0, zc - 0.4, zc + 0.4); }
  box(col("#6a5040"), 0, 1.4, 2.62, 2.74, z, z + w); box(snowPure(), 0, 1.45, 2.74, 2.92, z - 0.05, z + w + 0.05); for (const u of [0.04, 0.96]) line(b, col("#6a5040"), V(s > 0 ? fr - 1.3 : fr + 1.3, 0, z + w * u), V(s > 0 ? fr - 1.3 : fr + 1.3, 2.65, z + w * u), 0.05, 6);
  if (sign) plane(g, w * 0.8, 0.8, lam("nsg" + sign, () => ({ map: signTex("nsgT" + sign, [[sign + "|170", 0.54, "#2a2420"]], ["#f0e4c4", "#e0ecec", "#f4dcc0"][i % 3], 1024, 200, "#2a2420") })), s > 0 ? fr - 0.12 : fr + 0.12, 3.35, z + w / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2);
};
export function buildNome(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  b.add(quad(V(-900, 0, 900), V(900, 0, 900), V(900, 0, -48), V(-900, 0, -48), 260, 135), snowM());
  b.add(quad(V(-1.1, 0.04, 88), V(1.1, 0.04, 88), V(1.1, 0.04, -30), V(-1.1, 0.04, -30), 1, 1), lam("nomeTrk", () => ({ color: "#c6d1e2" })));
  for (const x of [-0.42, 0.42]) b.add(quad(V(x - 0.06, 0.075, 88), V(x + 0.06, 0.075, 88), V(x + 0.06, 0.075, -30), V(x - 0.06, 0.075, -30), 1, 1), col("#98abc8"));
  const signs = ["GENERAL STORE", "HOTEL", "NOME NUGGET", "HARDWARE", "U.S. MAIL", "BAKERY", "CAFE", "FURS", "BANK", "BARBER", "", ""], cols = ["#b8604a", "#5a7a8a", "#c8a860", "#7a8a5a", "#a87a5a", "#6a6a8a"];
  let z = 3; for (let i = 0; i < 12; i++) { const w = 6 + 2.2 * hash(i, 1), hh = 4.6 + 2.2 * hash(i, 2); frontShop(b, g, 6.4, z, 1, w, hh, cols[i % 6], signs[i], i % 3 !== 2, i); z += w + 0.7; if (z > 82) break; }
  z = 3; for (let i = 0; i < 12; i++) { const w = 6.2 + 2 * hash(i, 5), hh = 4.6 + 2.2 * hash(i, 6); frontShop(b, g, -6.4, z, -1, w, hh, cols[(i + 3) % 6], signs[(i + 6) % 12], i % 3 !== 1, i + 1); z += w + 0.7; if (z > 82) break; }
  // the hospital closes the street, facing us
  bx(b, col("#e4e8ea"), -7, 0, 90, 7, 6.2, 100); bx(b, col("#e4e8ea"), -3, 6.2, 90, 3, 8.6, 94); snowRoof(b, -7, 7, 90, 100, 6.2, 2.0);
  const farWin = lam("farWin", () => { const m = ctex("farWinT", 260, 320, (c) => { c.fillStyle = "#2a1c28"; c.fillRect(0, 0, 260, 320); c.fillStyle = "#e8e0cc"; c.fillRect(9, 9, 242, 302); c.fillStyle = "#ffd27a"; for (const x of [28, 137]) for (const y of [28, 167]) c.fillRect(x, y, 95, 118); c.fillStyle = "#ffffff"; c.fillRect(20, 286, 220, 16); }); const e = ctex("farWinE", 260, 320, (c) => { c.fillStyle = "#000000"; c.fillRect(0, 0, 260, 320); c.fillStyle = "#d88a2a"; for (const x of [28, 137]) for (const y of [28, 167]) c.fillRect(x, y, 95, 118); }); return { map: m, emissiveMap: e, emissive: "#ffffff", emissiveIntensity: 0.75 }; });
  for (const x of [-5.2, -3.2, 3.2, 5.2]) for (const y of [1.2, 3.9]) plane(g, 1.3, 1.6, farWin, x, y + 0.7, 89.85, Math.PI); // painted: thin 3D bars blinked at 90 m bx(b, col("#7a2c24"), -0.8, 0, 89.85, 0.8, 2.5, 90);
  bx(b, col("#d2343a"), -0.3, 6.5, 89.7, 0.3, 8.3, 89.95); bx(b, col("#d2343a"), -0.9, 7.1, 89.72, 0.9, 7.7, 89.93);
  plane(g, 5.4, 0.9, lam("hospS", () => ({ map: signTex("hospT", [["HOSPITAL|150", 0.54, "#2a3a5a"]], "#ffffff", 1024, 170, "#2a3a5a") })), 0, 3.3, 89.6, Math.PI);
  // poles and wires, lamps, drifts against the boardwalks, a barrel stove pipe here and there
  for (let k = 0; k < 6; k++) { const pz = 8 + k * 14; line(b, col("#5a4434"), V(-5.0, 0, pz), V(-5.0, 7, pz), 0.09, 7); bx(b, col("#5a4434"), -5.8, 6.4, pz - 0.06, -4.2, 6.52, pz + 0.06); if (k) for (const x of [-5.6, -4.4]) line(b, col("#33343c"), V(x, 6.55, pz - 14), V(x, 6.55, pz), 0.018, 4); lampPost(b, g, refs, 4.7, 5 + k * 13, 3.3); if (k % 2) lampPost(b, g, refs, -4.7, 1 + k * 13, 3.3); }
  for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1; drift(b, s * (4.6 + 0.5 * hash(i, 7)), 1.5 + i * 2.9, 0.9, 0.35 + 0.3 * hash(i, 8), 1.6); }
  for (const [x, dz] of [[4.2, 12], [-4.0, 19], [4.1, 27]] as const) { b.add(new THREE.CylinderGeometry(0.32, 0.3, 0.8, 12).translate(x, 0.4, dz), col("#7a5234")); bx(b, snowPure(), x - 0.28, 0.8, dz - 0.28, x + 0.28, 0.92, dz + 0.28); }
  // back streets so the town reads from above
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, x = s * (20 + 26 * hash(i, 9)), hz = 4 + (i >> 1) * 6 + 2 * hash(i, 10), w = 4 + 2 * hash(i, 11); bx(b, col(cols[i % 6]), x - w / 2, 0, hz, x + w / 2, 2.7, hz + 4.6); snowRoof(b, x - w / 2, x + w / 2, hz, hz + 4.6, 2.7, 1.5); win(b, x, 1.0, hz, 0.9, 0.9, -1, i % 3 > 0); bx(b, col("#7a5a48"), x + 0.6, 3.2, hz + 2.6, x + 1.0, 5.0, hz + 3.0); }
  hills(b, 0, 60, 22, 380, 560, 21, (a) => Math.sin(a) < -0.35);
  // the frozen harbour: ice, a beach, boats hauled out, and the steamer locked in with ridges heaped on its hull
  const iceM = lam("iceL", () => ({ map: rep(iceTex()) })); b.add(quad(V(-900, 0, -48), V(900, 0, -48), V(900, 0, -1100), V(-900, 0, -1100), 257, 150), iceM);
  for (let i = 0; i < 30; i++) iceBlock(b, -46 + i * 3.1, 0.1, -49 - 1.5 * hash(i, 12), 0.5 + 0.5 * hash(i, 13), i + 200);
  { const [sx, , sz] = SHIPN, M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.0, 0.32, 0.07)).setPosition(sx, 0.4, sz), hull = col("#2e4a5e"), red = col("#a03a2c"), wh = col("#e4e0d4"), wd = col("#a87a4c"), sn = snowPure();
    const H = (y: number, k: number): THREE.Vector3[] => [V(-13 * k, y, 3.2), V(9, y, 3.2), V(15.5 + (y > 0 ? 1.4 : 0), y + (y > 0 ? 0.9 : 0), 0), V(9, y, -3.2), V(-13 * k, y, -3.2)]; const rows: [number, THREE.Material][] = [[-1.5, red], [0.9, hull], [4.2, hull]];
    for (let r = 0; r < 2; r++) { const A = H(rows[r][0], 1), B2 = H(rows[r + 1][0], 1.03); for (let k = 0; k < 5; k++) { const n = (k + 1) % 5; b.add(quad(A[k], A[n], B2[n], B2[k]), rows[r][1], M); } }
    { const D = H(4.1, 1.02); b.add(quad(D[0], D[1], D[3], D[4]), sn, M); b.add(tri(D[1], D[2], D[3]), sn, M); }
    tbx(b, wh, M, -10, 4.1, -2.3, -1, 6.6, 2.3); tbx(b, sn, M, -10.2, 6.6, -2.5, -0.8, 6.9, 2.5); tbx(b, wh, M, -4.6, 6.9, -1.7, -1.2, 8.9, 1.7); tbx(b, sn, M, -4.8, 8.9, -1.9, -1.0, 9.15, 1.9); for (const [x0, x1, y, zz] of [[-10, -1, 6.6, 2.3], [-4.6, -1.2, 8.9, 1.7]] as const) tbx(b, col("#2a1622"), M, x0 - 0.04, y - 0.09, -zz - 0.04, x1 + 0.04, y + 0.01, zz + 0.04); // painted eave: the lip is too shallow for a steady ink line at 35 m
    for (let k = 0; k < 6; k++) tbx(b, col("#3a4a62"), M, -9.4 + k * 1.4, 4.9, 2.28, -8.6 + k * 1.4, 5.8, 2.4); for (let k = 0; k < 3; k++) tbx(b, col("#3a4a62"), M, -4.3 + k * 1.05, 7.5, 1.68, -3.5 + k * 1.05, 8.4, 1.8);
    b.add(new THREE.CylinderGeometry(0.85, 0.85, 4.2, 16).translate(-6.8, 8.9, 0), col("#c8883a"), M); b.add(new THREE.CylinderGeometry(0.88, 0.88, 0.8, 16).translate(-6.8, 10.4, 0), col("#26282e"), M);
    for (const [mx, mh] of [[3.6, 14], [-11.4, 11]] as const) { b.add(new THREE.CylinderGeometry(0.1, 0.17, mh, 8).translate(mx, 4 + mh / 2, 0), wd, M); b.add(new THREE.CylinderGeometry(0.06, 0.06, 5, 6).rotateX(Math.PI / 2).translate(mx, 4 + mh * 0.7, 0), wd, M); }
    for (const [ax, ay, cx2, cy] of [[3.6, 17.5, 14.5, 5.4], [3.6, 17.5, -4, 9], [-11.4, 14.6, -7, 7]] as const) { const p0 = V(ax, ay, 0).applyMatrix4(M), p1 = V(cx2, cy, 0).applyMatrix4(M); line(b, col("#3a3a42"), p0, p1, 0.035, 4); }
    for (let k = 0; k < 14; k++) tbx(b, col("#dfeefa"), M, -12.6 + k * 1.75, 2.8 + 0.9 * hash(k, 14), 3.2, -12.35 + k * 1.75, 4.2, 3.34); // icicles
    ridgeLine(b, sx - 15, sz + 9.5, sx + 14, sz - 1.0, 24, 1.35, 77); ridgeLine(b, sx + 14, sz - 3, sx + 19, sz - 12, 8, 1.3, 78); }
  for (const [x, zz, r] of [[-14, -54, 0.5], [16, -55, -0.6]] as const) { const M = new THREE.Matrix4().makeRotationY(r).setPosition(x, 0.45, zz); b.add(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(2.4, 0.8, 0.8), col("#8a5a3a"), M); b.add(new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 3).scale(2.3, 0.88, 0.74), snowPure(), M); }
  // the airfield: a canvas-and-plank hangar, the biplane with ice on its wings, fuel drums, a windsock
  { const [px, , pz] = PLANE, yel = col("#d8a030"), red = col("#b83a2c"), wd = col("#8a5a34"), dk = col("#2a2c32"), sn = snowPure(), M = new THREE.Matrix4().makeRotationY(-0.62).setPosition(px, 0, pz);
    // local frame: nose +z
    for (const [y0, w] of [[1.18, 4.4], [2.85, 4.7]] as const) { tbx(b, yel, M, -w, y0, -0.1, w, y0 + 0.12, 1.35); tbx(b, sn, M, -w + 0.1, y0 + 0.12, 0.0, w - 0.1, y0 + 0.22, 1.25); for (let k = 0; k < 14; k++) tbx(b, col("#dfeefa"), M, -w + 0.3 + (k * (2 * w - 0.6)) / 14, y0 - 0.12 - 0.22 * hash(k, 15), 1.28, -w + 0.36 + (k * (2 * w - 0.6)) / 14, y0, 1.34); }
    for (const x of [-3.4, -1.5, 1.5, 3.4]) for (const z2 of [0.1, 1.15]) { const p0 = V(x, 1.28, z2).applyMatrix4(M), p1 = V(x, 2.85, z2).applyMatrix4(M); line(b, wd, p0, p1, 0.035, 6); }
    for (const s of [-1, 1]) for (const [a, c] of [[1.5, 3.4]] as const) { line(b, col("#5a5a62"), V(s * a, 1.28, 0.6).applyMatrix4(M), V(s * c, 2.85, 0.6).applyMatrix4(M), 0.012, 4); line(b, col("#5a5a62"), V(s * c, 1.28, 0.6).applyMatrix4(M), V(s * a, 2.85, 0.6).applyMatrix4(M), 0.012, 4); }
    b.add(new THREE.CylinderGeometry(0.46, 0.18, 5.0, 14).rotateX(Math.PI / 2).translate(0, 1.55, -0.6), red, M); b.add(new THREE.CylinderGeometry(0.4, 0.46, 0.5, 14).rotateX(Math.PI / 2).translate(0, 1.55, 2.1), dk, M);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 8).rotateZ((s * Math.PI) / 3).translate(s * 0.42, 1.8, 1.45 + k * 0.22), dk, M);
    b.add(new THREE.SphereGeometry(0.13, 10, 8).translate(0, 1.55, 2.42), yel, M); b.add(boxGeo(V(-1.2, -0.09, -0.03), V(1.2, 0.09, 0.03), 0, true).rotateZ(0.32).translate(0, 1.55, 2.43), wd, M);
    // two open cockpits with little windscreens
    for (const z2 of [0.0, -1.15]) { b.add(new THREE.TorusGeometry(0.28, 0.06, 8, 18).rotateX(Math.PI / 2).scale(1, 1, 1.15).translate(0, z2 < -1 ? 1.93 : 1.99, z2), dk, M); b.add(quad(V(-0.24, 2.0, z2 + 0.36), V(0.24, 2.0, z2 + 0.36), V(0.18, 2.13, z2 + 0.3), V(-0.18, 2.13, z2 + 0.3)), dbl("#bcdcec"), M); }
    tbx(b, yel, M, -1.2, 1.62, -3.1, 1.2, 1.69, -2.5); tbx(b, sn, M, -1.1, 1.69, -3.05, 1.1, 1.76, -2.55); tbx(b, red, M, -0.04, 1.6, -3.2, 0.04, 2.5, -2.6);
    for (const x of [-0.75, 0.75]) { b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.13, 16).rotateZ(Math.PI / 2).translate(x, 0.36, 1.35), dk, M); line(b, wd, V(x, 0.36, 1.35).applyMatrix4(M), V(x * 0.4, 1.2, 1.2).applyMatrix4(M), 0.04, 6); }
    bx(b, wd, px - 11, 0, pz - 13, px + 3, 4.2, pz - 6, 3); snowRoof(b, px - 11, px + 3, pz - 13, pz - 6, 4.2, 1.8); bx(b, col("#2c241f"), px - 9, 0, pz - 6, px + 1, 3.6, pz - 5.88);
    plane(g, 3.4, 0.5, lam("airS", () => ({ map: signTex("airT", [["AIR SERVICE|120", 0.54, "#f4e6c4"]], "#3a4c5e", 1024, 150, "#f4e6c4") })), px - 4, 3.95, pz - 5.78);
    for (const [x, z2, c] of [[-3.0, -1.6, "#b83a2c"], [-3.7, -2.1, "#3a5a7a"]] as const) { b.add(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 14).translate(px + x, 0.45, pz + z2), col(c)); b.add(new THREE.CylinderGeometry(0.31, 0.32, 0.08, 14).translate(px + x, 0.94, pz + z2), sn); }
    line(b, wd, V(px + 5.6, 0, pz - 5), V(px + 5.6, 5, pz - 5), 0.05, 6); b.add(new THREE.CylinderGeometry(0.12, 0.26, 1.5, 10).rotateZ(Math.PI / 2 + 0.2).translate(px + 6.4, 4.75, pz - 5), col("#e8803a")); }
  b.build(g);
}

// ---------------- ROOMS ----------------
const plankWall = () => lam("plankW", () => ({ map: rep(ctex("plankWT", 512, 512, (g, r) => { g.fillStyle = "#b09672"; g.fillRect(0, 0, 512, 512); for (let x = 0; x < 512; x += 64) { g.fillStyle = r() > 0.5 ? "rgba(255,240,210,.12)" : "rgba(60,36,20,.10)"; g.fillRect(x, 0, 64, 512); g.fillStyle = "rgba(50,28,16,.55)"; g.fillRect(x, 0, 4, 512); for (let k = 0; k < 3; k++) { g.fillStyle = "rgba(70,40,24,.25)"; g.fillRect(x + 12 + r() * 40, r() * 500, 3, 60); } } })) }));
const roomShell = (b: Batch, o: number) => {
  bx(b, lam("floorM", () => ({ map: rep(planksHD()) })), o - 4.6, -0.2, -4, o + 4.6, 0, 4.4, 3); const w = plankWall();
  bx(b, w, o - 4.6, 0, -4.2, o + 4.6, 3.4, -4, 2); bx(b, w, o - 4.8, 0, -4.2, o - 4.6, 3.4, 4.4, 2); bx(b, w, o + 4.6, 0, -4.2, o + 4.8, 3.4, 4.4, 2); bx(b, w, o - 4.8, 0, 4.4, o + 4.8, 3.4, 4.6, 2);
  bx(b, col("#7a5638"), o - 4.6, 0.9, -4, o + 4.6, 1.0, -3.92); bx(b, col("#6a4830"), o - 4.6, 0, -4, o + 4.6, 0.16, -3.93); bx(b, col("#5a3c28"), o - 4.8, 3.4, -4.2, o + 4.8, 3.5, 4.6); for (const x of [-2.4, 0.2, 2.8]) bx(b, col("#5a3c28"), o + x - 0.1, 3.16, -4, o + x + 0.1, 3.4, 4.4);
};
/** a night window, frosted at the corners, snow on the sill */
const nightWin = (g: THREE.Group, b: Batch, x: number, y: number) => { plane(g, 1.3, 1.3, lam("frostW", () => ({ emissive: "#ffffff", emissiveIntensity: 0.5, emissiveMap: ctex("frostT", 256, 256, (q, r) => { const gr = q.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#1c2c5c"); gr.addColorStop(1, "#5a7cb4"); q.fillStyle = gr; q.fillRect(0, 0, 256, 256); q.fillStyle = "#e8f0fa"; for (let i = 0; i < 26; i++) { q.beginPath(); q.arc(r() * 256, r() * 256, 2 + 3 * r(), 0, 7); q.fill(); } q.beginPath(); q.moveTo(0, 256); q.lineTo(0, 190); q.quadraticCurveTo(80, 230, 128, 214); q.quadraticCurveTo(190, 200, 256, 226); q.lineTo(256, 256); q.fill(); }), map: ctex("frostT", 256, 256, () => {}) })), x, y, -3.88);
  const f = col("#e8dcc0"); for (const [a, c, d, e] of [[-0.75, -0.75, 0.75, -0.65], [-0.75, 0.65, 0.75, 0.75], [-0.75, -0.65, -0.65, 0.65], [0.65, -0.65, 0.75, 0.65], [-0.035, -0.65, 0.035, 0.65], [-0.65, -0.035, 0.65, 0.035]] as const) bx(b, f, x + a, y + c, -3.92, x + d, y + e, -3.78); for (const s of [-1, 1]) bx(b, col("#b8483a"), x + s * 0.98 - 0.22, y - 0.8, -3.9, x + s * 0.98 + 0.22, y + 0.85, -3.8); bx(b, col("#b8483a"), x - 1.25, y + 0.85, -3.92, x + 1.25, y + 1.02, -3.76); };
const oilLamp = (b: Batch, g: THREE.Group, refs: Refs, x: number, y: number, z: number, hang = true) => { if (hang) line(b, col("#2a2420"), V(x, y + 0.35, z), V(x, 3.4, z), 0.012, 4); b.add(new THREE.ConeGeometry(0.26, 0.16, 14, 1, true).translate(x, y + 0.28, z), dbl("#3f6a4a")); b.add(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 12).translate(x, y - 0.08, z), col("#c8a040")); refs.nightGlows.push(glow(g, x, y + 0.1, z, 0.085, [8, 5, 2])); };
export function buildRooms(g: THREE.Group, refs: Refs, ROOM_X: number[]) {
  const b = new Batch(); NO_BOTTOM.add(b);
  { const o = ROOM_X[0]; roomShell(b, o); // the ward: three iron beds, a stove, a medicine shelf, a frosted window
    [-2.5, 0.05, 2.6].forEach((x, i) => { const X = o + x, fr = col("#dfe4e6"); for (const sx of [-0.55, 0.55]) { line(b, fr, V(X + sx, 0, -3.5), V(X + sx, 1.35, -3.5), 0.035, 7); line(b, fr, V(X + sx, 0, -1.2), V(X + sx, 0.85, -1.2), 0.035, 7); } line(b, fr, V(X - 0.55, 1.33, -3.5), V(X + 0.55, 1.33, -3.5), 0.035, 7); line(b, fr, V(X - 0.55, 0.83, -1.2), V(X + 0.55, 0.83, -1.2), 0.035, 7); for (const sx of [-0.28, 0, 0.28]) { line(b, fr, V(X + sx, 0.5, -3.5), V(X + sx, 1.33, -3.5), 0.018, 5); line(b, fr, V(X + sx, 0.4, -1.2), V(X + sx, 0.83, -1.2), 0.018, 5); }
      bx(b, col("#f2efe6"), X - 0.52, 0.42, -3.45, X + 0.52, 0.58, -1.25); b.add(new THREE.CapsuleGeometry(0.16, 0.5, 4, 10).rotateZ(Math.PI / 2).translate(X, 0.82, -3.28), col("#fbf8f0"));
      b.add(new THREE.CapsuleGeometry(0.3, 0.9, 8, 24).rotateX(Math.PI / 2).scale(1.55, 0.75, 1).translate(X, 0.62, -1.95), col(["#5a86b4", "#c8604a", "#6a9a6a"][i])); bx(b, col("#f2efe6"), X - 0.5, 0.72, -2.62, X + 0.5, 0.82, -2.4); });
    nightWin(g, b, o + 1.35, 1.95); bx(b, col("#7a5638"), o - 2.3, 1.75, -4, o - 0.6, 1.82, -3.7); for (let i = 0; i < 7; i++) { const x = o - 2.15 + i * 0.23; b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.2 + 0.08 * (i % 3), 10).translate(x, 1.94 + 0.04 * (i % 3), -3.84), col(["#7a4a2a", "#3a6a8a", "#8aa85a", "#c8b48a"][i % 4])); }
    for (const x of [-1.2, 1.3]) { bx(b, col("#8a6240"), o + x - 0.25, 0, -3.3, o + x + 0.25, 0.72, -2.8); b.add(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 10).translate(o + x, 0.79, -3.05), col("#e8eef0")); }
    b.add(new THREE.CylinderGeometry(0.36, 0.4, 1.0, 14).translate(o + 3.9, 0.55, 0.4), col("#2c2c32")); b.add(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 10).translate(o + 3.9, 2.2, 0.4), col("#2c2c32")); refs.nightGlows.push(glow(g, o + 3.56, 0.5, 0.5, 0.1, [7, 2.6, 0.8]));
    oilLamp(b, g, refs, o - 1.25, 2.35, -1.5); }
  { const o = ROOM_X[1]; roomShell(b, o); // the doctor's office: a desk, a medicine cabinet, a frosted window, an eye chart, a stove
    bx(b, col("#8a5a36"), o - 1.05, 0.72, -0.85, o + 1.05, 0.8, 0.45); for (const x of [-0.95, 0.95]) for (const z of [-0.75, 0.35]) bx(b, col("#6a4226"), o + x - 0.05, 0, z - 0.05, o + x + 0.05, 0.72, z + 0.05);
    nightWin(g, b, o - 1.7, 1.95);
    bx(b, col("#e4ddc8"), o + 0.6, 0.1, -4, o + 2.6, 2.7, -3.5); bx(b, col("#7a5a40"), o + 0.7, 0.2, -3.5, o + 2.5, 2.6, -3.47); for (let s = 0; s < 4; s++) { bx(b, col("#e4ddc8"), o + 0.7, 0.75 + s * 0.52, -3.75, o + 2.5, 0.8 + s * 0.52, -3.38); for (let i = 0; i < 7; i++) { const hh = 0.18 + 0.14 * hash(i + s * 9, 1); b.add(new THREE.CylinderGeometry(0.07, 0.07, hh, 10).translate(o + 0.86 + i * 0.24, 0.8 + s * 0.52 + hh / 2, -3.46), col(["#7a4a2a", "#3a6a8a", "#5a8a5a", "#c8a86a", "#a84a3a"][(i * 3 + s) % 5])); } }
    plane(g, 0.62, 0.95, lam("eyeCh", () => ({ map: signTex("eyeT", [["E|300", 0.2, "#1e1e24"], ["F P|150", 0.46, "#1e1e24"], ["T O Z|100", 0.64, "#1e1e24"], ["L P E D|72", 0.78, "#1e1e24"], ["P E C F D|50", 0.89, "#1e1e24"]], "#f8f4e8", 420, 640) })), o - 0.15, 2.05, -3.86);
    bx(b, col("#7a4a30"), o - 0.32, 0, -1.9, o + 0.32, 0.46, -1.4);
    oilLamp(b, g, refs, o - 0.75, 2.3, -1.2); b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10).translate(o + 0.82, 0.84, -0.66), col("#1e2a4a")); }
  b.build(g);
}

// ---------------- PARK ----------------
const bareTree = (b: Batch, x: number, z: number, s: number, seed: number, leaf?: string) => { const c = col("#5a4a40"), root = V(x, 0, z), top = V(x + 0.2 * s, 2.6 * s, z); line(b, c, root, top, 0.17 * s, 7);
  for (let k = 0; k < 7; k++) { const a = k * 2.4 + seed, m = V(top.x + Math.cos(a) * 0.9 * s, top.y + (0.7 + 0.35 * (k % 3)) * s, z + Math.sin(a) * 0.9 * s), e = V(m.x + Math.cos(a + 0.5) * 1.0 * s, m.y + 0.9 * s, m.z + Math.sin(a + 0.5) * 1.0 * s); line(b, c, V(top.x, top.y - 0.12 * k * s, z), m, 0.08 * s, 6); line(b, c, m, e, 0.045 * s, 5); line(b, c, m, V(m.x + Math.cos(a - 0.7) * 0.8 * s, m.y + 0.7 * s, m.z + Math.sin(a - 0.7) * 0.8 * s), 0.035 * s, 5);
    if (leaf) { b.add(new THREE.IcosahedronGeometry(0.78 * s, 3).translate(e.x, e.y, e.z), col(leaf)); b.add(new THREE.IcosahedronGeometry(0.6 * s, 3).translate(m.x, m.y + 0.2, m.z), col(k % 2 ? leaf : "#e0a03a")); } else line(b, col("#eef3fa"), V(m.x, m.y + 0.07 * s, m.z), V(e.x, e.y + 0.06 * s, e.z), 0.04 * s, 4); } };
const facadeW = (key: string, c: string, w: string) => lam("fcd" + key, () => ({ map: rep(ctex("fcdT" + key, 256, 256, (g) => { g.fillStyle = c; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = "rgba(255,250,235,.55)"; g.fillRect(30 + x * 128, 22 + y * 128, 68, 86); g.fillStyle = w; g.fillRect(36 + x * 128, 28 + y * 128, 56, 74); g.fillStyle = "rgba(255,250,235,.55)"; g.fillRect(36 + x * 128, 62 + y * 128, 56, 6); } })) }));
export function buildPark(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  b.add(quad(V(-900, 0, 900), V(100, 0, 900), V(100, 0, -900), V(-900, 0, -900), 143, 257), snowM());
  b.add(quad(V(100, 0, 900), V(900, 0, 900), V(900, 0, -900), V(100, 0, -900), 220, 500), lam("autG", () => ({ map: rep(grassHD()) })));
  // ---- Central Park: a rock outcrop with the bronze on top, a swept path, benches, lamps, bare elms, the 1925 skyline
  const rk = [col("#7c7a80"), col("#6a6870"), col("#8e8c90")]; b.add(new THREE.DodecahedronGeometry(1.5, 0).scale(1.35, 0.78, 0.95).rotateY(0.4).translate(0, 0.62, -0.25), rk[0]); b.add(new THREE.DodecahedronGeometry(1.0, 0).scale(1.2, 0.8, 1).rotateY(1.3).translate(-1.5, 0.35, 0.05), rk[1]); b.add(new THREE.DodecahedronGeometry(0.9, 0).scale(1.2, 0.75, 1).rotateY(2.2).translate(1.6, 0.3, 0), rk[2]);
  bx(b, rk[0], -1.15, 1.0, -0.6, 1.2, ROCK, 0.42); for (const [x, y, z2, s] of [[-1.6, 1.0, -0.3, 0.7], [1.7, 0.85, -0.4, 0.6]] as const) b.add(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(s, 0.16, 0.5).translate(x, y, z2), snowPure());
  bx(b, col("#8a6236"), -0.52, 0.62, 1.05, 0.52, 1.14, 1.16); plane(g, 0.96, 0.46, lam("plqB", () => ({ map: signTex("plqBT", [["BALTO|150", 0.36, "#f4dca0"], ["ENDURANCE · FIDELITY · INTELLIGENCE|60", 0.74, "#f4dca0"]], "#5e3d20", 768, 368, "#f4dca0") })), 0, 0.88, 1.24);
  b.add(quad(V(-60, 0.05, 6.8), V(60, 0.05, 6.8), V(60, 0.05, 3.1), V(-60, 0.05, 3.1), 20, 1), lam("swept", () => ({ color: "#ccd3e0" })));
  for (const [x, z2] of [[-6.4, 2.2], [6.2, 2.0]] as const) { for (const y of [0.45, 0.8]) bx(b, col("#6a4a32"), x - 1, y, y > 0.6 ? z2 - 0.4 : z2 - 0.32, x + 1, y + (y > 0.6 ? 0.3 : 0.07), y > 0.6 ? z2 - 0.32 : z2 + 0.2); for (const dx of [-0.85, 0.85]) bx(b, col("#2a2c32"), x + dx - 0.04, 0, z2 - 0.4, x + dx + 0.04, 0.8, z2 + 0.18); bx(b, snowPure(), x - 0.95, 0.52, z2 - 0.3, x + 0.95, 0.6, z2 + 0.18); }
  lampPost(b, g, refs, -3.9, 2.4, 3.2); lampPost(b, g, refs, 4.4, 2.2, 3.2);
  for (let i = 0; i < 26; i++) { const x = -58 + i * 4.7, z2 = -7 - 16 * hash(i, 1); bareTree(b, x, z2, 1.3 + 0.8 * hash(i, 2), i); } for (const [x, z2, s] of [[-7.5, -3.5, 1.5], [7.2, -3.8, 1.6]] as const) bareTree(b, x, z2, s, x);
  for (let i = 0; i < 26; i++) { const x = -190 + i * 15, w = 11 + 5 * hash(i, 3), hh = 24 + 44 * hash(i, 4) + (i === 9 || i === 16 ? 24 : 0), z2 = -120 - 30 * hash(i, 5), k = i % 4, m = facadeW("c" + k, ["#b89a80", "#a8848a", "#9a94a8", "#c4ae90"][k], "#5a6a8a"); bx(b, m, x, 0, z2 - 14, x + w, hh, z2, 7); bx(b, m, x + w * 0.2, hh, z2 - 12, x + w * 0.8, hh + 8, z2 - 2, 7); bx(b, snowPure(), x - 0.2, hh, z2 - 14.2, x + w + 0.2, hh + 0.5, z2 + 0.2); if (i % 3 === 0) b.add(new THREE.ConeGeometry(w * 0.24, 9, 8).translate(x + w / 2, hh + 12.5, z2 - 7), col("#5a7a78")); }
  for (let i = 0; i < 16; i++) drift(b, -60 + i * 8, -3.6 - 3 * hash(i, 6), 4, 0.5, 1.6);
  // ---- Seward Park, 2001: a paved corner, a low pedestal, railings, autumn trees, brick tenements
  const S = SEW; b.add(quad(V(S - 14, 0.04, 14), V(S + 14, 0.04, 14), V(S + 14, 0.04, -3.6), V(S - 14, 0.04, -3.6), 9, 6), lam("hexP", () => ({ map: rep(ctex("hexT", 256, 256, (q, r) => { q.fillStyle = "#a8a6a4"; q.fillRect(0, 0, 256, 256); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { q.fillStyle = ["#b2aeaa", "#a09c9c", "#aaa6a0"][Math.floor(r() * 3)]; q.fillRect(x * 64 + (y % 2) * 32 + 2, y * 64 + 2, 60, 60); } })) })));
  bx(b, col("#b0a898"), S - 1.0, 0, -0.55, S + 1.0, 0.16, 0.6); bx(b, col("#c8c0ae"), S - 0.86, 0.16, -0.45, S + 0.86, PED - 0.08, 0.48); bx(b, col("#b0a898"), S - 0.94, PED - 0.08, -0.52, S + 0.94, PED, 0.55);
  plane(g, 0.9, 0.4, lam("plqT", () => ({ map: signTex("plqTT", [["TOGO|210", 0.55, "#f4dca0"]], "#5e3d20", 720, 320, "#f4dca0") })), S, 0.47, 0.6);
  for (let i = 0; i < 40; i++) { const x = S - 14 + i * 0.72; line(b, col("#262a30"), V(x, 0, -3.8), V(x, 1.25, -3.8), 0.022, 5); b.add(new THREE.ConeGeometry(0.045, 0.12, 5).translate(x, 1.3, -3.8), col("#262a30")); } for (const y of [0.25, 1.1]) line(b, col("#262a30"), V(S - 14.2, y, -3.8), V(S + 14.4, y, -3.8), 0.028, 5);
  for (const [x, z2, s, c] of [[-7.6, -6, 1.5, "#e88a3a"], [7.4, -5.8, 1.5, "#f0b040"], [6.4, -11.6, 1.6, "#e88a3a"], [-12, -7, 1.6, "#c8502a"], [12.5, -8, 1.7, "#d8742c"]] as const) bareTree(b, S + x, z2, s, x, c);
  for (const x of [-4.6, 4.4]) { for (const y of [0.45, 0.82]) bx(b, col("#4a7a52"), S + x - 0.9, y, y > 0.6 ? -1.9 : -1.8, S + x + 0.9, y + (y > 0.6 ? 0.28 : 0.07), y > 0.6 ? -1.82 : -1.3); for (const dx of [-0.75, 0.75]) bx(b, col("#2a2c32"), S + x + dx - 0.04, 0, -1.88, S + x + dx + 0.04, 0.82, -1.32); }
  lampPost(b, g, refs, S - 6.2, -2.6, 3.4); lampPost(b, g, refs, S + 6.4, -2.6, 3.4);
  for (let i = 0; i < 12; i++) { const x = S - 88 + i * 15, hh = 9 + 3.5 * hash(i, 8), k = i % 3; bx(b, facadeW("t" + k, ["#a8523c", "#8e4636", "#b8765a"][k], "#4a5a72"), x, 0, -46, x + 15, hh, -34, 6); bx(b, col("#d8c8a8"), x - 0.2, hh, -46, x + 15.1, hh + 0.8, -33.6);
    for (let y = 3; y < hh - 3; y += 3.2) { bx(b, col("#2a2c32"), x + 5.5, y, -34, x + 8.7, y + 0.1, -33.0); line(b, col("#2a2c32"), V(x + 5.6, y + 0.1, -33.1), V(x + 8.5, y + 3.2, -33.1), 0.05, 4); } if (i % 4 === 1) { b.add(new THREE.CylinderGeometry(1.7, 1.7, 3, 12).translate(x + 7, hh + 4, -40), col("#7a5a40")); b.add(new THREE.ConeGeometry(1.9, 1.2, 12).translate(x + 7, hh + 6.1, -40), col("#5a4030")); for (const s of [-1, 1]) line(b, col("#3a3a40"), V(x + 7 + s, hh, -40), V(x + 7 + s, hh + 2.6, -40), 0.1, 5); } }
  for (let i = 0; i < 70; i++) { const x = S - 10 + 20 * hash(i, 20), z2 = -3 + 13 * hash(i, 21); if (Math.abs(x - S) < 1.2 && Math.abs(z2) < 0.8) continue; b.add(new THREE.CircleGeometry(0.07 + 0.05 * hash(i, 22), 5).rotateX(-Math.PI / 2).rotateY(i).translate(x, 0.075, z2), col(["#d8742c", "#c8502a", "#e0a03a"][i % 3])); }
  b.build(g);
}
