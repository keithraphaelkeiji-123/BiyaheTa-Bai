// LOST ISLAND: small particle bursts for feedback (gathering leaves, picking up, drinking, splashing, landing).
// One pooled point cloud: no new objects are created while playing.
import * as THREE from '../../vendor/three.module.js';
import { glowTexture } from './textures.js';

const MAX = 400;
const STYLES = {
  leaves: { colors: [[0.35, 0.62, 0.2], [0.5, 0.75, 0.28], [0.27, 0.5, 0.16]], n: 18, speed: 2.4, up: 2.2, life: 1.1, size: 0.16, gravity: 3.5 },
  fiber: { colors: [[0.62, 0.68, 0.32], [0.48, 0.55, 0.22]], n: 14, speed: 1.8, up: 1.8, life: 0.9, size: 0.12, gravity: 4 },
  berry: { colors: [[0.85, 0.12, 0.18], [0.35, 0.62, 0.2]], n: 12, speed: 1.6, up: 2, life: 0.8, size: 0.12, gravity: 6 },
  sparkle: { colors: [[1, 0.9, 0.55], [1, 1, 0.85]], n: 14, speed: 1.2, up: 2.4, life: 0.9, size: 0.14, gravity: -0.4 },
  splash: { colors: [[0.85, 0.95, 1], [0.6, 0.85, 0.95]], n: 26, speed: 2.2, up: 3.2, life: 0.9, size: 0.14, gravity: 9 },
  dust: { colors: [[0.86, 0.78, 0.6], [0.75, 0.66, 0.5]], n: 16, speed: 2, up: 0.8, life: 0.8, size: 0.2, gravity: 1.5 },
  chips: { colors: [[0.85, 0.66, 0.42], [0.62, 0.44, 0.26]], n: 14, speed: 2.6, up: 2.4, life: 0.8, size: 0.12, gravity: 9 },
  embers: { colors: [[1, 0.55, 0.15], [1, 0.8, 0.35]], n: 2, speed: 0.25, up: 1.3, life: 1.4, size: 0.07, gravity: -0.3 },
  steam: { colors: [[0.9, 0.9, 0.9]], n: 6, speed: 0.3, up: 0.9, life: 1.2, size: 0.3, gravity: -0.2 }
};

export function createFX(scene) {
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), alpha = new Float32Array(MAX), size = new Float32Array(MAX);
  const vel = new Float32Array(MAX * 3), life = new Float32Array(MAX), maxLife = new Float32Array(MAX), grav = new Float32Array(MAX);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: glowTexture() }, scale: { value: 600 } },
    vertexShader: `attribute vec3 color; attribute float alpha; attribute float size; varying vec3 vC; varying float vA;
      uniform float scale;
      void main() { vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;
      void main() { vec4 t = texture2D(map, gl_PointCoord); if (t.a * vA < 0.02) discard; gl_FragColor = vec4(vC, t.a * vA);
      #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 5;
  scene.add(points);
  let next = 0;

  return {
    emit(style, x, y, z) {
      const S = STYLES[style]; if (!S) return;
      for (let k = 0; k < S.n; k++) {
        const i = next; next = (next + 1) % MAX;
        const a = Math.random() * Math.PI * 2, sp = S.speed * (0.4 + Math.random() * 0.8);
        pos[i * 3] = x + (Math.random() - 0.5) * 0.3; pos[i * 3 + 1] = y + Math.random() * 0.3; pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.3;
        vel[i * 3] = Math.cos(a) * sp; vel[i * 3 + 1] = S.up * (0.5 + Math.random() * 0.8); vel[i * 3 + 2] = Math.sin(a) * sp;
        const c = S.colors[k % S.colors.length]; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
        life[i] = maxLife[i] = S.life * (0.7 + Math.random() * 0.6); size[i] = S.size * (0.7 + Math.random() * 0.6); grav[i] = S.gravity;
      }
    },
    update(dt, renderer) {
      mat.uniforms.scale.value = renderer.domElement.height * 0.9;
      let any = false;
      for (let i = 0; i < MAX; i++) {
        if (life[i] <= 0) { alpha[i] = 0; continue; }
        any = true;
        life[i] -= dt;
        vel[i * 3 + 1] -= grav[i] * dt;
        const drag = 1 - 1.8 * dt;
        vel[i * 3] *= drag; vel[i * 3 + 2] *= drag;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        alpha[i] = Math.min(1, life[i] / maxLife[i] * 2);
      }
      points.visible = any;
      geo.attributes.position.needsUpdate = true; geo.attributes.alpha.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.attributes.size.needsUpdate = true;
    }
  };
}
