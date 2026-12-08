import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, Kit } from "./build";
import { ctex, cloudHD, grassHD, planksHD, stoneHD, cobbleHD, facadeHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, ARC, AIR, CITY, FJ, SKY, OFF, FRONT, HUT, CB, AR, SP, SC, TRZ, FC, IH, AB, LH, KC, NB, NT, HEL, PAL, AKE, OPE, VIG, SHOP, camAt, auroraAt, auroraDance, ShotDef } from "./story";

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
const room = (b: Batch, wallM: THREE.Material, floorM: THREE.Material, beamCol: string, hgt = 6) => {
  bx(b, floorM, -7, -0.2, -9, 7, 0, 6, 2);
  bx(b, wallM, -7.2, 0, -9, -7, hgt, 6, 3); bx(b, wallM, 7, 0, -9, 7.2, hgt, 6, 3); bx(b, wallM, -7, 0, 6, 7, hgt, 6.2, 3); bx(b, wallM, -7, 0, -9.2, 7, hgt, -9, 3);
  bx(b, col(beamCol), -7, hgt, -9, 7, hgt + 0.3, 6);
};
const signTexC = (key: string, text: string, bg: string, fg: string, w = 1024, h = 256, font = "sans-serif") => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; let px = Math.floor(h * 0.55); g.font = `bold ${px}px ${font}`;
  const tw = g.measureText(text).width; if (tw > w * 0.86) { px = Math.floor((px * w * 0.86) / tw); g.font = `bold ${px}px ${font}`; } g.fillText(text, w / 2, h / 2 + 4);
});
const plane = (parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m;
};
const glow = (parent: THREE.Object3D, x: number, y: number, z: number, r = 0.12, c: [number, number, number] = [7, 4.4, 1.8]) => {
  const l = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), glowM(...c)); l.position.set(x, y, z); l.layers.set(NOINK); parent.add(l); return l;
};
const lampPost = (b: Batch, parent: THREE.Object3D, x: number, z: number) => {
  bx(b, col("#2a2e34"), x - 0.06, 0, z - 0.06, x + 0.06, 3.6, z + 0.06); bx(b, col("#2a2e34"), x - 0.06, 3.5, z - 0.06, x + 0.7, 3.6, z + 0.06);
  return glow(parent, x + 0.62, 3.42, z, 0.15);
};
const rr = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** a flat-topped acacia: thin trunk forking up, a wide flat canopy */
const acacia = (b: Batch, x: number, z: number, s: number, c = "#5a7a32") => {
  const tr = col("#4a3a2a");
  b.add(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 3.2 * s, 6).translate(x, 1.6 * s, z), tr);
  b.add(new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 1.6 * s, 5).rotateZ(0.6).translate(x - 0.45 * s, 3.4 * s, z), tr);
  b.add(new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 1.6 * s, 5).rotateZ(-0.5).translate(x + 0.4 * s, 3.4 * s, z), tr);
  b.add(new THREE.SphereGeometry(1, 12, 6).scale(2.8 * s, 0.45 * s, 2.2 * s).translate(x, 4.1 * s, z), col(c));
  b.add(new THREE.SphereGeometry(1, 10, 6).scale(1.8 * s, 0.35 * s, 1.5 * s).translate(x + 1.4 * s, 3.9 * s, z + 0.4 * s), col(c));
};
/** a grass tuft: thin tapering blades fanning out from one root, a few bent over */
const tuft = (b: Batch, x: number, z: number, s: number, m: THREE.Material, n = 6) => {
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + rr(k + Math.round(x * 7 + z * 3), 9) * 0.8, lean = 0.32 + 0.4 * ((k * 7) % 3) / 2, h = (0.7 + 0.45 * ((k * 5) % 3) / 2) * s;
    b.add(new THREE.ConeGeometry(0.045 * s, h, 3).translate(0.06 * s, h / 2, 0).rotateZ(lean).rotateY(a).translate(x, 0, z), m); }
};
/** a palm: one smooth curved trunk with growth rings, drooping fronds in three bends, coconuts under the crown */
const palm = (b: Batch, x: number, z: number, s: number, lean = 0.25) => {
  const tr = col("#8a6a48"), ring = col("#6e5236"), lf = col("#3a8a3a"), lf2 = col("#2e7432");
  const top = new THREE.Vector3(x + lean * 4 * s, 6.1 * s, z);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0, z), new THREE.Vector3(x + lean * 0.6 * s, 3.4 * s, z), top);
  b.add(new THREE.TubeGeometry(curve, 16, 0.19 * s, 8, false), tr);
  for (let k = 1; k < 9; k++) { const p = curve.getPoint(k / 9); b.add(new THREE.TorusGeometry(0.2 * s, 0.035 * s, 4, 10).rotateX(Math.PI / 2).translate(p.x, p.y, p.z), ring); }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.3, m = k % 2 ? lf : lf2, len = (2.2 + 0.4 * (k % 3)) * s;
    for (let j = 0; j < 3; j++) { const g = new THREE.BoxGeometry((0.62 - 0.14 * j) * s, 0.05 * s, len / 3);
      const pitch = -0.35 + j * 0.42; // rises, then arches over and droops
      g.translate(0, 0, len / 6); g.rotateX(pitch);
      let dz = 0, dy = 0; for (let q = 0; q < j; q++) { const pq = -0.35 + q * 0.42; dz += Math.cos(pq) * len / 3; dy += -Math.sin(pq) * len / 3; }
      g.translate(0, dy, dz); g.rotateY(a); g.translate(top.x, top.y, top.z); b.add(g, m); }
  }
  for (let k = 0; k < 3; k++) { const a = k * 2.1; b.add(new THREE.SphereGeometry(0.17 * s, 8, 6).translate(top.x + Math.cos(a) * 0.22 * s, top.y - 0.3 * s, top.z + Math.sin(a) * 0.22 * s), col("#6a5a2a")); }
};
/** a city building with detail: dark shopfront podium, cornice, window shaft; tall ones get a set-back upper block and a
 *  crown (spire, glass pyramid or helipad ring); low ones get rooftop plant and a water tank */
const tower = (b: Batch, i: number, x: number, z: number, w: number, d: number, h: number, shaft: THREE.Material, tile: number) => {
  const trim = col(["#5a6070", "#8a8478", "#3a4a5a", "#a89880"][i % 4]), podH = Math.min(3.6, Math.max(1.4, h * 0.16));
  bx(b, col("#2e3e52"), x + 0.25, 0, z + 0.25, x + w - 0.25, podH, z + d - 0.25);
  bx(b, trim, x - 0.3, podH, z - 0.3, x + w + 0.3, podH + 0.45, z + d + 0.3);
  const tall = h > 28, h1 = tall ? h * 0.72 : h;
  b.add(boxGeo(V(x, podH + 0.45, z), V(x + w, h1, z + d), tile), shaft);
  bx(b, trim, x - 0.2, h1, z - 0.2, x + w + 0.2, h1 + 0.6, z + d + 0.2);
  const cx = x + w / 2, cz = z + d / 2;
  if (tall) {
    const sw = w * 0.68, sd = d * 0.68, ix = cx - sw / 2, iz = cz - sd / 2;
    b.add(boxGeo(V(ix, h1 + 0.6, iz), V(ix + sw, h, iz + sd), tile), shaft);
    bx(b, trim, ix - 0.2, h, iz - 0.2, ix + sw + 0.2, h + 0.7, iz + sd + 0.2);
    const k = i % 3;
    if (k === 0) { b.add(new THREE.CylinderGeometry(0.12, 0.35, h * 0.16, 6).translate(cx, h + 0.7 + h * 0.08, cz), col("#c8ccd4")); b.add(new THREE.SphereGeometry(0.32, 8, 6).translate(cx, h + 0.7 + h * 0.16, cz), col("#e8402a")); }
    else if (k === 1) b.add(new THREE.ConeGeometry(Math.min(sw, sd) * 0.7, h * 0.1, 4).rotateY(Math.PI / 4).translate(cx, h + 0.7 + h * 0.05, cz), col("#4a7aa8"));
    else { b.add(new THREE.CylinderGeometry(Math.min(sw, sd) * 0.36, Math.min(sw, sd) * 0.36, 0.35, 16).translate(cx, h + 0.9, cz), col("#e8a030")); bx(b, col("#9a9ea8"), cx - 0.6, h + 0.7, iz + 0.4, cx + 0.6, h + 1.8, iz + 1.4); }
  } else {
    bx(b, col("#9a9ea8"), x + w * 0.15, h1 + 0.6, z + d * 0.2, x + w * 0.45, h1 + 1.7, z + d * 0.5);
    if (i % 2) { b.add(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 10).translate(x + w * 0.72, h1 + 2.1, z + d * 0.66), col("#8a6a4a")); for (const o of [-0.4, 0.4]) bx(b, col("#4a4a4a"), x + w * 0.72 + o - 0.06, h1 + 0.6, z + d * 0.66 - 0.06, x + w * 0.72 + o + 0.06, h1 + 1.45, z + d * 0.66 + 0.06); }
  }
};
const windowsTex = (key: string, wall: string, glass: string, cols: number, rows: number) => ctex(key, 512, 512, (g) => {
  g.fillStyle = wall; g.fillRect(0, 0, 512, 512);
  const cw = 512 / cols, rh = 512 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { g.fillStyle = glass; g.fillRect(i * cw + cw * 0.14, j * rh + rh * 0.16, cw * 0.72, rh * 0.62); g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(i * cw + cw * 0.18, j * rh + rh * 0.2, cw * 0.12, rh * 0.4); }
});
const posterTex = (key: string, draw: (g: CanvasRenderingContext2D) => void) => ctex(key, 384, 512, (g) => { draw(g); g.strokeStyle = "#f4ead0"; g.lineWidth = 18; g.strokeRect(9, 9, 366, 494); });

// ---------------- vehicles ----------------
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(paint), dark = col("#1e1e22"), glass = col("#6a9ac8"), white = col("#f4f2ec");
  const wheel = (x: number, y: number, z: number, r: number, w = 0.3) => { b.add(new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2).translate(x, y, z), dark); b.add(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.02, 12).rotateZ(Math.PI / 2).translate(x, y, z), col("#9a9a9a")); };
  if (kind === "jeep") {
    // open safari 4x4, front +z: tiered bench rows under a canvas roof
    for (const z of [-1.5, 1.6]) for (const x of [-0.9, 0.9]) wheel(x, 0.45, z, 0.45, 0.34);
    bx(b, body, -0.95, 0.55, -2.4, 0.95, 1.15, 2.4); bx(b, body, -0.9, 1.15, 1.2, 0.9, 1.3, 2.4); // tub + hood
    bx(b, col("#3a3a32"), -1.0, 0.35, 2.4, 1.0, 0.62, 2.55); bx(b, glass, -0.88, 1.3, 1.15, 0.88, 1.85, 1.2); bx(b, dark, -0.9, 1.3, 1.1, 0.9, 1.35, 1.25);
    for (let k = 0; k < 3; k++) { const z = 0.4 - k * 1.05, y = 1.0 + k * 0.18; bx(b, col("#6a4a2a"), -0.85, y, z - 0.4, 0.85, y + 0.12, z + 0.05); bx(b, col("#6a4a2a"), -0.85, y + 0.12, z - 0.45, 0.85, y + 0.6, z - 0.38); }
    for (const x of [-0.92, 0.92]) for (const z of [1.15, -0.6, -2.35]) bx(b, dark, x - 0.04, 1.15, z - 0.04, x + 0.04, 2.55, z + 0.04);
    bx(b, col("#c8b48a"), -1.0, 2.55, -2.45, 1.0, 2.62, 1.25); // canvas roof
    b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.25, 14).rotateX(Math.PI / 2).translate(0, 1.0, -2.55), dark);
    for (const x of [-0.6, 0.6]) b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 10).rotateX(Math.PI / 2).translate(x, 1.0, 2.43), white);
  } else if (kind === "plane") {
    // a generic long-haul airliner, nose +z, ~36 m: tapered tail cone, window rows, windscreen, engines on pylons, winglets
    const tail = col(paint), silver = col("#c8ccd4");
    b.add(new THREE.CylinderGeometry(1.9, 1.9, 22, 22).rotateX(Math.PI / 2).translate(0, 3.0, 1), white);
    b.add(new THREE.SphereGeometry(1.9, 18, 12).scale(1, 0.95, 1.7).translate(0, 3.0, 12), white);
    { const tc2 = new THREE.CylinderGeometry(1.9, 0.42, 8, 22).rotateX(-Math.PI / 2).translate(0, 0, -4); const pos = tc2.attributes.position;
      for (let i = 0; i < pos.count; i++) { const z = pos.getZ(i); pos.setY(i, pos.getY(i) + 3.0 + 0.11 * (-z) * (-z) / 8); } tc2.computeVertexNormals(); tc2.translate(0, 0, -10); b.add(tc2, white); }
    // windscreen and side windows
    { const ws = new THREE.BufferGeometry(); ws.setAttribute("position", new THREE.Float32BufferAttribute([-1.08, 3.9, 14.3, 1.08, 3.9, 14.3, 0.94, 4.6, 13.0, -0.94, 4.6, 13.0], 3)); ws.setIndex([0, 1, 2, 0, 2, 3]); ws.computeVertexNormals(); b.add(ws, lam("wsM", () => ({ color: "#1e2838", side: THREE.DoubleSide }))); }
    for (const sx of [-1, 1]) for (let z = -9.5; z <= 10.5; z += 0.95) { if (Math.abs(z - 7.2) < 0.6 || Math.abs(z + 6.5) < 0.6) continue; b.add(new THREE.BoxGeometry(0.06, 0.34, 0.26).translate(sx * 1.88, 3.55, z), col("#2a3448")); }
    for (const sx of [-1, 1]) for (const z of [7.2, -6.5]) bx(b, col("#9aa0aa"), sx * 1.86 - 0.04, 2.6, z - 0.42, sx * 1.86 + 0.04, 3.95, z + 0.42);
    bx(b, tail, -1.92, 2.05, -10, 1.92, 2.4, 12.5); bx(b, col("#e8a030"), -1.93, 2.4, -10, 1.93, 2.52, 12.5); // livery swoosh
    for (const sx of [-1, 1]) {
      const w = new THREE.BufferGeometry(); const P = [0, 2.6, 4, sx * 18, 2.9, -5, sx * 18, 2.9, -7.5, 0, 2.6, -3]; w.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); w.setIndex([0, 1, 2, 0, 2, 3]); w.computeVertexNormals();
      const wm = lam("wingM", () => ({ color: "#e8e6e0", side: THREE.DoubleSide })); b.add(w, wm);
      const wl = new THREE.BufferGeometry(); wl.setAttribute("position", new THREE.Float32BufferAttribute([sx * 18, 2.9, -5, sx * 18.3, 4.7, -7.6, sx * 18.3, 4.7, -8.4, sx * 18, 2.9, -7.5], 3)); wl.setIndex([0, 1, 2, 0, 2, 3]); wl.computeVertexNormals(); b.add(wl, lam("finM" + paint, () => ({ color: paint, side: THREE.DoubleSide })));
      b.add(new THREE.CylinderGeometry(0.95, 0.8, 4.0, 18).rotateX(Math.PI / 2).translate(sx * 6.5, 1.55, 1.2), silver);
      b.add(new THREE.CylinderGeometry(0.98, 0.98, 0.5, 18).rotateX(Math.PI / 2).translate(sx * 6.5, 1.55, 3.1), tail);
      b.add(new THREE.CylinderGeometry(0.78, 0.78, 0.06, 18).rotateX(Math.PI / 2).translate(sx * 6.5, 1.55, 3.36), dark);
      b.add(new THREE.ConeGeometry(0.22, 0.4, 10).rotateX(Math.PI / 2).translate(sx * 6.5, 1.55, 3.5), silver);
      bx(b, silver, sx * 6.5 - 0.12, 2.3, 0.2, sx * 6.5 + 0.12, 2.75, 2.6);
      const st = new THREE.BufferGeometry(); const Q = [0, 3.4, -11, sx * 6.5, 3.6, -15, sx * 6.5, 3.6, -16.4, 0, 3.4, -15.5]; st.setAttribute("position", new THREE.Float32BufferAttribute(Q, 3)); st.setIndex([0, 1, 2, 0, 2, 3]); st.computeVertexNormals(); b.add(st, wm);
    }
    const fin = new THREE.BufferGeometry(); fin.setAttribute("position", new THREE.Float32BufferAttribute([0, 4.2, -9, 0, 10.5, -15.5, 0, 10.5, -17.5, 0, 4.2, -16.5], 3)); fin.setIndex([0, 1, 2, 0, 2, 3]); fin.computeVertexNormals();
    b.add(fin, lam("finM" + paint, () => ({ color: paint, side: THREE.DoubleSide })));
    b.add(new THREE.CircleGeometry(1.2, 20).translate(0, 0, 0).rotateY(Math.PI / 2).translate(0.03, 7.8, -14.6), lam("logoM", () => ({ color: "#e8a030", side: THREE.DoubleSide })));
    for (const [x, z] of [[0, 11], [-2.4, -1], [2.4, -1]] as const) { bx(b, col("#8a8a8a"), x - 0.08, 0.5, z - 0.08, x + 0.08, 1.6, z + 0.08); b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 12).rotateZ(Math.PI / 2).translate(x, 0.5, z), dark); }
  } else if (kind === "cable") {
    // a round cable-car cabin: red skirt, a see-through glass band with frames (people show inside), white roof,
    // hanger arm up to a wheeled carriage riding the track cable at y 2.4 (the carriage runs along z)
    b.add(new THREE.CylinderGeometry(1.95, 1.65, 0.7, 24).translate(0, -1.25, 0), col(paint));
    b.add(new THREE.CylinderGeometry(1.98, 1.98, 0.12, 24).translate(0, -0.9, 0), white);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; b.add(new THREE.BoxGeometry(0.09, 1.5, 0.09).translate(Math.sin(a) * 1.92, -0.15, Math.cos(a) * 1.92), dark); }
    b.add(new THREE.CylinderGeometry(1.98, 1.98, 0.16, 24).translate(0, 0.66, 0), white);
    b.add(new THREE.CylinderGeometry(1.15, 1.98, 0.55, 24).translate(0, 1.0, 0), white);
    b.add(new THREE.CylinderGeometry(0.5, 1.15, 0.22, 16).translate(0, 1.38, 0), col(paint));
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.48, 24, 1, true).translate(0, -0.15, 0), new THREE.MeshBasicMaterial({ color: "#bfe4f8", transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
    gl.layers.set(NOINK); g.add(gl);
    bx(b, dark, -0.1, 1.45, -0.1, 0.1, 2.15, 0.1); bx(b, dark, -0.12, 2.1, -0.7, 0.12, 2.25, 0.7);
    bx(b, col("#e8a030"), -0.22, 2.25, -1.0, 0.22, 2.38, 1.0);
    for (const z of [-0.7, 0.7]) b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12).rotateZ(Math.PI / 2).translate(0, 2.48, z), dark);
  } else if (kind === "heli") {
    // a tour helicopter, nose +z: rounded cabin with a big tinted bubble, white belly band, tapered tail boom with a
    // fin, stabiliser and tail rotor, engine hump, skids on struts, a four-blade rotor with a soft blur disc
    const bd = col(paint), band = col("#f4f2ec"), tint = col("#26384e");
    b.add(new THREE.SphereGeometry(1.25, 22, 16).scale(1.0, 0.95, 1.65).translate(0, 0, 0.5), bd);
    b.add(new THREE.SphereGeometry(1.05, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62).rotateX(Math.PI / 2 - 0.35).scale(1.08, 1.0, 1.0).translate(0, 0.18, 1.55), tint); // bubble
    b.add(new THREE.SphereGeometry(1.27, 22, 8, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.14).scale(1.0, 0.95, 1.65).translate(0, 0, 0.5), band); // belly band
    for (const sx of [-1, 1]) bx(b, tint, sx * 1.22 - 0.03, 0.05, -0.4, sx * 1.22 + 0.03, 0.62, 0.7); // side windows
    bx(b, bd, -0.55, 0.9, -1.2, 0.55, 1.45, 0.6); // engine hump
    b.add(new THREE.CylinderGeometry(0.16, 0.42, 4.6, 12).rotateX(-Math.PI / 2).translate(0, 0.35, -3.3), bd); // tail boom
    bx(b, band, -0.2, 0.3, -4.6, 0.2, 0.42, -2.0);
    { const fin = new THREE.BufferGeometry(); fin.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.3, -5.1, 0, 1.75, -5.85, 0, 1.75, -6.25, 0, 0.1, -5.75], 3)); fin.setIndex([0, 1, 2, 0, 2, 3]); fin.computeVertexNormals(); b.add(fin, lam("hfin" + paint, () => ({ color: paint, side: THREE.DoubleSide }))); }
    bx(b, bd, -0.9, 0.3, -4.8, 0.9, 0.38, -4.4); // stabiliser
    bx(b, dark, 0.1, 0.35, -5.95, 0.14, 1.85, -5.8); bx(b, dark, 0.1, 1.05, -6.65, 0.14, 1.15, -5.1); // tail rotor
    for (const sx of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 8).rotateX(Math.PI / 2).translate(sx * 0.95, -1.35, 0.5), dark);
      for (const z of [-0.4, 1.3]) bx(b, dark, sx * 0.95 - 0.05, -1.35, z - 0.05, sx * 0.62 + 0.05 * sx, -0.75, z + 0.05); }
    b.add(new THREE.CylinderGeometry(0.12, 0.16, 0.45, 10).translate(0, 1.65, 0.0), dark);
    for (let k = 0; k < 4; k++) { const ang = k * Math.PI / 2 + 0.4; b.add(new THREE.BoxGeometry(0.32, 0.05, 4.4).translate(0, 0, 2.2).rotateY(ang).translate(0, 1.9, 0), dark); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(4.5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#2a2a32", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    disc.position.set(0, 1.88, 0); disc.layers.set(NOINK); g.add(disc);
  } else if (kind === "boat") {
    // a small tour boat, bow +z
    const hull = new THREE.CylinderGeometry(1.6, 1.2, 1.2, 12, 1, false).scale(1, 1, 3.2).translate(0, 0.2, 0); b.add(hull, white);
    b.add(new THREE.ConeGeometry(1.6, 2.6, 12).rotateX(Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.3, 6.0), white);
    bx(b, col(paint), -1.62, 0.3, -5, 1.62, 0.55, 5); bx(b, col("#e8e0cc"), -1.4, 0.8, -4.6, 1.4, 0.9, 4.6);
    bx(b, white, -1.1, 0.9, -3.8, 1.1, 2.4, -0.6); bx(b, glass, -1.12, 1.6, -3.6, 1.12, 2.2, -0.8); bx(b, col(paint), -1.3, 2.4, -4.0, 1.3, 2.55, -0.4);
    for (const x of [-1.5, 1.5]) bx(b, col("#c8c8c8"), x - 0.03, 0.9, -4.5, x + 0.03, 1.6, 4.5);
  } else if (kind === "bus") {
    // a tour coach, front +z, door on the +x side at the front
    for (const z of [-3.8, 3.4]) for (const x of [-1.0, 1.0]) wheel(x, 0.55, z, 0.55, 0.4);
    bx(b, white, -1.25, 0.22, -6, 1.25, 3.5, 6); bx(b, col("#2a3a5a"), -1.27, 1.7, -5.6, 1.27, 2.9, 5.4);
    bx(b, col(paint), -1.27, 0.7, -6, 1.27, 1.25, 6); bx(b, col("#e8a030"), -1.27, 1.25, -6, 1.27, 1.4, 6);
    bx(b, col("#2a3a5a"), -1.15, 1.4, 6.0, 1.15, 3.2, 6.04); bx(b, col("#1e2430"), 1.2, 0.5, 4.2, 1.28, 3.0, 5.4);
    for (const x of [-0.8, 0.8]) b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10).rotateX(Math.PI / 2).translate(x, 0.9, 6.03), col("#fff6c8"));
  } else if (kind === "jeepney") {
    // the Filipino jeepney, front +z: chrome hood, long painted body, open back, roof rack
    const chrome = col("#c8ccd4");
    for (const z of [-2.4, 2.0]) for (const x of [-0.95, 0.95]) wheel(x, 0.45, z, 0.45, 0.3);
    bx(b, chrome, -0.85, 0.6, 1.6, 0.85, 1.4, 3.4); bx(b, chrome, -0.95, 0.4, 3.4, 0.95, 0.7, 3.6);
    bx(b, col(paint), -1.0, 0.6, -3.4, 1.0, 1.6, 1.6); bx(b, col("#e83a3a"), -1.02, 1.0, -3.4, 1.02, 1.15, 1.6); bx(b, col("#2a5ad8"), -1.02, 1.2, -3.4, 1.02, 1.3, 1.6);
    bx(b, col("#f0c830"), -1.02, 0.75, -3.4, 1.02, 0.85, 1.6);
    for (const z of [1.5, -0.4, -2.3, -3.35]) for (const x of [-0.98, 0.98]) bx(b, chrome, x - 0.03, 1.6, z - 0.03, x + 0.03, 2.4, z + 0.03);
    bx(b, col("#f4f0e0"), -1.05, 2.4, -3.5, 1.05, 2.55, 1.7); bx(b, glass, -0.85, 1.45, 1.55, 0.85, 2.3, 1.6);
    for (const s of [-0.7, 0.7]) b.add(new THREE.ConeGeometry(0.1, 0.5, 6).rotateX(-Math.PI / 2).translate(s, 1.55, 3.3), chrome);
  } else if (kind === "snowmob") {
    // a snowmobile, front +z: two skis up front, a rubber track at the back, a long seat, a windscreen and handlebars
    const ski = col("#1e1e22");
    for (const x of [-0.42, 0.42]) { bx(b, ski, x - 0.08, 0.04, 0.6, x + 0.08, 0.1, 1.9); b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, 0.16, 1.9), ski); bx(b, dark, x - 0.04, 0.1, 1.1, x + 0.04, 0.5, 1.2); }
    bx(b, col("#2a2a30"), -0.36, 0.08, -1.5, 0.36, 0.42, 0.4); // track housing
    for (let z = -1.4; z < 0.4; z += 0.22) bx(b, col("#4a4a52"), -0.37, 0.06, z, 0.37, 0.12, z + 0.1);
    b.add(new THREE.SphereGeometry(0.62, 16, 10).scale(0.85, 0.55, 1.5).translate(0, 0.6, 0.85), body); // nose cowl
    bx(b, body, -0.45, 0.4, -0.6, 0.45, 0.62, 0.6);
    bx(b, col("#1e1e24"), -0.3, 0.62, -1.4, 0.3, 0.84, 0.3); // seat
    bx(b, col("#e8a030"), -0.47, 0.42, -0.2, 0.47, 0.5, 1.2);
    { const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.42).rotateX(-0.5).translate(0, 1.08, 0.82), new THREE.MeshBasicMaterial({ color: "#bfe4f8", transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })); ws.layers.set(NOINK); g.add(ws); }
    bx(b, dark, -0.45, 0.98, 0.45, 0.45, 1.03, 0.5); for (const x of [-0.42, 0.42]) bx(b, dark, x - 0.04, 0.8, 0.45, x + 0.04, 1.02, 0.5);
    b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10).rotateX(Math.PI / 2).translate(0, 0.66, 1.98), col("#fff6c8"));
  } else if (kind === "sledge") {
    // a wooden reindeer sledge (pulka), front +z: a low boat-shaped tub on two runners, the front curling up, a hide seat
    const wd = col(paint), wd2 = col("#6a4428");
    for (const x of [-0.42, 0.42]) { bx(b, wd2, x - 0.05, 0.0, -1.0, x + 0.05, 0.06, 1.1); b.add(new THREE.TorusGeometry(0.22, 0.05, 6, 12, Math.PI).rotateY(Math.PI / 2).translate(x, 0.24, 1.1), wd2); }
    for (const z of [-0.7, 0.0, 0.7]) for (const x of [-0.4, 0.4]) bx(b, wd2, x - 0.04, 0.06, z - 0.04, x + 0.04, 0.3, z + 0.04);
    bx(b, wd, -0.5, 0.3, -1.0, 0.5, 0.36, 1.0); // floor
    for (const x of [-0.52, 0.52]) bx(b, wd, x - 0.04, 0.3, -1.0, x + 0.04, 0.78, 0.9);
    bx(b, wd, -0.52, 0.3, -1.05, 0.52, 1.0, -0.95); // back rest
    b.add(new THREE.SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.95, 0.7, 0.9).rotateX(-Math.PI / 2).translate(0, 0.62, 0.95), wd); // curled prow
    bx(b, col("#c8b498"), -0.46, 0.36, -0.95, 0.46, 0.46, 0.5); bx(b, col("#c8b498"), -0.46, 0.46, -0.98, 0.46, 0.92, -0.88); // reindeer-hide seat
    bx(b, col("#c8323a"), -0.5, 0.74, -0.2, 0.5, 0.8, 0.85);
  } else if (kind === "dogsled") {
    // a basket dog sled, front +z: long runners curling up at the front, a slatted bed, side rails, the musher's handlebar at the back
    const wd = col(paint), rope = col("#3a2a1a");
    for (const x of [-0.36, 0.36]) { bx(b, dark, x - 0.04, 0.0, -1.3, x + 0.04, 0.05, 1.2); b.add(new THREE.TorusGeometry(0.2, 0.04, 6, 12, Math.PI / 2).rotateY(Math.PI / 2).translate(x, 0.2, 1.2), dark);
      for (const z of [-1.2, -0.3, 0.6]) bx(b, wd, x - 0.03, 0.05, z - 0.03, x + 0.03, 0.42, z + 0.03); bx(b, wd, x - 0.04, 0.42, -1.25, x + 0.04, 0.48, 1.0); }
    for (let z = -1.1; z < 1.0; z += 0.16) bx(b, wd, -0.38, 0.24, z, 0.38, 0.28, z + 0.1);
    for (const x of [-0.36, 0.36]) bx(b, wd, x - 0.03, 0.42, -1.32, x + 0.03, 1.2, -1.26);
    bx(b, wd, -0.4, 1.12, -1.33, 0.4, 1.2, -1.25);
    bx(b, col("#2a5aa8"), -0.34, 0.28, -0.6, 0.34, 0.5, 0.7); // a blue sled bag
    bx(b, rope, -0.02, 0.26, 1.2, 0.02, 0.3, 2.6);
  } else if (kind === "tram") {
    // a Helsinki-style tram, front +z: green lower body, cream upper band, big windows, a pantograph on the roof
    const green = col(paint), cream = col("#f2ecd8"), win = col("#2a3a4a");
    for (const z of [-4.5, 4.5]) for (const x of [-0.8, 0.8]) wheel(x, 0.35, z, 0.35, 0.2);
    bx(b, green, -1.15, 0.3, -7, 1.15, 1.5, 7); bx(b, cream, -1.15, 1.5, -7, 1.15, 3.0, 7); bx(b, green, -1.15, 3.0, -7, 1.15, 3.25, 7);
    for (let z = -6.2; z < 6; z += 1.6) for (const x of [-1.16, 1.16]) bx(b, win, x - 0.01, 1.7, z, x + 0.01, 2.75, z + 1.3);
    bx(b, win, -0.95, 1.6, 7.0, 0.95, 2.85, 7.02); bx(b, win, -0.95, 1.6, -7.02, 0.95, 2.85, -7.0);
    bx(b, col("#2a2a2a"), -0.6, 3.25, -1.2, 0.6, 3.35, 1.2); bx(b, col("#2a2a2a"), -0.04, 3.35, -0.1, 0.04, 4.1, 0.1); bx(b, col("#2a2a2a"), -0.7, 4.05, -0.05, 0.7, 4.12, 0.05);
    for (const x of [-0.7, 0.7]) b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 10).rotateX(Math.PI / 2).translate(x, 0.8, 7.03), col("#fff6c8"));
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.layers.mask !== (1 << NOINK)) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, lights: [] as THREE.Mesh[] };
};
// ---------------- snow-world pieces ----------------
const SNOW = "#dbe3ef";
/** a spruce loaded with snow: dark tiers, each capped with a snow cone; trunk */
const pine = (b: Batch, x: number, z: number, s: number) => {
  const g1 = col("#1e4636"), g2 = col("#28553f"), w = col("#eef3fa"), tr = col("#4a3424");
  b.add(new THREE.CylinderGeometry(0.1 * s, 0.16 * s, 1.1 * s, 5).translate(x, 0.55 * s, z), tr);
  for (let k = 0; k < 4; k++) { const r = (1.25 - 0.26 * k) * s, hh = (1.8 - 0.24 * k) * s, y = (0.7 + 1.0 * k) * s;
    b.add(new THREE.ConeGeometry(r, hh, 7).translate(x, y + hh / 2, z), k % 2 ? g2 : g1);
    b.add(new THREE.ConeGeometry(r * 0.8, hh * 0.56, 7).translate(x, y + hh * 0.72, z), w); }
};
/** a "tykky" tree buried in crown snow: stacked white lumps */
const tykky = (b: Batch, x: number, z: number, s: number) => {
  const w = col("#f2f5fb"), w2 = col("#e2e8f2");
  b.add(new THREE.SphereGeometry(1, 10, 8).scale(1.1 * s, 1.5 * s, 1.1 * s).translate(x, 1.4 * s, z), w2);
  b.add(new THREE.SphereGeometry(1, 10, 8).scale(0.85 * s, 1.3 * s, 0.85 * s).translate(x + 0.1 * s, 3.2 * s, z), w);
  b.add(new THREE.SphereGeometry(1, 10, 8).scale(0.5 * s, 0.9 * s, 0.5 * s).translate(x - 0.05 * s, 4.6 * s, z), w2);
  b.add(new THREE.ConeGeometry(0.25 * s, 0.9 * s, 6).translate(x, 5.6 * s, z), w);
};
/** a bare birch: white trunk with dark marks, a few thin branches */
const birch = (b: Batch, x: number, z: number, s: number) => {
  const wt = lam("birchT", () => ({ map: ctex("birchTx", 64, 256, (g, r) => { g.fillStyle = "#ece8e0"; g.fillRect(0, 0, 64, 256); g.fillStyle = "#2a2622"; for (let i = 0; i < 26; i++) g.fillRect(r() * 64, r() * 256, 6 + r() * 16, 2 + r() * 3); }) }));
  b.add(new THREE.CylinderGeometry(0.07 * s, 0.11 * s, 4.2 * s, 6).translate(x, 2.1 * s, z), wt);
  for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.02 * s, 0.04 * s, 1.4 * s, 4).rotateZ((k % 2 ? 0.7 : -0.7)).rotateY(k * 1.7).translate(x, (2.6 + 0.4 * k) * s, z), col("#5a4a3a"));
};
/** a rounded snowy fell */
const fell = (b: Batch, x: number, z: number, r: number, hgt: number, c = "#e3e9f2") =>
  b.add(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, hgt, r * 0.8).translate(x, -0.5, z), lam("fell" + c, () => ({ color: c })));
/** a flat overlay (road, line, ice) clearly lifted off the ground with polygon offset: no z-fighting (lesson 9) */
const overlay = (b: Batch, m: THREE.Material, x0: number, z0: number, x1: number, z1: number, y = 0.04, rx = 1, rz = 1) =>
  b.add(quad(V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0), rx, rz), m);
const textTex = (key: string, w: number, hgt: number, draw: (g: CanvasRenderingContext2D) => void) => ctex(key, w, hgt, draw);
const center = (g: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, fill: string, maxW: number, font = "sans-serif") => {
  g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${px}px ${font}`;
  const w = g.measureText(text).width; if (w > maxW) g.font = `bold ${Math.floor((px * maxW) / w)}px ${font}`; g.fillText(text, x, y);
};
/** a log cabin: log walls as slabs (so the inside reads too), door on -z; roof style: "glass" gable, "snow" gable */
const cabin = (b: Batch, parent: THREE.Object3D, glows: THREE.Mesh[], x: number, z: number, w: number, d: number, hw: number, roof: "glass" | "snow", logC = "#8a5a36") => {
  const logs = lam("logs" + logC, () => ({ map: ctex("logsT" + logC, 256, 256, (g) => { g.fillStyle = logC; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { g.fillStyle = "rgba(40,20,10,0.45)"; g.fillRect(0, i * 32 + 27, 256, 5); g.fillStyle = "rgba(255,230,190,0.18)"; g.fillRect(0, i * 32 + 4, 256, 6); } }) }));
  const t = 0.16, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  bx(b, logs, x0, 0, z0, x0 + t, hw, z1, 2); bx(b, logs, x1 - t, 0, z0, x1, hw, z1, 2); bx(b, logs, x0, 0, z1 - t, x1, hw, z1, 2);
  bx(b, logs, x0, 0, z0, x - 0.55, hw, z0 + t, 2); bx(b, logs, x + 0.55, 0, z0, x1, hw, z0 + t, 2); bx(b, logs, x - 0.55, 2.0, z0, x + 0.55, hw, z0 + t, 2);
  bx(b, col("#5a3420"), x - 0.5, 0, z0 - 0.02, x + 0.5, 2.0, z0 + 0.06); // door
  bx(b, col("#3a2418"), x0 - 0.1, 0, z0 - 0.1, x1 + 0.1, 0.25, z1 + 0.1);
  const ridge = hw + w * 0.42;
  if (roof === "glass") {
    const gm = new THREE.MeshBasicMaterial({ color: "#a8d8f0", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([x + s * (w / 2 + 0.1), hw, z0 - 0.2, x, ridge, z0 - 0.2, x, ridge, z1 + 0.2, x + s * (w / 2 + 0.1), hw, z1 + 0.2], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new THREE.Mesh(geo, gm); m.layers.set(NOINK); parent.add(m);
      for (let k = 0; k <= 4; k++) { const zz = z0 - 0.2 + (k / 4) * (d + 0.4); const a = V(x + s * (w / 2 + 0.1), hw, zz), c = V(x, ridge, zz), dd = c.clone().sub(a), L = dd.length();
        const bar = new THREE.BoxGeometry(0.07, L, 0.07); bar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dd.normalize())); bar.translate((a.x + c.x) / 2, (a.y + c.y) / 2, zz); b.add(bar, col("#2a2a30")); }
    }
    bx(b, col("#2a2a30"), x - 0.06, ridge - 0.06, z0 - 0.2, x + 0.06, ridge + 0.06, z1 + 0.2);
    const tri = (zz: number) => { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([x0, hw, zz, x1, hw, zz, x, ridge, zz], 3)); geo.setIndex([0, 1, 2]); const m = new THREE.Mesh(geo, gm); m.layers.set(NOINK); parent.add(m); };
    tri(z0 - 0.2); tri(z1 + 0.2);
  } else {
    const rf = col("#3a2a24"), sn = col("#f2f5fb");
    for (const s of [-1, 1]) { const g2 = new THREE.BoxGeometry(w * 0.62, 0.2, d + 0.8); g2.rotateZ(s * -0.72); g2.translate(x + s * w * 0.24, hw + w * 0.2, z); b.add(g2, rf);
      const g3 = new THREE.BoxGeometry(w * 0.62, 0.2, d + 0.9); g3.rotateZ(s * -0.72); g3.translate(x + s * w * 0.24 - s * 0.06, hw + w * 0.2 + 0.16, z); b.add(g3, sn); }
    for (const zz of [z0, z1 - t]) { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([x0, hw, zz, x1, hw, zz, x, ridge - 0.2, zz], 3)); geo.setIndex([0, 2, 1, 0, 1, 2]); geo.computeVertexNormals(); b.add(geo, logs); }
  }
  // warm windows either side of the door + a lantern
  for (const s of [-1, 1]) { const wpl = plane(parent, 0.7, 0.8, glowM(2.6, 1.7, 0.8), x + s * (w * 0.28), 1.4, z0 - 0.015, Math.PI); wpl.layers.set(NOINK); glows.push(wpl); bx(b, col("#3a2418"), x + s * w * 0.28 - 0.42, 0.95, z0 - 0.05, x + s * w * 0.28 + 0.42, 1.02, z0 + 0.02); }
  glows.push(glow(parent, x + 0.75, 2.1, z0 - 0.15, 0.09, [7, 4.4, 1.8]));
};

// ---------------- aurora: additive light curtains ----------------
const AUR_V = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const AUR_F = `uniform float uT, uA, uSeed; varying vec2 vUv;
  float h1(float x){ return fract(sin(x * 127.1 + uSeed) * 43758.5453); }
  float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  void main(){
    float x = vUv.x * 46.0, y = vUv.y;
    float rays = 0.45 + 0.55 * n1(x * 0.7 + uT * 0.5); rays *= 0.55 + 0.45 * n1(x * 2.9 - uT * 1.1); rays = pow(rays, 1.3) * 1.5;
    float base = smoothstep(0.0, 0.07, y) * (1.0 - smoothstep(0.22, 1.0, y));
    float edge = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
    vec3 g = vec3(0.1, 1.0, 0.45), p = vec3(0.6, 0.2, 0.85);
    vec3 c = mix(g, p, smoothstep(0.32, 0.9, y)) + vec3(0.5, 1.0, 0.7) * (1.0 - smoothstep(0.0, 0.07, abs(y - 0.07))) * 0.7;
    gl_FragColor = vec4(c * rays * base * edge * uA * 1.35, 1.0); }`;
type Curtain = { m: THREE.Mesh; mat: THREE.ShaderMaterial; base: Float32Array; ang: number; dist: number; y0: number; seed: number };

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
  private clouds: THREE.Mesh[] = [];
  private sets: Record<string, THREE.Group> = { arc: new THREE.Group(), air: new THREE.Group(), city: new THREE.Group(), fj: new THREE.Group(), sky: new THREE.Group(), office: new THREE.Group(), hut: new THREE.Group(), front: new THREE.Group() };
  private moon!: THREE.Mesh; private nightGlows: THREE.Mesh[] = [];
  private stars: THREE.Points;
  private curtains: Curtain[] = [];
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
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.position.set(Math.cos(a) * d, 110 + (i % 4) * 34, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }
    const grassL = lam("grassG", () => { const t = grassHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const snowL = lam("snowL", () => { const t = ctex("snowT", 1024, 1024, (g, r) => { g.fillStyle = SNOW; g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.5 ? "rgba(180,196,224,0.28)" : "rgba(250,252,255,0.45)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 60 + r() * 220, 20 + r() * 60, r() * 0.4, 0, 7); g.fill(); }
      for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.6 ? "rgba(255,255,255,0.9)" : "rgba(170,186,214,0.5)"; g.fillRect(r() * 1024, r() * 1024, 2, 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const trackL = lam("trackL", () => { const t = ctex("trackT", 512, 512, (g, r) => { g.fillStyle = "#c4cede"; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? "rgba(150,166,196,0.5)" : "rgba(235,240,250,0.55)"; g.fillRect(0, 40 + i * 24 + r() * 6, 512, 6); }
      for (let i = 0; i < 500; i++) { g.fillStyle = "rgba(150,165,195,0.45)"; g.fillRect(r() * 512, r() * 512, 3, 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }; });
    const iceL = lam("iceL", () => { const t = ctex("iceT", 1024, 1024, (g, r) => { g.fillStyle = "#cfe0ee"; g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 40; i++) { g.fillStyle = r() > 0.5 ? "rgba(160,196,224,0.35)" : "rgba(245,250,255,0.6)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 80 + r() * 200, 30 + r() * 80, r() * 3, 0, 7); g.fill(); }
      g.strokeStyle = "rgba(90,130,170,0.55)"; g.lineWidth = 2; for (let i = 0; i < 30; i++) { let x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 120; y += (r() - 0.5) * 120; g.lineTo(x, y); } g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }; });
    const asphalt = lam("asph", () => ({ map: ctex("asphT", 512, 512, (g, r) => { g.fillStyle = "#5a5c62"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? "rgba(70,72,78,0.6)" : "rgba(110,112,118,0.5)"; g.fillRect(r() * 512, r() * 512, 3, 3); } }) }));
    const seaL = lam("seaL", () => { const t = ctex("seaT", 512, 512, (g, r) => { g.fillStyle = "#24557e"; g.fillRect(0, 0, 512, 512); g.lineWidth = 4; g.lineCap = "round";
      for (let i = 0; i < 140; i++) { const x = r() * 512, y = r() * 512, l = 20 + r() * 40; g.strokeStyle = r() > 0.4 ? "rgba(120,180,220,0.5)" : "rgba(230,240,250,0.5)"; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 6, x + l, y); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const rock = (c: string) => lam("rock" + c, () => ({ color: c, flatShading: true }));
    const pave = lam("paveL", () => { const t = stoneHD("paveT", ["#cfd2d8", "#c2c6ce", "#d8dbe0", "#b8bcc4"], "#8a8e96"); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const G0 = this.nightGlows;

    // ==================== ARCTIC LAPLAND ====================
    { const G = this.sets.arc, b = new Batch(), E = 1500;
      b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 300, 300), snowL);
      // keep-clear zones for the action and the camera paths
      const clear = (x: number, z: number) =>
        Math.hypot(x - CB[0], (z - CB[2]) * (z < 0 ? 0.55 : 1)) < 34 || (Math.abs(x - AR[0]) < 5 && z > AR[2] - 40 && z < AR[2] + 26) || Math.hypot(x - SP[0], z - SP[2]) < 12
        || Math.hypot(x - SC[0], z - SC[2]) < 46 || (Math.abs(z - TRZ) < 11 && x > -140 && x < 160) || Math.hypot(x - FC[0], z - FC[2]) < 14 || (Math.abs(x - FC[0]) < 10 && z < FC[2] && z > FC[2] - 30)
        || (Math.abs(x - IH[0]) < 26 && z > IH[2] - 40 && z < IH[2] + 40) || (Math.abs(x - AB[0]) < 120 && z > AB[2] - 12) || (Math.abs(x - LH[0]) < 26 && z > LH[2] - 40 && z < LH[2] + 20)
        || (Math.abs(z - (-330)) < 40 && x > -200 && x < 120 && false);
      for (let i = 0; i < 2600; i++) { const x = (rr(i, 1) - 0.5) * 900, z = (rr(i, 2) - 0.5) * 900; if (clear(x, z)) continue; const s = 1.0 + rr(i, 3) * 1.1; if (rr(i, 4) < 0.3) tykky(b, x, z, s * 0.9); else pine(b, x, z, s); }
      // fells all round, Lapporten beyond Abisko
      for (let k = 0; k < 26; k++) { const a = (k / 26) * Math.PI * 2, d = 520 + 70 * Math.sin(k * 2.3); if (Math.sin(a) > 0.8) continue; fell(b, Math.cos(a) * d, Math.sin(a) * d, 120 + 40 * (k % 3), 60 + 30 * (k % 4)); }
      { const lapM = lam("lapM", () => ({ map: ctex("lapT", 512, 512, (g, r) => { g.fillStyle = "#7a8090"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#f2f5fb"; g.fillRect(0, 0, 512, 150); for (let i = 0; i < 140; i++) { g.fillStyle = r() > 0.4 ? "rgba(242,245,251,0.85)" : "rgba(50,56,70,0.5)"; const x = r() * 512, y = 100 + r() * 400; g.fillRect(x, y, 4 + r() * 18, 20 + r() * 70); } }) }));
        for (const s of [-1, 1]) { b.add(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(115, 100, 90).translate(AB[0] + s * 124, -2, AB[2] + 300), lapM); }
        overlay(b, iceL, AB[0] - 130, AB[2] + 30, AB[0] + 130, AB[2] + 330, 0.05, 6, 8); // frozen lake below the gate
        for (let i = 0; i < 22; i++) birch(b, AB[0] + (rr(i, 30) - 0.5) * 30, AB[2] - 10 + rr(i, 31) * 6 - (Math.abs(rr(i, 30) - 0.5) < 0.12 ? 8 : 0), 0.9 + rr(i, 32) * 0.5); }
      // the glass cabins
      for (const [x, z] of [[0, 0], [-12, 2], [12, 2], [-24, 5], [24, 5]] as const) cabin(b, G, G0, CB[0] + x, CB[2] + z, 5.2, 6, 2.2, "glass");
      { const [x, , z] = CB; // inside the hero cabin: a bed under the glass, pillows, a rug, a bedside lamp
        bx(b, col("#6a4428"), x - 1.2, 0, z + 0.3, x + 1.2, 0.5, z + 2.6); bx(b, col("#f4f2ec"), x - 1.15, 0.5, z + 0.35, x + 1.15, 0.7, z + 2.55);
        bx(b, col("#2a5aa8"), x - 1.18, 0.52, z + 0.3, x + 1.18, 0.74, z + 1.6); for (const s of [-0.55, 0.55]) b.add(new THREE.SphereGeometry(0.3, 12, 8).scale(1, 0.45, 0.7).translate(x + s, 0.82, z + 2.25), col("#fbfbf6"));
        bx(b, col("#6a4428"), x - 1.2, 0.5, z + 2.6, x + 1.2, 1.3, z + 2.75); bx(b, col("#c8323a"), x - 1.0, 0.03, z - 1.6, x + 1.0, 0.05, z + 0.2);
        bx(b, col("#6a4428"), x + 1.35, 0, z + 2.0, x + 1.85, 0.55, z + 2.6); G0.push(glow(G, x + 1.6, 0.85, z + 2.3, 0.12, [6, 4, 1.8])); }
      for (const x of [-30, -18, -6, 6, 18, 30]) { bx(b, col("#2a2a30"), x - 0.04, 0, -6.04, x + 0.04, 0.9, -5.96); G0.push(glow(G, x, 0.95, -6, 0.07, [6, 4, 1.6])); }
      // the trail arch
      { const [x, , z] = AR; overlay(b, trackL, x - 2.2, z - 50, x + 2.2, z + 30, 0.04, 1, 20);
        for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.2, 0.24, 4.6, 8).translate(x + s * 2.7, 2.3, z), col("#6a4428")); b.add(new THREE.SphereGeometry(0.3, 10, 8).scale(1, 0.5, 1).translate(x + s * 2.7, 4.65, z), col("#f2f5fb")); G0.push(glow(G, x + s * 2.7, 2.6, z - 0.32, 0.1, [7, 4.4, 1.8])); }
        bx(b, col("#6a4428"), x - 3.3, 4.1, z - 0.18, x + 3.3, 4.4, z + 0.18); bx(b, col("#f2f5fb"), x - 3.3, 4.4, z - 0.2, x + 3.3, 4.55, z + 0.2);
        for (const s of [-1, 1]) bx(b, col("#3a2a1a"), x + s * 1.6 - 0.02, 3.3, z - 0.05, x + s * 1.6 + 0.02, 4.1, z - 0.01); }
      plane(G, 3.6, 1.1, lam("archSign", () => ({ map: textTex("archSignT", 1024, 312, (g) => { g.fillStyle = "#5a3a22"; g.fillRect(0, 0, 1024, 312); g.strokeStyle = "#3a2418"; g.lineWidth = 16; g.strokeRect(8, 8, 1008, 296);
        for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(30,15,8,0.25)"; g.fillRect(0, 40 + i * 50, 1024, 3); }
        center(g, "TALES OF LAPLAND", 512, 112, 108, "#f8ecc8", 940, "serif"); center(g, "2027", 512, 228, 104, "#ffd060", 600, "serif"); }) })), AR[0], 2.85, AR[2] - 0.06, Math.PI);
      // the three-country signpost
      { const [x, , z] = SP; b.add(new THREE.CylinderGeometry(0.09, 0.1, 4.2, 8).translate(x, 2.1, z), col("#6a4428")); b.add(new THREE.SphereGeometry(0.7, 12, 8).scale(1, 0.4, 1).translate(x, 0, z), col("#f2f5fb"));
        b.add(new THREE.ConeGeometry(0.16, 0.25, 8).translate(x, 4.3, z), col("#f2f5fb")); }
      const arrow = (key: string, text: string, c: string, flip: boolean) => lam(key, () => ({ transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, map: textTex(key + "T", 768, 192, (g) => {
        g.save(); if (flip) { g.translate(768, 0); g.scale(-1, 1); }
        g.fillStyle = c; g.beginPath(); g.moveTo(12, 30); g.lineTo(620, 30); g.lineTo(756, 96); g.lineTo(620, 162); g.lineTo(12, 162); g.closePath(); g.fill(); g.strokeStyle = "#2a1a10"; g.lineWidth = 10; g.stroke(); g.restore();
        center(g, text, flip ? 420 : 340, 100, 92, "#fbf6e8", 540); }) }));
      plane(G, 1.7, 0.42, arrow("arNor", "NORWAY", "#b8282e", true), SP[0] - 0.62, 3.85, SP[2] - 0.12, Math.PI + 0.25);
      plane(G, 1.7, 0.42, arrow("arSwe", "SWEDEN", "#1e5a9a", false), SP[0] + 0.62, 3.35, SP[2] - 0.12, Math.PI - 0.3);
      plane(G, 1.7, 0.42, arrow("arFin", "FINLAND", "#2a4a8a", true), SP[0] - 0.62, 2.85, SP[2] - 0.12, Math.PI + 0.15);
      // Santa Claus Village
      { const [x, , z] = SC;
        const red = "#a8322a";
        cabin(b, G, G0, x, z + 15, 16, 10, 5, "snow", red); cabin(b, G, G0, x - 15, z + 5, 8, 7, 3.4, "snow", red); cabin(b, G, G0, x + 15, z + 5, 8, 7, 3.4, "snow", red);
        cabin(b, G, G0, x - 24, z - 5, 7, 6, 3, "snow", "#8a5a36"); cabin(b, G, G0, x + 24, z - 5, 7, 6, 3, "snow", red); cabin(b, G, G0, x - 8, z + 30, 8, 7, 3.4, "snow", red);
        for (const [tx, tz] of [[-5.5, 8.5], [5.5, 8.5], [-11, -1], [11, -1]] as const) { pine(b, x + tx, z + tz, 1.3); for (let k = 0; k < 9; k++) G0.push(glow(G, x + tx + Math.cos(k * 2.4) * (1.1 - k * 0.08), 1.2 + k * 0.42, z + tz + Math.sin(k * 2.4) * (1.1 - k * 0.08) - 0.3, 0.07, k % 3 ? [7, 2, 1.5] : [7, 6, 2])); }
        overlay(b, col("#1e4a9a"), x - 60, z - 6.15, x + 60, z - 5.85, 0.045); // the Arctic Circle line
        for (let k = -9; k <= 9; k++) { const lx = x + k * 4; bx(b, col("#2a2a30"), lx - 0.05, 0, z - 6.05, lx + 0.05, 2.4, z - 5.95); b.add(new THREE.SphereGeometry(0.16, 10, 8).translate(lx, 2.5, z - 6), col("#f4f0e0")); G0.push(glow(G, lx, 2.5, z - 6, 0.13, [7, 5.5, 2.4])); }
        bx(b, col("#2a2a30"), x - 3.6, 0, z - 6.4, x - 3.5, 2.2, z - 6.3); bx(b, col("#2a2a30"), x - 1.5, 0, z - 6.4, x - 1.4, 2.2, z - 6.3); }
      plane(G, 2.5, 0.95, lam("acSign", () => ({ map: textTex("acSignT", 1024, 390, (g) => { g.fillStyle = "#1e4a9a"; g.fillRect(0, 0, 1024, 390); g.strokeStyle = "#f4f0e0"; g.lineWidth = 14; g.strokeRect(14, 14, 996, 362);
        center(g, "ARCTIC CIRCLE", 512, 150, 128, "#ffffff", 920); center(g, "66° 33′ N", 512, 285, 92, "#ffd060", 700); }) })), SC[0] - 2.5, 1.7, SC[2] - 6.42, Math.PI);
      plane(G, 7.2, 1.0, lam("svSign", () => ({ map: textTex("svSignT", 2048, 284, (g) => { g.fillStyle = "#f4ecd8"; g.fillRect(0, 0, 2048, 284); g.strokeStyle = "#a8322a"; g.lineWidth = 18; g.strokeRect(10, 10, 2028, 264);
        center(g, "SANTA CLAUS VILLAGE", 1024, 146, 170, "#a8322a", 1900, "serif"); }) })), SC[0], 4.3, SC[2] + 9.88, Math.PI);
      // the sled trail and a snow bank behind it
      overlay(b, trackL, -260, TRZ - 2.6, 260, TRZ + 2.6, 0.04, 60, 1);
      { // the snow bank rises out of the ground with a smooth (tangent) foot, so no crease line forms where it meets the snow
        const g2 = new THREE.PlaneGeometry(520, 18, 8, 36).rotateX(-Math.PI / 2), P2 = g2.attributes.position;
        for (let i = 0; i < P2.count; i++) { const dz = P2.getZ(i) / 4.2; P2.setY(i, 2.0 * Math.exp(-dz * dz) - 0.02); }
        g2.computeVertexNormals(); g2.translate(0, 0, TRZ + 9); b.add(g2, snowL); }
      for (let i = 0; i < 80; i++) { const x = -200 + i * 5 + rr(i, 50) * 3; birch(b, x, TRZ - 9 - rr(i, 51) * 4, 0.8 + rr(i, 52) * 0.5); }
      // the campfire and kota
      { const [x, , z] = FC; const kw = lam("kotaW", () => ({ map: ctex("kotaT", 256, 256, (g) => { g.fillStyle = "#7a5232"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "rgba(40,20,10,0.4)" : "rgba(255,220,170,0.15)"; g.fillRect(i * 16, 0, 5, 256); } }) }));
        b.add(new THREE.ConeGeometry(3.2, 5.2, 8).translate(x, 2.6, z + 9), kw); b.add(new THREE.ConeGeometry(1.6, 1.4, 8).translate(x, 4.6, z + 9), col("#f2f5fb")); bx(b, col("#3a2418"), x - 0.5, 0, z + 5.95, x + 0.5, 1.6, z + 6.2);
        for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; b.add(new THREE.IcosahedronGeometry(0.18 + 0.04 * (k % 3), 0).scale(1.2, 0.7, 1).translate(x + Math.cos(a) * 0.75, 0.1, z + Math.sin(a) * 0.75), rock(k % 2 ? "#6a6a72" : "#58585e")); }
        b.add(new THREE.CircleGeometry(0.7, 18).rotateX(-Math.PI / 2).translate(x, 0.06, z), col("#2a1a14"));
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; b.add(new THREE.CylinderGeometry(0.2, 0.2, 2.0, 10).rotateZ(Math.PI / 2).rotateY(a).translate(x + Math.cos(a) * 2.2, 0.3, z + Math.sin(a) * 2.2), col("#6a4428")); }
        for (let k = 0; k < 9; k++) b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 8).rotateX(Math.PI / 2).translate(x + 3.4 + (k % 3) * 0.22, 0.12 + Math.floor(k / 3) * 0.2, z + 2), col("#8a6a48"));
        G0.push(glow(G, x, 0.4, z, 0.28, [5, 2.2, 0.6])); G0.push(glow(G, x + 0.6, 1.5, z + 5.9, 0.1, [7, 4.4, 1.8])); }
      // the Icehotel: a long snow-and-ice vault with a carved entrance, glowing blue inside
      { const [x, , z] = IH;
        const iceW = lam("iceWall", () => ({ side: THREE.DoubleSide, map: ctex("iceWallT", 512, 512, (g, r) => { g.fillStyle = "#e4eef8"; g.fillRect(0, 0, 512, 512); g.strokeStyle = "rgba(120,160,200,0.5)"; g.lineWidth = 3; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(512, i * 64); g.stroke(); for (let k = 0; k < 4; k++) { const xx = k * 128 + (i % 2) * 64; g.beginPath(); g.moveTo(xx, i * 64); g.lineTo(xx, i * 64 + 64); g.stroke(); } } for (let i = 0; i < 200; i++) { g.fillStyle = "rgba(255,255,255,0.6)"; g.fillRect(r() * 512, r() * 512, 3, 3); } }) }));
        b.add(new THREE.CylinderGeometry(4.6, 4.6, 32, 24, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 0, z + 16), iceW);
        b.add(new THREE.CylinderGeometry(4.6, 4.6, 0.4, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 0, z + 32), iceW);
        for (const s of [-1, 1]) bx(b, iceW, x + s * 1.2, 0, z - 1.2, x + s * 3.6, 4.0, z + 0.2); bx(b, iceW, x - 3.6, 3.0, z - 1.2, x + 3.6, 4.2, z + 0.2);
        for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.4, 0.5, 4.4, 10).translate(x + s * 1.4, 2.2, z - 1.35), iceW); }
        for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const pz = z + 4 + k * 5.5; const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.2, 8), glowM(0.7, 1.6, 2.4)); pl.position.set(x + s * 2.9, 1.6, pz); pl.layers.set(NOINK); G.add(pl); G0.push(pl); }
        { const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), glowM(1.4, 2.2, 3.0)); cr.position.set(x, 3.5, z + 15); cr.layers.set(NOINK); G.add(cr); G0.push(cr); }
        for (let k = 0; k < 10; k++) { const d2 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.7, 6), glowM(1.0, 1.8, 2.6)); d2.position.set(x + Math.cos(k * 0.63) * 0.9, 2.9, z + 15 + Math.sin(k * 0.63) * 0.9); d2.rotation.x = Math.PI; d2.layers.set(NOINK); G.add(d2); G0.push(d2); }
        bx(b, col("#c8e0f2"), x - 1.1, 0, z + 26, x + 1.1, 0.9, z + 29); b.add(new THREE.ConeGeometry(0.8, 3.2, 6).translate(x, 2.5, z + 29.4), lam("iceSc", () => ({ color: "#bfe0f4" })));
        bx(b, col("#9a7a5a"), x - 1.0, 0.9, z + 26.2, x + 1.0, 1.0, z + 28.8);
        const door = plane(G, 6.6, 4.2, glowM(0.9, 1.7, 2.6), x, 2.1, z + 31.7, Math.PI); door.layers.set(NOINK); G0.push(door);
        for (const s of [-1, 1]) G0.push(glow(G, x + s * 2.4, 2.3, z - 1.5, 0.14, [7, 4.4, 1.8])); }
      // the log hotel
      { const [x, , z] = LH; const logs = lam("logs#8a5a36", () => ({ color: "#8a5a36" }));
        bx(b, logs, x - 11, 0, z, x + 11, 7, z + 9, 3); const rf = col("#3a2a24"), sn = col("#f2f5fb");
        for (const s of [-1, 1]) { const g2 = new THREE.BoxGeometry(23.5, 0.3, 6.6); g2.rotateX(s * 0.75); g2.translate(x, 8.9, z + 4.5 - s * 2.3); b.add(g2, rf); const g3 = g2.clone().translate(0, 0.25, 0); b.add(g3, sn); }
        bx(b, col("#5a4a44"), x + 5, 9, z + 3, x + 6.2, 12.5, z + 4.2);
        for (let k = 0; k < 7; k++) for (const yy of [1.5, 4.6]) { const wx = x - 9 + k * 3; if (yy < 2 && k === 3) continue; const wpl = plane(G, 1.2, 1.4, glowM(2.8, 1.8, 0.8), wx, yy + 0.5, z - 0.02, Math.PI); wpl.layers.set(NOINK); G0.push(wpl); }
        bx(b, col("#4a2e1c"), x - 0.8, 0, z - 0.05, x + 0.8, 2.6, z + 0.05); bx(b, col("#6a4428"), x - 3, 2.8, z - 2.5, x + 3, 3.0, z); for (const s of [-1, 1]) bx(b, col("#6a4428"), x + s * 2.8 - 0.12, 0, z - 2.5, x + s * 2.8 + 0.12, 2.8, z - 2.2);
        for (const s of [-1, 1]) G0.push(glow(G, x + s * 1.4, 2.4, z - 0.2, 0.12, [7, 4.4, 1.8])); }
      b.build(G);
      G.position.set(...ARC); R.add(G); }

    // ==================== THE FJORDS (Kirkenes sea ice, Narvik cable car) ====================
    { const G = this.sets.fj, b = new Batch(), E = 1200;
      b.add(quad(V(-E, -0.3, 20), V(E, -0.3, 20), V(E, -0.3, -E), V(-E, -0.3, -E), 200, 200), seaL);
      b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, 20), V(-E, 0, 20), 240, 240), snowL);
      b.add(quad(V(-500, 0.0, 20), V(-40, 0.0, 20), V(-40, 0.0, -320), V(-500, 0.0, -320), 30, 24), iceL); // Kirkenes sea ice
      for (let k = 0; k < 16; k++) { const x = -480 + k * 70, zz = -360 - 30 * (k % 3); b.add(new THREE.ConeGeometry(70 + 20 * (k % 3), 110 + 40 * (k % 4), 7).translate(x, 40, zz), rock("#5a5e6a")); b.add(new THREE.ConeGeometry(36 + 10 * (k % 3), 60 + 22 * (k % 4), 7).translate(x, 40 + 55 + 20 * (k % 4) - 30 + 15, zz), col("#f2f5fb")); }
      // Narvik's mountain and the town
      b.add(new THREE.SphereGeometry(1, 30, 18, 0, Math.PI * 2, 0, Math.PI / 2).scale(160, 180, 170).translate(100, -40, 330), lam("mtnM", () => ({ map: ctex("mtnT", 512, 512, (g, r) => { g.fillStyle = "#e6ecf4"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { g.fillStyle = r() > 0.4 ? "rgba(40,70,60,0.55)" : "rgba(80,86,100,0.45)"; g.beginPath(); g.ellipse(r() * 512, 200 + r() * 312, 6 + r() * 14, 10 + r() * 24, 0, 0, 7); g.fill(); } }) })));
      for (let i = 0; i < 60; i++) { const x = 4 + (i % 12) * 12 + rr(i, 61) * 4, z = 26 + Math.floor(i / 12) * 10 + rr(i, 62) * 3; if (Math.hypot(x - NB[0], z - NB[2]) < 9) continue; const c = ["#c8323a", "#e8c050", "#f4f0e4", "#3a6a9a", "#7a9a5a"][i % 5];
        const w = 5 + rr(i, 63) * 2, hh = 4 + rr(i, 64) * 3; bx(b, col(c), x, 0, z, x + w, hh, z + 6); const rf = new THREE.CylinderGeometry(3.6, 3.6, w + 0.4, 3, 1).rotateZ(Math.PI / 2).scale(1, 0.55, 1).translate(x + w / 2, hh + 0.9, z + 3); b.add(rf, col("#f2f5fb")); }
      bx(b, col("#e8e4dc"), NB[0] - 4, 0, NB[2] - 3, NB[0] + 4, NB[1] + 3, NB[2] + 4); bx(b, col("#c8323a"), NB[0] - 4.2, NB[1] + 3, NB[2] - 3.2, NB[0] + 4.2, NB[1] + 3.6, NB[2] + 4.2);
      bx(b, col("#e8e4dc"), NT[0] - 5, NT[1] - 4, NT[2] - 3, NT[0] + 5, NT[1] + 3.5, NT[2] + 6);
      { const a = V(...NB), c = V(...NT), d = c.clone().sub(a), L = d.length(); const geo = new THREE.CylinderGeometry(0.06, 0.06, L, 5); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); geo.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); b.add(geo, col("#2a2a2a")); b.add(geo.clone().translate(0.9, 0, 0), col("#2a2a2a"));
        for (const u of [0.3, 0.62]) { const p = a.clone().lerp(c, u); bx(b, col("#9aa0aa"), p.x - 0.4, p.y - 40, p.z - 0.4, p.x + 0.4, p.y - 0.6, p.z + 0.4); bx(b, col("#9aa0aa"), p.x - 1.6, p.y - 0.8, p.z - 0.3, p.x + 2.4, p.y - 0.4, p.z + 0.3); } }
      for (let i = 0; i < 500; i++) { const x = (rr(i, 71) - 0.5) * 700, z = 60 + rr(i, 72) * 500; if (Math.abs(x - 80) < 20 && z < 260) continue; if (z < 80 && x > -10 && x < 170) continue; pine(b, x, z, 1 + rr(i, 73)); }
      // Kirkenes: the ice hole, a lavvu tent, a snowmobile trail
      { const [x, , z] = KC; b.add(new THREE.CircleGeometry(0.85, 22).rotateX(-Math.PI / 2).translate(x, 0.05, z + 0.6), col("#0e2236"));
        for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; b.add(new THREE.BoxGeometry(0.4, 0.22, 0.3).rotateY(a).translate(x + Math.cos(a) * 1.0, 0.1, z + 0.6 + Math.sin(a) * 1.0), lam("iceChunk", () => ({ color: "#d8eaf6" }))); }
        b.add(new THREE.ConeGeometry(2.4, 4.2, 9).translate(x - 7, 2.1, z + 6), col("#c8a070")); bx(b, col("#3a2418"), x - 7.4, 0, z + 3.75, x - 6.6, 1.4, z + 3.85);
        overlay(b, trackL, x - 60, z - 1.8, x + 30, z - 0.6, 0.05, 12, 1); }
      b.build(G);
      G.position.set(...FJ); R.add(G); }

    // ==================== THE CITIES (Helsinki, Oslo, the shopping street) ====================
    { const G = this.sets.city, b = new Batch(), E = 900;
      b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 300, 300), snowL);
      const white = col("#f4f2ec"), green = col("#3a9a7a"), gold = col("#e8c050");
      // Helsinki: the paved square, the white cathedral up the long steps, green domes
      { const [x, , z] = HEL; overlay(b, pave, x - 40, z - 34, x + 40, z + 22, 0.04, 26, 18);
        for (let k = 0; k < 12; k++) bx(b, col(k % 2 ? "#e8e6e0" : "#d8d6d0"), x - 22, 0, z + 22 + k, x + 22, (k + 1) * 0.6, z + 60);
        bx(b, white, x - 15, 7.2, z + 36, x + 15, 24, z + 64);
        for (let k = -2; k <= 2; k++) b.add(new THREE.CylinderGeometry(0.75, 0.85, 10, 14).translate(x + k * 3.2, 12.2, z + 35), white);
        { const tri = new THREE.BufferGeometry(); tri.setAttribute("position", new THREE.Float32BufferAttribute([x - 9, 17.2, z + 34, x + 9, 17.2, z + 34, x, 21.5, z + 34], 3)); tri.setIndex([0, 2, 1, 0, 1, 2]); tri.computeVertexNormals(); b.add(tri, white); bx(b, white, x - 9, 17.2, z + 34, x + 9, 17.6, z + 36); bx(b, white, x - 9, 21, z + 34, x + 9, 24, z + 36); }
        b.add(new THREE.CylinderGeometry(7, 7, 6, 24).translate(x, 27, z + 50), white); for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; b.add(new THREE.CylinderGeometry(0.35, 0.35, 5, 8).translate(x + Math.cos(a) * 7.2, 27, z + 50 + Math.sin(a) * 7.2), white); }
        b.add(new THREE.SphereGeometry(7.6, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1).translate(x, 30, z + 50), green); b.add(new THREE.CylinderGeometry(1.2, 1.4, 2.4, 12).translate(x, 39.6, z + 50), white); b.add(new THREE.SphereGeometry(1.1, 12, 8).translate(x, 41.6, z + 50), green); b.add(new THREE.ConeGeometry(0.2, 1.6, 6).translate(x, 43.2, z + 50), gold);
        for (const [dx, dz] of [[-11, 38], [11, 38], [-11, 62], [11, 62]] as const) { b.add(new THREE.CylinderGeometry(2.2, 2.2, 3, 12).translate(x + dx, 25.5, z + dz), white); b.add(new THREE.SphereGeometry(2.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(x + dx, 27, z + dz), green); b.add(new THREE.ConeGeometry(0.15, 1.2, 6).translate(x + dx, 30, z + dz), gold); }
        for (const s of [-1, 1]) { const m = lam("senate" + s, () => ({ map: facadeHD("senF" + s, 30, 14, { wall: "#e8d8a8", shutter: "#5a6a7a", door: true }) })); bx(b, col("#e8d8a8"), s > 0 ? x + 42 : x - 72, 0, z - 40, s > 0 ? x + 72 : x - 42, 14, z + 30);
          b.add(s > 0 ? quad(V(x + 41.99, 0, z - 40), V(x + 41.99, 0, z + 30), V(x + 41.99, 14, z + 30), V(x + 41.99, 14, z - 40), 2, 1) : quad(V(x - 41.99, 0, z + 30), V(x - 41.99, 0, z - 40), V(x - 41.99, 14, z - 40), V(x - 41.99, 14, z + 30), 2, 1), m); }
        bx(b, col("#9a9890"), x - 13.6, 0, z + 6.4, x - 10.4, 3.2, z + 9.6); b.add(new THREE.CylinderGeometry(0.9, 1.0, 2.6, 10).translate(x - 12, 4.5, z + 8), col("#5a6a5a")); b.add(new THREE.SphereGeometry(0.6, 10, 8).translate(x - 12, 6.2, z + 8), col("#5a6a5a"));
        overlay(b, col("#8a8a92"), x - 200, z - 21.4, x + 200, z - 21.2, 0.05); overlay(b, col("#8a8a92"), x - 200, z - 19.9, x + 200, z - 19.7, 0.05);
        for (let k = 0; k < 8; k++) { const px = x - 36 + k * 10; bx(b, col("#3a3a40"), px - 0.08, 0, z - 23, px + 0.08, 6.5, z - 22.8); } }
      // Oslo: the Royal Palace
      { const [x, , z] = PAL; const cream = col("#ecdcaa"); bx(b, cream, x - 36, 0, z + 30, x + 36, 16, z + 50); bx(b, cream, x - 36, 0, z + 20, x - 26, 14, z + 30); bx(b, cream, x + 26, 0, z + 20, x + 36, 14, z + 30);
        for (let k = -3; k <= 3; k++) b.add(new THREE.CylinderGeometry(0.7, 0.8, 12, 14).translate(x + k * 2.6, 6, z + 28.5), white); bx(b, white, x - 9.5, 12, z + 27.5, x + 9.5, 14, z + 30); bx(b, col("#d8c890"), x - 37, 16, z + 29.5, x + 37, 17, z + 50.5);
        for (let r2 = 0; r2 < 2; r2++) for (let k = -12; k <= 12; k++) { if (Math.abs(k) < 4 && r2 === 0) continue; bx(b, col("#4a5a6a"), x + k * 2.6 - 0.6, 3 + r2 * 6, z + 29.97, x + k * 2.6 + 0.6, 5.6 + r2 * 6, z + 30.0); }
        bx(b, col("#2a2a30"), x - 0.2, 17, z + 40, x + 0.2, 22, z + 40.4); bx(b, col("#c8323a"), x + 0.2, 20.4, z + 40.1, x + 2.6, 22, z + 40.2);
        bx(b, col("#e8e0c8"), x + 7, 0, z + 21, x + 9.4, 2.8, z + 23); b.add(new THREE.ConeGeometry(1.8, 1.0, 4).rotateY(Math.PI / 4).translate(x + 8.2, 3.3, z + 22), col("#2a4a3a"));
        for (let i = 0; i < 30; i++) birch(b, x - 60 + rr(i, 80) * 120, z - 30 - rr(i, 81) * 40, 1.2); }
      // Akershus Fortress: stone walls, round towers, green copper roofs
      { const [x, , z] = AKE; const stone = lam("akSt", () => { const t = stoneHD("akT", ["#a8a49a", "#9a968c", "#b4b0a6", "#8e8a80"], "#6a665e"); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
        b.add(new THREE.CylinderGeometry(26, 30, 6, 10).translate(x, 3, z + 40), rock("#7a786e"));
        bx(b, stone, x - 30, 6, z + 22, x + 30, 18, z + 30, 3); bx(b, stone, x - 14, 6, z + 30, x + 14, 26, z + 44, 3);
        for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(5, 5.4, 22, 16).translate(x + s * 30, 13, z + 26), stone); b.add(new THREE.ConeGeometry(6, 8, 16).translate(x + s * 30, 28, z + 26), green); }
        { const rf = new THREE.CylinderGeometry(8, 8, 28.4, 3, 1).rotateZ(Math.PI / 2).scale(1, 0.7, 1).translate(x, 29.5, z + 37); b.add(rf, green); }
        for (let k = -14; k <= 14; k += 2) bx(b, stone, x + k - 0.6, 18, z + 21.6, x + k + 0.6, 19.4, z + 23); }
      // the Opera House: white sloping roof rising out of the water, the glass foyer and fly tower
      { const [x, , z] = OPE; b.add(quad(V(x - 80, -0.5, z - 4), V(x + 80, -0.5, z - 4), V(x + 80, -0.5, z - 120), V(x - 80, -0.5, z - 120), 20, 14), seaL);
        const marble = col("#f6f6f2"); const sl = new THREE.BufferGeometry(); sl.setAttribute("position", new THREE.Float32BufferAttribute([x - 30, -0.4, z - 4, x + 30, -0.4, z - 4, x + 30, 10, z + 40, x - 30, 10, z + 40], 3)); sl.setIndex([0, 2, 1, 0, 3, 2]); sl.computeVertexNormals(); b.add(sl, marble);
        bx(b, marble, x - 30, 0, z + 40, x + 30, 10, z + 70); bx(b, col("#9ab8d0"), x - 16, 10, z + 44, x + 16, 20, z + 60); bx(b, col("#d8dce2"), x - 6, 20, z + 50, x + 6, 32, z + 62);
        for (let k = 0; k < 6; k++) bx(b, col("#e6e6e0"), x - 30, -0.4 + (k + 1) * 1.6, z - 4 + (k + 1) * 7.3 - 0.2, x + 30, -0.4 + (k + 1) * 1.6 + 0.05, z - 4 + (k + 1) * 7.3); }
      // Vigeland Park: the monolith on its stepped platform, granite figures, hedges
      { const [x, , z] = VIG; const gran = lam("granite", () => ({ map: ctex("granT", 256, 256, (g, r) => { g.fillStyle = "#a8a6a0"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { g.fillStyle = r() > 0.5 ? "rgba(70,70,70,0.5)" : "rgba(230,228,220,0.5)"; g.fillRect(r() * 256, r() * 256, 2, 2); } }) }));
        for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(14 - k * 3, 14 - k * 3, 0.6, 24).translate(x, 0.3 + k * 0.6, z + 12), gran);
        { const mono = new THREE.CylinderGeometry(1.3, 1.7, 17, 16, 12); const p = mono.attributes.position; for (let i = 0; i < p.count; i++) { const yy = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.12 * Math.sin(a * 5 + yy * 1.3) + 0.08 * Math.sin(a * 9 - yy * 2.1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } mono.computeVertexNormals(); mono.translate(x, 2.4 + 8.5, z + 12); b.add(mono, gran); }
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.add(new THREE.SphereGeometry(1, 10, 8).scale(0.9, 1.4, 0.9).translate(x + Math.cos(a) * 9, 3.4, z + 12 + Math.sin(a) * 9), gran); }
        for (const s of [-1, 1]) bx(b, col("#2a5a3a"), x + s * 6 - 0.7, 0, z - 30, x + s * 6 + 0.7, 1.4, z - 2); }
      // the shopping street: facades both sides, glowing shop windows, light strings
      { const [x, , z] = SHOP; overlay(b, pave, x - 7, z - 60, x + 7, z + 60, 0.04, 6, 40);
        const fac = [["#e8b8a0", "#3a4a6a"], ["#b8d8c8", "#5a3a2a"], ["#f0d890", "#2a4a3a"], ["#c8c8e0", "#6a3a3a"], ["#e8d8b8", "#4a3a2a"]];
        for (const s of [-1, 1]) for (let k = 0; k < 10; k++) { const z0 = z - 60 + k * 12, hgt = 14 + 4 * ((k + (s > 0 ? 1 : 0)) % 3), [w2, sh] = fac[(k + (s > 0 ? 2 : 0)) % 5];
          const m = lam("shf" + s + k, () => ({ map: facadeHD("shf" + s + k, 12, hgt, { wall: w2, shutter: sh, door: true }) }));
          bx(b, col(w2), s > 0 ? x + 7 : x - 19, 0, z0, s > 0 ? x + 19 : x - 7, hgt, z0 + 12);
          b.add(s > 0 ? quad(V(x + 6.99, 0, z0), V(x + 6.99, 0, z0 + 12), V(x + 6.99, hgt, z0 + 12), V(x + 6.99, hgt, z0), 1, 1) : quad(V(x - 6.99, 0, z0 + 12), V(x - 6.99, 0, z0), V(x - 6.99, hgt, z0), V(x - 6.99, hgt, z0 + 12), 1, 1), m);
          const wpl = plane(G, 4.5, 2.2, glowM(2.6, 1.9, 1.1), x + s * 6.95, 1.5, z0 + 6, s > 0 ? -Math.PI / 2 : Math.PI / 2); wpl.layers.set(NOINK); G0.push(wpl);
          bx(b, col(["#c8323a", "#2a7a5a", "#e8a030", "#2a5aa8"][k % 4]), s > 0 ? x + 5.6 : x - 7, 3.0, z0 + 3, s > 0 ? x + 7 : x - 5.6, 3.15, z0 + 9); }
        for (let k = 0; k < 10; k++) for (let j = 0; j < 9; j++) G0.push(glow(G, x - 6 + j * 1.5, 6.2 - 0.5 * Math.sin((j / 8) * Math.PI), z - 54 + k * 12, 0.08, [7, 5.5, 2.6])); }
      b.build(G);
      G.position.set(...CITY); R.add(G); }

    // ==================== CEBU AIRPORT ====================
    { const G = this.sets.air, b = new Batch(), E = 600;
      b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 100, 100), grassL);
      overlay(b, asphalt, -E, -26, E, 6, 0.04, 160, 8); // apron
      overlay(b, asphalt, -E, -48, E, -32, 0.04, 160, 4); // runway
      for (let x = -E; x < E; x += 12) bx(b, col("#f4f4f0"), x, 0.04, -40.25, x + 6, 0.07, -39.75);
      const term = lam("termGlass", () => ({ map: windowsTex("termW", "#d8dce2", "#5a8ab8", 8, 3) }));
      bx(b, col("#d8dce2"), -26, 0, 10, 26, 10, 26); b.add(quad(V(26, 0, 9.99), V(-26, 0, 9.99), V(-26, 10, 9.99), V(26, 10, 9.99), 5, 1), term);
      bx(b, col("#f0f0f0"), -28, 6.4, 3, 28, 6.8, 10); for (let x = -24; x <= 24; x += 6) bx(b, col("#b8bcc4"), x - 0.15, 0, 3.6, x + 0.15, 6.4, 3.9);
      b.add(new THREE.CylinderGeometry(1.6, 2.2, 22, 12).translate(38, 11, 22), col("#e8e6e0")); b.add(new THREE.CylinderGeometry(3.6, 3.0, 3, 12).translate(38, 23.5, 22), glass2()); b.add(new THREE.CylinderGeometry(3.8, 3.8, 0.5, 12).translate(38, 25.2, 22), col("#e8e6e0"));
      for (let i = 0; i < 12; i++) palm(b, -30 + i * 5.5 + (i % 2), 2.0 - (i % 2) * 0.6, 1.0 + 0.15 * (i % 3), 0.2 + 0.1 * (i % 2));
      for (let i = 0; i < 14; i++) palm(b, -120 + i * 18, -60 - (i % 2) * 6, 1.4);
      for (let k = 0; k < 8; k++) b.add(new THREE.ConeGeometry(80, 40 + 14 * (k % 3), 7).translate(-350 + k * 100, -6, 260), col(["#5a8a5a", "#4a7a52"][k % 2]));
      for (let i = 0; i < 4; i++) { bx(b, col("#e8a030"), 18 + i * 3, 0, -6, 20 + i * 3, 1.4, -4.6); }
      b.build(G);
      G.position.set(...AIR); R.add(G); }

    // ==================== ABOVE THE CLOUDS ====================
    { const G = this.sets.sky, b = new Batch();
      const cw = col("#f6f2f0"), cw2 = col("#e8e2ea");
      for (let i = 0; i < 520; i++) { const x = (rr(i, 90) - 0.5) * 1600, z = (rr(i, 91) - 0.5) * 1600, r = 16 + rr(i, 92) * 34; b.add(new THREE.SphereGeometry(1, 12, 8).scale(r * 1.4, r * 0.5, r).translate(x, -8 + rr(i, 93) * 10, z), i % 3 ? cw : cw2); }
      for (let i = 0; i < 30; i++) { const a = rr(i, 94) * Math.PI * 2, d = 300 + rr(i, 95) * 500, r = 40 + rr(i, 96) * 50; b.add(new THREE.SphereGeometry(1, 14, 10).scale(r, r * 0.9, r).translate(Math.cos(a) * d, 10 + r * 0.4, Math.sin(a) * d), cw); }
      b.build(G, false);
      G.position.set(...SKY); R.add(G); }

    // ==================== THE AGENCY OFFICE ====================
    { const G = this.sets.office, b = new Batch(), w = new Batch();
      room(w, lam("offWall", () => ({ map: ctex("offWallT", 512, 512, (g) => { g.fillStyle = "#f0e0c0"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#e0c898"; for (let i = 0; i < 16; i++) g.fillRect(i * 32, 0, 4, 512); g.fillStyle = "#8a5a3a"; g.fillRect(0, 440, 512, 72); }) })), lam("offFloor", () => ({ map: planksHD() })), "#6a4a30", 4.2);
      bx(b, col("#7a4a2a"), -1.4, 0.8, 1.9, 1.6, 0.88, 3.1); bx(b, col("#5a3420"), -1.4, 0, 2.95, 1.6, 0.8, 3.1); for (const x of [-1.35, 1.55]) bx(b, col("#5a3420"), x - 0.05, 0, 1.9, x + 0.05, 0.8, 3.1);
      bx(b, col("#2a2a30"), 0.3, 0.88, 2.75, 0.9, 1.3, 2.8); bx(b, col("#3a6aa8"), 0.33, 0.92, 2.74, 0.87, 1.27, 2.745);
      b.add(new THREE.SphereGeometry(0.22, 16, 12).translate(-1.0, 1.18, 2.85), lam("globe", () => ({ map: ctex("globeT", 256, 128, (g, r) => { g.fillStyle = "#3a7ac8"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#5aa84a"; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(r() * 256, 30 + r() * 70, 12 + r() * 26, 8 + r() * 20, r() * 3, 0, 7); g.fill(); } }) })));
      bx(b, col("#c8a040"), -1.02, 0.88, 2.83, -0.98, 0.98, 2.87);
      for (let s2 = 0; s2 < 3; s2++) { bx(b, col("#6a4428"), 3.2, 0.6 + s2 * 0.7, 5.5, 6.6, 0.66 + s2 * 0.7, 5.95); for (let k = 0; k < 9; k++) bx(b, col(["#c8323a", "#2a7a5a", "#e8a030", "#3a5aa8"][(k + s2) % 4]), 3.3 + k * 0.36, 0.66 + s2 * 0.7, 5.6, 3.55 + k * 0.36, 1.05 + s2 * 0.7 + 0.08 * (k % 2), 5.9); }
      b.add(new THREE.CylinderGeometry(0.3, 0.25, 0.6, 12).translate(-5.8, 0.3, 5.2), col("#b8643a")); b.add(new THREE.IcosahedronGeometry(0.7, 1).scale(1, 1.4, 1).translate(-5.8, 1.4, 5.2), col("#3a8a3a"));
      for (const dx of [-0.5, 0.5]) bx(b, col("#5a3a22"), -2.6 + dx - 0.04, 0, 3.4, -2.6 + dx + 0.04, 2.1, 3.5); bx(b, col("#5a3a22"), -2.64, 0, 3.6, -2.56, 1.9, 3.95);
      bx(b, col("#2a2a30"), -0.2, 0, 0.9, 0.6, 0.5, 1.5); bx(b, col("#2a2a30"), -0.2, 0.5, 0.85, 0.6, 1.2, 0.95);
      b.add(new THREE.SphereGeometry(0.13, 12, 10).translate(1.3, 1.01, 2.7), lam("globeSn", () => ({ color: "#d8ecf8" }))); bx(b, col("#6a4428"), 1.2, 0.88, 2.6, 1.4, 0.92, 2.8);
      w.build(G, false); b.build(G);
      const posters: [string, (g: CanvasRenderingContext2D) => void, number][] = [
        ["pAur", (g) => { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#0c1440"); gr.addColorStop(1, "#1e3a5a"); g.fillStyle = gr; g.fillRect(0, 0, 384, 512); for (let i = 0; i < 5; i++) { g.strokeStyle = i % 2 ? "rgba(80,255,150,0.7)" : "rgba(160,90,240,0.5)"; g.lineWidth = 26; g.beginPath(); g.moveTo(0, 140 + i * 30); g.bezierCurveTo(120, 60 + i * 30, 260, 220 + i * 20, 384, 110 + i * 30); g.stroke(); } g.fillStyle = "#f2f5fb"; g.fillRect(0, 420, 384, 92); g.fillStyle = "#1e3a2a"; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(20 + k * 64, 430); g.lineTo(44 + k * 64, 330); g.lineTo(68 + k * 64, 430); g.fill(); } }, -4.4],
        ["pDeer", (g) => { g.fillStyle = "#cfe0ee"; g.fillRect(0, 0, 384, 512); g.fillStyle = "#6a4a32"; g.beginPath(); g.ellipse(200, 330, 100, 50, 0, 0, 7); g.fill(); g.fillRect(120, 360, 14, 90); g.fillRect(270, 360, 14, 90); g.beginPath(); g.ellipse(300, 250, 34, 26, -0.4, 0, 7); g.fill(); g.strokeStyle = "#4a3222"; g.lineWidth = 8; g.beginPath(); g.moveTo(296, 228); g.lineTo(270, 150); g.lineTo(240, 130); g.moveTo(270, 150); g.lineTo(300, 120); g.stroke(); }, 4.4],
      ];
      for (const [key, draw, x] of posters) plane(G, 1.15, 1.55, lam(key, () => ({ map: posterTex(key + "T", draw) })), x, 2.55, 5.98, Math.PI);
      const win = plane(G, 2.4, 1.6, glowM(1.2, 1.6, 2.4), 6.98, 2.4, 0.5, -Math.PI / 2); win.layers.set(NOINK);
      for (const [x, z] of [[-1.2, 2.9], [3.8, 3.6]] as const) { glow(G, x, 1.55, z, 0.12, [7, 4.8, 2.2]); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.26, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#2a5a3a", side: THREE.DoubleSide })); sh.position.set(x, 1.66, z); G.add(sh); }
      for (const x of [-3, 0, 3]) glow(G, x, 4.0, 1.0, 0.14, [6, 4.6, 2.6]);
      G.position.set(...OFF); R.add(G); }

    // ==================== THE WOODEN HUT (sauna corner, dining table) ====================
    { const G = this.sets.hut, b = new Batch(), w = new Batch();
      const wood = lam("hutWall", () => ({ map: ctex("hutWallT", 512, 512, (g, r) => { g.fillStyle = "#b8804a"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "rgba(90,50,20,0.25)" : "rgba(255,220,170,0.15)"; g.fillRect(0, i * 32, 512, 30); g.fillStyle = "rgba(60,30,10,0.5)"; g.fillRect(0, i * 32 + 30, 512, 2); } for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(90,50,20,0.4)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 6, 3, 0, 0, 7); g.fill(); } }) }));
      room(w, wood, lam("offFloor", () => ({ map: planksHD() })), "#5a3a22", 3.6);
      bx(w, wood, -1.15, 0, -9, -0.95, 3.6, 6); // the partition: sauna to the left (x < -1)
      // sauna: two bench tiers, the stove with stones, a small window
      const bench = col("#d8a868");
      bx(b, bench, -7, 0.45, 3.6, -1.2, 0.55, 6); bx(b, bench, -7, 1.05, 4.8, -1.2, 1.15, 6); bx(b, col("#a87848"), -7, 0, 3.6, -1.2, 0.45, 3.7); bx(b, col("#a87848"), -7, 0.55, 4.75, -1.2, 1.05, 4.85);
      bx(b, col("#2a2a2e"), -5.3, 0, 1.0, -3.9, 0.9, 2.2); bx(b, col("#3a3a40"), -5.4, 0.9, 0.9, -3.8, 1.0, 2.3);
      for (let k = 0; k < 18; k++) b.add(new THREE.IcosahedronGeometry(0.14 + 0.04 * (k % 3), 0).translate(-5.15 + (k % 6) * 0.22, 1.08 + Math.floor(k / 6) * 0.1, 1.15 + Math.floor(k / 6) * 0.32 + (k % 2) * 0.05), rock(k % 2 ? "#6a6a70" : "#58585e"));
      b.add(new THREE.CylinderGeometry(0.22, 0.18, 0.32, 12).translate(-3.3, 0.16, 1.6), col("#a87848"));
      G0.push(glow(G, -4.6, 0.5, 0.95, 0.16, [6, 2.2, 0.6]));
      { const wpl = plane(G, 0.8, 0.6, glowM(1.2, 1.6, 2.4), -6.98, 2.0, 2.4, Math.PI / 2); wpl.layers.set(NOINK); }
      glow(G, -3.0, 2.9, 5.85, 0.14, [6, 3.6, 1.4]);
      // dining: a long table, benches, a pendant lamp, a window onto the snow, antlers, a shelf
      bx(b, col("#7a4a2a"), 1.6, 0.76, 1.7, 4.0, 0.84, 2.9); for (const [dx, dz] of [[1.7, 1.8], [3.9, 1.8], [1.7, 2.8], [3.9, 2.8]] as const) bx(b, col("#5a3420"), dx - 0.05, 0, dz - 0.05, dx + 0.05, 0.76, dz + 0.05);
      bx(b, col("#6a4428"), 1.6, 0.42, 3.15, 4.0, 0.5, 3.5); bx(b, col("#6a4428"), 1.6, 0.42, 1.1, 4.0, 0.5, 1.45);
      bx(b, col("#c8323a"), 1.7, 0.84, 2.05, 3.9, 0.845, 2.55);
      bx(b, col("#2a2a30"), 2.78, 2.0, 2.28, 2.82, 3.6, 2.32); b.add(new THREE.ConeGeometry(0.32, 0.3, 14, 1, true).translate(2.8, 1.9, 2.3), lam("shadeR", () => ({ color: "#2a5a3a", side: THREE.DoubleSide })));
      G0.push(glow(G, 2.8, 1.8, 2.3, 0.1, [7, 4.8, 2.2]));
      { const wpl = plane(G, 1.8, 1.3, glowM(1.1, 1.5, 2.4), 6.98, 1.8, 2.2, -Math.PI / 2); wpl.layers.set(NOINK); }
      bx(b, col("#6a4428"), 3.0, 1.6, 5.7, 6.4, 1.66, 5.98); for (let k = 0; k < 7; k++) b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 8).translate(3.3 + k * 0.45, 1.81, 5.85), col(["#c8323a", "#e8a030", "#2a7a5a", "#f4f0e4"][k % 4]));
      { const ant = col("#d8c8a8"); bx(b, col("#6a4428"), 2.6, 2.5, 5.9, 3.0, 2.8, 6); for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.03, 0.04, 0.8, 5).rotateZ(s * 0.6).translate(2.8 + s * 0.3, 3.0, 5.92), ant); b.add(new THREE.CylinderGeometry(0.02, 0.03, 0.4, 5).rotateZ(-s * 0.4).translate(2.8 + s * 0.55, 3.35, 5.92), ant); } }
      w.build(G, false); b.build(G);
      G.position.set(...HUT); R.add(G); }

    // ==================== THE STOREFRONT STREET (Cebu) ====================
    { const G = this.sets.front, b = new Batch(), E = 500;
      b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 250, 250), asphalt);
      bx(b, col("#c8c0b4"), -E, 0, 3.0, E, 0.18, 6.0); bx(b, col("#f4f0e8"), -E, 0.04, -0.15, E, 0.07, 0.15);
      for (let x = -E; x < E; x += 6) bx(b, col("#f4f0e8"), x, 0.04, -6.1, x + 3, 0.07, -5.9);
      bx(b, col("#f4ead4"), -6, 0, 6, 6, 7.5, 14); bx(b, col("#2a8a8a"), -6.2, 3.0, 4.6, 6.2, 3.2, 6.0);
      bx(b, glass2(), -5, 0.18, 5.96, -1.0, 2.9, 6.0); bx(b, glass2(), 1.0, 0.18, 5.96, 5, 2.9, 6.0); bx(b, col("#3a5a6a"), -0.9, 0.18, 5.95, 0.9, 2.8, 6.0);
      const fac = [["#e8b8a0", "#3a4a6a"], ["#b8d8c8", "#5a3a2a"], ["#f0d890", "#2a4a3a"], ["#c8c8e0", "#6a3a3a"]];
      for (let k = -5; k <= 5; k++) { if (k === 0) continue; const x0 = k * 12 - 6, hgt = 6 + 3 * ((k + 7) % 3), [w2, sh] = fac[(k + 8) % 4];
        const m = lam("ffac" + k, () => ({ map: facadeHD("ff" + k, 12, hgt, { wall: w2, shutter: sh, door: true }) }));
        bx(b, col(w2), x0, 0, 6, x0 + 12, hgt, 14); b.add(quad(V(x0 + 12, 0, 5.99), V(x0, 0, 5.99), V(x0, hgt, 5.99), V(x0 + 12, hgt, 5.99)), m); }
      for (let k = -5; k <= 5; k++) { const x0 = k * 12 - 6, hgt = 7 + 2 * ((k + 9) % 3); const m = lam("ffacS" + k, () => ({ map: facadeHD("fs" + k, 12, hgt, { wall: fac[(k + 9) % 4][0], shutter: fac[(k + 9) % 4][1], door: true }) }));
        bx(b, col(fac[(k + 9) % 4][0]), x0, 0, -22, x0 + 12, hgt, -14); b.add(quad(V(x0, 0, -13.99), V(x0 + 12, 0, -13.99), V(x0 + 12, hgt, -13.99), V(x0, hgt, -13.99)), m); }
      bx(b, col("#c8c0b4"), -E, 0, -14, E, 0.18, -11);
      for (const x of [-9, 9, 21, -21]) palm(b, x, 4.6, 0.95, 0.12);
      for (const x of [-30, -6.5, 18, 42]) { bx(b, col("#6a5a4a"), x - 0.12, 0, 3.3, x + 0.12, 9, 3.6); bx(b, col("#6a5a4a"), x - 0.8, 8.4, 3.35, x + 0.8, 8.55, 3.55); }
      for (const y of [8.6, 8.9]) { const g2 = new THREE.CylinderGeometry(0.02, 0.02, 72, 4).rotateZ(Math.PI / 2).translate(6, y, 3.45); b.add(g2, col("#1e1e1e")); }
      for (let k = 0; k < 6; k++) b.add(new THREE.ConeGeometry(60, 30 + 8 * (k % 2), 7).translate(-250 + k * 100, -5, 220), col("#5a8a5a"));
      b.build(G);
      plane(G, 11.4, 1.5, lam("agSign", () => ({ map: ctex("agSignT", 2048, 270, (g) => { g.fillStyle = "#1e5a8a"; g.fillRect(0, 0, 2048, 270); g.fillStyle = "#f8c830"; g.fillRect(0, 0, 2048, 18); g.fillRect(0, 252, 2048, 18);
        g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle"; let px = 130; g.font = `bold ${px}px sans-serif`; const t = "Biyahe' ta Bai Travel and Tours"; const tw2 = g.measureText(t).width; if (tw2 > 1900) { px = Math.floor(px * 1900 / tw2); g.font = `bold ${px}px sans-serif`; } g.fillText(t, 1024, 142); }) })), 0, 4.6, 5.94, Math.PI);
      plane(G, 1.6, 2.0, lam("agPostL1", () => ({ map: posterTex("agPL1", (g) => { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#0c1440"); gr.addColorStop(1, "#1e3a5a"); g.fillStyle = gr; g.fillRect(0, 0, 384, 512); for (let i = 0; i < 4; i++) { g.strokeStyle = "rgba(80,255,150,0.7)"; g.lineWidth = 24; g.beginPath(); g.moveTo(0, 150 + i * 34); g.bezierCurveTo(120, 70 + i * 30, 260, 230 + i * 20, 384, 120 + i * 30); g.stroke(); } g.fillStyle = "#f2f5fb"; g.fillRect(0, 420, 384, 92); }) })), -3.0, 1.6, 5.9, Math.PI);
      plane(G, 1.6, 2.0, lam("agPostL2", () => ({ map: posterTex("agPL2", (g) => { g.fillStyle = "#cfe0ee"; g.fillRect(0, 0, 384, 512); g.fillStyle = "#a8322a"; g.fillRect(70, 240, 240, 170); g.fillStyle = "#3a2a24"; g.beginPath(); g.moveTo(50, 250); g.lineTo(190, 140); g.lineTo(330, 250); g.fill(); g.fillStyle = "#f2f5fb"; g.fillRect(0, 410, 384, 102); g.fillStyle = "#ffd060"; g.fillRect(170, 320, 44, 90); }) })), 3.0, 1.6, 5.9, Math.PI);
      G.position.set(...FRONT); R.add(G); }

    // ---- night sky: moon, stars, aurora curtains ----
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 1.9), fog: false })); this.moon.layers.set(NOINK); R.add(this.moon);
    const sp: number[] = [];
    for (let i = 0; i < 900; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12345.678) % 1; const az = Math.abs(u) * Math.PI * 2, el = 0.08 + Math.abs(v) * 1.4; sp.push(Math.cos(el) * Math.cos(az) * 900, Math.sin(el) * 900, Math.cos(el) * Math.sin(az) * 900); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: starTex(), color: new THREE.Color(2.2, 2.2, 2.4), size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
    for (const [ang, dist, y0, seed] of [[-0.42, 230, 40, 1.3], [0.05, 300, 55, 4.7], [0.5, 260, 45, 9.1], [-0.05, 380, 90, 2.2]] as const) {
      const geo = new THREE.PlaneGeometry(1, 1, 96, 1); const base = new Float32Array(geo.attributes.position.array as Float32Array);
      const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uA: { value: 0 }, uSeed: { value: seed } }, vertexShader: AUR_V, fragmentShader: AUR_F, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.layers.set(NOINK); m.renderOrder = 2; R.add(m);
      this.curtains.push({ m, mat, base, ang, dist, y0, seed });
    }
    void FPS; void cobbleHD; void acacia; void tuft; void tower; void signTexC; void lampPost; void TRZ;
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
    cam.fov = c.fov; cam.near = (s.set === "office" || s.set === "hut") ? 0.05 : 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const inside = s.set === "office" || s.set === "hut";
    const nightOut = s.light === "night";
    const aur = auroraAt(id, t);
    // ---- light ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 9, 8, 90);
    if (inside) Rr = 12;
    this.sun.position.copy(focus).addScaledVector(sunDir, 300); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 600; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    CARD_K.uGain.value = s.light === "night" ? 0.95 : s.light === "lamp" ? 1.0 : 1.03;
    // snow is bright: pull the day key down a touch so it keeps its painted texture
    if (s.set === "arc" || s.set === "fj" || s.set === "city") { if (s.light === "day") TONE.uLitCol.value.set(1.22, 1.18, 1.12); if (s.light === "golden") TONE.uLitCol.value.set(1.3, 0.74, 0.42); }
    if (inside) { TONE.uShadeCol.value.set(0.5, 0.4, 0.34); TONE.uShadeLift.value.set(0.08, 0.06, 0.06); TONE.uLitCol.value.set(1.15, 0.92, 0.7); CHAR.uCharTint.value.set(1.0, 0.88, 0.74); }
    if (id === 39) { TONE.uShadeCol.value.set(0.22, 0.18, 0.3); TONE.uLitCol.value.set(1.2, 0.8, 0.5); }
    if (id === 17) { TONE.uLitCol.value.set(1.25, 0.78, 0.45); TONE.uShadeCol.value.set(0.36, 0.22, 0.2); CHAR.uCharTint.value.set(1.0, 0.8, 0.62); }
    if (nightOut) { // the aurora's green light on the snow and the faces
      TONE.uLitCol.value.set(0.55 + 0.1 * (1 - aur), 0.9 + 0.25 * aur, 0.95); TONE.uShadeLift.value.set(0.03, 0.06 + 0.05 * aur, 0.1);
      CHAR.uCharTint.value.set(0.66, 0.8 + 0.2 * aur, 0.92);
    }
    if (id === 13) { CHAR.uCharTint.value.set(1.0, 0.78, 0.55); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    if (id === 38) for (let i = 0; i < 5; i++) untone(["#dde4ee", "#dfe6f0", "#e2e8f2", "#d8e0ec", "#cfd8e6"][i], su["c" + i].value);
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    if (s.set === "arc" && s.light === "day") { untone("#cfdcee", su.c0.value); untone("#b4cbe8", su.c1.value); }
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (s.set === "arc" || s.set === "fj" || s.set === "city") { this.fog.near = 80; this.fog.far = 800; if (s.light === "day") untone("#cfdcee", this.fog.color); }
    if (s.set === "sky") { this.fog.near = 200; this.fog.far = 1200; }
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    if (id === 38) { untone("#e4eaf2", this.fog.color); this.fog.near = 3; this.fog.far = 46; }
    scene.fog = this.fog; scene.background = null;
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden";
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(Math.max(0.05, sunDir.y * 0.9)).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(2.2)));
    }
    this.stars.visible = nightOut; this.stars.position.copy(cam.position);
    this.moon.visible = nightOut && aur < 0.5; if (this.moon.visible) { this.moon.position.set(cam.position.x - 60, cam.position.y + 110, cam.position.z + 300); this.moon.lookAt(cam.position); }
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && s.light !== "night" && id !== 38; m.position.x = cam.position.x + Math.cos((i / 14) * Math.PI * 2 + 0.3) * (620 + (i % 3) * 60); m.position.z = cam.position.z + Math.sin((i / 14) * Math.PI * 2 + 0.3) * (620 + (i % 3) * 60); m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- aurora: curtains placed around the shot's mean view direction, folds swaying, rays drifting ----
    { const sd = this.shotSun(id, s); void sd;
      let fx2 = 0, fz2 = 0; for (let g = s.a; g < s.b; g += 6) { const cc = camAt(id, g); const x = cc.look[0] - cc.pos[0], z = cc.look[2] - cc.pos[2], n = Math.hypot(x, z) || 1; fx2 += x / n; fz2 += z / n; }
      const yaw0 = Math.atan2(fx2, fz2), dance = auroraDance(id, t);
      for (const cu of this.curtains) {
        cu.m.visible = aur > 0.01;
        if (!cu.m.visible) continue;
        const ya = yaw0 + cu.ang, cx = cam.position.x + Math.sin(ya) * cu.dist, cz = cam.position.z + Math.cos(ya) * cu.dist;
        const p = cu.m.geometry.attributes.position as THREE.BufferAttribute, W = 520, H = 190;
        for (let i = 0; i < p.count; i++) { const u = cu.base[i * 3], vv = cu.base[i * 3 + 1] + 0.5;
          const fold = 34 * Math.sin(u * 7.0 + cu.seed + t * 0.35 * dance) + 18 * Math.sin(u * 15.0 - t * 0.8 * dance + cu.seed * 2);
          const xl = u * W, zl = fold + vv * 40, yl = vv * H + 6 * Math.sin(u * 9 + t * dance);
          p.setXYZ(i, cx + Math.cos(ya) * xl + Math.sin(ya) * zl, cu.y0 + cam.position.y * 0.3 + yl, cz - Math.sin(ya) * xl + Math.cos(ya) * zl); }
        p.needsUpdate = true;
        cu.mat.uniforms.uT.value = t * dance + cu.seed; cu.mat.uniforms.uA.value = aur;
      }
    }
    // ---- sets ----
    for (const k in this.sets) this.sets[k].visible = s.set === k;
    for (const g2 of this.nightGlows) g2.visible = s.light !== "day" || inside;
    // ---- cast + effects + props ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.placeCars(st.cars);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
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
function glass2() { return lam("glass2", () => ({ color: "#7aa8d0" })); }
