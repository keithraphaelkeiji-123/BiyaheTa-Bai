// DRIFT CITY: the repair spots on the road: a green ring with a turning plus sign above it. Light, not solid.
import * as THREE from '../../vendor/three.module.js';
import { REPAIRS } from '../core/damage.js';
export function createRepairs3d(scene) {
  const group = new THREE.Group(); group.name = 'repairs'; scene.add(group);
  const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.95, 0.38), toneMapped: false }), ring = new THREE.RingGeometry(2.3, 2.6, 40).rotateX(-Math.PI / 2);
  const signs = REPAIRS.map(r => {
    const g = new THREE.Group(); g.position.set(r.x, 0, r.z); const a = new THREE.Mesh(ring, lit); a.position.y = 0.05; g.add(a);
    const s = new THREE.Group(); s.position.y = 2.6; for (const [w, h] of [[0.62, 0.2], [0.2, 0.62]]) s.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), lit)); g.add(s); group.add(g); return { g, s };
  });
  return { group, update(car, time) { for (const { g, s } of signs) { g.visible = Math.hypot(g.position.x - car.x, g.position.z - car.z) < 190; s.visible = Math.hypot(g.position.x - car.x, g.position.z - car.z) > 9; s.rotation.y = time * 1.6; s.position.y = 2.5 + Math.sin(time * 2) * 0.12; } } };
}
