import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, Kit } from "./build";
import { ctex, cloudHD, grassHD, planksHD, stoneHD, cobbleHD, facadeHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, SAV, AIR, JOB, CAPE, OFF, FRONT, KOP, VIL, LODGE, ELE, CRN, CN, BB, CG, CG_TOP, SI, HT, CAB0, CAB1, camAt, ShotDef } from "./story";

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
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.layers.mask !== (1 << NOINK)) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, lights: [] as THREE.Mesh[] };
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
  private clouds: THREE.Mesh[] = [];
  private sets: Record<string, THREE.Group> = { sav: new THREE.Group(), air: new THREE.Group(), job: new THREE.Group(), cape: new THREE.Group(), office: new THREE.Group(), front: new THREE.Group() };
  private moon!: THREE.Mesh; private nightGlows: THREE.Mesh[] = [];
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
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.position.set(Math.cos(a) * d, 110 + (i % 4) * 34, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }
    const grassL = lam("grassG", () => { const t = grassHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const savTex = () => ctex("savTex", 1024, 1024, (g, r) => { g.fillStyle = "#c8a45a"; g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 40; i++) { g.fillStyle = r() > 0.5 ? "rgba(180,140,70,0.35)" : "rgba(215,185,110,0.35)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 80 + r() * 200, 50 + r() * 120, r() * 3, 0, 7); g.fill(); }
      g.lineWidth = 2; for (let i = 0; i < 2400; i++) { const x = r() * 1024, y = r() * 1024, hh = 8 + r() * 12; g.strokeStyle = r() > 0.5 ? "rgba(150,110,50,0.5)" : "rgba(235,210,140,0.5)"; g.beginPath(); g.moveTo(x - 3, y - hh); g.lineTo(x, y); g.lineTo(x + 3, y - hh * 0.8); g.stroke(); } });
    const sav = lam("savL", () => { const t = savTex(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const dirtTex = () => ctex("dirtTex", 512, 512, (g, r) => { g.fillStyle = "#a87a4a"; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? "rgba(130,90,55,0.5)" : "rgba(190,150,100,0.5)"; g.fillRect(r() * 512, r() * 512, 4, 4); } });
    const dirt = lam("dirtL", () => { const t = dirtTex(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const thatch = lam("thatch", () => ({ map: ctex("thatchT", 512, 512, (g, r) => { g.fillStyle = "#b8904a"; g.fillRect(0, 0, 512, 512); g.lineWidth = 3; for (let i = 0; i < 1600; i++) { const x = r() * 512, y = r() * 512; g.strokeStyle = r() > 0.5 ? "rgba(120,85,40,0.6)" : "rgba(220,190,120,0.6)"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y + 18); g.stroke(); } }) }));
    const asphalt = lam("asph", () => ({ map: ctex("asphT", 512, 512, (g, r) => { g.fillStyle = "#5a5c62"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? "rgba(70,72,78,0.6)" : "rgba(110,112,118,0.5)"; g.fillRect(r() * 512, r() * 512, 3, 3); } }) }));
    const sandL = lam("sandL", () => ({ map: ctex("sandT", 512, 512, (g, r) => { g.fillStyle = "#ecd8ac"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? "rgba(210,185,140,0.6)" : "rgba(250,240,210,0.6)"; g.fillRect(r() * 512, r() * 512, 3, 3); } }) }));
    const seaL = lam("seaL", () => { const t = ctex("seaT", 512, 512, (g, r) => { g.fillStyle = "#2a7ab8"; g.fillRect(0, 0, 512, 512); g.lineWidth = 4; g.lineCap = "round";
      for (let i = 0; i < 160; i++) { const x = r() * 512, y = r() * 512, l = 20 + r() * 40; g.strokeStyle = r() > 0.4 ? "rgba(140,210,240,0.55)" : "rgba(255,255,255,0.6)"; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 6, x + l, y); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const rock = (c: string) => lam("rock" + c, () => ({ color: c, flatShading: true }));

    // ==================== SAVANNA ====================
    { const G = this.sets.sav, b = new Batch(), E = 700;
      b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 140, 140), sav);
      b.add(quad(V(-E, 0.015, 1.6), V(E, 0.015, 1.6), V(E, 0.015, -1.6), V(-E, 0.015, -1.6), 280, 1), dirt); // the road
      // tall grass clumps (thick near the road where the jeep bursts out)
      for (let i = 0; i < 900; i++) { const x = (rr(i, 1) - 0.5) * 300, z = (rr(i, 2) - 0.5) * 300; if (Math.abs(z) < 2.2 || (z > -8 && z < -2.2 && !(x > -20 && x < -6)) || (x > ELE[0] - 10 && x < ELE[0] + 12 && z > 2.2 && z < 16)) continue; if (Math.hypot(x - VIL[0], z - VIL[2]) < 14 || Math.hypot(x - LODGE[0], z - LODGE[2]) < 16 || (Math.abs(z - (-30)) < 3.5 && Math.abs(x) < 40)) continue;
        const s = 0.6 + rr(i, 3) * 0.9; tuft(b, x, z, s, col(rr(i, 4) > 0.5 ? "#d8b05a" : "#b8904a"), 5); }
      for (let i = 0; i < 40; i++) { const x = -18 + rr(i, 5) * 9, z = (rr(i, 6) - 0.5) * 8; if (Math.abs(z) < 1.7 || (z < 0 && x > -14)) continue; const s = 1.3 + rr(i, 7) * 0.6; tuft(b, x, z, s, col(i % 2 ? "#d8b05a" : "#c49a48"), 8); }
      // acacias scattered, a hero acacia near the road
      for (let i = 0; i < 60; i++) { const a = rr(i, 8) * Math.PI * 2, d = 18 + rr(i, 9) * 180, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(z) < 6 || Math.hypot(x - 20, z + 6) < 14) continue; acacia(b, x, z, 0.9 + rr(i, 10) * 0.8); } // keep the kopje pull-back clear
      acacia(b, -8, 10, 1.5); acacia(b, -30, -16, 1.2, "#4a6a2a"); acacia(b, 24, 22, 1.6); acacia(b, -26, 26, 1.3);
      // the kopje: a pile of boulders
      const [kx, , kz] = KOP;
      for (let i = 0; i < 14; i++) { const a = i * 2.4, r0 = 0.6 + (i % 5) * 0.55, s = 1.6 - 0.07 * i; b.add(new THREE.IcosahedronGeometry(s, 1).scale(1.3, 0.8, 1.1).translate(kx + Math.cos(a) * r0 * 1.4, (i < 5 ? 2.2 : 0.7) + 0.2 * (i % 3), kz + Math.sin(a) * r0), rock(i % 2 ? "#9a8270" : "#8a7262")); }
      b.add(new THREE.IcosahedronGeometry(1.9, 1).scale(1.5, 0.75, 1.2).translate(kx, 2.3, kz), rock("#a08a78"));
      // the crater rim and far hills (Pilanesberg)
      for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2, d = 260 + 30 * Math.sin(k * 2.3); b.add(new THREE.ConeGeometry(60 + 18 * (k % 3), 34 + 14 * (k % 4), 7).translate(Math.cos(a) * d, -4, Math.sin(a) * d), col(["#7a7a4a", "#8a7a52", "#6a6a44"][k % 3])); }
      // Lesedi village: round huts around a fire ring
      const [vx, , vz] = VIL; const hutW = lam("hutWall", () => ({ map: ctex("hutT", 512, 256, (g) => { g.fillStyle = "#e8d4b0"; g.fillRect(0, 0, 512, 256); g.fillStyle = "#b8502a"; g.fillRect(0, 150, 512, 36); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "#2a2a2a" : "#e8a030"; g.beginPath(); g.moveTo(i * 32, 150); g.lineTo(i * 32 + 16, 110); g.lineTo(i * 32 + 32, 150); g.fill(); } g.fillStyle = "#6a4a2a"; g.fillRect(0, 230, 512, 26); }) }));
      for (let k = 0; k < 6; k++) { const a = Math.PI * (0.15 + 0.7 * (k / 5)), x = vx + Math.cos(a) * 10, z = vz + Math.sin(a) * 8 + 2; const s = 1 + 0.15 * (k % 2);
        b.add(new THREE.CylinderGeometry(2.2 * s, 2.3 * s, 2.4 * s, 18).translate(x, 1.2 * s, z), hutW); b.add(new THREE.ConeGeometry(2.9 * s, 2.6 * s, 18).translate(x, 3.6 * s, z), thatch);
        bx(b, col("#3a2418"), x - 0.45, 0, z - 2.25 * s - 0.05, x + 0.45, 1.6, z - 2.2 * s); }
      b.add(new THREE.CircleGeometry(7, 24).rotateX(-Math.PI / 2).translate(vx, 0.02, vz), dirt);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; b.add(new THREE.IcosahedronGeometry(0.22, 0).translate(vx + Math.cos(a) * 0.8, 0.12, vz + 3.6 + Math.sin(a) * 0.8), rock("#7a6a5a")); }
      for (let k = 0; k < 14; k++) { const x = vx - 13 + k * 2; bx(b, col("#6a4a2a"), x - 0.06, 0, vz + 9.5, x + 0.06, 1.5, vz + 9.62); } bx(b, col("#6a4a2a"), vx - 13, 1.1, vz + 9.5, vx + 13, 1.2, vz + 9.6);
      // the luxury game lodge: deck, thatched pavilion, glass front, pool, lanterns
      const [lx, , lz] = LODGE;
      bx(b, lam("deckP", () => ({ map: planksHD() })), lx - 9, 0, lz - 4, lx + 9, 0.6, lz + 6, 2);
      bx(b, col("#e8dcc4"), lx - 7, 0.6, lz + 1, lx + 7, 3.6, lz + 6); bx(b, glass2(), lx - 6, 0.9, lz + 0.98, lx + 6, 3.2, lz + 1.0);
      b.add(new THREE.ConeGeometry(11, 4.4, 4).rotateY(Math.PI / 4).scale(1, 1, 0.62).translate(lx, 5.7, lz + 3.2), thatch);
      for (const x of [-8.6, -3, 3, 8.6]) bx(b, col("#5a3a22"), lx + x - 0.15, 0.6, lz - 3.8, lx + x + 0.15, 3.6, lz - 3.5);
      bx(b, col("#5a3a22"), lx - 9, 3.5, lz - 3.9, lx + 9, 3.7, lz - 3.4);
      b.add(quad(V(lx - 6, 0.62, lz - 1), V(lx + 6, 0.62, lz - 1), V(lx + 6, 0.62, lz - 3.2), V(lx - 6, 0.62, lz - 3.2)), lam("poolL", () => ({ color: "#3ac8e0" })));
      for (const x of [-4, 4]) { bx(b, col("#e8dcc0"), lx + x - 0.9, 0.6, lz - 0.6, lx + x + 0.9, 0.95, lz + 0.4); }
      acacia(b, lx - 14, lz + 4, 1.6); acacia(b, lx + 15, lz + 8, 1.4);
      b.build(G);
      for (const x of [-8.6, -3, 3, 8.6]) this.nightGlows.push(glow(G, lx + x, 3.0, lz - 3.85, 0.16));
      for (const x of [-4.5, 0, 4.5]) this.nightGlows.push(glow(G, lx + x, 2.2, lz + 0.9, 0.22, [5, 3.4, 1.6]));
      const pool = plane(G, 12, 2.2, glowM(0.6, 1.5, 1.8), lx, 0.63, lz - 2.1, 0, -Math.PI / 2); pool.layers.set(NOINK); this.nightGlows.push(pool);
      this.nightGlows.push(glow(G, vx, 0.4, vz + 3.6, 0.22, [5, 2.2, 0.6]));
      G.position.set(...SAV); R.add(G); }

    // ==================== AIRPORT ====================
    { const G = this.sets.air, b = new Batch(), E = 600;
      b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 100, 100), grassL);
      b.add(quad(V(-E, 0.01, 6), V(E, 0.01, 6), V(E, 0.01, -26), V(-E, 0.01, -26), 160, 8), asphalt); // apron
      b.add(quad(V(-E, 0.01, -32), V(E, 0.01, -32), V(E, 0.01, -48), V(-E, 0.01, -48), 160, 4), asphalt); // runway
      for (let x = -E; x < E; x += 12) bx(b, col("#f4f4f0"), x, 0.012, -40.25, x + 6, 0.02, -39.75);
      bx(b, col("#e8c030"), -E, 0.012, -11.1, E, 0.02, -10.9);
      // terminal: glass front at z 10, a long canopy at y 6
      const term = lam("termGlass", () => ({ map: windowsTex("termW", "#d8dce2", "#5a8ab8", 8, 3) }));
      bx(b, col("#d8dce2"), -26, 0, 10, 26, 10, 26); b.add(quad(V(26, 0, 9.99), V(-26, 0, 9.99), V(-26, 10, 9.99), V(26, 10, 9.99), 5, 1), term);
      bx(b, col("#f0f0f0"), -28, 6.4, 3, 28, 6.8, 10); for (let x = -24; x <= 24; x += 6) bx(b, col("#b8bcc4"), x - 0.15, 0, 3.6, x + 0.15, 6.4, 3.9);
      b.add(new THREE.CylinderGeometry(30, 30, 1.2, 32, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.12, 0.3).translate(0, 10.5, 18), col("#c8ccd4"));
      bx(b, col("#c8ccd4"), -30, 0, 3.0, 30, 0.2, 10); // kerb / walkway
      // luggage trolleys with stacked bags, bollards, a planter row along the kerb
      for (const [tx, tz] of [[2.5, 5.2], [6.5, 4.6], [-9, 5.0]] as const) { bx(b, col("#9aa0aa"), tx - 0.5, 0.45, tz - 0.8, tx + 0.5, 0.52, tz + 0.8); bx(b, col("#9aa0aa"), tx - 0.5, 0.52, tz + 0.75, tx + 0.5, 1.3, tz + 0.8);
        for (const [ox, oz] of [[-0.4, 0.75], [0.4, 0.75], [-0.4, -0.75], [0.4, -0.75]] as const) b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10).rotateZ(Math.PI / 2).translate(tx + ox, 0.32, tz + oz), col("#2a2a2a"));
        bx(b, col("#c8323a"), tx - 0.42, 0.52, tz - 0.7, tx + 0.42, 0.95, tz + 0.1); bx(b, col("#e8a030"), tx - 0.36, 0.52, tz + 0.12, tx + 0.36, 0.86, tz + 0.7); bx(b, col("#2a6a9a"), tx - 0.3, 0.95, tz - 0.55, tx + 0.3, 1.25, tz + 0.0); }
      for (let x = -24; x <= 24; x += 4) { b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 8).translate(x + 2, 0.65, 3.25), col("#f0f0f0")); b.add(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 8).translate(x + 2, 0.95, 3.25), col("#e8a030")); }
      // control tower
      b.add(new THREE.CylinderGeometry(1.6, 2.2, 22, 12).translate(38, 11, 22), col("#e8e6e0")); b.add(new THREE.CylinderGeometry(3.6, 3.0, 3, 12).translate(38, 23.5, 22), glass2()); b.add(new THREE.CylinderGeometry(3.8, 3.8, 0.5, 12).translate(38, 25.2, 22), col("#e8e6e0"));
      for (let i = 0; i < 12; i++) { if (i === 5 || i === 6) continue; palm(b, -30 + i * 5.5 + (i % 2), 2.0 - (i % 2) * 0.6, 1.0 + 0.15 * (i % 3), 0.2 + 0.1 * (i % 2)); } // keep the board sightline clear
      for (let i = 0; i < 8; i++) palm(b, -80 + i * 22, 40 + (i % 2) * 6, 1.4);
      for (let k = 0; k < 8; k++) b.add(new THREE.ConeGeometry(80, 40 + 14 * (k % 3), 7).translate(-350 + k * 100, -6, 260), col(["#5a8a5a", "#4a7a52"][k % 2]));
      for (let i = 0; i < 4; i++) { bx(b, col("#e8a030"), 18 + i * 3, 0, -6, 20 + i * 3, 1.4, -4.6); } // baggage carts
      b.build(G);
      G.position.set(...AIR); R.add(G); }

    // ==================== JOHANNESBURG ====================
    { const G = this.sets.job, b = new Batch(), E = 600;
      b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 300, 300), asphalt);
      const pave = lam("paveL", () => { const t = stoneHD("paveT", ["#d8cbb5", "#cbbca4", "#e2d6c0", "#c2b39a"], "#9a8a74"); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      b.add(quad(V(-22, 0.02, 22), V(22, 0.02, 22), V(22, 0.02, -14), V(-22, 0.02, -14), 18, 15), pave);
      // the statue on its plinth (a generic bronze figure, arm raised)
      const bronze = lam("bronze", () => ({ color: "#8a6440" }));
      bx(b, col("#c8bca8"), -1.4, 0, 7.6, 1.4, 2.0, 10.4); bx(b, col("#b8ac98"), -1.7, 0, 7.3, 1.7, 0.4, 10.7);
      { const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.62), new THREE.MeshLambertMaterial({ map: ctex("plaqueT", 512, 144, (g) => { g.fillStyle = "#6a4a2a"; g.fillRect(0, 0, 512, 144); g.strokeStyle = "#e8c870"; g.lineWidth = 8; g.strokeRect(8, 8, 496, 128);
          g.fillStyle = "#f4dc90"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 46px serif"; g.fillText("NELSON MANDELA", 256, 52); g.font = "bold 34px serif"; g.fillText("SQUARE", 256, 102); }) }));
        pl.position.set(0, 1.2, 7.57); pl.rotation.y = Math.PI; G.add(pl); }
      { // a bronze figure mid-dance: legs apart, jacket, both arms up and out, bent at the elbows, head tilted
        const lim = (x0: number, y0: number, x1: number, y1: number, r: number) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
          b.add(new THREE.CapsuleGeometry(r, L, 4, 10).rotateZ(-Math.atan2(dx, dy)).translate((x0 + x1) / 2, (y0 + y1) / 2, 9), bronze); };
        lim(-0.35, 2.05, -0.55, 3.6, 0.27); lim(0.35, 2.05, 0.5, 3.6, 0.27); // legs
        b.add(new THREE.BoxGeometry(0.42, 0.2, 0.7).translate(-0.6, 2.1, 8.85), bronze); b.add(new THREE.BoxGeometry(0.42, 0.2, 0.7).translate(0.55, 2.1, 8.85), bronze); // shoes
        b.add(new THREE.CapsuleGeometry(0.62, 1.5, 6, 14).scale(1.15, 1, 0.75).translate(0, 4.55, 9), bronze); // jacket torso
        b.add(new THREE.CylinderGeometry(0.2, 0.24, 0.35, 10).translate(0, 5.65, 9), bronze);
        b.add(new THREE.SphereGeometry(0.5, 16, 12).scale(0.92, 1.08, 0.95).rotateZ(0.12).translate(0.05, 6.15, 9), bronze); // head
        lim(-0.7, 5.2, -1.45, 5.95, 0.19); lim(-1.45, 5.95, -1.6, 6.95, 0.17); lim(0.7, 5.2, 1.5, 5.75, 0.19); lim(1.5, 5.75, 1.95, 6.65, 0.17); // arms
        b.add(new THREE.SphereGeometry(0.2, 10, 8).translate(-1.62, 7.1, 9), bronze); b.add(new THREE.SphereGeometry(0.2, 10, 8).translate(2.0, 6.8, 9), bronze); }
      // arcades around the square with awnings
      const fac = [["#e8d8b8", "#5a3a2a"], ["#d8b898", "#2a3a4a"], ["#f0e8d8", "#3a5a3a"], ["#c8a888", "#2a2a3a"]];
      for (let k = -2; k <= 2; k++) { const x0 = k * 9 - 4.5, [w2, sh] = fac[(k + 4) % 4];
        const m = lam("jfac" + k, () => ({ map: facadeHD("jf" + k, 9, 9, { wall: w2, shutter: sh, door: true }) }));
        bx(b, col(w2), x0, 0, 22, x0 + 9, 9, 30); b.add(quad(V(x0 + 9, 0, 21.99), V(x0, 0, 21.99), V(x0, 9, 21.99), V(x0 + 9, 9, 21.99)), m);
        bx(b, col(["#c8323a", "#2a7a5a", "#e8a030", "#2a5aa8"][(k + 4) % 4]), x0 + 1, 2.8, 20.4, x0 + 8, 2.95, 22); }
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z0 = -12 + k * 8.5; const m = lam("jside" + s + k, () => ({ map: facadeHD("js" + s + k, 8.5, 8, { wall: fac[k % 4][0], shutter: fac[k % 4][1], door: true }) }));
        bx(b, col(fac[k % 4][0]), s > 0 ? 22 : -30, 0, z0, s > 0 ? 30 : -22, 8, z0 + 8.5); b.add(s > 0 ? quad(V(21.99, 0, z0), V(21.99, 0, z0 + 8.5), V(21.99, 8, z0 + 8.5), V(21.99, 8, z0)) : quad(V(-21.99, 0, z0 + 8.5), V(-21.99, 0, z0), V(-21.99, 8, z0), V(-21.99, 8, z0 + 8.5)), m); }
      // cafe umbrellas, planters, a fountain
      for (const [x, z, c] of [[-14, 14, "#c8323a"], [-9, 16, "#f0f0e8"], [12, 15, "#2a7a5a"], [16, 12, "#e8a030"]] as const) { b.add(new THREE.ConeGeometry(1.8, 0.8, 10).translate(x, 2.6, z), col(c)); bx(b, col("#3a3a3a"), x - 0.04, 0, z - 0.04, x + 0.04, 2.3, z + 0.04); b.add(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 12).translate(x, 0.8, z), col("#f0f0f0")); }
      for (const x of [-18, -6, 6, 18]) { bx(b, col("#8a7a6a"), x - 0.8, 0, -8.8, x + 0.8, 0.7, -7.2); b.add(new THREE.IcosahedronGeometry(0.9, 1).translate(x, 1.3, -8), col("#4a8a3a")); }
      // the skyline: towers beyond the square, one tall TV tower
      const tw = [lam("tw0", () => ({ map: windowsTex("tw0T", "#c8ccd4", "#4a6a98", 6, 10) })), lam("tw1", () => ({ map: windowsTex("tw1T", "#2a4a6a", "#7ab4e0", 8, 14) })), lam("tw2", () => ({ map: windowsTex("tw2T", "#e8e0d0", "#5a7aa8", 5, 8) })), lam("tw3", () => ({ map: windowsTex("tw3T", "#c89878", "#3a5a80", 4, 8) })), lam("tw4", () => ({ map: windowsTex("tw4T", "#3a6a72", "#a8e0e8", 8, 14) }))];
      for (let i = 0; i < 70; i++) { const x = -150 + (i % 14) * 22 + rr(i, 1) * 8, z = 40 + Math.floor(i / 14) * 26 + rr(i, 2) * 10, w = 8 + rr(i, 3) * 8, hgt = 18 + rr(i, 4) * 60 * (1 - Math.abs(x) / 220);
        tower(b, i, x, z, w, w * (0.8 + 0.4 * rr(i, 5)), hgt, tw[i % 5], 4); }
      b.add(new THREE.CylinderGeometry(2.2, 3.2, 120, 12).translate(-30, 60, 110), col("#d8d4cc")); b.add(new THREE.CylinderGeometry(6, 5, 9, 14).translate(-30, 112, 110), col("#c8c4bc")); b.add(new THREE.CylinderGeometry(0.4, 0.8, 30, 6).translate(-30, 131, 110), col("#d84a3a"));
      // the Carnivore pavilion: thatched roof on poles over a round fire pit and tables
      const [cx, , cz] = CRN;
      b.add(quad(V(cx - 30, 0.02, cz + 20), V(cx + 30, 0.02, cz + 20), V(cx + 30, 0.02, cz - 20), V(cx - 30, 0.02, cz - 20), 10, 7), dirt);
      for (const [x, z] of [[-6, -5], [6, -5], [-6, 7], [6, 7], [0, -5], [0, 7]] as const) bx(b, col("#5a3a22"), cx + x - 0.18, 0, cz + z - 0.18, cx + x + 0.18, 3.6, cz + z + 0.18);
      b.add(new THREE.ConeGeometry(10.5, 3.6, 4).rotateY(Math.PI / 4).scale(1, 1, 0.9).translate(cx, 5.3, cz + 1), thatch);
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; b.add(new THREE.IcosahedronGeometry(0.17 + 0.03 * (k % 3), 0).scale(1.2, 0.75, 1).translate(cx + Math.cos(a) * 1.25, 0.14, cz + Math.sin(a) * 1.25), rock(k % 2 ? "#c8a07a" : "#b08868")); }
      b.add(new THREE.CircleGeometry(1.2, 20).rotateX(-Math.PI / 2).translate(cx, 0.16, cz), col("#2a1a14"));
      for (const [x, z] of [[3.3, 1.5], [3.3, 4.2], [-3.4, 2.4]] as const) { bx(b, col("#f4f0e4"), cx + x - 1.2, 0.72, cz + z - 0.6, cx + x + 1.2, 0.8, cz + z + 0.6); for (const dx of [-1, 1]) for (const dz of [-0.5, 0.5]) bx(b, col("#4a3420"), cx + x + dx * 1.1 - 0.04, 0, cz + z + dz - 0.04, cx + x + dx * 1.1 + 0.04, 0.72, cz + z + dz + 0.04); }
      for (let k = 0; k < 6; k++) acacia(b, cx - 22 + k * 9, cz + 16 + (k % 2) * 3, 1.3, "#3a5a2a");
      b.build(G);
      this.nightGlows.push(glow(G, cx, 0.5, cz, 0.3, [4, 2, 0.5]));
      { const coal = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ctex("coalT", 256, 256, (g) => { g.fillStyle = "#5a1a08"; g.fillRect(0, 0, 256, 256);
          for (let i = 0; i < 70; i++) { const x = (Math.sin(i * 12.9) * 0.5 + 0.5) * 256, y = (Math.sin(i * 78.2) * 0.5 + 0.5) * 256, r = 8 + (i % 5) * 4; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, i % 3 ? "#ffb040" : "#fff0a0"); gr.addColorStop(1, "rgba(120,30,8,0)"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }) }));
        coal.position.set(cx, 0.2, cz); coal.layers.set(NOINK); G.add(coal); }
      for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; this.nightGlows.push(glow(G, cx + Math.cos(a) * 6.2, 3.3, cz + 1 + Math.sin(a) * 6.2, 0.08, [8, 5.5, 2.4])); }
      for (const [x, z] of [[3.3, 1.5], [3.3, 4.2], [-3.4, 2.4]] as const) this.nightGlows.push(glow(G, cx + x, 0.95, cz + z, 0.06, [8, 5, 2]));
      { const lb = new Batch(); for (const x of [-20, -10, 10, 20]) this.nightGlows.push(lampPost(lb, G, x, -12)); lb.build(G); }
      for (let i = 0; i < 70; i += 2) { const x = -150 + (i % 14) * 22 + 4, z = 40 + Math.floor(i / 14) * 26; const pl = plane(G, 5, 14, glowM(2.4, 1.9, 1.0), x, 12, z - 0.05, Math.PI); pl.layers.set(NOINK); this.nightGlows.push(pl); }
      G.position.set(...JOB); R.add(G); }

    // ==================== CAPE TOWN ====================
    { const G = this.sets.cape, b = new Batch(), E = 900;
      b.add(quad(V(-E, -0.4, 0), V(E, -0.4, 0), V(E, -0.4, -E), V(-E, -0.4, -E), 220, 220), seaL);
      b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, 0), V(-E, 0, 0), 180, 180), grassL);
      bx(b, rock("#8a8478"), -E, -1.2, -0.8, E, 0.02, 0.2); // the sea wall
      // Table Mountain: a long flat-topped mesa with green lower slopes; Lion's Head and Devil's Peak either side
      { const mesaM = lam("mesaM", () => ({ flatShading: true, map: ctex("mesaT", 1024, 256, (g, r) => {
          g.fillStyle = "#8c8c9a"; g.fillRect(0, 0, 1024, 256);
          for (let i = 0; i < 80; i++) { const x = r() * 1024, w = 4 + r() * 12, y0 = r() * 80, y1 = 140 + r() * 116; g.fillStyle = r() < 0.6 ? "rgba(70,70,88,0.18)" : "rgba(190,190,205,0.14)"; g.fillRect(x, y0, w, y1 - y0); }
          for (const y of [60, 118, 176]) { g.fillStyle = "rgba(60,60,76,0.45)"; g.fillRect(0, y + r() * 8, 1024, 5); }
          g.fillStyle = "rgba(90,120,80,0.55)"; for (let i = 0; i < 60; i++) g.fillRect(r() * 1024, 236 + r() * 20, 10 + r() * 30, 20); }) }));
        const mt = mesaM.map!; mt.wrapS = THREE.RepeatWrapping; mt.repeat.set(3, 1);
        b.add(new THREE.CylinderGeometry(62, 78, 62, 24).scale(2.3, 1, 0.62).translate(0, 31, 192), mesaM); }
      b.add(new THREE.CylinderGeometry(80, 110, 18, 14).scale(2.2, 1, 0.75).translate(0, 9, 186), col("#5a7a48"));
      for (const y of [26, 44]) { const r = 78 - 16 * (y / 62) + 0.6; b.add(new THREE.CylinderGeometry(r, r + 0.4, 1.4, 12).scale(2.3, 1, 0.62).translate(0, y, 192), rock("#6e6e7c")); }
      for (let k = 0; k < 11; k++) { const x = -120 + k * 24 + rr(k, 41) * 6; if (Math.abs(x - 32) < 14) continue; const r = 9 + rr(k, 42) * 5;
        b.add(new THREE.SphereGeometry(r, 14, 8).scale(1.5, 0.42, 1).translate(x, 63.5, 186 + rr(k, 43) * 10), col("#fbfbff"));
        if (k % 2 === 0) b.add(new THREE.SphereGeometry(r * 0.6, 12, 8).scale(1.3, 0.9, 0.5).translate(x + 3, 58, 158 - 1 + Math.abs(x) * 0.08), col("#f4f6fc")); }
      b.add(new THREE.ConeGeometry(46, 70, 10).translate(-185, 35, 160), rock("#7a7a88")); b.add(new THREE.ConeGeometry(30, 18, 10).translate(-185, 8, 160), col("#5a7a48"));
      b.add(new THREE.ConeGeometry(50, 66, 10).translate(190, 33, 200), rock("#848494"));
      // cable stations and the cable
      bx(b, col("#e8e4dc"), CAB0[0] - 3.5, CAB0[1] - 12, CAB0[2] - 4, CAB0[0] + 3.5, CAB0[1] + 1, CAB0[2] + 2); bx(b, col("#c8323a"), CAB0[0] - 3.7, CAB0[1] + 1, CAB0[2] - 4.2, CAB0[0] + 3.7, CAB0[1] + 1.6, CAB0[2] + 2.2); bx(b, col("#e8e4dc"), CAB1[0] - 3, CAB1[1] - 3, CAB1[2] - 3, CAB1[0] + 3, CAB1[1] + 1.5, CAB1[2] + 3);
      { const a = V(...CAB0), c = V(...CAB1), d = c.clone().sub(a), L = d.length(); const geo = new THREE.CylinderGeometry(0.07, 0.07, L, 5); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); b.add(geo, col("#2a2a2a")); b.add(geo.clone().translate(0.9, 0, 0), col("#2a2a2a")); b.add(geo.clone().translate(-1.6, 0.3, 0), col("#2a2a2a")); }
      // the city between the coast and the mountain
      const cw = [lam("cw0", () => ({ map: windowsTex("cw0T", "#f0ece4", "#5a7aa8", 4, 6) })), lam("cw1", () => ({ map: windowsTex("cw1T", "#e8d8c0", "#4a6a98", 3, 5) })), lam("cw2", () => ({ map: windowsTex("cw2T", "#2a4a6a", "#7ab4e0", 7, 12) })), lam("cw3", () => ({ map: windowsTex("cw3T", "#f2dca0", "#4a6a98", 3, 5) })), lam("cw4", () => ({ map: windowsTex("cw4T", "#cfe4d6", "#3a5a88", 3, 5) }))];
      for (let i = 0; i < 160; i++) { const x = -120 + (i % 20) * 12 + rr(i, 1) * 4, z = 24 + Math.floor(i / 20) * 12 + rr(i, 2) * 4; if (Math.hypot(x - HT[0], z - HT[2]) < 16) continue; if (x > 100) continue;
        const w = 6 + rr(i, 3) * 4, hgt = 5 + rr(i, 4) * (Math.abs(x) < 40 && z < 70 ? 34 : 12); tower(b, i, x, z, w, w, hgt, cw[hgt > 20 ? 2 : (i * 7) % 5 === 2 ? 0 : (i * 7) % 5], 3); }
      // Groot Constantia: a white Cape Dutch house with a curly gable, thatch, vineyards in rows
      { const [x, , z] = CN; bx(b, col("#f4f0e6"), x - 8, 0, z + 6, x + 8, 4, z + 12); b.add(new THREE.CylinderGeometry(4.2, 4.2, 16.4, 3, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.7, 1).translate(x, 5.47, z + 9), thatch);
        const gab = new THREE.Shape(); gab.moveTo(-2.4, 0); gab.lineTo(2.4, 0); gab.lineTo(2.4, 1.2); gab.quadraticCurveTo(2.8, 1.8, 1.6, 2.2); gab.lineTo(1.4, 3.4); gab.quadraticCurveTo(0, 4.6, -1.4, 3.4); gab.lineTo(-1.6, 2.2); gab.quadraticCurveTo(-2.8, 1.8, -2.4, 1.2); gab.closePath();
        { const gw = col("#f8f4ea"); void gab; // the curly Cape Dutch gable from solid pieces: base, rounded shoulders, a tower and a round top
          bx(b, gw, x - 2.04, 4, z + 3.9, x + 2.04, 5.3, z + 4.6); bx(b, gw, x - 1.25, 5.3, z + 3.9, x + 1.25, 7.3, z + 4.6);
          for (const sx of [-1, 1]) b.add(new THREE.CylinderGeometry(0.72, 0.72, 0.7, 20).rotateX(Math.PI / 2).translate(x + sx * 1.45, 5.3, z + 4.25), gw);
          b.add(new THREE.CylinderGeometry(1.25, 1.25, 0.7, 24).rotateX(Math.PI / 2).translate(x, 7.3, z + 4.25), gw);
          b.add(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 10).translate(x, 8.75, z + 4.25), gw); } bx(b, col("#f4f0e6"), x - 2.04, 0, z + 3.9, x + 2.04, 4, z + 6.2); // the projecting gabled bay
        bx(b, col("#2a4a3a"), x - 0.7, 0, z + 3.85, x + 0.7, 2.6, z + 3.9); bx(b, col("#3a5a7a"), x - 0.45, 5.0, z + 3.85, x + 0.45, 6.4, z + 3.9); for (const dx of [-5, -2.6, 2.6, 5]) { bx(b, col("#3a5a7a"), x + dx - 0.5, 1.4, z + 5.95, x + dx + 0.5, 2.8, z + 6.0); bx(b, col("#2a4a3a"), x + dx - 0.9, 1.4, z + 5.94, x + dx - 0.55, 2.8, z + 5.99); bx(b, col("#2a4a3a"), x + dx + 0.55, 1.4, z + 5.94, x + dx + 0.9, 2.8, z + 5.99); }
        for (let r2 = 0; r2 < 14; r2++) for (const s of [-1, 1]) { const xx = x + s * (4 + r2 * 1.6); bx(b, col("#4a7a32"), xx - 0.3, 0, z - 30, xx + 0.3, 1.1, z + 2); }
        for (let k = 0; k < 8; k++) b.add(new THREE.ConeGeometry(0.9, 6, 8).translate(x - 14 + k * 4, 3, z + 18), col("#2a5a2a")); }
      // Boulders Beach: sand, big rounded granite boulders
      { const [x, , z] = BB; b.add(quad(V(x - 20, 0.03, z + 8), V(x + 20, 0.03, z + 8), V(x + 20, 0.03, z - 1), V(x - 20, 0.03, z - 1), 8, 4), sandL);
        for (let i = 0; i < 16; i++) { const s = 1.2 + rr(i, 11) * 2.2; b.add(new THREE.SphereGeometry(s, 14, 10).scale(1.2, 0.8, 1).translate(x - 18 + rr(i, 12) * 9 + (i > 8 ? 26 : 0), s * 0.5, z - 6 + rr(i, 13) * 14), rock(i % 2 ? "#c8b4a8" : "#b8a49a")); } }
      // Cape Point: a rock headland, the sign and the lighthouse on top
      { const [x, , z] = CG;
        const cliffM = lam("cliffM", () => { const t = ctex("cliffT", 512, 512, (g) => { const bands = ["#9a8670", "#8a7660", "#a8947a", "#7e6a56", "#96826a"]; let y = 0, i = 0; while (y < 512) { const h = 18 + ((i * 37) % 40); g.fillStyle = bands[i % 5]; g.fillRect(0, y, 512, h); g.fillStyle = "rgba(40,30,20,0.25)"; g.fillRect(0, y + h - 3, 512, 3); y += h; i++; }
          g.strokeStyle = "rgba(40,28,18,0.45)"; g.lineWidth = 3; for (let k = 0; k < 26; k++) { const x0 = (k * 97) % 512; g.beginPath(); g.moveTo(x0, (k * 53) % 300); g.lineTo(x0 + 10 - (k % 3) * 8, (k * 53) % 300 + 90 + (k % 4) * 30); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 1); return { map: t }; });
        b.add(new THREE.CylinderGeometry(14, 20, CG_TOP + 2, 18).scale(1.3, 1, 1).translate(x, CG_TOP / 2 - 1, z), cliffM);
        for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2, r = 7 + ((k * 7) % 8); if (Math.sin(a) < -0.35) continue; b.add(new THREE.IcosahedronGeometry(0.22 + 0.12 * (k % 3), 0).scale(1.4, 0.7, 1.4).translate(x + Math.cos(a) * r * 1.25, CG_TOP + 0.3, z + Math.sin(a) * r + 2), col(k % 2 ? "#5a7a3a" : "#7a8a3a")); } // fynbos bushes
        b.add(new THREE.CylinderGeometry(15, 16, 0.4, 9).scale(1.3, 1, 1).translate(x, CG_TOP, z), col("#7a8a4a"));
        b.add(new THREE.CylinderGeometry(1.2, 1.6, 7, 12).translate(x + 6, CG_TOP + 3.5, z + 9), col("#f4f0ea")); b.add(new THREE.CylinderGeometry(1.3, 1.3, 1.4, 12).translate(x + 6, CG_TOP + 7.7, z + 9), glass2()); b.add(new THREE.ConeGeometry(1.5, 1.2, 12).translate(x + 6, CG_TOP + 9, z + 9), col("#c8323a"));
        for (const dx of [-1.1, 1.1]) bx(b, col("#5a3a22"), x + dx - 0.07, CG_TOP, z - 3.1, x + dx + 0.07, CG_TOP + 2.0, z - 2.96);
        for (let i = 0; i < 10; i++) b.add(new THREE.DodecahedronGeometry(0.8 + (i % 4) * 0.35, 0).scale(1.3, 0.8, 1).translate(x - 18 + i * 4, 0.2, z - 15 - (i % 3) * 2), rock(i % 2 ? "#7a6a5a" : "#8a7a66")); }
      // Seal Island: a low flat rock
      { const [x, , z] = SI; b.add(new THREE.CylinderGeometry(9, 11, 1.4, 10).scale(1.4, 1, 0.8).translate(x - 2, 0, z - 12), rock("#7a7268")); }
      // the hotel by the waterfront
      { const [x, , z] = HT; const hm = lam("hotelW", () => ({ map: windowsTex("hotelT", "#f4ead8", "#4a7aa8", 6, 8) })); b.add(boxGeo(V(x + 8, 0, z + 6), V(x + 30, 22, z + 18), 3), hm); bx(b, col("#c8323a"), x + 8, 3, z + 4.5, x + 30, 3.3, z + 6);
        b.add(quad(V(x - 30, 0.02, z + 4), V(x + 30, 0.02, z + 4), V(x + 30, 0.02, z - 5), V(x - 30, 0.02, z - 5), 12, 2), asphalt);
        for (let i = 0; i < 6; i++) { if (i === 3) continue; palm(b, x - 20 + i * 8, z - 5.6, 1.1, 0.15); } } // no trunk across the bus shot
      b.build(G);
      plane(G, 2.6, 1.0, lam("capeSign", () => ({ map: ctex("capeSignT", 1024, 400, (g) => { g.fillStyle = "#6a4a2a"; g.fillRect(0, 0, 1024, 400); g.strokeStyle = "#3a2418"; g.lineWidth = 16; g.strokeRect(8, 8, 1008, 384);
        g.fillStyle = "#f4e8c8"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 92px serif"; g.fillText("CAPE OF", 512, 120); g.fillText("GOOD HOPE", 512, 260); }) })), CG[0], CG_TOP + 1.5, CG[2] - 3.12, Math.PI);
      G.position.set(...CAPE); R.add(G); }

    // ==================== THE AGENCY OFFICE ====================
    { const G = this.sets.office, b = new Batch(), w = new Batch();
      room(w, lam("offWall", () => ({ map: ctex("offWallT", 512, 512, (g) => { g.fillStyle = "#f0e0c0"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#e0c898"; for (let i = 0; i < 16; i++) g.fillRect(i * 32, 0, 4, 512); g.fillStyle = "#8a5a3a"; g.fillRect(0, 440, 512, 72); }) })), lam("offFloor", () => ({ map: planksHD() })), "#6a4a30", 4.2);
      // the desk, chair, a globe, shelves of brochures, a plant, the easel
      bx(b, col("#7a4a2a"), -1.4, 0.8, 1.9, 1.6, 0.88, 3.1); bx(b, col("#5a3420"), -1.4, 0, 2.95, 1.6, 0.8, 3.1); for (const x of [-1.35, 1.55]) bx(b, col("#5a3420"), x - 0.05, 0, 1.9, x + 0.05, 0.8, 3.1);
      bx(b, col("#2a2a30"), 0.3, 0.88, 2.75, 0.9, 1.3, 2.8); bx(b, col("#3a6aa8"), 0.33, 0.92, 2.74, 0.87, 1.27, 2.745);
      b.add(new THREE.SphereGeometry(0.22, 16, 12).translate(-1.0, 1.18, 2.85), lam("globe", () => ({ map: ctex("globeT", 256, 128, (g, r) => { g.fillStyle = "#3a7ac8"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#5aa84a"; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(r() * 256, 30 + r() * 70, 12 + r() * 26, 8 + r() * 20, r() * 3, 0, 7); g.fill(); } }) })));
      bx(b, col("#c8a040"), -1.02, 0.88, 2.83, -0.98, 0.98, 2.87);
      for (let s2 = 0; s2 < 3; s2++) { bx(b, col("#6a4428"), 3.2, 0.6 + s2 * 0.7, 5.5, 6.6, 0.66 + s2 * 0.7, 5.95); for (let k = 0; k < 9; k++) bx(b, col(["#c8323a", "#2a7a5a", "#e8a030", "#3a5aa8"][(k + s2) % 4]), 3.3 + k * 0.36, 0.66 + s2 * 0.7, 5.6, 3.55 + k * 0.36, 1.05 + s2 * 0.7 + 0.08 * (k % 2), 5.9); }
      b.add(new THREE.CylinderGeometry(0.3, 0.25, 0.6, 12).translate(-5.8, 0.3, 5.2), col("#b8643a")); b.add(new THREE.IcosahedronGeometry(0.7, 1).scale(1, 1.4, 1).translate(-5.8, 1.4, 5.2), col("#3a8a3a"));
      for (const dx of [-0.5, 0.5]) bx(b, col("#5a3a22"), -2.6 + dx - 0.04, 0, 3.4, -2.6 + dx + 0.04, 2.1, 3.5); bx(b, col("#5a3a22"), -2.64, 0, 3.6, -2.56, 1.9, 3.95);
      bx(b, col("#2a2a30"), -0.2, 0, 0.9, 0.6, 0.5, 1.5); bx(b, col("#2a2a30"), -0.2, 0.5, 0.85, 0.6, 1.2, 0.95);
      w.build(G, false); b.build(G);
      // posters on the back wall, a window with blue light
      const posters: [string, (g: CanvasRenderingContext2D) => void, number][] = [
        ["pLion", (g) => { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#f8b850"); gr.addColorStop(1, "#c84a2a"); g.fillStyle = gr; g.fillRect(0, 0, 384, 512); g.fillStyle = "#ffe8a0"; g.beginPath(); g.arc(192, 230, 80, 0, 7); g.fill(); g.fillStyle = "#2a1a14"; g.fillRect(0, 380, 384, 132); g.beginPath(); g.ellipse(150, 360, 120, 18, 0, 0, 7); g.fill(); g.fillRect(70, 300, 14, 70); g.beginPath(); g.ellipse(250, 340, 60, 40, 0, 0, 7); g.fill(); g.beginPath(); g.arc(300, 300, 36, 0, 7); g.fill(); }, -4.2],
        ["pTable", (g) => { g.fillStyle = "#8ac8f0"; g.fillRect(0, 0, 384, 512); g.fillStyle = "#6a6a80"; g.beginPath(); g.moveTo(20, 330); g.lineTo(80, 200); g.lineTo(300, 200); g.lineTo(364, 330); g.fill(); g.fillStyle = "#2a6aa8"; g.fillRect(0, 380, 384, 132); g.fillStyle = "#f0f0f0"; for (let i = 0; i < 8; i++) g.fillRect(30 + i * 42, 330 + (i % 2) * 10, 30, 50); }, -2.0],
        ["pPeng", (g) => { g.fillStyle = "#f4e4c0"; g.fillRect(0, 0, 384, 512); g.fillStyle = "#4aa8d8"; g.fillRect(0, 0, 384, 200); g.fillStyle = "#1e1e24"; g.beginPath(); g.ellipse(192, 320, 80, 130, 0, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(200, 350, 55, 95, 0, 0, 7); g.fill(); g.fillStyle = "#1e1e24"; g.beginPath(); g.arc(192, 200, 52, 0, 7); g.fill(); g.fillStyle = "#e8a030"; g.beginPath(); g.moveTo(230, 200); g.lineTo(270, 210); g.lineTo(230, 218); g.fill(); }, 4.4],
      ];
      for (const [key, draw, x] of posters) plane(G, 1.15, 1.55, lam(key, () => ({ map: posterTex(key + "T", draw) })), x, 2.55, 5.98, Math.PI);
      const win = plane(G, 2.4, 1.6, glowM(1.2, 1.6, 2.4), 6.98, 2.4, 0.5, -Math.PI / 2); win.layers.set(NOINK);
      for (const [x, z] of [[-1.2, 2.9], [3.8, 3.6]] as const) { glow(G, x, 1.55, z, 0.12, [7, 4.8, 2.2]); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.26, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#2a5a3a", side: THREE.DoubleSide })); sh.position.set(x, 1.66, z); G.add(sh); }
      for (const x of [-3, 0, 3]) glow(G, x, 4.0, 1.0, 0.14, [6, 4.6, 2.6]);
      G.position.set(...OFF); R.add(G); }

    // ==================== THE STOREFRONT STREET ====================
    { const G = this.sets.front, b = new Batch(), E = 500;
      b.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, -E), V(-E, 0, -E), 250, 250), asphalt);
      bx(b, col("#c8c0b4"), -E, 0, 3.0, E, 0.18, 6.0); bx(b, col("#f4f0e8"), -E, 0.005, -0.15, E, 0.012, 0.15);
      for (let x = -E; x < E; x += 6) bx(b, col("#f4f0e8"), x, 0.006, -6.1, x + 3, 0.012, -5.9);
      // the agency: cream facade, big glass front, a teal awning
      bx(b, col("#f4ead4"), -6, 0, 6, 6, 7.5, 14); bx(b, col("#2a8a8a"), -6.2, 3.0, 4.6, 6.2, 3.2, 6.0);
      bx(b, glass2(), -5, 0.18, 5.96, -1.0, 2.9, 6.0); bx(b, glass2(), 1.0, 0.18, 5.96, 5, 2.9, 6.0); bx(b, col("#3a5a6a"), -0.9, 0.18, 5.95, 0.9, 2.8, 6.0);
      // the neighbours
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
        g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle"; let px = 130; g.font = `bold ${px}px sans-serif`; const t = "BIYAHE TA BAI TRAVEL AND TOURS"; const tw2 = g.measureText(t).width; if (tw2 > 1900) { px = Math.floor(px * 1900 / tw2); g.font = `bold ${px}px sans-serif`; } g.fillText(t, 1024, 142); }) })), 0, 4.6, 5.94, Math.PI);
      plane(G, 1.6, 2.0, lam("agPost1", () => ({ map: posterTex("agP1", (g) => { g.fillStyle = "#e8a030"; g.fillRect(0, 0, 384, 512); g.fillStyle = "#2a1a14"; g.beginPath(); g.ellipse(192, 330, 110, 60, 0, 0, 7); g.fill(); g.beginPath(); g.arc(282, 270, 52, 0, 7); g.fill(); g.fillStyle = "#ffe8a0"; g.beginPath(); g.arc(120, 140, 60, 0, 7); g.fill(); }) })), -3.0, 1.6, 5.9, Math.PI);
      plane(G, 1.6, 2.0, lam("agPost2", () => ({ map: posterTex("agP2", (g) => { g.fillStyle = "#8ac8f0"; g.fillRect(0, 0, 384, 512); g.fillStyle = "#6a6a80"; g.beginPath(); g.moveTo(20, 330); g.lineTo(80, 200); g.lineTo(300, 200); g.lineTo(364, 330); g.fill(); g.fillStyle = "#2a6aa8"; g.fillRect(0, 380, 384, 132); }) })), 3.0, 1.6, 5.9, Math.PI);
      G.position.set(...FRONT); R.add(G); }

    this.moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 1.9), fog: false })); this.moon.layers.set(NOINK); R.add(this.moon);
    const sp: number[] = [];
    for (let i = 0; i < 700; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12345.678) % 1; const az = Math.abs(u) * Math.PI * 2, el = 0.08 + Math.abs(v) * 1.4; sp.push(Math.cos(el) * Math.cos(az) * 900, Math.sin(el) * 900, Math.cos(el) * Math.sin(az) * 900); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: starTex(), color: new THREE.Color(2.2, 2.2, 2.4), size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
    void FPS; void cobbleHD;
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
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const inside = s.set === "office";
    const nightOut = s.light === "night";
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
    if (inside) { TONE.uShadeCol.value.set(0.5, 0.4, 0.34); TONE.uShadeLift.value.set(0.08, 0.06, 0.06); TONE.uLitCol.value.set(1.15, 0.92, 0.7); CHAR.uCharTint.value.set(1.0, 0.88, 0.74); }
    if (id === 27) { TONE.uShadeCol.value.set(0.22, 0.18, 0.3); TONE.uLitCol.value.set(1.2, 0.8, 0.5); }
    if (id === 7) { CHAR.uCharTint.value.set(1.0, 0.72, 0.5); TONE.uLitCol.value.set(1.1, 0.7, 0.45); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (s.set === "sav" || s.set === "cape" || s.set === "job") { this.fog.near = 60; this.fog.far = 650; }
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    if (id === 7) { this.fog.near = 12; this.fog.far = 90; }
    scene.fog = this.fog; scene.background = null;
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden";
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(Math.max(0.05, sunDir.y * 0.9)).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(2.2)));
    }
    this.stars.visible = nightOut; this.stars.position.copy(cam.position);
    this.moon.visible = nightOut; if (nightOut) { this.moon.position.set(cam.position.x - 60, cam.position.y + 110, cam.position.z + 300); this.moon.lookAt(cam.position); }
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && s.light !== "night"; m.position.x = cam.position.x + Math.cos((i / 14) * Math.PI * 2 + 0.3) * (620 + (i % 3) * 60); m.position.z = cam.position.z + Math.sin((i / 14) * Math.PI * 2 + 0.3) * (620 + (i % 3) * 60); m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    for (const k in this.sets) this.sets[k].visible = s.set === k;
    for (const g2 of this.nightGlows) g2.visible = s.light !== "day";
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
    void t;
    return focus;
  }
}
function glass2() { return lam("glass2", () => ({ color: "#7aa8d0" })); }
