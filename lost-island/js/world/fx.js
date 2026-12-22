// LOST ISLAND: small particle bursts for feedback (gathering leaves, picking up, drinking, splashing, landing).
// One pooled point cloud: no new objects are created while playing.
import * as THREE from '../../vendor/three.module.js';
import { glowTexture } from './textures.js';

const MAX = 700;
const STYLES = {
  leaves: { colors: [[0.35, 0.62, 0.2], [0.5, 0.75, 0.28], [0.27, 0.5, 0.16]], n: 18, speed: 2.4, up: 2.2, life: 1.1, size: 0.16, gravity: 3.5 },
  fiber: { colors: [[0.62, 0.68, 0.32], [0.48, 0.55, 0.22]], n: 14, speed: 1.8, up: 1.8, life: 0.9, size: 0.12, gravity: 4 },
  berry: { colors: [[0.85, 0.12, 0.18], [0.35, 0.62, 0.2]], n: 12, speed: 1.6, up: 2, life: 0.8, size: 0.12, gravity: 6 },
  sparkle: { colors: [[1, 0.9, 0.55], [1, 1, 0.85]], n: 14, speed: 1.2, up: 2.4, life: 0.9, size: 0.14, gravity: -0.4 },
  splash: { colors: [[0.85, 0.95, 1], [0.6, 0.85, 0.95]], n: 26, speed: 2.2, up: 3.2, life: 0.9, size: 0.14, gravity: 9 },
  dust: { colors: [[0.86, 0.78, 0.6], [0.75, 0.66, 0.5]], n: 16, speed: 2, up: 0.8, life: 0.8, size: 0.2, gravity: 1.5 },
  chips: { colors: [[0.85, 0.66, 0.42], [0.62, 0.44, 0.26]], n: 14, speed: 2.6, up: 2.4, life: 0.8, size: 0.12, gravity: 9 },
  embers: { colors: [[1, 0.55, 0.15], [1, 0.8, 0.35]], n: 2, speed: 0.25, up: 1.3, life: 1.4, size: 0.07, gravity: -0.3 },
  steam: { colors: [[0.9, 0.9, 0.9]], n: 6, speed: 0.3, up: 0.9, life: 1.2, size: 0.3, gravity: -0.2 },
  // water effects (version 1.4): a big splash, a kick of spray from a foot or an arm, foam left floating, drips
  spray: { colors: [[0.92, 0.97, 1], [0.75, 0.9, 0.97], [1, 1, 1]], n: 90, speed: 2.6, up: 5.2, life: 1.1, size: 0.11, gravity: 12 },
  kick: { colors: [[0.9, 0.97, 1], [0.7, 0.88, 0.95]], n: 16, speed: 1.2, up: 2.4, life: 0.6, size: 0.085, gravity: 11 },
  wake: { colors: [[0.95, 0.98, 1], [0.85, 0.93, 0.97]], n: 4, speed: 0.5, up: 0.6, life: 0.5, size: 0.05, gravity: 6 },
  mist: { colors: [[0.86, 0.91, 0.93]], n: 8, speed: 1.1, up: 0.9, life: 1.5, size: 0.7, gravity: -0.15, alpha: 0.18 },
  drip: { colors: [[0.8, 0.92, 1]], n: 1, speed: 0.04, up: -0.1, life: 0.45, size: 0.035, gravity: 9.8 }
};

export function createFX(scene) {
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), alpha = new Float32Array(MAX), size = new Float32Array(MAX);
  const fade = new Float32Array(MAX).fill(1), vel = new Float32Array(MAX * 3), life = new Float32Array(MAX), maxLife = new Float32Array(MAX), grav = new Float32Array(MAX);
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
    /** o (optional): { n: how many, power: speed scale, dx, dz: a push in that direction (m/s) } */
    emit(style, x, y, z, o) {
      const S = STYLES[style]; if (!S) return;
      const n = o && o.n || S.n, pw = o && o.power || 1, bx = o && o.dx || 0, bz = o && o.dz || 0;
      for (let k = 0; k < n; k++) {
        const i = next; next = (next + 1) % MAX;
        const a = Math.random() * Math.PI * 2, sp = S.speed * pw * (0.4 + Math.random() * 0.8);
        pos[i * 3] = x + (Math.random() - 0.5) * 0.3; pos[i * 3 + 1] = y + Math.random() * 0.3; pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.3;
        vel[i * 3] = Math.cos(a) * sp + bx * (0.5 + Math.random()); vel[i * 3 + 1] = S.up * pw * (0.5 + Math.random() * 0.8); vel[i * 3 + 2] = Math.sin(a) * sp + bz * (0.5 + Math.random());
        const c = S.colors[k % S.colors.length]; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
        life[i] = maxLife[i] = S.life * (0.7 + Math.random() * 0.6); size[i] = S.size * (0.7 + Math.random() * 0.6); grav[i] = S.gravity; fade[i] = S.alpha || 1;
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
        alpha[i] = Math.min(1, life[i] / maxLife[i] * 2) * fade[i];
      }
      points.visible = any;
      geo.attributes.position.needsUpdate = true; geo.attributes.alpha.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.attributes.size.needsUpdate = true;
    }
  };
}
