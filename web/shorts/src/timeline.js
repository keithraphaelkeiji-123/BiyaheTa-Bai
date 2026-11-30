// Small, dependency-free timeline helpers. Everything is a pure function of t.
import * as THREE from 'three';

export const clamp01 = x => Math.min(1, Math.max(0, x));
export const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const easeOut = x => 1 - Math.pow(1 - clamp01(x), 3);
export const easeIn = x => Math.pow(clamp01(x), 3);
export const easeOutBack = x => { x = clamp01(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const range = (t, a, b) => clamp01((t - a) / (b - a));

/** keys: [[time, value | number[], ease?], ...]. A key's optional ease shapes the segment that ends on it (smoothstep by default). */
export function key(t, keys, ease = smooth) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) {
      const e = (keys[i + 1][2] || ease)((t - t0) / (t1 - t0));
      return Array.isArray(v0) ? v0.map((v, j) => v + (v1[j] - v) * e) : v0 + (v1 - v0) * e;
    }
  }
  return keys[keys.length - 1][1];
}

/** Catmull-Rom through [[time, [x,y,z]], ...] for smooth camera moves that don't stop at each key. */
export function spline(t, keys) {
  const n = keys.length;
  if (t <= keys[0][0]) return new THREE.Vector3(...keys[0][1]);
  if (t >= keys[n - 1][0]) return new THREE.Vector3(...keys[n - 1][1]);
  let i = 0;
  while (t > keys[i + 1][0]) i++;
  const P = k => new THREE.Vector3(...keys[Math.min(n - 1, Math.max(0, k))][1]);
  const u = (t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
  const curve = new THREE.CatmullRomCurve3([P(i - 1), P(i), P(i + 1), P(i + 2)], false, 'centripetal');
  return curve.getPoint((1 + u) / 3);
}

/** Smooth pseudo-random wobble (sum of sines), deterministic in t. */
export function wobble(t, seed, freq = 1) {
  return Math.sin(t * 1.7 * freq + seed) * 0.5 + Math.sin(t * 3.1 * freq + seed * 2.3) * 0.3 + Math.sin(t * 7.3 * freq + seed * 5.1) * 0.2;
}
