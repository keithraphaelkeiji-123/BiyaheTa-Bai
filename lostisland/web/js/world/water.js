// LOST ISLAND: ocean and lake water. Rolling swells move the surface; small ripples, sky reflection, sun glitter,
// clear shallows over the sand and white foam along the shore are drawn per pixel. The ocean mesh follows the
// camera (waves are computed in world space, so they stay put) and is denser near the middle.
import * as THREE from '../../vendor/three.module.js';
import { WORLD, LAKE } from '../core/island.js';

const VERT = /* glsl */`
uniform float uTime, uLevel, uAmp, uWorld;
uniform vec4 uDrops[16];   // splashes: x, z, start time, strength
uniform sampler2D uHeight;
varying vec3 vWorld;
varying float vDepth;
varying vec3 vNormalW;
varying float vFogDepth;
// swells: direction (xy), wavelength, speed
const vec4 W[4] = vec4[4](vec4(0.8, 0.6, 38.0, 1.0), vec4(-0.3, 0.95, 23.0, 0.8), vec4(0.95, -0.2, 14.0, 0.9), vec4(0.2, 1.0, 9.0, 1.1));
float terrain(vec2 xz) { vec2 uv = xz / uWorld + 0.5; return (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? -18.0 : texture2D(uHeight, uv).r; }
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float depth = uLevel - terrain(wp.xz);
  float calm = smoothstep(-0.5, 5.0, depth) * 0.75 + 0.25;
  float y = 0.0; vec2 grad = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 d = normalize(W[i].xy); float k = 6.2831 / W[i].z, c = sqrt(9.8 / k) * W[i].w;
    float a = uAmp * (W[i].z / 38.0) * 0.55;
    float f = k * dot(d, wp.xz) - c * k * 0.25 * uTime;
    y += a * sin(f); grad += a * k * d * cos(f);
  }
  y *= calm; grad *= calm;
  // splashes push the surface down into a crater, it springs back, and a swell runs outwards
  for (int i = 0; i < 16; i++) {
    vec4 D = uDrops[i]; float age = uTime - D.z;
    if (D.w <= 0.0 || age < 0.0 || age > 4.0) continue;
    float r = length(wp.xz - D.xy);
    if (r > 14.0) continue;
    float dip = -0.4 * exp(-r * r * 1.2) * exp(-age * 2.8) * sin(min(age * 7.0, 3.6));
    float swell = 0.14 * sin(r * 1.6 - age * 6.0) * exp(-pow((r - age * 3.6) / 1.5, 2.0)) * exp(-age * 0.7);
    y += (dip + swell) * D.w;
  }
  wp.y = uLevel + y;
  vWorld = wp.xyz; vDepth = depth;
  vNormalW = normalize(vec3(-grad.x, 1.0, -grad.y));
  vec4 mv = viewMatrix * wp;
  vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */`
uniform float uTime, uRipple, uFoam, uLevel, uWorld, uLight;
uniform sampler2D uHeight;
uniform vec3 uSunDir, uSunColor, uDeep, uShallow, uZenith, uHorizon;
uniform vec3 fogColor; uniform float fogNear, fogFar;
uniform vec4 uDrops[16];
varying vec3 vWorld; varying float vDepth; varying vec3 vNormalW; varying float vFogDepth;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// small ripples: gradient of moving noise layers
vec2 ripples(vec2 p) {
  vec2 g = vec2(0.0); float e = 0.08;
  vec2 q1 = p * 0.55 + vec2(uTime * 0.18, uTime * 0.07), q2 = p * 1.3 + vec2(-uTime * 0.11, uTime * 0.21), q3 = p * 3.1 + vec2(uTime * 0.3, -uTime * 0.17);
  g += (vec2(noise(q1 + vec2(e, 0)), noise(q1 + vec2(0, e))) - noise(q1)) / e * 0.35;
  g += (vec2(noise(q2 + vec2(e, 0)), noise(q2 + vec2(0, e))) - noise(q2)) / e * 0.22;
  g += (vec2(noise(q3 + vec2(e, 0)), noise(q3 + vec2(0, e))) - noise(q3)) / e * 0.12;
  return g;
}
// splashes: rings racing outwards (as a tilt of the surface, so they catch the light) and churned white foam
vec3 splashFX(vec2 p) {
  vec2 g = vec2(0.0); float f = 0.0;
  for (int i = 0; i < 16; i++) {
    vec4 D = uDrops[i]; float age = uTime - D.z;
    if (D.w <= 0.0 || age < 0.0 || age > 5.0) continue;
    vec2 d = p - D.xy; float r2 = dot(d, d);
    if (r2 > 196.0) continue;
    float r = sqrt(r2); vec2 dir = d / max(r, 0.001);
    float front = 0.3 + age * 2.7;
    float band = smoothstep(front + 0.25, front - 0.6, r) * smoothstep(0.0, 0.6, r) * exp(-max(front - r, 0.0) * 0.45);
    g += dir * cos(r * 6.5 - age * 17.0) * band * exp(-age * 0.9) * D.w * 0.6;
    float fr = 0.3 + D.w * 0.45 + age * 0.3;
    float n = noise(p * 3.2 + D.z * 7.0) * 0.6 + noise(p * 8.0 - D.z * 5.0) * 0.4;
    f += smoothstep(fr, fr * 0.25, r) * smoothstep(0.3 + age * 0.15, 0.65 + age * 0.15, n) * exp(-age * 0.7) * min(0.9, D.w * 1.1);
  }
  return vec3(g, f);
}
float terrainF(vec2 xz) { vec2 uv = xz / uWorld + 0.5; return (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? -18.0 : texture2D(uHeight, uv).r; }
void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  vec2 rg = ripples(vWorld.xz) * uRipple * (1.0 - smoothstep(40.0, 260.0, dist));
  vec3 sfx = splashFX(vWorld.xz);
  vec3 N = normalize(vNormalW + vec3(-rg.x, 0.0, -rg.y) * 0.32 + vec3(-sfx.x, 0.0, -sfx.y) * 0.55);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N);
  vec3 sky = mix(uHorizon, uZenith, pow(clamp(R.y, 0.0, 1.0), 0.5));
  float depth = max(uLevel - terrainF(vWorld.xz), 0.0);
  vec3 body = mix(uShallow, uDeep, smoothstep(0.2, 9.0, depth)) * uLight;   // darker at night and under storm clouds
  // light passing through the waves
  body += uShallow * 0.18 * pow(max(dot(V, -uSunDir) * 0.5 + 0.5, 0.0), 4.0);
  vec3 col = mix(body, sky, clamp(fres * 1.15, 0.0, 1.0));
  // sun glitter
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N, H), 0.0), 380.0) * 6.0 + pow(max(dot(N, H), 0.0), 40.0) * 0.18;
  col += uSunColor * spec;
  // shore foam: lines that roll in towards the beach, broken up by noise
  float shore = 1.0 - smoothstep(0.0, 1.6, depth);
  float bands = smoothstep(0.55, 0.95, sin(depth * 5.0 - uTime * 1.6 + noise(vWorld.xz * 0.4) * 3.0) * 0.5 + 0.5);
  float foamN = noise(vWorld.xz * 2.2 + uTime * 0.3) * 0.6 + noise(vWorld.xz * 6.0 - uTime * 0.2) * 0.4;
  float foam = clamp(shore * (0.35 + bands * 0.8) * smoothstep(0.25, 0.65, foamN) + (1.0 - smoothstep(0.0, 0.18, depth)) * 0.9, 0.0, 1.0) * uFoam;
  foam = max(foam, clamp(sfx.z, 0.0, 1.0));
  col = mix(col, vec3(0.95, 0.97, 0.96) * (0.12 + uLight * 0.88), foam);
  // clear in the shallows (the sand shows through), solid further out
  float alpha = mix(smoothstep(-0.02, 2.2, depth) * 0.82 + 0.12, 1.0, max(foam, smoothstep(2.0, 6.0, depth)));
  alpha = max(alpha, fres);
  float fogF = smoothstep(fogNear, fogFar, vFogDepth);
  col = mix(col, fogColor, fogF);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** A height texture of the island, so the water knows how deep it is everywhere. */
function heightTexture(island) {
  // half floats can be smoothly filtered on every WebGL2 device (full floats cannot on many phones)
  const N = island.N, data = new Uint16Array(N * N);
  for (let i = 0; i < data.length; i++) data[i] = THREE.DataUtils.toHalfFloat(island.heights[i]);
  const t = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.flipY = false; t.needsUpdate = true;
  return t;
}

/** A grid that is fine in the middle and coarse at the edges, reaching `extent` metres out. */
function radialGrid(segments, extent, power) {
  const g = new THREE.PlaneGeometry(2, 2, segments, segments);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setXYZ(i, Math.sign(x) * Math.pow(Math.abs(x), power) * extent, 0, Math.sign(z) * Math.pow(Math.abs(z), power) * extent);
  }
  g.computeBoundingSphere();
  return g;
}

export function createWater(scene, island, sky, quality) {
  const hTex = heightTexture(island);
  const drops = Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, -100, 0)); let nextDrop = 0;
  const make = (geo, opts) => {
    const uniforms = {
      uTime: { value: 0 }, uLevel: { value: opts.level }, uAmp: { value: opts.amp }, uWorld: { value: WORLD }, uHeight: { value: hTex }, uDrops: { value: drops },
      uRipple: { value: quality.ripples ? 1 : 0.35 }, uFoam: { value: opts.foam }, uLight: { value: 1 },
      uSunDir: sky.uniforms.uSunDir, uSunColor: sky.uniforms.uSunColor, uZenith: sky.uniforms.uZenith, uHorizon: sky.uniforms.uHorizon,
      uDeep: { value: new THREE.Color(opts.deep) }, uShallow: { value: new THREE.Color(opts.shallow) },
      fogColor: { value: scene.fog.color }, fogNear: { value: scene.fog.near }, fogFar: { value: scene.fog.far }
    };
    const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2; mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const ocean = make(radialGrid(quality.oceanSegments, 3600, 1.7), { level: 0, amp: 0.55, deep: 0x0b4f6c, shallow: 0x2fb7b0, foam: 1 });
  const g = new THREE.CircleGeometry(LAKE.r * 1.35, 96); g.rotateX(-Math.PI / 2);
  const lake = make(g, { level: LAKE.level, amp: 0.05, deep: 0x1d4a3a, shallow: 0x4a9a7a, foam: 0.5 });
  lake.position.set(LAKE.x, 0, LAKE.z);
  const snap = 32;
  // the same swells as the shader, so splashes and ripples sit exactly on the moving surface
  const SW = [[0.8, 0.6, 38, 1], [-0.3, 0.95, 23, 0.8], [0.95, -0.2, 14, 0.9], [0.2, 1, 9, 1.1]].map(([x, z, L, sp]) => { const n = Math.hypot(x, z); return [x / n, z / n, L, sp]; });
  let now = 0;
  function surfaceY(x, z) {
    const inLake = island.inLake(x, z), m = inLake ? lake : ocean, u = m.material.uniforms;
    const depth = u.uLevel.value - island.heightAt(x, z);
    const calm = Math.min(1, Math.max(0, (depth + 0.5) / 5.5)), sm = calm * calm * (3 - 2 * calm);
    let y = 0;
    for (const [dx, dz, L, sp] of SW) {
      const k = 6.2831 / L, c = Math.sqrt(9.8 / k) * sp, a = u.uAmp.value * (L / 38) * 0.55;
      y += a * Math.sin(k * (dx * x + dz * z) - c * k * 0.25 * now);
    }
    y *= sm * 0.75 + 0.25;
    for (const D of drops) {
      const age = now - D.z; if (D.w <= 0 || age < 0 || age > 4) continue;
      const r = Math.hypot(x - D.x, z - D.y); if (r > 14) continue;
      y += (-0.4 * Math.exp(-r * r * 1.2) * Math.exp(-age * 2.8) * Math.sin(Math.min(age * 7, 3.6)) + 0.14 * Math.sin(r * 1.6 - age * 6) * Math.exp(-(((r - age * 3.6) / 1.5) ** 2)) * Math.exp(-age * 0.7)) * D.w;
    }
    return u.uLevel.value + y;
  }
  /** a splash at (x, z): strength about 0.2 (a step) to 1.6 (a big jump) */
  function drop(x, z, strength) { drops[nextDrop].set(x, z, now, strength); nextDrop = (nextDrop + 1) % drops.length; }
  const activeDrops = () => drops.filter(D => D.w > 0 && now - D.z < 5).length;
  return {
    ocean, lake, surfaceY, drop, activeDrops,
    update(time, cam) {
      for (const m of [ocean, lake]) { const u = m.material.uniforms; u.fogNear.value = scene.fog.near; u.fogFar.value = scene.fog.far; }
      ocean.material.uniforms.uTime.value = time; now = time;
      if (lake) lake.material.uniforms.uTime.value = time;
      ocean.position.set(Math.round(cam.x / snap) * snap, 0, Math.round(cam.z / snap) * snap);
    },
    /** 0..1: how much light falls on the water (night, storm clouds) */
    setLight(v) { for (const m of [ocean, lake]) m.material.uniforms.uLight.value = v; },
    setRipples(on) { for (const m of [ocean, lake]) if (m) m.material.uniforms.uRipple.value = on ? 1 : 0.35; }
  };
}

