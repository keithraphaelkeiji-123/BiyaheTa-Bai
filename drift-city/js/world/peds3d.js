// DRIFT CITY: draws the people. Each body part (body, head, hair, legs, arms, umbrella) is one shape drawn for
// everybody at once; the walk is made by swinging the legs and arms. In the rain they carry umbrellas.
import * as THREE from '../../vendor/three.module.js';
import { surface } from './materials.js';
import { mergeSimple } from './city3d.js';

const SKIN = ['#f0c8a4', '#dba57c', '#b87a4e', '#8a5534', '#5e3a24'], TOP = ['#c8324a', '#2f6bd0', '#e8e4da', '#24262c', '#3f9a6a', '#e0a02e', '#8a4ac0', '#d86a9a', '#6a7078'];
const LEG = ['#23283a', '#3a3f4a', '#5a4a3c', '#1a1b1e', '#6c7a90'], HAIR = ['#17120f', '#3a2418', '#7a5230', '#c9a560', '#8a8a8e'], UMB = ['#d83a5a', '#20a8d8', '#f0c030', '#7a5bff', '#1c1d22', '#e8e8e8'];
const pick = (list, r) => list[Math.floor(r * list.length) % list.length];

export function createPeds3d(scene, peds, quality) {
  const n = peds.list.length, group = new THREE.Group(); group.name = 'people'; scene.add(group);
  const mat = surface(quality, { roughness: 0.85 });
  const seg = quality >= 1 ? 10 : 6;
  const part = (geo, count, material = mat) => { const m = new THREE.InstancedMesh(geo, material, count); m.frustumCulled = false; m.castShadow = quality >= 2; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m; };
  const torso = part(mergeSimple([new THREE.CapsuleGeometry(0.17, 0.36, 4, seg).scale(1.12, 1, 0.72).translate(0, 1.18, 0), new THREE.CapsuleGeometry(0.15, 0.1, 3, seg).scale(1.05, 1, 0.75).translate(0, 0.9, 0)]), n);
  const head = part(mergeSimple([new THREE.SphereGeometry(0.115, seg, seg).scale(0.9, 1.1, 0.98).translate(0, 1.62, 0.01), new THREE.CylinderGeometry(0.05, 0.055, 0.12, 8).translate(0, 1.48, 0)]), n);
  const hair = part(new THREE.SphereGeometry(0.128, seg, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).rotateX(-0.45).translate(0, 1.635, -0.012), n);
  // legs and arms hang from their joints (the joint is at the origin of the shape), shoes and hands included
  const leg = part(mergeSimple([new THREE.CapsuleGeometry(0.075, 0.66, 3, seg).translate(0, -0.42, 0), new THREE.BoxGeometry(0.1, 0.08, 0.25).translate(0, -0.82, 0.05)]), n * 2);
  const arm = part(new THREE.CapsuleGeometry(0.05, 0.5, 3, seg).translate(0, -0.27, 0), n * 2);
  const umbrella = part(mergeSimple([new THREE.SphereGeometry(0.62, 12, 4, 0, Math.PI * 2, 0, Math.PI * 0.36).scale(1, 0.7, 1).translate(0, -0.2, 0), new THREE.CylinderGeometry(0.012, 0.012, 0.95, 5).translate(0, -0.25, 0)]), n, new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide }));
  const c = new THREE.Color();
  peds.list.forEach((p, i) => {
    const [a, b, d, e] = p.look;
    torso.setColorAt(i, c.set(pick(TOP, a))); head.setColorAt(i, c.set(pick(SKIN, b))); hair.setColorAt(i, c.set(pick(HAIR, d))); umbrella.setColorAt(i, c.set(pick(UMB, e)));
    for (const k of [0, 1]) { leg.setColorAt(i * 2 + k, c.set(pick(LEG, e))); arm.setColorAt(i * 2 + k, c.set(pick(TOP, a)).multiplyScalar(0.85)); }
  });
  const R = new THREE.Matrix4(), J = new THREE.Matrix4(), T = new THREE.Matrix4();
  return {
    group,
    /** rain 0..1: umbrellas go up when it rains properly */
    update(rain) {
      const wet = rain > 0.25;
      umbrella.visible = wet;
      peds.list.forEach((p, i) => {
        const hop = p.jump > 0 ? Math.sin(p.jump / 0.7 * Math.PI) * 0.35 : 0, sw = Math.sin(p.phase) * (p.scared ? 0.9 : 0.5);
        R.makeRotationY(p.yaw).setPosition(p.x, (p.on ? p.y : -50) + hop + Math.abs(Math.cos(p.phase)) * 0.025, p.z);
        T.makeScale(p.height, p.height, p.height); R.multiply(T);
        torso.setMatrixAt(i, R); head.setMatrixAt(i, R); hair.setMatrixAt(i, R);
        for (const k of [0, 1]) {
          const s = k ? 1 : -1;
          J.makeRotationX(s * sw).setPosition(s * 0.085, 0.86, 0); leg.setMatrixAt(i * 2 + k, T.multiplyMatrices(R, J));
          const up = wet && k === 1;   // the hand that holds the umbrella
          J.makeRotationX(p.scared ? -2.7 : up ? -1.0 : -s * sw * 0.8).setPosition(s * 0.235, 1.38, 0); arm.setMatrixAt(i * 2 + k, T.multiplyMatrices(R, J));
        }
        if (wet) { J.makeRotationX(0.08).setPosition(0.2, 1.95, 0.24); umbrella.setMatrixAt(i, T.multiplyMatrices(R, J)); }
      });
      for (const m of [torso, head, hair, leg, arm, umbrella]) m.instanceMatrix.needsUpdate = true;
    }
  };
}
