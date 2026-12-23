// DRIFT CITY: draws only what you can see. Lamps, trees, vending machines, parked cars... are drawn as "instances":
// one shape, many places. The graphics chip would work through every one of them each frame, even those behind you
// or half a kilometre away. Here each set is packed again, a few times a second, with just the ones that are close
// enough (small things disappear sooner than big ones) and in front of the camera. Things close by always stay, in
// every direction, for the shadows, the reflections and the mirrors.
import * as THREE from '../../vendor/three.module.js';

/** how far away a thing of this size (metres, from its foot to its furthest point) is still drawn */
export const rangeOf = (size, quality) => Math.min(900, [60, 90, 130][quality] + size * [34, 50, 70][quality]);

export function createNear(quality, maxFar = Infinity) {
  const singles = [], sets = [], cam = new THREE.PerspectiveCamera(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere(), last = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3(), was = new THREE.Vector3();
  let lastFov = 0, close = 60;
  const api = {
    sets,
    /** keeps an instanced mesh whose instances never move by themselves */
    add(im) {
      const g = im.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const size = g.boundingSphere.center.length() + g.boundingSphere.radius, n = im.count, m = im.instanceMatrix.array.slice(), c = im.instanceColor ? im.instanceColor.array.slice() : null;
      const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), r = new Float32Array(n);
      for (let i = 0; i < n; i++) { x[i] = m[i * 16 + 12]; y[i] = m[i * 16 + 13]; z[i] = m[i * 16 + 14]; r[i] = size * Math.hypot(m[i * 16], m[i * 16 + 1], m[i * 16 + 2]); }
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false;
      sets.push({ im, n, m, c, x, y, z, r, range: Math.min(maxFar, rangeOf(size, quality)) });
    },
    /** adds every instanced mesh in a group, except the ones marked userData.live (they change on their own) */
    addAll(group) { group.traverse(o => {
        if (o.userData.live) return;
        if (o.isInstancedMesh) { api.add(o); return; }
        // single small things (a bench, a planter, a ring of the sculpture): switched off when far away
        if (!o.isMesh) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        const b = o.geometry.boundingSphere, p = new THREE.Vector3(); if (b.radius > 9) return;
        o.updateWorldMatrix(true, false); p.copy(b.center).applyMatrix4(o.matrixWorld); singles.push({ o, x: p.x, z: p.z, range: Math.min(maxFar, rangeOf(b.radius * 1.6, quality)) });
      });
    },
    /** is something at (x, z), r metres big, worth drawing? (as of the last update; for moving things) */
    sees(x, z, r = 3, range = 280) {
      const d = Math.hypot(x - last.x, z - last.z); if (d < close) return true; if (d > range) return false;
      ball.center.set(x, 1, z); ball.radius = r; return fr.intersectsSphere(ball);
    },
    /** behind: metres that stay drawn in every direction (more when a rear-view mirror is showing) */
    update(camera, behind = 60) {
      camera.getWorldDirection(dir);
      if (last.distanceToSquared(camera.position) < 9 && dir.dot(was) > 0.9985 && Math.abs(camera.fov - lastFov) < 4 && behind === close) return false;
      last.copy(camera.position); was.copy(dir); lastFov = camera.fov; close = behind;
      // a slightly wider view than the real one, so nothing pops in at the edge before the next update
      cam.fov = Math.min(150, camera.fov * 1.18); cam.aspect = camera.aspect * 1.08; cam.near = 0.1; cam.far = 2000; cam.updateProjectionMatrix();
      cam.position.copy(camera.position).addScaledVector(dir, -5); cam.quaternion.copy(camera.quaternion); cam.updateMatrixWorld();
      fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const px = last.x, pz = last.z;
      for (const s of singles) s.o.visible = Math.hypot(s.x - px, s.z - pz) < s.range;
      for (const s of sets) {
        const A = s.im.instanceMatrix.array, C = s.c && s.im.instanceColor.array; let k = 0;
        for (let i = 0; i < s.n; i++) {
          const dx = s.x[i] - px, dz = s.z[i] - pz, d2 = dx * dx + dz * dz;
          if (d2 > s.range * s.range) continue;
          if (d2 > close * close) { ball.center.set(s.x[i], s.y[i], s.z[i]); ball.radius = s.r[i]; if (!fr.intersectsSphere(ball)) continue; }
          for (let j = 0; j < 16; j++) A[k * 16 + j] = s.m[i * 16 + j];
          if (C) { C[k * 3] = s.c[i * 3]; C[k * 3 + 1] = s.c[i * 3 + 1]; C[k * 3 + 2] = s.c[i * 3 + 2]; }
          k++;
        }
        s.im.count = k; s.im.instanceMatrix.clearUpdateRanges(); s.im.instanceMatrix.addUpdateRange(0, k * 16); s.im.instanceMatrix.needsUpdate = true;
        if (C) { s.im.instanceColor.clearUpdateRanges(); s.im.instanceColor.addUpdateRange(0, k * 3); s.im.instanceColor.needsUpdate = true; }
      }
      return true;
    }
  };
  return api;
}
