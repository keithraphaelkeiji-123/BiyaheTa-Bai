// LOST ISLAND: sky dome (colour gradient, sun, soft clouds), sunlight with shadows, sky light and fog.
// Stage 1 uses a fixed warm afternoon. setSun() is ready for the day/night cycle (stage 5).
import * as THREE from '../../vendor/three.module.js';

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;   // always at the far plane
}`;
const SKY_FRAG = /* glsl */`
uniform vec3 uSunDir, uZenith, uHorizon, uGround, uSunColor;
uniform float uTime, uCloudCover;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.45));
  col = mix(col, uGround, smoothstep(0.0, -0.08, h));
  float sd = max(dot(d, uSunDir), 0.0);
  // glow around the sun and a warm band near the horizon on the sun's side
  col += uSunColor * (pow(sd, 6.0) * 0.28 + pow(sd, 64.0) * 0.6);
  col += uSunColor * 0.12 * pow(1.0 - abs(h), 6.0) * pow(sd, 2.0);
  // clouds: projected on a flat layer above the island
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 1.3 + vec2(uTime * 0.004, uTime * 0.0016);
    float c = fbm(uv * 1.6);
    float cover = smoothstep(1.0 - uCloudCover, 1.0 - uCloudCover + 0.32, c);
    float shade = fbm(uv * 1.6 + uSunDir.xz * 0.08);
    vec3 cloud = mix(vec3(1.0), uHorizon * 0.85, clamp((shade - c) * 4.0 + 0.35, 0.0, 1.0));
    cloud += uSunColor * pow(sd, 8.0) * 0.5;
    col = mix(col, cloud, cover * smoothstep(0.0, 0.12, h) * 0.92);
  }
  // the sun disc
  col += uSunColor * smoothstep(0.9993, 0.99965, sd) * 4.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createSky(scene, quality) {
  const uniforms = {
    uSunDir: { value: new THREE.Vector3() }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uGround: { value: new THREE.Color() }, uSunColor: { value: new THREE.Color() }, uTime: { value: 0 }, uCloudCover: { value: 0.36 }
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false
  }));
  dome.scale.setScalar(4000); dome.renderOrder = -10; dome.frustumCulled = false;
  scene.add(dome);

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = quality.shadows > 0;
  if (sun.castShadow) {
    sun.shadow.mapSize.set(quality.shadows, quality.shadows);
    const s = sun.shadow.camera; s.left = -42; s.right = 42; s.top = 42; s.bottom = -42; s.near = 1; s.far = 260;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2;
  }
  scene.add(sun); scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x6a5a3a, 1.0);
  scene.add(hemi);
  scene.fog = new THREE.Fog(0xcfe3ea, 90, 820);

  const sunDir = new THREE.Vector3();
  const api = {
    dome, sun, hemi, uniforms, sunDir,
    /** elevation and azimuth in radians; warm colours when the sun is low. */
    setSun(elevation, azimuth) {
      sunDir.set(Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.cos(azimuth)).normalize();
      uniforms.uSunDir.value.copy(sunDir);
      const low = 1 - THREE.MathUtils.smoothstep(elevation, 0.05, 0.6);   // 1 near the horizon
      const sunCol = new THREE.Color().setRGB(1, 0.92 - low * 0.32, 0.8 - low * 0.5);
      uniforms.uSunColor.value.copy(sunCol);
      uniforms.uZenith.value.setRGB(0.07 - low * 0.02, 0.27 - low * 0.06, 0.66 - low * 0.12);
      uniforms.uHorizon.value.setRGB(0.55 + low * 0.35, 0.74 - low * 0.02, 0.88 - low * 0.26);
      uniforms.uGround.value.setRGB(0.36, 0.44, 0.48);
      sun.color.copy(sunCol); sun.intensity = 2.6 + (1 - low) * 0.9;
      hemi.color.setRGB(0.68, 0.82, 0.98); hemi.groundColor.setRGB(0.42, 0.36, 0.26); hemi.intensity = 0.95 - low * 0.25;
      scene.fog.color.copy(uniforms.uHorizon.value).lerp(new THREE.Color(0.75, 0.85, 0.92), 0.3);
    },
    /** keeps the shadow area around the player (snapped to whole texels to stop shadow shimmering) */
    follow(target, dt, time) {
      uniforms.uTime.value = time;
      dome.position.copy(target);
      const step = 84 / (quality.shadows || 1024);
      const fx = Math.round(target.x / step) * step, fz = Math.round(target.z / step) * step;
      sun.target.position.set(fx, target.y, fz);
      sun.position.set(fx + sunDir.x * 120, target.y + sunDir.y * 120, fz + sunDir.z * 120);
    }
  };
  api.setSun(0.62, -0.75);
  return api;
}
