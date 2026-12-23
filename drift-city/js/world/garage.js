// DRIFT CITY: the garage showroom. A separate small 3D scene: a workshop with a ceiling of glowing hexagons,
// neon and a mirror-like floor; the camera walks slowly round the chosen car. Also makes the little car pictures for the car strip.
import * as THREE from '../../vendor/three.module.js';
import { buildCar, disposeCar } from '../vehicles/car-model.js';

export function createGarage(renderer, quality) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#07070b');
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#8a90b8', '#2a2430', 1.1));
  const key = new THREE.SpotLight('#fff4e6', 170, 30, 0.75, 0.8, 1.5); key.position.set(3, 6.4, 3.5); key.target.position.set(0, 0.4, 0); scene.add(key, key.target);
  const rim = new THREE.SpotLight('#ff3fa4', 130, 30, 0.8, 0.8, 1.4); rim.position.set(-7, 3.5, -6); rim.target.position.set(0, 0.5, 0); scene.add(rim, rim.target);
  const fill = new THREE.SpotLight('#2aa8ff', 160, 30, 0.8, 0.8, 1.4); fill.position.set(7, 3, -5); fill.target.position.set(0, 0.5, 0); scene.add(fill, fill.target);
  const R = 11, HI = 6.2, std = (color, roughness = 0.8, metalness = 0.1) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), lit = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });
  const add = (geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
  // the room: dark ribbed walls, a lighter band, a glowing line along the top; polished floor you can see the car in
  const panel = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#24252c'; g.fillRect(0, 0, 512, 256); for (let x = 0; x < 512; x += 32) { g.fillStyle = '#1a1b21'; g.fillRect(x, 0, 5, 256); g.fillStyle = '#30323a'; g.fillRect(x + 5, 0, 2, 256); } g.fillStyle = '#131318'; g.fillRect(0, 196, 512, 60); g.fillStyle = '#ff2f93'; g.fillRect(0, 190, 512, 6); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 4; return t; })();
  const wallM = new THREE.MeshStandardMaterial({ map: panel, roughness: 0.6, metalness: 0.3 });
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; add(new THREE.PlaneGeometry(R * 2, HI), wallM, -Math.sin(a) * R, HI / 2, -Math.cos(a) * R, a); add(new THREE.BoxGeometry(R * 2, 0.05, 0.05), k % 2 ? lit(0.5, 0.9, 2.6) : lit(2.4, 0.5, 1.5), -Math.sin(a) * (R - 0.1), HI - 0.5, -Math.cos(a) * (R - 0.1), a); }
  add(new THREE.PlaneGeometry(R * 2, R * 2).rotateX(Math.PI / 2), std('#121218', 0.9), 0, HI, 0);
  add(new THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1b1b22', roughness: 0.42, metalness: 0.1, transparent: true, opacity: 0.84 }), 0, 0, 0);
  add(new THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#050507' }), 0, -3, 0);
  // a ceiling of glowing hexagons: they shine in the paint as you turn round the car
  const hex = [], tubes = lit(3.4, 3.6, 4.2), side = 1.15, seen = new Set();
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const cx = i * side * 1.5, cz = (j + (i & 1) / 2) * side * Math.sqrt(3); for (let e = 0; e < 6; e++) { const p = [0, 1].map(q => { const a = (e + q) * Math.PI / 3; return [cx + Math.cos(a) * side, cz + Math.sin(a) * side]; }), mx = (p[0][0] + p[1][0]) / 2, mz = (p[0][1] + p[1][1]) / 2, id = `${mx.toFixed(1)},${mz.toFixed(1)}`; if (seen.has(id)) continue; seen.add(id); hex.push([mx, mz, Math.atan2(p[1][0] - p[0][0], p[1][1] - p[0][1])]); } }
  const hexM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.04, side * 0.94), tubes, hex.length), m4 = new THREE.Matrix4(); hex.forEach(([x, z, a], i) => hexM.setMatrixAt(i, m4.makeRotationY(a).setPosition(x, HI - 0.35, z))); scene.add(hexM);
  // the workshop: tool cabinets, tyre stacks, a bench, and the name in neon on the wall
  for (const [x, z, ry, c] of [[-R + 0.5, -4, Math.PI / 2, '#b81f24'], [-R + 0.5, -2.4, Math.PI / 2, '#b81f24'], [R - 0.5, 3, -Math.PI / 2, '#1d5fb8'], [4, -R + 0.5, 0, '#b81f24']]) { add(new THREE.BoxGeometry(1.5, 1.5, 0.7), std(c, 0.35, 0.5), x, 0.85, z, ry); for (let k = 0; k < 5; k++) { const d = add(new THREE.BoxGeometry(1.36, 0.02, 0.72), std('#0c0c0f', 0.5, 0.6), x, 0.38 + k * 0.26, z, ry); d.scale.z = 1.01; } }
  const tyre = new THREE.TorusGeometry(0.24, 0.11, 10, 24).rotateX(Math.PI / 2); for (const [x, z, n] of [[-7.5, -R + 0.7, 4], [-6.6, -R + 0.7, 3], [R - 0.7, -5.5, 5], [R - 0.7, 6.4, 3], [-3.4, R - 0.7, 4]]) for (let k = 0; k < n; k++) add(tyre, std('#141416', 0.9, 0), x, 0.12 + k * 0.21, z);
  const sign = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.font = 'italic 900 150px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [t, x, col] of [['DRIFT', 285, '#ffffff'], ['CITY', 765, '#ff3fa4']]) { g.shadowColor = '#ff3fa4'; g.shadowBlur = 34; g.fillStyle = col; g.fillText(t, x, 132); g.fillText(t, x, 132); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const a of [0, Math.PI]) add(new THREE.PlaneGeometry(6.4, 1.6), new THREE.MeshBasicMaterial({ map: sign, color: new THREE.Color(1.6, 1.6, 1.6), transparent: true, toneMapped: false, depthWrite: false }), -Math.sin(a) * (R - 0.06), 3.7, -Math.cos(a) * (R - 0.06), a);
  // the car's paint mirrors this room (photographed once, without the car)
  { const pm = new THREE.PMREMGenerator(renderer), at = new THREE.Vector3(0, 0.8, 0); scene.environment = pm.fromScene(scene, 0.01, 0.1, 100, { position: at }).texture; pm.dispose(); scene.environmentIntensity = 0.75; }
  const holder = new THREE.Group(); scene.add(holder);
  const mirror = new THREE.Group(); mirror.scale.y = -1; scene.add(mirror);   // the car upside down under the glassy floor: its reflection
  let model = null, angle = 0.62;
  function show(spec, look) {
    if (model) { holder.remove(model.root); disposeCar(model); }
    model = buildCar(spec, { quality: Math.max(1, quality), look, interior: false });
    model.root.rotation.y = 0; holder.add(model.root);
    model.update({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, steer: 0.25, frontSpin: 0, rearSpin: 0, braking: 0, handbrake: false, reversing: false, speed: 0, forward: 0, rpm: 0, spec }, 0);
    mirror.clear(); mirror.add(model.root.clone());
    return model;
  }
  function frameCamera(w, h, dist = 9.2) {
    camera.aspect = w / h; camera.updateProjectionMatrix();
    camera.position.set(Math.sin(angle) * dist, 1.75, Math.cos(angle) * dist);
    camera.lookAt(0, 0.62, 0);
    // on wide screens the panel covers the right side: slide the car to the left of it
    if (w > 500) camera.setViewOffset(w, h, w * 0.12, 0, w, h); else camera.clearViewOffset();
  }
  return {
    scene, camera, show,
    get model() { return model; },
    update(dt, w, h) { angle += dt * 0.18; frameCamera(w, h); },
    /** a small picture of a car (for the strip of cars at the bottom) */
    thumbnail(spec, look) {
      show(spec, look);
      const W = 240, H = 140, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
      rt.texture.colorSpace = THREE.SRGBColorSpace;
      const a0 = angle; angle = 0.75; frameCamera(W, H, 7.2); camera.lookAt(0, 0.55, 0);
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
