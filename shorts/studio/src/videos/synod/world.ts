// "The Toledo War" (built from the Acoustic Kitty engine) as one three.js scene: sky, the border (the muddy Toledo
// Strip between Ohio's and Michigan's camps, the village of Toledo on the river), the hall of Congress (podium, desks,
// flags; by night the foggy amber-lamp room of the explanation) and the snowy north (pines, the mine in the hill).
// Cast and effects are posed per frame from stage() (cast.ts). update(id, f, camera) is pure in id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit, house } from "./build";
import { ctex, cloudHD, stoneHD, grassHD, planksHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { FPS, SHOTS, WIN, HALL, NORTH, CELL, TOMB, GRAVE, camAt, ShotDef } from "./story";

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
/** a printed sign board */
const signTex = (key: string, text: string, sub: string, bg: string, fg: string) => ctex(key, 1024, 256, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(14, 14, 996, 228);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 120px sans-serif"; g.fillText(text, 512, sub ? 110 : 132);
  if (sub) { g.font = "bold 48px sans-serif"; g.fillText(sub, 512, 200); }
});
/** an interior room (floor, four walls, ceiling beams), centred on x, from z = -9 to 6 */
const room = (b: Batch, wallM: THREE.Material, floorM: THREE.Material, beamCol: string) => {
  bx(b, floorM, -7, -0.2, -9, 7, 0, 6, 2);
  bx(b, wallM, -7.2, 0, -9, -7, 6, 6, 3); bx(b, wallM, 7, 0, -9, 7.2, 6, 6, 3); bx(b, wallM, -7, 0, 6, 7, 6, 6.2, 3); bx(b, wallM, -7, 0, -9.2, 7, 6, -9, 3);
  bx(b, col(beamCol), -7, 6, -9, 7, 6.3, 6);
};

// ---------------- props ----------------
/** a round toon tree: trunk + three lumpy canopy balls */
const tree = (b: Batch, x: number, z: number, s: number, c: string) => {
  b.add(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 2.2 * s, 7).translate(x, 1.1 * s, z), col("#6a4a2e"));
  b.add(new THREE.IcosahedronGeometry(1.3 * s, 1).translate(x, 2.9 * s, z), col(c));
  b.add(new THREE.IcosahedronGeometry(0.95 * s, 1).translate(x + 0.8 * s, 2.5 * s, z + 0.2 * s), col(c));
  b.add(new THREE.IcosahedronGeometry(0.9 * s, 1).translate(x - 0.7 * s, 2.6 * s, z - 0.3 * s), col(c));
};
/** a pine: trunk + three stacked cones; snowy = white caps on each tier */
const pine = (b: Batch, x: number, z: number, s: number, snowy: boolean) => {
  b.add(new THREE.CylinderGeometry(0.1 * s, 0.16 * s, 1.0 * s, 6).translate(x, 0.5 * s, z), col("#5a3e2a"));
  for (let i = 0; i < 3; i++) {
    const r = (1.25 - 0.32 * i) * s, y = (1.0 + 0.95 * i) * s, hh = 1.6 * s;
    b.add(new THREE.ConeGeometry(r, hh, 8).translate(x, y + hh / 2, z), col(i % 2 ? "#2f5a3a" : "#2a4f34"));
    if (snowy) b.add(new THREE.ConeGeometry(r * 0.55, hh * 0.45, 8).translate(x, y + hh * 0.78, z), col("#f4f6fa"));
  }
};
/** an army tent: a four-sided pyramid on a low skirt, canvas colour c */
const tent = (b: Batch, x: number, z: number, s: number, c: string) => {
  bx(b, col(c), x - 1.0 * s, 0, z - 1.0 * s, x + 1.0 * s, 0.35 * s, z + 1.0 * s);
  b.add(new THREE.ConeGeometry(1.45 * s, 1.7 * s, 4).rotateY(Math.PI / 4).translate(x, 0.35 * s + 0.85 * s, z), col(c));
  bx(b, col("#3a2a22"), x - 0.22 * s, 0, z - 1.02 * s, x + 0.22 * s, 0.9 * s, z - 0.98 * s); // the dark door flap
};
/** a log cabin facing -z: plank box + gable roof prism */
const cabin = (b: Batch, x: number, z: number, w: number, d: number, hh: number, roofC: string) => {
  const logs = lam("logs", () => ({ map: planksHD() }));
  bx(b, logs, x - w / 2, 0, z - d / 2, x + w / 2, hh, z + d / 2, 2);
  const r = col(roofC), y = hh, rh = d * 0.45;
  b.add(quad(V(x - w / 2 - 0.2, y, z - d / 2 - 0.3), V(x + w / 2 + 0.2, y, z - d / 2 - 0.3), V(x + w / 2 + 0.2, y + rh, z), V(x - w / 2 - 0.2, y + rh, z)), r);
  b.add(quad(V(x + w / 2 + 0.2, y, z + d / 2 + 0.3), V(x - w / 2 - 0.2, y, z + d / 2 + 0.3), V(x - w / 2 - 0.2, y + rh, z), V(x + w / 2 + 0.2, y + rh, z)), r);
  b.add(tri(V(x - w / 2, y, z - d / 2), V(x - w / 2, y, z + d / 2), V(x - w / 2, y + rh, z)), logs);
  b.add(tri(V(x + w / 2, y, z + d / 2), V(x + w / 2, y, z - d / 2), V(x + w / 2, y + rh, z)), logs);
  bx(b, col("#4a2e1e"), x - 0.35, 0, z - d / 2 - 0.04, x + 0.35, 1.5, z - d / 2); // door
  for (const dx of [-w / 2 + 0.7, w / 2 - 0.7]) if (w > 2.4) bx(b, col("#f0d890"), x + dx - 0.3, 1.0, z - d / 2 - 0.04, x + dx + 0.3, 1.6, z - d / 2);
  bx(b, col("#8a8078"), x + w / 2 - 0.8, hh, z + 0.2, x + w / 2 - 0.4, hh + rh + 0.6, z + 0.6); // chimney
};
/** a flat waving pennant on a pole: the flag mesh is returned for the shot code */
const pennantTex = (key: string, field: string, text: string) => ctex("pen" + key, 512, 300, (g) => {
  g.fillStyle = field; g.fillRect(0, 0, 512, 300); g.strokeStyle = "#241726"; g.lineWidth = 10; g.strokeRect(5, 5, 502, 290);
  g.fillStyle = "#f4f0e4"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 92px sans-serif"; g.fillText(text, 256, 156);
});
/** the stars and stripes of the 1830s (13 stripes, a blue canton of stars) */
const usFlagTex = () => ctex("usFlag1836", 760, 400, (g) => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f0e4" : "#c8323a"; g.fillRect(0, (i * 400) / 13, 760, 400 / 13 + 1); }
  g.fillStyle = "#2a3a7a"; g.fillRect(0, 0, 320, 216);
  g.fillStyle = "#f4f0e4"; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { g.beginPath(); g.arc(30 + c * 52, 26 + r * 42, 9, 0, 7); g.fill(); }
  g.strokeStyle = "#241726"; g.lineWidth = 8; g.strokeRect(4, 4, 752, 392);
});
/** snow ground: white with soft blue drifts and sparkle */
const snowTex = () => ctex("snowGround", 1024, 1024, (g, r) => {
  g.fillStyle = "#eef2f8"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "200,212,236" : "255,255,255"},${0.25 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 90, 10 + r() * 30, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 1600; i++) { g.fillStyle = "rgba(170,186,220,0.5)"; g.fillRect(r() * 1024, r() * 1024, 2, 2); }
});
/** mud: wet brown with puddles and boot prints */
const mudTex = () => ctex("mudStrip", 1024, 1024, (g, r) => {
  g.fillStyle = "#8a6a46"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "110,82,54" : "160,128,92"},${0.25 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 14 + r() * 70, 8 + r() * 30, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { g.fillStyle = "rgba(120,150,170,0.55)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 50, 10 + r() * 16, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 2400; i++) { g.fillStyle = r() > 0.5 ? "rgba(70,50,32,0.5)" : "rgba(180,150,110,0.4)"; g.fillRect(r() * 1024, r() * 1024, 3, 3); }
});


/** the tomb inscription, carved letters on stone (transparent around) */
const tombTex = () => ctex("tombFormosus", 512, 480, (g) => {
  g.clearRect(0, 0, 512, 480); g.fillStyle = "#5a5248"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "bold 88px serif"; g.fillText("FORMOSUS", 256, 170); g.font = "bold 56px serif"; g.fillText("PAPA", 256, 270); g.fillText("896", 256, 350);
  g.strokeStyle = "#5a5248"; g.lineWidth = 6; g.beginPath(); g.moveTo(236, 60); g.lineTo(276, 60); g.moveTo(256, 30); g.lineTo(256, 110); g.stroke();
});
/** the apse mosaic: gold tesserae, a blue band */
const mosaicTex = () => ctex("apseMosaic", 1024, 512, (g, r) => {
  g.fillStyle = "#d8a838"; g.fillRect(0, 0, 1024, 512);
  for (let y = 0; y < 512; y += 16) for (let x = 0; x < 1024; x += 16) { g.fillStyle = `rgba(${200 + r() * 55},${150 + r() * 60},${40 + r() * 40},0.8)`; g.fillRect(x + 1, y + 1, 14, 14); }
  g.fillStyle = "#2a4a8a"; g.fillRect(0, 420, 1024, 60); g.fillStyle = "#f4efe2"; for (let x = 20; x < 1024; x += 60) g.fillRect(x, 440, 30, 20);
  g.strokeStyle = "#f4efe2"; g.lineWidth = 14; g.beginPath(); g.arc(512, 520, 300, Math.PI, 0); g.stroke();
});
/** night river water: deep blue with lighter ripple strokes */
const waterTex = () => ctex("tiberWater", 512, 1024, (g, r) => {
  g.fillStyle = "#24406a"; g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${r() > 0.7 ? "240,200,120" : "120,160,210"},${0.25 + r() * 0.35})`; g.lineWidth = 3 + r() * 3; const x = r() * 512, y = r() * 1024, w = 20 + r() * 60; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 6, x + w, y); g.stroke(); }
});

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
  private border = new THREE.Group(); private hall = new THREE.Group(); private north = new THREE.Group();
  private stars: THREE.Points;
  private podLamp: THREE.Mesh; private flags: THREE.Mesh[] = []; private lanterns: THREE.Mesh[] = []; private cellCandle!: THREE.Mesh; private moon!: THREE.Mesh;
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
    const gr = grassHD(); gr.wrapS = gr.wrapT = THREE.RepeatWrapping;
    const grassM = lam("grassHD", () => ({ map: gr }));

    // ---- Rome: the basilica facade (z = 9, great door at x = 0), the piazza, the graveyard around TOMB ----
    const P = this.border, pb = new Batch();
    pb.add(quad(V(-260, -0.02, 260), V(260, -0.02, 260), V(260, -0.02, -260), V(-260, -0.02, -260), 70, 70), grassM);
    bx(pb, lam("piazza", () => ({ color: "#c8b898" })), -24, -0.01, -14, 7, 0.01, 9);
    const fac = lam("facadeHD", () => ({ map: stoneHD("facadeHD", ["#efe4cc", "#e8dcc0", "#f4ead6", "#e0d2b6"], "#c4b496") }));
    bx(pb, fac, -16, 0, 9, 16, 13, 18, 3); // the basilica front
    bx(pb, col("#d8c8a8"), -16.4, 13, 8.6, 16.4, 13.6, 18.4); // cornice
    pb.add(tri(V(-9, 13.6, 8.79), V(9, 13.6, 8.79), V(0, 17.5, 8.79)), col("#e8dcc4"));
    for (let k = 0; k < 8; k++) { const x = -10.5 + k * 3; if (Math.abs(x) < 2) continue; pb.add(new THREE.CylinderGeometry(0.42, 0.5, 9.6, 14).translate(x, 4.8, 7.6), col("#f4ecd8")); bx(pb, col("#e0d4b8"), x - 0.65, 9.6, 6.95, x + 0.65, 10.1, 8.25); bx(pb, col("#e0d4b8"), x - 0.65, 0, 6.95, x + 0.65, 0.4, 8.25); }
    bx(pb, col("#d8ccb0"), -12, 10.1, 6.8, 12, 10.9, 9); // portico beam
    bx(pb, col("#5a3a22"), -1.5, 0, 8.86, 1.5, 4.6, 9.0); // the great door
    bx(pb, col("#3a2618"), -0.05, 0, 8.84, 0.05, 4.6, 8.86);
    for (const r of [0.9, 2.0, 3.2]) for (const sx of [-1, 1]) bx(pb, col("#c8a040"), sx * 0.75 - 0.08, r, 8.83, sx * 0.75 + 0.08, r + 0.16, 8.86); // studs
    pb.add(new THREE.CylinderGeometry(1.9, 1.9, 0.3, 24, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 4.6, 8.92), col("#c8b898")); // arch over the door
    for (const sx of [-1, 1]) for (const yy of [5.6]) bx(pb, col("#3a4a5a"), sx * 5.4 - 0.7, yy, 8.86, sx * 5.4 + 0.7, yy + 2.6, 9.0); // high windows
    bx(pb, fac, 13, 0, 14, 18, 26, 19); pb.add(new THREE.ConeGeometry(3.6, 5, 4).rotateY(Math.PI / 4).translate(15.5, 28.5, 16.5), col("#b8503a")); // bell tower
    bx(pb, col("#3a2a22"), 14.8, 20, 13.96, 16.2, 22.4, 14.0);
    for (let k = 0; k < 5; k++) pb.add(new THREE.CylinderGeometry(0.35, 0.4, 1.6, 10).translate(-8 + k * 4, 14.4, 8.6), col("#efe6d2")); // statues
    // the city around the piazza
    for (let i = 0; i < 12; i++) { const x = -40 + i * 5.6, z = -28 - (i % 3) * 7, hh = 5 + (i % 3) * 2; bx(pb, col(["#e8c8a0", "#e0b888", "#f0d8b0"][i % 3]), x, 0, z, x + 4.8, hh, z + 4.8); pb.add(new THREE.ConeGeometry(3.6, 2.2, 4).rotateY(Math.PI / 4).translate(x + 2.4, hh + 1.1, z + 2.4), col("#b8603a")); }
    for (let i = 0; i < 4; i++) { const z = -10 + i * 5; bx(pb, col(["#e8c8a0", "#f0d8b0"][i % 2]), -26, 0, z, -21, 6 + (i % 2) * 2, z + 4.5); pb.add(new THREE.ConeGeometry(3.6, 2, 4).rotateY(Math.PI / 4).translate(-23.5, 7 + (i % 2) * 2, z + 2.25), col("#b8603a")); }
    for (const [x, z, s2] of [[-14, -6, 1.2], [-18, 2, 1.0], [22, -8, 1.3], [24, 0, 1.1], [7, -12, 1.0]] as const) pine(pb, x, z, s2, false); // cypresses
    // the graveyard: low wall, headstones, the tomb of Formosus, the open grave and its dirt mound
    const gs = col("#b8b0a4"), gsd = col("#8e867a");
    bx(pb, gsd, 7.5, 0, -2.5, 18, 0.7, -2.2); bx(pb, gsd, 17.7, 0, -2.5, 18, 0.7, 8);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const x = 8.6 + k * 2.4 + (r % 2) * 0.6, z = -1 + r * 2.4; if (Math.abs(x - TOMB[0]) < 1.6 && Math.abs(z - TOMB[2]) < 2.6) continue; if (Math.abs(x - GRAVE[0]) < 1.4 && Math.abs(z - GRAVE[2]) < 1.2) continue; bx(pb, k % 2 ? gs : gsd, x - 0.35, 0, z, x + 0.35, 0.9, z + 0.16); pb.add(new THREE.CylinderGeometry(0.35, 0.35, 0.16, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(x, 0.9, z + 0.08), k % 2 ? gs : gsd); }
    bx(pb, gs, TOMB[0] - 1.1, 0, TOMB[2] - 0.6, TOMB[0] + 1.1, 0.7, TOMB[2] + 1.6); // the tomb chest
    bx(pb, gsd, TOMB[0] - 1.25, 0.7, TOMB[2] - 0.75, TOMB[0] + 1.25, 0.85, TOMB[2] + 1.75);
    bx(pb, gs, TOMB[0] - 0.8, 0.85, TOMB[2] + 1.2, TOMB[0] + 0.8, 2.5, TOMB[2] + 1.45); // the headstone
    { const stone = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.4), new THREE.MeshLambertMaterial({ map: tombTex(), transparent: true })); stone.rotation.y = Math.PI; stone.position.set(TOMB[0], 1.7, TOMB[2] + 1.19); P.add(stone); }
    bx(pb, col("#2a1e18"), GRAVE[0] - 0.6, 0.0, GRAVE[2] - 1.0, GRAVE[0] + 0.6, 0.012, GRAVE[2] + 1.0); // the open pit
    pb.add(new THREE.SphereGeometry(1.0, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.0, 0.5, 1.4).translate(GRAVE[0] + 1.9, 0, GRAVE[2] + 0.6), col("#6a4a32")); // dirt mound
    for (const [x, z] of [[14.8, 1.6], [9.0, 5.8]] as const) { bx(pb, col("#3a2a22"), x - 0.06, 0, z - 0.06, x + 0.06, 2.4, z + 0.06); bx(pb, col("#2a2a2a"), x - 0.2, 2.4, z - 0.2, x + 0.2, 2.75, z + 0.2); } // lantern posts
    pb.build(P);
    for (const [x, z] of [[14.8, 1.6], [9.0, 5.8]] as const) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glowM(7, 4.2, 1.6)); l.position.set(x, 2.58, z); l.layers.set(NOINK); P.add(l); this.lanterns.push(l); }
    R.add(P);

    // ---- the basilica nave: pale stone walls, columns, red carpet, the dais with the throne, clergy benches, candles ----
    const Hg = this.hall, hb = new Batch();
    room(hb, lam("hallWall", () => ({ map: stoneHD("hallWallHD", ["#e8e0d0", "#e0d8c6", "#efe8da", "#d8cfbc"], "#b8ae9c") })), col("#8a2a2a"), "#c8b890");
    for (const x of [-6.2, -3.6, 3.6, 6.2]) for (const z of [4.6, 0.6, -3.4, -7.4]) { if (z !== 4.6 && Math.abs(x) < 4) continue; hb.add(new THREE.CylinderGeometry(0.34, 0.4, 5.6, 14).translate(x, 2.8, z), col("#f0ead8")); bx(hb, col("#e0d8c4"), x - 0.5, 5.6, z - 0.5, x + 0.5, 6.0, z + 0.5); bx(hb, col("#e0d8c4"), x - 0.5, 0, z - 0.5, x + 0.5, 0.3, z + 0.5); }
    bx(hb, col("#b02a2a"), -0.8, 0.0, -9, 0.8, 0.02, 4.4); // red carpet
    bx(hb, col("#6a3a22"), -1.6, 0, 4.4, 1.6, 0.5, 5.6); // the dais
    bx(hb, col("#c8a040"), -0.62, 0.5, 4.75, 0.62, 0.95, 5.35); bx(hb, col("#a8202a"), -0.55, 0.95, 4.72, 0.55, 1.02, 5.3); // throne seat + cushion
    bx(hb, col("#c8a040"), -0.62, 0.95, 5.25, 0.62, 3.1, 5.45); bx(hb, col("#a8202a"), -0.45, 1.05, 5.22, 0.45, 2.85, 5.25); // tall back
    for (const sx of [-1, 1]) { bx(hb, col("#c8a040"), sx * 0.62 - 0.1, 0.95, 4.75, sx * 0.62 + 0.1, 1.35, 5.3); hb.add(new THREE.SphereGeometry(0.13, 10, 8).translate(sx * 0.62, 3.2, 5.35), col("#e8c050")); }
    for (let r = 0; r < 2; r++) for (const sx of [-1, 1]) { const x = sx * 2.7, z = 2.0 - r * 2.0; bx(hb, col("#6a4428"), x - 0.9, 0, z - 0.4, x + 0.9, 0.78, z + 0.4); bx(hb, col("#7a5030"), x - 1.0, 0.78, z - 0.5, x + 1.0, 0.84, z + 0.5); }
    for (const [x, z] of [[-2.2, 4.2], [2.2, 4.2], [-2.6, 1.0], [2.6, 1.0]] as const) { hb.add(new THREE.CylinderGeometry(0.05, 0.12, 1.5, 8).translate(x, 0.75, z), col("#c8a040")); hb.add(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 8).translate(x, 1.68, z), col("#f4efe2")); }
    hb.add(new THREE.CylinderGeometry(0.42, 0.25, 0.5, 14).translate(1.35, 0.85, 1.0), col("#5a4a3a")); hb.add(new THREE.CylinderGeometry(0.08, 0.14, 0.6, 8).translate(1.35, 0.3, 1.0), col("#3a2e26")); // brazier
    bx(hb, col("#c8a040"), -6.8, 4.9, 5.9, 6.8, 5.05, 6.0); // gilt trim
    hb.build(Hg);
    { const tb = new Batch(); for (const x of [-5.0, 5.0]) { bx(tb, col("#7a1e2a"), x - 1.0, 1.6, 5.86, x + 1.0, 4.8, 5.9); bx(tb, col("#c8a040"), x - 1.05, 4.8, 5.84, x + 1.05, 4.95, 5.9); } // tapestries
      bx(tb, col("#c8a040"), -2.4, 3.4, 5.84, 2.4, 3.55, 5.9); tb.build(Hg);
      const apse = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.2), new THREE.MeshBasicMaterial({ map: mosaicTex(), color: new THREE.Color(0.85, 0.8, 0.72) })); apse.rotation.y = Math.PI; apse.position.set(0, 4.6, 5.85); Hg.add(apse); }
    for (const [x, z] of [[-2.2, 4.2], [2.2, 4.2], [-2.6, 1.0], [2.6, 1.0]] as const) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8).scale(1, 1.6, 1), glowM(8, 5, 1.6)); l.position.set(x, 1.95, z); l.layers.set(NOINK); Hg.add(l); }
    for (const x of [-4.8, 0, 4.8]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), glowM(5.5, 4.6, 2.8)); l.position.set(x, 5.3, 0.5); l.layers.set(NOINK); Hg.add(l); }
    this.podLamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), glowM(7, 3.8, 1.2)); this.podLamp.position.set(-0.9, 1.95, 3.0); this.podLamp.layers.set(NOINK); Hg.add(this.podLamp);
    Hg.position.set(...HALL); R.add(Hg);

    // ---- the Tiber at night: the river along z, stone banks with houses, the bridge across at z = 14; and the cell ----
    const Ng = this.north, nb = new Batch();
    const wt = waterTex(); wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
    nb.add(quad(V(-12, 0.0, 260), V(12, 0.0, 260), V(12, 0.0, -60), V(-12, 0.0, -60), 4, 40), lam("tiberWater", () => ({ map: wt })));
    const bank = lam("bankStone", () => ({ map: stoneHD("bankHD", ["#9a8e7e", "#8e8272", "#a69a88", "#847868"], "#6a5e50") }));
    for (const sx of [-1, 1]) { bx(nb, bank, sx > 0 ? 12 : -60, -0.5, -60, sx > 0 ? 60 : -12, 1.6, 260, 4); for (let i = 0; i < 14; i++) { const z = -10 + i * 6, hh = 6 + (i % 3) * 2.5, x0 = sx > 0 ? 14 + (i % 2) : -19 - (i % 2); bx(nb, col(["#d8b888", "#c8a878", "#e0c498"][i % 3]), x0, 1.6, z, x0 + 5, 1.6 + hh, z + 5); nb.add(new THREE.ConeGeometry(3.7, 2.2, 4).rotateY(Math.PI / 4).translate(x0 + 2.5, 1.6 + hh + 1.1, z + 2.5), col("#a8503a")); for (let w = 0; w < 2; w++) bx(nb, col("#f0c870"), x0 + 1 + w * 2.2, 3.4 + (i % 2) * 2, sx > 0 ? z - 0.02 : z + 5.02, x0 + 1.8 + w * 2.2, 4.4 + (i % 2) * 2, sx > 0 ? z : z + 5.04); } }
    const brM = lam("bridgeStone", () => ({ map: stoneHD("bridgeHD", ["#c8b8a0", "#bcac94", "#d0c0a8", "#b4a48c"], "#948670") }));
    bx(nb, brM, -14, 4.6, 13.2, 14, 5.4, 15.2, 4); // deck
    bx(nb, brM, -14, 5.4, 13.2, 14, 6.1, 13.45); bx(nb, brM, -14, 5.4, 14.95, 14, 6.1, 15.2); // parapets
    for (const x of [-6, 0, 6]) bx(nb, brM, x - 0.9, -0.5, 13.3, x + 0.9, 4.6, 15.1, 2); // piers
    for (const x of [-9, -3, 3, 9]) nb.add(new THREE.CylinderGeometry(2.1, 2.1, 1.9, 20, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 2.5, 14.2), lam("archDark", () => ({ color: "#3a3430", side: THREE.DoubleSide })));
    for (const x of [-12, -4, 4, 12]) { bx(nb, col("#2a2a2a"), x - 0.05, 6.1, 13.25, x + 0.05, 7.6, 13.35); } // lamp posts on the bridge
    // the prison cell (CELL - NORTH offset): stone box, a barred window, straw
    const cx = CELL[0] - NORTH[0], cz = CELL[2] - NORTH[2], cellM = lam("cellStone", () => ({ map: stoneHD("cellHD", ["#7a7268", "#6e665c", "#847c70", "#625a50"], "#4a443c") }));
    bx(nb, cellM, cx - 3, -0.2, cz - 4, cx + 3, 0, cz + 3, 2); bx(nb, cellM, cx - 3.2, 0, cz - 4, cx - 3, 3.4, cz + 3, 2); bx(nb, cellM, cx + 3, 0, cz - 4, cx + 3.2, 3.4, cz + 3, 2);
    bx(nb, cellM, cx - 3, 0, cz + 3, cx + 3, 3.4, cz + 3.2, 2); bx(nb, cellM, cx - 3, 3.4, cz - 4, cx + 3, 3.6, cz + 3.2);
    bx(nb, col("#0e1424"), cx - 0.5, 2.3, cz + 2.98, cx + 0.5, 3.0, cz + 3.0); for (let k = 0; k < 4; k++) bx(nb, col("#2a2a2e"), cx - 0.42 + k * 0.28, 2.3, cz + 2.95, cx - 0.36 + k * 0.28, 3.0, cz + 2.97);
    nb.add(new THREE.SphereGeometry(1.0, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.25, 0.9).translate(cx, 0, cz + 1.8), col("#c8a86a")); // straw
    nb.add(new THREE.CylinderGeometry(0.05, 0.06, 0.25, 8).translate(cx + 0.9, 0.12, cz + 1.2), col("#f4efe2"));
    nb.build(Ng);
    this.cellCandle = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8).scale(1, 1.7, 1), glowM(8, 5, 1.6)); this.cellCandle.position.set(cx + 0.9, 0.32, cz + 1.2); this.cellCandle.layers.set(NOINK); Ng.add(this.cellCandle);
    for (const x of [-12, -4, 4, 12]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glowM(7, 4.2, 1.6)); l.position.set(x, 7.75, 13.3); l.layers.set(NOINK); Ng.add(l); }
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(5, 20, 14), glowM(2.4, 2.4, 2.1)); this.moon.position.set(-25, 48, 140); this.moon.layers.set(NOINK); Ng.add(this.moon);
    Ng.position.set(...NORTH); R.add(Ng);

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
  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const explain = id === 15;
    const inside = s.set === "hall" || id === 14;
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
    this.stars.visible = s.light === "night" && !inside; this.stars.position.copy(cam.position);
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.border.visible = s.set === "border"; this.hall.visible = s.set === "hall"; this.north.visible = s.set === "north";
    this.podLamp.visible = explain; this.cellCandle.visible = t < 44.25; for (const l of this.lanterns) l.visible = s.light === "night";
    // ---- cast + effects + traffic ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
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
export { WIN };
