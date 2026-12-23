// DRIFT CITY (shared with LOST ISLAND): the "camera" stage. The 3D world is drawn into an HDR picture
// first (brighter than white is allowed), then:
// - bloom: very bright things (the sun, its glints on paint and glass, brake lights) glow softly
// - sun rays: light streaming between the buildings towards the camera (high graphics only)
// - colour grading: warmer gold in the low afternoon sun
// - filmic tone mapping (ACES, as before), soft dark corners (vignette) and a fine film grain (high only)
// Medium graphics: bloom and grading at lower resolution. Low graphics: off (drawn straight to the screen).
import * as THREE from '../../vendor/three.module.js';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// keeps only what is brighter than the threshold (with a soft knee), and shrinks the picture by half
const BRIGHT = `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb; c += texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb; c += texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  c = min(c, vec3(12.0));   // a single super-bright pixel must not flash the whole screen
  float l = max(c.r, max(c.g, c.b));
  float knee = uThreshold * 0.5;
  float soft = clamp(l - uThreshold + knee, 0.0, 2.0 * knee); soft = soft * soft / (4.0 * knee + 1e-4);
  float w = max(soft, l - uThreshold) / max(l, 1e-4);
  gl_FragColor = vec4(c * w, 1.0);
}`;
// dual-filter blur: down (5 taps) and up (8 taps, added to the level above)
const DOWN = `
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb; c += texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb; c += texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`;
const UP = `
uniform sampler2D tSrc, tAdd; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tSrc, vUv + uTexel * vec2(-2.0, 0.0)).rgb; c += texture2D(tSrc, vUv + uTexel * vec2(2.0, 0.0)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(0.0, -2.0)).rgb; c += texture2D(tSrc, vUv + uTexel * vec2(0.0, 2.0)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb * 2.0; c += texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb * 2.0;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb * 2.0; c += texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb * 2.0;
  gl_FragColor = vec4(c / 12.0 + texture2D(tAdd, vUv).rgb, 1.0);
}`;
// sun rays: smear the bright parts around the sun outwards from it, fading with distance
const RAYS = `
uniform sampler2D tSrc; uniform vec2 uSun; uniform float uAspect; varying vec2 vUv;
void main() {
  vec2 d = (vUv - uSun) / 40.0;
  vec2 uv = vUv; float decay = 1.0; vec3 sum = vec3(0.0);
  for (int i = 0; i < 40; i++) {
    uv -= d;
    vec2 o = (uv - uSun) * vec2(uAspect, 1.0);
    float nearSun = exp(-dot(o, o) * 9.0);   // only light close to the sun makes rays
    sum += texture2D(tSrc, uv).rgb * nearSun * decay;
    decay *= 0.955;
  }
  gl_FragColor = vec4(sum / 40.0, 1.0);
}`;
// Ambient shading: corners, the foot of walls, under cars and ledges get less light. For each pixel, look at a
// ring of points round it (in 3D, worked out from the depth picture): the more of them stand in front, the darker.
const AO = `
uniform sampler2D tDepth; uniform mat4 uProjInv; uniform vec2 uProj; uniform vec2 uTexel; varying vec2 vUv;
vec3 at(vec2 uv) { vec4 p = uProjInv * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 p = at(vUv); if (-p.z > 90.0) { gl_FragColor = vec4(1.0); return; }
  // the surface direction, from the nearer neighbour on each side (clean edges)
  vec3 l = p - at(vUv - vec2(uTexel.x, 0.0)), r = at(vUv + vec2(uTexel.x, 0.0)) - p, d = p - at(vUv - vec2(0.0, uTexel.y)), u = at(vUv + vec2(0.0, uTexel.y)) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
  float R = 1.1, sum = 0.0, a = hash(gl_FragCoord.xy) * 6.2832;
  vec2 rad = min(uProj * R / -p.z * 0.5, vec2(0.18));
  for (int i = 0; i < 12; i++) {
    float f = (float(i) + 0.5) / 12.0; a += 2.39996;
    vec3 v = at(vUv + vec2(cos(a), sin(a)) * rad * f) - p; float q = dot(v, v);
    sum += max(0.0, dot(v, n) - 0.03 - 0.002 * -p.z) / (q + 0.05) * smoothstep(R * R * 1.6, 0.0, q);
  }
  gl_FragColor = vec4(vec3(clamp(1.0 - sum / 12.0 * 1.7, 0.0, 1.0)), 1.0);
}`;
const AO_BLUR = `
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main() { float s = 0.0; for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) s += texture2D(tSrc, vUv + (vec2(x, y) + 0.5) * uTexel).r; gl_FragColor = vec4(vec3(s / 16.0), 1.0); }`;
const FINAL = `
uniform sampler2D tScene, tBloom, tRays, tAO; uniform float uAO;
uniform float uExposure, uBloom, uRays, uSat, uContrast, uVignette, uGrain, uTime, uWarm, uCool, uBlur, uStreak, uRain;
uniform vec2 uRes;
varying vec2 vUv;
vec3 RRTAndODTFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) {
  const mat3 IN = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 OUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c *= uExposure / 0.6; c = IN * c; c = RRTAndODTFit(c); c = OUT * c; return clamp(c, 0.0, 1.0);
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// rain on the lens: one drop per grid cell that appears, slides down a little and dries up.
// Returns the drop's bend (which way the picture is pushed) and in z how much drop covers this spot.
vec3 drops(vec2 uv, float cells, float t) {
  vec2 p = uv * vec2(uRes.x / uRes.y, 1.0) * cells;
  vec2 id = floor(p), f = fract(p) - 0.5;
  float h = hash(id), h2 = hash(id + 7.31), h3 = hash(id + 3.17);
  if (hash(id + 1.71) < 0.72) return vec3(0.0);   // most cells are dry
  float life = fract(t * (0.18 + h * 0.22) + h2);
  vec2 c = (vec2(h, h2) - 0.5) * 0.55; c.y -= life * life * 0.35;
  float r = 0.07 + 0.1 * h3;
  vec2 d = (f - c) * vec2(1.0, 0.8);
  float k = length(d);
  float m = smoothstep(r, r * 0.55, k) * smoothstep(1.0, 0.55, life) * smoothstep(0.0, 0.06, life);
  return vec3(d / r * m, m);
}
void main() {
  vec2 uv = vUv; float wet = 0.0;
  if (uRain > 0.001) {
    vec3 a = drops(vUv, 6.0, uTime), b = drops(vUv + 0.37, 11.0, uTime * 1.3);
    vec3 dr = a + b * 0.6;
    uv -= dr.xy * 0.022 * uRain;          // a drop shows the world bent and flipped, like a tiny lens
    wet = clamp(dr.z, 0.0, 1.0) * uRain;
  }
  vec3 c = texture2D(tScene, uv).rgb;
  // speed blur: at high speed the picture smears outwards from the middle (stronger at the edges),
  // and the colours split a tiny bit at the edges, like a real lens pushed hard
  if (uBlur > 0.001) {
    vec2 d = (uv - 0.5) * uBlur;
    for (int k = 1; k < 6; k++) c += texture2D(tScene, uv - d * float(k)).rgb;
    c /= 6.0;
    c.r = mix(c.r, texture2D(tScene, uv + d * 0.6).r, 0.5);
    c.b = mix(c.b, texture2D(tScene, uv - d * 0.6).b, 0.5);
  }
  c *= mix(1.0, texture2D(tAO, uv).r, uAO * smoothstep(3.0, 0.6, max(c.r, max(c.g, c.b))));   // (lamps and neon keep their light)
  c *= 1.0 + wet * 0.12;                  // drops catch a little extra light
  vec3 bl = texture2D(tBloom, uv).rgb;
  c += min(bl, vec3(6.0)) * uBloom;
  // night: bright neon and lamps throw thin sideways streaks (anamorphic film-lens look)
  if (uStreak > 0.001) {
    vec3 st = vec3(0.0);
    for (int k = 1; k <= 6; k++) {
      float o = float(k) * 0.022, w = 1.0 - float(k) / 7.0;
      // (each sample is capped, so your own headlights on a wet road cannot white out the picture)
      st += (min(texture2D(tBloom, uv + vec2(o, 0.0)).rgb, vec3(1.6)) + min(texture2D(tBloom, uv - vec2(o, 0.0)).rgb, vec3(1.6))) * w;
    }
    c += st * vec3(0.55, 0.6, 1.0) * uStreak * 0.07;
  }
  c += texture2D(tRays, vUv).rgb * uRays;
  // grading in light (before tone mapping): warm highlights at golden hour, cool shadows at night
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(vec3(1.0), vec3(1.10, 1.0, 0.86), uWarm * smoothstep(0.05, 1.2, l));
  c *= mix(vec3(1.0), mix(vec3(0.86, 0.92, 1.2), vec3(1.05, 0.96, 0.98), smoothstep(0.02, 0.5, l)), uCool);   // night: blue shadows, warm lights
  c = aces(c);
  // vibrance: dull colours get more colour, already strong ones are left alone (no neon skin)
  float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = mix(vec3(g), c, 1.0 + (uSat - 1.0) * (1.0 - sat) * smoothstep(0.02, 0.15, g));   // not in the deep shadows
  // gentle contrast around the middle greys, and a slight lift so shadows keep their detail (never pure black)
  c = max((c - 0.18) * uContrast + 0.18, 0.0);
  c = c + 0.006 * (1.0 - c);
  // soft dark corners
  vec2 v = vUv - 0.5; v.x *= uRes.x / uRes.y * 0.75;
  c *= 1.0 - uVignette * smoothstep(0.25, 0.95, dot(v, v) * 2.2);
  c = toSRGB(clamp(c, 0.0, 1.0));
  // fine film grain (also hides colour banding in the sky)
  c += (hash(vUv * uRes + fract(uTime) * 91.7) - 0.5) * uGrain;
  gl_FragColor = vec4(c, 1.0);
}`;

/** level: 1 (medium) or 2 (high). Returns null if this device cannot draw HDR pictures. */
export function createPost(renderer, scene, camera, level) {
  const gl = renderer.getContext();
  if (!(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'))) return null;
  const opts = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
  const sceneRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: level >= 2 ? 4 : 0 });
  // High graphics: keep the depth of the picture too, for the ambient shading (drawn at half size)
  const ao = level >= 2; if (ao) sceneRT.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const aoRT = ao ? [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })) : null;
  const LEVELS = level >= 2 ? 6 : 5;
  const down = [], up = [];
  for (let i = 0; i < LEVELS; i++) { down.push(new THREE.WebGLRenderTarget(1, 1, opts)); up.push(new THREE.WebGLRenderTarget(1, 1, opts)); }
  const raysRT = new THREE.WebGLRenderTarget(1, 1, opts);
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;

  const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  const bright = mat(BRIGHT, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1.0 } });
  const downM = mat(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const upM = mat(UP, { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const raysM = mat(RAYS, { tSrc: { value: null }, uSun: { value: new THREE.Vector2() }, uAspect: { value: 1 } });
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  const aoM = ao ? mat(AO, { tDepth: { value: sceneRT.depthTexture }, uProjInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() } }) : null;
  const aoBlurM = ao ? mat(AO_BLUR, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } }) : null;
  const finalM = mat(FINAL, {
    tAO: { value: ao ? aoRT[1].texture : white }, uAO: { value: ao ? 0.85 : 0 },
    tScene: { value: sceneRT.texture }, tBloom: { value: null }, tRays: { value: black },
    uExposure: { value: 1 }, uBloom: { value: level >= 2 ? 0.24 : 0.2 }, uRays: { value: 0 }, uSat: { value: 1.18 }, uContrast: { value: 1.05 },
    uVignette: { value: 0.32 }, uBlur: { value: 0 }, uStreak: { value: 0 }, uRain: { value: 0 }, uGrain: { value: level >= 2 ? 0.018 : 0 }, uTime: { value: 0 }, uWarm: { value: 0 }, uCool: { value: 0 }, uRes: { value: new THREE.Vector2() }
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), finalM); quad.frustumCulled = false;
  const qScene = new THREE.Scene(); qScene.add(quad);
  const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new THREE.Vector2(), sunP = new THREE.Vector3();
  function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(qScene, qCam); }
  function resize() {
    renderer.getDrawingBufferSize(size);
    const w = Math.max(1, size.x), h = Math.max(1, size.y);
    sceneRT.setSize(w, h);
    for (let i = 0; i < LEVELS; i++) { const k = 2 ** (i + 1); down[i].setSize(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k))); up[i].setSize(down[i].width, down[i].height); }
    if (ao) for (const t of aoRT) t.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    raysRT.setSize(Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 4)));
    finalM.uniforms.uRes.value.set(w, h);
  }
  resize();

  const api = {
    enabled: true, level, rainLens: 0,
    resize,
    /** look: { sunDir (world, normalised), day, night, golden, exposure } for this frame */
    render(time, look) {
      if (!api.enabled) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.getDrawingBufferSize(size);
      if (size.x !== sceneRT.width || size.y !== sceneRT.height) resize();
      // the 3D world, into the HDR picture (tone mapping happens at the end, in FINAL)
      const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
      if (ao) {
        const e = camera.projectionMatrix.elements;
        aoM.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse); aoM.uniforms.uProj.value.set(e[0], e[5]); aoM.uniforms.uTexel.value.set(1 / sceneRT.width, 1 / sceneRT.height);
        pass(aoM, aoRT[0]); aoBlurM.uniforms.tSrc.value = aoRT[0].texture; aoBlurM.uniforms.uTexel.value.set(1 / aoRT[0].width, 1 / aoRT[0].height); pass(aoBlurM, aoRT[1]);
      }
      // bloom: bright parts, shrunk step by step and grown back, each step adding a wider glow
      bright.uniforms.tSrc.value = sceneRT.texture; bright.uniforms.uTexel.value.set(1 / sceneRT.width, 1 / sceneRT.height);
      bright.uniforms.uThreshold.value = 1.0 + look.night * 0.4;
      pass(bright, down[0]);
      for (let i = 1; i < LEVELS; i++) { downM.uniforms.tSrc.value = down[i - 1].texture; downM.uniforms.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(downM, down[i]); }
      let src = down[LEVELS - 1];
      for (let i = LEVELS - 2; i >= 0; i--) { upM.uniforms.tSrc.value = src.texture; upM.uniforms.tAdd.value = down[i].texture; upM.uniforms.uTexel.value.set(1 / src.width, 1 / src.height); pass(upM, up[i]); src = up[i]; }
      finalM.uniforms.tBloom.value = up[0].texture;
      // sun rays (high): only while the sun is up and roughly in front of the camera
      let rays = 0;
      if (level >= 2 && look.sunDir && look.day > 0.05) {
        sunP.copy(camera.position).addScaledVector(look.sunDir, 1000).project(camera);
        const facing = camera.getWorldDirection(new THREE.Vector3()).dot(look.sunDir);
        const onScreen = sunP.z < 1 && Math.abs(sunP.x) < 1.6 && Math.abs(sunP.y) < 1.6;
        rays = onScreen ? THREE.MathUtils.smoothstep(facing, 0.15, 0.6) * (0.55 + look.golden * 0.6) * look.day : 0;
        if (rays > 0.01) {
          raysM.uniforms.tSrc.value = down[0].texture; raysM.uniforms.uSun.value.set(sunP.x * 0.5 + 0.5, sunP.y * 0.5 + 0.5); raysM.uniforms.uAspect.value = size.x / size.y;
          pass(raysM, raysRT);
        }
      }
      finalM.uniforms.tRays.value = rays > 0.01 ? raysRT.texture : black;
      finalM.uniforms.uRays.value = rays * 0.7;
      // grading follows the time of day
      const u = finalM.uniforms;
      u.uExposure.value = look.exposure; u.uTime.value = time;
      u.uBlur.value = Math.max(0, Math.min(1, ((look.speed || 0) - 22) / 35)) * 0.022;
      u.uWarm.value = Math.min(1, look.golden * 1.2);
      u.uCool.value = look.night * 0.8;
      u.uStreak.value = look.night * (level >= 2 ? 1 : 0.7);
      // drops on the lens only when it rains and the camera is outside (the cockpit has its windscreen)
      api.rainLens += ((look.lens ? 1 : 0) - api.rainLens) * Math.min(1, (look.dt || 0.016) * 0.8);
      u.uRain.value = api.rainLens;
      u.uSat.value = 1.08 + look.day * 0.14 - look.night * 0.12;
      u.uVignette.value = 0.26 + look.night * 0.14;
      u.uBloom.value = (level >= 2 ? 0.24 : 0.2) + look.night * 0.16;   // neon and lamps glow more at night
      pass(finalM, null);
      renderer.toneMapping = tm;
    }
  };
  return api;
}
