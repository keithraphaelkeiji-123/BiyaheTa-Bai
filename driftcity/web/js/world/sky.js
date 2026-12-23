// DRIFT CITY: the sky and the light, following the time of day (core/time.js):
// - a gradient sky dome with a glowing sun, the moon and stars at night, and haze at the horizon
// - the sun (or the moon at night) as the main light, with shadows that follow the car
// - soft light from the sky and a warm bounce from the ground
// - a sky "reflection map" for car paint, windows and glass towers, redrawn now and then as the sky changes
import * as THREE from '../../vendor/three.module.js';

const SKY_VERT = `varying vec3 vDir; void main() { vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const SKY_FRAG = `
uniform vec3 uSun, uMoon, uTop, uMid, uHorizon, uSunCol; uniform float uLinear, uSunSize, uStars, uDay, uCloud, uTime; uniform vec3 uCityGlow; uniform sampler2D tCloud;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = mix(uHorizon, uMid, smoothstep(-0.02, 0.18, h));
  c = mix(c, uTop, smoothstep(0.15, 0.75, h));
  float s = max(dot(d, uSun), 0.0);
  // warm glow around the sun, brighter along the horizon on the sun side
  float up = smoothstep(-0.25, 0.05, uSun.y);
  c += uSunCol * (pow(s, 8.0) * 0.35 + pow(s, 64.0) * 0.6) * (1.0 - smoothstep(0.0, 0.6, h) * 0.4) * up;
  c += uSunCol * pow(s, 2.0) * 0.12 * (1.0 - smoothstep(0.0, 0.3, abs(h))) * up;
  // the sun disc (very bright, so the camera glow makes it shine)
  c += uSunCol * smoothstep(uSunSize, uSunSize + 0.0008, s) * 16.0 * step(-0.02, uSun.y);
  // night: stars (twinkle-free, fixed points) and the moon with a faint halo
  if (uStars > 0.01) {
    vec3 q = floor(d * 420.0);
    float st = hash(q);
    float star = smoothstep(0.9965, 1.0, st) * smoothstep(0.02, 0.25, h);
    c += vec3(0.85, 0.9, 1.0) * star * 2.2 * uStars;
    float m = max(dot(d, uMoon), 0.0);
    c += vec3(0.9, 0.92, 1.0) * (smoothstep(0.99955, 0.9997, m) * 3.0 + pow(m, 300.0) * 0.25) * uStars;
  }
  // clouds: a drifting layer high above, lit by the sun by day and from below by the city at night
  if (h > 0.015) {
    vec2 p = d.xz / (h + 0.14) * 0.16; float k = uTime * 0.0012;
    float n = texture2D(tCloud, p + k).r * 0.62 + texture2D(tCloud, p * 2.7 - k * 1.7).r * 0.27 + texture2D(tCloud, p * 6.1 + k).r * 0.11;
    float lit = texture2D(tCloud, p + k + uSun.xz * 0.02).r * 0.62 + 0.19;                    // thicker towards the sun: in shade
    float cover = smoothstep(0.66 - uCloud * 0.42, 0.9 - uCloud * 0.38, n) * smoothstep(0.015, 0.16, h);
    vec3 day = mix(uHorizon * 1.05 + 0.08, vec3(1.0, 0.98, 0.95) * (0.75 + 0.45 * uDay), smoothstep(0.1, -0.12, lit - n)) + uSunCol * pow(s, 6.0) * 0.5 * up;
    vec3 dark = uCityGlow * (0.55 + 0.75 * n) * mix(1.6, 0.55, smoothstep(0.0, 0.5, h));
    c = mix(c, mix(dark, day, smoothstep(0.02, 0.4, uDay + up * 0.25)), cover * 0.88);
  }
  // below the horizon: city haze
  c = mix(c, uHorizon * 0.92, smoothstep(0.0, -0.08, h));
  // with camera effects on, the picture is worked out in light, not in screen colours: without this the day sky
  // came out washed-out and grey
  c = mix(c, pow(max(c, 0.0), vec3(1.9)) * 1.12, uLinear * smoothstep(0.0, 0.5, max(uDay, up * 0.7)));
  gl_FragColor = vec4(c, 1.0);
}`;

/** soft tileable noise for the clouds */
function cloudNoise() {
  const S = 256, d = new Uint8Array(S * S), f = new Float32Array(S * S); let amp = 0.5, tot = 0;
  for (let n = 4; n <= 64; n *= 2) { const g = []; for (let i = 0; i < n * n; i++) { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; g.push(x - Math.floor(x)); }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * n, v = y / S * n, a = u | 0, b = v | 0, s = (u - a) ** 2 * (3 - 2 * (u - a)), t = (v - b) ** 2 * (3 - 2 * (v - b)), q = (i, j) => g[(j % n) * n + (i % n)]; f[y * S + x] += amp * ((q(a, b) * (1 - s) + q(a + 1, b) * s) * (1 - t) + (q(a, b + 1) * (1 - s) + q(a + 1, b + 1) * s) * t); }
    tot += amp; amp *= 0.55; }
  for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, (f[i] / tot - 0.5) * 420 + 128));
  const t = new THREE.DataTexture(d, S, S, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export const SUN_DIR = new THREE.Vector3(-0.62, 0.36, 0.7).normalize();

export function createSky(scene, renderer, quality, shadowSize = 0) {
  const uniforms = {
    uSun: { value: SUN_DIR.clone() }, uMoon: { value: new THREE.Vector3(0.5, 0.6, -0.4).normalize() },
    uTop: { value: new THREE.Color('#3f6fb0') }, uMid: { value: new THREE.Color('#86aed4') },
    uHorizon: { value: new THREE.Color('#f1cfa4') }, uSunCol: { value: new THREE.Color('#ffd49a') },
    uSunSize: { value: 0.99965 }, uCloud: { value: 0.35 }, uTime: { value: 0 }, uCityGlow: { value: new THREE.Color('#3b2350') }, tCloud: { value: cloudNoise() }, uStars: { value: 0 }, uDay: { value: 1 }
  };
  const linear = { value: 0 }; uniforms.uLinear = { value: 0 };   // (the reflections keep the plain colours)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: { ...uniforms, uLinear: linear }, side: THREE.BackSide, depthWrite: false }));
  dome.scale.setScalar(2500); dome.frustumCulled = false; dome.renderOrder = -1;
  scene.add(dome);
  const fogFar = quality >= 2 ? 1300 : 900;
  scene.fog = new THREE.Fog('#d9c3a5', 160, fogFar);

  const hemi = new THREE.HemisphereLight('#c4daf2', '#9a8670', 1.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe2b8', 3.1);
  scene.add(sun, sun.target);
  if (quality >= 1) {
    sun.castShadow = true;
    const S = shadowSize || (quality >= 2 ? 2048 : 1024), R = quality >= 2 ? 70 : 50;
    sun.shadow.mapSize.set(S, S);
    Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 500 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  }

  // the reflection map: the sky dome (with the current colours) plus a dark "city" band at the horizon
  const envScene = new THREE.Scene();
  const envDome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms, side: THREE.BackSide, depthWrite: false }));
  envDome.scale.setScalar(100); envScene.add(envDome);
  const bandMat = new THREE.MeshBasicMaterial({ color: '#5d5a58', side: THREE.BackSide });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 26, 32, 1, true), bandMat); band.position.y = 6; envScene.add(band);
  const floorMat = new THREE.MeshBasicMaterial({ color: '#3b3a39' });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(95, 24).rotateX(-Math.PI / 2), floorMat); floor.position.y = -6; envScene.add(floor);
  // neon in the reflections: coloured light panels round the horizon (signs, shop windows), only at night, so
  // car paint and glass pick up pink, cyan and purple like a real street at night
  const neonMats = [];
  const NEON = ['#ff3fa4', '#20d8ff', '#a64dff', '#ff9a1f', '#2bff9a', '#ff2fd2', '#ffe14a', '#7a5bff'];
  for (let k = 0; k < 22; k++) {
    const m = new THREE.MeshBasicMaterial({ color: NEON[k % NEON.length], side: THREE.DoubleSide });
    neonMats.push(m);
    const a = k / 22 * Math.PI * 2 + (k % 3) * 0.07, w = 8 + (k % 4) * 5, h = 3 + (k % 5) * 2.5;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(Math.cos(a) * 85, 2 + (k % 6) * 3.5, Math.sin(a) * 85); p.lookAt(0, p.position.y, 0);
    envScene.add(p);
  }
  // street lamps overhead: a row of warm dots high in the reflection
  const lampMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0' });
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; const p = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), lampMat); p.position.set(Math.cos(a) * 60, 28, Math.sin(a) * 60); envScene.add(p); }
  const pm = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  function bakeEnv() {
    const old = envRT;
    envRT = pm.fromScene(envScene, 0.02);
    scene.environment = envRT.texture;
    if (old) old.dispose();
  }
  bakeEnv();
  scene.environmentIntensity = 0.85;

  const tmp = new THREE.Vector3(), lightDir = new THREE.Vector3();
  let bakedAt = -99, look = { day: 1, night: 0, golden: 0.45, exposure: 1.12, sunDir: SUN_DIR.clone(), lamps: 0 };
  const api = {
    sun, hemi, dome, uniforms, look,
    /** true while the camera effects (post.js) draw the picture */
    set linear(v) { linear.value = v ? 1 : 0; },
    get env() { return scene.environment; },
    /** applies the sky for a time of day (the result of skyAt) */
    set(sky) {
      uniforms.uSun.value.fromArray(sky.sunDir);
      uniforms.uMoon.value.fromArray(sky.moonDir).normalize();
      uniforms.uTop.value.fromArray(sky.top); uniforms.uMid.value.fromArray(sky.mid); uniforms.uHorizon.value.fromArray(sky.horizon);
      uniforms.uSunCol.value.fromArray(sky.sunColor);
      uniforms.uCloud.value = 0.36 + 0.64 * (sky.cloud || 0);
      uniforms.uStars.value = sky.stars ?? sky.night; uniforms.uDay.value = sky.day;
      // the main light: the sun by day, the moon (dim and blue) at night, blended through dusk
      const sunUp = Math.max(0, Math.min(1, sky.sunDir[1] / 0.06));
      if (sunUp > 0.02) { lightDir.fromArray(sky.sunDir); sun.color.fromArray(sky.sunColor); sun.intensity = sky.sunIntensity * sunUp; }
      else { lightDir.fromArray(sky.moonDir).normalize(); sun.color.set('#9fb6ff'); sun.intensity = 0.35 * sky.night; }
      hemi.color.fromArray(sky.hemiSky); hemi.groundColor.fromArray(sky.hemiGround); hemi.intensity = sky.hemiIntensity * (quality ? 1 : 1 + 0.9 * sky.night);   // (Low has no real lamp light: a little more from the sky)
      scene.fog.color.fromArray(sky.horizon).multiplyScalar(0.95);
      // night haze: the glow of the city hangs in the air, closer in
      scene.fog.near = 160 - 100 * sky.night; scene.fog.far = fogFar - 330 * sky.night;
      // fog weather: the far end of the street disappears
      if (sky.fog) { scene.fog.near *= 1 - 0.92 * sky.fog; scene.fog.far += (105 - scene.fog.far) * sky.fog; }
      bandMat.color.setRGB(0.36, 0.35, 0.34).multiplyScalar(0.25 + 0.75 * sky.day);
      floorMat.color.setRGB(0.23, 0.23, 0.22).multiplyScalar(0.25 + 0.75 * sky.day);
      const glow = sky.lamps;
      for (let k = 0; k < neonMats.length; k++) neonMats[k].color.set(NEON[k % NEON.length]).multiplyScalar(glow * 2.5);
      lampMat.color.set('#ffd9a0').multiplyScalar(glow * 3);
      scene.environmentIntensity = 0.55 + 0.35 * sky.day;
      Object.assign(look, { day: sky.day, night: sky.night, golden: sky.golden, exposure: sky.exposure, lamps: sky.lamps });
      look.sunDir.fromArray(sky.sunDir);
      // redraw the reflections when the sky has moved on by a quarter of an hour (about 15 real seconds)
      if (Math.abs(sky.hour - bakedAt) > 0.25) { bakedAt = sky.hour; bakeEnv(); }
    },
    /** keep the sun's shadow box around the car (snapped to texels so shadows do not shimmer) */
    follow(target) {
      tmp.copy(target);
      if (sun.castShadow) {
        const R = sun.shadow.camera.right, step = (2 * R) / sun.shadow.mapSize.x;
        tmp.x = Math.round(tmp.x / step) * step; tmp.z = Math.round(tmp.z / step) * step;
      }
      sun.target.position.copy(tmp);
      sun.position.copy(tmp).addScaledVector(lightDir.lengthSq() ? lightDir : SUN_DIR, 200);
      dome.position.copy(target);
    }
  };
  return api;
}
