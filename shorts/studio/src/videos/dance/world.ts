// "The Dancing Plague" as one three.js scene: sky, Strasbourg's street (cobbles, half-timbered gabled houses, wall
// lanterns, the pink cathedral with its single spire), the town crier's crate and the amber lamp of the explanation,
// the guildhall (planks, stone walls, banners, the wooden stage, candle wheels), the council chamber, and the hills
// (road, the cart, the little shrine of Saint Vitus). update(id, f, camera) is a pure function of id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, cobbleHD, planksHD, facadeHD, roofHD, grassHD, stoneHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { FPS, SHOTS, STREET_W, CATHEDRAL_X, DOOR, HALL, COUNCIL, HILLS, CHAPEL, STAGE_Y, CRIER, cartX, camAt, ShotDef } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

const col = (c: string) => lam("c" + c, () => ({ color: c }));
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, cast = true) => {
  const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
};
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), m);
const glowM = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
const discTex = () => ctex("sunDisc2", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const panelTex = (key: string, base: string) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) { g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(x, 0, 4, 512); g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(x + 8, 0, 6, 512); }
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(40,20,10,0.06)"; g.fillRect(r() * 512, r() * 512, 2, 40 + r() * 80); }
});
const bannerTex = (key: string, a: string, b: string) => ctex(key, 256, 512, (g) => {
  g.fillStyle = a; g.fillRect(0, 0, 256, 512);
  g.fillStyle = b; g.fillRect(0, 0, 128, 512);
  g.fillStyle = "#f2d27a"; g.beginPath(); g.moveTo(128, 150); g.lineTo(178, 240); g.lineTo(128, 330); g.lineTo(78, 240); g.closePath(); g.fill();
  g.fillStyle = a; g.beginPath(); g.moveTo(0, 470); g.lineTo(64, 512); g.lineTo(0, 512); g.fill(); g.beginPath(); g.moveTo(256, 470); g.lineTo(192, 512); g.lineTo(256, 512); g.fill();
});
const roseTex = () => ctex("rose", 512, 512, (g) => {
  g.clearRect(0, 0, 512, 512);
  g.fillStyle = "#3a2a4a"; g.beginPath(); g.arc(256, 256, 240, 0, 7); g.fill();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.fillStyle = ["#e0a040", "#3a6ac0", "#c0403a", "#4a9a6a"][i % 4];
    g.beginPath(); g.ellipse(256 + 140 * Math.cos(a), 256 + 140 * Math.sin(a), 40, 22, a, 0, 7); g.fill();
  }
  g.fillStyle = "#f0c060"; g.beginPath(); g.arc(256, 256, 60, 0, 7); g.fill();
  g.strokeStyle = "#241726"; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 240, 0, 7); g.stroke();
});
const sealTex = () => ctex("citySeal", 256, 256, (g) => {
  // Strasbourg's arms: white shield with a red diagonal band
  g.fillStyle = "#f4f0e6"; g.beginPath(); g.moveTo(28, 20); g.lineTo(228, 20); g.lineTo(228, 140); g.quadraticCurveTo(228, 220, 128, 244); g.quadraticCurveTo(28, 220, 28, 140); g.closePath(); g.fill();
  g.save(); g.clip(); g.fillStyle = "#c8323a"; g.beginPath(); g.moveTo(28, 20); g.lineTo(90, 20); g.lineTo(228, 190); g.lineTo(228, 250); g.closePath(); g.fill(); g.restore();
  g.strokeStyle = "#241726"; g.lineWidth = 10; g.beginPath(); g.moveTo(28, 20); g.lineTo(228, 20); g.lineTo(228, 140); g.quadraticCurveTo(228, 220, 128, 244); g.quadraticCurveTo(28, 220, 28, 140); g.closePath(); g.stroke();
});
const dirtTex = () => ctex("dirtRoad", 512, 512, (g, r) => {
  g.fillStyle = "#b39672"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${100 + r() * 60},${80 + r() * 40},50,${0.15 + r() * 0.2})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 2 + r() * 8, 1 + r() * 4, r() * 3, 0, 7); g.fill(); }
  for (const y of [150, 360]) { g.fillStyle = "rgba(90,70,45,0.25)"; g.fillRect(0, y, 512, 28); }
});

// house palette: plaster colours of the old town
const PLASTER = ["#f1e3c4", "#e8c9a0", "#f3d9b0", "#e6d6c0", "#efc8a8", "#d9c8a8", "#f0dcc0"];
const ROOFS = ["#a8523a", "#b4603f", "#9a4a36", "#8f97a8"];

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
  private street = new THREE.Group(); private hall = new THREE.Group(); private council = new THREE.Group(); private hills = new THREE.Group();
  private lanterns: THREE.Mesh[] = []; private amber: THREE.Mesh; private amberPost = new THREE.Group(); private crate: THREE.Mesh;
  private hallGlow: THREE.Mesh[] = []; private cart = new THREE.Group(); private wheels: THREE.Mesh[] = [];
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

    // ---- the street ----
    const S = this.street, sb = new Batch();
    const cob = cobbleHD(); cob.wrapS = cob.wrapT = THREE.RepeatWrapping;
    const cobM = lam("cobbleHD", () => ({ map: cob }));
    sb.add(quad(V(-70, 0, STREET_W + 0.2), V(90, 0, STREET_W + 0.2), V(90, 0, -STREET_W - 0.2), V(-70, 0, -STREET_W - 0.2), 56, 4), cobM);
    bx(sb, col("#9a8c78"), -400, -0.08, -400, 400, -0.04, 400); // ground under everything
    // gabled half-timbered houses, gable to the street, both sides
    let k = 0;
    for (const side of [-1, 1]) for (let x = -46; x < 80; k++) {
      const w = 6.2 + (k % 3) * 1.3, ht = 8.4 + (k % 4) * 2.4, d = 11, rh = w * 0.62;
      const z0 = side * STREET_W, z1 = side * (STREET_W + d), x0 = x, x1 = x + w, xm = (x0 + x1) / 2;
      const wall = PLASTER[k % PLASTER.length], roofC = ROOFS[k % ROOFS.length];
      const front = lam(`df${k}`, () => ({ map: facadeHD(`df${k}`, w, ht, { wall, shutter: ["#2f4f3f", "#7a3a2a", "#2f4a6a"][k % 3], door: true, timber: true }) }));
      const sideM = col(wall);
      if (side > 0) sb.add(quad(V(x1, 0, z0), V(x0, 0, z0), V(x0, ht, z0), V(x1, ht, z0)), front);
      else sb.add(quad(V(x0, 0, z0), V(x1, 0, z0), V(x1, ht, z0), V(x0, ht, z0)), front);
      bx(sb, sideM, x0, 0, Math.min(z0, z1) + (side > 0 ? 0.01 : 0), x1, ht, Math.max(z0, z1) - (side < 0 ? 0.01 : 0));
      // the gable: a timbered triangle on the front, roof slopes falling to -x and +x, ridge along z
      const gz = z0 - side * 0.02;
      sb.add(side > 0 ? tri(V(x1, ht, gz), V(x0, ht, gz), V(xm, ht + rh, gz)) : tri(V(x0, ht, gz), V(x1, ht, gz), V(xm, ht + rh, gz)), sideM);
      const gT = lam("gableBeam", () => ({ color: "#6e4a30" }));
      for (const [a, b] of [[V(x0 + 0.2, ht, gz - side * 0.03), V(xm, ht + rh - 0.2, gz - side * 0.03)], [V(x1 - 0.2, ht, gz - side * 0.03), V(xm, ht + rh - 0.2, gz - side * 0.03)]] as const) {
        const len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
        const m = new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(0.18, len, 0.06));
        sb.add(new THREE.BoxGeometry(1, 1, 1), gT, m);
      }
      bx(sb, gT, xm - 0.09, ht, gz - side * 0.04 - 0.03, xm + 0.09, ht + rh - 0.3, gz - side * 0.04 + 0.03);
      const o = 0.45, zz0 = Math.min(z0, z1) - 0.5, zz1 = Math.max(z0, z1) + 0.5, rm = lam("droof" + roofC, () => ({ map: roofHD(roofC, roofC === "#8f97a8"), side: THREE.DoubleSide }));
      const ru = (zz1 - zz0) / 3, rv = Math.hypot(w / 2 + o, rh) / 3;
      sb.add(quad(V(x0 - o, ht - 0.3, zz1), V(x0 - o, ht - 0.3, zz0), V(xm, ht + rh, zz0), V(xm, ht + rh, zz1), ru, rv), rm);
      sb.add(quad(V(x1 + o, ht - 0.3, zz0), V(x1 + o, ht - 0.3, zz1), V(xm, ht + rh, zz1), V(xm, ht + rh, zz0), ru, rv), rm);
      // jettied upper floor: a beam ledge along the front at the first floor
      bx(sb, gT, x0, 2.75, side > 0 ? z0 - 0.22 : z0, x1, 2.95, side > 0 ? z0 : z0 + 0.22);
      // wall lantern (lit at night)
      if (k % 2 === 0) {
        const lz = z0 - side * 0.35;
        bx(sb, col("#2f2a2a"), xm + 1.2 - 0.05, 2.9, lz - 0.05, xm + 1.2 + 0.05, 3.25, lz + 0.05);
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowM(4, 2.4, 0.9)); b.position.set(xm + 1.2, 3.0, lz); b.layers.set(NOINK); S.add(b); this.lanterns.push(b);
      }
      x += w + 0.02;
    }
    // Troffea's door: a plank door + step in the house at DOOR
    bx(sb, col("#5a3a26"), DOOR[0] - 0.6, 0, DOOR[2] - 0.06, DOOR[0] + 0.6, 2.1, DOOR[2] - 0.02);
    // the cathedral (pink sandstone) closing the west end, one spire on the north tower
    const pink = lam("cathStone", () => ({ map: stoneHD("cathHD", ["#d49a8a", "#c98c7c", "#dca596", "#c28474"], "#a87060") }));
    const CX = CATHEDRAL_X;
    bx(sb, pink, CX - 26, 0, -16, CX, 32, 16, 3);
    bx(sb, pink, CX - 24, 32, -16, CX - 2, 44, -4, 3); // north tower
    bx(sb, pink, CX - 22, 44, -14, CX - 4, 56, -6, 3);
    sb.add(new THREE.ConeGeometry(6.5, 52, 8).translate(CX - 13, 82, -10), pink);
    bx(sb, pink, CX - 24, 32, 4, CX - 2, 40, 16, 3); // south tower stump (never finished)
    const rose = new THREE.CircleGeometry(6, 40); rose.rotateY(Math.PI / 2); rose.translate(CX + 0.05, 20, 0);
    sb.add(rose, lam("roseWin", () => ({ map: roseTex(), transparent: true })));
    for (const z of [-9, 0, 9]) { bx(sb, col("#3a2a3a"), CX + 0.02, 0, z - 2.2, CX + 0.08, 7.5, z + 2.2); }
    // the town crier's crate and the lone amber lamp (explanation)
    this.crate = mesh(boxGeo(V(CRIER[0] - 0.45, 0, CRIER[2] - 0.45), V(CRIER[0] + 0.45, CRIER[1], CRIER[2] + 0.45), 0), lam("crate", () => ({ map: panelTex("crateTex", "#9a6a40") })), S);
    const ab = new Batch();
    bx(ab, col("#2a2a30"), -0.07, 0, -0.07, 0.07, 3.3, 0.07); bx(ab, col("#2a2a30"), -0.07, 3.2, -0.07, 0.6, 3.3, 0.07);
    ab.build(this.amberPost); this.amberPost.position.set(0.9, 0, -1.3); S.add(this.amberPost);
    this.amber = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glowM(7, 3.6, 1.0)); this.amber.position.set(1.5, 3.0, -1.3); this.amber.layers.set(NOINK); S.add(this.amber);
    sb.build(S);
    R.add(S);

    // ---- the guildhall ----
    const Hg = this.hall, hb = new Batch();
    const hwall = lam("hallStone", () => ({ map: stoneHD("hallStoneHD") }));
    bx(hb, lam("hallFloor", () => ({ map: planksHD() })), -8, -0.2, -8, 8, 0, 5, 2);
    bx(hb, hwall, -8, 0, 4.6, 8, 6, 5, 3); bx(hb, hwall, -8.4, 0, -8, -8, 6, 5, 3); bx(hb, hwall, 8, 0, -8, 8.4, 6, 5, 3);
    for (let x = -7; x <= 7; x += 3.5) bx(hb, col("#5a3a26"), x - 0.15, 5.4, -8, x + 0.15, 5.8, 5); // roof beams
    bx(hb, lam("stagePlanks", () => ({ map: panelTex("stageTex", "#a8784a") })), -4.5, 0, 2.0, 4.5, STAGE_Y, 4.6, 1);
    bx(hb, col("#7a4a2a"), -4.6, STAGE_Y, 1.9, 4.6, STAGE_Y + 0.08, 4.6);
    for (const [x, a, b] of [[-6, "#c8323a", "#f4f0e6"], [-2.2, "#2f4a8a", "#f2d27a"], [2.2, "#c8323a", "#f4f0e6"], [6, "#2f6a43", "#f2d27a"]] as const) {
      const bg = new THREE.PlaneGeometry(1.4, 2.8); bg.rotateY(Math.PI); bg.translate(x, 3.8, 4.55);
      hb.add(bg, lam("banner" + x, () => ({ map: bannerTex("bannerT" + x, a, b), side: THREE.DoubleSide })));
    }
    // tall windows on the side walls (glow)
    for (const z of [-5, -1.5]) for (const s of [-1, 1]) {
      const wg = new THREE.PlaneGeometry(1.2, 2.6); wg.rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2); wg.translate(s * 7.95, 3.0, z);
      const wm = new THREE.Mesh(wg, glowM(1.6, 1.3, 0.8)); wm.layers.set(NOINK); Hg.add(wm);
    }
    hb.build(Hg);
    // candle wheels
    for (const x of [-3.5, 3.5]) {
      mesh(new THREE.TorusGeometry(0.9, 0.06, 6, 24).rotateX(Math.PI / 2).translate(x, 4.4, -0.5), col("#3a2a1a"), Hg, false);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, c = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), glowM(6, 3.4, 1.2));
        c.position.set(x + 0.9 * Math.cos(a), 4.55, -0.5 + 0.9 * Math.sin(a)); c.layers.set(NOINK); Hg.add(c); this.hallGlow.push(c);
      }
    }
    Hg.position.set(...HALL); R.add(Hg);

    // ---- the council chamber ----
    const Cg = this.council, cb = new Batch();
    const panel = lam("councilWall", () => ({ map: panelTex("councilWallTex", "#7a4a2a") }));
    bx(cb, lam("councilFloor", () => ({ map: planksHD() })), -6, -0.2, -5, 6, 0, 5, 2);
    bx(cb, panel, -6, 0, 3.6, 6, 4.5, 3.8, 3); bx(cb, panel, -6.2, 0, -5, -6, 4.5, 3.8, 3); bx(cb, panel, 6, 0, -5, 6.2, 4.5, 3.8, 3);
    bx(cb, col("#a8323a"), -3.2, 0.7, 1.3, 3.2, 0.82, 2.4); bx(cb, col("#5a3420"), -3.0, 0, 1.4, 3.0, 0.7, 2.3); // the council table
    for (let i = 0; i < 3; i++) bx(cb, col("#4a2a18"), -2.0 + i * 2.0 - 0.35, 0, 2.6, -2.0 + i * 2.0 + 0.35, 1.7, 3.0); // tall chair backs
    cb.build(Cg);
    const sg = new THREE.PlaneGeometry(1.2, 1.2); sg.rotateY(Math.PI); sg.translate(0, 3.1, 3.58); mesh(sg, lam("citySeal", () => ({ map: sealTex(), transparent: true })), Cg, false);
    const cl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glowM(6, 3.4, 1.2)); cl.position.set(-2.6, 0.95, 1.8); cl.layers.set(NOINK); Cg.add(cl);
    const cl2 = cl.clone(); cl2.position.set(2.6, 0.95, 1.8); Cg.add(cl2);
    Cg.position.set(...COUNCIL); R.add(Cg);

    // ---- the hills ----
    const Hh = this.hills, ib = new Batch();
    const gr = grassHD(); gr.wrapS = gr.wrapT = THREE.RepeatWrapping;
    ib.add(quad(V(-200, 0, 200), V(200, 0, 200), V(200, 0, -200), V(-200, 0, -200), 60, 60), lam("grassHD", () => ({ map: gr })));
    const road = dirtTex(); road.wrapS = road.wrapT = THREE.RepeatWrapping;
    ib.add(quad(V(-60, 0.02, 1.8), V(CHAPEL[0] - 2, 0.02, 1.8), V(CHAPEL[0] - 2, 0.02, -1.8), V(-60, 0.02, -1.8), 20, 1), lam("dirt", () => ({ map: road })));
    ib.add(quad(V(CHAPEL[0] - 3.6, 0.025, CHAPEL[2] - 2.6), V(CHAPEL[0] + 0.0, 0.025, CHAPEL[2] - 2.6), V(CHAPEL[0] + 0.0, 0.025, -1.8), V(CHAPEL[0] - 3.6, 0.025, -1.8), 1, 4), lam("dirt", () => ({ map: road })));
    const hillM = (c: string) => lam("hill" + c, () => ({ color: c }));
    for (const [x, z, r, sy, c] of [[-30, 70, 40, 0.35, "#6a9a4a"], [20, 80, 50, 0.4, "#5e8e44"], [70, 60, 36, 0.45, "#76a452"], [40, 40, 24, 0.3, "#7aa858"], [-60, 40, 30, 0.3, "#82ad5c"], [10, -70, 40, 0.3, "#6a9a4a"]] as const)
      ib.add(new THREE.SphereGeometry(r, 32, 16).scale(1, sy, 1).translate(x, 0, z), hillM(c));
    // the little shrine of Saint Vitus
    const [cx, , cz] = CHAPEL, chW = lam("chapelWall", () => ({ color: "#efe6d2" })), chR = lam("chapelRoof", () => ({ map: roofHD("#9a4a36"), side: THREE.DoubleSide }));
    bx(ib, chW, cx - 2.6, 0, cz - 2.2, cx + 2.6, 3.6, cz + 4.5);
    ib.add(tri(V(cx - 2.6, 3.6, cz - 2.2), V(cx + 2.6, 3.6, cz - 2.2), V(cx, 5.8, cz - 2.2)), chW);
    ib.add(quad(V(cx - 3.0, 3.4, cz - 2.6), V(cx - 3.0, 3.4, cz + 4.9), V(cx, 5.9, cz + 4.9), V(cx, 5.9, cz - 2.6), 2, 1), chR);
    ib.add(quad(V(cx + 3.0, 3.4, cz + 4.9), V(cx + 3.0, 3.4, cz - 2.6), V(cx, 5.9, cz - 2.6), V(cx, 5.9, cz + 4.9), 2, 1), chR);
    bx(ib, chW, cx - 0.7, 5.4, cz - 1.6, cx + 0.7, 7.6, cz - 0.2); ib.add(new THREE.ConeGeometry(1.1, 2.0, 4).rotateY(Math.PI / 4).translate(cx, 8.6, cz - 0.9), chR);
    bx(ib, col("#5a3a26"), cx - 0.75, 0, cz - 2.26, cx + 0.75, 2.3, cz - 2.2); // door
    bx(ib, col("#c8a040"), cx - 0.06, 8.9, cz - 0.96, cx + 0.06, 10.1, cz - 0.84); bx(ib, col("#c8a040"), cx - 0.35, 9.55, cz - 0.96, cx + 0.35, 9.67, cz - 0.84); // cross
    // a few trees
    for (const [x, z] of [[-8, 9], [6, 12], [-22, -8], [14, -10], [32, 8], [-36, 12]] as const) {
      bx(ib, col("#6a4a30"), x - 0.2, 0, z - 0.2, x + 0.2, 2.2, z + 0.2);
      ib.add(new THREE.SphereGeometry(1.7, 16, 10).translate(x, 3.4, z), hillM("#4e8a3e"));
    }
    ib.build(Hh);
    // the cart: a box on two wheels, pulled by its driver (a card)
    const crt = new Batch(), wood = lam("cartWood", () => ({ map: panelTex("cartTex", "#9a6a40") }));
    bx(crt, wood, -1.6, 0.7, -0.9, 1.6, 0.85, 0.9); for (const s of [-1, 1]) bx(crt, wood, -1.6, 0.85, s * 0.9 - 0.06, 1.6, 1.35, s * 0.9 + 0.06);
    bx(crt, wood, -1.6, 0.85, -0.9, -1.5, 1.35, 0.9); bx(crt, col("#5a3a26"), 1.6, 0.72, -0.06, 3.4, 0.8, 0.06);
    crt.build(this.cart);
    for (const s of [-1, 1]) {
      const wl = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 20).rotateX(Math.PI / 2), col("#9a6a40"), this.cart); wl.position.set(0, 0.62, s * 1.02); this.wheels.push(wl);
      mesh(new THREE.TorusGeometry(0.6, 0.05, 6, 20), col("#2f2a2a"), wl, false);
    }
    Hh.add(this.cart);
    Hh.position.set(...HILLS); R.add(Hh);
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
    const night = s.light === "night" || s.light === "lamp";
    const explain = id >= 12 && id <= 14;
    // ---- light ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 9, 8, 90);
    if (s.set === "hall" || s.set === "council") Rr = 10;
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
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (s.light === "night" && !explain) { this.fog.near = 20; this.fog.far = 140; }
    if (explain) { this.fog.near = 3; this.fog.far = 26; this.fog.color.setRGB(0.05, 0.05, 0.09); }
    if (s.set === "hall" || s.set === "council") { this.fog.near = 30; this.fog.far = 200; }
    scene.fog = this.fog; scene.background = null;
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.set === "street" && !explain && (s.light === "golden" || s.light === "night");
    if (this.disc.visible) {
      const dir = s.light === "golden" ? V(-1, 0.08, -0.15).normalize() : V(-0.6, 0.45, 0.5).normalize();
      if (s.light === "golden") dm.color.setRGB(6.0, 4.4, 2.4); else dm.color.setRGB(3.0, 3.2, 3.6);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = (s.set === "street" || s.set === "hills") && !explain; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.street.visible = s.set === "street"; this.hall.visible = s.set === "hall"; this.council.visible = s.set === "council"; this.hills.visible = s.set === "hills";
    for (const m of this.lanterns) m.visible = night && !explain;
    this.amber.visible = id === 12; this.amberPost.visible = id === 12;
    this.crate.visible = id === 9;
    for (const [i, g] of this.hallGlow.entries()) (g.material as THREE.MeshBasicMaterial).color.setRGB(6 + 0.8 * Math.sin(t * 9 + i * 1.7), 3.4, 1.2);
    // ---- the cart ----
    const x = cartX(t);
    this.cart.position.set(x, 0, 0);
    for (const w of this.wheels) w.rotation.z = -(x + 16) / 0.62;
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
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
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft); e2.mesh.visible = true; e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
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
