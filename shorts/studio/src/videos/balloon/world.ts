// "Balloonfest": the three.js world (downtown Cleveland and the lake, a fair, a horse farm, an office) posed per frame.
import * as THREE from "three";
import { V, lam, Kit } from "./build";
import { ctex, cloudHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace } from "./cast";
import { FPS, SHOTS, CITY, FAIR, FARM, OFFICE, camAt, ShotDef, NET, REL_HOOK, REL_DAY, T_YEAR, MAN2, HWY_Z, RUNWAY_Z, WY, boatAt, lone, STUD, ROPE, T_LETGO2, T_FILLED, T_HELIUM, T_PACKED, lerp, clamp01 } from "./story";
import { Balloons, BalloonSpot, fields, vehicle, buildCity, buildFair, buildFarm, buildOffice, Refs, glowM } from "./world_sets";

export const loadKit = () => Promise.resolve({} as Kit);

const discTex = () => ctex("sunDisc2", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const STORM_SKY = ["#9aa2ac", "#8a939e", "#747e8a", "#626c78", "#545d68"];
const STORM_CLOUD = { lit: "#9aa0aa", mid: "#7a8290", shade: "#5a6270" };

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
  private cloudMaps: Record<LName | "storm", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = []; private stormClouds: THREE.Mesh[] = [];
  private city = new THREE.Group(); private fair = new THREE.Group(); private farm = new THREE.Group(); private office = new THREE.Group();
  private refs: Refs = { netTop: [], nightGlows: [], water: [], waterTex: [] };
  private dayWin: THREE.MeshBasicMaterial[] = [];
  private turnWheel: (t: number) => void;
  private balloons: Balloons; private spots: BalloonSpot[] = [];
  private rope: THREE.Mesh; private ropeMat = lam("rope", () => ({ color: "#e8a020" }));
  private hero: THREE.Group; private heroBall: THREE.Mesh; private heroMat: THREE.MeshLambertMaterial;
  private cars = new Map<string, { g: THREE.Group; lights: THREE.Mesh[] }[]>();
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
    R.add(this.hemi, this.sun, this.sun.target);
    const pal = (k: LName) => LOOK[k].cloud;
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, pal("day"))), golden: [0, 1, 2, 3].map((k) => cloudHD(k, pal("golden"))), night: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))), lamp: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))), storm: [0, 1, 2, 3].map((k) => cloudHD(k, STORM_CLOUD)) };
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    // low storm cloud deck: big dark billboards placed around the camera at 70-110 m up (shots with storm > 0.3)
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.storm[i % 4], color: new THREE.Color(0.8, 0.82, 0.88), transparent: true, depthWrite: false, fog: false }));
      m.layers.set(NOINK); this.stormClouds.push(m); R.add(m);
    }
    buildCity(this.city, this.refs); this.city.position.set(...CITY); R.add(this.city);
    this.turnWheel = buildFair(this.fair, this.refs); this.fair.position.set(...FAIR); R.add(this.fair);
    buildFarm(this.farm, this.refs); this.farm.position.set(...FARM); R.add(this.farm);
    buildOffice(this.office, this.refs, this.dayWin); this.office.position.set(...OFFICE); R.add(this.office);
    this.balloons = new Balloons(R);
    // the hero balloon (the student's, the lone one at the end): a bigger balloon on a string
    this.hero = new THREE.Group();
    this.heroMat = lam("heroBalloon", () => ({ color: "#e8323a" })) as THREE.MeshLambertMaterial;
    this.heroBall = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16).scale(1, 1.18, 1).translate(0, 0.24, 0), this.heroMat); this.heroBall.castShadow = true;
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.06, 8).rotateX(Math.PI).translate(0, 0.02, 0), this.heroMat);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.1, 4).translate(0, -0.55, 0), new THREE.MeshBasicMaterial({ color: "#f4f2ea" })); str.layers.set(NOINK);
    this.hero.add(this.heroBall, knot, str); R.add(this.hero);
    this.rope = new THREE.Mesh(new THREE.BufferGeometry(), this.ropeMat); this.rope.castShadow = true; this.rope.visible = false; R.add(this.rope);
    void glowM;
  }

  private shadowRCache = new Map<number, number>();
  private shotShadowR(id: number, s: ShotDef) {
    let r = this.shadowRCache.get(id);
    if (r === undefined) {
      let d = 0;
      for (let f = s.a; f < s.b; f += 2) { const c = camAt(id, f); d = Math.max(d, Math.hypot(c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2])); }
      r = Math.ceil(THREE.MathUtils.clamp(d * 1.15 + 9, 8, 90)); this.shadowRCache.set(id, r);
    }
    return r;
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
      for (const l of v.lights) l.visible = c.lights !== false;
    }
    for (const [key, arr] of this.cars) { const n = used.get(key) ?? 0; for (let i = n; i < arr.length; i++) arr[i].g.visible = false; }
  }

  /** the balloons for this shot at time t */
  private swarm(id: number, t: number) {
    const o = this.spots; o.length = 0;
    const netBox = { x0: NET.x0 + 0.5, x1: NET.x1 - 0.5, z0: NET.z0 + 0.5, z1: NET.z1 - 0.5, h: NET.h, y0: 0.12 };
    switch (id) {
      case 1: { const tau = (t - REL_HOOK) * 1.7; if (tau < 0) fields.net(o, 3200, 1); else fields.geyser(o, 4200, tau, netBox, [-0.6, -1.3], 1.1, t); break; }
      case 2: { const [x, , z] = MAN2; fields.fall(o, 1600, t, x, z, 50, 50, 34, 0.2, 2.4); fields.carpet(o, 1400, t, x, z - 6, 40, 34, 0.0); break; }
      case 4: fields.net(o, 300, 0.12); break;
      case 5: { const tau = (t - (T_YEAR + 0.6)) * 1.6; const box = { x0: FAIR[0] - 6, x1: FAIR[0] + 10, z0: -8, z1: 2, h: 3 }; if (tau < 0) fields.net(o, 0, 0); else fields.geyser(o, 3600, tau + 1.2, box, [0.4, -0.8], 1.3, t); break; }
      case 6: fields.net(o, 1800, 0.42); break;
      case 7: fields.net(o, 3000, lerp(0.55, 0.97, clamp01((t - 20.4) / 4))); break;
      case 9: fields.net(o, 3600, 1); break;
      case 10: { const tau = (t - REL_DAY) * 3 + 2.5; fields.geyser(o, 6000, tau, netBox, [-0.5, -1.4], 1.25, t); for (const [i, b] of o.entries()) b.s = i % 3 ? 3.2 : 4.6; break; }
      case 11: fields.fall(o, 3600, t, 0, 0, 150, 150, 70, 0.2, 2.6); fields.carpet(o, 2500, t, 0, 0, 120, 120, 0.12, false, 1); break;
      case 12: fields.carpet(o, 3800, t, -10, HWY_Z, 90, 18, 0.1, false, 2); fields.fall(o, 600, t, -6, HWY_Z, 40, 30, 26, 0.1, 2.2); break;
      case 13: fields.carpet(o, 3200, t, 10, RUNWAY_Z, 110, 20, 0.1, false, 3); fields.carpet(o, 900, t, 20, RUNWAY_Z - 16, 40, 10, 0.0, false, 4); fields.fall(o, 500, t, 18, RUNWAY_Z - 6, 40, 30, 26, 0.1, 2.2); break;
      case 14: { const sh: BalloonSpot[] = []; fields.fall(sh, 260, t, 0, 0, 40, 30, 22, 0.1, 2.0); fields.carpet(sh, 420, t, 0, -2, 44, 34, 0.0, false, 5); for (const b of sh) o.push({ ...b, x: b.x + FARM[0] }); break; }
      case 15: case 16: { const b = boatAt(t); fields.carpet(o, 7000, t, b[0] + 10, b[2] + 10, 180, 180, WY, true, 6); break; }
      case 17: fields.carpet(o, 120, t, 146, 258, 30, 30, WY, true, 7); break;
      case 20: break;
    }
    return o;
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light], storm = s.storm ?? 0;
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look);
    cam.layers.enable(NOINK);
    const inside = s.set === "office";
    const warm = inside && s.light === "lamp";
    const nightOut = !inside && s.light === "night";
    // ---- light ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = this.shotShadowR(id, s);
    if (inside) Rr = 10;
    { const right = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), up = sunDir.clone().cross(right).normalize();
      const tx = (2 * Rr) / this.sun.shadow.mapSize.x, a = focus.dot(right), b = focus.dot(up);
      const sf = focus.clone().addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(up, Math.round(b / tx) * tx - b);
      this.sun.position.copy(sf).addScaledVector(sunDir, 300); this.sun.target.position.copy(sf); }
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 600; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    CARD_K.uGain.value = s.light === "night" ? 0.95 : s.light === "lamp" ? 0.97 : 1.03;
    if (inside) { TONE.uShadeCol.value.set(0.5, 0.4, 0.34); TONE.uShadeLift.value.set(0.08, 0.06, 0.06); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => { untone(hx, su["c" + i].value); if (storm > 0) su["c" + i].value.lerp(untone(STORM_SKY[i]), Math.min(1, storm * 1.1)); });
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (!inside && s.light === "day") { this.fog.near = 80; this.fog.far = 900; }
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    if (warm) { CHAR.uCharTint.value.set(1.0, 0.86, 0.7); TONE.uLitCol.value.set(0.95, 0.76, 0.58); TONE.uShadeCol.value.set(0.34, 0.27, 0.32); this.fog.near = 7; this.fog.far = 30; this.fog.color.setRGB(0.07, 0.04, 0.05); }
    if (nightOut) {
      // the work lights: warm key on the square, cool night shadows
      TONE.uLitCol.value.set(0.86, 0.84, 1.02); TONE.uShadeCol.value.set(0.24, 0.25, 0.44); TONE.uShadeLift.value.set(0.03, 0.04, 0.08); CHAR.uCharTint.value.set(0.92, 0.84, 0.78);
      this.fog.near = 40; this.fog.far = 300;
    }
    if (storm > 0) {
      // flat cool light: the sun dims and greys, shadows lift, the fog closes in
      const k = storm;
      TONE.uLitCol.value.lerp(new THREE.Vector3(0.95, 0.98, 1.05), k * 0.75); TONE.uShadeCol.value.lerp(new THREE.Vector3(0.42, 0.45, 0.55), k * 0.7);
      CHAR.uCharTint.value.lerp(new THREE.Vector3(0.86, 0.9, 0.98), k * 0.6);
      this.fog.color.lerp(untone("#8a939e"), Math.min(1, k * 1.2)); this.fog.near = lerp(this.fog.near, 30, k); this.fog.far = lerp(this.fog.far, 420, k);
    }
    scene.fog = this.fog; scene.background = null;
    // toon light: flat tones from one side, people always bright
    TONE.uFlat.value = 1; TONE.uBounce.value.set(0, 0, 0); CHAR.uGrad.value = 0; CHAR.uBodyGrad.value = 0; CHAR.uCharShade.value = 1; CHAR.uSideTint.value.set(1, 1, 1); CHAR.uCharTint.value.lerp(new THREE.Vector3(1, 1, 1), nightOut ? 0.55 : 0.8); CARD_K.uGain.value = nightOut ? 1.0 : 1.08;
    if (s.light === "day" && !inside && !storm) { TONE.uLitCol.value.set(1.16, 1.13, 1.08); TONE.uShadeCol.value.set(0.34, 0.33, 0.47); TONE.uShadeLift.value.set(0.04, 0.045, 0.1); } else if (inside && (s.light === "day" || s.light === "lamp") && !(s as { pit?: boolean }).pit) { TONE.uLitCol.value.set(1.13, 1.02, 0.9); TONE.uShadeCol.value.set(0.84, 0.72, 0.7); TONE.uShadeLift.value.set(0.05, 0.04, 0.04); }
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden" && !inside && storm < 0.5;
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.06).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    // fair-weather clouds ring the camera; the storm deck hangs low over it
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], a = (i / 12) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      m.visible = !inside && s.light !== "night" && storm < 0.7; m.position.set(cam.position.x + Math.cos(a) * d, 90 + (i % 4) * 34, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = storm > 0.3 ? this.cloudMaps.storm[i % 4] : this.cloudMaps[s.light][i % 4];
    }
    for (let i = 0; i < this.stormClouds.length; i++) {
      const m = this.stormClouds[i], a = (i / 18) * Math.PI * 2 + 0.1 * t * 0.05, d = 160 + (i % 3) * 90, w = 220 + (i % 4) * 60;
      m.visible = !inside && storm > 0.3;
      if (!m.visible) continue;
      m.position.set(cam.position.x + Math.cos(a) * d + 1.5 * t, 70 + (i % 4) * 14, cam.position.z + Math.sin(a) * d); m.scale.set(w, w * 0.45, 1); m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).color.setScalar(lerp(1.0, 0.62, storm));
    }
    // ---- sets ----
    this.city.visible = s.set === "city"; this.fair.visible = s.set === "fair"; this.farm.visible = s.set === "farm"; this.office.visible = s.set === "office";
    for (const g2 of this.refs.nightGlows) g2.visible = s.light === "lamp" || s.light === "night" || (s.light === "golden" && id === 17);
    for (const wm of this.dayWin) { const [r1, g1, b1] = s.light === "lamp" ? [0.12, 0.16, 0.36] : [1.9, 2.1, 2.5]; wm.color.setRGB(r1, g1, b1); }
    for (const wt of this.refs.waterTex) wt.offset.set((t * 0.004) % 1, (t * 0.0016) % 1);
    for (const wm of this.refs.water) wm.color.setRGB(lerp(1, 0.48, storm), lerp(1, 0.55, storm), lerp(1, 0.62, storm));
    // the net's top panel is open once the balloons are let go (hook after the release, the release shot on)
    const open = (id === 1 && t >= REL_HOOK) || id >= 10;
    for (const n of this.refs.netTop) n.visible = !open;
    if (s.set === "fair") this.turnWheel(t);
    // ---- balloons ----
    const sw = this.swarm(id, t);
    if (sw.length) this.balloons.set(sw, cam); else this.balloons.hide();
    // hero balloon: the student's balloon in shot 7 (grows on the nozzle, then tossed), the lone balloon in shot 20
    this.hero.visible = false;
    if (id === 7) {
      const grow = clamp01((t - T_FILLED) / (T_HELIUM + 0.4 - T_FILLED)), toss = clamp01((t - T_PACKED) / 0.9);
      const nz = new THREE.Vector3(STUD[0] - 0.36, STUD[1] + 1.64, STUD[2] + 0.25);
      if (toss <= 0) { this.hero.position.copy(nz); this.hero.scale.setScalar(0.35 + 0.7 * grow); }
      else { this.hero.position.set(nz.x - 0.2 - 1.8 * toss, nz.y + 0.3 + 1.6 * Math.sin(Math.PI * toss * 0.8), nz.z - 2.6 * toss); this.hero.scale.setScalar(1.1); }
      this.hero.rotation.set(0, 0, 0.2 * Math.sin(t * 3)); this.hero.visible = true; this.heroMat.color.set("#2a7ae0"); this.heroMat.emissive.setRGB(0, 0, 0);
    } else if (id === 20) {
      const p = lone(t); this.hero.position.set(...p); this.hero.scale.setScalar(3.4); this.hero.rotation.set(0.1 * Math.sin(t * 1.3), 0, 0.12 * Math.sin(t * 1.7)); this.hero.visible = true; this.heroMat.color.set("#ff4a1a"); this.heroMat.emissive.setRGB(0.45, 0.1, 0.02);
    }
    // the release rope in shot 9: from the rigger's hands up to the net's corner; on the yank it whips and the far end falls slack
    this.rope.visible = id === 9;
    if (id === 9) {
      const y = clamp01((t - (T_LETGO2 - 0.05)) / 0.25), fall = clamp01((t - T_LETGO2 - 0.1) / 0.8);
      const hand = new THREE.Vector3(ROPE[0] + 0.17 + 0.05 * y, 0.72 - 0.2 * y, ROPE[2] - 0.42 + 0.09 * y);
      const top = new THREE.Vector3(NET.x1, NET.h - 6 * fall * fall, NET.z1);
      const mid = hand.clone().lerp(top, 0.5); mid.y -= 0.35 * (1 - y) + 1.4 * fall; mid.x += 0.4 * Math.sin(y * Math.PI) ;
      this.rope.geometry.dispose();
      this.rope.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([hand, mid, top]), 48, 0.04, 8, false);
    }
    // ---- cast + effects + props ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.placeCars(st.cars);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const vd = cam.getWorldDirection(V(0, 0, 0)), yawAll = Math.atan2(-vd.x, -vd.z); let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5 * sc2))) continue;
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
