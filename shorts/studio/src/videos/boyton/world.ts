// Paul Boyton: the three.js world posed per frame. Every place is built when its first shot comes up.
import * as THREE from "three";
import { V, Kit, lam } from "./build";
import { ctex, cloudHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone, twoTone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { lobe, Actor, Fx, Pool, stage } from "./cast";
import { SHOTS, ORIGIN, camAt, ShotDef, INSIDE, seaFor, shipPose, HS, at3 } from "./story";
import { Sea, seaS } from "./sea";
import { BUILD, Refs } from "./world_sets";

const discTex = () => ctex("sunDisc2", 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
type C3 = [number, number, number];
export class World {
  root = new THREE.Group();
  private pool = new Pool(); private actors: Actor[] = []; private fxs: Fx[] = [];
  private hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1); private sun = new THREE.DirectionalLight("#fff0d6", 2.6);
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial; private fog = new THREE.Fog("#bccbec", 25, 420); private disc: THREE.Sprite;
  private cloudMaps: Record<LName, THREE.Texture[]>; private clouds: THREE.Mesh[] = [];
  private sets: Record<string, THREE.Group> = {};
  private refs: Refs = { nightGlows: [], waterTex: [], pins: [], zones: {}, wins: [], fac: [] };
  private sea = new Sea(this.root); private drops: THREE.InstancedMesh; private rain: THREE.InstancedMesh; private crowns: THREE.Mesh[]; private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit, shadowSize = 4096) {
    const R = this.root, u = () => ({ value: new THREE.Color() });
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: u(), c1: u(), c2: u(), c3: u(), c4: u(), e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat); this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false })); this.disc.frustumCulled = false; this.disc.layers.set(NOINK); R.add(this.disc);
    { const p: number[] = [], K: number[] = [], I: number[] = []; for (let j = 0; j < 14; j++) { const a = ((j + 0.5) / 14) * Math.PI * 2, tall = lobe(a), at = p.length / 3; for (let m = 0; m <= 14; m++) for (let i = 0; i <= 12; i++) { const v = m / 14, q = (i / 12) * Math.PI * 2, w = 0.085 + 0.25 * (1 - v) ** 1.6, r = 0.6 + 0.72 * v * v + w * Math.cos(q), s = w * 1.15 * Math.sin(q); p.push(r * Math.cos(a) - s * Math.sin(a), v * tall, r * Math.sin(a) + s * Math.cos(a)); const h = new THREE.Color(v > 0.45 ? "#ffffff" : v > 0.2 ? "#d8f0ff" : "#8fcdea"); K.push(h.r, h.g, h.b); if (m < 14 && i < 12) { const e = at + m * 13 + i; I.push(e, e + 13, e + 14, e, e + 14, e + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); this.crowns = [0, 1, 2].map(() => { const m = new THREE.Mesh(g, twoTone(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: "#2c4470", side: THREE.DoubleSide }))); m.visible = false; m.frustumCulled = false; (m.material as THREE.Material).userData.water = true; R.add(m); return m; }); }
    { const mk = (g: THREE.BufferGeometry, n: number, m: THREE.Material) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.layers.set(NOINK); R.add(q); return q; }; this.drops = mk(new THREE.IcosahedronGeometry(1, 2), 420, twoTone(new THREE.MeshLambertMaterial({ color: "#f4f8ff" }))); this.rain = mk(new THREE.BoxGeometry(0.008, 0.8, 0.008), 700, new THREE.MeshBasicMaterial({ color: "#a8bce8", transparent: true, opacity: 0.55, depthWrite: false })); }
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(shadowSize, shadowSize); R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = Object.fromEntries((["day", "golden", "night", "lamp"] as LName[]).map((k) => [k, [0, 1, 2, 3].map((i) => cloudHD(i, LOOK[k === "lamp" ? "night" : k].cloud))])) as unknown as Record<LName, THREE.Texture[]>;
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false })); m.layers.set(NOINK); this.clouds.push(m); R.add(m); }
  }
  private place(k: ShotDef["set"]) { let g = this.sets[k]; if (!g) { g = this.sets[k] = new THREE.Group(); BUILD[k](g, this.refs); g.position.set(...ORIGIN[k]); this.root.add(g); } return g; }

  /** one shadow box per shot, round what the camera looks at: a box that follows the camera makes the shadows crawl */
  private boxes = new Map<number, { c: THREE.Vector3; r: number }>();
  private box(id: number, s: ShotDef) {
    let v = this.boxes.get(id);
    if (!v) { const P: THREE.Vector3[] = []; let d = 0; for (let f = s.a; f < s.b; f += 2) { const c = camAt(id, f); P.push(V(...c.look)); d = Math.max(d, Math.hypot(c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2])); } const c = P.reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(1 / P.length); v = { c, r: Math.ceil(Math.max(...P.map((q) => q.distanceTo(c))) + d * 1.15 + 8) }; this.boxes.set(id, v); }
    return v;
  }
  private suns = new Map<number, THREE.Vector3>();
  private shotSun(id: number, s: ShotDef) {
    let v = this.suns.get(id);
    if (!v) { let fx = 0, fz = 0; for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; } const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n; const az = THREE.MathUtils.degToRad(s.sunAz), el = THREE.MathUtils.degToRad(s.sunEl), hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az); v = V(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize(); this.suns.set(id, v); }
    return v;
  }
  /** px = height of the picture in pixels */
  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene, px: number) {
    const s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light], c = camAt(id, f), inside = !!INSIDE[s.set], day = s.light === "day", gold = s.light === "golden", night = s.light === "night";
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll); cam.fov = c.fov; cam.near = 0.12; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.layers.enable(NOINK);
    const focus = V(...c.look), sunDir = this.shotSun(id, s);
    // ---- light ----
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI; this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    { const b = this.box(id, s), Rr = b.r, right = V(0, 1, 0).cross(sunDir).normalize(), up = sunDir.clone().cross(right).normalize(), tx = (2 * Rr) / this.sun.shadow.mapSize.x, x = b.c.dot(right), y = b.c.dot(up), sf = b.c.clone().addScaledVector(right, Math.round(x / tx) * tx - x).addScaledVector(up, Math.round(y / tx) * tx - y); this.sun.position.copy(sf).addScaledVector(sunDir, 300); this.sun.target.position.copy(sf);
      const sc = this.sun.shadow.camera; sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 600; sc.updateProjectionMatrix(); this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12); }
    // toon shading: flat tones from one light, faces always white-ish
    const T = (lit: C3, shade: C3, lift: C3) => { TONE.uLitCol.value.set(...lit); TONE.uShadeCol.value.set(...shade); TONE.uShadeLift.value.set(...lift); };
    const tun = false, burn = false, room = inside && s.light === "day", storm = night && id > 15 && id < 21;
    if (tun) T([0.42, 0.44, 0.56], [0.24, 0.26, 0.4], [0.01, 0.02, 0.05]); else if (burn) T([0.62, 0.5, 0.5], [0.34, 0.27, 0.38], [0.02, 0.012, 0.03]); 
    else if (room) T([1.12, 1.04, 0.95], [0.5, 0.44, 0.6], [0.02, 0.015, 0.04]); else if (inside) T([0.55, 0.5, 0.66], [0.28, 0.25, 0.42], [0.012, 0.01, 0.04]); else if (day) T([1.16, 1.12, 1.05], [0.36, 0.34, 0.52], [0.04, 0.045, 0.1]); else if (gold) T([1.28, 0.95, 0.74], [0.44, 0.33, 0.5], [0.05, 0.04, 0.1]); else T([0.62, 0.66, 0.96], [0.2, 0.22, 0.42], [0.02, 0.03, 0.07]);
    TONE.uWet.value = tun ? 0.5 : night ? 0.3 : 0.05; TONE.uAmb.value = tun ? 0.56 : burn ? 0.66 : s.light === "lamp" ? 0.66 : night ? 0.74 : 1;
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uFlat.value = 0; TONE.uBounce.value.set(0, 0, 0); TONE.uSat.value = night ? 0.85 : 1;
    CHAR.uCharTint.value.set(1, 1, 1); CHAR.uCharShade.value = 1; CHAR.uGrad.value = 0; CHAR.uBodyGrad.value = 0; CHAR.uSideTint.value.set(1, 1, 1); CARD_K.uGain.value = 1.08;
    { const m = lam("winlit", () => ({})); m.emissiveIntensity = day ? 0.12 : 1.1; m.color.set(day ? "#7fb0cc" : "#ffe2a0"); } for (const g of this.refs.nightGlows) g.visible = s.light === "lamp" || night;
    // ---- sky, fog, sun, clouds ----
    const su = this.skyMat.uniforms, e = K.sky.e.map((d) => THREE.MathUtils.degToRad(d)); K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value)); su.e.value.set(e[1], e[2], e[3], e[4]); this.sky.position.copy(cam.position);
    untone(tun ? "#4a6660" : burn ? "#6a4a4c" : L.fog, this.fog.color); [this.fog.near, this.fog.far] = s.fog ?? (tun ? [5, 30] : inside ? [30, 200] : night ? [60, 800] : [90, 900]); if (storm) { this.fog.near = 12; this.fog.far = 260; } scene.fog = this.fog; scene.background = null;
    this.disc.visible = gold && !inside && !!s.disc; if (this.disc.visible) { const d = sunDir.clone().setY(0.13).normalize(); (this.disc.material as THREE.SpriteMaterial).color.setRGB(2.3, 1.5, 0.72); this.disc.position.copy(cam.position).addScaledVector(d, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(s.disc!))); }
    this.clouds.forEach((m, i) => { const a = (i / 12) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30; m.visible = !inside && !night; m.position.set(cam.position.x + Math.cos(a) * d, 90 + (i % 4) * 34, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; });
    const vd0 = cam.getWorldDirection(V(0, 0, 0));
    // ---- places, people, things ----
    this.place(s.set); for (const [k, g] of Object.entries(this.sets)) g.visible = k === s.set;
    const st = stage(id, f, { pos: cam.position, right: V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0), px }); 
    const Z = this.refs.zones, on = (k: string, v: boolean) => { if (Z[k]) Z[k].visible = v; }; on("irl", id === 14 || id === 15);
    if (Z.ship) { const [x, y, z, a, p, r] = shipPose(id, f); Z.ship.visible = y > -50; Z.ship.position.set(x, y, z); Z.ship.rotation.set(r, a, p, "YZX"); }
    for (const [k, x, z, a, r] of st.boats) if (Z[k]) { const y = HS(id, x, z, f, 1.5), sl = seaS(seaFor(id, f), x, z, f); Z[k].visible = true; Z[k].position.set(x, y + r, z); Z[k].rotation.set(0.7 * sl[1], a, 0.7 * sl[0], "YXZ"); } for (const k of ["escort", "row1", "row2"]) if (!st.boats.some((b) => b[0] === k)) on(k, false);
    // ---- the sea, its spray and the rain ----
    this.sea.mesh.visible = !inside; if (!inside) { const b = this.box(id, s).c, o = ORIGIN[s.set]; this.sea.mesh.position.set(...o); const c0 = camAt(id, Math.round((s.a + s.b) / 2)).pos; this.sea.update(seaFor(id, f), f, [0.6 * b.x + 0.4 * c0[0] - o[0], 0.6 * b.z + 0.4 * c0[2] - o[2]], s.light, st.rings, storm); }
    this.crowns.forEach((m, i) => { const k = st.crowns[i]; m.visible = !!k; if (k) { const [x, y, z, r, h] = k; m.position.set(...at3(s.set, x, y, z)); m.scale.set(r, h, r); } });
    { const q = new THREE.Object3D(); let n = 0; for (const [x, y, z, r] of st.drops) { if (n >= 420) break; const p = at3(s.set, x, y, z); q.position.set(...p); q.scale.setScalar(r); q.updateMatrix(); this.drops.setMatrixAt(n++, q.matrix); } this.drops.count = n; this.drops.instanceMatrix.needsUpdate = true;
      this.rain.visible = storm; if (storm) { for (let i = 0; i < 700; i++) { const h = (a: number) => { const v = Math.sin(i * 12.9898 + a * 78.233) * 43758.5453; return v - Math.floor(v); }, u = (h(3) + f * 0.055 * (0.8 + 0.4 * h(4))) % 1, d = 1.6 + 15 * h(1) ** 0.8; q.scale.setScalar(1); q.position.set(c.pos[0] + (h(2) - 0.5) * 1.5 * d + vd0.x * d + 2.4 * (u - 0.5), c.pos[1] + 6.5 - 12 * u + vd0.y * d, c.pos[2] + vd0.z * d); q.rotation.set(0, 0, 0.2); q.updateMatrix(); this.rain.setMatrixAt(i, q.matrix); } this.rain.instanceMatrix.needsUpdate = true; } }
    // real lamps: the brightest five, as the camera sees them
    st.lamps.slice(0, 5).forEach((l, i) => { const p = V(...l.p).applyMatrix4(cam.matrixWorldInverse); TONE.uLampP.value[i].set(p.x, p.y, p.z, l.r); TONE.uLampC.value[i].set(...l.c); }); for (let i = st.lamps.length; i < 5; i++) TONE.uLampP.value[i].w = 0;
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const sees = (x: number, y: number, z: number, r: number) => this.frustum.intersectsSphere(this.sph.set(this.v.set(x, y, z), r));
    const A: Actor[] = [], X: Fx[] = [], vd = cam.getWorldDirection(V(0, 0, 0)), yaw = Math.atan2(-vd.x, -vd.z); let ai = 0, fi = 0; // one angle for everybody: two cards side by side never cut into each other
    for (const p of st.places) { if (!sees(p.x, p.y + 1.1 * p.scale, p.z, 1.75 * p.scale)) continue; while (this.actors.length <= ai) this.actors.push(new Actor(this.root)); const a = this.actors[ai++], [w, h, k] = p.size; a.r = this.pool.req(p.key, w, h, k, p.draw); a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z); a.mesh.rotation.set(p.flat === undefined ? 0 : p.flat - Math.PI / 2, p.flat === undefined ? yaw : p.yaw ?? 0, p.flat === undefined ? p.roll ?? 0 : 0); a.mesh.scale.setScalar(p.scale); A.push(a); }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    for (const p of st.fx) { if (!sees(p.x, p.y, p.z, Math.max(p.w, p.h))) continue; while (this.fxs.length <= fi) this.fxs.push(new Fx(this.root)); const a = this.fxs[fi++]; a.r = this.pool.req(p.key, p.cw, p.ch, p.k ?? 1, p.draw); a.use(!!p.soft, !!p.sh, !!p.add); a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z); if (p.flat) a.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0); else { a.mesh.quaternion.copy(cam.quaternion); a.mesh.rotateZ((p.rot ?? 0) - c.roll); } a.mesh.scale.set(p.w, p.h, 1); X.push(a); }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush(); for (const a of A) a.bind(); for (const a of X) a.bind(); return focus;
  }
}
