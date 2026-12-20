// LOST ISLAND: sky dome (colour gradient, sun, moon, stars, clouds, lightning), sun- or moonlight with shadows,
// sky light and fog. setSky() is called every frame with the clock (core/time.js) and the weather (core/weather.js).
import * as THREE from '../../vendor/three.module.js';

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;   // always at the far plane
}`;
const SKY_FRAG = /* glsl */`
uniform vec3 uSunDir, uZenith, uHorizon, uGround, uSunColor, uMoonDir, uCloudLight;
uniform float uTime, uCloudCover, uSunVis, uMoonVis, uStars, uFlash;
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
  // glow around the sun (or the moon at night) and a warm band near the horizon on its side
  col += uSunColor * (pow(sd, 6.0) * 0.28 + pow(sd, 64.0) * 0.6);
  col += uSunColor * 0.12 * pow(1.0 - abs(h), 6.0) * pow(sd, 2.0);
  // stars: tiny points on a grid over the sky, twinkling, only where it is dark
  float cover = 0.0;
  if (h > 0.0) {
    vec2 sp = vec2(atan(d.z, d.x) * 120.0, asin(clamp(h, 0.0, 1.0)) * 120.0);
    vec2 cell = floor(sp), f = fract(sp) - 0.5;
    float star = hash(cell);
    float tw = 0.7 + 0.3 * sin(uTime * (1.5 + star * 3.0) + star * 40.0);
    float pt = smoothstep(0.08, 0.0, length(f - (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.6));
    col += vec3(0.85, 0.9, 1.0) * pt * step(0.985, star) * tw * uStars * smoothstep(0.02, 0.3, h) * (0.6 + 2.0 * (star - 0.985) / 0.015);
    // the Milky Way: a faint band of light
    float band = exp(-pow((d.x * 0.6 + d.y * 0.7 - d.z * 0.4) * 3.2, 2.0)) * fbm(d.xz * 9.0);
    col += vec3(0.55, 0.6, 0.85) * band * 0.16 * uStars * smoothstep(0.0, 0.25, h);
  }
  // the moon: a pale disc with dark patches
  float md = dot(d, uMoonDir);
  float disc = smoothstep(0.99955, 0.99972, md);
  vec2 mp = (d - uMoonDir * md).xy * 900.0;
  col += vec3(0.92, 0.93, 0.98) * disc * uMoonVis * (0.78 + 0.22 * fbm(mp * 0.15));
  col += vec3(0.5, 0.6, 0.9) * pow(max(md, 0.0), 400.0) * 0.5 * uMoonVis;
  // the sun disc
  col += uSunColor * smoothstep(0.9993, 0.99965, sd) * 4.0 * uSunVis;
  // clouds: projected on a flat layer above the island, lit by the sun or the moon, flashing in a storm
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 1.3 + vec2(uTime * 0.004, uTime * 0.0016);
    float c = fbm(uv * 1.6);
    cover = smoothstep(1.0 - uCloudCover, 1.0 - uCloudCover + 0.32, c);
    float shade = fbm(uv * 1.6 + uSunDir.xz * 0.08);
    vec3 cloud = mix(uCloudLight, uCloudLight * 0.55 + uHorizon * 0.25, clamp((shade - c) * 4.0 + 0.35, 0.0, 1.0));
    cloud += uSunColor * pow(sd, 8.0) * 0.5;
    cloud += vec3(0.8, 0.85, 1.0) * uFlash * (0.6 + c);
    col = mix(col, cloud, cover * smoothstep(0.0, 0.12, h) * 0.95);
  }
  col += vec3(0.6, 0.65, 0.8) * uFlash * 0.35;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createSky(scene, quality) {
  const uniforms = {
    uSunDir: { value: new THREE.Vector3() }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uGround: { value: new THREE.Color() }, uSunColor: { value: new THREE.Color() }, uTime: { value: 0 }, uCloudCover: { value: 0.36 },
    uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uCloudLight: { value: new THREE.Color(1, 1, 1) }, uSunVis: { value: 1 }, uMoonVis: { value: 0 }, uStars: { value: 0 }, uFlash: { value: 0 }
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

  const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3(), C = (r, g, b) => new THREE.Color(r, g, b);
  const dirOf = (out, elev, az) => out.set(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az)).normalize();
  // colour sets for day, sunset and night (the weather greys them)
  const Z = { day: C(0.07, 0.27, 0.66), gold: C(0.16, 0.2, 0.46), night: C(0.006, 0.014, 0.045) };
  const Hz = { day: C(0.55, 0.74, 0.88), gold: C(1.0, 0.56, 0.4), night: C(0.035, 0.06, 0.13) };
  const tmp = new THREE.Color(), grey = new THREE.Color();
  const greyed = (c, k) => { const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; grey.setRGB(l, l, l * 1.04); return c.lerp(grey, k); };
  const api = {
    dome, sun, hemi, uniforms, sunDir, moonDir,
    /** the old fixed sun (kept for the title screen of earlier versions) */
    setSun(elevation, azimuth) { api.setSky({ sunElev: elevation, sunAz: azimuth, moonElev: -1, moonAz: 0, day: 1, golden: 0, night: 0 }, { cloud: 0.36, dark: 0, rain: 0 }, 0); },
    /**
     * s: the clock (core/time.js skyAt), w: the weather (core/weather.js weatherAt), flash: lightning 0..1.
     * Returns the exposure the renderer should use (nights are a little brighter than real, so you can still play).
     */
    setSky(s, w, flash = 0) {
      dirOf(sunDir, s.sunElev, s.sunAz); dirOf(moonDir, s.moonElev, s.moonAz);
      const moonLit = s.sunElev < -0.02;
      const L = moonLit ? moonDir : sunDir;            // the light that casts shadows: the moon at night
      uniforms.uSunDir.value.copy(L); uniforms.uMoonDir.value.copy(moonDir);
      const day = s.day, night = s.night, gold = s.golden * (1 - w.dark * 0.8), dark = w.dark;
      // sky colours
      uniforms.uZenith.value.copy(Z.night).lerp(Z.day, day).lerp(Z.gold, gold * 0.5);
      uniforms.uHorizon.value.copy(Hz.night).lerp(Hz.day, day).lerp(Hz.gold, gold * 0.85);
      greyed(uniforms.uZenith.value, dark * 0.85).multiplyScalar(1 - dark * 0.6);
      greyed(uniforms.uHorizon.value, dark * 0.8).multiplyScalar(1 - dark * 0.55);
      uniforms.uGround.value.copy(uniforms.uHorizon.value).multiplyScalar(0.6);
      // sun / moon colour and the glow around it
      if (moonLit) tmp.setRGB(0.32, 0.38, 0.55).multiplyScalar(Math.min(1, Math.max(0, s.moonElev) * 3) * (1 - dark * 0.8));
      else tmp.setRGB(1, 0.93 - gold * 0.38, 0.82 - gold * 0.55).multiplyScalar(Math.min(1, (s.sunElev + 0.12) * 4) * (1 - dark * 0.75));
      uniforms.uSunColor.value.copy(tmp);
      uniforms.uSunVis.value = (1 - dark * 0.95) * (s.sunElev > -0.05 ? 1 : 0);
      uniforms.uMoonVis.value = (1 - dark * 0.95) * Math.min(1, Math.max(0, s.moonElev * 6)) * (0.3 + night * 0.7);
      uniforms.uStars.value = night * (1 - Math.min(1, w.cloud * 1.1));
      uniforms.uCloudCover.value = w.cloud;
      uniforms.uCloudLight.value.setRGB(0.07, 0.08, 0.12).lerp(tmp.setRGB(1, 0.98, 0.96), day).lerp(C(1, 0.72, 0.6), gold * 0.6).multiplyScalar(1 - dark * 1.15);
      uniforms.uFlash.value = flash;
      // lights
      if (moonLit) { sun.color.setRGB(0.55, 0.66, 1); sun.intensity = 0.85 * Math.min(1, Math.max(0, s.moonElev) * 3) * (1 - dark * 0.7); }
      else { sun.color.copy(uniforms.uSunColor.value).multiplyScalar(1 / Math.max(0.05, Math.min(1, (s.sunElev + 0.12) * 4) * (1 - dark * 0.75))); sun.intensity = 3.4 * Math.min(1, (s.sunElev + 0.05) * 3) * Math.max(0.12, 1 - dark * 1.3); }
      sun.intensity += flash * 4;
      hemi.color.setRGB(0.3, 0.38, 0.62).lerp(C(0.68, 0.82, 0.98), day).lerp(C(0.95, 0.7, 0.6), gold * 0.4);
      hemi.groundColor.setRGB(0.08, 0.08, 0.1).lerp(C(0.42, 0.36, 0.26), day);
      hemi.intensity = (0.55 + day * 0.42) * (1 - dark * 0.6) + flash * 1.5;
      greyed(hemi.color, dark * 0.6);
      // fog: the colour of the horizon; rain closes it in
      scene.fog.color.copy(uniforms.uHorizon.value).lerp(tmp.setRGB(0.75, 0.85, 0.92).multiplyScalar(0.15 + day * 0.85), 0.3 * (1 - dark)).multiplyScalar(1 - dark * 0.45);
      scene.fog.near = 90 - w.rain * 70; scene.fog.far = 820 - w.rain * 560 - night * 200;
      return 0.98 + night * 0.35 - dark * 0.25;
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
