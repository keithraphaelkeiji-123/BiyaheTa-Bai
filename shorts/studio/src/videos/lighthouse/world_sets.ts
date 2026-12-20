// "The Lighthouse Keeper's Last Night": the static sets. ROCK = Grey Rock (the rock, the tower with its lantern room,
// the keeper's cottage, the jetty, the reef with the Needle, a far headland); ROOM = the keeper's room inside the cottage.
// The ship and the rowing boat are movable groups (world.ts poses them on the waves every frame).
import * as THREE from "three";
import { Batch, boxGeo, V, lam } from "./build";
import { ctex, rep, planksHD, stoneHD } from "./paint";
import { NOINK } from "./ink";
import { ROCK_Y, GAL_Y, LAMP, JETTY, NEEDLE_Z, NEEDLE_W } from "./story";

export const col = (c: string) => lam("c" + c, () => ({ color: c }));
export const dbl = (c: string) => lam("d" + c, () => ({ color: c, side: THREE.DoubleSide }));
/** interior batches get no bottom faces (a ceiling with a bottom face would shade the whole room) */
export const NO_BOTTOM = new WeakSet<Batch>();
export const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile, y0 > 0.05 && !NO_BOTTOM.has(b)), m);
export const glowM = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
export const glow = (parent: THREE.Object3D, x: number, y: number, z: number, r = 0.12, c: [number, number, number] = [7, 4.4, 1.8]) => {
  const l = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), glowM(...c)); l.position.set(x, y, z); l.layers.set(NOINK); parent.add(l); return l;
};
export const line = (b: Batch, m: THREE.Material, a: THREE.Vector3, c: THREE.Vector3, r = 0.03, seg = 6) => {
  const d = c.clone().sub(a), L = d.length(), geo = new THREE.CylinderGeometry(r, r, L, seg);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); b.add(geo, m);
};
export const plane = (parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m;
};
const hash = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

export type Refs = {
  nightGlows: THREE.Object3D[]; lampCore: THREE.Object3D[]; lensGlow: THREE.MeshBasicMaterial[]; winGlow: THREE.MeshBasicMaterial[];
  pane: THREE.Object3D[]; paneBroken: THREE.Object3D[]; smoke: THREE.Object3D[];
};

// ---------------- painted textures ----------------
/** wet dark granite with pale lichen patches, a black weed band near the bottom (v 0..0.25) */
const rockTex = () => ctex("greyRock", 1024, 1024, (g, r) => {
  g.fillStyle = "#5a5a62"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { const x = r() * 1024, y = r() * 1024, w = 30 + r() * 110, h = 20 + r() * 70;
    g.fillStyle = ["#4a4a54", "#6a6a72", "#545058", "#72706e", "#3e3e48"][i % 5]; g.beginPath();
    g.moveTo(x, y); g.lineTo(x + w, y + h * 0.2); g.lineTo(x + w * 0.8, y + h); g.lineTo(x - w * 0.1, y + h * 0.8); g.closePath(); g.fill(); }
  g.strokeStyle = "rgba(20,20,30,.55)"; g.lineWidth = 3;
  for (let i = 0; i < 70; i++) { let x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 90; y += 20 + r() * 50; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = r() > 0.5 ? "rgba(190,190,150,.35)" : "rgba(220,210,170,.25)"; g.beginPath(); g.ellipse(r() * 1024, r() * 700, 10 + r() * 30, 6 + r() * 16, r() * 3, 0, 7); g.fill(); }
});
/** the tower's plaster: white with two red bands (v from the base: band 0.42-0.55 and 0.84-0.96), small windows on a spiral */
const towerTex = () => ctex("towerBands", 1024, 2048, (g, r) => {
  g.fillStyle = "#ece8e0"; g.fillRect(0, 0, 1024, 2048);
  for (let i = 0; i < 90; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.18)" : "rgba(120,110,100,.10)"; g.beginPath(); g.ellipse(r() * 1024, r() * 2048, 20 + r() * 60, 30 + r() * 120, 0, 0, 7); g.fill(); }
  for (const [v0, v1] of [[0.42, 0.55], [0.84, 0.96]]) { g.fillStyle = "#b8282e"; g.fillRect(0, 2048 * (1 - v1), 1024, 2048 * (v1 - v0)); g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(0, 2048 * (1 - v0) - 8, 1024, 8); }
  // streaks of rust and salt under the windows
  const win = (u: number, v: number) => {
    const x = u * 1024, y = 2048 * (1 - v);
    g.fillStyle = "rgba(120,80,50,.22)"; g.fillRect(x - 8, y + 50, 16, 160);
    g.fillStyle = "#3a3a44"; g.fillRect(x - 26, y - 46, 52, 92); g.fillStyle = "#1e2232"; g.fillRect(x - 20, y - 40, 40, 80);
    g.fillStyle = "#ece8e0"; g.fillRect(x - 2, y - 40, 4, 80); g.fillRect(x - 20, y - 2, 40, 4);
  };
  win(0.25, 0.2); win(0.62, 0.35); win(0.08, 0.68); win(0.45, 0.78);
  // the door, facing the jetty (+z = u 0.25 on the cylinder seam convention)
  g.fillStyle = "#3a5a7a"; g.fillRect(0.25 * 1024 - 60, 2048 - 250, 120, 250); g.fillStyle = "#2a3a50"; g.fillRect(0.25 * 1024 - 48, 2048 - 238, 96, 230);
  g.fillStyle = "#d8b04a"; g.beginPath(); g.arc(0.25 * 1024 + 34, 2048 - 120, 7, 0, 7); g.fill();
});
const whitewash = () => ctex("cottageWall", 512, 512, (g, r) => {
  g.fillStyle = "#e8e4da"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.12)" : "rgba(110,100,90,.08)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 50, 10 + r() * 30, 0, 0, 7); g.fill(); }
  g.fillStyle = "rgba(90,90,80,.18)"; g.fillRect(0, 470, 512, 42);
});
const slateTex = () => ctex("slateRoof", 512, 512, (g, r) => {
  g.fillStyle = "#2e3440"; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) for (let i = -1; i < 9; i++) { const x = i * 64 + (row % 2) * 32, y = row * 32;
    g.fillStyle = ["#3e4654", "#465060", "#384050", "#4a5464"][Math.floor(r() * 4)]; g.fillRect(x + 2, y + 2, 60, 28); g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(x + 4, y + 3, 56, 4); }
});
/** a child's crayon drawing: the lighthouse, a little boat, a big yellow beam, "THANK YOU ADA" and "TOMMY" */
export const drawingTex = () => ctex("tommyDrawing", 512, 640, (g, r) => {
  g.fillStyle = "#f4ecd8"; g.fillRect(0, 0, 512, 640);
  g.fillStyle = "rgba(160,130,90,.25)"; g.fillRect(0, 0, 512, 10); g.fillRect(0, 630, 512, 10);
  const cr = (c: string, w: number, pts: [number, number][]) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + (r() - 0.5) * 3, y + (r() - 0.5) * 3) : g.moveTo(x, y))); g.stroke(); };
  // sea
  for (let i = 0; i < 6; i++) cr("#2a6ac8", 7, Array.from({ length: 12 }, (_, k) => [20 + k * 42, 470 + i * 22 + 8 * Math.sin(k * 1.4 + i)] as [number, number]));
  // the lighthouse
  g.fillStyle = "#f8f4ee"; g.fillRect(150, 200, 70, 270); cr("#c82a2a", 26, [[150, 300], [220, 300]]); cr("#c82a2a", 26, [[150, 380], [220, 380]]);
  cr("#2a2a2a", 5, [[150, 470], [150, 200], [220, 200], [220, 470]]);
  g.fillStyle = "#f8d830"; g.fillRect(160, 160, 50, 40); cr("#2a2a2a", 5, [[150, 160], [185, 120], [220, 160], [150, 160]]);
  // the beam
  g.fillStyle = "rgba(248,216,48,.75)"; g.beginPath(); g.moveTo(210, 175); g.lineTo(500, 110); g.lineTo(500, 240); g.closePath(); g.fill();
  // a stick figure with a lantern and a little boat
  cr("#3a2a6a", 5, [[260, 430], [270, 470]]); cr("#3a2a6a", 5, [[260, 430], [252, 470]]); cr("#3a2a6a", 5, [[260, 390], [260, 430]]); g.strokeStyle = "#3a2a6a"; g.beginPath(); g.arc(260, 378, 13, 0, 7); g.stroke();
  cr("#3a2a6a", 5, [[260, 400], [290, 385]]); g.fillStyle = "#f8b020"; g.fillRect(288, 372, 14, 18);
  cr("#7a4a2a", 7, [[340, 470], [460, 470], [440, 495], [360, 495], [340, 470]]); g.fillStyle = "#e8b020"; g.beginPath(); g.arc(400, 455, 10, 0, 7); g.fill();
  g.fillStyle = "#c82a2a"; g.font = "bold 54px 'Comic Sans MS', 'DejaVu Sans', sans-serif"; g.textAlign = "center"; g.fillText("THANK YOU", 256, 70);
  g.fillText("ADA!", 256, 128); g.fillStyle = "#2a4aa8"; g.font = "bold 46px 'Comic Sans MS', 'DejaVu Sans', sans-serif"; g.fillText("love TOMMY", 256, 590);
});
/** the notice from the lighthouse board on the table */
export const noticeTex = () => ctex("noticeLetter", 700, 900, (g) => {
  g.fillStyle = "#f4efe0"; g.fillRect(0, 0, 700, 900);
  g.fillStyle = "#2a2420"; g.textAlign = "center";
  g.font = "bold 40px serif"; g.fillText("NORTHERN LIGHTS BOARD", 350, 90);
  g.fillRect(70, 112, 560, 4);
  g.font = "bold 74px serif"; g.fillText("NOTICE", 350, 220);
  g.font = "36px serif"; g.fillText("From the first of March,", 350, 310); g.fillText("GREY ROCK LIGHT", 350, 370);
  g.font = "bold 46px serif"; g.fillText("will run automatically.", 350, 440);
  g.font = "34px serif"; g.fillText("The keeper is relieved", 350, 530); g.fillText("of her duties, with thanks.", 350, 580);
  g.strokeStyle = "#1a1a3a"; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 30; i++) { const u = i / 29; g.lineTo(380 + u * 220, 740 - 20 * Math.sin(u * 16)); } g.stroke();
  g.strokeStyle = "rgba(160,40,40,.85)"; g.lineWidth = 8; g.beginPath(); g.arc(160, 740, 62, 0, 7); g.stroke(); g.font = "bold 22px serif"; g.fillStyle = "rgba(160,40,40,.85)"; g.fillText("N.L.B.", 160, 748);
});
const rugTex = () => ctex("rug", 512, 512, (g) => {
  g.fillStyle = "#8a2a2a"; g.fillRect(0, 0, 512, 512); g.strokeStyle = "#d8b060"; g.lineWidth = 18; g.strokeRect(30, 30, 452, 452); g.lineWidth = 6; g.strokeRect(64, 64, 384, 384);
  g.fillStyle = "#2a3a5a"; g.beginPath(); g.moveTo(256, 130); g.lineTo(380, 256); g.lineTo(256, 382); g.lineTo(132, 256); g.closePath(); g.fill();
});
const chartTex = () => ctex("seaChart", 640, 480, (g, r) => {
  g.fillStyle = "#e8dcb8"; g.fillRect(0, 0, 640, 480);
  g.fillStyle = "#c8b888"; g.beginPath(); g.moveTo(0, 0); g.lineTo(260, 0); g.bezierCurveTo(220, 120, 140, 160, 0, 220); g.fill();
  g.strokeStyle = "#5a7a9a"; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const x = 200 + r() * 420, y = 120 + r() * 340; g.font = "16px serif"; g.fillStyle = "#5a7a9a"; g.fillText(String(5 + Math.floor(r() * 30)), x, y); }
  g.fillStyle = "#2a2420"; g.beginPath(); g.arc(420, 260, 10, 0, 7); g.fill(); g.font = "bold 26px serif"; g.fillText("GREY ROCK", 360, 300);
  g.strokeStyle = "#2a2420"; g.lineWidth = 3; g.beginPath(); g.arc(520, 110, 50, 0, 7); g.stroke(); g.beginPath(); g.moveTo(520, 50); g.lineTo(520, 170); g.moveTo(460, 110); g.lineTo(580, 110); g.stroke();
});

// ---------------- rocks ----------------
/** a lumpy rock: a noisy, squashed icosphere sitting on y = base, top near y = base + h */
const lump = (b: Batch, m: THREE.Material, x: number, z: number, r: number, h: number, base: number, seed: number, yaw = 0) => {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const n = 1 + 0.22 * Math.sin(vx * 3.1 + seed) * Math.cos(vz * 2.7 + seed * 1.3) + 0.12 * Math.sin(vy * 5.3 + seed * 2.1) + 0.08 * Math.sin((vx + vz) * 7 + seed);
    const k = n * (vy < 0 ? 1.15 : 1); // a wider foot
    p.setXYZ(i, vx * r * k, Math.max(vy, -0.6) * h * n, vz * r * k * 0.85);
  }
  geo.computeVertexNormals();
  geo.rotateY(yaw); geo.translate(x, base, z);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const wx = p.getX(i), wy = p.getY(i), wz = p.getZ(i); uv.setXY(i, (wx + wz) / 9, wy / 9); }
  b.add(geo, m);
};
/** the reef: rock heads (x, z, r, h, seed) */
export const REEF: [number, number, number, number, number][] = [];
{
  // the Needle's two gate rocks, tall and jagged
  REEF.push([-NEEDLE_W / 2 - 3.6, NEEDLE_Z, 4.2, 7.5, 1], [NEEDLE_W / 2 + 3.4, NEEDLE_Z + 1, 4.0, 6.5, 2]);
  REEF.push([-NEEDLE_W / 2 - 4.5, NEEDLE_Z - 7, 3.2, 3.5, 11], [NEEDLE_W / 2 + 5, NEEDLE_Z - 6, 3.0, 3.2, 12]);
  for (let i = 0; i < 26; i++) {
    for (const sd of [-1, 1]) {
      const x = sd * (NEEDLE_W / 2 + 11 + i * 5.2 + 2 * hash(i, sd + 3)), z = NEEDLE_Z + 2 * Math.sin(i * 0.9 + sd) - (i > 9 ? (i - 9) * 2.6 : 0);
      REEF.push([x, z, 2.2 + 2.0 * hash(i, sd), 1.2 + 3.5 * hash(i, sd + 7) * (i < 4 ? 1.4 : 1), i * 2 + (sd > 0 ? 1 : 0) + 20]);
    }
  }
}

export function buildRock(g: THREE.Group, refs: Refs) {
  const b = new Batch();
  const rockM = lam("rockM", () => ({ map: rockTex() }));
  // Grey Rock: one big mass, a ring of shoulders, the plateau the tower and cottage stand on
  lump(b, rockM, 0, 0, 15, 6.2, -2, 1);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.3, d = 12 + 4 * hash(i, 4); lump(b, rockM, Math.cos(a) * d, Math.sin(a) * d * 0.9 - 1, 4 + 2.5 * hash(i, 5), 2.5 + 3 * hash(i, 6), -1.2, i * 3 + 5, a); }
  b.add(new THREE.CylinderGeometry(10.5, 12, 1.2, 40).translate(0, ROCK_Y - 0.6, -2), lam("plateau", () => ({ map: rep(stoneHD(), 4, 4) })));
  // stone steps down to the jetty (north)
  for (let k = 0; k < 7; k++) bx(b, lam("stepM", () => ({ map: rep(stoneHD(), 1, 1) })), -1.3, JETTY.y, 9.6 + k * 0.5, 1.3, ROCK_Y - k * 0.47, 10.1 + k * 0.5);
  // the tower
  const tw = new THREE.CylinderGeometry(2.6, 3.6, GAL_Y - ROCK_Y, 40, 1, true).translate(0, (GAL_Y + ROCK_Y) / 2, 0);
  b.add(tw, lam("towerM", () => ({ map: towerTex() })));
  b.add(new THREE.CylinderGeometry(3.9, 4.1, 0.8, 40).translate(0, ROCK_Y + 0.4, 0), col("#8a8a8e")); // plinth
  // the gallery deck, its corbelled lip and railing
  b.add(new THREE.CylinderGeometry(3.68, 2.7, 0.6, 40).translate(0, GAL_Y - 0.4, 0), col("#2a2a30"));
  b.add(new THREE.CylinderGeometry(3.7, 3.7, 0.14, 40).translate(0, GAL_Y - 0.03, 0), col("#4a4a50"));
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; line(b, col("#1e1e24"), V(3.55 * Math.cos(a), GAL_Y, 3.55 * Math.sin(a)), V(3.55 * Math.cos(a), GAL_Y + 1.05, 3.55 * Math.sin(a)), 0.035); }
  for (const y of [0.55, 1.05]) b.add(new THREE.TorusGeometry(3.55, 0.04, 6, 64).rotateX(Math.PI / 2).translate(0, GAL_Y + y, 0), col("#1e1e24"));
  // the lantern room: a red base wall, slim mullions, the glass (separate meshes), a domed roof, the vent ball
  b.add(new THREE.CylinderGeometry(2.2, 2.2, 0.96, 32, 1, true).translate(0, GAL_Y + 0.52, 0), dbl("#b8282e"));
  b.add(new THREE.CylinderGeometry(2.1, 2.1, 0.1, 32).translate(0, GAL_Y + 0.09, 0), col("#3a3a40")); // floor (top 0.14 m above the deck)
  const NP = 10;
  for (let i = 0; i < NP; i++) { const a = (i / NP) * Math.PI * 2; line(b, col("#1e1e24"), V(2.18 * Math.cos(a), GAL_Y + 1.0, 2.18 * Math.sin(a)), V(2.18 * Math.cos(a), GAL_Y + 3.5, 2.18 * Math.sin(a)), 0.05); }
  for (const y of [1.0, 2.25, 3.5]) b.add(new THREE.TorusGeometry(2.18, 0.05, 6, 40).rotateX(Math.PI / 2).translate(0, GAL_Y + y, 0), col("#1e1e24"));
  b.add(new THREE.SphereGeometry(2.45, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(0, GAL_Y + 3.5, 0), dbl("#9a2228"));
  b.add(new THREE.CylinderGeometry(2.55, 2.55, 0.14, 32).translate(0, GAL_Y + 3.52, 0), col("#1e1e24"));
  b.add(new THREE.SphereGeometry(0.32, 14, 10).translate(0, GAL_Y + 5.15, 0), col("#1e1e24"));
  line(b, col("#1e1e24"), V(0, GAL_Y + 5.3, 0), V(0, GAL_Y + 6.4, 0), 0.03);
  // the lens on its pedestal: brass rings around a glass drum (the lit core is a glow)
  b.add(new THREE.CylinderGeometry(0.32, 0.42, 0.8, 16).translate(0, GAL_Y + 0.6, 0), col("#3a3a44"));
  b.add(new THREE.CylinderGeometry(0.66, 0.66, 1.5, 28, 1, true).translate(0, LAMP[1], 0), lam("lensDrum", () => ({ color: "#c8e0e0", side: THREE.DoubleSide })));
  for (let k = 0; k < 7; k++) b.add(new THREE.TorusGeometry(0.67, 0.035, 6, 28).rotateX(Math.PI / 2).translate(0, LAMP[1] - 0.72 + k * 0.24, 0), col("#c89a40"));
  b.add(new THREE.CylinderGeometry(0.45, 0.68, 0.25, 24).translate(0, LAMP[1] + 0.86, 0), col("#c89a40"));
  // the keeper's cottage on the south side, a chimney with smoke, lit windows
  const wall = lam("cotWall", () => ({ map: rep(whitewash(), 2, 1) }));
  bx(b, wall, -4.2, ROCK_Y, -11, 4.2, ROCK_Y + 3.4, -3.3, 0);
  const sl = lam("slateM", () => ({ map: rep(slateTex(), 3, 2) }));
  for (const sd of [-1, 1]) { const geo = new THREE.BufferGeometry().setFromPoints([V(sd * 4.6, ROCK_Y + 3.3, -11.4), V(sd * 4.6, ROCK_Y + 3.3, -2.9), V(0, ROCK_Y + 5.6, -2.9), V(sd * 4.6, ROCK_Y + 3.3, -11.4), V(0, ROCK_Y + 5.6, -2.9), V(0, ROCK_Y + 5.6, -11.4)]);
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); geo.computeVertexNormals(); b.add(geo, lam("slateD", () => ({ map: rep(slateTex(), 3, 2), side: THREE.DoubleSide }))); }
  void sl;
  for (const z of [-11, -3.3]) { const geo = new THREE.BufferGeometry().setFromPoints([V(-4.2, ROCK_Y + 3.4, z), V(4.2, ROCK_Y + 3.4, z), V(0, ROCK_Y + 5.5, z)]); geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); geo.computeVertexNormals(); b.add(geo, lam("gableW", () => ({ map: whitewash(), side: THREE.DoubleSide }))); }
  bx(b, col("#6a6a70"), 2.2, ROCK_Y + 3.5, -9.6, 3.0, ROCK_Y + 6.6, -8.8);
  for (const [x, z, ry] of [[-4.25, -7.2, -Math.PI / 2], [4.25, -5.2, Math.PI / 2], [-4.25, -9.4, -Math.PI / 2]] as const) {
    const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.2, 0.9), fog: false }); refs.winGlow.push(wm);
    const w = plane(g, 0.9, 1.1, wm, x + (ry > 0 ? 0.03 : -0.03), ROCK_Y + 1.8, z, ry); w.layers.set(NOINK);
    bx(b, col("#2a3a5a"), x - 0.08, ROCK_Y + 1.15, z - 0.55, x + 0.08, ROCK_Y + 1.25, z + 0.55);
  }
  // the jetty: granite blocks out to the Needle, iron bollards, a ladder at the end, the steps on its west side
  const jm = lam("jettyM", () => ({ map: rep(stoneHD(), 1, 1) }));
  bx(b, jm, JETTY.x - JETTY.w / 2, -3, JETTY.z0, JETTY.x + JETTY.w / 2, JETTY.y, JETTY.z1, 1.6);
  for (const z of [16, 24, 32, 39]) for (const sd of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 12).translate(sd * 1.25, JETTY.y + 0.27, z), col("#1e1e24")); b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12).translate(sd * 1.25, JETTY.y + 0.58, z), col("#1e1e24")); }
  for (let k = 0; k < 5; k++) bx(b, jm, JETTY.x - JETTY.w / 2 - 1.2, -0.6 + k * 0.45, 36.2 - k * 0.0, JETTY.x - JETTY.w / 2, -0.2 + k * 0.45, 38.6);
  // the reef and the Needle
  for (const [x, z, r, h, s] of REEF) lump(b, rockM, x, z, r, h, -1.5, s, s * 0.7);
  // a far headland and its cliffs to the south-west and east (the horizon at dawn)
  const far = lam("farLand", () => ({ color: "#3a4048" }));
  for (const [x, z, r, h] of [[-420, -380, 160, 46], [-260, -460, 120, 38], [520, -300, 200, 52], [700, 200, 160, 40], [-640, 120, 180, 34]] as const) b.add(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / r, 0.6).translate(x, -1, z), far);
  b.build(g);
  // lantern glass: pale, see-through, never inked; one pane (north, a = 90 deg) breaks
  const glassM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.7, 0.8), transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < NP; i++) {
    const a0 = (i / NP) * Math.PI * 2, a1 = ((i + 1) / NP) * Math.PI * 2, geo = new THREE.CylinderGeometry(2.16, 2.16, 2.5, 4, 1, true, Math.PI / 2 - a1, a1 - a0).translate(0, GAL_Y + 2.25, 0);
    const m = new THREE.Mesh(geo, glassM); m.layers.set(NOINK); g.add(m);
    if (i === 2) refs.pane.push(m);
  }
  // the lamp: a hot core and the lens's lit glass (glows)
  const core = glow(g, 0, LAMP[1], 0, 0.28, [12, 9, 5]); refs.lampCore.push(core);
  const lg = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.8, 1.6), fog: false, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.63, 0.63, 1.45, 28, 1, true).translate(0, LAMP[1], 0), lg); lens.layers.set(NOINK); g.add(lens); refs.lensGlow.push(lg); refs.lampCore.push(lens);
}

// ---------------- the keeper's room ----------------
export function buildRoom(g: THREE.Group, refs: Refs) {
  const b = new Batch(); NO_BOTTOM.add(b);
  const H = 2.7, W = 3.2, D = 3.0;
  const floor = lam("roomFloor", () => ({ map: rep(planksHD(), 1.4, 1.4) }));
  bx(b, floor, -W, -0.2, -D, W, 0, D, 2);
  const wall = lam("roomWall", () => ({ map: rep(whitewash(), 2, 1) }));
  const stoneW = lam("roomStone", () => ({ map: rep(stoneHD(), 1.4, 1) }));
  bx(b, stoneW, -W - 0.4, 0, -D, -W, H, D, 1.6); bx(b, wall, W, 0, -D, W + 0.3, H, D, 1.6); bx(b, wall, -W, 0, -D - 0.3, W, H, -D, 1.6); bx(b, wall, -W, 0, D, W, H, D + 0.3, 1.6);
  // beams across the ceiling
  for (let k = 0; k < 4; k++) bx(b, col("#4a3020"), -W, H - 0.22, -D + 0.6 + k * 1.6, W, H - 0.02, -D + 0.82 + k * 1.6);
  { const c = plane(g, 2 * W, 2 * D, col("#d8cfbe"), 0, H, 0, 0, Math.PI / 2); c.castShadow = false; c.receiveShadow = false; }
  // the table by the window, with the notice, a teapot, a lamp
  bx(b, col("#7a5232"), 0.2, 0.74, -0.4, 1.7, 0.8, 0.6); for (const [x, z] of [[0.3, -0.3], [1.6, -0.3], [0.3, 0.5], [1.6, 0.5]] as const) bx(b, col("#5a3a22"), x - 0.04, 0, z - 0.04, x + 0.04, 0.74, z + 0.04);
  const nt = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.54), lam("noticeM", () => ({ map: noticeTex() }))); nt.rotation.set(-Math.PI / 2, 0, 0.12); nt.position.set(0.85, 0.812, 0.12); g.add(nt);
  b.add(new THREE.SphereGeometry(0.11, 14, 10).scale(1, 0.85, 1).translate(1.4, 0.89, -0.15), col("#2a5a8a")); line(b, col("#2a5a8a"), V(1.48, 0.9, -0.15), V(1.58, 0.98, -0.15), 0.02);
  b.add(new THREE.CylinderGeometry(0.04, 0.045, 0.1, 10).translate(1.15, 0.85, 0.42), col("#f0ece0"));
  // a table lamp (warm key light)
  b.add(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 12).translate(0.45, 0.83, -0.25), col("#c89a40"));
  b.add(new THREE.CylinderGeometry(0.02, 0.03, 0.2, 8).translate(0.45, 0.96, -0.25), col("#c89a40"));
  b.add(new THREE.CylinderGeometry(0.035, 0.05, 0.2, 10, 1, true).translate(0.45, 1.16, -0.25), lam("chimGl", () => ({ color: "#f8f4e8", side: THREE.DoubleSide })));
  refs.nightGlows.push(glow(g, 0.45, 1.1, -0.25, 0.06, [10, 6.6, 2.6]));
  // the suitcase on the bed, lid open (a folded jumper inside), the bed with a patchwork quilt
  bx(b, col("#5a3a22"), -3.0, 0, -2.9, -1.2, 0.5, -0.9); bx(b, col("#c84a3a"), -3.0, 0.5, -2.9, -1.2, 0.62, -0.9); bx(b, col("#e8e0cc"), -2.95, 0.62, -2.85, -2.4, 0.74, -2.0);
  bx(b, col("#6a4a2a"), -3.05, 0, -2.95, -2.95, 1.1, -0.85);
  bx(b, col("#7a4a2a"), -2.2, 0.62, -1.75, -1.3, 0.92, -1.1); bx(b, col("#e8d8b0"), -2.15, 0.62, -1.7, -1.35, 0.86, -1.15);
  { const lid = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.65), col("#7a4a2a")); lid.position.set(-1.75, 1.18, -1.78); lid.rotation.x = -1.1; g.add(lid); }
  // a stove with a kettle in the corner, a pipe up through the ceiling; coal scuttle
  bx(b, col("#2a2a30"), 2.3, 0, -2.9, 3.1, 0.85, -2.1); b.add(new THREE.CylinderGeometry(0.08, 0.08, 1.9, 10).translate(2.7, 1.8, -2.5), col("#2a2a30"));
  b.add(new THREE.CylinderGeometry(0.12, 0.15, 0.16, 12).translate(2.55, 0.93, -2.45), col("#b8b0a0"));
  refs.nightGlows.push(glow(g, 2.7, 0.35, -2.08, 0.07, [8, 3.2, 0.8]));
  // shelves: books, a ship in a bottle, a clock; a coat hook with the oilskin and the hand lantern (by the door, +x wall)
  bx(b, col("#5a3420"), -1.1, 1.55, -2.98, 1.0, 1.6, -2.75); bx(b, col("#5a3420"), -1.1, 1.95, -2.98, 1.0, 2.0, -2.75);
  for (let j = 0; j < 9; j++) bx(b, col(["#8a2a2a", "#2a4a6a", "#3a5a3a", "#6a5a3a", "#d8c49a"][j % 5]), -1.05 + j * 0.11, 1.6, -2.95, -0.97 + j * 0.11, 1.84 - (j % 3) * 0.04, -2.8);
  b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.36, 12).rotateZ(Math.PI / 2).translate(0.45, 1.68, -2.86), lam("bottleGl", () => ({ color: "#a8d0c0" })));
  b.add(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 20).rotateX(Math.PI / 2).translate(0.0, 2.3, -2.96), col("#e8dcb8"));
  bx(b, col("#4a3020"), W - 0.12, 1.75, 0.2, W, 1.8, 1.8);
  // the chart on the side wall, the boy's drawing pinned beside the window
  const ch = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.75), lam("chartM", () => ({ map: chartTex() }))); ch.position.set(-W + 0.02, 1.6, 0.9); ch.rotation.y = Math.PI / 2; g.add(ch);
  const dr = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), lam("drawingM", () => ({ map: drawingTex() }))); dr.position.set(-0.55, 1.62, -2.97); g.add(dr);
  // the window in the back wall: storm-dark glass, a frame, a sill
  { const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.09, 0.16) }); const w = plane(g, 1.0, 1.1, wm, 1.0, 1.55, -2.98); w.layers.set(NOINK);
    for (const dx of [-0.52, 0, 0.52]) bx(b, col("#e8e0cc"), 1.0 + dx - 0.04, 0.98, -2.99, 1.0 + dx + 0.04, 2.12, -2.9);
    for (const dy of [0.98, 1.55, 2.12]) bx(b, col("#e8e0cc"), 0.46, dy - 0.04, -2.99, 1.54, dy + 0.04, -2.9);
    bx(b, col("#d8d0c0"), 0.4, 0.94, -3.0, 1.6, 0.99, -2.8); }
  // a rug and an armchair
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.4), lam("rugM", () => ({ map: rugTex() }))); rug.rotation.x = -Math.PI / 2; rug.position.set(-0.4, 0.035, 1.0); g.add(rug);
  bx(b, col("#2a5a4a"), -2.9, 0, 1.0, -2.0, 0.45, 2.0); bx(b, col("#2a5a4a"), -3.0, 0.45, 1.0, -2.75, 1.1, 2.0); bx(b, col("#2a5a4a"), -2.9, 0.45, 0.9, -2.0, 0.75, 1.05); bx(b, col("#2a5a4a"), -2.9, 0.45, 1.95, -2.0, 0.75, 2.1);
  b.build(g);
}

// ---------------- the ship and the boat ----------------
const hullTex = (key: string, top: string, wale: string, wood: string, bottom: string) => ctex("hull" + key, 256, 512, (g) => {
  for (let y = 0; y < 512; y++) { const dt = Math.abs(y / 512 - 0.5) * 2; g.fillStyle = dt > 0.9 ? top : dt > 0.86 ? wale : dt > 0.6 ? top : dt > 0.52 ? wood : bottom; g.fillRect(0, y, 256, 1); }
});
type HullOpts = { L: number; B: number; deck: number; keel: number; top: string; wale: string; wood: string; bottom: string; stern: THREE.Material };
const hull = (b: Batch, o: HullOpts) => {
  const { L, B, deck, keel } = o, NL = 28, NJ = 18, n = 2.6;
  const wOf = (s: number) => (s > 0.62 ? (B / 2) * Math.sqrt(Math.max(0, 1 - ((s - 0.62) / 0.38) ** 2)) : (B / 2) * (1 - 0.3 * ((0.62 - s) / 0.62) ** 2));
  const topOf = (s: number) => deck + 0.55 + 0.9 * (Math.max(0, s - 0.5) * 2) ** 2.2 + 0.25 * (Math.max(0, 0.5 - s) * 2) ** 2;
  const botOf = (s: number) => keel * (s > 0.85 ? 1 - 0.75 * ((s - 0.85) / 0.15) ** 2 : s < 0.08 ? 1 - 0.35 * ((0.08 - s) / 0.08) ** 2 : 1);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const sec = (s: number, j: number): [number, number] => {
    const ph = (Math.PI * j) / NJ, c = Math.cos(ph), sn = Math.sin(ph), w = wOf(s), tp = topOf(s), bt = botOf(s);
    return [w * Math.sign(c) * Math.abs(c) ** (2 / n), tp - (tp - bt) * Math.abs(sn) ** (2 / n)];
  };
  for (let i = 0; i <= NL; i++) { const s = i / NL, z = -L / 2 + s * L; for (let j = 0; j <= NJ; j++) { const [x, y] = sec(s, j); pos.push(x, y, z); uv.push(z / 3, j / NJ); } }
  for (let i = 0; i < NL; i++) for (let j = 0; j < NJ; j++) { const a = i * (NJ + 1) + j, c = a + NJ + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  b.add(geo, lam(`hullM${o.top}${o.wood}${o.bottom}`, () => ({ map: hullTex(o.top + o.wood + o.bottom, o.top, o.wale, o.wood, o.bottom), side: THREE.DoubleSide })));
  const tp: number[] = [], cy = (topOf(0) + botOf(0)) / 2;
  for (let j = 0; j < NJ; j++) { const [x0, y0] = sec(0, j), [x1, y1] = sec(0, j + 1); tp.push(0, cy, -L / 2, x0, y0, -L / 2, x1, y1, -L / 2); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); tg.computeVertexNormals(); b.add(tg, o.stern);
  const dp: number[] = [];
  for (let i = 0; i < NL; i++) { const s0 = i / NL, s1 = (i + 1) / NL, z0 = -L / 2 + s0 * L, z1 = -L / 2 + s1 * L, w0 = wOf(s0) * 0.98, w1 = wOf(s1) * 0.98;
    dp.push(-w0, deck, z0, w0, deck, z0, w1, deck, z1, -w0, deck, z0, w1, deck, z1, -w1, deck, z1); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(dp, 3)); dg.computeVertexNormals();
  dg.setAttribute("uv", new THREE.Float32BufferAttribute(dp.filter((_, i) => i % 3 !== 1).map((v) => v / 2), 2));
  b.add(dg, lam("deckPl", () => { const t = planksHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t, side: THREE.DoubleSide }; }));
  for (const sd of [-1, 1]) for (let i = 0; i < NL; i++) { const s0 = i / NL, s1 = (i + 1) / NL;
    line(b, col("#d8d0c0"), V(sd * wOf(s0), topOf(s0), -L / 2 + s0 * L), V(sd * wOf(s1), topOf(s1), -L / 2 + s1 * L), 0.07); }
  return { wOf, topOf };
};
/** the coaster "Kittiwake": 34 m, black hull, red boot-topping, white bridge aft of midships, a red funnel, two masts,
 *  lit portholes and navigation lights (glows in refs). Bow +z, waterline y 0. */
export const SHIP_L = 34, SHIP_B = 6.6, SHIP_DECK = 2.6;
export const buildShip = (g: THREE.Group, refs: { glows: THREE.Object3D[]; smoke: THREE.Vector3 }) => {
  const b = new Batch();
  const L = SHIP_L, B = SHIP_B, deck = SHIP_DECK;
  const { wOf } = hull(b, { L, B, deck, keel: -2.4, top: "#1c1c22", wale: "#e8e4d8", wood: "#1c1c22", bottom: "#9a2a24", stern: lam("sternK", () => ({ color: "#1c1c22", side: THREE.DoubleSide })) });
  const white = col("#ece8dc");
  // the bridge house and the wheelhouse on top, with dark windows
  bx(b, white, -B * 0.34, deck, -L * 0.2, B * 0.34, deck + 2.2, -L * 0.02);
  bx(b, white, -B * 0.3, deck + 2.2, -L * 0.1, B * 0.3, deck + 4.2, -L * 0.02);
  bx(b, col("#2a3a4a"), -B * 0.26, deck + 3.1, -L * 0.02 - 0.06, B * 0.26, deck + 3.8, -L * 0.02 + 0.06);
  bx(b, col("#c8c0b0"), -B * 0.38, deck + 4.2, -L * 0.11, B * 0.38, deck + 4.32, -L * 0.01);
  // the funnel: red with a black top
  b.add(new THREE.CylinderGeometry(0.85, 0.9, 4.2, 18).rotateX(-0.12).translate(0, deck + 2.2 + 2.1, -L * 0.27), col("#b8282e"));
  b.add(new THREE.CylinderGeometry(0.92, 0.92, 0.8, 18).rotateX(-0.12).translate(0, deck + 2.2 + 4.0, -L * 0.27 - 0.45), col("#16161a"));
  bx(b, white, -B * 0.3, deck, -L * 0.36, B * 0.3, deck + 2.2, -L * 0.2);
  // hatches and cargo forward, the masts with their lamps
  bx(b, col("#3a4a3a"), -B * 0.28, deck, L * 0.06, B * 0.28, deck + 0.6, L * 0.2); bx(b, col("#3a4a3a"), -B * 0.28, deck, L * 0.24, B * 0.28, deck + 0.6, L * 0.34);
  for (const [z, h] of [[L * 0.22, 13], [-L * 0.42, 10]] as const) { b.add(new THREE.CylinderGeometry(0.11, 0.18, h, 8).translate(0, deck + h / 2, z), col("#c8a060"));
    const w = wOf(Math.min(0.97, Math.max(0.03, (z + L / 2) / L))) * 0.95; for (const sd of [-1, 1]) line(b, col("#2a2420"), V(0, deck + h * 0.9, z), V(sd * w, deck + 0.8, z), 0.025); }
  line(b, col("#2a2420"), V(0, deck + 13 * 0.95, L * 0.22), V(0, deck + 1.4, L / 2 - 0.4), 0.025);
  line(b, col("#2a2420"), V(0, deck + 13 * 0.95, L * 0.22), V(0, deck + 4.3, -L * 0.06), 0.025);
  // the boat on davits aft, a life ring by the wheelhouse
  bx(b, white, B * 0.38, deck + 2.4, -L * 0.33, B * 0.38 + 0.9, deck + 2.9, -L * 0.33 + 4);
  b.add(new THREE.TorusGeometry(0.32, 0.08, 8, 16).translate(B * 0.34 + 0.02, deck + 1.2, -L * 0.12), col("#e8602a"));
  b.build(g);
  // lights: portholes along both sides, the mast head lamp, red (port) and green (starboard) side lights, the wheelhouse
  const port: THREE.Object3D[] = [];
  for (const sd of [-1, 1]) for (let k = 0; k < 7; k++) { const z = -L * 0.36 + k * 1.5; const m = glow(g, sd * (wOf((z + L / 2) / L) + 0.02), deck - 0.6, z, 0.16, [7, 5, 2.2]); port.push(m); }
  port.push(glow(g, 0, deck + 13.2, L * 0.22, 0.22, [10, 9, 7]));
  port.push(glow(g, -B * 0.36, deck + 2.7, -L * 0.03, 0.2, [9, 0.6, 0.5]));
  port.push(glow(g, B * 0.36, deck + 2.7, -L * 0.03, 0.2, [0.6, 9, 2]));
  for (let k = 0; k < 3; k++) port.push(glow(g, -B * 0.18 + k * B * 0.18, deck + 3.45, -L * 0.02 + 0.09, 0.18, [7, 5, 2.2]));
  refs.glows.push(...port);
  refs.smoke.set(0, deck + 7, -L * 0.27 - 0.6);
};
/** the rowing boat: 4.8 m, white with a blue stripe; seats; oars are separate (world.ts rows them) */
export const buildBoat = (g: THREE.Group) => {
  const b = new Batch();
  hull(b, { L: 4.8, B: 1.6, deck: 0.15, keel: -0.35, top: "#f2f0e6", wale: "#2a4a8a", wood: "#f2f0e6", bottom: "#8a2a22", stern: lam("sternB", () => ({ color: "#f2f0e6", side: THREE.DoubleSide })) });
  for (const z of [-1.4, -0.1, 1.2]) bx(b, col("#8a5a32"), -0.7, 0.42, z - 0.14, 0.7, 0.5, z + 0.14);
  b.build(g);
};
