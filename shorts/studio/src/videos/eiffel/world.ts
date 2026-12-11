import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, Kit } from "./build";
import { ctex, cloudHD, grassHD, planksHD, stoneHD, cobbleHD, facadeHD, water, roofHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, PARIS, HOTEL, ROOM, STATION, SEA, ALCA, TOWER, TH, TW, camAt, ShotDef, smooth, clamp01, lerp,
  T_NEVER, T_DOWN, T_STANDING, T_AMERICA } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

const col = (c: string) => lam("c" + c, () => ({ color: c }));
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), m);
const glowM = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
const discTex = () => ctex("sunDisc2", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const starTex = () => ctex("starDot", 64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
const signTexC = (key: string, text: string, bg: string, fg: string, w = 1024, h = 256, font = "serif", sub = "") => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; let px = Math.floor(h * (sub ? 0.46 : 0.55)); g.font = `bold ${px}px ${font}`;
  const tw = g.measureText(text).width; if (tw > w * 0.86) { px = Math.floor((px * w * 0.86) / tw); g.font = `bold ${px}px ${font}`; }
  g.fillText(text, w / 2, sub ? h * 0.4 : h / 2 + 4);
  if (sub) { g.font = `bold ${Math.floor(h * 0.2)}px ${font}`; g.fillText(sub, w / 2, h * 0.76); }
});
const plane = (parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m;
};
const glow = (parent: THREE.Object3D, x: number, y: number, z: number, r = 0.12, c: [number, number, number] = [7, 4.4, 1.8]) => {
  const l = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), glowM(...c)); l.position.set(x, y, z); l.layers.set(NOINK); parent.add(l); return l;
};
const line = (b: Batch, m: THREE.Material, a: THREE.Vector3, c: THREE.Vector3, r = 0.03, sides = 5) => {
  const d = c.clone().sub(a), L = d.length(); if (L < 1e-4) return;
  const geo = new THREE.CylinderGeometry(r, r, L, sides);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); b.add(geo, m);
};
const tree = (b: Batch, x: number, z: number, s: number, c = "#4f9a46") => {
  b.add(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.2 * s, 6).translate(x, 1.1 * s, z), col("#5a3e2a"));
  b.add(new THREE.IcosahedronGeometry(1.5 * s, 1).scale(1, 0.9, 1).translate(x, 3.0 * s, z), col(c));
  b.add(new THREE.IcosahedronGeometry(1.0 * s, 1).translate(x + 0.7 * s, 3.6 * s, z + 0.3 * s), col(c));
};
const damask = (key: string, base: string, ink: string) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  g.fillStyle = ink;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const cx = x * 128 + (y % 2) * 64 + 32, cy = y * 128 + 64;
    g.beginPath(); g.ellipse(cx, cy, 14, 26, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx, cy, 26, 10, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 300; i++) { g.fillStyle = r() > 0.5 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.04)"; g.fillRect(r() * 512, r() * 512, 6, 6); }
});
const wallM = (key: string, base: string, ink: string, rx = 4, ry = 2) => lam(key, () => { const t = damask(key + "T", base, ink); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return { map: t }; });
const tiled = (key: string, tex: () => THREE.Texture, rx: number, ry: number) => lam(key, () => { const t = tex().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return { map: t }; });

// ---------------- painted textures ----------------
/** the tricolour */
const flagT = () => ctex("tricolore", 192, 128, (g) => { g.fillStyle = "#2a4a9a"; g.fillRect(0, 0, 64, 128); g.fillStyle = "#f4f2ec"; g.fillRect(64, 0, 64, 128); g.fillStyle = "#d8323a"; g.fillRect(128, 0, 64, 128); });
/** the view from the salon windows: the Place de la Concorde at dusk, the obelisk and a fountain */
const concordeT = () => ctex("concorde", 512, 768, (g) => {
  const sk = g.createLinearGradient(0, 0, 0, 768); sk.addColorStop(0, "#2a3a6a"); sk.addColorStop(0.6, "#6a6a9a"); sk.addColorStop(1, "#c88a6a");
  g.fillStyle = sk; g.fillRect(0, 0, 512, 768);
  g.fillStyle = "#3a3048"; g.fillRect(0, 560, 512, 208);
  g.fillStyle = "#2a2238"; for (let i = 0; i < 6; i++) { const x = i * 92 - 10, hh = 70 + (i * 29) % 40; g.fillRect(x, 560 - hh, 88, hh); }
  g.fillStyle = "#f0c870"; for (let i = 0; i < 16; i++) g.fillRect(((i * 61) % 500) + 4, 500 + ((i * 37) % 50), 8, 10);
  g.fillStyle = "#d8b88a"; g.beginPath(); g.moveTo(244, 560); g.lineTo(252, 250); g.lineTo(260, 238); g.lineTo(268, 250); g.lineTo(276, 560); g.fill();
  g.fillStyle = "#5a5a7a"; g.beginPath(); g.ellipse(120, 600, 70, 16, 0, 0, 7); g.fill(); g.fillRect(112, 560, 16, 40);
  g.fillStyle = "#f8e8a0"; for (const x of [40, 200, 330, 470]) { g.beginPath(); g.arc(x, 520, 6, 0, 7); g.fill(); }
});
/** Lustig's window: the roofs of Paris at night and the tower's silhouette with its beacon */
const roofsT = () => ctex("roofsTower", 512, 384, (g) => {
  g.fillStyle = "#1a2244"; g.fillRect(0, 0, 512, 384);
  g.fillStyle = "#0e1226"; g.beginPath(); g.moveTo(300, 384); g.quadraticCurveTo(352, 250, 360, 60); g.lineTo(366, 40); g.lineTo(372, 60); g.quadraticCurveTo(380, 250, 432, 384); g.fill();
  g.fillStyle = "#1a2244"; g.beginPath(); g.ellipse(366, 384, 34, 60, 0, Math.PI, 0); g.fill();
  g.fillStyle = "#f8e0a0"; g.beginPath(); g.arc(366, 40, 5, 0, 7); g.fill();
  g.fillStyle = "#0b0e1e"; for (let i = 0; i < 9; i++) { const x = i * 60 - 10, hh = 70 + (i * 37) % 60; g.fillRect(x, 384 - hh, 58, hh); g.fillRect(x + 12, 384 - hh - 24, 10, 24); }
  g.fillStyle = "#f0c860"; for (let i = 0; i < 14; i++) g.fillRect(((i * 97) % 500) + 6, 320 + ((i * 53) % 50), 10, 12);
});
/** the coach side: blue panels, gold lining, lit windows and the destination board */
const coachT = () => ctex("coachSide", 1024, 192, (g) => {
  g.fillStyle = "#1e2a5a"; g.fillRect(0, 0, 1024, 192); g.strokeStyle = "#d8b048"; g.lineWidth = 5; g.strokeRect(8, 8, 1008, 176);
  for (let i = 0; i < 9; i++) { const x = 30 + i * 108; if (i === 4) continue; g.fillStyle = "#f8d890"; g.fillRect(x, 30, 72, 70); g.strokeStyle = "#d8b048"; g.lineWidth = 4; g.strokeRect(x, 30, 72, 70); }
  g.fillStyle = "#f2ead8"; g.fillRect(452, 26, 120, 82); g.strokeStyle = "#241726"; g.lineWidth = 4; g.strokeRect(452, 26, 120, 82);
  g.fillStyle = "#241726"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 26px serif"; g.fillText("PARIS", 512, 50); g.font = "bold 18px serif"; g.fillText("—", 512, 68); g.font = "bold 26px serif"; g.fillText("WIEN", 512, 88);
  g.fillStyle = "#d8b048"; g.fillRect(20, 128, 984, 6); g.font = "bold 26px serif"; g.fillText("WAGONS-LITS", 512, 156);
});
/** New York ahead at sunset: towers, lit windows, the statue on her island */
const skylineT = () => ctex("skyline", 2048, 320, (g, r) => {
  g.clearRect(0, 0, 2048, 320);
  g.fillStyle = "#6a4a6a"; for (let i = 0; i < 70; i++) { const x = 300 + i * 22 + r() * 10, w = 16 + r() * 22, hh = 60 + r() * 150 * (1 - Math.abs(i - 35) / 50); g.fillRect(x, 320 - hh, w, hh); if (r() > 0.75) g.fillRect(x + w / 2 - 2, 320 - hh - 24, 4, 24); }
  g.fillStyle = "#ffd890"; for (let i = 0; i < 400; i++) g.fillRect(320 + r() * 1500, 180 + r() * 136, 3, 4);
  g.fillStyle = "#4a6a6a"; g.fillRect(140, 250, 60, 70); g.beginPath(); g.moveTo(150, 250); g.lineTo(158, 150); g.lineTo(182, 150); g.lineTo(190, 250); g.fill();
  g.beginPath(); g.arc(170, 140, 11, 0, 7); g.fill(); g.fillRect(176, 86, 6, 50); g.beginPath(); g.arc(179, 84, 8, 0, 7); g.fill();
});
/** the city across the bay at night */
const bayCityT = () => ctex("bayCity", 2048, 200, (g, r) => {
  g.clearRect(0, 0, 2048, 200);
  g.fillStyle = "#141a34"; for (let i = 0; i < 80; i++) { const x = i * 26 + r() * 8, w = 14 + r() * 18, hh = 30 + r() * 110; g.fillRect(x, 200 - hh, w, hh); }
  g.fillStyle = "#ffcf7a"; for (let i = 0; i < 600; i++) g.fillRect(r() * 2048, 90 + r() * 108, 3, 3);
});
/** a wall clock face */
const clockT = () => ctex("clockFace", 256, 256, (g) => {
  g.fillStyle = "#f4ecd8"; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.strokeStyle = "#241726"; g.lineWidth = 10; g.stroke();
  g.fillStyle = "#241726"; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillRect(128 + 96 * Math.sin(a) - 5, 128 - 96 * Math.cos(a) - 5, 10, 10); }
  g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 52); g.stroke(); g.lineWidth = 11; g.beginPath(); g.moveTo(128, 128); g.lineTo(178, 150); g.stroke();
});
const awningT = () => ctex("awning", 512, 256, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f4ecd8" : "#c8323a"; g.fillRect(i * 64, 0, 64, 256); } });

// ---------------- props that move ----------------
/** car: a 1920s Paris taxi (facing +z); suitcase / suitcaseOpen: Lustig's case (shut, or open with stacks of francs);
 *  loco / coach: the Vienna train, built along z (place with yaw PI/2 to run along +x), wheels on y 0 */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), dark = col("#1e1e22"), brass = col("#d8b040");
  const lights: THREE.Mesh[] = [];
  const wheel = (x: number, y: number, z: number, r: number, w: number, hub = "#c8323a") => {
    b.add(new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(x, y, z), dark);
    b.add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 14).rotateZ(Math.PI / 2).translate(x, y, z), col(hub));
  };
  if (kind === "car") {
    const body = col(paint);
    bx(b, body, -0.8, 0.45, -1.7, 0.8, 1.15, 1.2); bx(b, dark, -0.78, 1.15, -1.6, 0.78, 1.95, 0.3); bx(b, col("#c8d8e8"), -0.7, 1.25, 0.28, 0.7, 1.85, 0.32);
    bx(b, dark, -0.82, 1.95, -1.65, 0.82, 2.02, 0.35); bx(b, body, -0.55, 0.5, 1.2, 0.55, 1.05, 2.0); bx(b, col("#b8b8b8"), -0.5, 0.55, 1.98, 0.5, 1.0, 2.04);
    bx(b, dark, -0.95, 0.4, -1.5, -0.8, 0.46, 1.6); bx(b, dark, 0.8, 0.4, -1.5, 0.95, 0.46, 1.6);
    for (const [x, z] of [[-0.85, -1.2], [0.85, -1.2], [-0.85, 1.5], [0.85, 1.5]] as const) wheel(x, 0.42, z, 0.42, 0.18, "#d8c8a0");
    for (const x of [-0.4, 0.4]) { b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 12).rotateX(Math.PI / 2).translate(x, 1.1, 2.06), brass); }
  } else if (kind === "suitcase" || kind === "suitcaseOpen") {
    const lea = col("#7a4a2a"), strap = col("#4a2a18");
    bx(b, lea, -0.32, 0, -0.2, 0.32, 0.12, 0.2); bx(b, strap, -0.2, -0.005, -0.205, -0.16, 0.125, 0.205); bx(b, strap, 0.16, -0.005, -0.205, 0.2, 0.125, 0.205);
    if (kind === "suitcaseOpen") {
      bx(b, col("#e8dcc0"), -0.3, 0.12, -0.18, 0.3, 0.125, 0.18);
      bx(b, lea, -0.32, 0.12, 0.2, 0.32, 0.56, 0.32);
      for (let i = 0; i < 6; i++) { const x = -0.22 + (i % 3) * 0.22, z = -0.08 + Math.floor(i / 3) * 0.16; bx(b, col(i % 2 ? "#7a9a6a" : "#6a7aa8"), x - 0.09, 0.125, z - 0.06, x + 0.09, 0.2 + 0.02 * (i % 2), z + 0.06); bx(b, col("#f4ecd8"), x - 0.02, 0.125, z - 0.065, x + 0.02, 0.205 + 0.02 * (i % 2), z + 0.065); }
    } else { bx(b, lea, -0.32, 0.12, -0.2, 0.32, 0.24, 0.2); bx(b, strap, -0.2, 0.115, -0.205, -0.16, 0.245, 0.205); bx(b, strap, 0.16, 0.115, -0.205, 0.2, 0.245, 0.205); }
    bx(b, brass, -0.08, 0.1, -0.215, 0.08, 0.16, -0.2);
  } else if (kind === "loco") {
    const green = col(paint), red = col("#a8302a");
    bx(b, dark, -1.3, 0.75, -6.8, 1.3, 1.05, 6.4); bx(b, red, -1.45, 0.75, 6.2, 1.45, 1.25, 6.5);
    b.add(new THREE.CylinderGeometry(1.15, 1.15, 9.2, 24).rotateX(Math.PI / 2).translate(0, 2.25, 1.6), green);
    b.add(new THREE.CylinderGeometry(1.2, 1.2, 1.4, 24).rotateX(Math.PI / 2).translate(0, 2.25, 5.5), dark);
    b.add(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 24).rotateX(Math.PI / 2).translate(0, 2.25, 6.22), col("#3a3a3e"));
    for (const z of [-1.0, 1.8, 4.4]) b.add(new THREE.CylinderGeometry(1.18, 1.18, 0.12, 24).rotateX(Math.PI / 2).translate(0, 2.25, z), brass);
    b.add(new THREE.CylinderGeometry(0.32, 0.38, 1.4, 14).translate(0, 3.9, 5.2), dark); b.add(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 14).translate(0, 4.6, 5.2), dark);
    b.add(new THREE.SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 3.35, 2.0), brass);
    bx(b, green, -1.4, 1.0, -4.6, 1.4, 4.0, -2.8); bx(b, dark, -1.5, 4.0, -4.8, 1.5, 4.2, -2.6); bx(b, col("#f8d890"), -1.42, 2.6, -4.2, 1.42, 3.4, -3.3);
    bx(b, green, -1.35, 1.0, -9.6, 1.35, 3.0, -5.0); bx(b, dark, -1.4, 3.0, -9.6, 1.4, 3.1, -5.0);
    for (const sd of [-1, 1]) { for (const z of [-1.6, 0.9, 3.4]) wheel(sd * 1.25, 1.0, z, 1.0, 0.16); for (const z of [5.3]) wheel(sd * 1.2, 0.5, z, 0.5, 0.14); for (const z of [-8.6, -6.2]) wheel(sd * 1.2, 0.5, z, 0.5, 0.14, "#3a3a3e");
      line(b, col("#c8c8cc"), V(sd * 1.38, 1.0, -1.6), V(sd * 1.38, 1.0, 3.4), 0.06); }
    lights.push(glow(g, 0, 2.25, 6.3, 0.22, [9, 7.5, 4]));
  } else if (kind === "coach") {
    const blue = col(paint), side = lam("coachSideM", () => ({ map: coachT() }));
    bx(b, dark, -1.2, 0.6, -9.2, 1.2, 0.95, 9.2);
    bx(b, blue, -1.42, 0.95, -9.0, 1.42, 3.5, 9.0);
    b.add(quad(V(1.43, 0.95, 9.0), V(1.43, 0.95, -9.0), V(1.43, 3.5, -9.0), V(1.43, 3.5, 9.0)), side);
    b.add(quad(V(-1.43, 0.95, -9.0), V(-1.43, 0.95, 9.0), V(-1.43, 3.5, 9.0), V(-1.43, 3.5, -9.0)), side);
    b.add(new THREE.CylinderGeometry(1.5, 1.5, 18.2, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.32, 1).translate(0, 3.5, 0), col("#3a3a44"));
    for (const z of [-6.8, 6.8]) for (const sd of [-1, 1]) { wheel(sd * 1.1, 0.5, z - 0.8, 0.5, 0.14, "#3a3a3e"); wheel(sd * 1.1, 0.5, z + 0.8, 0.5, 0.14, "#3a3a3e"); }
    for (const z of [-9.25, 9.25]) bx(b, dark, -1.0, 1.0, z - 0.1, 1.0, 3.3, z + 0.1);
  } else if (kind === "cafeTable") {
    // a round bistro table (marble top, iron stem) with two cane chairs either side along x
    const iron = col("#2a2a30"), cane = col("#c89a5a");
    b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 22).translate(0, 0.74, 0), col("#ece8e0"));
    b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 8).translate(0, 0.37, 0), iron);
    b.add(new THREE.CylinderGeometry(0.2, 0.24, 0.03, 16).translate(0, 0.015, 0), iron);
    b.add(new THREE.CylinderGeometry(0.035, 0.03, 0.1, 10).translate(0.12, 0.81, 0.05), col("#f4f2ec"));
    // one cane chair behind the table (the sitter's card stands in front of it), its back away from the camera
    { const z = -0.72; bx(b, cane, -0.2, 0.44, z - 0.2, 0.2, 0.48, z + 0.2); bx(b, cane, -0.2, 0.48, z - 0.21, 0.2, 0.95, z - 0.17);
      for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]] as const) bx(b, iron, dx - 0.015, 0, z + dz - 0.015, dx + 0.015, 0.44, z + dz + 0.015); }
  } else if (kind === "sign") {
    // the SOLD board on a post (faces -z)
    bx(b, col("#4a3020"), -0.05, 0, -0.05, 0.05, 1.5, 0.05);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), lam("soldM", () => ({ map: signTexC("soldT", "SOLD", "#f4ecd8", "#c8202a", 512, 256, "sans-serif"), side: THREE.DoubleSide })));
    m.position.set(0, 1.35, -0.07); m.rotation.y = Math.PI; g.add(m);
    bx(b, col("#d8ccb0"), -0.52, 1.08, -0.06, 0.52, 1.1, -0.04);
  }
  b.build(g);
  return { g, lights };
};

// ---------------- the tower ----------------
/** outer half-width of the tower at height y (the curved profile), and of a leg's inner face below the second floor */
export const towerW = (y: number) => 1.6 + (TW - 1.6) * Math.pow(Math.max(0, 1 - y / 96), 2.2);
const legW = (y: number) => lerp(7, 7.9, y / 40);
const buildTower = (b: Batch, m: THREE.Material, deck: THREE.Material, stone: THREE.Material, sparks: number[]) => {
  const R = 0.34, r = 0.16;
  const P = (x: number, y: number, z: number) => V(x, y, z);
  const spark = (v: THREE.Vector3) => sparks.push(v.x, v.y, v.z);
  // four legs up to the second floor
  const NL = 8, y2 = 40;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = (y: number, o1: boolean, o2: boolean) => { const wo = towerW(y), wi = wo - legW(y); return P(sx * (o1 ? wo : wi), y, sz * (o2 ? wo : wi)); };
    for (let k = 0; k < NL; k++) {
      const ya = (y2 * k) / NL, yb = (y2 * (k + 1)) / NL;
      for (const [o1, o2] of [[true, true], [false, true], [true, false], [false, false]] as const) line(b, m, c(ya, o1, o2), c(yb, o1, o2), R);
      // X braces on the leg's four faces
      for (const [a1, a2, b1, b2] of [[true, true, true, false], [false, true, false, false], [true, true, false, true], [true, false, false, false]] as const) {
        line(b, m, c(ya, a1, a2), c(yb, b1, b2), r); line(b, m, c(ya, b1, b2), c(yb, a1, a2), r);
      }
      // ties
      for (const [a1, a2, b1, b2] of [[true, true, false, true], [false, true, false, false], [false, false, true, false], [true, false, true, true]] as const) line(b, m, c(yb, a1, a2), c(yb, b1, b2), r);
      if (k % 2 === 0) { spark(c(yb, true, true)); spark(c(yb, false, true)); spark(c(yb, true, false)); }
    }
    // the stone pier at the foot
    const cx = sx * (TW - 3.5), cz = sz * (TW - 3.5);
    bx(b, stone, cx - 4.4, 0, cz - 4.4, cx + 4.4, 1.3, cz + 4.4);
  }
  // the arches between the legs, under the first floor, on all four sides
  for (let side = 0; side < 4; side++) {
    const A = towerW(6) - legW(6) + 0.4;
    for (const [y0, amp] of [[5.5, 12.5], [4.5, 13.6]] as const) {
      let prev: THREE.Vector3 | null = null;
      for (let i = 0; i <= 24; i++) {
        const th = (i / 24) * Math.PI, u = -A * Math.cos(th), y = y0 + amp * Math.sin(th), d = -towerW(y) + 0.2;
        const v = side === 0 ? P(u, y, d) : side === 1 ? P(-d, y, u) : side === 2 ? P(-u, y, -d) : P(d, y, -u);
        if (prev) line(b, m, prev, v, 0.3);
        if (i % 4 === 2 && amp > 13) spark(v);
        prev = v;
      }
    }
  }
  // the first floor: a square ring with a frieze and a railing; the second floor; the upper shaft; the top
  { const y = 19.6, wo = towerW(20) + 1.3, wi = 7.2;
    bx(b, deck, -wo, y, -wo, wo, y + 1.5, -wi); bx(b, deck, -wo, y, wi, wo, y + 1.5, wo); bx(b, deck, -wo, y, -wi, -wi, y + 1.5, wi); bx(b, deck, wi, y, -wi, wo, y + 1.5, wi);
    for (let i = -6; i <= 6; i++) for (const s of [-1, 1]) { const x = (i / 6) * wo; line(b, m, P(x, y + 1.5, s * wo), P(x, y + 2.6, s * wo), 0.09); line(b, m, P(s * wo, y + 1.5, x), P(s * wo, y + 2.6, x), 0.09); spark(P(x, y + 1.6, s * wo)); }
    for (const s of [-1, 1]) { bx(b, m, -wo, y + 2.5, s * wo - 0.08, wo, y + 2.65, s * wo + 0.08); bx(b, m, s * wo - 0.08, y + 2.5, -wo, s * wo + 0.08, y + 2.65, wo); } }
  { const y = 39.5, w = towerW(40) + 0.9; bx(b, deck, -w, y, -w, w, y + 1.2, w);
    for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) { const x = (i / 4) * w; line(b, m, P(x, y + 1.2, s * w), P(x, y + 2.1, s * w), 0.07); line(b, m, P(s * w, y + 1.2, x), P(s * w, y + 2.1, x), 0.07); spark(P(x, y + 1.3, s * w)); } }
  const NS = 10, yt = 86;
  for (let k = 0; k < NS; k++) {
    const ya = y2 + ((yt - y2) * k) / NS, yb = y2 + ((yt - y2) * (k + 1)) / NS, wa = towerW(ya), wb = towerW(yb);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) line(b, m, P(sx * wa, ya, sz * wa), P(sx * wb, yb, sz * wb), R * 0.8);
    for (const [ax, az, cx, cz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) {
      line(b, m, P(ax * wa, ya, az * wa), P(cx * wb, yb, cz * wb), r * 0.9); line(b, m, P(cx * wa, ya, cz * wa), P(ax * wb, yb, az * wb), r * 0.9); line(b, m, P(ax * wb, yb, az * wb), P(cx * wb, yb, cz * wb), r * 0.9);
      spark(P(ax * wb, yb, az * wb)); spark(P((ax + cx) * 0.5 * wb, (ya + yb) / 2, (az + cz) * 0.5 * wb));
    }
  }
  bx(b, deck, -2.7, yt, -2.7, 2.7, yt + 3.2, 2.7); bx(b, m, -3.0, yt + 3.2, -3.0, 3.0, yt + 3.5, 3.0);
  b.add(new THREE.CylinderGeometry(1.1, 1.4, 3.0, 12).translate(0, yt + 5.0, 0), m);
  b.add(new THREE.SphereGeometry(1.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, yt + 6.5, 0), m);
  b.add(new THREE.CylinderGeometry(0.12, 0.3, 7.5, 8).translate(0, yt + 11, 0), m);
  for (const v of [[0, yt + 3.4, 0], [2.7, yt + 1, 2.7], [-2.7, yt + 1, 2.7], [2.7, yt + 1, -2.7], [-2.7, yt + 1, -2.7]]) sparks.push(v[0], v[1], v[2]);
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private disc: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<LName, THREE.Texture[]>;
  private clouds: { m: THREE.Mesh; ox: number; oz: number }[] = [];
  private paris = new THREE.Group(); private hotel = new THREE.Group(); private room = new THREE.Group(); private station = new THREE.Group(); private sea = new THREE.Group(); private alca = new THREE.Group();
  private tower = new THREE.Group(); private towerM!: THREE.MeshLambertMaterial; private expo = new THREE.Group(); private sparkle: THREE.Points[] = []; private beacon!: THREE.Mesh;
  private liner = new THREE.Group(); private beam!: THREE.Mesh; private rollers: THREE.Mesh[] = [];
  private moon!: THREE.Mesh; private nightGlows: THREE.Mesh[] = []; private dayWin: THREE.MeshBasicMaterial[] = [];
  private stars: THREE.Points;
  private cars = new Map<string, { g: THREE.Group; lights: THREE.Mesh[] }[]>();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit, shadowSize = 4096) {
    const R = this.root;
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.disc.frustumCulled = false; this.disc.layers.set(NOINK); R.add(this.disc);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    R.add(this.hemi, this.sun, this.sun.target);
    const pal = (k: LName) => LOOK[k].cloud;
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, pal("day"))), golden: [0, 1, 2, 3].map((k) => cloudHD(k, pal("golden"))), night: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))), lamp: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))) };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.position.y = 110 + (i % 4) * 34; m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push({ m, ox: Math.cos(a) * d, oz: Math.sin(a) * d }); R.add(m);
    }

    // ---- PARIS: the Champ de Mars, the tower, the street and its fronts, the scrapyard ----
    const Pg = this.paris, pb = new Batch();
    { const grass = tiled("parGrass", grassHD, 40, 40), cob = tiled("parCob", cobbleHD, 40, 3), sand = col("#e0cfa0"), stoneM = lam("parStone", () => ({ map: stoneHD("parStoneT") }));
      bx(pb, grass, -260, -0.2, 8, 260, 0, 300); bx(pb, cob, -260, -0.2, -60, 260, 0, 8);
      bx(pb, sand, -9, 0, 8.5, 9, 0.05, 50); bx(pb, sand, -46, 0, 50, 46, 0.05, 112);
      bx(pb, col("#d8ccb0"), -260, 0, -10, 260, 0.14, -4.6); bx(pb, col("#b8ac94"), -260, 0, -4.7, 260, 0.16, -4.5);
      // chestnut rows along the avenue and the street, lamps, a Morris column, benches
      for (let z = 12; z <= 46; z += 6) for (const x of [-13, 13, -19, 19]) tree(pb, x, z, 1.5, z % 12 ? "#4f9a46" : "#5aa04a");
      for (let x = -100; x <= 100; x += 14) if (Math.abs(x) > 8) tree(pb, x, 7.2, 1.3);
      for (let x = -95; x <= 95; x += 10) { bx(pb, col("#1e2226"), x - 0.06, 0.14, -5.0, x + 0.06, 3.8, -4.88); bx(pb, col("#1e2226"), x - 0.2, 3.8, -5.14, x + 0.2, 3.86, -4.74); }
      pb.add(new THREE.CylinderGeometry(0.6, 0.66, 3.0, 20).translate(4, 1.6, -7.2), col("#2e5a3a")); pb.add(new THREE.SphereGeometry(0.66, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(4, 3.1, -7.2), col("#2e5a3a"));
      for (const x of [-30, 30]) for (const z of [20, 36]) { bx(pb, col("#3a5a3a"), x - 1.1, 0.45, z - 0.25, x + 1.1, 0.55, z + 0.25); bx(pb, col("#3a5a3a"), x - 1.1, 0.55, z + 0.2, x + 1.1, 1.0, z + 0.27); }
      // the low iron fence round the tower's feet (the SOLD sign hangs on it)
      for (let x = -30; x <= 30; x += 0.5) pb.add(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 5).translate(x, 0.6, 53.6), col("#1e2226"));
      bx(pb, col("#1e2226"), -30, 0.95, 53.56, 30, 1.0, 53.64); bx(pb, col("#1e2226"), -30, 0.3, 53.56, 30, 0.34, 53.64);
      // the fronts across the street (z -10), the cafe, the police station, the grand hotel
      for (let k = 0; k < 16; k++) { const x0 = -120 + k * 15, x1 = x0 + 14.8, hgt = 17 + (k % 3) * 2;
        if (x1 > -66 && x0 < -28) continue;
        bx(pb, col("#d8c8a8"), x0, 0, -26, x1, hgt, -10.05);
        pb.add(quad(V(x0, 0, -10), V(x1, 0, -10), V(x1, hgt, -10), V(x0, hgt, -10)), lam("pFa" + (k % 3), () => ({ map: facadeHD("pFa" + (k % 3), 14.8, 17 + (k % 3) * 2, { wall: ["#e8dcc0", "#d8c4a0", "#e4d0b4"][k % 3], shutter: "#4a5a6a", door: true }) })));
        pb.add(new THREE.CylinderGeometry(6, 6, x1 - x0, 4, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 4).scale(1, 0.5, 1).translate((x0 + x1) / 2, hgt + 1.8, -16), lam("slate", () => ({ map: roofHD("#5a6478", true) })));
        bx(pb, col("#8a6a5a"), x0 + 3, hgt + 1, -14, x0 + 4, hgt + 4.5, -13); }
      // the cafe: an awning over the terrace, its sign on the valance
      pb.add(new THREE.PlaneGeometry(12, 3.4).rotateX(-Math.PI / 2 + 0.45).translate(-8, 3.4, -8.4), lam("awnM", () => ({ map: awningT(), side: THREE.DoubleSide })));
      // the police station: a blue lantern over the door
      bx(pb, col("#2a2a34"), 15.0, 0.14, -10.06, 17.0, 3.0, -10.0); bx(pb, col("#c8b896"), 14.6, 3.0, -10.2, 17.4, 3.3, -9.9);
      // the grand hotel: taller, a colonnade, flags, a canopy and a red carpet at its door (x -47)
      bx(pb, col("#e8dcc0"), -66, 0, -34, -28, 24, -12.05);
      pb.add(quad(V(-66, 0, -12), V(-28, 0, -12), V(-28, 24, -12), V(-66, 24, -12)), lam("hotF", () => ({ map: facadeHD("hotF", 38, 24, { wall: "#ece2c8", shutter: "#5a6a7a" }) })));
      bx(pb, col("#d8ccb0"), -66, 0, -12.6, -28, 1.2, -9.4); bx(pb, col("#d8ccb0"), -66, 12.4, -12.6, -28, 13.6, -9.0);
      for (let i = 0; i < 12; i++) { const x = -64.5 + i * 3.2; if (Math.abs(x + 47) < 2) continue; pb.add(new THREE.CylinderGeometry(0.42, 0.48, 11.2, 14).translate(x, 6.8, -9.9), col("#f2ead6")); }
      bx(pb, col("#2a1a18"), -48.6, 1.2, -12.06, -45.4, 5.2, -12.0); bx(pb, col("#a8302a"), -48.4, 0.14, -12, -45.6, 0.2, -4.6);
      bx(pb, col("#a8302a"), -49.2, 4.0, -12, -44.8, 4.2, -7.2); for (const x of [-49.0, -45.0]) bx(pb, col("#c8a040"), x - 0.06, 0.2, -7.4, x + 0.06, 4.0, -7.28);
      for (const x of [-60, -52, -42, -34]) { line(pb, col("#c8c8c8"), V(x, 13.6, -9.4), V(x, 20, -7.0), 0.06); }
      // the scrapyard (east): dirt, a board fence, heaps of iron, wheels and gears, the shed
      bx(pb, col("#9a8466"), 58, 0, 12, 86, 0.05, 36);
      for (let x = 58; x <= 86; x += 1.2) bx(pb, col("#7a5a3a"), x, 0, 35.8, x + 1.1, 2.2 + 0.2 * ((x * 7) % 3), 36.0);
      for (let z = 12; z <= 36; z += 1.2) bx(pb, col("#7a5a3a"), 85.8, 0, z, 86.0, 2.2, z + 1.1);
      const heap = (x: number, z: number, r: number, c: string) => pb.add(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.55, 1).translate(x, 0, z), col(c));
      heap(66, 27, 3.2, "#5a5450"); heap(72, 30, 2.6, "#6a4a3a"); heap(62, 19, 2.2, "#4a4a52"); heap(78, 22, 2.4, "#5a4a40"); heap(80, 31, 3.0, "#4e4a48");
      for (const [x, z, a] of [[64, 24, 0.4], [74, 26, 1.2], [69, 17, 2.0]] as const) pb.add(new THREE.TorusGeometry(0.9, 0.16, 8, 20).rotateX(Math.PI / 2 - 0.5).rotateY(a).translate(x, 0.5, z), col("#3a3a40"));
      for (let i = 0; i < 9; i++) line(pb, col(i % 2 ? "#6a4030" : "#4a4a52"), V(60 + i * 0.9, 0.2 + 0.1 * (i % 3), 31), V(63 + i * 1.1, 0.4 + 0.15 * (i % 2), 33.5), 0.12);
      bx(pb, col("#8a6a4a"), 76, 0, 13, 84, 3.2, 18); bx(pb, col("#5a4030"), 75.6, 3.2, 12.6, 84.4, 3.4, 18.4); bx(pb, col("#2a1a10"), 78, 0, 17.98, 79.2, 2.2, 18.05); bx(pb, col("#f8d890"), 81, 1.2, 17.98, 82.6, 2.2, 18.05); }
    pb.build(Pg);
    { // signs on real objects: the cafe valance, the police plaque, the scrapyard board
      plane(Pg, 4.0, 0.7, lam("cafeS", () => ({ map: signTexC("cafeT", "CAFÉ DU CHAMP DE MARS", "#c8323a", "#f4ecd8", 1024, 180, "serif") })), -8, 2.95, -6.86);
      plane(Pg, 2.4, 0.55, lam("polS", () => ({ map: signTexC("polT", "POLICE", "#1e2a5a", "#f4ecd8", 768, 176, "sans-serif") })), 16, 3.65, -9.86);
      plane(Pg, 4.6, 0.8, lam("yardS", () => ({ map: signTexC("yardT", "A. POISSON  ·  FERRAILLES", "#f4ecd8", "#3a2a1a", 1024, 180, "serif") })), 80, 3.8, 18.45);
      plane(Pg, 5.4, 0.9, lam("hotS", () => ({ map: signTexC("hotT", "GRAND HÔTEL", "#c8a040", "#2a1a18", 1024, 180, "serif") })), -47, 5.9, -9.0);
      const lan = glow(Pg, 17.7, 2.85, -9.7, 0.16, [2.5, 4, 9]); this.nightGlows.push(lan);
      for (let x = -95; x <= 95; x += 10) this.nightGlows.push(glow(Pg, x, 3.95, -4.94, 0.16, [7, 5, 2.4]));
      for (const x of [-60, -52, -42, -34]) { const fl = plane(Pg, 2.2, 1.4, lam("flagM", () => ({ map: flagT(), side: THREE.DoubleSide })), x + 1.1, 19.2, -7.6); fl.rotation.set(0, 0, -0.05); } }
    // the tower: its own group (scaled in the dream shot), one material whose colour ages per shot
    { const tb = new Batch(), sparks: number[] = [];
      this.towerM = lam("towerM", () => ({ color: "#7a5236" })) as THREE.MeshLambertMaterial;
      buildTower(tb, this.towerM, lam("towerDeck", () => ({ color: "#6a4630" })), lam("pierM", () => ({ map: stoneHD("pierT", ["#d8ccb4", "#cfc2a8", "#e0d4bc", "#c4b89c"]) })), sparks);
      tb.build(this.tower);
      for (let k = 0; k < 3; k++) {
        const sub: number[] = []; for (let i = k * 3; i < sparks.length; i += 9) sub.push(sparks[i], sparks[i + 1], sparks[i + 2]);
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(sub, 3));
        const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: starTex(), color: new THREE.Color(4, 3.6, 2.8), size: 6, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
        pts.layers.set(NOINK); pts.frustumCulled = false; this.tower.add(pts); this.sparkle.push(pts);
      }
      this.beacon = glow(this.tower, 0, 97.6, 0, 0.7, [9, 8, 6]);
      this.tower.position.set(TOWER[0] - PARIS[0], 0, TOWER[2] - PARIS[2]); Pg.add(this.tower); }
    // 1889: the fair: flags on lines between the legs, the banner under the first floor, two domed pavilions
    { const eb = new Batch();
      for (const sd of [-1, 1]) { bx(eb, col("#e8dcc0"), sd * 36 - 7, 0, 60, sd * 36 + 7, 9, 96); eb.add(new THREE.SphereGeometry(5.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(sd * 36, 9, 78), col("#4a7a8a")); eb.add(new THREE.CylinderGeometry(0.3, 0.3, 4, 8).translate(sd * 36, 16, 78), col("#c8a040")); }
      eb.build(this.expo);
      const fm = [col("#2a4a9a"), col("#f4f2ec"), col("#d8323a")];
      for (const [x0, z0, x1, z1] of [[-14, 64, 14, 64], [-16, 66, -16, 94], [16, 66, 16, 94]] as const) {
        const fb = new Batch(); line(fb, col("#3a3a3a"), V(x0, 9, z0), V(x1, 9, z1), 0.03);
        for (let i = 0; i < 24; i++) { const u = (i + 0.5) / 24, x = lerp(x0, x1, u), z = lerp(z0, z1, u), y = 9 - 1.2 * Math.sin(u * Math.PI); fb.add(new THREE.ConeGeometry(0.28, 0.7, 3).rotateX(Math.PI).translate(x, y - 0.35, z), fm[i % 3]); }
        fb.build(this.expo, false);
      }
      const ban = plane(this.expo, 22, 2.4, lam("expoBan", () => ({ map: signTexC("expoT", "EXPOSITION UNIVERSELLE  1889", "#f4ecd8", "#a8202a", 2048, 224, "serif"), side: THREE.DoubleSide })), 0, 18.3, 80 - towerW(19) - 1.45, Math.PI);
      ban.name = "banner";
      for (const x of [-10, 10]) { const f = plane(this.expo, 2.0, 1.3, lam("flagM", () => ({ map: flagT(), side: THREE.DoubleSide })), x, 23.8, 80 - towerW(22) - 1.4, Math.PI); f.name = "flag"; }
      Pg.add(this.expo); }
    Pg.position.set(...PARIS); R.add(Pg);

    // ---- HOTEL: the salon: cream and gold walls, tall windows on the Concorde, chandeliers, the long table, the fireplace ----
    const Hg = this.hotel, hb = new Batch();
    { const H = 5.2, wall = wallM("hotWall", "#e8d8b0", "rgba(160,120,40,0.22)", 6, 2), gold = col("#c8a040");
      bx(hb, lam("hotFloor", () => ({ map: planksHD() })), -7, -0.2, -5, 7, 0, 5, 2);
      bx(hb, wall, -7.2, 0, -5, -7, H, 5); bx(hb, wall, 7, 0, -5, 7.2, H, 5); bx(hb, wall, -7, 0, 5, 7, H, 5.2); bx(hb, wall, -7, 0, -5.2, 7, H, -5);
      for (const [x0, z0, x1, z1] of [[-7, 4.86, 7, 5], [-7, -5, -6.86, 5], [6.86, -5, 7, 5], [-7, -5, 7, -4.86]] as const) { bx(hb, col("#6a4a2a"), x0, 0, z0, x1, 0.9, z1); bx(hb, gold, x0, 0.9, z0, x1, 0.96, z1); bx(hb, col("#f4ecd8"), x0, H - 0.5, z0, x1, H, z1); bx(hb, gold, x0, H - 0.56, z0, x1, H - 0.5, z1); }
      bx(hb, col("#f4ecd8"), -7, H, -5, 7, H + 0.2, 5);
      // pilasters
      for (const x of [-6.0, -3.25, -0.4, 2.45, 5.3]) bx(hb, col("#f4ecd8"), x - 0.22, 0.9, 4.76, x + 0.22, H - 0.56, 4.9);
      for (const z of [-3.5, 0.5, 3.6]) bx(hb, col("#f4ecd8"), -6.9, 0.9, z - 0.22, -6.76, H - 0.56, z + 0.22);
      // the rug, lifted clear of the floor
      bx(hb, col("#8a2a2e"), -5.2, 0, -3.4, 5.2, 0.035, 3.4); bx(hb, col("#c8a040"), -5.0, 0, -3.2, 5.0, 0.04, 3.2); bx(hb, col("#7a1e26"), -4.8, 0, -3.0, 4.8, 0.045, 3.0);
      // the long table with its green cloth, chairs on both sides
      bx(hb, col("#2e5a3a"), -3.2, 0.72, -0.8, 3.2, 0.8, 0.8); bx(hb, col("#24482e"), -3.2, 0.5, -0.82, 3.2, 0.72, -0.78); bx(hb, col("#24482e"), -3.2, 0.5, 0.78, 3.2, 0.72, 0.82);
      for (const x of [-3.0, 3.0]) for (const z of [-0.6, 0.6]) bx(hb, col("#4a2a18"), x - 0.06, 0.045, z - 0.06, x + 0.06, 0.72, z + 0.06);
      for (const x of [-2.2, -0.8, 0.6, 2.0]) for (const sd of [-1, 1]) { const z = sd * 1.3; bx(hb, col("#8a2a2e"), x - 0.25, 0.45, z - 0.25, x + 0.25, 0.52, z + 0.25); bx(hb, col("#c8a040"), x - 0.25, 0.52, z + sd * 0.2, x + 0.25, 1.15, z + sd * 0.26); }
      for (const [x, z] of [[-1.2, 0.2], [1.4, -0.3]] as const) { hb.add(new THREE.CylinderGeometry(0.05, 0.07, 0.4, 10).translate(x, 1.0, z), gold); for (const dx of [-0.12, 0, 0.12]) hb.add(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8).translate(x + dx, 1.26, z), col("#f4ecd8")); }
      // the fireplace on the east wall, a mirror and a clock above it, a sofa
      bx(hb, col("#e8e0d0"), 6.5, 0, -2.6, 7.0, 1.3, -0.4); bx(hb, col("#1a1210"), 6.48, 0.1, -2.1, 6.55, 0.95, -0.9); bx(hb, col("#f4ecd8"), 6.3, 1.3, -2.8, 7.0, 1.42, -0.2);
      bx(hb, gold, 6.9, 1.6, -2.4, 6.98, 3.6, -0.6); bx(hb, col("#b8c8d8"), 6.86, 1.7, -2.3, 6.9, 3.5, -0.7);
      bx(hb, gold, 6.45, 1.42, -1.65, 6.75, 1.85, -1.35);
      bx(hb, col("#6a2a3a"), 3.6, 0.0, -4.8, 6.4, 0.5, -4.0); bx(hb, col("#6a2a3a"), 3.6, 0.5, -4.85, 6.4, 1.1, -4.6);
      // palms in the corners, curtains at the windows (z 5) on x -5, -1.8, 1.4, 4.4
      for (const [x, z] of [[-6.3, -4.3], [6.2, 4.3], [-6.3, 4.3]] as const) { hb.add(new THREE.CylinderGeometry(0.3, 0.22, 0.6, 12).translate(x, 0.3, z), col("#c8a040")); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; line(hb, col("#3a7a3a"), V(x, 0.6, z), V(x + 0.8 * Math.cos(a), 1.7 + 0.2 * (k % 2), z + 0.8 * Math.sin(a)), 0.07); } }
      for (const x of [-5.0, -1.8, 1.4, 4.4]) { bx(hb, col("#8a1e2a"), x - 1.3, 0.9, 4.7, x - 0.9, 4.6, 4.82); bx(hb, col("#8a1e2a"), x + 0.9, 0.9, 4.7, x + 1.3, 4.6, 4.82); bx(hb, gold, x - 1.4, 4.6, 4.68, x + 1.4, 4.72, 4.84); }
      // two chandeliers
      for (const x of [-1.8, 1.8]) { line(hb, gold, V(x, H, 0), V(x, 4.2, 0), 0.02); hb.add(new THREE.TorusGeometry(0.55, 0.04, 8, 24).rotateX(Math.PI / 2).translate(x, 4.0, 0), gold); hb.add(new THREE.ConeGeometry(0.4, 0.7, 12).rotateX(Math.PI).translate(x, 3.75, 0), lam("crystal", () => ({ color: "#f4f0e0", transparent: true, opacity: 0.7 }))); } }
    hb.build(Hg);
    { const wm = new THREE.MeshBasicMaterial({ map: concordeT() }); wm.color.setRGB(1.0, 1.0, 1.1); this.dayWin.push(wm);
      for (const x of [-5.0, -1.8, 1.4, 4.4]) { const w = plane(Hg, 1.7, 3.4, wm, x, 2.75, 4.98, Math.PI); w.layers.set(NOINK); }
      for (const x of [-1.8, 1.8]) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; this.nightGlows.push(glow(Hg, x + 0.55 * Math.cos(a), 4.12, 0.55 * Math.sin(a), 0.07, [9, 6.5, 3])); }
      for (const [x, z] of [[-1.2, 0.2], [1.4, -0.3]] as const) for (const dx of [-0.12, 0, 0.12]) this.nightGlows.push(glow(Hg, x + dx, 1.4, z, 0.035, [9, 6, 2.4]));
      this.nightGlows.push(glow(Hg, 6.6, 0.4, -1.5, 0.28, [9, 4.2, 1.2]));
      const cf = plane(Hg, 0.26, 0.26, lam("clockM", () => ({ map: clockT() })), 6.44, 1.68, -1.5, -Math.PI / 2); cf.castShadow = false; }
    Hg.position.set(...HOTEL); R.add(Hg);

    // ---- ROOM: Lustig's room at night: green walls, the desk and lamp, the cheval mirror, the press ----
    const Rg = this.room, rb = new Batch();
    { const wall = wallM("roomWall", "#3a5a4a", "rgba(10,30,20,0.3)", 3, 1.5), H = 3.0;
      bx(rb, lam("roomFloor", () => ({ map: planksHD() })), -3, -0.2, -3, 3, 0, 3, 2);
      bx(rb, wall, -3.2, 0, -3, -3, H, 3); bx(rb, wall, 3, 0, -3, 3.2, H, 3); bx(rb, wall, -3, 0, 3, 3, H, 3.2); bx(rb, wall, -3, 0, -3.2, 3, H, -3);
      bx(rb, col("#e8e0d0"), -3, H, -3, 3, H + 0.2, 3);
      for (const [x0, z0, x1, z1] of [[-3, 2.88, 3, 3], [-3, -3, -2.88, 3], [2.88, -3, 3, 3], [-3, -3, 3, -2.88]] as const) { bx(rb, col("#4a2a18"), x0, 0, z0, x1, 0.25, z1); bx(rb, col("#e8e0d0"), x0, H - 0.2, z0, x1, H, z1); }
      bx(rb, col("#7a2a2e"), -2.2, 0, -1.6, 1.0, 0.035, 0.8);
      // the desk: the lamp, a typewriter, a stack of letterheads, the ink pad
      bx(rb, col("#5a3a22"), -0.85, 0.72, 1.45, 0.85, 0.8, 2.2); bx(rb, col("#4a3020"), -0.82, 0.04, 1.5, -0.4, 0.72, 2.15); bx(rb, col("#4a3020"), 0.4, 0.04, 1.5, 0.82, 0.72, 2.15);
      bx(rb, col("#1e1e22"), -0.62, 0.8, 1.7, -0.18, 0.92, 2.0); bx(rb, col("#1e1e22"), -0.6, 0.92, 1.9, -0.2, 1.02, 2.02); bx(rb, col("#e8e4d8"), -0.5, 0.92, 1.95, -0.3, 1.12, 1.97);
      bx(rb, col("#f4f0e4"), 0.18, 0.8, 1.6, 0.42, 0.86, 1.92); bx(rb, col("#2a2a6a"), -0.05, 0.8, 1.62, 0.1, 0.82, 1.72);
      rb.add(new THREE.CylinderGeometry(0.07, 0.09, 0.04, 12).translate(0.6, 0.82, 1.95), col("#c8a040")); line(rb, col("#c8a040"), V(0.6, 0.84, 1.95), V(0.6, 1.12, 1.95), 0.012);
      rb.add(new THREE.CylinderGeometry(0.08, 0.18, 0.12, 16, 1, true).rotateZ(0.0).translate(0.6, 1.16, 1.92), lam("bankerShade", () => ({ color: "#2a7a4a", side: THREE.DoubleSide })));
      // his chair behind the desk
      bx(rb, col("#4a2a18"), -0.25, 0.44, 2.3, 0.25, 0.5, 2.8); bx(rb, col("#4a2a18"), -0.25, 0.5, 2.76, 0.25, 1.1, 2.82);
      // the window behind him (z 3)
      for (const [x0, x1, y0, y1] of [[-0.8, 0.8, 1.0, 1.08], [-0.8, 0.8, 2.2, 2.28], [-0.84, -0.76, 1.0, 2.28], [0.76, 0.84, 1.0, 2.28], [-0.03, 0.03, 1.0, 2.28]] as const) bx(rb, col("#4a3020"), x0, y0, 2.94, x1, y1, 3.0);
      // the cheval mirror (faces +x) on its stand, a wardrobe
      bx(rb, col("#c8a040"), -1.86, 0.4, -1.2, -1.78, 2.2, -1.12); bx(rb, col("#c8a040"), -1.86, 0.4, -0.08, -1.78, 2.2, 0.0); bx(rb, col("#c8a040"), -1.86, 2.12, -1.2, -1.78, 2.2, 0.0); bx(rb, col("#c8a040"), -1.86, 0.4, -1.2, -1.78, 0.48, 0.0);
      bx(rb, col("#4a3020"), -2.1, 0, -1.25, -1.6, 0.06, -1.1); bx(rb, col("#4a3020"), -2.1, 0, -0.1, -1.6, 0.06, 0.05);
      bx(rb, col("#4a3020"), -2.95, 0, 1.2, -2.2, 2.4, 2.6);
      // the press (south-east corner): an iron frame, the bed, a flywheel
      bx(rb, col("#2a2a30"), 1.7, 0, -2.6, 2.8, 0.8, -1.6); bx(rb, col("#2a2a30"), 1.75, 0.8, -2.55, 1.85, 1.6, -1.65); bx(rb, col("#2a2a30"), 2.65, 0.8, -2.55, 2.75, 1.6, -1.65);
      bx(rb, col("#e8e4d8"), 1.85, 0.8, -2.5, 2.65, 0.83, -1.7);
      rb.add(new THREE.TorusGeometry(0.42, 0.05, 8, 24).rotateY(Math.PI / 2).translate(2.86, 1.1, -2.1), col("#3a3a42"));
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI; line(rb, col("#3a3a42"), V(2.86, 1.1 + 0.42 * Math.cos(a), -2.1 + 0.42 * Math.sin(a)), V(2.86, 1.1 - 0.42 * Math.cos(a), -2.1 - 0.42 * Math.sin(a)), 0.02); }
      line(rb, col("#1e1e22"), V(2.2, H, -2.1), V(2.2, 2.2, -2.1), 0.012); rb.add(new THREE.ConeGeometry(0.3, 0.22, 16, 1, true).translate(2.2, 2.1, -2.1), lam("pressShade", () => ({ color: "#2a6a3a", side: THREE.DoubleSide }))); }
    rb.build(Rg);
    { for (const y of [1.05, 1.35]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.85, 20).rotateZ(Math.PI / 2), col("#4a4a52")); r.position.set(2.25, y, -2.1); r.castShadow = true; Rg.add(r); this.rollers.push(r);
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.02, 0.06), col("#c8c8cc")); r.add(st); st.position.set(0, 0.13, 0); }
      const wm = new THREE.MeshBasicMaterial({ map: roofsT() }); wm.color.setRGB(1.3, 1.3, 1.4);
      const w = plane(Rg, 1.56, 1.16, wm, 0, 1.64, 2.97, Math.PI); w.layers.set(NOINK);
      const gl2 = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.62), lam("mirrorGl", () => ({ color: "#a8c0d8", transparent: true, opacity: 0.22, depthWrite: false })));
      gl2.position.set(-1.82, 1.3, -0.6); gl2.rotation.y = Math.PI / 2; gl2.layers.set(NOINK); Rg.add(gl2);
      this.nightGlows.push(glow(Rg, 0.6, 1.1, 1.92, 0.06, [9, 7, 3.5])); this.nightGlows.push(glow(Rg, 2.2, 2.03, -2.1, 0.07, [8, 7, 3.5])); }
    Rg.position.set(...ROOM); R.add(Rg);

    // ---- STATION: the platform under an iron shed, the tracks, the clock ----
    const Sg = this.station, sb = new Batch();
    { const iron = col("#2e3a40");
      bx(sb, lam("platStone", () => ({ map: stoneHD("platT", ["#cfc6b6", "#c4baa8", "#d8d0c0", "#bcb2a0"]) })), -60, -1.2, -10, 80, 0, 1.3, 3);
      bx(sb, col("#e8c840"), -60, 0, 1.0, 80, 0.035, 1.2);
      bx(sb, col("#5a4a3e"), -60, -1.4, 1.3, 80, -1.1, 14); for (const z of [2.3, 3.7, 7.3, 8.7]) bx(sb, col("#8a8a92"), -60, -1.1, z - 0.05, 80, -0.98, z + 0.05);
      for (let x = -60; x < 80; x += 0.9) for (const z0 of [1.8, 6.8]) bx(sb, col("#4a3426"), x, -1.12, z0, x + 0.3, -1.06, z0 + 2.4);
      bx(sb, col("#b8a890"), -60, -1.4, 14, 80, 0, 18);
      for (let x = -55; x <= 75; x += 10) { for (const z of [-6, 12]) bx(sb, iron, x - 0.2, z < 0 ? 0 : -1.1, z - 0.2, x + 0.2, 9.5, z + 0.2);
        let prev: THREE.Vector3 | null = null; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI, v = V(x, 9.5 + 6.5 * Math.sin(a), 3 - 9 * Math.cos(a)); if (prev) line(sb, iron, prev, v, 0.16); prev = v; } }
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; line(sb, iron, V(-55, 9.5 + 6.5 * Math.sin(a), 3 - 9 * Math.cos(a)), V(75, 9.5 + 6.5 * Math.sin(a), 3 - 9 * Math.cos(a)), 0.1); }
      bx(sb, col("#d8c8a8"), -62, -1.4, -12, -60, 16, 20);
      bx(sb, col("#d8c8a8"), -60, 0, -12, 80, 7, -10); for (let x = -56; x < 78; x += 6) bx(sb, col("#8a6a4a"), x, 0, -10.02, x + 2.4, 3.2, -9.96);
      for (let x = -50; x <= 70; x += 20) { line(sb, iron, V(x, 9.5, -4), V(x, 6.2, -4), 0.03); sb.add(new THREE.SphereGeometry(0.3, 12, 10).translate(x, 6.0, -4), col("#e8e4d0")); }
      sb.add(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 28).rotateZ(Math.PI / 2).translate(-59.8, 9, 3), col("#2e3a40")); }
    sb.build(Sg);
    { const roof = lam("shedGlass", () => ({ color: "#c8d8e0", transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
      for (let i = 0; i < 8; i++) { const a0 = (i / 8) * Math.PI, a1 = ((i + 1) / 8) * Math.PI;
        const m = new THREE.Mesh(quad(V(-55, 9.5 + 6.5 * Math.sin(a0), 3 - 9 * Math.cos(a0)), V(75, 9.5 + 6.5 * Math.sin(a0), 3 - 9 * Math.cos(a0)), V(75, 9.5 + 6.5 * Math.sin(a1), 3 - 9 * Math.cos(a1)), V(-55, 9.5 + 6.5 * Math.sin(a1), 3 - 9 * Math.cos(a1))), roof); m.layers.set(NOINK); m.castShadow = false; Sg.add(m); }
      const cf = plane(Sg, 2.6, 2.6, lam("clockM2", () => ({ map: clockT() })), -59.6, 9, 3, Math.PI / 2); cf.castShadow = false;
      for (let x = -50; x <= 70; x += 20) this.nightGlows.push(glow(Sg, x, 5.9, -4, 0.16, [7, 5.5, 2.6])); }
    Sg.position.set(...STATION); R.add(Sg);

    // ---- SEA: the Atlantic, the liner, New York ahead (+x) ----
    const Eg = this.sea;
    { const wt = water(); const wtc = wt.clone(); wtc.wrapS = wtc.wrapT = THREE.RepeatWrapping; wtc.repeat.set(160, 160); wtc.needsUpdate = true;
      const wm = lam("seaM", () => ({ map: wtc, color: "#6a8ab8" }));
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), wm); sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true; Eg.add(sea);
      const lb = new Batch(), hull = col("#1e1e24"), white = col("#f2eee4");
      bx(lb, hull, -40, 1.6, -6, 40, 10, 6); bx(lb, col("#a8302a"), -40, -0.5, -6.02, 40, 1.6, 6.02);
      lb.add(new THREE.CylinderGeometry(6, 6, 16.4, 3, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 6).scale(0.8, 0.95, 1).translate(44, 4.6, 0), hull);
      bx(lb, col("#c8a878"), -40, 9.98, -6, 40, 10.02, 6);
      bx(lb, white, -28, 10, -5.2, 22, 13, 5.2); bx(lb, white, -20, 13, -4.6, 16, 15.6, 4.6); bx(lb, white, 10, 15.6, -3.2, 16, 17.8, 3.2);
      for (let x = -26; x < 21; x += 2.4) for (const zz of [-5.22, 5.22]) bx(lb, col("#2a2a34"), x, 11.2, zz - 0.02, x + 1.2, 12.0, zz + 0.02);
      for (const x of [-12, 2]) { lb.add(new THREE.CylinderGeometry(1.8, 1.9, 9, 20).scale(1.3, 1, 1).translate(x, 20, 0), col("#d8a048")); lb.add(new THREE.CylinderGeometry(1.82, 1.82, 1.6, 20).scale(1.3, 1, 1).translate(x, 24.4, 0), hull); }
      for (const x of [-34, 32]) line(lb, col("#3a2a1a"), V(x, 10, 0), V(x, 30, 0), 0.25);
      line(lb, col("#3a3a3a"), V(-34, 30, 0), V(32, 30, 0), 0.05);
      for (let x = -38; x <= 38; x += 1.6) line(lb, white, V(x, 10, -5.9), V(x, 10.9, -5.9), 0.03);
      line(lb, white, V(-40, 10.9, -5.9), V(40, 10.9, -5.9), 0.05);
      for (const x of [-24, -16, -8, 8]) { bx(lb, white, x - 2, 13.2, -5.0, x + 2, 14.0, -4.3); }
      lb.build(this.liner); Eg.add(this.liner);
      const sk = new THREE.Mesh(new THREE.PlaneGeometry(1300, 200), new THREE.MeshBasicMaterial({ map: skylineT(), transparent: true, fog: false, color: new THREE.Color(1.1, 1.0, 1.05) }));
      sk.position.set(820, 90, 120); sk.rotation.y = -Math.PI / 2; sk.layers.set(NOINK); Eg.add(sk); }
    Eg.position.set(...SEA); R.add(Eg);

    // ---- ALCA: the island at night: the rock, the cellhouse, the lighthouse and its beam, the city across the bay ----
    const Ag = this.alca, ab = new Batch();
    { const wt = water(); const wtc = wt.clone(); wtc.wrapS = wtc.wrapT = THREE.RepeatWrapping; wtc.repeat.set(140, 140); wtc.needsUpdate = true;
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), lam("bayM", () => ({ map: wtc, color: "#4a5a8a" }))); sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true; Ag.add(sea);
      ab.add(new THREE.IcosahedronGeometry(46, 2).scale(1.4, 0.32, 0.8).translate(0, 0, 0), col("#6a5a4e"));
      ab.add(new THREE.IcosahedronGeometry(30, 2).scale(1.3, 0.4, 0.8).translate(4, 6, 2), col("#7a6a5a"));
      bx(ab, col("#d8d0c0"), -22, 10, -7, 18, 22, 7); bx(ab, col("#b8b0a0"), -23, 22, -7.6, 19, 23, 7.6);
      for (let x = -20; x < 17; x += 2.2) for (const y of [12.5, 17]) bx(ab, col("#2a2e3e"), x, y, -7.04, x + 1.0, y + 2.6, -7.0);
      bx(ab, col("#d8d0c0"), -40, 2, -14, -26, 9, -2); for (let x = -39; x < -27; x += 2) bx(ab, col("#2a2e3e"), x, 4, -14.04, x + 1, 6.5, -14);
      ab.add(new THREE.CylinderGeometry(1.6, 2.0, 26, 16).translate(26, 23, -4), col("#ece6d8")); bx(ab, col("#3a3a40"), 23.8, 35.8, -6.2, 28.2, 36.4, -1.8);
      ab.add(new THREE.CylinderGeometry(1.2, 1.2, 2.4, 12).translate(26, 37.6, -4), lam("lampGlass", () => ({ color: "#f8f0c0", transparent: true, opacity: 0.6 }))); ab.add(new THREE.ConeGeometry(1.5, 1.4, 12).translate(26, 39.5, -4), col("#3a3a40"));
      for (const [x, z] of [[-30, 6], [8, 10]] as const) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) line(ab, col("#3a3a40"), V(x + sx * 1.2, 8, z + sz * 1.2), V(x + sx, 18, z + sz), 0.12); ab.add(new THREE.CylinderGeometry(2.2, 2.2, 3.2, 16).translate(x, 19.5, z), col("#c8c0b0")); } }
    ab.build(Ag);
    { this.nightGlows.push(glow(Ag, 26, 37.6, -4, 0.9, [9, 8.5, 5]));
      const bm = new THREE.Mesh(new THREE.ConeGeometry(9, 140, 24, 1, true).rotateZ(Math.PI / 2).translate(70, 0, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.58, 0.45), transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
      const piv = new THREE.Group(); piv.position.set(26, 37.6, -4); piv.add(bm); bm.layers.set(NOINK); Ag.add(piv); this.beam = bm;
      for (let x = -20; x < 17; x += 2.2) if (((x * 13) | 0) % 3 === 0) this.nightGlows.push(glow(Ag, x + 0.5, 13.8, -7.1, 0.3, [6, 4.6, 2.2]));
      const city = new THREE.Mesh(new THREE.PlaneGeometry(1600, 160), new THREE.MeshBasicMaterial({ map: bayCityT(), transparent: true, fog: false, color: new THREE.Color(1.2, 1.2, 1.3) }));
      city.position.set(0, 40, 700); city.rotation.y = Math.PI; city.layers.set(NOINK); Ag.add(city); }
    Ag.position.set(...ALCA); R.add(Ag);

    this.moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 1.9), fog: false })); this.moon.layers.set(NOINK); R.add(this.moon);
    const sp: number[] = [];
    for (let i = 0; i < 700; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12345.678) % 1; const az = Math.abs(u) * Math.PI * 2, el = 0.08 + Math.abs(v) * 1.4; sp.push(Math.cos(el) * Math.cos(az) * 900, Math.sin(el) * 900, Math.sin(az) * Math.cos(el) * 900); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: starTex(), color: new THREE.Color(2.2, 2.2, 2.4), size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
    void FPS;
  }

  private shotSun(id: number, s: ShotDef) {
    let v = this.sunCache.get(id);
    if (v) return v;
    const L = LIGHTS[s.light];
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }
  private placeCars(list: CarPlace[]) {
    const used = new Map<string, number>();
    for (const c of list) {
      const key = `${c.kind}|${c.color}`, n = used.get(key) ?? 0;
      let arr = this.cars.get(key);
      if (!arr) { arr = []; this.cars.set(key, arr); }
      while (arr.length <= n) { const v = vehicle(c.kind, c.color); this.root.add(v.g); arr.push(v); }
      const v = arr[n]; used.set(key, n + 1);
      v.g.visible = true; v.g.position.set(c.x, c.y ?? 0, c.z); v.g.scale.set(c.s ?? 1, (c.s ?? 1) * (c.sy ?? 1), c.s ?? 1); v.g.rotation.set(c.pitch ?? 0, c.yaw, c.roll ?? 0, "YXZ");
    }
    for (const [key, arr] of this.cars) { const n = used.get(key) ?? 0; for (let i = n; i < arr.length; i++) arr[i].g.visible = false; }
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 2000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const inside = s.set === "hotel" || s.set === "room";
    const warm = inside && (s.light === "lamp" || s.light === "golden");
    const nightOut = !inside && s.light === "night";
    // ---- light ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 9, 8, 90);
    if (inside) Rr = 9;
    if (s.set === "station") Rr = 26;
    if (id === 1 || id === 6 || id === 7 || id === 8 || id === 13 || id === 31) Rr = 70;
    if (id === 28) Rr = 60;
    this.sun.position.copy(focus).addScaledVector(sunDir, 300); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 700; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    CARD_K.uGain.value = s.light === "night" ? 0.9 : s.light === "lamp" ? 0.97 : 1.03;
    if (inside) { TONE.uShadeCol.value.set(0.5, 0.4, 0.34); TONE.uShadeLift.value.set(0.08, 0.06, 0.06); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (!inside && s.light === "day") { this.fog.near = 80; this.fog.far = 700; }
    if (!inside && s.light === "golden") { this.fog.near = Math.max(this.fog.near, 60); this.fog.far = Math.max(this.fog.far, 600); }
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    if (warm && s.light === "lamp") { CHAR.uCharTint.value.set(1.0, 0.84, 0.68); TONE.uLitCol.value.set(0.95, 0.74, 0.56); TONE.uShadeCol.value.set(0.34, 0.26, 0.32); this.fog.near = 9; this.fog.far = 34; this.fog.color.setRGB(0.07, 0.04, 0.05); }
    if (nightOut) { TONE.uLitCol.value.set(0.46, 0.52, 0.8); TONE.uShadeCol.value.set(0.13, 0.15, 0.3); TONE.uShadeLift.value.set(0.02, 0.03, 0.06); CHAR.uCharTint.value.set(0.86, 0.8, 0.92); }
    if (warm && s.light === "golden") { CHAR.uCharTint.value.set(1.0, 0.88, 0.72); TONE.uLitCol.value.set(1.35, 1.0, 0.7); }
    if (nightOut) { this.fog.near = 60; this.fog.far = 420; }
    scene.fog = this.fog; scene.background = null;
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden" && !inside;
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.06).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    this.stars.visible = nightOut; this.stars.position.copy(cam.position);
    this.moon.visible = nightOut; if (nightOut) { this.moon.position.set(cam.position.x + 120, cam.position.y + 140, cam.position.z + 280); this.moon.lookAt(cam.position); }
    for (let i = 0; i < this.clouds.length; i++) { const { m, ox, oz } = this.clouds[i]; m.position.x = cam.position.x + ox; m.position.z = cam.position.z + oz; m.visible = !inside && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.paris.visible = s.set === "paris"; this.hotel.visible = s.set === "hotel"; this.room.visible = s.set === "room"; this.station.visible = s.set === "station"; this.sea.visible = s.set === "sea"; this.alca.visible = s.set === "alca";
    for (const g2 of this.nightGlows) g2.visible = s.light === "lamp" || s.light === "night" || inside || (s.set === "paris" && s.light === "golden" && (id === 23 || id === 31));
    for (const wm of this.dayWin) { const [r1, g1, b1] = s.light === "lamp" ? [0.55, 0.55, 0.7] : s.light === "golden" ? [2.4, 1.8, 1.1] : [1.9, 2.0, 2.2]; wm.color.setRGB(r1, g1, b1); }
    // the tower: fresh Venetian red in 1889, ageing to rusty brown as the fair blows away; it comes down in the dream (13)
    const age = id === 7 ? 0 : id === 8 ? smooth((t - T_NEVER + 0.3) / 1.2) : 1;
    this.towerM.color.set(id === 31 ? "#8a5a3a" : "#9a3a26").lerp(new THREE.Color("#6e4a34"), id === 31 ? 0 : age);
    const down = id === 13 ? smooth((t - T_DOWN + 0.2) / 1.1) : 0;
    this.tower.scale.set(1, lerp(1, 0.06, down), 1); this.tower.rotation.z = 0.05 * down;
    this.expo.visible = id === 7 || (id === 8 && t < T_NEVER + 0.6);
    for (const o of this.expo.children) if (o.name === "banner") { const k = id === 8 ? smooth((t - T_NEVER) / 0.6) : 0; o.position.y = 18.3 - 12 * k; o.rotation.x = 1.2 * k; }
    const lit = id === 31 ? smooth((t - T_STANDING + 0.2) / 0.6) : 0;
    this.sparkle.forEach((p, i) => { p.visible = lit > 0.05 && ((f + i * 2) % 6) < 3 + (i === 0 ? 2 : 0); (p.material as THREE.PointsMaterial).opacity = lit; });
    this.beacon.visible = id === 31 && lit > 0.05;
    // the liner steams for New York; the beam turns; the press rolls
    this.liner.position.set(id === 28 ? 2.2 * (t - 65.5) : 0, 0.15 * Math.sin(t * 1.3), 0); this.liner.rotation.z = 0.006 * Math.sin(t * 0.9);
    if (this.beam.parent) this.beam.parent.rotation.y = -t * 1.3 + 2.2;
    for (const r of this.rollers) r.rotation.x = id === 30 ? -t * 9 : 0;
    void T_AMERICA; void clamp01;
    // ---- cast + effects + props ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.placeCars(st.cars);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5 * sc2))) continue;
      const a = this.actor(ai++);
      const [w, hgt, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, hgt, kk, p.draw);
      a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(Math.abs(p.w), p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft); e2.mesh.visible = true; e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else if (p.yaw !== undefined) e2.mesh.rotation.set(0, p.yaw, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e3 of fused) e3.bind();
    return focus;
  }
}
