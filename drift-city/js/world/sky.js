// DRIFT CITY: the sky and the light. A golden late-afternoon sky (a gradient dome with a glowing sun and soft
// haze at the horizon), the sun (with shadows that follow the car), soft sky light from above, and a sky
// "reflection map" so car paint, windows and glass towers reflect the sky.
import * as THREE from '../../vendor/three.module.js';

const SKY_VERT = `varying vec3 vDir; void main() { vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const SKY_FRAG = `
uniform vec3 uSun, uTop, uMid, uHorizon, uSunCol; uniform float uSunSize;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = mix(uHorizon, uMid, smoothstep(-0.02, 0.18, h));
  c = mix(c, uTop, smoothstep(0.15, 0.75, h));
  float s = max(dot(d, uSun), 0.0);
  // warm glow around the sun, brighter along the horizon on the sun side
  c += uSunCol * (pow(s, 8.0) * 0.35 + pow(s, 64.0) * 0.6) * (1.0 - smoothstep(0.0, 0.6, h) * 0.4);
  c += uSunCol * pow(s, 2.0) * 0.12 * (1.0 - smoothstep(0.0, 0.3, abs(h)));
  // the sun disc itself (very bright, so the camera bloom makes it glow)
  c += uSunCol * smoothstep(uSunSize, uSunSize + 0.0008, s) * 16.0;
  // below the horizon: city haze
  c = mix(c, uHorizon * 0.92, smoothstep(0.0, -0.08, h));
  gl_FragColor = vec4(c, 1.0);
}`;

export const SUN_DIR = new THREE.Vector3(-0.62, 0.36, 0.7).normalize();   // low, from the south-west: long shadows

export function createSky(scene, renderer, quality) {
  const uniforms = {
    uSun: { value: SUN_DIR.clone() },
    uTop: { value: new THREE.Color('#3f6fb0') }, uMid: { value: new THREE.Color('#86aed4') },
    uHorizon: { value: new THREE.Color('#f1cfa4') }, uSunCol: { value: new THREE.Color('#ffd49a') },
    uSunSize: { value: 0.99965 }
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms, side: THREE.BackSide, depthWrite: false }));
  dome.scale.setScalar(1500); dome.frustumCulled = false; dome.renderOrder = -1;
  scene.add(dome);
  scene.fog = new THREE.Fog('#d9c3a5', 140, quality >= 2 ? 900 : 650);

  // sky light (blue from above, warm bounce from the ground) and the sun
  const hemi = new THREE.HemisphereLight('#c4daf2', '#9a8670', 1.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe2b8', 3.1);
  sun.position.copy(SUN_DIR).multiplyScalar(120);
  scene.add(sun, sun.target);
  if (quality >= 1) {
    sun.castShadow = true;
    const S = quality >= 2 ? 2048 : 1024, R = quality >= 2 ? 70 : 50;
    sun.shadow.mapSize.set(S, S);
    Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 400 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  }

  // the reflection map: the sky dome rendered into a soft environment (plus a dark "city" band at the horizon
  // so reflections are not too bright low down)
  const envScene = new THREE.Scene();
  const envDome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), dome.material.clone()); envDome.material.uniforms = uniforms; envDome.scale.setScalar(100);
  envScene.add(envDome);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 26, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#5d5a58', side: THREE.BackSide }));
  band.position.y = 6; envScene.add(band);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(95, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3b3a39' }));
  floor.position.y = -6; envScene.add(floor);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(envScene, 0.02).texture;
  pm.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.85;

  const tmp = new THREE.Vector3();
  return {
    sun, hemi, dome, env, uniforms,
    /** keep the sun's shadow box around the car (snapped to texels so shadows do not shimmer) */
    follow(target) {
      tmp.copy(target);
      if (sun.castShadow) {
        const R = sun.shadow.camera.right, step = (2 * R) / sun.shadow.mapSize.x;
        tmp.x = Math.round(tmp.x / step) * step; tmp.z = Math.round(tmp.z / step) * step;
      }
      sun.target.position.copy(tmp);
      sun.position.copy(tmp).addScaledVector(SUN_DIR, 200);
      dome.position.copy(target);
    }
  };
}
