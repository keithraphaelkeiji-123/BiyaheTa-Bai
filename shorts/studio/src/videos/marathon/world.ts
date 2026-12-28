// "The 1904 Olympic Marathon" as one three.js scene: sky, the dusty Missouri road (fields, fences, orchard, wheat, the well,
// a farmhouse), the stadium with its grandstand, Sullivan's office at night and a Boston street in 1905.
// Cars and cast are posed per frame from stage() (cast.ts). update(id, f, camera) is pure in id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, roofHD, stoneHD, grassHD, facadeHD, planksHD, cobbleHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, ROAD, STAD, OFFICE, BOSTON, camAt, ShotDef } from "./story";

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
/** a 1904 open touring car (nose +z): tub body, two bench seats, brass radiator and lamps, tall spoked wheels */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(paint), dark = col("#1e1e22"), brass = col("#d8a83a"), leather = col("#3a2418");
  const lights: THREE.Mesh[] = [];
  void kind;
  bx(b, dark, -0.7, 0.45, -1.7, 0.7, 0.6, 1.7); // chassis
  bx(b, body, -0.75, 0.6, -1.5, 0.75, 1.15, 0.9); // the tub
  bx(b, body, -0.65, 0.6, 0.9, 0.65, 1.0, 1.75); // the bonnet
  bx(b, brass, -0.55, 0.55, 1.75, 0.55, 1.25, 1.85); bx(b, col("#5a4a3a"), -0.45, 0.65, 1.86, 0.45, 1.15, 1.87); // radiator
  for (const z of [-0.95, 0.25]) { bx(b, leather, -0.68, 0.95, z - 0.4, 0.68, 1.05, z + 0.25); bx(b, leather, -0.68, 1.05, z - 0.45, 0.68, 1.6, z - 0.3); } // two benches
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6).rotateX(-0.6).translate(-0.35, 1.1, 0.88), dark); // steering column (right-hand drive)
  b.add(new THREE.TorusGeometry(0.2, 0.025, 6, 18).rotateX(Math.PI / 2 - 0.6).translate(-0.35, 1.37, 0.71), dark);
  for (const s2 of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 10).rotateX(Math.PI / 2).translate(s2 * 0.6, 1.2, 1.8), brass); bx(b, dark, s2 * 0.82 - 0.04, 0.6, -1.6, s2 * 0.82 + 0.04, 0.66, 1.4); } // lamps + running boards
  for (const z of [-1.15, 1.2]) for (const s2 of [-1, 1]) {
    b.add(new THREE.TorusGeometry(0.42, 0.06, 8, 24).rotateY(Math.PI / 2).translate(s2 * 0.82, 0.45, z), dark);
    for (let k = 0; k < 6; k++) b.add(new THREE.BoxGeometry(0.03, 0.8, 0.03).rotateX((k * Math.PI) / 6).translate(s2 * 0.82, 0.45, z), col("#c8a070"));
    b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10).rotateZ(Math.PI / 2).translate(s2 * 0.82, 0.45, z), brass);
    b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 18, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(s2 * 0.82, 0.52, z), body); // mudguards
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
  private road = new THREE.Group(); private stad = new THREE.Group(); private office = new THREE.Group(); private boston = new THREE.Group();
  private stars: THREE.Points;
  private deskLamp: THREE.Mesh;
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
    // ---- the road (ROAD): dirt road along x, fields, fences, poles, orchard, wheat, the well, the farmhouse ----
    const Rg = this.road, rb = new Batch();
    { const dirt = lam("dirtRoad", () => { const t = ctex("dirtRoadTex", 1024, 512, (g, r) => {
          g.fillStyle = "#d2a873"; g.fillRect(0, 0, 1024, 512);
          for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "228,190,140" : "176,132,88"},${0.15 + r() * 0.25})`; g.beginPath(); g.ellipse(r() * 1024, r() * 512, 8 + r() * 40, 3 + r() * 10, 0, 0, 7); g.fill(); }
          for (const y of [150, 190, 320, 360]) { g.fillStyle = "rgba(150,106,66,0.45)"; g.fillRect(0, y, 1024, 14); }
          for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? "rgba(120,90,60,0.5)" : "rgba(240,210,160,0.5)"; g.fillRect(r() * 1024, r() * 512, 2, 2); }
        }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      const field = lam("dryField", () => { const t = ctex("dryFieldTex", 512, 512, (g, r) => {
          g.fillStyle = "#b8b468"; g.fillRect(0, 0, 512, 512);
          for (let i = 0; i < 900; i++) { g.strokeStyle = r() > 0.5 ? "rgba(150,150,70,0.6)" : "rgba(214,200,120,0.6)"; g.lineWidth = 2; const x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y - 8 - r() * 10); g.stroke(); }
        }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      rb.add(quad(V(-500, -0.03, 500), V(500, -0.03, 500), V(500, -0.03, -500), V(-500, -0.03, -500), 120, 120), field);
      rb.add(quad(V(-400, 0.01, 2.6), V(500, 0.01, 2.6), V(500, 0.01, -2.6), V(-400, 0.01, -2.6), 100, 1), dirt);
      // fences: posts every 2.5 m and two rails, both sides; gaps at the water station, the orchard gate and the farm
      const wood = col("#8a6a48"), woodD = col("#6a4a30");
      for (const z of [-4.5, 4.5]) for (let x = -130; x < 340; x += 2.5) {
        if (z < 0 && x > 94 && x < 106) continue; if (z > 0 && ((x > 164 && x < 176) || (x > -66 && x < -54))) continue;
        bx(rb, woodD, x - 0.06, 0, z - 0.08, x + 0.06, 1.15, z + 0.08);
        for (const y of [0.5, 0.95]) bx(rb, wood, x, y, z - 0.03, x + 2.5, y + 0.08, z + 0.03);
      }
      for (let x = -120; x < 340; x += 30) { bx(rb, woodD, x - 0.1, 0, -6.1, x + 0.1, 7, -5.9); bx(rb, woodD, x - 0.9, 6.4, -6.05, x + 0.9, 6.55, -5.95); } // telegraph poles
      // scattered trees and bushes beyond the fences (kept out of the special spots)
      for (let i = 0; i < 140; i++) { const u = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, v2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
        const x = -140 + u * 480, side = i % 2 ? 1 : -1, z = side * (9 + v2 * 60);
        if (side > 0 && ((x > 150 && x < 330 && z < 34) || (x > -75 && x < -45 && z < 24))) continue; if (side < 0 && x > 90 && x < 112 && z > -14) continue;
        tree(rb, x, z, 0.8 + (i % 4) * 0.3, ["#6a8a3a", "#7a9a42", "#5a7a34", "#8a9a4a"][i % 4]); }
      for (let x = -110; x < 330; x += 13) for (const side of [-1, 1]) { const z = side * (6.5 + 1.5 * Math.abs(Math.sin(x * 0.37))); if (side > 0 && ((x > 150 && x < 330) || (x > -75 && x < -45))) continue; if (side < 0 && ((x > 90 && x < 112) || (x > 52 && x < 66) || (x > 130 && x < 146))) continue; if (Math.sin(x * 1.7 + side) > 0.2) tree(rb, x + 3 * side, z, 0.7 + 0.25 * Math.abs(Math.sin(x)), ["#6a8a3a", "#7a9a42", "#5a7a34"][Math.abs(Math.round(x)) % 3]); else rb.add(new THREE.IcosahedronGeometry(0.8, 1).scale(1.4, 0.8, 1).translate(x, 0.5, z), col("#7a8a3a")); }
      for (let k = 0; k < 10; k++) rb.add(new THREE.SphereGeometry(50 + 12 * (k % 3), 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.8, 0.35, 1).translate(-300 + k * 90, 0, (k % 2 ? 1 : -1) * (150 + (k % 3) * 30)), col(["#a8a45a", "#9aa05a", "#b4a862"][k % 3]));
      // the orchard (x 160..190, z 6..18): rows of apple trees with red apples
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = 161 + i * 7.5 + (j % 2) * 2, z = 7.2 + j * 5; tree(rb, x, z, 1.0, "#5a8a34");
        for (let k = 0; k < 12; k++) { const [bx0, by0, bz0, br] = [[0, 2.9, 0, 1.24], [0.8, 2.5, 0.2, 0.9], [-0.7, 2.6, -0.3, 0.85]][k % 3], a = Math.sin(k * 2.7) * 1.1, e = -0.35 + 0.5 * Math.sin(k * 1.9); // apples hang on the leaves
          rb.add(new THREE.SphereGeometry(0.11, 8, 6).translate(x + bx0 + br * Math.sin(a) * Math.cos(e), by0 + br * Math.sin(e), z + bz0 - br * Math.cos(a) * Math.cos(e)), col(k % 4 ? "#c8302a" : "#a8b02a")); } }
      for (let k = 0; k < 7; k++) rb.add(new THREE.SphereGeometry(0.1, 8, 6).translate(169 + k * 0.5, 0.08, 7.8 - 0.4 * (k % 3)), col(k % 2 ? "#8a5a2a" : "#7a6a2a")); // rotten windfalls
      // the wheat field (x 200..330, z 5..32): low golden blocks striped like stalks, a track of trampled wheat at z 9
      const wheat = lam("wheat", () => { const t = ctex("wheatTex", 256, 128, (g, r) => { g.fillStyle = "#e0b850"; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 400; i++) { g.strokeStyle = r() > 0.5 ? "#c8983a" : "#f4d878"; g.lineWidth = 2; const x = r() * 256; g.beginPath(); g.moveTo(x, 128); g.lineTo(x + (r() - 0.5) * 10, r() * 30); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      bx(rb, wheat, 200, 0, 5.2, 330, 0.5, 7.6, 1.2); bx(rb, wheat, 200, 0, 10.4, 330, 0.5, 32, 1.2); bx(rb, col("#c8a860"), 200, 0, 7.6, 330, 0.06, 10.4);
      for (let k = 0; k < 6; k++) rb.add(new THREE.CylinderGeometry(0.9, 0.9, 1.3, 14).rotateZ(Math.PI / 2).translate(215 + k * 19, 0.9, 20 + (k % 3) * 3), col("#d8b058")); // hay bales
      // the water station (x 100, z -4.6): a stone well with a little roof, a bucket, a barrel, the mile post
      rb.add(new THREE.CylinderGeometry(0.75, 0.8, 0.9, 16, 1, true).translate(100, 0.45, -5.2), lam("wellStone", () => ({ map: stoneHD("wellStoneHD", ["#b8b0a0", "#a8a090", "#c8c0b0", "#9a9284"], "#8a8274"), side: THREE.DoubleSide })));
      rb.add(new THREE.CylinderGeometry(0.7, 0.7, 0.05, 16).translate(100, 0.75, -5.2), col("#3a5a7a"));
      for (const dx of [-0.75, 0.75]) bx(rb, woodD, 100 + dx - 0.06, 0.9, -5.26, 100 + dx + 0.06, 2.4, -5.14);
      rb.add(quad(V(99.1, 2.3, -5.9), V(100.9, 2.3, -5.9), V(100.9, 2.8, -5.2), V(99.1, 2.8, -5.2)), col("#8a4a32")); rb.add(quad(V(100.9, 2.3, -4.5), V(99.1, 2.3, -4.5), V(99.1, 2.8, -5.2), V(100.9, 2.8, -5.2)), col("#8a4a32")); rb.add(quad(V(100.9, 2.3, -5.9), V(99.1, 2.3, -5.9), V(99.1, 2.8, -5.2), V(100.9, 2.8, -5.2)), col("#7a4028")); rb.add(quad(V(99.1, 2.3, -4.5), V(100.9, 2.3, -4.5), V(100.9, 2.8, -5.2), V(99.1, 2.8, -5.2)), col("#7a4028")); // the roof seen from below
      rb.add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8).rotateZ(Math.PI / 2).translate(100, 1.9, -5.2), woodD);
      rb.add(new THREE.CylinderGeometry(0.17, 0.14, 0.3, 10).translate(100.95, 1.05, -4.5), col("#7a7a82")); // bucket on the rim
      rb.add(new THREE.CylinderGeometry(0.38, 0.38, 1.0, 14).translate(101.7, 0.5, -3.9), col("#8a5a32")); for (const y of [0.2, 0.8]) rb.add(new THREE.TorusGeometry(0.385, 0.025, 6, 16).rotateX(Math.PI / 2).translate(101.7, y, -3.9), col("#3a3a42"));
      bx(rb, woodD, 98.25, 0, -3.65, 98.4, 1.35, -3.5); // mile post
      // the farmhouse (x -60, z 9.6..16) with a porch (floor y 0.3, z 8.2..9.6)
      const clap = lam("clap", () => { const t = ctex("clapTex", 256, 256, (g) => { g.fillStyle = "#f0ead8"; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 32) { g.fillStyle = "#c8c0aa"; g.fillRect(0, y, 256, 4); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      bx(rb, clap, -66, 0, 9.6, -54, 4.6, 16, 1.5);
      rb.add(quad(V(-66.4, 4.6, 9.2), V(-53.6, 4.6, 9.2), V(-53.6, 7.4, 12.8), V(-66.4, 7.4, 12.8)), col("#6a3a2a")); rb.add(quad(V(-53.6, 4.6, 16.4), V(-66.4, 4.6, 16.4), V(-66.4, 7.4, 12.8), V(-53.6, 7.4, 12.8)), col("#6a3a2a"));
      rb.add(tri(V(-66, 4.6, 16), V(-66, 7.4, 12.8), V(-66, 4.6, 9.6)), clap); rb.add(tri(V(-54, 4.6, 9.6), V(-54, 7.4, 12.8), V(-54, 4.6, 16)), clap);
      bx(rb, col("#9a7a5a"), -65, 0, 8.1, -55, 0.3, 9.6); // porch floor
      for (const x of [-64.8, -60.8, -59.2, -55.2]) bx(rb, col("#f4f0e4"), x - 0.08, 0.3, 8.15, x + 0.08, 3.0, 8.3); // posts
      rb.add(quad(V(-65.2, 3.0, 7.9), V(-54.8, 3.0, 7.9), V(-54.8, 3.5, 9.6), V(-65.2, 3.5, 9.6)), col("#7a4a32"));
      bx(rb, col("#5a3a22"), -60.6, 0.3, 9.55, -59.4, 2.5, 9.62); // door
      for (const x of [-63.2, -56.8]) { bx(rb, col("#f4f0e4"), x - 0.75, 1.1, 9.55, x + 0.75, 2.5, 9.61); bx(rb, col("#4a6a8a"), x - 0.62, 1.22, 9.54, x + 0.62, 2.38, 9.5); }
      for (let k = 0; k < 5; k++) bx(rb, col("#f4f0e4"), -65 + k * 0.3, 0.3, 8.15, -64.92 + k * 0.3, 1.1, 8.22); bx(rb, col("#f4f0e4"), -65, 1.05, 8.12, -63.6, 1.12, 8.25); // a bit of rail
      // the rocking chair (x -60, z 8.7) and a milk churn
      { const rc = col("#7a4a2a"); bx(rb, rc, -60.35, 0.72, 8.45, -59.65, 0.8, 9.0); bx(rb, rc, -60.35, 0.8, 8.95, -59.65, 1.75, 9.02);
        for (const x of [-60.3, -59.7]) { rb.add(new THREE.TorusGeometry(0.6, 0.03, 6, 20, 1.2).rotateZ(-Math.PI / 2 - 0.6).rotateY(Math.PI / 2).translate(x, 0.95, 8.72), rc); for (const z of [8.5, 8.95]) bx(rb, rc, x - 0.03, 0.38, z - 0.03, x + 0.03, 0.75, z + 0.03); } }
      rb.add(new THREE.CylinderGeometry(0.2, 0.24, 0.7, 12).translate(-57.5, 0.65, 8.8), col("#b8bcc4"));
    }
    rb.build(Rg);
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshLambertMaterial({ map: signTex("mile12", "12 MI", "", "#f4ead0", "#241726"), side: THREE.DoubleSide })); m.position.set(98.32, 1.2, -3.72); Rg.add(m); }
    { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, 1.0) })); w.position.set(-63.2, 1.8, 9.535); w.rotation.y = Math.PI; Rg.add(w); }
    Rg.position.set(...ROAD); R.add(Rg);

    // ---- the stadium (STAD): cinder track along x, finish at x = 0, wooden grandstand with the crowd on +z ----
    const Sg = this.stad, sb = new Batch();
    { const crowd = (k: number) => lam("crowd" + k, () => ({ map: ctex("crowdTex" + k, 2048, 256, (g, r) => {
          g.fillStyle = "#9a7a58"; g.fillRect(0, 0, 2048, 256);
          for (let row = 0; row < 2; row++) for (let x = 10 + row * 22; x < 2048; x += 44 + r() * 8) {
            const y = 70 + row * 110, sk = ["#f5c9a0", "#ffe2c2", "#ecd0b6", "#c99067"][Math.floor(r() * 4)];
            g.fillStyle = ["#2a2a34", "#4a3a2a", "#f4f0e4", "#3a4a6a", "#8a3a3a", "#e8dcc0", "#5a6a3a"][Math.floor(r() * 7)]; g.beginPath(); g.ellipse(x, y + 62, 24, 40, 0, 0, 7); g.fill();
            g.fillStyle = sk; g.beginPath(); g.ellipse(x, y + 8, 15, 18, 0, 0, 7); g.fill(); g.strokeStyle = "#241726"; g.lineWidth = 3; g.stroke();
            const hat = r(); if (hat < 0.45) { g.fillStyle = "#e8d088"; g.fillRect(x - 24, y - 8, 48, 6); g.fillRect(x - 15, y - 20, 30, 13); g.fillStyle = "#2a2a34"; g.fillRect(x - 15, y - 11, 30, 4); }
            else if (hat < 0.7) { g.fillStyle = "#2a2a30"; g.beginPath(); g.ellipse(x, y - 6, 17, 13, 0, Math.PI, 0); g.fill(); g.fillRect(x - 21, y - 7, 42, 5); }
            else if (hat < 0.85) { g.fillStyle = ["#c84a5a", "#f4f0e4", "#6a8ac8"][Math.floor(r() * 3)]; g.beginPath(); g.ellipse(x, y - 10, 30, 9, 0, 0, 7); g.fill(); }
            g.fillStyle = "#241726"; g.fillRect(x - 6, y + 6, 3, 4); g.fillRect(x + 4, y + 6, 3, 4);
          }
        }), side: THREE.DoubleSide }));
      bx(sb, lam("infield", () => ({ map: grassHD() })), -300, -0.05, -300, 300, -0.01, 300, 6);
      const cinder = lam("cinder", () => { const t = ctex("cinderTex", 512, 512, (g, r) => { g.fillStyle = "#b8704a"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 2500; i++) { g.fillStyle = r() > 0.5 ? "rgba(140,80,52,0.6)" : "rgba(210,150,110,0.6)"; g.fillRect(r() * 512, r() * 512, 3, 3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      bx(sb, cinder, -70, -0.01, -2.6, 70, 0.02, 2.6, 4);
      for (const z of [-2.6, 2.6]) bx(sb, col("#f4f0e4"), -70, 0.02, z - 0.05, 70, 0.05, z + 0.05);
      bx(sb, col("#f8f8f4"), -0.08, 0.02, -2.6, 0.08, 0.035, 2.6); // the finish line
      for (const z of [-2.75, 2.75]) bx(sb, col("#f4f0e4"), -0.06, 0, z - 0.06, 0.06, 1.6, z + 0.06); // tape posts
      for (let x = -60; x < 60; x += 2) { bx(sb, col("#f4f0e4"), x, 0, -3.05, x + 0.06, 0.9, -2.99); bx(sb, col("#f4f0e4"), x, 0.85, -3.05, x + 2, 0.92, -2.99); } // inner rail
      // the grandstand (x -32..32): front wall, six stepped rows with the crowd, back wall, roof on posts, bunting
      bx(sb, col("#e8dcc0"), -32, 0, 4.6, 32, 1.1, 4.9);
      for (let r2 = 0; r2 < 6; r2++) { const z = 4.9 + r2 * 1.3, y = 0.6 + r2 * 0.75; bx(sb, col("#8a6a48"), -32, 0, z, 32, y, z + 1.3);
        sb.add(quad(V(32, y, z + 0.05), V(-32, y, z + 0.05), V(-32, y + 1.05, z + 0.05), V(32, y + 1.05, z + 0.05)), crowd(r2 % 3)); }
      bx(sb, col("#7a5a3a"), -32.5, 0, 12.7, 32.5, 6.8, 13.0); for (const x of [-32.4, 32.1]) bx(sb, col("#7a5a3a"), x, 0, 4.6, x + 0.3, 6.8, 13);
      for (let x = -30; x <= 30; x += 6) bx(sb, col("#f4f0e4"), x - 0.1, 1.1, 4.7, x + 0.1, 7.3, 4.9);
      sb.add(quad(V(-33, 7.3, 4.2), V(33, 7.3, 4.2), V(33, 8.0, 13.2), V(-33, 8.0, 13.2)), lam("roofU", () => ({ color: "#c8a878", side: THREE.DoubleSide })));
      for (let x = -32; x < 32; x += 1.2) sb.add(tri(V(x + 1.0, 7.25, 4.25), V(x, 7.25, 4.25), V(x + 0.5, 6.7, 4.25)), col(["#c8323a", "#f4f0e4", "#2a4a8a"][Math.round((x + 32) / 1.2) % 3]));
      for (const x of [-24, -8, 8, 24]) bx(sb, col("#e8e8e8"), x - 0.05, 8.0, 8.5, x + 0.05, 11, 8.6); // flag poles
      // the fair beyond: a white domed palace and trees
      for (const [x, z, s3] of [[-70, 60, 1], [60, 75, 0.8]] as const) { bx(sb, col("#f4f0e4"), x - 22 * s3, 0, z - 8 * s3, x + 22 * s3, 12 * s3, z + 8 * s3); sb.add(new THREE.SphereGeometry(8 * s3, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 12 * s3, z), col("#e8e0d0")); for (let k = -4; k <= 4; k++) bx(sb, col("#e0d8c8"), x + k * 4.6 * s3 - 0.5, 0, z - 8.6 * s3, x + k * 4.6 * s3 + 0.5, 11 * s3, z - 8 * s3); }
      for (let i = 0; i < 40; i++) { const u = Math.abs(Math.sin(i * 3.3) * 4375.5) % 1; tree(sb, -110 + u * 220, (i % 2 ? 22 + (i % 5) * 4 : -30 - (i % 5) * 5), 1.3 + (i % 3) * 0.3, ["#5a8a34", "#6a9a3a"][i % 2]); }
      // the judges' table on the infield
      bx(sb, col("#8a5a32"), 2.2, 0, -5.2, 4.6, 0.8, -4.4); bx(sb, col("#f4f0e4"), 2.1, 0.8, -5.3, 4.7, 0.84, -4.3);
    }
    sb.build(Sg);
    {
      for (const x of [-24, -8, 8, 24]) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshLambertMaterial({ map: ctex("usFlag", 320, 200, (g) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f0e4" : "#c8323a"; g.fillRect(0, i * 200 / 13, 320, 200 / 13 + 1); } g.fillStyle = "#2a3a7a"; g.fillRect(0, 0, 130, 108); g.fillStyle = "#f4f0e4"; for (let a = 0; a < 5; a++) for (let b2 = 0; b2 < 6; b2++) g.fillRect(10 + b2 * 20, 10 + a * 20, 5, 5); }), side: THREE.DoubleSide })); fl.position.set(x - 0.82, 10.4, 8.55); fl.rotation.y = Math.PI; Sg.add(fl); } }
    Sg.position.set(...STAD); R.add(Sg);

    // ---- the office at night: panelled walls, carpet, the big desk, filing cabinets, bookshelf, the desk lamp ----
    const Og = this.office, ob = new Batch();
    room(ob, lam("offWall", () => ({ map: planksHD() })), col("#6a3a3a"), "#5a3a22");
    bx(ob, col("#5a3420"), -1.4, 0, 2.7, 1.4, 0.78, 3.7); bx(ob, col("#6a4428"), -1.5, 0.78, 2.6, 1.5, 0.86, 3.8); // desk
    bx(ob, col("#2a4a3a"), -1.2, 0.86, 2.8, 1.2, 0.87, 3.6); // blotter
    bx(ob, col("#3a2a22"), -0.4, 0, 4.2, 0.4, 0.5, 4.8); bx(ob, col("#3a2a22"), -0.4, 0.5, 4.7, 0.4, 1.5, 4.85); // chair
    for (const x of [-5.6, -4.6, 4.0, 5.0]) { bx(ob, col("#7a8088"), x, 0, 5.2, x + 0.9, 1.9, 5.9); for (let j = 0; j < 3; j++) bx(ob, col("#d8d8d8"), x + 0.35, 0.4 + 0.55 * j, 5.18, x + 0.55, 0.46 + 0.55 * j, 5.2); }
    bx(ob, col("#5a3a22"), 0.8, 2.0, 5.92, 3.6, 4.4, 5.98); // window frame
    bx(ob, col("#2a5a3a"), 0.9, 0.86, 3.2, 1.3, 0.9, 3.5); ob.add(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6).translate(1.1, 1.05, 3.35), col("#c8a040"));
    bx(ob, col("#8a6a4a"), -1.3, 0.86, 2.9, -0.8, 0.98, 3.3); // the in-tray
    ob.add(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 10).translate(-0.9, 0.93, 3.45), col("#1e1e22")); bx(ob, col("#c8a040"), -0.98, 0.86, 3.38, -0.6, 0.88, 3.52); // ink + pen tray
    bx(ob, col("#5a3a22"), -6.9, 0, -2.5, -6.3, 3.2, 1.5); for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) bx(ob, col(["#8a2a2a", "#2a4a6a", "#5a6a2a", "#a8843a"][(r + k) % 4]), -6.85, 0.25 + r * 0.75, -2.3 + k * 0.4, -6.4, 0.75 + r * 0.75 - 0.05 * (k % 3), -2.0 + k * 0.4); // bookshelf
    bx(ob, col("#3a2a1a"), -3.0, 2.2, 5.92, -0.8, 3.8, 5.98); bx(ob, col("#c8b890"), -2.85, 2.35, 5.9, -0.95, 3.65, 5.92); // a framed photo of the stadium
    bx(ob, col("#6a4a2a"), -5.8, 0, 3.6, -4.6, 0.9, 4.6); bx(ob, col("#d8c8a8"), -5.7, 0.9, 3.7, -4.7, 1.05, 4.5); // side table with files
    ob.add(new THREE.CylinderGeometry(0.28, 0.2, 0.6, 12).translate(4.6, 0.3, 3.2), col("#3a3a42")); // waste basket
    bx(ob, col("#6a4a32"), -7.2, 6.3, -9.2, 7.2, 6.5, 6.2); // ceiling
    ob.build(Og);
    { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.04, 0.06, 0.16) })); w.rotation.y = Math.PI; w.position.set(2.2, 3.2, 5.9); Og.add(w);
      const mn = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.0) })); mn.rotation.y = Math.PI; mn.position.set(2.9, 3.8, 5.88); Og.add(mn); }
    { const wb = new Batch(); bx(wb, col("#5a3a22"), 2.15, 2.1, 5.86, 2.25, 4.3, 5.9); bx(wb, col("#5a3a22"), 0.9, 3.15, 5.86, 3.5, 3.25, 5.9); wb.build(Og); }
    this.deskLamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), glowM(7, 3.8, 1.2)); this.deskLamp.position.set(1.1, 1.18, 3.3); this.deskLamp.layers.set(NOINK); Og.add(this.deskLamp);
    { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 0.18, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#2a6a4a", side: THREE.DoubleSide })); sh.position.set(1.1, 1.24, 3.35); Og.add(sh); }
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glowM(6, 4.6, 2.6)); l.position.set(0, 5.4, 2.0); l.layers.set(NOINK); Og.add(l); }
    Og.position.set(...OFFICE); R.add(Og);

    // ---- Boston, 1905 (BOSTON): a brick street along x, rowhouses at z = +-5, the finish banner at x = 12 ----
    const Bg = this.boston, bb = new Batch(), SW = 5;
    { const cob = cobbleHD(); cob.wrapS = cob.wrapT = THREE.RepeatWrapping;
      bb.add(quad(V(-60, 0, SW + 0.2), V(90, 0, SW + 0.2), V(90, 0, -SW - 0.2), V(-60, 0, -SW - 0.2), 56, 4), lam("cobbleHD", () => ({ map: cob })));
      bx(bb, col("#8a8478"), -400, -0.08, -400, 400, -0.04, 400);
      for (const side of [-1, 1]) bx(bb, col("#b0a898"), -60, 0, side > 0 ? SW - 1.4 : -SW, 90, 0.12, side > 0 ? SW : -SW + 1.4);
      let k = 0;
      for (const side of [-1, 1]) for (let x = -40; x < 80; k++) {
        const w = 6.0 + (k % 3) * 1.2, ht = 8.0 + (k % 4) * 1.6, d = 11;
        const z0 = side * SW, z1 = side * (SW + d), x0 = x, x1 = x + w;
        const front = lam(`bf${k}`, () => ({ map: facadeHD(`bosf${k}`, w, ht, { wall: WALLC[k % 4], shutter: SHUT[k % 3], door: true, brick: k % 4 !== 2 }) }));
        const sideM = col(["#9a6a50", "#8a5a46", "#a8745a"][k % 3]);
        if (side > 0) bb.add(quad(V(x1, 0, z0), V(x0, 0, z0), V(x0, ht, z0), V(x1, ht, z0)), front);
        else bb.add(quad(V(x0, 0, z0), V(x1, 0, z0), V(x1, ht, z0), V(x0, ht, z0)), front);
        bx(bb, sideM, x0, 0, Math.min(z0, z1) + (side > 0 ? 0.04 : 0), x1, ht, Math.max(z0, z1) - (side < 0 ? 0.04 : 0));
        bx(bb, col("#d8cbb4"), x0, ht, side > 0 ? z0 : z0 - 0.3, x1, ht + 0.4, side > 0 ? z0 + 0.3 : z0); // cornice
        x += w + 0.02;
      }
      for (let x = -36; x < 80; x += 12) for (const side of [-1, 1]) { const z = side * (SW - 1.1); bx(bb, col("#2a2a30"), x - 0.06, 0, z - 0.06, x + 0.06, 3.6, z + 0.06); bx(bb, col("#3a3a42"), x - 0.22, 3.6, z - 0.22, x + 0.22, 4.1, z + 0.22); }
      for (const z of [-3.9, 3.9]) bx(bb, col("#5a3a22"), 11.9, 0, z - 0.1, 12.1, 5.2, z + 0.1); // banner poles
      for (const z of [-2.8, 2.8]) bx(bb, col("#f4f0e4"), -0.06, 0, z - 0.06, 0.06, 1.6, z + 0.06); // the finish posts at x = 0
      bx(bb, col("#f8f8f4"), -0.08, 0.005, -3.6, 0.08, 0.02, 3.6);
    }
    bb.build(Bg);
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.72), new THREE.MeshLambertMaterial({ map: signTex("bosSign", "BOSTON 1905", "", "#f4ead0", "#8a1e2e"), side: THREE.DoubleSide })); m.position.set(27, 4.6, -0.7); m.rotation.y = -Math.PI / 2; Bg.add(m); const rp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 10), new THREE.MeshLambertMaterial({ color: "#5a4a3a" })); rp.position.set(27.06, 4.94, 0); Bg.add(rp); }
    Bg.position.set(...BOSTON); R.add(Bg);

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
    const explain = s.set === "office";
    const inside = s.set === "office";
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
    this.stars.visible = false; this.stars.position.copy(cam.position);
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.road.visible = s.set === "road"; this.stad.visible = s.set === "stad"; this.office.visible = s.set === "office"; this.boston.visible = s.set === "boston";
    this.deskLamp.visible = true;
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
export { ROAD };
