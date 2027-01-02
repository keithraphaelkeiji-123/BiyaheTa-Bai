import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, Kit } from "./build";
import { ctex, cloudHD, grassHD, planksHD, stoneHD, cobbleHD, facadeHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, FARM, SHOP, MUSEUM, COURT, STREET, MODERN, PIT, camAt, ShotDef } from "./story";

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
/** an interior room (floor, four walls, ceiling beams), centred on x, from z = -9 to 6 */
const room = (b: Batch, wallM: THREE.Material, floorM: THREE.Material, beamCol: string, hgt = 6, pit?: [number, number]) => {
  if (pit) { const [X, Z] = pit; // the floor leaves the pit open (a whole floor hid the giant)
    bx(b, floorM, -7, -0.2, -9, 7, 0, -Z, 2); bx(b, floorM, -7, -0.2, Z, 7, 0, 6, 2); bx(b, floorM, -7, -0.2, -Z, -X, 0, Z, 2); bx(b, floorM, X, -0.2, -Z, 7, 0, Z, 2);
  } else bx(b, floorM, -7, -0.2, -9, 7, 0, 6, 2);
  bx(b, wallM, -7.2, 0, -9, -7, hgt, 6, 3); bx(b, wallM, 7, 0, -9, 7.2, hgt, 6, 3); bx(b, wallM, -7, 0, 6, 7, hgt, 6.2, 3); bx(b, wallM, -7, 0, -9.2, 7, hgt, -9, 3);
  bx(b, col(beamCol), -7, hgt, -9, 7, hgt + 0.3, 6);
};
const signTexC = (key: string, text: string, bg: string, fg: string, w = 1024, h = 256, font = "serif") => ctex(key, w, h, (g) => {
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
/** a gas lamp post at (x, z) */
const lampPost = (b: Batch, parent: THREE.Object3D, x: number, z: number) => {
  bx(b, col("#1e2a24"), x - 0.06, 0, z - 0.06, x + 0.06, 3.2, z + 0.06); bx(b, col("#1e2a24"), x - 0.22, 3.2, z - 0.22, x + 0.22, 3.26, z + 0.22);
  b.add(new THREE.ConeGeometry(0.3, 0.3, 4).rotateY(Math.PI / 4).translate(x, 3.8, z), col("#1e2a24"));
  return glow(parent, x, 3.48, z, 0.17);
};
const tree = (b: Batch, x: number, z: number, s: number, c = "#d8862a") => {
  b.add(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.2 * s, 6).translate(x, 1.1 * s, z), col("#5a3e2a"));
  b.add(new THREE.IcosahedronGeometry(1.5 * s, 1).scale(1, 0.9, 1).translate(x, 3.0 * s, z), col(c));
  b.add(new THREE.IcosahedronGeometry(1.0 * s, 1).translate(x + 0.7 * s, 3.6 * s, z + 0.3 * s), col(c));
};

// ---------------- the giant ----------------
/** the stone man, built standing (feet at y 0, head at y 3.05, face +z); cast.ts lays it on its back with yaw / pitch.
 *  The real one: about ten feet, gypsum, lying slightly curled with the right hand on the belly. */
const giantGeo = (b: Batch, m: THREE.Material, dark: THREE.Material) => {
  const cap = (r: number, a: THREE.Vector3, c: THREE.Vector3, sx = 1, sz = 1) => {
    const d = c.clone().sub(a), L = d.length(), geo = new THREE.CapsuleGeometry(r, Math.max(0.01, L), 6, 14).scale(sx, 1, sz);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); b.add(geo, m);
  };
  b.add(new THREE.SphereGeometry(0.21, 20, 16).scale(1, 1.18, 1.08).translate(0, 2.8, 0.02), m); // head
  b.add(new THREE.ConeGeometry(0.05, 0.12, 8).rotateX(Math.PI / 2).translate(0, 2.8, 0.26), m); // nose
  bx(b, m, -0.15, 2.86, 0.13, 0.15, 2.9, 0.22); // brow
  for (const s of [-1, 1]) { b.add(new THREE.SphereGeometry(0.05, 10, 8).scale(0.5, 1, 1).translate(s * 0.215, 2.8, 0), m); b.add(new THREE.SphereGeometry(0.035, 8, 6).translate(s * 0.08, 2.84, 0.2), dark); }
  bx(b, dark, -0.07, 2.66, 0.215, 0.07, 2.675, 0.24); // the mouth line
  cap(0.1, V(0, 2.45, 0), V(0, 2.62, 0.02));
  b.add(new THREE.CapsuleGeometry(0.3, 0.7, 8, 16).scale(1.4, 1, 0.78).translate(0, 2.0, 0), m); // chest + belly
  b.add(new THREE.SphereGeometry(0.36, 16, 12).scale(1.05, 0.7, 0.72).translate(0, 1.5, 0), m); // hips
  for (const s of [-1, 1]) {
    cap(0.15, V(s * 0.2, 1.45, 0), V(s * 0.21, 0.85, 0.06)); cap(0.12, V(s * 0.21, 0.85, 0.06), V(s * 0.2, 0.14, -0.02));
    b.add(new THREE.SphereGeometry(0.1, 12, 10).scale(1, 0.7, 2.0).translate(s * 0.2, 0.08, 0.1), m); // foot
    for (let k = 0; k < 5; k++) b.add(new THREE.SphereGeometry(0.028 - 0.003 * k, 8, 6).translate(s * (0.13 + 0.035 * k), 0.08, 0.28 - 0.01 * k), m); // toes
  }
  cap(0.11, V(-0.48, 2.36, 0), V(-0.55, 1.75, 0.0)); cap(0.09, V(-0.55, 1.75, 0.0), V(-0.5, 1.2, 0.04)); // left arm at the side
  b.add(new THREE.SphereGeometry(0.08, 10, 8).scale(0.8, 1.3, 0.6).translate(-0.5, 1.1, 0.05), m);
  cap(0.11, V(0.48, 2.36, 0), V(0.52, 1.85, 0.1)); cap(0.09, V(0.52, 1.85, 0.1), V(0.12, 1.75, 0.27)); // right hand on the belly
  b.add(new THREE.SphereGeometry(0.08, 10, 8).scale(1.3, 0.8, 0.6).translate(0.05, 1.75, 0.3), m);
};

// ---------------- vehicles and big props ----------------
/** giant: the stone man (paint = stone colour); tripod: three poles and a pulley over the pit; wagon: a farm wagon (front +z);
 *  buggy: a black one-horse buggy (front +z); bandwagon: a red and gold circus band wagon (front +z); drape: the cloth over
 *  Barnum's copy; block: an uncarved gypsum block (the shed) */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(paint), dark = col("#1e1e22"), wood = col("#7a5a3a");
  const wheel = (x: number, y: number, z: number, r: number, c: THREE.Material = dark, spokes = col("#c8a040")) => {
    b.add(new THREE.TorusGeometry(r, 0.04, 6, 24).rotateY(Math.PI / 2).translate(x, y, z), c);
    for (let k = 0; k < 6; k++) b.add(new THREE.CylinderGeometry(0.018, 0.018, 2 * r, 4).rotateX((k * Math.PI) / 6).translate(x, y, z), spokes);
    b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10).rotateZ(Math.PI / 2).translate(x, y, z), c);
  };
  if (kind === "giant") {
    giantGeo(b, lam("gyps" + paint, () => ({ color: paint })), col("#6a6458"));
  } else if (kind === "tripod") {
    for (const a of [0, 2.1, 4.2]) { const geo = new THREE.CylinderGeometry(0.06, 0.07, 4.6, 6); geo.translate(0, 2.3, 0); geo.rotateX(0.38); geo.rotateY(a); geo.translate(1.4 * Math.sin(a), 0, 1.4 * Math.cos(a)); b.add(geo, wood); }
    b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12).rotateZ(Math.PI / 2).translate(0, 4.15, 0), dark);
  } else if (kind === "wagon") {
    wheel(-0.85, 0.45, -1.1, 0.45, dark, wood); wheel(0.85, 0.45, -1.1, 0.45, dark, wood); wheel(-0.85, 0.38, 1.0, 0.38, dark, wood); wheel(0.85, 0.38, 1.0, 0.38, dark, wood);
    bx(b, body, -0.8, 0.6, -1.9, 0.8, 0.7, 1.7); for (const s of [-1, 1]) bx(b, body, s * 0.8 - 0.05, 0.7, -1.9, s * 0.8 + 0.05, 1.05, 1.7);
    bx(b, body, -0.8, 0.7, -1.95, 0.8, 1.05, -1.85); bx(b, wood, -0.05, 0.5, 1.7, 0.05, 0.6, 3.4);
  } else if (kind === "buggy") {
    wheel(-0.7, 0.55, -0.5, 0.55); wheel(0.7, 0.55, -0.5, 0.55); wheel(-0.7, 0.4, 0.8, 0.4); wheel(0.7, 0.4, 0.8, 0.4);
    bx(b, body, -0.6, 0.7, -0.9, 0.6, 1.0, 1.0); bx(b, body, -0.6, 1.0, -0.9, 0.6, 1.5, -0.5);
    b.add(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 1.5, -0.6).scale(1, 0.8, 0.6), dark);
    for (const s of [-1, 1]) bx(b, wood, s * 0.35 - 0.03, 0.75, 1.0, s * 0.35 + 0.03, 0.82, 2.8);
  } else if (kind === "bandwagon") {
    const red = col("#b8282e"), gold = col("#e0b040");
    wheel(-1.05, 0.7, -1.6, 0.7, red, gold); wheel(1.05, 0.7, -1.6, 0.7, red, gold); wheel(-1.05, 0.6, 1.5, 0.6, red, gold); wheel(1.05, 0.6, 1.5, 0.6, red, gold);
    bx(b, red, -1.0, 0.9, -2.4, 1.0, 2.1, 2.2); bx(b, gold, -1.06, 0.95, -2.45, 1.06, 1.05, 2.25); bx(b, gold, -1.06, 1.95, -2.45, 1.06, 2.05, 2.25);
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) b.add(new THREE.CircleGeometry(0.22, 16).rotateY((s * Math.PI) / 2).translate(s * 1.01, 1.5, -1.8 + k * 0.9), gold);
    bx(b, gold, -1.05, 2.1, -2.45, 1.05, 2.18, 2.25); for (const x of [-1.0, 1.0]) for (const z of [-2.4, 2.2]) bx(b, gold, x - 0.04, 2.1, z - 0.04, x + 0.04, 2.7, z + 0.04);
    bx(b, red, -0.6, 2.18, 1.6, 0.6, 2.9, 2.2); bx(b, gold, -0.08, 0.6, 2.2, 0.08, 0.7, 4.2);
  } else if (kind === "drape") {
    b.add(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.9, 0.55, 0.62), lam("drapeM", () => ({ color: "#7a1e2a", side: THREE.DoubleSide })));
  } else if (kind === "block") {
    bx(b, lam("gypBlock", () => ({ color: "#ddd6c8" })), -0.4, -0.35, -0.38, 0.4, 0.35, 0.38);
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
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
  private shadowR = new Map<number, number>();
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<LName, THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private farm = new THREE.Group(); private tent = new THREE.Group(); private shop = new THREE.Group(); private museum = new THREE.Group();
  private court = new THREE.Group(); private street = new THREE.Group(); private modern = new THREE.Group();
  private moon!: THREE.Mesh; private nightGlows: THREE.Mesh[] = []; private winMat!: THREE.MeshBasicMaterial;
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
      m.position.set(Math.cos(a) * d, 90 + (i % 4) * 34, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }
    const grass = lam("grassG", () => { const t = grassHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const dirtTex = () => ctex("dirtTex", 512, 512, (g, r) => { g.fillStyle = "#8a6a46"; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? "rgba(110,80,50,0.5)" : "rgba(170,140,100,0.5)"; g.fillRect(r() * 512, r() * 512, 4, 4); } });
    const dirt = lam("dirtL", () => { const t = dirtTex(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const earth = lam("earthW", () => ({ color: "#6a4a30" })), wood = () => col("#7a5a3a");

    // ---- the farm (FARM): ground with the pit at the origin, a dirt mound, the barn, the house, fences, autumn trees ----
    const Fg = this.farm, fb = new Batch();
    { const X = 2.1, Z = 1.0, E = 400;
      fb.add(quad(V(-E, 0, E), V(E, 0, E), V(E, 0, Z), V(-E, 0, Z), 100, 50), grass); fb.add(quad(V(-E, 0, -Z), V(E, 0, -Z), V(E, 0, -E), V(-E, 0, -E), 100, 50), grass);
      fb.add(quad(V(-E, 0, Z), V(-X, 0, Z), V(-X, 0, -Z), V(-E, 0, -Z), 50, 1), grass); fb.add(quad(V(X, 0, Z), V(E, 0, Z), V(E, 0, -Z), V(X, 0, -Z), 50, 1), grass);
      // backing under the seams of the ground quads (hairline cracks blinked as black dots)
      for (const z of [-Z, Z]) for (const [x0, x1] of [[-E, -X - 0.2], [X + 0.2, E]]) fb.add(quad(V(x0, -0.03, z + 0.3), V(x1, -0.03, z + 0.3), V(x1, -0.03, z - 0.3), V(x0, -0.03, z - 0.3), 50, 0.1), grass);
      bx(fb, earth, -X - 0.2, -PIT, -Z - 0.2, X + 0.2, -PIT - 0.1, Z + 0.2); // pit floor
      bx(fb, earth, -X - 0.2, -PIT, -Z - 0.2, -X, -0.012, Z + 0.2); bx(fb, earth, X, -PIT, -Z - 0.2, X + 0.2, -0.012, Z + 0.2); bx(fb, earth, -X, -PIT, -Z - 0.2, X, -0.012, -Z); bx(fb, earth, -X, -PIT, Z, X, -0.012, Z + 0.2);
      fb.add(new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.6, 0.8, 1.1).translate(3.6, 0, 1.6), dirt); // the mound of dug earth
      fb.add(quad(V(-200, 0.01, -6.0), V(200, 0.01, -6.0), V(200, 0.01, -9.5), V(-200, 0.01, -9.5), 60, 1), dirt); // the lane
      // the red barn and the white farmhouse
      bx(fb, col("#a83a2e"), -19, 0, 10, -7, 5, 18); fb.add(new THREE.CylinderGeometry(4.6, 4.6, 12, 3, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.55, 1).translate(-13, 6.1, 14), col("#5a3a2e"));
      bx(fb, col("#f0ece0"), -14.5, 0, 9.96, -11.5, 3.6, 10.0); bx(fb, col("#a83a2e"), -13.1, 0, 9.94, -12.9, 3.6, 9.98);
      bx(fb, col("#ece6d6"), 12, 0, 14, 20, 4.5, 20); fb.add(new THREE.ConeGeometry(6.2, 3.0, 4).rotateY(Math.PI / 4).scale(1, 1, 0.72).translate(16, 6.0, 17), col("#4a4a56"));
      for (const x of [13.2, 15.4, 18.6]) bx(fb, col("#3a4a6a"), x, 1.6, 13.96, x + 0.9, 2.9, 14.0); bx(fb, col("#6a3a2a"), 16.8, 0, 13.96, 17.8, 2.3, 14.0);
      bx(fb, col("#d8d0c0"), 18.6, 4.5, 15.2, 19.4, 7.0, 16.0);
      // rail fences along the lane
      for (let x = -40; x < 40; x += 2.5) if (x !== 0) bx(fb, col("#7a5a3a"), x, 0, -5.2, x + 0.12, 1.1, -5.08); // the gate is open at x 0
      for (const y of [0.45, 0.85]) for (const [x0, x1] of [[-40, -2.4], [2.5, 40]]) bx(fb, col("#7a5a3a"), x0, y, -5.18, x1, y + 0.08, -5.1);
      // autumn trees, haystacks, a plough, the far hills
      const fall = ["#d8862a", "#c8502a", "#e0b03a", "#a8642a"];
      for (let i = 0; i < 14; i++) tree(fb, -50 + i * 8 + (i % 3) * 2, 26 + (i % 2) * 4, 1.4 + (i % 3) * 0.3, fall[i % 4]);
      for (let i = 0; i < 6; i++) tree(fb, -36 + i * 13, -16 - (i % 2) * 3, 1.3, fall[(i + 1) % 4]);
      for (const [x, z] of [[9, 7], [-6, 22], [24, 4]] as const) { fb.add(new THREE.CylinderGeometry(1.2, 1.4, 1.6, 10).translate(x, 0.8, z), col("#d8b860")); fb.add(new THREE.ConeGeometry(1.3, 1.1, 10).translate(x, 2.15, z), col("#c8a850")); }
      for (let k = 0; k < 6; k++) fb.add(new THREE.ConeGeometry(70, 30 + 10 * (k % 2), 7).translate(-260 + k * 100, -6, 180 + (k % 2) * 40), col(["#8a8a5a", "#9a7a4a"][k % 2]));
      for (let k = 0; k < 4; k++) fb.add(new THREE.ConeGeometry(60, 22, 7).translate(-150 + k * 100, -6, -160), col("#8a8a5a"));
      // a barrel by the pit (the ledger shot) and the tin table at the tent door
      fb.add(new THREE.CylinderGeometry(0.34, 0.3, 0.9, 14).translate(3.1, 0.45, -2.75), wood());
      bx(fb, wood(), -1.55, 0.82, -3.95, -0.75, 0.88, -3.35); for (const x of [-1.5, -0.8]) for (const z of [-3.9, -3.4]) bx(fb, col("#4a3420"), x - 0.03, 0, z - 0.03, x + 0.03, 0.82, z + 0.03);
      bx(fb, col("#8a9098"), -1.3, 0.88, -3.75, -1.0, 0.98, -3.55); }
    fb.build(Fg);
    // the striped tent over the pit: x -4..4, z -3..3, the door on the -z side
    { const tb = new Batch(), stripe = lam("tentStripe", () => { const t = ctex("tentT", 256, 256, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f0e8d4" : "#c8323a"; g.fillRect(i * 32, 0, 32, 256); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t, side: THREE.DoubleSide }; });
      tb.add(quad(V(-4, 0, 3), V(4, 0, 3), V(4, 2.8, 3), V(-4, 2.8, 3), 4, 1), stripe); tb.add(quad(V(-4, 0, -3), V(-4, 0, 3), V(-4, 2.8, 3), V(-4, 2.8, -3), 1.5, 1), stripe); tb.add(quad(V(4, 0, 3), V(4, 0, -3), V(4, 2.8, -3), V(4, 2.8, 3), 1.5, 1), stripe);
      tb.add(quad(V(-4, 0, -3), V(-1.3, 0, -3), V(-1.3, 2.8, -3), V(-4, 2.8, -3), 1.4, 1), stripe); tb.add(quad(V(1.3, 0, -3), V(4, 0, -3), V(4, 2.8, -3), V(1.3, 2.8, -3), 1.4, 1), stripe);
      tb.add(quad(V(-1.3, 2.3, -3), V(1.3, 2.3, -3), V(1.3, 2.8, -3), V(-1.3, 2.8, -3), 1.3, 0.25), stripe);
      tb.add(new THREE.ConeGeometry(5.66, 2.6, 4, 1, true).rotateY(Math.PI / 4).translate(0, 4.1, 0), stripe);
      tb.add(new THREE.CylinderGeometry(0.06, 0.06, 6, 6).translate(0, 3, 0), col("#6a4a2a"));
      for (const x of [-1.3, 1.3]) tb.add(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 6).translate(x, 1.4, -3), col("#6a4a2a"));
      tb.build(this.tent);
      plane(this.tent, 2.4, 0.6, lam("tentSign", () => ({ map: signTexC("tentSignT", "SEE THE GIANT  50¢", "#f4ead0", "#2a2a4a", 1024, 256) })), -0.8, 2.95, -4.08, Math.PI);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), lam("pennant", () => ({ color: "#c8323a", side: THREE.DoubleSide }))); fl.position.set(0.35, 6.2, 0); this.tent.add(fl);
      glow(this.tent, 0, 2.4, 0, 0.13); glow(this.tent, -2.6, 1.9, 2.2, 0.1); }
    Fg.add(this.tent);
    Fg.position.set(...FARM); R.add(Fg);

    // ---- the Chicago stone shed (SHOP): plank walls, the carving bench at the origin, tools, lamps, chips ----
    const Sg = this.shop, sb = new Batch(), sw = new Batch();
    { room(sw, lam("shedWall", () => ({ map: planksHD() })), col("#6a5a48"), "#4a3a2a", 5);
      bx(sb, col("#6a4a2a"), -2.0, 0.7, -0.75, 2.0, 0.8, 0.75); for (const x of [-1.9, 1.9]) for (const z of [-0.65, 0.65]) bx(sb, col("#4a3420"), x - 0.07, 0, z - 0.07, x + 0.07, 0.7, z + 0.07);
      bx(sb, col("#5a3e2a"), -6.9, 1.0, 5.6, 6.9, 1.06, 5.95); // tool shelf
      for (let k = 0; k < 9; k++) { const x = -6 + k * 1.4; bx(sb, col(k % 2 ? "#8a8a90" : "#6a4a2a"), x, 1.5 + 0.2 * (k % 3), 5.9, x + 0.08, 2.6 + 0.2 * (k % 3), 5.96); bx(sb, col("#9a9aa0"), x - 0.15, 2.5 + 0.2 * (k % 3), 5.9, x + 0.23, 2.64 + 0.2 * (k % 3), 5.96); }
      for (let k = 0; k < 4; k++) sb.add(new THREE.CylinderGeometry(0.35, 0.3, 0.9, 12).translate(4.6 + 0.8 * (k % 2), 0.45, 3.6 - 0.8 * Math.floor(k / 2)), col("#7a5a3a"));
      for (let k = 0; k < 5; k++) bx(sb, col("#d8d0c0"), -5.6 + k * 0.7, 0, 3.6, -5.1 + k * 0.7, 0.5 + 0.2 * (k % 2), 4.2); // spare blocks
      for (let k = 0; k < 40; k++) { const a = k * 2.4, r = 1.0 + (k % 7) * 0.25; bx(sb, col("#e8e2d6"), Math.cos(a) * r * 1.6 - 0.05, 0, Math.sin(a) * r - 0.05, Math.cos(a) * r * 1.6 + 0.05, 0.05, Math.sin(a) * r + 0.05); } }
    sw.build(Sg, false); sb.build(Sg);
    { this.winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.08, 0.2) }); plane(Sg, 2.2, 1.6, this.winMat, -3.0, 2.6, 5.98, Math.PI); plane(Sg, 2.2, 1.6, this.winMat, 3.0, 2.6, 5.98, Math.PI);
      for (const [x, z] of [[-1.2, 0.4], [1.4, -0.2], [-4.6, 3.0]] as const) { glow(Sg, x, 3.3, z, 0.15); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.36, 0.26, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#2a3a2a", side: THREE.DoubleSide })); sh.position.set(x, 3.45, z); Sg.add(sh); } }
    Sg.position.set(...SHOP); R.add(Sg);

    // ---- the museum hall (MUSEUM): red walls, a stage at z 1.6..5.5, curtains, the bier, gas lamps, a banner ----
    const Mg = this.museum, mb = new Batch(), mw = new Batch();
    { room(mw, lam("musWall", () => ({ map: ctex("musWallT", 512, 512, (g, r) => { g.fillStyle = "#7a2a2e"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 16; i++) { g.fillStyle = "rgba(220,170,90,0.35)"; g.fillRect(i * 32, 0, 3, 512); } for (let i = 0; i < 300; i++) { g.fillStyle = r() > 0.5 ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.04)"; g.fillRect(r() * 512, r() * 512, 6, 6); } }) })), lam("musFloor", () => ({ map: planksHD() })), "#3a1e1e");
      bx(mb, col("#5a3420"), -5, 0, 1.6, 5, 0.6, 5.8); bx(mb, col("#c8a040"), -5.02, 0.5, 1.58, 5.02, 0.56, 1.62);
      for (const s of [-1, 1]) { bx(mb, col("#a81e2a"), s * 5.0 - 0.6, 0, 1.4, s * 5.0 + 0.6, 5.4, 1.7); for (let k = 0; k < 5; k++) mb.add(new THREE.CylinderGeometry(0.16, 0.2, 5.4, 8).translate(s * (4.5 + 0.22 * k), 2.7, 1.55), col("#981a26")); }
      bx(mb, col("#a81e2a"), -5.6, 4.8, 1.4, 5.6, 5.6, 1.7);
      bx(mb, col("#3a2a2a"), -2.0, 0.6, 2.5, 2.0, 1.1, 3.5); bx(mb, col("#6a1e2a"), -2.05, 1.1, 2.45, 2.05, 1.18, 3.55); // the bier with velvet
      for (const x of [-2.6, 2.6]) { bx(mb, col("#c8a040"), x - 0.04, 0, -0.2, x + 0.04, 1.0, -0.12); }
      bx(mb, col("#a81e2a"), -2.6, 0.85, -0.2, 2.6, 0.9, -0.14); // the velvet rope
      for (let k = 0; k < 6; k++) bx(mb, col("#4a2a20"), -4 + k * 1.6, 0.45, -4, -3.4 + k * 1.6, 0.9, -3.5); }
    mw.build(Mg, false); mb.build(Mg);
    { plane(Mg, 4.5, 0.82, lam("musBanner", () => ({ map: signTexC("musBannerT", "THE GENUINE GIANT", "#f4e4b0", "#8a1e2a", 1536, 280) })), -0.2, 4.1, 5.9, Math.PI);
      for (const x of [-6.3, 6.3]) for (const z of [-4, 0, 4]) glow(Mg, x + (x < 0 ? 0.5 : -0.5), 3.0, z, 0.14);
      for (const x of [-2.5, 0, 2.5]) glow(Mg, x, 5.2, 1.2, 0.12, [6, 5, 3]); }
    Mg.position.set(...MUSEUM); R.add(Mg);

    // ---- the courtroom (COURT): wood panels, the judge's bench at z 4.5, the witness box at (2.6, 0, 2.4), benches, windows ----
    const Cg = this.court, cb = new Batch(), cw = new Batch();
    { room(cw, lam("courtWall", () => ({ map: ctex("courtWallT", 512, 512, (g) => { g.fillStyle = "#e8dcc4"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#6a4428"; g.fillRect(0, 300, 512, 212); for (let i = 0; i < 8; i++) { g.strokeStyle = "#4a2e1a"; g.lineWidth = 6; g.strokeRect(i * 64 + 6, 320, 52, 172); } }) })), lam("courtFloor", () => ({ map: planksHD() })), "#5a3a22", 6.5);
      bx(cb, col("#5a3420"), -2.4, 0, 4.0, 2.4, 1.7, 4.8); bx(cb, col("#7a4a2a"), -2.5, 1.7, 3.9, 2.5, 1.82, 4.9); bx(cb, col("#4a2e1a"), -2.4, 0, 4.8, 2.4, 0.6, 5.9); // bench + dais
      bx(cb, col("#3a2418"), -1.0, 0.6, 5.3, 1.0, 3.2, 5.6); // the judge's chair back
      bx(cb, col("#5a3420"), 1.6, 0, 1.5, 3.8, 1.15, 1.6); bx(cb, col("#5a3420"), 1.6, 0, 1.5, 1.7, 1.15, 3.4); bx(cb, col("#5a3420"), 3.7, 0, 1.5, 3.8, 1.15, 3.4); bx(cb, col("#7a4a2a"), 1.55, 1.15, 1.45, 3.85, 1.22, 1.65);
      for (let r2 = 0; r2 < 3; r2++) { bx(cb, col("#5a3420"), -6, 0.45, -2 - 2 * r2, -0.8, 0.52, -1.4 - 2 * r2); bx(cb, col("#5a3420"), -6, 0.5, -1.45 - 2 * r2, -0.8, 1.2, -1.35 - 2 * r2);
        bx(cb, col("#5a3420"), 0.8, 0.45, -2 - 2 * r2, 6, 0.52, -1.4 - 2 * r2); bx(cb, col("#5a3420"), 0.8, 0.5, -1.45 - 2 * r2, 6, 1.2, -1.35 - 2 * r2); }
      bx(cb, col("#5a3420"), -3.4, 0.75, 0.6, -1.0, 0.82, 1.6); bx(cb, col("#5a3420"), 0.4, 0.75, -0.2, 1.4, 0.82, 0.6); }
    cw.build(Cg, false); cb.build(Cg);
    { const sk = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.3, 2.0) }); for (const x of [-5.2, 5.2]) plane(Cg, 1.6, 2.8, sk, x, 3.6, 6.18, Math.PI);
      const seal = lam("courtSeal", () => ({ map: ctex("sealT", 256, 256, (g) => { g.fillStyle = "#e8dcc4"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#c8a040"; g.beginPath(); g.arc(128, 128, 110, 0, 7); g.fill(); g.fillStyle = "#2a3a6a"; g.beginPath(); g.arc(128, 128, 88, 0, 7); g.fill(); g.fillStyle = "#e8dcc4"; g.font = "bold 40px serif"; g.textAlign = "center"; g.fillText("COURT", 128, 142); }) }));
      plane(Cg, 1.3, 1.3, seal, 0, 4.4, 6.18, Math.PI);
      for (const x of [-3, 3]) glow(Cg, x, 5.6, 1.0, 0.16, [6, 5, 3.2]); }
    Cg.position.set(...COURT); R.add(Cg);

    // ---- Broadway (STREET): cobbles, sidewalks, facades along z 9 and z -16, the museum front at x -5..5, gas lamps ----
    const Bg = this.street, bb = new Batch();
    { const cob = lam("cobL", () => { const t = cobbleHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      bb.add(quad(V(-300, 0, 300), V(300, 0, 300), V(300, 0, -300), V(-300, 0, -300), 150, 150), cob);
      bx(bb, col("#a8a098"), -120, 0, 5.5, 120, 0.15, 9, 0); bx(bb, col("#a8a098"), -120, 0, -16, 120, 0.15, -12.5, 0);
      const fac = [["#c8b8a0", "#3a4a3a"], ["#a87a5a", "#2a3a4a"], ["#d8d0c0", "#5a3a2a"], ["#8a6a5a", "#2a2a3a"]];
      for (let k = -6; k <= 6; k++) { if (k === 0) continue; const [w2, sh] = fac[(k + 8) % 4], hgt = 13 + 3 * ((k + 7) % 3), x0 = k * 10 - 5;
        const m = lam("facS" + k, () => ({ map: facadeHD("st" + k, 10, hgt, { wall: w2, shutter: sh, door: true, brick: k % 3 === 0 }) }));
        bx(bb, col(w2), x0, 0, 9, x0 + 10, hgt, 18); bb.add(quad(V(x0 + 10, 0, 8.99), V(x0, 0, 8.99), V(x0, hgt, 8.99), V(x0 + 10, hgt, 8.99)), m);
        const m2 = lam("facN" + k, () => ({ map: facadeHD("sn" + k, 10, hgt - 2, { wall: fac[(k + 9) % 4][0], shutter: sh, door: true }) }));
        bx(bb, col(fac[(k + 9) % 4][0]), x0, 0, -26, x0 + 10, hgt - 2, -16); bb.add(quad(V(x0, 0, -15.99), V(x0 + 10, 0, -15.99), V(x0 + 10, hgt - 2, -15.99), V(x0, hgt - 2, -15.99)), m2); }
      // the museum front: columns, a big door, banners
      bx(bb, col("#e8e0d0"), -5, 0, 9, 5, 18, 18); for (let k = 0; k < 6; k++) bb.add(new THREE.CylinderGeometry(0.32, 0.36, 7, 14).translate(-4.3 + k * 1.72, 3.5, 8.7), col("#f4efe4"));
      bx(bb, col("#d8d0c0"), -5.2, 7, 8.2, 5.2, 7.8, 9.0); bx(bb, col("#3a2418"), -1.3, 0, 8.96, 1.3, 3.6, 9.0);
      for (let k = 0; k < 4; k++) bx(bb, col("#c8a040"), -5, 0.15 + 0.15 * k, 8.4 - 0.5 * k, 5, 0.3 + 0.15 * k, 9 - 0.5 * k); }
    bb.build(Bg);
    { plane(Bg, 9.4, 2.2, lam("stBanner", () => ({ map: signTexC("stBannerT", "THE ONLY GENUINE GIANT", "#c8323a", "#f8e8b0", 2048, 480) })), 0, 9.4, 8.95, Math.PI);
      plane(Bg, 6.0, 1.0, lam("stMus", () => ({ map: signTexC("stMusT", "MUSEUM", "#2a3a5a", "#f0d890", 1024, 180) })), 0, 12.6, 8.95, Math.PI);
      const lb = new Batch(); for (const x of [-24, -14, -4.5, 6, 16, 26]) this.nightGlows.push(lampPost(lb, Bg, x, 5.9)); for (const x of [-20, -2.4, 14]) this.nightGlows.push(lampPost(lb, Bg, x, -12.9)); lb.build(Bg);
      for (let k = -6; k <= 6; k++) for (let j = 0; j < 3; j++) if ((k * 7 + j * 3) % 4 !== 0) { 
        const pl = plane(Bg, 1.1, 1.6, glowM(2.6, 1.9, 0.9), k * 10 - 2.6 + 2.6 * j - 2.6, 4.6 + 3.6 * (j % 2), 8.93, Math.PI); pl.layers.set(NOINK); this.nightGlows.push(pl); } }
    Bg.position.set(...STREET); R.add(Bg);

    // ---- today's museum shed (MODERN): a big timber shed, the giant's pit at the origin with rails, a placard, spotlights ----
    const Dg = this.modern, db = new Batch(), dw = new Batch();
    { room(dw, lam("modWall", () => ({ map: planksHD() })), lam("modFloor", () => ({ map: stoneHD("modFloorT", ["#b8a888", "#ac9c7e", "#c0b090", "#a89878"], "#8a7a60") })), "#5a4430", 6, [2.26, 1.16]);
      const X = 2.2, Z = 1.1;
      bx(db, earth, -X, -PIT - 0.05, -Z, X, -PIT, Z); bx(db, col("#8a6a4a"), -X - 0.1, -PIT, -Z - 0.1, -X, 0.07, Z + 0.1); bx(db, col("#8a6a4a"), X, -PIT, -Z - 0.1, X + 0.1, 0.07, Z + 0.1); bx(db, col("#8a6a4a"), -X, -PIT, -Z - 0.1, X, 0.07, -Z); bx(db, col("#8a6a4a"), -X, -PIT, Z, X, 0.07, Z + 0.1);
      for (const [x0, z0, x1, z1] of [[-2.9, -1.8, 2.9, -1.8], [-2.9, 1.8, 2.9, 1.8], [-2.9, -1.8, -2.9, 1.8], [2.9, -1.8, 2.9, 1.8]] as const) { bx(db, col("#5a3e28"), Math.min(x0, x1) - 0.04, 0.9, Math.min(z0, z1) - 0.04, Math.max(x0, x1) + 0.04, 0.98, Math.max(z0, z1) + 0.04);
        for (let k = 0; k <= 4; k++) { const x = x0 + (x1 - x0) * k / 4, z = z0 + (z1 - z0) * k / 4; bx(db, col("#5a3e28"), x - 0.04, 0, z - 0.04, x + 0.04, 0.98, z + 0.04); } }
      bx(db, col("#3a2a20"), -3.9, 0, -2.6, -3.84, 1.1, -2.54); bx(db, col("#2a2a30"), -4.25, 1.0, -2.7, -3.5, 1.5, -2.6);
      for (let k = 0; k < 5; k++) bx(db, col("#6a5a3a"), -6.8, 1.2 + 0.2 * k, 2 - k, -6.6, 1.25 + 0.2 * k, 3 - k); }
    dw.build(Dg, false); db.build(Dg);
    { plane(Dg, 0.72, 0.46, lam("placard", () => ({ map: ctex("placardT", 512, 330, (g) => { g.fillStyle = "#2a2a30"; g.fillRect(0, 0, 512, 330); g.fillStyle = "#f0e8d4"; g.textAlign = "center"; g.font = "bold 64px serif"; g.fillText("THE CARDIFF", 256, 110); g.fillText("GIANT", 256, 190); g.font = "bold 44px serif"; g.fillText("1869", 256, 270); }) })), -3.875, 1.25, -2.71, Math.PI, 0.25);
      const sk = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.5, 2.2) }); const s1 = plane(Dg, 4, 2, sk, 0, 6.05, 0, 0, Math.PI / 2); s1.layers.set(NOINK);
      for (const x of [-3, 3]) glow(Dg, x, 4.6, -2.4, 0.13, [6, 5.4, 4]); }
    Dg.position.set(...MODERN); R.add(Dg);

    this.moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 1.9), fog: false })); this.moon.layers.set(NOINK); R.add(this.moon);
    // ---- night sky: stars ----
    const sp: number[] = [];
    for (let i = 0; i < 700; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12345.678) % 1; const az = Math.abs(u) * Math.PI * 2, el = 0.08 + Math.abs(v) * 1.4; sp.push(Math.cos(el) * Math.cos(az) * 900, Math.sin(el) * 900, Math.cos(el) * Math.sin(az) * 900); }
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
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const tentIn = s.set === "farm" && s.light === "lamp";
    const inside = s.set === "shop" || s.set === "museum" || s.set === "court" || s.set === "modern" || tentIn;
    const warm = s.set === "shop" || s.set === "museum" || tentIn;
    const nightOut = (s.set === "farm" || s.set === "street") && s.light === "night";
    // ---- light ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    // one shadow box size per shot, moved in whole shadow texels, so shadows don't crawl while the camera moves
    let Rr = this.shadowR.get(id) ?? 0;
    if (!Rr) { const c0 = camAt(id, s.a + 12); Rr = inside ? 12 : Math.ceil(THREE.MathUtils.clamp(V(...c0.pos).distanceTo(V(...c0.look)) * 1.15 + 11, 8, 90)); this.shadowR.set(id, Rr); }
    const lx = V(0, 1, 0).cross(sunDir).normalize(), ly = sunDir.clone().cross(lx), tx = (2 * Rr) / this.sun.shadow.mapSize.x;
    const sf = focus.clone(), da = sf.dot(lx), db2 = sf.dot(ly);
    sf.addScaledVector(lx, Math.round(da / tx) * tx - da).addScaledVector(ly, Math.round(db2 / tx) * tx - db2);
    this.sun.position.copy(sf).addScaledVector(sunDir, 300); this.sun.target.position.copy(sf);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 600; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    CARD_K.uGain.value = s.light === "night" ? 0.9 : s.light === "lamp" ? 0.97 : 1.03;
    if (inside) { TONE.uShadeCol.value.set(0.5, 0.4, 0.32); TONE.uShadeLift.value.set(0.08, 0.06, 0.05); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    if (warm) { CHAR.uCharTint.value.set(1.0, 0.84, 0.68); TONE.uLitCol.value.set(0.9, 0.74, 0.6); this.fog.near = 7; this.fog.far = 34; this.fog.color.setRGB(0.09, 0.06, 0.05); }
    if (tentIn) { this.fog.near = 3; this.fog.far = 16; this.fog.color.setRGB(0.05, 0.03, 0.03); }
    if (s.set === "street" && s.light === "night") { this.fog.near = 20; this.fog.far = 140; }
    scene.fog = this.fog; scene.background = null;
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
    this.stars.visible = nightOut; this.stars.position.copy(cam.position);
    this.moon.visible = nightOut; if (nightOut) { this.moon.position.set(cam.position.x - 60, cam.position.y + 110, cam.position.z + 300); this.moon.lookAt(cam.position); }
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.farm.visible = s.set === "farm"; this.tent.visible = !!s.tent; this.shop.visible = s.set === "shop"; this.museum.visible = s.set === "museum";
    this.court.visible = s.set === "court"; this.street.visible = s.set === "street"; this.modern.visible = s.set === "modern";
    for (const g2 of this.nightGlows) g2.visible = s.light !== "day";
    // ---- cast + effects + props ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.placeCars(st.cars);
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
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(Math.abs(p.w), p.h)))) continue;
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
export { FARM };
