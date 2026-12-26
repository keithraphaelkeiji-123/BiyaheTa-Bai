// "The Lighthouse Keeper's Last Night": the three.js world posed per frame (Grey Rock and the sea, the lantern room,
// the keeper's room, the ship and the rowing boat), lit per shot (storm night, warm lamp, dawn).
import * as THREE from "three";
import { V, Kit } from "./build";
import { ctex, cloudHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { FPS, SHOTS, ROOM, LAMP, camAt, ShotDef, lerp, clamp01, smooth, lightningAt, shipAt, BOAT_IN, BOAT_OUT, shipOut, T_SMASH, T_DIES, T_FLARE, T_LIGHT2 } from "./story";
import { buildRock, buildRoom, buildShip, buildBoat, Refs, SHIP_L, SHIP_B } from "./world_sets";
import { Sea, floatPose } from "./sea";

export const loadKit = () => Promise.resolve({} as Kit);

const discTex = () => ctex("sunDisc2", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
/** the beam's falloff: bright at the lamp, fading along the length and toward the cone's edge */
const beamTex = () => ctex("beamFall", 64, 256, (g) => {
  for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) {
    const along = y / 255, across = Math.abs(x / 63 - 0.5) * 2;
    const a = Math.pow(1 - along, 1.6) * (0.35 + 0.65 * (1 - across * across));
    g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.fillRect(x, y, 1, 1);
  }
});
const STORM_SKY = ["#2e3644", "#283040", "#222a38", "#1c2230", "#151a26"];
const STORM_CLOUD = { lit: "#5a6474", mid: "#465060", shade: "#343c4a" };

/** ship and boat world poses (shared with cast.ts: who stands where on them) */
export const shipPose = (t: number, id: number) => {
  const s = id === 23 ? shipOut(t) : shipAt(t), storm = SHOTS[id - 1].storm;
  const p = floatPose(s.x, s.z, s.yaw, SHIP_L, SHIP_B, t, storm);
  // the wind heels her over as she fights to turn (shots 7-10), and the scrape jolts her (shot 17)
  const heel = storm > 0.5 ? -0.12 * smooth((t - 18) / 3) * (1 - smooth((t - 40) / 4)) : 0;
  return { x: s.x, z: s.z, yaw: s.yaw, y: p.heave, pitch: p.pitch, roll: p.roll + heel };
};
export const boatPose = (t: number, id: number) => {
  const s = id >= 22 ? BOAT_OUT(t) : BOAT_IN(t);
  const p = floatPose(s.x, s.z, s.yaw, 4.8, 1.6, t, 0);
  return { x: s.x, z: s.z, yaw: s.yaw, y: p.heave + 0.05, pitch: p.pitch, roll: p.roll };
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private lampLight: THREE.PointLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#1c2a4c", 25, 420);
  private disc: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<LName | "storm", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = []; private stormClouds: THREE.Mesh[] = [];
  private rock = new THREE.Group(); private room = new THREE.Group();
  private refs: Refs = { nightGlows: [], lampCore: [], lensGlow: [], winGlow: [], pane: [], paneBroken: [], smoke: [] };
  private sea: Sea;
  private ship = new THREE.Group(); private shipRefs = { glows: [] as THREE.Object3D[], smoke: new THREE.Vector3() };
  private boat = new THREE.Group(); private oars: THREE.Mesh[] = [];
  private beams: THREE.Mesh[] = []; private beamMat: THREE.MeshBasicMaterial;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit, shadowSize = 4096) {
    const R = this.root;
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
    this.lampLight = new THREE.PointLight("#ffc880", 0, 14, 1.6);
    R.add(this.hemi, this.sun, this.sun.target, this.lampLight);
    const pal = (k: LName) => LOOK[k].cloud;
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, pal("day"))), golden: [0, 1, 2, 3].map((k) => cloudHD(k, pal("golden"))), night: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))), lamp: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))), storm: [0, 1, 2, 3].map((k) => cloudHD(k, STORM_CLOUD)) };
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.storm[i % 4], color: new THREE.Color(0.8, 0.82, 0.88), transparent: true, depthWrite: false, fog: false }));
      m.layers.set(NOINK); this.stormClouds.push(m); R.add(m);
    }
    buildRock(this.rock, this.refs); R.add(this.rock);
    buildRoom(this.room, this.refs); this.room.position.set(...ROOM); R.add(this.room);
    this.sea = new Sea(R);
    buildShip(this.ship, this.shipRefs); R.add(this.ship);
    buildBoat(this.boat); R.add(this.boat);
    for (const sd of [-1, 1]) {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.0, 6).translate(0, -1.5, 0), new THREE.MeshLambertMaterial({ color: "#a8784a" }));
      o.castShadow = true; this.oars.push(o); this.boat.add(o); o.userData.sd = sd;
    }
    // the beams: two opposite cones from the lamp (additive, never inked)
    this.beamMat = new THREE.MeshBasicMaterial({ map: beamTex(), color: new THREE.Color(1.0, 0.85, 0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    for (let k = 0; k < 2; k++) {
      const geo = new THREE.CylinderGeometry(0.55, 16, 300, 24, 1, true).translate(0, -150 - 0.7, 0).rotateX(-Math.PI / 2); // along +z after the rotation? (height axis y -> -z) then flipped below
      geo.rotateY(Math.PI);
      const m = new THREE.Mesh(geo, this.beamMat); m.position.set(...LAMP); m.layers.set(NOINK); m.frustumCulled = false; m.renderOrder = 5;
      this.beams.push(m); R.add(m);
    }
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
  private shadowPinCache = new Map<number, { c: THREE.Vector3; r: number }>();
  private shotShadowPin(id: number, s: ShotDef) {
    let v = this.shadowPinCache.get(id);
    if (!v) {
      const pts: THREE.Vector3[] = [];
      for (let f = s.a; f < s.b; f += 2) { const c = camAt(id, f), p = V(...c.pos), d = V(...c.look).sub(p); const L = Math.min(d.length(), 40); pts.push(p.clone().addScaledVector(d.normalize(), L * 0.6)); }
      const cen = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / pts.length);
      const r = Math.ceil(Math.max(...pts.map((q) => q.distanceTo(cen))) + 26);
      v = { c: cen, r: Math.min(r, 90) }; this.shadowPinCache.set(id, v);
    }
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light], storm = s.storm;
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1800; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look);
    cam.layers.enable(NOINK);
    const inRoom = s.set === "room", inLantern = s.set === "lantern", dawn = s.light === "golden";
    const bolt = storm > 0.5 ? lightningAt(t) : 0;
    const lampOn = s.beam && !(id === 11 && t > T_DIES);
    // ---- light ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const pin = this.shotShadowPin(id, s);
    let Rr = inRoom || inLantern ? 8 : pin.r;
    const sfoc = inRoom || inLantern ? focus : pin.c;
    { const right = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), up = sunDir.clone().cross(right).normalize();
      const tx = (2 * Rr) / this.sun.shadow.mapSize.x, a = sfoc.dot(right), b = sfoc.dot(up);
      const sf = sfoc.clone().addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(up, Math.round(b / tx) * tx - b);
      this.sun.position.copy(sf).addScaledVector(sunDir, 300); this.sun.target.position.copy(sf); }
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 600; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    CARD_K.uGain.value = s.light === "night" ? 1.0 : s.light === "lamp" ? 0.98 : 1.03;
    // ---- sky + fog ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => { untone(hx, su["c" + i].value); if (storm > 0 && !dawn) su["c" + i].value.lerp(untone(STORM_SKY[i]), Math.min(1, 0.4 + storm * 0.6)); });
    if (bolt > 0) for (let i = 0; i < 5; i++) su["c" + i].value.lerp(new THREE.Color(0.55, 0.6, 0.85), bolt * (0.75 - i * 0.1));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (dawn) { this.fog.near = 90; this.fog.far = 1000; untone("#f6bc8e", this.fog.color); }
    // night: moonlight key (cool), warm accents from the lamp; the storm closes the fog in
    if (s.light === "night") {
      TONE.uLitCol.value.set(0.55, 0.62, 0.86); TONE.uShadeCol.value.set(0.1, 0.12, 0.2); TONE.uShadeLift.value.set(0.02, 0.03, 0.06); CHAR.uCharTint.value.set(0.78, 0.82, 0.98);
      this.fog.near = lerp(60, 20, storm); this.fog.far = lerp(700, 260, storm); untone(lerp(0, 1, storm) > 0.5 ? "#1c2430" : "#1e2a44", this.fog.color);
    }
    if (inLantern) {
      // inside the lantern room: the lamp is the key (warm), the storm through the glass is cool
      TONE.uLitCol.value.set(1.25, 0.92, 0.6); TONE.uShadeCol.value.set(0.16, 0.16, 0.28); CHAR.uCharTint.value.set(1.0, 0.86, 0.7);
      if (!lampOn) { TONE.uLitCol.value.set(0.42, 0.48, 0.72); TONE.uShadeCol.value.set(0.08, 0.09, 0.16); CHAR.uCharTint.value.set(0.62, 0.68, 0.92); }
    }
    if (inRoom) { CHAR.uCharTint.value.set(1.0, 0.86, 0.7); TONE.uLitCol.value.set(1.15, 0.86, 0.6); TONE.uShadeCol.value.set(0.3, 0.22, 0.24); TONE.uShadeLift.value.set(0.06, 0.04, 0.05); this.fog.near = 7; this.fog.far = 30; this.fog.color.setRGB(0.07, 0.04, 0.05); }
    if (bolt > 0 && !inRoom) { const k = bolt; TONE.uLitCol.value.lerp(new THREE.Vector3(1.6, 1.7, 2.1), k * 0.8); TONE.uShadeCol.value.lerp(new THREE.Vector3(0.5, 0.55, 0.8), k * 0.6); CHAR.uCharTint.value.lerp(new THREE.Vector3(1.1, 1.15, 1.3), k * 0.7); }
    // the red flare: the sea and rock take a red cast while it burns (shots 6-7)
    const flare = id >= 6 && id <= 7 ? smooth((t - T_FLARE + 0.1) / 0.3) * (1 - smooth((t - 22) / 2)) : 0;
    if (flare > 0) { TONE.uLitCol.value.lerp(new THREE.Vector3(1.3, 0.35, 0.3), flare * 0.45); CHAR.uCharTint.value.lerp(new THREE.Vector3(1.2, 0.5, 0.45), flare * 0.4); }
    // Ada's lantern at the jetty end: a warm key on her and the stones (shots 14-16)
    this.lampLight.intensity = 0;
    if (id >= 14 && id <= 16) { TONE.uLitCol.value.lerp(new THREE.Vector3(1.2, 0.8, 0.45), 0.35); }
    if (inLantern && lampOn) { this.lampLight.position.set(...LAMP); this.lampLight.intensity = 0; }
    scene.fog = this.fog; scene.background = null;
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = dawn && !inRoom;
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.05).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.8)));
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], a = (i / 12) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      m.visible = !inRoom && dawn; m.position.set(cam.position.x + Math.cos(a) * d, 70 + (i % 4) * 30, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps.golden[i % 4];
    }
    for (let i = 0; i < this.stormClouds.length; i++) {
      const m = this.stormClouds[i], a = (i / 18) * Math.PI * 2 + 0.02 * t, d = 160 + (i % 3) * 90, w = 220 + (i % 4) * 60;
      m.visible = !inRoom && !dawn;
      if (!m.visible) continue;
      m.position.set(cam.position.x + Math.cos(a) * d + 2.5 * t, 60 + (i % 4) * 14, cam.position.z + Math.sin(a) * d); m.scale.set(w, w * 0.45, 1); m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).color.setScalar(lerp(0.9, 0.55, storm) + bolt * 0.9);
    }
    // ---- sets ----
    this.rock.visible = !inRoom; this.room.visible = inRoom;
    this.sea.mesh.visible = !inRoom;
    if (!inRoom) {
      const W = s.light === "golden" ? { base: "#7484a8", foam: "#ffeedc", deep: "#4e5a7c" } : { base: lerp(0, 1, storm) > 0.5 ? "#1e3a48" : "#1c3456", foam: "#c8d8e0", deep: "#0c1a26" };
      const wb = new THREE.Color(), wf = new THREE.Color(), wd = new THREE.Color();
      untone(W.base, wb); untone(W.foam, wf); untone(W.deep, wd);
      this.sea.dawn(dawn);
      this.sea.update(cam.position.x, cam.position.z, t, storm, "#" + wb.getHexString(), "#" + wf.getHexString(), "#" + wd.getHexString());
    }
    for (const g2 of this.refs.nightGlows) g2.visible = true;
    for (const wm of this.refs.winGlow) wm.color.setRGB(dawn ? 0.9 : 3.2, dawn ? 0.75 : 2.2, dawn ? 0.6 : 0.9);
    for (const c2 of this.refs.lampCore) c2.visible = lampOn;
    for (const lg of this.refs.lensGlow) { lg.opacity = lampOn ? (inLantern ? 0.22 : 0.55) : 0; lg.color.setRGB(inLantern ? 1.4 : 3.4, inLantern ? 1.15 : 2.8, inLantern ? 0.7 : 1.6); }
    for (const c2 of this.refs.lampCore) if (c2 instanceof THREE.Mesh && c2.geometry.type === "SphereGeometry") c2.scale.setScalar(inLantern ? 0.4 : 1);
    for (const p of this.refs.pane) p.visible = !(id >= 11 && id <= 12 && t > T_SMASH);
    // the beam turns (one sweep of each cone every 10 s); off once the lamp dies, off at dawn
    const ang = t * ((2 * Math.PI) / 10) + 0.6;
    this.beamMat.opacity = lerp(0.18, 0.32, storm) * (inLantern ? 0.25 : 1);
    const nearLamp = cam.position.distanceTo(V(...LAMP)) < 9; // on the gallery the cone would sweep through the lens and wash the frame
    this.beams.forEach((b, k) => { b.visible = lampOn && !inRoom && !inLantern && !nearLamp && s.light !== "golden"; b.rotation.set(0.05, ang + k * Math.PI, 0, "YXZ"); });
    // the ship and the boat on the waves
    const shipOn = !inRoom && (id <= 1 || (id >= 5 && id !== 8 && id !== 12 && id !== 13) || id >= 18);
    this.ship.visible = shipOn;
    if (shipOn) { const p = shipPose(t, id); this.ship.position.set(p.x, p.y, p.z); this.ship.rotation.set(-p.pitch, p.yaw, p.roll, "YXZ"); }
    for (const g2 of this.shipRefs.glows) g2.visible = !dawn;
    const boatOn = id >= 18 && id !== 23 && !inRoom;
    this.boat.visible = boatOn;
    if (boatOn) {
      const p = boatPose(t, id); this.boat.position.set(p.x, p.y, p.z); this.boat.rotation.set(-p.pitch, p.yaw, p.roll, "YXZ");
      const rowing = (id === 18 && t < 52.6) || id === 22, ph = t * 2 * Math.PI * 0.55;
      for (const o of this.oars) { const sd = o.userData.sd as number; o.position.set(sd * 0.72, 0.62, -0.1);
        o.rotation.set(rowing ? 0.32 * Math.sin(ph) : 0.15, 0, sd * (rowing ? 1.3 + 0.1 * Math.cos(ph) : 1.4), "YXZ"); }
    }
    void T_LIGHT2;
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir, bolt, lampOn });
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
      a.mesh.rotation.set(p.pitch ?? 0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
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
      e2.use(!!p.soft, !!p.add); e2.mesh.visible = true; e2.mesh.position.set(p.x, p.y, p.z);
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
    void clamp01; void T_SMASH;
    return focus;
  }
}
