// "Operation Cornflakes" (1945) as one three.js scene: sky, the snowy railway valley near Linz (track, pines, the Alps),
// a German town street (intact and in ruins), a breakfast kitchen, the OSS office and the forgery workshop in Rome.
// Vehicles (P-38s, the mail train) and cast are posed per frame from stage() (cast.ts). update(id, f, camera) is pure in id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, roofHD, stoneHD, grassHD, facadeHD, planksHD, cobbleHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, LAB, OFFICE, DMZ, TOWN, KITCHEN, camAt, ShotDef } from "./story";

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
/** grey asphalt with patches and grit */
const asphaltTex = () => ctex("asphalt", 1024, 1024, (g, r) => {
  g.fillStyle = "#7c776e"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "134,128,118" : "96,92,86"},${0.12 + r() * 0.2})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 10 + r() * 60, 6 + r() * 30, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = r() > 0.5 ? "rgba(150,150,160,0.5)" : "rgba(60,60,66,0.5)"; g.fillRect(r() * 1024, r() * 1024, 2, 2); }
});
/** a Nordic cross flag: field colour, cross colour, optional inner cross (Norway) */
const nordicTex = (key: string, field: string, cross: string, inner = "") => ctex("nordic" + key, 320, 200, (g) => {
  g.fillStyle = field; g.fillRect(0, 0, 320, 200);
  g.fillStyle = cross; g.fillRect(90, 0, 50, 200); g.fillRect(0, 75, 320, 50);
  if (inner) { g.fillStyle = inner; g.fillRect(103, 0, 24, 200); g.fillRect(0, 88, 320, 24); }
  g.strokeStyle = "#241726"; g.lineWidth = 8; g.strokeRect(4, 4, 312, 192);
});
/** a printed sign board */
const signTex = (key: string, text: string, sub: string, bg: string, fg: string) => ctex(key, 1024, 256, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(14, 14, 996, 228);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  const fit = (t: string, px: number) => { g.font = `bold ${px}px sans-serif`; const w = g.measureText(t).width; if (w > 920) g.font = `bold ${Math.floor((px * 920) / w)}px sans-serif`; };
  fit(text, 120); g.fillText(text, 512, sub ? 110 : 132);
  if (sub) { fit(sub, 48); g.fillText(sub, 512, 200); }
});
/** an interior room (floor, four walls, ceiling beams), centred on x, from z = -9 to 6 */
const room = (b: Batch, wallM: THREE.Material, floorM: THREE.Material, beamCol: string) => {
  bx(b, floorM, -7, -0.2, -9, 7, 0, 6, 2);
  bx(b, wallM, -7.2, 0, -9, -7, 6, 6, 3); bx(b, wallM, 7, 0, -9, 7.2, 6, 6, 3); bx(b, wallM, -7, 0, 6, 7, 6, 6.2, 3); bx(b, wallM, -7, 0, -9.2, 7, 6, -9, 3);
  bx(b, col(beamCol), -7, 6, -9, 7, 6.3, 6);
};

// ---------------- vehicles ----------------
/** a P-38 fighter (nose +z), a German steam locomotive, its tender, a Reichspost mail van, built along +z on y = 0 */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(paint), dark = col("#22222a");
  const lights: THREE.Mesh[] = [];
  if (kind === "p38") {
    b.add(new THREE.CapsuleGeometry(0.55, 3.0, 6, 14).rotateX(Math.PI / 2).translate(0, 0, 0.6), body); // the pod
    b.add(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1.6).translate(0, 0.38, 0.4), col("#8ab8d8")); // canopy
    bx(b, col("#3e4636"), -0.25, 0.42, 1.4, 0.25, 0.48, 2.4); // anti-glare
    for (const s2 of [-1, 1]) {
      b.add(new THREE.CapsuleGeometry(0.36, 7.2, 6, 12).rotateX(Math.PI / 2).translate(s2 * 1.9, 0, -1.3), body); // booms
      b.add(new THREE.ConeGeometry(0.22, 0.6, 10).rotateX(Math.PI / 2).translate(s2 * 1.9, 0, 2.75), col("#3e4636")); // spinners
      bx(b, body, s2 * 1.9 - 0.06, 0, -5.4, s2 * 1.9 + 0.06, 1.3, -4.4); // fins
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.25, 24), new THREE.MeshBasicMaterial({ color: "#2a2a32", transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
      disc.position.set(s2 * 1.9, 0, 2.6); disc.layers.set(NOINK); g.add(disc);
      bx(b, col("#f4f0e4"), s2 * 5.2 - 0.5, 0.12, -0.2, s2 * 5.2 + 0.5, 0.17, 0.9); // wing star patch
    }
    bx(b, body, -7.8, -0.05, -0.3, 7.8, 0.12, 1.1); // wing
    bx(b, body, -2.3, 0.35, -5.4, 2.3, 0.45, -4.6); // tailplane
  } else if (kind === "loco") {
    b.add(new THREE.CylinderGeometry(0.95, 0.95, 6.4, 18).rotateX(Math.PI / 2).translate(0, 2.25, 2.4), body); // boiler
    b.add(new THREE.CylinderGeometry(1.0, 1.0, 0.5, 18).rotateX(Math.PI / 2).translate(0, 2.25, 5.65), dark); // smokebox door
    b.add(new THREE.CylinderGeometry(0.32, 0.4, 1.1, 12).translate(0, 3.5, 4.8), dark); // chimney
    b.add(new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 3.15, 2.4), body); // dome
    bx(b, body, -1.3, 1.0, -2.6, 1.3, 3.7, -0.6); bx(b, dark, -1.45, 3.7, -2.8, 1.45, 3.9, -0.4); // cab + roof
    for (const s2 of [-1, 1]) bx(b, col("#d8c890"), s2 * 1.31 - 0.02, 2.4, -2.1, s2 * 1.31 + 0.02, 3.2, -1.1); // cab windows
    bx(b, col("#2a2a30"), -1.2, 0.6, -2.8, 1.2, 1.3, 6.0); // frame
    bx(b, col("#b8302a"), -1.4, 0.7, 5.9, 1.4, 1.2, 6.2); // buffer beam
    for (const s2 of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.4, 8).rotateX(Math.PI / 2).translate(s2 * 0.9, 0.95, 6.4), dark); bx(b, col("#2a2a30"), s2 * 1.25 - 0.05, 1.3, 0, s2 * 1.25 + 0.05, 1.7, 5.4); }
    for (const z of [0.4, 2.0, 3.6]) for (const s2 of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.72, 0.72, 0.16, 16).rotateZ(Math.PI / 2).translate(s2 * 1.0, 0.72, z), col("#b8302a")); b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10).rotateZ(Math.PI / 2).translate(s2 * 1.05, 0.72, z), dark); }
    for (const s2 of [-1, 1]) bx(b, col("#c8c8c8"), s2 * 1.1 - 0.04, 0.68, 0.4, s2 * 1.1 + 0.04, 0.78, 3.6); // coupling rods
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glowM(6, 5, 3)); lamp.position.set(0, 3.0, 5.95); lamp.layers.set(NOINK); g.add(lamp);
  } else if (kind === "tender") {
    bx(b, body, -1.3, 0.9, -2.4, 1.3, 2.9, 2.4); bx(b, col("#2a2a30"), -1.2, 0.5, -2.5, 1.2, 0.9, 2.5);
    b.add(new THREE.SphereGeometry(1.0, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.5, 2.0).translate(0, 2.9, 0.2), col("#1a1a1e")); // coal heap
    for (const z of [-1.6, 1.6]) for (const s2 of [-1, 1]) b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14).rotateZ(Math.PI / 2).translate(s2 * 1.0, 0.45, z), col("#b8302a"));
  } else {
    // the mail van: a long boxcar with a curved roof, small windows, a sliding door and DEUTSCHE REICHSPOST on both sides
    bx(b, body, -1.4, 0.9, -6, 1.4, 3.3, 6); bx(b, col("#2a2a30"), -1.3, 0.5, -6.1, 1.3, 0.9, 6.1);
    b.add(new THREE.CylinderGeometry(1.5, 1.5, 12.2, 16, 1, false, -0.75, 1.5).rotateX(Math.PI / 2).scale(1, 0.35, 1).translate(0, 2.95, 0), col("#5a5660"));
    for (const s2 of [-1, 1]) { bx(b, col("#1e2e24"), s2 * 1.41 - 0.02, 1.0, -0.8, s2 * 1.41 + 0.02, 2.9, 0.8); for (const z of [-4.5, -3.2, 3.2, 4.5]) bx(b, col("#d8c890"), s2 * 1.41 - 0.02, 2.4, z - 0.35, s2 * 1.41 + 0.02, 2.9, z + 0.35); }
    for (const z of [-4.4, -3.0, 3.0, 4.4]) for (const s2 of [-1, 1]) b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14).rotateZ(Math.PI / 2).translate(s2 * 1.0, 0.45, z), col("#2a2a30"));
    const tex = signTex("rpSign", "DEUTSCHE REICHSPOST", "", "#f0d890", "#241726");
    for (const s2 of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.5), new THREE.MeshLambertMaterial({ map: tex })); m.rotation.y = s2 * Math.PI / 2; m.position.set(s2 * 1.43, 1.65, s2 > 0 ? -3.4 : 3.4); m.scale.x = 1; g.add(m); }
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, lights };
};

/** a snowy pine: trunk, three dark cones, snow caps */
const pine = (b: Batch, x: number, z: number, s: number) => {
  b.add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.2 * s, 6).translate(x, 0.6 * s, z), col("#5a3e2a"));
  for (let k = 0; k < 3; k++) { const r = (1.5 - 0.4 * k) * s, y = (1.0 + 1.25 * k) * s; b.add(new THREE.ConeGeometry(r, 2.0 * s, 8).translate(x, y + 1.0 * s, z), col(k % 2 ? "#2f5a3e" : "#2a4e36")); b.add(new THREE.ConeGeometry(r * 0.55, 0.9 * s, 8).translate(x, y + 1.55 * s, z), col("#f4f8fc")); }
};
/** a round toon tree: trunk + three lumpy canopy balls */
const tree = (b: Batch, x: number, z: number, s: number, c: string) => {
  b.add(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 2.2 * s, 7).translate(x, 1.1 * s, z), col("#6a4a2e"));
  b.add(new THREE.IcosahedronGeometry(1.3 * s, 1).translate(x, 2.9 * s, z), col(c));
  b.add(new THREE.IcosahedronGeometry(0.95 * s, 1).translate(x + 0.8 * s, 2.5 * s, z + 0.2 * s), col(c));
  b.add(new THREE.IcosahedronGeometry(0.9 * s, 1).translate(x - 0.7 * s, 2.6 * s, z - 0.3 * s), col(c));
};

const SHUT = ["#2f4f3f", "#1f2f4a", "#4a2a2a"];
const WALLC = ["#d8b88a", "#b8705a", "#c9b49a", "#e0c8a0"];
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
  private park = new THREE.Group(); private lab = new THREE.Group(); private office = new THREE.Group();
  private dmz = new THREE.Group(); private town!: THREE.Group; private ruin!: THREE.Group;
  private stars: THREE.Points;
  private deskLamp: THREE.Mesh; private winDay: THREE.Mesh; private winNight: THREE.Mesh; private surgLamp: THREE.Mesh;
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
      m.position.set(Math.cos(a) * d, 90 + (i % 4) * 34, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }
    // ---- the kitchen (KITCHEN): a small German kitchen at breakfast, morning sun through the window ----
    const P = this.park, pb = new Batch();
    { const paper = lam("kWall", () => ({ map: ctex("kWallTex", 256, 256, (g) => { g.fillStyle = "#e8d2a0"; g.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 32) { g.fillStyle = "#d8bc88"; g.fillRect(x, 0, 10, 256); g.fillStyle = "#c8784a"; for (let y = 8; y < 256; y += 40) { g.beginPath(); g.arc(x + 21, y + (x % 64 ? 20 : 0), 4, 0, 7); g.fill(); } } }) }));
      const floor = lam("kFloor", () => ({ map: planksHD() }));
      bx(pb, floor, -5.2, -0.2, -5, 5.2, 0, 6.2, 2);
      bx(pb, paper, -5.4, 0, -5, -5.2, 3.4, 6.2, 2); bx(pb, paper, 5.2, 0, -5, 5.4, 3.4, 6.2, 2); bx(pb, paper, -5.2, 0, 6.0, 5.2, 3.4, 6.2, 2);
      bx(pb, col("#f4ead8"), -5.2, 3.4, -5, 5.2, 3.6, 6.2); bx(pb, col("#7a4a2a"), -5.2, 0, 5.95, 5.2, 0.9, 6.0); // wainscot
      for (const x of [-3, 0, 3]) bx(pb, col("#6a4428"), x - 0.12, 3.2, -5, x + 0.12, 3.4, 6.0); // beams
      // the window (x 0.4..2.8) with frame and sill
      bx(pb, col("#f4f0e4"), 0.3, 1.2, 5.92, 2.9, 1.32, 6.0); bx(pb, col("#f4f0e4"), 0.3, 2.98, 5.92, 2.9, 3.08, 6.0); bx(pb, col("#f4f0e4"), 0.3, 1.2, 5.92, 0.42, 3.08, 6.0); bx(pb, col("#f4f0e4"), 2.78, 1.2, 5.92, 2.9, 3.08, 6.0); bx(pb, col("#f4f0e4"), 1.55, 1.2, 5.9, 1.65, 3.08, 5.94);
      bx(pb, col("#c86a3a"), 0.6, 1.32, 5.7, 1.0, 1.55, 5.92); bx(pb, col("#4a8a3a"), 0.62, 1.55, 5.72, 0.98, 1.8, 5.9); // geranium pot
      // stove + kettle (back left), dresser with plates (right wall), table + chairs (centre), the door with its slot (left wall)
      bx(pb, col("#2a2a30"), -4.2, 0, 4.6, -2.4, 0.95, 5.9); bx(pb, col("#3a3a42"), -4.3, 0.95, 4.5, -2.3, 1.05, 6.0); pb.add(new THREE.CylinderGeometry(0.18, 0.18, 3.0, 10).translate(-3.3, 2.5, 5.7), col("#2a2a30"));
      pb.add(new THREE.SphereGeometry(0.24, 12, 8).scale(1, 0.8, 1).translate(-3.6, 1.25, 5.2), col("#c8a040"));
      bx(pb, col("#7a4a2a"), 4.4, 0, 1.0, 5.2, 1.0, 4.0); bx(pb, col("#8a5a32"), 4.7, 1.0, 1.0, 5.2, 2.7, 4.0); for (const y of [1.5, 2.1]) bx(pb, col("#6a3a22"), 4.6, y, 1.0, 5.2, y + 0.05, 4.0);
      for (let k = 0; k < 5; k++) for (const y of [1.55, 2.15]) pb.add(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 16).rotateZ(Math.PI / 2).translate(4.75, y + 0.24, 1.4 + k * 0.6), col(k % 2 ? "#f4f0e4" : "#5a8ac8"));
      bx(pb, col("#8a5a32"), -0.9, 0, 2.5, 0.9, 0.74, 3.6); bx(pb, col("#f4f0e4"), -1.0, 0.74, 2.4, 1.0, 0.8, 3.7);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) bx(pb, col("#c8423a"), -1.0 + i * 0.25, 0.8, 2.4 + j * 0.26, -0.75 + i * 0.25, 0.805, 2.66 + j * 0.26); // checked cloth
      for (const [x, z] of [[-1.4, 3.05], [1.4, 3.05]] as const) { bx(pb, col("#6a4428"), x - 0.3, 0.45, z - 0.3, x + 0.3, 0.52, z + 0.3); bx(pb, col("#6a4428"), x + (x < 0 ? -0.3 : 0.24), 0.52, z - 0.3, x + (x < 0 ? -0.24 : 0.3), 1.3, z + 0.3); for (const dx of [-0.25, 0.25]) for (const dz of [-0.25, 0.25]) bx(pb, col("#5a3420"), x + dx - 0.03, 0, z + dz - 0.03, x + dx + 0.03, 0.45, z + dz + 0.03); }
      { const x = -0.4, z = 4.05; bx(pb, col("#6a4428"), x - 0.3, 0.45, z - 0.3, x + 0.3, 0.52, z + 0.3); bx(pb, col("#6a4428"), x - 0.3, 0.52, z + 0.24, x + 0.3, 1.3, z + 0.3); for (const dx of [-0.25, 0.25]) for (const dz of [-0.25, 0.25]) bx(pb, col("#5a3420"), x + dx - 0.03, 0, z + dz - 0.03, x + dx + 0.03, 0.45, z + dz + 0.03); }
      pb.add(new THREE.CylinderGeometry(0.12, 0.1, 0.12, 12).translate(0.55, 0.87, 3.2), col("#f4f0e4")); pb.add(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16).translate(0.6, 0.82, 2.75), col("#f4f0e4"));
      pb.add(new THREE.SphereGeometry(0.22, 12, 8).scale(1.4, 0.6, 1).translate(-0.6, 0.88, 2.65), col("#c8944a")); // bread loaf
      bx(pb, col("#6a3a22"), -5.2, 0, 1.0, -5.12, 2.3, 2.2); bx(pb, col("#c8a040"), -5.13, 1.1, 1.35, -5.1, 1.18, 1.85); // door + brass slot
      bx(pb, col("#4a2a18"), -5.12, 2.3, 0.9, -5.08, 2.4, 2.3);
      pb.add(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 20).rotateX(Math.PI / 2).translate(-1.5, 2.6, 5.97), col("#f4f0e4")); // clock
      bx(pb, col("#7a4a2a"), 3.2, 1.6, 5.94, 4.4, 2.6, 6.0); bx(pb, col("#6a8ab0"), 3.3, 1.7, 5.92, 4.3, 2.5, 5.94); // a picture
    }
    pb.build(P);
    { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.6, 1.7) })); w.rotation.y = Math.PI; w.position.set(1.6, 2.14, 5.95); P.add(w);
      for (const [cx, cy] of [[-0.42, 0.26], [0.42, 0.26], [-0.42, -0.36], [0.42, -0.36]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 1.7), col("#f4f0e4")); void m; void cx; void cy; }
      for (let k = 0; k < 3; k++) { const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 5.0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.78, 0.42), transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
        ray.position.set(0.9 + k * 0.6, 1.4, 4.2); ray.rotation.set(-0.75, 0.15, 0.1); ray.layers.set(NOINK); P.add(ray); }
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glowM(7, 4.6, 2.2)); l.position.set(0, 2.9, 3.0); l.layers.set(NOINK); P.add(l);
      { const c = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.3, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#c8743a", side: THREE.DoubleSide })); c.position.set(0, 3.0, 3.0); P.add(c); }
    }
    P.position.set(...KITCHEN); R.add(P);

    // ---- the railway valley (DMZ): snow, the line along x at z = 0, telegraph poles, pines, hills, the Alps, the LINZ sign ----
    const Dg = this.dmz, db = new Batch();
    const snow = col("#eef3f9"), snowB = col("#dfe8f2");
    db.add(quad(V(-400, -0.02, 400), V(400, -0.02, 400), V(400, -0.02, -400), V(-400, -0.02, -400)), snow);
    bx(db, col("#8a8078"), -300, -0.02, -1.7, 300, 0.12, 1.7); // ballast
    for (let x = -300; x < 300; x += 0.75) bx(db, col("#5a3e2a"), x, 0.12, -1.3, x + 0.24, 0.22, 1.3); // sleepers
    for (const z of [-0.72, 0.72]) bx(db, col("#4a4a52"), -300, 0.22, z - 0.05, 300, 0.34, z + 0.05); // rails
    for (let x = -300; x < 300; x += 28) { bx(db, col("#6a4a2a"), x - 0.1, 0, -4.1, x + 0.1, 6.5, -3.9); bx(db, col("#6a4a2a"), x - 0.8, 6.0, -4.05, x + 0.8, 6.15, -3.95); }
    for (let i = 0; i < 220; i++) { const u = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, v2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1; const x = -160 + u * 320, side = i % 2 ? 1 : -1, z = side * (9 + v2 * 70); if (side < 0 && x > -60 && x < 45 && z > -30) continue; pine(db, x, z, 1.0 + (i % 4) * 0.35); }
    for (let i = 0; i < 40; i++) { const u = Math.abs(Math.sin(i * 3.3) * 4375.5) % 1, v2 = Math.abs(Math.sin(i * 7.7) * 1234.5) % 1; db.add(new THREE.SphereGeometry(1.2 + v2, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.6, 0.4, 1).translate(-120 + u * 240, 0, (i % 2 ? 1 : -1) * (4.5 + v2 * 4)), snowB); } // drifts
    for (let k = 0; k < 9; k++) db.add(new THREE.SphereGeometry(40 + 10 * (k % 3), 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.6, 0.45, 1).translate(-220 + k * 55, 0, (k % 2 ? 1 : -1) * (120 + (k % 3) * 20)), col(["#e4ecf4", "#d8e2ee", "#e8eef6"][k % 3]));
    for (let k = 0; k < 8; k++) { const x = -300 + k * 85, z = (k % 2 ? 1 : -1) * 280, r = 70 + (k % 3) * 20, hh = 90 + (k % 3) * 30; db.add(new THREE.ConeGeometry(r, hh, 6).translate(x, hh / 2, z), col("#8a94a8")); db.add(new THREE.ConeGeometry(r * 0.45, hh * 0.45, 6).translate(x, hh * 0.78, z), col("#f4f8fc")); }
    bx(db, col("#6a4a2a"), -12.1, 0, -3.3, -11.9, 2.2, -3.1); // the sign post
    db.build(Dg);
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshLambertMaterial({ map: signTex("linzSign", "LINZ", "", "#f4ead0", "#241726"), side: THREE.DoubleSide })); m.position.set(-12, 2.0, -3.32); Dg.add(m); }
    Dg.position.set(...DMZ); R.add(Dg);

    // ---- the town (TOWN) and the same street in ruins: street along z, gabled half-timbered houses at x = +-4..10 ----
    const town = (ruined: boolean) => {
      const G = new THREE.Group(), tb = new Batch(), ground = col(ruined ? "#cfc8bc" : "#eaf0f6");
      tb.add(quad(V(-200, -0.02, 200), V(200, -0.02, 200), V(200, -0.02, -200), V(-200, -0.02, -200)), ground);
      bx(tb, col(ruined ? "#8a8278" : "#9a948c"), -3, -0.02, -60, 3, 0.03, 90); // the street
      for (const s2 of [-1, 1]) bx(tb, col(ruined ? "#b8b0a4" : "#d8dce4"), s2 * 3, 0, -60, s2 * 4, 0.12, 90); // pavements
      const plaster = ["#f0e6d0", "#e8d8b8", "#f4ecdc", "#e0d0b4"], timber = col("#4a2e1e");
      for (let i = 0; i < 16; i++) {
        const s2 = i % 2 ? 1 : -1, z0 = -30 + Math.floor(i / 2) * 7.2, hh = 5 + ((i * 7) % 3) * 0.8, x0 = s2 > 0 ? 4 : -10, x1 = s2 > 0 ? 10 : -4, face = s2 > 0 ? 4 : -4, wcol = col(plaster[i % 4]);
        const zA = z0, zB = z0 + 6.2, zc = (zA + zB) / 2;
        if (!ruined) {
          bx(tb, wcol, x0, 0, zA, x1, hh, zB);
          const rh = 3.4, r = col("#a8483a"), sn = col("#f4f8fc");
          tb.add(quad(V(x0 - 0.3, hh, zA - 0.3), V(x1 + 0.3, hh, zA - 0.3), V(x1 + 0.3, hh + rh, zc), V(x0 - 0.3, hh + rh, zc)), r);
          tb.add(quad(V(x1 + 0.3, hh, zB + 0.3), V(x0 - 0.3, hh, zB + 0.3), V(x0 - 0.3, hh + rh, zc), V(x1 + 0.3, hh + rh, zc)), r);
          tb.add(quad(V(x0 - 0.3, hh + rh * 0.55, zA - 0.3 + 0.55 * (zc - zA + 0.3)), V(x1 + 0.3, hh + rh * 0.55, zA - 0.3 + 0.55 * (zc - zA + 0.3)), V(x1 + 0.3, hh + rh + 0.06, zc), V(x0 - 0.3, hh + rh + 0.06, zc)), sn);
          tb.add(quad(V(x1 + 0.3, hh + rh * 0.55, zB + 0.3 - 0.55 * (zB + 0.3 - zc)), V(x0 - 0.3, hh + rh * 0.55, zB + 0.3 - 0.55 * (zB + 0.3 - zc)), V(x0 - 0.3, hh + rh + 0.06, zc), V(x1 + 0.3, hh + rh + 0.06, zc)), sn);
          for (const x of [x0, x1]) tb.add(s2 * (x === face ? 1 : -1) > 0 ? tri(V(x, hh, zB), V(x, hh, zA), V(x, hh + rh, zc)) : tri(V(x, hh, zA), V(x, hh, zB), V(x, hh + rh, zc)), wcol);
          // timbers on the street face
          const fx2 = face - s2 * 0.03;
          for (const z of [zA + 0.1, zc, zB - 0.1]) bx(tb, timber, fx2 - 0.03, 0, z - 0.1, fx2 + 0.03, hh, z + 0.1);
          for (const y of [0.3, 2.6, hh - 0.15]) bx(tb, timber, fx2 - 0.03, y, zA, fx2 + 0.03, y + 0.18, zB);
          for (const [za, zb] of [[zA + 0.1, zc], [zc, zB - 0.1]] as const) { const L = Math.hypot(zb - za, 2.3); tb.add(new THREE.BoxGeometry(0.06, L, 0.14).rotateX(Math.atan2(zb - za, 2.3) * (s2 > 0 ? 1 : 1)).translate(fx2, 3.75, (za + zb) / 2), timber); }
          // door with a brass slot, windows with shutters and window boxes
          bx(tb, col("#5a3420"), fx2 - 0.05, 0, zc + 0.6, fx2 + 0.05, 2.2, zc + 1.7); bx(tb, col("#c8a040"), fx2 - s2 * 0.06 - 0.02, 1.1, zc + 0.85, fx2 - s2 * 0.06 + 0.02, 1.16, zc + 1.45);
          for (const [z, y] of [[zA + 1.3, 1.0], [zc + 1.6 - 3.6 + 2.0, 3.4], [zB - 1.4, 3.4]] as const) { bx(tb, col("#3a5a7a"), fx2 - 0.05, y, z - 0.5, fx2 + 0.05, y + 1.0, z + 0.5); for (const d of [-0.75, 0.75]) bx(tb, col(SHUT[i % 3]), fx2 - 0.06, y, z + d - 0.22, fx2 + 0.06, y + 1.0, z + d + 0.22); bx(tb, col("#7a4a2a"), fx2 - s2 * 0.25 - 0.1, y - 0.2, z - 0.55, fx2 - s2 * 0.05, y, z + 0.55); bx(tb, col("#f4f8fc"), fx2 - s2 * 0.25 - 0.1, y, z - 0.55, fx2 - s2 * 0.05, y + 0.08, z + 0.55); }
          bx(tb, col("#9a5a42"), (x0 + x1) / 2 - 0.35, hh, zc + 1.2, (x0 + x1) / 2 + 0.35, hh + rh + 1.0, zc + 1.9);
        } else {
          // broken walls (jagged tops), a chimney left standing, a burnt beam, rubble heaps
          const seg = 5;
          for (let k = 0; k < seg && i !== 10; k++) { const za = zA + (k * 6.2) / seg, zb = za + 6.2 / seg - 0.02, y = 0.6 + Math.abs(Math.sin(i * 3.1 + k * 1.7)) * (hh - 1.2); bx(tb, wcol, face - (s2 > 0 ? 0 : 0.4), 0, za, face + (s2 > 0 ? 0.4 : 0), y, zb); }
          for (let k = 0; k < 3; k++) { const xa = x0 + (k * 6) / 3, y = 0.5 + Math.abs(Math.sin(i * 1.3 + k)) * 2.5; bx(tb, wcol, xa, 0, zA, xa + 2, y, zA + 0.4); }
          bx(tb, col("#7a4a3a"), (x0 + x1) / 2 - 0.35, 0, zc + 1.2, (x0 + x1) / 2 + 0.35, hh + 1.5, zc + 1.9);
          tb.add(new THREE.BoxGeometry(0.2, 5, 0.2).rotateZ(0.9 * s2).translate((x0 + x1) / 2, 1.8, zc - 1), col("#2a1e16"));
          for (let k = 0; k < 6; k++) tb.add(new THREE.IcosahedronGeometry(0.8 + (k % 3) * 0.5, 0).scale(1.4, 0.6, 1.2).translate((x0 + x1) / 2 + (k % 3 - 1) * 1.6, 0.2, zA + 1 + k * 0.8), col(["#8a8278", "#a08a72", "#6a625a"][k % 3]));
          for (let k = 0; k < 3; k++) tb.add(new THREE.IcosahedronGeometry(0.5 + (k % 2) * 0.3, 0).scale(1.4, 0.5, 1).translate(s2 * (3.3 - 0.3 * k), 0.15, zA + 1.5 + 1.6 * k), col(["#8a8278", "#a08a72"][k % 2]));
        }
      }
      if (ruined) { // the doorway with nothing behind it (left side, z 7.4): a scrap of wall and a door frame
        const fz = 7.4; bx(tb, col("#e8d8b8"), -4.4, 0, fz - 1.6, -4.0, 3.4, fz - 0.6); bx(tb, col("#e8d8b8"), -4.4, 0, fz + 0.6, -4.0, 2.8, fz + 1.4);
        bx(tb, col("#4a2e1e"), -4.45, 2.3, fz - 0.7, -3.95, 2.55, fz + 0.7); for (const d of [-0.62, 0.62]) bx(tb, col("#4a2e1e"), -4.45, 0, fz + d - 0.08, -3.95, 2.55, fz + d + 0.08);
        bx(tb, col("#6a4a32"), -4.1, 0.15, fz - 0.55, -3.98, 0.3, fz + 0.55); // the step
      }
      // street lamps; the church at the end
      for (let z = -24; z < 60; z += 14) for (const s2 of [-1, 1]) { bx(tb, col("#2a2a30"), s2 * 3.5 - 0.06, 0, z - 0.06, s2 * 3.5 + 0.06, 3.6, z + 0.06); if (!ruined || (z % 28 === 4)) bx(tb, col("#3a3a42"), s2 * 3.5 - 0.22, 3.6, z - 0.22, s2 * 3.5 + 0.22, 4.1, z + 0.22); }
      bx(tb, col(ruined ? "#a89a88" : "#e0d4bc"), -5, 0, 62, 5, ruined ? 7 : 10, 74); bx(tb, col(ruined ? "#a89a88" : "#e0d4bc"), -2, 0, 58, 2, ruined ? 13 : 18, 62);
      if (!ruined) tb.add(new THREE.ConeGeometry(2.2, 9, 4).rotateY(Math.PI / 4).translate(0, 22.5, 60), col("#4a7a6a"));
      for (let k = 0; k < 7; k++) tb.add(new THREE.SphereGeometry(30 + 8 * (k % 3), 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.6, 0.5, 1).translate(-150 + k * 50, 0, 150 + (k % 2) * 25), col(ruined ? "#b8b4b0" : "#e4ecf4"));
      tb.build(G);
      if (!ruined) for (let z = -24; z < 60; z += 14) for (const s2 of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), glowM(5, 3.6, 1.6)); l.position.set(s2 * 3.5, 3.85, z); l.layers.set(NOINK); G.add(l); }
      G.position.set(...TOWN); R.add(G); return G;
    };
    this.town = town(false); this.ruin = town(true);

    // ---- the forgery workshop in Rome (LAB): ochre plaster, an arched window over the domes, the press, the bench ----
    const Lg = this.lab, lb = new Batch();
    room(lb, lam("romeWall", () => ({ map: stoneHD("romeWallHD", ["#e0b880", "#d8ac74", "#e8c490", "#d0a46c"], "#b88a5a") })), lam("romeFloor", () => ({ map: stoneHD("romeFloorHD", ["#b8644a", "#a85a42", "#c8705a", "#9a5038"], "#7a4030") })), "#6a4428");
    // the arched window on the back wall (x -2.5..1.5, y 1.4..4.6)
    bx(lb, col("#6a4428"), -2.6, 1.3, 5.9, 1.6, 1.45, 6.0); for (const x of [-2.6, 1.46]) bx(lb, col("#6a4428"), x, 1.3, 5.9, x + 0.14, 3.8, 6.0); bx(lb, col("#6a4428"), -0.57, 1.3, 5.9, -0.43, 4.5, 6.0);
    for (let k = 0; k <= 10; k++) { const a2 = (k / 10) * Math.PI, x = -0.5 - 2.05 * Math.cos(a2), y = 3.8 + 0.9 * Math.sin(a2); bx(lb, col("#6a4428"), x - 0.12, y - 0.08, 5.9, x + 0.12, y + 0.1, 6.0); }
    // the press (x 1.6..3.6, z 2.6..3.8)
    { const iron = col("#2e2e36"), wood = col("#6a4428");
      bx(lb, wood, 1.5, 0, 2.5, 3.7, 0.5, 3.9); for (const x of [1.6, 3.45]) bx(lb, iron, x, 0.5, 2.9, x + 0.15, 2.6, 3.3); bx(lb, iron, 1.5, 2.6, 2.8, 3.7, 2.85, 3.4);
      bx(lb, iron, 1.9, 1.45, 2.75, 3.3, 1.65, 3.45); bx(lb, col("#c8a040"), 2.55, 1.65, 3.0, 2.65, 2.6, 3.2); // platen + screw
      bx(lb, col("#3a3a42"), 1.7, 0.9, 2.6, 3.5, 1.0, 3.6); bx(lb, col("#f4f0e4"), 1.95, 1.0, 2.8, 3.25, 1.02, 3.4); // bed + paper
      lb.add(new THREE.TorusGeometry(0.75, 0.07, 8, 24).rotateY(Math.PI / 2).translate(3.75, 1.6, 3.1), iron); for (let k = 0; k < 4; k++) lb.add(new THREE.BoxGeometry(0.05, 1.5, 0.05).rotateX(k * Math.PI / 4).translate(3.75, 1.6, 3.1), iron);
      lb.add(new THREE.CylinderGeometry(0.2, 0.2, 1.6, 12).rotateZ(Math.PI / 2).translate(2.6, 0.75, 2.45), col("#1e1e22")); }
    // the bench along the left wall (x -5.4..-3.8, z 0.4..6) with envelopes, ink, phone books; shelves and pegs behind
    { const wood = col("#7a4a2a");
      bx(lb, wood, -5.4, 0.82, 0.4, -3.8, 0.92, 5.9); for (const z of [0.5, 3.1, 5.7]) for (const x of [-5.3, -3.95]) bx(lb, col("#5a3420"), x, 0, z, x + 0.1, 0.82, z + 0.1);
      for (let k = 0; k < 5; k++) bx(lb, col("#f4f0e4"), -5.0 + 0.06 * (k % 2), 0.92, 1.0 + k * 0.18, -4.4, 0.98 + 0.04 * k, 1.16 + k * 0.18); // envelope stacks
      for (let k = 0; k < 3; k++) lb.add(new THREE.CylinderGeometry(0.07, 0.08, 0.16, 10).translate(-4.2, 1.0, 2.0 + k * 0.25), col(["#2a3a8a", "#c8323a", "#1e1e22"][k])); // ink pots
      for (let k = 0; k < 4; k++) bx(lb, col(["#d8c060", "#c8a848", "#e0c870", "#b89a40"][k]), -5.2, 0.92 + 0.16 * k, 4.2, -4.4, 1.07 + 0.16 * k, 5.1); // phone books
      for (const y of [2.2, 3.0, 3.8]) { bx(lb, wood, -7.0, y, 0.6, -6.5, y + 0.06, 5.8); for (let k = 0; k < 10; k++) bx(lb, col(["#f4f0e4", "#e8dcc0", "#d8c8a8"][k % 3]), -6.95, y + 0.06, 0.8 + k * 0.5, -6.6, y + 0.3 + 0.04 * (k % 3), 1.2 + k * 0.5); }
      bx(lb, col("#5a3420"), -1.2, 0, 2.3, 0.6, 0.9, 3.4); bx(lb, col("#6a4428"), -1.3, 0.9, 2.2, 0.7, 0.98, 3.5); // the stamp table
      bx(lb, col("#2e2e36"), -0.34, 0.98, 2.7, -0.26, 1.02, 2.74); // easel foot
    }
    bx(lb, col("#8a6a4a"), -7.2, 6.3, -9.2, 7.2, 6.5, 6.2); // ceiling
    lb.build(Lg);
    { const view = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.4), new THREE.MeshBasicMaterial({ map: ctex("romeView", 512, 420, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, "#f8c890"); gr.addColorStop(0.6, "#f4dcb0"); gr.addColorStop(1, "#e8c8a0"); g.fillStyle = gr; g.fillRect(0, 0, 512, 420);
        g.fillStyle = "#a8907a"; g.beginPath(); g.ellipse(300, 260, 90, 80, 0, Math.PI, 0); g.fill(); g.fillRect(212, 255, 176, 60); g.fillRect(290, 140, 20, 50); g.beginPath(); g.arc(300, 140, 14, 0, 7); g.fill();
        g.fillStyle = "#c8785a"; for (let i = 0; i < 9; i++) g.fillRect(i * 60 - 10, 300 + (i % 3) * 12, 56, 140); g.fillStyle = "#e8c8a0"; for (let i = 0; i < 9; i++) g.fillRect(i * 60, 320 + (i % 3) * 12, 36, 18);
        g.fillStyle = "#5a7a4a"; for (const x of [60, 450]) { g.fillRect(x - 3, 230, 6, 80); g.beginPath(); g.ellipse(x, 225, 34, 16, 0, 0, 7); g.fill(); }
      }), color: new THREE.Color(1.5, 1.4, 1.25) }));
      view.rotation.y = Math.PI; view.position.set(-0.5, 3.0, 5.95); Lg.add(view); }
    for (const [x, z] of [[2.6, 2.4], [-4.6, 2.6], [-0.3, 1.8]] as const) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glowM(7, 4.6, 2.0)); l.position.set(x, 3.4, z); l.layers.set(NOINK); Lg.add(l);
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#2a5a3a", side: THREE.DoubleSide })); c.position.set(x, 3.5, z); Lg.add(c);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.4, 4), col("#1e1e22")); cord.position.set(x, 4.8, z); Lg.add(cord); }
    { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), col("#2e2e36")); ring.position.set(-0.3, 1.55, 2.45); Lg.add(ring); }
    this.surgLamp = new THREE.Mesh(new THREE.CircleGeometry(0.01, 4), glowM(1, 1, 1)); Lg.add(this.surgLamp);
    Lg.position.set(...LAB); R.add(Lg);

    // ---- the office: panelled walls, carpet, the big desk, filing cabinets, a window, the desk lamp ----
    const Og = this.office, ob = new Batch();
    room(ob, lam("offWall", () => ({ map: planksHD() })), col("#6a3a3a"), "#5a3a22");
    bx(ob, col("#5a3420"), -1.4, 0, 2.7, 1.4, 0.78, 3.7); bx(ob, col("#6a4428"), -1.5, 0.78, 2.6, 1.5, 0.86, 3.8); // desk
    bx(ob, col("#2a4a3a"), -1.2, 0.86, 2.8, 1.2, 0.87, 3.6); // blotter
    bx(ob, col("#3a2a22"), -0.4, 0, 4.2, 0.4, 0.5, 4.8); bx(ob, col("#3a2a22"), -0.4, 0.5, 4.7, 0.4, 1.5, 4.85); // chair
    for (const x of [-5.6, -4.6, 4.0, 5.0]) { bx(ob, col("#7a8088"), x, 0, 5.2, x + 0.9, 1.9, 5.9); for (let j = 0; j < 3; j++) bx(ob, col("#d8d8d8"), x + 0.35, 0.4 + 0.55 * j, 5.18, x + 0.55, 0.46 + 0.55 * j, 5.2); }
    bx(ob, col("#5a3a22"), 0.8, 2.0, 5.92, 3.6, 4.4, 5.98); // window frame
    bx(ob, col("#2a5a3a"), 0.9, 0.86, 3.2, 1.3, 0.9, 3.5); ob.add(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6).translate(1.1, 1.05, 3.35), col("#c8a040"));
    bx(ob, col("#8a6a4a"), -1.3, 0.86, 2.9, -0.7, 0.98, 3.3); // the in-tray
    bx(ob, col("#5a3a22"), -6.9, 0, -2.5, -6.3, 3.2, 1.5); for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) bx(ob, col(["#8a2a2a", "#2a4a6a", "#5a6a2a", "#a8843a"][(r + k) % 4]), -6.85, 0.25 + r * 0.75, -2.3 + k * 0.4, -6.4, 0.75 + r * 0.75 - 0.05 * (k % 3), -2.0 + k * 0.4); // bookshelf
    bx(ob, col("#3a2a1a"), -3.2, 2.0, 5.92, 3.2 - 3.6, 4.4, 5.98); // map board frame (the map itself is a card)
    bx(ob, col("#6a4a2a"), -5.8, 0, 3.6, -4.6, 0.9, 4.6); bx(ob, col("#d8c8a8"), -5.7, 0.9, 3.7, -4.7, 1.05, 4.5); // side table with files
    bx(ob, col("#6a4a32"), -7.2, 6.3, -9.2, 7.2, 6.5, 6.2); // ceiling
    ob.build(Og);
    this.winDay = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.6, 2.0) })); this.winDay.rotation.y = Math.PI; this.winDay.position.set(2.2, 3.2, 5.9); Og.add(this.winDay);
    this.winNight = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.04, 0.06, 0.16) })); this.winNight.rotation.y = Math.PI; this.winNight.position.set(2.2, 3.2, 5.9); Og.add(this.winNight);
    { const wb = new Batch(); bx(wb, col("#5a3a22"), 2.15, 2.1, 5.86, 2.25, 4.3, 5.9); bx(wb, col("#5a3a22"), 0.9, 3.15, 5.86, 3.5, 3.25, 5.9); wb.build(Og); }
    this.deskLamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), glowM(7, 3.8, 1.2)); this.deskLamp.position.set(1.1, 1.18, 3.3); this.deskLamp.layers.set(NOINK); Og.add(this.deskLamp);
    { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 0.18, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#2a6a4a", side: THREE.DoubleSide })); sh.position.set(1.1, 1.24, 3.35); Og.add(sh); }
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glowM(6, 4.6, 2.6)); l.position.set(0, 5.4, 2.0); l.layers.set(NOINK); Og.add(l); }
    // the U.S. mailbox in the corner and the map of Europe on the back wall
    { const mb = new Batch(), blue = col("#2a4a8a");
      bx(mb, blue, -5.0, 0.25, 1.6, -4.2, 1.15, 2.2); mb.add(new THREE.CylinderGeometry(0.4, 0.4, 0.6, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(-4.6, 1.15, 1.9), blue);
      for (const x of [-4.95, -4.25]) for (const z of [1.65, 2.15]) bx(mb, col("#1e2e5a"), x - 0.04, 0, z - 0.04, x + 0.04, 0.25, z + 0.04);
      bx(mb, col("#1e2e5a"), -4.85, 1.0, 1.58, -4.35, 1.08, 1.6); mb.build(Og);
      const lab2 = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.16), new THREE.MeshLambertMaterial({ map: signTex("usMail", "U.S. MAIL", "", "#2a4a8a", "#f4f0e4") })); lab2.rotation.y = Math.PI; lab2.position.set(-4.6, 0.75, 1.585); Og.add(lab2);
      const map = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshLambertMaterial({ map: ctex("euroMap", 512, 432, (g) => {
        g.fillStyle = "#9ac0d8"; g.fillRect(0, 0, 512, 432); g.fillStyle = "#e8dcb0"; g.strokeStyle = "#5a4a3a"; g.lineWidth = 3;
        const land = [[60, 60], [200, 40], [330, 70], [470, 50], [500, 200], [480, 400], [300, 420], [260, 330], [230, 400], [180, 300], [120, 330], [60, 260], [100, 170]];
        g.beginPath(); land.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = "#d8a8a0"; g.beginPath(); g.moveTo(220, 120); g.lineTo(330, 110); g.lineTo(350, 230); g.lineTo(260, 260); g.lineTo(210, 200); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = "#c8323a"; g.lineWidth = 6; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(260, 380); g.lineTo(300, 250); g.stroke(); g.setLineDash([]);
        g.fillStyle = "#c8323a"; for (const [x, y] of [[262, 382], [300, 250]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
      }) })); map.rotation.y = Math.PI; map.position.set(-1.8, 3.2, 5.9); (map.material as THREE.MeshLambertMaterial).emissive.set("#5a4a3a"); Og.add(map); }
    Og.position.set(...OFFICE); R.add(Og);

    // ---- night sky: stars ----
    const sp: number[] = [];
    for (let i = 0; i < 700; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12345.678) % 1; const az = Math.abs(u) * Math.PI * 2, el = 0.08 + Math.abs(v) * 1.4; sp.push(Math.cos(el) * Math.cos(az) * 900, Math.sin(el) * 900, Math.cos(el) * Math.sin(az) * 900); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: starTex(), color: new THREE.Color(2.2, 2.2, 2.4), size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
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
  private placeCars(list: CarPlace[], lightsOn: boolean) {
    const used = new Map<string, number>();
    for (const c of list) {
      const key = `${c.kind}|${c.color}`, n = used.get(key) ?? 0;
      let arr = this.cars.get(key);
      if (!arr) { arr = []; this.cars.set(key, arr); }
      while (arr.length <= n) { const v = vehicle(c.kind, c.color); this.root.add(v.g); arr.push(v); }
      const v = arr[n]; used.set(key, n + 1);
      v.g.visible = true; v.g.position.set(c.x, c.y ?? 0, c.z); v.g.rotation.set(c.pitch ?? 0, c.yaw, c.roll ?? 0, "YXZ");
      for (const l of v.lights) l.visible = lightsOn;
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
    const explain = id === 17;
    const inside = s.set === "lab" || s.set === "office" || s.set === "park";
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
    CARD_K.uGain.value = s.light === "night" ? (explain ? 0.95 : 0.88) : s.light === "lamp" ? 0.97 : 1.03;
    if (explain) { CHAR.uCharTint.value.set(0.95, 0.8, 0.66); TONE.uLitCol.value.set(0.7, 0.62, 0.62); }
    if (inside) { TONE.uShadeCol.value.set(0.5, 0.4, 0.32); TONE.uShadeLift.value.set(0.08, 0.06, 0.05); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (explain) { this.fog.near = 4; this.fog.far = 22; this.fog.color.setRGB(0.05, 0.05, 0.09); }
    if (inside && !explain) { this.fog.near = 30; this.fog.far = 200; }
    scene.fog = this.fog; scene.background = null;
    const nightOut = !inside && (s.light as string) === "night";
    const storm = 0;
    // toon light: flat tones from one side, people always bright
    TONE.uFlat.value = 1; TONE.uBounce.value.set(0, 0, 0); CHAR.uGrad.value = 0; CHAR.uBodyGrad.value = 0; CHAR.uCharShade.value = 1; CHAR.uSideTint.value.set(1, 1, 1); CHAR.uCharTint.value.lerp(new THREE.Vector3(1, 1, 1), nightOut ? 0.55 : 0.8); CARD_K.uGain.value = nightOut ? 1.0 : 1.08;
    if (s.light === "day" && !inside && !storm) { TONE.uLitCol.value.set(1.16, 1.13, 1.08); TONE.uShadeCol.value.set(0.34, 0.33, 0.47); TONE.uShadeLift.value.set(0.04, 0.045, 0.1); } else if (inside && (s.light === "day" || s.light === "lamp") && !(s as { pit?: boolean }).pit) { TONE.uLitCol.value.set(1.13, 1.02, 0.9); TONE.uShadeCol.value.set(0.84, 0.72, 0.7); TONE.uShadeLift.value.set(0.05, 0.04, 0.04); }
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden";
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.06).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    this.stars.visible = s.light === "night" && s.set === "dmz"; this.stars.position.copy(cam.position);
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.park.visible = s.set === "park"; this.lab.visible = s.set === "lab"; this.office.visible = s.set === "office"; this.dmz.visible = s.set === "dmz";
    this.town.visible = s.set === "town"; this.ruin.visible = s.set === "ruin";
    const nightOffice = explain;
    this.deskLamp.visible = true; this.winDay.visible = !nightOffice; this.winNight.visible = nightOffice; this.surgLamp.visible = true;
    // ---- cast + effects + traffic ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.placeCars(st.cars, s.light !== "day" && !inside);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const vd = cam.getWorldDirection(V(0, 0, 0)), yawAll = Math.atan2(-vd.x, -vd.z); let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, hgt, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, hgt, kk, p.draw);
      a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? yawAll, p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = true;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft); e2.mesh.castShadow = !p.soft && !p.flat && p.w > 0.2 && p.z > cam.position.z - 40; e2.mesh.visible = true; e2.mesh.position.set(p.x, p.y, p.z);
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
export { DMZ };
