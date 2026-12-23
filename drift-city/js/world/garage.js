// DRIFT CITY: the garage showroom. A separate small 3D scene: a dark room with a glowing turntable, neon strips
// and spotlights; the chosen car turns slowly on it. Also makes the little car pictures for the car strip.
import * as THREE from '../../vendor/three.module.js';
import { buildCar } from '../vehicles/car-model.js';

export function createGarage(renderer, env, quality) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b0914');
  scene.environment = env; scene.environmentIntensity = 0.8;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#6a6aa8', '#20182a', 1.2));
  const key = new THREE.SpotLight('#ffffff', 900, 40, 0.6, 0.6, 1.4); key.position.set(4, 9, 5); key.target.position.set(0, 0.5, 0); scene.add(key, key.target);
  const rim = new THREE.SpotLight('#ff3fa4', 500, 30, 0.7, 0.7, 1.4); rim.position.set(-6, 5, -6); rim.target.position.set(0, 0.5, 0); scene.add(rim, rim.target);
  const fill = new THREE.SpotLight('#20a8ff', 400, 30, 0.7, 0.7, 1.4); fill.position.set(6, 4, -5); fill.target.position.set(0, 0.5, 0); scene.add(fill, fill.target);
  // floor, turntable with a glowing ring, back wall with neon strips
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#15121e', roughness: 0.35, metalness: 0.4 }));
  scene.add(floor);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.5, 0.12, 64), new THREE.MeshStandardMaterial({ color: '#24202e', roughness: 0.25, metalness: 0.7 }));
  table.position.y = 0.06; scene.add(table);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.04, 8, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.8, 2.2), toneMapped: false }));
  ring.position.y = 0.12; scene.add(ring);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 9, 48, 1, true, Math.PI * 0.6, Math.PI * 0.8), new THREE.MeshStandardMaterial({ color: '#100d18', roughness: 0.8, side: THREE.BackSide }));
  wall.position.y = 4.5; scene.add(wall);
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * 0.68 + k * Math.PI * 0.1;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 6, 0.12), new THREE.MeshBasicMaterial({ color: k % 2 ? new THREE.Color(2.2, 0.4, 1.4) : new THREE.Color(0.5, 0.6, 2.4), toneMapped: false }));
    strip.position.set(Math.sin(a) * 13.6, 3.5, Math.cos(a) * 13.6); scene.add(strip);
  }
  const holder = new THREE.Group(); holder.position.y = 0.12; scene.add(holder);
  let model = null, angle = 2.4;
  function show(spec, look) {
    if (model) { holder.remove(model.root); }
    model = buildCar(spec, { quality: Math.max(1, quality), look, interior: false });
    model.root.rotation.y = 0; holder.add(model.root);
    model.update({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, steer: 0.25, frontSpin: 0, rearSpin: 0, braking: 0, handbrake: false, reversing: false, speed: 0, forward: 0, rpm: 0, spec }, 0);
    return model;
  }
  function frameCamera(w, h, dist = 9.2) {
    camera.aspect = w / h; camera.updateProjectionMatrix();
    camera.position.set(Math.sin(angle) * dist, 2.4, Math.cos(angle) * dist);
    camera.lookAt(0, 0.7, 0);
  }
  return {
    scene, camera, show,
    get model() { return model; },
    update(dt, w, h) { angle += dt * 0.18; holder.rotation.y = 0; frameCamera(w, h); },
    /** a small picture of a car (for the strip of cars at the bottom) */
    thumbnail(spec, look) {
      show(spec, look);
      const W = 240, H = 140, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
      rt.texture.colorSpace = THREE.SRGBColorSpace;
      const a0 = angle; angle = 2.3; frameCamera(W, H, 7.2); camera.lookAt(0, 0.55, 0);
      renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null);
      const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
      rt.dispose(); angle = a0;
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), img = g.createImageData(W, H);
      for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);   // flip
      g.putImageData(img, 0, 0);
      return c.toDataURL('image/jpeg', 0.85);
    }
  };
}
