// DRIFT CITY: light and shade that move with you.
// - the street lamps nearest your car are real lights, so their glow slides over the paint, the road and the
//   people as you drive under them (the other lamps are painted light: hundreds of real ones would be too slow)
// - a soft dark patch under every car: without it cars seem to float above the road at night
import * as THREE from '../../vendor/three.module.js';

export function createLampLights(scene, city, quality) {
  const n = [0, 2, 4][quality], lights = [];
  // the head of each lamp, out over the road (see the lamp shape in city3d.js)
  const heads = city.lamps.map(p => ({ x: p.x - Math.sin(p.ry) * 2.3, z: p.z - Math.cos(p.ry) * 2.3 }));
  for (let k = 0; k < n; k++) { const l = new THREE.PointLight('#ffc588', 0, 24, 1.6); l.position.set(0, 7.4, 0); scene.add(l); lights.push(l); }
  const near = [];
  return {
    lights,
    update(c, night) {
      if (!n) return;
      near.length = 0;
      for (const h of heads) { const d = Math.hypot(h.x - c.x, h.z - c.z); if (d < 34) near.push([d, h]); }
      near.sort((a, b) => a[0] - b[0]);
      // each light fades to nothing before the next lamp takes it over, so none pops on or off
      const edge = Math.min(34, near[n] ? near[n][0] : 34);
      lights.forEach((l, k) => { const q = near[k]; if (!q) { l.intensity = 0; return; } l.position.x = q[1].x; l.position.z = q[1].z; l.intensity = night * 95 * Math.min(1, Math.max(0, (edge - q[0]) / 7)); });
    }
  };
}

export function createGroundShadows(scene, traffic) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  // a soft-edged box, worked out pixel by pixel (Safari has no canvas blur: there the patch had hard edges)
  const px = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
    const d = Math.hypot(Math.max(0, Math.abs(x - 31.5) - 8), Math.max(0, Math.abs(y - 63.5) - 38)), t = Math.max(0, Math.min(1, (22 - d) / 20)), v = 255 * t * t * (3 - 2 * t), k = (y * 64 + x) * 4;
    px.data[k] = px.data[k + 1] = px.data[k + 2] = v; px.data[k + 3] = 255;
  }
  g.putImageData(px, 0, 0);
  const mat = new THREE.MeshBasicMaterial({ color: '#000000', alphaMap: new THREE.CanvasTexture(c), transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  // (sized 1 x 1 for the car itself; the blurred edge reaches a little past it)
  const geo = new THREE.PlaneGeometry(1.55, 1.24).rotateX(-Math.PI / 2), im = new THREE.InstancedMesh(geo, mat, traffic.cars.length + 1);
  im.frustumCulled = false; im.renderOrder = 1; im.name = 'ground-shadows'; scene.add(im);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  const tilt = new THREE.Euler();
  const set = (i, o, y) => { p.set(o.x, y, o.z); q.setFromEuler(tilt.set(-(o.climb || 0), o.yaw, o.bank || 0, 'YXZ')); s.set(o.spec.width, 1, o.spec.length); im.setMatrixAt(i, m.compose(p, q, s)); };
  return {
    mesh: im,
    update(car, on) {
      im.visible = on; if (!on) return;
      set(0, car, car.y + 0.02);
      traffic.cars.forEach((o, i) => set(i + 1, o, o.mode === 'none' ? -50 : 0.02));
      im.instanceMatrix.needsUpdate = true;
    }
  };
}
