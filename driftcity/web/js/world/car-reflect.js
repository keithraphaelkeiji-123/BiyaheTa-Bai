// DRIFT CITY: live reflections on the car (High graphics).
// A small six-sided camera sits in the middle of the car and photographs the street around it, one
// side per frame, so the paint, glass and rims mirror the real neon signs, lamps and buildings
// you drive past (instead of a fixed picture of a made-up street). The car itself, rain and spray are
// hidden while it takes the pictures. three.js blurs the finished picture for rough surfaces.
import * as THREE from '../../vendor/three.module.js';

export function createCarReflect(renderer, scene, size = 128) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cam = new THREE.CubeCamera(0.5, 400, rt);
  scene.add(cam);
  const faces = cam.children;   // the six cameras, in cube-face order
  let face = 0, ready = false, model = null;
  const lists = [];

  function attach(m) {
    model = m; lists.length = 0;
    m.root.traverse(o => {
      if (!o.isMesh) return;
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!mat || !mat.isMeshStandardMaterial || lists.includes(mat)) continue;
        lists.push(mat); mat.userData.envBefore = mat.envMap;
        if (ready) { mat.envMap = rt.texture; mat.needsUpdate = true; }
      }
    });
  }
  return {
    texture: rt.texture,
    attach,
    /** hidden: objects to hide while photographing (the car, rain, spray) */
    update(hidden) {
      if (!model) return;
      cam.position.set(model.root.position.x, model.root.position.y + 0.75, model.root.position.z);
      cam.updateMatrixWorld(true);
      const vis = hidden.map(o => o && o.visible);
      hidden.forEach(o => { if (o) o.visible = false; });
      // the shadows were already drawn for this frame: do not draw them again for the small pictures
      const before = renderer.getRenderTarget(), tm = renderer.toneMapping, auto = renderer.shadowMap.autoUpdate;
      renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(rt, face);
      renderer.render(scene, faces[face]);
      face = (face + 1) % 6;
      renderer.setRenderTarget(before); renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = auto;
      hidden.forEach((o, i) => { if (o) o.visible = vis[i]; });
      if (face === 0) {
        rt.texture.needsPMREMUpdate = true;
        if (!ready) { ready = true; for (const m of lists) { m.envMap = rt.texture; m.needsUpdate = true; } }
      }
    },
    dispose() { for (const m of lists) { m.envMap = m.userData.envBefore || null; m.needsUpdate = true; } rt.dispose(); scene.remove(cam); }
  };
}
