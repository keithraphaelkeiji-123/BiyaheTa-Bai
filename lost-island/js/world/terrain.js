// LOST ISLAND: the ground mesh. One mesh over the whole 512 m world; the shader blends sand, grass, rock and
// dirt per pixel (weights stored on each vertex), darkens wet sand near the waterline, and breaks up tiling
// with a large-scale colour variation.
import * as THREE from '../../vendor/three.module.js';
import { HALF, RES, CELL, SEA } from '../core/island.js';
import { pathWeight, CLEARINGS } from '../core/places.js';

export function createTerrain(island, T, quality) {
  const N = RES + 1, count = N * N;
  const pos = new Float32Array(count * 3), splat = new Float32Array(count * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = -HALF + i * CELL, z = -HALF + j * CELL;
    pos[k * 3] = x; pos[k * 3 + 1] = island.heights[k]; pos[k * 3 + 2] = z;
    const s = island.surfaceAt(x, z);
    // stage 4: the trails and the camp clearings are worn down to dirt (sand stays sand, cliffs stay rock)
    let worn = pathWeight(x, z) * 0.95;
    for (const c of CLEARINGS) worn = Math.max(worn, (1 - Math.min(1, Math.hypot(x - c.x, z - c.z) / c.r)) * 0.8);
    worn *= 1 - s[0] * 0.8 - s[2] * 0.6;
    if (worn > 0) { s[0] *= 1 - worn; s[1] *= 1 - worn; s[2] *= 1 - worn; s[3] = s[3] * (1 - worn) + worn; }
    splat.set(s, k * 4);
  }
  // triangles (a, c, b) and (b, c, d) per cell: the same split as island.heightAt, so the player stands exactly on it
  const idx = new Uint32Array(RES * RES * 6);
  let t = 0;
  for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) {
    const a = j * N + i, b = a + 1, c = a + N, d = c + 1;
    idx[t++] = a; idx[t++] = c; idx[t++] = b;
    idx[t++] = b; idx[t++] = c; idx[t++] = d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('splat', new THREE.BufferAttribute(splat, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, map: T.sand });
  mat.onBeforeCompile = shader => {
    shader.uniforms.tGrass = { value: T.grass }; shader.uniforms.tRock = { value: T.rock }; shader.uniforms.tDirt = { value: T.dirt };
    shader.uniforms.uSea = { value: SEA };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 splat;\nvarying vec4 vSplat;\nvarying vec3 vWorld;\nvarying vec3 vWNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat;\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz;\nvWNormal = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tGrass, tRock, tDirt;
uniform float uSea;
varying vec4 vSplat;
varying vec3 vWorld;
varying vec3 vWNormal;
float tHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float tNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(tHash(i), tHash(i + vec2(1, 0)), f.x), mix(tHash(i + vec2(0, 1)), tHash(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
  vec2 wuv = vWorld.xz;
  // two scales of each texture, mixed, so the repeat is hard to see
  vec3 sand = mix(texture2D(map, wuv * 0.22).rgb, texture2D(map, wuv * 0.05).rgb, 0.35);
  vec3 grass = mix(texture2D(tGrass, wuv * 0.2).rgb, texture2D(tGrass, wuv * 0.043).rgb, 0.4);
  // rock uses the steeper side's projection so cliffs are not stretched
  vec3 an = abs(normalize(vWNormal));
  vec3 rock = texture2D(tRock, (an.x > an.z ? vWorld.zy : vWorld.xy) * 0.13).rgb * (1.0 - an.y) + texture2D(tRock, wuv * 0.13).rgb * an.y;
  vec3 dirt = texture2D(tDirt, wuv * 0.2).rgb;
  vec4 w = vSplat;
  // sharpen the blend a little with noise, so borders look natural instead of blurry
  float n = tNoise(wuv * 0.35) * 0.5 + tNoise(wuv * 1.3) * 0.25;
  w = max(w + (n - 0.37) * 0.35 * step(0.02, w), 0.0);
  w /= max(w.x + w.y + w.z + w.w, 1e-4);
  vec3 col = sand * w.x + grass * w.y + rock * w.z + dirt * w.w;
  // large-scale colour variation
  float macro = tNoise(wuv * 0.012) * 0.6 + tNoise(wuv * 0.05) * 0.4;
  col *= 0.86 + macro * 0.28;
  // wet sand along the waterline and darker, bluer ground under water
  float hgt = vWorld.y - uSea;
  col *= mix(1.0, 0.68, smoothstep(0.9, 0.05, hgt) * (1.0 - smoothstep(0.0, -0.6, hgt) * 0.5));
  col = mix(col, col * vec3(0.55, 0.78, 0.82), smoothstep(-0.3, -4.0, hgt));
  diffuseColor.rgb *= col;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.45, smoothstep(0.7, 0.0, vWorld.y - uSea) * vSplat.x);');
  };
  mat.customProgramCacheKey = () => 'terrain-v1';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = quality.shadows > 0;
  mesh.name = 'terrain';
  return mesh;
}
